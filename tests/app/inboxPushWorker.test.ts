import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const worker = readFileSync("public/sw.js", "utf8");
const tag = "pratiqo-inbox";

function install(language: string) {
  const listeners = new Map<string, (event: object) => void>();
  const notifications: { title: string; options: Record<string, string> }[] = [];
  const destinations: string[] = [];
  const origin = "https://example.invalid";
  // No network or cache APIs are provided. A handler trying either will fail.
  runInNewContext(worker, {
    URL,
    self: {
      location: { origin },
      navigator: { language },
      addEventListener(name: string, fn: (event: object) => void) {
        assert.ok(!listeners.has(name));
        listeners.set(name, fn);
      },
      registration: {
        async showNotification(title: string, options: Record<string, string>) {
          notifications.push({ title, options: { ...options } });
        },
      },
      clients: {
        async openWindow(path: string) { destinations.push(path); },
      },
    },
  });
  async function dispatch(name: string, fields: object, expectedWaits: number) {
    const work: Promise<unknown>[] = [];
    const handler = listeners.get(name);
    assert.ok(handler, "missing event handler " + name);
    handler(Object.assign(fields, { waitUntil(p: Promise<unknown>) { work.push(p); } }));
    assert.equal(work.length, expectedWaits);
    await Promise.all(work);
  }
  return { dispatch, notifications, destinations, origin };
}

test("empty push uses only local strings and one stable tag, regardless of incoming data", async () => {
  for (const [locale, lang, body] of [
    ["fr-CA", "fr", "Tu as un nouveau message de l’équipe Pratiqo."],
    ["en-US", "en", "You have a new message from the Pratiqo team."],
    ["es-UY", "es", "Tienes un mensaje nuevo del equipo de Pratiqo."],
    ["de", "fr", "Tu as un nouveau message de l’équipe Pratiqo."],
  ]) {
    const { dispatch, notifications, destinations } = install(locale);
    await dispatch("push", { data: null }, 1);
    await dispatch("push", { get data() { throw new Error("Do not read a payload"); } }, 1);
    const expected = { title: "Pratiqo", options: { body, lang, icon: "/icons/icon-192.png", tag } };
    assert.deepEqual(notifications, [expected, expected]);
    assert.deepEqual(destinations, []);
  }
});

test("only inbox clicks open the protected inbox without reading a supplied destination", async () => {
  const { dispatch, destinations } = install("fr");
  let closed = 0;
  const notification = {
    tag,
    get data() { throw new Error("Do not read a destination"); },
    close() { closed++; },
  };
  await dispatch("notificationclick", { notification: { tag: "other" } }, 0);
  assert.deepEqual(destinations, []);
  await dispatch("notificationclick", { notification }, 1);
  assert.equal(closed, 1);
  assert.deepEqual(destinations, ["/account/inbox"]);
});

test("inbox pages and alerts APIs never enter the service worker cache", async () => {
  const { dispatch, origin } = install("fr");
  for (const path of ["/account/inbox", "/account/inbox?from=yo", "/api/inbox/alerts", "/api/inbox?view=detail"]) {
    await dispatch("fetch", {
      request: { method: "GET", mode: "navigate", url: origin + path },
      respondWith() { assert.fail("Protected request intercepted"); },
    }, 0);
  }
});
