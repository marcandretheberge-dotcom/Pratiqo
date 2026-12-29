import type { CityKey } from "./regionalJourneys";

const row=(xs:readonly number[],y:number,h:number)=>xs.map(x=><path key={x} d={`M${x} ${y}v${h}`} stroke="#58706d" strokeWidth="3"/>);
/** Isometric postcard engravings. All share a baseline and can also be used as a horizon silhouette. */
export function CityPrint({city,x,y,scale=1,horizon=false}:{city:CityKey;x:number;y:number;scale?:number;horizon?:boolean}){
 let art;
 switch(city){
 case "toronto":art=<>
   <path d="M-51 0v-33l17 -6v39m2 0v-23l15 -6V0m44 0v-44l12 -4V0m3 0v-26l12 4V0" fill="#9ba9a7"/>
   <path d="M-8 2l6 -61 1 -33h3l2 33 7 61Z" fill="#e6d9bd"/><ellipse cy="-64" rx="12" ry="4" fill="#697f84"/>
   <path d="M-10 -67q10 -6 20 0l-3 4H-7Z" fill="#d7d3b5"/><path d="M0 -89v-20" stroke="#925747"/>
 </>;break;
 case "ottawa":art=<>
   <path d="M-55 1v-22l42 -5V1m24 0v-29l42 6V1Z" fill="#cead86"/><path d="M-58 -21l12 -13 34 -3v10zm69 -6v-10l36 7 10 11Z" fill="#749589"/>
   <path d="M-11 1v-52l3 -13H8l3 13V1Z" fill="#d7c9a5"/><path d="M-13 -55l5 -12 8 -22 8 22 5 12Z" fill="#648c81"/>
   <circle cy="-47" r="5" fill="#fff1ce"/><path d="M0 -50v4l3 1m-2 -44v-9m-6 96v-11q5 -8 10 0V0" fill="none"/>
   {row([-45,-35,-25,22,32,42],-16,10)}
 </>;break;
 case "montreal":art=<>
   <path d="M-56 0v-21l55 -9 56 8V0Z" fill="#d5bf9a"/><path d="M-59 -23l9 -10 48 -8 49 7 10 12L0 -29Z" fill="#899f9e"/>
   <path d="M-14 -32v-11h28v12Z" fill="#e7d9b9"/><path d="M-14 -44q0 -16 13 -23 14 5 16 23Z" fill="#91a9a9"/><path d="M-3 -65v-6h5v6m-2 -7v-6"/>
   {row([-46,-36,-26,-16,18,28,38,48],-16,12)}<path d="M-9 0v-14h18V0" fill="#786b59"/>
 </>;break;
 case "levis":art=<>
   <path d="M-48 -4l64 -10 29 8 -66 12Z" fill="#b79773"/><path d="M-40 1v7m16 -10v8m39 -12v7m19 -10v8"/>
   <path d="M-37 -9v-20l41 -8v24Z" fill="#e1c69c"/><path d="M-41 -29l19 -16 29 8 -3 4Z" fill="#7d9792"/>
   <path d="M10 -17v-31m0 0 15 5 -15 5" fill="#ad6857"/>{row([-30,-21,-12],-24,7)}
 </>;break;
 case "quebec":art=<>
   <path d="M-48 1v-29l31 -5v-17l20 -5 32 11v16l14 4V1Z" fill="#bf8a6a"/>
   <path d="M-51 -28l12 -21 12 16 10 -3v-15l16 -29 11 29 20 6 7 17 14 5 -21 3 -32 -14Z" fill="#6e9285"/>
   <path d="M-12 0v-38l10 -17 11 18V0Z" fill="#d7ac85"/><path d="M-15 -37l13 -24 14 24Z" fill="#76968a"/>
   {row([-41,-32,18,27,39],-20,11)}{row([-6,2],-25,7)}
 </>;break;
 case "berlin":art=<>
   <path d="M-52 -2l78 -5 22 7 -75 7Z" fill="#c7b396"/>
   {[-37,-23,-9,5,19,33].map(x=><g key={x}><path d={`M${x} -4v-35h7v35Z`} fill="#e7d1a5"/><path d={`M${x-2} -35h11m-11 32h11`}/></g>)}
   <path d="M-44 -38v-7l78 -4 14 5v7Z M-36 -46v-7l67 -4 11 5v5Z" fill="#dcc297"/>
   <path d="M-14 -55l4 -8 4 3 3 -6 5 5 3 -6 4 7 6 -2 2 6Z" fill="#718777"/>
 </>;break;
 case "hamburg":art=<>
   {[-47,-18,11].map((x,i)=><g key={x} transform={`translate(${x} ${-i*3})`}>
     <path d="M0 0v-34l12 -19 14 19V0Z" fill={i===1?"#c77b61":"#b86b55"}/><path d="M12 -53l11 -3 15 20 -12 2Z" fill="#647e79"/>
     <path d="M26 0v-34l12 -2v32Z" fill="#986a56"/>{row([6,13,20],-27,5)}{row([6,13,20],-16,5)}
   </g>)}<path d="M-53 2l93 -10m-83 14 19 -2m31 -4 17 -2" stroke="#718e89"/>
 </>;break;
 case "saopaulo":art=<>
   <path d="M-49 -31l76 -10 20 7v20l-77 10 -19 -8Z" fill="#95aba9"/><path d="M-48 -31l74 -11 22 7 -75 11Z" fill="#d5d4b4"/>
   <path d="M-43 1v-40l16 6v38m46 -14v-40l17 6v37" fill="none" stroke="#a94c40" strokeWidth="6"/>
   <path d="M-19 -23v14m10 -16v15m11 -17v15m12 -17v15" stroke="#d5e1d3"/>
 </>;break;
 case "rio":art=<>
   <path d="M-62 3q17 -8 21 -29 8 -25 22 -10l13 17q7 3 13 -25 7 -33 19 -34 12 1 16 27l15 51Z" fill="#849c83"/>
   <path d="M12 -39q8 -29 15 -36 7 3 8 18l-7 25 -7 13Z" fill="#c7bc97" stroke="none"/>
   <path d="M-29 -34L23 -70" fill="none"/><path d="M-6 -50v5m-5 0h11v7h-11Z" fill="#d5a65b"/>
 </>;break;
 case "salvador":art=<>
   <path d="M-53 0l20 -32 4 -19 66 -9 20 60Z" fill="#acb68a"/>
   <path d="M-30 -5v-53h12V-6Zm15 -53v-11l48 -4v11Z" fill="#efe0b2"/><path d="M-34 -59v-10l19 -2v14Z" fill="#d7c59c"/>
   <path d="M-25 -52v43m5 -43v43m8 -54 42 -4" stroke="#9a927e"/><path d="M-37 0v-7l25 -2v8Z" fill="#e9dcb3"/>
 </>;break;
 case "seoul":art=<>
   <path d="M-55 0v-32h13v19h7v-34h10v47m46 0v-39h13v15h7v-34h10v58" fill="#99aeb3"/>
   <path d="M-54 0q24 -27 45 -29T53 0Z" fill="#779989"/>
   <path d="M-5 -28l2 -35h6l2 35Z" fill="#eadabb"/><path d="M-11 -73h22l-2 10H-9Z" fill="#78929d"/>
   <path d="M-12 -73h24m-22 5h20M0 -73v-29" fill="none" stroke="#a75845" strokeWidth="2.5"/>
   <path d="M-5 -73v-6H5v6" fill="#e0d6b9"/>
 </>;break;
 case "busan":art=<>
   <path d="M-53 -12v-30h9v9h5v-19h8v40m39 0v-46h9v46m17 0v-58l10 6v52m2 0v-25h7v25" fill="#a2b7b7"/>
   <path d="M-56 -10q8 -4 16 0t16 0t16 0t16 0t16 0t16 0t16 0V0H-56Z" fill="#a1cddb"/>
   <path d="M-55 -18Q-36 -24 -24 -51Q0 4 24 -51Q36 -24 55 -18" fill="none" stroke="#516e80"/>
   {row([-44,-36,-14,-7,0,7,14,36,44],-24,7)}
   <path d="M-24 -7v-48M24 -7v-48M-56 -16H56" stroke="#516e80" strokeWidth="4"/>
 </>;break;
 case "tokyo":art=<>
   <path d="M-39 0v-39h7V0m63 0v-39h8V0" fill="#b75e49"/><path d="M-48 -41q13 -1 24 -17H24q10 15 24 17l-7 7h-82Z" fill="#566e6b"/>
   <path d="M-39 -34h78v7h-78Z" fill="#bb6a4f"/><path d="M-15 -18q0 -10 15 -10t15 10v8q0 8 -15 8t-15 -8Z" fill="#cd6550"/>
   <path d="M-9 -26h18m-20 22h22m-14 -19v16m6 -16v16" stroke="#904a3d"/>
 </>;break;
 case "kyoto":art=<>
   {[0,1,2,3,4].map((n)=><g key={n} transform={`translate(0 ${-n*12}) scale(${1-n*.118} 1)`}>
     <path d="M-21 1v-12h42V1Z" fill="#bd9170"/><path d="M-37 -10q16 -1 25 -12h24q11 12 25 12l-5 4h-64Z" fill="#627776"/>
   </g>)}<path d="M0 -69v-19m-3 12h6m-5 -5h4"/>
 </>;break;
 case "beijing":art=<>
   <path d="M-47 -1q46 -13 94 0l-8 5h-78Z" fill="#ded5b6"/>
   <path d="M-29 -4v-22h58v22Z" fill="#b96c56"/>{row([-22,-11,0,11,22],-20,13)}
   {[0,1,2].map(n=><path key={n} transform={`translate(0 ${-n*11}) scale(${1-.20*n} 1)`} d="M-42 -23q26 -7 39 -23h6q14 16 39 23 -38 9 -84 0Z" fill="#527787"/>)}
   <path d="M-2 -68l2 -9 2 9Z" fill="#d6a75d"/>
 </>;break;
 case "shanghai":art=<>
   <path d="M-51 1v-29l14 -3V1m58 0v-45l10 -11 4 6V1m6 0v-29h10V1" fill="#91aaad"/>
   <path d="M-20 0l12 -36 6 -36h5l3 37 11 35m-13 0 -5 -30 -5 30" fill="none" stroke="#898f89" strokeWidth="3"/>
   <ellipse cy="-34" rx="14" ry="11" fill="#c58b89"/><ellipse cy="-69" rx="8" ry="7" fill="#c99391"/><path d="M0 -75v-21" stroke="#8d8f85"/><path d="M-12 -36h24m-17 -34h10" stroke="#e2d4b8"/>
 </>;break;
 }
 return <g data-city-print={horizon?undefined:city} transform={`translate(${x} ${y}) scale(${scale})`} stroke="#716c58" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
   <ellipse cx="2" cy="3" rx="49" ry="6" fill="#617260" opacity=".22" stroke="none"/>{art}
 </g>;
}
