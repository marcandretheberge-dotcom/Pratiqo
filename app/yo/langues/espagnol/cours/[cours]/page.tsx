import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { FeriaNotebook } from "@/components/yo/spanish/FeriaNotebook";
import { feriaFocuses, feriaPath, feriaTitles } from "@/lib/yo/spanish/feria";
import { DestinationMap } from "@/components/yo/spanish/DestinationMap";
import { destinations, isDestination, isLevel, levelNames, levels, mapPath, spanishHub } from "@/lib/yo/spanish/destinations";
import { DOMINICAN_RD_ROUTES } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { destinationLessons } from "@/lib/yo/spanish/destinationLessons";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";

type Props = { params: Promise<{ cours: string }>; searchParams: Promise<{ lang?: string; niveau?: string; vue?: string }> };
export async function generateMetadata({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) return notFound();
  const query = await searchParams;
  return { title: t(destinations[cours].name, getYoLocale(query.lang)) + " · YoPratiqo",
    ...(query.vue ? { robots: { index: false, follow: true } } : {}) };
}
export default async function CountryMap({ params, searchParams }: Props) {
  const { cours } = await params;
  if (!isDestination(cours)) notFound();
  const query = await searchParams;
  const locale = getYoLocale(query.lang);
  const level = isLevel(query.niveau) ? query.niveau : "A1";
  const course = destinations[cours];
  const design = cours === "uruguay" && (query.vue === "carte-postale" || query.vue === "fenetre") ? query.vue : undefined;
  const mapForLevel = (value: typeof level) => mapPath(cours, value) + (design ? "&vue=" + design : "");
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const name = t(course.name, locale);
  const extra = cours === "uruguay"
    ? { path: mapPath(cours) + "/arrivee", title: label("En visite avec Yoppo", "Visit with Yoppo", "De visita con Yoppo"), subtitle: label("Arrivée à Montevideo", "Arrival in Montevideo", "Llegada a Montevideo") }
    : { path: spanishHub + "/pays/republique-dominicaine", title: label("Parcours de voyage", "Travel course", "Curso de viaje"), subtitle: label("5 modules · A1 et A2", "5 modules · A1 and A2", "5 módulos · A1 y A2") };
  const travelModule = cours === "republique-dominicaine" && level === "A2"
    ? dominicanRepublicA1.lessonPath.find(step => step.href === DOMINICAN_RD_ROUTES["module-5"] && step.status === "available")
    : undefined;
  return <SpanishScreen locale={locale} path={mapForLevel(level)} back={spanishHub} backLabel={label("Cours d’espagnol","Spanish courses","Cursos de español")}>
    <div data-map-design={design}>
      <div className="es-course-start">
        <div className="es-course-copy">
          <header className="es-map-heading">
            <p className="es-kicker">{cours === "uruguay" ? name : label("Espagnol", "Spanish", "Español")}</p>
            <h1>{cours === "uruguay" ? course.city : name}</h1>
          </header>
          <p className="es-next-lesson" aria-live="polite">{level} · {t(destinationLessons[cours][level].title, locale)}</p>
          <Link className="es-primary es-start-learning" href={buildYoLocaleHref(mapPath(cours) + "/" + level.toLowerCase(), locale)}>
            {label("Commencer maintenant", "Start learning now", "Empezar ahora")}<ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        <Image className="es-course-cover" src={course.cover} alt="" width={840} height={560}
          sizes="(min-width: 768px) 32rem, 100vw" loading="eager" />
      </div>
      <details className="es-disclosure es-course-options">
        <summary>{label("Options du cours", "Course options", "Opciones del curso")}</summary>
        <div className="es-map-layout">
          <DestinationMap id={cours} locale={locale}/>
          <div className="es-map-actions">
            <h2 className="es-list-title">{label("Ton niveau", "Your level", "Tu nivel")}</h2>
            <nav className="es-levels" aria-label={label("Choisir un niveau", "Choose a level", "Elegir nivel")}>
              {levels.map(value => <Link replace scroll={false} key={value} href={buildYoLocaleHref(mapForLevel(value), locale)}
                aria-label={value + " · " + t(levelNames[value], locale)} aria-current={value === level ? "page" : undefined}>{value}</Link>)}
            </nav>
            <details className="es-disclosure es-level-help">
              <summary>{label("Trouver mon niveau", "Find my level", "Encontrar mi nivel")}</summary>
              <p>{label("Choisis une situation que tu veux essayer.", "Choose a situation you want to try.", "Elige una situación que quieras probar.")}</p>
              {levels.map(value => <Link className="es-row" key={value} href={buildYoLocaleHref(mapPath(cours) + "/" + value.toLowerCase(), locale)}>
                <span>{value} · {t(destinationLessons[cours][value].title, locale)}</span><ChevronRight size={16} aria-hidden/>
              </Link>)}
            </details>
            {cours === "uruguay" && <section className="es-feria">
              <h2 className="es-list-title">{label("À la feria · B1", "At the feria · B1", "En la feria · B1")}</h2>
              <nav aria-label={label("Pratique à la feria", "Feria practice", "Práctica en la feria")}>
                {feriaFocuses.map(focus => <Link className="es-focus-link" key={focus} href={buildYoLocaleHref(feriaPath(focus), locale)}>
                  {t(feriaTitles[focus], locale)}
                </Link>)}
              </nav>
            </section>}
            {cours === "republique-dominicaine" && level === "A1" && <Link className="es-row es-extra" href={buildYoLocaleHref(DOMINICAN_RD_ROUTES.intro,locale)}>
              <span><strong>{label("Premiers échanges","First conversations","Primeras conversaciones")}</strong>
                <small>{label("Introduction au voyage · A1","Travel introduction · A1","Introducción al viaje · A1")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
            {travelModule?.href && <Link className="es-row es-extra" href={buildYoLocaleHref(travelModule.href,locale)}>
              <span><strong>{label("Imprévus en voyage","Unexpected travel situations","Imprevistos de viaje")}</strong>
                <small>{label("Mission finale · A2","Final mission · A2","Misión final · A2")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
            {cours === "uruguay" && <FeriaNotebook locale={locale} />}
            {cours === "uruguay" && <Link className="es-row es-extra" href={buildYoLocaleHref(spanishHub + "/demarrer",locale)}>
              <span><strong>{label("Premières rencontres avec Yoppo","First meetings with Yoppo","Primeros encuentros con Yoppo")}</strong>
                <small>{label("Parcours guidé à Montevideo","Guided course in Montevideo","Curso guiado en Montevideo")}</small></span><ChevronRight size={17} aria-hidden/></Link>}
            <Link className="es-row" href={buildYoLocaleHref(extra.path, locale)}>
              <span><strong>{extra.title}</strong><small>{extra.subtitle}</small></span><ChevronRight size={17} aria-hidden/></Link>
          </div>
        </div>
      </details>
    </div>
  </SpanishScreen>;
}
