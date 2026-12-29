import Image from "next/image";
import { DepartureFilm } from "@/components/yo/DepartureFilm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { FeriaNotebook } from "@/components/yo/spanish/FeriaNotebook";
import { feriaFocuses, feriaPath, feriaTitles } from "@/lib/yo/spanish/feria";
import { DestinationMap } from "@/components/yo/spanish/DestinationMap";
import { destinations, isDestination, isLevel, levels, mapPath, postcardNumber, spanishHub } from "@/lib/yo/spanish/destinations";
import { DOMINICAN_RD_ROUTES } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { destinationLessons } from "@/lib/yo/spanish/destinationLessons";
import { MontevideoArrival } from "@/components/yo/spanish/MontevideoArrival";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";

type Props = { params: Promise<{ cours: string }>; searchParams: Promise<{ lang?: string; niveau?: string; vue?: string }> };
export async function generateMetadata({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) return notFound();
  const query = await searchParams;
  return { title: t(destinations[cours].name, getYoLocale(query.lang)) + " · YoPratiqo",
    ...(query.vue || query.niveau ? { robots: { index: false, follow: true } } : {}) };
}

/**
 * A destination map with its postcards: six short situations, one each.
 * They are numbered, not labelled A1–C2: a single quiz, tile sentence and
 * three words do not establish a CEFR level, so none is shown. The `/a1`…`/c2`
 * URLs are kept so existing links still work.
 */
