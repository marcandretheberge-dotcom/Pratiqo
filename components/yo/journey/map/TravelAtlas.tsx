import { useId } from "react";
import { ChevronDown, Compass } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import type { AdventureWorld } from "@/lib/yo/adventure";
import { atlasPlace, atlasCountries, type AtlasCountry, type AtlasPin } from "@/lib/yo/travelAtlas";
import shapes from "@/lib/yo/atlasShapes.json";
import type { CoursePhoto } from "@/lib/yo/italian/course/courseTypes";
import { CourseCulturePhoto } from "../../italian/course/CourseCulturePhoto";

const ink:Record<AdventureWorld,string>={italian:"#a54a37",spanish:"#176a75",english:"#406777",french:"#3b6a59",german:"#596a3f",japanese:"#ad505d",korean:"#345c7d",mandarin:"#9d4b35",portuguese:"#277758"};
/** Static chart: no tiles, GPS, keys or network requests on a downloaded course. */
function Chart({country,pin,world,small=false}:{country:AtlasCountry;pin?:AtlasPin;world:AdventureWorld;small?:boolean}){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,""),geo=shapes[country];
  const x=pin?180+(pin.lon-geo.cx)*geo.sx:0,y=pin?110-(pin.lat-geo.cy)*geo.sy:0;
  return <svg viewBox="0 0 360 220" width={360} height={220} aria-hidden="true" focusable="false" className={small?"yo-chart-mini":"yo-chart-large"}>
    <defs>
      <pattern id={id+"water"} width="16" height="9" patternUnits="userSpaceOnUse"><path d="M0 5q4 -2 8 0t8 0" fill="none" stroke="#5f9daf" strokeWidth=".6"/></pattern>
      <pattern id={id+"grid"} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" stroke="#294f50" opacity=".22" strokeDasharray="1 3" fill="none"/></pattern>
    </defs>
    <rect width="360" height="220" fill="#b4d8dc"/><rect width="360" height="220" fill={`url(#${id}water)`}/>
    <path d={geo.land} fill="#e0ddc7" stroke="#a5a792" strokeWidth=".8"/>
    <path d={geo.subject} fill={ink[world]} stroke="#fff9df" strokeWidth={small?3:1.6} strokeLinejoin="round"/>
    <rect width="360" height="220" fill={`url(#${id}grid)`}/>
    {pin&&<g transform={`translate(${x} ${y})`}><circle r={small?10:5.5} fill="#fff5d4" stroke="#203c3c" strokeWidth={2}/><circle r={small?4:2} fill="#bf4f2f"/></g>}
    {pin&&!small&&<text x={x+(x>180?-10:10)} y={y-8} textAnchor={x>180?"end":"start"} fill="#183c3b" stroke="#fff8e2" strokeWidth="3.5" paintOrder="stroke" fontFamily="system-ui,sans-serif" fontWeight="700" fontSize="13">{pin.name}</text>}
    {!small&&<g transform="translate(330 30)" fill="#284945"><circle r="16" fill="#fff9e7" stroke="#657d75"/><path d="M0 -12L4 6 0 3 -4 6Z"/><path d="M0 11L-3 4 0 6 3 4Z" fill="#92a59b"/></g>}
  </svg>;
}
const labels={
  fr:{atlas:"Atlas de Yoppo",arrival:"Ville de départ",city:"Ville",region:"Rencontre régionale",country:"Repère géographique",culture:"Escale culturelle",east:"Est du Canada",itinerary:"Itinéraire illustré"},
  en:{atlas:"Yoppo’s atlas",arrival:"Starting city",city:"City",region:"Regional encounter",country:"On the map",culture:"Cultural stop",east:"Eastern Canada",itinerary:"Illustrated itinerary"},
  es:{atlas:"Atlas de Yoppo",arrival:"Ciudad de partida",city:"Ciudad",region:"Encuentro regional",country:"En el mapa",culture:"Parada cultural",east:"Este de Canadá",itinerary:"Itinerario ilustrado"},
};
const styles=`
.yo-travel-atlas{color:#223d3d;font-family:inherit;text-align:left;margin:6px 0 10px;background:#f8faf4;border:1px solid #b2c5b9;border-radius:6px;overflow:hidden;position:relative;z-index:1}
.yo-travel-atlas summary{display:flex;align-items:center;gap:12px;cursor:pointer;list-style:none;min-height:52px;padding-right:12px}
.yo-travel-atlas summary::-webkit-details-marker{display:none}.yo-travel-atlas summary:focus-visible{outline:3px solid #087364;outline-offset:-3px}
.yo-chart-mini{height:52px;width:86px;flex:none;display:block;background:#b4d8dc}
.yo-travel-atlas summary span{min-width:0;flex:1;font-size:14px;font-weight:700;line-height:1.2}
.yo-travel-atlas[data-atlas-country="KOR"] summary span{word-break:keep-all;text-wrap:balance}
.yo-travel-atlas summary small{display:block;font-size:11px;font-weight:500;margin-bottom:3px;color:#49625c}
.yo-travel-atlas summary>svg:last-child{flex:none}.yo-travel-atlas[open] summary>svg:last-child{transform:rotate(180deg)}
.yo-travel-atlas>figure{margin:0;border-top:1px solid #b2c5b9}.yo-chart-large{width:100%;height:auto;display:block;background:#b4d8dc}
.yo-travel-atlas>figure>figcaption{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:8px 12px;font-size:12px;font-weight:600}.yo-travel-atlas figcaption small{margin-left:auto;font-size:10px;font-weight:400}.yo-atlas-postcard{padding:8px 12px 12px}
`;
export function TravelAtlas({world,locale,stop,italianCity,intro,photo,itinerary,initiallyOpen}:{world:AdventureWorld;locale:YoLocale;stop?:string;italianCity?:string;initiallyOpen?:boolean;intro?:boolean;photo?:CoursePhoto;itinerary?:{country:AtlasCountry;pin:AtlasPin}}){
  const {country,pin,kind}=itinerary?{...itinerary,kind:"itinerary" as const}:atlasPlace(world,stop,italianCity,intro),c=labels[locale];
  const name=country==="CAN"?c.east:atlasCountries[country][locale];
  return <details open={initiallyOpen} className="yo-travel-atlas" data-atlas-country={country}>
    <summary><Chart world={world} country={country} pin={pin} small/><span><small>{c.atlas}</small>{name}{pin?" · "+pin.name:""}</span><ChevronDown size={18} aria-hidden/></summary>
    <figure><Chart world={world} country={country} pin={pin}/><figcaption><Compass size={15} aria-hidden/>{c[kind]} · {pin?.name ?? name}<small>Natural Earth</small></figcaption></figure>
    {photo && <div className="yo-atlas-postcard"><CourseCulturePhoto compact photo={photo} locale={locale}/></div>}
    <style>{styles}</style>
  </details>;
}
