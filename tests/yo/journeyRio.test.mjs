import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";
import { localJourneyOrigin, seedGuestVisit } from "./journeyVisitFixture.mjs";

test("Río de la Plata opens from Montevideo and free practice leaves the visit intact", async t => {
  const origin = await localJourneyOrigin(t);
  const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
  const browser = await engine.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block",
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !(url.pathname.startsWith("/voyages/") || url.pathname === "/companion/travel/departures/player.js")) return route.abort();
    const path = fileURLToPath(new URL("../../public" + url.pathname, import.meta.url));
    return statSync(path, { throwIfNoEntry: false })?.isFile() ? route.fulfill({ path }) : route.abort();
  });
  await seedGuestVisit(page);
  await page.goto(origin + "/voyages/montevideo/index.html?lang=en");
  await page.locator("yo-departure header button").click();
  await page.locator('a[href*="/voyages/rio/"]').first().click();
  await page.waitForURL(origin + "/voyages/rio/index.html?lang=en");
  const storage = () => page.evaluate(() => Object.entries(localStorage).sort());
  const before = await storage();
  assert.equal(await page.locator("a[data-week]").count(), 16);
  assert.ok(await page.locator('a[href*="/voyages/montevideo/index.html"]').count());
  assert.ok(await page.locator('a[href="#grammaire"]').count());
  assert.ok(await page.locator('a[href="#lexique"]').count());
  const navigate = hash => page.evaluate(value => {
    if (location.hash === "#" + value) return;
    return new Promise(resolve => {
      window.addEventListener("hashchange", () => resolve(), { once: true });
      location.hash = value;
    });
  }, hash);
  await page.locator('a[data-week="1"]').click();
  const role = /Tu joues Leo.*Mexique/;
  assert.match(await page.locator("main [data-role]").innerText(), role);
  const intro = page.locator(".session").first();
  assert.deepEqual(await intro.locator("dt, dd").allTextContents(),
    ["Hola", "Bonjour", "me llamo", "je m’appelle", "soy de", "je viens de"]);
  assert.ok(await intro.evaluate(el => el.querySelector("dl").getBoundingClientRect().bottom <=
    el.querySelector("button").getBoundingClientRect().top));
  await page.locator('[data-play="0"]').click();
  const dialog = page.locator("dialog[open]");
  assert.equal(await dialog.locator("input,textarea").count(), 0);
  assert.match(await dialog.locator("[data-role]").innerText(), role);
  for (const text of ["Hola,", "me llamo", "Leo.", "Soy de", "México."]) {
    await dialog.getByText(text, { exact: true }).click();
  }
  await dialog.locator("[data-check]").click();
  assert.equal(await dialog.locator("[data-result]").innerText(), "Hola, me llamo Leo. Soy de México.");
  await dialog.locator("[data-next]").click();
  assert.match(await dialog.locator("[data-role]").innerText(), role);
  await dialog.locator("[data-close]").click();
  await page.locator('[data-play="3"]').click();
  assert.match(await dialog.locator("[data-role]").innerText(), role);
  assert.match(await dialog.locator("#prompt").innerText(), /Je viens du Mexique/);
  await dialog.locator("[data-close]").click();

  for (let i = 1; i <= 16; i++) {
    await navigate("s" + i);
    assert.equal(await page.locator(".session").count(), 5);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await navigate("lexique");
  const words = page.locator(".word:visible");
  for (const [kind, count] of [["priority", 144], ["extra", 356], ["", 500]]) {
    await page.selectOption("#kind", kind);
    assert.equal(await words.count(), count);
  }
  await page.fill("#query", "podes");
  assert.match((await words.allTextContents()).join(" "), /podés/);
  await navigate("s999");
  assert.equal(await page.locator("a[data-week]").count(), 16);
  assert.deepEqual(await storage(), before);
  assert.deepEqual(errors, []);
});

test("16 weeks cover 80 prompts, 36 existing lessons and all 500 word IDs exactly once", async () => {
  const { readFileSync } = await import("node:fs");
  const { runInNewContext } = await import("node:vm");
  const window = {};
  for (const path of ["montevideo/practice-data.js","rio/programme.js"]) {
    runInNewContext(readFileSync(new URL("../../public/voyages/" + path, import.meta.url),"utf8"), { window });
  }
  const words = window.yoPracticeData.topics.flatMap(t => t.pairs);
  const { weeks, grammar } = window.rioProgramme;
  const { scene } = window.yoPracticeData;
  assert.match(scene.goal, /Tu joues Leo.*Mexique/);
  assert.ok(scene.turns.some(t => t.other === "Me llamo Ana. Soy de Canadá."));
  assert.ok(scene.turns.every(t => !/Ana|Canadá/.test(t.you)));
  assert.equal(new Set(scene.turns.map(t => t.you)).size, scene.turns.length);
  assert.equal(weeks.length, 16);
  assert.equal(words.length, 500);
  const ids = [];
  const lessons = new Set();
  const sequence = [1, 2, 3, 0, 4, 5, 8, 0, 7, 10, 9, 0, 6, 11, 12, 0];
  for (const [i, w] of weeks.entries()) {
    assert.equal(w.sessions.length, 5);
    assert.equal(w.reviews.length, 3);
    const unit = sequence[i];
    for (const [j, s] of w.sessions.entries()) {
      assert.ok(s.fr && s.tiles.length >= 3 && s.tiles.every(t => t.trim()));
      assert.equal(s.words?.length || 0, unit && j < 4 ? 3 : 0);
      if (unit && j < 3) {
        assert.equal(s.lesson, "esf-u" + String(unit).padStart(2, "0") + "-l0" + (j+1));
        lessons.add(s.lesson);
      } else assert.equal(s.lesson, undefined);
      ids.push(...(s.words || []));
    }
    ids.push(...(w.extra || []));
  }
  assert.equal(lessons.size, 36);
  assert.deepEqual(ids.sort((a,b) => a-b), Array.from({length: 500}, (_,i) => i+1));
  for (const [name, ...steps] of grammar) {
    assert.equal(steps.length, 3);
    assert.ok(steps.every(([week, body]) => weeks[week-1] && body), name);
  }
});
