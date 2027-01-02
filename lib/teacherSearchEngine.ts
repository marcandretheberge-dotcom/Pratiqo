import type { Teacher } from "@/types";
import { haversineDistance } from "@/lib/geo";
import { getBestMatchingTeachingZone, getTeacherMapCoords } from "@/lib/teacherTeachingZones";
import { teacherMatchesExploreCategory, teacherMatchesExploreSearch } from "@/lib/teacherDisciplines";
import type { TeacherSearchCriteria, TeacherSearchFormat } from "@/lib/teacherSearchCriteria";
import { teacherStudentPrefScore } from "@/lib/studentLocationSearch";
import { teacherMatchesAvailabilityWindow } from "@/lib/slots";
import { compareTeacherBookability, compareTeachersBySearchQuality, computeTeacherSearchScore } from "@/lib/teachers/searchRanking";

function foldAscii(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function teacherAllowsFormat(teacher: Teacher, format: TeacherSearchFormat | null | undefined): boolean {
  const f = format ?? "no_preference";
  if (f === "no_preference") return true;
  if (f === "online") return teacher.teachingMode === "online" || teacher.teachingMode === "both" || teacher.teachingMode === "all";
  if (f === "hybrid") return teacher.teachingMode === "both" || teacher.teachingMode === "all";
  if (f === "at_home") return teacher.teachingMode === "home" || teacher.teachingMode === "all" || Boolean(teacher.homeLessonEnabled);
  // in_person
  return teacher.teachingMode === "person" || teacher.teachingMode === "home" || teacher.teachingMode === "both" || teacher.teachingMode === "all";
}

function teacherMatchesQuizCategory(teacher: Teacher, category: string | null | undefined): boolean {
  if (!category) return true;
  const c = foldAscii(category);
  const tc = foldAscii(String(teacher.category ?? ""));
  const td = foldAscii(String(teacher.discipline ?? ""));
  if (c === "music") return tc.includes("musique") || td.includes("piano") || td.includes("guit") || td.includes("viol");
  if (c === "languages") return tc.includes("lang") || td.includes("anglais") || td.includes("english") || td.includes("franc") || td.includes("espagn");
  if (c === "academic") return tc.includes("scol") || td.includes("math") || td.includes("science") || td.includes("chim") || td.includes("phys");
  return true;
}

function teacherMatchesSubject(teacher: Teacher, subject: string | null | undefined): boolean {
  const s = foldAscii(subject ?? "");
  if (!s) return true;
  if (foldAscii(teacher.name).includes(s)) return true;
  if (foldAscii(teacher.discipline).includes(s)) return true;
  for (const row of teacher.disciplineDisplay ?? []) {
    if (foldAscii(row.label).includes(s)) return true;
    if (row.specialite && foldAscii(row.specialite).includes(s)) return true;
    if (foldAscii(row.disciplineId).includes(s)) return true;
  }
  for (const ad of teacher.additionalDisciplines ?? []) {
    if (foldAscii(ad.disciplineId).includes(s)) return true;
    if (foldAscii(ad.specialite).includes(s)) return true;
  }
  return false;
}

const QUIZ_CATEGORY_SLUGS = new Set(["music", "languages", "academic"]);

function teacherMatchesLanguage(teacher: Teacher, language: string | null | undefined): boolean {
  const lang = foldAscii(language ?? "");
  if (!lang) return true;
  const langs = (teacher.languages ?? []).map((x) => foldAscii(String(x)));
  return langs.some((l) => l.includes(lang) || lang.includes(l));
}

function teacherMatchesLevel(teacher: Teacher, level: string | null | undefined): boolean {
  const lv = foldAscii(level ?? "");
  if (!lv) return true;
  const levels = (teacher.levels ?? []).map((x) => foldAscii(String(x)));
  return levels.some((l) => l.includes(lv) || lv.includes(l));
}


export type TeacherSearchRow = {
  teacher: Teacher;
  /** null when geo not available or teacher has no coords. */
  distanceKm: number | null;
  matchedTeachingZone?: Teacher["matchedTeachingZone"];
};

export function filterTeacherPool(teachers: Teacher[], criteria: TeacherSearchCriteria): Teacher[] {
  const q = (criteria.searchQuery ?? "").trim();
  const cat = criteria.category;

  return teachers.filter((t) => {
    if (criteria.verifiedOnly && !t.isVerified) return false;
    if (typeof criteria.minRating === "number" && Number.isFinite(criteria.minRating) && (t.rating ?? 0) < criteria.minRating) {
      return false;
    }
    if (typeof criteria.maxPrice === "number" && Number.isFinite(criteria.maxPrice) && (t.pricePerLesson ?? 0) > criteria.maxPrice) {
      return false;
    }
    if (!teacherAllowsFormat(t, criteria.format)) return false;

    if (cat && cat !== "All") {
      const catStr = String(cat);
      if (QUIZ_CATEGORY_SLUGS.has(catStr)) {
        if (!teacherMatchesQuizCategory(t, catStr)) return false;
      } else if (!teacherMatchesExploreCategory(t, catStr)) {
        return false;
      }
    }

    if (criteria.subject && !teacherMatchesSubject(t, criteria.subject)) return false;
    if (q && !teacherMatchesExploreSearch(t, q)) return false;
    if (criteria.language && !teacherMatchesLanguage(t, criteria.language)) return false;
    if (criteria.level && !teacherMatchesLevel(t, criteria.level)) return false;
    if (
      (criteria.availabilityDay || criteria.availabilityPeriod) &&
      !teacherMatchesAvailabilityWindow(t.availability, criteria.availabilityDay, criteria.availabilityPeriod)
    ) {
      return false;
    }
    // teacherPreference is intentionally not used for matching until profile fields exist.
    return true;
  });
}

export function buildTeacherSearchRows(
  teachers: Teacher[],
  opts: {
    geo: { lat: number; lng: number } | null;
    locationText?: { city?: string | null; region?: string | null } | null;
  },
): TeacherSearchRow[] {
  const { geo, locationText = null } = opts;
  return teachers.map((tt) => {
    const match = getBestMatchingTeachingZone(tt, { geo, locationText });
    // Teachers without a map point carry 0,0; getTeacherMapCoords returns null for them.
    const coords = getTeacherMapCoords(tt);
    const fallbackDistanceKm = geo && coords ? haversineDistance(geo.lat, geo.lng, coords.lat, coords.lng) : null;
    const distanceKm = match.distanceKm ?? fallbackDistanceKm;
    const teacher = match.zone ? { ...tt, matchedTeachingZone: match.zone, distance: distanceKm ?? tt.distance } : tt;
    return {
      teacher,
      distanceKm,
      matchedTeachingZone: match.zone,
    };
  });
}

export function applyRadiusFilter(
  rows: TeacherSearchRow[],
  radius: 5 | 10 | 25 | 50 | "all" | "online" | null | undefined,
): TeacherSearchRow[] {
  if (!radius || radius === "all") return rows;
  if (radius === "online") {
    return rows.filter((x) => x.teacher.teachingMode === "online" || x.teacher.teachingMode === "both" || x.teacher.teachingMode === "all");
  }
  return rows.filter((x) => x.distanceKm != null && x.distanceKm <= radius);
}

function isOnlineSearchFormat(
  format: TeacherSearchFormat | null | undefined,
  prefs?: { preferred_learning_format: string | null } | null,
): boolean {
  if (format === "online") return true;
  if (format && format !== "no_preference") return false;
  const pref = String(prefs?.preferred_learning_format ?? "")
    .trim()
    .toLowerCase();
  return pref === "online";
}

export function sortRows(
  rows: TeacherSearchRow[],
  opts: {
    sortMode: "relevance" | "nearest" | "trusted";
    searchQuery?: string | null;
    format?: TeacherSearchFormat | null;
    hasLocationContext?: boolean;
    studentPrefs?: {
      country_code: string | null;
      timezone: string | null;
      currency: string | null;
      city: string | null;
      region: string | null;
      preferred_learning_format: string | null;
    } | null;
    /** Test/override hook for founder ranking (defaults to isFounderTeacher). */
    isFounder?: (teacherId: string) => boolean;
  },
): TeacherSearchRow[] {
  const prefs = opts.studentPrefs ?? null;
  const mode = opts.sortMode;
  const onlineSearch = isOnlineSearchFormat(opts.format, prefs);
  const hasLocationContext =
    opts.hasLocationContext === true ||
    rows.some((r) => r.distanceKm != null) ||
    Boolean(String(prefs?.city ?? "").trim() || String(prefs?.region ?? "").trim());
  const scorePref = (t: Teacher) => teacherStudentPrefScore(t, prefs);

  const weightedCompare = (a: TeacherSearchRow, b: TeacherSearchRow) =>
    compareTeachersBySearchQuality(a.teacher, b.teacher, {
      searchQuery: opts.searchQuery,
      distanceKmA: a.distanceKm,
      distanceKmB: b.distanceKm,
      onlineSearch,
      hasLocationContext,
      isFounder: opts.isFounder,
    });

  const cmp = (a: TeacherSearchRow, b: TeacherSearchRow) => {
    const bookability = compareTeacherBookability(a.teacher, b.teacher);
    if (bookability !== 0) return bookability;
    if (mode === "nearest") {
      if (!onlineSearch && a.distanceKm !== b.distanceKm) {
        // Unknown distances stay after known ones.
        return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
      }
      // Distance ties (or missing): fall through to weighted trust/quality.
      const quality = weightedCompare(a, b);
      if (quality !== 0) return quality;
    }
    if (mode === "trusted") {
      const scoreA = computeTeacherSearchScore(a.teacher, {
        searchQuery: opts.searchQuery,
        distanceKm: a.distanceKm,
        onlineSearch,
        hasLocationContext,
        isFounder: opts.isFounder,
      });
      const scoreB = computeTeacherSearchScore(b.teacher, {
        searchQuery: opts.searchQuery,
        distanceKm: b.distanceKm,
        onlineSearch,
        hasLocationContext,
        isFounder: opts.isFounder,
      });
      if (scoreB.trustScore !== scoreA.trustScore) return scoreB.trustScore - scoreA.trustScore;
      if (scoreB.total !== scoreA.total) return scoreB.total - scoreA.total;
      return String(a.teacher.id).localeCompare(String(b.teacher.id));
    }
    // Relevance (default): full weighted score.
    if (mode === "relevance") {
      const quality = weightedCompare(a, b);
      if (quality !== 0) return quality;
    }
    const pd = scorePref(b.teacher) - scorePref(a.teacher);
    if (pd !== 0) return pd;
    return (b.teacher.rating ?? 0) - (a.teacher.rating ?? 0);
  };

  return [...rows].sort(cmp);
}
