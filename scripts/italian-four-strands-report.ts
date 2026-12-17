import { createHash } from "node:crypto";
import { minutesVersion, rollingWindows, strands, summarize, validateLesson } from "../lib/yo/fourStrands";
import { compileRegister, lexicalAudit, previousCoverage, qualifiesForFluency } from "../lib/yo/lexicalAudit";
import { italianCanDos } from "../lib/yo/italian/course/canDo";
import { italianTimeline } from "../lib/yo/italian/course/auditTimeline";
import { courseAssessments, italianCourseUnits } from "../lib/yo/italian/course/courseData";
import { italianLemmas } from "../lib/yo/italian/lemmas";
import type { YoCefrLevel } from "../lib/yo/types";

export function auditItalian(level: YoCefrLevel = "A1") {
  const timeline = italianTimeline(italianCourseUnits, courseAssessments);
  const diagnostics = [...timeline.diagnostics];
  const known = new Set<string>(), prior = new Set<string>();
  const lexicon = compileRegister(italianLemmas, "it");
  const allItems = timeline.items.filter(item => {
    const matches = item.passages.flatMap(p => lexicon.match(p.text));
    let include = true;
    if (item.meta.strand === "fluency") {
      const { covered, eligible } = previousCoverage(matches, known);
      include = italianLemmas.reviewed && qualifiesForFluency(item.meta.fluencyRule, prior, covered, eligible);
      if (!include) diagnostics.push(`${item.id}: fluency criteria unverified, excluded from minutes`);
    }
    if (include) {
      prior.add(item.id);
      for (const match of matches) if (match.status === "matched") {
        for (const entry of match.entries) known.add(entry.lemma);
      }
    }
    return include;
  });
  const items = allItems.filter(i => i.meta.cefr === level);
  const unitIds = [...new Set(items.map(i => i.unit))];
  const ids = new Set(items.map(i => i.id));
  const allowed = new Set(italianCanDos.map(d => d.id));
  const lessonIds = new Set(items.map(i => i.lesson).filter(Boolean));
  const lessons = timeline.lessons.filter(l => lessonIds.has(l.id));
  const pendingLessons = lessons.flatMap(l => {
    const reason = validateLesson(l.meta, allowed);
    if (reason && reason !== "missing lesson annotation") diagnostics.push(`${l.id}: ${reason}`);
    return reason || l.meta?.canDoIds.length === 0 ? [{ id: l.id, reason: reason ?? l.meta!.canDoEmptyReason! }] : [];
  });
  const descriptors = italianCanDos.map(d => {
    const lessonsForId = lessons.filter(l => l.meta?.canDoIds.includes(d.id));
    for (const l of lessonsForId) if (!d.unitIds.includes(l.unit)) diagnostics.push(`${l.id}: ${d.id} outside P4 units`);
    const evidenceIds = (d.evidenceIds ?? []).filter(id => ids.has(id) &&
      items.some(i => i.id === id && (i.role === "assessment" || i.role === "production")));
    for (const id of d.evidenceIds ?? []) if (!evidenceIds.includes(id)) diagnostics.push(`${d.id}: invalid evidence ${id}`);
    return { ...d, lessons: lessonsForId.map(l => l.id), evidenceIds,
      evidenceStatus: evidenceIds.length ? "linked" : "assess.cando.no_evidence" };
  });
  for (const i of items) for (const id of i.meta.canDoIds) if (!allowed.has(id)) diagnostics.push(`${i.id}: unknown ${id}`);
  const timed = items.map(i => ({ id: i.id, unit: i.unit, strand: i.meta.strand,
    minutes: i.minutes, selfRated: i.role === "speaking" && i.meta.strand === "output" }));
  const totals = summarize(timed);
  const units = unitIds.map(unit => ({ unit, ...summarize(timed.filter(i => i.unit === unit)) }));
  const windows = rollingWindows(timed);
  const roleMinutes = (role: string) => items.filter(i => i.role === role).reduce((v, i) => v + i.minutes, 0);
  const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const cumulativeItems = allItems.filter(i => levels.indexOf(i.meta.cefr) <= levels.indexOf(level));
  const families = lexicalAudit(cumulativeItems.flatMap(i => i.passages), italianLemmas, "it");
  const digest = createHash("sha256").update(JSON.stringify({ items, descriptors, register: italianLemmas })).digest("hex");
  return { language: "it", edition: "base", cefr: level, minutesVersion, digest,
    lessonCount: lessons.length, phraseCount: lessons.reduce((n,l) => n + l.vocabularyCount, 0),
    totals, units, windows, assessmentMinutes: roleMinutes("assessment"), speakingMinutes: roleMinutes("speaking"),
    scaffoldedMinutes: roleMinutes("dialogue"), diagnostics, pendingLessons, descriptors, families, items };
}

export type ItalianAudit = ReturnType<typeof auditItalian>;
const n = (v: number) => v.toFixed(2).replace(".", ",");
const share = (v: number | null) => v === null ? "—" : n(v) + " %";
function parts(summary: ItalianAudit["totals"]["all"]) {
  return summary.shares.map(s => s.percent === null ? "—" : n(s.percent)).join(" / ");
}

