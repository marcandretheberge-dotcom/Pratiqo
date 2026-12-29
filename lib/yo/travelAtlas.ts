import type { AdventureWorld } from "./adventure";
import type { YoLocalizedString } from "./types";
import type shapes from "./atlasShapes.json";
import { CITY_COORDINATES } from "./italian/travel/journey";
import { ITALIAN_WORLDS } from "./italian/worlds";

export type AtlasCountry = keyof typeof shapes;
export type AtlasPin = { name: string; lon: number; lat: number };
const pin = (name: string, lon: number, lat: number): AtlasPin => ({name, lon, lat});
const text = (fr:string,en:string,es:string):YoLocalizedString => ({fr,en,es});
export const atlasCountries: Record<AtlasCountry,YoLocalizedString> = {
  URY:text("Uruguay","Uruguay","Uruguay"), DEU:text("Allemagne","Germany","Alemania"),
  BRA:text("Brésil","Brazil","Brasil"), ITA:text("Italie","Italy","Italia"),
  JPN:text("Japon","Japan","Japón"), CHN:text("Chine","China","China"),
  KOR:text("Corée du Sud","South Korea","Corea del Sur"),
  CAN:text("Canada","Canada","Canadá"), ESP:text("Espagne","Spain","España"),
  MEX:text("Mexique","Mexico","México"), DOM:text("République dominicaine","Dominican Republic","República Dominicana"),
  GTM:text("Guatemala","Guatemala","Guatemala"), ECU:text("Équateur","Ecuador","Ecuador"),
  ARG:text("Argentine","Argentina","Argentina"),
};
// Natural Earth 1:10m populated places (ne_10m_populated_places_simple), rounded to 0.01°.
export const koreanCities = {
  seoul:pin("서울 · Seoul",127.00,37.57),
  busan:pin("부산 · Busan",129.01,35.10),
};
// City centres, not lesson coordinates. The Québec and Toronto insets show eastern Canada.
const gateways: Record<AdventureWorld,[AtlasCountry,AtlasPin]> = {
  spanish:["URY",pin("Montevideo",-56.16,-34.9)], french:["CAN",pin("Montréal",-73.57,45.5)],
  english:["CAN",pin("Toronto",-79.38,43.65)], german:["DEU",pin("Berlin",13.405,52.52)],
  portuguese:["BRA",pin("São Paulo",-46.63,-23.55)], mandarin:["CHN",pin("Beijing",116.41,39.9)],
  korean:["KOR",koreanCities.seoul],
  japanese:["JPN",pin("Tokyo",139.69,35.68)], italian:["ITA",pin("Bologna",...CITY_COORDINATES.u01)],
};
const italianCities: Record<string, AtlasPin> = Object.fromEntries(ITALIAN_WORLDS.flatMap(w=>
  w.cities.map(c=>[c.name,pin(c.name,...CITY_COORDINATES[c.unitId])])));
// These authored encounters name a country, not a city. Do not invent a capital as a mission.
const regional:Record<string,AtlasCountry> = {
  "es-region-spain-computer":"ESP","es-region-mexico-bus":"MEX","es-region-caribbean-bus":"DOM",
  "es-region-central-bus":"GTM","es-region-andes-baby":"ECU","es-region-rioplatense-bus":"ARG",
};
const culturePins: Partial<Record<AdventureWorld,Record<string, AtlasPin>>> = {
  portuguese: {u01:pin("Rio de Janeiro",-43.17,-22.91),u03:pin("Salvador",-38.50,-12.97),u06:pin("Brasília",-47.88,-15.79),u08:pin("Iguaçu",-54.44,-25.69)},
  german: {u01:gateways.german[1],u03:pin("Köln",6.96,50.94),u08:pin("Hamburg",9.99,53.55)},
};
export function atlasPlace(world:AdventureWorld, stop?:string, italianCity?:string, intro=true):{country:AtlasCountry;pin?:AtlasPin;kind:"arrival"|"city"|"region"|"country"|"culture"} {
  if(world==="spanish" && stop && Object.hasOwn(regional,stop)) return {country:regional[stop],kind:"region"};
  const [country,arrival]=gateways[world];
  if(world==="italian" && italianCity && Object.hasOwn(italianCities,italianCity)) return {country,pin:italianCities[italianCity],kind:"city"};
  if((intro || (world==="spanish" && stop==="u01")) && !italianCity) return {country,pin:arrival,kind:"arrival"};
  const stops=culturePins[world];
  if(stops && stop && Object.hasOwn(stops,stop)) return {country,pin:stops[stop],kind:"culture"};
  return {country,kind:"country"};
}
