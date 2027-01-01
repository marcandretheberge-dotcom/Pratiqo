import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {learningLanguageId,learningLanguages,YO_LANGUAGE_IDS} from "../../lib/yo/config/languages";
import {courseSpeechScenario} from "../../lib/yo/shared/speechLanguage";
test("language-specific device voice and Quebec workplace suggestion",()=>{
 assert.equal(YO_LANGUAGE_IDS.length,10);for(const id of YO_LANGUAGE_IDS)assert.equal(learningLanguageId(learningLanguages[id].speechLocale),id);
 assert.equal(courseSpeechScenario("fr",8),"workplace");
 const audio=readFileSync("components/yo/personalized/LearningAudio.tsx","utf8");assert.match(audio,/learningLanguages\[id\]\.speechLocale/);assert.match(audio,/language==="it"\?getItalianBolognaAudioItem/);assert.match(audio,/data-audio-source="device"/);
});
test("published full-course links supplement introductions",()=>{
 for(const slug of ["anglais","francais-quebec","espagnol"]){const source=readFileSync("app/yo/langues/"+slug+"/page.tsx","utf8");assert.ok(source.includes("/yo/langues/"+slug+"/parcours"));}
 const source=readFileSync("components/yo/german/GermanCourseUnit.tsx","utf8");assert.ok(source.includes('/practice/field/fr-work/index.html'));
});
