import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { addedToLesson } from "./yoLessonScope";

// Saving Montevideo stops to an account, and sharing them with a teacher, needs five files in places the
// legal tests keep closed. Each is allowed by its exact name, and only while it does what was reviewed.
// Any other file keeps being refused.
export const TEACHER_SUMMARY_MIGRATION = "supabase/migrations/20261230120000_yopratiqo_teacher_summary_confirmed_only.sql";
export const LEARNER_SHARING_CONTROLS = "components/yo/BookingSummarySharing.tsx";
/** The page after payment: it only gains the learner's sharing control. */
export const BOOKING_CONFIRMATION = "app/(app)/booking/success/page.tsx";
/** Whose lessons are open, and the audio notebook that saves finished stops for that person. */
export const SIGNED_IN_LESSONS = ["components/yo/LearningOwner.tsx", "components/yo/spanish/MontevideoGuidePreview.tsx"];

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

/** A lesson file that only asks who is signed in. It reads and writes no table by itself. */
function signedIn(file: string, source: string, ...services: string[]): void {
  assert.deepEqual(addedToLesson(file, "", source), [...services, "a reserved module: lib/supabase"], file);
  const uses = source.match(/getSupabaseClient\b.*/g) ?? [];
  assert.equal(uses.shift(), 'getSupabaseClient } from "@/lib/supabase";', file);
  assert.ok(uses.length > 0 && uses.every(use => use.startsWith("getSupabaseClient().auth.getSession()")), file);
  assert.doesNotMatch(source, /\.from\(|\.rpc\(|\.storage\b|\bcreateClient\b/, file);
}

/** The learner's own yes or no, sent to one address. */
function controls(source: string): void {
  signedIn(LEARNER_SHARING_CONTROLS, source, "a call to a paid, booking or administration service: /api/bookings");
  assert.deepEqual(source.match(/\/api\/[^`"']+/g), ["/api/bookings/${bookingId}/yopratiqo-bridge"]);
}

const CONFIRMATION_ADDS = [
  `import { BookingSummarySharing } from "@/components/yo/BookingSummarySharing";
import { formatPublicTeacherDisplayName } from "@/lib/identity/displayName";
`,
  `        {/* Whether the choice made while booking reached the server. The booking never depends on it. */}
        <BookingSummarySharing
          bookingId={booking.bookingId}
          teacherName={formatPublicTeacherDisplayName(booking.teacherName)}
          locale={locale}
          afterBooking
        />

`];
/** Payment, confirmation and receipts stay word for word what main has: these two pieces are the whole change. */
export function confirmation(source: string, main = mainVersion(BOOKING_CONFIRMATION)): void {
  let before = source.replace(/\r\n/g, "\n");
  for (const added of CONFIRMATION_ADDS) { assert.equal(before.split(added).length, 2, added); before = before.replace(added, ""); }
  assert.equal(before, main.replace(/\r\n/g, "\n"), "the booking confirmation changed beyond the sharing control");
}
function mainVersion(file: string): string {
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return git("show", git("merge-base", "HEAD", "origin/main").trim() + ":" + file);
}

const reviewed = new Map<string, (source: string) => void>([
  [TEACHER_SUMMARY_MIGRATION, migration], [LEARNER_SHARING_CONTROLS, controls], [BOOKING_CONFIRMATION, source => confirmation(source)],
  ...SIGNED_IN_LESSONS.map(file => [file, (source: string) => signedIn(file, source)] as const),
]);

/** True for one of the five files, after checking it. False for any other: the ban applies. */
export function isReviewedAccountChange(file: string, source: string): boolean {
  const check = reviewed.get(file);
  check?.(source);
  return check !== undefined;
}
