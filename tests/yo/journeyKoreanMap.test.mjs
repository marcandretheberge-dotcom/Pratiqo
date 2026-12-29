import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;

// Exercise the real map and course data offline, without authentication or a Next server.
test("Korean mobile map from Seoul to Busan", async t => {
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { WorldJourneyMap } from "./components/yo/journey/map/WorldJourneyMap";
        import { introCourses } from "./lib/yo/shared/course";
        import { freshIntro } from "./lib/yo/shared/state";
        import { adventureWorld } from "./lib/yo/adventure";
        import { introStageMap } from "./lib/yo/worldMap";
        const course = introCourses.find(c => c.slug === "coreen");
        const model = introStageMap(course, freshIntro(course), adventureWorld(course.slug));
        const locale = document.documentElement.lang;
        const unexpectedEntry = () => { throw new Error("Browsing entered a lesson"); };
        createRoot(document.querySelector("main")).render(
          <WorldJourneyMap model={model} locale={locale} onContinue={unexpectedEntry} />
        );
      `,
      resolveDir: root, loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", platform: "browser", format: "iife",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' }, alias: { "@": root },
  });
  const browser = await engine.launch();
  t.after(() => browser.close());
  for (const width of [320, 390]) {
    for (const locale of ["fr", "en", "es"]) {
      await t.test(`${locale} at ${width}px`, async t => {
        const page = await browser.newPage({
          viewport: { width, height: 844 }, isMobile: true, hasTouch: true, offline: true,
          reducedMotion: "reduce",
        });
        t.after(() => page.close());
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on("pageerror", e => { t.diagnostic(e.message); errors.push(e.message); });
        await page.setContent(`<!doctype html><html lang="${locale}">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>*{box-sizing:border-box}body{margin:0;padding:16px;font:16px sans-serif}</style>
          <body><main></main></body></html>`);
        await page.addScriptTag({ content: bundle.outputFiles[0].text });
        const map = page.locator("[data-shared-world-map]");
        const atlas = map.locator('details[data-atlas-country="KOR"]');
        await atlas.locator("summary").tap();
        await atlas.locator(".yo-chart-large").waitFor({ state: "visible" });
        const select = map.getByRole("combobox");
        const seoul = { fr: "Séoul", en: "Seoul", es: "Seúl" }[locale];
        assert.deepEqual(await select.locator("option").allTextContents(), [seoul, seoul + " → Busan", "Busan"]);
        // A select can clip its label even when the control itself fits on the screen.
        const fits = await select.evaluate(el => {
          const ctx = document.createElement("canvas").getContext("2d");
          const style = getComputedStyle(el);
          ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
          return Array.from(el.options).every(o => ctx.measureText(o.text).width + 24 <= el.clientWidth);
        });
        assert.ok(fits, "Leave space for the native dropdown arrow");
        for (const [index, cities] of [["seoul"], ["seoul", "busan"], ["busan"]].entries()) {
          await select.selectOption(String(index));
          const plate = map.locator(`[data-scenery="korean"][data-regional-plate="${index + 1}"]`);
          await plate.waitFor({ state: "visible" });
          for (const city of cities) {
            assert.ok(await plate.locator(`[data-city-print="${city}"]`).first().isVisible());
          }
          if (index === 1) assert.equal(await map.locator('[data-leg-mode="rail"]').count(), 1);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          assert.ok(await map.locator("button, select").evaluateAll(controls => controls.every(el => {
            const { left, right } = el.getBoundingClientRect();
            return left >= -1 && right <= innerWidth + 1;
          })));
        }
        assert.deepEqual(errors, []);
      });
    }
  }
});
