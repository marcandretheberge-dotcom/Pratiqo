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
      "Un pass Yoppo emmène Yoppo à une nouvelle escale. Termine le jeu d’espagnol de l’escale pour la faire tamponner, puis choisis quand voyager vers la suivante.",
      "One Yoppo pass takes Yoppo to a new stop. Finish the stop’s Spanish game to get it stamped, then choose when to travel to the next one.",
      "Un pase Yoppo lleva a Yoppo a una nueva escala. Terminá el juego de español de la escala para sellarla y elegí cuándo viajar a la siguiente.",
    )}</p>
    <UruguayTripBoard locale={locale} />
  </SpanishScreen>;
}
