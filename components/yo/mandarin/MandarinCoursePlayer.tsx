"use client";
import { JourneyLessonFrame } from "@/components/yo/practice/JourneyLessonFrame";
import { AdventureProgress } from "../journey/AdventureProgress";
import type { JourneyUnit } from "@/lib/yo/learningJourney";
import { mandarinJourney, canEnterFoundationStep } from "@/lib/yo/foundationJourney";
import { CourseJourneyGate } from "../journey/CourseJourney";
import { FoundationJourneyAdvance } from "../journey/FoundationJourneyAdvance";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  RotateCcw,
} from "lucide-react";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";
import {
  L,
  type Exercise,
  type Progress,
  type Unit,
} from "@/lib/yo/mandarin/types";
import { checkAnswer, evaluate, initialAttempt, MANDARIN_PATH, restartMandarinAttempt, visibleMandarinHelp } from "@/lib/yo/mandarin/progress";
import { isMandarinAssessment, mandarinRouteId } from "@/lib/yo/mandarin/depthAuthoring";
import images from "@/lib/yo/mandarin/imageAssets.json";
import { sceneDescriptions } from "@/lib/yo/mandarin/visuals";
import { YoppoLearningCompanion } from "../companion/YoppoLearningCompanion";
import { MandarinAudio, stopMandarinAudio } from "./MandarinAudio";
import { MandarinExercise, PhraseView, control } from "./MandarinExercise";
import { MandarinCharacter } from "./MandarinCharacter";
import { MandarinToneStudy } from "./MandarinToneStudy";
import {
  pictureListening,
  pictureMatching,
  practiceBuild,
  toneExercise,
} from "@/lib/yo/mandarin/activities";
import { useMandarinProgress } from "./useMandarinProgress";
import { MissionFilm } from "../travel/MissionFilm";
import { useMissionCinema } from "../travel/useMissionCinema";
import { missionDone } from "@/lib/yo/guestVisit";
import { YoSpeechPractice } from "../speech/YoSpeechPractice";
import { courseSpeechScenario } from "@/lib/yo/shared/speechLanguage";
import { recordReviewAttempt } from "@/lib/yo/review/store";
import { useRankingAttempt } from "@/lib/yo/rankings/attemptClient";
import { RankingNavLink } from "@/components/yo/rankings/RankingNavLink";

