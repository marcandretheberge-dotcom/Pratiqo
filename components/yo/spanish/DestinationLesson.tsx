"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Pencil } from "lucide-react";
import type { SpanishLevel, Destination } from "@/lib/yo/spanish/destinations";
import { mapPath } from "@/lib/yo/spanish/destinations";
import type { DestinationLesson as Lesson } from "@/lib/yo/spanish/destinationLessons";
import { buildYoLocaleHref, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

type Draft = { spoken?: boolean; answer: string; stage: "write" | "compare" | "done" };
const blank: Draft = { answer: "", stage: "write" };
function load(key: string): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (typeof saved?.answer === "string" && ["write","compare","done"].includes(saved.stage)) return saved;
  } catch { /* A private session still works in memory. */ }
  return blank;
}

export function DestinationLesson({ id, level, locale, lesson, activityId }: { id: Destination; level: SpanishLevel; locale: YoLocale; lesson: Lesson; activityId?: string }) {
  const key = "yopratiqo:destinations:v1:" + id + ":" + level + (activityId ? ":" + activityId : "");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(true);
  const label = (fr: string, en: string, es: string) => ({fr,en,es})[locale];
  useEffect(() => { const frame = requestAnimationFrame(() => setDraft(load(key))); return () => cancelAnimationFrame(frame); }, [key]);
  function update(next: Draft) {
    setDraft(next);
    try { localStorage.setItem(key, JSON.stringify(next)); setSaved(true); } catch { setSaved(false); }
  }
  if (!draft) return <p role="status">{label("Ouverture de la mission…","Opening mission…","Abriendo la misión…")}</p>;
  const spokenLabel = label("Réponse donnée à voix haute", "Answered aloud", "Respuesta dada en voz alta");
  return <div className="es-work">
    {draft.stage === "done" ? <>
      <h2 className="es-complete"><Check size={22} aria-hidden/>{label("Mission terminée", "Mission complete", "Misión terminada")}</h2>
      <p lang={draft.spoken ? locale : "es"} className="es-answer">{draft.spoken ? spokenLabel : draft.answer}</p>
      <Link className="es-primary" href={buildYoLocaleHref(mapPath(id, level), locale)}>{label("Retour à la carte","Back to the map","Volver al mapa")}<ArrowRight size={17}/></Link>
      <button className="es-text" onClick={() => update({...draft, stage:"write"})}>{label("Revoir ma réponse","Revisit my response","Revisar mi respuesta")}</button>
    </> : <>
      <blockquote lang="es">{lesson.voice}</blockquote>
      <p>{t(lesson.task, locale)}</p>
      {draft.stage === "write" ? <form onSubmit={event => { event.preventDefault(); if (draft.answer.trim()) update({...draft, spoken:false, stage:"compare"}); }}>
        <label htmlFor="es-answer">{label("Ta réponse en espagnol", "Your response in Spanish", "Tu respuesta en español")}</label>
        <textarea id="es-answer" lang="es" rows={4} required maxLength={4000} value={draft.answer} onChange={event => update({...draft, answer:event.target.value})}/>
        <button className="es-primary" disabled={!draft.answer.trim()}>{label("Comparer ma réponse","Compare my response","Comparar mi respuesta")}<ArrowRight size={17}/></button>
        <button type="button" className="es-text" onClick={() => update({...draft, spoken:true, stage:"compare"})}>
          {label("J’ai répondu à voix haute · comparer", "I answered aloud · compare", "Respondí en voz alta · comparar")}
        </button>
      </form> : <div className="es-review">
        <h2>{label("Ta réponse","Your response","Tu respuesta")}</h2><p lang={draft.spoken ? locale : "es"} className="es-answer">{draft.spoken ? spokenLabel : draft.answer}</p>
        <h2>{label("Une réponse possible","One possible response","Una respuesta posible")}</h2><p lang="es">{lesson.model}</p>
        <button className="es-text" onClick={()=>update({...draft,stage:"write"})}><Pencil size={15}/>{label("Modifier ma réponse","Edit my response","Editar mi respuesta")}</button>
        <button className="es-primary" onClick={()=>update({...draft,stage:"done"})}>{label("Terminer la mission","Finish mission","Terminar la misión")}<Check size={17}/></button>
      </div>}
    </>}
    {!saved && <p role="status">{label("Ta réponse est gardée seulement pendant cette visite.","Your response is kept only for this visit.","Tu respuesta se guarda solo durante esta visita.")}</p>}
  </div>;
}
