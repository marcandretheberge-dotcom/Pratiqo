import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { DestinationMap } from "@/components/yo/spanish/DestinationMap";
import { destinations, isDestination, isLevel, levelNames, levels, mapPath, spanishHub } from "@/lib/yo/spanish/destinations";
import { DOMINICAN_RD_ROUTES } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { destinationLessons } from "@/lib/yo/spanish/destinationLessons";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";

type Props = { params: Promise<{ cours: string }>; searchParams: Promise<{ lang?: string; niveau?: string }> };
export async function generateMetadata({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) return notFound();
  return { title: t(destinations[cours].name, getYoLocale((await searchParams).lang)) + " · YoPratiqo" };
}
export default async function CountryMap({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) notFound();
  const query = await searchParams;
  const locale = getYoLocale(query.lang);
  const level = isLevel(query.niveau) ? query.niveau : "A1";
  const course = destinations[cours];
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const name = t(course.name, locale);
  const extra = cours === "uruguay"
    ? { path: mapPath(cours) + "/arrivee", title: label("En visite avec Yoppo", "Visit with Yoppo", "De visita con Yoppo"), subtitle: label("Arrivée à Montevideo", "Arrival in Montevideo", "Llegada a Montevideo") }
    : { path: spanishHub + "/pays/republique-dominicaine", title: label("Parcours de voyage", "Travel course", "Curso de viaje"), subtitle: label("5 modules · A1 et A2", "5 modules · A1 and A2", "5 módulos · A1 y A2") };
  const travelModule = cours === "republique-dominicaine" && level === "A2"
    ? dominicanRepublicA1.lessonPath.find(step => step.href === DOMINICAN_RD_ROUTES["module-5"] && step.status === "available")
    : undefined;
  return <SpanishScreen locale={locale} path={mapPath(cours,level)} back={spanishHub} backLabel={label("Cours d’espagnol","Spanish courses","Cursos de español")}>
    <p className="es-kicker">{cours === "uruguay" ? name : label("Espagnol","Spanish","Español")}</p>
    <h1>{cours === "uruguay" ? course.city : name}</h1>
    <div className="es-map-layout">
      <DestinationMap id={cours} locale={locale}/>
      <div className="es-map-actions">
        <h2 className="es-list-title">{label("Ton niveau", "Your level", "Tu nivel")}</h2>
        <nav className="es-levels" aria-label={label("Choisir un niveau", "Choose a level", "Elegir nivel")}>
          {levels.map(value => <Link replace scroll={false} key={value} href={buildYoLocaleHref(mapPath(cours,value), locale)}
            aria-label={value + " · " + t(levelNames[value], locale)} aria-current={value === level ? "page" : undefined}>{value}</Link>)}
        </nav>
        <div className="es-mission" aria-live="polite">
          <small>{level} · {t(levelNames[level], locale)}</small>
          <h2>{t(destinationLessons[cours][level].title, locale)}</h2>
          <Link className="es-primary" href={buildYoLocaleHref(mapPath(cours) + "/" + level.toLowerCase(), locale)}>
            {label("Ouvrir la mission","Open mission","Abrir la misión")}<ArrowRight size={18} aria-hidden/></Link>
        </div>
        {cours === "republique-dominicaine" && level === "A1" && <Link className="es-row es-extra" href={buildYoLocaleHref(DOMINICAN_RD_ROUTES.intro,locale)}>
          <span><strong>{label("Premiers échanges","First conversations","Primeras conversaciones")}</strong>
            <small>{label("Introduction au voyage · A1","Travel introduction · A1","Introducción al viaje · A1")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        {travelModule?.href && <Link className="es-row es-extra" href={buildYoLocaleHref(travelModule.href,locale)}>
          <span><strong>{label("Imprévus en voyage","Unexpected travel situations","Imprevistos de viaje")}</strong>
            <small>{label("Mission finale · A2","Final mission · A2","Misión final · A2")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        {cours === "uruguay" && <Link className="es-row es-extra" href={buildYoLocaleHref(spanishHub + "/demarrer",locale)}>
          <span><strong>{label("Premières rencontres avec Yoppo","First meetings with Yoppo","Primeros encuentros con Yoppo")}</strong>
            <small>{label("Parcours guidé à Montevideo","Guided course in Montevideo","Curso guiado en Montevideo")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
        <Link className="es-row" href={buildYoLocaleHref(extra.path, locale)}>
          <span><strong>{extra.title}</strong><small>{extra.subtitle}</small></span><ChevronRight size={17} aria-hidden/></Link>
      </div>
    </div>
  </SpanishScreen>;
}
