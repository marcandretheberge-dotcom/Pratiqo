import assert from "node:assert/strict";
import { addedToLesson } from "./yoLessonScope";

// Two files of the teacher summary live in places the legal tests keep closed. Each is allowed by its
// exact name, and only while its content stays what was reviewed. Any other file keeps being refused.
export const TEACHER_SUMMARY_MIGRATION = "supabase/migrations/20261230120000_yopratiqo_teacher_summary_confirmed_only.sql";
export const LEARNER_SHARING_CONTROLS = "components/yo/BookingSummarySharing.tsx";

/**
 * The migration may only narrow what a teacher reads: one table, one policy replaced by a stricter one,
 * one date removed. tests/yo/yopratiqoScopedBookingSummary.test.ts runs it for real.
 */
function migration(sql: string): void {
  const statements = sql.replace(/--.*$/gm, "").split(";").map(statement => statement.replace(/\s+/g, " ").trim()).filter(Boolean);
  assert.equal(statements.length, 5);
  const [begin, update, drop, create, commit] = statements;
  assert.deepEqual([begin, commit], ["BEGIN", "COMMIT"]);
  assert.equal(update, "UPDATE public.booking_yopratiqo_learning_summaries SET summary = summary - 'lastActivityDate' WHERE summary ? 'lastActivityDate'");
  assert.equal(drop, "DROP POLICY IF EXISTS byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries");
  // RESTRICTIVE: it can only take access away, never give it. The whole rule, word for word.
  assert.equal(create, "CREATE POLICY byls_scoped_teacher_read ON public.booking_yopratiqo_learning_summaries AS RESTRICTIVE FOR SELECT TO authenticated USING ( "
    + "student_id = (SELECT auth.uid()) OR ( consent_granted AND consent_granted_at IS NOT NULL AND shared_language IS NOT NULL AND summary_version = 'v2' "
    + "AND summary->>'discipline' = shared_language AND NOT (summary ? 'lastActivityDate') AND EXISTS ( SELECT 1 FROM public.bookings b "
    + "WHERE b.id = booking_yopratiqo_learning_summaries.booking_id AND b.teacher_id = booking_yopratiqo_learning_summaries.teacher_id "
    + "AND b.student_id = booking_yopratiqo_learning_summaries.student_id AND b.status = 'confirmed' ) ) )");
}

/** The learner's own yes or no. It knows who is signed in, and talks to one address. */
function controls(source: string): void {
  assert.deepEqual(addedToLesson("components/yo/reviewed.tsx", "", source), ["a call to a paid, booking or administration service: /api/bookings", "a reserved module: lib/supabase"]);
  assert.deepEqual(source.match(/\/api\/[^`"']+/g), ["/api/bookings/${bookingId}/yopratiqo-bridge"]);
  assert.ok((source.match(/getSupabaseClient\(\)/g) ?? []).length > 0);
  assert.doesNotMatch(source, /getSupabaseClient\(\)(?!\.auth\.getSession\(\))|\.from\(|\.rpc\(|\.storage\b/, "it reads and writes no table by itself");
}

const reviewed = new Map([[TEACHER_SUMMARY_MIGRATION, migration], [LEARNER_SHARING_CONTROLS, controls]]);

/** True for one of the two files, after checking it. False for any other: the ban applies. */
export function isReviewedTeacherSummaryChange(file: string, source: string): boolean {
  const check = reviewed.get(file);
  check?.(source);
  return check !== undefined;
}
