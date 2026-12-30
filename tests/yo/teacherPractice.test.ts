// The learner chooses what to practise with a teacher. What they missed only orders the suggestions, on their own device.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { YO_LANGUAGE_IDS } from "../../lib/yo/config/languages";
import { japaneseCourseUnits } from "../../lib/yo/japaneseCourse";
import { MONTEVIDEO, OWNER_KEY, VOYAGE_SAVE, type Disk } from "../../lib/yo/learningOwner";
import { tapProgressKey } from "../../lib/yo/practice/tapProgress";
import { japaneseReviewItems } from "../../lib/yo/review/adapters";
import { reviewEventKey } from "../../lib/yo/review/state";
import { montevideoStops, NOTEBOOK_COURSE, VOYAGE_COURSE } from "../../lib/yo/spanish/montevideoStops";
import { practice, route } from "../../lib/yo/spanish/valeriaPreview/course";
import { lessonsForTeacher } from "../../lib/yopratiqo/bookingBridgeProgress";
import { suggestPhrases } from "../../lib/yopratiqo/deviceSuggestions";
import { GENERAL, openingActivity, SCENES, WAYS } from "../../lib/yopratiqo/openingActivity";
import { GOAL_IDS, MAX_PHRASE_LENGTH, MAX_PHRASES, practiceToShare, type LessonChoice } from "../../lib/yopratiqo/practiceChoices";
import { pendingShare, sharePractice } from "../../lib/yopratiqo/practiceShare";
import { buildSafeBookingSummary, MAX_SHARED_MODULES } from "../../lib/yopratiqo/teacherBridgeBookingPersistence";
import { japaneseExercises, montevideoExercises } from "../../lib/yopratiqo/teacherLessonExercises";

type Step = { kind: string; phrase?: boolean; q: string; keys: string[]; identify?: boolean; feedback?: string };
let sessions: Step[][] = [];
new Function("window", readFileSync("public/voyages/montevideo/week.js", "utf8") + ";window.keep(window.weekData)")({ keep: (data: { sessions: Step[][] }) => { sessions = data.sessions; } });
const plain = (text: string) => text.normalize("NFC").toLocaleLowerCase("es").replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ").trim();
/** « … » stands for what the learner completes: each part around it has to be in the exercise. */
const within = (phrase: string, source: string) => phrase.split("…").every(part => plain(source).includes(plain(part)));

const ANA = "aaaaaaaa-0000-4000-8000-000000000001", BEN = "bbbbbbbb-0000-4000-8000-000000000002";
const device = (saves: Record<string, unknown>, owner: string | null = ANA): Disk => {
  const all = new Map(Object.entries(saves).map(([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)]));
  if (owner) all.set(OWNER_KEY, owner);
  return { get length() { return all.size; }, key: i => [...all.keys()][i] ?? null, getItem: key => all.get(key) ?? null, setItem: () => assert.fail("looking changes nothing"), removeItem: () => assert.fail("looking changes nothing") };
};
const spanish = Object.assign({}, ...Object.values(montevideoExercises[NOTEBOOK_COURSE]), ...Object.values(montevideoExercises[VOYAGE_COURSE])) as Record<string, string>;
const game = (stop: number) => tapProgressKey(`${MONTEVIDEO.notebook}:${stop}:practice`);
const missedRounds = (...review: number[]) => ({ position: 8, review, firstTry: 8 - review.length, helped: 0, answered: false });

