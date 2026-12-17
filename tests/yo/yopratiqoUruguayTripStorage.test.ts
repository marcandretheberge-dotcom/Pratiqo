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
const { LEGACY_TRIP_STORAGE_KEY, TRIP_STORAGE_KEY, WELCOME_PASSES, readTrip, travel } = require("@/lib/yo/spanish/uruguayTrip") as typeof import("@/lib/yo/spanish/uruguayTrip");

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
  const saved = readTrip(localStorage.getItem(TRIP_STORAGE_KEY), null);
  assert.equal(saved.kind === "ok" && saved.trip.visited[0]?.stop, "palacio-salvo", "the stop page will find the saved trip");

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
  const written = readTrip(realGetItem.call(localStorage, TRIP_STORAGE_KEY), null);
  assert.equal(written.kind === "ok" && written.trip.passes, WELCOME_PASSES - 1, "the pass was in fact spent");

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
  realSetItem.call(localStorage, LEGACY_TRIP_STORAGE_KEY, JSON.stringify(done));
  const realGetItem = storage.getItem;
  storage.getItem = function () { throw new dom.window.DOMException("busy", "UnknownError"); };
  const { result } = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(result.current.verifying, true, "an unreadable save is unknown, not a new learner");
  let ok = true;
  act(() => { ok = result.current.update(state => travel(state, "palacio-salvo", 3)); });
  assert.equal(ok, false, "no write while the balance is unknown");
  assert.equal(realGetItem.call(localStorage, LEGACY_TRIP_STORAGE_KEY), JSON.stringify(done), "the save is untouched");
  assert.equal(realGetItem.call(localStorage, TRIP_STORAGE_KEY), null, "nothing written while unknown");

  storage.getItem = realGetItem;
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 1300)); });
  assert.equal(result.current.verifying, false);
  assert.equal(result.current.trip.passes, 3);
  assert.equal(result.current.trip.visited.length, 2);
  assert.equal(result.current.trip.stamped.length, 2);
  cleanup();
});

test("a first pilot save is migrated once: a reload mid-migration keeps every stamp and spends nothing twice", async () => {
  // The Teatro Solís branch (#557) saved three stops in the first pilot key.
  const v1 = { version: 1, passes: 2, stamped: ["palacio-salvo", "mercado-del-puerto"],
    visited: [{ stop: "palacio-salvo", at: 1 }, { stop: "mercado-del-puerto", at: 2 }, { stop: "teatro-solis", at: 3 }] };
  localStorage.clear();
  realSetItem.call(localStorage, LEGACY_TRIP_STORAGE_KEY, JSON.stringify(v1));
  let first = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(first.result.current.trip.passes, 2);
  assert.deepEqual(first.result.current.trip.stamped, ["palacio-salvo", "mercado-del-puerto"]);

  // The first write of the new save fails (storage full): nothing is lost or spent.
  storage.setItem = function () { throw new dom.window.DOMException("full", "QuotaExceededError"); };
  let ok = true;
  act(() => { ok = first.result.current.update(state => state.stamped.includes("teatro-solis") ? state : { ...state, stamped: [...state.stamped, "teatro-solis"] }); });
  assert.equal(ok, false);
  storage.setItem = realSetItem;
  cleanup();

  // Reload during the migration: rebuilt identically from the untouched first save.
  assert.equal(localStorage.getItem(TRIP_STORAGE_KEY), null);
  first = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(first.result.current.trip.passes, 2, "no pass credited back");
  act(() => { ok = first.result.current.update(state => ({ ...state, stamped: [...state.stamped, "teatro-solis"] })); });
  assert.equal(ok, true);
  cleanup();

  // From now on the new save wins; the first save is never read or rewritten again.
  assert.equal(localStorage.getItem(LEGACY_TRIP_STORAGE_KEY), JSON.stringify(v1));
  const again = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(again.result.current.trip.passes, 2);
  assert.deepEqual(again.result.current.trip.stamped, ["palacio-salvo", "mercado-del-puerto", "teatro-solis"]);
  assert.equal(again.result.current.trip.migratedFrom, "v1");
  cleanup();
});

test("a first save that cannot be migrated without guessing stays in verification, untouched", async () => {
  const combined = { version: 1, passes: 1, stamped: ["palacio-salvo", "mercado-del-puerto", "ciudad-vieja", "feria-rambla"],
    visited: [{ stop: "palacio-salvo", at: 1 }, { stop: "mercado-del-puerto", at: 2 }, { stop: "ciudad-vieja", at: 3 }, { stop: "feria-rambla", at: 4 }] };
  localStorage.clear();
  realSetItem.call(localStorage, LEGACY_TRIP_STORAGE_KEY, JSON.stringify(combined));
  const { result } = renderHook(() => useUruguayTrip());
  await tick();
  assert.equal(result.current.verifying, true);
  let ok = true;
  act(() => { ok = result.current.update(state => travel(state, "palacio-salvo", 9)); });
  assert.equal(ok, false, "no write and no pass spent");
  assert.equal(localStorage.getItem(TRIP_STORAGE_KEY), null);
  assert.equal(localStorage.getItem(LEGACY_TRIP_STORAGE_KEY), JSON.stringify(combined));
  cleanup();
});
