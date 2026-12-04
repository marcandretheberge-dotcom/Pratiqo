import type { Beat, Mode, Practice, State } from "./practice";

/** Device-local evidence from actual choices. No free-text answer is stored.
 * This is practice feedback, not a server assessment, XP award, or SRS grade.
 */
type Entry = { index: number; signature: string; choice: number | null; assisted: boolean; retryMatch?: boolean };
export type RecapJournal = Record<Mode, Entry[]>;
const modes = ["guided", "tomorrow"] as const;
const signature = (beat: Beat) => JSON.stringify([beat.prompt, beat.choices, beat.answer]);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const flagged = (beat: Beat, entry: Entry) => entry.choice !== null && (entry.assisted || beat.choices[entry.choice] !== beat.answer);

export function restoreRecap(raw: unknown, visits: Practice["visits"], state: State): RecapJournal | undefined {
  if (!object(raw)) return undefined;
  const result: RecapJournal = { guided: [], tomorrow: [] };
  for (const mode of modes) {
    const source = raw[mode];
    if (!Array.isArray(source)) continue;
    const beats = visits[mode].beats;
    for (let index = 0; index < beats.length && index <= state[mode]; index++) {
      const matches = source.filter(value => object(value) && value.index === index);
      if (matches.length !== 1 || !object(matches[0])) continue;
      const row = matches[0], beat = beats[index];
      if (row.signature !== signature(beat) || typeof row.assisted !== "boolean") continue;
      const choice = row.choice;
      if (choice !== null && (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= beat.choices.length)) continue;
      if (choice === null && (!row.assisted || index !== state[mode])) continue;
      if (typeof choice === "number" && beat.choices[choice] === beat.answer && index === state[mode]) continue;
      const entry: Entry = { index, signature: signature(beat), choice, assisted: row.assisted };
      if (state[mode] === beats.length && flagged(beat, entry) && typeof row.retryMatch === "boolean") entry.retryMatch = row.retryMatch;
      result[mode].push(entry);
    }
    // The first ten flagged objectives form the one-pass practice round.
    const allowed = new Set(result[mode].filter(entry => flagged(beats[entry.index], entry)).slice(0, 10).map(entry => entry.index));
    for (const entry of result[mode]) if (!allowed.has(entry.index)) delete entry.retryMatch;
  }
  return result.guided.length || result.tomorrow.length ? result : undefined;
}

function put(state: State, mode: Mode, entry: Entry): State {
  const old = state.recap ?? { guided: [], tomorrow: [] };
  return { ...state, recap: { ...old, [mode]: [...old[mode].filter(row => row.index !== entry.index), entry].sort((a, b) => a.index - b.index) } };
}

export function notePracticeHelp(state: State, visits: Practice["visits"], mode: Mode): State {
  const index = state[mode], beat = visits[mode].beats[index];
  if (!beat) return state;
  const old = state.recap?.[mode].find(row => row.index === index);
  if (old) return state; // First-answer evidence never changes on a later hint.
  return put(state, mode, { index, signature: signature(beat), choice: null, assisted: true });
}

export function notePracticeChoice(state: State, visits: Practice["visits"], mode: Mode, choice: string): State {
  const index = state[mode], beat = visits[mode].beats[index];
  if (!beat) return state;
  const selected = beat.choices.indexOf(choice);
  if (selected < 0) return state;
  const previous = state.recap?.[mode].find(row => row.index === index);
  if (previous && previous.choice !== null) return state;
  return put(state, mode, { index, signature: signature(beat), choice: selected, assisted: previous?.assisted ?? false });
}

export function practiceRecap(state: State, visits: Practice["visits"], mode: Mode) {
  const beats = visits[mode].beats;
  const entries = (state.recap?.[mode] ?? []).filter(row => row.choice !== null && row.index < beats.length && row.signature === signature(beats[row.index]));
  const items = entries.filter(row => flagged(beats[row.index], row)).map(row => ({
    index: row.index, selected: beats[row.index].choices[row.choice!], correct: beats[row.index].choices[row.choice!] === beats[row.index].answer,
    assisted: row.assisted, retryMatch: row.retryMatch, beat: beats[row.index],
  }));
  const round = items.slice(0, 10);
  return { known: entries.length, total: beats.length, items, round, pending: round.filter(item => item.retryMatch === undefined), overflow: Math.max(0, items.length - round.length) };
}

function modelKey(text: string) {
  // Accept casing, surrounding punctuation and whitespace variants, but
  // preserve meaningful accents/characters. This checks a model, not all
  // possible valid natural-language utterances.
  return text.normalize("NFKC").trim().toLowerCase().replace(/^[¿¡]+|[.!?。！？]+$/gu, "").trim().replace(/\s+/gu, " ");
}

export function recordPracticeRetry(state: State, visits: Practice["visits"], mode: Mode, index: number, typed: string): State {
  if (state[mode] !== visits[mode].beats.length || typeof typed !== "string" || typed.length > 240 || !typed.trim()) return state;
  if (!practiceRecap(state, visits, mode).pending.some(item => item.index === index)) return state;
  const entry = state.recap?.[mode].find(row => row.index === index);
  if (!entry) return state;
  return put(state, mode, { ...entry, retryMatch: modelKey(typed) === modelKey(visits[mode].beats[index].answer) });
}