test("every phrase that can be shared is what that exercise really asks for", () => {
  assert.deepEqual(Object.keys(montevideoExercises[NOTEBOOK_COURSE]), montevideoStops[NOTEBOOK_COURSE].map(([id]) => id));
  route.forEach((stop, i) => {
    const phrases = montevideoExercises[NOTEBOOK_COURSE][montevideoStops[NOTEBOOK_COURSE][i][0]], rounds = practice(stop, "fr");
    assert.deepEqual(Object.keys(phrases), rounds.map((_, round) => `notebook:${i}:${round}`), "one phrase for each exercise, in the same order");
    rounds.forEach((round, n) => {
      const asked = round.kind === "tiles" ? round.pieces.join(" ") : round.kind === "quiz" ? round.cue! : round.answer;
      assert.ok(round.kind === "word" ? plain(phrases[`notebook:${i}:${n}`]) === plain(asked) : within(phrases[`notebook:${i}:${n}`], asked), asked);
    });
  });
  sessions.forEach((day, i) => {
    const phrases = montevideoExercises[VOYAGE_COURSE]["week-1-day-" + (i + 1)];
    // The voyage's own rule for what comes back « Essaie encore » at the end of a day (public/voyages/montevideo/voyage.js, endDay).
    const asked = day.flatMap((step, n) => step.keys.length && !step.identify && ["tiles", "type"].includes(step.kind) ? [n] : []);
    assert.deepEqual(Object.keys(phrases), asked.map(n => `voyage:${i}:${n}`));
    for (const n of asked) assert.ok(within(phrases[`voyage:${i}:${n}`], [day[n].q, ...day[n].keys, day[n].feedback].join(" | ")), i + ":" + n + " " + phrases[`voyage:${i}:${n}`]);
  });
  // The same expression written two ways would look like a mistake in the list.
  const all = [...new Set(Object.values(spanish))]; assert.equal(new Set(all.map(plain)).size, all.length);
  assert.deepEqual(all.filter(phrase => /^Estoy en la puerta/.test(phrase)), ["Estoy en la puerta…"]);
  // A name from the story or a place would mean nothing to a teacher.
  for (const phrase of Object.values(spanish)) assert.doesNotMatch(phrase, /Leo|Ana|Sol\b|Paz|Lima|México|Canadá|Salvo|Sarandí/, phrase);
  const reviews = new Map(japaneseReviewItems(japaneseCourseUnits).map(item => [item.id, item.correctForm.fr]));
  for (const unit of japaneseCourseUnits) {
    const phrases = Object.entries(japaneseExercises(unit));
    assert.ok(phrases.length > 0, unit.id);
    for (const [id, phrase] of phrases) assert.equal(reviews.get(id), phrase, id);
  }
});

/** Lessons as the server offers them, in course order. */
const lesson = (exercises: Readonly<Record<string, string>>, ...more: string[]): LessonChoice => ({ title: "x", exercises, phrases: [...new Set([...more, ...Object.values(exercises)])] });
const notebookLessons = Object.values(montevideoExercises[NOTEBOOK_COURSE]).map(exercises => lesson(exercises)), voyageLessons = Object.values(montevideoExercises[VOYAGE_COURSE]).map(exercises => lesson(exercises));
const suggested = (saves: Record<string, unknown>, lessons: LessonChoice[], who = ANA, owner: string | null = ANA) => suggestPhrases("es", who, lessons, device(saves, owner));

test("suggestions exist without any mistake, and what deserves practice comes first", () => {
  const market = notebookLessons[1], easy = suggested({ [game(1)]: missedRounds() }, [market]);
  assert.deepEqual(easy, market.phrases, "right answers can be practised too");
  assert.deepEqual(suggested({ [game(1)]: missedRounds(2, 7) }, [market]).slice(0, 3), ["Un vaso de agua.", "el mozo", market.phrases[0]]);
  // The place in a day is the whole exercise: 4 only asks to spot something, so it is not one a teacher works on.
  const tried = { [VOYAGE_SAVE]: { log: { "1-1": { missed: [5, 3], help: { 7: true, 6: false }, text: { 5: "Mira el museo" }, notes: { 8: "Je suis avec Ana" } } } } };
  assert.deepEqual(suggested(tried, [voyageLessons[1]]), ["¿Dónde vivís?", "Mirá el museo.", "¿Dónde estás?", "Ya voy.", "Escuchá el tambor."]);
  // Found again later, alone, in the voyage's own review: it no longer comes first, whatever names and places its sentence holds.
  sessions.forEach((day, i) => day.forEach((step, n) => {
    const phrase = spanish[`voyage:${i}:${n}`], other = lesson({}, "z"), first = (box: number) => suggested({ [VOYAGE_SAVE]: { log: { ["1-" + i]: { missed: [n] } }, cards: { [step.keys[0]]: { box } } } }, [lesson({ [`voyage:${i}:${n}`]: phrase }), other])[0];
    if (phrase && step.phrase) assert.deepEqual([first(0), first(1)], [phrase, "z"], i + ":" + n);
  }));
  // Only from the lessons the server offers, each said once, ten at most.
  const all = [...notebookLessons, ...voyageLessons], many = suggested({ ...Object.fromEntries([0, 1, 2, 3, 4].map(stop => [game(stop), missedRounds(0, 1, 2, 3, 4, 5, 6, 7)])) }, all);
  assert.equal(many.length, MAX_PHRASES); assert.equal(new Set(many).size, MAX_PHRASES);
  assert.ok(suggested({ [game(0)]: missedRounds(0) }, [market]).every(phrase => market.phrases.includes(phrase)));
  assert.equal(new Set(suggested({}, all).slice(0, 3).map(phrase => all.findIndex(from => from.phrases.includes(phrase)))).size, 3, "without a mistake, from different lessons");
  assert.deepEqual(suggested({}, [lesson({}, "¿Me trae la cuenta, por favor?")]), ["¿Me trae la cuenta, por favor?"], "a course that keeps no mistakes offers its key sentences");
  assert.deepEqual(suggested({}, []), []);
});

