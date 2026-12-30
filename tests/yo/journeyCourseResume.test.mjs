import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const base = process.env.YO_MOBILE_ORIGIN;
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const courses = {
  allemand: "/audio/yo/de/",
  anglais: "/audio/yo/premium/en-CA/",
  espagnol: "/audio/yo/premium/es-MX/",
  "francais-quebec": "/audio/yo/premium/fr-CA/",
  "portugais-bresil": "/audio/yo/pt-br/",
  japonais: null, mandarin: "/audio/yo/zh/", coreen: "/audio/yo/ko/v1/", italien: "/audio/yo/italian-voice/",
};

async function audio(page, scope, path) {
  const play = scope.locator('button[aria-label^="Écouter"]:visible').first();
  await play.tap();
  await page.waitForFunction(prefix => window.courseSounds.some(p => p.startsWith(prefix)), path);
}

async function reload(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
}

async function noOverflow(page) {
  const overflow = await page.evaluate(() => {
    const nodes = [document.documentElement, ...document.querySelectorAll(".journey-scroll, .journey-stage, .yt-stage, .yo-mission-body")];
    return nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => [el.className, el.scrollWidth, el.clientWidth]);
  });
  assert.deepEqual(overflow, []);
}

async function cards(page, path) {
  const frame = page.locator("dialog.journey-frame");
  await frame.getByRole("button", { name: "2. Les mots" }).tap();
  await frame.getByRole("button", { name: "Retourner la carte" }).tap();
  await audio(page, frame, path);
  const count = frame.getByText(/^\d+\/\d+$/);
  const size = Number((await count.innerText()).split("/")[1]);
  await frame.getByRole("button", { name: "À revoir encore" }).tap();
  const position = "2/" + (size + 1);
  await frame.getByText(position, { exact: true }).waitFor();
  await frame.getByRole("button", { name: /^FR →/ }).tap();
  const word = await frame.locator("p[lang]").first().innerText();
  await noOverflow(page);
  await reload(page);
  await frame.getByRole("button", { name: "Retourner la carte" }).waitFor();
  assert.equal(await count.innerText(), position);
  assert.equal(await frame.locator("p[lang]").first().innerText(), word);
  assert.equal(await frame.getByRole("button", { name: /→ FR$/ }).getAttribute("aria-pressed"), "true");
}

async function eastern(page, path) {
  const frame = page.locator("dialog.journey-frame:modal");
  await page.getByRole("button", { name: "Suivant", exact: true }).last().tap();
  await frame.locator(".journey-footer button").tap();
  await frame.locator('progress[value="3"]').waitFor();
  const title = await frame.locator(".journey-label").innerText();
  if (path) await audio(page, frame, path);
  else {
    // A clean local server has no public Japanese Storage bucket.
    await frame.locator('button[aria-label^="Écouter"]:visible').first().tap();
    await frame.getByText(/La lecture a été interrompue/).waitFor();
  }
  await noOverflow(page);
  await reload(page);
  await frame.locator('progress[value="3"]').waitFor();
  assert.equal(await frame.locator(".journey-label").innerText(), title);
}

async function korean(page, path) {
  const game = page.locator("dialog.yt-focus-dialog");
  await page.locator(".yt-start").tap();
  const clip = game.locator('[data-audio-source="recording"]');
  async function listen(name) {
    const src = path + name + ".mp3";
    for (const speed of [1, 0.78]) {
      if (speed !== 1) await clip.locator("button[aria-pressed]").tap();
      await clip.getByRole("button").first().tap();
      await page.waitForFunction(([src, speed]) => window.endedClips.some(([p, rate, time]) =>
        p === src && Math.abs(rate - speed) < 0.01 && time > 0.3), [src, speed]);
    }
  }
  await listen("020");
  await game.getByRole("button", { name: "문", exact: true }).tap();
  await game.getByRole("button", { name: "Vérifier" }).tap();
  await game.locator('[data-outcome="correct"]').waitFor();
  await listen("021");
  await game.getByRole("button", { name: "Continuer" }).tap();
  await game.locator(".yt-tiles").waitFor();
  assert.equal(await game.locator("[data-audio-source]").count(), 0, "Do not speak the solution of an unanswered tile puzzle");
  await noOverflow(page);
  await reload(page);
  await game.locator(".yt-tiles").waitFor();
  assert.equal(await game.getByRole("progressbar").getAttribute("aria-valuenow"), "1");
}

