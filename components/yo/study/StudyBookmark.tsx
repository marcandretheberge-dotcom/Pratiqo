"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { pickYoCopy, t, yoLegacyLocale } from "@/lib/yo/localize";
import { sceneTitles, studyFocuses, studyHref, studyScenes, studyTracks, type StudyFocus, type StudyScene } from "@/lib/yo/study/navigation";
import type { YoInterfaceLocale } from "@/lib/yo/types";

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

export function ResumeStudy({ language, locale }: { language: YoLearningLanguage; locale: YoInterfaceLocale }) {
  const bookmark = useSyncExternalStore(subscribe, () => read(language), empty);
  const [savedFocus, savedScene] = bookmark?.split("/") ?? [];
  const focus = studyFocuses.find(value => value === savedFocus);
  const scene = studyScenes.find(value => value === savedScene);
  if (!focus || !scene) return null;
  return <Link href={studyHref(language, focus, yoLegacyLocale(locale), scene)} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">
    {pickYoCopy({ fr: "Reprendre", en: "Resume", es: "Retomar", pt: "Retomar" }, locale)} · {t(studyTracks[focus], locale)} · {t(sceneTitles[scene], locale)}
  </Link>;
}
