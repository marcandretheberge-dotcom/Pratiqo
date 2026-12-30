// Someone who teaches and also learns signs in again and gets the page they asked for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { STUDENT_ONBOARDING_CONSENT_VERSION } from "../../lib/auth/studentOnboardingConsent";
import { resolvePostLoginDestination } from "../../lib/auth/authenticatedLoginDestination";
import { resolveOAuthCallbackRedirect } from "../../lib/auth/oauthCallbackRedirect";
import { resolveAuthCallbackParams } from "../../lib/auth/pendingOnboardingIntent";
import { workspaceRedirect } from "../../lib/auth/workspaces";

const learner = { role: "student", companion_chosen: true, teacher_onboarding_complete: false, dashboard: { onboarding_role_confirmed: true },
  student_onboarding_consent_completed_at: "2026-12-01", student_onboarding_consent_version: STUDENT_ONBOARDING_CONSENT_VERSION };
const both = { ...learner, role: "teacher", teacher_onboarding_complete: true };
const teaches = { ...both, companion_chosen: false, student_onboarding_consent_completed_at: null, student_onboarding_consent_version: null };
const learning = ["/student/search?openTeacher=sofia", "/student/payments", "/student/learners", "/student/progress?review=1", "/student/packages", "/student/group-sessions", "/profile", "/learn", "/booking/success?session_id=1"];

test("signing in returns to the learning page asked for, through either door", () => {
  for (const page of learning) for (const preAuthIntent of [null, "learner"] as const) {
    assert.equal(resolvePostLoginDestination({ profile: both, nextPath: page, oauthNextPath: null, preAuthIntent }), page, page + " " + preAuthIntent);
    assert.equal(workspaceRedirect(both, page.split("?")[0]), null, "and the app lets them stay there: " + page);
  }
});

// The whole trip, through the real callback route: tests/workspaces/oauthReturn.mjs
test("Google and Apple return with the page when the learner door was used", () => {
  for (const page of learning.filter(page => page !== "/learn")) {
    const back = new URL("https://example.invalid/auth/callback?" + new URLSearchParams({ intent: "learner", next: page }));
    const params = resolveAuthCallbackParams(back, { get: () => undefined });
    assert.equal(resolveOAuthCallbackRedirect({ ...params, role: "teacher", profile: both }), page, page);
  }
});

test("the learner door opens the learning side, never the companion choice again", () => {
  const params = resolveAuthCallbackParams(new URL("https://example.invalid/auth/callback?intent=learner"), { get: () => undefined });
  assert.equal(resolveOAuthCallbackRedirect({ intent: params.intent, next: params.next, role: "teacher", profile: both }), "/learn");
});

test("a teaching profile in progress doesn't hide their lessons", () => {
  const started = { ...both, teacher_onboarding_complete: false };
  assert.equal(resolvePostLoginDestination({ profile: started, nextPath: "/student/payments" }), "/student/payments");
  assert.equal(resolvePostLoginDestination({ profile: started, nextPath: "/dashboard" }), "/onboarding/teacher");
});

test("nothing changes for someone who only teaches, only learns, or administers", () => {
  for (const page of ["/student/search", "/student/payments", "/student/learners"]) {
    assert.equal(resolvePostLoginDestination({ profile: teaches, nextPath: page }), "/dashboard");
    assert.equal(resolvePostLoginDestination({ profile: { ...both, student_onboarding_consent_version: "old" }, nextPath: page }), "/dashboard");
    assert.equal(resolvePostLoginDestination({ profile: learner, nextPath: page }), page);
    assert.equal(resolvePostLoginDestination({ profile: { ...both, role: "admin" }, nextPath: page }), "/admin");
  }
  for (const page of ["/teacher/schedule", "/messages", "/teacher/profile/sofia"]) assert.equal(resolvePostLoginDestination({ profile: both, nextPath: page }), page);
  for (const unsafe of ["https://evil.example/student/payments", "//evil.example/student/payments", "/student/unknown", "/student/payments/../../admin"])
    assert.equal(/^\/(dashboard|learn)$/.test(resolvePostLoginDestination({ profile: both, nextPath: unsafe })), true, unsafe);
});

test("learner emails open the learning side; teacher emails keep the teaching side", () => {
  const mail = readFileSync("lib/email/templates/booking.ts", "utf8");
  const link = (name: string) => mail.slice(mail.indexOf("function " + name)).match(/ctaUrl: `\$\{base\}([^`]*)`/)?.[1].split("?")[0];
  for (const [name, page] of [["sendBookingConfirmedStudent", "/learn"], ["sendLessonReminderStudent", "/learn"], ["sendBookingDeclinedStudent", "/student/search"],
    ["sendBookingCancelledStudent", "/student/payments"], ["sendPostClassReviewRequest", "/student/progress"]]) {
    assert.equal(link(name), page);
    assert.equal(workspaceRedirect(both, page), null, "opens for someone who also teaches");
    assert.ok([null, "/dashboard"].includes(workspaceRedirect(learner, page)), "and for a learner");
  }
  for (const [name, page] of [["sendBookingConfirmedTeacher", "/dashboard"], ["sendLessonReminderTeacher", "/dashboard"], ["sendBookingCancelledTeacherEmail", "/teacher/schedule"]]) assert.equal(link(name), page);
});

test("registering as a teacher keeps the learning project visible", () => {
  for (const file of ["components/StudentDashboard.tsx", "app/(app)/student/search/page.tsx"]) assert.doesNotMatch(readFileSync(file, "utf8"), /role === "student" && <StudentLearningProject/);
  assert.ok(existsSync("supabase/migrations/20261229190000_learning_project_for_teachers_who_learn.sql"));
});
