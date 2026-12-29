import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { YoSpeechButton, dominicanPracticePath, sanitizeYoSpeechText } from "@/components/yo/YoSpeechButton";
import recordings from "@/lib/yo/audio/dominicanPracticePaths.json";
import { arrivalListeningScenes } from "@/lib/yo/dominicanArrivalListening";
import { dominicanRepublicHotelAirport as hotel } from "@/lib/yo/dominicanRepublicHotelAirport";
import { dominicanRepublicFoodCulture as food } from "@/lib/yo/dominicanRepublicFoodCulture";
import { dominicanRepublicExplore as explore } from "@/lib/yo/dominicanRepublicExplore";
import { dominicanRepublicA2Capstone as capstone } from "@/lib/yo/dominicanRepublicA2Capstone";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";

Object.defineProperty(globalThis, "React", { value: React, configurable: true, writable: true });

function correct(question: { options: Array<{ id: string; target: string }>; correctOptionId: string }) {
  const option = question.options.find(value => value.id === question.correctOptionId);
  assert.ok(option, question.correctOptionId);
  return option.target;
}

// Inventory the actual audio controls. Hidden distractors, translations and learner text are excluded.
function practiceTexts() {
  const targets = (items: { target: string }[]) => items.map(item => item.target);
  const common = (lesson: typeof food | typeof explore | typeof capstone) => [
    ...targets(lesson.phraseBank), ...lesson.flashcards.map(card => card.front),
    ...lesson.quizQuestions.map(correct), ...lesson.finalGame.rounds.map(correct),
  ];
  const extended = (lesson: typeof explore | typeof capstone) => [
    ...lesson.grammarCards.flatMap(card => targets(card.examples)),
    ...lesson.readingTexts.map(text => text.paragraphs.join("\n\n")),
  ];
  return [
    [...targets(hotel.corePhrases), ...hotel.flashcards.map(card => card.front),
      ...hotel.miniMission.steps.map(step => step.targetPhrase), ...hotel.practiceQuestions.map(correct)],
    [...common(food), ...food.foodCards.map(card => card.orderPhrase),
      ...food.cultureCards.map(card => card.phrase), ...food.earCards.map(card => card.practicePhrase),
      ...food.dialogues.flatMap(dialogue => targets(dialogue.lines))],
    [...common(explore), ...extended(explore), ...explore.placeCards.map(place => place.phrase),
      ...explore.earCards.map(card => card.practicePhrase),
      ...[explore.transportDialogue, explore.directionsDialogue, explore.dayTripDialogue].flatMap(dialogue => targets(dialogue.lines))],
    [...common(capstone), ...extended(capstone), ...capstone.readingTexts.flatMap(text => text.paragraphs),
      ...capstone.dialogues.flatMap(dialogue => targets(dialogue.lines)), ...capstone.fastSpeechSection.pairs.map(pair => pair.asked),
      ...capstone.writingTasks.flatMap(task => [task.sampleAnswer, ...task.usefulPhrases]),
      ...capstone.roleplayCards.flatMap(card => [card.modelSentence, ...card.targetPhrases])],
  ];
}

test("every Dominican practice target in modules 2–5 resolves to an exact recording", () => {
  const modules = practiceTexts();
  assert.deepEqual(modules.map(items => new Set(items.map(sanitizeYoSpeechText)).size), [28, 108, 135, 220]);
  const keys = new Set<string>();
  for (const text of modules.flat()) {
    const key = sanitizeYoSpeechText(text);
    keys.add(key);
    const path = dominicanPracticePath(text);
    assert.ok(path, text);
    assert.equal(dominicanPracticePath(text.normalize("NFD")), path);
  }
  assert.equal(keys.size, 459);
  assert.deepEqual(new Set(Object.keys(recordings)), keys);
  for (const scene of Object.values(arrivalListeningScenes)) {
    for (const line of [...scene.lines, ...scene.practiceLines]) {
      if (keys.has(line.target)) assert.equal(dominicanPracticePath(line.target), line.audioSrc);
    }
  }
  for (const text of ["", "__proto__", "constructor", "Hola, buenos días?", "Hello", "Mi respuesta libre"]) {
    assert.equal(dominicanPracticePath(text), undefined);
  }
});

test("recorded practice has accessible playback and speed controls without a browser voice", () => {
  for (const [index, phrases] of practiceTexts().entries()) {
    for (const locale of ["fr", "en", "es"] as const) {
      const markup = renderToStaticMarkup(React.createElement(YoSpeechButton, { text: phrases[0], locale, compact: true }));
      assert.match(markup, /data-pronunciation-state="idle"/, "Module " + (index + 2));
      assert.match(markup, /aria-pressed="false"/);
      assert.ok(markup.includes({ fr: "Ralentir", en: "Slow down", es: "Más lento" }[locale]));
      assert.doesNotMatch(markup, /disabled|<audio/);
    }
  }
  const unknown = renderToStaticMarkup(React.createElement(YoSpeechButton, { text: "Sin grabación.", locale: "es" }));
  assert.match(unknown, /Audio no disponible/);
  assert.doesNotMatch(unknown, /data-pronunciation-state/);
});

test("Dominican practice paths stay local and each file contains complete audio frames", () => {
  const files = Object.values(recordings);
  assert.equal(new Set(files).size, files.length);
  for (const path of files) {
    assert.match(path, /^\/audio\/yo\/(?:extension\/es-do\/\d{3}|premium\/es-419\/[a-f0-9]{64}|es\/do\/module-2\/arrival-v1\/(?:airport-05|hotel-01|hotel-repeat))\.mp3$/);
    const { durationSeconds } = validateMp3(readFileSync("public" + path));
    assert.ok(durationSeconds > 0.3, path);
  }
});
