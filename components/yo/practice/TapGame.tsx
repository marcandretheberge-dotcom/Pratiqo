"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Layers, Puzzle, RotateCcw, Undo2 } from "lucide-react";
import { scrambleItalianItems } from "@/lib/yo/italian/italianModuleLogic";
import { t } from "@/lib/yo/localize";
import type { TapRound } from "@/lib/yo/practice/tapRounds";
import type { YoLocale } from "@/lib/yo/types";

type Progress = { position: number; review: number[] };
const start: Progress = { position: 0, review: [] };

function restore(key: string, size: number): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(key) || "null");
    if (p && Array.isArray(p.review) && p.review.length <= size && new Set(p.review).size === p.review.length &&
      p.review.every((n: number) => Number.isInteger(n) && n >= 0 && n < size) &&
      Number.isInteger(p.position) && p.position >= 0 && p.position <= size + p.review.length) return p;
  } catch { /* Storage is optional. */ }
  return start;
}

export function TapGame({ rounds, gameId, language, locale, onComplete }: {
  rounds: TapRound[]; gameId: string; language: string; locale: YoLocale;
  /** Called once each time every round (and every round to review) has been answered correctly. */
  onComplete?: () => void;
}) {
  const key = "yopratiqo:tap-game:v1:" + gameId;
  const [progress, setProgress] = useState(start);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [memoryOnly, setMemoryOnly] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  useEffect(() => {
    function sync() {
      setProgress(restore(key, rounds.length));
      setCorrect(null);
      setPicked([]);
      setReady(true);
    }
    const frame = requestAnimationFrame(sync);
    function storageChanged(event: StorageEvent) {
      if (event.key === key || event.key === null) sync();
    }
    window.addEventListener("storage", storageChanged);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", storageChanged);
    };
  }, [key, rounds.length]);
  useEffect(() => {
    if (focusNext.current) {
      heading.current?.focus();
      focusNext.current = false;
    }
  }, [progress.position]);
  const label = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  const { position, review } = progress;
  const total = rounds.length + review.length;
  const complete = ready && position >= total;
  const completed = useRef(onComplete);
  useEffect(() => { completed.current = onComplete; }, [onComplete]);
  useEffect(() => { if (complete) completed.current?.(); }, [complete]);
  const index = position < rounds.length ? position : review[position - rounds.length];
  const round = rounds[index];
  function save(next: Progress) {
    setProgress(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setMemoryOnly(true); }
  }
  function check(ok: boolean) {
    setCorrect(ok);
    if (!ok && position < rounds.length && !review.includes(index)) save({ position, review: [...review, index] });
  }
  function move(next: Progress) {
    focusNext.current = true;
    setPicked([]); setCorrect(null); save(next);
  }
  const words = rounds.filter(r => r.kind === "word");
  if (position >= total) return <section className="yo-tap yo-tap-complete">
    <Check size={25} aria-hidden/><h2 ref={heading} tabIndex={-1}>{label("Partie terminée", "Round complete", "Juego completado")}</h2>
    {words.length > 0 && <dl>{words.map(r => r.kind === "word" && <div key={r.answer}><dt lang={language}>{r.answer}</dt><dd>{t(r.prompt, locale)}</dd></div>)}</dl>}
    <button type="button" className="yt-main" onClick={() => move(start)}><RotateCcw size={17}/>{label("Rejouer", "Play again", "Volver a jugar")}</button>
  </section>;

  const ordering = round.kind === "tiles";
  const pool = scrambleItalianItems(ordering ? round.pieces : [round.answer, ...round.alternatives], gameId + ":" + position);
  const model = ordering ? round.pieces.join(" ") : round.answer;
  const title = ordering ? label("Phrase en tuiles", "Phrase tiles", "Frase en fichas")
    : round.kind === "word" ? label("Cartes de vocabulaire", "Vocabulary cards", "Tarjetas de vocabulario") : "Quiz";
  return <section className="yo-tap" aria-label={title}>
    <div className="yt-top"><span>{ordering ? <Puzzle size={17}/> : <Layers size={17}/>} {title}</span>
      <span>{position >= rounds.length ? label("Révision", "Review", "Repaso") + " · " : ""}{position + 1} / {total}</span></div>
    <progress className="yt-progress" value={position + 1} max={total} aria-label={label("Progression dans le jeu","Game progress","Progreso del juego")}/>
    {round.cue && <blockquote lang={language}>{round.cue}</blockquote>}
    <h2 ref={heading} tabIndex={-1}>{t(round.prompt, locale)}</h2>
    {ordering && <div className="yt-assembled" aria-live="polite">
      <span lang={language}>{picked.length ? picked.map(i => pool[i]).join(" ") : "…"}</span>
      <button type="button" disabled={!picked.length || correct !== null} onClick={() => setPicked(picked.slice(0,-1))}
        aria-label={label("Retirer la dernière tuile","Undo last tile","Quitar la última ficha")}><Undo2 size={19}/></button>
    </div>}
    <div className={ordering ? "yt-tiles" : "yt-options"}>
      {pool.map((word, i) => <button type="button" lang={language} key={i} disabled={!ready || correct !== null || (ordering && picked.includes(i))}
        data-selected={picked.includes(i) || undefined} onClick={() => {
          if (ordering) setPicked([...picked, i]);
          else { setPicked([i]); check(word === round.answer); }
        }}>{word}</button>)}
    </div>
    {ordering && correct === null && <button type="button" className="yt-main" disabled={picked.length !== pool.length}
      onClick={() => check(picked.every((p, i) => pool[p] === round.pieces[i]))}>{label("Vérifier","Check","Comprobar")}<Check size={18}/></button>}
    {correct !== null && <div className="yt-result"><p role="status">
      <strong>{correct ? label("Bien joué !", "Well done!", "¡Bien hecho!") : label("La bonne réponse", "Correct answer", "Respuesta correcta")}</strong>
      <span lang={language}>{model}</span></p>
      {correct || position < rounds.length
        ? <button type="button" className="yt-main" onClick={() => move({ position: position + 1, review })}>{label("Continuer", "Continue", "Continuar")}<ArrowRight size={18}/></button>
        : <button type="button" className="yt-main" onClick={() => { setPicked([]); setCorrect(null); }}>{label("Réessayer", "Try again", "Volver a intentar")}<RotateCcw size={17}/></button>}
    </div>}
    {memoryOnly && <small role="status">{label("Progression gardée pour cette visite.", "Progress kept for this visit.", "Progreso guardado durante esta visita.")}</small>}
  </section>;
}
