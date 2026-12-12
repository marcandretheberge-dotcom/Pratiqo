"use client";
import { JourneyLessonFrame } from "@/components/yo/practice/JourneyLessonFrame";
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BedDouble, BookOpen, DoorOpen, Flame, KeyRound, Luggage, MapPin, Play, Volume2, Waves } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import { arrivalKey, initialDraft, itinerary, landmarkPhotos, montevideoVoicePath, outings, phrases, readDraft, sceneCues, scenePicture, scenes, voices, type PhraseId, type TravelDraft } from "@/lib/yo/spanish/montevideoArrival";
import { interestLabels, readInterestPreferences, type InterestId } from "@/lib/yo/interests/preferences";
import { foundationSettings } from "@/lib/yo/foundations/experience";
import { stopLessonAudio } from "@/lib/yo/audio/stopLessonAudio";
import { IntroAudio } from "../shared/IntroAudio";
import { acceptPracticeTap, PracticeAdvanceStatus, usePracticeAdvance } from "../learning/PracticeAdvance";
import { LearningFeedbackProvider, useAnswerFeedback, useLearningFeedback } from "../feedback/LearningFeedback";
import { readInsteadPreferred } from "@/lib/yo/shared/readInsteadPreference";
import { UruguayTripBoard } from "./UruguayTripBoard";

const photoRoot = "/images/yo/montevideo/";
const voiceRoot = "/audio/yo/es/montevideo/";
const chip = "min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-left font-semibold text-stone-900 hover:border-teal-700";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-900 px-4 py-2 font-bold text-white hover:bg-teal-800";
const symbols = { llave:KeyRound, habitacion:BedDouble, puerta:DoorOpen, valija:Luggage, fuego:Flame, agua:Waves };
function AudioLine({ id, locale, ...playback }: {id:PhraseId; locale:YoLocale} & Pick<ComponentProps<typeof IntroAudio>, "autoPlay" | "playbackElement" | "onUnavailable" | "onListen">) {
  return <IntroAudio key={id} locale={locale} path={montevideoVoicePath(id)} speechLocale="es-UY" text={phrases[id].es} label={phrases[id].es} recordedOnly {...playback}/>;
}

function SoundPostcard({file,label}:{file:string;label:string}) {
  const ref=useRef<HTMLAudioElement>(null);
  const [playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{
    const a=ref.current;
    const quiet=()=>a?.pause(), hide=()=>{if(document.hidden)quiet();};
    window.addEventListener("yo-audio-stop",quiet);
    document.addEventListener("visibilitychange",hide);
    return ()=>{quiet();window.removeEventListener("yo-audio-stop",quiet);document.removeEventListener("visibilitychange",hide);};
  },[]);
  return <div className="absolute bottom-3 left-3">
    <audio ref={ref} src={voiceRoot+file+".mp3"} preload="none" onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}/>
    <button type="button" disabled={failed} className={chip+" inline-flex items-center gap-2"} aria-pressed={playing} onClick={()=>{
      const a=ref.current;if(!a)return;
      stopLessonAudio();
      if(!playing){a.currentTime=0;void a.play().catch(()=>setFailed(true));}
    }}><Volume2 size={17}/>{label}</button>
  </div>;
}

