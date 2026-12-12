/** Exercise actual player entry points with published files and no Supabase configuration. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { IntroAudio } from "@/components/yo/shared/IntroAudio";
import { ItalianModuleAudio } from "@/components/yo/italian/ItalianModuleAudio";
import { ItalianAudioProvider } from "@/components/yo/italian/ItalianAudioProvider";
import { introCourses } from "@/lib/yo/shared/course";
import { introAudioPaths } from "@/lib/yo/shared/audio.server";
import { courseAudioPaths } from "@/lib/yo/italian/course/courseAudio.server";
import { interestCorpus } from "@/lib/yo/interests/content";
import { interestAudioPath } from "@/lib/yo/interests/audio";
import { lessonAudioIsBusy } from "@/lib/yo/audio/lessonAudioActivity";
import { LessonPhraseSpeed, PhraseSpeed } from "@/components/yo/audio/LessonPhraseSpeed";
import { YoAudioPlayer } from "@/components/yo/YoAudioPlayer";
import { YoPronunciationButton } from "@/components/yo/YoPronunciationButton";
import { YoListeningExercisePreview } from "@/components/yo/YoListeningExercisePreview";
import { dominicanRepublicA1ListeningDemo } from "@/lib/yo/dominicanRepublicA1";
import { publishedPremiumAudioPath } from "@/lib/yo/audio/premiumPublished";
import { existsSync } from "node:fs";

const require = createRequire(`${process.cwd()}/package.json`);
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://pratiqo.example/yo", pretendToBeVisual: true });
const bindings = { window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true };
const originals = new Map(Object.keys(bindings).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
for (const [key, value] of Object.entries(bindings)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
const { render, cleanup, fireEvent, act } = require("@testing-library/react") as typeof import("@testing-library/react");
const priorOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
let audioCalls: FakeAudio[] = [];
let voiceReads = 0;
class FakeAudio extends dom.window.EventTarget {
  src: string; initialSrc: string; preload = ""; playbackRate = 1; preservesPitch = false; currentTime = 0; playCalls = 0; pauseCalls = 0;
  constructor(src: string) { super(); this.src = src; this.initialSrc = src; audioCalls.push(this); }
  play() { this.playCalls++; return Promise.resolve(); }
  pause() { this.pauseCalls++; }
  load() {}
  removeAttribute(name: string) { if (name === "src") this.src = ""; }
  emit(name: string) { this.dispatchEvent(new Event(name)); }
}
Object.defineProperty(window, "Audio", { configurable: true, value: FakeAudio });
Object.defineProperty(window, "speechSynthesis", { configurable: true, get() { voiceReads++; return undefined; } });
const cases: Array<[string, () => void | Promise<void>]> = [];
const test = (name: string, run: () => void | Promise<void>) => cases.push([name, run]);

test("the actual intro resolver supplies a local recording, with no eager audio or device voice", () => {
  const course = introCourses.find(course => course.language === "en")!;
  const paths = introAudioPaths(course);
  const phrase = course.phrases.find(phrase => paths[phrase.text]?.startsWith("/audio/yo/premium/"))!;
  let listened = 0;
  const view = render(<IntroAudio text={phrase.text} speechLocale={course.speechLocale} path={paths[phrase.text]} locale="en" onListen={() => listened++}/>);
  assert.equal(audioCalls.length, 0);
  fireEvent.click(view.getByRole("button", { name: "Listen to the message" }));
  const audio = audioCalls[0];
  assert.equal(audio.initialSrc, paths[phrase.text]);
  assert.equal(audio.preload, "none");
  assert.equal(listened, 0);
  act(() => audio.emit("playing"));
  assert.equal(listened, 1);
  act(() => { audio.emit("waiting"); audio.emit("playing"); });
  assert.equal(listened, 1);
  assert.equal(voiceReads, 0);
  view.unmount();
  assert.equal(audio.src, "");
  assert.ok(audio.pauseCalls > 0);
  act(() => audio.emit("playing"));
  assert.equal(listened, 1, "stale events cannot award listening after unmount");
  assert.equal(lessonAudioIsBusy(), false);
});

test("dialogue advances only after a played recording ends, not on pause, failure or stale events", () => {
  let advances = 0;
  const view = render(<IntroAudio text="Buenas tardes." path="/audio/yo/es/do/module-2/arrival-v1/hotel-01.mp3"
    speechLocale="es-DO" locale="fr" recordedOnly onRecordingEnded={()=>advances++}/>);
  const start = () => {
    fireEvent.click(view.getByRole("button", {name:"Écouter le message"}));
    return audioCalls[audioCalls.length-1];
  };
  for (const event of ["pause","error"]) {
    const clip = start();
    act(()=>{clip.emit("playing"); clip.emit(event); clip.emit("ended");});
  }
  assert.equal(advances,0);
  const clip = start();
  act(()=>{clip.emit("playing"); clip.emit("ended"); clip.emit("ended");});
  assert.equal(advances,1);
});

test("the Italian provider plays its published local MP3 and stops cleanly", () => {
  const text = "Sto così così.";
  const paths = courseAudioPaths([text]);
  assert.ok(paths[text]?.startsWith("/audio/yo/premium/"));
  let listened = 0;
  const view = render(<ItalianAudioProvider paths={paths}><ItalianModuleAudio text={text} locale="en" onListen={() => listened++}/></ItalianAudioProvider>);
  assert.equal(audioCalls.length, 0);
  fireEvent.click(view.getByRole("button", { name: `Listen : ${text}` }));
  const audio = audioCalls[0];
  assert.equal(audio.initialSrc, paths[text]);
  assert.equal(listened, 0);
  act(() => audio.emit("playing"));
  assert.equal(listened, 1);
  fireEvent.click(view.getByRole("button", { name: `Stop : ${text}` }));
  assert.equal(audio.src, "");
  assert.equal(voiceReads, 0);
  assert.equal(lessonAudioIsBusy(), false);
});

test("the eight recorded interest corpora play their exact locale without a device voice", () => {
  const recorded = Object.values(interestCorpus).filter(corpus => corpus.speechLocale !== "ko-KR");
  assert.equal(recorded.length, 8);
  for (const corpus of recorded) {
    const text = corpus.venues.art.question.text;
    const path = interestAudioPath(corpus.speechLocale, text);
    assert.ok(path?.startsWith("/audio/yo/premium/"), corpus.speechLocale);
    const before = audioCalls.length;
    const view = render(<IntroAudio text={text} speechLocale={corpus.speechLocale} path={path} locale="en"/>);
    fireEvent.click(view.getByRole("button", { name: "Listen to the message" }));
    assert.equal(audioCalls.length, before + 1);
    assert.equal(audioCalls[before].initialSrc, path);
    act(() => audioCalls[before].emit("playing"));
    view.unmount();
  }
  assert.equal(voiceReads, 0);
  assert.equal(lessonAudioIsBusy(), false);
});

test("Korean interest playback reports an unavailable device voice without claiming a recording or a listen", () => {
  const corpus = Object.values(interestCorpus).find(corpus => corpus.speechLocale === "ko-KR")!;
  const text = corpus.venues.art.question.text;
  const path = interestAudioPath(corpus.speechLocale, text);
  assert.equal(path, undefined);
  let heard = 0;
  const view = render(<IntroAudio text={text} speechLocale={corpus.speechLocale} path={path} locale="en" onListen={() => heard++}/>);
  fireEvent.click(view.getByRole("button", { name: "Listen to the message" }));
  assert.ok(view.getByRole("status").textContent?.includes("Audio is unavailable"));
  assert.equal(audioCalls.length, 0);
  assert.equal(heard, 0);
  assert.equal(lessonAudioIsBusy(), false);
});

test("an unregistered premium path cannot bypass validation through the intro local-path shortcut", () => {
  let listened = 0;
  const view = render(<IntroAudio text="Unpublished phrase" speechLocale="en-CA" path={`/audio/yo/premium/en-CA/${"0".repeat(64)}.mp3`} locale="en" onListen={() => listened++}/>);
  fireEvent.click(view.getByRole("button", { name: "Listen to the message" }));
  assert.equal(audioCalls.length, 0);
  assert.equal(listened, 0);
  assert.ok(view.getByRole("status").textContent?.includes("Audio is unavailable"));
  assert.equal(lessonAudioIsBusy(), false);
});

test("lesson speed controls the published recording and the next device utterance", () => {
  const course = introCourses.find(course => course.language === "en")!;
  const path = Object.values(introAudioPaths(course)).find(path => path.startsWith("/audio/yo/premium/"))!;
  const spoken: SpeechSynthesisUtterance[] = [];
  Object.defineProperty(window, "speechSynthesis", { configurable:true, value:{
    getVoices:()=>[], cancel:()=>{}, speak:(utterance:SpeechSynthesisUtterance)=>spoken.push(utterance),
  }});
  Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable:true, value:class { constructor(public text:string){} } });
  function Lesson() {
    const [rate, change] = React.useState(1);
    return <PhraseSpeed.Provider value={rate}>
      <LessonPhraseSpeed locale="en" change={change}/>
      <YoAudioPlayer storagePath={path} label="sample"/>
      <YoPronunciationButton locale="en" text="Ciao" speechLang="it-IT"/>
    </PhraseSpeed.Provider>;
  }
  const view = render(<Lesson/>);
  const audio = audioCalls[0];
  assert.equal(audio.playCalls,0);
  const select = view.getByRole("combobox",{name:"Phrase playback speed"});
  fireEvent.change(select,{target:{value:"0.75"}});
  assert.equal(audio.playbackRate,0.75);
  assert.equal(audio.preservesPitch,true);
  fireEvent.click(view.getByRole("button",{name:/Ciao/}));
  assert.equal(spoken[0].lang,"it-IT");
  assert.equal(spoken[0].rate,0.95*0.75);
  fireEvent.change(select,{target:{value:"1.25"}});
  assert.equal(audio.playbackRate,1.25);
  assert.equal(audioCalls.length,1,"selecting a speed reuses the recording");
  assert.equal(spoken.length,1,"changing speed never starts speech");
});

for (const locale of ["en", "fr", "es"] as const) {
  test(`the Dominican introduction can finish its three recorded questions with sound off in ${locale}`, () => {
    const practice = dominicanRepublicA1ListeningDemo;
    const view = render(<React.StrictMode><YoListeningExercisePreview data={practice} locale={locale}/></React.StrictMode>);
    const readLabel = { en: "Read the phrase", fr: "Lire la phrase", es: "Leer la frase" }[locale];
    const nextLabel = { en: "Next", fr: "Suivant", es: "Siguiente" }[locale];
    const finishLabel = { en: "Finish", fr: "Terminer", es: "Terminar" }[locale];
    for (const [index, question] of practice.items.entries()) {
      const path = publishedPremiumAudioPath(practice.audioLocale, question.audioText);
      assert.ok(path?.startsWith("/audio/yo/premium/es-419/") && existsSync(`public${path}`));
      assert.ok(audioCalls.some(audio => audio.initialSrc === path));
      const read = view.getByRole("button", { name: readLabel });
      assert.equal(read.getAttribute("aria-expanded"), "false");
      const transcript = view.getByText(question.audioText);
      assert.equal(transcript.hidden, true);
      assert.equal(transcript.lang, "es-419");
      if (index === 0) {
        fireEvent.click(read);
        assert.equal(transcript.hidden, false);
        fireEvent.click(read); // Closing the transcript cannot erase earlier help.
      }
      const choice = question.options.find(option => index === 2 ? option.id !== question.correctOptionId : option.id === question.correctOptionId)!;
      const label = choice.label[locale];
      assert.ok(label);
      fireEvent.click(view.getByRole("button", { name: text => text.includes(label) }));
      if (index === 2) {
        assert.equal(view.queryByRole("button", {name:finishLabel}),null);
        assert.ok(view.getByText(question.retryHint[locale]!));
        assert.equal(view.queryByText(question.explanation[locale]!),null);
        const retry = question.options.find(option => option.id === question.correctOptionId)!;
        fireEvent.click(view.getByRole("button", {name:text=>text.includes(retry.label[locale]!)}));
      }
      if (index === 1) fireEvent.click(read); // Reading after answering does not change the original response.
      fireEvent.click(view.getByRole("button", { name: index === practice.items.length - 1 ? finishLabel : nextLabel }));
      assert.equal(document.activeElement?.tagName, index === practice.items.length - 1 ? "H3" : "H4");
    }
    const total = { en: "Correct on the first try", fr: "Bonnes réponses du premier coup", es: "Aciertos al primer intento" }[locale];
    const independent = { en: "First try without the transcript", fr: "Du premier coup sans lire le texte", es: "Al primer intento sin leer el texto" }[locale];
    assert.ok(view.getByText(`${total} · 2 / 3`));
    assert.ok(view.getByText(`${independent} · 1 / 3`));
    assert.ok(audioCalls.every(audio => audio.playCalls === 0));
    fireEvent.click(view.getByRole("button", { name: { en: "Restart", fr: "Recommencer", es: "Reiniciar" }[locale] }));
    assert.equal(document.activeElement?.textContent, practice.items[0].prompt[locale]);
    assert.equal(view.getByRole("button", { name: readLabel }).getAttribute("aria-expanded"), "false");
  });
}

async function main() {
  let failed = 0;
  try {
    for (const [name, run] of cases) {
      audioCalls = []; voiceReads = 0;
      try { await run(); console.log(`ok - ${name}`); }
      catch (error) { failed++; console.error(`not ok - ${name}`, error); }
      finally { cleanup(); }
    }
  } finally {
    if (priorOrigin === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = priorOrigin;
    dom.window.close();
    for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); }
  }
  console.log(`Premium audio playback: ${cases.length - failed}/${cases.length} passed.`);
  if (failed) process.exitCode = 1;
}
void main();
