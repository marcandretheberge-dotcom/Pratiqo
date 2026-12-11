"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { ItalianActivity } from "@/lib/yo/italian/italianModuleTypes";
import type { YoLocale } from "@/lib/yo/types";
import { scrambleItalianItems } from "@/lib/yo/italian/italianModuleLogic";
import { checkGuided, expectedGuided, listeningText, tokenPool, type GameDraft } from "@/lib/yo/italian/course/guidedItalian";
import { LearningAudio } from "../../personalized/LearningAudio";
import { SpatialExercise } from "../../personalized/SpatialExercise";
import { useAnswerFeedback, YoppoAnswerReaction } from "../../feedback/LearningFeedback";
import { acceptPracticeTap, PracticeAdvanceStatus, usePracticeAdvance } from "../../learning/PracticeAdvance";
import { Check, X } from "lucide-react";
import { guidedCopy, primary, secondary } from "./copy";
import type { RankingAnswer } from "@/lib/yo/rankings/contract";

export function GuidedGame({ activity, locale, value, onChange, onAttempt, onContinue, onAnswer, onReplayNeeded, focused = false, assessment = false, continueLabel, paused = false, presentation = "default" }: {
  activity: ItalianActivity; locale: YoLocale; value: GameDraft;
  onChange: (next: GameDraft, before: GameDraft) => void | GameDraft | null; onAttempt: (correct: boolean, assisted: boolean) => void;
  onContinue: () => void; onAnswer?: (answer: RankingAnswer) => void; onReplayNeeded?: () => void; focused?: boolean; assessment?: boolean; continueLabel?: string; paused?: boolean; presentation?: "default" | "challenge";
}) {
  const response = useAnswerFeedback();
  // A mismatched pair is transient visual feedback, never part of the saved answer or score.
  const [wrongPair, setWrongPair] = useState<{ activityId: string; left: string; right: string } | null>(null);
  const challenge = presentation === "challenge";
  const c = guidedCopy[locale], current = useRef(value);
  useLayoutEffect(() => { current.current = value; }, [value]);
  const audio = listeningText(activity), pool = tokenPool(activity);
  const turn = activity.kind === "dialogue" ? activity.turns[value.turn] : null;
  const options = activity.kind === "choice" || activity.kind === "listen" || activity.kind === "culture" ? activity.options : turn?.options;
  const feedback = value.feedback;
  const ready = (!audio || value.heard || value.transcript) && (options ? Boolean(value.selected) : pool.length ? value.tiles.length > 0 : activity.kind === "cafe" ? Object.values(value.basket ?? {}).some(n=>n>0) : activity.kind === "map" ? Boolean(value.path?.length) : false);
  const finished = value.complete;
  const flow = usePracticeAdvance({ token: `${activity.id}:${value.turn}`, correct: value.feedback === true, paused,
    onNext: () => {
      if (activity.kind === "dialogue" && !current.current.complete && current.current.feedback === true)
        edit({ turn: current.current.turn + 1, selected: null, feedback: null });
      else onContinue();
    },
  });
  function edit(patch: Partial<GameDraft>) {
    const before = current.current, next = { ...before, ...patch }, accepted = onChange(next, before);
    if (accepted === null) return null;
    if (patch.feedback === false || patch.feedback === null) response.clear();
    current.current = accepted ?? next; return current.current;
  }
  function report(correct: boolean, complete: boolean, patch: Partial<GameDraft> = {}) {
    const previous = current.current;
    if (previous.complete || previous.feedback === true) return false;
    const assisted = previous.assisted;
    if (!edit({ ...patch, feedback: correct, complete, assisted: assisted || (!correct && !assessment) })) return false;
    onAttempt(correct, assisted); return true;
  }
  function check() {
    const g = current.current;
    const readyNow = (!audio || g.heard || g.transcript) && (options ? Boolean(g.selected) : pool.length ? g.tiles.length > 0 : activity.kind === "cafe" ? Object.values(g.basket ?? {}).some(n => n > 0) : activity.kind === "map" ? Boolean(g.path?.length) : false);
    if (paused || !readyNow || g.complete || g.feedback === true) return;
    const correct = checkGuided(activity, current.current);
    const complete = assessment || (correct && (activity.kind !== "dialogue" || current.current.turn === activity.turns.length - 1));
    const submittedTurns = [...(g.submittedTurns ?? [])];
    const capturedTurn = activity.kind === "dialogue" && correct && !assessment && submittedTurns.length === g.turn;
    if (capturedTurn) submittedTurns.push(g.selected!);
    const turnPatch = capturedTurn ? { submittedTurns } : {};
    if (activity.kind === "dialogue" && correct && !complete) { if (!edit({ feedback: true, ...turnPatch })) return; response.correct(`${activity.id}:turn:${current.current.turn}`); if (!focused) flow.arm(); return; }
    if (!report(correct, complete, turnPatch)) return;
    if (correct && !assessment) {
      if (activity.kind === "dialogue") {
        if (submittedTurns.length === activity.turns.length && Array.from(submittedTurns).every(answer => typeof answer === "string")) onAnswer?.(submittedTurns);
        else if (onAnswer) onReplayNeeded?.();
      } else if (activity.kind === "type") onAnswer?.(g.tiles.map(index => pool[index]).join(" "));
      else if (activity.kind === "order") onAnswer?.(g.tiles.map(index => pool[index]));
      else if (activity.kind === "cafe") onAnswer?.(Object.fromEntries(Object.entries(g.basket ?? {}).map(([id, quantity]) => [id, String(quantity)])));
      else if (activity.kind === "map") onAnswer?.([...(g.path ?? [])]);
      else if (g.selected) onAnswer?.(g.selected);
    }
    if (correct) { response.correct(`${activity.id}:turn:${current.current.turn}`); if (!focused && activity.kind !== "cafe" && activity.kind !== "map") flow.arm(); }
  }
  function pair(id: string) {
    const g = current.current;
    if (!g.left || g.pairs.includes(id) || g.complete || activity.kind !== "match") return;
    if (g.left === id) {
      const pairs = [...g.pairs, id];
      const submittedPairs = { ...g.submittedPairs, [g.left]: id };
      if (pairs.length === activity.pairs.length) {
        if (!edit({ pairs, left: null, submittedPairs }) || !report(true, true)) return;
        if (!assessment && Object.keys(submittedPairs).length === activity.pairs.length) onAnswer?.(submittedPairs);
        else if (!assessment && onAnswer) onReplayNeeded?.();
        if (!focused) flow.arm();
      }
      else if (!edit({ pairs, left: null, feedback: null, submittedPairs })) return;
      if (challenge) setWrongPair(null);
      response.correct(`${activity.id}:pair:${id}`);
    } else { if (edit({ feedback: false, assisted: true })) { if (challenge) setWrongPair({ activityId: activity.id, left: g.left, right: id }); onAttempt(false, g.assisted); } }
  }
  const optionStyle = "yo-answer-option min-h-14 w-full rounded-2xl border-2 px-4 py-4 text-left text-base font-medium shadow-[0_3px_0_rgba(51,65,61,.12),0_8px_18px_rgba(51,65,61,.07)] transition-[transform,border-color,background-color,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-[2px] active:shadow-none motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 ";
  const title = activity.kind === "type" ? activity.listeningText ? c.listenBuild : activity.prompt[locale].replace(/^(Écris en italien|Write in Italian|Escribe en italiano)/, c.writtenTarget) : turn?.prompt[locale] ?? activity.prompt[locale];
  function pairState(id: string, side: "left" | "right") {
    if (value.pairs.includes(id)) return "correct";
    if (feedback === false && wrongPair?.activityId === activity.id && wrongPair[side] === id) return "incorrect";
    return side === "left" && value.left === id ? "selected" : "neutral";
  }
  const answerFooter = <>
    {feedback !== null ? <div role="status" aria-live="polite" aria-atomic="true" className={`mt-6 rounded-2xl p-4 ${feedback ? "bg-emerald-50 text-emerald-950" : "bg-red-50 text-red-950"}`}><p className="font-bold">{challenge && (feedback ? <Check size={22} aria-hidden/> : <X size={22} aria-hidden/>)}{feedback ? c.correct : activity.kind === "match" ? c.pairWrong : c.wrong}</p>{activity.kind !== "match" ? feedback ? <details className="mt-2 text-sm leading-6" onToggle={e=>{if(e.currentTarget.open)flow.hold();}}><summary className="min-h-11 cursor-pointer py-2 font-semibold">{{fr:"Comprendre la réponse",en:"Understand the answer",es:"Entender la respuesta"}[locale]}</summary><p>{options?.find(o => o.id === value.selected)?.feedback[locale] ?? activity.explanation[locale]}</p></details> : <p className="mt-2 text-sm leading-6">{options?.find(o => o.id === value.selected)?.feedback[locale] ?? activity.explanation[locale]}</p> : null}{assessment && !feedback ? <p lang="it" className="mt-2 font-semibold">{expectedGuided(activity)}</p> : null}</div> : null}
    <PracticeAdvanceStatus flow={flow} locale={locale}/>
    {finished || feedback === true && turn ? !flow.pending && <button type="button" data-journey-check className={`${primary} mt-6 w-full`} onClick={flow.next}>{finished ? continueLabel ?? c.next : c.dialogue}</button> : (focused || !options) && activity.kind !== "match" ? <button type="button" data-journey-check className={`${primary} mt-6 w-full`} disabled={!ready} onClick={check}>{c.check}</button> : null}
  </>;
  return <section aria-label={title} data-guided-game={activity.id} data-game-presentation={presentation}>
    <h2 className="mb-6 text-xl font-bold leading-relaxed sm:text-2xl">{title}</h2>
    {audio ? <div data-game-audio className="mb-6 rounded-2xl bg-emerald-50 p-4"><LearningAudio text={audio} locale={locale} label={c.audio} onListen={() => edit({ heard: true })} />{!value.heard && !value.transcript ? <p className="mt-2 text-sm">{c.listenFirst}</p> : null}<button type="button" className={`${secondary} mt-2`} disabled={finished} onClick={() => edit({ transcript: true, assisted: true })}>{c.transcript}</button>{value.transcript ? <p lang="it" className="mt-3 font-semibold">{audio}</p> : null}</div> : null}
    {turn ? <div className="mb-5 rounded-2xl bg-emerald-50 p-5"><p className="mb-2 text-xs font-bold">{turn.speaker} · {value.turn + 1}/{activity.kind === "dialogue" ? activity.turns.length : 1}</p><p lang="it" className="mb-3 text-xl">{turn.line}</p><LearningAudio text={turn.line} locale={locale} /></div> : null}
    {options ? <div className="grid gap-3" role="group" aria-label={c.choose}>{options.map(option => <button key={option.id} type="button" disabled={finished || feedback === true || Boolean(audio && !value.heard && !value.transcript) || feedback === false && value.selected === option.id} aria-pressed={value.selected === option.id} data-answer-state={value.selected === option.id ? feedback === false ? "incorrect" : feedback === true ? "correct" : "selected" : "neutral"} lang={option.it ? "it" : undefined} className={`${optionStyle} ${value.selected === option.id ? feedback === false ? "border-red-700 bg-red-50 text-red-950" : "border-emerald-700 bg-emerald-50 text-emerald-950" : "border-stone-200 bg-white hover:border-emerald-400"}`} onClick={e => { if (!acceptPracticeTap(e.detail) || current.current.complete || current.current.feedback === true) return; if (edit({ selected: option.id, feedback: null }) && !focused) check(); }}><span>{option.it ?? option.label?.[locale]}</span>{value.selected === option.id && feedback !== null ? feedback ? <Check className="ml-2 inline" size={20} aria-hidden/> : <X className="ml-2 inline" size={20} aria-hidden/> : null}</button>)}</div> : null}
    {pool.length ? <><div role="group" aria-label={c.sentence} data-game-sentence data-answer-state={feedback === null ? "neutral" : feedback ? "correct" : "incorrect"} className="flex min-h-28 flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-4">{!value.tiles.length ? <p className="text-sm text-stone-600">{c.tap}</p> : value.tiles.map((id, i) => <button key={id} lang="it" type="button" disabled={finished} aria-label={`${c.remove} ${pool[id]}`} className="min-h-11 rounded-xl border border-emerald-300 bg-emerald-50 px-3 font-semibold" onClick={() => edit({ tiles: current.current.tiles.filter((_, position) => position !== i), feedback: null })}>{pool[id]}</button>)}</div><div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={c.words} data-game-words>{scrambleItalianItems(pool.map((text, id) => ({ text, id })), activity.id).map(token => <button key={token.id} lang="it" type="button" disabled={finished || value.tiles.includes(token.id)} className="min-h-12 rounded-xl border-2 border-b-4 border-stone-200 bg-white px-4 font-semibold shadow-[0_3px_0_rgba(51,65,61,.12)] transition-[transform,box-shadow] duration-150 ease-out active:translate-y-[2px] active:border-b-2 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none disabled:opacity-25 focus-visible:outline-2" onClick={() => { if (!current.current.tiles.includes(token.id)) edit({ tiles: [...current.current.tiles, token.id], feedback: null }); }}>{token.text}</button>)}</div></> : null}
    {activity.kind === "match" ? <><p className="mb-4 text-sm">{c.pair}</p><div className="grid grid-cols-2 gap-3" data-game-pairs><div className="grid gap-3">{activity.pairs.map(item => <button key={item.id} data-pair-complete={value.pairs.includes(item.id)} data-answer-state={pairState(item.id, "left")} type="button" lang="it" aria-pressed={value.left === item.id} disabled={value.pairs.includes(item.id)} className={`${optionStyle} ${value.left === item.id ? "border-emerald-700 bg-emerald-50" : "border-stone-200 bg-white"}`} onClick={() => { if (edit({ left: item.id, feedback: null }) && challenge) setWrongPair(null); }}><span>{!challenge && value.pairs.includes(item.id) ? "✓ " : ""}{item.it}</span>{challenge && pairState(item.id, "left") === "correct" ? <Check size={19} aria-hidden/> : challenge && pairState(item.id, "left") === "incorrect" ? <X size={19} aria-hidden/> : null}</button>)}</div><div className="grid gap-3">{scrambleItalianItems(activity.pairs, activity.id).map(item => <button key={item.id} data-pair-complete={value.pairs.includes(item.id)} data-answer-state={pairState(item.id, "right")} type="button" disabled={!value.left || value.pairs.includes(item.id)} className={`${optionStyle} border-stone-200 bg-white`} onClick={() => pair(item.id)}><span>{!challenge && value.pairs.includes(item.id) ? "✓ " : ""}{item.meaning[locale]}</span>{challenge && pairState(item.id, "right") === "correct" ? <Check size={19} aria-hidden/> : challenge && pairState(item.id, "right") === "incorrect" ? <X size={19} aria-hidden/> : null}</button>)}</div></div></> : null}
    <SpatialExercise activity={activity} value={value} onChange={edit} locale={locale}/>
    {!challenge && <YoppoAnswerReaction revision={response.reaction} locale={locale}/>}
    {challenge ? <div className="yo-challenge-answer-footer" data-answer-state={feedback === null ? "neutral" : feedback ? "correct" : "incorrect"}>{answerFooter}</div> : answerFooter}
  </section>;
}
