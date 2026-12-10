"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { TRIP_STORAGE_KEY, freshTrip, parseTrip, type TripState } from "@/lib/yo/spanish/uruguayTrip";

type Change = (state: TripState) => TripState;
/**
 * `not_saved`: the write itself failed, so nothing changed (the balance shown is right).
 * `unverified`: the write went through but could not be read back, so the
 * change may already be stored. The UI shows "verifying" instead of a balance
 * and `retry` re-reads storage first: a trip already paid is resumed, never
 * paid twice (`travel` to a visited stop spends nothing).
 */
export type TripSaveFailure = { kind: "not_saved" | "unverified"; retry: () => boolean };

function readStored(): TripState | null {
  try { return parseTrip(localStorage.getItem(TRIP_STORAGE_KEY)); } catch { return null; }
}

/**
 * Pilot storage for the Uruguay trip: this device only, no account and no
 * purchase. Every change goes through the pure rules in `uruguayTrip.ts` and
 * is applied only once it is confirmed in storage (written, then read back).
 * Other tabs follow through the `storage` event.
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

  /** Apply a rule and confirm it is saved. Returns false when the rule refuses or the save is not confirmed. */
  const update = useCallback(function apply(change: Change): boolean {
    const stored = readStored();
    const current = stored ?? latest.current;
    let next: TripState;
    try { next = change(current); } catch { latest.current = current; setTrip(current); return false; }
    const serialized = JSON.stringify(next);
    // Already in storage (for example a trip saved before its read-back failed):
    // confirmed by this successful read, nothing to write and nothing to spend again.
    if (stored && serialized === JSON.stringify(stored)) {
      latest.current = next;
      setTrip(next);
      setSaveFailure(null);
      return true;
    }
    try { localStorage.setItem(TRIP_STORAGE_KEY, serialized); } catch {
      latest.current = current;
      setTrip(current);
      setSaveFailure({ kind: "not_saved", retry: () => apply(change) });
      return false;
    }
    let readBack: string | null = null;
    try { readBack = localStorage.getItem(TRIP_STORAGE_KEY); } catch { readBack = null; }
    if (readBack !== serialized) {
      setSaveFailure({ kind: "unverified", retry: () => apply(change) });
      return false;
    }
    latest.current = next;
    setTrip(next);
    setSaveFailure(null);
    return true;
  }, []);

  return { trip, ready, saveFailure, verifying: saveFailure?.kind === "unverified", update };
}
