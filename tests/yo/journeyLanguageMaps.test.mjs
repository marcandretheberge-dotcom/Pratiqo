import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import { require as load } from "tsx/cjs/api";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const lib = path => load("../../lib/yo/" + path + ".ts", import.meta.url);
const { introCourses } = lib("shared/course");
const { freshIntro } = lib("shared/state");
const { adventureWorld } = lib("adventure");
const { introStageMap, journeyMap, mapChapters } = lib("worldMap");
const { buildCourseJourney } = lib("courseJourney");
const { emptyCourseProgress, recordCourseAssessment } = lib("italian/course/courseProgress");

// Independent expectations: a language falling back to another country's map must fail.
const routes = {
  anglais: ["english", "CAN", "toronto", "toronto", "ottawa", "rail"],
  "francais-quebec": ["french", "CAN", "montreal", "levis", "quebec", "ferry"],
  espagnol: ["spanish", "URY"],
  allemand: ["german", "DEU", "berlin", "berlin", "hamburg", "rail"],
  "portugais-bresil": ["portuguese", "BRA", "saopaulo", "rio", "salvador", "flight"],
  japonais: ["japanese", "JPN", "tokyo", "tokyo", "kyoto", "rail"],
  mandarin: ["mandarin", "CHN", "beijing", "beijing", "shanghai", "rail"],
  coreen: ["korean", "KOR", "seoul", "seoul", "busan", "rail"],
};

function courseJourney(language) {
  switch (language) {
    case "ko": return null; // Korean practice uses a list after the introduction.
    case "ja": return lib("foundationJourney").japaneseJourney(
      lib("foundationJourneyCatalogs").japaneseJourneyUnits, lib("japaneseCourseProgress").emptyJapaneseProgress());
    case "zh-Hans": return lib("foundationJourney").mandarinJourney(
      lib("foundationJourneyCatalogs").mandarinJourneyUnits, lib("mandarin/progress").emptyProgress());
    case "de": return buildCourseJourney(lib("german/courseData").germanCatalog, emptyCourseProgress());
    case "pt-BR": return buildCourseJourney(lib("portuguese/courseData").portugueseCatalog, emptyCourseProgress());
    default: return buildCourseJourney(lib("foundations/catalog.server").foundationContent(language).catalog, emptyCourseProgress());
  }
}

