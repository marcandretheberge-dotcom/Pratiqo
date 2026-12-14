/**
 * YoPratiqo travel points: one shared rule set for every destination map.
 *
 * Decided by Marc-André (12–13 December 2026):
 * - A learner starts with 2 000 points.
 * - The plane to a country costs 1 500 points, even for the first country.
 *   It includes the first stop of that country (arrival and shuttle).
 * - Each trip to a stop not yet reached costs 200 points.
 * - Revisits, games, cards and retries are free; only a departure to a new stop costs.
 * - +200 points once per calendar month. Missing a day never removes anything.
 *
 * Still open, deliberately not decided here: whether one balance is shared by
 * every language (recommended) or kept per destination, point packs and their
 * CAD prices, and the surprise envelope and two-player quest rewards. The ledger
 * below works for either wallet answer: the caller picks the storage key.
 *
 * The balance lives in a ledger kept apart from trip saves:
 * balance = start + grants + purchases − debits, each movement counted once by id.
 * Nothing here sells points; purchases are only read if a verified server adds them.
 */

export const TRAVEL_POINTS = { start: 2000, plane: 1500, hop: 200, monthly: 200 } as const;

/**
 * Price of one country, as Marc-André set it on 14 December 2026: "comme les
 * autres, 39,99 $". Recorded only: nothing sells it (checkout stays closed by
 * YOPRATIQO_PAID_CHECKOUT_ENABLED=false). The currency is assumed CAD like the
 * earlier test prices, to confirm. How this price sits beside point packs
 * (the méga-brief had a 4 500-point pack at 39,99 $) is still open.
 */
export const COUNTRY_PRICE = { cents: 3999, currency: "CAD" } as const;

export type MovementKind = "start" | "grant" | "purchase" | "plane" | "hop";
export type Movement = { id: string; kind: MovementKind; amount: number; at: number };
export type PointsLedger = { version: 1; movements: Movement[] };

const CREDIT: readonly MovementKind[] = ["start", "grant", "purchase"];
const MAX_MOVEMENTS = 5000;
const safeId = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9][a-z0-9:._-]{0,119}$/.test(id);

export function freshLedger(at: number): PointsLedger {
  return { version: 1, movements: [{ id: "start", kind: "start", amount: TRAVEL_POINTS.start, at }] };
}

export const pointsBalance = (ledger: PointsLedger) => ledger.movements.reduce((sum, m) => sum + m.amount, 0);
export const hasMovement = (ledger: PointsLedger, id: string) => ledger.movements.some(m => m.id === id);

/** Add one movement. A movement already in the ledger is ignored (double tap, second device). */
export function addMovement(ledger: PointsLedger, movement: Movement): PointsLedger {
  if (!safeId(movement.id)) throw Error("invalid_movement");
  if (hasMovement(ledger, movement.id)) return ledger;
  const credit = CREDIT.includes(movement.kind);
  if (!Number.isSafeInteger(movement.amount) || (credit ? movement.amount < 0 : movement.amount > 0)) throw Error("invalid_movement");
  if (!credit && pointsBalance(ledger) + movement.amount < 0) throw Error("insufficient");
  return { ...ledger, movements: [...ledger.movements, movement] };
}

/** "2026-12" in UTC. The same month on two devices gives the same id, so it is credited once. */
export const monthKey = (at: number) => new Date(at).toISOString().slice(0, 7);

/** The monthly +200. Nothing in the month the ledger started; at most once per month after. */
export function grantMonthly(ledger: PointsLedger, at: number): PointsLedger {
  const start = ledger.movements.find(m => m.kind === "start");
  if (!start || monthKey(at) <= monthKey(start.at)) return ledger;
  return addMovement(ledger, { id: `grant:${monthKey(at)}`, kind: "grant", amount: TRAVEL_POINTS.monthly, at });
}

export type LedgerRead =
  | { kind: "empty" }
  | { kind: "ok"; ledger: PointsLedger }
  /** Unreadable or inconsistent: show a "checking" state, write nothing, keep the stored bytes. */
  | { kind: "unknown" };

/** Never recreates a balance from a damaged save: anything doubtful is "unknown", not fresh. */
export function readLedger(raw: string | null): LedgerRead {
  if (raw === null) return { kind: "empty" };
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || !Array.isArray(value.movements) || value.movements.length > MAX_MOVEMENTS) return { kind: "unknown" };
    let ledger: PointsLedger = { version: 1, movements: [] };
    for (const m of value.movements) {
      if (!m || !safeId(m.id) || !["start", "grant", "purchase", "plane", "hop"].includes(m.kind) || !Number.isFinite(m.at)) return { kind: "unknown" };
      if (hasMovement(ledger, m.id)) return { kind: "unknown" };
      if (m.kind === "start" && (m.id !== "start" || m.amount !== TRAVEL_POINTS.start || ledger.movements.length)) return { kind: "unknown" };
      if (m.kind === "grant" && m.amount !== TRAVEL_POINTS.monthly) return { kind: "unknown" };
      if (m.kind === "plane" && m.amount !== -TRAVEL_POINTS.plane) return { kind: "unknown" };
      if (m.kind === "hop" && m.amount !== -TRAVEL_POINTS.hop) return { kind: "unknown" };
      ledger = addMovement(ledger, { id: m.id, kind: m.kind, amount: m.amount, at: m.at });
    }
    return ledger.movements[0]?.kind === "start" ? { kind: "ok", ledger } : { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}

