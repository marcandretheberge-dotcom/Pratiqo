import { YO_LANGUAGE_IDS, type YoLearningLanguage } from "@/lib/yo/config/languages";
import type { YoLocalizedString } from "@/lib/yo/types";
import type { CourseCatalog } from "@/lib/yo/italian/course/courseTypes";
import { DOMINICAN_MODULES, DOMINICAN_RD_COURSE_ID, LEGACY_DOMINICAN_RD_COURSE_ID } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { bridgeCourseIds } from "./bookingBridgeLanguage";

type Unit = { id: string; title: YoLocalizedString };

const textCatalogs = {
  es: async () => (await import("@/lib/yo/spanish/courseData")).spanishCatalog,
  de: async () => (await import("@/lib/yo/german/courseData")).germanCatalog,
  it: async () => (await import("@/lib/yo/personalized/courseData")).personalizedItalianCatalog,
  en: async () => (await import("@/lib/yo/english/courseData")).englishCatalog,
  fr: async () => (await import("@/lib/yo/frenchQuebec/courseData")).frenchQuebecCatalog,
  pt: async () => (await import("@/lib/yo/portuguese/courseData")).portugueseCatalog,
};

/** Titles always come from authored content, including for older self-reports. */
export async function progressCatalog(language: YoLearningLanguage) {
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
    courses.set(LEGACY_DOMINICAN_RD_COURSE_ID, travel);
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

export async function authoredProgressTitle(courseId: string, moduleId: string, suppliedTitle: string) {
  const language = YO_LANGUAGE_IDS.find(id => bridgeCourseIds[id].includes(courseId));
  if (!language) return null;
  const title = (await progressCatalog(language)).get(courseId)?.get(moduleId);
  if (!title) return null;
  return Object.values(title).includes(suppliedTitle) ? suppliedTitle : title.fr;
}

/** The unique user/course/module key bounds the result to one row per authored
 * pair. Filter before ordering so older valid rows remain visible. */
export async function catalogProgressFilter() {
  const catalogs = await Promise.all(YO_LANGUAGE_IDS.map(progressCatalog));
  // PostgREST reserves punctuation such as the colons in legacy course IDs.
  const quote = (id: string) => JSON.stringify(id);
  return catalogs.flatMap(catalog => Array.from(catalog, ([course, modules]) =>
    `and(course_id.eq.${quote(course)},module_id.in.(${Array.from(modules.keys(), quote).join(",")}))`
  )).join(",");
}
