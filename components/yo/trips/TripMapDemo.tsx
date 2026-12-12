"use client";

import { useState } from "react";
import { TripMap, type TripMapStop, type TripMapYoppo } from "./TripMap";
import type { YoLocale } from "@/lib/yo/types";

/** Fake 3×5 journey used only by the noindex demonstration page. */
export const TRIP_MAP_DEMO_STOPS: readonly TripMapStop[] = [
  { id: "demo-01", name: "Place du Port", x: 16, y: 24, state: "done", arriveBy: "plane", city: "Port-Clair" },
  { id: "demo-02", name: "Halle aux fruits", x: 33, y: 18, state: "done", arriveBy: "taxi", city: "Port-Clair" },
  { id: "demo-03", name: "Vieille fontaine", x: 50, y: 26, state: "done", arriveBy: "taxi", city: "Port-Clair" },
  { id: "demo-04", name: "Théâtre des Quais", x: 67, y: 18, state: "open", arriveBy: "taxi", city: "Port-Clair" },
  { id: "demo-05", name: "Promenade du soir", x: 84, y: 27, state: "purchasable", arriveBy: "taxi", city: "Port-Clair" },
  { id: "demo-06", name: "Marché des voiles", x: 82, y: 50, state: "locked", arriveBy: "bus", city: "Baie-des-Jeux" },
  { id: "demo-07", name: "Hôtel des Dunes", x: 65, y: 56, state: "locked", arriveBy: "taxi", city: "Baie-des-Jeux" },
  { id: "demo-08", name: "Atelier blanc", x: 48, y: 48, state: "locked", arriveBy: "taxi", city: "Baie-des-Jeux" },
  { id: "demo-09", name: "Île aux lampions", x: 31, y: 55, state: "locked", arriveBy: "taxi", city: "Baie-des-Jeux" },
  { id: "demo-10", name: "Plage du couchant", x: 15, y: 49, state: "locked", arriveBy: "taxi", city: "Baie-des-Jeux" },
  { id: "demo-11", name: "Porte ancienne", x: 17, y: 76, state: "locked", arriveBy: "bus", city: "Cap-des-Mots" },
  { id: "demo-12", name: "Ruelle des lanternes", x: 34, y: 82, state: "locked", arriveBy: "taxi", city: "Cap-des-Mots" },
  { id: "demo-13", name: "Phare du cap", x: 51, y: 74, state: "locked", arriveBy: "taxi", city: "Cap-des-Mots" },
  { id: "demo-14", name: "Terrain des vents", x: 68, y: 82, state: "locked", arriveBy: "taxi", city: "Cap-des-Mots" },
  { id: "demo-15", name: "Môle du départ", x: 85, y: 75, state: "locked", arriveBy: "taxi", city: "Cap-des-Mots" },
];

const COPY = {
  fr: {
    kicker: "Démonstration · données factices",
    title: "Carte de voyage",
    note: "Aperçu d’affichage seulement. Les lieux, villes et états sont inventés. Aucun point, billet ou paiement n’est géré ici.",
    selected: (name: string) => `Dernier lieu touché : ${name}.`,
    none: "Touche un niveau pour envoyer son identifiant. La carte n’ouvre rien toute seule.",
    taxi: "Démo : Yoppo en taxi",
    bus: "Démo : Yoppo en bus",
    reset: "Replacer Yoppo",
  },
  en: {
    kicker: "Demonstration · fake data",
    title: "Trip map",
    note: "Display preview only. Places, cities and states are invented. No points, tickets or payments are handled here.",
    selected: (name: string) => `Last tapped stop: ${name}.`,
    none: "Tap a level to send its id. The map itself opens nothing.",
    taxi: "Demo: Yoppo by taxi",
    bus: "Demo: Yoppo by bus",
    reset: "Put Yoppo back",
  },
  es: {
    kicker: "Demostración · datos ficticios",
    title: "Mapa del viaje",
    note: "Solo una vista de presentación. Lugares, ciudades y estados son inventados. Aquí no hay puntos, boletos ni pagos.",
    selected: (name: string) => `Último lugar tocado: ${name}.`,
    none: "Tocá un nivel para enviar su identificador. El mapa no abre nada solo.",
    taxi: "Demo: Yoppo en taxi",
    bus: "Demo: Yoppo en bus",
    reset: "Volver a colocar a Yoppo",
  },
} as const;

export function TripMapDemo({ locale = "fr" }: { locale?: YoLocale }) {
  const copy = COPY[locale];
  const [selected, setSelected] = useState<string | null>(null);
  const [yoppo, setYoppo] = useState<TripMapYoppo>({ stopId: "demo-04" });
  const selectedStop = TRIP_MAP_DEMO_STOPS.find(stop => stop.id === selected);

  return <div className="trip-map-demo" lang={locale}>
    <p className="trip-map-demo-note">{copy.kicker}</p>
    <h1>{copy.title}</h1>
    <p className="trip-map-demo-note">{copy.note}</p>
    <div className="trip-map-demo-actions">
      <button type="button" onClick={() => setYoppo({ stopId: "demo-05" })}>{copy.taxi}</button>
      <button type="button" onClick={() => setYoppo({ stopId: "demo-06" })}>{copy.bus}</button>
      <button type="button" onClick={() => setYoppo({ stopId: "demo-04" })}>{copy.reset}</button>
    </div>
    <TripMap
      locale={locale}
      map={{
        src: "/images/yo/montevideo/carte-illustree.webp",
        alt: locale === "en" ? "Illustrated tourist map used as a demonstration backdrop."
          : locale === "es" ? "Mapa turístico ilustrado usado como fondo de demostración."
          : "Carte touristique illustrée utilisée comme fond de démonstration.",
      }}
      stops={TRIP_MAP_DEMO_STOPS}
      yoppo={yoppo}
      onSelect={setSelected}
    />
    <p className="trip-map-demo-status" role="status">
      {selectedStop ? copy.selected(selectedStop.name) : copy.none}
    </p>
  </div>;
}
