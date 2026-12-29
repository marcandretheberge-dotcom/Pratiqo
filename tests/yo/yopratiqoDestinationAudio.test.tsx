import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { YoSpanishAudioButton } from "../../components/yo/YoSpanishAudioButton";
import type { TapRound } from "../../lib/yo/practice/tapRounds";
import { destinationLessons } from "../../lib/yo/spanish/destinationLessons";
import { feriaLessons } from "../../lib/yo/spanish/feria";
import { montevideoStops } from "../../lib/yo/spanish/uruguayTrip";
import { approvedMontevideoClip, stopListening } from "../../lib/yo/spanish/montevideoListening";
import { destinationAudioPath, destinationGameAudio } from "../../lib/yo/spanish/destinationAudio";
import { dominicanFirstMission, spanishIntroRecording } from "../../lib/yo/spanish/introAudio";
import { buildPublicAudioUrl } from "../../lib/yo/audio/audioUrl";
import paths from "../../lib/yo/spanish/audioPaths.json";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";

Object.defineProperty(globalThis, "React", { value: React, configurable: true });

const postcards = Object.values(destinationLessons).flatMap(country => Object.values(country));
const stops = montevideoStops.flatMap(stop => [
  stop.core, stopListening(stop.id), ...stop.interests.map(interest => interest.rounds),
]);

function playbackTexts(round: TapRound) {
  const cue = round.cue && !round.cue.includes("___") ? [round.cue] : [];
  if (round.kind === "tiles") return [...cue, round.pieces.join(" ")];
  return [...cue, round.answer, ...(!round.cue ? round.alternatives : [])];
}

test("Spanish introductions, postcards, market activities and Montevideo stops cover every playable text", () => {
  assert.equal(postcards.length, 12);
  const lessons = [...postcards, ...Object.values(feriaLessons)].map(lesson => lesson.rounds);
  const required = new Set([...lessons, ...stops].flatMap(rounds => rounds.flatMap(playbackTexts)));
  for (const text of [dominicanFirstMission, "Sí / No"]) {
    required.add(text);
    const local = spanishIntroRecording(text);
    assert.ok(local);
    assert.equal(buildPublicAudioUrl(local), destinationAudioPath(text));
  }
  assert.deepEqual(new Set(Object.keys(paths)), required);
  for (const rounds of lessons) {
    const clips = destinationGameAudio(rounds);
    assert.deepEqual(new Set(Object.keys(clips)), new Set(rounds.flatMap(playbackTexts)));
    for (const [text, clip] of Object.entries(clips)) assert.equal(clip, destinationAudioPath(text));
  }
  for (const [text, path] of Object.entries(paths)) {
    assert.equal(destinationAudioPath(text.normalize("NFD")), path);
    assert.match(path, /^\/audio\/yo\/[a-zA-Z0-9_/-]+\.mp3$/);
    assert.ok(validateMp3(readFileSync("public" + path)).durationSeconds > 0.2, text);
  }
});

test("legacy Spanish cards and the Dominican mission use the deck's recorded player", () => {
  for (const text of ["Sí / No", dominicanFirstMission]) {
    const markup = renderToStaticMarkup(<YoSpanishAudioButton text={text} locale="fr" />);
    assert.match(markup, /data-yo-audio-state="idle"/);
    assert.doesNotMatch(markup, /disabled/);
  }
  assert.equal(spanishIntroRecording("¿Sí / No?"), undefined);
});

test("the original stop voices stay attached to the same questions", () => {
  for (const stop of montevideoStops) {
    for (const round of stopListening(stop.id)) {
      assert.ok(round.cue && approvedMontevideoClip(round.cue));
      assert.equal(destinationAudioPath(round.cue), approvedMontevideoClip(round.cue));
    }
  }
});

test("blank prompts, distractors and unfinished sentences have no model recording", () => {
  const grammar = feriaLessons.grammaire.rounds;
  assert.equal(destinationAudioPath("constructor"), undefined);
  for (const round of grammar) {
    const index = destinationGameAudio([round]);
    if (round.kind === "tiles") {
      for (const piece of round.pieces) assert.equal(index[piece], undefined);
      assert.ok(index[round.pieces.join(" ")]);
    } else {
      assert.ok(round.cue?.includes("___"));
      assert.equal(destinationAudioPath(round.cue!), undefined);
      assert.deepEqual(Object.keys(index), [round.answer]);
    }
  }
});
