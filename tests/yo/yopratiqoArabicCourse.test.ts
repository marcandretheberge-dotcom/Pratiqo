import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ARABIC_CULTURE_PASS_MARK, arabicCheckpoint, arabicCitadel, arabicCitadelRounds, arabicCultureQuiz, arabicCultureRounds, arabicRounds, arabicSequence, arabicStops, ARABIC_TRAVEL_GAME_PREFIX } from "../../lib/yo/arabic/course";
import { koreanStops } from "../../lib/yo/korean/course";
import { isYoDraftPreviewEnabled, isYoLanguageVisible } from "../../lib/yo/config/draftPreview";
import { targetDir } from "../../lib/yo/config/textDirection";
import { draftIntroCourses, findIntroCourse, introCourses } from "../../lib/yo/shared/course";
import { introContinuation } from "../../lib/yo/shared/continuation";
import { courseSteps } from "../../lib/yo/shared/steps";

const ARABIC = /[؀-ۿ]/;
const LATIN = /[A-Za-z]/;
const arabicOrNumber = (value: string) => ARABIC.test(value) || /^[\d:]+( JD)?$/.test(value);

test("the Amman travel course matches the Korean course shape: 12 stops and a checkpoint", () => {
  assert.equal(arabicStops.length, koreanStops.length);
  assert.equal(new Set(arabicStops.map(s => s.id)).size, 12);
  assert.ok(!arabicStops.some(s => s.id === "bilan"));
  assert.equal(arabicCheckpoint.length, 12);
  for (const stop of arabicStops) assert.equal(arabicRounds(stop).length, 2 + stop.words.length, stop.id);
  assert.equal(ARABIC_TRAVEL_GAME_PREFIX, "ar:travel:v1:");
});

test("every Arabic answer is in Arabic script, unique among its choices, and never Latin", () => {
  for (const stop of arabicStops) {
    for (const exchange of [stop.exchange, stop.checkpoint]) {
      assert.ok(ARABIC.test(exchange.cue), stop.id + " cue");
      const choices = [exchange.answer, ...exchange.alternatives];
      assert.equal(choices.length, 3, stop.id);
      assert.equal(new Set(choices).size, 3, stop.id);
      for (const choice of choices) assert.ok(arabicOrNumber(choice), `${stop.id}: ${choice}`);
    }
    assert.ok(stop.pieces.length >= 2 && stop.pieces.every(p => ARABIC.test(p) && !LATIN.test(p)), stop.id + " pieces");
    assert.equal(new Set(stop.pieces).size, stop.pieces.length, stop.id + " tiles must be distinguishable");
    assert.equal(stop.words.length, 3);
    for (const w of stop.words) {
      assert.ok(ARABIC.test(w.term) && !LATIN.test(w.term), w.term);
      for (const l of ["fr", "en", "es"] as const) assert.ok((w.meaning[l] ?? "").length > 0);
    }
    for (const l of ["fr", "en", "es"] as const) assert.ok(stop.title[l] && stop.tip[l], stop.id + " " + l);
  }
});

test("the Arabic first-words intro runs on the shared engine but stays out of published lists", () => {
  const course = findIntroCourse("arabe");
  assert.ok(course);
  assert.equal(course.language, "ar");
  assert.equal(course.speechLocale, "ar-JO");
  assert.ok(!introCourses.some(c => c.slug === "arabe"), "published intro list (audio plans, catalogue tests) is unchanged");
  assert.deepEqual(draftIntroCourses.map(c => c.slug), ["arabe"]);
  assert.equal(course.phrases.length, 19);
  assert.equal(course.missions.length, 3);
  assert.equal(course.final.length, 6);
  for (const p of course.phrases) {
    assert.ok(ARABIC.test(p.text) && !LATIN.test(p.text), p.id);
    if (p.parts) {
      assert.equal(p.parts.join(" "), p.text, p.id + " tiles rebuild the sentence");
      assert.equal(new Set(p.parts).size, p.parts.length, p.id + " tiles must be distinguishable");
    }
  }
  for (const m of course.missions) for (const e of m.practice) {
    if (e.kind === "order") assert.ok(course.phrases.find(p => p.id === e.answer)?.parts, e.id);
  }
  const steps = courseSteps(course);
  assert.ok(steps.length > 0);
  for (const m of course.missions) for (const e of m.preparation) {
    assert.equal(new Set(e.options).size, 3, e.id);
    assert.equal(e.options.filter(o => o === e.answer).length, 1, e.id);
  }
  const next = introContinuation(course, "travel", "fr");
  assert.match(next.title.fr, /Amman/);
  assert.equal(next.href, "/yo/langues/arabe/parcours?lang=fr");
});

