"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { TRIP_STORAGE_KEY, freshTrip, parseTrip, type TripState } from "@/lib/yo/spanish/uruguayTrip";

type Change = (state: TripState) => TripState;
export type TripSaveFailure = { retry: () => boolean };

function readStored(): TripState | null {
  try { return parseTrip(localStorage.getItem(TRIP_STORAGE_KEY)); } catch { return null; }
}

/**
 * Pilot storage for the Uruguay trip: this device only, no account and no
 * purchase. Every change goes through the pure rules in `uruguayTrip.ts` and
 * is applied only once it is confirmed in storage (written, then read back).
 * When saving fails, the previous state (and pass balance) stays, and
 * `saveFailure.retry` replays the same change. Other tabs follow through the
 * `storage` event.
 */
export function useUruguayTrip() {
  const [trip, setTrip] = useState<TripState>(freshTrip);
  const [ready, setReady] = useState(false);
  const [saveFailure, setSaveFailure] = useState<TripSaveFailure | null>(null);
  const latest = useRef(trip);

  useEffect(() => {
    const load = () => {
      const stored = readStored() ?? freshTrip();
      latest.current = stored;
      setTrip(stored);
      setReady(true);
    };
    const frame = requestAnimationFrame(load);
    const changed = (event: StorageEvent) => { if (event.key === TRIP_STORAGE_KEY || event.key === null) load(); };
    window.addEventListener("storage", changed);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("storage", changed); };
  }, []);

  /** Apply a rule and confirm it is saved. Returns false when the rule refuses or saving fails. */
  const update = useCallback(function apply(change: Change): boolean {
    const current = readStored() ?? latest.current;
    let next: TripState;
    try { next = change(current); } catch { latest.current = current; setTrip(current); return false; }
    const serialized = JSON.stringify(next);
    let saved = false;
    try {
      localStorage.setItem(TRIP_STORAGE_KEY, serialized);
      saved = localStorage.getItem(TRIP_STORAGE_KEY) === serialized;
    } catch { saved = false; }
    if (!saved) {
      latest.current = current;
      setTrip(current);
      setSaveFailure({ retry: () => apply(change) });
      return false;
    }
    latest.current = next;
    setTrip(next);
    setSaveFailure(null);
    return true;
  }, []);

  return { trip, ready, saveFailure, update };
}
