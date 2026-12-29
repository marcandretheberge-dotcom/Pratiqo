import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, afterEach, test } from "node:test";
import * as React from "react";
import QuebecModule from "@/app/yo/langues/francais-quebec/module-1/page";
import { YoIntroExperience } from "@/components/yo/YoIntroExperience";
import { buildPublicAudioUrl } from "@/lib/yo/audio/audioUrl";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";

const require = createRequire(`${process.cwd()}/package.json`);
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "https://example.test/yo", pretendToBeVisual: true,
});
const bindings = {
  window: dom.window, self: dom.window, document: dom.window.document, navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node,
  Event: dom.window.Event, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true,
};
const originals = new Map(Object.keys(bindings).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
for (const [key, value] of Object.entries(bindings)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
const { render, cleanup, fireEvent } = require("@testing-library/react") as typeof import("@testing-library/react");
const priorOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL;
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.test";
const recordings: FakeAudio[] = [];
class FakeAudio extends dom.window.EventTarget {
  playbackRate = 1;
  preservesPitch = false;
  plays: number[] = [];
  constructor(readonly src: string) { super(); recordings.push(this); }
  play() { this.plays.push(this.playbackRate); return Promise.resolve(); }
  pause() {}
}
Object.defineProperty(window, "Audio", { configurable: true, value: FakeAudio });
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

afterEach(() => { cleanup(); recordings.length = 0; });
after(() => {
  if (priorOrigin === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = priorOrigin;
  dom.window.close();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function assertRate(rate: number) {
  assert.ok(recordings.length > 0);
  assert.ok(recordings.every(audio => audio.playbackRate === rate && audio.preservesPitch));
}

test("both Québec preview lessons share one speed without starting playback", async () => {
  const page = await QuebecModule({ searchParams: Promise.resolve({ lang: "fr" }) });
  const view = render(page);
  const selectors = view.getAllByRole("combobox", { name: "Vitesse des phrases" });
  assert.equal(selectors.length, 2);
  assertRate(1);
  fireEvent.change(selectors[0], { target: { value: "0.75" } });
  assertRate(0.75);
  assert.equal((selectors[1] as HTMLSelectElement).value, "0.75");
  assert.ok(recordings.every(audio => audio.plays.length === 0));
  const phrase = view.container.querySelector("#lecon-2 button[data-yo-audio-state]");
  assert.ok(phrase);
  fireEvent.click(phrase);
  assert.deepEqual(recordings.flatMap(audio => audio.plays), [0.75]);
  fireEvent.change(selectors[1], { target: { value: "1" } });
  assertRate(1);
  assert.equal((selectors[0] as HTMLSelectElement).value, "1");
  assert.deepEqual(recordings.flatMap(audio => audio.plays), [0.75]);
});

test("Dominican discovery opens the next section at the selected speed", () => {
  const { module, detailedSections, dominicanDictionary, flashcardDeck, quizQuestions, introProgress } = dominicanRepublicA1;
  const view = render(<YoIntroExperience locale="en" introCards={module.lessons[0].cards ?? []}
    detailedSections={detailedSections} dominicanDictionary={dominicanDictionary}
    flashcardDeck={flashcardDeck} quizQuestions={quizQuestions} introProgress={introProgress}/>);
  const picker = { name: "Phrase playback speed" };
  fireEvent.change(view.getByRole("combobox", picker), { target: { value: "0.75" } });
  assertRate(0.75);
  assert.ok(recordings.some(audio => audio.src === "/audio/yo/extension/es-do/084.mp3"));
  const before = recordings.length;
  const buttons = view.container.querySelectorAll('button[aria-controls^="yo-intro-panel-"]');
  assert.ok(buttons.length > 0);
  fireEvent.click(buttons[buttons.length - 1]);
  assert.ok(recordings.length > before);
  assertRate(0.75);
  const controls = view.getAllByRole("combobox", picker);
  assert.equal(controls.length, 2);
  fireEvent.change(controls[0], { target: { value: "1" } });
  assertRate(1);
  assert.ok(recordings.every(audio => audio.plays.length === 0));
});

test("legacy Dominican URLs use exact indexed copies in the default bucket only", () => {
  const manifest = JSON.parse(readFileSync("assets/yo-recordings/manifest.json", "utf8")) as {
    clips: { language: string; originalURL?: string; path: string }[];
  };
  const copies = manifest.clips.filter(clip => clip.language === "es-do" && clip.originalURL);
  assert.equal(copies.length, 5);
  for (const clip of copies) {
    const key = new URL(clip.originalURL!).pathname.split("/yopratiqo-audio/")[1];
    assert.equal(buildPublicAudioUrl(key), clip.path);
    assert.equal(buildPublicAudioUrl(key, { version: "take 2" }), clip.path + "?v=take%202");
    assert.equal(buildPublicAudioUrl(key, { bucket: "custom" }), "https://example.test/storage/v1/object/public/custom/" + key);
  }
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    assert.equal(buildPublicAudioUrl("constructor"), null);
    assert.equal(buildPublicAudioUrl("yo/es/unrecorded.mp3"), null);
    for (const clip of copies) {
      const key = new URL(clip.originalURL!).pathname.split("/yopratiqo-audio/")[1];
      assert.equal(buildPublicAudioUrl(key), clip.path);
    }
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  }
});
