import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { alertOwner, markAlertOwner, reconcileAlertOwner } from "@/lib/inboxAlertDevice";

const req = createRequire(process.cwd() + "/package.json");
const { JSDOM } = req("jsdom");
const { window } = new JSDOM("<!doctype html><body></body>", {
  url: "https://inbox.invalid/account/inbox", pretendToBeVisual: true,
});
for (const key of ["document", "navigator", "HTMLElement", "MutationObserver", "self", "window"]) {
  Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
}
Object.assign(globalThis, { React, IS_REACT_ACT_ENVIRONMENT: true });
let actor = "first";
const id = req.resolve("./lib/supabase");
req.cache[id] = { id, filename: id, loaded: true, exports: {
  getSupabaseClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: actor }, access_token: actor } } }) },
  }),
} } as NodeModule;
req.extensions[".css"] = mod => { mod.exports = {}; };
const { act, render, cleanup, fireEvent, screen, waitFor, configure } = req("@testing-library/react") as typeof import("@testing-library/react");
const Alerts = req("./components/team-inbox/InboxAlerts.tsx").default as typeof import("@/components/team-inbox/InboxAlerts").default;
configure({ asyncUtilTimeout: 8000 });

test("private device alerts require an opt-in and never follow an account switch", async t => {
  const original = global.fetch;
  t.after(() => { cleanup(); window.close(); global.fetch = original; });
  let prompts = 0, subscriptions = 0, revoked = 0, closed = 0;
  let current: { endpoint: string; unsubscribe: () => Promise<boolean> } | null = null;
  const notification = { permission: "default", requestPermission: async () => {
    prompts++; notification.permission = "granted"; return "granted";
  }};
  window.isSecureContext = true;
  window.PushManager = function PushManager() {};
  window.Notification = notification;
  Object.defineProperty(globalThis, "Notification", { configurable: true, value: notification });
  const registration = {
    getNotifications: async ({ tag }: { tag: string }) => {
      assert.equal(tag, "pratiqo-inbox");
      return [{ close: () => { closed++; } }];
    },
    pushManager: {
      getSubscription: async () => current,
      subscribe: async (args: PushSubscriptionOptionsInit) => {
        assert.ok(args.userVisibleOnly);
        assert.ok(args.applicationServerKey instanceof Uint8Array);
        subscriptions++;
        current = { endpoint: "https://example.invalid/push/" + subscriptions,
          unsubscribe: async () => { revoked++; current = null; return true; } };
        return current;
      },
    },
  };
  window.navigator.serviceWorker = { ready: Promise.resolve(registration), getRegistration: async () => registration };
  let enabled = true, serverSubscribed = false, fail = false;
  const requests: string[] = [];
  global.fetch = async (url, options) => {
    assert.equal(url, "/api/inbox/alerts");
    assert.equal(options?.cache, "no-store");
    const auth = new Headers(options.headers).get("authorization");
    const value = JSON.parse(String(options.body || "{}"));
    requests.push(auth + " " + (value.action || "config"));
    if (!value.action) return Response.json({ enabled, publicKey: enabled ? "BAAB" : null });
    assert.deepEqual(Object.keys(value).sort(), ["action", "endpoint"]);
    assert.ok(value.endpoint.startsWith("https://example.invalid/push/"));
    if (fail) return Response.json({}, { status: 503 });
    if (value.action === "subscribe") serverSubscribed = true;
    if (value.action === "unsubscribe") serverSubscribed = false;
    return Response.json({ subscribed: serverSubscribed });
  };

  const show = async () => {
    await act(async () => { render(<Alerts actor={actor} language="en"/>); });
  };
  const click = async (name: string) => {
    await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  };
  window.__PRATIQO_NATIVE_APP__ = true;
  await show();
  assert.equal(requests.length, 0);
  cleanup();
  window.__PRATIQO_NATIVE_APP__ = false;
  enabled = false;
  await show();
  assert.equal(screen.queryByRole("button"), null);
  assert.equal(prompts, 0);
  cleanup();

  enabled = true;
  Object.defineProperty(window.navigator, "userAgent", { value: "iPhone", configurable: true });
  await show();
  assert.ok(screen.getByText(/Add to Home Screen/));
  assert.equal(screen.queryByRole("button"), null);
  cleanup();
  window.navigator.standalone = true;
  await show();
  assert.equal(prompts, 0);
  assert.equal(subscriptions, 0);
  await click("Turn on alerts");
  assert.equal(prompts, 1);
  assert.equal(subscriptions, 1);
  assert.equal(alertOwner(), "first");
  assert.ok(serverSubscribed);
  cleanup();

  enabled = false;
  await show();
  await click("Turn off alerts");
  assert.equal(revoked, 1);
  assert.equal(closed, 1);
  assert.equal(alertOwner(), null);
  assert.equal(serverSubscribed, false);
  cleanup();

  enabled = true;
  await show();
  fail = true;
  await click("Turn on alerts");
  assert.equal(revoked, 2);
  assert.equal(alertOwner(), null);
  assert.ok(screen.getByRole("alert"));
  fail = false;
  await click("Turn on alerts");
  cleanup();
  await show();
  assert.ok(requests.includes("Bearer first status"));
  assert.equal(subscriptions, 3);
  cleanup();

  actor = "second";
  await reconcileAlertOwner(actor, { id: "first", token: "first" });
  assert.equal(requests.at(-1), "Bearer first unsubscribe");
  assert.equal(revoked, 3);
  await show();
  assert.equal(subscriptions, 3);
  assert.equal(alertOwner(), null);
  await click("Turn on alerts");
  assert.equal(alertOwner(), "second");
  cleanup();
  const logoutAt = requests.length;
  await Promise.all([
    reconcileAlertOwner(null, { id: "second", token: "second" }),
    reconcileAlertOwner(null, { id: "second", token: "second" }),
  ]);
  assert.equal(requests.length, logoutAt + 1);
  assert.equal(requests.at(-1), "Bearer second unsubscribe");
  assert.equal(alertOwner(), null);
  assert.equal(revoked, 4);
  assert.equal(closed, 4);

  markAlertOwner("first");
  await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4]) });
  const start = requests.length;
  await show();
  await waitFor(() => assert.equal(revoked, 5));
  assert.deepEqual(requests.slice(start), ["Bearer second config"]);
  assert.equal(alertOwner(), null);
  cleanup();

  // A changed public key cannot silently extend the old opt-in.
  markAlertOwner("second");
  const stale = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4]) });
  Object.assign(stale, { options: { applicationServerKey: new Uint8Array([6,7,8]).buffer } });
  serverSubscribed = true;
  await show();
  assert.equal(alertOwner(), null);
  assert.equal(revoked, 6);
  assert.equal(serverSubscribed, false);
  assert.ok(screen.getByRole("button", { name: "Turn on alerts" }));
  cleanup();

  notification.permission = "denied";
  await act(async () => { render(<Alerts actor={actor} language="es"/>); });
  assert.ok(screen.getByText(/Permite las notificaciones/));
  assert.equal(prompts, 1);
  cleanup();
  delete window.PushManager;
  await show();
  assert.equal(screen.queryByRole("button"), null);
});
