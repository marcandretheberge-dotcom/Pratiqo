import { arrivalListeningScenes, type ArrivalListeningScene, type ArrivalSceneId } from "../dominicanArrivalListening";
import { lstr } from "../localize";
import type { TapRound } from "../practice/tapRounds";

export const countryPath = "/yo/langues/espagnol/pays/republique-dominicaine";
export const journeyPath = countryPath + "/module-2/voyage";
export const bookmarkKey = "yo:preview:do:arrival:v1";
export const gameId = (id: ArrivalSceneId) => bookmarkKey + ":" + id;
export const stops = ["airport", "hotel"] as const;
export type Bookmark = { stop: ArrivalSceneId; phase: "dialogue" | "practice" | "done"; line: number };
export const departure: Bookmark = { stop: "airport", phase: "dialogue", line: 0 };

export function restoreBookmark(raw: string | null): Bookmark {
  try {
    const p = JSON.parse(raw ?? "null") as Bookmark | null;
    if (p && stops.includes(p.stop) && Number.isInteger(p.line) && p.line >= 0 &&
      p.line < arrivalListeningScenes[p.stop].lines.length &&
      (p.phase === "dialogue" || p.phase === "practice" || (p.phase === "done" && p.stop === "hotel"))) {
      return { stop: p.stop, phase: p.phase, line: p.line };
    }
  } catch { /* An old or interrupted write must not prevent starting the journey. */ }
  return { ...departure };
}

export function journeyLine(scene: ArrivalListeningScene, text: string) {
  const direct = [...scene.lines, ...scene.practiceLines].find(line => line.target === text);
  if (direct) return direct;
  const question = scene.questions.find(q => q.options.some(o => o.id === q.correctOptionId && o.target === text));
  return question && scene.lines.find(line => line.id === question.replayLineId);
}

export function journeyRounds(scene: ArrivalListeningScene): Extract<TapRound, {answer: string}>[] {
  const lines = [...scene.lines, ...scene.practiceLines];
  const turns = scene.roleplay.map(turn => {
    const model = lines.find(line => line.id === turn.modelLineIds[0]);
    if (!model?.isLearner) throw new Error("Missing traveller line for " + turn.id);
    return {
      kind: "quiz" as const,
      prompt: turn.id === "roleplay-hotel-name" ? lstr("La réservation est au nom d’Alex Martín. Que dis-tu ?", "Your booking is under Alex Martín. What do you say?", "Tu reserva está a nombre de Alex Martín. ¿Qué dices?") : turn.instruction,
      cue: lines.find(line => line.id === turn.promptLineIds[0])?.target,
      answer: model.target,
      alternatives: lines.filter(line => line.isLearner && line !== model).slice(0, 2).map(line => line.target),
    };
  });
  return [...turns, ...scene.questions.map(q => ({
    kind: "quiz" as const, prompt: q.prompt, answer: q.options.find(o => o.id === q.correctOptionId)!.target,
    alternatives: q.options.filter(o => o.id !== q.correctOptionId).map(o => o.target),
  }))];
}
