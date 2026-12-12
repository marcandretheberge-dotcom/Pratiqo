"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BedDouble, Check, LockKeyhole, PlaneLanding, Volume2, X } from "lucide-react";
import { IntroAudio } from "../shared/IntroAudio";
import { TapGame } from "../practice/TapGame";
import { buildYoLocaleHref, t } from "@/lib/yo/localize";
import { readInsteadPreferred } from "@/lib/yo/shared/readInsteadPreference";
import { tapProgressKey } from "@/lib/yo/practice/tapProgress";
import { departure, restoreArrival, stops, type Bookmark, type RecordedArrival } from "@/lib/yo/shared/recordedArrival";
import type { YoLocale } from "@/lib/yo/types";

const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-900 px-4 py-3 font-semibold text-white";
const yoppo = "/companion/travel/companion-travel-teacher-ready.png";

export function RecordedArrivalJourney({locale, journey}: {locale: YoLocale; journey: RecordedArrival}) {
  const {bookmarkKey, stages} = journey;
  const gameId = (id: Bookmark["stop"]) => bookmarkKey + ":" + id;
  const [place, setPlace] = useState<Bookmark>(departure);
  const [ready, setReady] = useState(false), [started, setStarted] = useState(false);
  const [inside, setInside] = useState(false), [quiet, setQuiet] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const media = () => player.current ?? (player.current = new Audio());
  const L = (fr: string, en: string, es: string) => ({fr,en,es})[locale];
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let raw = null, silent = readInsteadPreferred();
      try {
        raw = localStorage.getItem(bookmarkKey);
        silent ||= localStorage.getItem(bookmarkKey + ":quiet") === "true";
      } catch { /* Session-only mode. */ }
      setPlace(restoreArrival(raw,stages)); setStarted(Boolean(raw)); setQuiet(silent); setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [bookmarkKey,stages]);
  function save(next: Bookmark) {
    setPlace(next); setStarted(true);
    try { localStorage.setItem(bookmarkKey, JSON.stringify(next)); } catch { /* Session-only mode. */ }
  }
  function changeQuiet(value: boolean) {
    setQuiet(value);
    try { localStorage.setItem(bookmarkKey + ":quiet", String(value)); } catch { /* Session-only mode. */ }
  }
  const scene = stages[place.stop], line = scene.lines[place.line];
  const airport = place.stop === "airport", done = place.phase === "done";
  const name = (id: typeof place.stop) => id === "airport" ? L("Aéroport", "Airport", "Aeropuerto") : L("Hôtel", "Hotel", "Hotel");
  function nextLine() {
    if (place.line + 1 === scene.lines.length) save({...place, phase:"practice"});
    else save({...place, line:place.line + 1});
  }
  function finishStop() {
    save(airport ? {stop:"hotel",phase:"dialogue",line:0} : {...place,phase:"done"});
    setInside(false);
  }
  function start() {
    if (done) {
      try { for (const id of stops) localStorage.removeItem(tapProgressKey(gameId(id))); } catch { /* Session-only mode. */ }
      save({...departure});
    } else save(place);
    setInside(true);
  }
  if (inside && place.phase === "practice") return <TapGame key={place.stop} gameId={gameId(place.stop)} language={journey.language} locale={locale}
    rounds={scene.rounds} readings={scene.readings} singleTap onComplete={finishStop} focus={{active:true, label:name(place.stop),
      close:()=>setInside(false), open:()=>setInside(true), speakModelAfterCue:true, audio:(text, fallback)=>{
        const clip = scene.clips[text];
        return clip ? <IntroAudio key={clip.id} text={clip.target} path={clip.audioSrc} label={clip.target}
          locale={locale} speechLocale={journey.speechLocale} recordedOnly playbackElement={media} autoPlay suppressAutoPlay={()=>quiet} onUnavailable={fallback}/> : null;
      }}}/>;
  return <main className="mx-auto flex min-h-[100dvh] max-w-lg flex-col bg-white px-5 text-emerald-950" style={{paddingBottom:"max(1.25rem, env(safe-area-inset-bottom))"}}>
    <header className="flex min-h-14 items-center gap-3 border-b border-emerald-100 text-sm">
      {inside ? <><button type="button" className="grid size-11 place-items-center" aria-label={L("Revenir à la carte","Back to the map","Volver al mapa")} onClick={()=>setInside(false)}><X size={20}/></button>
        <progress className="h-2 flex-1 accent-emerald-700" aria-label={t(scene.title,locale)} value={place.line+1} max={scene.lines.length}/>
        <span>{place.line+1} / {scene.lines.length}</span></> :
        <Link href={buildYoLocaleHref(journey.home,locale)} className="flex min-h-11 items-center gap-2"><ArrowLeft size={17}/>{t(journey.country,locale)}</Link>}
    </header>
    {inside ? <section key={line.id} data-journey-line={line.id} className="my-auto space-y-5 py-6">
      <div className="relative h-28 overflow-hidden rounded-lg bg-emerald-50 sm:h-40"><Image
        src={scene.image}
        alt="" fill sizes="(max-width: 512px) 100vw, 480px" className="object-cover"/></div>
      <p className="text-sm font-semibold text-emerald-700">{name(place.stop)} · {t(scene.title,locale)}</p>
      {scene.credit && <p className="text-xs text-stone-600">{L("Photo recadrée","Cropped photo","Foto recortada")}: <a href={scene.credit.source} className="underline">{scene.credit.author}</a> · <a href={scene.credit.url} className="underline">{scene.credit.license}</a></p>}
      <div className="flex items-center gap-3"><Image src={yoppo} width={52} height={52} alt="Yoppo"/><p className="font-semibold">{t(line.speaker,locale)}</p></div>
      <h1 lang={journey.language} className="text-2xl font-semibold leading-snug">{line.target}</h1>
      {scene.readings?.[line.target] && <p lang={journey.language+"-Latn"} className="text-sm text-teal-800">{scene.readings[line.target]}</p>}
      <IntroAudio locale={locale} speechLocale={journey.speechLocale} text={line.target} label={line.target} path={line.audioSrc}
        recordedOnly playbackElement={media} autoPlay suppressAutoPlay={()=>quiet} onRecordingEnded={nextLine}/>
      {locale !== journey.language && <details><summary className="w-fit cursor-pointer py-2 text-sm underline">{L("Traduction de cette réplique","Translate this line","Traducir esta frase")}</summary><p>{t(line.translation,locale)}</p></details>}
    </section> : <section className="flex flex-1 flex-col gap-5 py-5">
      <div className="relative aspect-[2] overflow-hidden rounded-lg bg-teal-50">
        <Image src={journey.cover} alt={t(journey.coverAlt,locale)} fill sizes="(max-width: 512px) 100vw, 480px" className="object-contain"/>
      </div>
      <div><p className="text-sm font-semibold text-emerald-700">{t(journey.place,locale)}</p>
        <h1 className="mt-1 text-3xl font-bold">{done ? L("Te voilà à l’hôtel !","You’ve checked in!","¡Ya estás en el hotel!") : L("Du tarmac à la réception","From landing to check-in","Del aterrizaje a la recepción")}</h1></div>
      <ol className="relative grid grid-cols-2 text-center before:absolute before:inset-x-1/4 before:top-6 before:border-t-2 before:border-dashed before:border-teal-600">
        {stops.map(id=>{
          const active = id === place.stop && !done, complete = done || (id === "airport" && !airport);
          const Icon = complete ? Check : active ? (id === "airport" ? PlaneLanding : BedDouble) : LockKeyhole;
          return <li key={id} aria-current={active ? "step" : undefined} className="relative flex flex-col items-center gap-1">
            <span className={"grid size-12 place-items-center rounded-full border-2 "+(active||complete?"border-emerald-800 bg-emerald-50":"border-stone-300 bg-stone-50")}><Icon size={21}/></span>
            <b>{name(id)}</b><small>{complete?L("Terminée","Complete","Completada"):active?L("Prochaine escale","Current stop","Parada actual"):L("Après l’aéroport","After the airport","Después del aeropuerto")}</small></li>;
        })}
      </ol>
      <div className="flex items-center gap-3 border-t border-emerald-100 pt-4"><Image src={yoppo} width={56} height={56} alt="Yoppo"/>
        <p>{done ? t(journey.finish,locale) : t(scene.goal,locale)}</p></div>
      <div className="mt-auto space-y-2"><button type="button" className={primary} disabled={!ready} onClick={start}>
        {done?L("Refaire le voyage","Replay the journey","Repetir el viaje"):!started?L("Partir avec Yoppo","Set off with Yoppo","Viajar con Yoppo"):!airport&&place.phase==="dialogue"&&place.line===0?L("Entrer dans l’hôtel","Enter the hotel","Entrar al hotel"):L("Reprendre le voyage","Resume the journey","Retomar el viaje")}<ArrowRight size={18}/></button>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={!quiet} disabled={!ready} onChange={e=>changeQuiet(!e.target.checked)}/><Volume2 size={16}/>{L("Voix automatique","Automatic voice playback","Voz automática")}</label></div>
    </section>}
    {inside && <button type="button" className={primary} onClick={nextLine}>{place.line+1===scene.lines.length?L("À moi de répondre","My turn to reply","Me toca responder"):L("Réplique suivante","Next line","Siguiente frase")}<ArrowRight size={18}/></button>}
  </main>;
}
