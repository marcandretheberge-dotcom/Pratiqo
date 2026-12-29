import type { AdventureWorld } from "@/lib/yo/adventure";
import { atlasPlace, koreanCities, type AtlasCountry } from "@/lib/yo/travelAtlas";
import type { MapRoad, RoadSegment, TravelMode } from "./roadGeometry";

export type RegionalWorld = Exclude<AdventureWorld,"italian"|"spanish">;
type City = {name:string;lon:number;lat:number; landmark:string};
const city=(name:string,lon:number,lat:number,landmark:string):City=>({name,lon,lat,landmark});
const places={
  toronto:city("Toronto",-79.38,43.65,"CN Tower"), ottawa:city("Ottawa",-75.70,45.42,"Peace Tower"),
  montreal:city("Montréal",-73.57,45.50,"Marché Bonsecours"),levis:city("Lévis",-71.18,46.80,"Quai Paquet"),quebec:city("Québec",-71.21,46.81,"Château Frontenac"),
  berlin:city("Berlin",13.405,52.52,"Brandenburger Tor"),hamburg:city("Hamburg",9.99,53.55,"Speicherstadt"),
  saopaulo:city("São Paulo",-46.63,-23.55,"MASP"),rio:city("Rio de Janeiro",-43.17,-22.91,"Pão de Açúcar"),salvador:city("Salvador",-38.50,-12.97,"Elevador Lacerda"),
  tokyo:city("Tokyo",139.69,35.68,"Kaminarimon · 雷門"),kyoto:city("Kyoto",135.77,35.01,"Yasaka · 八坂の塔"),
  seoul:{...koreanCities.seoul,landmark:"N Seoul Tower"},busan:{...koreanCities.busan,landmark:"Gwangan Bridge"},
  beijing:city("Beijing",116.41,39.9,"Tiantan · 天坛"),shanghai:city("Shanghai",121.47,31.23,"Dongfang Mingzhu · 东方明珠"),
};
export type CityKey=keyof typeof places;
type Itinerary={first:CityKey;departure?:CityKey;last:CityKey;mode:"rail"|"ferry"|"flight";ink:string;roof:string;trees:string;water:string};
const worlds:Record<RegionalWorld,Itinerary>={
  english:{first:"toronto",last:"ottawa",mode:"rail",ink:"#3f6976",roof:"#b77458",trees:"#78947c",water:"#afd4d9"},
  french:{first:"montreal",departure:"levis",last:"quebec",mode:"ferry",ink:"#3b706b",roof:"#768e82",trees:"#9ea377",water:"#afd4cd"},
  german:{first:"berlin",last:"hamburg",mode:"rail",ink:"#6d574c",roof:"#a65443",trees:"#88a581",water:"#aecfc7"},
  portuguese:{first:"saopaulo",departure:"rio",last:"salvador",mode:"flight",ink:"#28716a",roof:"#cd835f",trees:"#80a87c",water:"#a9dace"},
  japanese:{first:"tokyo",last:"kyoto",mode:"rail",ink:"#814955",roof:"#626f72",trees:"#cf98a4",water:"#bfd5d7"},
  korean:{first:"seoul",last:"busan",mode:"rail",ink:"#345c7d",roof:"#536c79",trees:"#719c8d",water:"#a1cddb"},
  mandarin:{first:"beijing",last:"shanghai",mode:"rail",ink:"#8c4e3e",roof:"#788c79",trees:"#95ad82",water:"#abd0c6"},
};
const road=(...segments:RoadSegment[]):MapRoad=>({width:480,height:600,segments});
const urban=road([[116,497],[100,432],[196,439],[202,370]],[[202,370],[213,310],[271,328],[278,267]],[[278,267],[274,213],[335,220],[331,158]]);
const crossing=road([[110,504],[70,453],[133,450],[130,399]],[[130,399],[120,364],[160,345],[158,306]],[[158,306],[212,227],[281,232],[353,202]]);
const arrival=road([[332,506],[339,442],[238,455],[248,390]],[[248,390],[265,330],[129,338],[135,275]],[[135,275],[137,226],[207,219],[193,159]]);
const walking:readonly TravelMode[]=["walk","walk","walk"];
function make(world:RegionalWorld,intro:boolean){
 const w=worlds[world],country:AtlasCountry=atlasPlace(world).country;
 const first=world==="portuguese"&&!intro?"rio":w.first,depart=w.departure??first;
 return [0,1,2].map(chapter=>{
   const a=chapter===0?first:chapter===1?depart:w.last,b=chapter===1?w.last:a;
   const modes:readonly TravelMode[]=chapter===1?["walk","walk",w.mode]:walking;
   const nextCity=chapter===0?(depart===a?w.last:depart):chapter===1?w.last:undefined;
   return {world,chapter,country,theme:w,a,b,from:places[a],to:places[b],nextCity,next:nextCity?places[nextCity].name:undefined,
     title:chapter===1?(world==="korean"?"Seoul → Busan":places[a].name+" → "+places[b].name):places[a].name,road:[urban,crossing,arrival][chapter],
     modes} as const;
 });
}
const book=Object.fromEntries((Object.keys(worlds) as RegionalWorld[]).map(w=>[w,{intro:make(w,true),course:make(w,false)}])) as Record<RegionalWorld,{intro:ReturnType<typeof make>;course:ReturnType<typeof make>}>;
export function regionalPlate(world:AdventureWorld,chapter:number,intro:boolean){
 if(world==="italian"||world==="spanish")return;
 return book[world][intro?"intro":"course"][chapter];
}
export type RegionalPlate=NonNullable<ReturnType<typeof regionalPlate>>;