export function renderItalianReport(r: ItalianAudit, date: string, revision: string) {
  const missing = r.descriptors.filter(d => !d.lessons.length);
  const noEvidence = r.descriptors.filter(d => !d.evidenceIds.length);
  const lines = [
    `# Italien ${r.cefr} · Audit Four Strands · Parcours de base`, "",
    `${date} · Contenu de départ \`${revision}\` · Table \`${r.minutesVersion}\` · Empreinte des données auditées \`${r.digest}\``, "",
    `${r.lessonCount} leçons, ${r.units.length} unités, ${r.items.length} items comptés. Temps estimé par le modèle statique.`,
    `${r.assessmentMinutes} minutes de bilan, ${r.speakingMinutes} minutes de parole autoévaluée et ${r.scaffoldedMinutes} minutes de dialogue échafaudé sont incluses.`, "",
    "| Volet | Minutes | Part | Verdict | Minutes hors parole autoévaluée | Part | Verdict |",
    "| --- | ---: | ---: | --- | ---: | ---: | --- |",
    ...r.totals.all.shares.map((s,i) => {
      const b = r.totals.withoutSelfRated.shares[i];
      return `| ${s.strand} | ${r.totals.all.minutes[s.strand]} | ${share(s.percent)} | ${s.verdict} | ${r.totals.withoutSelfRated.minutes[s.strand]} | ${share(b.percent)} | ${b.verdict} |`;
    }),
    `| **Total** | **${r.totals.all.total}** | | | **${r.totals.withoutSelfRated.total}** | | |`, "",
    r.totals.all.minutes.fluency === 0
      ? "Aucune activité admissible de fluidité. Prévoir des relectures à temps cible ou des réécoutes à vitesse annoncée d’un matériel déjà enseigné."
      : "La fluidité comprend les activités dont le contenu antérieur et la contrainte ont été vérifiés.", "",
    "## Unités", "", "Parts en % dans l’ordre apport / production / étude de la langue / fluidité.", "",
    "| Unité | Minutes proposées | Parts | Minutes hors parole autoévaluée | Parts |",
    "| --- | ---: | --- | ---: | --- |",
    ...r.units.map(u => `| ${u.unit} | ${u.all.total} | ${parts(u.all)} | ${u.withoutSelfRated.total} | ${parts(u.withoutSelfRated)} |`),
    "", "## Fenêtres glissantes de 20 heures", "",
    `${r.windows.length} fenêtres aux frontières des items. Les deux lectures portent sur la même portion du parcours. Les bornes, les minutes, les parts et les verdicts de chaque fenêtre sont disponibles avec \`npm run --silent audit:yo-four-strands -- --json\`.`, "",
  ];
  if (!r.windows.length) lines.push("Fenêtre de 20 h incomplète.", "");
  else {
    lines.push("| Volet | Part minimale–maximale | Part minimale–maximale hors parole autoévaluée |", "| --- | --- | --- |");
    for (const [i, strand] of strands.entries()) {
      const range = (mode: "all" | "withoutSelfRated") => {
        const p = r.windows.flatMap(w => w[mode].shares[i].percent ?? []);
        return p.length ? `${n(Math.min(...p))}–${n(Math.max(...p))} %` : "—";
      };
      lines.push(`| ${strand} | ${range("all")} | ${range("withoutSelfRated")} |`);
    }
  }
  lines.push("", "## Familles de mots", "", `Le catalogue compte ${r.phraseCount} entrées de vocabulaire (somme des listes par leçon).`,
    r.families.complete
      ? `Familles de contenu enseignées : ${r.families.content}, dont ${r.families.productiveContent} productives. Familles grammaticales : ${r.families.grammatical}.`
      : `Comptage lexical partiel. ${Object.keys(r.families.unknown).length} formes de surface distinctes attendent un rattachement au registre. Le nombre exact de familles enseignées, le ratio productif et l’écart aux cibles A1 (600 / environ 400) restent indéterminés.`,
    `Référence de fréquence : ${r.families.reference ?? "à confirmer"}. Taux d’insuffisance : ${r.families.missingPercent === null ? "non calculable" : n(r.families.missingPercent) + " %"}.`,
    "", "## Descripteurs P4", "", `${r.descriptors.length - missing.length}/${r.descriptors.length} descripteurs reliés à une leçon. ${noEvidence.length} sans preuve référencée.`,
    "", "| Descripteur | Leçons annotées | Preuve |", "| --- | --- | --- |",
    ...r.descriptors.map(d => `| ${d.id} | ${d.lessons.join(", ") || "—"} | ${d.evidenceIds.join(", ") || d.evidenceStatus} |`),
    "", "Leçons en attente d’annotation ou avec une justification explicite :", "",
    ...r.pendingLessons.map(l => `- \`${l.id}\` · ${l.reason}`),
    "", "## Qualité des données", "",
    `Activités de carte classées selon la convention apport/écoute du pilote, à confirmer par un auteur natif : ${r.items.filter(i => i.role === "map").map(i => i.id).join(", ") || "aucune"}.`,
    ...r.diagnostics.map(d => `- ${d}`), "",
    "Reproduction : `npm run audit:yo-four-strands` (Markdown), `npm run --silent audit:yo-four-strands -- --json` (données détaillées), `npm run test:yo-four-strands` (tests).");
  return lines.join("\n") + "\n";
}
