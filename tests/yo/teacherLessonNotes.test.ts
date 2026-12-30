// What a teacher receives must help them prepare: skills, phrases and grammar from the lessons, never a place or an episode name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { YO_LANGUAGE_IDS } from "../../lib/yo/config/languages";
import { dominicanRepublicA1 } from "../../lib/yo/dominicanRepublicA1";
import { dominicanRepublicA2Capstone } from "../../lib/yo/dominicanRepublicA2Capstone";
import { dominicanRepublicExplore } from "../../lib/yo/dominicanRepublicExplore";
import { dominicanRepublicFoodCulture } from "../../lib/yo/dominicanRepublicFoodCulture";
import { dominicanRepublicHotelAirport } from "../../lib/yo/dominicanRepublicHotelAirport";
import { montevideoStops, NOTEBOOK_COURSE, VOYAGE_COURSE } from "../../lib/yo/spanish/montevideoStops";
import notebook from "../../lib/yo/spanish/valeriaPreview/stops.json";
import { lessonsForTeacher } from "../../lib/yopratiqo/bookingBridgeProgress";
import { buildSafeBookingSummary, MAX_SHARED_MODULES, MAX_SHARED_MODULE_LENGTH } from "../../lib/yopratiqo/teacherBridgeBookingPersistence";
import { dominicanNotes, montevideoNotes, type TeacherNote } from "../../lib/yopratiqo/teacherLessonNotes";

const locales = ["fr", "en", "es"] as const;
const week = { value: null as { weeks: { days: object[]; lessons: object[] }[] } | null };
new Function("window", readFileSync("public/voyages/montevideo/week.js", "utf8") + ";window.keep(window.weekData)")({ keep: (data: never) => { week.value = data; } });

/** The words of a lesson, wherever they are written in it. */
const words = (lesson: unknown) => JSON.stringify(lesson).toLocaleLowerCase("es").replace(/\\"/g, '"');
const lessons = new Map<string, string>([
  ...montevideoStops[NOTEBOOK_COURSE].map(([id], i) => [id, words(notebook[i])] as const),
  ...week.value!.weeks[0].days.map((day, i) => ["week-1-day-" + (i + 1), words(day)] as const),
]);
const dominican = new Map(Object.entries({ "module-1": dominicanRepublicA1, "module-2": dominicanRepublicHotelAirport, "module-3": dominicanRepublicFoodCulture,
  "module-4": dominicanRepublicExplore, "module-5": dominicanRepublicA2Capstone }).map(([id, lesson]) => [id, words(lesson)]));

test("every phrase and word given to a teacher is in the lesson the learner finished", () => {
  const check = (notes: Readonly<Record<string, TeacherNote>>, source: Map<string, string>) => {
    assert.deepEqual(Object.keys(notes).sort(), [...source.keys()].sort());
    for (const [id, note] of Object.entries(notes)) {
      assert.ok(note.phrases.length > 0, id);
      for (const text of [...note.phrases, ...(note.words ?? [])]) assert.ok(source.get(id)!.includes(text.replace(/…$/, "").toLocaleLowerCase("es")), id + ": " + text);
      // Conjugated examples between brackets are from the lesson too.
      for (const form of note.grammar?.es?.match(/\(([^)]*)\)/)?.[1].split(/, | y /) ?? []) {
        if (!/^(origen|lugar|ubicación|movimiento)$/.test(form)) assert.ok(source.get(id)!.includes(form), id + ": " + form);
      }
      for (const locale of locales) assert.ok(note.skill[locale] && (!note.grammar || note.grammar[locale]), id + " in " + locale);
    }
  };
  check(montevideoNotes, lessons);
  check(dominicanNotes, dominican);
});

test("no place or episode name of Montevideo is shared, and its stamp is not shared at all", async () => {
  const names = Object.values(montevideoStops).flatMap(stops => stops.flatMap(([, title]) => Object.values(title).flatMap(name => [name!, name!.split(" · ")[1]])));
  for (const locale of locales) {
    const shared = (await lessonsForTeacher("es", locale)).filter(lesson => lesson.course === NOTEBOOK_COURSE || lesson.course === VOYAGE_COURSE);
    assert.deepEqual(shared.filter(lesson => lesson.text === null).map(lesson => lesson.id), ["week-1-stamp"], "a quiz about the city");
    for (const { id, text } of shared) for (const name of names) assert.ok(!text?.includes(name), locale + " " + id + ": " + name);
  }
});

test("in every course, a finished lesson says what was practised, in the learner's language", async () => {
  for (const language of YO_LANGUAGE_IDS) for (const locale of locales) {
    const shared = await lessonsForTeacher(language, locale);
    assert.ok(language === "ko" || shared.length > 0, language);
    for (const { course, id, text } of shared) {
      if (text === null) { assert.equal(id, "week-1-stamp", course + " " + id); continue; }
      const [skill, ...details] = text.split("\n");
      assert.ok(skill.trim() && details.length > 0 && details.every(line => line.trim()), language + " " + locale + " " + id);
      assert.equal(new Set([skill, ...details]).size, details.length + 1, "nothing is said twice: " + id);
      assert.ok(text.length <= MAX_SHARED_MODULE_LENGTH, id + " is cut: " + text.length);
    }
  }
  const [french] = await lessonsForTeacher("es", "fr"), [english] = await lessonsForTeacher("es", "en");
  assert.equal(french.id, english.id); assert.notEqual(french.text, english.text);
});

test("the largest possible list still fits in the database's limit", async () => {
  for (const language of YO_LANGUAGE_IDS) for (const locale of locales) {
    const longest = (await lessonsForTeacher(language, locale)).flatMap(lesson => lesson.text ?? []).sort((a, b) => Buffer.byteLength(b) - Buffer.byteLength(a)).slice(0, MAX_SHARED_MODULES);
    const summary = buildSafeBookingSummary({ discipline: language, courseTitle: language, completedModules: longest, difficultyTags: ["not_enough_signal"] });
    assert.deepEqual(summary.completedModules, [...new Set(longest)], "nothing the learner read is cut or dropped");
    // booking_yopratiqo_learning_summaries accepts 8192 bytes.
    assert.ok(Buffer.byteLength(JSON.stringify(summary)) < 6000, language + " " + locale);
  }
});
