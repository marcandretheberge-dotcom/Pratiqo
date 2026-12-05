/**
 * "Read instead of listening" is remembered on the device: following practice
 * questions show the written phrase, stay marked assisted, and do not start
 * audio on their own. Assessments never apply it automatically.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { introCourses } from "@/lib/yo/shared/course";
import { emptyDraft } from "@/lib/yo/shared/state";
import { READ_INSTEAD_KEY } from "@/lib/yo/shared/readInsteadPreference";
import type { Draft, Exercise, IntroCourse } from "@/lib/yo/shared/types";

const require = createRequire(`${process.cwd()}/package.json`), { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://example.test/", pretendToBeVisual: true });
let audioStarts = 0;
class CountingAudio {
  preload = ""; playbackRate = 1; preservesPitch = true;
  constructor() { audioStarts++; }
  addEventListener() {} removeEventListener() {} removeAttribute() {} load() {} pause() {}
  play() { return new Promise<void>(() => {}); }
}
Object.defineProperty(dom.window, "Audio", { value: CountingAudio, configurable: true, writable: true });
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, Event: dom.window.Event,
  CustomEvent: dom.window.CustomEvent, localStorage: dom.window.localStorage,
  requestAnimationFrame: (fn: FrameRequestCallback) => setTimeout(fn, 0), cancelAnimationFrame: (id: number) => clearTimeout(id),
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
const { render, cleanup, fireEvent, act } = require("@testing-library/react") as typeof import("@testing-library/react");
const { IntroQuestion } = require("@/components/yo/shared/IntroQuestion") as typeof import("@/components/yo/shared/IntroQuestion");

const course = introCourses.find(c => c.missions[0].practice.filter(e => e.kind === "meaning" || e.kind === "listen").length >= 2) as IntroCourse;
assert.ok(course, "Expected a course with two listening questions");
const [first, second] = course.missions[0].practice.filter(e => e.kind === "meaning" || e.kind === "listen") as [Exercise, Exercise];
const phraseOf = (e: Exercise) => course.phrases.find(p => p.id === e.answer)!.text;
const audio = Object.fromEntries(course.phrases.map(p => [p.text, `/audio/yo/test/${p.id}.mp3`]));

async function mount(exercise: Exercise, assessment = false) {
  cleanup(); audioStarts = 0;
  let current: Draft = emptyDraft();
  function Harness() {
    const [draft, setDraft] = React.useState(emptyDraft());
    return <IntroQuestion course={course} locale="en" audio={audio} exercise={exercise} value={draft} assessment={assessment}
      onChange={next => { current = next; setDraft(next); }} onContinue={() => {}} />;
  }
  const view = render(<Harness />);
  await act(async () => { await Promise.resolve(); await new Promise(r => setTimeout(r, 0)); });
  return { ...view, draft: () => current };
}

(async () => {
  localStorage.clear();

  // 1. Default: audio starts on its own, and the learner can choose to read.
  let view = await mount(first);
  assert.equal(audioStarts, 1, "Without the preference, a listening question still plays on its own");
  assert.equal(view.draft().transcript, false, "The phrase stays hidden until the learner asks to read");
  fireEvent.click(view.getByRole("button", { name: "Read instead of listen" }));
  assert.equal(localStorage.getItem(READ_INSTEAD_KEY), "1", "Choosing to read is remembered on the device");
  assert.equal(view.draft().transcript, true);
  assert.equal(view.draft().assisted, true, "Reading the phrase is recorded as help, as before");
  console.log("ok - choosing to read is remembered and stays assisted");

  // 2. The next practice question applies it: text shown, no audio, still assisted.
  view = await mount(second);
  assert.equal(audioStarts, 0, "With the preference, the next question does not start audio on its own");
  assert.equal(view.draft().transcript, true, "The next question shows the written phrase");
  assert.ok(Array.from(view.container.querySelectorAll(`p[lang="${course.language}"]`)).some(p => p.textContent === phraseOf(second)), "The transcript paragraph is rendered");
  assert.equal(view.draft().assisted, true, "Questions answered from text stay assisted");
  assert.equal(view.queryByRole("button", { name: "Read instead of listen" }), null);
  console.log("ok - the next question opens in read mode without autoplay");

  // 3. The learner can go back to listening.
  fireEvent.click(view.getByRole("button", { name: "Go back to listening for the next questions" }));
  assert.equal(localStorage.getItem(READ_INSTEAD_KEY), null);
  view = await mount(first);
  assert.equal(audioStarts, 1, "After going back to listening, audio starts on its own again");
  assert.equal(view.draft().transcript, false);
  console.log("ok - going back to listening restores audio and hides the text");

  // 4. Assessments never apply the preference automatically.
  localStorage.setItem(READ_INSTEAD_KEY, "1");
  view = await mount(first, true);
  assert.equal(view.draft().transcript, false, "An assessment question is not switched to text automatically");
  assert.equal(view.draft().assisted, false, "An assessment question is not marked assisted by a device setting");
  fireEvent.click(view.getByRole("button", { name: "Read instead of listen" }));
  assert.equal(view.draft().assisted, true, "A learner can still choose to read during an assessment, as help");
  console.log("ok - assessments ignore the device preference");

  cleanup();
  console.log("[yo:read-instead-preference] tests passed");
})().catch(error => { console.error(error); process.exit(1); });
