import type { AtlasCountry } from "@/lib/yo/travelAtlas";
import type { AdventureWorld } from "@/lib/yo/adventure";

// Small original line engravings for the illustrated pages of the travel journal.
const prints:Record<AtlasCountry,readonly [string,string,string]> = {
  URY:["URUGUAY","#246878","M-28 4q7 -4 14 0t14 0t14 0t14 0 M-23 -1h29l-6 5h-17z M-9 -3v-23l-12 21z M-5 -22l11 19H-5z M14 -10h15 M18 -10v-8m9 8v-8"],
  DOM:["DOMINICANA","#865039","M-26 4v-12h8V3m2 -4h28v-11h-28z M-18 -14l16 -8 16 8 M-9 -1v-6m7 6v-6m7 6v-6 M21 4q3 -11 1 -22m0 0q-8 -10 -14 -1m14 1q8 -11 14 -3m-14 3q-8 -2 -10 5"],
  MEX:["MÉXICO","#965234","M-28 3h55 M-22 2v-13h10v13m3 0v-16H9V2m3 0v-13h10V2 M-21 -14h8m25 0h9 M-9 -15q9 -12 18 0 M-5 1v-6a5 5 0 0 1 10 0v6"],
  ESP:["ESPAÑA","#944a45","M-28 3v-16h9V3m2 0v-21h22V3m3 0v-14h19V3 M-29 -15h11m1 -4h23m1 6h21 M-11 2v-6a4 4 0 0 1 8 0v6m2 0v-6a4 4 0 0 1 8 0 M-10 -13h9m11 7h12"],
  GTM:["GUATEMALA","#47745e","M-28 3l16 -22 8 9 10 -16 23 29 M-20 3l11 -12 4 5m2 4l11 -14 12 17 M-26 6q8 -3 15 0t16 0t16 0"],
  ECU:["ECUADOR","#536986","M-28 4l14 -18 6 7 13 -24 23 35 M-4 -15l9 -16 9 15 -8 -3 -3 3z M-21 5q10 -6 18 -1t21 -2"],
  ARG:["ARGENTINA","#52667d","M-27 2h53 M-23 0v-12h43l3 11 M-20 -12q2 -7 11 -7h24l5 7 M-15 -9v5h7v-5zm12 0v5h7v-5zm12 0v5h6v-5z M-16 2a4 4 0 1 0 8 0m19 0a4 4 0 1 0 8 0"],
  CAN:["CANADA","#416a65","M-26 3q8 -4 16 0t16 0t20 0 M-18 -3h35l-5 6h-25z M-4 -5v-23l-13 21z M0 -25l13 19H0z"],
  BRA:["BRASIL","#386c51","M-29 2q11 -2 17 -16t12 -4l6 13q5 -2 8 -12t12 6l4 11 M-28 6q7 -5 15 0t15 0t15 0t14 0"],
  DEU:["DEUTSCHLAND","#635445","M-26 3h53 M-23 1v-17l11 -10 11 10V1m3 0v-14l10 -9 11 9V1 M-24 -15h24m-23 8h21m-11 -14v21m-9 -13l18 10m-18 0l18 -10 M4 -11h16m-8 -7V1"],
  JPN:["日本","#925258","M-29 -19q26 5 58 0l-4 4q-24 4 -49 0z M-23 -8h46m-38 -5l-2 18m32 -18l2 18 M-7 -11v4m14 -4v4 M-29 8q7 -4 14 0t14 0t14 0t14 0"],
  KOR:["대한민국","#345c7d","M-28 4q14 -13 28 -12T28 4 M-2 -8v-9h4v9 M-7 -22H7l-2 5H-5z M0 -22v-9 M-27 7h54"],
  CHN:["中国","#924f39","M-29 -9q13 0 18 -10h22q6 11 18 10l-4 4h-50z M-15 -20q6 -3 15 -10 9 7 15 10 M-18 -4v9m12 -9v9m12 -9v9m12 -9v9 M-25 6h50m-53 4h56"],
  ITA:["ITALIA","#865448","M-27 4v-16h53V4 M-28 -13h56l-6 -4h-44z M-21 3v-6a4 4 0 0 1 8 0v6m8 0v-6a4 4 0 0 1 8 0v6m8 0v-6a4 4 0 0 1 8 0v6"],
};
export function AtlasPostmark({country,world}:{country:AtlasCountry;world:AdventureWorld}) {
  const [caption,ink,d]=prints[country];
  return <g data-travel-postmark={country} transform="translate(61 547) rotate(-8)" aria-hidden="true">
    <circle r="39" fill="#fff8d8" fillOpacity=".94" stroke={ink} strokeWidth="2"/>
    <circle r="35" fill="none" stroke={ink} strokeDasharray="1.5 3.4"/>
    <path d={d} transform="translate(0 5) scale(.91)" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    <text y="22" textAnchor="middle" fill={ink} fontFamily="system-ui,sans-serif" fontSize={caption.length>9?6.2:8} fontWeight="700">{country==="CAN"&&world==="french"?"QUÉBEC":caption}</text>
  </g>;
}
