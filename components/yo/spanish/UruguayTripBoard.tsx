"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Lock, MapPin, RotateCcw } from "lucide-react";
import { MapYoppo } from "../journey/map/MapYoppo";
import { useUruguayTrip, type TripSaveFailure } from "./useUruguayTrip";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { destinations, mapPath } from "@/lib/yo/spanish/destinations";
import {
  hasVisited, isStamped, montevideoStops, nextStop, pilotDoneMessage, stopById, stopPath, travel, travelBlocker,
  tripHomeAction, type StopId, type TripState,
} from "@/lib/yo/spanish/uruguayTrip";
import type { YoLocale } from "@/lib/yo/types";

/** Where Yoppo waits before the first trip: the rambla, by the water. */
const START = { x: 50, y: 86 };

export function TripCheck({ locale, verifying = false }: { locale: YoLocale; verifying?: boolean }) {
  if (!verifying) return null;
  return <p className="es-passes" role="status">
    {t(lstr("Vérification de ton voyage…", "Checking your trip…", "Verificando tu viaje…"), locale)}
  </p>;
}

export function TripSaveNotice({ failure, onRetry, locale }: { failure: TripSaveFailure | null; onRetry: () => void; locale: YoLocale }) {
  const unverified = failure?.kind === "unverified";
  const retryRef = useRef(onRetry);
  const autoChecks = useRef(0);
  useEffect(() => { retryRef.current = onRetry; }, [onRetry]);
  useEffect(() => {
    if (!failure) { autoChecks.current = 0; return; }
    if (!unverified || autoChecks.current >= 3) return;
    const timer = setTimeout(() => { autoChecks.current += 1; retryRef.current(); }, 600);
    return () => clearTimeout(timer);
  }, [unverified, failure]);
  if (!failure) return null;
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  if (unverified) return <div className="es-save-error es-save-checking" role="status">
    <RotateCcw size={20} aria-hidden />
    <p>{label("Vérification de ton voyage…", "Checking your trip…", "Verificando tu viaje…")}</p>
    <button type="button" className="es-focus-link" onClick={onRetry}><RotateCcw size={16} aria-hidden />{label("Vérifier à nouveau", "Check again", "Verificar de nuevo")}</button>
  </div>;
  return <div className="es-save-error" role="alert">
    <AlertTriangle size={20} aria-hidden />
    <p>{label("Impossible de sauvegarder sur cet appareil.", "Could not save on this device.", "No se pudo guardar en este dispositivo.")}</p>
    <button type="button" className="es-focus-link" onClick={onRetry}><RotateCcw size={16} aria-hidden />{label("Réessayer", "Try again", "Reintentar")}</button>
  </div>;
}

type StopState = "stamped" | "visited" | "next" | "locked";
function stopState(trip: TripState, id: StopId): StopState {
  if (isStamped(trip, id)) return "stamped";
  if (hasVisited(trip, id)) return "visited";
  return nextStop(trip)?.id === id ? "next" : "locked";
}

