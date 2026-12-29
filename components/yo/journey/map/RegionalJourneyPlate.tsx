import {useId} from "react";
import {LockKeyhole,Plane,Ship,TrainFront} from "lucide-react";
import type {YoLocale} from "@/lib/yo/types";
import shapes from "@/lib/yo/atlasShapes.json";
import {CityPrint} from "./CityPrint";
import type {RegionalPlate} from "./regionalJourneys";

const cityBank="M0 0H480V80Q416 149 435 230T408 368Q379 418 406 480T360 600H0Z";
// Inland cities have two banks. The street plan is an illustration, not a navigation map.
const canal="M0 0H392Q432 99 394 165T399 307Q434 362 392 444T377 600H0Z M416 0H480V600H405Q382 549 413 477T434 340Q391 252 421 184T416 0Z";
const island="M0 0H451Q464 92 401 183T411 330Q438 381 381 474T399 600H0Z M474 0H480V600H431Q405 536 443 467T449 331Q406 249 440 184T474 0Z";
const valley="M0 0H480V600H0Z";
const ports="M0 0H226Q244 91 209 164T184 302Q205 380 177 474T198 600H0Z M392 0H480V600H328Q300 501 331 402T310 260Q295 200 315 146T392 0Z";
const labels={fr:{journal:"Carnet de voyage",next:"Carte suivante",end:"Fin du trajet",card:"Carte"},en:{journal:"Travel journal",next:"Next map",end:"End of itinerary",card:"Map"},es:{journal:"Diario de viaje",next:"Siguiente mapa",end:"Fin del recorrido",card:"Mapa"}};
function Letter({x,y,children,large=false}:{x:number;y:number;children:string;large?:boolean}){
 return <text x={x} y={y} textAnchor="middle" fontFamily={large?"Georgia,serif":"system-ui,sans-serif"} fontSize={large?20:13} fontWeight={large?700:600} fill="#344f49" paintOrder="stroke" stroke="#fff5de" strokeWidth="4" strokeLinejoin="round">{children}</text>;
}
function Streets({x,y,s,plate}:{x:number;y:number;s:number;plate:RegionalPlate}){
 const {world,theme}=plate,east=world==="japanese"||world==="korean"||world==="mandarin";
 return <g transform={`translate(${x} ${y}) scale(${s})`} strokeWidth="1.15" strokeLinejoin="round" stroke="#847866">
  <path d="M-8 4l77 -14 18 11 -78 16Z" fill="#8c9c7e" opacity=".37" stroke="none"/>
  {[0,1,2].map(i=><g key={i} transform={`translate(${22*i} ${-4*i})`}>
    <path d="M0 2v-23l23 -5v24Z" fill={["#e6c8a5",world==="german"?"#c88770":"#dcaf92","#e7d6ae"][i]}/>
    <path d="M23 -2v-24l11 4v24Z" fill="#b4a28a"/>
    <path d={east?"M-5 -20q6 -4 10 -12l16 -4q8 7 18 12l-6 4 -10 -4 -24 7Z":world==="german"?"M-3 -21l13 -16 14 11 11 4 -12 3 -13 -12 -9 12Z":"M-2 -21l24 -7 15 5 -13 5 -21 3Z"} fill={theme.roof}/>
    {[5,13].map(n=><path key={n} d={`M${n} -16v5m0 3v5`} stroke="#647c78" strokeWidth="3"/>)}
    {world==="portuguese"&&<path d="M0 -11l22 -4m-18 1v4m5 -5v4m5 -5v4" stroke="#e8e0b8"/>}
  </g>)}
 </g>;
}
function Grove({x,y,color,scale=1}:{x:number;y:number;color:string;scale?:number}){return <g transform={`translate(${x} ${y}) scale(${scale})`}>
 <path d="M-22 5l43 -13 12 8 -42 12Z" fill="#b7ca9e"/>{[-12,0,14].map((n,i)=><g key={n} transform={`translate(${n} ${-i*3})`}>
   <path d="M1 5v-13" stroke="#796e58" strokeWidth="2"/><ellipse cy="-10" rx="7" ry="10" fill={color}/><ellipse cx="-3" cy="-12" rx="3" ry="6" fill="#eee6b6" opacity=".4"/>
 </g>)}</g>}

