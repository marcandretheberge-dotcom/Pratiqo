"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Bell, BellOff, Check, Layers, Lightbulb, Puzzle, RotateCcw, Ticket, Undo2, X } from "lucide-react";
import { TapFocusDialog } from "./TapFocusDialog";
import { LearningFeedbackProvider, YoppoAnswerReaction, useAnswerFeedback, useLearningFeedback } from "@/components/yo/feedback/LearningFeedback";
import { PracticeAdvanceStatus, acceptPracticeTap, usePracticeAdvance } from "@/components/yo/learning/PracticeAdvance";
import { scrambleItalianItems } from "@/lib/yo/italian/italianModuleLogic";
import { t } from "@/lib/yo/localize";
import { initialTapProgress as start, parseTapProgress, tapProgressKey, type TapProgress as Progress } from "@/lib/yo/practice/tapProgress";
import type { TapRound } from "@/lib/yo/practice/tapRounds";
import type { YoLocale } from "@/lib/yo/types";

/**
 * Touch-only practice game shared by destination stops, postcards, feria
 * games and focused practice.
 *
 * Focus mode separates selection, verification and manual continuation.
 * The embedded player retains its tap-to-check loop:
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

function restore(key: string, size: number): Progress {
  try { return parseTapProgress(localStorage.getItem(key), size); }
  catch { return start; }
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
  readings?: Record<string,string>;
  rounds: TapRound[]; gameId: string; language: string; locale: YoLocale;
  /** Called once each time every round (and every round to review) has been answered correctly. */
  onComplete?: () => void;
  /** Encouragements in the learner's target variety, e.g. rioplatense "¡Bárbaro!". */
  cheers?: string[];
  completion?: ReactNode;
  checkpoint?: boolean;
  singleTap?: boolean;
  focus?: { active: boolean; label: string; passes?: number; speakModelAfterCue?: boolean; open: () => void; close: () => void; audio?: (text: string, onUnavailable: () => void) => ReactNode };
};

/** Uses the page's sound and vibration settings when present, or provides them. */
export function TapGame(props: TapGameProps) {
  const feedback = useLearningFeedback();
  return feedback.present ? <TapGameBoard {...props} /> : <LearningFeedbackProvider><TapGameBoard {...props} /></LearningFeedbackProvider>;
}

