import assert from "node:assert/strict";
import { test } from "node:test";
import { courseAudioPaths } from "@/lib/yo/italian/course/courseAudio.server";
import { getItalianCourseAudioItem } from "@/lib/yo/audio/italianCourseAudio";
import { italianViolettaPath } from "@/lib/yo/audio/italianPremium";
import { courseSpeechLanguage } from "@/lib/yo/shared/speechLanguage";
import { introCourses } from "@/lib/yo/shared/course";

test("Italian presentation variants prefer exact Violetta clips and retain matching legacy recordings otherwise", () => {
  const replaced = new Set(["Lei", "uno", "due", "tre", "ventotto"]);
  const pairs = [
    ["Nina", "Nina."], ["Omar", "Omar."], ["Roma", "Roma."], ["Lei", "Lei."],
    ["uno", "Uno."], ["due", "Due."], ["tre", "Tre."], ["ventotto", "Ventotto"],
  ];
  for (const [display, recorded] of pairs) {
    const item = getItalianCourseAudioItem(recorded);
    assert.ok(item, recorded);
    assert.equal(item.targetLanguage, "it");
    assert.equal(item.accentProfile, "italian_standard");
    const clip = italianViolettaPath(display);
    if (replaced.has(display)) assert.ok(clip, display);
    else assert.equal(clip, undefined, display);
    assert.equal(courseAudioPaths([display])[display], clip ?? item.storagePath);
  }
});

test("recording reuse never substitutes another name, numeral, accent or free-form utterance", () => {
  const unknown = ["Ninà", "Omar due", "Roma tre", "21007", "ventottò", "My private writing draft", "Bonjour Nina"];
  assert.deepEqual(courseAudioPaths(unknown), {});
  const exact = getItalianCourseAudioItem("Nina.")!;
  assert.equal(courseAudioPaths(["Nina."])["Nina."], exact.storagePath);
});

test("each curriculum language uses its configured speech service or its own device voice", () => {
  const routes = Object.fromEntries(introCourses.map(course => [course.language, courseSpeechLanguage(course.language)]));
  assert.deepEqual(routes, { en: "en", "fr-CA": "fr", es: "es", de: "de", "pt-BR": "pt", ja: "ja", "zh-Hans": "zh", ko: null });
  assert.equal(introCourses.find(course => course.language === "ko")?.speechLocale, "ko-KR");
  assert.equal(courseSpeechLanguage("it"), "it");
  assert.equal(courseSpeechLanguage("fr-CA"), "fr");
  assert.equal(courseSpeechLanguage("pt-BR"), "pt");
  assert.equal(courseSpeechLanguage("zh-Hans"), "zh");
  assert.equal(courseSpeechLanguage("ko"), null);
  assert.equal(courseSpeechLanguage(""), null);
});
