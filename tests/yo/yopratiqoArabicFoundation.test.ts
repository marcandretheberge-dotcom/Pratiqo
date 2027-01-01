import assert from "node:assert/strict";
import test from "node:test";
import { isYoDraftLanguage, learningLanguageId, learningLanguages, YO_LANGUAGE_IDS } from "../../lib/yo/config/languages";
import { isRightToLeft, targetTextProps, textDirection } from "../../lib/yo/config/textDirection";
import { getYoPublicLanguages } from "../../lib/yo/publicCatalog";
import { productionTransfer } from "../../lib/yo/scenarios/productionTransfer";
import { loadStudyMaterial } from "../../lib/yo/study/material";

const ARABIC_LETTER = /[؀-ۿ]/;

test("Arabic is registered with its Levantine aliases and stays a draft", () => {
  assert.ok(YO_LANGUAGE_IDS.includes("ar"));
  for (const alias of ["ar", "AR-JO", "ar-LB", "apc"]) assert.equal(learningLanguageId(alias), "ar", alias);
  assert.equal(learningLanguages.ar.slug, "arabe");
  assert.ok(isYoDraftLanguage("ar-JO"));
  for (const id of YO_LANGUAGE_IDS.filter(id => id !== "ar")) assert.equal(isYoDraftLanguage(id), false, id);
});

test("Arabic is not in the public catalog until native review", () => {
  const languages = getYoPublicLanguages();
  assert.equal(languages.length, 9);
  assert.ok(languages.every(language => learningLanguageId(language.inLanguage) !== "ar" && language.slug !== "arabe"));
});

test("only Arabic text is right-to-left; unknown values never guess", () => {
  assert.equal(textDirection("ar"), "rtl");
  assert.equal(textDirection("ar-LB"), "rtl");
  assert.ok(isRightToLeft("apc"));
  for (const id of YO_LANGUAGE_IDS.filter(id => id !== "ar")) assert.equal(textDirection(id), "ltr", id);
  for (const value of [undefined, null, 42, "", "he", "xx"]) assert.equal(textDirection(value), "ltr");
  assert.deepEqual(targetTextProps("ar-JO"), { lang: "ar", dir: "rtl" });
  assert.deepEqual(targetTextProps("ja"), { lang: "ja", dir: "ltr" });
  assert.deepEqual(targetTextProps("unknown"), { dir: "ltr" });
});

test("Arabic practice scenes are written in Arabic script with distinct answers", async () => {
  const material = await loadStudyMaterial("ar");
  for (const [scene, lesson] of Object.entries(material)) {
    for (const field of ["speaker", "reply", "grammarCue", "grammarAnswer", "vocabAnswer", "travelAnswer"] as const) {
      assert.match(lesson[field], ARABIC_LETTER, `${scene}.${field}`);
    }
    assert.ok(lesson.terms.every(term => ARABIC_LETTER.test(term)), `${scene}.terms`);
    assert.equal(new Set([lesson.reply, lesson.grammarAnswer, lesson.vocabAnswer, lesson.travelAnswer]).size, 4, scene);
  }
});

test("Arabic production transfer has distinct guided and next-day models in Arabic", () => {
  const guided = productionTransfer("ar-JO", "guided"), tomorrow = productionTransfer("ar", "tomorrow");
  assert.ok(guided && tomorrow);
  assert.match(guided.model, ARABIC_LETTER);
  assert.match(tomorrow.model, ARABIC_LETTER);
  assert.notEqual(guided.model, tomorrow.model);
});
