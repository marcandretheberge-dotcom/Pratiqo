"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Flag, LockKeyhole, MapPin, MessageCircle, Pencil, Plane, Ship, TrainFront } from "lucide-react";
import type { YoLocale } from "@/lib/yo/types";
import { adventureCopy } from "@/lib/yo/adventure";
import { mapChapters, mapStopPosition, mapProgressRevision, parseMapBookmark, type MapBookmark, type MapDestination, type WorldMapModel } from "@/lib/yo/worldMap";
import { MapTraveler } from "./MapTraveler";
import { roadPath, roadPoint } from "./roadGeometry";
import { roadForChapter } from "./worldRoads";
import { TravelAtlas } from "./TravelAtlas";
import { atlasPlace } from "@/lib/yo/travelAtlas";
import { WorldScenery } from "./WorldScenery";
import { SpanishJourneyPlate } from "./SpanishJourneyPlate";
import { RegionalJourneyPlate } from "./RegionalJourneyPlate";
import { regionalPlate } from "./regionalJourneys";
import { spanishItineraryPlace, spanishJourneyPlates } from "./spanishJourneyPlates";
import { worldMapStyles } from "./worldMapStyles";
import { CourseStudyPlan } from "../CourseStudyPlan";

const copy = {
  fr: { map: "Mon voyage avec Yoppo", continue: "Continuer", explore: "Explorer", chapter: "Étapes", previous: "Étapes précédentes", next: "Étapes suivantes", loading: "Yoppo prépare la carte…", locked: "Termine les étapes précédentes pour continuer." },
  en: { map: "My journey with Yoppo", continue: "Continue", explore: "Explore", chapter: "Stops", previous: "Previous stops", next: "Next stops", loading: "Yoppo is preparing the map…", locked: "Complete the earlier steps to continue." },
  es: { map: "Mi viaje con Yoppo", continue: "Continuar", explore: "Explorar", chapter: "Etapas", previous: "Etapas anteriores", next: "Etapas siguientes", loading: "Yoppo prepara el mapa…", locked: "Completa las etapas anteriores para continuar." },
};

// Keep both scripts on the Korean map and a localized name in the native picker.
const koreanChapters = {
  fr: ["Séoul", "Séoul → Busan", "Busan"],
  en: ["Seoul", "Seoul → Busan", "Busan"],
  es: ["Seúl", "Seúl → Busan", "Busan"],
};

type Props = { model: WorldMapModel; locale: YoLocale; ready?: boolean; active?: boolean;
  href?: (id: string) => string; onContinue?: (id: string) => void; studyLanguage?: string };

