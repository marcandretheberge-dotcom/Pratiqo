import Link from "next/link";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { KoreanCourseStart } from "@/components/yo/practice/KoreanCourseStart";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { koreanCheckpoint, koreanRounds, koreanStops } from "@/lib/yo/korean/course";
import { arrivalPath } from "@/lib/yo/korean/arrivalJourney";
import { arrivalPreviewEnabled } from "@/lib/yo/shared/arrivalPreviewEnabled";

export const metadata = { title: "한국어 · YoPratiqo", robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const href = (id: string) => buildYoLocaleHref("/yo/langues/coreen/parcours/" + id, locale);
  return <main lang={locale} className="mx-auto max-w-2xl space-y-4 px-5 py-8">
    <Link className="text-sm underline" href={buildYoLocaleHref("/yo/langues",locale)}>{label("Langues","Languages","Idiomas")}</Link>
    <p lang="ko" className="text-sm font-semibold text-emerald-800">한국어</p>
    <h1 className="font-yo-app-display text-4xl">{label("De Séoul à Busan","From Seoul to Busan","De Seúl a Busan")}</h1>
    <p>{label("Coréen de voyage · 12 étapes","Travel Korean · 12 stops","Coreano para viajar · 12 etapas")}</p>
    <KoreanCourseStart locale={locale} stops={[...koreanStops.map(s => ({ id: s.id, rounds: koreanRounds(s).length })), { id: "bilan", rounds: koreanCheckpoint.length }]} />
    {arrivalPreviewEnabled() && <Link className="flex min-h-12 items-center justify-between rounded-lg border border-teal-700 px-4 font-semibold text-teal-900" href={buildYoLocaleHref(arrivalPath,locale)}>
      {label("Voyager avec Yoppo : d’Incheon à Séoul","Travel with Yoppo: Incheon to Seoul","Viaja con Yoppo: de Incheon a Seúl")} <span aria-hidden>→</span>
    </Link>}
    <details><summary className="cursor-pointer py-3">{label("Étapes du cours","Course stops","Etapas del curso")}</summary>
      <Link className="block border-t py-3" href={href("hangeul?atelier=1")}>{label("Revoir la lecture et le tracé du hangeul","Review Hangeul reading and writing","Repasar la lectura y escritura del hangeul")}</Link>
      <Link className="block border-t py-3" href={buildYoLocaleHref("/yo/langues/coreen/demarrer", locale)}>{label("Premiers mots en coréen","First words in Korean","Primeras palabras en coreano")}</Link>
      <ol>{koreanStops.map((stop,i)=><li key={stop.id}><Link className="block border-t py-3" href={href(stop.id)}>{i+1} · {t(stop.title,locale)}</Link></li>)}</ol>
      <Link className="block border-t py-3" href={href("bilan")}>{label("Bilan de voyage","Travel checkpoint","Balance del viaje")}</Link>
    </details>
    <StudyLinks language="ko" locale={locale} collapsible />
  </main>;
}
