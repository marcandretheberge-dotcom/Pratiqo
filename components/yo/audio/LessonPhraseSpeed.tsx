"use client";

import { createContext, useContext } from "react";
import type { YoLocale } from "@/lib/yo/types";

export const PhraseSpeed = createContext(1);
export const usePhraseSpeed = () => useContext(PhraseSpeed);

export function LessonPhraseSpeed({ locale, change }: { locale: YoLocale; change: (rate: number) => void }) {
  const rate = usePhraseSpeed();
  const label = { fr: "Vitesse des phrases", en: "Phrase playback speed", es: "Velocidad de las frases" }[locale];
  const format = new Intl.NumberFormat(locale);
  return <label className="inline-flex shrink-0 items-center gap-1 text-sm text-slate-800" data-no-deck-tap data-no-deck-swipe>
    <span className="sr-only">{label}</span>
    <select value={rate} title={label} onChange={event => change(Number(event.target.value))}
      onKeyDown={event => {
        if (event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        change(event.key === "Home" ? 0.75 : 1.25);
      }}
      className="min-h-11 rounded-lg border border-slate-300 bg-white px-1.5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2">
      {[0.75, 1, 1.25].map(value => <option key={value} value={value}>{format.format(value)}×</option>)}
    </select>
  </label>;
}