async function italian(page, path) {
  const study = page.locator("[data-vocabulary-study]");
  const expression = study.locator(".yo-expression-text");
  await page.locator("[data-travel-continue]").tap();
  await page.getByRole("button", { name: "Commencer ma mission" }).tap();
  await page.locator("[data-mission-film] .yo-film-skip").tap();
  await audio(page, study, path);
  const initial = await expression.innerText();
  await study.getByRole("button", { name: "Expression suivante" }).tap();
  const current = await expression.innerText();
  assert.notEqual(current, initial);
  await noOverflow(page);
  await reload(page);
  await page.locator("[data-travel-continue]").tap();
  await study.getByText(current, { exact: true }).waitFor();
  assert.equal(await expression.innerText(), current);
  // The film control must not close the lesson. The normal exit gestures still do.
  for (const leave of [
    () => page.getByRole("button", { name: "Quitter et garder ma place" }).tap(),
    () => page.keyboard.press("Escape"),
    async () => {
      // Phones use a full-screen lesson. Only wider touch screens expose the backdrop.
      await page.setViewportSize({ width: 900, height: 1024 });
      await page.locator("[data-yoppo-mission-backdrop]").tap({ position: { x: 8, y: 8 } });
    },
  ]) {
    await leave();
    await study.waitFor({ state: "hidden" });
    await page.locator("[data-travel-continue]").tap();
    await study.getByText(current, { exact: true }).waitFor();
  }
}

test("Mobile course units retain the active lesson across a reload", { skip: !base }, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const [slug, path] of Object.entries(courses)) {
    await t.test(slug, async t => {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true,
        hasTouch: true, reducedMotion: "reduce", locale: "fr-CA", serviceWorkers: "block" });
      t.after(() => page.close());
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.setDefaultTimeout(10000);
      await page.addInitScript(slug => {
        if (slug === "italien" && !localStorage.getItem("yo.learning-profile.v1.it")) {
          localStorage["pratiqo.learning-owner.v1"] ||= "visitor"; if(!/pratiqo_guest=/.test(document.cookie)) document.cookie="pratiqo_guest=planted-visit; path=/"; localStorage["pratiqo.learning-guest.v1"] ||= JSON.stringify({session:/pratiqo_guest=([^;]+)/.exec(document.cookie)[1],at:Date.now(),asked:""});
          localStorage.setItem("yo.learning-profile.v1.it", JSON.stringify({
            version: 1, language: "it", experience: "new", goal: "thorough", weeklyMinutes: 60,
            startUnitId: "u01", placement: "beginner", reviewUnitIds: [], updatedAt: Date.now(),
          }));
        }
        // Observe genuine audio-clock progression, including detached Audio elements.
        window.courseSounds = [];
        window.endedClips = [];
        window.Audio = class extends window.Audio {
          constructor(src) {
            super(src);
            this.addEventListener("ended", () => {
              window.endedClips.push([new URL(this.currentSrc).pathname, this.playbackRate, this.currentTime]);
            });
            this.addEventListener("timeupdate", () => {
              if (this.currentTime > 0 && this.currentSrc) window.courseSounds.push(new URL(this.currentSrc).pathname);
            });
          }
        };
        if (slug === "coreen") {
          Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
        }
      }, slug);
      const skip = page.locator("[data-cinema-id] .yo-film-skip");
      const cookies = page.getByRole("button", { name: "Nécessaires seulement", exact: true });
      const unit = slug === "japonais" ? "module-1" : slug === "coreen" ? "hangeul" : "u01";
      const response = await page.goto(new URL("/yo/langues/" + slug + "/parcours/" + unit + "?lang=fr", base).href,
        { waitUntil: "domcontentloaded", timeout: 45000 });
      assert.equal(response.status(), 200);
      if (slug !== "coreen") await skip.tap();
      await cookies.tap();
      if (slug === "italien") await italian(page, path);
      else if (slug === "coreen") await korean(page, path);
      else if (slug === "japonais" || slug === "mandarin") await eastern(page, path);
      else await cards(page, path);
      await noOverflow(page);
      assert.deepEqual(errors, []);
    });
  }
});
