import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { YO_LANGUAGE_IDS, type YoLearningLanguage } from "@/lib/yo/config/languages";
import type { YoLocale, YoLocalizedString } from "@/lib/yo/types";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { DOMINICAN_MODULES, DOMINICAN_RD_COURSE_ID } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { montevideoStops } from "@/lib/yo/spanish/montevideoStops";
import { bridgeCourseIds } from "./bookingBridgeLanguage";
import type { LessonChoice, PracticeOffer } from "./practiceChoices";
import { MAX_SHARED_MODULES } from "./teacherBridgeBookingPersistence";
import { japaneseExercises, montevideoExercises, type ExercisePhrases } from "./teacherLessonExercises";
import { dominicanNotes, montevideoNotes, noteLines, type TeacherNote } from "./teacherLessonNotes";
import { summarizeSnapshotsForBridge, type ProgressSnapshotRow } from "./progressSnapshotPersistence";

/** What the lesson works on, as written in its course. Shared with a teacher after its title. */
type Unit = { id: string; title: YoLocalizedString; objectives?: readonly YoLocalizedString[]; goals?: readonly YoLocalizedString[] };
type Lesson = { title: YoLocalizedString; goals?: readonly YoLocalizedString[]; note?: TeacherNote; exercises?: ExercisePhrases };
type Lessons = Map<string, Lesson>;
type Snapshot = Pick<ProgressSnapshotRow, "course_id" | "module_id" | "module_title" | "last_activity_at" | "progress_state">;

const textCatalogs = {
  es: async () => (await import("@/lib/yo/spanish/courseData")).spanishCatalog,
  de: async () => (await import("@/lib/yo/german/courseData")).germanCatalog,
  it: async () => (await import("@/lib/yo/personalized/courseData")).personalizedItalianCatalog,
  en: async () => (await import("@/lib/yo/english/courseData")).englishCatalog,
  fr: async () => (await import("@/lib/yo/frenchQuebec/courseData")).frenchQuebecCatalog,
  pt: async () => (await import("@/lib/yo/portuguese/courseData")).portugueseCatalog,
};

/** Titles always come from authored content, including for older self-reports. */
async function catalogForBooking(language: YoLearningLanguage) {
  if (language === "ko") return new Map<string, Lessons>();
  let units: Unit[];
  if (language === "ja") {
    const { japaneseCourseUnits } = await import("@/lib/yo/japaneseCourse");
    const { resolveJapaneseCourseUnit } = await import("@/lib/yo/japaneseCourseRouting");
    units = [...japaneseCourseUnits, ...["bilan-initial", "bilan"].flatMap(slug => resolveJapaneseCourseUnit(slug) ?? [])];
  } else if (language === "zh") {
    const { mandarinUnits } = await import("@/lib/yo/mandarin/course");
    units = mandarinUnits;
  } else {
    const catalog: CourseCatalog = await textCatalogs[language]();
    units = [...catalog.units, ...(catalog.retainedUnits ?? [])];
  }
  const lessons = (list: readonly Unit[]): Lessons => new Map(list.map(unit => [unit.id, { title: unit.title, goals: unit.objectives ?? unit.goals }]));
  const standard = lessons(units);
  if (language === "ja") {
    const { japaneseCourseUnits } = await import("@/lib/yo/japaneseCourse");
    for (const unit of japaneseCourseUnits) standard.get(unit.id)!.exercises = japaneseExercises(unit);
  }
  const courses = new Map(bridgeCourseIds[language].map(course => [course, standard]));
  if (language === "es") {
    const travel: Lessons = new Map(Object.entries(DOMINICAN_MODULES).map(([id, meta]) => [id, { title: meta.titles, note: dominicanNotes[id] }]));
    const { dominicanRepublicA1 } = await import("@/lib/yo/dominicanRepublicA1");
    travel.set("module-1", { title: dominicanRepublicA1.module.heroTitle, note: dominicanNotes["module-1"] });
    courses.set(DOMINICAN_RD_COURSE_ID, travel);
    courses.set("yopratiqo:es:dr", travel);
    for (const [course, stops] of Object.entries(montevideoStops)) courses.set(course, new Map(stops.map(([id, title]) => [id, { title, note: montevideoNotes[id], exercises: montevideoExercises[course][id] }])));
  }
  if (language === "fr") {
    const { frQuebecWorkplaceSurvivalModule: unit } = await import("@/lib/yo/frQuebecWorkplaceSurvivalModule");
    const lesson: Lesson = {
      title: { fr: unit.titleFr, en: unit.titleEn, es: unit.titleEs },
      // Its last lesson prepares a first class with a teacher: it is not a skill.
      goals: unit.lessons.slice(0, -1).map(part => ({ fr: part.titleFr, en: part.titleEn, es: part.titleEs })),
    };
    courses.set("yopratiqo:fr:quebec", new Map([["module-1", lesson], [unit.id, lesson]]));
  }
  if (language === "it") {
    const { italianCourseCatalog } = await import("@/lib/yo/italian/course/courseData");
    courses.set("italian-course-a1", lessons(italianCourseCatalog.units));
  }
  return courses;
}

