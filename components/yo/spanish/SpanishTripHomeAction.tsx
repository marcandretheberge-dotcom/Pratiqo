"use client";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Ticket } from "lucide-react";
import { PassCount, TripSaveNotice } from "./UruguayTripBoard";
import { useUruguayTrip } from "./useUruguayTrip";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { pilotDoneMessage, stopPath, travel, tripHomeAction, tripPath } from "@/lib/yo/spanish/uruguayTrip";
import type { YoLocale } from "@/lib/yo/types";

/**
 * The Spanish home's lead action once a learner has started the Montevideo
 * pilot: resume the current stop, travel to the next one, or see that the
 * pilot is finished. A first visit shows nothing here: choosing a
 * destination is the first action.
 */
export function SpanishTripHomeAction({ locale }: { locale: YoLocale }) {
  const { trip, ready, unknown, saveFailure, verifying, update } = useUruguayTrip();
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  if (!ready) return null;
  if (unknown) return <section className="es-home-action" aria-labelledby="es-home-action-title">
    <h2 id="es-home-action-title" className="es-list-title">{label("Ton voyage à Montevideo", "Your Montevideo trip", "Tu viaje a Montevideo")}</h2>
    <PassCount passes={trip.passes} locale={locale} verifying />
  </section>;
  const action = tripHomeAction(trip);
  if (action.kind === "start") return null;
  const href = (path: string) => buildYoLocaleHref(path, locale);

  return <section className="es-home-action" aria-labelledby="es-home-action-title">
    <h2 id="es-home-action-title" className="es-list-title">{label("Ton voyage à Montevideo", "Your Montevideo trip", "Tu viaje a Montevideo")}</h2>
    <PassCount passes={trip.passes} locale={locale} verifying={verifying} />
    {action.kind === "travel" && <TripSaveNotice failure={saveFailure} locale={locale}
      onRetry={() => { if (saveFailure?.retry()) window.location.assign(href(stopPath(action.stop.id))); }} />}
    {action.kind === "resume" && <Link className="es-primary" href={href(stopPath(action.stop.id))}>
      {label("Reprendre à", "Resume at", "Retomar en")} {action.stop.name}<ArrowRight size={18} aria-hidden /></Link>}
    {action.kind === "travel" && <>
      <button type="button" className="es-primary" disabled={verifying} onClick={() => {
        if (update(state => travel(state, action.stop.id, Date.now()))) window.location.assign(href(stopPath(action.stop.id)));
      }}>{label("Voyager vers", "Travel to", "Viajar a")} {action.stop.name} · 1 pass<Ticket size={18} aria-hidden /></button>
      <Link className="es-text" href={href(stopPath(action.back.id))}>{label("Retourner à", "Go back to", "Volver a")} {action.back.name}</Link>
    </>}
    {action.kind === "done" && <>
      <p className="es-stamp" role="status"><BadgeCheck size={24} aria-hidden /><strong>{t(pilotDoneMessage, locale)}</strong></p>
      <Link className="es-text" href={href(tripPath)}>{label("Revoir la carte de Montevideo", "See the Montevideo map again", "Volver al mapa de Montevideo")}</Link>
    </>}
  </section>;
}
