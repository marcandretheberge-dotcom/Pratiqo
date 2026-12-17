"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Lock, MapPin, RotateCcw, Ticket } from "lucide-react";
import { MapYoppo } from "../journey/map/MapYoppo";
import { useUruguayTrip, type TripSaveFailure } from "./useUruguayTrip";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { destinations, mapPath } from "@/lib/yo/spanish/destinations";
import {
  WELCOME_PASSES, hasVisited, isDetourStop, isStamped, montevideoDetours, montevideoStops, nextStop, pilotDoneMessage, stopById, stopPath, travel, travelBlocker,
  trialPassesLabel, tripHomeAction, type StopId, type TripState,
} from "@/lib/yo/spanish/uruguayTrip";
import type { YoLocale } from "@/lib/yo/types";

/** Where Yoppo waits before the first trip: the rambla, by the water. */
const START = { x: 50, y: 86 };

export function PassCount({ passes, locale, verifying = false }: { passes: number; locale: YoLocale; verifying?: boolean }) {
  const label = t(trialPassesLabel, locale);
  if (verifying) return <p className="es-passes" role="status">
    <span aria-hidden className="es-pass-dots"><Ticket size={18} /></span>
    {t(lstr("Vérification de ton voyage…", "Checking your trip…", "Verificando tu viaje…"), locale)}
  </p>;
  return <p className="es-passes" aria-label={`${passes} ${label}`}>
    <span aria-hidden className="es-pass-dots">{Array.from({ length: WELCOME_PASSES }, (_, i) =>
      <Ticket key={i} size={18} data-spent={i >= passes || undefined} />)}</span>
    <strong>{passes}</strong> {label}
  </p>;
}

/**
 * Shown when a trip or stamp is not confirmed. If the write failed, nothing
 * was spent and the same action can be retried. If the write could not be
 * read back, the trip may already be paid: the notice says it is checking
 * and re-checks once by itself; a confirmed trip then opens the stop.
 */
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
    <p>{label("Vérification de ton voyage… Si ton pass a déjà été utilisé, tu reprendras à cette escale sans en dépenser un autre.",
      "Checking your trip… If your pass was already used, you’ll resume at this stop without spending another.",
      "Verificando tu viaje… Si tu pase ya se usó, vas a retomar en esta escala sin gastar otro.")}</p>
    <button type="button" className="es-focus-link" onClick={onRetry}><RotateCcw size={16} aria-hidden />{label("Vérifier à nouveau", "Check again", "Verificar de nuevo")}</button>
  </div>;
  return <div className="es-save-error" role="alert">
    <AlertTriangle size={20} aria-hidden />
    <p>{label("Ton voyage n’a pas pu être enregistré sur cet appareil. Aucun pass n’a été dépensé.",
      "Your trip couldn’t be saved on this device. No pass was spent.",
      "No se pudo guardar tu viaje en este dispositivo. No se gastó ningún pase.")}</p>
    <button type="button" className="es-focus-link" onClick={onRetry}><RotateCcw size={16} aria-hidden />{label("Réessayer", "Try again", "Reintentar")}</button>
  </div>;
}

type StopState = "stamped" | "visited" | "next" | "locked" | "detour";
function stopState(trip: TripState, id: StopId): StopState {
  if (isStamped(trip, id)) return "stamped";
  if (hasVisited(trip, id)) return "visited";
  if (isDetourStop(id)) return "detour";
  return nextStop(trip)?.id === id ? "next" : "locked";
}

