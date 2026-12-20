/**
 * YoPratiqo travel points ("coins" for the learner): one shared rule set for every destination map.
 *
 * Decided by Marc-André (12–14 December 2026):
 * - A learner starts with 2 000 coins.
 * - The plane to a country costs 1 500 coins, even for the first country.
 *   It includes the first stop of that country (arrival and shuttle).
 * - Each trip to a stop not yet reached costs 200 coins.
 * - Revisits, games, cards and retries are free; only a departure to a new stop costs.
 * - +200 coins once per calendar month. A month missed is caught up later, never lost
 *   and never credited twice. Missing a day never removes anything.
 *
 * Offer as retained on 14 December 2026 (recorded only, nothing sells it: checkout
 * stays closed by YOPRATIQO_PAID_CHECKOUT_ENABLED=false):
 * - One wallet per learner, shared by every language and country (TRAVEL_POINTS_STORAGE_KEY).
 * - All prices are in Canadian dollars.
 * - A whole country is a coin amount (COUNTRY_ACCESS_COINS), not a dollar price.
 * - Coins are bought in packs (COIN_PACKS). Two packs, retained on 19 December 2026
 *   after comparing similar platforms: the whole country (4 500 coins, 39,99 $ CA) and
 *   one stop (200 coins, 1,99 $ CA, exactly one TRAVEL_POINTS.hop). No in-between pack:
 *   each pack matches something the learner can buy, so no coins are left stranded.
 * Not decided, deliberately absent: any rule that converts trips already paid in a
 * country into the whole-country access. Do not add one without his word.
 *
 * The balance lives in a ledger kept apart from trip saves:
 * balance = start + grants + purchases − debits, each movement counted once by id.
 * Nothing here sells coins; purchases are only read if a verified server adds them.
 */

export const TRAVEL_POINTS = { start: 2000, plane: 1500, hop: 200, monthly: 200 } as const;

/** One wallet per learner: every destination reads and writes this single ledger. */
export const TRAVEL_POINTS_STORAGE_KEY = "yopratiqo:points:v1";

/**
 * Whole-country access, in coins (14 December 2026): access to the country, its
 * final and its future stops. It never marks a lesson as passed. Recorded only:
 * no screen offers it yet and no conversion from trips already paid is decided.
 */
export const COUNTRY_ACCESS_COINS = 4300;

/**
 * Coin packs, Canadian dollars. Recorded only; checkout stays closed.
 * The country pack comes first: it is the main offer. The stop pack is the top-up
 * for a learner a few coins short of the next stop.
 */
export const COIN_PACKS = [
  { id: "country", coins: 4500, cents: 3999, currency: "CAD" },
  { id: "stop", coins: 200, cents: 199, currency: "CAD" },
] as const;

/**
 * "refund" (a refunded or charged-back purchase) and "adjustment" are written only by the
 * server ledger (migration 20261220120000). A device ledger never stores them: readLedger
 * treats them as unknown.
 */
export type MovementKind = "start" | "grant" | "purchase" | "plane" | "hop" | "refund" | "adjustment";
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
  if (movement.kind === "refund" || movement.kind === "adjustment") throw Error("server_only_movement");
  const credit = CREDIT.includes(movement.kind);
  if (!Number.isSafeInteger(movement.amount) || (credit ? movement.amount < 0 : movement.amount > 0)) throw Error("invalid_movement");
  if (!credit && pointsBalance(ledger) + movement.amount < 0) throw Error("insufficient");
  return { ...ledger, movements: [...ledger.movements, movement] };
}

/** "2026-12" in UTC. The same month on two devices gives the same id, so it is credited once. */
export const monthKey = (at: number) => new Date(at).toISOString().slice(0, 7);

/** Catch-up is bounded so a wrong clock can never flood the ledger. */
const MAX_CATCH_UP_MONTHS = 120;

/**
 * The monthly +200. Nothing in the month the ledger started; then one grant per
 * calendar month up to the month of `at`, months missed included. Each month has
 * its own id (`grant:YYYY-MM`), so a second device, a second tab or a clock going
 * back never credits a month twice.
 */
export function grantMonthly(ledger: PointsLedger, at: number): PointsLedger {
  const start = ledger.movements.find(m => m.kind === "start");
  if (!start || !Number.isFinite(at) || monthKey(at) <= monthKey(start.at)) return ledger;
  const from = new Date(start.at);
  let next = ledger;
  for (let i = 1; i <= MAX_CATCH_UP_MONTHS; i++) {
    const monthStart = Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1);
    if (monthKey(monthStart) > monthKey(at)) break;
    next = addMovement(next, { id: `grant:${monthKey(monthStart)}`, kind: "grant", amount: TRAVEL_POINTS.monthly, at: monthStart });
  }
  return next;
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

export type DepartureBlocker = "unknown_stop" | "order" | "unstamped" | "insufficient";

export type DepartureQuote = {
  /** Coins this departure takes now: 0 for a stop reached, or already paid. */
  cost: number;
  /**
   * The debit for this stop is already in the ledger but the trip never recorded
   * the arrival (the second save failed, or another tab paid). Leaving again is
   * free: the screen offers "Reprendre · 0 coin".
   */
  resume: boolean;
  blocker: DepartureBlocker | null;
};

/**
 * The one quote for a departure. The map and the engine both use it, so the
 * screen can never ask for coins the engine would not take, or hide a departure
 * the engine would allow.
 */
export function departureQuote(ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string): DepartureQuote {
  const index = destination.stops.indexOf(stop);
  if (index < 0) return { cost: 0, resume: false, blocker: "unknown_stop" };
  if (trip.reached.includes(stop)) return { cost: 0, resume: false, blocker: null };
  const resume = hasMovement(ledger, movementId(destination, stop));
  const cost = resume ? 0 : index === 0 ? TRAVEL_POINTS.plane : TRAVEL_POINTS.hop;
  // Order and the previous stamp are checked even when resuming a paid departure.
  if (index !== trip.reached.length) return { cost, resume, blocker: "order" };
  if (index > 0 && !trip.stamped.includes(destination.stops[index - 1])) return { cost, resume, blocker: "unstamped" };
  if (pointsBalance(ledger) < cost) return { cost, resume, blocker: "insufficient" };
  return { cost, resume, blocker: null };
}

/** What going to `stop` costs now: 0 once reached or already paid. */
export const departureCost = (ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string) =>
  departureQuote(ledger, destination, trip, stop).cost;

/** Why the learner cannot leave for `stop` now, or null. A reached stop is never blocked. */
export const departureBlocker = (ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string) =>
  departureQuote(ledger, destination, trip, stop).blocker;

/** Leave for `stop`: debit once, then mark it reached. Going back somewhere costs nothing. */
export function depart(ledger: PointsLedger, destination: Destination, trip: TripProgress, stop: string, at: number) {
  if (trip.reached.includes(stop)) return { ledger, trip };
  const quote = departureQuote(ledger, destination, trip, stop);
  if (quote.blocker) throw Error(quote.blocker);
  // A debit already in the ledger (failed second save, second tap, other tab) is not charged again.
  const next = quote.resume ? ledger
    : addMovement(ledger, { id: movementId(destination, stop), kind: stop === destination.stops[0] ? "plane" : "hop", amount: -quote.cost, at });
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

/**
 * Coins to reach every stop one by one: the plane (first stop included) then one
 * hop per other stop. This is not the whole-country access (COUNTRY_ACCESS_COINS).
 */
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
