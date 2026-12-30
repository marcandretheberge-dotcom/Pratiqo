import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const origin = "https://pratiqo.test";
const asset = path => fileURLToPath(new URL("../../public" + path, import.meta.url));
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";

function progress(city, days, stamped) {
  const raw = readFileSync(asset("/voyages/" + city + "/week.js"), "utf8").trim();
  const { sessions } = JSON.parse(raw.slice("window.weekData=".length, -1));
  const log = {};
  for (const day of days) {
    const i = sessions[day].length;
    log["1-" + day] = {
      i, done: true, missed: [], help: {}, text: {}, notes: { [i - 1]: "Mon souvenir" },
      evidence: { 1: "guidé", 2: "aidé", 3: "autonome", 4: "guidé" },
    };
  }
  const marks = stamped ? { 1: Date.now() } : {};
  return { week: 1, muted: true, log, seals: marks, pairs: marks, cards: {}, tests: {} };
}

test("shared passport shows real sessions, responses and earned stamps", async t => {
  const browser = await chromium.launch({
    executablePath: !existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined,
  });
  t.after(() => browser.close());
  for (const [city, width, height, days, stamped] of [
    ["montevideo", 320, 568, []],
    ["montevideo", 375, 667, []],
    ["montevideo", 390, 844, []],
    ["bologne", 390, 844, [1, 3]],
    ["montevideo", 390, 844, [0, 2, 4]],
    ["montevideo", 390, 844, [0, 1, 2, 3, 4]],
    ["montevideo", 390, 844, [0, 1, 2, 3, 4], true],
    ["bologne", 1440, 900, [0, 1, 2, 3, 4], true],
  ]) {
    await t.test(city + " " + width + "px, " + days.length + " sessions" + (stamped ? ", stamped" : ""), async () => {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      page.setDefaultTimeout(4000);
      try {
        await page.route("**/*", route => {
          const url = new URL(route.request().url());
          if (url.origin !== origin || url.pathname.endsWith(".mp4")) return route.abort();
          const path = asset(url.pathname);
          return existsSync(path) ? route.fulfill({ path }) : route.abort();
        });
        const key = "yopratiqo.public." + city + ".1";
        const saved = progress(city, days, stamped);
        const previousStamps=width===375?["Palacio Salvo","Mercado del Puerto","Teatro Solís"]:[];
        await page.addInitScript(([k, value, stamps]) => {
          localStorage["pratiqo.learning-owner.v1"] ||= "visitor"; if(!/pratiqo_guest=/.test(document.cookie)) document.cookie="pratiqo_guest=planted-visit; path=/"; localStorage["pratiqo.learning-guest.v1"] ||= JSON.stringify({session:/pratiqo_guest=([^;]+)/.exec(document.cookie)[1],at:Date.now(),asked:""});
          localStorage.setItem(k, JSON.stringify(value));
          if(stamps.length)window.semesterHost={
            previousStamps:stamps,
            getItem:key=>localStorage.getItem(key),
            setItem:()=>{throw Error("reading a passport must not save progress")},
            send:()=>{},
          };
        }, [key, saved, previousStamps]);
        await page.goto(origin + "/voyages/" + city + "/index.html");
        await page.locator("yo-departure header button").click();
        const next = [0, 1, 2, 3, 4].find(i => !days.includes(i));
        const activePin = page.locator('.rail [aria-current="step"]');
        if (next === undefined) {
          assert.equal(await activePin.count(), 0);
        } else {
          assert.equal(await activePin.getAttribute("data-act"), "start:" + next);
          assert.equal(await page.locator(".briefing .primary").getAttribute("data-act"), "start:" + next);
          await page.locator(".briefing [data-act=days]").click();
          assert.equal(await page.locator('dialog [aria-current="step"]').getAttribute("data-act"), "start:" + next);
          assert.equal(await page.locator('dialog [data-act^="start:"]:disabled').count(), 4 - days.length);
          await page.locator('dialog [data-act="shut"]').click();
        }
        await page.locator('nav [data-act="passport"]').click();
        await page.evaluate(() => document.fonts.ready);
        const slots = page.locator(".passport-slots li");
        assert.equal(await slots.count(), 5);
        assert.deepEqual(await slots.evaluateAll(items => items.flatMap((el, i) =>
          el.classList.contains("finished") ? [i] : [])), days);
        assert.deepEqual(await page.locator(".passport-stats dd").allTextContents(),
          [2, 1, 1].map(n => String(n * days.length)));
        assert.equal(await page.locator(".passport-award").count(), stamped ? 1 : 0);
        assert.equal(parseInt(await page.locator(".passport-count").innerText(),10),previousStamps.length+Number(!!stamped));
        assert.deepEqual(await page.locator(".previous-stamps li").allTextContents(),previousStamps);
        assert.equal(await page.locator('.passport [data-act="culture"]').count(), days.length === 5 && !stamped ? 1 : 0);
        const scene = page.locator(".passport-stop img.scene");
        const guide = page.locator(".passport-stop img.guide");
        for(const image of [scene, guide]) {
          assert.ok(await image.isVisible());
          assert.ok(await image.evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
        }
        assert.equal(await scene.getAttribute("src"), "../postcards/" + (city === "bologne" ? "bologna" : city) + ".webp");
        assert.equal(await guide.getAttribute("src"), "../postcards/" + (stamped ? "joie" : "carte") + ".webp");
        if (next !== undefined) {
          assert.equal(await page.locator(".passport-stop .primary").getAttribute("data-act"), "start:" + next);
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key), saved);
        if (!days.length) {
          const note = await page.locator(".passport-note").boundingBox();
          const nav = await page.locator("nav").boundingBox();
          assert.ok(note.y < nav.y, "empty souvenir starts above navigation");
          await page.locator('.passport [data-act="duo"]').click();
          assert.ok(await page.locator("dialog[open]").isVisible());
        } else if (days.length === 5 && !stamped) {
          await page.locator('.passport [data-act="culture"]').click();
          assert.ok(await page.locator('[data-act="quiz"]').isVisible());
        } else {
          await page.locator('[data-act="writing:1"]').click();
          assert.match(await page.locator("dialog[open]").innerText(), /Mon souvenir/);
        }
      } finally {
        await page.close();
      }
    });
  }
});
