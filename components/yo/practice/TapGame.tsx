"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Check, Layers, Lightbulb, Puzzle, RotateCcw, Undo2, Volume2, VolumeX, X } from "lucide-react";
import { LearningFeedbackProvider, YoppoAnswerReaction, useAnswerFeedback, useLearningFeedback } from "@/components/yo/feedback/LearningFeedback";
import { PracticeAdvanceStatus, acceptPracticeTap, usePracticeAdvance } from "@/components/yo/learning/PracticeAdvance";
import { scrambleItalianItems } from "@/lib/yo/italian/italianModuleLogic";
import { t } from "@/lib/yo/localize";
import type { TapRound } from "@/lib/yo/practice/tapRounds";
import type { YoLocale } from "@/lib/yo/types";

/**
 * Touch-only practice game shared by destination stops, postcards, feria
 * games and focused practice.
 *
 * Answer loop (aligned with docs/yo/TAP_TO_CHECK.md):
 * - Tapping a choice submits it. Correct: green + check, soft-wood sound,
 *   optional vibration, Yoppo reacts, then the next question comes after
 *   1.2 s ("Rester ici" holds it; the preference is shared with the courses).
 * - Wrong: red + cross, a hint, and the learner taps another choice. A second
 *   miss reveals the answer. A round missed on its first pass comes back at
 *   the end, and an answer found after a miss counts as helped, never as a
 *   first-try success.
 * - Phrase tiles keep one deliberate "Vérifier".
 * - Keys: 1–9 choose, Enter continues, Backspace removes the last tile.
 * Sound, vibration and automatic next follow the learner's existing settings.
 */

type Progress = { position: number; review: number[]; firstTry: number; helped: number; answered: boolean };
const start: Progress = { position: 0, review: [], firstTry: 0, helped: 0, answered: false };

function restore(key: string, size: number): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(key) || "null");
    const count = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= size ? value as number : 0;
    if (p && Array.isArray(p.review) && p.review.length <= size && new Set(p.review).size === p.review.length &&
      p.review.every((n: number) => Number.isInteger(n) && n >= 0 && n < size) &&
      Number.isInteger(p.position) && p.position >= 0 && p.position <= size + p.review.length) {
      return { position: p.position, review: p.review, firstTry: count(p.firstTry), helped: count(p.helped), answered: p.answered === true };
    }
  } catch { /* Storage is optional. */ }
  return start;
}

const CHEERS: Record<string, string[]> = {
  es: ["¡Muy bien!", "¡Eso es!", "¡Genial!"],
  it: ["Bravo!", "Perfetto!", "Ottimo!"],
  fr: ["Bravo !", "Excellent !", "Parfait !"],
  en: ["Great!", "Nice one!", "Spot on!"],
  de: ["Super!", "Toll!", "Genau!"],
  pt: ["Muito bem!", "Isso aí!", "Ótimo!"],
  ja: ["すごい！", "いいね！", "その通り！"],
  zh: ["太棒了！", "很好！", "对了！"],
};
const cheersFor = (language: string) => CHEERS[language.slice(0, 2).toLowerCase()] ?? CHEERS.en;

type TapGameProps = {
  rounds: TapRound[]; gameId: string; language: string; locale: YoLocale;
  /** Called once each time every round (and every round to review) has been answered correctly. */
  onComplete?: () => void;
  /** Encouragements in the learner's target variety, e.g. rioplatense "¡Bárbaro!". */
  cheers?: string[];
};

/** Uses the page's sound and vibration settings when present, or provides them. */
export function TapGame(props: TapGameProps) {
  const feedback = useLearningFeedback();
  return feedback.present ? <TapGameBoard {...props} /> : <LearningFeedbackProvider><TapGameBoard {...props} /></LearningFeedbackProvider>;
}

