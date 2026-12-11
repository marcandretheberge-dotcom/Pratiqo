import type { YoFluencyRule, YoLemmaEntry } from "./types";

export function bandForRank(rank: number): YoLemmaEntry["wordBand"] {
  if (!Number.isSafeInteger(rank) || rank < 1) throw new Error(`Invalid lemma rank: ${rank}`);
  const limits = [300, 600, 900, 1400, 2500, 3000];
  const bands = ["b1", "b2", "b3", "b4", "b5", "b6"] as const;
  return bands[limits.findIndex(limit => rank <= limit)] ?? "unbanded";
}

const normalize = (form: string) => form.normalize("NFC").toLowerCase()
  .replace(/[’ʼ]/gu, "'").replace(/[‐‑]/gu, "-").trim();
const word = /[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu;

// Separate runs at punctuation so a multiword lemma cannot span two utterances.
function wordRuns(text: string, locale: string): string[][] {
  const normalized = normalize(text);
  if (["ja", "zh"].includes(locale)) {
    const runs: string[][] = [[]];
    for (const { segment, isWordLike } of new Intl.Segmenter(locale, { granularity: "word" }).segment(normalized)) {
      if (isWordLike) runs[runs.length - 1].push(segment);
      else if (segment.trim()) runs.push([]);
    }
    return runs.filter(run => run.length);
  }
  const runs: string[][] = [];
  let prevEnd = 0;
  for (const match of normalized.matchAll(word)) {
    if (!runs.length || normalized.slice(prevEnd, match.index).trim()) runs.push([]);
    runs[runs.length - 1].push(match[0]);
    prevEnd = match.index + match[0].length;
  }
  return runs;
}

export function wordCount(text: string, locale: string) {
  return wordRuns(text, locale).reduce((n, run) => n + run.length, 0);
}

export interface LexicalPassage {
  itemId: string;
  text: string;
  productive?: boolean;
}

export interface LemmaRegister {
  reference: string | null;
  reviewed: boolean;
  entries: readonly YoLemmaEntry[];
}

export function compileRegister(register: LemmaRegister, locale: string) {
  const forms = new Map<string, YoLemmaEntry[]>();
  const keys = new Set<string>();
  let maxLength = 1;
  for (const entry of register.entries) {
    if (!entry.lemma.trim() || keys.has(entry.lemma) || !entry.forms.length) throw new Error(`Invalid lemma ${entry.lemma}`);
    keys.add(entry.lemma);
    if ("rank" in entry && entry.rank !== undefined && bandForRank(entry.rank) !== entry.wordBand) {
      throw new Error(`Inconsistent band for ${entry.lemma}`);
    }
    for (const input of new Set(entry.forms.map(normalize))) {
      const form = /^(ja|zh)$/.test(locale) ? wordRuns(input, locale).flat().join(" ") : input;
      if (!form) throw new Error(`Empty form for ${entry.lemma}`);
      forms.set(form, [...(forms.get(form) ?? []), entry]);
      maxLength = Math.max(maxLength, form.split(/\s+/u).length);
    }
  }
  return { keys, match: (text: string) => matchForms(text, locale, forms, maxLength) };
}

interface LexicalMatch {
  surface: string;
  words: number;
  entries: YoLemmaEntry[];
  status: "matched" | "unknown" | "conflict";
}

function matchForms(text: string, locale: string, forms: Map<string, YoLemmaEntry[]>, maxLength: number) {
  const matches: LexicalMatch[] = [];
  for (const run of wordRuns(text, locale)) {
    let i = 0;
    while (i < run.length) {
      let length = Math.min(maxLength, run.length - i);
      while (length > 1 && !forms.has(run.slice(i, i + length).join(" "))) length--;
      const surface = run.slice(i, i + length).join(" ");
      let candidates = forms.get(surface);
      let conflict = (candidates?.length ?? 0) > 1;
      if (!candidates && locale === "it") {
        const parts = surface.match(/^(l'|un'|d')(.+)$/u);
        if (parts) {
          const prefix = forms.get(parts[1]), rest = forms.get(parts[2]);
          if (prefix && rest) {
            candidates = [...prefix, ...rest];
            conflict = prefix.length !== 1 || rest.length !== 1;
          }
        }
      }
      matches.push({ surface, words: length, entries: candidates ?? [],
        status: !candidates ? "unknown" : conflict ? "conflict" : "matched" });
      i += length;
    }
  }
  return matches;
}

export function lexicalCeiling(matches: readonly LexicalMatch[]) {
  const bands = matches.filter(m => m.status === "matched").flatMap(m => m.entries)
    .filter(e => e.lexicalClass !== "proper" && e.wordBand !== "unbanded").map(e => e.wordBand).sort();
  const partial = matches.some(m => m.status !== "matched" || m.entries.some(e => e.lexicalClass !== "proper" && e.wordBand === "unbanded"));
  const highest = bands.at(-1) ?? null;
  return { highest, certified: partial ? null : highest };
}

export function previousCoverage(matches: readonly LexicalMatch[], known: ReadonlySet<string>) {
  let covered = 0, eligible = 0;
  for (const match of matches) {
    if (match.status === "matched" && match.entries.every(e => e.lexicalClass === "proper")) continue;
    eligible += match.words;
    if (match.status === "matched" && match.entries.every(e => e.lexicalClass === "proper" || known.has(e.lemma))) covered += match.words;
  }
  return { covered, eligible };
}

export function lexicalAudit(passages: readonly LexicalPassage[], register: LemmaRegister, locale: string) {
  const { keys, match: matchText } = compileRegister(register, locale);
  const taught = new Set<string>();
  const productive = new Map<string, Set<string>>();
  const unknown = new Map<string, Set<string>>();
  const conflicts = new Map<string, Set<string>>();
  const record = (map: Map<string, Set<string>>, key: string, id: string) => {
    const ids = map.get(key) ?? new Set<string>();
    map.set(key, ids.add(id));
  };
  for (const passage of passages) {
    for (const match of matchText(passage.text)) {
      if (match.status !== "matched") {
        record(match.status === "conflict" ? conflicts : unknown, match.surface, passage.itemId);
        continue;
      }
      for (const entry of match.entries) {
        taught.add(entry.lemma);
        if (passage.productive) record(productive, entry.lemma, passage.itemId);
      }
    }
  }
  const list = (map: Map<string, Set<string>>) =>
    Object.fromEntries([...map].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, ids]) => [key, [...ids]]));
  const dead = [...keys].filter(key => !taught.has(key));
  const used = register.entries.filter(entry => taught.has(entry.lemma));
  const bandCounts = { b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0, unbanded: 0 };
  for (const entry of used) bandCounts[entry.wordBand]++;
  const admissible = used.filter(entry => entry.lexicalClass !== "proper");
  const missing = admissible.filter(entry => entry.bandReason === "missing" || entry.bandReason === "loanword");
  const percent = admissible.length ? missing.length * 100 / admissible.length : null;
  const content = used.filter(entry => entry.lexicalClass === "content");
  const productiveContent = content.filter(entry => productive.has(entry.lemma)).length;
  return {
    reference: register.reference, reviewed: register.reviewed,
    complete: Boolean(register.reference && register.reviewed && passages.length && used.length
      && !unknown.size && !conflicts.size && !dead.length),
    content: content.length, productiveContent, grammatical: used.filter(entry => entry.lexicalClass === "grammatical").length,
    proper: used.length - admissible.length, receptiveContent: content.length - productiveContent,
    productiveRatio: content.length ? productiveContent / content.length : null,
    missingPercent: percent, referenceStatus: percent === null ? "non calculable" : percent > 5 ? "insuffisante" : percent === 5 ? "à la limite" : "dans la cible",
    bandCounts, dead, unknown: list(unknown), conflicts: list(conflicts), productiveEvidence: list(productive),
    unbanded: used.filter(entry => entry.wordBand === "unbanded").map(entry => ({ lemma: entry.lemma, reason: entry.bandReason })),
  };
}

export function qualifiesForFluency(rule: YoFluencyRule, priorItems: ReadonlySet<string>, known: number, eligible: number) {
  return rule.priorItemIds.length > 0 && rule.priorItemIds.every(id => priorItems.has(id))
    && Object.values(rule.learnerConstraint).every(value => value.trim().length > 0)
    && Boolean(rule.learnerConstraint.fr?.trim() && rule.learnerConstraint.en?.trim())
    && Number.isFinite(rule.estimatedMinutes) && rule.estimatedMinutes > 0
    && Number.isSafeInteger(known) && Number.isSafeInteger(eligible) && eligible > 0
    && known <= eligible && known / eligible >= 0.95;
}
