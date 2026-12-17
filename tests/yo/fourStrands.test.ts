import assert from "node:assert/strict";
import test from "node:test";
import { estimatedMinutes, resolveScope, roles, rollingWindows, summarize, validateLesson, verdict, type Role } from "../../lib/yo/fourStrands";
import { bandForRank, compileRegister, lexicalAudit, lexicalCeiling, previousCoverage, qualifiesForFluency, wordCount, type LemmaRegister } from "../../lib/yo/lexicalAudit";
import { italianTimeline } from "../../lib/yo/italian/course/auditTimeline";
import { italianCourseUnits, courseAssessments } from "../../lib/yo/italian/course/courseData";
import { auditItalian } from "../../scripts/italian-four-strands-report";
import type { YoFluencyRule, YoLemmaEntry, YoStrand } from "../../lib/yo/types";

const item = (strand: YoStrand, minutes: number, selfRated = false) =>
  ({ id: "example", unit: "unit", strand, minutes, selfRated });

test("published standard, no self-rating, dictation and unit fixtures; decisions use unrounded shares", () => {
  const standard: Role[] = ["vocabulary","grammar","pronunciation","reading","match","order","comprehension","listen","type","speaking"];
  const lesson = standard.map(role => item(roles[role].strand, estimatedMinutes(role, role === "reading" ? 40 : 5), role === "speaking"));
  const summary = summarize(lesson);
  assert.deepEqual(summary.all.minutes, {input:7, output:10, language:10, fluency:0});
  assert.deepEqual(summary.withoutSelfRated.minutes, {input:7, output:5, language:10, fluency:0});
  assert.equal(summary.withoutSelfRated.shares[0].verdict, "au-dessus du plafond");
  const dictation = summarize([...lesson, item("output", 2)]);
  assert.equal(dictation.all.total, 29);
  const unit = summarize([...lesson, ...lesson, ...lesson, item("language",10), item("output",15)]);
  assert.deepEqual(unit.all.minutes, {input:21, output:45, language:40, fluency:0});
  assert.equal(unit.all.shares[0].verdict, "sous la cible");
  assert.deepEqual([0,1.99,2,20,22,25,28,30,30.001].map(verdict),
    ["absent","quasi absent","sous la cible","au plancher","au plancher","dans la cible","au plafond","au plafond","au-dessus du plafond"]);
});

test("word/phrase tiers, empty blocks, invalid input, accents and non-Latin segmentation", () => {
  assert.deepEqual([0,4,5,10,11].map(n => estimatedMinutes("vocabulary",n)), [0,2,3,3,5]);
  assert.deepEqual([0,39,40,120,121].map(n => estimatedMinutes("reading",n)), [0,2,3,3,5]);
  assert.throws(() => estimatedMinutes("reading"));
  assert.throws(() => estimatedMinutes("vocabulary",-1));
  assert.equal(wordCount("D’accordo, per favore. Caffè!", "it"),4);
  assert.ok(wordCount("我喜欢学习中文。","zh") > 1);
});

test("complete sliding windows prorate both boundaries and keep the same span for both readings", () => {
  assert.deepEqual(rollingWindows([item("input",1199)]),[]);
  assert.equal(rollingWindows([item("input",1200)]).length,1);
  const windows = rollingWindows([item("input",1),item("output",1198,true),item("language",2)]);
  assert.deepEqual(windows.map(w=>w.start),[0,1]);
  assert.deepEqual(windows[0].all.minutes,{input:1,output:1198,language:1,fluency:0});
  assert.equal(windows[1].withoutSelfRated.total,2);
  assert.equal(summarize([item("output",5,true)]).withoutSelfRated.shares[0].percent,null);
  assert.throws(() => summarize([item("output",NaN)]));
});

test("scope inherits CEFR, list overrides including empty, QC bounds and machine-readable exceptions", () => {
  const parent = {cefr:"A1" as const,canDoIds:["greet"]}, allowed = new Set(["greet"]);
  assert.deepEqual(resolveScope(parent, {canDoIds:[]}).canDoIds,[]);
  assert.equal(resolveScope(parent).cefr,"A1");
  assert.throws(() => resolveScope(parent,{cefr:"A2"}),/cefrNote/);
  assert.equal(resolveScope(parent,{cefr:"A2",cefrNote:"new form"}).cefr,"A2");
  assert.equal(resolveScope({...parent,qcLevel:3}).qcLevel,3);
  assert.throws(()=>resolveScope({...parent,qcLevel:13 as 12}));
  assert.ok(validateLesson(undefined,allowed));
  for (const ids of [[],["greet","greet"],["missing"],["1","2","3","4"]]) assert.ok(validateLesson({canDoIds:ids},allowed));
  assert.ok(validateLesson({canDoIds:[],canDoEmptyReason:" "},allowed));
  assert.equal(validateLesson({canDoIds:[],canDoEmptyReason:"awaiting descriptors"},allowed),undefined);
});