function TapGameBoard({ rounds, gameId, language, locale, onComplete, cheers }: TapGameProps) {
  const key = "yopratiqo:tap-game:v1:" + gameId;
  const [progress, setProgress] = useState(start);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [misses, setMisses] = useState<number[]>([]);
  /** A wrong choice the hint took away (not a miss). */
  const [removed, setRemoved] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);
  const [cheer, setCheer] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [memoryOnly, setMemoryOnly] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const played = useRef(false);
  const feedback = useLearningFeedback();
  const answer = useAnswerFeedback();

  useEffect(() => {
    function sync() {
      setProgress(restore(key, rounds.length));
      setRevealed(false); setPicked([]); setMisses([]); setRemoved(null);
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
  const complete = ready && rounds.length > 0 && position >= total;
  const firstPass = position < rounds.length;
  const index = firstPass ? position : review[position - rounds.length];
  const round = rounds[index];
  const ordering = round?.kind === "tiles";
  const solved = progress.answered;
  const outcome = solved ? "correct" : revealed ? "revealed" : null;
  const tilesResult = solved ? true : revealed ? false : null;
  const helped = review.includes(index);

  const completed = useRef(onComplete);
  const emit = useRef(feedback.emit);
  useEffect(() => { completed.current = onComplete; emit.current = feedback.emit; }, [onComplete, feedback.emit]);
  useEffect(() => {
    if (!complete) return;
    completed.current?.();
    if (played.current) emit.current(`${gameId}:done:${run}`, "stamp");
  }, [complete, gameId, run]);

  function save(next: Progress) {
    setProgress(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setMemoryOnly(true); }
  }
  function move(next: Progress) {
    focusNext.current = true;
    setPicked([]); setMisses([]); setRemoved(null); setRevealed(false); setCheer(null);
    save(next);
  }
  function goNext() {
    if (!solved && !(firstPass && revealed)) return;
    move({ ...progress, position: position + 1, answered: false });
  }
  function afterReveal() {
    if (firstPass) goNext();
    else move(progress); // Retry this review round. Only a correct answer may advance it.
  }
  const flow = usePracticeAdvance({ token: `${gameId}:${run}:${position}`, correct: solved, paused: !ready, onNext: goNext });

  /** A correct answer: sound, vibration, Yoppo, stats and in-game encouragement. */
  function succeed() {
    if (solved) return;
    played.current = true;
    answer.correct(`${gameId}:${run}:${position}`);
    flow.arm();
    const stats = firstPass ? (helped ? { helped: progress.helped + 1 } : { firstTry: progress.firstTry + 1 }) : {};
    save({ ...progress, ...stats, answered: true });
    const nextStreak = helped ? 0 : streak + 1;
    setStreak(nextStreak);
    const pool = cheers?.length ? cheers : cheersFor(language);
    setCheer(nextStreak > 0 && nextStreak % 3 === 0 ? pool[(nextStreak / 3 - 1) % pool.length] : null);
  }
  /** A first miss on the first pass sends the round to the end-of-game review. */
  function requeue() {
    if (firstPass && !review.includes(index)) save({ ...progress, review: [...review, index] });
  }

  const words = rounds.filter(r => r.kind === "word");
  if (complete || !round) {
    const scored = Math.min(progress.firstTry, rounds.length);
    return <section className="yo-tap yo-tap-complete">
      <Check size={25} aria-hidden/><h2 ref={heading} tabIndex={-1}>{label("Partie terminée", "Round complete", "Juego completado")}</h2>
      <p className="yt-summary" role="status">
        <strong>{scored} / {rounds.length}</strong> {label("du premier coup", "on the first try", "al primer intento")}
        {progress.helped > 0 && <span> · {progress.helped} {label("avec un indice", "with a hint", "con una pista")}</span>}
      </p>
      {words.length > 0 && <dl>{words.map(r => r.kind === "word" && <div key={r.answer}><dt lang={language}>{r.answer}</dt><dd>{t(r.prompt, locale)}</dd></div>)}</dl>}
      <button type="button" className="yt-main" onClick={() => { setRun(n => n + 1); setStreak(0); move(start); }}><RotateCcw size={17}/>{label("Rejouer", "Play again", "Volver a jugar")}</button>
    </section>;
  }

  const pool = scrambleItalianItems(ordering ? round.pieces : [round.answer, ...round.alternatives], gameId + ":" + position);
  const model = ordering ? round.pieces.join(" ") : round.answer;
  const title = ordering ? label("Phrase en tuiles", "Phrase tiles", "Frase en fichas")
    : round.kind === "word" ? label("Cartes de vocabulaire", "Vocabulary cards", "Tarjetas de vocabulario") : "Quiz";
  const hint = !ordering && misses.length > 0 && outcome === null
    ? (round.hint ? t(round.hint, locale) : removed !== null
      ? label("J'ai retiré une mauvaise réponse.", "One wrong answer is gone.", "Quité una respuesta incorrecta.")
      : label("Compare les réponses : un détail change.", "Compare the answers: one detail changes.", "Compara las respuestas: cambia un detalle."))
    : null;

  function choose(i: number, detail = 1) {
    if (!ready || ordering || outcome || misses.includes(i) || i === removed || !acceptPracticeTap(detail)) return;
    if (pool[i] === model) { succeed(); return; }
    played.current = true;
    const nextMisses = [...misses, i];
    setMisses(nextMisses); setStreak(0); setCheer(null);
    if (nextMisses.length === 1) {
      requeue();
      // Without an authored hint, take away one more wrong answer, but never the last one.
      const wrongLeft = pool.map((_, n) => n).filter(n => pool[n] !== model && !nextMisses.includes(n));
      if (!round.hint && wrongLeft.length >= 2) setRemoved(wrongLeft[0]);
    }
    // Second miss, or only the answer left: show it and let the learner continue.
    if (nextMisses.length >= 2 || pool.length - nextMisses.length <= 1) setRevealed(true);
  }
  function checkTiles() {
    const pieces = round.kind === "tiles" ? round.pieces : [];
    const ok = picked.every((p, i) => pool[p] === pieces[i]);
    if (ok) succeed();
    else { setRevealed(true); played.current = true; setStreak(0); setCheer(null); requeue(); }
  }
  const optionState = (i: number) => !ordering && outcome && pool[i] === model ? "correct"
    : misses.includes(i) ? "wrong" : i === removed ? "removed" : undefined;

  return <TapKeys onDigit={n => n < pool.length && (ordering ? !picked.includes(n) && tilesResult === null && setPicked([...picked, n]) : choose(n))}
    onEnter={() => { if (solved) flow.next(); else if (revealed) afterReveal(); else if (ordering && picked.length === pool.length) checkTiles(); }}
    onBack={() => { if (ordering && tilesResult === null) setPicked(picked.slice(0, -1)); }}>
    <section className="yo-tap" aria-label={title} data-outcome={solved ? "correct" : outcome === "revealed" || tilesResult === false ? "revealed" : undefined}>
      <div className="yt-top"><span>{ordering ? <Puzzle size={17}/> : <Layers size={17}/>} {title}</span>
        <span className="yt-top-end">
          <span>{firstPass ? "" : label("Révision", "Review", "Repaso") + " · "}{position + 1} / {total}</span>
          {feedback.ready && <button type="button" className="yt-sound" aria-pressed={feedback.sound}
            aria-label={feedback.sound ? label("Couper les sons", "Mute sounds", "Silenciar sonidos") : label("Activer les sons", "Turn sounds on", "Activar sonidos")}
            onClick={() => feedback.set({ sound: !feedback.sound })}>{feedback.sound ? <Volume2 size={17}/> : <VolumeX size={17}/>}</button>}
        </span></div>
      <div className="yt-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={position + (solved ? 1 : 0)}
        aria-label={label("Progression dans le jeu","Game progress","Progreso del juego")}>
        <span style={{ width: `${Math.round(((position + (solved ? 1 : 0)) / Math.max(total, 1)) * 100)}%` }} />
      </div>
      {round.cue && <blockquote lang={language}>{round.cue}</blockquote>}
      <h2 ref={heading} tabIndex={-1}>{t(round.prompt, locale)}</h2>
      {ordering && <div className="yt-assembled" aria-live="polite">
        <span lang={language} className="yt-assembled-text">{picked.length ? picked.map(i => <span key={i} className="yt-placed">{pool[i]}</span>) : "…"}</span>
        <button type="button" disabled={!picked.length || tilesResult !== null} onClick={() => setPicked(picked.slice(0,-1))}
          aria-label={label("Retirer la dernière tuile","Undo last tile","Quitar la última ficha")}><Undo2 size={19}/></button>
      </div>}
      <div className={ordering ? "yt-tiles" : "yt-options"} role="group" aria-label={label("Réponses", "Answers", "Respuestas")}>
        {pool.map((word, i) => {
          const state = optionState(i);
          return <button type="button" lang={language} key={i}
            disabled={!ready || (ordering ? tilesResult !== null || picked.includes(i) : outcome !== null || misses.includes(i) || i === removed)}
            data-selected={(ordering && picked.includes(i)) || undefined} data-state={state}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            onClick={(event: MouseEvent<HTMLButtonElement>) => {
              if (ordering) { if (acceptPracticeTap(event.detail)) setPicked([...picked, i]); }
              else choose(i, event.detail);
            }}>
            {!ordering && i < 9 && <kbd aria-hidden>{i + 1}</kbd>}
            <span>{word}</span>
            {state === "correct" && <Check size={18} aria-hidden className="yt-mark"/>}
            {state === "wrong" && <X size={18} aria-hidden className="yt-mark"/>}
          </button>;
        })}
      </div>
      {ordering && tilesResult === null && <button type="button" className="yt-main" disabled={picked.length !== pool.length}
        onClick={checkTiles}>{label("Vérifier","Check","Comprobar")}<Check size={18}/></button>}

      <div className="yt-live" role="status" aria-live="polite">
        {hint && <p className="yt-hint"><Lightbulb size={18} aria-hidden/><span><strong>{label("Pas tout à fait.", "Not quite.", "Casi.")}</strong> {hint}</span></p>}
        {(solved || outcome === "revealed" || tilesResult === false) && <div className="yt-feedback" data-kind={solved ? "correct" : "revealed"}>
          <p>
            {solved ? <Check size={22} aria-hidden/> : <Lightbulb size={22} aria-hidden/>}
            <span><strong>{solved
              ? (helped ? label("Trouvé !", "Got it!", "¡Lo encontraste!") : label("Bien joué !", "Well done!", "¡Bien hecho!"))
              : label("La bonne réponse", "Correct answer", "Respuesta correcta")}</strong>
              <span lang={language}>{model}</span></span>
          </p>
          {cheer && <p className="yt-cheer" lang={language}>{cheer}</p>}
          <YoppoAnswerReaction revision={answer.reaction} locale={locale}/>
          {revealed && !firstPass
            ? <button type="button" className="yt-main" onClick={afterReveal}>{label("Réessayer", "Try again", "Volver a intentar")}<RotateCcw size={17}/></button>
            : <button type="button" className="yt-main" onClick={solved ? flow.next : afterReveal}>{label("Continuer", "Continue", "Continuar")}<ArrowRight size={18}/></button>}
          {solved && <PracticeAdvanceStatus flow={flow} locale={locale}/>}
        </div>}
      </div>
      {memoryOnly && <small role="status">{label("Progression gardée pour cette visite.", "Progress kept for this visit.", "Progreso guardado durante esta visita.")}</small>}
    </section>
  </TapKeys>;
}

/** Keyboard shortcuts while a game is on screen and the learner is not typing elsewhere. */
function TapKeys({ onDigit, onEnter, onBack, children }: {
  onDigit: (index: number) => void; onEnter: () => void; onBack: () => void; children: ReactNode;
}) {
  const handlers = useRef({ onDigit, onEnter, onBack });
  useEffect(() => { handlers.current = { onDigit, onEnter, onBack }; }, [onDigit, onEnter, onBack]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      const target = event.target as Partial<HTMLElement> | null;
      const element = typeof target?.closest === "function" ? target as HTMLElement : null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        element?.closest("input, textarea, select, [contenteditable=true], dialog")) return;
      if (/^[1-9]$/.test(event.key)) { event.preventDefault(); handlers.current.onDigit(Number(event.key) - 1); }
      // A focused button already handles Enter itself.
      else if (event.key === "Enter" && element?.tagName !== "BUTTON") { event.preventDefault(); handlers.current.onEnter(); }
      else if (event.key === "Backspace") { event.preventDefault(); handlers.current.onBack(); }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return <>{children}</>;
}
