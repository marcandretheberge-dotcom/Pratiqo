import Link from "next/link";
import { TapGame } from "../practice/TapGame";
import type { Destination, SpanishLevel } from "@/lib/yo/spanish/destinations";
import { destinationCheers, mapPath } from "@/lib/yo/spanish/destinations";
import type { DestinationLesson as Lesson } from "@/lib/yo/spanish/destinationLessons";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function DestinationLesson({ id, level, locale, lesson, activityId }: {
  id: Destination; level: SpanishLevel; locale: YoLocale; lesson: Lesson; activityId?: string;
}) {
  const gameId = [id, level, activityId].filter(Boolean).join(":");
  return <>
    <TapGame key={gameId} gameId={gameId} rounds={lesson.rounds} locale={locale} language="es" cheers={destinationCheers[id]} />
    <Link className="es-text" href={buildYoLocaleHref(mapPath(id), locale)}>
      {{ fr: "Retour à la carte", en: "Back to the map", es: "Volver al mapa" }[locale]}
    </Link>
  </>;
}
