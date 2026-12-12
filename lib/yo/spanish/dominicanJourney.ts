import { arrivalListeningScenes, type ArrivalListeningScene, type ArrivalSceneId } from "../dominicanArrivalListening";
import { restoreArrival } from "../shared/recordedArrival";
import { lstr } from "../localize";
import type { TapRound } from "../practice/tapRounds";

export const countryPath = "/yo/langues/espagnol/pays/republique-dominicaine";
export const journeyPath = countryPath + "/module-2/voyage";
export const bookmarkKey = "yo:preview:do:arrival:v1";
export const gameId = (id: ArrivalSceneId) => bookmarkKey + ":" + id;
export { departure, stops, type Bookmark } from "../shared/recordedArrival";
export const restoreBookmark = (raw:string|null) => restoreArrival(raw,arrivalListeningScenes);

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
