import { useId } from "react";
import { LockKeyhole, Plane, Ship } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import shapes from "@/lib/yo/atlasShapes.json";
import { spanishJourneyPlates } from "./spanishJourneyPlates";

const ink="#34574f",cream="#fff6dc",water="#a8d4d2",shore="#bcaa82";
const palms=[[21,402],[43,420],[354,412],[368,421]] as const;
const t=(fr:string,en:string,es:string,locale:YoLocale)=>({fr,en,es})[locale];

function Palm({x,y}:{x:number;y:number}) {
  return <g transform={`translate(${x} ${y})`} fill="none" strokeLinecap="round">
    <ellipse cx="4" cy="2" rx="9" ry="3" fill="#647b593b"/><path d="M0 1q4 -9 1 -19" stroke="#896f4e" strokeWidth="3"/>
    <path d="M1 -17q-8 -8 -14 0 8 -3 14 0 -7 1 -9 9 7 -6 9 -9 3 -12 8 -12 -3 5 -8 12 10 -8 15 -2 -9 -1 -15 2 9 -1 10 8 -6 -6 -10 -8" fill="#548476" stroke="#517f6c" strokeWidth="1.4"/>
  </g>;
}
function Blocks({x,y,s=1,tint="#dba17c"}:{x:number;y:number;s?:number;tint?:string}){
  return <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinejoin="round" strokeWidth="1.2">
    <path d="M-5 6l64 -17 32 13 -60 20Z" fill="#7a8c6d" opacity=".23"/>
    {[[0,0,23,21],[25,-7,22,32],[48,-13,24,19]].map(([a,b,w,h],i)=><g key={a} transform={`translate(${a} ${b})`}>
      <path d={`M0 0V${-h}l${w} -6v${h}Z`} fill={i===1?"#eacc98":tint} stroke="#907d60"/>
      <path d={`M${w} -6v${-h}l12 5v${h}Z`} fill="#af9278" stroke="#907d60"/>
      <path d={`M0 ${-h}l${w} -6 12 5 -${w} 6Z`} fill={i===2?"#ba7966":"#f7dfb1"} stroke="#927b64"/>
      {[5,13].map(dx=><path key={dx} d={`M${dx} ${-h+5-dx/4}v5m0 4v4`} stroke="#557678" strokeWidth="3"/>)}
    </g>)}
  </g>;
}
function Salvo(){
  return <g transform="translate(183 238)" stroke="#836e59" strokeLinejoin="round" strokeWidth="1.5">
    <path d="M-51 5l71 -18 39 12 -68 22Z" fill="#64775b" opacity=".27" stroke="none"/>
    <path d="M-48 2v-34l57 -13v34Z" fill="#e7cb9d"/><path d="M9 -11v-34l38 13V1Z" fill="#b79778"/>
    <path d="M-51 -33l57 -13 44 13 -39 10Z" fill="#f4dcad"/>
    <path d="M-18 -33v-17l7 -2v-18l6 -3v-22l7 -4 8 4v24l6 3v20l6 3v17Z" fill="#e5c295"/>
    <path d="M2 -97l8 3v22l6 3v20l6 3v17l-11 -3 -3 -17 -4 -3v-18l-3 -3Z" fill="#be9879"/>
    <path d="M-6 -93q-2 -12 7 -16 9 3 9 14l-8 -3Z" fill="#718b85"/><path d="M1 -108v-8" fill="none"/>
    {[-41,-32,-23,-14,-5].map((x,i)=><path key={x} d={`M${x} ${-25-i*2}v7m0 5v7`} stroke="#786e62" strokeWidth="3"/>)}
    <path d="M-3 -85v11m5 -11v11m-9 8v11m7 -13v12m-11 12v9m8 -11v9 M20 -28v8m9 -4v7m9 -4v7" stroke="#7b7465" strokeWidth="2.6"/>
  </g>;
}
function Gate(){return <g transform="translate(64 363)" stroke="#8a765d" strokeWidth="1.4">
  <path d="M-29 0v-27h53V0H9v-11a10 10 0 0 0 -20 0V0Z" fill="#d9bf8c"/>
  <path d="M-33 -28h61v-6h-61zm4 -8 27 -10 28 10z" fill="#ecd7ac"/>
  <path d="M-22 -20v17m38 -17v17m-41 -18h9m27 0h9" stroke="#9d8866" strokeWidth="2.5"/>
</g>}
function Beacon({x,y}:{x:number;y:number}){return <g transform={`translate(${x} ${y})`} stroke="#58645a" strokeWidth="1.5">
  <ellipse cx="3" cy="2" rx="20" ry="5" fill="#91a38c" stroke="none"/>
  <path d="M-9 0l3 -38H6L9 0Z" fill="#fff2d6"/><path d="M-6 -38v-9H6v9zm-4 -10 10 -8 10 8Z" fill="#aa6254"/>
  <path d="M-10 -39h20m-11 -6v7m-2 12v5m3 8v5" stroke="#526f6a"/>
</g>}
function Dock({x,y,flip=false}:{x:number;y:number;flip?:boolean}){return <g transform={`translate(${x} ${y}) scale(${flip?-1:1} 1)`} stroke="#866c56">
  <path d="M-3 4l46 -10 6 5 -46 11Z" fill="#c1a27e"/><path d="M5 6v8m17 -13v8m18 -12v8" strokeWidth="2.5"/>
</g>}
function Boat({x,y}:{x:number;y:number}){return <g transform={`translate(${x} ${y}) rotate(-12)`}>
  <path d="M-29 4q8 4 17 2m-22 4q12 4 25 1" stroke="#eaf6e6" fill="none" strokeWidth="2"/>
  <path d="M-16 -1h34l-6 7H-9Z" fill="#376b73"/><path d="M-11 -2l3 -7h18l4 7Z" fill="#fff4d6"/><path d="M-5 -5H7" stroke="#a26349" strokeWidth="2.5"/>
</g>}
function Park({x,y}:{x:number;y:number}){return <g transform={`translate(${x} ${y})`}>
 <path d="M-32 6l52 -19 24 10L-9 17Z" fill="#b8c8a0"/><path d="M-24 7l50 -17m-38 4 23 10" stroke="#eddeb1" strokeWidth="3"/>
 {[-19,-6,20,30].map((a,i)=><g key={a} transform={`translate(${a} ${5-i*3})`}><path d="M0 1v-8" stroke="#807157" strokeWidth="2"/><ellipse cy="-8" rx="5" ry="7" fill={i%2?"#72977d":"#89a788"}/></g>)}
</g>}
function Placename({x,y,children,small=false}:{x:number;y:number;children:string;small?:boolean}){
 return <text x={x} y={y} textAnchor="middle" fill="#314f47" stroke={cream} strokeWidth={small?3:4} paintOrder="stroke" fontFamily={small?"system-ui,sans-serif":"Georgia,serif"} fontStyle={small?"normal":"italic"} fontWeight={small?600:700} fontSize={small?12:20}>{children}</text>;
}
// Explicit shorelines are also used to clip streets and buildings, so no city block floats in the estuary.
export const banks=[
  "M0 0H480V123C445 175 437 237 414 281S408 385 376 422 388 502 332 546 288 572 261 600H0Z",
  "M312 0H480V600H276Q337 520 315 450T324 331Q339 301 322 262T303 165Q332 94 312 0Z M0 0H43Q91 114 73 173T85 278Q100 316 115 348T109 444Q91 517 143 600H0Z",
  "M0 0H386Q393 110 406 196T415 318Q430 400 425 468L449 600H0Z",
];
const cityBlocks=[
 [[32,198,.76],[358,239,.58],[45,486,.52],[263,484,.75],[212,572,.65],[86,277,.62],[307,363,.49],[197,140,.46]],
 [[386,170,.63],[352,547,.70],[389,312,.52],[22,389,.62],[1,473,.60]],
 [[33,234,.68],[245,162,.67],[298,291,.7],[177,465,.6],[28,532,.75],[346,551,.52],[65,385,.57]],
];
function CitySheet({chapter,id}:{chapter:number;id:string}){
 const bank=banks[chapter];
 return <>
   <rect width="480" height="600" fill={water}/><rect width="480" height="600" fill={`url(#${id}waves)`}/>
   <path data-bank d={bank} fill="#e7d7b6" stroke="#e0e6c9" strokeWidth="14"/>
   <path d={bank} fill="#eadfc4" stroke={shore} strokeWidth="2"/>
   <g clipPath={`url(#${id}bank)`}>
    <rect width="480" height="600" fill={`url(#${id}blocks)`}/>
    <path d={bank} fill="none" stroke="#b4c59e" strokeWidth="23"/><path d={bank} fill="none" stroke="#f5e8c5" strokeWidth="10"/>
    <path d="M-40 248L490 88M-35 470L501 301M124 -50L340 660" stroke="#faf0d6" strokeWidth="9" fill="none"/>
    {chapter===0&&<><path d="M86 213l91 -35 77 27 -97 39Z" fill="#bdcda8" stroke="#e9dbb7" strokeWidth="4"/>
      <path d="M93 215l82 -29 64 20 -79 29Z" fill="none" stroke="#eee6c8" strokeWidth="3"/>
      <Park x={63} y={113}/><Park x={321} y={525}/><Park x={356} y={309}/></>}
    {chapter===2&&<><path d="M77 622L249 265 313 89" fill="none" stroke="#fcf0d1" strokeWidth="21"/>
      <path d="M77 622L249 265 313 89" fill="none" stroke="#b5c79e" strokeWidth="6" strokeDasharray="13 7"/>
      <Park x={310} y={126}/><Park x={204} y={544}/></>}
    {cityBlocks[chapter].map(([x,y,s],i)=><Blocks key={x} x={x} y={y} s={s} tint={["#d89c81","#d3b989","#c58772"][i%3]}/>)}
    <Park x={chapter===1?410:86} y={chapter===1?227:183}/><Park x={chapter===2?247:289} y={chapter===1?505:424}/>
   </g>
   {chapter===0?<><Salvo/><Placename small x={178} y={266}>Palacio Salvo</Placename><Gate/><Placename small x={68} y={386}>Ciudad Vieja</Placename>
     {palms.map(([x,y])=><Palm key={x} x={x} y={y}/>)}<Boat x={423} y={488}/>
     <text x="371" y="500" transform="rotate(-56 371 500)" className="yo-water-label">Rambla</text></>:
   chapter===1?<><Beacon x={405} y={276}/><Placename small x={394} y={299}>Colonia</Placename>
     <Dock x={336} y={281} flip/><Dock x={91} y={351}/><Boat x={231} y={317}/>
     <Placename small x={71} y={409}>Buenos Aires</Placename><Placename small x={405} y={538}>Montevideo</Placename>
     <text x="222" y="452" textAnchor="middle" className="yo-water-label" transform="rotate(-63 222 452)">Río de la Plata</text></>:
   <><g transform="translate(233 251)"><ellipse cy="2" rx="20" ry="4" fill="#b4ac8e"/><path d="M-7 1l3 -76 4 -10 4 10 4 76Z" fill="#faf1d5" stroke="#9c957e"/><path d="M0 -85l4 10 4 76H1Z" fill="#c2b899"/></g><Placename small x={234} y={276}>Obelisco</Placename>
     <g transform="translate(391 389)" stroke="#697f76" fill="none"><path d="M-21 4l53 -8M-2 1l-7 -29 25 26" strokeWidth="3"/><path d="M-8 -25L-18 2m12 -18 -6 17m10 -8 -3 8"/></g>
     <Placename small x={366} y={418}>Puerto Madero</Placename><Boat x={455} y={471}/></>}
 </>;
}

