/**
 * Uruguay trip pilot storage: a trip is applied only once it is saved.
 * With storage full, the pass balance stays and "Try again" replays the trip.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://pratiqo.example/yo/langues/espagnol/voyage" });
const bindings = {
  window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement,
  Event: dom.window.Event, StorageEvent: dom.window.StorageEvent, localStorage: dom.window.localStorage,
  requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0), cancelAnimationFrame: (id: number) => clearTimeout(id),
  IS_REACT_ACT_ENVIRONMENT: true,
};
for (const [key, value] of Object.entries(bindings)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
const { renderHook, act, cleanup } = require("@testing-library/react") as typeof import("@testing-library/react");
const { useUruguayTrip } = require("@/components/yo/spanish/useUruguayTrip") as typeof import("@/components/yo/spanish/useUruguayTrip");
const { TRIP_STORAGE_KEY, WELCOME_PASSES, parseTrip, travel } = require("@/lib/yo/spanish/uruguayTrip") as typeof import("@/lib/yo/spanish/uruguayTrip");

const storage = dom.window.Storage.prototype;
const realSetItem = storage.setItem;
const tick = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });

test("a full storage keeps the pass balance, reports it, and a retry spends exactly one pass", async () => {
  localStorage.clear();
  const { result } = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(result.current.ready, true);

  storage.setItem = function () { throw new dom.window.DOMException("full", "QuotaExceededError"); };
  let ok = true;
  act(() => { ok = result.current.update(state => travel(state, "palacio-salvo", 1)); });
  assert.equal(ok, false, "travel is not confirmed");
  assert.equal(result.current.trip.passes, WELCOME_PASSES, "no pass spent");
  assert.equal(result.current.trip.visited.length, 0, "Yoppo stays at the start");
  assert.ok(result.current.saveFailure, "the failure is reported with a retry");

  storage.setItem = realSetItem;
  act(() => { ok = result.current.saveFailure!.retry(); });
  assert.equal(ok, true);
  assert.equal(result.current.trip.passes, WELCOME_PASSES - 1);
  assert.equal(result.current.saveFailure, null);
  assert.equal(parseTrip(localStorage.getItem(TRIP_STORAGE_KEY)).visited[0]?.stop, "palacio-salvo", "the stop page will find the saved trip");

  act(() => { result.current.saveFailure?.retry(); result.current.update(state => travel(state, "palacio-salvo", 2)); });
  assert.equal(result.current.trip.passes, WELCOME_PASSES - 1, "a second tap or a return spends nothing");
  cleanup();
});

test("a write that cannot be read back is 'unverified', then resumes the paid stop without a second charge", async () => {
  localStorage.clear();
  const { result } = renderHook(() => useUruguayTrip());
  await tick();
  const realGetItem = storage.getItem;
  let failNextRead = false;
  storage.setItem = function (key: string, value: string) { realSetItem.call(this, key, value); failNextRead = true; };
  storage.getItem = function (key: string) {
    if (failNextRead) { failNextRead = false; throw new dom.window.DOMException("busy", "UnknownError"); }
    return realGetItem.call(this, key);
  };
  let ok = true;
  act(() => { ok = result.current.update(state => travel(state, "palacio-salvo", 1)); });
  assert.equal(ok, false);
  assert.equal(result.current.saveFailure?.kind, "unverified");
  assert.equal(result.current.verifying, true, "the UI checks instead of claiming nothing was spent");
  assert.equal(parseTrip(realGetItem.call(localStorage, TRIP_STORAGE_KEY)).passes, WELCOME_PASSES - 1, "the pass was in fact spent");

  storage.setItem = realSetItem;
  storage.getItem = realGetItem;
  act(() => { ok = result.current.saveFailure!.retry(); });
  assert.equal(ok, true, "the check confirms the trip");
  assert.equal(result.current.verifying, false);
  assert.equal(result.current.trip.passes, WELCOME_PASSES - 1, "resumed at the paid stop: still one pass spent");
  assert.equal(result.current.trip.visited[0]?.stop, "palacio-salvo");
  cleanup();
});

test("reopening with an unreadable save never resets or overwrites the trip", async () => {
  const done = { version: 1, passes: 3, visited: [{ stop: "palacio-salvo", at: 1 }, { stop: "mercado-del-puerto", at: 2 }], stamped: ["palacio-salvo", "mercado-del-puerto"] };
  localStorage.clear();
  realSetItem.call(localStorage, TRIP_STORAGE_KEY, JSON.stringify(done));
  const realGetItem = storage.getItem;
  storage.getItem = function () { throw new dom.window.DOMException("busy", "UnknownError"); };
  const { result } = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(result.current.verifying, true, "an unreadable save is unknown, not a new learner");
  let ok = true;
  act(() => { ok = result.current.update(state => travel(state, "palacio-salvo", 3)); });
  assert.equal(ok, false, "no write while the balance is unknown");
  assert.equal(realGetItem.call(localStorage, TRIP_STORAGE_KEY), JSON.stringify(done), "the save is untouched");

  storage.getItem = realGetItem;
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 1300)); });
  assert.equal(result.current.verifying, false);
  assert.equal(result.current.trip.passes, 3);
  assert.equal(result.current.trip.visited.length, 2);
  assert.equal(result.current.trip.stamped.length, 2);
  cleanup();
});