const entry = (lemma:string, forms:string[], rank = 1): YoLemmaEntry => ({
  lemma, forms, lexicalClass:"content", wordBand:"b1", rank,
});
// Fixture ranks are synthetic. No production frequency list has been approved.
const registry: LemmaRegister = { reference:"test fixture", reviewed:true, entries:[
  entry("PER FAVORE",["per favore"]), entry("PER",["per"]), entry("FAVORE",["favore"]),
  entry("D'ACCORDO",["d'accordo"]), entry("ITALIANO",["italiano"]),
  {...entry("IL",["l'"]),lexicalClass:"grammatical"} as YoLemmaEntry,
  {lemma:"YOPPO",forms:["Yoppo"],lexicalClass:"proper",wordBand:"unbanded",bandReason:"proper"},
] };

test("longest form precedes elision, normalization preserves accents and sentence boundaries", () => {
  const matches = compileRegister(registry, "it").match("Per favore! D’accordo, l’italiano. Yoppo.");
  assert.deepEqual(matches.map(m=>m.entries.map(e=>e.lemma)),[["PER FAVORE"],["D'ACCORDO"],["IL","ITALIANO"],["YOPPO"]]);
  assert.deepEqual(previousCoverage(matches,new Set(["PER FAVORE","D'ACCORDO"])),{covered:3,eligible:4});
  assert.deepEqual(compileRegister(registry, "it").match("per. Favore!").map(m=>m.surface),["per","favore"]);
  assert.equal(compileRegister({...registry,entries:[entry("BUENO",["buéno"])]},"es").match("bueno")[0].status,"unknown");
  assert.deepEqual(lexicalCeiling(matches),{highest:"b1",certified:"b1"});
  assert.deepEqual(lexicalCeiling(compileRegister(registry,"it").match("per xyz")),{highest:"b1",certified:null});
});

test("band boundaries, missing vs proper vs out-of-range and dead/conflicting forms", () => {
  assert.deepEqual([1,300,301,600,601,900,901,1400,1401,2500,2501,3000,3001].map(bandForRank),
    ["b1","b1","b2","b2","b3","b3","b4","b4","b5","b5","b6","b6","unbanded"]);
  assert.throws(()=>bandForRank(0));
  const repeated = {...registry, entries:[...registry.entries,entry("CONFLICT",["per"])]};
  const partial = lexicalAudit([{itemId:"a",text:"per xyz"}],repeated,"it");
  assert.deepEqual(partial.unknown.xyz,["a"]); assert.deepEqual(partial.conflicts.per,["a"]);
  assert.ok(partial.dead.includes("FAVORE")); assert.equal(partial.complete,false);
  const words = Array.from({length:20},(_,i)=>entry("w"+i,["w"+i]));
  const unlisted: YoLemmaEntry = { lemma:"loan", forms:["loan"], lexicalClass:"content", wordBand:"unbanded", bandReason:"loanword" };
  const proper = registry.entries.at(-1)!;
  const proportions = (ranked: number) => {
    const entries = [...words.slice(0,ranked),unlisted,proper];
    return lexicalAudit([{itemId:"list",text:entries.map(e=>e.forms[0]).join(" ")}],{...registry,entries},"it");
  };
  assert.equal(proportions(19).missingPercent,5);
  assert.equal(proportions(19).referenceStatus,"à la limite");
  assert.equal(proportions(18).referenceStatus,"insuffisante");
  assert.equal(proportions(20).referenceStatus,"dans la cible");
  assert.equal(lexicalAudit([],{...registry,entries:[proper]},"it").missingPercent,null);
});

test("fluency requires prior material, demonstrable coverage and a visible speed/time constraint", () => {
  const rule: YoFluencyRule = { method:"timedReread", priorItemIds:["r"], learnerConstraint:{fr:"2 min",en:"2 min"}, estimatedMinutes:2 };
  const prior = new Set(["r"]);
  assert.ok(qualifiesForFluency(rule,prior,19,20));
  assert.ok(!qualifiesForFluency(rule,prior,18,20));
  assert.ok(!qualifiesForFluency(rule,prior,0,0));
  assert.ok(!qualifiesForFluency(rule,new Set(),20,20));
  assert.ok(!qualifiesForFluency({...rule,learnerConstraint:{fr:"",en:""}},prior,20,20));
});

