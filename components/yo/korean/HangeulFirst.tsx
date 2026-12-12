"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";
import { followsStroke, initialPrimer, munStrokes, primerKey, restorePrimer, type Point, type Primer } from "@/lib/yo/korean/hangeulPrimer";

const button = "inline-flex min-h-12 items-center justify-center rounded-lg border border-teal-700 px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2";
const primary = button+" w-full gap-2 bg-teal-800 text-white disabled:opacity-60";
const letters = ["ㅁ","ㅜ","ㄴ"];
const pathData = (p:readonly Point[])=>p.map(([x,y],i)=>(i?"L":"M")+x+" "+y).join(" ");

function WritingSquare({count,onTrace,label}:{count:number;onTrace:(ok:boolean)=>void;label:string}) {
  const active=useRef<{id:number;points:Point[]}|null>(null);
  const [ink,setInk]=useState<Point[]>([]);
  function point(e:PointerEvent<SVGSVGElement>):Point {
    const b=e.currentTarget.getBoundingClientRect();
    return [(e.clientX-b.left)*100/b.width,(e.clientY-b.top)*100/b.height];
  }
  function cancel(){active.current=null;setInk([]);}
  return <svg role="img" aria-label={label} viewBox="0 0 100 100" data-writing-square=""
    className="mx-auto block aspect-square w-48 max-w-full touch-none select-none rounded-lg bg-teal-50"
    onPointerDown={e=>{
      if(active.current || !e.isPrimary || e.button!==0 || count>=munStrokes.length) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const points=[point(e)]; active.current={id:e.pointerId,points};setInk(points);
    }} onPointerMove={e=>{
      if(active.current?.id!==e.pointerId)return;
      active.current.points.push(point(e));setInk([...active.current.points]);
    }} onPointerUp={e=>{
      if(active.current?.id!==e.pointerId)return;
      onTrace(followsStroke(count,[...active.current.points,point(e)]));cancel();
    }} onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <path d="M50 2V98 M2 50H98" stroke="#bfdad3" strokeDasharray="2 3" fill="none"/>
    {munStrokes.map((p,i)=><path key={i} d={pathData(p)} fill="none" stroke={i<count?"#143d36":i===count?"#946125":"#c9d6d1"}
      strokeWidth={i<count?4:3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={i===count?"2 3":undefined}/>)}
    {munStrokes[count] && <circle cx={munStrokes[count][0][0]} cy={munStrokes[count][0][1]} r="3" fill="#946125"/>}
    <path d={pathData(ink)} fill="none" stroke="#007862" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

type Props = {locale:YoLocale;children:ReactNode;review?:boolean};
const subscribe = () => () => {};
const client = () => true, server = () => false;
export function HangeulFirst(props:Props){
  const ready=useSyncExternalStore(subscribe,client,server);
  let start=initialPrimer;
  if(ready && !props.review)try{start=restorePrimer(localStorage.getItem(primerKey));}catch{/* Session only. */}
  return <PrimerSession key={String(ready)+String(props.review)} {...props} start={start} ready={ready}/>;
}
function PrimerSession({locale,children,review=false,start,ready}:Props & {start:Primer;ready:boolean}){
  const L=(fr:string,en:string,es:string)=>({fr,en,es})[locale];
  const [p,setP]=useState<Primer>(start);
  const [keys,setKeys]=useState(start.letters>0);
  const [error,setError]=useState("");
  const [justFinished,setJustFinished]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  function save(next:Primer){
    setP(next);setError("");
    if(!review)try{localStorage.setItem(primerKey,JSON.stringify(next));}catch{/* Session only. */}
    if(next.step!==p.step){if(next.step===3)setJustFinished(true);requestAnimationFrame(()=>heading.current?.focus());}
  }
  if(p.step===3&&!justFinished)return <>{children}</>;
  const titles=[L("Lis ta première syllabe","Read your first syllable","Lee tu primera sílaba"),
    L("Comment lis-tu ce bloc ?","How do you read this block?","¿Cómo se lee este bloque?"),
    L("Écris « porte »","Write “door”","Escribe «puerta»"),
    L("Tu peux lire et écrire 문","You can read and write 문","Ya puedes leer y escribir 문")];
  return <main lang={locale} data-hangeul-step={p.step} className="mx-auto flex min-h-[100dvh] max-w-lg flex-col px-5 text-emerald-950" style={{paddingBottom:"max(1rem, env(safe-area-inset-bottom))"}}>
    <header className="flex min-h-14 items-center gap-3 border-b border-teal-100">
      <Link aria-label={L("Carte du cours","Course map","Mapa del curso")} href={buildYoLocaleHref("/yo/langues/coreen/parcours",locale)} className="grid size-11 place-items-center"><ArrowLeft size={20}/></Link>
      <span lang="ko" className="text-sm font-semibold">한글 <span lang="ko-Latn">· Hangeul</span></span>
      <progress aria-label={L("Étape","Step","Paso")} className="h-2 flex-1 accent-teal-700" max={3} value={Math.min(p.step+1,3)}/><span>{Math.min(p.step+1,3)}/3</span>
    </header>
    <section className="my-auto space-y-4 py-5">
      <Image src="/companion/travel/companion-travel-teacher-ready.png" width={64} height={64} alt="Yoppo"/>
      <h1 ref={heading} tabIndex={-1} className="font-yo-app-display text-3xl font-bold">{titles[p.step]}</h1>
      {p.step===0 && <>
        <p>{L("En hangeul, les lettres se regroupent en blocs. Chaque bloc forme une syllabe.","In Hangeul, letters fit together in blocks. Each block is one syllable.","En hangeul, las letras se agrupan en bloques. Cada bloque forma una sílaba.")}</p>
        <div className="grid grid-cols-2 divide-x divide-teal-200 border-y border-teal-200 py-4 text-center">
          {([["마","ㅁ + ㅏ","m + a","ma"],["무","ㅁ + ㅜ","m + u","mu"]] as const).map(([block,jamo,sounds,latin])=><div key={block}>
            <div lang="ko" className="text-5xl">{block}</div><div lang="ko-Latn" className="font-semibold text-teal-800">{latin}</div>
            <p lang="ko" className="mt-2">{jamo}</p><small lang="ko-Latn">{sounds}</small></div>)}
        </div>
        <p>{L("ㅏ (a) se place à droite ; ㅜ (u, comme « ou ») se place dessous. Les lettres latines t’aident à lire le coréen.","ㅏ (a) sits on the right; ㅜ (u, as in “flute”) sits below. The Latin letters help you read the Korean.","ㅏ (a) va a la derecha; ㅜ (u) va debajo. Las letras latinas te ayudan a leer el coreano.")}</p>
      </>}
      {p.step===1 && <><p className="py-5 text-center text-7xl" lang="ko">무</p>
        <div className="grid grid-cols-3 gap-2">{["ma","mun","mu"].map(v=><button key={v} type="button" lang="ko-Latn" className={button} onClick={()=>v==="mu"?save({...p,step:2}):setError(L("Regarde la voyelle sous ㅁ : ㅜ se lit u.","Look below ㅁ: the vowel ㅜ reads u.","Mira debajo de ㅁ: la vocal ㅜ se lee u."))}>{v}</button>)}</div></>}
      {p.step===2 && <>
        <p>{L("Ajoute ㄴ (n) sous 무 (mu) : tu obtiens 문 (mun), « porte ».","Add ㄴ (n) below 무 (mu) to make 문 (mun), “door”.","Añade ㄴ (n) debajo de 무 (mu) para formar 문 (mun), «puerta».")}</p>
        {keys ? <>
          <p className="py-3 text-center text-6xl" lang="ko" aria-live="polite">{["＿","ㅁ","무","문"][p.letters]}</p>
          <p>{L("Compose mun en choisissant les lettres dans l’ordre.","Build mun by choosing the letters in order.","Forma mun eligiendo las letras en orden.")}</p>
          <div className="grid grid-cols-4 gap-2">{["ㄴ","ㅏ","ㅜ","ㅁ"].map(v=><button type="button" lang="ko" key={v} className={button+" text-2xl"} onClick={()=>{
            if(v!==letters[p.letters]){setError(L("Lis les sons dans l’ordre : m, u, n.","Read the sounds in order: m, u, n.","Lee los sonidos en orden: m, u, n."));return;}
            save({...p,letters:p.letters+1,step:p.letters===2?3:2});
          }}>{v}</button>)}</div>
        </>:<>
          <p>{L("Pars du point et suis le trait en pointillé.","Start at the dot and follow the dashed stroke.","Empieza en el punto y sigue el trazo discontinuo.")} <b>{p.strokes+1}/6</b></p>
          <WritingSquare label={L("Tracé guidé de 문","Guided tracing of 문","Trazado guiado de 문")} count={p.strokes} onTrace={ok=>ok?save({...p,strokes:p.strokes+1,step:p.strokes===5?3:2}):setError(L("Repars du point et suis le même trait jusqu’au bout.","Start at the dot again and follow the stroke to the end.","Vuelve al punto y sigue el trazo hasta el final."))}/>
        </>}
        <button type="button" className="min-h-11 text-sm underline" onClick={()=>{setKeys(!keys);setError("");}}>{keys?L("Tracer au doigt","Trace by hand","Trazar a mano"):L("Composer avec les lettres","Compose with letters","Formar con letras")}</button>
      </>}
      {p.step===3&&<p>{L("Sur une porte, tu reconnaîtras maintenant 문 (mun).","Now you can recognize 문 (mun) on a door.","Ahora podrás reconocer 문 (mun) en una puerta.")}</p>}
      <p role="status" className="min-h-16 text-sm font-medium text-amber-900">{error}</p>
    </section>
    {(p.step===0 || p.step===3)&&<button type="button" disabled={!ready} className={primary} onClick={()=>p.step===0?save({...p,step:1}):setJustFinished(false)}>{p.step===0?L("Essayer de lire","Try reading","Probar la lectura"):L("Continuer le voyage","Continue the journey","Continuar el viaje")} <ArrowRight size={17}/></button>}
  </main>;
}
