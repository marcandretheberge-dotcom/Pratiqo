import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { YO_LANGUAGE_IDS, type YoLearningLanguage } from "@/lib/yo/config/languages";
import type { YoLocalizedString } from "@/lib/yo/types";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { DOMINICAN_MODULES, DOMINICAN_RD_COURSE_ID } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { bridgeCourseIds } from "./bookingBridgeLanguage";
import { summarizeSnapshotsForBridge, type ProgressSnapshotRow } from "./progressSnapshotPersistence";

type Unit = { id: string; title: YoLocalizedString };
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
  if (language === "ko") return new Map<string, Map<string, YoLocalizedString>>();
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
  const standard = new Map(units.map(unit => [unit.id, unit.title]));
  const courses = new Map(bridgeCourseIds[language].map(course => [course, standard]));
  if (language === "es") {
    const travel = new Map<string, YoLocalizedString>(Object.entries(DOMINICAN_MODULES).map(([id, meta]) => [id, meta.titles]));
    const { dominicanRepublicA1 } = await import("@/lib/yo/dominicanRepublicA1");
    travel.set("module-1", dominicanRepublicA1.module.heroTitle);
    courses.set(DOMINICAN_RD_COURSE_ID, travel);
    courses.set("yopratiqo:es:dr", travel);
  }
  if (language === "fr") {
    const { frQuebecWorkplaceSurvivalModule: unit } = await import("@/lib/yo/frQuebecWorkplaceSurvivalModule");
    const title = { fr: unit.titleFr, en: unit.titleEn, es: unit.titleEs };
    courses.set("yopratiqo:fr:quebec", new Map([["module-1", title], [unit.id, title]]));
  }
  if (language === "it") {
    const { italianCourseCatalog } = await import("@/lib/yo/italian/course/courseData");
    courses.set("italian-course-a1", new Map(italianCourseCatalog.units.map(unit => [unit.id, unit.title])));
  }
  return courses;
}

function authoredTitle(title: YoLocalizedString, proposed: string): string {
  return Object.values(title).includes(proposed) ? proposed : title.fr;
}

/** Use the same authored current/legacy catalog for writes and teacher reads. */
export async function resolveSnapshotModuleTitle(courseId: string, moduleId: string, proposed: string): Promise<string | null> {
  const language = YO_LANGUAGE_IDS.find(id => bridgeCourseIds[id].includes(courseId));
  if (!language) return null;
  const title = (await catalogForBooking(language)).get(courseId)?.get(moduleId);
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
      const title = modules.get(row.module_id);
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

export function modulePreviewRevision(language: YoLearningLanguage, modules: readonly string[]) {
  return createHash("sha256").update(JSON.stringify([language, [...modules].sort()])).digest("hex");
}

export async function loadBookingProgressSummary(db: SupabaseClient, userId: string, language: YoLearningLanguage) {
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
      const title = modules.get(row.module_id);
      if (!title || row.course_id !== course) return [];
      return [{ ...row, canonicalTitle: title.fr, module_title: authoredTitle(title, row.module_title) }];
    });
  }));
  const latest = rows.flat().sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at) || a.course_id.localeCompare(b.course_id));
  const seen = new Set<string>();
  const distinct = latest.filter(row => {
    if (seen.has(row.canonicalTitle)) return false;
    seen.add(row.canonicalTitle);
    return true;
  });
  return summarizeSnapshotsForBridge(distinct, language);
}

export type BookedObjective = { courseId: string; moduleId: string; title: string };

/**
 * Authored objectives a tutor may tag after a lesson: every module of the
 * booked language's current and legacy catalogs, each title listed once.
 * Titles always come from authored content, never from the request.
 */
export async function listBookedObjectives(language: YoLearningLanguage): Promise<BookedObjective[]> {
  const seen = new Set<string>();
  const out: BookedObjective[] = [];
  for (const [courseId, modules] of await catalogForBooking(language)) {
    for (const [moduleId, title] of modules) {
      if (seen.has(title.fr)) continue;
      seen.add(title.fr);
      out.push({ courseId, moduleId, title: title.fr.slice(0, 160) });
    }
  }
  return out;
}

/** Resolve one (course, module) pair against the booked language only. */
export async function resolveBookedObjective(language: YoLearningLanguage, courseId: string, moduleId: string): Promise<BookedObjective | null> {
  const title = (await catalogForBooking(language)).get(courseId)?.get(moduleId);
  return title ? { courseId, moduleId, title: title.fr.slice(0, 160) } : null;
}
