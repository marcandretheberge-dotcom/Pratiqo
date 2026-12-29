import paths from "./audioPaths.json";
import type { TapRound } from "../practice/tapRounds";

const clips: Readonly<Record<string, string>> = paths;

/** Keep numbers, particles and punctuation significant, including questions vs statements. */
export function koreanAudioPath(text: string): string | undefined {
  const key = text.normalize("NFC").trim();
  return Object.hasOwn(clips, key) ? clips[key] : undefined;
}

/** Only send the recordings used by this stop. TapGame decides when the model can be heard. */
export function koreanGameAudio(rounds: readonly TapRound[]): Record<string, string> {
  const recordings: Record<string, string> = {};
  function add(text: string) {
    const path = koreanAudioPath(text);
    if (path) recordings[text] = path;
  }
  for (const round of rounds) {
    if (round.cue) add(round.cue);
    if (round.kind === "tiles") add(round.pieces.join(" "));
    else {
      add(round.answer);
      if (!round.cue) round.alternatives.forEach(add);
    }
  }
  return recordings;
}
