/**
 * The travel account contract shared by /api/yo/travel and the browser.
 *
 * The server is the authority for a signed-in learner's points and trips
 * (migration 20261220120000_yo_travel_sync.sql): the same balance and the
 * same stops on the website and in the app. A signed-out learner keeps the
 * device ledger of travelPoints.ts, and it is replayed into the account once,
 * at the first sign-in (travelSync.ts).
 *
 * Off unless YO_TRAVEL_SERVER_ENABLED=true (server) and
 * NEXT_PUBLIC_YO_TRAVEL_SERVER_ENABLED=true (browser build).
 */
import { italyDestination } from "../italian/travel/pointStops";
import { TRAVEL_POINTS, type Destination, type Movement, type PointsLedger, type TripProgress } from "./travelPoints";

/** Destinations the server knows. The browser only ever sends an id from this list. */
export const TRAVEL_DESTINATIONS: Readonly<Record<string, Destination>> = { [italyDestination.id]: italyDestination };

export const travelDestination = (id: unknown): Destination | null =>
  typeof id === "string" && Object.prototype.hasOwnProperty.call(TRAVEL_DESTINATIONS, id) ? TRAVEL_DESTINATIONS[id] : null;

export type TravelAction = "depart" | "stamp";
export type TravelResult =
  | "ok" | "resumed" | "already" | "unknown_stop" | "order" | "unstamped" | "insufficient" | "no_wallet" | "not_reached";

/** Results after which the account holds the stop as asked. */
export const TRAVEL_DONE: readonly TravelResult[] = ["ok", "resumed", "already"];

export type TravelState = { result: TravelResult; ledger: PointsLedger; trip: TripProgress };

const RESULTS: readonly TravelResult[] = ["ok", "resumed", "already", "unknown_stop", "order", "unstamped", "insufficient", "no_wallet", "not_reached"];
const KINDS: readonly Movement["kind"][] = ["start", "grant", "purchase", "plane", "hop", "refund", "adjustment"];

/**
 * Read the state the database functions return. Anything unexpected is null:
 * the caller shows "checking" and writes nothing, as for a damaged device save.
 */
export function parseTravelState(value: unknown, destination: Destination): TravelState | null {
  if (!value || typeof value !== "object") return null;
  const v = value as { result?: unknown; balance?: unknown; movements?: unknown; trip?: { reached?: unknown; stamped?: unknown } };
  if (!RESULTS.includes(v.result as TravelResult) || !Array.isArray(v.movements) || !v.trip) return null;
  const movements: Movement[] = [];
  for (const m of v.movements as { id?: unknown; kind?: unknown; amount?: unknown; at?: unknown }[]) {
    if (typeof m?.id !== "string" || !KINDS.includes(m.kind as Movement["kind"]) || !Number.isSafeInteger(m.amount) || !Number.isFinite(Number(m.at))) return null;
    movements.push({ id: m.id, kind: m.kind as Movement["kind"], amount: m.amount as number, at: Number(m.at) });
  }
  const stops = (x: unknown): x is string[] => Array.isArray(x) && x.every(s => destination.stops.includes(s as string));
  const { reached, stamped } = v.trip;
  if (!stops(reached) || !stops(stamped)) return null;
  if (reached.some((s, i) => s !== destination.stops[i])) return null;
  const ledger: PointsLedger = { version: 1, movements };
  if (movements.length && (movements[0].id !== "start" || movements[0].amount !== TRAVEL_POINTS.start)) return null;
  if (Number(v.balance) !== movements.reduce((sum, m) => sum + m.amount, 0)) return null;
  return {
    result: v.result as TravelResult,
    ledger,
    trip: { version: 2, destination: destination.id, reached: [...reached], stamped: [...stamped], carriedOver: [] },
  };
}
