"use client";
// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Headphones, XCircle } from "lucide-react";

import { trackPilotObservation } from "@/lib/analytics/events";
import { YoAudioPlayer } from "@/components/yo/YoAudioPlayer";
import { publishedPremiumAudioPath } from "@/lib/yo/audio/premiumPublished";
import { useYoAudioFeedback } from "@/components/yo/YoAudioFeedbackProvider";
import { YoYoppoReward } from "@/components/yo/YoYoppoReward";
import { cn } from "@/lib/utils";
import { lstr, pickYoCopy, t } from "@/lib/yo/localize";
import type { YoInterfaceLocale, YoLocalizedString } from "@/lib/yo/types";

export type YoListeningExerciseOption = {
  id: string;
  label: YoLocalizedString;
};

export type YoListeningExerciseItem = {
  id: string;
  audioText: string;
  prompt: YoLocalizedString;
  options: YoListeningExerciseOption[];
  correctOptionId: string;
  explanation?: YoLocalizedString;
};

export type YoListeningExerciseData = {
  id: string;
  title: YoLocalizedString;
  subtitle?: YoLocalizedString;
  audioLocale: string;
  items: YoListeningExerciseItem[];
};

export interface YoListeningExercisePreviewProps {
  data: YoListeningExerciseData;
  locale: YoInterfaceLocale;
}

type Answer = { optionId: string; correct: boolean; readFirst: boolean };

const copy = {
  listen: lstr("Écouter la phrase", "Play the phrase", "Escuchar la frase", "Ouvir a frase"),
  transcript: lstr("Lire la phrase", "Read the phrase", "Leer la frase", "Ler a frase"),
  hide: lstr("Masquer la phrase", "Hide the phrase", "Ocultar la frase", "Esconder a frase"),
  complete: lstr("Exercice terminé", "Practice complete", "Práctica terminada", "Exercício concluído"),
  correct: lstr("Bonnes réponses", "Correct answers", "Respuestas correctas", "Respostas certas"),
  unaided: lstr("Bonnes réponses sans ouvrir le texte", "Correct before opening the transcript", "Respuestas correctas sin abrir el texto", "Respostas certas sem abrir o texto"),
};

