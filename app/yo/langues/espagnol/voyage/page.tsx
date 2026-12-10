import type { Metadata } from "next";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { UruguayTripBoard } from "@/components/yo/spanish/UruguayTripBoard";
import { getYoLocale, lstr, t } from "@/lib/yo/localize";
import { spanishHub } from "@/lib/yo/spanish/destinations";
import { tripPath } from "@/lib/yo/spanish/uruguayTrip";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

// Pilot: not indexed until the pass economy and checkout are decided.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const locale = getYoLocale((await searchParams).lang);
  return { title: t(lstr("Voyage en Uruguay", "Uruguay trip", "Viaje a Uruguay"), locale) + " · YoPratiqo", robots: { index: false, follow: false } };
}

export default async function UruguayTripPage({ searchParams }: Props) {
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  return <SpanishScreen locale={locale} path={tripPath} back={spanishHub} backLabel={label("Mon voyage", "My trip", "Mi viaje")}>
    <p className="es-kicker">{label("Uruguay · pilote", "Uruguay · pilot", "Uruguay · piloto")}</p>
    <h1>Montevideo</h1>
    <p className="es-lead">{label(
      "Essaie gratuitement trois exercices d’espagnol sur la carte. Un pass d’essai te mène au prochain lieu.",
      "Try three Spanish exercises on the map for free. Use a trial pass to travel to the next place.",
      "Probá gratis tres ejercicios de español en el mapa. Usá un pase de prueba para viajar al siguiente lugar.",
    )}</p>
    <UruguayTripBoard locale={locale} />
  </SpanishScreen>;
}
