/**
 * Shared travel points rules (decided 12–13 December 2026) and the Italian map on top of them.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COUNTRY_PRICE, TRAVEL_POINTS, addMovement, carryOverEarnedStops, depart, departureBlocker, destinationCost, freshLedger, freshTrip,
  grantMonthly, pointsBalance, readLedger, readTrip, serializeLedger, stampStop, type Destination,
} from "@/lib/yo/trips/travelPoints";
import {
  ITALIAN_POINT_STOPS_ENABLED, ITALY_TOTAL_COST, departItaly, italyDestination, italyStopViews, openItalyMap,
  showItalianCoins, syncItalyTrip,
} from "@/lib/yo/italian/travel/pointStops";
import { italianCourseCatalog as catalog, italianCourseUnits as units } from "@/lib/yo/italian/course/courseData";
import { emptyCourseProgress, recordCourseAssessment } from "@/lib/yo/italian/course/courseProgress";

const uruguay: Destination = { id: "uy", stops: ["salvo", "mercado", "ciudad-vieja", "solis", "rambla"] };
const DEC = Date.UTC(2026, 11, 14);

test("start 2 000; the plane costs 1 500 even for the first country and includes the first stop", () => {
  let ledger = freshLedger(DEC);
  assert.equal(pointsBalance(ledger), 2000);
  ({ ledger } = depart(ledger, uruguay, freshTrip(uruguay), "salvo", DEC));
  assert.equal(pointsBalance(ledger), 500);
});

test("2 000 points give three stops, then 100 is left and the fourth is refused without loss", () => {
  let ledger = freshLedger(DEC);
  let trip = freshTrip(uruguay);
  for (const stop of ["salvo", "mercado", "ciudad-vieja"]) {
    ({ ledger, trip } = depart(ledger, uruguay, trip, stop, DEC));
    trip = stampStop(trip, stop);
  }
  assert.equal(pointsBalance(ledger), 100);
  assert.equal(departureBlocker(ledger, uruguay, trip, "solis"), "insufficient");
  assert.throws(() => depart(ledger, uruguay, trip, "solis", DEC), /insufficient/);
  assert.equal(pointsBalance(ledger), 100);
  assert.deepEqual(trip.reached, ["salvo", "mercado", "ciudad-vieja"]);
});

test("a double tap debits once; going back to a reached stop is free", () => {
  const ledger = freshLedger(DEC);
  const trip = freshTrip(uruguay);
  const first = depart(ledger, uruguay, trip, "salvo", DEC);
  // Second tap on the same, not yet saved, trip: the ledger already holds the debit.
  const second = depart(first.ledger, uruguay, trip, "salvo", DEC + 1);
  assert.equal(pointsBalance(second.ledger), 500);
  assert.equal(depart(second.ledger, uruguay, second.trip, "salvo", DEC + 2).ledger, second.ledger);
});

test("stops follow the map order and need the previous stamp", () => {
  let ledger = freshLedger(DEC);
  let trip = freshTrip(uruguay);
  assert.equal(departureBlocker(ledger, uruguay, trip, "mercado"), "order");
  ({ ledger, trip } = depart(ledger, uruguay, trip, "salvo", DEC));
  assert.equal(departureBlocker(ledger, uruguay, trip, "mercado"), "unstamped");
  assert.equal(departureBlocker(ledger, uruguay, trip, "nowhere"), "unknown_stop");
});

test("the monthly +200 is credited once per month, never in the starting month", () => {
  let ledger = freshLedger(DEC);
  ledger = grantMonthly(ledger, DEC + 86400000);
  assert.equal(pointsBalance(ledger), 2000);
  const jan = Date.UTC(2027, 0, 3);
  ledger = grantMonthly(grantMonthly(ledger, jan), jan + 3600000);
  assert.equal(pointsBalance(ledger), 2200);
  // A second device that already holds the January grant adds nothing.
  const other = grantMonthly(freshLedger(DEC), jan);
  assert.equal(pointsBalance(addMovement(ledger, other.movements[1])), 2200);
});

test("a damaged or inconsistent save is unknown: no balance is recreated", () => {
  assert.deepEqual(readLedger(null), { kind: "empty" });
  assert.deepEqual(readLedger("{not json"), { kind: "unknown" });
  const forged = { version: 1, movements: [{ id: "start", kind: "start", amount: 9999, at: DEC }] };
  assert.deepEqual(readLedger(JSON.stringify(forged)), { kind: "unknown" });
  const overspent = { version: 1, movements: [...freshLedger(DEC).movements,
    { id: "uy:plane", kind: "plane", amount: -1500, at: DEC }, { id: "uy:hop:a", kind: "hop", amount: -200, at: DEC },
    { id: "uy:hop:b", kind: "hop", amount: -200, at: DEC }, { id: "uy:hop:c", kind: "hop", amount: -200, at: DEC }] };
  assert.deepEqual(readLedger(JSON.stringify(overspent)), { kind: "unknown" });
  const good = depart(freshLedger(DEC), uruguay, freshTrip(uruguay), "salvo", DEC).ledger;
  const read = readLedger(serializeLedger(good));
  assert.equal(read.kind, "ok");
  assert.equal(read.kind === "ok" && pointsBalance(read.ledger), 500);
  assert.deepEqual(readTrip(JSON.stringify({ version: 2, destination: "uy", reached: ["mercado"], stamped: [], carriedOver: [] }), uruguay), { kind: "unknown" });
});

test("stops earned before the points rules stay earned and cost nothing", () => {
  const trip = carryOverEarnedStops(uruguay, freshTrip(uruguay), new Set(["salvo", "mercado", "solis"]));
  assert.deepEqual(trip.reached, ["salvo", "mercado"]);
  assert.deepEqual(trip.stamped, ["salvo", "mercado"]);
  const ledger = freshLedger(DEC);
  const next = depart(ledger, uruguay, trip, "ciudad-vieja", DEC);
  assert.equal(pointsBalance(next.ledger), 2000 - TRAVEL_POINTS.hop, "already in the country: a hop, not a plane");
});

test("Italy: twelve cities on the existing units, 3 700 points in all, hidden", () => {
  assert.equal(ITALIAN_POINT_STOPS_ENABLED, false);
  assert.deepEqual(italyDestination.stops, units.map(unit => unit.id));
  assert.equal(ITALY_TOTAL_COST, 3700);
  assert.equal(destinationCost(uruguay), 2300);
  const views = italyStopViews(freshLedger(DEC), freshTrip(italyDestination));
  assert.equal(views[0].city, "Bologna");
  assert.deepEqual([views[0].cost, views[0].state, views[0].blocker], [1500, "next", null]);
  assert.deepEqual([views[1].cost, views[1].state, views[1].blocker], [200, "locked", "order"]);
});

test("Italy: units passed before points are stamped for free; the next city costs 200", () => {
  let progress = emptyCourseProgress();
  for (const unit of units.slice(0, 3)) {
    progress = recordCourseAssessment(progress, catalog, unit.quiz.id, unit.quiz.questions.length, unit.quiz.questions.length, false);
  }
  const trip = syncItalyTrip(freshTrip(italyDestination), catalog, progress);
  assert.deepEqual(trip.stamped, ["u01", "u02", "u03"]);
  assert.deepEqual(trip.carriedOver, ["u01", "u02", "u03"]);
  const views = italyStopViews(freshLedger(DEC), trip);
  assert.deepEqual([views[3].city, views[3].cost, views[3].blocker], ["Verona", 200, null]);
  // Passing a unit after travelling there stamps it; nothing is debited twice.
  const departed = depart(freshLedger(DEC), italyDestination, trip, "u04", DEC);
  const ledger = departed.ledger;
  let moved = departed.trip;
  progress = recordCourseAssessment(progress, catalog, units[3].quiz.id, units[3].quiz.questions.length, units[3].quiz.questions.length, false);
  moved = syncItalyTrip(moved, catalog, progress);
  assert.ok(moved.stamped.includes("u04"));
  assert.equal(pointsBalance(ledger), 1800);
});

test("Italy in coins: a first visit opens 2 000 coins, Bologna by plane leaves 500, a damaged save changes nothing", () => {
  assert.equal(showItalianCoins, false);
  assert.deepEqual(COUNTRY_PRICE, { cents: 3999, currency: "CAD" });
  const opened = openItalyMap(null, null, catalog, emptyCourseProgress(), DEC);
  assert.equal(opened.kind, "ok");
  if (opened.kind !== "ok") return;
  assert.equal(opened.changed, true);
  assert.equal(pointsBalance(opened.ledger), 2000);
  const flown = departItaly(opened.ledger, opened.trip, "u01", DEC);
  assert.equal(pointsBalance(flown.ledger), 500);
  // Reopening the saved state changes nothing and charges nothing.
  const again = openItalyMap(serializeLedger(flown.ledger), JSON.stringify(flown.trip), catalog, emptyCourseProgress(), DEC);
  assert.ok(again.kind === "ok" && !again.changed && pointsBalance(again.ledger) === 500);
  assert.throws(() => departItaly(flown.ledger, flown.trip, "u02", DEC), /unstamped/);
  assert.equal(openItalyMap("{broken", null, catalog, emptyCourseProgress(), DEC).kind, "unknown");
  assert.equal(openItalyMap(null, "{broken", catalog, emptyCourseProgress(), DEC).kind, "unknown");
});
