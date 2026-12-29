import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const { destinationLessons } = createRequire(import.meta.url)("../../lib/yo/spanish/destinationLessons.ts");
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const base = process.env.YO_MOBILE_ORIGIN;

test("Spanish map links and return from a saved postcard", { skip: !base }, async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const country of ["uruguay", "republique-dominicaine"]) {
    await t.test(country, async t => {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, locale: "fr-CA",
        hasTouch: true, isMobile: true, reducedMotion: "reduce", serviceWorkers: "block" });
      t.after(() => page.close());
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const cookies = page.getByRole("button", { name: "Nécessaires seulement", exact: true });
      const hub = "/yo/langues/espagnol";
      const route = hub + "/cours/" + country;
      await page.goto(base + hub, { waitUntil: "domcontentloaded", timeout: 45000 });
      // Let the client mount before tapping the native disclosure. A newly inserted
      // banner between touchstart and click can otherwise absorb the gesture in WebKit.
      await cookies.tap();
      await cookies.waitFor({ state: "hidden" });
      const drawer = page.locator("details.es-disclosure");
      await drawer.locator("summary").tap();
      await drawer.locator('a[href="' + route + '?vue=carnet"]').tap();
      const map = page.locator(".es-map");
      await map.waitFor();
      const art = map.locator("img");
      await art.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector(".es-map img")?.naturalWidth > 0);
      const pins = map.locator(".es-pin");
      assert.ok(await pins.count() > 1);
      for (const pin of await pins.all()) {
        await pin.tap();
        assert.equal(await pin.getAttribute("aria-pressed"), "true");
        assert.equal(await map.locator("figcaption strong").textContent(), await pin.getAttribute("aria-label"));
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const cards = page.locator(".es-postcards a");
      assert.equal(await cards.count(), 6);
      const lesson = destinationLessons[country].A2;
      await cards.nth(1).tap();
      const game = page.getByRole("dialog", { name: lesson.title.fr });
      await game.locator(".yt-options button").filter({ hasText: lesson.rounds[0].answer }).tap();
      await game.getByRole("button", { name: "Vérifier", exact: true }).tap();
      await game.getByRole("button", { name: "Continuer", exact: true }).tap();
      await game.locator(".yt-tiles").waitFor();
      await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
      await game.locator(".yt-tiles").waitFor();
      await game.getByRole("button", { name: "Fermer l’exercice" }).tap();
      const back = route + "?niveau=A2";
      const returnLink = page.getByRole("link", { name: "Retour à la carte", exact: true });
      assert.equal(await returnLink.getAttribute("href"), back);
      await returnLink.tap();
      await map.waitFor();
      assert.equal(new URL(page.url()).pathname, route);
      assert.equal(await cards.nth(1).getAttribute("aria-current"), "step");
      assert.deepEqual(errors, []);
    });
  }
});
