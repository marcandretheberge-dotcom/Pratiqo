import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const require = createRequire(import.meta.url);
const { hotel } = require("../../lib/yo/scenarios/checkIn.ts");
const { fieldMissions } = require("../../lib/yo/scenarios/fieldMissions.ts");
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;

// Use the checked-in offline copies of the two train recordings normally proxied from Storage.
const trainClips = {
  "/practice/it/bologna/ask.mp3": "apps/mobile/offline-media/it-bologna-ask.mp3",
  "/practice/it/bologna/platform.mp3": "apps/mobile/offline-media/it-bologna-platform.mp3",
};

async function openMission(browser, t, route) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true,
    reducedMotion: "reduce", serviceWorkers: "block",
  });
  t.after(() => page.close());
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route("**/*", r => {
    const { origin, pathname } = new URL(r.request().url());
    if (origin !== "https://practice.test" || !pathname.startsWith(route + "/")) return r.abort();
    return r.fulfill({ path: trainClips[pathname] ?? "public" + pathname });
  });
  await page.addInitScript(() => {
    window.clips = [];
    window.Audio = class extends window.Audio {
      constructor(src) {
        super(src);
        this.addEventListener("ended", () => {
          window.clips.push([new URL(this.currentSrc).pathname, this.playbackRate, this.currentTime]);
        });
      }
    };
  });
  await page.goto("https://practice.test" + route + "/index.html?lang=en");
  return page;
}

async function listen(page, path, gate) {
  const speed = page.getByRole("button", { name: "Slow down", exact: true });
  const play = page.locator(".listen");
  await speed.waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (gate) assert.equal(await gate.isDisabled(), true);
  for (const rate of [0.78, 1]) {
    await speed.tap();
    assert.equal(await speed.getAttribute("aria-pressed"), String(rate !== 1));
    if (gate && rate !== 1) assert.equal(await gate.isDisabled(), true, "Changing speed must not count as listening");
    await play.tap();
    const expected = rate === 1 ? path : path.replace("/it/bologna/", "/it/bologna/indexed-");
    await page.waitForFunction(([path, rate]) => window.clips.some(([src, speed, time]) =>
      src === path && Math.abs(speed - rate) < 0.01 && time > 0.2
    ), [expected, rate]);
    if (gate) await gate.tap({ trial: true });
  }
}

test("The eight standalone missions play audio at both speeds on mobile", async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const mission of [hotel, ...fieldMissions]) {
    const route = mission === hotel ? "/practice/es/hotel" : "/practice/field/" + mission.id;
    await t.test(route, async t => {
      const page = await openMission(browser, t, route);
      for (const beat of mission.visits.guided.beats) {
        if ("clip" in beat.prompt) {
          await listen(page, route + "/" + beat.prompt.clip + ".mp3", page.locator(".choices button").first());
          return;
        }
        await page.getByRole("button", { name: beat.answer, exact: true }).tap();
      }
      assert.fail("Missing guided listening question");
    });
  }
  await t.test("Bologna train question and announcement", async t => {
    const route = "/practice/it/bologna";
    const page = await openMission(browser, t, route);
    await page.getByRole("button", { name: /08:20 Firenze/ }).tap();
    await listen(page, route + "/ask.mp3");
    await page.getByRole("button", { name: /Da quale binario parte il treno/ }).tap();
    await listen(page, route + "/platform.mp3", page.locator(".platforms button").first());
  });
});
