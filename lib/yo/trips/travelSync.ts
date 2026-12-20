/**
 * Bring a signed-in learner's account up to date with this device.
 *
 * 1. Open the account (welcome points once, monthly grants due).
 * 2. Departures this device paid before sign-in are replayed in order. The
 *    server applies its own rules and balance, and uses the same movement ids,
 *    so a departure already in the account is never paid twice. The device's
 *    own 2 000 welcome points are not copied: the account has its own.
 * 3. Stops whose core game is passed are stamped, so the next departure opens
 *    on every device.
 *
 * A device save that belongs to another account (TRAVEL_DEVICE_OWNER_KEY) is
 * never replayed. Stops carried over from before the points (no debit on the
 * device) are not replayed either: the server cannot check them.
 */
import { TRAVEL_DONE, type TravelAction, type TravelState } from "./travelAccount";
import { hasMovement, movementId, type Destination, type PointsLedger, type TripProgress } from "./travelPoints";

/** The account id whose departures this device's ledger now mirrors. */
export const TRAVEL_DEVICE_OWNER_KEY = "yopratiqo:points:owner:v1";

export type TravelApi = {
  open(destination: Destination): Promise<TravelState | null>;
  act(action: TravelAction, destination: Destination, stop: string): Promise<TravelState | null>;
};

export type TravelSyncInput = {
  api: TravelApi;
  destination: Destination;
  owner: string;
  /** This device's save, or null when it is empty, damaged or unreadable. */
  device: { ledger: PointsLedger; trip: TripProgress } | null;
  deviceOwner: string | null;
  /** Stops whose core game this device knows is passed. */
  passed: ReadonlySet<string>;
};

export type TravelSyncResult = {
  state: TravelState;
  /** Stops this device paid and the account now holds. */
  replayed: string[];
  /** True when this device's save may now be marked as belonging to `owner`. */
  claimDevice: boolean;
};

export async function syncTravelAccount(input: TravelSyncInput): Promise<TravelSyncResult | null> {
  const { api, destination, owner, device, deviceOwner, passed } = input;
  let state = await api.open(destination);
  if (!state) return null;
  const replayable = device !== null && (deviceOwner === null || deviceOwner === owner);
  const replayed: string[] = [];

  for (const stop of destination.stops) {
    if (!state.trip.reached.includes(stop)) {
      const paidHere = replayable && device.trip.reached.includes(stop) && !device.trip.carriedOver.includes(stop)
        && hasMovement(device.ledger, movementId(destination, stop));
      if (!paidHere) break;
      const next = await api.act("depart", destination, stop);
      if (!next) return null;
      state = next;
      if (!TRAVEL_DONE.includes(next.result)) break;
      replayed.push(stop);
    }
    const earned = passed.has(stop) || (replayable && device.trip.stamped.includes(stop));
    if (earned && !state.trip.stamped.includes(stop)) {
      const next = await api.act("stamp", destination, stop);
      if (!next) return null;
      state = next;
    }
  }
  return { state, replayed, claimDevice: replayable };
}
