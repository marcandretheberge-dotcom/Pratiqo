"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bus, Car, Check, Lock, Plane, Ticket } from "lucide-react";
import { MapYoppo } from "@/components/yo/journey/map/MapYoppo";
import { useMapReducedMotion } from "@/components/yo/journey/map/useMapReducedMotion";
import type { YoLocale } from "@/lib/yo/types";

/** Display states only. Unlocking, points and tickets stay outside this map. */
export type TripMapStopState = "done" | "open" | "purchasable" | "locked";
export type TripMapTransport = "plane" | "taxi" | "bus";

export type TripMapStop = {
  id: string;
  name: string;
  /** Position on the tourist illustration, in percent of the artwork. */
  x: number;
  y: number;
  state: TripMapStopState;
  /** How Yoppo arrives at this stop. The first stop is usually a plane. */
  arriveBy: TripMapTransport;
  /** Optional city label. A bus arrival starts a new city band. */
  city?: string;
};

export type TripMapImage = {
  src: string;
  alt: string;
};

export type TripMapYoppo = {
  /** Last visited stop. Coordinates are taken from that stop unless overridden. */
  stopId: string | null;
  x?: number;
  y?: number;
};

export type TripMapProps = {
  map: TripMapImage;
  stops: readonly TripMapStop[];
  yoppo: TripMapYoppo;
  onSelect: (id: string) => void;
  locale?: YoLocale;
};

type Point = { x: number; y: number };
type CityBand = { name: string; start: number; end: number };

const COPY = {
  fr: {
    map: "Carte du voyage",
    legend: "Légende de la carte",
    done: "Fait",
    open: "Ouvert",
    purchasable: "Achetable",
    locked: "Verrouillé",
    plane: "Avion",
    taxi: "Taxi",
    bus: "Bus",
    yoppo: "Yoppo",
    yoppoAt: (name: string) => `Yoppo est à ${name}.`,
    yoppoAway: "Yoppo n’est pas encore sur un lieu.",
    travelling: (how: string) => `Yoppo voyage en ${how}.`,
    stop: (n: number, name: string, state: string, how: string) =>
      `Niveau ${n}, ${name}, ${state}, arrivée en ${how}`,
    city: (n: number) => `Ville ${n}`,
  },
  en: {
    map: "Trip map",
    legend: "Map legend",
    done: "Done",
    open: "Open",
    purchasable: "Available to buy",
    locked: "Locked",
    plane: "Plane",
    taxi: "Taxi",
    bus: "Bus",
    yoppo: "Yoppo",
    yoppoAt: (name: string) => `Yoppo is at ${name}.`,
    yoppoAway: "Yoppo is not on a stop yet.",
    travelling: (how: string) => `Yoppo is travelling by ${how}.`,
    stop: (n: number, name: string, state: string, how: string) =>
      `Level ${n}, ${name}, ${state}, arrive by ${how}`,
    city: (n: number) => `City ${n}`,
  },
  es: {
    map: "Mapa del viaje",
    legend: "Leyenda del mapa",
    done: "Hecho",
    open: "Abierto",
    purchasable: "Se puede comprar",
    locked: "Bloqueado",
    plane: "Avión",
    taxi: "Taxi",
    bus: "Bus",
    yoppo: "Yoppo",
    yoppoAt: (name: string) => `Yoppo está en ${name}.`,
    yoppoAway: "Yoppo todavía no está en un lugar.",
    travelling: (how: string) => `Yoppo viaja en ${how}.`,
    stop: (n: number, name: string, state: string, how: string) =>
      `Nivel ${n}, ${name}, ${state}, llegada en ${how}`,
    city: (n: number) => `Ciudad ${n}`,
  },
} as const;

const STATE_ICON = {
  done: Check,
  open: null,
  purchasable: Ticket,
  locked: Lock,
} as const;

function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, value));
}

function pointOf(stop: Pick<TripMapStop, "x" | "y">): Point {
  return { x: clampPercent(stop.x), y: clampPercent(stop.y) };
}