/** The Montevideo map of the pilot: Yoppo's position, places to explore, and paid travel. */
type ArrivalLeg = { current: number; total: number; title: string; returning: boolean; done: boolean; enter: () => void };
export function UruguayTripBoard({ locale, arrival }: { locale: YoLocale; arrival?: ArrivalLeg }) {
  const router = useRouter();
  const { trip, ready, unknown, saveFailure, verifying, update } = useUruguayTrip();
  const [picked, setPicked] = useState<StopId | null>(null);
  const [pending, setPending] = useState<StopId | null>(null);
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const uruguay = destinations.uruguay;
  const here = stopById(trip.visited.at(-1)?.stop);
  const firstLeg = arrival && !arrival.done && !here;
  const inspected = picked && !firstLeg && (hasVisited(trip, picked) || travelBlocker(trip, picked) === null) ? stopById(picked) : undefined;
  const yoppo = inspected || here || START;
  const action = tripHomeAction(trip);
  const focus = stopById(picked) ?? (action.kind === "resume" ? action.stop : nextStop(trip)) ?? here ?? montevideoStops[0];
  const stopHref = (id: StopId) => buildYoLocaleHref(stopPath(id) + (arrival && !isStamped(trip,id) ? "?exercice=core" : ""), locale);
  const open = (stop: StopId) => router.push(stopHref(stop));

  function go(stop: StopId) {
    setPending(stop);
    if (update(state => travel(state, stop, Date.now()))) open(stop);
  }
  function retry() {
    if (saveFailure?.retry() && pending) open(pending);
  }

  const focusState = stopState(trip, focus.id);
  const blocker = ready && !verifying ? travelBlocker(trip, focus.id) : "order";
  const checking = label("Vérification de ton voyage…", "Checking your trip…", "Verificando tu viaje…");
  const statusText = (state: StopState, id: StopId) => unknown ? checking : state === "stamped" ? label("Tamponnée · revisite gratuite", "Stamped · free to revisit", "Sellada · volvé gratis")
    : state === "visited" ? label("Yoppo y est · termine le jeu pour la tamponner", "Yoppo is here · finish the game to stamp it", "Yoppo está acá · terminá el juego para sellarla")
    : travelBlocker(trip, id) === null ? label("Prochaine escale", "Next stop", "Próxima escala")
    : waitingText(id);
  function waitingText(id: StopId) {
    const before = montevideoStops[montevideoStops.findIndex(stop => stop.id === id) - 1];
    return before ? label(`Termine le jeu au ${before.name} pour voyager ici.`, `Finish the game at ${before.name} to travel here.`, `Terminá el juego en el ${before.name} para viajar acá.`)
      : label("Voyage d’abord jusqu’à l’escale précédente.", "Travel to the previous stop first.", "Primero viajá a la escala anterior.");
  }

  return <section className={arrival ? "es-trip-board es-country-board" : "es-trip-board"} data-trip-ready={ready ? "true" : "false"}>
    {!firstLeg && <TripCheck locale={locale} verifying={!ready || verifying} />}
    <TripSaveNotice failure={saveFailure} onRetry={retry} locale={locale} />
    <div className="es-trip-map">
      <Image src={uruguay.map} alt={t(uruguay.alt, locale)} width={960} height={640} sizes="(min-width: 768px) 620px, 100vw" priority />
      {!unknown && <span className="es-trip-yoppo" style={{ left: `${yoppo.x}%`, top: `${yoppo.y}%` }} aria-hidden><MapYoppo /></span>}
      {montevideoStops.map((stop, index) => {
        const state = stopState(trip, stop.id);
        if (firstLeg) return <span key={stop.id} className="es-trip-marker" data-state="locked" aria-label={stop.name}
          style={{ left: `${stop.x}%`, top: `${stop.y}%` }}><Lock size={15} aria-hidden /></span>;
        return <button type="button" key={stop.id} className="es-trip-marker" data-state={state} aria-pressed={focus.id === stop.id}
          style={{ left: `${stop.x}%`, top: `${stop.y}%` }} onClick={() => setPicked(stop.id)}
          aria-label={`${stop.name} · ${statusText(state, stop.id)}`}>
          {state === "stamped" ? <Check size={16} aria-hidden /> : index + 1}
        </button>;
      })}
    </div>
    <p className="es-trip-where">{unknown ? checking : here
      ? label(`Yoppo est à ${here.name}.`, `Yoppo is at ${here.name}.`, `Yoppo está en ${here.name}.`)
      : label("Yoppo t’attend sur la rambla.", "Yoppo is waiting on the rambla.", "Yoppo te espera en la rambla.")}</p>

    {firstLeg ? <div className="es-trip-place">
      <small>{label("Arrivée à Montevideo", "Arrival in Montevideo", "Llegada a Montevideo")} · {arrival.current}/{arrival.total}</small>
      <h2>{arrival.title}</h2>
      <button type="button" className="es-primary" disabled={!ready || unknown} onClick={arrival.enter}>
        {arrival.returning ? label("Reprendre mon voyage", "Resume my journey", "Retomar mi viaje") : label("Commencer mon voyage", "Start my journey", "Empezar mi viaje")}<ArrowRight size={18} aria-hidden/>
      </button>
    </div> : <><div className="es-trip-place" aria-live="polite">
      <small>{label("Escale", "Stop", "Escala")} {montevideoStops.indexOf(focus) + 1} · {focus.name}</small>
      <h2>{t(focus.title, locale)}</h2>
      <p>{t(focus.goal, locale)}</p>
      <p className="es-trip-place-status">{statusText(focusState, focus.id)}</p>
      {unknown ? null : focusState === "stamped" || focusState === "visited"
        ? <Link className="es-primary" href={stopHref(focus.id)}>
            {focusState === "stamped" ? label("Revenir à", "Return to", "Volver a") : label("Reprendre à", "Resume at", "Retomar en")} {focus.name}<ArrowRight size={18} aria-hidden /></Link>
        : blocker === null
          ? <button type="button" className="es-primary" onClick={() => go(focus.id)}>
              {label("Voyager vers", "Travel to", "Viajar a")} {focus.name}</button>
          : null}
    </div>

    <ol className="es-rows es-trip-stops" aria-label={label("Escales à Montevideo", "Montevideo stops", "Escalas en Montevideo")}>
      {montevideoStops.map((stop, index) => {
        const state = stopState(trip, stop.id);
        const Icon = state === "stamped" ? Check : state === "visited" ? MapPin : state === "next" && travelBlocker(trip, stop.id) === null ? ArrowRight : Lock;
        return <li key={stop.id}>
          <button type="button" className="es-row es-trip-stop" aria-pressed={focus.id === stop.id} onClick={() => setPicked(stop.id)}>
            <Icon aria-hidden size={21} />
            <span><small>{label("Escale", "Stop", "Escala")} {index + 1}</small><strong>{stop.name}</strong>
              <small>{statusText(state, stop.id)}</small></span>
          </button>
        </li>;
      })}
    </ol>

    {ready && !unknown && action.kind === "done" && <p className="es-trip-soon" role="status">{t(pilotDoneMessage, locale)}</p>}
    {!arrival && <Link className="es-row es-extra" href={buildYoLocaleHref(mapPath("uruguay"), locale)}>
      <span><strong>{label("Autres activités à Montevideo", "More to do in Montevideo", "Más para hacer en Montevideo")}</strong>
        <small>{label("Cartes postales, jeux de la feria et visite avec Yoppo", "Postcards, feria games and a visit with Yoppo", "Postales, juegos de la feria y visita con Yoppo")}</small></span>
      <ArrowRight size={17} aria-hidden />
    </Link>}
    <p className="es-trip-note">{label(
      "Révision gratuite. Tes tampons restent sur cet appareil.",
      "Free review. Stamps stay on this device.",
      "Repaso gratuito. Tus sellos se guardan en este dispositivo.",
    )}</p></>}
  </section>;
}
