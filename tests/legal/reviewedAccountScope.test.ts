// The five files allowed by name stay allowed only as reviewed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BOOKING_CONFIRMATION, confirmation, isReviewedAccountChange as reviewed, LEARNER_SHARING_CONTROLS, SIGNED_IN_LESSONS, TEACHER_SUMMARY_MIGRATION } from "../helpers/reviewedAccountScope";

const sql = readFileSync(TEACHER_SUMMARY_MIGRATION, "utf8");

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
  for (const other of ["supabase/migrations/20261230120001_other.sql", "supabase/migrations/20261230120000_other.sql", "app/api/stripe/checkout/route.ts", "components/yo/TeacherBookingSummaries.tsx", "components/yo/GuestVisit.tsx"]) assert.equal(reviewed(other, sql), false, other);
});

test("the sharing control and the signed-in lessons pass; reaching anything else doesn't", () => {
  for (const file of [LEARNER_SHARING_CONTROLS, ...SIGNED_IN_LESSONS]) for (const added of ["", 'fetch("/api/stripe/pro/checkout");', 'fetch("/api/bookings/1/cancel");', 'getSupabaseClient().from("bookings");', "const db = getSupabaseClient();", 'import { charge } from "@/lib/payments/charge";', 'const p = "39,99 $";', "getSupabaseClient().auth.signOut();", 'import { createClient } from "@supabase/supabase-js";']) {
    const source = readFileSync(file, "utf8") + "\n" + added;
    if (added) assert.throws(() => reviewed(file, source), assert.AssertionError, file + ": " + added); else assert.equal(reviewed(file, source), true);
  }
});

test("the page after payment gains the sharing control and nothing else", () => {
  const page = readFileSync(BOOKING_CONFIRMATION, "utf8").replace(/\r\n/g, "\n");
  assert.equal(reviewed(BOOKING_CONFIRMATION, page), true);
  for (const [from, to] of [
    ['session.payment_status !== "paid"', "false"], ['.update({ status: "confirmed"', '.update({ price: 0, status: "confirmed"'], ["          afterBooking\n", ""],
    ["teacherName={formatPublicTeacherDisplayName(booking.teacherName)}", "teacherName={booking.teacherName}"], ["bookingId={booking.bookingId}", "bookingId={sessionId}"],
  ]) {
    const changed = page.replace(from, to); assert.notEqual(changed, page, from);
    assert.throws(() => confirmation(changed), assert.AssertionError, from + " → " + to);
  }
  assert.throws(() => confirmation(page + '\nfetch("/api/stripe/refund");'), assert.AssertionError);
});