function cityBands(stops: readonly TripMapStop[], locale: YoLocale): CityBand[] {
  const copy = COPY[locale];
  const bands: CityBand[] = [];
  stops.forEach((stop, index) => {
    const startsCity = index === 0 || stop.arriveBy === "bus";
    if (startsCity) {
      bands.push({
        name: stop.city?.trim() || copy.city(bands.length + 1),
        start: index,
        end: index,
      });
    } else if (bands.length) {
      bands[bands.length - 1].end = index;
    }
  });
  return bands;
}

function pathD(from: Point, to: Point) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 - (to.x >= from.x ? 7 : -7);
  return `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;
}

function midPoint(from: Point, to: Point): Point {
  return {
    x: (from.x + to.x) / 2,
    y: (from.y + to.y) / 2 - (to.x >= from.x ? 3.5 : -3.5),
  };
}

function travelPoint(from: Point, to: Point, t: number): Point {
  const mid = midPoint(from, to);
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * mid.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * mid.y + t * t * to.y,
  };
}

function yoppoPoint(stops: readonly TripMapStop[], yoppo: TripMapYoppo): Point | null {
  if (typeof yoppo.x === "number" && typeof yoppo.y === "number" && !yoppo.stopId) {
    return { x: clampPercent(yoppo.x), y: clampPercent(yoppo.y) };
  }
  const stop = stops.find(item => item.id === yoppo.stopId);
  if (stop) return pointOf(stop);
  if (typeof yoppo.x === "number" && typeof yoppo.y === "number") {
    return { x: clampPercent(yoppo.x), y: clampPercent(yoppo.y) };
  }
  return null;
}

/**
 * Platform-style trip map: tourist artwork, a path of numbered levels,
 * city bands separated by bus rides, and Yoppo on the last visited stop.
 * Tapping a stop only calls `onSelect(id)`.
 * Mounting pages import `./tripMap.css`.
 */
export function TripMap({ map, stops, yoppo, onSelect, locale = "fr" }: TripMapProps) {
  const copy = COPY[locale];
  const reducedMotion = useMapReducedMotion();
  const bands = useMemo(() => cityBands(stops, locale), [stops, locale]);
  const target = yoppoPoint(stops, yoppo);
  const currentStop = stops.find(stop => stop.id === yoppo.stopId) ?? null;
  const [drawn, setDrawn] = useState<Point | null>(target);
  const [travel, setTravel] = useState<TripMapTransport | null>(null);
  const previous = useRef<{ id: string | null; point: Point | null }>({ id: yoppo.stopId, point: target });

  useEffect(() => {
    const from = previous.current;
    previous.current = { id: yoppo.stopId, point: target };
    if (!target) {
      setDrawn(null);
      setTravel(null);
      return;
    }
    const moved = from.id !== yoppo.stopId && from.point;
    const how = currentStop?.arriveBy;
    const animate = Boolean(moved && !reducedMotion && (how === "taxi" || how === "bus"));
    if (!animate || !from.point) {
      setDrawn(target);
      setTravel(null);
      return;
    }
    const duration = how === "bus" ? 980 : 720;
    const start = performance.now();
    let frame = 0;
    setTravel(how);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) * (1 - t);
      setDrawn(travelPoint(from.point!, target, eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else {
        setDrawn(target);
        setTravel(null);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [currentStop?.arriveBy, reducedMotion, target?.x, target?.y, yoppo.stopId]);

  const yoppoLabel = travel && currentStop
    ? copy.travelling(copy[travel])
    : currentStop
      ? copy.yoppoAt(currentStop.name)
      : copy.yoppoAway;

  return <figure className="trip-map" data-trip-map="" aria-label={copy.map} data-trip-map-motion={reducedMotion ? "reduce" : "live"} data-trip-map-travel={travel ?? undefined}>
    <div className="trip-map-stage">
      <div className="trip-map-art">
        <img src={map.src} alt={map.alt} width={960} height={640} />
        <svg className="trip-map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {stops.slice(1).map((stop, index) => {
            const from = pointOf(stops[index]);
            const to = pointOf(stop);
            const kind = stop.arriveBy === "bus" ? "bus" : stop.arriveBy === "plane" ? "plane" : "taxi";
            return <g key={`${stops[index].id}-${stop.id}`} data-trip-map-leg={kind}>
              <path className="trip-map-path-shadow" d={pathD(from, to)} />
              <path className="trip-map-path-line" d={pathD(from, to)} data-kind={kind} />
            </g>;
          })}
        </svg>
        {stops.slice(1).map((stop, index) => {
          if (stop.arriveBy === "taxi") return null;
          const mid = midPoint(pointOf(stops[index]), pointOf(stop));
          return <span key={`leg-${stop.id}`} className="trip-map-leg-icon" data-kind={stop.arriveBy}
            style={{ left: `${mid.x}%`, top: `${mid.y}%` }} aria-hidden="true">
            {stop.arriveBy === "bus" ? <Bus size={14} /> : <Plane size={14} />}
          </span>;
        })}
        {bands.map((band, index) => {
          const first = stops[band.start];
          if (!first) return null;
          return <span key={`${band.name}-${band.start}`} className="trip-map-city" data-trip-map-city={index + 1}
            style={{ left: `${clampPercent(first.x)}%`, top: `${Math.max(4, clampPercent(first.y) - 12)}%` }}>
            {band.name}
          </span>;
        })}
        {drawn && <span className="trip-map-yoppo" data-trip-map-yoppo="" data-travel={travel ?? undefined}
          style={{ left: `${drawn.x}%`, top: `${drawn.y}%` }} aria-hidden="true">
          {travel === "bus" ? <Bus className="trip-map-ride" size={18} /> : travel === "taxi" ? <Car className="trip-map-ride" size={18} /> : null}
          <MapYoppo />
        </span>}
        {stops.map((stop, index) => {
          const Icon = STATE_ICON[stop.state];
          const stateLabel = copy[stop.state];
          const how = copy[stop.arriveBy];
          return <button key={stop.id} type="button" className="trip-map-stop" data-trip-map-stop={stop.id}
            data-state={stop.state} data-arrive={stop.arriveBy}
            style={{ left: `${clampPercent(stop.x)}%`, top: `${clampPercent(stop.y)}%` }}
            aria-label={copy.stop(index + 1, stop.name, stateLabel, how)}
            aria-current={stop.id === yoppo.stopId ? "location" : undefined}
            onClick={() => onSelect(stop.id)}>
            <span className="trip-map-level" aria-hidden="true">{index + 1}</span>
            <span className="trip-map-state" aria-hidden="true">
              {Icon ? <Icon size={11} /> : <span className="trip-map-open-mark" />}
            </span>
            <span className="trip-map-stop-name">{stop.name}</span>
          </button>;
        })}
      </div>
    </div>
    <figcaption className="trip-map-caption">
      <p className="trip-map-where" role="status">{yoppoLabel}</p>
      <ul className="trip-map-legend" aria-label={copy.legend}>
        <li data-state="done"><Check size={14} aria-hidden /><span>{copy.done}</span></li>
        <li data-state="open"><span className="trip-map-open-mark" aria-hidden /><span>{copy.open}</span></li>
        <li data-state="purchasable"><Ticket size={14} aria-hidden /><span>{copy.purchasable}</span></li>
        <li data-state="locked"><Lock size={14} aria-hidden /><span>{copy.locked}</span></li>
        <li data-transport="plane"><Plane size={14} aria-hidden /><span>{copy.plane}</span></li>
        <li data-transport="taxi"><Car size={14} aria-hidden /><span>{copy.taxi}</span></li>
        <li data-transport="bus"><Bus size={14} aria-hidden /><span>{copy.bus}</span></li>
      </ul>
    </figcaption>
  </figure>;
}
