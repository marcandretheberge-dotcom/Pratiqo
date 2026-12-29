import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import StudyPage from "@/app/yo/pratique/[language]/[focus]/page";
import { YO_LANGUAGE_IDS } from "@/lib/yo/config/languages";
import recordings from "@/lib/yo/study/audioPaths.json";
import { loadStudyMaterial } from "@/lib/yo/study/material";
import { studyFocuses, studyScenes } from "@/lib/yo/study/navigation";
import { validateMp3 } from "@/scripts/generate-yopratiqo-audio";

test("Direct study uses only the three known shared recordings outside its language directories", () => {
  assert.deepEqual(new Set(Object.keys(recordings)), new Set(YO_LANGUAGE_IDS));
  const shared = {
    ko: { "환승": "/audio/yo/ko/v1/038.mp3", "승강장": "/audio/yo/ko/v1/075.mp3" },
    es: { "la confirmación": "/audio/yo/extension/es-do/317.mp3" },
  };
  for (const language of YO_LANGUAGE_IDS) {
    const ownPath = new RegExp(`^/audio/yo/practice/${language}/[0-9]{3}\\.mp3$`);
    const others = Object.entries(recordings[language]).filter(([, path]) => !ownPath.test(path));
    assert.deepEqual(Object.fromEntries(others), language === "ko" || language === "es" ? shared[language] : {});
  }
});

for (const language of YO_LANGUAGE_IDS) {
  test(`${language} has playable recordings for every direct-study cue, model and vocabulary term`, async () => {
    const material = await loadStudyMaterial(language);
    const texts = Object.values(material).flatMap(lesson => [
      lesson.speaker, lesson.reply, lesson.grammarCue, lesson.grammarAnswer,
      ...lesson.terms, lesson.vocabAnswer, lesson.travelAnswer,
    ]);
    const index = recordings[language];
    assert.deepEqual(new Set(Object.keys(index)), new Set(texts));
    assert.equal(new Set(Object.values(index)).size, new Set(texts).size);
    for (const [text, path] of Object.entries(index)) {
      assert.ok(validateMp3(readFileSync("public" + path)).durationSeconds > 0.2, text);
    }
  });

  test(`${language} starts each scene with the spoken cue or a silent vocabulary question`, async () => {
    for (const scene of studyScenes) {
      for (const focus of studyFocuses) {
        const page = await StudyPage({ params: Promise.resolve({ language, focus }), searchParams: Promise.resolve({ scene, lang: "fr" }) });
        const html = renderToStaticMarkup(page);
        assert.doesNotMatch(html, /data-audio-source="device-preview"/);
        assert.equal(html.match(/data-audio-source="recording"/g)?.length ?? 0, focus === "vocabulary" ? 0 : 1, scene + "/" + focus);
      }
    }
  });
}
