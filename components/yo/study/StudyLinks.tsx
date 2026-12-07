import { ResumeStudy } from "./StudyBookmark";
import Link from "next/link";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { studyFocuses, studyHeading, studyHref, studyTracks, type StudyFocus, type StudyScene } from "@/lib/yo/study/navigation";
import { pickYoCopy, t, yoLegacyLocale } from "@/lib/yo/localize";
import type { YoInterfaceLocale } from "@/lib/yo/types";

export function StudyLinks({ language, locale, active, scene }: {
  language: string; locale: YoInterfaceLocale; active?: StudyFocus; scene?: StudyScene;
}) {
  const target = learningLanguageId(language);
  if (!target) return null;
  // Practice pages are not translated to pt: links carry the Spanish fallback.
  const linkLocale = yoLegacyLocale(locale);
  const title = active ? pickYoCopy({ en: "Choose a focus", fr: "Choisir un objectif", es: "Elige un objetivo", pt: "Escolha um foco" }, locale) : t(studyHeading, locale);
  return <nav aria-label={title} className="rounded-2xl border border-emerald-200 bg-white p-4 text-emerald-950">
    <h2 className="mb-2 text-base font-bold">{title}</h2>
    <div className="flex flex-wrap gap-2">{studyFocuses.map(focus =>
      <Link key={focus} href={studyHref(target, focus, linkLocale, scene)} aria-current={focus === active ? "page" : undefined}
        className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${focus === active ? "border-emerald-900 bg-emerald-900 text-white" : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"}`}>
        {t(studyTracks[focus], locale)}
      </Link>)}</div>
    {!active && <ResumeStudy language={target} locale={locale}/>}
  </nav>;
}
