"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import { parseTapProgress, tapProgressKey } from "@/lib/yo/practice/tapProgress";
import type { YoLocale } from "@/lib/yo/types";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

/** Shared by the 12-stop travel courses (Korean, Arabic). Defaults keep Korean's saved progress keys. */
export function KoreanCourseStart({ stops, locale, gamePrefix = "ko:travel:v1:", basePath = "/yo/langues/coreen/parcours" }: {
  stops: { id: string; rounds: number }[]; locale: YoLocale; gamePrefix?: string; basePath?: string;
}) {
  const current = useSyncExternalStore(subscribe, () => {
    try {
      for (const [index, stop] of stops.entries()) {
        const progress = parseTapProgress(localStorage.getItem(tapProgressKey(gamePrefix + stop.id)), stop.rounds);
        if (progress.position < stop.rounds + progress.review.length) {
          return index === 0 && !progress.position && !progress.review.length ? -1 : index;
        }
      }
      return stops.length;
    } catch { return -1; }
  }, () => -1);
  const target = stops[Math.max(0, current)]?.id ?? "bilan";
  const label = current < 0 ? { fr: "Commencer maintenant", en: "Start learning now", es: "Empezar ahora" }
    : current === stops.length ? { fr: "Revoir mon bilan", en: "Review my checkpoint", es: "Ver mi balance" }
    : { fr: "Reprendre mon voyage", en: "Continue my journey", es: "Continuar mi viaje" };
  return <Link className="block w-full rounded-xl bg-emerald-900 p-4 text-center font-bold text-white"
    href={buildYoLocaleHref(basePath + "/" + target, locale)}>{label[locale]}</Link>;
}
