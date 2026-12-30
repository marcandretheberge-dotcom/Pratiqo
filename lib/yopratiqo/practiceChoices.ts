import type { YoLocalizedString } from "@/lib/yo/types";

/** Enough to prepare a class, and short enough for the learner to read before sharing. */
export const MAX_PHRASES = 10;
export const MAX_PHRASE_LENGTH = 120;
/** Shown at first. The others are one tap away. */
export const FIRST_SUGGESTIONS = 3;

/** What a learner can want from a class. Only they can say it: nothing measures it, and nothing is ticked for them. */
export const GOALS = {
  understand_fast_speech: { fr: "Comprendre quand on me parle vite", en: "Understanding people who speak fast", es: "Entender cuando me hablan rápido" },
  speak_with_confidence: { fr: "Parler avec plus d’assurance", en: "Speaking with more confidence", es: "Hablar con más seguridad" },
  pronounce_better: { fr: "Mieux prononcer", en: "Improving my pronunciation", es: "Pronunciar mejor" },
  find_my_words: { fr: "Trouver mes mots plus facilement", en: "Finding my words more easily", es: "Encontrar las palabras más fácilmente" },
  build_sentences: { fr: "Mieux construire mes phrases", en: "Building better sentences", es: "Construir mejor mis frases" },
} as const satisfies Record<string, YoLocalizedString>;

export type Goal = keyof typeof GOALS;
export const GOAL_IDS = Object.keys(GOALS) as Goal[];
export const isGoal = (value: unknown): value is Goal => typeof value === "string" && Object.hasOwn(GOALS, value);

/** What a learner ticks for one booking. `lessons`: also show the finished lessons listed on the card. */
export type PracticeChoice = { goals: Goal[]; phrases: string[]; lessons: boolean };
export const NOTHING_CHOSEN: PracticeChoice = { goals: [], phrases: [], lessons: false };
export const isNothing = (choice: PracticeChoice) => !choice.goals.length && !choice.phrases.length && !choice.lessons;

/** One finished lesson to choose expressions from. `exercises` only serves to order suggestions on the device (deviceSuggestions.ts). */
export type LessonChoice = { title: string; phrases: string[]; exercises: Record<string, string> };
/** What the learner can choose from, and the proof that they saw this version of it. */
export type PracticeOffer = { modules: string[]; choices: LessonChoice[]; revision: string };
/** What the teacher receives: only what was ticked. */
export type SharedPractice = { goals: Goal[]; phrases: string[]; modules: string[] };

export const offeredPhrases = (choices: readonly Pick<LessonChoice, "phrases">[]) => new Set(choices.flatMap(lesson => lesson.phrases));

/** The exact content a choice shares. An expression that is no longer offered is left out before the learner reads the list. */
export function practiceToShare(choice: PracticeChoice, offer: Pick<PracticeOffer, "modules" | "choices">): SharedPractice {
  const offered = offeredPhrases(offer.choices);
  return { goals: choice.goals, phrases: choice.phrases.filter(phrase => offered.has(phrase)), modules: choice.lessons ? offer.modules : [] };
}

/** The boxes to show again when the learner changes what they already share. */
export const choiceOf = (shared: SharedPractice): PracticeChoice => ({ goals: shared.goals, phrases: shared.phrases, lessons: shared.modules.length > 0 });

export const samePractice = (a: SharedPractice, b: SharedPractice) =>
  (["goals", "phrases", "modules"] as const).every(key => JSON.stringify([...a[key]].sort()) === JSON.stringify([...b[key]].sort()));