export default async function CountryMap({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) notFound();
  const query = await searchParams;
  const locale = getYoLocale(query.lang);
  const course = destinations[cours];
  if (cours === "uruguay" && !query.vue && !query.niveau && locale === "fr") {
    redirect("/voyages/montevideo/index.html?lang=fr");
  }
  const requested = query.niveau?.toUpperCase();
  const selected = isLevel(requested) ? requested : levels[0];
  const design = cours === "uruguay" && (query.vue === "carte-postale" || query.vue === "fenetre") ? query.vue : undefined;
  // Preserve the notebook on language switches. Bare French Uruguay starts the public week.
  const notebook = query.vue === "carnet" || isLevel(requested);
  const mapHref = isLevel(requested) ? mapPath(cours, selected)
    : mapPath(cours) + (design ? "?vue=" + design : notebook ? "?vue=carnet" : "");
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const name = t(course.name, locale);
  const extra = cours === "uruguay"
    ? { path: mapPath(cours) + "/arrivee", title: label("Revoir l’arrivée avec Yoppo", "Review the arrival with Yoppo", "Repasar la llegada con Yoppo"), subtitle: label("Arrivée à Montevideo", "Arrival in Montevideo", "Llegada a Montevideo") }
    : { path: spanishHub + "/pays/republique-dominicaine", title: label("Parcours de voyage", "Travel course", "Curso de viaje"), subtitle: label("5 modules pour voyager", "5 travel modules", "5 módulos de viaje") };
  const travelModule = cours === "republique-dominicaine"
    ? dominicanRepublicA1.lessonPath.find(step => step.href === DOMINICAN_RD_ROUTES["module-5"] && step.status === "available")
    : undefined;
  return <SpanishScreen locale={locale} path={mapHref} back={spanishHub} backLabel={label("Mon voyage", "My trip", "Mi viaje")}>
    <div data-map-design={design}>
    {cours === "uruguay" ? <>
      <header className="es-map-heading"><p className="es-kicker">{name}</p><h1>{course.city}</h1></header>
      {!query.vue && !query.niveau && <DepartureFilm city="montevideo" locale={locale} />}
      <MontevideoArrival countryMap locale={locale} mapHref={buildYoLocaleHref(mapPath(cours) + "?vue=carnet", locale)} />
      <Link className="es-row es-extra" href={buildYoLocaleHref(mapPath(cours)+"/carnet-audio",locale)}>
        <span><strong>{label("Montevideo avec Valeria","Montevideo with Valeria","Montevideo con Valeria")}</strong>
          <small>{label("Carnet audio · 5 escales","Audio notebook · 5 stops","Cuaderno sonoro · 5 paradas")}</small></span><ChevronRight size={17} aria-hidden/>
      </Link>
    </> : <div className="es-course-start">
      <div className="es-course-copy">
        <header className="es-map-heading"><p className="es-kicker">{label("Espagnol","Spanish","Español")}</p>
          <h1>{name}</h1></header>
        <p className="es-next-lesson">{label("Carte postale", "Postcard", "Postal")} {postcardNumber(selected)} · {t(destinationLessons[cours][selected].title, locale)}</p>
        <Link className="es-primary es-start-learning" href={buildYoLocaleHref(mapPath(cours) + "/" + selected.toLowerCase(), locale)}>
          {label("Commencer maintenant", "Start learning now", "Empezar ahora")}<ArrowRight size={18} aria-hidden /></Link>
      </div>
      <Image className="es-course-cover" src={course.cover} alt="" width={840} height={560} sizes="(min-width: 768px) 32rem, 100vw" loading="eager" />
    </div>}
    <details className="es-disclosure es-course-options" id={cours === "uruguay" ? "carnet" : undefined} open={notebook || undefined}>
      <summary>{cours === "uruguay" ? label("Carnet de révision", "Review notebook", "Cuaderno de repaso") : label("Options du cours", "Course options", "Opciones del curso")}</summary>
    <div className="es-map-layout">
      {cours !== "uruguay" && <DestinationMap id={cours} locale={locale}/>}
      <div className="es-map-actions">
        <h2 className="es-list-title">{label("Cartes postales", "Postcards", "Postales")}</h2>
        <nav className="es-rows es-postcards" aria-label={label("Cartes postales", "Postcards", "Postales")}>
          {levels.map(value => <Link className="es-row" key={value} aria-current={requested === value ? "step" : undefined} href={buildYoLocaleHref(mapPath(cours) + "/" + value.toLowerCase(), locale)}>
            <span><small>{label("Carte postale", "Postcard", "Postal")} {postcardNumber(value)}</small>
              <strong>{t(destinationLessons[cours][value].title, locale)}</strong></span><ChevronRight size={16} aria-hidden/>
          </Link>)}
        </nav>
        {cours === "uruguay" && <section className="es-feria">
          <h2 className="es-list-title">{label("À la feria", "At the feria", "En la feria")}</h2>
          <nav aria-label={label("Pratique à la feria", "Feria practice", "Práctica en la feria")}>
            {feriaFocuses.map(focus => <Link className="es-focus-link" key={focus} href={buildYoLocaleHref(feriaPath(focus), locale)}>
              {t(feriaTitles[focus], locale)}
            </Link>)}
          </nav>
        </section>}
        {cours === "republique-dominicaine" && <Link className="es-row es-extra" href={buildYoLocaleHref(DOMINICAN_RD_ROUTES.intro,locale)}>
          <span><strong>{label("Premiers échanges","First conversations","Primeras conversaciones")}</strong>
            <small>{label("Introduction au voyage","Travel introduction","Introducción al viaje")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        {travelModule?.href && <Link className="es-row es-extra" href={buildYoLocaleHref(travelModule.href,locale)}>
          <span><strong>{label("Imprévus en voyage","Unexpected travel situations","Imprevistos de viaje")}</strong>
            <small>{label("Mission finale","Final mission","Misión final")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        {cours === "uruguay" && <FeriaNotebook locale={locale} />}
        {cours === "uruguay" && <Link className="es-row es-extra" href={buildYoLocaleHref(spanishHub + "/demarrer",locale)}>
          <span><strong>{label("Premières rencontres avec Yoppo","First meetings with Yoppo","Primeros encuentros con Yoppo")}</strong>
            <small>{label("Parcours guidé à Montevideo","Guided course in Montevideo","Curso guiado en Montevideo")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        <Link className="es-row" href={buildYoLocaleHref(extra.path, locale)}>
          <span><strong>{extra.title}</strong><small>{extra.subtitle}</small></span><ChevronRight size={17} aria-hidden/></Link>
      </div>
      {cours === "uruguay" && <DestinationMap id={cours} locale={locale}/>}
    </div>
    </details>
    </div>
  </SpanishScreen>;
}
