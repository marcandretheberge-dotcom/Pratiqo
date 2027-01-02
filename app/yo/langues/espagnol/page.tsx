import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ChevronRight, Globe2, MapPin } from "lucide-react";
import { PaidSpanishCourses } from "@/components/yo/PaidSpanishCourses";
import { FirstWeekLink } from "@/components/yo/FirstWeekLink";
import { loadDominicanCourseEntryProgress } from "@/lib/yopratiqo/loadAuthenticatedProgressSnapshots";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { SpanishTripHomeAction } from "@/components/yo/spanish/SpanishTripHomeAction";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";
import { mapPath, spanishHub } from "@/lib/yo/spanish/destinations";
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
  const progress = await loadDominicanCourseEntryProgress();
  const target = learningLanguageId("es");

  return <SpanishScreen locale={locale} path={spanishHub} back="/yo/langues" backLabel={label("Langues", "Languages", "Idiomas")}>
    <FirstWeekLink city="montevideo" locale={locale} />
    <a className="es-text" href={`/voyages/rio/index.html?lang=${locale}`} hrefLang="fr">
      <BookOpen size={18} aria-hidden />
      {label("Río de la Plata · Programme de 16 semaines", "Río de la Plata · 16-week plan in French", "Río de la Plata · Programa de 16 semanas en francés")}
      <ChevronRight size={16} aria-hidden />
    </a>
    <SpanishTripHomeAction locale={locale} />
    <PaidSpanishCourses locale={locale} progress={progress} />

    <details className="es-disclosure">
      <summary>{label("Cartes et autres cours d’espagnol", "Maps and other Spanish courses", "Mapas y otros cursos de español")}</summary>
      <Link className="es-row" href={href(tripPath)}><span>
        <strong>{label("Carte du pilote de Montevideo", "Montevideo pilot map", "Mapa del piloto de Montevideo")}</strong>
        <small>Palacio Salvo · Mercado del Puerto</small></span><ChevronRight size={17} aria-hidden /></Link>
      <Link className="es-row" href={href(mapPath("uruguay") + "?vue=carnet")}><MapPin size={21} aria-hidden />
        <span><strong>{label("Carte de l’Uruguay", "Uruguay map", "Mapa de Uruguay")}</strong><small>Montevideo</small></span>
        <ChevronRight size={17} aria-hidden /></Link>
      <Link className="es-row" href={href(mapPath("republique-dominicaine") + "?vue=carnet")}><MapPin size={21} aria-hidden />
        <span><strong>{label("Carte de la République dominicaine", "Dominican Republic map", "Mapa de República Dominicana")}</strong><small>Santo Domingo</small></span>
        <ChevronRight size={17} aria-hidden /></Link>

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
    </details>
  </SpanishScreen>;
}
