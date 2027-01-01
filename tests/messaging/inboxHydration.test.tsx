import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import * as React from "react";

const req = createRequire(process.cwd() + "/package.json");
const { JSDOM } = req("jsdom");
const pathname = "/admin/messages";
const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://inbox.invalid" + pathname });
for (const key of ["document", "navigator", "HTMLElement", "MutationObserver", "self", "window"]) {
  Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
}
Object.assign(globalThis, { React, IS_REACT_ACT_ENVIRONMENT: true });

const redirects: string[] = [];
const router = { replace: (to: string) => redirects.push(to) };
const user = { id: "staff" };
let auth = { user: user as typeof user | null, loading: false, profile: null as { role: string | null } | null,
  profileHydrated: false, profileSyncError: false };
function substitute(name: string, exports: object) {
  const id = req.resolve(name);
  req.cache[id] = { id, filename: id, loaded: true, exports } as NodeModule;
}
substitute("next/navigation", { usePathname: () => pathname, useRouter: () => router });
substitute("./lib/locale-context", { useLocale: () => ({ locale: "en" }) });
substitute("./components/AuthProvider", { useAuth: () => auth });
substitute("./components/AppShell", { AppShell: ({ children }: React.PropsWithChildren) => <main>{children}</main> });
substitute("./components/loading/AppSkeletons", { AppShellLoadingSkeleton: () => <div role="status" /> });
const { render, cleanup } = req("@testing-library/react") as typeof import("@testing-library/react");
const { AuthenticatedShell } = req("./components/AuthenticatedShell") as typeof import("@/components/AuthenticatedShell");

test("admin messages wait for role hydration and keep the existing onboarding and login guards", t => {
  t.after(() => { cleanup(); window.close(); });
  const shell = () => <AuthenticatedShell>Team inbox</AuthenticatedShell>;
  const ui = render(shell());
  assert.deepEqual(redirects, []);
  assert.equal(ui.queryByText("Team inbox"), null);

  auth = { ...auth, profileSyncError: true };
  ui.rerender(shell());
  assert.deepEqual(redirects, []);
  assert.ok(ui.getByRole("button", {name: "Try again"}));
  assert.equal(ui.queryByText("Team inbox"), null);

  auth = { ...auth, profile: { role: "admin" }, profileHydrated: true, profileSyncError: false };
  ui.rerender(shell());
  assert.deepEqual(redirects, []);
  assert.ok(ui.getByText("Team inbox"));

  auth = { ...auth, profile: { role: null } };
  ui.rerender(shell());
  assert.deepEqual(redirects.splice(0), ["/onboarding/choose-role"]);

  auth = { ...auth, user: null, profile: null, profileHydrated: false };
  ui.rerender(shell());
  assert.equal(ui.queryByText("Team inbox"), null);
  assert.equal(redirects.length, 1);
  const redirect = new URL(redirects[0], window.location.origin);
  assert.equal(redirect.pathname, "/login");
  assert.equal(redirect.searchParams.get("next"), pathname);
});
