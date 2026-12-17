import type { YoContentMeta, YoLessonMeta, YoScopeMeta, YoStrand } from "./types";

export const minutesVersion = "static-1.1";
export const strands = ["input", "output", "language", "fluency"] as const;

// One authoring table for the lesson factory and the offline audit.
export const roles = {
  vocabulary: { strand: "language", skill: "language" },
  grammar: { strand: "language", skill: "language" },
  pronunciation: { strand: "language", skill: "listening" },
  reading: { strand: "input", skill: "reading" },
  comprehension: { strand: "input", skill: "reading" },
  choice: { strand: "language", skill: "language" },
  match: { strand: "language", skill: "language" },
  order: { strand: "output", skill: "writing" },
  listen: { strand: "input", skill: "listening" },
  type: { strand: "output", skill: "writing" },
  dialogue: { strand: "output", skill: "interaction" },
  cafe: { strand: "output", skill: "interaction" },
  map: { strand: "input", skill: "listening" },
  culture: { strand: "language", skill: "language" },
  cultureStop: { strand: "input", skill: "reading" },
  speaking: { strand: "output", skill: "speaking" },
  assessment: { strand: "language", skill: "language" },
  production: { strand: "output", skill: "writing" },
  flashcard: { strand: "language", skill: "language" },
} as const satisfies Record<string, YoContentMeta>;

export type Role = keyof typeof roles;
const fixedMinutes = {
  grammar: 3, pronunciation: 2, comprehension: 2, choice: 2, match: 2, order: 3,
  listen: 2, type: 2, dialogue: 4, cafe: 5, map: 4, culture: 3, cultureStop: 4,
  speaking: 5, assessment: 10, production: 15, flashcard: 1,
} satisfies Record<Exclude<Role, "vocabulary" | "reading">, number>;

export function estimatedMinutes(role: Role, length?: number): number {
  if (role !== "reading" && role !== "vocabulary") return fixedMinutes[role];
  if (length === undefined || !Number.isInteger(length) || length < 0) {
    throw new Error(`Missing or invalid length for ${role}`);
  }
  if (length === 0) return 0;
  const [short, medium] = role === "reading" ? [39, 120] : [4, 10];
  return length <= short ? 2 : length <= medium ? 3 : 5;
}

export function resolveScope(parent: YoScopeMeta, local?: YoScopeMeta, track?: "francisation") {
  if (local?.cefr && parent.cefr && local.cefr !== parent.cefr && !local.cefrNote?.trim()) {
    throw new Error(`CEFR override ${parent.cefr} → ${local.cefr} needs cefrNote`);
  }
  const cefr = local?.cefr ?? parent.cefr;
  if (!cefr) throw new Error("Missing CEFR level");
  const qcLevel = local?.qcLevel ?? parent.qcLevel;
  if (track === "francisation" && qcLevel === undefined) throw new Error("Missing Québec level");
  if (qcLevel !== undefined && (!Number.isInteger(qcLevel) || qcLevel < 1 || qcLevel > 12)) {
    throw new Error(`Invalid Québec level ${qcLevel}`);
  }
  return { ...parent, ...local, cefr, qcLevel, canDoIds: local?.canDoIds ?? parent.canDoIds ?? [] };
}

export function validateLesson(meta: YoLessonMeta | undefined, allowed: ReadonlySet<string>) {
  if (!meta) return "missing lesson annotation";
  const ids = meta.canDoIds;
  if (!Array.isArray(ids) || ids.length > 3 || new Set(ids).size !== ids.length) return "invalid canDoIds";
  if (ids.some(id => !allowed.has(id))) return "unknown canDoId";
  if (!ids.length && !meta.canDoEmptyReason?.trim()) return "missing canDoEmptyReason";
}

export interface TimedItem {
  id: string;
  unit: string;
  strand: YoStrand;
  minutes: number;
  selfRated?: boolean;
}

export function verdict(percent: number) {
  if (percent < 2) return percent === 0 ? "absent" : "quasi absent";
  if (percent < 20) return "sous la cible";
  if (percent <= 22) return "au plancher";
  if (percent < 28) return "dans la cible";
  if (percent <= 30) return "au plafond";
  return "au-dessus du plafond";
}

function totals() { return { input: 0, output: 0, language: 0, fluency: 0 }; }
function distribution(minutes: Record<YoStrand, number>) {
  const total = Object.values(minutes).reduce((a, b) => a + b, 0);
  return { total, minutes, shares: strands.map(strand => {
    const percent = total ? minutes[strand] * 100 / total : null;
    return { strand, percent, verdict: percent === null ? "non calculable" : verdict(percent) };
  }) };
}

// Both readings keep the same interval on the offered-course timeline.
export function summarize(items: readonly TimedItem[], start = 0, end = Infinity) {
  const all = totals(), withoutSelfRated = totals();
  let time = 0;
  for (const item of items) {
    if (!Number.isFinite(item.minutes) || item.minutes < 0) throw new Error(`Invalid minutes: ${item.id}`);
    const next = time + item.minutes;
    const minutes = Math.max(0, Math.min(next, end) - Math.max(time, start));
    all[item.strand] += minutes;
    if (!item.selfRated) withoutSelfRated[item.strand] += minutes;
    time = next;
  }
  return { all: distribution(all), withoutSelfRated: distribution(withoutSelfRated) };
}

export function rollingWindows(items: readonly TimedItem[]) {
  let time = 0;
  const boundaries = [0];
  for (const item of items) {
    if (!Number.isFinite(item.minutes) || item.minutes < 0) throw new Error(`Invalid minutes: ${item.id}`);
    boundaries.push(time += item.minutes);
  }
  const lastStart = time - 1200;
  const starts = new Set(boundaries.flatMap(t => [t, t - 1200]).filter(t => t >= 0 && t <= lastStart));
  return [...starts].sort((a,b) => a-b).map(start => ({
    start, end: start + 1200, ...summarize(items, start, start + 1200),
  }));
}
