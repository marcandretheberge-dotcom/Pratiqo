"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock, MapPin, Ticket } from "lucide-react";
import { useUruguayTrip } from "./useUruguayTrip";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { destinations, mapPath } from "@/lib/yo/spanish/destinations";
import {
  WELCOME_PASSES, hasVisited, isStamped, montevideoStops, nextStop, stopPath, pilotDoneMessage, trialPassesLabel, travel, travelBlocker, type StopId,
} from "@/lib/yo/spanish/uruguayTrip";
import type { YoLocale } from "@/lib/yo/types";

export function PassCount({ passes, locale }: { passes: number; locale: YoLocale }) {
  const label = t(trialPassesLabel, locale);
  return <p className="es-passes" aria-label={`${passes} ${label}`}>
    <span aria-hidden className="es-pass-dots">{Array.from({ length: WELCOME_PASSES }, (_, i) =>
      <Ticket key={i} size={18} data-spent={i >= passes || undefined} />)}</span>
    <strong>{passes}</strong> {label}
  </p>;
}

/** The Montevideo map of the pilot: passes, stops and the one next action. */
export function UruguayTripBoard({ locale }: { locale: YoLocale }) {
  const router = useRouter();
  const { trip, ready, memoryOnly, update } = useUruguayTrip();
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const next = nextStop(trip);
  const uruguay = destinations.uruguay;

  function go(stop: StopId) {
    if (update(state => travel(state, stop, Date.now()))) router.push(buildYoLocaleHref(stopPath(stop), locale));
  }

  return <section className="es-trip-board" data-trip-ready={ready ? "true" : "false"}>
    <PassCount passes={trip.passes} locale={locale} />
    <div className="es-trip-map">
      <Image src={uruguay.map} alt={t(uruguay.alt, locale)} width={960} height={640} sizes="(min-width: 768px) 620px, 100vw" priority />
      {montevideoStops.map((stop, index) => {
        const state = isStamped(trip, stop.id) ? "stamped" : hasVisited(trip, stop.id) ? "visited" : next?.id === stop.id ? "next" : "locked";
        return <span key={stop.id} className="es-trip-marker" data-state={state} style={{ left: `${stop.x}%`, top: `${stop.y}%` }} aria-hidden>
          {state === "stamped" ? <Check size={16} /> : index + 1}
        </span>;
      })}
    </div>

    <ol className="es-rows es-trip-stops" aria-label={label("Escales à Montevideo", "Montevideo stops", "Escalas en Montevideo")}>
      {montevideoStops.map((stop, index) => {
        const visited = hasVisited(trip, stop.id), stamped = isStamped(trip, stop.id);
        const blocker = ready ? travelBlocker(trip, stop.id) : "order";
        return <li key={stop.id} className="es-row">
          {stamped ? <Check aria-hidden size={21} /> : visited ? <MapPin aria-hidden size={21} /> : <Lock aria-hidden size={21} />}
          <span><small>{label("Escale", "Stop", "Escala")} {index + 1} · {stop.name}</small>
            <strong>{t(stop.title, locale)}</strong>
            <small>{stamped ? label("Tamponnée · revisite gratuite", "Stamped · free to revisit", "Sellada · volvé gratis")
              : visited ? label("Tu y es · termine le jeu pour la tamponner", "You’re here · finish the game to stamp it", "Estás acá · terminá el juego para sellarla")
              : blocker === "unstamped" ? label("Tamponne d’abord l’escale précédente", "Stamp the previous stop first", "Primero sellá la escala anterior")
              : blocker === "no_pass" ? label("Plus de pass pour l’instant", "No pass left for now", "No te quedan pases por ahora")
              : t(stop.goal, locale)}</small></span>
          {visited
            ? <Link className="es-trip-action" href={buildYoLocaleHref(stopPath(stop.id), locale)}>{stamped ? label("Revenir", "Return", "Volver") : label("Continuer", "Continue", "Seguir")}<ArrowRight size={17} aria-hidden /></Link>
            : blocker === null
              ? <button type="button" className="es-primary es-trip-travel" onClick={() => go(stop.id)}>
                  {label("Voyager vers", "Travel to", "Viajar a")} {stop.name} · 1 pass<Ticket size={17} aria-hidden /></button>
              : null}
        </li>;
      })}
    </ol>

    <Link className="es-row es-extra" href={buildYoLocaleHref(mapPath("uruguay"), locale)}>
      <span><strong>{label("Autres activités à Montevideo", "More to do in Montevideo", "Más para hacer en Montevideo")}</strong>
        <small>{label("Cartes postales, jeux de la feria et visite avec Yoppo", "Postcards, feria games and a visit with Yoppo", "Postales, juegos de la feria y visita con Yoppo")}</small></span>
      <ArrowRight size={17} aria-hidden />
    </Link>
    {ready && !next && <p className="es-trip-soon" role="status">
      {t(pilotDoneMessage, locale)}
    </p>}
    <p className="es-trip-note">{label(
      "Aperçu : tes passes et tes tampons restent sur cet appareil. Aucun achat n’est possible.",
      "Preview: your passes and stamps stay on this device. No purchase is possible.",
      "Vista previa: tus pases y sellos quedan en este dispositivo. No se puede comprar nada.",
    )}{memoryOnly ? " " + label("Le stockage est indisponible : ta progression durera le temps de la visite.", "Storage is unavailable: progress lasts for this visit.", "El almacenamiento no está disponible: el progreso dura esta visita.") : ""}</p>
  </section>;
}