function TapGameBoard({ rounds, gameId, language, locale, onComplete, cheers, completion, checkpoint, focus, singleTap = false, readings }: TapGameProps) {
  const gloss = (text:string) => readings?.[text] && <small lang={language.split("-")[0]+"-Latn"} className="block text-sm font-normal">{readings[text]}</small>;
  const key = tapProgressKey(gameId);
  const [progress, setProgress] = useState(start);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [misses, setMisses] = useState<number[]>([]);
  /** A wrong choice the hint took away (not a miss). */
  const [removed, setRemoved] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [tileRetry, setTileRetry] = useState(false);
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
      setRevealed(false); setPicked([]); setSelected(null); setMisses([]); setRemoved(null);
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
    setPicked([]); setSelected(null); setMisses([]); setRemoved(null); setRevealed(false); setTileRetry(false); setCheer(null);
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
  const flow = usePracticeAdvance({ token: `${gameId}:${run}:${position}`, correct: solved, paused: !ready || focus?.active === false, onNext: goNext });

  /** A correct answer: sound, vibration, Yoppo, stats and in-game encouragement. */
  function succeed() {
    if (solved) return;
    played.current = true;
    answer.correct(`${gameId}:${run}:${position}`);
    if (!focus || singleTap) flow.arm();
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
      <p className="yt-summary" role="status" data-testid={checkpoint ? "yo-checkpoint-result" : undefined}>
        {checkpoint ? <>{label("Premières réponses correctes", "Correct on the first try", "Aciertos al primer intento")} · <strong>{scored}/{rounds.length}</strong></>
          : <><strong>{scored} / {rounds.length}</strong> {label("du premier coup", "on the first try", "al primer intento")}</>}
        {progress.helped > 0 && <span> · {progress.helped} {label("avec un indice", "with a hint", "con una pista")}</span>}
      </p>
      {complete && completion}
      {words.length > 0 && <dl>{words.map(r => r.kind === "word" && <div key={r.answer}><dt lang={language}>{r.answer}</dt><dd>{t(r.prompt, locale)}</dd></div>)}</dl>}
      <button type="button" className="yt-main" onClick={() => { focus?.open(); setRun(n => n + 1); setStreak(0); move(start); }}><RotateCcw size={17}/>{label("Rejouer", "Play again", "Volver a jugar")}</button>
    </section>;
  }

  const pool = scrambleItalianItems(ordering ? round.pieces : [round.answer, ...round.alternatives], gameId + ":" + position);
  const model = ordering ? round.pieces.join(" ") : round.answer;
  if (focus && !focus.active) {
    const resume = position > 0 || helped || solved;
    return <button type="button" className="yt-main yt-start" onClick={focus.open} disabled={!ready}>
      {resume ? label("Reprendre l’exercice", "Resume exercise", "Retomar el ejercicio") : label("Commencer l’exercice", "Start exercise", "Empezar el ejercicio")}<ArrowRight size={18} aria-hidden /></button>;
  }
  const title = ordering ? label("Phrase en tuiles", "Phrase tiles", "Frase en fichas")
    : round.kind === "word" ? label("Cartes de vocabulaire", "Vocabulary cards", "Tarjetas de vocabulario") : "Quiz";
  const hint = !ordering && misses.length > 0 && outcome === null
    ? (round.hint ? t(round.hint, locale) : removed !== null
      ? label("J'ai retiré une mauvaise réponse.", "One wrong answer is gone.", "Quité una respuesta incorrecta.")
      : label("Compare les réponses : un détail change.", "Compare the answers: one detail changes.", "Compara las respuestas: cambia un detalle."))
    : null;

  function choose(i: number, detail = 1) {
    if (!ready || ordering || outcome || misses.includes(i) || i === removed || !acceptPracticeTap(detail)) return;
    setSelected(null);
    if (pool[i] === model) { succeed(); return; }
    played.current = true;
    const nextMisses = [...misses, i];
    if (singleTap) feedback.step();
    setMisses(nextMisses); setStreak(0); setCheer(null);
    if (nextMisses.length === 1) {
      requeue();
      // Without an authored hint, take away one more wrong answer, but never the last one.
      const wrongLeft = pool.map((_, n) => n).filter(n => pool[n] !== model && !nextMisses.includes(n));
      if (!round.hint && wrongLeft.length >= 2) setRemoved(wrongLeft[0]);
    }
    // Second miss, or only the answer left: show it and let the learner continue.
    if (!singleTap && (nextMisses.length >= 2 || pool.length - nextMisses.length <= 1)) setRevealed(true);
  }
  function checkTiles(selection = picked) {
    const pieces = round.kind === "tiles" ? round.pieces : [];
    const ok = selection.length === pieces.length && selection.every((p, i) => pool[p] === pieces[i]);
    if (ok) succeed();
    else {
      if (singleTap) { setPicked([]); setTileRetry(true); feedback.step(); } else setRevealed(true);
      played.current = true; setStreak(0); setCheer(null); requeue();
    }
  }
  function pickTile(i: number) {
    const selection = [...picked, i];
    setPicked(selection); setTileRetry(false);
    if (singleTap && selection.length === pool.length) checkTiles(selection);
  }
  const optionState = (i: number) => !ordering && outcome && pool[i] === model ? "correct"
    : misses.includes(i) ? "wrong" : i === removed ? "removed" : focus && i === selected ? "selected" : undefined;

  function pickChoice(i: number, detail = 1) {
    if (!focus || singleTap) return choose(i, detail);
    if (!outcome && !misses.includes(i) && i !== removed && acceptPracticeTap(detail)) setSelected(i);
  }
  const sound = feedback.ready && <button type="button" className="yt-sound" aria-pressed={feedback.sound}
    title={label("Effets sonores", "Sound effects", "Efectos de sonido")}
    aria-label={label("Effets sonores", "Sound effects", "Efectos de sonido")}
    onClick={() => feedback.set({ sound: !feedback.sound })}>{feedback.sound ? <Bell size={18}/> : <BellOff size={18}/>}</button>;
  const progressBar = <div className="yt-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={position + (solved ? 1 : 0)}
    aria-label={label("Progression dans le jeu","Game progress","Progreso del juego")}>
    <span style={{ width: `${Math.round(((position + (solved ? 1 : 0)) / Math.max(total, 1)) * 100)}%` }} /></div>;
  const count = <span>{firstPass ? "" : label("Révision", "Review", "Repaso") + " · "}{position + 1} / {total}</span>;
  const board = <TapKeys onDigit={n => ready && n < pool.length && (ordering ? !picked.includes(n) && tilesResult === null && pickTile(n) : pickChoice(n))}
    onEnter={() => { if (solved) { if (!singleTap || !flow.pending) flow.next(); } else if (revealed) afterReveal(); else if (ordering && picked.length === pool.length) checkTiles(); else if (focus && selected !== null) choose(selected); }}
    onBack={() => { if (ordering && tilesResult === null) setPicked(picked.slice(0, -1)); }}>
    <section className="yo-tap" aria-label={title} data-outcome={solved ? "correct" : outcome === "revealed" || tilesResult === false ? "revealed" : undefined}>
      {focus ? <header className="yt-focus-top">
        <button type="button" onClick={focus.close} aria-label={label("Fermer l’exercice", "Close exercise", "Cerrar el ejercicio")}><X size={21} /></button>
        {progressBar}{count}{focus.passes !== undefined && <span className="yt-pass" aria-label={label(`${focus.passes} passes d’essai`, `${focus.passes} trial passes`, `${focus.passes} pases de prueba`)}><Ticket size={16} aria-hidden />{focus.passes}</span>}
        {sound}
      </header> : <><div className="yt-top"><span>{ordering ? <Puzzle size={17}/> : <Layers size={17}/>} {title}</span>
        <span className="yt-top-end">{count}{sound}</span></div>{progressBar}</>}
      <div className="yt-stage"><div className="yt-stage-content">
      {focus && <p className="yt-category">{ordering ? <Puzzle size={16}/> : <Layers size={16}/>} {title}</p>}
      {round.cue && <blockquote lang={language}>{round.cue}{gloss(round.cue)}</blockquote>}
      <div className="yt-prompt">
      <h2 ref={heading} tabIndex={-1}>{t(round.prompt, locale)}</h2>
      </div>
      {round.cue && !(focus?.speakModelAfterCue && (solved || revealed)) && focus?.audio?.(round.cue, flow.hold)}
      {ordering && <div className="yt-assembled" aria-live="polite">
        <span lang={language} className="yt-assembled-text">{picked.length ? picked.map(i => <span key={i} className="yt-placed">{pool[i]}</span>) : "…"}</span>
        <button type="button" disabled={!picked.length || tilesResult !== null} onClick={() => setPicked(picked.slice(0,-1))}
          aria-label={label("Retirer la dernière tuile","Undo last tile","Quitar la última ficha")}><Undo2 size={19}/></button>
      </div>}
      <div className={ordering ? "yt-tiles" : "yt-options"} role="group" aria-label={label("Réponses", "Answers", "Respuestas")}>
        {pool.map((word, i) => {
          const state = optionState(i);
          return <button type="button" lang={language} key={i} aria-label={readings?.[word] ? word : undefined}
            aria-describedby={readings?.[word] ? gameId+"-reading-"+i : undefined}
            aria-pressed={focus && !ordering ? selected === i : undefined}
            disabled={!ready || (ordering ? tilesResult !== null || picked.includes(i) : outcome !== null || misses.includes(i) || i === removed)}
            data-selected={(ordering && picked.includes(i)) || undefined} data-state={state}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            onClick={(event: MouseEvent<HTMLButtonElement>) => {
              if (ordering) { if (acceptPracticeTap(event.detail)) pickTile(i); }
              else pickChoice(i, event.detail);
            }}>
            {!ordering && i < 9 && <kbd aria-hidden>{i + 1}</kbd>}
            <span>{word}{readings?.[word] && <small className="block text-sm font-normal" id={gameId+"-reading-"+i} lang={language.split("-")[0]+"-Latn"}>{readings[word]}</small>}</span>
            {state === "correct" && <Check size={18} aria-hidden className="yt-mark"/>}
            {state === "wrong" && <X size={18} aria-hidden className="yt-mark"/>}
          </button>;
        })}
      </div>
      {(!round.cue || (focus?.speakModelAfterCue && (solved || revealed))) && focus?.audio?.(solved || revealed ? model : selected !== null ? pool[selected] : "", flow.hold)}
      </div></div>
      <div className="yt-commands" data-feedback={focus && (solved ? "correct" : revealed || hint ? "wrong" : undefined) || undefined}>
      <div className="yt-live" role="status" aria-live="polite">
        {tileRetry && <p className="yt-hint">{label("Pas tout à fait. Essaie un autre ordre.", "Not quite. Try a different order.", "Casi. Probá otro orden.")}</p>}
        {hint && <p className="yt-hint"><Lightbulb size={18} aria-hidden/><span><strong>{label("Pas tout à fait.", "Not quite.", "Casi.")}</strong> {hint}</span></p>}
        {(solved || outcome === "revealed" || tilesResult === false) && <div className="yt-feedback" data-kind={solved ? "correct" : "revealed"}>
          <p>
            {solved ? <Check size={22} aria-hidden/> : <Lightbulb size={22} aria-hidden/>}
            <span><strong>{solved
              ? (helped ? label("Trouvé !", "Got it!", "¡Lo encontraste!") : label("Bien joué !", "Well done!", "¡Bien hecho!"))
              : label("La bonne réponse", "Correct answer", "Respuesta correcta")}</strong>
              <span lang={language}>{model}{gloss(model)}</span></span>
          </p>
          {cheer && <p className="yt-cheer" lang={language}>{cheer}</p>}
          {!focus && <YoppoAnswerReaction revision={answer.reaction} locale={locale}/>}
          {revealed && !firstPass
            ? <button type="button" className="yt-main" onClick={afterReveal}>{label("Réessayer", "Try again", "Volver a intentar")}<RotateCcw size={17}/></button>
            : !(singleTap && flow.pending) && <button type="button" className="yt-main" onClick={solved ? flow.next : afterReveal}>{label("Continuer", "Continue", "Continuar")}<ArrowRight size={18}/></button>}
          {solved && <PracticeAdvanceStatus flow={flow} locale={locale}/>}
        </div>}
      </div>
      {!outcome && !singleTap && (ordering || focus) && <button type="button" className="yt-main" disabled={ordering ? picked.length !== pool.length : selected === null}
        onClick={() => { if (ordering) checkTiles(); else if (selected !== null) choose(selected); }}>{label("Vérifier","Check","Comprobar")}<Check size={18}/></button>}
      {memoryOnly && <small role="status">{label("Progression gardée pour cette visite.", "Progress kept for this visit.", "Progreso guardado durante esta visita.")}</small>}
      </div>
    </section>
  </TapKeys>;
  return focus ? <TapFocusDialog label={focus.label} onClose={focus.close} ready={ready}>{board}</TapFocusDialog> : board;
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
        element?.closest("input, textarea, select, [contenteditable=true]") ||
        element?.closest("dialog:not(.yt-focus-dialog)")) return;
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