export function YoListeningExercisePreview({
  data,
  locale,
}: YoListeningExercisePreviewProps) {
  const { playFeedback } = useYoAudioFeedback();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [reading, setReading] = useState(false);
  const [readFirst, setReadFirst] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const total = data.items.length;
  const item = data.items[index];
  const answer = answers[index];

  useEffect(() => {
    if (focusNext.current) {
      heading.current?.focus();
      focusNext.current = false;
    }
  }, [index]);

  function moveTo(next: number) {
    focusNext.current = true;
    setReading(false);
    setReadFirst(false);
    setIndex(next);
  }

  function handlePick(option: YoListeningExerciseOption) {
    if (!item || answer) return;
    const correct = option.id === item.correctOptionId;
    setAnswers(previous => previous[index] ? previous : [...previous, { optionId: option.id, correct, readFirst }]);
    void playFeedback(correct ? "correct" : "incorrect");
  }

  function handleNext() {
    if (!answer) return;
    if (index === total - 1) {
      if (data.id === "rd-intro-listening-demo") trackPilotObservation({step:"rd_scenario_finished"});
      void playFeedback("step-complete");
    }
    moveTo(index + 1);
  }

  function handleRestart() {
    setAnswers([]);
    moveTo(0);
  }

  if (total === 0) return null;

  if (!item) {
    const correctCount = answers.filter(response => response.correct).length;
    const unaidedCount = answers.filter(response => response.correct && !response.readFirst).length;
    return (
      <section
        aria-labelledby={`${data.id}-title`}
        className="mx-auto flex w-full max-w-xl flex-col gap-4 px-2"
      >
        <YoYoppoReward show={correctCount > 0} locale={locale} variant="step" />
        <div className="rounded-[1.75rem] border border-teal-100 bg-white p-5 shadow-[0_14px_34px_rgba(23,38,66,0.08)]">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-[#13A085]">
            {t(copy.correct, locale)} · {correctCount} / {total}
          </p>
          <h3
            id={`${data.id}-title`}
            ref={heading}
            tabIndex={-1}
            className="mt-2 text-xl font-semibold tracking-tight text-[#172642]"
          >
            {t(copy.complete, locale)}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#566073]">
            {t(copy.unaided, locale)} · {unaidedCount} / {total}
          </p>
          {data.id === "rd-intro-listening-demo" && <a className="mt-4 block font-semibold underline" href="/trouver-un-prof?q=espagnol&pilot=rd">{t(lstr("Pratiquer avec un professeur d’espagnol", "Practise with a Spanish tutor", "Practicar con un profesor de español", "Praticar com um professor de espanhol"), locale)}</a>}
          <button
            type="button"
            onClick={handleRestart}
            className="mt-4 rounded-full bg-[#0F6E56] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0b5b47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4B400]"
          >
            {pickYoCopy({ fr: "Recommencer", en: "Restart", es: "Reiniciar", pt: "Recomeçar" }, locale)}
          </button>
        </div>
      </section>
    );
  }

  const picked = answer?.optionId;
  const isAnswered = Boolean(answer);
  const recording = publishedPremiumAudioPath(data.audioLocale, item.audioText);

  return (
    <section
      aria-labelledby={`${data.id}-title`}
      className="mx-auto flex w-full max-w-xl flex-col gap-4 px-2"
    >
      <div>
        <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#13A085]">
          <Headphones className="size-3.5" aria-hidden />
          {pickYoCopy({ fr: "Écoute", en: "Listening", es: "Escucha", pt: "Escuta" }, locale)} · {index + 1} / {total}
        </p>
        <h3
          id={`${data.id}-title`}
          className="mt-1 text-xl font-semibold tracking-tight text-[#172642]"
        >
          {t(data.title, locale)}
        </h3>
        {data.subtitle ? (
          <p className="mt-1 text-sm leading-relaxed text-[#566073]">
            {t(data.subtitle, locale)}
          </p>
        ) : null}
      </div>

      <div className="rounded-[1.75rem] border border-[#E7DFCF] bg-white p-4 shadow-[0_14px_34px_rgba(23,38,66,0.08)]">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FBF7EE] px-4 py-3">
          <h4 ref={heading} tabIndex={-1} className="min-w-0 text-sm font-bold text-[#172642]">
            {t(item.prompt, locale)}
          </h4>
          {recording && <YoAudioPlayer key={item.id} storagePath={recording} ariaLabel={t(copy.listen, locale)} size="sm" />}
        </div>
        <button
          type="button"
          aria-expanded={reading}
          aria-controls={`${data.id}-transcript`}
          className="mt-2 min-h-11 rounded-lg px-2 text-sm font-bold text-[#0F6E56] underline focus-visible:outline-2"
          onClick={() => {
            if (!reading && !answer) setReadFirst(true);
            setReading(!reading);
          }}
        >
          {t(reading ? copy.hide : copy.transcript, locale)}
        </button>
        <p id={`${data.id}-transcript`} lang={data.audioLocale} hidden={!reading} className="px-2 text-sm">
          {item.audioText}
        </p>

        <ul role="list" className="mt-4 grid gap-2">
          {item.options.map((option, optionIndex) => {
            const isPicked = picked === option.id;
            const isCorrect = option.id === item.correctOptionId;
            const showCorrect = isAnswered && isCorrect;
            const showWrong = isAnswered && isPicked && !isCorrect;
            const optionLetter = String.fromCharCode(
              "A".charCodeAt(0) + optionIndex,
            );

            return (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => handlePick(option)}
                  disabled={isAnswered}
                  aria-pressed={isPicked}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4B400]",
                    !isAnswered &&
                      "border-teal-100 bg-white text-[#172642] hover:bg-teal-50",
                    showCorrect &&
                      "border-[#bfe1cd] bg-[#e6f4ec] text-[#1f6a45]",
                    showWrong &&
                      "border-[#f6c8c8] bg-[#fdecec] text-[#a23a3a]",
                    isAnswered &&
                      !showCorrect &&
                      !showWrong &&
                      "border-teal-100 bg-white text-[#172642]/60",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-teal-50 text-xs text-teal-700">
                      {optionLetter}
                    </span>
                    {t(option.label, locale)}
                  </span>
                  {showCorrect ? (
                    <CheckCircle2 className="size-5" aria-hidden />
                  ) : showWrong ? (
                    <XCircle className="size-5" aria-hidden />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>

        {isAnswered ? (
          <div className="mt-4 flex flex-col gap-3">
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "rounded-2xl px-4 py-3 text-sm font-medium ring-1",
                answer?.correct
                  ? "bg-[#e6f4ec] text-[#1f6a45] ring-[#bfe1cd]"
                  : "bg-[#fff8ef] text-[#8a5a17] ring-[#f3dcb4]",
              )}
            >
              {item.explanation ? t(item.explanation, locale) : null}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="self-end rounded-full bg-[#0F6E56] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0b5b47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4B400]"
            >
              {index >= total - 1
                ? pickYoCopy({ fr: "Terminer", en: "Finish", es: "Terminar", pt: "Concluir" }, locale)
                : pickYoCopy({ fr: "Suivant", en: "Next", es: "Siguiente", pt: "Próximo" }, locale)}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
