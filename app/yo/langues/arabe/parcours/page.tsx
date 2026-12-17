import Link from "next/link";
import { notFound } from "next/navigation";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { KoreanCourseStart } from "@/components/yo/practice/KoreanCourseStart";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { isYoLanguageVisible } from "@/lib/yo/config/draftPreview";
import { ARABIC_TRAVEL_GAME_PREFIX, ARABIC_TRAVEL_PATH, arabicCheckpoint, arabicCitadel, arabicCitadelRounds, arabicCultureRounds, arabicRounds, arabicStops } from "@/lib/yo/arabic/course";

// Draft: never indexed, and 404 outside a preview until native review.
export const metadata = { title: "العربية · YoPratiqo", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!isYoLanguageVisible("ar")) notFound();
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const href = (id: string) => buildYoLocaleHref(ARABIC_TRAVEL_PATH + "/" + id, locale);
  return <main lang={locale} className="mx-auto max-w-2xl space-y-4 px-5 py-8">
    <Link className="text-sm underline" href={buildYoLocaleHref("/yo/langues", locale)}>{label("Langues", "Languages", "Idiomas")}</Link>
    <p lang="ar" dir="rtl" className="text-sm font-semibold text-emerald-800">العربية</p>
    <h1 className="font-yo-app-display text-4xl">{label("Un voyage à Amman", "A trip to Amman", "Un viaje a Amán")}</h1>
    <p>{label("Arabe levantin de voyage · 12 étapes et une mission finale", "Travel Levantine Arabic · 12 stops and a final mission", "Árabe levantino para viajar · 12 etapas y una misión final")}</p>
    <p className="text-sm text-stone-600">{label(
      "Tu lis l’arabe standard des enseignes et tu parles le levantin de Jordanie.",
      "You read the standard Arabic of signs and speak Jordanian Levantine.",
      "Lees el árabe estándar de los letreros y hablas el levantino de Jordania.")}</p>
    <KoreanCourseStart locale={locale} gamePrefix={ARABIC_TRAVEL_GAME_PREFIX} basePath={ARABIC_TRAVEL_PATH}
      stops={[...arabicStops.map(s => ({ id: s.id, rounds: arabicRounds(s).length })), { id: arabicCitadel.id, rounds: arabicCitadelRounds().length },
        { id: "quiz", rounds: arabicCultureRounds.length }, { id: "bilan", rounds: arabicCheckpoint.length }]} />
    <details><summary className="cursor-pointer py-3">{label("Étapes du cours", "Course stops", "Etapas del curso")}</summary>
      <Link className="block border-t py-3" href={buildYoLocaleHref("/yo/langues/arabe/demarrer", locale)}>{label("Premiers mots en arabe", "First words in Arabic", "Primeras palabras en árabe")}</Link>
      <ol>{arabicStops.map((stop, i) => <li key={stop.id}><Link className="block border-t py-3" href={href(stop.id)}>{i + 1} · {t(stop.title, locale)}</Link></li>)}</ol>
      <Link className="block border-t py-3" href={href(arabicCitadel.id)}>{t(arabicCitadel.title, locale)}</Link>
      <Link className="block border-t py-3" href={href("quiz")}>{label("Quiz culturel de la Citadelle", "Citadel culture quiz", "Quiz cultural de la Ciudadela")}</Link>
      <Link className="block border-t py-3" href={href("bilan")}>{label("Bilan de voyage", "Travel checkpoint", "Balance del viaje")}</Link>
    </details>
    <StudyLinks language="ar" locale={locale} collapsible />
  </main>;
}
