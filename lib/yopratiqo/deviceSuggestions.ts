/**
 * Expressions worth practising with a teacher, suggested on the learner's own device. Browser only.
 *
 * Lessons keep on the device which exercises were missed or found with a hint. That only decides the
 * order of the suggestions: it is never sent, written on the page or said to the teacher. A hint can be
 * curiosity and a mistake a slip of the finger, so the learner picks what represents them.
 */
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { MONTEVIDEO, OWNER_KEY, VOYAGE_SAVE, type Disk } from "@/lib/yo/learningOwner";
import { parseTapProgress, tapProgressKey } from "@/lib/yo/practice/tapProgress";
import { createReviewStore } from "@/lib/yo/review/store";
import { MAX_PHRASES, type LessonChoice } from "./practiceChoices";

type VoyageSave = { log?: Record<string, { missed?: unknown; help?: Record<string, unknown> } | undefined>; cards?: Record<string, { box?: number } | undefined> };

/** Latest lesson first. None when the lessons open on this device belong to someone else than `owner`. */
function hardOnes(language: YoLearningLanguage, owner: string, exercises: Readonly<Record<string, string>>, disk?: Disk): string[] {
  try {
    const store = disk ?? localStorage;
    if (!owner || store.getItem(OWNER_KEY) !== owner) return [];
    const voyage = JSON.parse(store.getItem(VOYAGE_SAVE) ?? "{}") as VoyageSave | null;
    const reviews = createReviewStore(() => store).read(language).records;
    const rounds = Object.keys(exercises).filter(id => id.startsWith("notebook:"));
    const hard = ([id, phrase]: [string, string]) => {
      const [kind, lesson, exercise] = id.split(":");
      if (kind === "notebook") {
        const size = rounds.filter(round => round.startsWith(`notebook:${lesson}:`)).length;
        return parseTapProgress(store.getItem(tapProgressKey(`${MONTEVIDEO.notebook}:${lesson}:practice`)), size).review.includes(Number(exercise));
      }
      if (kind === "voyage") {
        const day = voyage?.log?.["1-" + lesson];
        const difficult = Array.isArray(day?.missed) && day.missed.includes(Number(exercise)) || day?.help?.[exercise] === true;
        // Found again later without help, in the voyage's own review: no longer difficult.
        const learned = Object.entries(voyage?.cards ?? {}).some(([text, card]) => (card?.box ?? 0) > 0 && text.startsWith(phrase.replace("…", "")));
        return difficult && !learned;
      }
      // The other courses' review list: missed or helped the last time it was tried.
      return Object.hasOwn(reviews, id) && reviews[id].streak === 0;
    };
    return Object.entries(exercises).filter(hard).map(([, phrase]) => phrase).reverse();
  } catch {
    // An unreadable save says nothing about anyone's Spanish.
    return [];
  }
}

/** The most useful first, then one expression from each lesson in turn, so there is something to choose without any mistake. */
export function suggestPhrases(language: YoLearningLanguage, owner: string, lessons: readonly LessonChoice[], disk?: Disk): string[] {
  const latestFirst = [...lessons].reverse(), longest = Math.max(0, ...lessons.map(lesson => lesson.phrases.length));
  const others = Array.from({ length: longest }, (_, i) => latestFirst.flatMap(lesson => lesson.phrases[i] ?? [])).flat();
  const offered = new Set(others);
  return [...new Set([...hardOnes(language, owner, Object.assign({}, ...lessons.map(lesson => lesson.exercises)), disk), ...others])]
    .filter(phrase => offered.has(phrase)).slice(0, MAX_PHRASES);
}
