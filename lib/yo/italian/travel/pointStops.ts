import { buildCourseJourney } from "../../courseJourney";
import type { CourseProgress } from "../course/courseProgress";
import type { CourseCatalog } from "../course/courseTypes";
import { ITALIAN_CITY_IDENTITIES } from "../cityIdentity";
import {
  carryOverEarnedStops, depart, departureBlocker, departureCost, destinationCost, freshLedger, freshTrip,
  grantMonthly, readLedger, readTrip, serializeLedger,
  type Destination, type PointsLedger, type TripProgress,
} from "../../trips/travelPoints";

/**
 * Italy on the shared travel points rules: one stop per existing course unit.
 *
 * Bologna (u01) comes with the plane (1 500 points); each next city costs 200.
 * The twelve units, their lessons and their finals are unchanged: a stop is
 * stamped when its unit final is passed, exactly as the course already scores it.
 * A unit passed before the points rules stays earned and costs nothing.
 *
 * The learner sees these points as "coins" (Marc-André's word, 14 December 2026):
 * coins replace the Italian test passes.
 *
 * Hidden: ITALIAN_POINT_STOPS_ENABLED is false. The coins map only opens in
 * local development, or on a build with NEXT_PUBLIC_YO_COINS_PREVIEW=italian.
 */
export const ITALIAN_POINT_STOPS_ENABLED = false;
export const showItalianCoins = ITALIAN_POINT_STOPS_ENABLED || process.env.NEXT_PUBLIC_YO_COINS_PREVIEW === "italian";
export const italianCoinsPath = "/yo/langues/italien/parcours/coins";
export const ITALY_TRIP_STORAGE_KEY = "yopratiqo:trip:it:v2";
/**
 * Coin balance for Italy. Kept per destination until the shared-wallet question
 * is answered; a shared balance would only change this key.
 */
export const ITALY_POINTS_STORAGE_KEY = "yopratiqo:points:it:v1";

export const italyDestination: Destination = {
  id: "it",
  stops: ITALIAN_CITY_IDENTITIES.map(city => city.unitId),
};

/** 1 500 + 11 × 200 = 3 700 points for the twelve cities. */
export const ITALY_TOTAL_COST = destinationCost(italyDestination);

export const italianCityName = (unitId: string) =>
  ITALIAN_CITY_IDENTITIES.find(city => city.unitId === unitId)?.city ?? unitId;

/** Units whose final is passed, read from the course's own journey. */
export function passedItalianUnits(catalog: CourseCatalog, progress: CourseProgress): Set<string> {
  return new Set(buildCourseJourney(catalog, progress).steps.filter(step => step.passed).map(step => step.unit.id));
}

/** Bring the trip up to date with the course: stamp passed units, keep earlier wins free. */
export function syncItalyTrip(trip: TripProgress, catalog: CourseCatalog, progress: CourseProgress): TripProgress {
  const passed = passedItalianUnits(catalog, progress);
  const carried = carryOverEarnedStops(italyDestination, trip, passed);
  const stamped = [...carried.stamped];
  for (const stop of carried.reached) if (passed.has(stop) && !stamped.includes(stop)) stamped.push(stop);
  return { ...carried, stamped };
}

export type ItalyStopView = {
  unitId: string;
  city: string;
  state: "stamped" | "reached" | "next" | "locked";
  /** Points this departure costs now (0 once reached). */
  cost: number;
  blocker: ReturnType<typeof departureBlocker>;
};

/** What the map shows for each city: cost and reason before any departure. */
export function italyStopViews(ledger: PointsLedger, trip: TripProgress): ItalyStopView[] {
  return italyDestination.stops.map((unitId, index) => {
    const reached = trip.reached.includes(unitId);
    return {
      unitId,
      city: italianCityName(unitId),
      state: trip.stamped.includes(unitId) ? "stamped" : reached ? "reached" : index === trip.reached.length ? "next" : "locked",
      cost: departureCost(italyDestination, trip, unitId),
      blocker: departureBlocker(ledger, italyDestination, trip, unitId),
    };
  });
}

export type ItalyMapState =
  | { kind: "unknown" }
  | { kind: "ok"; ledger: PointsLedger; trip: TripProgress; changed: boolean };

/**
 * Open the map from what this device saved. A damaged save reads as unknown:
 * nothing is written and no balance is recreated over it.
 */
export function openItalyMap(rawLedger: string | null, rawTrip: string | null, catalog: CourseCatalog, progress: CourseProgress, now: number): ItalyMapState {
  const ledgerRead = readLedger(rawLedger);
  const tripRead = readTrip(rawTrip, italyDestination);
  if (ledgerRead.kind === "unknown" || tripRead.kind === "unknown") return { kind: "unknown" };
  const startLedger = ledgerRead.kind === "ok" ? ledgerRead.ledger : freshLedger(now);
  const ledger = grantMonthly(startLedger, now);
  const startTrip = tripRead.kind === "ok" ? tripRead.trip : freshTrip(italyDestination);
  const trip = syncItalyTrip(startTrip, catalog, progress);
  const changed = ledgerRead.kind === "empty" || tripRead.kind === "empty"
    || serializeLedger(ledger) !== serializeLedger(startLedger) || JSON.stringify(trip) !== JSON.stringify(startTrip);
  return { kind: "ok", ledger, trip, changed };
}

/** Leave for one Italian city: the plane for Bologna, 200 coins for the next ones. */
export const departItaly = (ledger: PointsLedger, trip: TripProgress, unitId: string, now: number) =>
  depart(ledger, italyDestination, trip, unitId, now);
