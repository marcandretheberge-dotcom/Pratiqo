import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;

test("Dominican flashcards play at both speeds without flipping and fall back on a failed request", async t => {
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { YoFlashcardPreview } from "./components/yo/YoFlashcardPreview";
        import { module4FlashcardsToYo } from "./lib/yo/dominicanRepublicFlashcardAdapters";
        import { dominicanRepublicExplore } from "./lib/yo/dominicanRepublicExplore";
        const cards = module4FlashcardsToYo(dominicanRepublicExplore.flashcards.filter(card => card.id === "fc-playa"));
        createRoot(document.querySelector("main")).render(
          <YoFlashcardPreview cards={cards} locale="fr" audioMode="browser-speech"/>
        );
      `,
      resolveDir: root, loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", platform: "browser", format: "iife",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' }, alias: { "@": root },
  });
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const path = "/audio/yo/extension/es-do/177.mp3";
  let fail = false;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.href === "https://practice.test/") return route.fulfill({
      contentType: "text/html", body: '<meta name="viewport" content="width=device-width, initial-scale=1"><main></main>',
    });
    if (url.origin === "https://practice.test" && url.pathname === path && !fail) {
      return route.fulfill({ path: root + "public" + path, contentType: "audio/mpeg" });
    }
    return route.abort();
  });
  await page.goto("https://practice.test/");
  await page.evaluate(() => {
    window.clips = [];
    window.Audio = class extends window.Audio {
      constructor(src) {
        super(src);
        this.addEventListener("ended", () => window.clips.push([new URL(this.currentSrc).pathname, this.playbackRate, this.currentTime]));
      }
    };
    window.spoken = [];
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(text) { this.text = text; } } });
    Object.defineProperty(window, "speechSynthesis", { value: Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: "es-419" }], cancel() {},
      speak(utterance) {
        window.spoken.push([utterance.lang, utterance.text]);
        utterance.onstart();
        utterance.onend();
      },
    }) });
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const card = page.locator('[role="button"][aria-pressed]');
  const play = card.getByRole("button", { name: /Écouter.*la playa/ });
  const slower = card.getByRole("button", { name: "Ralentir" });
  for (const speed of [1, 0.78]) {
    if (speed !== 1) await slower.tap();
    await play.tap();
    await page.waitForFunction(([path, speed]) => window.clips.some(([src, rate, time]) =>
      src === path && Math.abs(rate - speed) < 0.01 && time > 0.3), [path, speed]);
    assert.equal(await card.getAttribute("aria-pressed"), "false");
    assert.deepEqual(await page.evaluate(() => window.spoken), []);
  }
  fail = true;
  await slower.press("Enter");
  await play.tap();
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.deepEqual(await page.evaluate(() => window.spoken), [["es-419", "la playa"]]);
  assert.equal(await card.getAttribute("aria-pressed"), "false");
  await card.getByText("la playa", { exact: true }).tap();
  assert.equal(await card.getAttribute("aria-pressed"), "true");
  assert.deepEqual(errors, []);
});
