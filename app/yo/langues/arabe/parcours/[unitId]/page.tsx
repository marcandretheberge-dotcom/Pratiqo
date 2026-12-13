import Link from "next/link";
import { notFound } from "next/navigation";
import { FocusedTapGame } from "@/components/yo/practice/FocusedTapGame";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { isYoLanguageVisible } from "@/lib/yo/config/draftPreview";
import { ARABIC_TRAVEL_GAME_PREFIX, ARABIC_TRAVEL_PATH, arabicCheckpoint, arabicRounds, arabicStops } from "@/lib/yo/arabic/course";

export const metadata = { title: "العربية · YoPratiqo", robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: {
  params: Promise<{ unitId: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  if (!isYoLanguageVisible("ar")) notFound();
  const { unitId } = await params;
  const locale = getYoLocale((await searchParams).lang);
  const index = arabicStops.findIndex(s => s.id === unitId);
  const final = unitId === "bilan";
  if (index < 0 && !final) notFound();
  const stop = arabicStops[index];
  const next = arabicStops[index + 1];
  const total = arabicStops.length;
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const nextHref = final ? ARABIC_TRAVEL_PATH : ARABIC_TRAVEL_PATH + "/" + (next?.id ?? "bilan");
  const cta = final ? label("Revoir le voyage", "Review the journey", "Repasar el viaje") :
    next ? t(next.title, locale) : label("Passer le bilan", "Take the checkpoint", "Hacer el balance");
  const title = final ? label("Bilan de voyage", "Travel checkpoint", "Balance del viaje") : t(stop.title, locale);
  return <main lang={locale} className="mx-auto max-w-2xl space-y-4 px-5 py-7">
    <Link href={buildYoLocaleHref(ARABIC_TRAVEL_PATH, locale)} className="inline-flex min-h-11 items-center underline">{label("Retour au cours", "Back to course", "Volver al curso")}</Link>
    <p className="text-sm text-emerald-800"><span lang="ar" dir="rtl">العربية</span> · {final ? `${total}/${total}` : `${index + 1}/${total}`}</p>
    <h1 className="font-yo-app-display text-3xl">{title}</h1>
    {!final && <>
      <p>{t(stop.tip, locale)}</p>
      <details><summary className="cursor-pointer py-2">{label("Expressions de cette étape", "Phrases for this stop", "Expresiones de esta etapa")}</summary>
        <dl>{stop.words.map(w => <div className="flex gap-3 py-1" key={w.term}><dt lang="ar" dir="rtl">{w.term}</dt><dd>{t(w.meaning, locale)}</dd></div>)}</dl>
        <p lang="ar" dir="rtl" className="mt-2 text-xl">{stop.pieces.join(" ")}</p>
      </details>
    </>}
    <FocusedTapGame focusTitle={title} key={unitId} gameId={ARABIC_TRAVEL_GAME_PREFIX + unitId} rounds={final ? arabicCheckpoint : arabicRounds(stop)}
      language="ar-JO" locale={locale} checkpoint={final} completion={
        <Link href={buildYoLocaleHref(nextHref, locale)} className="block w-full rounded-xl bg-emerald-900 p-4 text-center font-bold text-white">{cta} →</Link>
      } />
  </main>;
}
