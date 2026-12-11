import Link from "next/link";
import { getYoLocale, buildYoLocaleHref, t } from "@/lib/yo/localize";
import { koreanStops } from "@/lib/yo/korean/course";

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
    <Link className="block w-full rounded-xl bg-emerald-900 p-4 text-center font-bold text-white" href={href(koreanStops[0].id)}>{label("Commencer maintenant","Start learning now","Empezar ahora")}</Link>
    <details><summary className="cursor-pointer py-3">{label("Étapes du cours","Course stops","Etapas del curso")}</summary>
      <ol>{koreanStops.map((stop,i)=><li key={stop.id}><Link className="block border-t py-3" href={href(stop.id)}>{i+1} · {t(stop.title,locale)}</Link></li>)}</ol>
      <Link className="block border-t py-3" href={href("bilan")}>{label("Bilan de voyage","Travel checkpoint","Balance del viaje")}</Link>
    </details>
  </main>;
}
