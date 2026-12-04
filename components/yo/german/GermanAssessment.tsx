"use client";
import { useCourseExperience } from "./CourseExperience";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { CourseAssessment } from "@/lib/yo/italian/course/courseTypes";
import type { YoLocale } from "@/lib/yo/types";
import { ItalianGame } from "../italian/ItalianGames";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import { assessmentDraftContext, assessmentDraftToken, assessmentDraftScore, assessmentDraftAssisted, createAssessmentDraftStore, type AssessmentDraftContext } from "@/lib/yo/foundations/assessmentDraft";
import { CourseCulturePhoto } from "../italian/course/CourseCulturePhoto";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import { t } from "@/lib/yo/german/courseAuthoring";
import { button, outline, copy } from "./GermanCourseShared";

interface GermanAssessmentProps {
  resultAction?: ReactNode;
  onReturnToPractice?: () => void;
  assessment: CourseAssessment;
  locale: YoLocale;
  resetAt?: number | null;
  onComplete: (
    id: string,
    correct: number,
    total: number,
    assisted: boolean,
  ) => void;
}

export function GermanAssessment(props: GermanAssessmentProps) {
  const experience = useCourseExperience();
  const context = assessmentDraftContext(experience.progressKey, props.assessment, props.resetAt ?? 0);
  return <GermanAssessmentSession key={`${context.key}:${context.resetAt}:${context.revision}`} {...props} context={context} />;
}

const serverSnapshot = () => null;
const returnToPractice = t("Revenir à la pratique", "Return to practice", "Volver a la práctica");
const resultTitle = {
  passed: t("Bilan réussi", "Checkpoint passed", "Repaso superado"),
  assisted: t("Refais un essai sans aide", "Try once without help", "Inténtalo de nuevo sin ayuda"),
  review: t("Quelques réponses à revoir", "A few answers to revisit", "Algunas respuestas para repasar"),
};

function passRule(percent: number, locale: YoLocale) {
  return t(
    `Pour réussir ce bilan, obtiens au moins ${percent} % de bonnes réponses au premier essai, sans utiliser d’aide.`,
    `To pass, get at least ${percent}% correct on your first answers without using help.`,
    `Para superar este repaso, acierta al menos el ${percent} % de las preguntas a la primera, sin usar ayuda.`,
  )[locale];
}

