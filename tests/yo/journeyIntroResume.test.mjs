import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const require = createRequire(import.meta.url);
const { introCourses } = require("../../lib/yo/shared/course.ts");
const { introAudioPaths } = require("../../lib/yo/shared/audio.server.ts");
const { indexedPlaybackPath } = require("../../lib/yo/audio/indexedPlayback.ts");
const { freshIntro, introKey } = require("../../lib/yo/shared/state.ts");
const { introPlace } = require("../../lib/yo/travelCinema.ts");
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const base = process.env.YO_MOBILE_ORIGIN;
const country = { en: "CAN", "fr-CA": "CAN", es: "URY", de: "DEU", "pt-BR": "BRA", ja: "JPN", "zh-Hans": "CHN", ko: "KOR" };

// Play the slow version first. These older MP3s previously failed before the first word on WebKit.
async function checkNotebook(page, course, paths) {
  const count = { de: 4, "pt-BR": 5, "zh-Hans": 2 }[course.language];
  if (!count) return;
  const notebook = page.getByRole("dialog", { name: "Carnet de mots" });
  await page.getByRole("button", { name: "Carnet de mots", exact: true }).tap();
  const clips = notebook.locator("[data-pronunciation-state]");
  await clips.first().waitFor();
  let checked = 0;
  for (const [index, phrase] of course.phrases.entries()) {
    const original = paths[phrase.text];
    if (!original || indexedPlaybackPath(original) === original) continue;
    const clip = clips.nth(index);
    await clip.locator("button[aria-pressed]").tap();
    await clip.getByRole("button").first().tap();
    await page.waitForFunction(src => window.playedClips.some(([p, rate, time, duration]) =>
      p === src && Math.abs(rate - 0.78) < 0.01 && time > 0.3 && Math.abs(time - duration) < 0.1
    ), indexedPlaybackPath(original));
    checked++;
  }
  assert.equal(checked, count);
  await notebook.getByRole("button", { name: "Fermer", exact: true }).tap();
  await notebook.waitFor({ state: "hidden" });
}

async function openLesson(page, first) {
  const map = page.locator("[data-shared-world-map]");
  await map.locator(".yo-shared-continue").tap();
  if (first) await page.locator("[data-mission-film] .yo-film-skip").tap();
  await page.locator('dialog.journey-frame:modal').waitFor();
}

async function checkLayout(page) {
  const overflow = await page.evaluate(() => {
    const nodes = [document.documentElement, ...document.querySelectorAll(".journey-scroll, .journey-stage")];
    return nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => [el.className, el.scrollWidth, el.clientWidth]);
  });
  assert.deepEqual(overflow, []);
}

