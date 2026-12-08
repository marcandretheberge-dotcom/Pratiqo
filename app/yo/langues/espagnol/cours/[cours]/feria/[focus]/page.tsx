import { notFound } from "next/navigation";
import { DestinationLesson } from "@/components/yo/spanish/DestinationLesson";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { getYoLocale, t } from "@/lib/yo/localize";
import { mapPath } from "@/lib/yo/spanish/destinations";
import { feriaFocuses, feriaLessons, feriaPath } from "@/lib/yo/spanish/feria";

type Props = {
  params: Promise<{ cours: string; focus: string }>;
  searchParams: Promise<{ lang?: string }>;
};

export default async function FeriaPractice({ params, searchParams }: Props) {
  const { cours, focus } = await params;
  const activity = feriaFocuses.find(value => value === focus);
  if (cours !== "uruguay" || !activity) notFound();

  const locale = getYoLocale((await searchParams).lang);
  const lesson = feriaLessons[activity];
  const backLabel = { fr: "Carte de Montevideo", en: "Montevideo map", es: "Mapa de Montevideo" }[locale];
  return (
    <SpanishScreen locale={locale} path={feriaPath(activity)} back={mapPath("uruguay", "B1")} backLabel={backLabel}>
      <article className="es-reading">
        <p className="es-kicker">Montevideo · Feria · B1</p>
        <h1>{t(lesson.title, locale)}</h1>
        <DestinationLesson key={activity} id="uruguay" level="B1" locale={locale} lesson={lesson} activityId={"feria:" + activity} />
      </article>
    </SpanishScreen>
  );
}
