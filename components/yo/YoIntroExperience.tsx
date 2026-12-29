"use client";

/**
 * YoIntroExperience — client orchestrator for the YoPratiqo Voyage-section Intro.
 *
 * Owns the "which detailed section is open" state and renders:
 *   1. The intro progress / value-prop strip.
 *   2. The four intro cards (`YoLessonCard`), each card's CTA is a real
 *      <button> that toggles its matching detailed section.
 *   3. The detailed section panel (`YoIntroSectionPanel`) when one is open.
 *   4. The pocket Dominican Republic dictionary (always visible).
 *   5. The flashcard deck preview (12 cards).
 *   6. The quiz preview (5 questions).
 *
 * Bilingual: receives `locale` from the server page (resolved from
 * `?lang=`) and forwards it to every child. Spanish content stays plain.
 *
 * No Supabase, no Stripe, no payment math, no migrations, no real audio.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type {
  YoDominicanExpression,
  YoFlashcard,
  YoIntroDetailedSection,
  YoIntroProgressStats,
  YoLessonCard as YoLessonCardData,
  YoLocale,
  YoLocalizedString,
  YoQuizQuestion,
} from "@/lib/yo/types";
import { LessonPhraseSpeed, LessonSpeedProvider } from "./audio/LessonPhraseSpeed";
import { YoLessonCard } from "@/components/yo/YoLessonCard";
import { YoIntroSectionPanel } from "@/components/yo/YoIntroSectionPanel";
import { YoDominicanDictionary } from "@/components/yo/YoDominicanDictionary";
import { YoFlashcardPreview } from "@/components/yo/YoFlashcardPreview";
import { YoQuizPreview } from "@/components/yo/YoQuizPreview";
import {
  YoCulturePanorama,
  YoIntroLearningFrame,
  YoTeacherSignalPreview,
} from "@/components/yo/YoIntroCultureFrame";
import { t } from "@/lib/yo/localize";
import { YO_COPY } from "@/lib/yo/copy";

export interface YoIntroExperienceProps {
  introCards: YoLessonCardData[];
  detailedSections: YoIntroDetailedSection[];
  dominicanDictionary: YoDominicanExpression[];
  flashcardDeck: YoFlashcard[];
  quizQuestions: YoQuizQuestion[];
  introProgress: YoIntroProgressStats;
  locale: YoLocale;
  /** Optional human label e.g. "République dominicaine" rendered above the strip. */
  destinationLabel?: YoLocalizedString;
  cultureImagePath?: string | null;
  cultureImageAlt?: YoLocalizedString;
}

