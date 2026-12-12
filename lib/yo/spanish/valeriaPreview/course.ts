import stops from "./stops.json";
import clips from "./clips.json";
import { wordRounds, tiles, type TapRound } from "../../practice/tapRounds";
import { lstr, t } from "../../localize";
import type { YoLocale } from "../../types";

export const route = stops;
export type GuideStop = typeof stops[number];
export const previewKey = "yo:review:montevideo-valeria:v1";
const normalize = (s: string) => s.trim().normalize("NFC").toLowerCase().replace(/\.$/, "");
const recordings = new Map(clips.map(c => [normalize(c.text), c.path]));
export const recording = (text: string) => recordings.get(normalize(text));

export function practice(stop: GuideStop, locale: YoLocale): TapRound[] {
  const scene = stop.scene;
  const prompt = t(scene.roles, locale) + " " + t(scene.prompt, locale);
  return [...wordRounds(stop.vocab), { kind: "quiz", cue: scene.cue, prompt: lstr(prompt,prompt,prompt),
    answer: scene.answer, alternatives: scene.alternatives, hint: scene.hint }, tiles(scene.tiles)];
}
export function cultureQuiz(stop: GuideStop): TapRound[] {
  return stop.quiz.map(q => ({kind:"quiz", ...q}));
}
export const phases = ["welcome","guide","practice","fact1","fact2","quiz","done"] as const;
export type Phase = typeof phases[number];
export type Place = {stop:number; phase:Phase};
export function restorePreview(raw: string | null): Place {
  try {
    const p = JSON.parse(raw || "null");
    if (p && Number.isInteger(p.stop) && p.stop >= 0 && p.stop < stops.length && phases.includes(p.phase)) return {stop:p.stop, phase:p.phase};
  } catch { /* A broken review bookmark must not affect any course. */ }
  return {stop:0,phase:"welcome"};
}