export function mandarinStages(unit: Unit) {
  return isMandarinAssessment(unit.id)
    ? [...unit.exercises.map((exercise) => exercise.id), "summary"]
    : [
        "scene",
        "dialogue",
        "words",
        "grammar",
        "character",
        ...(unit.reading ? ["reading"] : []),
        ...unit.exercises.map((exercise) => exercise.id),
        "culture",
        "summary",
      ];
}
function PracticeGame({
  exercise,
  locale,
  onComplete,
  onAudio,
}: {
  exercise: Exercise;
  locale: YoLocale;
  onComplete: () => void;
  onAudio: (playing: boolean) => void;
}) {
  const [state, setState] = useState(() => initialAttempt(exercise));
  return (
    <MandarinExercise
      exercise={exercise}
      state={state}
      locale={locale}
      pinyin
      onChange={setState}
      onResult={() => onComplete()}
      onAudio={onAudio}
    />
  );
}
export function MandarinCoursePlayer({
  unit,
  locale,
  journeyUnits,
  finalIds,
}: {
  unit: Unit;
  locale: YoLocale;
  journeyUnits: JourneyUnit[];
  finalIds: string[];
}) {
  const { progress, ready, stored, update: persist } = useMandarinProgress();
  const submitRankingAttempt = useRankingAttempt();
  const update = (change: (value: Progress) => Progress) =>
    persist((value) => ({ ...change(value), unit: unit.id }));
  const journey = mandarinJourney(journeyUnits, progress);
  const assessmentId = unit.id === "bilan" ? "bilan" : "bilan-fondations";
  const finalStarted = progress.unit === assessmentId || progress.steps[assessmentId] !== undefined ||
    finalIds.some(id => Boolean(progress.results[id] || progress.drafts[id]));
  const allowed = canEnterFoundationStep(journey, unit.id, finalStarted);
  const finalOpen = canEnterFoundationStep(journey, assessmentId, finalStarted);
  const { scene, present, finish: finishMission } = useMissionCinema("zh:foundations", { active: ready && allowed });
  useEffect(() => {
    if (!ready || !allowed) return;
    present({ id: `${unit.id}:start`, kind: "mission-start", title: unit.title[locale], detail: unit.setting[locale] });
  }, [ready, allowed, unit, locale, present]);
  const href = (id?: string) => buildYoLocaleHref(MANDARIN_PATH + (id ? "/" + mandarinRouteId(id) : ""), locale);
  const advanceHref = (id?: string) => href(id === "bilan" ? "bilan-fondations" : id);
  const stages = mandarinStages(unit);
  const step = Math.min(progress.steps[unit.id] ?? 0, stages.length - 1);
  const stage = stages[step];
  const currentExercise = unit.exercises.find(
    (exercise) => exercise.id === stage,
  );
  const state = currentExercise
    ? (progress.drafts[stage] ?? initialAttempt(currentExercise))
    : null;
  const main = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const image = images[unit.scene as keyof typeof images];
  const labels: Record<string, string> = {
    scene: L("Mission", "Mission", "Misión")[locale],
    dialogue: L("Rencontre", "Encounter", "Encuentro")[locale],
    words: L("Carnet de mots", "Word notebook", "Cuaderno de palabras")[locale],
    grammar: L("Les petites clés", "Small keys", "Pequeñas claves")[locale],
    character: L("Traits chinois", "Chinese strokes", "Trazos chinos")[locale],
    reading: L("Lire la situation", "Read the situation", "Leer la situación")[locale],
    culture: L("Découverte", "Discovery", "Descubrimiento")[locale],
    summary: L("Bilan", "Review", "Balance")[locale],
  };
  const title =
    labels[stage] ?? L("À toi de jouer", "Your turn", "Tu turno")[locale];
  const allPassed = unit.exercises.every(
    (exercise) => progress.results[exercise.id]?.passed,
  );
  useEffect(() => { if (allPassed) missionDone(); }, [allPassed]);
  function go(index: number) {
    stopMandarinAudio();
    update((value) => ({
      ...value,
      unit: unit.id,
      steps: { ...value.steps, [unit.id]: index },
    }));
    requestAnimationFrame(() => {
      main.current?.scrollTo({ top: 0, behavior: "instant" });
      heading.current?.focus({ preventScroll: true });
    });
  }
  function assist() {
    if (state && currentExercise && !state.checked)
      update((value) => ({
        ...value,
        drafts: {
          ...value.drafts,
          [stage]: { ...state, assisted: true, hint: true },
        },
      }));
  }
  const games = [
    {
      id: "picture",
      label: L("Écoute et image", "Listen and picture", "Escucha e imagen"),
    },
    {
      id: "tone",
      label: L("Les quatre tons", "The four tones", "Los cuatro tonos"),
    },
    {
      id: "match",
      label: L("Les mots ensemble", "Words together", "Palabras juntas"),
    },
    {
      id: "build",
      label: L(
        "Construis ta phrase",
        "Build your sentence",
        "Construye tu frase",
      ),
    },
    {
      id: "roleplay",
      label: L("Une rencontre", "An encounter", "Un encuentro"),
    },
  ];
  if (!ready || !allowed) return <CourseJourneyGate locale={locale} ready={ready} href={href()} />;
  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-[#f6f2e8] text-[#302f27]"
      data-testid="mandarin-player"
    >
      <header className="shrink-0 border-b border-[#e4dbcb] bg-[#fffdf8] px-4 py-2 sm:px-6 sm:py-3">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <Link
            href={buildYoLocaleHref(MANDARIN_PATH, locale)}
            className="inline-flex min-h-11 min-w-0 items-center gap-2 text-xs font-semibold text-[#245a46] sm:text-sm"
          >
            <ArrowLeft size={18} className="shrink-0" aria-hidden />
            {
              L(
                "Mandarin · Fondations",
                "Mandarin · Foundations",
                "Mandarín · Fundamentos",
              )[locale]
            }
          </Link>
          <span className="row-start-2 truncate pb-1 text-xs text-[#776a55]">
            {unit.number} · {unit.title[locale]}
          </span>
          <div className="col-start-2 row-start-2 justify-self-end"><RankingNavLink locale={locale} compact /></div>
          <div className="col-start-2 row-start-1 flex rounded-full border border-[#e4dbcb] bg-white p-1">
            {(["fr", "en", "es"] as const).map((lang) => (
              <Link
                key={lang}
                href={buildYoLocaleHref(`${MANDARIN_PATH}/${mandarinRouteId(unit.id)}`, lang)}
                lang={lang}
                aria-current={lang === locale ? "page" : undefined}
                className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-full text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245a46] ${lang === locale ? "bg-[#245a46] text-white" : "text-[#776a55] hover:bg-[#f6f2e8]"}`}
              >
                {lang.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      </header>
      <div
        ref={main}
        className="mx-auto min-h-0 w-full max-w-5xl flex-1 overflow-y-auto px-4 pb-6 pt-4 sm:px-6"
        data-mandarin-scroll="true"
      >
        {!stored && (
          <p role="status" className="mb-4 text-sm text-amber-900">
            {
              L(
                "Sauvegarde indisponible : garde cette séance ouverte pour conserver tes réponses.",
                "Storage unavailable: keep this session open to retain your answers.",
                "Guardado no disponible: mantén esta sesión abierta para conservar tus respuestas.",
              )[locale]
            }
          </p>
        )}
        <AdventureProgress journey={journey} world="mandarin" locale={locale} ready={ready} finalPassed={finalIds.length > 0 && finalIds.every(id => progress.results[id]?.passed && progress.results[id]?.independent)} cinematic />
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-[#e4dbcb] bg-[#fffdf8] p-3">
          <label className="min-w-0 flex-1">
            <span className="sr-only">
              {L("Étape", "Step", "Etapa")[locale]}
            </span>
            <select
              value={step}
              disabled={!ready}
              onChange={(event) => go(Number(event.target.value))}
              className={`${control} w-full max-w-md`}
            >
              {stages.map((item, index) => (
                <option key={item} value={index}>
                  {index + 1}.{" "}
                  {labels[item] ??
                    `${L("Pratique", "Practice", "Práctica")[locale]} ${unit.exercises.findIndex((exercise) => exercise.id === item) + 1}`}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={progress.pinyin}
                onChange={(event) => {
                  update((value) => ({
                    ...value,
                    pinyin: event.target.checked,
                  }));
                }}
              />
              Pinyin
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={progress.translation}
                onChange={(event) => {
                  update((value) => ({
                    ...value,
                    translation: event.target.checked,
                  }));
                }}
              />
              {L("Traduction", "Translation", "Traducción")[locale]}
            </label>
          </div>
        </div>
        <h1
          ref={heading}
          tabIndex={-1}
          className="mb-5 font-serif text-3xl leading-tight text-[#245a46] outline-none sm:text-4xl"
        >
          {title}
        </h1>
        <div className="min-h-80 rounded-2xl border border-[#e4dbcb] bg-[#fffdf8] p-4 shadow-sm sm:p-6">
          {stage === "scene" && (
            <section className="space-y-6">
              <figure>
                <Image
                  src={image.src}
                  alt={
                    sceneDescriptions[
                      unit.scene as keyof typeof sceneDescriptions
                    ][locale]
                  }
                  width={image.width}
                  height={image.height}
                  priority
                  className="aspect-[16/7] w-full rounded-xl object-cover"
                />
                <figcaption className="mt-2 text-xs text-gray-500">
                  <a
                    href={image.source}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {image.credit} · {image.license}
                  </a>
                </figcaption>
              </figure>
              <h2 className="font-serif text-3xl text-[#245a46]">{unit.title[locale]}</h2>
              <p className="max-w-2xl leading-relaxed">
                {unit.setting[locale]}
              </p>
              <ul className="grid gap-3 sm:grid-cols-3">
                {unit.goals.map((goal) => (
                  <li
                    key={goal.fr}
                    className="flex gap-2 text-sm leading-relaxed"
                  >
                    <Check size={18} className="shrink-0 text-teal-700" />
                    {goal[locale]}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <JourneyLessonFrame locale={locale} title={title} current={step+1} total={stages.length} suspended={Boolean(scene) || stage==="scene" || stage==="summary"}
            footer={stage!=="scene" && stage!=="summary" && (!currentExercise || state?.checked) && step+1<stages.length ? <button type="button" onClick={()=>go(step+1)}>{L("Continuer","Continue","Continuar")[locale]}</button> : undefined}>
          {stage === "dialogue" && (
            <section className="space-y-4">
              {unit.dialogue.map((phrase, index) => (
                <article
                  key={index}
                  className={`rounded-2xl border p-4 ${index % 2 ? "border-[#ecd6bd] bg-[#fff6e8]" : "border-[#c9d8bd] bg-[#edf2e6]"}`}
                >
                  <p className="mb-2 text-sm font-semibold">{phrase.speaker}</p>
                  <PhraseView
                    phrase={phrase}
                    locale={locale}
                    pinyin={progress.pinyin}
                    translation={progress.translation}
                  />
                  <div className="mt-3">
                    <MandarinAudio text={phrase.hanzi} locale={locale} />
                  </div>
                </article>
              ))}
            </section>
          )}
          {stage === "words" && (
            <section className="grid gap-4 sm:grid-cols-2">
              {unit.vocabulary.map((phrase) => (
                <article
                  key={phrase.hanzi}
                  className="rounded-lg border border-gray-200 bg-white p-5"
                >
                  <PhraseView
                    phrase={phrase}
                    locale={locale}
                    pinyin={progress.pinyin}
                    translation={progress.translation}
                  />
                  <div className="mt-3">
                    <MandarinAudio text={phrase.hanzi} locale={locale} />
                  </div>
                </article>
              ))}
            </section>
          )}
          {stage === "grammar" && (
            <section className="space-y-8">
              <p className="border-l-4 border-amber-500 pl-4 leading-relaxed">
                {unit.pronunciation[locale]}
              </p>
              <MandarinToneStudy locale={locale} />
              {unit.grammar.map((item) => (
                <article key={item.title.fr} className="space-y-3">
                  <h2 className="text-xl font-semibold">
                    {item.title[locale]}
                  </h2>
                  <p className="max-w-3xl leading-relaxed">
                    {item.text[locale]}
                  </p>
                  <PhraseView
                    phrase={item.example}
                    locale={locale}
                    pinyin={progress.pinyin}
                    translation={progress.translation}
                  />
                  <MandarinAudio text={item.example.hanzi} locale={locale} />
                </article>
              ))}
            </section>
          )}
          {stage === "character" && (
            <MandarinCharacter character={unit.character} locale={locale} />
          )}
          {stage === "reading" && unit.reading && <section className="space-y-4 rounded-lg border border-teal-200 bg-white p-5">
            <h2 className="text-xl font-semibold">{L("Un récit à comprendre", "A story to understand", "Un relato para comprender")[locale]}</h2>
            <PhraseView phrase={unit.reading} locale={locale} pinyin={progress.pinyin} translation={progress.translation} />
            <p className="text-sm text-gray-600">{L("Repère qui fait quoi, quand et où. Les questions suivantes présentent le texte à nouveau ; le pinyin ou sa traduction y compteront comme aide s’ils sont affichés.", "Notice who does what, when and where. The following questions show the text again; displayed pinyin or its translation will count as help there.", "Identifica quién hace qué, cuándo y dónde. Las preguntas vuelven a mostrar el texto; allí el pinyin o su traducción cuentan como ayuda si se muestran.")[locale]}</p>
          </section>}
          {currentExercise && state && (
                <MandarinExercise
              key={stage}
              exercise={currentExercise}
              state={state}
              previous={progress.results[stage]}
              locale={locale}
              pinyin={progress.pinyin}
              translation={progress.translation}
              onRestartWithoutHelp={() => {
                stopMandarinAudio();
                update(value => ({ ...value, pinyin: false, translation: false,
                  drafts: { ...value.drafts, [stage]: restartMandarinAttempt(currentExercise, value.drafts[stage] ?? state, true) } }));
              }}
              onChange={(draft) =>
                update((value) => ({
                  ...value,
                  drafts: { ...value.drafts, [stage]: draft },
                }))
              }
              onResult={() => {
                let recorded = false;
                let assisted = state.assisted || visibleMandarinHelp(currentExercise, progress.pinyin, progress.translation);
                const accepted = update((value) => {
                  const current = value.drafts[stage];
                  if (current?.checked || (current?.generation ?? 0) !== (state.generation ?? 0)) return value;
                  assisted ||= current?.assisted ?? false;
                  const attempt = { ...state, assisted };
                  const result = evaluate(currentExercise, attempt, value.results[stage]);
                  if (!result) return value;
                  recorded = true;
                  return { ...value,
                    drafts: { ...value.drafts, [stage]: { ...attempt, checked: true, correct: checkAnswer(currentExercise, attempt.answer) } },
                    results: { ...value.results, [stage]: result },
                  };
                });
                // Default-visible pinyin is also help, even when no toggle was clicked.
                if (accepted && recorded && !isMandarinAssessment(unit.id)) recordReviewAttempt({ language: "zh", itemId: `course:${unit.id}:practice:${currentExercise.id}`, correct: checkAnswer(currentExercise, state.answer), assisted });
                if (accepted && recorded && !isMandarinAssessment(unit.id) && checkAnswer(currentExercise, state.answer)) submitRankingAttempt({ language: "zh", itemId: `course:${unit.id}:practice:${currentExercise.id}`, answer: state.answer });
                return accepted && recorded;
              }}
            />

          )}
          {stage === "culture" && (
            <section className="space-y-5">
              <h2 className="text-xl font-semibold">
                {unit.culture.title[locale]}
              </h2>
              <p className="max-w-3xl leading-relaxed">
                {unit.culture.text[locale]}
              </p>
              <a
                href={unit.culture.source}
                target="_blank"
                rel="noreferrer"
                className="text-sm underline"
              >
                {L("Référence", "Reference", "Referencia")[locale]}
              </a>
              <p className="text-sm text-teal-900">
                {
                  L(
                    "Qu’aimerais-tu demander à une personne qui vit sur place ?",
                    "What would you ask someone who lives there?",
                    "¿Qué preguntarías a alguien que vive allí?",
                  )[locale]
                }
              </p>
            </section>
          )}
          </JourneyLessonFrame>
          {stage === "summary" && (
            <section className="space-y-5">
              <h2 className="text-xl font-semibold">
                {allPassed
                  ? L(
                      "Les exercices sont réussis",
                      "Exercises completed",
                      "Ejercicios completados",
                    )[locale]
                  : L(
                      "Ce qui reste à pratiquer",
                      "What to practise next",
                      "Qué practicar ahora",
                    )[locale]}
              </h2>
              <p>
                {
                  unit.exercises.filter(
                    (exercise) => progress.results[exercise.id]?.passed,
                  ).length
                }{" "}
                / {unit.exercises.length} ·{" "}
                {L("réussis", "completed", "completados")[locale]} ·{" "}
                {
                  unit.exercises.filter(
                    (exercise) => progress.results[exercise.id]?.independent,
                  ).length
                }{" "}
                {
                  L(
                    "sans aide affichée",
                    "without displayed help",
                    "sin ayuda mostrada",
                  )[locale]
                }
              </p>
              <div className="flex flex-wrap gap-2">
                {unit.exercises
                  .filter(
                    (exercise) =>
                      !progress.results[exercise.id]?.independent ||
                      progress.results[exercise.id]?.review,
                  )
                  .map((exercise) => (
                    <button
                      key={exercise.id}
                      type="button"
                      className={`${control} inline-flex items-center gap-2`}
                      onClick={() => go(stages.indexOf(exercise.id))}
                    >
                      <RotateCcw size={16} />
                      {unit.exercises.indexOf(exercise) + 1}
                    </button>
                  ))}
              </div>
              <h3 className="font-semibold">
                {
                  L(
                    "Mon autoévaluation",
                    "My self-assessment",
                    "Mi autoevaluación",
                  )[locale]
                }
              </h3>
              {unit.canDos.map((goal, index) => {
                const id = `zh-${unit.id === "bilan" ? "final" : unit.id === "bilan-fondations" ? "foundations-final" : unit.id}-self-${index}`;
                return (
                  <label key={id} className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={Boolean(progress.selfAssessment[id])}
                      onChange={(event) =>
                        update((value) => ({
                          ...value,
                          selfAssessment: {
                            ...value.selfAssessment,
                            [id]: event.target.checked,
                          },
                        }))
                      }
                    />
                    {goal[locale]}
                  </label>
                );
              })}
              {isMandarinAssessment(unit.id) ? <Link href={href()} className="inline-flex min-h-11 items-center gap-2 text-teal-900 underline"><BookOpen size={18} />{L("Voir le parcours", "View the journey", "Ver el recorrido")[locale]}</Link> : <FoundationJourneyAdvance journey={journey} unitId={unit.id} locale={locale} href={advanceHref} finalOpen={finalOpen} />}
            </section>
          )}
          {!currentExercise && !isMandarinAssessment(unit.id) && !scene && <div className="mt-6"><YoSpeechPractice key={unit.id} language="zh" locale={locale} scenarioId={courseSpeechScenario("zh", unit.number)}/></div>}
        </div>
      </div>
      {ready && (
        <YoppoLearningCompanion
          dock="inline"
          locale={locale}
          lesson={unit.title}
          games={games}
          onHelp={assist}
          onStopAudio={stopMandarinAudio}
          onTrivia={() =>
            update((value) => ({ ...value, trivia: value.trivia + 1 }))
          }
          help={
            <div className="space-y-4">
              <p>
                {currentExercise?.hint[locale] ?? unit.pronunciation[locale]}
              </p>
              <p>{currentExercise?.explanation[locale]}</p>
              {currentExercise && (
                <p>
                  {L("Essais", "Attempts", "Intentos")[locale]} :{" "}
                  {progress.results[stage]?.attempts ?? 0}
                </p>
              )}
              <PhraseView
                phrase={currentExercise?.model ?? unit.grammar[0].example}
                locale={locale}
                pinyin
                translation
              />
              <MandarinAudio
                text={(currentExercise?.model ?? unit.grammar[0].example).hanzi}
                tone={
                  currentExercise && "tone" in currentExercise
                    ? currentExercise.tone
                    : undefined
                }
                locale={locale}
              />
              {currentExercise && (
                <button
                  className={control}
                  type="button"
                  onClick={() =>
                    update((value) => ({
                      ...value,
                      drafts: {
                        ...value.drafts,
                        [stage]: {
                          ...initialAttempt(currentExercise),
                          assisted: true,
                        },
                      },
                    }))
                  }
                >
                  {
                    L(
                      "Réessayer l’exercice",
                      "Retry exercise",
                      "Reintentar ejercicio",
                    )[locale]
                  }
                </button>
              )}
            </div>
          }
          renderGame={({ game, questionKey, onComplete, onAudio }) => {
            const pool = unit.exercises.filter(
              (exercise) => exercise.kind === game,
            );
            const exercise =
              game === "picture"
                ? pictureListening("practice-picture", questionKey % 3)
                : game === "tone"
                  ? toneExercise("practice-tone", questionKey % 4)
                  : game === "match"
                    ? pictureMatching
                    : (pool[questionKey % pool.length] ?? practiceBuild);
            return (
              <PracticeGame
                key={`${game}-${questionKey}`}
                exercise={exercise}
                locale={locale}
                onComplete={onComplete}
                onAudio={onAudio}
              />
            );
          }}
        />
      )}
      <nav
        aria-label={
          L(
            "Navigation de la leçon",
            "Lesson navigation",
            "Navegación de la lección",
          )[locale]
        }
        className="z-40 shrink-0 border-t border-[#e4dbcb] bg-[#fffdf8] px-4 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
          <button
            type="button"
            className={control}
            disabled={!ready || step === 0}
            onClick={() => go(step - 1)}
            aria-label={L("Précédent", "Previous", "Anterior")[locale]}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1 px-4 text-center">
            <span className="text-xs font-semibold text-[#776a55]">{step + 1} / {stages.length}</span>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e4dbcb]" aria-hidden>
              <div className="h-full rounded-full bg-[#245a46]" style={{ width: `${(step + 1) / stages.length * 100}%` }} />
            </div>
          </div>
          <button
            type="button"
            className={control}
            disabled={!ready || step === stages.length - 1}
            onClick={() => go(step + 1)}
            aria-label={L("Suivant", "Next", "Siguiente")[locale]}
          >
            <ArrowRight size={20} />
          </button>
        </div>
      </nav>
      {scene && <MissionFilm scene={scene} locale={locale} onContinue={finishMission}/>}
    </div>
  );
}
