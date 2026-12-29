import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const require = createRequire(import.meta.url);
const recordings = require("../../lib/yo/study/audioPaths.json");
const { loadStudyMaterial } = require("../../lib/yo/study/material.ts");
const { YO_LANGUAGE_IDS } = require("../../lib/yo/config/languages.ts");
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const base = process.env.YO_MOBILE_ORIGIN;

test("Mobile direct study plays the cue and checked reply without a device voice", { skip: !base }, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const language of ["ko", ...YO_LANGUAGE_IDS.filter(id => id !== "ko")]) {
    await t.test(language, async t => {
      const page = await browser.newPage({
        viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true,
        locale: "fr-CA", reducedMotion: "reduce", serviceWorkers: "block",
      });
      t.after(() => page.close());
      page.setDefaultTimeout(18000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(() => {
        Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
        window.completed = [];
        window.Audio = class extends window.Audio {
          constructor(src) {
            super(src);
            this.addEventListener("ended", () => {
              window.completed.push([new URL(this.currentSrc).pathname, this.playbackRate, this.currentTime, this.duration]);
            });
          }
        };
      });

      const korean = language === "ko";
      const track = korean ? "intermediate" : "grammar";
      const scene = korean ? "train" : "hotel";
      const lesson = (await loadStudyMaterial(language))[scene];
      const cue = korean ? lesson.speaker : lesson.grammarCue;
      const reply = korean ? lesson.reply : lesson.grammarAnswer;
      const route = new URL(`/yo/pratique/${language}/${track}?scene=${scene}&lang=fr`, base);
      const response = await page.goto(route.href, { waitUntil: "domcontentloaded", timeout: 45000 });
      assert.equal(response.status(), 200);

      const dialog = page.locator("dialog.yt-focus-dialog");
      const player = dialog.locator('[data-audio-source="recording"]');
      async function listen(text) {
        const path = recordings[language][text];
        assert.ok(path, text);
        const play = player.getByRole("button", { name: "Écouter : " + text, exact: true });
        for (const speed of [1, 0.78]) {
          if (speed !== 1) await player.locator("button[aria-pressed]").tap();
          await play.tap();
          await page.waitForFunction(([path, speed]) => window.completed.some(([src, rate, time, duration]) =>
            path === src && Math.abs(rate - speed) < 0.01 && time > 0.2 && Math.abs(time - duration) < 0.15
          ), [path, speed]);
        }
      }

      await listen(cue);
      await dialog.getByRole("button", { name: reply, exact: true }).tap();
      assert.equal(await player.getByRole("button").first().getAttribute("aria-label"), "Écouter : " + cue);
      await dialog.getByRole("button", { name: "Vérifier", exact: true }).tap();
      await dialog.locator('[data-outcome="correct"]').waitFor();
      await listen(reply);
      await dialog.getByRole("button", { name: "Continuer", exact: true }).tap();
      const term = lesson.terms[0];
      const choice = dialog.getByRole("button", { name: term, exact: true });
      await choice.waitFor();
      assert.equal(await player.count(), 0, "Hide the word until the learner selects an option");
      await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
      await dialog.locator('[role="progressbar"][aria-valuenow="1"]').waitFor();
      assert.equal(await player.count(), 0);
      await choice.tap();
      await listen(term);
      assert.deepEqual(errors, []);
    });
  }
});
