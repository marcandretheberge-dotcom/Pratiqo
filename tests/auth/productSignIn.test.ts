import assert from "node:assert/strict";
import { test } from "node:test";
import { productArrivalPath, productForPath, productHome, productLoginHref, productReturnPath, YO_ACCOUNT_PATH } from "@/lib/auth/productReturn";
import { clearProductAttempt, rememberProductAttempt, resumeOAuthCallback } from "@/lib/auth/productOAuthAttempt";
import { buildLoginHrefForProtectedReturn } from "@/lib/auth/preAuthOnboardingIntent";
import { resolveAuthCallbackParams } from "@/lib/auth/pendingOnboardingIntent";
import { resolvePostLoginDestination } from "@/lib/auth/authenticatedLoginDestination";
import { resolveOAuthCallbackRedirect } from "@/lib/auth/oauthCallbackRedirect";

const origin = "https://pratiqo.test";
const lesson = "/yo/langues/italien/parcours/u01?lang=en&lecon=u01-l01&activite=u01-l01-a01&mission=continue#exercice";
const invite = "/cafe?" + new URLSearchParams({ salon: "f0000001-0000-4000-8000-000000000001", language: "it", yoReturn: lesson });
const teacherCookie = { get: (key: string) => key === "pratiqo_poi" ? { value: "teacher" } : undefined };

for (const path of ["/account/inbox", invite, lesson, "/cafe/appels/abc", "/yo/mon-parcours?demo=cours&step=2"]) {
  for (const role of ["student", "teacher", "admin"] as const) {
    test(`${role} resumes ${path.split("?")[0]} with a new or incomplete marketplace profile`, () => {
      const link = new URL(productLoginHref(path), origin);
      link.searchParams.set("intent", "student"); // Previously distributed reservation link.
      const state = resolveAuthCallbackParams(link, teacherCookie);
      assert.equal(state.intent, null);
      assert.equal(state.next, path);
      const profile = { role, teacher_onboarding_complete: false, companion_chosen: false };
      const expected = productArrivalPath(path);
      assert.equal(resolveOAuthCallbackRedirect({ ...state, role, profile }), expected);
      assert.equal(resolvePostLoginDestination({ nextPath: path, preAuthIntent: "teacher", profile }), expected);
      if (path === lesson) assert.equal(new URL(expected, origin).searchParams.get("reprendre"), lesson);
    });
  }
}

for (const city of ["bologne", "montevideo"]) {
  test(city + " resumes through the Yo progress consent gate after sign-in", () => {
    const path = "/voyages/" + city + "/index.html";
    const link = new URL(productLoginHref(path), origin);
    assert.equal(link.pathname, "/login");
    assert.equal(link.searchParams.get("next"), path);
    const state = resolveAuthCallbackParams(link, teacherCookie);
    assert.equal(state.next, path);
    assert.equal(state.intent, null);
    const gate = YO_ACCOUNT_PATH + "?" + new URLSearchParams({ reprendre: path });
    assert.equal(resolveOAuthCallbackRedirect({ ...state, role: "student", profile: null }), gate);
    assert.equal(resolvePostLoginDestination({ nextPath: path, profile: { role: "teacher" } }), gate);
    assert.equal(productReturnPath(new URL(gate, origin).searchParams.get("reprendre")), path);
  });
}

test("static journey returns reject other files, nested links and extra parameters", () => {
  const path = "/voyages/bologne/index.html";
  for (const invalid of ["/voyages/session.html", "/voyages/other/index.html", "/voyages/bologne/",
    "/voyages/bologne/../index.html", "/voyages/%62ologne/index.html", "/voyages/montevideo/index.html/",
    "//other.test" + path, origin + path, path + "?next=/admin", path + "#private"]) {
    assert.equal(productReturnPath(invalid), null);
  }
  assert.equal(productReturnPath("/cafe?yoReturn=" + encodeURIComponent(path)), "/cafe");
});

test("an expired inbox session returns to the account inbox without marketplace onboarding", () => {
  const inbox = "/account/inbox";
  const raw = inbox + "?thread=123&next=%2Fadmin&recipient=someone&lang=es#private";
  const login = new URL(buildLoginHrefForProtectedReturn(inbox), origin);
  assert.equal(login.pathname, "/login");
  assert.equal(login.searchParams.get("next"), inbox);
  assert.equal(productForPath(inbox), "inbox");
  assert.equal(productHome("inbox"), inbox);
  assert.equal(productArrivalPath(raw), inbox);
  assert.equal(productLoginHref(raw), "/login?next=%2Faccount%2Finbox");
  const callback = new URL("/auth/callback", origin);
  callback.search = new URLSearchParams({ next:raw, role:"teacher", intent:"teacher" }).toString();
  const state = resolveAuthCallbackParams(callback, teacherCookie);
  assert.deepEqual(state, { next:inbox, role:null, intent:null, ref:null });
  assert.equal(resolveOAuthCallbackRedirect({ ...state, profile:null, role:"student" }), inbox);
  assert.equal(resolvePostLoginDestination({ profile:null, nextPath:raw, preAuthIntent:"teacher" }), inbox);
  assert.equal(productReturnPath("/cafe?yoReturn=%2Faccount%2Finbox"), "/cafe");
  for (const path of ["/account", "/account/delete", "/account/inbox/", "/account/inbox/other",
    "/account/inbox-hack", "/account/inbox/../admin", "/account/%69nbox", "/account/inbox%2Fadmin",
    "//example.test/account/inbox", "https://example.test/account/inbox", "/account/inbox\\admin"]) {
    assert.equal(productReturnPath(path), null);
  }
  assert.equal(productHome("account/inbox"), null);
});