function authoredTitle(title: YoLocalizedString, proposed: string): string {
  return Object.values(title).includes(proposed) ? proposed : title.fr;
}

/**
 * One finished lesson as the learner reads it before agreeing, and as the teacher then
 * receives it: what it works on, then the details, one per line. Null when the lesson has
 * nothing a teacher could use, like a quiz about a city: it is then neither listed nor shared.
 */
function lessonForTeacher({ title, goals, note }: Lesson, locale: YoLocale): string | null {
  if (note) return noteLines(note, locale).join("\n");
  if (!goals?.length) return null;
  return [title, ...goals].map(text => text[locale] ?? text.fr).join("\n");
}

/** What the learner can ask to practise from one lesson: its key sentences, then every expression it made them find, right or wrong. */
const phrasesOf = ({ note, exercises }: Lesson) => [...new Set([...note?.phrases ?? [], ...Object.values(exercises ?? {})])];

/** Every lesson of a language that can be shared, by course and module. */
export async function lessonsForTeacher(language: YoLearningLanguage, locale: YoLocale) {
  return Array.from(await catalogForBooking(language), ([course, lessons]) =>
    Array.from(lessons, ([id, lesson]) => ({ course, id, text: lessonForTeacher(lesson, locale), phrases: phrasesOf(lesson), exercises: lesson.exercises ?? {} }))).flat();
}

/** Use the same authored current/legacy catalog for writes and teacher reads. */
export async function resolveSnapshotModuleTitle(courseId: string, moduleId: string, proposed: string): Promise<string | null> {
  const language = YO_LANGUAGE_IDS.find(id => bridgeCourseIds[id].includes(courseId));
  if (!language) return null;
  const title = (await catalogForBooking(language)).get(courseId)?.get(moduleId)?.title;
  return title ? authoredTitle(title, proposed).slice(0, 160) : null;
}

type StoredSnapshot = Omit<ProgressSnapshotRow, "skill_tags" | "difficulty_tags" | "score_band">;

/**
 * Query valid catalog pairs before applying per-course bounds. The unique
 * (user, course, module) key means no valid record is displaced by legacy
 * junk rows or a global 64-row limit. Do not return old unassessed score tags.
 */