test("Mobile introduction, recording and saved answer on the real course route", { skip: !base }, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  assert.deepEqual(introCourses.map(c => c.language).sort(), Object.keys(country).sort());
  for (const c of introCourses) {
    await t.test(c.slug, async t => {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, locale: "fr-CA",
        hasTouch: true, isMobile: true, reducedMotion: "reduce", serviceWorkers: "block" });
      t.after(() => page.close());
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const key = introKey(c.language);
      const state = { ...freshIntro(c), profile: { experience: "new", goal: "travel", minutes: 30, entry: 0, interests: [] } };
      // Only skip onboarding and the flight. No answers, unlocks or lesson position are seeded.
      await page.addInitScript(({ key, state, place }) => {
        // No system voices on a clean CI machine. Exercise the assisted route deterministically.
        Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
        if (localStorage.getItem(key) === null) {
          localStorage["pratiqo.learning-owner.v1"] ||= "visitor"; if(!/pratiqo_guest=/.test(document.cookie)) document.cookie="pratiqo_guest=planted-visit; path=/"; localStorage["pratiqo.learning-guest.v1"] ||= JSON.stringify({session:/pratiqo_guest=([^;]+)/.exec(document.cookie)[1],at:Date.now(),asked:""});
          localStorage.setItem(key, JSON.stringify(state));
          localStorage.setItem("yo.travel.last-place.v1", JSON.stringify(place));
        }
        // Observe the actual audio clock, including detached pronunciation elements.
        window.playedClips = [];
        window.Audio = class extends window.Audio {
          constructor(src) {
            super(src);
            this.addEventListener("ended", () => {
              if (this.currentTime > 0 && this.currentSrc) {
                window.playedClips.push([new URL(this.currentSrc).pathname, this.playbackRate, this.currentTime, this.duration]);
              }
            });
          }
        };
      }, { key, state, place: introPlace(c.language, c.city) });
      const response = await page.goto(new URL("/yo/langues/" + c.slug + "/demarrer?lang=fr", base).href,
        { waitUntil: "domcontentloaded", timeout: 45000 });
      assert.equal(response.status(), 200);
      const map = page.locator('[data-shared-world-map="intro:' + c.language + '"]');
      const atlas = map.locator('details[data-atlas-country="' + country[c.language] + '"] summary');
      await atlas.waitFor();
      const cookies = page.getByRole("button", { name: "Nécessaires seulement", exact: true });
      if (await cookies.isVisible()) await cookies.tap();
      assert.ok((await atlas.textContent()).includes(c.city));
      await checkLayout(page);
      const paths = introAudioPaths(c);
      await checkNotebook(page, c, paths);
      await openLesson(page, true);
      const frame = page.locator("dialog.journey-frame:modal");
      await checkLayout(page);
      // The second phrase in each course must play without a system voice.
      const clip = frame.locator("[data-pronunciation-state]").nth(1);
      const phrase = c.phrases.find(p => p.id === c.missions[0].phrases[1]);
      const path = paths[phrase.text];
      const play = clip.getByRole("button").first();
      assert.ok(path?.startsWith("/audio/yo/"), phrase.text);
      for (const speed of [1, 0.78]) {
        if (speed !== 1) await clip.locator("button[aria-pressed]").tap();
        await play.tap();
        await page.waitForFunction(([src, rate]) => window.playedClips.some(([p, v]) => p === src && Math.abs(v - rate) < 0.01), [path, speed]);
      }
      await frame.locator("[data-journey-check]").tap();
      const question = frame.locator("[data-intro-question]");
      const choice = question.locator("[data-answer-id]").first();
      const prompt = c.phrases.find(p => p.id === c.missions[0].preparation[0].answer);
      const promptPath = paths[prompt.text];
      // The local fixture serves no Storage objects. Confirm that a missing recording
      // cannot unlock answers or count as listening until the learner requests text.
      const assisted = !promptPath || !promptPath.startsWith("/");
      if (assisted) {
        await question.locator("[data-audio-tap-required]").waitFor();
        assert.ok(await choice.isDisabled());
        await question.getByRole("button", { name: "Lire plutôt qu’écouter" }).tap();
      }
      await choice.tap();
      const answer = await choice.getAttribute("data-answer-id");
      const id = await question.getAttribute("data-intro-question");
      const selected = question.locator('[data-answer-id][aria-pressed="true"]');
      assert.equal(await selected.getAttribute("data-answer-id"), answer);
      await checkLayout(page);
      await frame.getByRole("button", { name: "Quitter et garder ma place", exact: true }).tap();
      await map.waitFor();
      const progress = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const saved = await progress();
      assert.equal(saved.step, 1);
      assert.equal(saved.resume, "lesson");
      assert.equal(saved.draft.selected, answer);
      assert.equal(saved.draft.heard, !assisted);
      assert.equal(saved.draft.assisted, assisted);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
      await map.waitFor();
      await openLesson(page, false);
      assert.equal(await question.getAttribute("data-intro-question"), id);
      assert.equal(await selected.getAttribute("data-answer-id"), answer);
      const resumed = await progress();
      assert.deepEqual(resumed.draft, saved.draft);
      assert.deepEqual(resumed.completed, []);
      await checkLayout(page);
      assert.deepEqual(errors, []);
    });
  }
});
