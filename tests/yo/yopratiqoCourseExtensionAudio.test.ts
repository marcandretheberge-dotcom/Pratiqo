import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import * as React from "react";
import GermanHome from "@/app/yo/langues/allemand/parcours/page";
import PortugueseHome from "@/app/yo/langues/portugais-bresil/parcours/page";
import de from "@/lib/yo/audio/extension/de.json";
import pt from "@/lib/yo/audio/extension/pt.json";
import ja from "@/lib/yo/audio/extension/ja.json";
import zh from "@/lib/yo/audio/extension/zh.json";
import it from "@/lib/yo/audio/extension/it.json";
import { recordingFor } from "@/lib/yo/audio/extension/recordings";
import { getJapaneseFoundationAudioItem } from "@/lib/yo/audio/japaneseFoundationAudio";
import { foundationPlaybackTexts } from "@/lib/yo/foundations/audio.server";
import { germanAudioPaths } from "@/lib/yo/german/courseAudio.server";
import { germanPublishedAudio } from "@/lib/yo/german/courseAudioPublished";
import { germanCourseUnits, germanCultureFinal, germanFinal, germanExtendedFinal } from "@/lib/yo/german/courseData";
import { portugueseAudioPaths } from "@/lib/yo/portuguese/courseAudio.server";
import { portuguesePublishedAudio } from "@/lib/yo/portuguese/courseAudioPublished";
import { portugueseCourseUnits, portugueseCultureFinal, portugueseFinal, portugueseExtendedFinal } from "@/lib/yo/portuguese/courseData";
import { japaneseCourseUnits, japaneseFinalAssessment, japaneseExtendedFinalAssessment } from "@/lib/yo/japaneseCourse";
import { mandarinUnits, mandarinFinal, mandarinExtendedFinal } from "@/lib/yo/mandarin/course";
import mandarinPublishedAudio from "@/lib/yo/mandarin/audioPaths.json";
import { passCities } from "@/lib/yo/passPilot/cities";
import { situationBeat } from "@/lib/yo/passPilot/situations";
import { validateMp3 } from "@/scripts/generate-yopratiqo-audio";

Object.defineProperty(globalThis, "React", { value: React, configurable: true });

for (const [language, index] of Object.entries({ de, pt, ja, zh, it })) {
  test(language + " extension has an exact one-to-one index of playable bundled MP3s", () => {
    const directory = "/audio/yo/extension/" + language + "/";
    const paths = Object.values(index);
    assert.equal(paths.length, new Set(paths).size);
    assert.deepEqual([...paths].sort(), readdirSync("public" + directory).map(file => directory + file).sort());
    for (const [text, path] of Object.entries(index)) {
      assert.equal(recordingFor(index, text.normalize("NFD")), path);
      assert.match(path.slice(directory.length), /^\d{3}\.mp3$/);
      const audio = validateMp3(readFileSync("public" + path));
      assert.ok(audio.durationSeconds > 0.2, text);
    }
    assert.equal(recordingFor(index, "constructor"), undefined);
    assert.equal(recordingFor(index, Object.keys(index)[0] + "?"), undefined);
  });
}

test("every Italian city beyond the Parma train has the exact announcement for its listening step", () => {
  const prompts = passCities.filter(city => city.round !== "parma").map(city => {
    const step = situationBeat(city, { step: 2, attempt: 0, mistakes: 0, interest: "travel" });
    assert.ok(step?.transcript, city.round);
    return step.transcript;
  });
  assert.deepEqual(new Set(Object.keys(it)), new Set(prompts));
});

for (const { language, contents, legacy, index, project, home } of [
  { language: "de", contents: [...germanCourseUnits, germanFinal, germanCultureFinal, germanExtendedFinal],
    legacy: germanPublishedAudio, index: de, project: germanAudioPaths, home: GermanHome },
  { language: "pt-BR", contents: [...portugueseCourseUnits, portugueseFinal, portugueseCultureFinal, portugueseExtendedFinal],
    legacy: portuguesePublishedAudio, index: pt, project: portugueseAudioPaths, home: PortugueseHome },
]) {
  test(language + " serves every audio control in its own unit and reports the same coverage at home", async () => {
    const required = new Set<string>();
    for (const content of contents) {
      const paths = project(content);
      for (const text of foundationPlaybackTexts(content)) {
        const existing = recordingFor(legacy, text);
        if (!existing) required.add(text);
        assert.ok(paths[text], content.id + ": " + text);
        assert.equal(paths[text], existing ?? recordingFor(index, text));
      }
    }
    assert.deepEqual(new Set(Object.keys(index)), required);
    const dashboard = await home({ searchParams: Promise.resolve({ lang: "fr" }) });
    assert.equal(dashboard.props.audioReady, true);
  });
}

test("Japanese covers the study panels, roleplay and coach examples in both assessments", () => {
  const spoken = japaneseCourseUnits.flatMap(unit => [
    ...unit.dialogue, ...unit.vocabulary, ...unit.grammar.map(rule => rule.example),
    ...unit.roleplay.turns.map(turn => turn.line), unit.writing.model,
  ]);
  const activities = [...japaneseCourseUnits.flatMap(unit => unit.activities), ...japaneseFinalAssessment, ...japaneseExtendedFinalAssessment];
  for (const task of activities) {
    if (task.kind === "build") spoken.push(task.phrase);
    if ("stimulus" in task && typeof task.stimulus === "object") spoken.push(task.stimulus);
  }
  const required = new Set(spoken.map(phrase => phrase.ja).filter(text => !getJapaneseFoundationAudioItem(text)));
  assert.deepEqual(new Set(Object.keys(ja)), required);
});

test("Mandarin covers study and coach playback, without duplicating the separate tone recordings", () => {
  const spoken = [...mandarinUnits, mandarinFinal, mandarinExtendedFinal].flatMap(unit => [
    ...unit.dialogue, ...unit.vocabulary, ...unit.grammar.map(rule => rule.example),
    ...unit.exercises.flatMap(task => "tone" in task && task.tone ? [] :
      [task.model, ...("audio" in task && task.audio ? [task.audio] : [])]),
  ]);
  const required = new Set(spoken.map(phrase => phrase.hanzi).filter(text => !recordingFor(mandarinPublishedAudio, text)));
  assert.deepEqual(new Set(Object.keys(zh)), required);
});