function GermanAssessmentSession({ assessment, locale, onComplete, resultAction, onReturnToPractice, context }: GermanAssessmentProps & { context: AssessmentDraftContext }) {
  const experience = useCourseExperience();
  const [store] = useState(() => createAssessmentDraftStore(context));
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, serverSnapshot);
  const live = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (moveFocus.current && heading.current) {
      moveFocus.current = false;
      heading.current.focus();
    }
  }, [snapshot?.draft.started, snapshot?.draft.index, snapshot?.draft.done, snapshot?.draft.run]);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; stopLessonAudio(); };
  }, []);
  if (!snapshot) return <section data-course-assessment={assessment.id} data-assessment-index={0} data-assessment-started="false" data-assessment-done="false" aria-busy="true" className="py-5">{t("Reprise du bilan…", "Loading your checkpoint…", "Cargando tu balance…")[locale]}</section>;
  const { draft, storageError } = snapshot;
  const { started, index, done } = draft;
  const first = draft.results[index]?.correct ?? null;
  const score = assessmentDraftScore(draft), resultAssisted = assessmentDraftAssisted(draft);
  const token = assessmentDraftToken(draft), c = copy[locale], question = assessment.questions[index];
  const storageMessage = storageError ? <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{t(
    "Le bilan continue sur cette page, mais sa reprise ne peut pas être enregistrée dans ce navigateur. Garde cette page ouverte pour conserver cette tentative.",
    "The checkpoint continues on this page, but this browser cannot save its resume state. Keep the page open to retain this attempt.",
    "El balance continúa en esta página, pero este navegador no puede guardar su reanudación. Mantén la página abierta para conservar este intento.",
  )[locale]}</p> : null;
  function attempt(correct: boolean) {
    if (live.current) store.attempt(token, correct);
  }
  function next() {
    if (!live.current) return;
    stopLessonAudio();
    moveFocus.current = true;
    const result = store.next(token);
    if (result) onComplete(assessment.id, result.correct, result.total, result.assisted);
  }
  function restart() {
    if (!live.current) return;
    stopLessonAudio();
    moveFocus.current = true;
    store.restart();
  }
  if (!started)
    return (
      <section className="py-5" data-course-assessment={assessment.id} data-assessment-index={index} data-assessment-started={started} data-assessment-done={done}>
        {storageMessage}
        <CompanionAvatar
          visualId="travel"
          state="map"
          locale={locale}
          size="sm"
          compact
        />
        <h2 className="mt-3 font-serif text-3xl">{assessment.title[locale]}</h2>
        <p className="mt-4 max-w-xl leading-relaxed text-gray-600">
          {assessment.description[locale]}
        </p>
        <p className="mt-3 text-sm">{passRule(assessment.passPercent, locale)}</p>
        <button
          type="button"
          className={`${button} mt-6`}
          onClick={() => { stopLessonAudio(); moveFocus.current = true; store.start(); }}
        >
          {c.start}
        </button>
      </section>
    );
  if (done) {
    const percent = Math.round(100 * score / assessment.questions.length);
    const reachedTarget = percent >= assessment.passPercent;
    const passed = reachedTarget && !resultAssisted;
    const title = passed ? resultTitle.passed : reachedTarget ? resultTitle.assisted : resultTitle.review;
    const reviewQuestions = assessment.questions.filter((_, index) => {
      const answer = draft.results[index];
      return !answer.correct || answer.assisted;
    });
    return (
      <section className="min-w-0 py-5" data-course-assessment={assessment.id} data-assessment-index={index} data-assessment-started={started} data-assessment-done={done}>
        {storageMessage}
        <CompanionAvatar
          visualId="travel"
          state={passed ? "celebrating" : "map"}
          locale={locale}
          size="sm"
          compact
        />
        <h2 ref={heading} tabIndex={-1} className="mt-4 break-words text-3xl font-bold">
          {title[locale]}
        </h2>
        <p className="mt-3">
          {score}/{assessment.questions.length} · {percent}% · {resultAssisted ? c.assisted : c.independent}
        </p>
        {!passed && <p className="mt-2 text-sm text-gray-600">{passRule(assessment.passPercent, locale)}</p>}
        {reviewQuestions.length > 0 && (
          <details className="my-5 rounded-xl border border-emerald-200 p-3">
            <summary className="cursor-pointer break-words py-2 font-semibold">
              {t("Revoir mes réponses", "Review my answers", "Revisar mis respuestas")[locale]} ({reviewQuestions.length})
            </summary>
            <ol className="space-y-4 py-3">
              {reviewQuestions.map(item => {
                const option = item.kind === "type" ? undefined : item.options.find(value => value.id === item.correctId);
                const model = item.kind === "type" ? item.model : option?.it ?? option?.label?.[locale];
                return (
                  <li key={item.id}>
                    <p className="font-semibold">{item.prompt[locale]}</p>
                    {model && <p lang={item.kind === "type" || option?.it ? experience.language : locale} className="mt-1 font-medium text-emerald-800">{model}</p>}
                    <p className="mt-1">{item.explanation[locale]}</p>
                  </li>
                );
              })}
            </ol>
          </details>
        )}
        {resultAction}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={button} onClick={restart}>
            {c.replay}
          </button>
          <Link prefetch={false} className={outline} href={experience.href(locale)}>
            {c.course}
          </Link>
          {experience.hasCultureFinal && (assessment.id === experience.finalId || ("legacyFinalId" in experience && assessment.id === experience.legacyFinalId)) ? (
            <Link
            prefetch={false}
              className={outline}
              href={experience.href(locale, "culture")}
            >
              {
                t(
                  "La finale culturelle",
                  "The culture finale",
                  "La final cultural",
                )[locale]
              }
            </Link>
          ) : null}
        </div>
      </section>
    );
  }
  return (
    <section data-course-assessment={assessment.id} data-assessment-index={index} data-assessment-started={started} data-assessment-done={done}>
      {storageMessage}
      <div className="mb-5 flex items-center gap-3">
        <CompanionAvatar
          visualId="travel"
          state={first === true ? "celebrating" : "map"}
          locale={locale}
          size="xs"
          compact
        />
        <p className="text-sm font-bold">
          {index + 1}/{assessment.questions.length} · {assessment.title[locale]}
        </p>
      </div>
      <div
        className={
          question.photo ? "grid min-w-0 gap-6 lg:grid-cols-2" : "max-w-2xl"
        }
      >
        {question.photo ? (
          <CourseCulturePhoto
            photo={question.photo}
            locale={locale}
            reveal={first !== null}
            onSource={() => {
              if (live.current) store.help(token);
            }}
          />
        ) : null}
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="mb-5 text-xl font-bold">{question.prompt[locale]}</h2>
          <ItalianGame
            key={`${question.id}-${draft.run}`}
            activity={question}
            locale={locale}
            onAttempt={attempt}
            onHelp={() => {
              if (live.current) store.help(token);
            }}
            typedDraft={question.kind === "type" ? { value: draft.typedText?.value ?? "", initialFeedback: first,
              onCheck: (correct, renderedText) => live.current && store.attempt(token, correct, renderedText),
              onChange: value => { if (live.current) store.text(token, value); } } : undefined}
          />
          {first !== null ? (
            <div className="mt-5 border-t border-gray-200 pt-4" role="status">
              <p className="mb-3 text-sm font-semibold">{first ? t("Première réponse vérifiée conservée : correcte.", "First checked answer kept: correct.", "Primera respuesta comprobada conservada: correcta.")[locale] : t("Première réponse vérifiée conservée : à revoir.", "First checked answer kept: review needed.", "Primera respuesta comprobada conservada: por revisar.")[locale]}</p>
              {question.kind === "type" ||
              !question.options.every(
                (option) =>
                  option.feedback[locale] === question.explanation[locale],
              ) ? (
                <p className="text-sm leading-relaxed">
                  {question.explanation[locale]}
                </p>
              ) : null}
              {question.kind === "type" ? (
                <p className="mt-2 font-bold" lang={experience.language}>
                  {question.model}
                </p>
              ) : null}
              {question.taughtInUnitId ? (
                <Link
            prefetch={false}
                  className="mt-3 inline-flex min-h-11 items-center text-sm text-emerald-800 underline"
                  href={experience.href(locale, question.taughtInUnitId)}
                >
                  {c.review}
                </Link>
              ) : null}
              <button
                type="button"
                className={`${button} mt-4 w-full`}
                onClick={next}
              >
                {c.next}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-5">
        {onReturnToPractice ? (
          <button type="button" className={outline} onClick={() => { stopLessonAudio(); onReturnToPractice(); }}>
            {returnToPractice[locale]}
          </button>
        ) : (
          <Link prefetch={false} className={outline} href={experience.href(locale, question.taughtInUnitId ?? assessment.unitIds[0])} onClick={stopLessonAudio}>
            {returnToPractice[locale]}
          </Link>
        )}
      </div>
    </section>
  );
}
