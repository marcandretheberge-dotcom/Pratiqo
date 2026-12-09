import { ResumeStudy } from "./StudyBookmark";
import Link from "next/link";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { studyFocuses, studyHeading, studyHref, studyTracks, type StudyFocus, type StudyScene } from "@/lib/yo/study/navigation";
import { t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function StudyLinks({ language, locale, active, scene, collapsible = false }: {
  language: string; locale: YoLocale; active?: StudyFocus; scene?: StudyScene; collapsible?: boolean;
}) {
  const target = learningLanguageId(language);
  if (!target) return null;
  const title = active ? { en: "Choose a focus", fr: "Choisir un objectif", es: "Elige un objetivo" }[locale] : t(studyHeading, locale);
  const links = studyFocuses.map(focus =>
    <Link key={focus} href={studyHref(target, focus, locale, scene)} aria-current={focus === active ? "page" : undefined}
      className={collapsible ? undefined : `inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${focus === active ? "border-emerald-900 bg-emerald-900 text-white" : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"}`}>
      {t(studyTracks[focus], locale)}
    </Link>);
  const resume = !active && <ResumeStudy language={target} locale={locale}/>;
  if (collapsible) {
    const label = active ? t(studyTracks[active], locale) : { fr: "Pratiquer par objectif", en: "Practise by goal", es: "Practicar por objetivo" }[locale];
    return <details className="product-disclosure">
      <summary>{label}</summary>
      <nav aria-label={label} className="product-study-list">{links}{resume}</nav>
    </details>;
  }
  return <nav aria-label={title} className="rounded-2xl border border-emerald-200 bg-white p-4 text-emerald-950">
    <h2 className="mb-2 text-base font-bold">{title}</h2>
    <div className="flex flex-wrap gap-2">{links}</div>
    {resume}
  </nav>;
}
