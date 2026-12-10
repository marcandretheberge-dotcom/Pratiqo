/**
 * Uruguay trip pilot rules: one pass = one real stop.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WELCOME_PASSES, freshTrip, montevideoStops, nextStop, parseTrip, pilotDoneMessage, stamp, travel, travelBlocker, tripHomeAction,
} from "@/lib/yo/spanish/uruguayTrip";

const [salvo, mercado, solis] = montevideoStops.map(stop => stop.id);

test("the third stop is Teatro Solís, on its map pin", () => {
  const stop = montevideoStops[2];
  assert.equal(stop.id, "teatro-solis");
  assert.deepEqual([stop.x, stop.y], [61, 47]);
});

test("a new learner has five welcome passes and starts at Palacio Salvo", () => {
  const trip = freshTrip();
  assert.equal(trip.passes, WELCOME_PASSES);
  assert.equal(nextStop(trip)?.id, salvo);
});

test("travelling spends exactly one pass; returning is free", () => {
  let trip = travel(freshTrip(), salvo, 1);
  assert.equal(trip.passes, WELCOME_PASSES - 1);
  trip = travel(trip, salvo, 2);
  assert.equal(trip.passes, WELCOME_PASSES - 1, "replaying a reached stop spends nothing");
});

test("the next stop opens only after the core game stamps the current one", () => {
  let trip = travel(freshTrip(), salvo, 1);
  assert.equal(travelBlocker(trip, mercado), "unstamped");
  assert.throws(() => travel(trip, mercado, 2), /unstamped/);
  trip = stamp(trip, salvo);
  assert.equal(travelBlocker(trip, mercado), null);
  trip = travel(trip, mercado, 3);
  assert.equal(trip.passes, WELCOME_PASSES - 2);
  assert.equal(travelBlocker(trip, solis), "unstamped");
  assert.throws(() => travel(trip, solis, 4), /unstamped/);
  trip = stamp(trip, mercado);
  assert.equal(travelBlocker(trip, solis), null);
  trip = travel(trip, solis, 4);
  assert.equal(trip.passes, WELCOME_PASSES - 3);
  assert.equal(nextStop(trip), null, "all three pilot stops have been reached");
});

test("stops are reached in map order and cannot be stamped before arrival", () => {
  assert.equal(travelBlocker(freshTrip(), mercado), "order");
  assert.throws(() => stamp(freshTrip(), salvo), /not_visited/);
});

test("no pass left blocks travel", () => {
  const trip = { ...stamp(travel(freshTrip(), salvo, 1), salvo), passes: 0 };
  assert.equal(travelBlocker(trip, mercado), "no_pass");
});

test("stored state is validated; tampering falls back to a fresh trip", () => {
  const trip = stamp(travel(freshTrip(), salvo, 1), salvo);
  assert.deepEqual(parseTrip(JSON.stringify(trip)), trip);
  assert.deepEqual(parseTrip(JSON.stringify({ ...trip, passes: 5 })), freshTrip(), "passes must match travels");
  assert.deepEqual(parseTrip(JSON.stringify({ ...trip, visited: [{ stop: mercado, at: 1 }], passes: 4 })), freshTrip(), "map order is enforced");
  assert.deepEqual(parseTrip("not json"), freshTrip());
});

test("every stop has a no-typing core game and optional interest activities", () => {
  for (const stop of montevideoStops) {
    assert.ok(stop.core.length >= 4);
    assert.ok(stop.core.every(round => round.kind === "quiz" || round.kind === "word" || round.kind === "tiles"));
    assert.ok(stop.interests.length >= 2);
    for (const round of stop.core) if (round.kind !== "tiles") assert.ok(!round.alternatives.includes(round.answer));
  }
});

test("the Spanish home's lead action follows the trip", () => {
  let trip = freshTrip();
  assert.equal(tripHomeAction(trip).kind, "start");
  trip = travel(trip, salvo, 1);
  assert.deepEqual(tripHomeAction(trip), { kind: "resume", stop: montevideoStops[0] }, "left mid-game: resume without spending");
  trip = stamp(trip, salvo);
  assert.deepEqual(tripHomeAction(trip), { kind: "travel", stop: montevideoStops[1], back: montevideoStops[0] });
  trip = stamp(travel(trip, mercado, 2), mercado);
  trip = parseTrip(JSON.stringify(trip)); // Reopen a save from the two-stop pilot.
  assert.deepEqual(tripHomeAction(trip), { kind: "travel", stop: montevideoStops[2], back: montevideoStops[1] });
  trip = stamp(travel(trip, solis, 3), solis);
  assert.deepEqual(tripHomeAction(trip), { kind: "done", back: montevideoStops[2] });
});

test("the finished pilot does not announce the next map", () => {
  for (const text of Object.values(pilotDoneMessage)) assert.doesNotMatch(String(text), /Punta del Este/);
});

test("arriving at the last stop is not the end; the third stamp is", () => {
  const atMercado = travel(stamp(travel(freshTrip(), salvo, 1), salvo), mercado, 2);
  const atSolis = travel(stamp(atMercado, mercado), solis, 3);
  assert.deepEqual(tripHomeAction(atSolis), { kind: "resume", stop: montevideoStops[2] });
  assert.equal(tripHomeAction(stamp(atSolis, solis)).kind, "done");
});
