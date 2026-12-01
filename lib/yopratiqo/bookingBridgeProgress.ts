import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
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
      .eq("user_id", userId).eq("course_id", course).eq("progress_state", "completed")
      .in("module_id", [...modules.keys()]);
    if (error) throw new Error("Booking progress unavailable");
    return ((data ?? []) as Snapshot[]).flatMap(row => {
      const title = modules.get(row.module_id);
      if (!title || row.course_id !== course) return [];
      return [{ ...row, canonicalTitle: title.fr, module_title: Object.values(title).includes(row.module_title) ? row.module_title : title.fr }];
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
