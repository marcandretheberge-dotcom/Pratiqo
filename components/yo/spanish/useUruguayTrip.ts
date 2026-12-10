"use client";
import { useCallback, useEffect, useState } from "react";
import { TRIP_STORAGE_KEY, freshTrip, parseTrip, type TripState } from "@/lib/yo/spanish/uruguayTrip";

/**
 * Pilot storage for the Uruguay trip: this device only, no account and no
 * purchase. Every change goes through the pure rules in `uruguayTrip.ts`, and
 * other tabs follow through the `storage` event.
 */
export function useUruguayTrip() {
  const [trip, setTrip] = useState<TripState>(freshTrip);
  const [ready, setReady] = useState(false);
  const [memoryOnly, setMemoryOnly] = useState(false);

  useEffect(() => {
    const load = () => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(TRIP_STORAGE_KEY); } catch { setMemoryOnly(true); }
      setTrip(parseTrip(raw));
      setReady(true);
    };
    const frame = requestAnimationFrame(load);
    const changed = (event: StorageEvent) => { if (event.key === TRIP_STORAGE_KEY || event.key === null) load(); };
    window.addEventListener("storage", changed);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("storage", changed); };
  }, []);

  /** Apply a rule to the latest stored state; returns false when the rule refuses. */
  const update = useCallback((change: (state: TripState) => TripState) => {
    let current = trip;
    try { current = parseTrip(localStorage.getItem(TRIP_STORAGE_KEY)); } catch { /* keep memory state */ }
    let next: TripState;
    try { next = change(current); } catch { setTrip(current); return false; }
    setTrip(next);
    try { localStorage.setItem(TRIP_STORAGE_KEY, JSON.stringify(next)); } catch { setMemoryOnly(true); }
    return true;
  }, [trip]);

  return { trip, ready, memoryOnly, update };
}