test("Italian normal authoring path, actual dictation and independent production evidence", () => {
  const r = auditItalian();
  assert.equal(r.lessonCount,36); assert.equal(r.units.length,12);
  assert.deepEqual(r.diagnostics,[]);
  assert.equal(r.descriptors.length,20);
  const first = r.items.filter(i=>i.lesson==="it1-u01-l1");
  assert.deepEqual(summarize(first.map(i=>({ ...i, strand:i.meta.strand, selfRated:i.role==="speaking" }))).all.minutes,
    {input:6,output:12,language:10,fluency:0});
  const lessonForms = ["Buongiorno","Buonasera","Sì","Grazie","Ciao","Prego","Arrivederci","Buonanotte"];
  const lex = lexicalAudit(first.flatMap(i=>i.passages),{...registry,entries:lessonForms.map(s=>entry(s,[s]))},"it");
  assert.deepEqual(Object.keys(lex.productiveEvidence).sort(),["Buonasera","Buongiorno","Grazie","Sì"]);
  assert.deepEqual(lex.productiveEvidence.Buonasera,["it1-u01-l1-dictation"]);
  assert.deepEqual(lex.productiveEvidence.Grazie,["it1-u01-l1-write"]);
  const allAssessments = italianCourseUnits.flatMap(u=>[u.quiz,...(u.midpoint?[u.midpoint]:[])]).concat(courseAssessments);
  assert.equal(r.assessmentMinutes,new Set(allAssessments.map(a=>a.id)).size*10);
  assert.equal(new Set(r.items.map(i=>i.id)).size,r.items.length);
  assert.equal(r.speakingMinutes,36*5);
  assert.equal(r.totals.all.total-r.totals.withoutSelfRated.total,r.speakingMinutes);
  assert.equal(r.windows.every(w=>w.all.total===1200),true);
  for (const u of italianCourseUnits) for (const l of u.lessons) for (const a of l.activities) {
    assert.ok(a.meta?.skill && a.meta.strand);
  }
  const duplicate = italianTimeline(italianCourseUnits,[...courseAssessments, italianCourseUnits[0].quiz]);
  assert.equal(duplicate.items.length,r.items.length);
  assert.throws(()=>italianTimeline(italianCourseUnits,[{...courseAssessments[0], unitIds:["unknown"]}]));
});

test("content metadata crosses the four model boundaries while the Japanese runner keeps its own skill", () => {
  type Card = import("../../lib/yo/types").YoLessonCard;
  type Japanese = import("../../lib/yo/japaneseCourseTypes").JapaneseActivityBase;
  type Mandarin = import("../../lib/yo/mandarin/types").Exercise;
  type Italian = import("../../lib/yo/italian/italianModuleTypes").ItalianActivityBase;
  const annotation = roles.pronunciation;
  const nodes: [Pick<Card,"meta">, Pick<Japanese,"meta"|"skill">, Pick<Mandarin,"meta">, Pick<Italian,"meta">] =
    [{meta:annotation}, {meta:annotation,skill:"grammar"}, {meta:annotation}, {meta:annotation}];
  for (const node of nodes) assert.equal(node.meta?.skill,"listening");
  assert.throws(()=>resolveScope({cefr:"A1"},undefined,"francisation"),/Québec/);
});

test("productive families accumulate only after a graded target is introduced", () => {
  const register = {...registry,entries:[entry("ITALIANO",["italiano"])]};
  const receptive = {itemId:"a1-read",text:"italiano"};
  const production = {itemId:"a2-type",text:"italiano",productive:true};
  assert.equal(lexicalAudit([receptive],register,"it").productiveContent,0);
  assert.deepEqual(lexicalAudit([receptive,production],register,"it").productiveEvidence,{ITALIANO:["a2-type"]});
});

test("learner labels have three locales with matching interpolation and no loss messaging", async () => {
  const {contentMetaLabels} = await import("../../lib/yo/contentMetaLabels");
  assert.equal(Object.keys(contentMetaLabels).length,11);
  for (const copy of Object.values(contentMetaLabels)) {
    const keys = (s:string) => [...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();
    for(const locale of ["fr","en","es"] as const) {
      assert.deepEqual(keys(copy[locale]),keys(copy.fr));
      assert.doesNotMatch(copy[locale],/\b(streak|série|perdu|lost|racha|perdido)\b/iu);
    }
  }
});

test("Dominican shared roles preserve the deck aliases and keep the A2 capstone separate", async () => {
  const { dominicanRepublicA1: data } = await import("../../lib/yo/dominicanRepublicA1");
  const parent = { cefr: data.module.cefrLevel };
  assert.equal(resolveScope(parent, data.module.lessons[0].meta).cefr, "A1");
  assert.equal(resolveScope(parent, data.module.lessons.at(-1)?.meta).cefr, "A2");
  assert.equal(data.flashcardSample, data.flashcardDeck[0]);
  assert.equal(data.quizSample, data.quizQuestions[0]);
  assert.ok(data.flashcardDeck.every(card => card.meta?.strand === "language"));
  assert.ok(data.quizQuestions.every(question => question.meta?.strand === "language"));
  const dialogue = data.detailedSections.find(section => section.dialogue)?.dialogue;
  assert.equal(dialogue?.meta?.skill, "reading");
});
