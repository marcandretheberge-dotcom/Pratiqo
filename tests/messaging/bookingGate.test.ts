/** Who may write to a teacher, checked on the rule itself and through the real send route. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "@/app/api/messages/send/route";
import { CANCELLED_BOOKING_CHAT_DAYS, evaluateStudentChatAccess } from "@/lib/messaging/bookingGate";
import { FakeBackend, type Row } from "../helpers/fakeBackend";

// The rate limiter refuses everything when Redis is missing outside tests.
Object.assign(process.env, { NODE_ENV: "test" });
delete process.env.VERCEL_ENV;
delete process.env.UPSTASH_REDIS_REST_URL;

const STUDENT = "11111111-1111-4111-8111-111111111111";
const TEACHER = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-12-31T15:00:00Z");
const daysBefore = (days: number, from = NOW) => new Date(from.getTime() - days * 86_400_000).toISOString();
const paidThenCancelled = (cancelledAt: string | null) => ({
  status: "cancelled", stripe_payment_intent_id: "pi_1", cancelled_at: cancelledAt,
});

test("the chat is open with a confirmed or a completed lesson", () => {
  assert.deepEqual(evaluateStudentChatAccess([{ status: "confirmed" }], NOW), { allowed: true });
  assert.deepEqual(evaluateStudentChatAccess([{ status: "completed" }], NOW), { allowed: true });
});

test("the chat stays open 30 days after a confirmed lesson is cancelled, then closes", () => {
  assert.equal(CANCELLED_BOOKING_CHAT_DAYS, 30);
  assert.deepEqual(evaluateStudentChatAccess([paidThenCancelled(daysBefore(0))], NOW), { allowed: true });
  assert.deepEqual(evaluateStudentChatAccess([paidThenCancelled(daysBefore(30))], NOW), { allowed: true });
  assert.deepEqual(evaluateStudentChatAccess([paidThenCancelled(daysBefore(30.01))], NOW), {
    allowed: false, reason: "cancellation_window_closed",
  });
  assert.equal(evaluateStudentChatAccess([paidThenCancelled(null)], NOW).allowed, false);
});

test("lessons paid from a package follow the same rule", () => {
  for (const booking_payment_source of ["package_credit", "planned_package"]) {
    const row = { status: "cancelled", booking_payment_source, cancelled_at: daysBefore(2) };
    assert.deepEqual(evaluateStudentChatAccess([row], NOW), { allowed: true });
  }
});

test("without a booking that was really confirmed, the chat stays closed", () => {
  const closed = { allowed: false, reason: "no_booking" };
  assert.deepEqual(evaluateStudentChatAccess([], NOW), closed);
  assert.deepEqual(evaluateStudentChatAccess([{ status: "pending_payment" }], NOW), closed);
  // Started a booking, never paid, cancelled it: not a way around the rule.
  assert.deepEqual(evaluateStudentChatAccess([{ status: "cancelled", cancelled_at: daysBefore(0) }], NOW), closed);
});

test("an old cancellation does not hide a newer lesson", () => {
  assert.deepEqual(evaluateStudentChatAccess([paidThenCancelled(daysBefore(90)), { status: "completed" }], NOW), { allowed: true });
});

async function sendAsStudent(bookings: Row[], content: string, language = "fr-CA", databaseDown = false) {
  const backend = new FakeBackend();
  backend.install();
  backend.sessions = { "student-token": { id: STUDENT, email: "student@example.test", aud: "authenticated" } };
  backend.tables = {
    teachers: [{ id: "teacher-row", user_id: TEACHER }],
    bookings: bookings.map((row) => ({ student_id: STUDENT, teacher_id: "teacher-row", ...row })),
    profiles: [{ id: TEACHER, name: "Prof Test", email: "teacher@example.test" }, { id: STUDENT, name: "Eleve Test", email: "student@example.test" }],
  };
  // `contactGate` uses an `or` filter the fake ignores, so answer it here: no completed lesson.
  const hidden = backend.tables.bookings;
  backend.beforeRequest = async ({ table, params }) => {
    if (table !== "bookings") return;
    if (databaseDown) return "database unavailable";
    backend.tables.bookings = params.has("or") ? [] : hidden;
  };
  try {
    const response = await POST(
      new Request("https://www.pratiqo.test/api/messages/send", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer student-token", "accept-language": language },
        body: JSON.stringify({ receiver_id: TEACHER, content }),
      }),
    );
    return { status: response.status, body: (await response.json()) as Row, messages: backend.rows("messages"), emails: backend.emails };
  } finally {
    backend.uninstall();
  }
}

test("a student whose lesson was just cancelled can answer, and contact details stay masked", async () => {
  const cancelledToday = paidThenCancelled(daysBefore(0, new Date()));
  const sent = await sendAsStudent([cancelledToday], "Le 8 janvier me va. Mon courriel : eleve@gmail.com");
  assert.equal(sent.status, 200);
  assert.equal(sent.messages.length, 1);
  assert.match(String(sent.messages[0].content), /Le 8 janvier me va/);
  assert.doesNotMatch(String(sent.messages[0].content), /eleve@gmail\.com/);
  assert.equal(sent.emails.length, 1, "the teacher is notified");
});

test("blocked students learn why, in their language, and nothing is stored", async () => {
  const never = await sendAsStudent([], "Bonjour");
  assert.equal(never.status, 403);
  assert.equal(never.body.error, "Réservez d'abord un cours.");
  assert.equal(never.messages.length, 0);

  const expired = [paidThenCancelled(daysBefore(45, new Date()))];
  const fr = await sendAsStudent(expired, "Bonjour");
  assert.equal(fr.status, 403);
  assert.match(String(fr.body.error), /annulée depuis plus de 30 jours.*info@pratiqo\.ca/);
  assert.match(String((await sendAsStudent(expired, "Hello", "en-CA")).body.error), /cancelled more than 30 days ago/);
  assert.match(String((await sendAsStudent(expired, "Hola", "es")).body.error), /se canceló hace más de 30 días/);
});

test("a database failure is not reported as a missing booking", async () => {
  const failed = await sendAsStudent([{ status: "confirmed" }], "Bonjour", "fr-CA", true);
  assert.equal(failed.status, 503);
  assert.match(String(failed.body.error), /Réessayez/);
  assert.equal(failed.messages.length, 0);
});