type ArrivalProps = {locale:YoLocale; returning?:boolean; interests?:readonly InterestId[]; mapHref?:string; countryMap?:boolean};
export function MontevideoArrival(props: ArrivalProps) {
  const feedback=useLearningFeedback();
  return feedback.present ? <Arrival {...props}/> : <LearningFeedbackProvider consistent><Arrival {...props}/></LearningFeedbackProvider>;
}
function Arrival({locale, returning=false, interests=[], mapHref, countryMap=false}: ArrivalProps) {
  const t = (fr:string,en:string,es:string)=>({fr,en,es})[locale];
  const [draft,setDraft]=useState<TravelDraft|null>(null);
  const [hasStartedTrip,setHasStartedTrip]=useState(false);
  const [started,setStarted]=useState(false),[autoVoice,setAutoVoice]=useState(true);
  const [unavailable,setUnavailable]=useState(false);
  const player=useRef<HTMLAudioElement|null>(null);
  // Keep the media element authorized by the learner's initial tap across automatic scene changes.
  const playbackElement=()=>player.current??(player.current=new Audio());
  const feedback=useAnswerFeedback();
  const effects=useLearningFeedback();
  const [miss,setMiss]=useState<number|null>(null),[word,setWord]=useState<PhraseId|null>(null);
  const [film,setFilm]=useState(false),[notebook,setNotebook]=useState(false);
  const title=useRef<HTMLHeadingElement>(null), video=useRef<HTMLVideoElement>(null);
  useEffect(()=>{
    let stored:TravelDraft|null=null, hasResume=false;
    try {
      stored=readDraft(localStorage.getItem(arrivalKey));
      hasResume=Boolean(JSON.parse(localStorage.getItem(foundationSettings.es.progressKey)??"null")?.resume);
    } catch { /* Memory-only visit. */ }
    const frame=requestAnimationFrame(()=>{setHasStartedTrip(Boolean(stored));setDraft(stored??{...initialDraft,closed:returning||hasResume});});
    return ()=>cancelAnimationFrame(frame);
  },[returning]);
  useEffect(()=>{
    const stop=()=>video.current?.pause();
    const hide=()=>{if(document.hidden)stop();};
    window.addEventListener("yo-audio-stop",stop);document.addEventListener("visibilitychange",hide);
    return ()=>{window.removeEventListener("yo-audio-stop",stop);document.removeEventListener("visibilitychange",hide);};
  },[]);
  const flow=usePracticeAdvance({token:String(draft?.step),correct:Boolean(draft?.answered),paused:!started||film,
    onNext:()=>{if(draft?.answered)move(draft.step+1);}});
  const interrupt=useEffectEvent(()=>{if(document.hidden)flow.hold();});
  useEffect(()=>{const hide=()=>interrupt();document.addEventListener("visibilitychange",hide);return ()=>document.removeEventListener("visibilitychange",hide);},[]);
  if(!draft)return null;
  const route=itinerary(draft.interest), id=route[draft.step];
  const scene=id==="choose"||id==="done"?null:scenes[id];
  const cue=id==="choose"||id==="done"?null:sceneCues[id];
  const picture=scenePicture(id);
  const place="place" in picture ? picture.place : undefined;
  const pictureElement=<Image loading="eager" src={photoRoot+picture.file} width={picture.width} height={picture.height}
    sizes="(max-width: 672px) 100vw, 672px" alt={picture.alt[locale]} className="h-full w-full object-cover"/>;
  const storedPreferences=readInterestPreferences("es");
  const options=outings(storedPreferences??interests);
  function save(change: Partial<TravelDraft>) {
    const next={...draft!,...change};
    try {localStorage.setItem(arrivalKey,JSON.stringify(next));}catch{ /* Remain playable. */ }
    setDraft(next);
  }
  function move(step:number,change:Partial<TravelDraft>={}) {
    stopLessonAudio();flow.hold();setUnavailable(false);setFilm(false);setWord(null);setMiss(null);setNotebook(false);
    save({step,answered:false,...change});
    requestAnimationFrame(()=>title.current?.focus());
  }
  const reviewWords=[...new Set(route.slice(0,draft.step+1).flatMap(s=>s==="choose"||s==="done"?[]:scenes[s].words))];
  const done=id==="done";
  function begin(withVoice:boolean) {
    setStarted(true);setAutoVoice(withVoice);setUnavailable(false);
    setHasStartedTrip(true);save({closed:false});
  }
  function backToMap() {
    stopLessonAudio();flow.hold();setFilm(false);setWord(null);setMiss(null);setStarted(false);
  }
  if(countryMap && !started)return <UruguayTripBoard locale={locale} arrival={{
    current:draft.step+1,total:route.length,returning:hasStartedTrip,done,
    title:scene?.title??t("Ta première sortie","Your first outing","Tu primera salida"),
    enter:()=>begin(!readInsteadPreferred()),
  }}/>;
  if(draft.closed && !mapHref)return <button type="button" data-uy-resume className={chip+" my-3 inline-flex items-center gap-2"} onClick={()=>move(draft.step,{closed:false,answered:draft.answered})}><MapPin size={18}/>Montevideo · {done?t("Mon carnet","My notebook","Mi cuaderno"):t("Reprendre l’escale","Resume the stop","Retomar la visita")}</button>;
  if(!started && scene)return <section className="mx-auto max-w-2xl overflow-hidden bg-white text-teal-950">
    <div className={place?"aspect-video w-full":"aspect-[2/1] w-full"}>{pictureElement}</div>
    <div className="space-y-3 p-5"><p className="text-sm font-semibold">Uruguay · Montevideo</p><h2 lang="es" className="font-serif text-3xl">{scene.title}</h2>
    <div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={()=>begin(!readInsteadPreferred())}><Play size={18}/>{draft.step||draft.answered?t("Reprendre la visite","Resume visit","Retomar la visita"):t("Commencer la visite","Start visit","Empezar la visita")}</button>
    <button type="button" className={chip} onClick={()=>begin(false)}>{t("Sans voix","Without narration","Sin narración")}</button></div></div></section>;
  const content = <section data-uy-arrival={id} aria-label={t("Escale à Montevideo","Montevideo stop","Escala en Montevideo")} className="mx-auto mb-6 max-w-2xl overflow-hidden border-b border-stone-200 bg-white text-stone-900">
    <div className="relative isolate bg-teal-950">
      {film && id==="arrival" ? <><video ref={video} controls playsInline autoPlay preload="none" poster="/companion/travel/films/departure.webp" src="/companion/travel/films/departure.mp4" onEnded={()=>setFilm(false)} onError={()=>setFilm(false)} className="aspect-[2/1] w-full object-contain"/>
        <button className="absolute right-2 top-2 min-h-11 rounded-lg bg-white px-3 text-sm font-bold text-teal-950" onClick={()=>setFilm(false)}>{t("Passer le vol","Skip flight","Saltar el vuelo")}</button></>
        : <div className={"relative overflow-hidden "+(place?"aspect-video":"h-44 sm:h-60")}>
          {pictureElement}
          {(id==="coast"||id==="nature"||id==="food")&&<SoundPostcard key={id} file={id==="food"?"parrilla-fire":"rambla-wash"} label={id==="food"?t("Le feu","The fire","El fuego"):t("Le clapotis","Water on the shore","El agua en la orilla")}/>}
          {id==="arrival"&&<div className="absolute inset-y-2 left-3 flex items-center rounded-lg bg-white/95 px-3">
            <Image src={photoRoot+"map.svg"} width={100} height={140} alt={t("Uruguay en Amérique du Sud, Montevideo sur la côte sud","Uruguay in South America, Montevideo on the southern coast","Uruguay en América del Sur, Montevideo en la costa sur")} className="h-full w-auto py-2"/></div>}
          {id==="arrival"&&<button className="absolute bottom-3 right-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 font-bold text-teal-950" onClick={()=>{stopLessonAudio();setFilm(true);}}><Play size={17}/>{t("Voir le vol","Watch the flight","Ver el vuelo")}</button>}
        </div>}
    </div>
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 text-sm"><span className="font-bold text-teal-800">{place??"URUGUAY"} · {draft.step+1}/{route.length}</span>
        {countryMap ? <button className="es-text" onClick={backToMap}>{t("Carte du cours","Course map","Mapa del curso")}</button> : mapHref ? <Link className="es-text" href={mapHref}>{t("Carte du cours","Course map","Mapa del curso")}</Link> : <button className="min-h-11 underline" onClick={()=>move(draft.step,{closed:true,answered:draft.answered})}>{t("Voir le parcours","Go to course","Ver el recorrido")}</button>}</div>
      <h2 ref={title} tabIndex={-1} lang={scene?"es":locale} className="font-serif text-3xl text-teal-950">{scene?.title??(done?t("Mon carnet de Montevideo","My Montevideo notebook","Mi cuaderno de Montevideo"):t("Ta première sortie","Your first outing","Tu primera salida"))}</h2>
      {id==="choose" && <div className="grid gap-2">{options.map(i=><button key={i} className={chip} onClick={()=>{if(!started)begin(!readInsteadPreferred());move(5,{interest:i});}}><span className="text-sm text-teal-800">{interestLabels[i][locale]}</span><br/><span lang="es">{scenes[i].title}</span></button>)}</div>}
      {scene && cue && id!=="choose" && id!=="done" && <>
        <div className="flex items-start gap-3">
          {cue.voice==="yoppo" && <Image src="/companion/travel/companion-travel-teacher-ready.png" width={64} height={64} alt="Yoppo" className="h-16 w-16 shrink-0 object-contain"/>}
          <div><p className="mb-1 text-sm font-bold text-teal-800">{voices[cue.voice].label[locale]}</p>
            <p className="text-lg leading-relaxed" lang="es">{phrases[id].es}</p></div></div>
        <AudioLine id={id} locale={locale} autoPlay={autoVoice&&!draft.answered&&!film} playbackElement={playbackElement}
          onListen={()=>setUnavailable(false)} onUnavailable={()=>{setUnavailable(true);flow.hold();}}/>
        {locale!=="es"&&<details key={id}><summary className="w-fit cursor-pointer py-2 text-sm underline">{voices[cue.voice].translation[locale]}</summary><p lang={locale}>{phrases[id][locale]}</p></details>}
      </>}
      {((scene?.words.length??0)>0||done)&&<div>
        <p className="mb-2 text-sm font-semibold">{done?t("Les mots de ton voyage","Words from your trip","Las palabras de tu viaje"):t("Vocabulaire de la scène","Scene vocabulary","Vocabulario de la escena")}</p>
        <div className="flex flex-wrap gap-2">{(done?reviewWords:scene!.words).map(k=>{
          const Icon=symbols[k as keyof typeof symbols]??BookOpen;
          return <button type="button" key={k} lang="es" className={chip+" inline-flex items-center gap-2"} aria-pressed={word===k} onClick={()=>{stopLessonAudio();setWord(word===k?null:k);}}><Icon aria-hidden size={17}/>{phrases[k].es}</button>;
        })}</div>{word&&<div className="mt-3 border-l-4 border-teal-600 pl-3"><dl className="mb-1"><dt lang="es" className="font-semibold">{phrases[word].es}</dt>{locale!=="es"&&<dd lang={locale}>{phrases[word][locale]}</dd>}</dl><AudioLine id={word} locale={locale} autoPlay={autoVoice} playbackElement={playbackElement}/></div>}
      </div>}
      {scene&&cue&&<fieldset className="border-t border-stone-200 pt-2"><legend lang={locale} className="pr-2 font-bold">{cue.task[locale]}</legend>
        <div className="grid gap-3">{scene.choices.map((answer,i)=>{
          const Picture=id==="return"?[Luggage,KeyRound,DoorOpen][i]:null;
          return <button type="button" key={answer} data-journey-option aria-pressed={draft.answered?i===scene.answer:i===miss} lang="es" disabled={draft.answered} className={chip+(draft.answered&&i===scene.answer?" border-teal-800 bg-teal-50":i===miss?" border-red-700 bg-red-50":"")} onClick={event=>{
            if(!acceptPracticeTap(event.detail))return;
            setMiss(i!==scene.answer?i:null);
            if(i!==scene.answer){effects.step();return;}
            save({answered:true});feedback.correct(id);if(!unavailable)flow.arm();
          }}>{Picture&&<Picture size={32} className="mx-auto text-teal-800" aria-hidden/>}<span className={Picture&&!draft.answered?"sr-only":""}>{answer}</span></button>;
        })}</div>
        <p aria-live="polite" className="mt-2 text-sm font-semibold">{draft.answered?t("Bien compris.","You got it.","¡Eso es!"):miss!==null?t("Pas tout à fait. Réécoute ou réessaie.","Not quite. Listen again or retry.","No del todo. Escuchá o probá otra vez."):""}</p>
      </fieldset>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {draft.step>0&&<button aria-label={t("Revenir à l’étape précédente","Previous stop","Volver al paso anterior")} className={chip} onClick={()=>move(draft.step-1)}><ArrowLeft size={19}/></button>}

        {done && mapHref && (countryMap ? <button className={primary} onClick={backToMap}>{t("Retrouver ma carte","Return to my map","Volver a mi mapa")}<ArrowRight size={17}/></button> : <Link className={primary} href={mapHref}>{t("Retrouver ma carte","Return to my map","Volver a mi mapa")}<ArrowRight size={17}/></Link>)}
        {done&&!mapHref&&<button className={primary} onClick={()=>move(7,{closed:true})}>{t("Retrouver ma carte","Return to my map","Volver a mi mapa")}<ArrowRight size={17}/></button>}
      </div>
      {done&&<><button className="min-h-11 text-sm underline" onClick={()=>move(0)}>{t("Rejouer l’arrivée","Replay the arrival","Repetir la llegada")}</button>
        <button className="ml-3 min-h-11 text-sm underline" aria-expanded={notebook} onClick={()=>setNotebook(!notebook)}>{t("Sources et voix","Sources and voice","Fuentes y voz")}</button>
        {notebook&&<><p className="text-sm">Ministerio de Turismo del Uruguay · UNESCO (Candombe). Rambla: Adriano Pesce (PD); Candombe: Larrycox54 (CC0); Asado: Gonzalo Velasco (<a href="https://creativecommons.org/licenses/by/3.0/" className="underline">CC BY 3.0</a>). Natural Earth. <Volume2 className="inline-block" size={14}/> {t("Voix de synthèse espagnole","Synthetic Spanish voice","Voz sintética en español")} · Valeria (ElevenLabs).</p>
          <p className="text-sm font-semibold">{t("Photos des escales (recadrées)", "Stop photos (cropped)", "Fotos de las paradas (recortadas)")}</p>
          <ul className="space-y-1 text-sm">{Object.values(landmarkPhotos).map(photo=><li key={photo.file}>
            <a href={photo.original} className="underline" lang="es">{photo.place}</a> · {photo.author} · <a href={photo.licenseUrl} className="underline">{photo.license}</a>
          </li>)}</ul></>}</>}
    </div>
  </section>;
  if (!scene && !countryMap) return content;
  return <JourneyLessonFrame locale={locale} title={t("Escale à Montevideo","Montevideo stop","Escala en Montevideo")} current={draft.step+1} total={route.length}
    onExit={backToMap}
    footer={draft.answered && (flow.pending ? <PracticeAdvanceStatus flow={flow} locale={locale}/> :
      <button type="button" onClick={flow.next}>{t("Poursuivre le voyage","Continue the journey","Seguir el viaje")}</button>)}>{content}</JourneyLessonFrame>;
}