test("Arabic text is laid out right to left; other languages keep their markup", () => {
  assert.equal(targetDir("ar"), "rtl");
  assert.equal(targetDir("ar-JO"), "rtl");
  for (const id of ["ko-KR", "it", "es", "fr-CA", "ja", "zh-Hans"]) assert.equal(targetDir(id), undefined, id);
});

test("draft languages answer 404 in production, even with the preview flag", () => {
  assert.equal(isYoLanguageVisible("ar", {}), false);
  assert.equal(isYoLanguageVisible("ar", { YOPRATIQO_DRAFT_LANGUAGES_PREVIEW: "1", VERCEL_ENV: "production" }), false);
  assert.equal(isYoLanguageVisible("ar", { YOPRATIQO_DRAFT_LANGUAGES_PREVIEW: "1", VERCEL_ENV: "preview" }), true);
  assert.equal(isYoLanguageVisible("ar", { YOPRATIQO_DRAFT_LANGUAGES_PREVIEW: "1" }), true);
  assert.equal(isYoDraftPreviewEnabled({ YOPRATIQO_DRAFT_LANGUAGES_PREVIEW: "true" }), false);
  for (const id of ["ko", "it", "es"]) assert.equal(isYoLanguageVisible(id, {}), true, id);
  for (const file of ["app/yo/langues/arabe/parcours/page.tsx", "app/yo/langues/arabe/parcours/[unitId]/page.tsx",
    "app/yo/langues/[language]/demarrer/page.tsx", "app/yo/langues/[language]/demarrer/vocabulaire/page.tsx",
    "app/yo/pratique/[language]/[focus]/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /isYoLanguageVisible\(/, file);
    assert.match(source, /notFound\(\)/, file);
  }
  assert.match(readFileSync("app/yo/langues/arabe/page.tsx", "utf8"), /index: false/);
});

test("the Citadel mission reuses earlier stops, cites an official source and is followed by a fair culture quiz", () => {
  assert.deepEqual(arabicSequence.slice(-3), ["citadelle", "quiz", "bilan"]);
  assert.equal(arabicSequence.length, 15);
  assert.equal(new Set(arabicSequence).size, 15);
  assert.ok(arabicCitadel.dialogue.length >= 4);
  for (const exchange of arabicCitadel.dialogue) {
    const choices = [exchange.answer, ...exchange.alternatives];
    assert.equal(new Set(choices).size, 3);
    assert.ok(ARABIC.test(exchange.cue) && choices.every(arabicOrNumber), exchange.cue);
  }
  assert.equal(new Set(arabicCitadel.pieces).size, arabicCitadel.pieces.length);
  assert.equal(arabicCitadelRounds().length, arabicCitadel.dialogue.length + 1 + arabicCitadel.words.length);
  assert.ok(arabicCitadel.facts.length >= 2);
  for (const fact of arabicCitadel.facts) assert.match(fact.source.url, /^https:\/\/doa\.gov\.jo\//);

  assert.equal(arabicCultureQuiz.length, 6);
  assert.equal(arabicCultureRounds.length, 6);
  assert.equal(ARABIC_CULTURE_PASS_MARK, 5);
  const taughtPlaces = new Set([...arabicStops.map(s => s.id), arabicCitadel.id]);
  const taughtText = (id: string) => {
    const stop = arabicStops.find(s => s.id === id);
    const parts = stop ? [stop.tip.fr, ...stop.words.map(w => w.term), stop.exchange.cue, stop.checkpoint.cue, stop.checkpoint.answer]
      : [arabicCitadel.tip.fr, ...arabicCitadel.facts.map(f => f.text.fr)];
    return parts.join(" ");
  };
  for (const q of arabicCultureQuiz) {
    assert.ok(taughtPlaces.has(q.taughtIn), q.taughtIn);
    const core = q.answer.split(" (")[0];
    assert.ok(taughtText(q.taughtIn).includes(core), `${core} must be taught in ${q.taughtIn}`);
    assert.equal(new Set([q.answer, ...q.alternatives]).size, 3);
  }
});
