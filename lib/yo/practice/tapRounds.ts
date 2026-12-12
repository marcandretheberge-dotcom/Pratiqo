import { lstr } from "../localize";
import type { YoLocalizedString } from "../types";

export type VocabularyCard = { term: string; meaning: YoLocalizedString };
export type TapRound =
  | {
      kind: "quiz" | "word"; prompt: YoLocalizedString; answer: string; alternatives: string[]; cue?: string;
      /** Shown after a first miss, before the answer is revealed. Without one, the answer's first letters are offered. */
      hint?: YoLocalizedString;
    }
  | { kind: "tiles"; prompt: YoLocalizedString; pieces: string[]; cue?: string };

export function wordRounds(cards: VocabularyCard[]): TapRound[] {
  return cards.map(card => ({
    kind: "word", prompt: card.meaning, answer: card.term,
    alternatives: cards.filter(other => other.term !== card.term).map(other => other.term),
  }));
}

export function tiles(pieces: string[]): TapRound {
  return {
    kind: "tiles", pieces,
    prompt: lstr("Remets les fragments dans l’ordre.", "Put the pieces in order.", "Ordena los fragmentos."),
  };
}