/** Browsing is isolated from the course ledger. A city tap never runs a lesson action. */
export function WorldJourneyMap({ model, locale, ready = true, active = true, href, onContinue, studyLanguage }: Props) {
  const c = copy[locale], key = `yo.map-view.v2.${model.id}`, legacyKey = `yo.map-view.v1.${model.id}`;
  const [view, setView] = useState<MapBookmark | null>(null);
  const latestModel = useRef(model);
  useLayoutEffect(() => { latestModel.current = model; }, [model]);
  const bookmark = useRef<MapBookmark | null>(null);
  useEffect(() => {
    if (!ready) return;
    const m = latestModel.current;
    const groups = mapChapters(m);
    const chapter = Math.max(0,groups.findIndex(group=>group.some(d=>d.id===m.guideId && d.accessible)));
    const group = groups[chapter] ?? [], index = Math.max(0, group.findIndex(d=>d.id===m.guideId && d.accessible));
    let saved: MapBookmark | null = null;
    try { const raw = sessionStorage.getItem(key); saved = raw === null ? parseMapBookmark(sessionStorage.getItem(legacyKey),m,true) : parseMapBookmark(raw,m); } catch { /* Browsing still works without storage. */ }
    const initial = saved ?? { revision: mapProgressRevision(m), destinationId: group[index]?.id, chapter, position: mapStopPosition(index,group.length) };
    bookmark.current = initial;
    setView(initial);
    const persist = () => { try { if (bookmark.current) sessionStorage.setItem(key, JSON.stringify(bookmark.current)); } catch { /* Cosmetic only. */ } };
    const onBackground = () => { if (document.hidden) persist(); };
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", onBackground);
    return () => { persist(); window.removeEventListener("pagehide", persist); document.removeEventListener("visibilitychange", onBackground); };
  }, [key, legacyKey, ready]);

  if (!ready || !view) return <section className="yo-shared-map-loading" aria-busy="true"><style>{worldMapStyles}</style><p role="status">{c.loading}</p></section>;
  const groups = mapChapters(model);
  const revision = mapProgressRevision(model);
  const sameGuide = view.revision === revision;
  const chapter = sameGuide ? view.chapter : Math.max(0,groups.findIndex(g=>g.some(d=>d.id===model.guideId && d.accessible)));
  const destinations = groups[chapter] ?? [];
  const selected = destinations.find(d => d.id === (sameGuide ? view.destinationId : model.guideId) && d.accessible)
    ?? destinations.find(d => d.accessible);
  const selectedIndex = selected ? mapStopPosition(destinations.indexOf(selected),destinations.length) : -1;
  const intro = model.id.startsWith("intro:");
  const staged = model.destinations.some(d=>d.entryStep);
  const spanish = model.world==="spanish" && intro && staged
    ? spanishJourneyPlates[chapter] : undefined;
  const regional = !intro || staged ? regionalPlate(model.world,chapter,intro) : undefined;
  const travelPlate = spanish ?? regional;
  const road = travelPlate?.road ?? roadForChapter(model.world,chapter);
  const count = groups.length;
  const first = model.destinations.indexOf(destinations[0]) + 1;
  const atlasStop = selected ?? destinations[0];
  const place = atlasPlace(model.world,atlasStop?.id,undefined,intro);
  const itinerary = spanish ? spanishItineraryPlace(chapter,selectedIndex) : regional && place.kind!=="culture"
    ? {country:regional.country,pin:selectedIndex===3 ? regional.to : regional.from} : undefined;
  const worldLabel = travelPlate?{fr:"Carte",en:"Map",es:"Mapa"}[locale]:{fr:"Monde",en:"World",es:"Mundo"}[locale];
  const chooseLabel = {fr:"Choisir un monde",en:"Choose a world",es:"Elegir un mundo"}[locale];
  const target = selected?.href ?? (selected && href ? href(selected.id) : undefined);

  function remember(next: MapBookmark) {
    bookmark.current = next; setView(next);
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Never block navigation for a cosmetic preference. */ }
  }
  function select(destination: MapDestination) {
    if (!destination.accessible || destination.id === selected?.id) return;
    remember({ revision, destinationId: destination.id, chapter, position: bookmark.current?.position ?? selectedIndex });
  }
  function changeChapter(next: number) {
    const group = groups[next], first = group.find(d => d.accessible);
    remember({ revision, destinationId: first?.id, chapter: next, position: mapStopPosition(Math.max(0,group.findIndex(d => d.id === first?.id)),group.length) });
  }
  function savePosition(position: number) {
    bookmark.current = { revision, destinationId: selected?.id, chapter, position };
    // Persist arrival before the OS can terminate the app; do not write every frame.
    if (position === selectedIndex) {
      try { sessionStorage.setItem(key, JSON.stringify(bookmark.current)); } catch { /* Browsing remains available. */ }
    }
  }

  return <section data-shared-world-map={model.id} data-canonical-guide={model.guideId} data-yoppo-position={model.guideId} data-selected-destination={selected?.id} aria-label={c.map} className="yo-shared-world-map">
    <style>{worldMapStyles}</style>
    <header className="yo-shared-map-heading"><p>{c.map}</p><h2>{model.title[locale]}</h2>
      <nav aria-label={c.chapter}>
        {count > 1 && <button type="button" aria-label={c.previous} disabled={chapter === 0} onClick={() => changeChapter(chapter - 1)}><ChevronLeft size={20}/></button>}
        <div className="yo-map-chapter-picker">
          {count>1?<select aria-label={chooseLabel} value={chapter} onChange={e=>changeChapter(Number(e.target.value))}>
            {groups.map((group,i)=>{
              const plate = spanish ? spanishJourneyPlates[i] : regional && regionalPlate(model.world,i,intro);
              const title = model.world === "korean" ? koreanChapters[locale][i]
                : regional?.world === "portuguese" && i === 1 ? "Rio → Salvador" : plate?.title;
              return <option key={group[0].id} value={i}>{title ?? `${worldLabel} ${i+1}`}</option>;
            })}
          </select>:<strong>{worldLabel} 1</strong>}
          <small>{c.chapter} {first}–{first + destinations.length - 1}/{model.destinations.length}</small>
        </div>
        {count > 1 && <button type="button" aria-label={c.next} disabled={chapter === count - 1} onClick={() => changeChapter(chapter + 1)}><ChevronRight size={20}/></button>}
      </nav>
      <TravelAtlas world={model.world} locale={locale} stop={atlasStop?.id} intro={intro} photo={atlasStop?.photo}
        itinerary={itinerary}/>
    </header>
    <div className="yo-shared-atlas" data-map-chapter={chapter} data-journey-plate={travelPlate?chapter+1:undefined}>
      {regional?<RegionalJourneyPlate plate={regional} locale={locale} count={count} nextLocked={!groups[chapter+1]?.some(d=>d.accessible)}/>:spanish?<SpanishJourneyPlate chapter={chapter} locale={locale} nextLocked={!groups[chapter+1]?.some(d=>d.accessible)}/>:
        <WorldScenery world={model.world} country={atlasPlace(model.world,atlasStop?.id).country} chapter={chapter} regionChapter={model.world==="spanish" && model.destinations.some(d=>d.entryStep) ? Math.max(0,chapter-2) : chapter}/>}
      <svg aria-hidden="true" className="yo-shared-road" viewBox={`0 0 ${road.width} ${road.height}`}>
        {travelPlate ? road.segments.map((segment,i)=>{
          const mode=travelPlate.modes[i],d=roadPath({...road,segments:[segment]});
          return <g key={i} data-leg-mode={mode} fill="none" strokeLinecap="round">
            {mode==="walk"?<><path d={d} stroke="#8c775c" strokeWidth="8"/><path d={d} stroke="#fff3d2" strokeWidth="5.5"/></>:
              mode==="rail"?<><path d={d} stroke="#7c6555" strokeWidth="9" strokeDasharray="1 6"/><path d={d} stroke="#655e54" strokeWidth="5"/><path d={d} stroke="#f6e6c7" strokeWidth="2.5"/></>:
              <><path d={d} stroke="#fff7df" strokeWidth="5" strokeDasharray="2 8"/><path d={d} stroke={mode==="ferry"?"#296776":"#476e70"} strokeWidth="2.8" strokeDasharray="2 8"/></>}
          </g>;
        }):<><path d={roadPath(road)} fill="none" stroke="#627260" strokeWidth="14" opacity=".36" strokeLinecap="round"/>
        <path d={roadPath(road)} fill="none" stroke="#fff4cd" strokeWidth="11" strokeLinecap="round"/>
        <path d={roadPath(road)} fill="none" stroke="#a36b39" strokeWidth="2.5" strokeDasharray="3 6" strokeLinecap="round"/></>}
        {destinations.map((d,i)=>{
          const [x,y]=roadPoint(mapStopPosition(i,destinations.length),road);
          return <circle key={d.id} cx={x} cy={y} r="8" stroke="#fff6d8" strokeWidth="3" fill={d.id===selected?.id?"#ba572c":d.accessible?"#256b58":"#758278"}/>;
        })}
      </svg>
      <MapTraveler key={chapter} index={selectedIndex} locale={locale} road={road} active={active} modes={travelPlate?.modes}
        initialPosition={sameGuide && view.chapter === chapter ? view.position : selectedIndex} onPosition={savePosition}/>
      <ol className="yo-shared-destinations">{destinations.map((d, i) => {
        const point = roadPoint(mapStopPosition(i,destinations.length), road);
        const StepIcon=!intro && regional?BookOpen:d.id==="intro-final"?Flag:chapter>=3?MapPin:i===0?Flag:i===1?MessageCircle:Pencil;
        return <li key={d.id} style={{ left: `${point[0] / road.width * 100}%`, top: `${point[1] / road.height * 100}%` }}
          data-journey-unit={d.id} data-unlocked={d.accessible} data-destination-state={d.state} aria-current={d.id === model.guideId ? "step" : undefined}>
          <button type="button" disabled={!d.accessible} onClick={() => select(d)} aria-pressed={selected?.id === d.id}
            title={travelPlate?(d.place ?? d.title)[locale]:undefined}
            aria-label={`${c.explore} ${(d.place ?? d.title)[locale]} · ${adventureCopy[locale].states[d.state]}`}>
            {travelPlate?<><StepIcon size={16} aria-hidden/>{!d.accessible?<LockKeyhole className="yo-node-state" size={11} aria-hidden/>:
              (d.state==="mastered"||d.state==="completed")?<Check className="yo-node-state" size={11} aria-hidden/>:null}</>:
              <>{!d.accessible ? <LockKeyhole size={14} aria-hidden/> : d.state === "mastered" || d.state === "completed" ? <Check size={14} aria-hidden/> : null}
              <span>{(d.place ?? d.title)[locale]}</span></>}
          </button>
        </li>;
      })}</ol>
    </div>
    <div className="yo-shared-map-action">
      {travelPlate&&<p className="yo-itinerary-caption">{travelPlate.modes.includes("ferry")?<Ship size={16}/>:travelPlate.modes.includes("flight")?<Plane size={16}/>:travelPlate.modes.includes("rail")?<TrainFront size={16}/>:<MapPin size={16}/>}
        {{fr:"Itinéraire illustré",en:"Illustrated itinerary",es:"Itinerario ilustrado"}[locale]} · {travelPlate.title}</p>}
      {selected ? <><p className="yo-shared-status">{adventureCopy[locale].states[selected.state]}</p><h3>{selected.title[locale]}</h3><p>{selected.goal[locale]}</p>
        {studyLanguage && <CourseStudyPlan language={studyLanguage} locale={locale}/>}
        {onContinue ? <button type="button" className="yo-shared-continue" onClick={() => { if (selected.accessible) onContinue(selected.id); }}>{c.continue}<ArrowRight size={19} aria-hidden/></button>
          : target ? <Link prefetch={false} href={target} className="yo-shared-continue">{c.continue}<ArrowRight size={19} aria-hidden/></Link> : null}
      </> : <p>{c.locked}</p>}
    </div>
  </section>;
}
