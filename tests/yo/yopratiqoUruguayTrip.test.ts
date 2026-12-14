/**
 * Uruguay trip pilot rules: one pass = one real stop.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WELCOME_PASSES, freshTrip, montevideoStops, nextStop, parseTrip, pilotDoneMessage, stamp, travel, travelBlocker, tripHomeAction,
} from "@/lib/yo/spanish/uruguayTrip";

const [salvo, mercado] = montevideoStops.map(stop => stop.id);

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
  assert.equal(nextStop(trip), null, "the two-stop pilot map is complete");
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
  assert.deepEqual(tripHomeAction(trip), { kind: "done", back: montevideoStops[1] });
});

test("the finished pilot does not announce the next map", () => {
  for (const text of Object.values(pilotDoneMessage)) assert.doesNotMatch(String(text), /Punta del Este/);
});

test("arriving at the last stop is not the end; the second stamp is", () => {
  const atMercado = travel(stamp(travel(freshTrip(), salvo, 1), salvo), mercado, 2);
  assert.deepEqual(tripHomeAction(atMercado), { kind: "resume", stop: montevideoStops[1] });
  assert.equal(tripHomeAction(stamp(atMercado, mercado)).kind, "done");
});

test("places 3 and 5 (Ciudad Vieja, Feria and Rambla) are written but stay off the live map", async () => {
  const { MONTEVIDEO_MORE_STOPS_ENABLED, montevideoMoreStops } = await import("@/lib/yo/spanish/uruguayTrip");
  assert.equal(MONTEVIDEO_MORE_STOPS_ENABLED, false);
  assert.deepEqual(montevideoStops.map(stop => stop.id), ["palacio-salvo", "mercado-del-puerto"]);
  assert.deepEqual(montevideoMoreStops.map(stop => stop.id), ["ciudad-vieja", "feria-rambla"]);
  const [vieja, feria] = montevideoMoreStops;
  for (const stop of montevideoMoreStops) {
    assert.ok(stop.core.length >= 4);
    assert.ok(stop.interests.length >= 2);
    assert.equal(new Set(stop.interests.map(item => item.id)).size, stop.interests.length);
    for (const round of [...stop.core, ...stop.interests.flatMap(item => item.rounds)]) {
      if (round.kind !== "tiles") assert.ok(!round.alternatives.includes(round.answer));
    }
    const first = stop.core[0];
    assert.ok(first.kind === "quiz" && first.hint, "the place game keeps the sheet's first hint");
  }
  // The answers and tiles are the sheets' model sentences, word for word.
  const tilesOf = (stop: typeof vieja) => stop.core.find(round => round.kind === "tiles");
  assert.equal(vieja.core[0].kind !== "tiles" && vieja.core[0].answer, "Sigo derecho por Sarandí.");
  assert.equal(tilesOf(vieja)?.kind === "tiles" && tilesOf(vieja)?.pieces.join(" "), "Sigo derecho por Sarandí.");
  assert.equal(feria.core[0].kind !== "tiles" && feria.core[0].answer, "A la una, al lado de los libros.");
  assert.equal(tilesOf(feria)?.kind === "tiles" && tilesOf(feria)?.pieces.join(" "), "A la una, al lado de los libros.");
  // Culture quizzes cover only the facts the stop teaches.
  for (const stop of montevideoMoreStops) for (const item of stop.interests) {
    assert.equal(item.rounds[0].cue, item.body.es);
  }
});
