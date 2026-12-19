"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { YoLocale } from "@/lib/yo/types";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { parseCourseProgress } from "@/lib/yo/italian/course/courseProgress";
import { GUIDED_PROGRESS_KEY } from "@/lib/yo/personalized/profile";
import { italianCourseHref } from "@/lib/yo/italian/course/courseLinks";
import { pointsBalance, type PointsLedger, type TripProgress } from "@/lib/yo/trips/travelPoints";
import {
  departItaly, italyStopViews, openItalyMap, saveItalyMap, ITALY_POINTS_STORAGE_KEY, ITALY_TRIP_STORAGE_KEY, type ItalyStopView,
} from "@/lib/yo/italian/travel/pointStops";
import { primary, secondary } from "../guided/copy";

type Loaded = { kind: "loading" } | { kind: "unknown" } | { kind: "reconcile" } | { kind: "ok"; ledger: PointsLedger; trip: TripProgress };

const copy = {
  fr: {
    title: "Mon voyage en Italie", coins: "coins", unknown: "Tes coins n'ont pas pu être lus sur cet appareil. Rien n'a été changé.",
    plane: "Avion", hop: "Trajet", leave: "Partir", open: "Ouvrir la ville", stamped: "Tampon gagné", reached: "Arrivé",
    order: "La ville d'avant d'abord.", unstamped: "Réussis le défi final de la ville d'avant.", insufficient: "Pas assez de coins pour l'instant.",
    rule: "Tu commences avec 2 000 coins. L'avion pour l'Italie coûte 1 500 coins et t'amène à Bologne. Chaque nouvelle ville coûte 200 coins. Revenir dans une ville est gratuit. +200 coins chaque mois.",
    saveFailed: "Le départ n'a pas pu être enregistré sur cet appareil.",
    reconcile: "Ton voyage est enregistré, mais pas tes coins. On les vérifie avant de les recompter. Rien n'a été changé.",
    resume: "Reprendre", coin: "coin",
  },
  en: {
    title: "My trip in Italy", coins: "coins", unknown: "Your coins could not be read on this device. Nothing was changed.",
    plane: "Plane", hop: "Trip", leave: "Leave", open: "Open the city", stamped: "Stamp earned", reached: "Arrived",
    order: "The previous city first.", unstamped: "Pass the previous city's final challenge.", insufficient: "Not enough coins for now.",
    rule: "You start with 2,000 coins. The plane to Italy costs 1,500 coins and takes you to Bologna. Each new city costs 200 coins. Going back to a city is free. +200 coins every month.",
    saveFailed: "The departure could not be saved on this device.",
    reconcile: "Your trip is saved, but your coins are not. They are being checked before anything is counted again. Nothing was changed.",
    resume: "Resume", coin: "coin",
  },
  es: {
    title: "Mi viaje por Italia", coins: "coins", unknown: "No se pudieron leer tus coins en este dispositivo. No se cambió nada.",
    plane: "Avión", hop: "Trayecto", leave: "Salir", open: "Abrir la ciudad", stamped: "Sello obtenido", reached: "Llegaste",
    order: "Primero la ciudad anterior.", unstamped: "Supera el reto final de la ciudad anterior.", insufficient: "Todavía no tienes suficientes coins.",
    rule: "Empiezas con 2000 coins. El avión a Italia cuesta 1500 coins y te lleva a Bolonia. Cada ciudad nueva cuesta 200 coins. Volver a una ciudad es gratis. +200 coins cada mes.",
    saveFailed: "No se pudo guardar la salida en este dispositivo.",
    reconcile: "Tu viaje está guardado, pero tus coins no. Se están verificando antes de volver a contarlas. No se cambió nada.",
    resume: "Retomar", coin: "coin",
  },
} as const;

export function ItalyCoinsMap({ catalog, locale }: { catalog: CourseCatalog; locale: YoLocale }) {
  const c = copy[locale];
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [error, setError] = useState(false);

  // Reads what this device really holds. Also used after a failed save, so the
  // screen shows the saved state: a debit kept without its arrival reads "Reprendre · 0 coin".
  const load = useCallback(() => {
    try {
      const now = Date.now();
      const progress = parseCourseProgress(localStorage.getItem(GUIDED_PROGRESS_KEY), catalog, now);
      const opened = openItalyMap(localStorage.getItem(ITALY_POINTS_STORAGE_KEY), localStorage.getItem(ITALY_TRIP_STORAGE_KEY), catalog, progress, now);
      if (opened.kind !== "ok") { setState({ kind: opened.kind }); return; }
      if (opened.changed) saveItalyMap(localStorage, opened.ledger, opened.trip);
      setState({ kind: "ok", ledger: opened.ledger, trip: opened.trip });
    } catch {
      setState({ kind: "unknown" });
    }
  }, [catalog]);

  useEffect(load, [load]);

  if (state.kind === "loading") return null;
  if (state.kind !== "ok") return <main lang={locale} className="mx-auto max-w-xl p-6"><h1 className="text-2xl font-bold">{c.title}</h1><p role="alert" className="mt-4">{state.kind === "reconcile" ? c.reconcile : c.unknown}</p></main>;

  const leave = (view: ItalyStopView) => {
    try {
      const next = departItaly(state.ledger, state.trip, view.unitId, Date.now());
      saveItalyMap(localStorage, next.ledger, next.trip);
      setState({ kind: "ok", ...next });
      setError(false);
    } catch {
      setError(true);
      load();
    }
  };
  const views = italyStopViews(state.ledger, state.trip);
  const amount = (n: number) => n.toLocaleString(locale === "en" ? "en-CA" : locale === "es" ? "es" : "fr-CA");

  return (
    <main lang={locale} className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <p className="mt-2 text-lg font-semibold" data-testid="italy-coins-balance">{amount(pointsBalance(state.ledger))} {c.coins}</p>
      <p className="mt-2 text-sm">{c.rule}</p>
      {error && <p role="alert" className="mt-3 font-semibold">{c.saveFailed}</p>}
      <ol className="mt-6 space-y-3">
        {views.map((view, index) => (
          <li key={view.unitId} className="rounded-2xl border border-emerald-200 p-4">
            <p className="font-bold">{index + 1}. {view.city}</p>
            {view.state === "stamped" && <p className="text-sm">{c.stamped}</p>}
            {view.state === "reached" && <p className="text-sm">{c.reached}</p>}
            {view.state === "stamped" || view.state === "reached"
              ? <Link className={`${secondary} mt-2`} href={italianCourseHref(locale, view.unitId)}>{c.open}</Link>
              : view.state === "next" && <>
                  {!view.resume && <p className="text-sm">{index === 0 ? c.plane : c.hop} · {amount(view.cost)} {c.coins}</p>}
                  {view.blocker
                    ? <p className="mt-1 text-sm">{view.blocker === "unstamped" ? c.unstamped : view.blocker === "insufficient" ? c.insufficient : c.order}</p>
                    : <button type="button" className={`${primary} mt-2`} onClick={() => leave(view)}>
                        {view.resume ? `${c.resume} · 0 ${c.coin}` : `${c.leave} · ${amount(view.cost)} ${c.coins}`}
                      </button>}
                </>}
          </li>
        ))}
      </ol>
    </main>
  );
}
