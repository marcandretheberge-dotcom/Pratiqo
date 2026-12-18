"use client";

import Link from "next/link";
import { JourneyLink } from "@/components/yo/JourneyLink";
import { ArrowRight } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { t } from "@/lib/yo/localize";
import { sceneTitles, studyFocuses, studyHref, studyScenes, studyTracks, type StudyFocus, type StudyScene } from "@/lib/yo/study/navigation";
import type { YoLocale } from "@/lib/yo/types";

const eventName = "yo-study-bookmark";
const key = (language: YoLearningLanguage) => `yo.study.last.${language}.v1`;
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pageshow", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pageshow", onChange);
    window.removeEventListener(eventName, onChange);
  };
}
function read(language: YoLearningLanguage) {
  try { return window.localStorage.getItem(key(language)); } catch { return null; }
}
const empty = () => null;

export function RememberStudy({ language, focus, scene }: { language: YoLearningLanguage; focus: StudyFocus; scene: StudyScene }) {
  useEffect(() => {
    try {
      window.localStorage.setItem(key(language), `${focus}/${scene}`);
      window.dispatchEvent(new Event(eventName));
    } catch { /* The route works without device storage. */ }
  }, [language, focus, scene]);
  return null;
}

function useSavedStudy(language: YoLearningLanguage | null, locale: YoLocale) {
  const bookmark = useSyncExternalStore(subscribe, () => language && read(language), empty);
  const parts = bookmark?.split("/");
  if (!language || parts?.length !== 2) return null;
  const focus = studyFocuses.find(value => value === parts[0]);
  const scene = studyScenes.find(value => value === parts[1]);
  if (!focus || !scene) return null;
  return { href: studyHref(language, focus, locale, scene), track: t(studyTracks[focus], locale), scene: t(sceneTitles[scene], locale) };
}

export function ResumeStudy({ language, locale }: { language: YoLearningLanguage; locale: YoLocale }) {
  const saved = useSavedStudy(language, locale);
  if (!saved) return null;
  return <Link href={saved.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">
    {{ fr: "Reprendre", en: "Resume", es: "Retomar" }[locale]} · {saved.track} · {saved.scene}
  </Link>;
}

export function CourseStartAction({ language, locale, entryHref, courseName }: {
  language: YoLearningLanguage | null; locale: YoLocale; entryHref: string; courseName: string;
}) {
  const saved = useSavedStudy(language, locale);
  const start = { fr: "Commencer le parcours", en: "Start the course", es: "Empezar el curso" }[locale];
  const resume = { fr: "Reprendre ma pratique", en: "Resume practice", es: "Retomar mi práctica" }[locale];
  return <>
    <JourneyLink href={saved?.href ?? entryHref} className="yo-course-primary">
      <span>{saved ? resume : start}<span className="sr-only"> · {courseName}</span>
        {saved && <small className="mt-0.5 block text-sm font-normal">{saved.track} · {saved.scene}</small>}
      </span>
      <ArrowRight size={18} aria-hidden="true" className="shrink-0" />
    </JourneyLink>
    {saved && <JourneyLink href={entryHref} className="yo-course-link">
      {{ fr: "Ouvrir le parcours", en: "Open the course", es: "Abrir el curso" }[locale]}
    </JourneyLink>}
  </>;
}
