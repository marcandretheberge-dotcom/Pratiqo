import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, ChevronRight, Globe2 } from "lucide-react";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { SpanishTripHomeAction } from "@/components/yo/spanish/SpanishTripHomeAction";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";
import { destinations, spanishHub } from "@/lib/yo/spanish/destinations";
import { tripPath } from "@/lib/yo/spanish/uruguayTrip";
import { studyFocuses, studyHref, studyTracks } from "@/lib/yo/study/navigation";
import { buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("spanishLanding", params.lang);
}

/**
 * Spanish home: choose a destination first.
 *
 * A learner on the Montevideo pass pilot sees one lead action above the
 * destinations (resume the current stop, travel to the next one, or the
 * finished pilot). Free practice and the 12-unit "Espagnol du quotidien"
 * course sit below as secondary routes. Nothing here claims a CEFR level.
 */
export default async function SpanishHome({ searchParams }: Props) {
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const href = (path: string) => buildYoLocaleHref(path, locale);
  const uruguay = destinations.uruguay;
  const dominican = destinations["republique-dominicaine"];
  const target = learningLanguageId("es");

  return <SpanishScreen locale={locale} path={spanishHub} back="/yo/langues" backLabel={label("Langues", "Languages", "Idiomas")}>
    <p className="es-kicker">{label("Espagnol", "Spanish", "Español")}</p>
    <h1>{label("Choisis ta destination", "Choose your destination", "Elegí tu destino")}</h1>

    <SpanishTripHomeAction locale={locale} />

    <div className="es-destinations">
      <Link href={href(tripPath)} className="es-cover es-destination">
        <Image src={uruguay.cover} alt="" width={720} height={480} sizes="(min-width: 640px) 440px, 100vw" priority />
        <div><span><strong>{t(uruguay.name, locale)}</strong><small>{uruguay.city}</small>
          <em className="es-badge">{label("Essayer le pilote de Montevideo", "Try the Montevideo pilot", "Probar el piloto de Montevideo")}</em></span>
          <ChevronRight aria-hidden size={21} /></div>
      </Link>
      <Link href={href(spanishHub + "/pays/republique-dominicaine")} className="es-cover es-destination">
        <Image src={dominican.cover} alt="" width={720} height={480} sizes="(min-width: 640px) 440px, 100vw" loading="lazy" />
        <div><span><strong>{t(dominican.name, locale)}</strong><small>{dominican.city}</small>
          <em className="es-badge es-badge-quiet">{label("5 modules de voyage", "5 travel modules", "5 módulos de viaje")}</em></span>
          <ChevronRight aria-hidden size={21} /></div>
      </Link>
    </div>

    <section className="es-stop" aria-labelledby="es-free-practice">
      <h2 id="es-free-practice" className="es-list-title">{label("Pratique libre", "Free practice", "Práctica libre")}</h2>
      {target && <nav className="es-feria" aria-label={label("Pratique libre", "Free practice", "Práctica libre")}>
        {studyFocuses.map(focus => <Link key={focus} className="es-focus-link" href={studyHref(target, focus, locale)}>{t(studyTracks[focus], locale)}</Link>)}
      </nav>}
      <div className="es-rows es-free-course">
        <Link className="es-row" href={href("/yo/langues/espagnol/parcours?vue=carte#carte")}>
          <BookOpen aria-hidden size={21} />
          <span><strong>{label("Espagnol du quotidien", "Everyday Spanish", "Español cotidiano")}</strong>
            <small>{label("12 unités", "12 units", "12 unidades")}</small></span>
          <ChevronRight size={17} aria-hidden />
        </Link>
        <Link className="es-row" href={href(spanishHub + "/intro?vue=carte")}>
          <Globe2 aria-hidden size={21} />
          <span><strong>{label("L’espagnol dans le monde", "Spanish around the world", "El español en el mundo")}</strong>
            <small>{label("Introduction culturelle gratuite", "Free cultural introduction", "Introducción cultural gratuita")}</small></span>
          <ChevronRight size={17} aria-hidden />
        </Link>
      </div>
    </section>
  </SpanishScreen>;
}
