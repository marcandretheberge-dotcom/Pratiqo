"use client";
import Image from "next/image";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { destinations, type Destination } from "@/lib/yo/spanish/destinations";
import { t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function DestinationMap({ id, locale }: { id: Destination; locale: YoLocale }) {
  const course = destinations[id];
  const [point, setPoint] = useState(0);
  const place = course.places[point];
  return <figure className="es-map">
    <div className="es-map-art">
      <Image src={course.map} alt={t(course.alt, locale)} width={960} height={640}
        sizes="(min-width: 900px) 570px, (min-width: 640px) 640px, 100vw" loading="eager"/>
      {course.places.map((landmark, index) =>
        <button key={landmark.name} type="button" className="es-pin"
          aria-label={landmark.name} title={landmark.name} aria-pressed={index === point}
          style={{left: landmark.x + "%", top: landmark.y + "%"}} onClick={() => setPoint(index)}>
          <span>{index + 1}</span>
        </button>)}
    </div>
    <figcaption aria-live="polite"><MapPin size={19} aria-hidden/><span><strong lang="es">{place.name}</strong>
      <small>{t(place.detail, locale)}</small></span></figcaption>
  </figure>;
}
