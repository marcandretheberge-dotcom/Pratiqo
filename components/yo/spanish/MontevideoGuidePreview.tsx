"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, MapPin, RotateCcw, Volume2 } from "lucide-react";
import { TapGame } from "../practice/TapGame";
import { IntroAudio } from "../shared/IntroAudio";
import { readInsteadPreferred } from "@/lib/yo/shared/readInsteadPreference";
import { phrases } from "@/lib/yo/spanish/montevideoArrival";
import { approvedMontevideoClip, stopCaption, stopListening } from "@/lib/yo/spanish/montevideoListening";
import { tapProgressKey } from "@/lib/yo/practice/tapProgress";
import { buildYoLocaleHref, t } from "@/lib/yo/localize";
import { cultureQuiz, practice, previewKey, recording, restorePreview, route, type Place, type Phase } from "@/lib/yo/spanish/valeriaPreview/course";
import type { YoLocale } from "@/lib/yo/types";
import { getSupabaseClient } from "@/lib/supabase";
import { missionDone } from "@/lib/yo/guestVisit";
import { useLeaveLabel } from "../guestContext";
import { MONTEVIDEO, signedInOwner, VISITOR } from "@/lib/yo/learningOwner";
import { browserAccount, finishedStops, keepStops, rememberStops } from "@/lib/yo/montevideoAccount";
import { montevideoStops, NOTEBOOK_COURSE } from "@/lib/yo/spanish/montevideoStops";

const site = process.env.NEXT_PUBLIC_SUPABASE_URL;
const stopIds = montevideoStops[NOTEBOOK_COURSE].map(([id]) => id);
async function signIn() {
  const { data: { session } } = await getSupabaseClient().auth.getSession();
  return session && { owner: session.user.id, token: session.access_token };
}

