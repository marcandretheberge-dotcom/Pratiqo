import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { UruguayTripStop } from "@/components/yo/spanish/UruguayTripStop";
import { getYoLocale, lstr, t } from "@/lib/yo/localize";
import { montevideoDetours, montevideoStops, stopById, tripPath } from "@/lib/yo/spanish/uruguayTrip";
import { mapPath } from "@/lib/yo/spanish/destinations";

type Props = { params: Promise<{ escale: string }>; searchParams: Promise<{ lang?: string | string[] }> };

export function generateStaticParams() {
  return [...montevideoStops, ...montevideoDetours].map(stop => ({ escale: stop.id }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const stop = stopById((await params).escale);
  if (!stop) notFound();
  const locale = getYoLocale((await searchParams).lang);
  return { title: `${t(stop.title, locale)} · YoPratiqo`, robots: { index: false, follow: false } };
}

export default async function UruguayStopPage({ params, searchParams }: Props) {
  const stop = stopById((await params).escale);
  if (!stop) notFound();
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  return <SpanishScreen locale={locale} path={`${tripPath}/${stop.id}`} back={mapPath("uruguay")} backLabel={label("Carte de Montevideo", "Montevideo map", "Mapa de Montevideo")}>
    <article className="es-reading">
      <p className="es-kicker">Montevideo · {stop.name}</p>
      <h1>{t(stop.title, locale)}</h1>
      <UruguayTripStop key={stop.id} stopId={stop.id} locale={locale} />
    </article>
  </SpanishScreen>;
}
