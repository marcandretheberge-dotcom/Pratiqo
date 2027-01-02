import {
  CANADIAN_PLACES,
  PROVINCE_LABELS_BY_LOCALE,
  normalizePlaceQuery,
  type CanadianPlace,
  type CanadianProvinceCode,
} from "@/lib/search/canadianPlaces";
import { getTeacherMapCoords } from "@/lib/teacherTeachingZones";
import type { Teacher } from "@/types";

const spellingKey = (value: string) => normalizePlaceQuery(value.replace(/\./g, " "));

/** Every spelling families can search with ("St-Bruno", "Montreal") → the places it can mean. */
const PLACES_BY_SPELLING = new Map<string, CanadianPlace[]>();
for (const place of CANADIAN_PLACES) {
  for (const key of new Set([place.name, ...(place.aliases ?? [])].map(spellingKey))) {
    PLACES_BY_SPELLING.set(key, [...(PLACES_BY_SPELLING.get(key) ?? []), place]);
  }
}

const PROVINCE_BY_LABEL = new Map<string, CanadianProvinceCode>();
for (const [code, labels] of Object.entries(PROVINCE_LABELS_BY_LOCALE)) {
  for (const label of [code, ...Object.values(labels)]) {
    PROVINCE_BY_LABEL.set(spellingKey(label), code as CanadianProvinceCode);
  }
}

/** "QC", "Québec" and "Quebec" all give "QC". Anything else gives null. */
function provinceCode(region: string | null | undefined): CanadianProvinceCode | null {
  return PROVINCE_BY_LABEL.get(spellingKey(region ?? "")) ?? null;
}

/**
 * The places a typed town can mean, largest first. A list of towns such as
 * "Beauceville, Ste-Marie, Rawdon" gives the first one we know.
 *
 * Several results mean the name is shared (Saint-Bruno is in Montérégie and in
 * Lac-Saint-Jean, 350 km apart): ask the teacher, never pick for them.
 */
export function matchTypedCity(text: string, region?: string | null): CanadianPlace[] {
  const parts = text.split(/[,;/&\n]| et | ou | and /i).map((part) => part.trim()).filter(Boolean);
  // "Québec" on its own is the city; after another town it is the province.
  const province = provinceCode(region) ?? parts.slice(1).map(provinceCode).find(Boolean) ?? null;
  const area = spellingKey(region ?? "");

  for (const part of parts) {
    const places = (PLACES_BY_SPELLING.get(spellingKey(part)) ?? [])
      .filter((place) => !province || place.provinceCode === province);
    if (places.length === 0) continue;
    const inArea = area ? places.filter((place) => spellingKey(place.region ?? "") === area) : [];
    return [...(inArea.length ? inArea : places)].sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  }
  return [];
}

/** Centre of a typed town, or null when we don't know it or its name is shared. */
export function cityCentre(city: string, region?: string | null): { lat: number; lng: number } | null {
  const [place, ...others] = matchTypedCity(city, region);
  return place && others.length === 0 ? { lat: place.lat, lng: place.lng } : null;
}

/** A teacher with a saved town but no map point is shown at the centre of that town. */
export function withCityCentre(teacher: Teacher): Teacher {
  if (!teacher.city || getTeacherMapCoords(teacher)) return teacher;
  if (teacher.countryCode && teacher.countryCode !== "CA") return teacher;
  const centre = cityCentre(teacher.city, teacher.region);
  return centre ? { ...teacher, location: { ...teacher.location, ...centre } } : teacher;
}
