import type { TapRound } from "../practice/tapRounds";
import paths from "./audioPaths.json";

const clips: Readonly<Record<string, string>> = paths;

export function destinationAudioPath(text: string): string | undefined {
  const key = text.normalize("NFC").trim();
  if (!key || key.includes("___")) return undefined;
  return Object.hasOwn(clips, key) ? clips[key] : undefined;
}

/** Send just this postcard's recordings. TapGame controls when a model is revealed. */
export function destinationGameAudio(rounds: readonly TapRound[]): Record<string, string> {
  const result: Record<string, string> = {};
  function include(text: string) {
    const path = destinationAudioPath(text);
    if (path) result[text] = path;
  }
  for (const round of rounds) {
    if (round.cue) include(round.cue);
    if (round.kind === "tiles") include(round.pieces.join(" "));
    else {
      include(round.answer);
      if (!round.cue) round.alternatives.forEach(include);
    }
  }
  return result;
}
