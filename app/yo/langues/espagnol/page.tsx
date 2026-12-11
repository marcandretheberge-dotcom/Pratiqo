import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ChevronRight, Globe2, MapPin } from "lucide-react";
import { PaidSpanishCourses } from "@/components/yo/PaidSpanishCourses";
import { loadDominicanCourseEntryProgress } from "@/lib/yopratiqo/loadAuthenticatedProgressSnapshots";
import { SpanishScreen } from "@/components/yo/spanish/SpanishScreen";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { buildYoLocaleHref, getYoLocale, lstr, t } from "@/lib/yo/localize";
import { mapPath, spanishHub } from "@/lib/yo/spanish/destinations";
import { buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("spanishLanding", params.lang);
}

export default async function SpanishCourses({ searchParams }: Props) {
  const locale = getYoLocale((await searchParams).lang);
  const progress = await loadDominicanCourseEntryProgress();
  const label = (fr: string, en: string, es: string) => t(lstr(fr, en, es), locale);
  const courses = [
    { path: mapPath("republique-dominicaine"), icon: MapPin, name: label("Carte de la République dominicaine", "Dominican Republic map", "Mapa de República Dominicana"), detail: "Santo Domingo" },
    { path: "/yo/langues/espagnol/parcours?vue=carte#carte", icon: BookOpen, name: label("Espagnol du quotidien", "Everyday Spanish", "Español cotidiano"), detail: label("12 unités", "12 units", "12 unidades") },
    { path: spanishHub + "/intro?vue=carte", icon: Globe2, name: label("L’espagnol dans le monde", "Spanish around the world", "El español en el mundo"), detail: label("Introduction culturelle", "Cultural introduction", "Introducción cultural") },
  ];
  return <SpanishScreen locale={locale} path={spanishHub} back="/yo/langues" backLabel={label("Langues","Languages","Idiomas")}>
    <PaidSpanishCourses locale={locale} progress={progress} />
    <details className="mt-3">
      <summary className="w-fit cursor-pointer rounded-md py-3 text-sm font-semibold">
        {label("Cartes et autres cours d’espagnol", "Maps and other Spanish courses", "Mapas y otros cursos de español")}
      </summary>
    <div className="es-rows">{courses.map(({ path, name, detail, icon: Icon }) =>
      <Link className="es-row" href={buildYoLocaleHref(path, locale)} key={path}><Icon aria-hidden size={21}/>
        <span><strong>{name}</strong><small>{detail}</small></span><ChevronRight size={17} aria-hidden/></Link>)}
    </div>
    <StudyLinks collapsible locale={locale} language="es"/>
    </details>
  </SpanishScreen>;
}