test("courses using English lesson and activity keys resume the selected exercise", () => {
  const path = "/yo/langues/allemand/parcours/u01?lang=fr&lesson=lesson-2&activity=listen-3";
  const next = new URL(productLoginHref(path), origin).searchParams.get("next");
  assert.equal(next, path);
  const destination = resolvePostLoginDestination({ nextPath: next, profile: { role: "teacher" } });
  assert.equal(new URL(destination, origin).searchParams.get("reprendre"), path);
});

test("old personal hub bookmarks keep their state outside the marketplace", () => {
  assert.equal(productReturnPath("/student/yopratiqo/?step=2"), YO_ACCOUNT_PATH + "?step=2");
  assert.equal(productArrivalPath(YO_ACCOUNT_PATH + "?step=2"), YO_ACCOUNT_PATH + "?step=2");
});

test("return paths carry only recognized product navigation fields", () => {
  for (const path of [null, 42, "/dashboard", "/student/settings", "/yogurt", "//other.test", "/cafe/../admin", "/yo/%2e%2e/admin"]) {
    assert.equal(productReturnPath(path), null);
  }
  assert.equal(productReturnPath("/yo?code=private&lang=en"), "/yo?lang=en");
  assert.equal(productReturnPath("/cafe?yoReturn=https%3A%2F%2Fexample.org"), "/cafe");
  assert.equal(productReturnPath("/cafe?yoReturn=%2Fcafe"), "/cafe");
  assert.equal(productReturnPath("/cafe?yoReturn=%2Fyo%3FyoReturn%3D%252Fyo"), "/cafe");
});

test("each returning tab restores its own product and referral when the provider omits parameters", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const entries = new Map<string, string>();
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  }});
  try {
    const id = rememberProductAttempt(invite, "friend");
    assert.ok(id);
    const recovery = (input: string) => new URL(resumeOAuthCallback(new URLSearchParams(input), "teacher"), origin).searchParams;
    assert.equal(recovery("product=yo&attempt=other").get("next"), "/yo");
    assert.equal(recovery("product=cafe&attempt=other").get("next"), "/cafe");
    const actual = recovery("ticket=local-test-code");
    assert.equal(actual.get("next"), invite);
    assert.equal(actual.get("ref"), "friend");
    assert.equal(actual.get("intent"), null);
    assert.equal(actual.get("code"), "local-test-code");
    assert.equal(entries.size, 0);
    assert.equal(recovery("product=cafe").get("next"), "/cafe");
    const inboxId = rememberProductAttempt("/account/inbox");
    assert.ok(inboxId);
    const resumed = recovery("ticket=local-test-code&product=inbox&attempt=" + inboxId);
    assert.equal(resumed.get("next"), "/account/inbox");
    assert.equal(resumed.get("intent"), null);
    assert.equal(entries.size, 0);
    assert.equal(recovery("product=inbox").get("next"), "/account/inbox");
    rememberProductAttempt("/account/inbox");
    assert.equal(recovery("ticket=local-test-code").get("next"), "/account/inbox");
    rememberProductAttempt(lesson);
    for (const [key, value] of entries) entries.set(key, JSON.stringify({ ...JSON.parse(value), expires: 1 }));
    assert.equal(recovery("").get("next"), "/yo");
    clearProductAttempt();
    assert.equal(recovery("").get("intent"), "teacher");
  } finally {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("deliberate marketplace entry still starts or resumes the role-specific flow", () => {
  assert.equal(resolveAuthCallbackParams(new URL("/auth/callback?intent=teacher", origin), teacherCookie).next, "/onboarding/teacher");
  assert.equal(resolveAuthCallbackParams(new URL("/auth/callback?intent=student", origin), teacherCookie).next, "/student/choose-companion");
  assert.equal(resolvePostLoginDestination({ profile: { role: "student", dashboard: {} }, preAuthIntent: "teacher" }), "/onboarding/choose-role?intent=teacher");
  assert.equal(resolvePostLoginDestination({ profile: { role: "teacher", teacher_onboarding_complete: false }, preAuthIntent: "teacher" }), "/onboarding/teacher");
});
