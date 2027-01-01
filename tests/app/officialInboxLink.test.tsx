import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import * as React from "react";

const require = createRequire(`${process.cwd()}/package.json`);
const { JSDOM } = require("jsdom");
const { window } = new JSDOM("<!doctype html><body></body>", {
  pretendToBeVisual: true,
  url: "https://www.pratiqo.ca/yo",
});
for (const key of ["document", "navigator", "HTMLElement", "MutationObserver", "self", "window"]) {
  Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
}
Object.assign(globalThis, { React, IS_REACT_ACT_ENVIRONMENT: true });
let viewer: { id: string; is_anonymous?: boolean } | null = null;
let sessionId = "first";
function stub(name: string, exports: object) {
  const id = require.resolve(name);
  require.cache[id] = { id, filename: id, loaded: true, exports } as NodeModule;
}
stub("./components/AuthProvider", { useAuth: () => ({ user: viewer }) });
stub("./lib/supabase", {
  getSupabaseClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: sessionId }, access_token: "test-" + sessionId } } }) },
  }),
});

const { act, render, cleanup } = require("@testing-library/react") as typeof import("@testing-library/react");
const { OfficialInboxLink, AdminInboxBadge } = require("./components/inbox/OfficialInboxLink") as typeof import("@/components/inbox/OfficialInboxLink");

function Sites() {
  return <>
    <OfficialInboxLink from="yo" locale="fr" />
    <OfficialInboxLink from="cafe" locale="es" />
    <OfficialInboxLink from="pratiqo" locale="en" />
    <OfficialInboxLink from="messages" locale="en" expanded />
    <AdminInboxBadge />
  </>;
}

test("official inbox links share one count per account and keep admin replies separate", async () => {
  const requests: [string, string | null][] = [];
  let memberUnread = 101;
  let offline = false;
  globalThis.fetch = async (url, options) => {
    requests.push([String(url), new Headers(options?.headers).get("Authorization")]);
    return offline ? new Response(null, { status: 503 }) :
      Response.json({ unread: String(url).includes("admin") ? 7 : memberUnread });
  };
  const changeViewer = async (next: typeof viewer) => {
    viewer = next;
    await act(async () => { ui.rerender(<Sites />); });
  };
  const ui = render(<Sites />);
  try {
    assert.equal(ui.container.childElementCount, 0);
    await changeViewer({ id: "guest", is_anonymous: true });
    assert.equal(ui.container.childElementCount, 0);
    assert.equal(requests.length, 0);
    await changeViewer({ id: "first" });
    assert.deepEqual(requests, [
      ["/api/inbox?view=unread", "Bearer test-first"],
      ["/api/admin/messages?view=unread", "Bearer test-first"],
    ]);
    const links = ui.getAllByRole("link");
    assert.deepEqual(links.map(link => link.getAttribute("href")), [
      "/account/inbox?from=yo&lang=fr", "/account/inbox?from=cafe&lang=es",
      "/account/inbox?from=pratiqo&lang=en", "/account/inbox?from=messages&lang=en",
    ]);
    assert.deepEqual(links.map(link => link.getAttribute("aria-label")), [
      "Messages de l’équipe Pratiqo, 101 non lus", "Mensajes del equipo de Pratiqo, 101 sin leer",
      "Messages from the Pratiqo team, 101 unread", "Messages from the Pratiqo team, 101 unread",
    ]);
    assert.equal(ui.getAllByText("99+").length, 4);
    assert.ok(ui.getByText("7 non lus"));
    memberUnread = 0;
    await act(async () => { window.dispatchEvent(new window.Event("pratiqo:inbox-changed")); });
    assert.equal(ui.queryAllByText("99+").length, 0);
    assert.equal(requests.length, 4);
    await changeViewer({ id: "second" });
    assert.equal(requests.length, 4, "never forward a previous account’s token");
    assert.equal(ui.queryByText("7 non lus"), null);
    sessionId = "second";
    memberUnread = 1;
    window.__PRATIQO_NATIVE_APP__ = true;
    await act(async () => { window.dispatchEvent(new window.Event("focus")); });
    assert.equal(requests.length, 6);
    assert.equal(requests[4][1], "Bearer test-second");
    assert.ok(ui.getByRole("link", { name: /1 non lu$/ }));
    assert.equal(links[3].getAttribute("href"), "/account/inbox?from=pratiqo&lang=en");
    offline = true;
    await act(async () => { window.dispatchEvent(new window.Event("focus")); });
    assert.equal(ui.getAllByRole("link").length, 4);
    assert.equal(ui.queryByText("7 non lus"), null);
    await changeViewer(null);
    assert.equal(ui.container.childElementCount, 0);
    window.dispatchEvent(new window.Event("focus"));
    assert.equal(requests.length, 8, "listeners removed at logout");
  } finally {
    cleanup();
    window.close();
  }
});
