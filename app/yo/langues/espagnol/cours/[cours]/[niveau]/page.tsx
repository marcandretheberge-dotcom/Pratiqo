import { notFound } from "next/navigation";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { MontevideoArrival } from "@/components/yo/spanish/MontevideoArrival";
import { DestinationLesson } from "@/components/yo/spanish/DestinationLesson";
import { destinations, isDestination, isLevel, mapPath, postcardNumber } from "@/lib/yo/spanish/destinations";

const postcardLabel = { fr: "Carte postale", en: "Postcard", es: "Postal" } as const;
import { destinationLessons } from "@/lib/yo/spanish/destinationLessons";
import { buildYoLocaleHref, getYoLocale, t } from "@/lib/yo/localize";

type Props = { params: Promise<{ cours: string; niveau: string }>; searchParams: Promise<{ lang?: string }> };
export async function generateMetadata({ params, searchParams }: Props) {
  const { cours, niveau } = await params;
  if (!isDestination(cours)) notFound();
  const locale = getYoLocale((await searchParams).lang);
  if (cours === "uruguay" && niveau === "arrivee") return { title: "Montevideo · YoPratiqo" };
  const level = niveau.toUpperCase();
  if (!isLevel(level)) notFound();
  return { title: t(destinationLessons[cours][level].title, locale) + " · YoPratiqo" };
}
export default async function MissionPage({ params, searchParams }: Props) {
  const { cours, niveau } = await params;
  if (!isDestination(cours)) notFound();
  const locale = getYoLocale((await searchParams).lang);
  const backLabel = {fr:"Carte du cours", en:"Course map", es:"Mapa del curso"}[locale];
  const path = mapPath(cours) + "/" + niveau;
  const notebook = mapPath(cours) + "?vue=carnet";
  if (cours === "uruguay" && niveau === "arrivee") return <SpanishScreen locale={locale} path={path} back={notebook} backLabel={backLabel}>
    <div className="es-reading"><p className="es-kicker">{t(destinations[cours].name, locale)}</p><h1>Montevideo</h1>
      <MontevideoArrival locale={locale} mapHref={buildYoLocaleHref(notebook,locale)}/></div>
  </SpanishScreen>;
  const level = niveau.toUpperCase();
  if (!isLevel(level)) notFound();
  const lesson = destinationLessons[cours][level];
  return <SpanishScreen locale={locale} path={path} back={mapPath(cours,level)} backLabel={backLabel}>
    <article className="es-reading"><p className="es-kicker">{t(destinations[cours].name,locale)} · {postcardLabel[locale]} {postcardNumber(level)}</p>
      <h1>{t(lesson.title,locale)}</h1>
      <DestinationLesson key={cours + level} id={cours} level={level} locale={locale} lesson={lesson}/>
    </article>
  </SpanishScreen>;
}