// Render the production components with the real catalogs. Every request stays local.
async function mapBundle() {
  const result = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { WorldJourneyMap } from "./components/yo/journey/map/WorldJourneyMap";
        import { ItalianWorldNavigator } from "./components/yo/italian/guided/ItalianWorldNavigator";
        let root;
        const unexpectedEntry = () => { throw new Error("Browsing entered a lesson"); };
        window.showMap = ({ model, journey, locale }) => {
          // Unmount before clearing the bookmark written by the prior view's cleanup.
          root?.unmount();
          root = createRoot(document.querySelector("main"));
          document.documentElement.lang = locale;
          sessionStorage.clear();
          root.render(model
            ? <WorldJourneyMap key={model.id + locale} model={model} locale={locale} onContinue={unexpectedEntry}/>
            : <ItalianWorldNavigator key={locale} journey={journey} locale={locale} currentUnitId="u01"
                canReview={() => false} hrefForUnit={id => "/yo/langues/italien/parcours/" + id} />);
        };
      `,
      resolveDir: root, loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", platform: "browser", format: "iife",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' }, alias: { "@": root },
  });
  return result.outputFiles[0].text;
}

async function openPage(t, browser, bundle, italian) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const errors = [];
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = url.searchParams.get("url") ?? url.pathname;
    if (url.href === "https://maps.test/") {
      return route.fulfill({ contentType: "text/html", body: `<!doctype html>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>*{box-sizing:border-box}body{margin:0;padding:${italian ? 0 : 16}px;font:16px sans-serif}
          img{max-width:100%;height:auto}figure{margin:0}button{padding:0;background:none;border:0;font:inherit}
        </style><main></main>` });
    }
    if (url.origin === "https://maps.test" && /^\/images\/yo\/[\w/-]+\.webp$/.test(path)) {
      return route.fulfill({ path: root + "public" + path });
    }
    return route.abort();
  });
  await page.goto("https://maps.test/");
  if (italian) await page.addStyleTag({ content: readFileSync(root + "components/yo/italian/guided/ItalianCourseExperience.css", "utf8") });
  await page.addScriptTag({ content: bundle });
  return page;
}

async function checkViewport(map) {
  const overflow = await map.evaluate(el => {
    const controls = [...el.querySelectorAll("button, select, .yo-city-name")];
    const offscreen = controls.filter(control => {
      const { left, right } = control.getBoundingClientRect();
      return left < -1 || right > innerWidth + 1;
    });
    return [document.documentElement.scrollWidth - innerWidth, ...offscreen.map(c => c.outerHTML.slice(0, 100))];
  });
  assert.deepEqual(overflow, [0]);
}

async function checkShared(page, course, model, locale, width) {
  const [world, country, start, from, to, mode] = routes[course.slug];
  const intro = model.id.startsWith("intro:");
  const spanish = world === "spanish";
  const groups = mapChapters(model);
  assert.deepEqual(groups.map(g => g.length), intro ? spanish ? [3,3,4,4,2] : [3,3,4] : [4,4,4]);
  await page.evaluate(args => window.showMap(args), { model, locale });
  const map = page.locator(`[data-shared-world-map="${model.id}"]`);
  const atlas = map.locator("details[data-atlas-country]");
  const select = map.getByRole("combobox");
  await atlas.locator("summary").tap();
  await atlas.locator(".yo-chart-large").waitFor({ state: "visible" });
  assert.equal(await atlas.getAttribute("data-atlas-country"), country);
  if (intro) assert.ok((await atlas.locator("summary").textContent()).includes(course.city));
  assert.equal(await select.locator("option").count(), groups.length);
  if (world === "korean") {
    const seoul = { fr: "Séoul", en: "Seoul", es: "Seúl" }[locale];
    assert.deepEqual(await select.locator("option").allTextContents(), [seoul, seoul + " → Busan", "Busan"]);
  }
  // A native select clips its label without overflowing the page. Reserve room for the arrow.
  const clipped = await select.evaluate(el => {
    const ctx = document.createElement("canvas").getContext("2d");
    const style = getComputedStyle(el);
    ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    return Array.from(el.options, o => o.text).filter(label => ctx.measureText(label).width + 24 > el.clientWidth);
  });
  assert.deepEqual(clipped, [], model.id + " " + locale + " " + width + "px: clipped picker");
  for (const [index, group] of groups.entries()) {
    await select.selectOption(String(index));
    const sheet = map.locator(`[data-map-chapter="${index}"]`);
    const plate = sheet.locator(`[data-scenery="${world}"]`);
    await plate.waitFor({ state: "visible" });
    const expectedCountry = spanish && intro ? ["URY", "URY", "ARG", "ESP", "ECU"][index] : country;
    assert.equal(await atlas.getAttribute("data-atlas-country"), expectedCountry);
    assert.equal(await map.getAttribute("data-canonical-guide"), model.guideId);
    const units = sheet.locator("[data-journey-unit]");
    assert.deepEqual(await units.evaluateAll(nodes => nodes.map(n => [n.dataset.journeyUnit, !n.querySelector("button").disabled])),
      group.map(d => [d.id, d.accessible]));
    assert.equal(await map.locator(".yo-shared-continue").count(), group.some(d => d.accessible) ? 1 : 0);
    if (!spanish) {
      const first = world === "portuguese" && !intro ? "rio" : start;
      assert.deepEqual(await plate.locator("[data-city-print]").evaluateAll(nodes => nodes.map(n => n.dataset.cityPrint)),
        [[first], [from, to], [to]][index]);
      if (index === 1) assert.equal(await sheet.locator(`[data-leg-mode="${mode}"]`).count(), 1);
    }
    if (spanish && intro && index >= 3) {
      const planeInsideRoute = await plate.locator(".lucide-plane").first().evaluate(icon => {
        const bounds = icon.closest("[data-scenery]").getBoundingClientRect();
        return icon.getBoundingClientRect().left > bounds.left + bounds.width * .3;
      });
      assert.ok(planeInsideRoute, "The airplane should be on the route, not in the SVG corner");
      for (const [i, code] of (index === 3 ? ["ESP", "MEX", "DOM", "GTM"] : ["ECU", "ARG"]).entries()) {
        await units.nth(i).getByRole("button").tap();
        assert.equal(await atlas.getAttribute("data-atlas-country"), code);
      }
    }
    await checkViewport(map);
    if (process.env.YO_MAP_SCREENSHOTS && locale === "fr") {
      await map.screenshot({ path: process.env.YO_MAP_SCREENSHOTS + "/" + engine.name() + "-" + width + "-" + world + (intro ? "-intro-" : "-course-") + index + ".png" });
    }
  }
}

async function checkItalian(page, locale, width) {
  const catalog = lib("personalized/courseData").personalizedItalianCatalog;
  let progress = emptyCourseProgress();
  for (const unit of catalog.units.slice(0, 8)) {
    const quiz = catalog.assessments.find(a => a.id === unit.quizId);
    progress = recordCourseAssessment(progress, catalog, quiz.id, quiz.questionCount, quiz.questionCount, false);
  }
  const journey = buildCourseJourney(catalog, progress);
  await page.evaluate(args => window.showMap(args), { journey, locale });
  const map = page.locator("[data-yoppo-world-map]");
  const atlas = map.locator('[data-atlas-country="ITA"]');
  await atlas.locator("summary").tap();
  await atlas.locator(".yo-chart-large").waitFor({ state: "visible" });
  for (const [index, world] of lib("italian/worlds").ITALIAN_WORLDS.entries()) {
    await map.getByRole("combobox").selectOption(String(index));
    const sheet = map.locator(`[data-yoppo-immersive-atlas="${world.id}"]`);
    await sheet.locator("img.yo-world-art").evaluate(img => img.decode());
    assert.ok((await atlas.locator("summary").textContent()).includes(world.cities[0].name));
    assert.deepEqual(await sheet.locator("[data-yoppo-map-token]").evaluateAll(nodes => nodes.map(n => n.dataset.yoppoMapToken)),
      world.cities.map(city => city.unitId));
    assert.equal(await sheet.getByRole("button").count(), index < 2 ? 4 : 1);
    await checkViewport(map);
    if (process.env.YO_MAP_SCREENSHOTS && locale === "fr") {
      await map.screenshot({ path: process.env.YO_MAP_SCREENSHOTS + "/" + engine.name() + "-" + width + "-italian-" + index + ".png" });
    }
  }
}

test("Mobile language maps", async t => {
  const bundle = await mapBundle();
  const browser = await engine.launch();
  t.after(() => browser.close());
  assert.deepEqual(introCourses.map(c => c.slug).sort(), Object.keys(routes).sort());
  for (const course of [...introCourses, { slug: "italien" }]) {
    await t.test(course.slug, async t => {
      const italian = course.slug === "italien";
      const page = await openPage(t, browser, bundle, italian);
      const models = [];
      if (!italian) {
        const path = "/yo/langues/" + course.slug + "/parcours";
        models.push(introStageMap(course, freshIntro(course), adventureWorld(course.slug)));
        const journey = courseJourney(course.language);
        if (journey) models.push(journeyMap(journey, adventureWorld(path), path));
      }
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        for (const locale of ["fr", "en", "es"]) {
          if (italian) await checkItalian(page, locale, width);
          else for (const model of models) await checkShared(page, course, model, locale, width);
        }
      }
    });
  }
});