/** Route stops in map order, each optional detour right after the stop it follows. */
const mapEntries = montevideoStops.flatMap(stop => [stop, ...montevideoDetours.filter(d => d.detour?.after === stop.id)]);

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
  const detourText = label("Détour facultatif · gratuit", "Optional detour · free", "Desvío opcional · gratis");
  const statusText = (state: StopState, id: StopId) => unknown ? checking
    : isDetourStop(id) ? (state === "stamped" ? label("Détour fait · revisite gratuite", "Detour done · free to revisit", "Desvío hecho · volvé gratis") : detourText)
    : state === "stamped" ? label("Tamponnée · revisite gratuite", "Stamped · free to revisit", "Sellada · volvé gratis")
    : state === "visited" ? label("Yoppo y est · termine le jeu pour la tamponner", "Yoppo is here · finish the game to stamp it", "Yoppo está acá · terminá el juego para sellarla")
    : travelBlocker(trip, id) === null ? label("Prochaine escale · 1 pass", "Next stop · 1 pass", "Próxima escala · 1 pase")
    : travelBlocker(trip, id) === "no_pass" ? label("Plus de pass d’essai", "No trial pass left", "No quedan pases de prueba")
    : waitingText(id);
  function waitingText(id: StopId) {
    const before = montevideoStops[montevideoStops.findIndex(stop => stop.id === id) - 1];
    return before ? label(`Termine le jeu au ${before.name} pour voyager ici.`, `Finish the game at ${before.name} to travel here.`, `Terminá el juego en el ${before.name} para viajar acá.`)
      : label("Voyage d’abord jusqu’à l’escale précédente.", "Travel to the previous stop first.", "Primero viajá a la escala anterior.");
  }

  return <section className={arrival ? "es-trip-board es-country-board" : "es-trip-board"} data-trip-ready={ready ? "true" : "false"}>
    {!firstLeg && <PassCount passes={trip.passes} locale={locale} verifying={!ready || verifying} />}
    <TripSaveNotice failure={saveFailure} onRetry={retry} locale={locale} />
    <div className="es-trip-map">
      <Image src={uruguay.map} alt={t(uruguay.alt, locale)} width={960} height={640} sizes="(min-width: 768px) 620px, 100vw" priority />
      {!unknown && <span className="es-trip-yoppo" style={{ left: `${yoppo.x}%`, top: `${yoppo.y}%` }} aria-hidden><MapYoppo /></span>}
      {mapEntries.map(stop => {
        const index = montevideoStops.indexOf(stop);
        const state = stopState(trip, stop.id);
        if (firstLeg) return <span key={stop.id} className="es-trip-marker" data-state="locked" aria-label={stop.name}
          style={{ left: `${stop.x}%`, top: `${stop.y}%` }}><Lock size={15} aria-hidden /></span>;
        return <button type="button" key={stop.id} className="es-trip-marker" data-state={state} aria-pressed={focus.id === stop.id}
          style={{ left: `${stop.x}%`, top: `${stop.y}%` }} onClick={() => setPicked(stop.id)}
          aria-label={`${stop.name} · ${statusText(state, stop.id)}`}>
          {state === "stamped" ? <Check size={16} aria-hidden /> : index < 0 ? <MapPin size={15} aria-hidden /> : index + 1}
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
      <small>{isDetourStop(focus.id) ? detourText : `${label("Escale", "Stop", "Escala")} ${montevideoStops.indexOf(focus) + 1}`} · {focus.name}</small>
      <h2>{t(focus.title, locale)}</h2>
      <p>{t(focus.goal, locale)}</p>
      <p className="es-trip-place-status">{statusText(focusState, focus.id)}</p>
      {unknown ? null : focusState === "detour"
        ? <Link className="es-primary" href={stopHref(focus.id)}>
            {label("Faire le détour par", "Take the detour to", "Desviarse por")} {focus.name}<ArrowRight size={18} aria-hidden /></Link>
        : focusState === "stamped" || focusState === "visited"
        ? <Link className="es-primary" href={stopHref(focus.id)}>
            {focusState === "stamped" ? label("Revenir à", "Return to", "Volver a") : label("Reprendre à", "Resume at", "Retomar en")} {focus.name}<ArrowRight size={18} aria-hidden /></Link>
        : blocker === null
          ? <button type="button" className="es-primary" onClick={() => go(focus.id)}>
              {label("Voyager vers", "Travel to", "Viajar a")} {focus.name} · 1 pass<Ticket size={18} aria-hidden /></button>
          : null}
    </div>

    <ol className="es-rows es-trip-stops" aria-label={label("Escales à Montevideo", "Montevideo stops", "Escalas en Montevideo")}>
      {mapEntries.map(stop => {
        const index = montevideoStops.indexOf(stop);
        const state = stopState(trip, stop.id);
        const Icon = state === "stamped" ? Check : state === "visited" || state === "detour" ? MapPin : state === "next" && travelBlocker(trip, stop.id) === null ? Ticket : Lock;
        return <li key={stop.id}>
          <button type="button" className="es-row es-trip-stop" aria-pressed={focus.id === stop.id} onClick={() => setPicked(stop.id)}>
            <Icon aria-hidden size={21} />
            <span><small>{index < 0 ? detourText : `${label("Escale", "Stop", "Escala")} ${index + 1}`}</small><strong>{stop.name}</strong>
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
      "Aperçu : tes passes d’essai et tes tampons restent sur cet appareil. Toucher un lieu pour l’explorer est gratuit ; seul le bouton « Voyager » dépense un pass. Aucun achat n’est possible.",
      "Preview: your trial passes and stamps stay on this device. Tapping a place to explore it is free; only the “Travel” button spends a pass. No purchase is possible.",
      "Vista previa: tus pases de prueba y sellos quedan en este dispositivo. Tocar un lugar para explorarlo es gratis; solo el botón «Viajar» gasta un pase. No se puede comprar nada.",
    )}</p></>}
  </section>;
}
