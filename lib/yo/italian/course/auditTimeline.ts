import { estimatedMinutes, resolveScope, roles, type Role } from "../../fourStrands";
import { wordCount, type LexicalPassage } from "../../lexicalAudit";
import type { YoContentMeta, YoLessonMeta, YoResolvedContentMeta, YoScopeMeta } from "../../types";
import type { ItalianActivity } from "../italianModuleTypes";
import type { CourseAssessment, CourseUnit } from "./courseTypes";

export interface AuditItem {
  id: string;
  unit: string;
  lesson?: string;
  role: Role;
  meta: YoResolvedContentMeta;
  minutes: number;
  passages: LexicalPassage[];
}

function activityTexts(activity: ItalianActivity) {
  let shown: string[] = [], targets: string[] = [];
  switch (activity.kind) {
    case "match": shown = activity.pairs.map(p => p.it); break;
    case "order": targets = [activity.answer.join(" ")]; break;
    case "type": targets = [activity.model]; break;
    case "culture": case "choice": case "listen":
      shown = [activity.stimulus, activity.options.find(o => o.id === activity.correctId)?.it]
        .filter((s): s is string => Boolean(s));
      break;
    case "map": shown = activity.instructions; break;
    case "dialogue":
      shown = activity.turns.flatMap(t => [t.line, t.options.find(o => o.id === t.correctId)?.it ?? ""]);
      break;
    case "cafe":
      shown = [activity.orderText, ...activity.menu.map(row => row.it)];
      targets = activity.order.map(({ itemId }) => {
        const row = activity.menu.find(r => r.id === itemId);
        if (!row) throw new Error(`Unknown menu item ${itemId} in ${activity.id}`);
        return row.it;
      });
      break;
    default: throw new Error(`Unsupported activity ${(activity as ItalianActivity).id}`);
  }
  return { shown, targets };
}

export function italianTimeline(units: readonly CourseUnit[], courseAssessments: readonly CourseAssessment[]) {
  const items: AuditItem[] = [];
  const seen = new Set<string>();
  const assessments = new Map<string, CourseAssessment>();
  const lessons: { id: string; unit: string; meta?: YoLessonMeta; vocabularyCount: number }[] = [];
  const diagnostics: string[] = [];
  const unitNumbers = new Map(units.map((unit, index) => [unit.id, index]));
  const checkpoints = new Map<number, CourseAssessment[]>();
  for (const a of courseAssessments) {
    const indices = a.unitIds.map(id => unitNumbers.get(id));
    if (!indices.length || indices.some(i => i === undefined)) throw new Error(`Invalid checkpoint units: ${a.id}`);
    const last = Math.max(...indices.map(Number));
    checkpoints.set(last, [...(checkpoints.get(last) ?? []), a]);
  }

  for (const [index, unit] of units.entries()) {
    const unitScope = resolveScope({}, unit.meta);
    function add(id: string, role: Role, scope: YoScopeMeta, options: {
      lesson?: string; meta?: YoContentMeta; shown?: string[]; targets?: string[]; length?: number;
    } = {}) {
      if (seen.has(id)) throw new Error(`Duplicate activity: ${id}`);
      seen.add(id);
      const annotation: YoContentMeta = options.meta ?? roles[role];
      const meta = { ...annotation, ...resolveScope(scope, annotation) };
      const passages = [
        ...(options.shown ?? []).map(text => ({ itemId: id, text })),
        ...(options.targets ?? []).map(text => ({ itemId: id, text, productive: true })),
      ].filter(p => p.text.trim());
      items.push({ id, unit: unit.id, lesson: options.lesson, role, meta, passages,
        minutes: meta.strand === "fluency" ? meta.fluencyRule.estimatedMinutes : estimatedMinutes(role, options.length) });
    }
    function assessment(a: CourseAssessment) {
      const prior = assessments.get(a.id);
      if (prior) {
        if (JSON.stringify(prior.questions) !== JSON.stringify(a.questions) ||
            JSON.stringify(prior.meta) !== JSON.stringify(a.meta)) throw new Error(`Conflicting assessment: ${a.id}`);
        return;
      }
      assessments.set(a.id, a);
      // The ten minutes include all questions; lexical targets still come from each actual task.
      add(a.id, "assessment", unitScope, { meta: a.meta });
      const assessmentItem = items[items.length - 1];
      for (const question of a.questions) {
        const { shown, targets } = activityTexts(question);
        for (const text of shown) if (text.trim()) assessmentItem.passages.push({ itemId: question.id, text });
        for (const text of targets) if (text.trim()) assessmentItem.passages.push({ itemId: question.id, text, productive: true });
      }
    }
    if (unit.cultureStop) add(`${unit.id}-culture-stop`, "cultureStop", unitScope, {
      meta: unit.cultureStop.meta, shown: [unit.cultureStop.phrase.it],
    });
    for (const [n, lesson] of unit.lessons.entries()) {
      const scope = resolveScope(unitScope, lesson.meta);
      const section = (role: Role, shown: string[] = [], length?: number) =>
        add(`${lesson.id}-${role}`, role, scope, { lesson: lesson.id, shown, length });
      lessons.push({ id: lesson.id, unit: unit.id, meta: lesson.meta, vocabularyCount: lesson.vocabulary.length });
      section("reading", [lesson.reading.it], wordCount(lesson.reading.it, "it"));
      section("vocabulary", lesson.vocabulary.map(p => p.it), lesson.vocabulary.length);
      section("grammar", lesson.grammar.examples.map(p => p.it));
      section("pronunciation", lesson.pronunciation.practice);
      section("speaking");
      if (lesson.discovery) diagnostics.push(`${lesson.id}: discovery has no time rule`);
      for (const a of lesson.activities) {
        const role = a.id === lesson.readingActivityId && a.kind === "choice" ? "comprehension" : a.kind;
        if (!a.meta) diagnostics.push(`${a.id}: missing activity annotation`);
        add(a.id, role, scope, { lesson: lesson.id, meta: a.meta, ...activityTexts(a) });
      }
      if (unit.midpoint && n + 1 === Math.min(2, unit.lessons.length)) assessment(unit.midpoint);
    }
    assessment(unit.quiz);
    if (!unit.production.meta) diagnostics.push(`${unit.production.id}: missing production modality`);
    add(unit.production.id, "production", unitScope, { meta: unit.production.meta, shown: [unit.production.model] });
    for (const a of checkpoints.get(index) ?? []) assessment(a);
  }
  return { items, lessons, diagnostics, vocabularyCount: lessons.reduce((n, l) => n + l.vocabularyCount, 0) };
}
