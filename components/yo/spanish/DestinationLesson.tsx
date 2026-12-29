import Link from "next/link";
import { FocusedTapGame } from "../practice/FocusedTapGame";
import type { Destination, SpanishLevel } from "@/lib/yo/spanish/destinations";
import { destinationCheers, mapPath } from "@/lib/yo/spanish/destinations";
import type { DestinationLesson as Lesson } from "@/lib/yo/spanish/destinationLessons";
import { destinationGameAudio } from "@/lib/yo/spanish/destinationAudio";
import { buildYoLocaleHref, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function DestinationLesson({ id, level, locale, lesson, activityId }: {
  id: Destination; level: SpanishLevel; locale: YoLocale; lesson: Lesson; activityId?: string;
}) {
  const gameId = [id, level, activityId].filter(Boolean).join(":");
  return <>
    <FocusedTapGame key={gameId} gameId={gameId} rounds={lesson.rounds} locale={locale} language="es"
      recordings={destinationGameAudio(lesson.rounds)} cheers={destinationCheers[id]} focusTitle={t(lesson.title, locale)} startOpen />
    <Link className="es-text" href={buildYoLocaleHref(mapPath(id, level), locale)}>
      {{ fr: "Retour à la carte", en: "Back to the map", es: "Volver al mapa" }[locale]}
    </Link>
  </>;
}
