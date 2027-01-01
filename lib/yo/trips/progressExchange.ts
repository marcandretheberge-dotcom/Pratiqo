// The five shared lessons have the same coordinates in both editions.
// Receipts, week selection, notes, free text and review cards have no wire field.
type Destination = "it" | "uy";
type Progress = {
  v: 1;
  days: [number, number][];
  stamp: number;
  sets: number[];
  dialogues: number[];
  rounds: [number, number[]][];
};
type Input = { destination: Destination; scope: string; progress: Progress | null };
type Exchange = (revision: number, value: Progress | null) => Promise<unknown>;
const day = 86400000;
const lengths = { it: [9, 11, 11, 8, 8], uy: [11, 10, 10, 7, 11] };
const integer = (x: unknown, max: number): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= max;

function fields(x: unknown, keys: string): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).sort().join() === keys;
}
function ids(x: unknown, count: number) {
  return Array.isArray(x) && x.length <= count &&
    x.every((v, i) => integer(v, count - 1) && (!i || v > x[i - 1]));
}
export function validProgress(x: unknown, dest: Destination, now = Date.now()): x is Progress {
  const max = now + 300000;
  if (!fields(x, "days,dialogues,rounds,sets,stamp,v") || x.v !== 1 ||
      !ids(x.sets, 100) || !ids(x.dialogues, 16) || !integer(x.stamp, max) ||
      !Array.isArray(x.days) || x.days.length !== 5 ||
      !Array.isArray(x.rounds) || x.rounds.length > 4) return false;
  for (const [i, pair] of x.days.entries()) {
    if (!Array.isArray(pair) || pair.length !== 2 || !integer(pair[0], lengths[dest][i]) ||
        !integer(pair[1], 1) || (pair[1] === 1 && pair[0] !== lengths[dest][i]) ||
        (x.stamp && pair[1] !== 1)) return false;
  }
  let earliest = 1;
  for (const [i, round] of x.rounds.entries()) {
    if (!Array.isArray(round) || round.length !== 2 || !integer(round[0], max)) return false;
    const [at, answers] = round;
    const size = i ? 2 : 6;
    if (!Array.isArray(answers) || !answers.length || answers.length > size ||
        !answers.every(a => integer(a, 1))) return false;
    if (!at) return i === x.rounds.length - 1 && answers.length < size && earliest <= max;
    if (answers.length !== size || at < earliest) return false;
    earliest = at + (i === 2 ? 16 : 7) * day;
  }
  return true;
}

// A series is extended only by an exact prefix, including every recorded
// first choice and completion date. Concurrent starts never splice histories.
export function mergeProgress(old: Progress | null, next: Progress | null): Progress | null {
  if (!old || !next) return old ?? next;
  const extendsOld = old.rounds.every(([at, answers], i) => {
    const row = next.rounds[i];
    return row && (!at || row[0] === at) && answers.every((value, j) => value === row[1][j]);
  });
  const union = (a: number[], b: number[]) => [...new Set([...a, ...b])].sort((x, y) => x - y);
  return {
    v: 1,
    days: old.days.map(([i, done], j) => [Math.max(i, next.days[j][0]), Math.max(done, next.days[j][1])]),
    stamp: old.stamp || next.stamp,
    sets: union(old.sets, next.sets),
    dialogues: union(old.dialogues, next.dialogues),
    rounds: extendsOld ? next.rounds : old.rounds,
  };
}

export async function progressRequest(req: Request): Promise<Input | null> {
  const limit = 4096;
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      Number(req.headers.get("content-length")) > limit || !req.body) return null;
  const reader = req.body.getReader();
  try {
    let size = 0, body = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const input: unknown = JSON.parse(body + decoder.decode());
    if (!fields(input, "destination,progress,scope")) return null;
    const { destination, scope, progress } = input;
    if ((destination !== "it" && destination !== "uy") ||
        typeof scope !== "string" || !/^[a-f0-9]{64}$/.test(scope) ||
        (progress !== null && !validProgress(progress, destination))) return null;
    return { destination, scope, progress };
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Clients never supply a database revision or a user id. Reconcile using
// the latest row on every failed compare-and-set. Stop after bounded retries.
export async function exchangeProgress(dest: Destination, input: Progress | null, rpc: Exchange) {
  let state = await rpc(0, null);
  for (let attempt = 0; attempt <= 4; attempt++) {
    if (!fields(state, "applied,progress,revision") ||
        !integer(state.revision, Number.MAX_SAFE_INTEGER) || typeof state.applied !== "boolean" ||
        (state.revision === 0) !== (state.progress === null) ||
        (state.progress !== null && !validProgress(state.progress, dest)))
      throw Error("Invalid progress reply");
    if (state.applied || !input) return state.progress;
    const merged = mergeProgress(state.progress, input);
    // JSONB may return object keys in a different order.
    const stored = state.progress;
    if (stored && merged && (Object.keys(merged) as (keyof Progress)[]).every(
        key => JSON.stringify(stored[key]) === JSON.stringify(merged[key])))
      return state.progress;
    if (attempt === 4) break;
    state = await rpc(state.revision, merged);
  }
  throw Error("Progress busy");
}
