import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDENT_ONBOARDING_CONSENT_VERSION } from "../../lib/auth/studentOnboardingConsent";
import { learnerReady, mayEnrollTeacher, sideOf, workspaceLinks, workspaceRedirect } from "../../lib/auth/workspaces";

const learner = {
  role: "student", companion_chosen: true, student_onboarding_consent_completed_at: "2026-12-01",
  student_onboarding_consent_version: STUDENT_ONBOARDING_CONSENT_VERSION,
};
const both = { ...learner, role: "teacher" };
const registration = {
  name: "Alex", addTeaching: true, independentStatusAccepted: true, taxResponsibilityAccepted: true,
  profileAccuracyAccepted: true, privateProfileAccepted: true, tax_status_acknowledged: true,
  no_exclusivity_acknowledged: true, no_income_guarantee_acknowledged: true,
};

test("switches are ordinary URLs; only a teacher may return to teaching tools", () => {
  assert.deepEqual(workspaceLinks("teacher", "learn"), { learning:true, learn:"/learn", teach:"/dashboard" });
  assert.equal(workspaceLinks("teacher", "teach")?.learning, false);
  // Only people who teach see the switch; a learner may still open /teach from their menu.
  assert.equal(workspaceRedirect(learner, "/teach"), null);
  for (const role of ["student", "admin", "unknown", null, undefined]) assert.equal(workspaceLinks(role, "teach"), null);
  assert.equal(workspaceRedirect({role:"admin"}, "/teach"), "/dashboard");
  assert.equal(workspaceRedirect(learner, "/learn"), "/dashboard");
  assert.equal(workspaceRedirect(both, "/teach"), "/dashboard");
});

test("a teacher sees only allowlisted learner screens after companion and current consent", () => {
  for (const path of ["/student/search","/student/learners","/student/payments","/student/progress",
    "/student/packages","/student/group-sessions"]) {
    assert.equal(workspaceRedirect(both, path), null);
    assert.equal(workspaceRedirect({...both,companion_chosen:false}, path), "/learn");
    assert.equal(workspaceRedirect({...both,student_onboarding_consent_version:"old"}, path), "/learn");
  }
  assert.equal(workspaceRedirect(both,"/student/choose-companion"),"/learn");
  assert.equal(workspaceRedirect(both,"/student/search/other"),"/dashboard");
  assert.equal(workspaceRedirect(both,"/student/packages/other"),"/dashboard");
  assert.equal(workspaceRedirect(both,"/cafe"),null);
  assert.equal(workspaceRedirect(both,"/profile"),null,"their learner profile opens");
  assert.equal(workspaceRedirect({...both,companion_chosen:false},"/profile"),"/dashboard","someone who only teaches has none");
  assert.equal(learnerReady(undefined),false);
});

test("no implicit registration: all acknowledgements, actor and current learner consent are required",()=>{
  assert.equal(mayEnrollTeacher(learner, registration),true);
  for(const key of Object.keys(registration)) {
    assert.equal(mayEnrollTeacher(learner, {...registration,[key]:undefined}),false,key);
    assert.equal(mayEnrollTeacher(learner, {...registration,[key]:false}),false,key);
  }
  for(const actor of [null, both, {role:"student"}, {...learner,role:"admin"}, {...learner,role:null}]) {
    assert.equal(mayEnrollTeacher(actor, registration),false);
  }
});

test("messages, help and a teacher's public page keep the side in use; every other page has its own", () => {
  for (const shared of ["/messages", "/resolution", "/resolution/1", "/teacher/profile/sofia", "/group-sessions/1/success", "/cafe", null]) assert.equal(sideOf(shared), null, String(shared));
  for (const learn of ["/learn", "/profile", "/student/payments", "/student/learners", "/booking/success"]) assert.equal(sideOf(learn), "learn", learn);
  for (const teach of ["/dashboard", "/teacher/schedule", "/teacher/my-profile", "/teacher/progress", "/loyalty/rapport", "/upgrade", "/onboarding/teacher"]) assert.equal(sideOf(teach), "teach", teach);
});
