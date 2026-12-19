import { buildCourseJourney } from "../../courseJourney";
import type { CourseProgress } from "../course/courseProgress";
import type { CourseCatalog } from "../course/courseTypes";
import { ITALIAN_CITY_IDENTITIES } from "../cityIdentity";
import {
  carryOverEarnedStops, depart, departureQuote, destinationCost, freshLedger, freshTrip,
  grantMonthly, readLedger, readTrip, serializeLedger, TRAVEL_POINTS_STORAGE_KEY,
  type DepartureBlocker, type Destination, type PointsLedger, type TripProgress,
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
/** Italy reads the learner's single wallet: one balance for every language. */
export const ITALY_POINTS_STORAGE_KEY = TRAVEL_POINTS_STORAGE_KEY;

export const italyDestination: Destination = {
  id: "it",
  stops: ITALIAN_CITY_IDENTITIES.map(city => city.unitId),
};

/** 1 500 + 11 × 200 = 3 700 coins for the twelve cities one by one (not the 4 300-coin country access). */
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
  /** Coins this departure takes now (0 once reached, or already paid). */
  cost: number;
  /** Already paid, arrival not saved: the button reads "Reprendre · 0 coin". */
  resume: boolean;
  blocker: DepartureBlocker | null;
};

/** What the map shows for each city, from the same quote the engine uses. */
export function italyStopViews(ledger: PointsLedger, trip: TripProgress): ItalyStopView[] {
  return italyDestination.stops.map((unitId, index) => {
    const reached = trip.reached.includes(unitId);
    const quote = departureQuote(ledger, italyDestination, trip, unitId);
    return {
      unitId,
      city: italianCityName(unitId),
      state: trip.stamped.includes(unitId) ? "stamped" : reached ? "reached" : index === trip.reached.length ? "next" : "locked",
      cost: quote.cost,
      resume: quote.resume,
      blocker: quote.blocker,
    };
  });
}

export type ItalyMapState =
  | { kind: "unknown" }
  /**
   * The wallet is missing but the trip shows a paid departure: the coins were
   * spent on this device and the ledger is gone. A fresh 2 000 would hand them
   * back, so nothing is written until the wallet is reconciled.
   */
  | { kind: "reconcile" }
  | { kind: "ok"; ledger: PointsLedger; trip: TripProgress; changed: boolean };

/** True when the trip holds a stop paid in coins (not one carried over from before the coins). */
const hasPaidDeparture = (trip: TripProgress) => trip.reached.some(stop => !trip.carriedOver.includes(stop));

/**
 * Open the map from what this device saved. A damaged save reads as unknown:
 * nothing is written and no balance is recreated over it. Units earned before
 * the coins stay free and never require a wallet.
 */
export function openItalyMap(rawLedger: string | null, rawTrip: string | null, catalog: CourseCatalog, progress: CourseProgress, now: number): ItalyMapState {
  const ledgerRead = readLedger(rawLedger);
  const tripRead = readTrip(rawTrip, italyDestination);
  if (ledgerRead.kind === "unknown" || tripRead.kind === "unknown") return { kind: "unknown" };
  if (ledgerRead.kind === "empty" && tripRead.kind === "ok" && hasPaidDeparture(tripRead.trip)) return { kind: "reconcile" };
  const startLedger = ledgerRead.kind === "ok" ? ledgerRead.ledger : freshLedger(now);
  const ledger = grantMonthly(startLedger, now);
  const startTrip = tripRead.kind === "ok" ? tripRead.trip : freshTrip(italyDestination);
  const trip = syncItalyTrip(startTrip, catalog, progress);
  const changed = ledgerRead.kind === "empty" || tripRead.kind === "empty"
    || serializeLedger(ledger) !== serializeLedger(startLedger) || JSON.stringify(trip) !== JSON.stringify(startTrip);
  return { kind: "ok", ledger, trip, changed };
}

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

/**
 * Save after a departure: the wallet first, then the trip. If the second write
 * fails, the debit is kept and the next opening offers "Reprendre · 0 coin"
 * for that city, so nothing is charged twice and no departure is lost.
 */
export function saveItalyMap(store: KeyValueStore, ledger: PointsLedger, trip: TripProgress) {
  store.setItem(ITALY_POINTS_STORAGE_KEY, serializeLedger(ledger));
  store.setItem(ITALY_TRIP_STORAGE_KEY, JSON.stringify(trip));
}

/** Leave for one Italian city: the plane for Bologna, 200 coins for the next ones, 0 to resume a departure already paid. */
export const departItaly = (ledger: PointsLedger, trip: TripProgress, unitId: string, now: number) =>
  depart(ledger, italyDestination, trip, unitId, now);