test("another course keeps its own list of what to review", () => {
  const unit = japaneseCourseUnits[0], exercises = japaneseExercises(unit), entries = Object.entries(exercises), [recovered] = entries[0], [missed, phrase] = entries.at(-1)!;
  const attempt = (itemId: string, id: string, at: number, correct: boolean) => {
    const event = { version: 1 as const, language: "ja" as const, itemId, id, at, correct, assisted: false };
    return [reviewEventKey(event), event] as const;
  };
  const day = 86_400_000, saves = Object.fromEntries([attempt(missed, "a", day, false), attempt(recovered, "b", day, false), attempt(recovered, "c", 9 * day, true)]);
  assert.equal(suggestPhrases("ja", ANA, [lesson(exercises)], device(saves))[0], phrase);
  assert.equal(suggestPhrases("ja", ANA, [lesson(exercises)], device({}))[0], entries[0][1]);
});

test("nobody's mistakes change what someone else is shown", () => {
  const saves = { [game(1)]: missedRounds(2), [VOYAGE_SAVE]: { log: { "1-1": { missed: [5] } } } }, lessons = [notebookLessons[1], voyageLessons[1]];
  const neutral = suggested({}, lessons);
  assert.notDeepEqual(suggested(saves, lessons), neutral);
  for (const [who, owner] of [[BEN, ANA], [ANA, BEN], [ANA, "visitor"], [ANA, "unclaimed"], [ANA, null], ["", ""]] as const) assert.deepEqual(suggested(saves, lessons, who, owner), neutral, who + " on a device of " + owner);
  // A damaged save is not a mistake.
  for (const bad of ["{", "null", "[]", '{"log":{"1-1":{"missed":"all","help":5}},"cards":null}', '{"log":3}']) assert.deepEqual(suggested({ [VOYAGE_SAVE]: bad, [game(1)]: bad }, lessons), neutral, bad);
});

test("every Spanish expression leads to a scene a teacher can play without knowing the lesson", async () => {
  const lessons = (await lessonsForTeacher("es", "fr")).filter(one => one.phrases.length), offered = new Set(lessons.flatMap(one => one.phrases));
  const known = SCENES.flatMap(scene => scene.phrases);
  assert.deepEqual(known.filter(phrase => !offered.has(phrase)), [], "a scene waits for an expression no lesson offers");
  assert.equal(new Set(known).size, known.length, "one scene for each expression");
  assert.deepEqual([...offered].filter(phrase => !known.includes(phrase)), [], "an expression without a scene");
  const texts = [...SCENES.map(scene => scene.play), ...Object.values(GENERAL), ...Object.values(WAYS)];
  for (const text of texts) for (const locale of ["fr", "en", "es"] as const) {
    assert.ok(text[locale] && text[locale]!.length < 200, text.fr);
    assert.doesNotMatch(text[locale]!, /Salvo|Montevideo|Solís|Sarandí|Tristán|rambla|YoPratiqo|Yoppo|erreur|mistake|error|rat[ée]/i, "no place to know, and nothing about what went wrong");
  }
  const none = { goals: [], phrases: [], modules: [] };
  const find = (word: RegExp) => SCENES.find(scene => word.test(scene.play.fr))!.play;
  assert.equal(openingActivity(none), null);
  assert.equal(openingActivity({ ...none, phrases: ["¿Dónde estás?", "el mozo", "Te espero acá."] })!.play, find(/autre entrée/), "the scene that uses the most of them");
  assert.deepEqual(openingActivity({ ...none, goals: ["understand_fast_speech"], phrases: ["¿Y para tomar?"] }), { play: find(/sers à table/), ways: [WAYS.understand_fast_speech] });
  assert.equal(openingActivity({ ...none, phrases: ["お元気ですか"] })!.play, GENERAL.phrases);
  assert.equal(openingActivity({ ...none, goals: [...GOAL_IDS] })!.play, GENERAL.goals); assert.equal(openingActivity({ ...none, goals: [...GOAL_IDS] })!.ways.length, 2);
  // Only lessons ticked: their own sentences decide, in any language.
  for (const locale of ["fr", "en", "es"] as const) {
    const order = (await lessonsForTeacher("es", locale)).find(one => one.id === "mercado-del-puerto")!;
    assert.equal(openingActivity({ ...none, modules: [order.text!] })!.play, find(/sers à table/), locale);
  }
  assert.equal(openingActivity({ ...none, modules: ["Une leçon d’un autre cours"] })!.play, GENERAL.lessons);
});

