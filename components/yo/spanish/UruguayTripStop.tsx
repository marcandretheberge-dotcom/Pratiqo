"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Ticket } from "lucide-react";
import { FocusedTapGame, useExerciseView } from "../practice/FocusedTapGame";
import { IntroAudio } from "../shared/IntroAudio";
import { readInsteadPreferred } from "@/lib/yo/shared/readInsteadPreference";
import { approvedMontevideoClip, listeningGameId, stopCaption, stopEntryExercise, stopListening } from "@/lib/yo/spanish/montevideoListening";
import { PassCount, TripSaveNotice } from "./UruguayTripBoard";
import { useUruguayTrip } from "./useUruguayTrip";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { destinationCheers, mapPath } from "@/lib/yo/spanish/destinations";
import {
  hasVisited, isDetourStop, isStamped, montevideoStops, stamp, stopById, stopPath, pilotDoneMessage, travel, travelBlocker, tripHomeAction, type StopId,
} from "@/lib/yo/spanish/uruguayTrip";
import type { YoLocale } from "@/lib/yo/types";

/** One stop: the core Spanish game stamps it; interests are optional; the next trip costs one pass. */
export function UruguayTripStop({ stopId, locale }: { stopId: StopId; locale: YoLocale }) {
  const router = useRouter();
  const exercise = useExerciseView();
  const player = useRef<HTMLAudioElement | null>(null);
  const [finishedListening, setFinishedListening] = useState<StopId | null>(null);
  const { trip, ready, unknown, saveFailure, verifying, update } = useUruguayTrip();
  const [interest, setInterest] = useState<string | null>(null);
  /** Where a retried save should take the learner (the next stop after a trip), or nowhere after a stamp. */
  const [retryTarget, setRetryTarget] = useState<StopId | null>(null);
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const stop = stopById(stopId)!;
  // A detour is free and open at any time: no pass, no barrier, and it never leads the route.
  const detour = isDetourStop(stopId);
  const index = montevideoStops.findIndex(item => item.id === stopId);
  const following = detour ? undefined : montevideoStops[index + 1];
  const boardHref = buildYoLocaleHref(mapPath("uruguay"), locale);

  if (!ready) return <p className="es-trip-note" role="status">{label("Chargement de ton voyage…", "Loading your trip…", "Cargando tu viaje…")}</p>;
  if (unknown) return <div className="es-trip-away" role="status">
    <PassCount passes={trip.passes} locale={locale} verifying />
    <p>{label("Ton voyage n’a pas encore pu être lu sur cet appareil. Rien n’est perdu : on réessaie automatiquement.",
      "Your trip couldn’t be read on this device yet. Nothing is lost: we keep trying automatically.",
      "Todavía no se pudo leer tu viaje en este dispositivo. No se perdió nada: volvemos a intentar automáticamente.")}</p>
    <Link className="es-text" href={boardHref}>{label("Carte de Montevideo", "Montevideo map", "Mapa de Montevideo")}</Link>
  </div>;
  if (!detour && !hasVisited(trip, stopId)) return <div className="es-trip-away">
    <p>{label("Yoppo n’est pas encore arrivé ici. Utilise un pass depuis la carte pour voyager jusqu’à cette escale.",
      "Yoppo hasn’t arrived here yet. Use a pass from the map to travel to this stop.",
      "Yoppo todavía no llegó acá. Usá un pase desde el mapa para viajar a esta escala.")}</p>
    <Link className="es-primary" href={boardHref}>{label("Retour à la carte", "Back to the map", "Volver al mapa")}<ArrowRight size={18} aria-hidden /></Link>
  </div>;

  const stamped = isStamped(trip, stopId);
  const blocker = following ? travelBlocker(trip, following.id) : null;
  const open = (id: StopId) => router.push(buildYoLocaleHref(stopPath(id), locale));
  const goNext = () => {
    if (!following) return;
    setRetryTarget(following.id);
    if (update(state => travel(state, following.id, Date.now()))) open(following.id);
  };
  const retry = () => {
    if (saveFailure?.retry() && retryTarget) open(retryTarget);
  };
  const finished = tripHomeAction(trip).kind === "done";
  const recordedAudio = (text: string, onUnavailable: () => void) => {
    const clip = approvedMontevideoClip(text);
    return clip ? <IntroAudio key={clip} locale={locale} path={clip}
      text={text} label={text} speechLocale="es-UY" recordedOnly autoPlay suppressAutoPlay={readInsteadPreferred}
      onUnavailable={onUnavailable} playbackElement={() => player.current ?? (player.current = new Audio())} /> : null;
  };

  const listening = !stamped && finishedListening !== stopId && stopEntryExercise(stopId, key => localStorage.getItem(key)) === "voces";
  return <>
    <PassCount passes={trip.passes} locale={locale} verifying={verifying} />
    <TripSaveNotice failure={saveFailure} onRetry={retry} locale={locale} />
    <p className="es-trip-goal">{t(stop.goal, locale)}</p>
    {listening ? <FocusedTapGame singleTap key={listeningGameId(stopId)} gameId={listeningGameId(stopId)} rounds={stopListening(stopId)} language="es" locale={locale}
      exerciseId="core" passes={trip.passes} focusTitle={t(stop.title, locale)} audio={recordedAudio}
      onComplete={() => setFinishedListening(stopId)} /> :
    <FocusedTapGame singleTap key={stopId} gameId={`uruguay-trip:${stopId}:core`} rounds={stop.core} language="es" locale={locale} cheers={destinationCheers.uruguay}
      exerciseId="core" passes={trip.passes} focusTitle={t(stop.title, locale)} audio={recordedAudio}
      onComplete={() => { setRetryTarget(null); update(state => stamp(detour ? travel(state, stopId, Date.now()) : state, stopId)); }} />}
    {stopListening(stopId).length > 0 && <details className="es-disclosure">
      <summary>{label("Réécouter les voix de l’escale","Listen to the stop again","Volver a escuchar la escala")}</summary>
      {stopListening(stopId).map(({ cue }) => {
        if (!cue) return null;
        const caption = stopCaption(cue);
        return <div className="my-3" key={cue}>
          <p lang="es"><strong>{caption?.speaker}: </strong>{cue}</p>
          <IntroAudio locale={locale} text={cue} label={cue} speechLocale="es-UY" recordedOnly path={approvedMontevideoClip(cue)} />
          {caption && locale !== "es" && <details><summary>{label("Traduction", "Translation", "Traducción")}</summary>
            <p>{caption[locale]}</p></details>}
        </div>;
      })}
    </details>}

    {stamped && <section className="es-stamp" role="status" aria-live="polite">
      <BadgeCheck size={28} aria-hidden />
      <p><strong>{detour ? label(`Détour fait : ${stop.name}`, `Detour done: ${stop.name}`, `Desvío hecho: ${stop.name}`)
        : label(`Yoppo a tamponné ${stop.name}`, `Yoppo stamped ${stop.name}`, `Yoppo selló ${stop.name}`)}</strong>
        <small>{label("Tu peux revenir rejouer cette escale gratuitement.", "You can come back and replay this stop for free.", "Podés volver a jugar esta escala gratis.")}</small></p>
    </section>}

    {(stamped || detour) && <section className="es-interests" aria-labelledby="es-interests-title">
      <h2 id="es-interests-title" className="es-list-title">{label("Explorer selon tes intérêts", "Explore by interest", "Explorar según tus intereses")}</h2>
      <p className="es-stop-note">{label("Facultatif : ces activités ne bloquent pas le voyage.", "Optional: these activities never block the trip.", "Opcional: estas actividades no bloquean el viaje.")}</p>
      <div className="es-feria">{stop.interests.map(item =>
        <button type="button" key={item.id} className="es-focus-link" aria-pressed={interest === item.id}
          onClick={() => setInterest(interest === item.id ? null : item.id)}>{t(item.title, locale)}</button>)}
      </div>
      {stop.interests.filter(item => item.id === (stop.interests.some(i => i.id === exercise) ? exercise : interest)).map(item => <div key={item.id} className="es-interest">
        <p>{t(item.body, locale)}</p>
        <FocusedTapGame singleTap gameId={`uruguay-trip:${stopId}:${item.id}`} rounds={item.rounds} language="es" locale={locale} cheers={destinationCheers.uruguay}
          exerciseId={item.id} passes={trip.passes} focusTitle={t(item.title, locale)} audio={recordedAudio} />
      </div>)}
    </section>}

    <nav className="es-trip-next-stop" aria-label={label("Suite du voyage", "Next on the trip", "Sigue el viaje")}>
      {following
        ? hasVisited(trip, following.id)
          ? <Link className="es-primary" href={buildYoLocaleHref(stopPath(following.id), locale)}>{label("Aller à", "Go to", "Ir a")} {following.name}<ArrowRight size={18} aria-hidden /></Link>
          : <button type="button" className="es-primary" disabled={blocker !== null || verifying} onClick={goNext}>
              {label("Voyager vers", "Travel to", "Viajar a")} {following.name} · 1 pass<Ticket size={18} aria-hidden /></button>
        : finished && !detour ? <p className="es-trip-soon" role="status">{t(pilotDoneMessage, locale)}</p> : null}
      {detour && <small>{label("Détour facultatif : il ne bloque jamais le voyage et ne coûte aucun pass.",
        "Optional detour: it never blocks the trip and costs no pass.", "Desvío opcional: nunca bloquea el viaje y no cuesta ningún pase.")}</small>}
      {!detour && (following ? !hasVisited(trip, following.id) && blocker === "unstamped" : !stamped) && <small>{label("Termine le jeu pour faire tamponner cette escale.", "Finish the game to get this stop stamped.", "Terminá el juego para sellar esta escala.")}</small>}
      {following && blocker === "no_pass" && <small>{label("Plus de pass pour l’instant.", "No pass left for now.", "No te quedan pases por ahora.")}</small>}
      <Link className="es-text" href={boardHref}>{label("Carte de Montevideo", "Montevideo map", "Mapa de Montevideo")}</Link>
    </nav>
  </>;
}