export function MontevideoGuidePreview({locale, learner=false}:{locale:YoLocale; learner?:boolean}) {
  const bookmark = learner ? MONTEVIDEO.notebook : previewKey;
  const [place,setPlace] = useState<Place>({stop:0,phase:"welcome"});
  const [ready,setReady] = useState(false), [open,setOpen] = useState(false);
  const [quiet,setQuiet] = useState(false);
  const player = useRef<HTMLAudioElement|null>(null);
  const account = useRef<ReturnType<typeof keepStops>|null>(null);
  const getPlayer = () => player.current ?? (player.current = new Audio());
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let raw = null, silent = readInsteadPreferred();
      try {
        raw = localStorage.getItem(bookmark);
        silent ||= localStorage.getItem(bookmark+":read") === "true";
      } catch { /* In-memory review is still usable. */ }
      setPlace(restorePreview(raw)); setQuiet(silent);
      // On a new device, the account may know which stops are finished: ask it before the first tap.
      if (!learner || raw || [null, VISITOR].includes(signedInOwner(document.cookie, site)) || !navigator.onLine) setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [bookmark, learner]);
  /** Stops finished on another device. Not while a stop is open here: the next visit will do. */
  const openStops = useEffectEvent((ids: string[]) => {
    if (open) return false;
    rememberStops(localStorage, NOTEBOOK_COURSE, ids);
    const done = finishedStops(localStorage, NOTEBOOK_COURSE), next = stopIds.findIndex(id => !done.includes(id));
    if (next < 0) move("done", stopIds.length-1); else if (next > place.stop) move("guide", next);
    return true;
  });
  useEffect(() => {
    if (!learner) return;
    const keeper = account.current = keepStops(browserAccount(signIn, site), NOTEBOOK_COURSE, ids => openStops(ids));
    // A slow network must not keep anyone from starting.
    const late = setTimeout(() => setReady(true), 3000);
    const frame = requestAnimationFrame(() => void keeper.run().then(() => setReady(true)));
    return () => { clearTimeout(late); cancelAnimationFrame(frame); keeper.stop(); account.current = null; };
  }, [learner]);
  function preferReading(value:boolean) {
    setQuiet(value);
    try { localStorage.setItem(bookmark+":read",String(value)); } catch { /* Session only. */ }
  }
  const L = (fr:string,en:string,es:string) => ({fr,en,es})[locale];
  const leaveLabel = useLeaveLabel(locale,"notebook",L("Quitter et garder ma place","Save my place and leave","Salir y guardar mi lugar"));
  const stop = route[place.stop], phase = place.phase;
  function move(phase:Phase, index=place.stop) {
    const next = {phase,stop:index}; setPlace(next);
    try { localStorage.setItem(bookmark,JSON.stringify(next)); } catch { /* In-memory reading. */ }
  }
  function finish() {
    move("done");
    if (!learner) return;
    try { rememberStops(localStorage, NOTEBOOK_COURSE, [stopIds[place.stop]]); } catch { /* The place alone still says it. */ }
    void account.current?.run();
    missionDone();
  }
  const gameKey = (stage:string,index=place.stop) => bookmark+":"+index+":"+stage;
  function restart() {
    try { for (const stage of ["practice","quiz"]) localStorage.removeItem(tapProgressKey(gameKey(stage))); } catch { /* In-memory device. */ }
    move("guide"); setOpen(true);
  }
  function speak(text:string,auto=false,fallback?:()=>void) {
    const path=recording(text) ?? approvedMontevideoClip(text);
    if (!path) return null;
    return <IntroAudio key={path} locale={locale} path={path} text={text} label={text} speechLocale="es-UY"
      recordedOnly playbackElement={getPlayer} autoPlay={auto} suppressAutoPlay={()=>quiet} onUnavailable={fallback}/>;
  }
  const btn = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-emerald-900 px-5 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2";
  const next = (label:string,go:()=>void) => <button type="button" className={btn} onClick={go}>{label}<ArrowRight size={18}/></button>;
  const tr = (text:{fr:string;en:string;es:string}) => locale!=="es" && <details className="mt-3"><summary className="cursor-pointer text-sm text-emerald-800">{L("Traduction des paroles de Yoppo","Translation of Yoppo’s words","Traducción")}</summary><p className="mt-2">{t(text,locale)}</p></details>;
  const game = open && (phase==="practice"||phase==="quiz");
  const fact = phase==="fact1"?stop.facts[0]:stop.facts[1];
  const archive = [stopListening("palacio-salvo").flatMap(r=>r.cue?[r.cue]:[]),[phrases.food.es],[phrases.history.es],[],[phrases.music.es,phrases.nature.es]][place.stop];
  return <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col bg-white px-5 text-emerald-950" style={{paddingBottom:"max(1.5rem, env(safe-area-inset-bottom))"}}>
    <header className="flex min-h-14 items-center justify-between gap-3 border-b border-emerald-100 text-sm">
      {learner ? <Link className="inline-flex min-h-11 items-center gap-2" href={buildYoLocaleHref("/yo/langues/espagnol/cours/uruguay?vue=carnet",locale)}><ArrowLeft size={16}/>{L("Carte de Montevideo","Montevideo map","Mapa de Montevideo")}</Link> : <span className="inline-flex items-center gap-2"><MapPin size={16}/>Montevideo · {L("aperçu","preview","vista previa")}</span>}
      {learner ? <span>{L("Carnet audio","Audio notebook","Cuaderno sonoro")}</span> : <label className="min-w-0"><span className="sr-only">{L("Choisir une escale","Choose a stop","Elegí una parada")}</span>
        <select className="min-h-11 max-w-full bg-transparent font-semibold" disabled={!ready} value={place.stop} onChange={e=>{move("guide",Number(e.target.value));setOpen(false);}}>
          {route.map((s,i)=><option key={s.name} value={i}>{i+1}/5 · {s.name}</option>)}</select></label>}
    </header>
    <div className="flex flex-1 flex-col gap-5 py-5" key={place.stop}>
      {(!open || phase==="guide" || phase==="done") && <div className="relative aspect-[2.6] overflow-hidden rounded-md bg-emerald-50"><Image src={"/images/yo/montevideo/"+stop.image} alt={["Montevideo","Mercado del Puerto","Puerta de la Ciudadela","Montevideo","Rambla"][place.stop]} fill sizes="(max-width: 600px) 100vw, 576px" className="object-cover" unoptimized={stop.image.endsWith(".svg")}/></div>}
      <div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Uruguay · {place.stop+1} / 5</p><h1 className="mt-1 text-3xl font-bold">{stop.name}</h1></div>
      {!open ? <>
        <button type="button" disabled={!ready} className={btn} onClick={()=>{if(phase==="welcome")move("guide");setOpen(true);}}>
          <Volume2 size={19}/>{phase==="welcome"||phase==="guide"?L("Partir avec Yoppo","Go with Yoppo","Viajá con Yoppo"):L("Reprendre l’escale","Resume this stop","Retomá la parada")}</button>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={quiet} onChange={e=>preferReading(e.target.checked)}/>{L("Lire sans lecture automatique","Read without autoplay","Leer sin audio automático")}</label>
        {phase!=="welcome" && <button className="inline-flex min-h-11 items-center gap-2 self-start text-sm underline" onClick={restart}><RotateCcw size={15}/>{L("Recommencer cette escale","Restart this stop","Volver a empezar esta parada")}</button>}
      </> : phase==="guide" ? <>
        <section><div className="flex items-center gap-3"><Image src="/companion/travel/companion-travel-teacher-ready.png" width={52} height={52} alt=""/><p className="text-sm font-bold">Yoppo · Valeria</p></div><p className="my-3 text-lg leading-relaxed" lang="es">{stop.guide.es}</p>{speak(stop.guide.es,true)}{tr(stop.guide)}</section>
        <details><summary className="min-h-11 cursor-pointer font-semibold">{L("Les six expressions du guide","Six expressions from the guide","Seis expresiones del paseo")}</summary>{stop.vocab.map(v=><div key={v.term} className="border-t border-emerald-100 py-3"><b lang="es">{v.term}</b> · {t(v.meaning,locale)}{speak(v.term)}</div>)}</details>
        {next(L("Jouer l’escale","Play this stop","Jugar la parada"),()=>move("practice"))}
        {archive.length>0 && <details><summary className="min-h-11 cursor-pointer text-sm font-semibold">{L("Carnet audio de Montevideo","Montevideo audio notebook","Cuaderno sonoro de Montevideo")}</summary>
          {archive.map(s=><div key={s} className="space-y-2 border-t py-3"><p lang="es"><b>{stopCaption(s)?.speaker ?? "Yoppo"}: </b>{s}</p>{speak(s)}</div>)}</details>}
      </> : game ? <TapGame key={gameKey(phase)} gameId={gameKey(phase)} language="es" locale={locale} singleTap
        rounds={phase==="practice"?practice(stop,locale):cultureQuiz(stop)} focus={{label:stop.name,active:true,open:()=>setOpen(true),close:()=>setOpen(false),
          speakModelAfterCue:true,audio:(s,f)=>speak(s,true,f)}} onComplete={()=>phase==="practice"?move("fact1"):finish()}/>
      : phase==="fact1"||phase==="fact2" ? <section key={phase} className="space-y-5">
        <p className="inline-flex items-center gap-2 font-bold"><BookOpen size={17}/>{L("Carnet de Yoppo","Yoppo’s notebook","Cuaderno de Yoppo")} · {phase==="fact1"?1:2}/2</p>
        <p className="text-xl leading-relaxed" lang="es">{fact.es}</p>{speak(fact.es,true)}{tr(fact)}
        {next(phase==="fact1"?L("Page suivante","Next page","Página siguiente"):L("Quiz culturel","Culture quiz","Preguntas de cultura"),()=>move(phase==="fact1"?"fact2":"quiz"))}
      </section> : <section className="space-y-4"><h2 className="text-xl font-semibold">{place.stop===4?L("Les cinq escales sont terminées","All five stops complete","Terminaste las cinco paradas"):L("Escale terminée","Stop complete","Parada terminada")}</h2>
        {place.stop<4?next(route[place.stop+1].name,()=>move("guide",place.stop+1)):next(L("Retour au carnet","Back to the notebook","Volver al cuaderno"),()=>setOpen(false))}
        <button className="min-h-11 underline" onClick={restart}>{L("Rejouer cette escale","Play this stop again","Volver a jugar esta parada")}</button></section>}
      {open && !game && phase!=="done" && <button className="inline-flex min-h-11 items-center gap-2 self-start text-sm underline" onClick={()=>setOpen(false)}><ArrowLeft size={16}/>{leaveLabel}</button>}
    </div>
  </main>;
}