test("a sharing that fails never stops the booking, and is not forgotten", async () => {
  const store = new Map<string, string>(), sent: { url: string; body: Record<string, unknown> }[] = [];
  const before = { fetch: globalThis.fetch, session: Object.getOwnPropertyDescriptor(globalThis, "sessionStorage") };
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) } });
  let answer: () => Promise<Response>;
  globalThis.fetch = async (input, init) => { sent.push({ url: String(input), body: JSON.parse(String(init?.body)) }); return answer(); };
  try {
    const offer = { modules: ["Commander"], choices: [lesson({}, "el mozo", "la barra")], revision: "r1" }, choice = { goals: ["pronounce_better" as const], phrases: ["el mozo"], lessons: false };
    const share = (consentGranted = true) => sharePractice({ consentGranted, bookingId: "b1", owner: ANA, accessToken: "t", language: "es", locale: "fr", offer, choice });
    await share(false); assert.equal(sent.length + store.size, 0, "no yes, nothing sent and nothing kept");
    const saved = practiceToShare(choice, offer);
    for (const [why, reply] of Object.entries({
      "no network": async () => { throw new TypeError("offline"); }, "server down": async () => Response.json({ error: "x" }, { status: 503 }), "list changed": async () => Response.json({ error: "x" }, { status: 409 }),
      "unreadable": async () => new Response("<html>"), "nothing saved": async () => Response.json({ shared: null }), "something else saved": async () => Response.json({ shared: { ...saved, phrases: ["la barra"] } }),
    } satisfies Record<string, () => Promise<Response>>)) {
      store.clear(); answer = reply; await share();
      assert.deepEqual(pendingShare("b1", ANA), choice, why);
      assert.deepEqual([pendingShare("b1", BEN), pendingShare("b2", ANA)], [null, null], "another person or another booking never sees it");
    }
    answer = async () => Response.json({ shared: saved }); await share(); assert.equal(store.size, 0, "confirmed by the server");
    assert.equal(sent.at(-1)!.url, "/api/bookings/b1/yopratiqo-bridge");
    assert.deepEqual(sent.at(-1)!.body, { consent_granted: true, language: "es", locale: "fr", revision: "r1", ...choice }, "the choice, and nothing about mistakes");
    // A server that never answers holds nothing back for long.
    answer = () => new Promise(() => {}); globalThis.fetch = (_, init) => new Promise((_, no) => init!.signal!.addEventListener("abort", () => no(init!.signal!.reason)));
    const from = Date.now(); const waiting = setInterval(() => {}, 1000); await share(); clearInterval(waiting); assert.ok(Date.now() - from < 8000); assert.deepEqual(pendingShare("b1", ANA), choice);
    for (const bad of ["{", "null", "[]", '{"bookingId":"b1","owner":"' + ANA + '","choice":{"goals":["lazy"],"phrases":[]}}', '{"bookingId":"b1","owner":"' + ANA + '","choice":{"goals":[],"phrases":[4]}}']) { store.set("pratiqo.practice-share.v1", bad); assert.equal(pendingShare("b1", ANA), null, bad); }
  } finally {
    globalThis.fetch = before.fetch;
    if (before.session) Object.defineProperty(globalThis, "sessionStorage", before.session); else Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("the fullest list still fits in the database's limit, uncut", async () => {
  for (const language of YO_LANGUAGE_IDS) for (const locale of ["fr", "en", "es"] as const) {
    const lessons = await lessonsForTeacher(language, locale), size = (text: string) => -Buffer.byteLength(text);
    const largest = (texts: string[], count: number) => [...new Set(texts)].sort((a, b) => size(a) - size(b)).slice(0, count);
    const completedModules = largest(lessons.flatMap(lesson => lesson.text ?? []), MAX_SHARED_MODULES);
    const phrases = largest(lessons.flatMap(lesson => lesson.phrases), MAX_PHRASES);
    assert.ok(lessons.every(lesson => lesson.phrases.every(phrase => phrase.length <= MAX_PHRASE_LENGTH)), language);
    const summary = buildSafeBookingSummary({ discipline: language, courseTitle: language, completedModules, phrases, goals: GOAL_IDS, difficultyTags: ["not_enough_signal"] });
    assert.deepEqual([summary.completedModules, summary.phrases, summary.goals], [completedModules, phrases, GOAL_IDS]);
    // booking_yopratiqo_learning_summaries accepts 8192 bytes.
    assert.ok(Buffer.byteLength(JSON.stringify(summary)) < 7500, language + " " + locale + ": " + Buffer.byteLength(JSON.stringify(summary)));
  }
});