function CountryInset({plate}:{plate:RegionalPlate}){
 const geo=shapes[plate.country],at=(p:RegionalPlate["from"])=>[180+(p.lon-geo.cx)*geo.sx,110-(p.lat-geo.cy)*geo.sy];
 return <g transform="translate(22 126) rotate(-4)">
   <rect width="108" height="68" rx="2" fill="#b0a48d" transform="translate(2 3)"/>
   <rect width="108" height="68" rx="2" fill="#fff4d6" stroke="#a68e71" strokeDasharray="2 2"/>
   <svg x="4" y="4" width="100" height="60" viewBox="0 0 360 220"><rect width="360" height="220" fill="#bbd9d4"/><path d={geo.land} fill="#e7ddc1"/><path d={geo.subject} fill="#91ad93"/>
     <path d={`M${at(plate.from).join(" ")} L${at(plate.to).join(" ")}`} fill="none" stroke={plate.theme.ink} strokeWidth="4" strokeDasharray="4 3"/>
     {[plate.from,plate.to].map((pin,i)=><circle key={i} cx={at(pin)[0]} cy={at(pin)[1]} r="6" fill={plate.theme.ink} stroke="#fff5da" strokeWidth="3"/>)}
   </svg>
 </g>;
}
function RegionalDetail({plate}:{plate:RegionalPlate}){
 const middle=plate.chapter===1,world=plate.world;
 return <g transform={middle?"translate(228 449) rotate(-8)":"translate(52 365) rotate(-8)"} strokeLinejoin="round" strokeLinecap="round">
  {world==="english"?<g>
   <path d="M-54 9l107 -20 18 8 -112 22Z" fill="#a9b892"/>{[-28,0,26].map(n=><g key={n} transform={`translate(${n} ${-n/6})`}>
    <path d="M0 5v-26" stroke="#775641" strokeWidth="3"/><path d="M-2 -15l-12 -7 3 -2 -2 -8 6 4 3 -3 2 5 1 -11 3 4 4 -8 3 12 4 -1 -1 7 6 -4 -2 8 -9 6Z" fill={n===0?"#b57a4c":"#bc935b"}/></g>)}
   </g>:world==="french"?<g>
    <path d="M-45 5l82 -18 13 5 -79 22Z" fill="#92a898"/><path d="M-33 0l58 -12 12 4 -59 13Z" fill="#bd9e74"/>
    <path d="M-26 3v6m53 -18v6m-39 -4v-22m0 2 14 13 -14 4Z" stroke="#795d4a" strokeWidth="2" fill="#fff0cf"/></g>:
   world==="german"?<g stroke="#7e7868" strokeWidth="1.5">
    <path d="M-48 4l91 -16 12 8 -91 18Z" fill="#9eb39b"/>{[-27,0,26].map((n,i)=><g key={n} transform={`translate(${n} ${-n/5})`}><path d="M-5 2v-23h11V2Z" fill="#e0d1b6"/><path d="M0 -25a13 13 0 0 1 2 -1v-20l3 1 -1 19 14 8 -2 3 -14 -9 -10 15 -2 -2 9 -15Z" fill={i===1?"#e6d99f":"#f8ead3"} strokeWidth="1"/></g>)}
   </g>:world==="portuguese"?<g><path d="M-50 7q8 -19 17 -18 7 -1 12 6 7 3 14 -12 16 -26 24 -20 12 4 21 24l17 3 -3 7 -93 13Z" fill="#799581"/><path d="M-18 -4q15 -9 24 -26 11 -12 18 6l-8 -5 -15 17Z" fill="#b2b18b"/>
    <path d="M-20 13q-2 -14 4 -23m-4 6q-12 -2 -12 2 5 -9 13 -7 -4 -7 -9 -6 9 -4 13 5 7 -10 15 -7 -8 3 -11 10 8 -4 12 3 -7 -3 -13 0" fill="#4f8b74" stroke="#668674"/></g>:
   world==="japanese"?<g><path d="M-53 9q19 -9 23 -19l21 -26 8 4 11 -8 22 30 22 7 -9 6 -81 13Z" fill="#8d9e98"/><path d="M-22 -15l13 -21 8 4 11 -8 13 19 -14 -8 -5 6 -10 -3 -8 7Z" fill="#ede9d7"/>
    <path d="M-44 12q13 -15 27 -11t31 -2 38 -1" stroke="#81987d" strokeWidth="5" fill="none"/></g>:
   <g><path d="M-52 11q13 -17 32 -22t33 -12 41 -2v20L-43 17Z" fill="#a1b18a"/>
    <path d="M-50 9q20 -17 42 -19t49 -15m-83 41q20 -14 41 -15t44 -13m-70 28q28 -9 43 -9l30 -11" stroke="#dae1a9" strokeWidth="3" fill="none"/>
    <path d="M-18 -3v-26m-3 8 10 -8m-5 0v-8" stroke="#62846b" strokeWidth="2"/></g>}
 </g>;
}
// Keep water away from walking legs. Rail and air run through regional terrain, not city blocks.
function IntercityLandscape({plate}:{plate:RegionalPlate}){
 switch(plate.world){
  case "japanese":return <g>
   <path d="M-8 255q44 -24 89 -64l53 14 51 -44 32 9 37 -42 73 56 37 -15 60 37 -19 13 -89 -21 -82 -23 -66 46 -74 -5 -99 56Z" fill="#8aa69b"/>
   <path d="M183 160l33 13 38 -45 31 23 -28 -10 -16 15 -22 26Z" fill="#eee9d5"/>
   <path d="M154 600q7 -75 99 -108t126 -94 119 -56v258Z" fill="#b5c692"/>
   {[0,1,2,3,4,5,6].map(i=><path key={i} transform={`translate(${i*9} ${i*13})`} d="M162 588q21 -62 97 -88t114 -84 123 -57" fill="none" stroke={i%2?"#96ae83":"#e7dfab"} strokeWidth="5"/>)}</g>;
  case "korean":return <g>
   <path d="M0 191L76 119l53 27 61 -61 80 64 41 -36 82 50 46 -33 41 29v52l-115 -25 -93 15 -98 -48 -83 45 -91 17Z" fill="#8faea4"/>
   <path d="M206 602Q225 530 305 500T408 417T488 386" fill="none" stroke={plate.theme.water} strokeWidth="28"/>
   {[0,1,2,3,4].map(i=><Grove key={i} x={276+i*30} y={555-17*i} scale={.8} color={plate.theme.trees}/>)}
  </g>;
  case "mandarin":return <g>
   <path d="M0 169q91 -87 179 -46l87 -68 67 35 63 -50 106 95v52q-82 -21 -137 -12l-93 -25 -89 30 -96 -15L0 204Z" fill="#a7bba2"/>
   <path d="M291 601q-28 -46 44 -95t98 -73 63 -28" fill="none" stroke="#dbe3be" strokeWidth="34"/><path d="M291 601q-28 -46 44 -95t98 -73 63 -28" fill="none" stroke="#9dc8c3" strokeWidth="23"/>
   <path d="M314 525q17 -38 53 -31l3 8 -13 5q-11 -9 -20 9l-18 10Z" fill="#d5be9e" stroke="#877d6c" strokeWidth="2"/>
   <path d="M317 520q19 -31 47 -27" fill="none" stroke="#eee1c7" strokeWidth="4"/></g>;
  case "german":return <g>
   <path d="M0 150q70 -51 132 -35t122 -15 226 -27v72q-71 -19 -159 2t-179 9T0 191Z" fill="#8dab89"/>
   <path d="M269 601q-6 -60 46 -99t115 -63l53 -42" stroke="#aac7c0" strokeWidth="27" fill="none"/>
   {Array.from({length:19},(_,i)=>{const x=301+(i%5)*28+(i%2)*6,y=482+Math.floor(i/5)*25+(i%3)*8;return <path key={i} d={`M${x} ${y}l7 -19 3 8 4 -5 4 16 -6 2v5h-3v-5Z`} fill={i%3?"#80a184":"#67927b"}/>;})}</g>;
  case "english":return <g>
   <path d="M212 601q-14 -39 32 -45t55 -21q-8 -20 24 -20 33 4 53 -17 17 -19 43 -12t63 -40v154Z" fill="#a8cfd2" stroke="#e8e1bd" strokeWidth="8"/>
   <path d="M337 559q26 -19 42 -16t33 -13l20 4q-39 32 -94 31Z" fill="#96aa89"/>
   <path d="M296 578q46 4 69 -8m38 -40 42 -8m-49 49 44 -4" stroke="#8eb9bc" fill="none" strokeWidth="2"/>
   {[0,1,2,3,4].map(i=><Grove key={i} x={79+i*27} y={187-4*i} scale={.72} color={i%2?"#ad9465":"#799e81"}/>)}</g>;
  case "portuguese":return <g>
   <path d="M393 601q23 -49 4 -82t17 -82 16 -73 47 -68l10 -9v314Z" fill="#9eced0" stroke="#f4dfad" strokeWidth="10"/>
   <path d="M-12 208q31 -22 69 -70l24 -39 27 20 28 -12 17 -27 27 24 23 33 38 -3 26 27 -82 -7 -47 -17 -75 32Z" fill="#8aaa88"/>
   <path d="M-4 219q62 -24 92 -68 17 -22 39 -8l46 14 42 5 -74 3 -39 -8 -41 38Z" fill="#a5bb88"/>
   <path d="M441 504q8 -22 6 -32m8 -42 9 -24m-29 136 6 -17" fill="none" stroke="#e2f0d9" strokeWidth="3"/></g>;
  case "french":return <g fill="none">
   {[0,1,2,3].map(i=><path key={i} transform={`translate(${i*6} ${i*4})`} d="M341 495q-7 -38 30 -65t25 -61 31 -57l58 -17" stroke={i%2?"#aca98c":"#ddd3aa"} strokeWidth="3"/>)}
   <path d="M5 363q50 -44 85 -44t65 -13" stroke="#f6efd0" strokeWidth="5"/></g>;
 }
}
export function RegionalJourneyPlate({plate,count,locale,nextLocked}:{plate:RegionalPlate;count:number;locale:YoLocale;nextLocked:boolean}){
 const {world,chapter,theme,from,to}=plate,id=useId().replace(/[^a-zA-Z0-9_-]/g,""),l=labels[locale];
 const middle=chapter===1,ferry=middle&&theme.mode==="ferry";
 const inland=plate.a==="beijing"||plate.a==="saopaulo";
 const shore=["toronto","rio","salvador","busan"].includes(plate.a);
 const bank=ferry?ports:middle||inland?valley:shore?cityBank:world==="french"?island:canal;
 const river=!inland;
 const Vehicle=theme.mode==="rail"?TrainFront:theme.mode==="flight"?Plane:Ship;
 const field=world==="portuguese"?"#d0d9b2":world==="mandarin"?"#d2d6b7":"#dddcbc";
 const angles={english:-12,french:-25,german:14,portuguese:-20,japanese:24,korean:11,mandarin:3};
 return <svg className="yo-shared-scenery" data-regional-plate={chapter+1} data-scenery={world} role="img" aria-label={`${l.journal} · ${plate.title} · ${middle?from.landmark+" / ":""}${to.landmark}`} viewBox="0 0 480 600">
  <defs>
   <clipPath id={id+"bank"}><path d={bank}/></clipPath>
   <pattern id={id+"water"} width="34" height="15" patternUnits="userSpaceOnUse"><path d="M0 8q5 -3 10 0t10 0" fill="none" stroke="#679b9d" strokeWidth="1" opacity=".58"/></pattern>
   <pattern id={id+"blocks"} width={world==="mandarin"?42:59} height={world==="japanese"?32:45} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angles[world]})`}>
    <rect x="2" y="2" width={world==="mandarin"?37:53} height={world==="japanese"?27:39} rx="2" fill="#cabcaa" opacity=".48"/>
    <path d={world==="mandarin"?"M6 6h26v25H6zm6 6v13h14V12Z":"M7 7h12v12H7zm15 0h13v22H22zm-15 15h12v10H7Z"} fill="#f4e5c8" fillRule="evenodd"/>
   </pattern>
   <pattern id={id+"fields"} width="55" height="46" patternUnits="userSpaceOnUse" patternTransform="rotate(-23)"><path d="M1 3h48v36H1Z" fill="#becaa4"/>
    <path d="M4 9h42M4 16h42M4 23h42M4 30h42" stroke="#a4b99b" strokeWidth="1.5"/></pattern>
  </defs>
  <rect width="480" height="600" fill={river?theme.water:"#bbcca7"}/>{river&&<rect width="480" height="600" fill={`url(#${id}water)`}/>}
  <path data-bank d={bank} fill={middle?field:"#e9ddc4"} stroke="#e7e8ca" strokeWidth="12"/>
  <g clipPath={`url(#${id}bank)`}>
    <rect width="480" height="600" fill={`url(#${id+(middle?"fields":"blocks")})`}/>
    <path d={bank} stroke="#bccaa7" strokeWidth="18" fill="none"/>
    {middle?<><path d="M-20 274q95 -88 184 -65t177 -59 167 -19v-64q-96 -34 -179 32T113 140 -20 195Z" fill="#a2b99c"/>
       <path d="M-12 273q81 -65 152 -62t173 -42 176 -43" fill="none" stroke="#f5e8bd" strokeWidth="4"/></>:
      <><path d="M-16 241L453 95M-20 481l504 -130M78 -9l215 626" stroke="#f8efd2" strokeWidth="10" fill="none"/>
      <path d="M18 473l93 -30 34 18 -98 33Zm264 -251l68 -21 25 12 -69 21Z" fill="#b3c49d"/></>}
    {middle&&<IntercityLandscape plate={plate}/>}
    {(middle?[[23,264,.62],[345,117,.72],[30,426,.6],[329,369,.75]]:[[23,264,.62],[345,117,.72],[30,426,.6],[329,369,.75],[204,548,.73],[216,117,.48]]).map(([x,y,s])=><Streets key={x} x={x} y={y} s={s} plate={plate}/>)}
    {[[191,458],[290,546],[356,262],[161,217],[39,573]].map(([x,y])=><Grove key={x} x={x} y={y} color={theme.trees} scale={.82}/>)}
    <RegionalDetail plate={plate}/>
  </g>
  {middle?<><CityPrint city={plate.a} x={84} y={298} scale={.86}/><Letter x={79} y={326}>{from.name}</Letter>
     <CityPrint city={plate.b} x={371} y={344} scale={1.05}/><Letter x={371} y={373}>{to.name}</Letter>
     <CountryInset plate={plate}/><Vehicle x={226} y={260} width={28} height={28} stroke={theme.ink} fill="#fff0cb" strokeWidth={1.6}/>
     {ferry&&<text transform="translate(254 490) rotate(-79)" className="yo-water-label">Saint-Laurent</text>}</>:
   <><CityPrint city={plate.a} x={chapter===0?172:294} y={chapter===0?241:273} scale={1.15}/>
    <Letter x={chapter===0?170:293} y={chapter===0?264:297}>{from.landmark}</Letter>
    <CountryInset plate={plate}/></>}
  <g transform="translate(18 4)"><path d="M2 4h258l-9 24 9 25H2Z" fill="#756e56" opacity=".16" transform="translate(2 3)"/>
    <path d="M0 1h260l-8 25 8 26H0Z" fill="#fff5dc" stroke="#a09577"/><path d="M0 1h6v51H0Z" fill={theme.ink}/>
    <text x="15" y="18" fontSize="11" fill={theme.ink} fontWeight="700">{l.journal} · 0{chapter+1}/0{count}</text>
    <text x="14" y="42" fontFamily="Georgia,serif" fill="#314f47" fontWeight="700" fontSize={plate.title.length>17?19:23}>{plate.title}</text></g>
  <g transform="translate(446 44)" fill={theme.ink}><circle r="16" fill="#fff5df" stroke={theme.ink}/><path d="M1 -13l4 14 -5 -2 -4 2Z"/><path d="M-1 13l-3 -12 4 2 4 -2Z" opacity=".52"/><text y="-20" textAnchor="middle" fontSize="10">N</text></g>
  {chapter+1<count&&<g stroke={theme.ink}><path d={chapter===0?"M331 158q50 -33 42 -76t24 -90":"M353 202q40 -60 16 -99t28 -110"} strokeWidth="2" strokeDasharray="2 6" fill="none"/>
    <g transform="translate(-26 -62)">
    {plate.nextCity&&<g opacity={nextLocked?.55:.85}><CityPrint city={plate.nextCity} x={323} y={89} scale={.32} horizon/></g>}
    {nextLocked?<LockKeyhole x={343} y={75} size={14}/>:<Vehicle x={343} y={75} size={14}/>}
    <text x="315" y="108" fontSize="12" fontWeight="700" stroke="#fff7e4" strokeWidth="3" paintOrder="stroke" fill={theme.ink}>{l.card} {chapter+2} · {plate.next}</text></g></g>}
 </svg>;
}
