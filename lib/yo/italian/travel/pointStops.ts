import { buildCourseJourney } from "../../courseJourney";
import type { CourseProgress } from "../course/courseProgress";
import type { CourseCatalog } from "../course/courseTypes";
import { ITALIAN_CITY_IDENTITIES } from "../cityIdentity";
import {
  carryOverEarnedStops, departureBlocker, departureCost, destinationCost,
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
 * Hidden: no page uses this yet (ITALIAN_POINT_STOPS_ENABLED is false). The
 * existing Italian pass pilot (lib/yo/passPilot) is left as it is until
 * Marc-André decides how passes give way to points.
 */
export const ITALIAN_POINT_STOPS_ENABLED = false;
export const ITALY_TRIP_STORAGE_KEY = "yopratiqo:trip:it:v2";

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