export function YoIntroExperience({
  introCards,
  detailedSections,
  dominicanDictionary,
  flashcardDeck,
  quizQuestions,
  introProgress,
  locale,
  destinationLabel,
  cultureImagePath,
  cultureImageAlt,
}: YoIntroExperienceProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Quick lookup so the orchestrator never re-iterates the sections array.
  const sectionsById = useMemo(() => {
    const map = new Map<string, YoIntroDetailedSection>();
    for (const section of detailedSections) {
      map.set(section.id, section);
    }
    return map;
  }, [detailedSections]);

  const handleSelect = useCallback(
    (cardId: string) => {
      setSelectedCardId((current) => (current === cardId ? null : cardId));
    },
    [],
  );

  const handleClose = useCallback(() => {
    setSelectedCardId(null);
  }, []);

  const selectedSection = selectedCardId
    ? sectionsById.get(selectedCardId) ?? null
    : null;

  // Gentle auto-scroll so the freshly opened panel is visible on mobile too.
  useEffect(() => {
    if (selectedSection && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedSection]);

  const destinationCopy = destinationLabel ? t(destinationLabel, locale) : null;
  const introHeading =
    locale === "fr"
      ? `Intro · ${destinationCopy ?? "Espagnol A1"}`
      : `Intro · ${destinationCopy ?? "Spanish A1"}`;
  const introMeta = t(YO_COPY.intro.metaLine, locale);
  const introNudge = t(YO_COPY.intro.nudge, locale);

  return (
    <LessonSpeedProvider>
      <IntroProgressStrip
        progress={introProgress}
        destinationCopy={destinationCopy}
        locale={locale}
      />

      <YoIntroLearningFrame locale={locale} />

      <section
        aria-labelledby="yo-intro-title"
        className="mx-auto w-full max-w-5xl overflow-hidden px-5 pt-8 sm:px-8 sm:pt-10"
      >
        <div className="mb-5 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <h2
            id="yo-intro-title"
            className="min-w-0 break-words text-xl font-medium tracking-tight text-[#1a3a32] sm:text-2xl"
          >
            {introHeading}
          </h2>
          <p className="hidden shrink-0 text-sm text-[var(--color-text-secondary)] sm:block">
            {introMeta}
          </p>
        </div>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-5 lg:gap-6">
          {introCards.map((card) => (
            <YoLessonCard
              key={card.id}
              card={card}
              locale={locale}
              onSelect={handleSelect}
              isSelected={selectedCardId === card.id}
              panelId={panelIdFor(card.id)}
            />
          ))}
        </div>
      </section>

      {selectedSection ? (
        <div
          ref={panelRef}
          className="mx-auto w-full max-w-5xl overflow-hidden px-5 pt-6 sm:px-8 sm:pt-8"
        >
          <LessonPhraseSpeed locale={locale} />
          <YoIntroSectionPanel
            section={selectedSection}
            locale={locale}
            panelId={panelIdFor(selectedSection.id)}
            onClose={handleClose}
            audioContext={{
              moduleId: "voyage",
              lessonId: "republique-dominicaine-a1-lesson-01",
              accentProfile: "dominican_republic",
              speechLang: "es-DO",
            }}
          />
        </div>
      ) : (
        <div className="mx-auto mt-6 hidden w-full max-w-5xl px-5 sm:block sm:px-8">
          <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-teal-200 bg-white/60 px-4 py-3 text-sm text-[var(--color-text-secondary)]">
            <ChevronDown aria-hidden className="size-4 text-teal-700" />
            {introNudge}
          </p>
        </div>
      )}

      <YoCulturePanorama
        locale={locale}
        imagePath={cultureImagePath}
        imageAlt={cultureImageAlt}
      />

      <YoDominicanDictionary
        expressions={dominicanDictionary}
        locale={locale}
        audioContext={{
          moduleId: "voyage",
          lessonId: "republique-dominicaine-a1-lesson-01",
          accentProfile: "dominican_republic",
          speechLang: "es-DO",
        }}
      />

      <YoFlashcardPreview
        cards={flashcardDeck}
        locale={locale}
        speechLang="es-DO"
        audioContext={{
          moduleId: "voyage",
          lessonId: "republique-dominicaine-a1-lesson-01",
          accentProfile: "dominican_republic",
          speechLang: "es-DO",
        }}
      />

      <YoQuizPreview questions={quizQuestions} locale={locale} />

      <YoTeacherSignalPreview locale={locale} />
    </LessonSpeedProvider>
  );
}

function panelIdFor(cardId: string) {
  return `yo-intro-panel-${cardId}`;
}

interface IntroProgressStripProps {
  progress: YoIntroProgressStats;
  destinationCopy: string | null;
  locale: YoLocale;
}

function IntroProgressStrip({
  progress,
  destinationCopy,
  locale,
}: IntroProgressStripProps) {
  const eyebrowBase = t(YO_COPY.progress.badge, locale);
  const eyebrow = destinationCopy
    ? `${eyebrowBase} · ${destinationCopy}`
    : eyebrowBase;
  return (
    <section
      aria-labelledby="yo-progress-title"
      className="mx-auto w-full max-w-5xl px-5 pt-10 sm:px-8 sm:pt-14"
    >
      <div
        className="relative overflow-hidden rounded-3xl border border-teal-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,58,52,0.04)] sm:p-7"
        style={{
          backgroundImage:
            "linear-gradient(135deg, #ffffff 0%, #f3f9f7 50%, #e7f6f3 100%)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-teal-100/50 blur-3xl"
        />

        <div className="relative grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center lg:gap-8">
          <div className="min-w-0">
            <span className="ds-label text-teal-700/90">{eyebrow}</span>
            <h2
              id="yo-progress-title"
              className="mt-2 break-words text-2xl font-medium tracking-tight text-[#1a3a32] sm:text-[1.6rem]"
            >
              {t(progress.title, locale)}
            </h2>
            <p className="mt-2 max-w-xl break-words text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-[0.95rem]">
              {t(progress.description, locale)}
            </p>
          </div>

          <ul role="list" className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {progress.stats.map((stat) => (
              <li
                key={stat.id}
                className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-white px-4 py-3 ring-1 ring-teal-100"
              >
                <span className="text-2xl font-semibold tracking-tight text-[#1a3a32] sm:text-3xl">
                  {stat.value}
                </span>
                <span className="break-words text-xs leading-snug text-[var(--color-text-secondary)] sm:text-sm">
                  {t(stat.label, locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
