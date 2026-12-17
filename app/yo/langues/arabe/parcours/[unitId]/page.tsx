import Link from "next/link";
import { notFound } from "next/navigation";
import { FocusedTapGame } from "@/components/yo/practice/FocusedTapGame";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { isYoLanguageVisible } from "@/lib/yo/config/draftPreview";
import {
  ARABIC_CULTURE_PASS_MARK, ARABIC_TRAVEL_GAME_PREFIX, ARABIC_TRAVEL_PATH, arabicCheckpoint, arabicCitadel, arabicCitadelRounds,
  arabicCultureRounds, arabicRounds, arabicSequence, arabicStops,
} from "@/lib/yo/arabic/course";

export const metadata = { title: "العربية · YoPratiqo", robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: {
  params: Promise<{ unitId: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  if (!isYoLanguageVisible("ar")) notFound();
  const { unitId } = await params;
  const position = arabicSequence.indexOf(unitId);
  if (position < 0) notFound();
  const locale = getYoLocale((await searchParams).lang);
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const stop = arabicStops.find(s => s.id === unitId);
  const citadel = unitId === arabicCitadel.id, quiz = unitId === "quiz", final = unitId === "bilan";
  const next = arabicSequence[position + 1];
  const nextHref = next ? ARABIC_TRAVEL_PATH + "/" + next : ARABIC_TRAVEL_PATH;
  const titleOf = (id: string) => {
    const found = arabicStops.find(s => s.id === id);
    if (found) return t(found.title, locale);
    if (id === arabicCitadel.id) return t(arabicCitadel.title, locale);
    if (id === "quiz") return label("Quiz culturel de la Citadelle", "Citadel culture quiz", "Quiz cultural de la Ciudadela");
    return label("Bilan de voyage", "Travel checkpoint", "Balance del viaje");
  };
  const title = titleOf(unitId);
  const cta = next ? titleOf(next) : label("Revoir le voyage", "Review the journey", "Repasar el viaje");
  const rounds = stop ? arabicRounds(stop) : citadel ? arabicCitadelRounds() : quiz ? arabicCultureRounds : arabicCheckpoint;
  const phrases = stop ?? (citadel ? arabicCitadel : null);
  return <main lang={locale} className="mx-auto max-w-2xl space-y-4 px-5 py-7">
    <Link href={buildYoLocaleHref(ARABIC_TRAVEL_PATH, locale)} className="inline-flex min-h-11 items-center underline">{label("Retour au cours", "Back to course", "Volver al curso")}</Link>
    <p className="text-sm text-emerald-800"><span lang="ar" dir="rtl">العربية</span> · {position + 1}/{arabicSequence.length}</p>
    <h1 className="font-yo-app-display text-3xl">{title}</h1>
    {phrases && <p>{t(phrases.tip, locale)}</p>}
    {citadel && <section aria-label={label("Faits culturels", "Culture facts", "Datos culturales")} className="rounded-2xl bg-emerald-50 p-4">
      <ul className="space-y-2">{arabicCitadel.facts.map((fact, i) => <li key={i}>{t(fact.text, locale)}</li>)}</ul>
      <p className="mt-2 text-sm text-stone-600">{label("Source", "Source", "Fuente")} : <a className="underline" href={arabicCitadel.facts[0].source.url} rel="noopener" target="_blank">{arabicCitadel.facts[0].source.title}</a></p>
    </section>}
    {quiz && <p>{label(
      `Six questions sur ce que tu as appris. ${ARABIC_CULTURE_PASS_MARK} bonnes réponses sur 6 valident le quiz, et tu peux le refaire autant de fois que tu veux.`,
      `Six questions on what you learned. ${ARABIC_CULTURE_PASS_MARK} correct answers out of 6 pass the quiz, and you can retake it as often as you like.`,
      `Seis preguntas sobre lo que aprendiste. Con ${ARABIC_CULTURE_PASS_MARK} respuestas correctas de 6 apruebas el quiz, y puedes repetirlo cuantas veces quieras.`)}</p>}
    {phrases && <details><summary className="cursor-pointer py-2">{label("Expressions de cette étape", "Phrases for this stop", "Expresiones de esta etapa")}</summary>
      <dl>{phrases.words.map(w => <div className="flex gap-3 py-1" key={w.term}><dt lang="ar" dir="rtl">{w.term}</dt><dd>{t(w.meaning, locale)}</dd></div>)}</dl>
      <p lang="ar" dir="rtl" className="mt-2 text-xl">{phrases.pieces.join(" ")}</p>
    </details>}
    <FocusedTapGame focusTitle={title} key={unitId} gameId={ARABIC_TRAVEL_GAME_PREFIX + unitId} rounds={rounds}
      language="ar-JO" locale={locale} checkpoint={quiz || final} completion={
        <Link href={buildYoLocaleHref(nextHref, locale)} className="block w-full rounded-xl bg-emerald-900 p-4 text-center font-bold text-white">{cta} →</Link>
      } />
  </main>;
}
