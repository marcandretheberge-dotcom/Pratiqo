import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FoundationHome } from "@/components/yo/foundations/FoundationRoutes";
import { CourseAudioCoverageNotice } from "@/components/yo/german/CourseAudioCoverageNotice";
import { foundationContent } from "@/lib/yo/foundations/catalog.server";
import type { NewFoundationLanguage } from "@/lib/yo/foundations/experience";
import { foundationAudioCoverage, foundationAudioPaths, foundationPhrasePaths, foundationPlaybackTexts } from "@/lib/yo/foundations/audio.server";
import { distinctSpeech } from "@/lib/yo/italian/course/courseSpeech";
import type { CourseUnit } from "@/lib/yo/italian/course/courseTypes";
import { publishedPremiumAudioPath } from "@/lib/yo/audio/premiumPublished";
import provenance from "../../docs/product/yopratiqo-premium-recordings-provenance.json";
import retakes from "../../docs/product/yopratiqo-foundation-retakes.json";
import { recordingTranscriptMatches } from "../../scripts/lib/realtimeCourseRecording";

Object.defineProperty(globalThis, "React", { value: React, configurable: true, writable: true });
const cases: readonly { language: NewFoundationLanguage; locale: string; total: number; recorded: number; missing: number }[] = [
  { language: "en", locale: "en-CA", total: 423, recorded: 423, missing: 0 },
  { language: "es", locale: "es-MX", total: 354, recorded: 354, missing: 0 },
  { language: "fr-CA", locale: "fr-CA", total: 430, recorded: 430, missing: 0 },
];

// These orthographic differences were checked in the two individual WAVs.
// Never generalize them to other recordings or to the November rejections.
function reviewedTranscript(clip: typeof retakes.clips[number]): string {
  const transcript = clip.independentTranscript;
  switch (clip.sourceSha256) {
    case "595c69cfe0c39e7020f6c0a0b59dffc4b5f7e78004e58ff883f3c4ba348558f6":
      return transcript.replace("the cafe across from the library", "the café across from the library");
    case "e62329ebf70e95e590d01beb167bb44162644e36c1faaf7ea395da8ffc49ad03":
      return transcript
        .replace("Tournez à droite, continuez jusqu'au parc, puis cherchez l'entrée en face",
          "tourner à droite, continuer jusqu’au parc, puis chercher l’entrée en face")
        .replace("Elle vérifie ensemble le premier virage", "Elles vérifient ensemble le premier virage");
    default: return transcript;
  }
}

test("all foundation playback controls resolve, with fresh recordings for every rejected take", () => {
  for (const { language, locale, total, recorded, missing } of cases) {
    const { units, final } = foundationContent(language);
    const contents = [...units, final], texts = distinctSpeech(contents.flatMap(foundationPlaybackTexts));
    assert.deepEqual(foundationAudioCoverage(language, contents), { total, recorded, missing });
    const paths = foundationPhrasePaths(language, texts), absent = texts.filter(text => !paths[text]);
    assert.deepEqual(absent, [], language);
    const held = provenance.unpublishedSources.filter(item => item.locale === locale);
    const fresh = retakes.clips.filter(item => item.locale === locale);
    assert.deepEqual(fresh.map(item => item.text).sort(), held.map(item => item.text).sort(), language);
    for (const { text, batch, phraseIndex } of held) {
      const replacement = fresh.find(item => item.text === text)!;
      assert.deepEqual(replacement.replacesHeldSource, { batch, phraseIndex });
      assert.ok(provenance.batches.every(item => item.sha256 !== replacement.sourceSha256));
      assert.ok(recordingTranscriptMatches(text, replacement.spokenText), replacement.spokenText);
      assert.ok(recordingTranscriptMatches(text, reviewedTranscript(replacement)), replacement.independentTranscript);
      assert.equal(publishedPremiumAudioPath(locale, text), replacement.storagePath);
      assert.equal(paths[text], replacement.storagePath);
    }
    const actualPlayerPaths = Object.assign({}, ...contents.map(content => foundationAudioPaths(language, content)));
    assert.deepEqual(actualPlayerPaths, paths, "home coverage and actual player paths agree");
  }
});

test("written choices and wrong alternatives cannot create invented recording gaps", () => {
  const original = foundationContent("en").units[0];
  const written = original.quiz.questions.find(question => question.kind === "choice");
  assert.ok(written && written.kind === "choice");
  const changed: CourseUnit = {
    ...original,
    quiz: { ...original.quiz, questions: [{ ...written, stimulus: "WRITTEN_ONLY_SCENARIO", options: written.options.map(option => ({ ...option, it: `WRITTEN_ONLY_OPTION_${option.id}` })) }] },
    production: { ...original.production, model: "WRITTEN_ONLY_PRODUCTION" },
  };
  assert.deepEqual(foundationPlaybackTexts(changed), foundationPlaybackTexts(original));
  const first = original.lessons[0];
  const withNewAudio: CourseUnit = { ...changed, lessons: [{ ...first, grammar: { ...first.grammar, examples: [...first.grammar.examples, { ...first.grammar.examples[0], it: "A new real audio example that has no recording." }] } }, ...original.lessons.slice(1)] };
  const before = foundationAudioCoverage("en", [changed]), after = foundationAudioCoverage("en", [withNewAudio]);
  assert.equal(after.total, before.total + 1);
  assert.equal(after.recorded, before.recorded);
  assert.equal(after.missing, before.missing + 1, "a real new audio control must create a visible gap");
});

test("each actual foundation home receives measured coverage instead of a fixed unavailable flag", async () => {
  for (const { language, total, recorded, missing } of cases) {
    const home = await FoundationHome({ language, searchParams: Promise.resolve({ lang: "en" }) });
    assert.deepEqual(home.props.audioCoverage, { total, recorded, missing });
    assert.equal(home.props.audioReady, missing === 0);
  }
});

test("coverage copy gives recorded and remaining counts in all three interface languages", () => {
  for (const locale of ["fr", "en", "es"] as const) {
    const partial = renderToStaticMarkup(<CourseAudioCoverageNotice locale={locale} coverage={{ total: 430, recorded: 429, missing: 1 }}/>);
    assert.match(partial, /429/);
    assert.match(partial, /430/);
    assert.match(partial, /1 /);
    assert.doesNotMatch(partial, /ElevenLabs|Scribe|ASR|native|natif|nativo|certif/i);
    const complete = renderToStaticMarkup(<CourseAudioCoverageNotice locale={locale} coverage={{ total: 430, recorded: 430, missing: 0 }}/>);
    assert.match(complete, /430/);
    assert.doesNotMatch(complete, /restent|still need|Faltan/);
  }
});
