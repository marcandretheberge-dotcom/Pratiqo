"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { YoLocale } from "@/lib/yo/types";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { parseCourseProgress } from "@/lib/yo/italian/course/courseProgress";
import { GUIDED_PROGRESS_KEY } from "@/lib/yo/personalized/profile";
import { italianCourseHref } from "@/lib/yo/italian/course/courseLinks";
import { pointsBalance, readLedger, readTrip, type PointsLedger, type TripProgress } from "@/lib/yo/trips/travelPoints";
import {
  departItaly, italyDestination, italyStopViews, openItalyMap, passedItalianUnits, saveItalyMap,
  ITALY_POINTS_STORAGE_KEY, ITALY_TRIP_STORAGE_KEY, type ItalyStopView,
} from "@/lib/yo/italian/travel/pointStops";
import { TRAVEL_DONE } from "@/lib/yo/trips/travelAccount";
import { travelApi, travelSession, type TravelSession } from "@/lib/yo/trips/travelClient";
import { syncTravelAccount, TRAVEL_DEVICE_OWNER_KEY } from "@/lib/yo/trips/travelSync";
import { primary, secondary } from "../guided/copy";

/**
 * "device": signed out, the device ledger (as before). "account": signed in with the
 * travel server on, the account is the only source and nothing is debited on the device.
 */
type Loaded =
  | { kind: "loading" } | { kind: "unknown" } | { kind: "reconcile" } | { kind: "account_unavailable" }
  | { kind: "ok"; ledger: PointsLedger; trip: TripProgress; account: TravelSession | null };

const copy = {
  fr: {
    title: "Mon voyage en Italie", coins: "coins", unknown: "Tes coins n'ont pas pu être lus sur cet appareil. Rien n'a été changé.",
    plane: "Avion", hop: "Trajet", leave: "Partir", open: "Ouvrir la ville", stamped: "Tampon gagné", reached: "Arrivé",
    order: "La ville d'avant d'abord.", unstamped: "Réussis le défi final de la ville d'avant.", insufficient: "Pas assez de coins pour l'instant.",
    rule: "Tu commences avec 2 000 coins. L'avion pour l'Italie coûte 1 500 coins et t'amène à Bologne. Chaque nouvelle ville coûte 200 coins. Revenir dans une ville est gratuit. +200 coins chaque mois.",
    saveFailed: "Le départ n'a pas pu être enregistré sur cet appareil.",
    reconcile: "Ton voyage est enregistré, mais pas tes coins. On les vérifie avant de les recompter. Rien n'a été changé.",
    resume: "Reprendre", coin: "coin",
    unavailable: "Ton voyage n'a pas pu être chargé depuis ton compte. Rien n'a été changé.", retry: "Réessayer", synced: "Même solde et même voyage sur le site et dans l'app.",
  },
  en: {
    title: "My trip in Italy", coins: "coins", unknown: "Your coins could not be read on this device. Nothing was changed.",
    plane: "Plane", hop: "Trip", leave: "Leave", open: "Open the city", stamped: "Stamp earned", reached: "Arrived",
    order: "The previous city first.", unstamped: "Pass the previous city's final challenge.", insufficient: "Not enough coins for now.",
    rule: "You start with 2,000 coins. The plane to Italy costs 1,500 coins and takes you to Bologna. Each new city costs 200 coins. Going back to a city is free. +200 coins every month.",
    saveFailed: "The departure could not be saved on this device.",
    reconcile: "Your trip is saved, but your coins are not. They are being checked before anything is counted again. Nothing was changed.",
    resume: "Resume", coin: "coin",
    unavailable: "Your trip could not be loaded from your account. Nothing was changed.", retry: "Try again", synced: "Same balance and same trip on the website and in the app.",
  },
  es: {
    title: "Mi viaje por Italia", coins: "coins", unknown: "No se pudieron leer tus coins en este dispositivo. No se cambió nada.",
    plane: "Avión", hop: "Trayecto", leave: "Salir", open: "Abrir la ciudad", stamped: "Sello obtenido", reached: "Llegaste",
    order: "Primero la ciudad anterior.", unstamped: "Supera el reto final de la ciudad anterior.", insufficient: "Todavía no tienes suficientes coins.",
    rule: "Empiezas con 2000 coins. El avión a Italia cuesta 1500 coins y te lleva a Bolonia. Cada ciudad nueva cuesta 200 coins. Volver a una ciudad es gratis. +200 coins cada mes.",
    saveFailed: "No se pudo guardar la salida en este dispositivo.",
    reconcile: "Tu viaje está guardado, pero tus coins no. Se están verificando antes de volver a contarlas. No se cambió nada.",
    resume: "Retomar", coin: "coin",
    unavailable: "No se pudo cargar tu viaje desde tu cuenta. No se cambió nada.", retry: "Reintentar", synced: "El mismo saldo y el mismo viaje en la web y en la app.",
  },
} as const;

