import { ResumeStudy } from "./StudyBookmark";
import Link from "next/link";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { studyFocuses, studyHref, studyTracks, type StudyFocus, type StudyScene } from "@/lib/yo/study/navigation";
import { t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

export function StudyLinks({ language, locale, active, scene, showResume = true }: {
  language: string; locale: YoLocale; active?: StudyFocus; scene?: StudyScene; showResume?: boolean;
}) {
  const target = learningLanguageId(language);
  if (!target) return null;
  const title = { fr: "Pratiquer par objectif", en: "Practise by goal", es: "Practicar por objetivo" }[locale];
  const links = <nav aria-label={title} className="product-study-list">
    {studyFocuses.map(focus => <Link key={focus} href={studyHref(target, focus, locale, scene)}
      aria-current={focus === active ? "page" : undefined}>{t(studyTracks[focus], locale)}</Link>)}
    {!active && showResume && <ResumeStudy language={target} locale={locale}/>}
  </nav>;
  return <details className="product-disclosure">
    <summary>{active ? t(studyTracks[active], locale) : title}</summary>
    {links}
  </details>;
}
