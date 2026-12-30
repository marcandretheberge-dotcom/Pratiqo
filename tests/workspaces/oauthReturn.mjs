// Signs in with Google or Apple from start to finish: the link the login page builds, the address
// that comes back, and the real callback route. Supabase is a stand-in; nothing leaves this computer.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const load = createRequire(import.meta.url);
load("tsx/cjs");
const { NextResponse } = load("next/server");
const { resolveLoginOAuthNextPath, resolvePreAuthIntent } = load("../../lib/auth/preAuthOnboardingIntent.ts");
const { buildOAuthCallbackUrl } = load("../../lib/auth/oauthCallback.ts");
const { STUDENT_ONBOARDING_CONSENT_VERSION: version } = load("../../lib/auth/studentOnboardingConsent.ts");
const { workspaceRedirect } = load("../../lib/auth/workspaces.ts");

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-only";
const origin = "https://www.pratiqo.ca";
const learner = { role: "student", companion_chosen: true, teacher_onboarding_complete: false, dashboard: { onboarding_role_confirmed: true },
  welcome_student_email_sent_at: "2026-12-01", student_onboarding_consent_completed_at: "2026-12-01", student_onboarding_consent_version: version };
const both = { ...learner, role: "teacher", teacher_onboarding_complete: true };
const teaches = { ...both, companion_chosen: false, student_onboarding_consent_completed_at: null, student_onboarding_consent_version: null };
const newcomer = { ...learner, companion_chosen: false, student_onboarding_consent_completed_at: null, student_onboarding_consent_version: null };

let profile, cookies = {}, saved;
const table = () => { const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: profile, error: null }), single: async () => ({ data: profile, error: null }),
  upsert: async row => { saved = row; return { error: null }; } }; return query; };
const stands = {
  "@supabase/auth-helpers-nextjs": { createServerClient: () => ({ auth: { exchangeCodeForSession: async () => ({ error: null }), getUser: async () => ({ data: { user: { id: "u", email: "ana@example.invalid", user_metadata: {} } } }) } }) },
  "next/headers": { cookies: async () => ({ get: name => cookies[name] && { value: cookies[name] }, getAll: () => [] }) },
  "next/server": { NextResponse },
  "@/lib/supabaseAdmin": { getSupabaseAdmin: () => ({ from: table, auth: { admin: { updateUserById: async () => ({}) } } }) },
  "@/lib/credits": { awardCredit: async () => assert.fail("no credit here") },
  "@/lib/email": { sendWelcomeStudent: async () => assert.fail("no email here") },
  "@/lib/auth/authFlowDiagnostics": { logAuthFlowDecision() {} },
  "@/lib/teachers/ensureTeacherProfileRow": { ensureTeacherProfileRow: async () => ({}) },
};
const code = ts.transpileModule(fs.readFileSync("app/auth/callback/route.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const route = { exports: {} };
new Function("require", "module", "exports", code)(name => stands[name] ?? load(name.replace("@/", "../../") + ".ts"), route, route.exports);

/** What the person sees after signing in from /login?intent=…&next=… */
async function signIn(who, door, next, stripped = false) {
  profile = who; saved = null;
  const intent = resolvePreAuthIntent(door, null, next);
  cookies = { pratiqo_poi: intent };
  const back = new URL(buildOAuthCallbackUrl(origin, { intent: door, next: resolveLoginOAuthNextPath(null, next, door) }));
  if (stripped) back.searchParams.delete("intent"); // The marker cookie still says which door was used.
  back.searchParams.set("code", "one-time");
  const answer = await route.exports.GET(new Request(back));
  const to = new URL(answer.headers.get("location"));
  assert.equal(to.origin, origin, "never leaves the site");
  assert.equal(saved.role, who.role, "signing in never changes the account type");
  return to.pathname + to.search;
}

const wanted = ["/student/search?openTeacher=sofia", "/student/payments", "/student/learners", "/student/progress?review=1", "/student/packages", "/student/group-sessions",
  "/profile", "/booking/success?session_id=1", "/messages?peer=sofia", "/teacher/profile/sofia?book=1", "/group-sessions/12"];
for (const door of ["student", "learner"]) for (const page of wanted) {
  for (const stripped of [false, true]) {
    assert.equal(await signIn(both, door, page, stripped), page, "learns and teaches: " + page);
    assert.equal(await signIn({ ...both, teacher_onboarding_complete: false }, door, page, stripped), /^\/(?:messages|teacher|group)/.test(page) ? "/onboarding/teacher" : page, "teaching profile unfinished: " + page);
    assert.equal(await signIn(learner, door, page, stripped), page, "learns: " + page);
  }
  assert.equal(workspaceRedirect(both, page.split("?")[0]), null, "and the app lets them stay: " + page);
  assert.equal(await signIn(newcomer, door, page), "/student/choose-companion", "a newcomer still chooses a companion and accepts the terms first");
  assert.equal(await signIn({ ...learner, student_onboarding_consent_version: "old" }, door, page), "/student/consent", "terms that changed are accepted again");
  if (page.startsWith("/student")) for (const who of [teaches, { ...both, student_onboarding_consent_version: "old" }]) assert.equal(await signIn(who, door, page), "/dashboard", "no learner side to open");
}
for (const page of [null, "/dashboard", "/onboarding/choose-role", "/admin", "/api/secret", "https://evil.example/student/payments", "//evil.example/student/payments", "/student/payments/../../admin", "/student/unknown", "/messages/../admin", "/teacher/schedule"]) {
  assert.equal(await signIn(both, "learner", page), "/learn", "not a learner page: " + page);
  assert.equal(resolveLoginOAuthNextPath(null, page, "learner"), "/student/choose-companion");
}
assert.equal(await signIn({ ...both, role: "admin" }, "learner", "/student/payments"), "/admin");
assert.equal(await signIn({ ...both }, "teacher", "/student/payments"), "/onboarding/teacher");
console.log("PASS: Google and Apple bring people back to the page they asked for, through the real callback.");
