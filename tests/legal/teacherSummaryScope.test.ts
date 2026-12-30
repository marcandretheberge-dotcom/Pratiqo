// The two files allowed by name stay allowed only as reviewed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isReviewedTeacherSummaryChange as reviewed, LEARNER_SHARING_CONTROLS, TEACHER_SUMMARY_MIGRATION } from "../helpers/teacherSummaryScope";

const sql = readFileSync(TEACHER_SUMMARY_MIGRATION, "utf8"), controls = readFileSync(LEARNER_SHARING_CONTROLS, "utf8");

test("the reviewed migration passes; a wider one, or another one, doesn't", () => {
  assert.equal(reviewed(TEACHER_SUMMARY_MIGRATION, sql), true);
  for (const [from, to] of [
    ["b.status = 'confirmed'", "b.status IN ('pending_payment','confirmed')"], ["AS RESTRICTIVE", "AS PERMISSIVE"], ["TO authenticated", "TO anon"],
    ["      AND NOT (summary ? 'lastActivityDate')\n", ""], ["student_id = (SELECT auth.uid())", "true"], ["consent_granted AND ", ""],
    ["COMMIT;", "GRANT SELECT ON public.booking_yopratiqo_learning_summaries TO anon;\nCOMMIT;"], ["COMMIT;", "ALTER TABLE public.bookings DISABLE ROW LEVEL SECURITY;\nCOMMIT;"],
    ["summary - 'lastActivityDate'", "NULL"], ["  WHERE summary ? 'lastActivityDate';", ";"],
  ]) {
    const text = sql.replace(/\r\n/g, "\n"), changed = text.replace(from, to); assert.notEqual(changed, text, from);
    assert.throws(() => reviewed(TEACHER_SUMMARY_MIGRATION, changed), assert.AssertionError, from + " → " + to);
  }
  for (const other of ["supabase/migrations/20261230120001_other.sql", "supabase/migrations/20261230120000_other.sql", "app/api/stripe/checkout/route.ts", "components/yo/TeacherBookingSummaries.tsx"]) assert.equal(reviewed(other, sql), false, other);
});

test("the learner's sharing control passes; reaching anything else doesn't", () => {
  assert.equal(reviewed(LEARNER_SHARING_CONTROLS, controls), true);
  for (const added of ['fetch("/api/stripe/pro/checkout");', 'fetch("/api/bookings/1/cancel");', 'getSupabaseClient().from("bookings");', "const db = getSupabaseClient();", 'import { charge } from "@/lib/payments/charge";', 'const p = "39,99 $";']) {
    assert.throws(() => reviewed(LEARNER_SHARING_CONTROLS, controls + "\n" + added), assert.AssertionError, added);
  }
});
