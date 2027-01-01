import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import * as React from "react";

const req = createRequire(process.cwd() + "/package.json");
const { JSDOM } = req("jsdom");
const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://inbox.invalid/admin/messages" });
for (const key of ["document", "navigator", "HTMLElement", "MutationObserver", "self", "window"]) {
  Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
}
Object.assign(globalThis, { React, IS_REACT_ACT_ENVIRONMENT: true });
function substitute(name: string, exports: object) {
  const id = req.resolve(name);
  req.cache[id] = { id, filename: id, loaded: true, exports } as NodeModule;
}

const session = { user: { id: "staff" }, access_token: "fake-token" };
type Listener = (event: string, value: typeof session | null) => void;
let notify: Listener;
const reads: string[] = [];
const client = {
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange(listener: Listener) {
      notify = listener;
      listener("INITIAL_SESSION", { ...session, user: { ...session.user } });
      return { data: { subscription: { unsubscribe() {} } } };
    },
  },
  from(table: string) {
    reads.push(table);
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({
      data: table === "profiles" ? { id: "staff", role: "admin" } : null, error: null,
    }) }) }) };
  },
};
substitute("next/navigation", { usePathname: () => "/admin/messages" });
substitute("./lib/supabase", { getSupabaseClient: () => client });
substitute("./lib/seed", { seedStudentProgress: () => assert.fail("Unexpected student setup") });
const { render, cleanup, act } = req("@testing-library/react") as typeof import("@testing-library/react");
const { AuthProvider, useAuth } = req("./components/AuthProvider") as typeof import("@/components/AuthProvider");

function State() {
  const { user, profile, profileHydrated, loading } = useAuth();
  return <p>{[user?.id ?? "guest", profile?.role ?? "none", profileHydrated, loading].join("/")}</p>;
}

test("admin inbox cold start hydrates once without reading student locations and clears on sign-out", async t => {
  t.after(() => { cleanup(); window.close(); });
  const ui = render(<AuthProvider><State /></AuthProvider>);
  await ui.findByText("staff/admin/true/false");
  // Flush a deferred auth callback as well as the initial session lookup.
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  assert.deepEqual(reads, ["profiles"]);
  await act(async () => { notify("SIGNED_OUT", null); });
  await ui.findByText("guest/none/false/false");
  assert.deepEqual(reads, ["profiles"]);
});