export const serializeLedger = (ledger: PointsLedger) => JSON.stringify(ledger);

/* ---------- Destinations: where the points go ---------- */

/** A destination is an ordered list of stops. The first stop comes with the plane. */
export type Destination = { id: string; stops: readonly string[] };

export type TripProgress = {
  version: 2;
  destination: string;
  /** Stops reached, in travel order. */
  reached: string[];
  /** Stops whose core game is finished. */
  stamped: string[];
  /** Stops already earned before points existed: reached and stamped without any debit. */
  carriedOver: string[];
};

export const freshTrip = (destination: Destination): TripProgress =>
  ({ version: 2, destination: destination.id, reached: [], stamped: [], carriedOver: [] });

export const movementId = (destination: Destination, stop: string) =>
  stop === destination.stops[0] ? `${destination.id}:plane` : `${destination.id}:hop:${stop}`;

/** What going to `stop` costs now: 0 for a stop already reached. */
export function departureCost(destination: Destination, trip: TripProgress, stop: string): number {
  if (trip.reached.includes(stop)) return 0;
  return stop === destination.stops[0] ? TRAVEL_POINTS.plane : TRAVEL_POINTS.hop;
}

export type DepartureBlocker = "unknown_stop" | "order" | "unstamped" | "insufficient";

/** Why the learner cannot leave for `stop` now, or null. A reached stop is never blocked. */
export function departureBlocker(ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string): DepartureBlocker | null {
  const index = destination.stops.indexOf(stop);
  if (index < 0) return "unknown_stop";
  if (trip.reached.includes(stop)) return null;
  if (index !== trip.reached.length) return "order";
  if (index > 0 && !trip.stamped.includes(destination.stops[index - 1])) return "unstamped";
  if (pointsBalance(ledger) < departureCost(destination, trip, stop)) return "insufficient";
  return null;
}

/** Leave for `stop`: debit once, then mark it reached. Going back somewhere costs nothing. */
export function depart(ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string, at: number) {
  if (trip.reached.includes(stop)) return { ledger, trip };
  const id = movementId(destination, stop);
  const blocker = departureBlocker(ledger, destination, trip, stop);
  if (blocker && !(blocker === "insufficient" && hasMovement(ledger, id))) throw Error(blocker);
  // A debit already in the ledger (second tap, other tab) is not charged again.
  const next = hasMovement(ledger, id) ? ledger
    : addMovement(ledger, { id, kind: stop === destination.stops[0] ? "plane" : "hop", amount: -departureCost(destination, trip, stop), at });
  return { ledger: next, trip: { ...trip, reached: [...trip.reached, stop] } };
}

/** Stamp a reached stop after its core game. Idempotent. */
export function stampStop(trip: TripProgress, stop: string): TripProgress {
  if (!trip.reached.includes(stop)) throw Error("not_reached");
  return trip.stamped.includes(stop) ? trip : { ...trip, stamped: [...trip.stamped, stop] };
}

/**
 * Stops earned before the points rules (an already passed unit, for instance) stay earned:
 * the leading run of `earned` stops becomes reached and stamped, with no debit and no refund.
 * Only stops after the first gap follow the paid rules.
 */
export function carryOverEarnedStops(destination: Destination, trip: TripProgress, earned: ReadonlySet<string>): TripProgress {
  const reached = [...trip.reached];
  const stamped = [...trip.stamped];
  const carriedOver = [...trip.carriedOver];
  for (const stop of destination.stops) {
    if (!earned.has(stop)) break;
    if (!reached.includes(stop)) {
      if (reached.length !== destination.stops.indexOf(stop)) break;
      reached.push(stop);
      carriedOver.push(stop);
    }
    if (!stamped.includes(stop)) stamped.push(stop);
  }
  return { ...trip, reached, stamped, carriedOver };
}

/** Full price of a destination: the plane (first stop included) then one hop per other stop. */
export const destinationCost = (destination: Destination) =>
  TRAVEL_POINTS.plane + (destination.stops.length - 1) * TRAVEL_POINTS.hop;

/** Parse a stored trip; anything inconsistent with the destination is "unknown" (no write). */
export function readTrip(raw: string | null, destination: Destination): { kind: "empty" } | { kind: "ok"; trip: TripProgress } | { kind: "unknown" } {
  if (raw === null) return { kind: "empty" };
  try {
    const v = JSON.parse(raw);
    const list = (x: unknown): x is string[] => Array.isArray(x) && x.every(s => destination.stops.includes(s as string)) && new Set(x).size === x.length;
    if (!v || v.version !== 2 || v.destination !== destination.id || !list(v.reached) || !list(v.stamped) || !list(v.carriedOver)) return { kind: "unknown" };
    if (v.reached.some((s: string, i: number) => s !== destination.stops[i])) return { kind: "unknown" };
    if (v.stamped.some((s: string) => !v.reached.includes(s)) || v.carriedOver.some((s: string) => !v.reached.includes(s))) return { kind: "unknown" };
    return { kind: "ok", trip: { version: 2, destination: destination.id, reached: v.reached, stamped: v.stamped, carriedOver: v.carriedOver } };
  } catch {
    return { kind: "unknown" };
  }
}