export async function loadOwnerProgressSnapshots(db: SupabaseClient, userId: string): Promise<ProgressSnapshotRow[]> {
  const catalogs = await Promise.all(YO_LANGUAGE_IDS.map(catalogForBooking));
  const entries = catalogs.flatMap(catalog => Array.from(catalog));
  const groups = await Promise.all(entries.map(async ([course, modules]) => {
    if (!modules.size) return [];
    const { data, error } = await db.from("yopratiqo_progress_snapshots")
      .select("id,user_id,course_id,module_id,module_title,discipline,level_label,completed_at,last_activity_at,progress_state,companion_stage,summary_version,created_at,updated_at")
      .eq("user_id", userId).eq("course_id", course)
      .in("module_id", [...modules.keys()]).limit(modules.size);
    if (error) throw new Error("Progress lookup unavailable");
    return ((data ?? []) as StoredSnapshot[]).flatMap(row => {
      const title = modules.get(row.module_id)?.title;
      if (row.user_id !== userId || row.course_id !== course || !title) return [];
      const snapshot: ProgressSnapshotRow = {
        ...row,
        module_title: authoredTitle(title, row.module_title).slice(0, 160),
        discipline: row.discipline.slice(0, 64),
        level_label: row.level_label?.slice(0, 32) ?? null,
        companion_stage: row.companion_stage?.slice(0, 64) ?? null,
        summary_version: row.summary_version.slice(0, 64),
        skill_tags: [],
        difficulty_tags: ["not_enough_signal"],
        score_band: null,
      };
      return [snapshot];
    });
  }));
  return groups.flat().sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at) || a.course_id.localeCompare(b.course_id) || a.module_id.localeCompare(b.module_id));
}

/** Proof of what the learner had in front of them: the language, the lessons and every expression they could tick. */
export function modulePreviewRevision(language: YoLearningLanguage, modules: readonly string[], choices: readonly LessonChoice[] = []) {
  return createHash("sha256").update(JSON.stringify([language, [...modules].sort(), choices.flatMap(lesson => lesson.phrases).sort()])).digest("hex");
}

/**
 * What the learner finished in this language, written in the language they read Pratiqo in:
 * they agree to these exact words, and the teacher receives them. `choices`: the expressions of
 * the same lessons they can pick, the only text a learner can add to a summary.
 */
export async function loadBookingProgressSummary(db: SupabaseClient, userId: string, language: YoLearningLanguage, locale: YoLocale) {
  const catalog = await catalogForBooking(language);
  // Filter each course against its own module IDs before limiting or counting.
  // This also handles legacy rows whose stored title or assessment tags cannot be trusted.
  const rows = await Promise.all(Array.from(catalog, async ([course, modules]) => {
    const { data, error } = await db.from("yopratiqo_progress_snapshots")
      .select("course_id,module_id,module_title,last_activity_at,progress_state")
      .eq("user_id", userId).eq("course_id", course).in("progress_state", ["completed", "reviewed"])
      .in("module_id", [...modules.keys()]);
    if (error) throw new Error("Booking progress unavailable");
    return ((data ?? []) as Snapshot[]).flatMap(row => {
      const lesson = modules.get(row.module_id), text = lesson && lessonForTeacher(lesson, locale);
      if (!text || row.course_id !== course) return [];
      return [{ ...row, canonicalTitle: lesson.title.fr, module_title: text, phrases: phrasesOf(lesson), exercises: lesson.exercises ?? {} }];
    });
  }));
  const latest = rows.flat().sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at) || a.course_id.localeCompare(b.course_id));
  const seen = new Set<string>();
  const distinct = latest.filter(row => {
    if (seen.has(row.canonicalTitle)) return false;
    seen.add(row.canonicalTitle);
    return true;
  });
  // The latest ones when there are too many for one summary, then in course order:
  // neither the learner's list nor the teacher's says when each was done.
  const order = Array.from(catalog, ([course, modules]) => Array.from(modules.keys(), id => course + " " + id)).flat();
  const place = (row: Snapshot) => order.indexOf(row.course_id + " " + row.module_id);
  const shared = distinct.slice(0, MAX_SHARED_MODULES).sort((a, b) => place(a) - place(b));
  const summary = summarizeSnapshotsForBridge(shared, language);
  if (!summary) return null;
  // The same expression in two lessons is offered once.
  const offered = new Set<string>();
  const choices: LessonChoice[] = shared.map(row => ({
    title: row.module_title.split("\n")[0], exercises: row.exercises,
    phrases: row.phrases.filter(phrase => !offered.has(phrase) && offered.add(phrase)),
  }));
  const offer: PracticeOffer = { modules: summary.completedModules, choices, revision: modulePreviewRevision(language, summary.completedModules, choices) };
  return { summary, offer };
}
