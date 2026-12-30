import type { YoLocalizedString } from "../types";

/** The five stops of the audio notebook, in every language. */
export const NOTEBOOK_COURSE = "yopratiqo:es:montevideo-notebook";
/** The French voyage in public/voyages/montevideo: five days, then a stamp. */
export const VOYAGE_COURSE = "yopratiqo:es:montevideo-voyage";
export type MontevideoCourse = typeof NOTEBOOK_COURSE | typeof VOYAGE_COURSE;

const place = (name: string): YoLocalizedString => ({ fr: "Montevideo · " + name, en: "Montevideo · " + name, es: "Montevideo · " + name });
const day = (name: string): YoLocalizedString => ({ fr: "Voyage à Montevideo · " + name, en: "Montevideo voyage (in French) · " + name, es: "Viaje a Montevideo (en francés) · " + name });
/**
 * Names under which finished stops are saved in an account, in the order they are played.
 * They outlive any new version of the lessons: never rename, reuse or reorder one.
 */
export const montevideoStops: Record<MontevideoCourse, readonly (readonly [id: string, title: YoLocalizedString])[]> = {
  [NOTEBOOK_COURSE]: [["palacio-salvo", place("Palacio Salvo")], ["mercado-del-puerto", place("Mercado del Puerto")], ["ciudad-vieja", place("Ciudad Vieja")],
    ["teatro-solis", place("Teatro Solís")], ["feria-y-rambla", place("Feria y Rambla")]],
  [VOYAGE_COURSE]: [["week-1-day-1", day("Une porte, deux repères")], ["week-1-day-2", day("Le tableau et le tambour")], ["week-1-day-3", day("Tu habites où, toi ?")],
    ["week-1-day-4", day("Le bon parc")], ["week-1-day-5", day("Le groupe s’est séparé")], ["week-1-stamp", day("Défi culturel")]],
};

/** Finished modules under their place, for a list people read: « Montevideo », then its stops. Other titles stay whole. */
export function groupStops(titles: readonly string[]): { place: string; names: string[] }[] {
  const known = new Set(Object.values(montevideoStops).flatMap(stops => stops.flatMap(([, title]) => Object.values(title))));
  const groups = new Map<string, string[]>();
  for (const title of titles) {
    const place = known.has(title) ? title.slice(0, title.indexOf(" · ")) : "";
    groups.set(place, [...(groups.get(place) ?? []), place ? title.slice(place.length + 3) : title]);
  }
  return [...groups].map(([place, names]) => ({ place, names }));
}
