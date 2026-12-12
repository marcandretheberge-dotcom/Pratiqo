import Link from "next/link";
import { HangeulFirst } from "@/components/yo/korean/HangeulFirst";
import { reading, readingsFor } from "@/lib/yo/korean/readings";
import { notFound } from "next/navigation";
import { FocusedTapGame } from "@/components/yo/practice/FocusedTapGame";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { koreanCheckpoint, koreanRounds, koreanStops } from "@/lib/yo/korean/course";

export const metadata = { title: "한국어 · YoPratiqo", robots: { index: false, follow: true } };
export default async function Page({ params, searchParams }: {
  params: Promise<{ unitId: string }>; searchParams: Promise<{ lang?: string; atelier?: string }>;
}) {
  const { unitId } = await params;
  const query = await searchParams;
  const locale = getYoLocale(query.lang);
  const index = koreanStops.findIndex(s => s.id === unitId);
  const final = unitId === "bilan";
  if (index < 0 && !final) notFound();
  const stop = koreanStops[index];
  const next = koreanStops[index + 1];
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const home = "/yo/langues/coreen/parcours";
  const nextHref = final ? home : home + "/" + (next?.id ?? "bilan");
  const cta = final ? label("Revoir le voyage", "Review the journey", "Repasar el viaje") :
    next ? t(next.title, locale) : label("Passer le bilan", "Take the checkpoint", "Hacer el balance");
  const title = final ? label("Bilan de voyage", "Travel checkpoint", "Balance del viaje") : t(stop.title,locale);
  const rounds = final ? koreanCheckpoint : koreanRounds(stop);
  const lesson = <main lang={locale} className="mx-auto max-w-2xl space-y-4 px-5 py-7">
    <Link href={buildYoLocaleHref(home, locale)} className="inline-flex min-h-11 items-center underline">{label("Retour au cours","Back to course","Volver al curso")}</Link>
    <p className="text-sm text-emerald-800"><span lang="ko">한국어</span> · {final ? "12/12" : (index+1) + "/12"}</p>
    <h1 className="font-yo-app-display text-3xl">{title}</h1>
    {!final && <>
      <p>{t(stop.tip,locale)}</p>
      <details><summary className="cursor-pointer py-2">{label("Expressions de cette étape","Phrases for this stop","Expresiones de esta etapa")}</summary>
        <dl>{stop.words.map(w=><div className="flex gap-3 py-1" key={w.term}><dt lang="ko">{w.term} <small lang="ko-Latn">{reading(w.term)}</small></dt><dd>{t(w.meaning,locale)}</dd></div>)}</dl>
        <p lang="ko" className="mt-2">{stop.pieces.join(" ")}</p>
        <p lang="ko-Latn" className="text-sm">{reading(stop.pieces.join(" "))}</p>
      </details>
    </>}
    <FocusedTapGame focusTitle={title} key={unitId} gameId={"ko:travel:v1:" + unitId} rounds={rounds} readings={readingsFor(rounds)}
      language="ko-KR" locale={locale} checkpoint={final} completion={
        <Link href={buildYoLocaleHref(nextHref,locale)} className="block w-full rounded-xl bg-emerald-900 p-4 text-center font-bold text-white">{cta} →</Link>
      } />
  </main>;
  return unitId === "hangeul" ? <HangeulFirst locale={locale} review={query.atelier==="1"}>{lesson}</HangeulFirst> : lesson;
}