// Country insets are real Natural Earth outlines, not pretend islands on a common scale.
const regions=[
  {code:"ESP",town:"Madrid",x:348,y:158,lon:-3.70,lat:40.42},{code:"MEX",town:"Ciudad de México",x:92,y:293,lon:-99.13,lat:19.43},
  {code:"DOM",town:"Santo Domingo",x:349,y:379,lon:-69.93,lat:18.48},{code:"GTM",town:"Ciudad de Guatemala",x:155,y:507,lon:-90.51,lat:14.63},
  {code:"ECU",town:"Quito",x:123,y:186,lon:-78.47,lat:-.18},{code:"ARG",town:"Buenos Aires",x:341,y:500,lon:-58.38,lat:-34.60},
] as const;
function CityEngraving({code}:{code:typeof regions[number]["code"]}){
 const bands=[-17,-6,5,16];
 return <g fill="#dbb783" stroke="#736c59" strokeWidth="1.5" strokeLinejoin="round">
   {code==="ESP"?<><path d="M-28 2v-19h14v-7h28v7h14V2h-7v-8a4 4 0 0 0 -8 0v8H6V-9a6 6 0 0 0 -12 0V2h-7v-8a4 4 0 0 0 -8 0v8Z"/><path d="M-31 -18h17m28 0h17m-47 -7h32l-16 -7Z" fill="#ead6a1"/></>:
   code==="MEX"?<><path d="M-27 2v-12h13v-7h28v7h13V2Z" fill="#eee0ba"/><path d="M-13 -18q1 -14 13 -17 12 3 13 17Z" fill="#cf9447"/><path d="M-2 -34v-5h4v5m-10 14q1 -9 8 -13 6 6 8 13" fill="none"/>{bands.map(x=><path key={x} d={`M${x} -7v7`}/>)}</>:
   code==="DOM"?<><path d="M-25 2v-26l24 -4 25 4V2Z" fill="#dbc69c"/>{[-18,-9,0,9,18].map(x=><path key={x} d={`M${x-2} -2v-6a2.5 2.5 0 0 1 5 0v6zm0 -12v-5a2.5 2.5 0 0 1 5 0v5z`} fill="#846e54" stroke="none"/>)}</>:
   code==="ARG"?<path d="M-4 2l2 -33 2 -5 2 5 2 33Z" fill="#f3e8cc"/>:
   <><path d="M-24 2v-20h10v8l14 -8 14 8v-8h10V2Z" fill={code==="ECU"?"#b0b5a5":"#d2c59a"}/>
     {[-19,19].map(x=><path key={x} d={code==="ECU"?`M${x-5} -18l5 -19 5 19Z`:`M${x-5} -18v-5q5 -9 10 0v5Z`} fill="#779089"/>)}
     <path d="M-4 2v-6a4 4 0 0 1 8 0v6Z" fill="#827d68"/></>}
   <path d="M-30 3h60" stroke="#949781" strokeWidth="2"/>
 </g>;
}
function Flights({chapter,id}:{chapter:number;id:string}){
 const stops=chapter===3?regions.slice(0,4):regions.slice(4);
 return <><rect width="480" height="600" fill="#f0e4c9"/><rect width="480" height="600" fill={`url(#${id}grid)`}/>
   {stops.map(({code,town,x,y,lon,lat},i)=>{
     const geo=shapes[code],pinX=180+(lon-geo.cx)*geo.sx,pinY=110-(lat-geo.cy)*geo.sy;
     return <g key={code} transform={`translate(${x} ${y})`}>
     <g transform={`rotate(${i%2?4:-4})`}>
       <rect x="-71" y="-47" width="142" height="93" rx="3" fill="#928573" opacity=".22" transform="translate(3 4)"/>
       <rect x="-71" y="-47" width="142" height="93" rx="3" fill={cream} stroke="#b8a17f" strokeDasharray="2 2"/>
       <svg x="-65" y="-41" width="130" height="79" viewBox={`${pinX-180} ${pinY-110} 360 220`}>
         <rect x="-360" y="-220" width="1080" height="660" fill="#c5dfda"/><path d={geo.land} fill="#e5d9b8"/>
         <path d={geo.subject} fill={i%2?"#9bae85":"#77a795"} stroke="#fdf5d9" strokeWidth="3"/>
       </svg>
     </g>
     <g transform={`translate(${i%2?-53:53} 33) scale(.86)`}><CityEngraving code={code}/></g>
     <Placename small x={0} y={63}>{town}</Placename>
   </g>})}
   <g transform="translate(215 209) rotate(-22)"><Plane size={31} stroke="#577d80" fill="#fff4d8" strokeWidth={1.6}/></g>
 </>;
}
export function SpanishJourneyPlate({chapter,locale,nextLocked}:{chapter:number;locale:YoLocale;nextLocked:boolean}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,""),next=spanishJourneyPlates[chapter+1];
 const description=[
   t("Montevideo à pied : Ciudad Vieja, Palacio Salvo et la Rambla.","Montevideo on foot: Ciudad Vieja, Palacio Salvo and the Rambla.","Montevideo a pie: Ciudad Vieja, Palacio Salvo y la Rambla.",locale),
   t("Par la côte jusqu’à Colonia, puis en bateau vers Buenos Aires.","Along the coast to Colonia, then by ferry to Buenos Aires.","Por la costa hasta Colonia y luego en ferry a Buenos Aires.",locale),
   t("Buenos Aires à pied : Puerto Madero et l’Obelisco.","Buenos Aires on foot: Puerto Madero and the Obelisco.","Buenos Aires a pie: Puerto Madero y el Obelisco.",locale),
   t("Escales en avion : Madrid, Mexico, Saint-Domingue et Guatemala.","By air: Madrid, Mexico City, Santo Domingo and Guatemala City.","Escalas en avión: Madrid, Ciudad de México, Santo Domingo y Ciudad de Guatemala.",locale),
   t("De Quito à Buenos Aires en avion.","From Quito to Buenos Aires by air.","De Quito a Buenos Aires en avión.",locale),
 ][chapter];
 return <svg className="yo-shared-scenery" data-scenery="spanish" data-regional-plate={chapter+1} viewBox="0 0 480 600" role="img" aria-label={description}>
  <defs>
   <clipPath id={id+"bank"}><path d={banks[chapter]??""}/></clipPath>
   <pattern id={id+"waves"} width="39" height="17" patternUnits="userSpaceOnUse"><path d="M1 9q5 -3 10 0t10 0" fill="none" stroke="#6ea6ae" opacity=".55" strokeWidth="1.2"/></pattern>
   <pattern id={id+"blocks"} width="53" height="42" patternUnits="userSpaceOnUse" patternTransform="rotate(-17)"><rect x="3" y="3" width="46" height="34" rx="3" fill="#d8cbb2"/><path d="M7 7h17v10H7zm20 0h18v22H27zM7 20h13v11H7Z" fill="#e6d5b9"/><path d="M0 0h53v42" fill="none" stroke="#fff2d5" strokeWidth="4"/></pattern>
   <pattern id={id+"grid"} width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0v30" fill="none" stroke="#adab88" strokeDasharray="2 3" strokeWidth="1"/></pattern>
  </defs>
  {chapter<3?<CitySheet chapter={chapter} id={id}/>:<Flights chapter={chapter} id={id}/>}
  <g transform="translate(0 -21)">
  <path d="M14 77h218l11 -11 -9 -9 9 -9 -9 -9 9 -9H14Z" fill="#867d66" opacity=".18" transform="translate(1 3)"/>
  <path d="M14 77h218l11 -11 -9 -9 9 -9 -9 -9 9 -9H14Z" fill={cream} stroke="#a69a76"/>
  <text x="26" y="46" fontSize="9.5" fontWeight="700" fill="#496d60">{t("CARNET DE VOYAGE","TRAVEL JOURNAL","DIARIO DE VIAJE",locale)} · 0{chapter+1}/05</text>
  <text x="25" y="67" fontFamily="Georgia,serif" fontWeight="700" fontSize={chapter>=3?17:22} fill={ink}>{spanishJourneyPlates[chapter].title}</text>
  </g>
  <g transform="translate(443 41)" stroke={ink}>
    <circle r="16" fill={cream} strokeWidth="1.6"/><path d="M0 -13l4 13 -4 -2 -4 2Z" fill={ink}/><path d="M0 12l-4 -12 4 2 4 -2Z" fill="#b1c6af"/>
    <path d="M-13 0h5m16 0h5" strokeWidth="1"/><text y="-20" textAnchor="middle" stroke="none" fill={ink} fontSize="10" fontWeight="700">N</text>
  </g>
  {next&&<g fill={ink}>
     <path d={["M333 150Q377 120 367 76T387 -6","M101 351Q65 282 67 168T95 -6","M181 159Q245 117 286 111T387 -6","M155 507Q32 401 50 285T90 -6"][chapter]} fill="none" stroke="#648785" strokeWidth="2" strokeDasharray="2 6"/>
     <g transform="translate(278 26)" opacity={nextLocked?.47:.67} fill="#697e70">
       <path d="M0 6h5v-10h7v-5l4 -5 4 5v5h7v-8h6v8h6v10z"/>
       {nextLocked?<LockKeyhole x={43} y={-6} size={13}/>:chapter===0?<Ship x={43} y={-6} size={14}/>:<Plane x={43} y={-6} size={14}/>}
     </g>
     <text x="277" y="46" fontSize="11" fontWeight="700" stroke={cream} strokeWidth="3" paintOrder="stroke">{t("Carte","Map","Mapa",locale)} {chapter+2}/5 · {["Colonia","Buenos Aires","Madrid","Quito"][chapter]}</text>
  </g>}
 </svg>;
}
