/**
 * Uruguay trip pilot rules: one pass = one real stop.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WELCOME_PASSES, freshTrip, montevideoStops, nextStop, readTrip, pilotDoneMessage, stamp, travel, travelBlocker, tripHomeAction,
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

test("a stored trip is validated; anything doubtful waits in verification instead of resetting", () => {
  const trip = stamp(travel(freshTrip(), salvo, 1), salvo);
  assert.deepEqual(readTrip(JSON.stringify(trip), null), { kind: "ok", trip, migrated: false });
  assert.deepEqual(readTrip(null, null), { kind: "ok", trip: freshTrip(), migrated: false });
  assert.deepEqual(readTrip(JSON.stringify({ ...trip, passes: 5 }), null), { kind: "verification" }, "passes must match travels");
  assert.deepEqual(readTrip(JSON.stringify({ ...trip, visited: [{ stop: mercado, at: 1 }], passes: 4 }), null), { kind: "verification" }, "map order is enforced");
  assert.deepEqual(readTrip("not json", null), { kind: "verification" });
  // The current save always wins over the first pilot save: a migration happens once.
  assert.deepEqual(readTrip(JSON.stringify(trip), "not json"), { kind: "ok", trip, migrated: false });
});

const v1 = (visited: string[], stamped: string[]) =>
  JSON.stringify({ version: 1, passes: WELCOME_PASSES - visited.length, visited: visited.map((stop, i) => ({ stop, at: i + 1 })), stamped });

test("first pilot saves from main, #557 and #568 migrate without loss, second credit or second debit", () => {
  // main: two stops.
  const main = readTrip(null, v1([salvo, mercado], [salvo, mercado]));
  assert.ok(main.kind === "ok" && main.migrated);
  if (main.kind !== "ok") return;
  assert.deepEqual(main.trip.visited, [{ stop: salvo, at: 1 }, { stop: mercado, at: 2 }]);
  assert.deepEqual([main.trip.passes, main.trip.stamped, main.trip.legacyPasses], [3, [salvo, mercado], 0]);
  // main, left mid-game at the Mercado.
  const midway = readTrip(null, v1([salvo, mercado], [salvo]));
  assert.ok(midway.kind === "ok" && midway.trip.passes === 3 && midway.trip.stamped.length === 1);
  // #557: the Teatro Solís keeps its id, its time and its stamp.
  const solis = readTrip(null, v1([salvo, mercado, "teatro-solis"], [salvo, mercado, "teatro-solis"]));
  assert.ok(solis.kind === "ok");
  if (solis.kind !== "ok") return;
  assert.deepEqual(solis.trip.visited.map(v => v.stop), [salvo, mercado, "teatro-solis"]);
  assert.deepEqual([solis.trip.passes, solis.trip.stamped.length], [2, 3]);
  // #568 first draft: Ciudad Vieja becomes the free detour; its pass stays spent, its game stays done.
  const vieja = readTrip(null, v1([salvo, mercado, "ciudad-vieja"], [salvo, mercado, "ciudad-vieja"]));
  assert.ok(vieja.kind === "ok");
  if (vieja.kind !== "ok") return;
  assert.deepEqual(vieja.trip.visited.map(v => v.stop), [salvo, mercado]);
  assert.deepEqual(vieja.trip.detours, [{ stop: "ciudad-vieja", at: 3, done: true }]);
  assert.deepEqual([vieja.trip.passes, vieja.trip.legacyPasses], [2, 1], "no pass credited back");
  // The migrated trip saves and reads back as the current save.
  assert.deepEqual(readTrip(JSON.stringify(vieja.trip), null), { kind: "ok", trip: vieja.trip, migrated: false });
  // #568 first draft, combined Feria and Rambla: one old stamp cannot become two places. Verification.
  assert.deepEqual(readTrip(null, v1([salvo, mercado, "ciudad-vieja", "feria-rambla"], [salvo, mercado])), { kind: "verification" });
  // Old visits out of any known order, a stamp without a visit, or passes that do not add up: verification.
  assert.deepEqual(readTrip(null, v1([mercado], [])), { kind: "verification" });
  assert.deepEqual(readTrip(null, v1([salvo, "teatro-solis"], [])), { kind: "verification" });
  assert.deepEqual(readTrip(null, v1([salvo], [mercado])), { kind: "verification" });
  assert.deepEqual(readTrip(null, JSON.stringify({ version: 1, passes: 5, visited: [{ stop: salvo, at: 1 }], stamped: [] })), { kind: "verification" });
  assert.deepEqual(readTrip(null, "{broken"), { kind: "verification" });
});

test("a detour is free and never blocks the route", () => {
  let trip = stamp(travel(freshTrip(), salvo, 1), salvo);
  trip = travel(trip, "ciudad-vieja", 2);
  assert.equal(trip.passes, WELCOME_PASSES - 1, "the detour costs no pass");
  assert.equal(travelBlocker(trip, "ciudad-vieja"), "visited");
  assert.equal(travelBlocker(trip, mercado), null, "the route does not wait for the detour");
  trip = stamp(trip, "ciudad-vieja");
  assert.deepEqual(trip.detours, [{ stop: "ciudad-vieja", at: 2, done: true }]);
  assert.equal(tripHomeAction(trip).kind, "travel", "the detour never leads the home action");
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

test("Montevideo order: Salvo, Mercado, Teatro, Feria, Rambla, with Ciudad Vieja as a hidden free detour", async () => {
  const { MONTEVIDEO_MORE_STOPS_ENABLED, MONTEVIDEO_RAMBLA_READY, STOP_ORDER, montevideoMoreStops, montevideoDetourStops, montevideoDetours } =
    await import("@/lib/yo/spanish/uruguayTrip");
  assert.equal(MONTEVIDEO_MORE_STOPS_ENABLED, false);
  assert.equal(MONTEVIDEO_RAMBLA_READY, false, "La Rambla waits for its own task, visit, quiz and voice");
  assert.deepEqual([...STOP_ORDER], ["palacio-salvo", "mercado-del-puerto", "teatro-solis", "feria-tristan-narvaja", "la-rambla"]);
  assert.deepEqual(montevideoStops.map(stop => stop.id), ["palacio-salvo", "mercado-del-puerto"]);
  assert.deepEqual(montevideoMoreStops.map(stop => stop.id), ["teatro-solis", "feria-tristan-narvaja", "la-rambla"]);
  assert.deepEqual(montevideoDetours, []);
  assert.deepEqual(montevideoDetourStops.map(stop => [stop.id, stop.detour?.after]), [["ciudad-vieja", "mercado-del-puerto"]]);
  const [solis, feria, rambla] = montevideoMoreStops;
  const [vieja] = montevideoDetourStops;
  assert.equal(rambla.core.length, 0, "no Rambla game is invented");
  for (const stop of [solis, feria, vieja]) {
    assert.ok(stop.core.length >= 4);
    assert.ok(stop.interests.length >= 1);
    assert.equal(new Set(stop.interests.map(item => item.id)).size, stop.interests.length);
    for (const round of [...stop.core, ...stop.interests.flatMap(item => item.rounds)]) {
      if (round.kind !== "tiles") assert.ok(!round.alternatives.includes(round.answer));
    }
    const first = stop.core[0];
    assert.ok(first.kind === "quiz" && first.hint, "the place game keeps the sheet's first hint");
  }
  // The answers and tiles are the sheets' model sentences, word for word.
  const tilesOf = (stop: typeof vieja) => stop.core.find(round => round.kind === "tiles");
  for (const [stop, model] of [[vieja, "Sigo derecho por Sarandí."], [solis, "Voy para la entrada."], [feria, "A la una, al lado de los libros."]] as const) {
    assert.equal(stop.core[0].kind !== "tiles" && stop.core[0].answer, model);
    assert.equal(tilesOf(stop)?.kind === "tiles" && tilesOf(stop)?.pieces.join(" "), model);
  }
  // Feria and Rambla are separate: each keeps only its own sourced fact.
  assert.deepEqual(feria.interests.map(item => item.id), ["market"]);
  assert.deepEqual(rambla.interests.map(item => item.id), ["nature"]);
  // Culture quizzes cover only the facts the stop teaches.
  for (const stop of [solis, feria, rambla, vieja]) for (const item of stop.interests) {
    assert.equal(item.rounds[0].cue, item.body.es);
  }
});
