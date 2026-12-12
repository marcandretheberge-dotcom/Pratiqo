"use client";
import { useCallback, useEffect, useState } from "react";
import { TRIP_STORAGE_KEY, freshTrip, parseTrip, type TripState } from "@/lib/yo/spanish/uruguayTrip";

type Change = (state: TripState) => TripState;
/**
 * `not_saved`: the write itself failed, so nothing changed (the balance shown is right).
 * `unverified`: the save could not be read (before or after writing), so the
 * stored trip is unknown. The UI shows "verifying" instead of a balance,
 * writes wait, and `retry` re-reads storage first: a trip already paid is
 * resumed, never paid twice (`travel` to a visited stop spends nothing).
 */
export type TripSaveFailure = { kind: "not_saved" | "unverified"; retry: () => boolean };

/** The stored trip, or null when storage cannot be read right now. A missing key is a new trip. */
function readStored(): TripState | null {
  try { return parseTrip(localStorage.getItem(TRIP_STORAGE_KEY)); } catch { return null; }
}

const REREAD_MS = 1000;

/**
 * Pilot storage for the Uruguay trip: this device only, no account and no
 * purchase. Every change goes through the pure rules in `uruguayTrip.ts`.
 *
 * Safety rules:
 * - A change is computed only from a state read from storage in the same
 *   call; it is never based on a guessed or default state, so an unreadable
 *   save is never overwritten by a fresh trip.
 * - It is applied only once confirmed (written, then read back).
 * - While storage cannot be read, the trip is "unknown": exploring stays
 *   possible, every write waits, and storage is re-read every second.
 */
export function useUruguayTrip() {
  const [trip, setTrip] = useState<TripState>(freshTrip);
  const [ready, setReady] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [saveFailure, setSaveFailure] = useState<TripSaveFailure | null>(null);

  const load = useCallback(() => {
    const stored = readStored();
    setReady(true);
    if (!stored) { setUnknown(true); return false; }
    setUnknown(false);
    setTrip(stored);
    // The save is readable again: the balance shown is now the stored one, and
    // an action attempted while it was unknown is dropped, not replayed.
    setSaveFailure(previous => previous?.kind === "unverified" ? null : previous);
    return true;
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(load);
    const changed = (event: StorageEvent) => { if (event.key === TRIP_STORAGE_KEY || event.key === null) load(); };
    window.addEventListener("storage", changed);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("storage", changed); };
  }, [load]);

  // While the save is unknown, keep trying to read it.
  useEffect(() => {
    if (!unknown) return;
    const timer = setInterval(load, REREAD_MS);
    return () => clearInterval(timer);
  }, [unknown, load]);

  /** Apply a rule and confirm it is saved. Returns false when the rule refuses or the save is not confirmed. */
  const update = useCallback(function apply(change: Change): boolean {
    const stored = readStored();
    if (!stored) {
      setUnknown(true);
      setSaveFailure({ kind: "unverified", retry: () => apply(change) });
      return false;
    }
    setUnknown(false);
    let next: TripState;
    try { next = change(stored); } catch { setTrip(stored); return false; }
    const serialized = JSON.stringify(next);
    // Already in storage (for example a trip saved before its read-back failed):
    // confirmed by this successful read, nothing to write and nothing to spend again.
    if (serialized === JSON.stringify(stored)) {
      setTrip(next);
      setSaveFailure(null);
      return true;
    }
    try { localStorage.setItem(TRIP_STORAGE_KEY, serialized); } catch {
      setTrip(stored);
      setSaveFailure({ kind: "not_saved", retry: () => apply(change) });
      return false;
    }
    let readBack: string | null = null;
    try { readBack = localStorage.getItem(TRIP_STORAGE_KEY); } catch { readBack = null; }
    if (readBack !== serialized) {
      setSaveFailure({ kind: "unverified", retry: () => apply(change) });
      return false;
    }
    setTrip(next);
    setSaveFailure(null);
    return true;
  }, []);

  return { trip, ready, unknown, saveFailure, verifying: unknown || saveFailure?.kind === "unverified", update };
}
