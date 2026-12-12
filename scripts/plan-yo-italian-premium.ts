import { createHash } from "node:crypto";
import { italianBolognaAudio } from "../lib/yo/audio/italianBolognaAudio";
import { italianIntroAudio } from "../lib/yo/audio/italianIntroAudio";
import { italianPremiumPath, italianViolettaPath } from "../lib/yo/audio/italianPremium";
import { interestCorpus } from "../lib/yo/interests/content";
import { courseAudioPaths } from "../lib/yo/italian/course/courseAudio.server";
import { courseAssessments } from "../lib/yo/italian/course/courseData";
import type { CourseQuestion, CourseUnit } from "../lib/yo/italian/course/courseTypes";
import { listeningText } from "../lib/yo/italian/course/guidedItalian";
import { italianInterestAllUnits } from "../lib/yo/italian/interests/unitOne";
import type { ItalianActivity } from "../lib/yo/italian/italianModuleTypes";
import { FLORENCE_DISCOVERY_PHRASES } from "../lib/yo/italian/travel/journey";
import { moduleBank, personalizedItalianLegacyUnits, personalizedItalianUnits, placementChecks } from "../lib/yo/personalized/courseData";

// The lesson key is immutable. Only change the script sent to the narrator.
const readings = new Map([
  ["28", "ventotto"], ["32", "trentadue"], ["9:15", "nove e un quarto"],
  ["4,20 €", "quattro euro e venti"], ["82 €", "ottantadue euro"],
  ["9:30", "nove e trenta"], ["1 giugno.", "primo giugno"],
  ["15,50 €", "quindici euro e cinquanta"], ["Queste / rosse", "Queste, rosse"],
  ["di / e", "di, e"], ["Montréal / Bologna / Roma / Paris", "Montréal, Bologna, Roma, Paris"],
]);
export function italianRecordingScript(key: string) {
  const text = (readings.get(key) ?? key).replaceAll(" / ", ", ").replaceAll(" — ", ": ");
  if (/[0-9/€]/.test(text)) throw new Error("Review spoken form: " + key);
  return /[.?!…]$/.test(text) ? text : text + ".";
}

// Guided practice speaks the stimulus, not every printed answer or distractor.
function activityLines(activity: ItalianActivity) {
  if (activity.kind === "dialogue") return activity.turns.map(turn => turn.line);
  if (activity.kind === "map") return activity.instructions;
  if (activity.kind === "cafe") return [activity.orderText];
  const audio = listeningText(activity);
  return audio ? [audio] : [];
}
function assessmentLines(question: CourseQuestion) {
  const example = question.kind === "type" ? question.model
    : question.options.find(option => option.id === question.correctId)?.it;
  return [...activityLines(question), ...(example ? [example] : [])];
}
function unitLines(unit: CourseUnit) {
  return [
    ...unit.lessons.flatMap(lesson => [
      ...lesson.vocabulary.map(item => item.it), ...lesson.grammar.examples.map(item => item.it),
      ...lesson.pronunciation.practice, lesson.reading.it, ...lesson.activities.flatMap(activityLines),
    ]),
    ...unit.quiz.questions.flatMap(assessmentLines),
    ...(unit.midpoint?.questions.flatMap(assessmentLines) ?? []),
    ...moduleBank(unit).map(item => item.it),
  ];
}

function playbackSources() {
  const keys = new Map<string, Set<string>>();
  function include(source: string, lines: readonly string[]) {
    for (const raw of lines) {
      const text = raw.normalize("NFC").trim();
      if (!text) continue;
      const labels = keys.get(text) ?? new Set<string>();
      labels.add(source);
      keys.set(text, labels);
    }
  }
  for (const unit of personalizedItalianUnits) include(unit.id, unitLines(unit));
  for (const unit of italianInterestAllUnits) include("u01:" + unit.lessons[0].discovery?.interest, unitLines(unit));
  for (const unit of personalizedItalianLegacyUnits) include("legacy:" + unit.id, unitLines(unit));
  include("exams", courseAssessments.flatMap(test => test.questions.flatMap(assessmentLines)));
  include("placement", placementChecks.flatMap(check => assessmentLines(check.activity)));
  include("florence", FLORENCE_DISCOVERY_PHRASES);
  include("intro", italianIntroAudio.map(item => item.text));
  include("bologna", italianBolognaAudio.map(item => item.text));
  const c = interestCorpus.it;
  include("interests", [...Object.values(c.venues).map(v => v.question.text),
    ...Object.values(c.directions).map(d => d.text), c.exit.text, c.thanks.text, c.repeat.text]);
  return keys;
}

type Take = { script: string; keys: string[]; review: boolean };
type Batch = { group: string; takes: Take[]; text: string };
export function italianPremiumPlan(violettaOnly = false) {
  const sources = playbackSources();
  const paths = courseAudioPaths([...sources.keys()]);
  const prompts = [...sources].map(([key, labels]) => ({
    key, sources: [...labels], path: paths[key] ?? null,
    status: italianPremiumPath(key)
      ? (violettaOnly && !italianViolettaPath(key) ? "otherVoice" : "premium")
      : paths[key] ? "legacy" : "missing",
  }));
  const takes = new Map<string, Take>();
  const batches: Batch[] = [];
  for (const group of ["gaps", "arrival", "course", "otherVoice"]) {
    for (const p of prompts) {
      if (p.status === "premium") continue;
      const arrival = p.sources.some(s => s === "intro" || s.startsWith("u01") || s === "legacy:u01");
      const target = p.status === "otherVoice" ? "otherVoice"
        : p.status === "missing" ? "gaps" : arrival ? "arrival" : "course";
      if (group !== target) continue;
      const script = italianRecordingScript(p.key);
      // Only sentence-initial capitalization varies in these repeated lines.
      const identity = script[0].toLocaleLowerCase("it") + script.slice(1);
      const previous = takes.get(identity);
      if (previous) {
        previous.keys.push(p.key);
        continue;
      }
      const take = { script, keys: [p.key], review: p.key === "di / e" || p.key.endsWith("/ Paris") };
      takes.set(identity, take);
      let batch = batches.at(-1);
      if (!batch || batch.group !== group || batch.text.length + script.length + 1 > 1600) {
        batch = { group, takes: [], text: "" };
        batches.push(batch);
      }
      batch.takes.push(take);
      batch.text += (batch.text ? "\n" : "") + script;
    }
  }
  const summary = {
    prompts: prompts.length, premium: prompts.filter(p => p.status === "premium").length,
    missing: prompts.filter(p => p.status === "missing").length,
    otherVoice: prompts.filter(p => p.status === "otherVoice").length,
    legacy: prompts.filter(p => p.status === "legacy").length, takes: takes.size,
    batches: batches.map(b => ({ group: b.group, takes: b.takes.length, characters: b.text.length,
      sha256: createHash("sha256").update(b.text).digest("hex") })),
  };
  return { summary, prompts, batches };
}

if (process.argv[1]?.endsWith("plan-yo-italian-premium.ts")) {
  const plan = italianPremiumPlan(process.argv.includes("--violetta-only"));
  console.log(JSON.stringify(process.argv.includes("--json") ? plan : plan.summary, null, 2));
}