export function ItalyCoinsMap({ catalog, locale }: { catalog: CourseCatalog; locale: YoLocale }) {
  const c = copy[locale];
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [error, setError] = useState(false);

  // Reads what this device really holds. Also used after a failed save, so the
  // screen shows the saved state: a debit kept without its arrival reads "Reprendre · 0 coin".
  const loadDevice = useCallback(() => {
    try {
      const now = Date.now();
      const progress = parseCourseProgress(localStorage.getItem(GUIDED_PROGRESS_KEY), catalog, now);
      const opened = openItalyMap(localStorage.getItem(ITALY_POINTS_STORAGE_KEY), localStorage.getItem(ITALY_TRIP_STORAGE_KEY), catalog, progress, now);
      if (opened.kind !== "ok") { setState({ kind: opened.kind }); return; }
      if (opened.changed) saveItalyMap(localStorage, opened.ledger, opened.trip);
      setState({ kind: "ok", ledger: opened.ledger, trip: opened.trip, account: null });
    } catch {
      setState({ kind: "unknown" });
    }
  }, [catalog]);

  // Signed in (and the travel server on): the account decides. What this device paid
  // before sign-in is replayed once into the account; nothing is debited twice.
  const loadAccount = useCallback(async (session: TravelSession) => {
    let device: { ledger: PointsLedger; trip: TripProgress } | null = null;
    let deviceOwner: string | null = null;
    let passed = new Set<string>();
    try {
      const ledger = readLedger(localStorage.getItem(ITALY_POINTS_STORAGE_KEY));
      const trip = readTrip(localStorage.getItem(ITALY_TRIP_STORAGE_KEY), italyDestination);
      if (ledger.kind === "ok" && trip.kind === "ok") device = { ledger: ledger.ledger, trip: trip.trip };
      deviceOwner = localStorage.getItem(TRAVEL_DEVICE_OWNER_KEY);
      passed = passedItalianUnits(catalog, parseCourseProgress(localStorage.getItem(GUIDED_PROGRESS_KEY), catalog, Date.now()));
    } catch { /* Storage unavailable: the account alone is shown. */ }
    const synced = await syncTravelAccount({ api: travelApi(session), destination: italyDestination, owner: session.owner, device, deviceOwner, passed });
    if (!synced) { setState({ kind: "account_unavailable" }); return; }
    if (synced.claimDevice) { try { localStorage.setItem(TRAVEL_DEVICE_OWNER_KEY, session.owner); } catch { /* Replays stay idempotent. */ } }
    setState({ kind: "ok", ledger: synced.state.ledger, trip: synced.state.trip, account: session });
  }, [catalog]);

  const load = useCallback(async () => {
    const session = await travelSession();
    if (session) await loadAccount(session); else loadDevice();
  }, [loadAccount, loadDevice]);

  useEffect(() => { void load(); }, [load]);

  if (state.kind === "loading") return null;
  if (state.kind !== "ok") return (
    <main lang={locale} className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <p role="alert" className="mt-4">{state.kind === "reconcile" ? c.reconcile : state.kind === "account_unavailable" ? c.unavailable : c.unknown}</p>
      {state.kind === "account_unavailable" && <button type="button" className={`${secondary} mt-3`} onClick={() => { setState({ kind: "loading" }); void load(); }}>{c.retry}</button>}
    </main>
  );

  const leave = async (view: ItalyStopView) => {
    if (state.account) {
      const next = await travelApi(state.account).act("depart", italyDestination, view.unitId);
      if (next && TRAVEL_DONE.includes(next.result)) { setState({ ...state, ledger: next.ledger, trip: next.trip }); setError(false); return; }
      setError(true);
      void load();
      return;
    }
    try {
      const next = departItaly(state.ledger, state.trip, view.unitId, Date.now());
      saveItalyMap(localStorage, next.ledger, next.trip);
      setState({ kind: "ok", ...next, account: null });
      setError(false);
    } catch {
      setError(true);
      loadDevice();
    }
  };
  const views = italyStopViews(state.ledger, state.trip);
  const amount = (n: number) => n.toLocaleString(locale === "en" ? "en-CA" : locale === "es" ? "es" : "fr-CA");

  return (
    <main lang={locale} className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <p className="mt-2 text-lg font-semibold" data-testid="italy-coins-balance">{amount(pointsBalance(state.ledger))} {c.coins}</p>
      <p className="mt-2 text-sm">{c.rule}</p>
      {state.account && <p className="mt-1 text-sm" data-testid="italy-coins-synced">{c.synced}</p>}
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
                    : <button type="button" className={`${primary} mt-2`} onClick={() => void leave(view)}>
                        {view.resume ? `${c.resume} · 0 ${c.coin}` : `${c.leave} · ${amount(view.cost)} ${c.coins}`}
                      </button>}
                </>}
          </li>
        ))}
      </ol>
    </main>
  );
}
