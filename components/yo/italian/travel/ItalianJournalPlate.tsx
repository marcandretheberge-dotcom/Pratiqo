import { useId } from "react";
import type { YoLocale } from "@/lib/yo/types";

const cities = ["Bologna", "Firenze", "Roma"];
const landmarks = ["Le Due Torri", "Santa Maria del Fiore", "Colosseo"];

/** A notebook illustration for each chapter; route geometry lives in the navigator. */
export function ItalianJournalPlate({ chapter, locale }: { chapter: number; locale: YoLocale }) {
  const id = useId().replace(/:/g, "");
  return <g>
    <defs>
      <pattern id={id+"blocks"} width="78" height="62" patternUnits="userSpaceOnUse" patternTransform="rotate(-19)">
        <rect width="78" height="62" fill="#fbefd2"/><rect x="4" y="4" width="68" height="51" rx="2" fill="#d4c5a6"/>
        <path d="M8 8h28v17H8zm32 0h27v20H40zM8 30h21v20H8zm25 2h34v18H33z" fill="#e5d8ba"/>
      </pattern>
      <pattern id={id+"villas"} width="156" height="117" patternUnits="userSpaceOnUse">
        <g transform="translate(27 62)" stroke="#796a51" strokeWidth="1.3">
          <path d="m0 0 15 -5 14 5v12l-15 5 -14 -5Z" fill="#eed1a0"/><path d="m-2 0 6 -8 14 -4 13 10 -17 5Z" fill="#bd795e"/>
          <path d="M5 5v4m5 -3v4m11 -8v4" stroke="#536b60"/>
        </g>
        <path d="m85 80 28 -8 12 6 -28 8Z" fill="#a9bc93"/>
        {[93,104,114].map((x,i)=><g key={x} transform={`translate(${x} ${78-i*2})`}><path d="M0 2v-10" stroke="#735e46"/><ellipse cy="-9" rx="3.4" ry="9" fill="#789781"/></g>)}
      </pattern>
    </defs>
    <rect width="480" height="600" fill={`url(#${id}blocks)`}/>
    <path d="M-15 410Q120 450 200 380T500 322" stroke="#efdfbd" strokeWidth="30" fill="none"/>
    <path d="M-15 410Q120 450 200 380T500 322" stroke="#a5ceca" strokeWidth="20" fill="none"/>
    <rect width="480" height="600" fill={`url(#${id}villas)`}/>
    <g transform="translate(52 255)" stroke="#82674e" strokeWidth="2" fill="#d7b68b">
      {chapter===0 ? <><path d="M0 0v-55h12V0Zm19 0 3 -86h10L31 0Z"/><path d="M-2 -55v-5h16v5zm22 -31v-6h16v6Z" fill="#ab7859"/></> :
       chapter===1 ? <><path d="M-8 0v-22h65V0Zm12 -22q3 -25 20 -38 18 12 22 38Z" /><path d="M4 -22q4 -27 20 -38 16 11 22 38Z" fill="#b97355"/><path d="M24 -60v-8"/></> :
       <><path d="M-12 -30q32 -15 68 -3v33q-38 11 -68 -1Z"/>{[0,13,26,39].map(x=><path key={x} d={`M${x} -6v-11q4 -9 8 -2v12Z`} fill="#89745e"/>)}</>}
      <text y="18" x="12" textAnchor="middle" stroke="#fff5dc" strokeWidth="4" paintOrder="stroke" fill="#36584c" fontSize="12" fontWeight="700">{landmarks[chapter]}</text>
    </g>
    <path d="M12 18h197l-11 14 11 12 -11 12 11 12H12Z" fill="#fff5d9" stroke="#ad9a72"/>
    <text x="23" y="35" fill="#42675a" fontSize="10" fontWeight="700">{{fr:"CARNET DE VOYAGE",en:"TRAVEL JOURNAL",es:"DIARIO DE VIAJE"}[locale]} · 0{chapter+1}/03</text>
    <text x="23" y="59" fill="#34594e" fontFamily="Georgia, serif" fontSize="24">{cities[chapter]}</text>
    <g transform="translate(448 39)" fill="#375c50"><circle r="15" fill="#fff6db" stroke="#506857"/><path d="M0 -12l4 12 -4 9 -4 -9Z"/><text textAnchor="middle" y="-19" fontSize="10">N</text></g>
  </g>;
}
