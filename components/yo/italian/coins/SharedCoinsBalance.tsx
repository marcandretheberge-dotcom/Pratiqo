"use client";
import { useEffect, useState } from "react";
import type { YoLocale } from "@/lib/yo/types";
import { pointsBalance, readLedger } from "@/lib/yo/trips/travelPoints";
import { italianCoinsPath, ITALY_POINTS_STORAGE_KEY } from "@/lib/yo/italian/travel/pointStops";

/** Coin balance on the shared intro map; shown only once a balance exists on this device. */
export function SharedCoinsBalance({ locale }: { locale: YoLocale }) {
  const [n, set] = useState<number | null>(null);
  useEffect(() => {
    try {
      const read = readLedger(localStorage.getItem(ITALY_POINTS_STORAGE_KEY));
      if (read.kind === "ok") set(pointsBalance(read.ledger));
    } catch { /* No balance shown when storage is unavailable. */ }
  }, []);
  if (n === null) return null;
  return <a className="inline-flex min-h-11 items-center font-semibold text-emerald-900 underline" href={italianCoinsPath}>{n} coins · {{ fr: "mon voyage", en: "my trip", es: "mi viaje" }[locale]}</a>;
}
