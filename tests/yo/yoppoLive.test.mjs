import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import send from "next/dist/compiled/send/index.js";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";
import { guestSaveKey, seedGuestVisit } from "./journeyVisitFixture.mjs";

// The moving Yoppo in both courses: when he reacts, and when the still picture must stay.
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = fileURLToPath(new URL("../../public/", import.meta.url));
const week = city => JSON.parse(readFileSync(root + "voyages/" + city + "/week.js", "utf8").trim().slice("window.weekData=".length, -1));
const steps = week("montevideo").sessions.map(day => day.length);
const finished = i => ({ i, notes: {}, text: {}, help: {}, missed: [], done: true });
const saved = (log = {}, seals = {}) => ({ week: 1, muted: false, cards: {}, tests: {}, seals, log });

test("Yoppo reacts on postcards and in practice", async t => {
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!/^\/voyages\/[\w./-]+$/.test(path) && path !== "/companion/travel/departures/player.js") return res.writeHead(404).end();
    send(req, path, { root }).pipe(res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
    (engine === chromium && !existsSync(engine.executablePath()) && existsSync(chrome) ? chrome : undefined);
  const browser = await engine.launch(engine === webkit ? { executablePath } : {
    executablePath,
    // Test machines have no graphics card.
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
  });
  t.after(async () => { await browser.close(); server.close(); });

  async function open(t, { city = "montevideo", db, film = false, init, width = 390, height = 844, ...options } = {}) {
    const page = await browser.newPage({ viewport: { width, height }, locale: "fr-CA", ...options });
    const errors = [], sheets = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (r.url().includes("yoppo-live")) sheets.push(r.url().split("/").pop()); });
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
    page.setDefaultTimeout(15000);
    await seedGuestVisit(page);
    await page.addInitScript(([city, db, film, key]) => {
      if (!film) localStorage.setItem("yo:departure:v1:" + city, "seen");
      if (db && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(db));
      window.moods = [];
      window.noted = 0;
      window.contexts = new Set();
      new MutationObserver(all => all.forEach(m => window.moods.push(m.target.dataset.mood)))
        .observe(document, { subtree: true, attributes: true, attributeFilter: ["data-mood"] });
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        const context = get.call(this, type, ...rest);
        if (context && type.startsWith("webgl")) window.contexts.add(context);
        return context;
      };
    }, [city, db, film, guestSaveKey(city)]);
    if (init) await page.addInitScript(init);
    await page.goto(origin + "/voyages/" + city + "/index.html");
    return {
      page, sheets,
      act: key => page.locator('[data-act="' + key + '"]').first().click(),
      // The next time he takes this mood. Gestures are short: read the record, so that a busy machine misses none.
      mood: name => page.waitForFunction(name => {
        const i = window.moods.indexOf(name, window.noted);
        if (i >= 0) window.noted = i + 1;
        return i >= 0;
      }, name),
      moods: () => page.evaluate(() => window.moods.filter((m, i, all) => m !== all[i - 1])),
    };
  }
  const isStill = async page => {
    assert.equal(await page.locator("canvas").count(), 0);
    const picture = page.locator(".postcard img.guide");
    assert.equal(await picture.evaluate(img => getComputedStyle(img).opacity), "1");
    assert.ok(await picture.evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
  };

  await t.test("greets once, in the place of the still picture", async t => {
    for (const [width, height] of [[390, 844], [320, 568], [1280, 800]]) {
      const { page, act, mood, moods } = await open(t, { width, height });
      await mood("greeting");
      const [still, live, card] = await page.evaluate(() => ["img.guide", "canvas.guide", ".scene"].map(s => {
        const r = document.querySelector(".trip-map .postcard " + s).getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom].map(Math.round);
      }));
      assert.deepEqual(live, still);
      assert.equal(await page.locator(".postcard.live canvas").count(), 1);
      assert.ok(live[1] >= card[1] && live[3] <= card[3] && live[2] <= card[2], "inside the scene");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await page.locator("canvas").getAttribute("aria-hidden"), "true");
      assert.equal(await page.getByRole("img", { name: "Yoppo", exact: true }).count(), 1);
      await mood("idle");
      await act("passport");
      await mood("idle");
      await act("home");
      await mood("idle");
      await page.waitForTimeout(300);
      assert.deepEqual((await moods()).filter(m => m !== "idle"), ["greeting"]);
      assert.equal(await page.evaluate(() => window.contexts.size), 1);
    }
  });

  await t.test("waits for the departure film to close", async t => {
    const { page, mood, moods } = await open(t, { film: true });
    await page.waitForSelector(".postcard.live");
    await page.waitForTimeout(500);
    assert.ok(!(await moods()).includes("greeting"));
    await page.locator("yo-departure header button").click();
    await mood("greeting");
  });

  await t.test("speaks the phrase of the day and stops with it", async t => {
    const { page, mood } = await open(t);
    await mood("greeting");
    await page.locator(".field-note > summary").click();
    await page.locator(".field-note .round").click();
    await mood("speaking");
    const guide = await page.locator(".postcard canvas").boundingBox();
    assert.ok(guide && guide.y + guide.height / 2 > 0, "Yoppo must stay in view during daily listening");
    await mood("idle");
  });

  await t.test("daily playback keeps the player and speaker together after browser scroll", async t => {
    for (const city of ["bologne","montevideo"]) {
      const {page}=await open(t,{city,reducedMotion:"reduce"});
      await page.locator(".field-note > summary").click();
      await page.waitForFunction(()=>document.querySelector(".field-note .voice")?.offsetHeight);
      // Reproduce the scroll offset when a mobile browser centres the button.
      const result=await page.evaluate(()=>{
        const guide=document.querySelector(".trip-map img.guide");
        const play=document.querySelector(".field-note .round");
        const midpoint=()=>guide.getBoundingClientRect().top+guide.getBoundingClientRect().height/2;
        window.scrollBy(0,Math.ceil(midpoint()+12));
        const before=midpoint();
        play.click();
        return {before,after:midpoint(),player:play.getBoundingClientRect().bottom,
          nav:document.querySelector("#app > nav").getBoundingClientRect().top};
      });
      assert.ok(result.before<0 && result.after>0 && result.player<result.nav,JSON.stringify(result));
    }
  });

  const choice = (page, name) => page.locator(".options").getByText(name, { exact: true }).click();
  await t.test("listens, thinks, then answers without holding the lesson back", async t => {
    const { page, act, mood } = await open(t);
    await page.waitForSelector(".postcard.live");
    await act("start:0");
    await act("leo-start");
    await mood("listening");
    await mood("thinking");
    await choice(page, "Luz");
    await mood("retry");
    await mood("idle");
    await page.locator("main .voice .round").click();
    await mood("listening");
    await mood("thinking");
    await choice(page, "Ana");
    await mood("encourage");
    // The lesson also moves on by itself, so the button may already be gone.
    await page.evaluate(() => document.querySelector('[data-act="next"]')?.click());
    assert.equal(await page.locator(".postcard").count(), 0);
    assert.match(await page.locator("header.focus").innerText(), /2 \/ 5/);
    await act("exit");
    await mood("idle");
    assert.equal(await page.evaluate(() => window.contexts.size), 1);
  });

  await t.test("thinks at once without sound, rests when nobody answers, and never thinks after the answer", async t => {
    const { page, act, mood, moods } = await open(t, { db: { ...saved(), muted: true }, init: () => {
      // Lets the test say "half a minute has passed".
      const frame = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
      window.ahead = 0;
      window.requestAnimationFrame = draw => frame(time => draw(time + window.ahead));
      performance.now = () => now() + window.ahead;
    } });
    await page.waitForSelector(".postcard.live");
    await act("start:0");
    await act("leo-start");
    await mood("thinking");
    assert.ok(!(await moods()).includes("listening"));
    await page.evaluate(() => { window.ahead = 31000; });
    await mood("idle");
    await choice(page, "Ana");
    await mood("encourage");
    await act("stay");
    await mood("idle");
    await page.locator("main .voice .round").click();
    await mood("listening");
    await mood("idle");
    assert.equal((await moods()).filter(m => m === "thinking").length, 1);
  });

  await t.test("is proud when a session has just been finished, and only then", async t => {
    const { page, act, mood, moods } = await open(t, { db: saved({ "1-0": { ...finished(steps[0]), done: false } }) });
    await mood("greeting");
    await mood("idle");
    await act("start:0");
    await act("home");
    await mood("proud");
    await mood("idle");
    await act("passport");
    await act("home");
    await page.waitForTimeout(300);
    assert.deepEqual((await moods()).filter(m => m !== "idle"), ["greeting", "proud"]);
  });

  await t.test("keeps his joyful picture once the stamp is won", async t => {
    const log = Object.fromEntries(steps.map((n, j) => ["1-" + j, finished(n)]));
    const { page, sheets } = await open(t, { db: saved(log, { 1: Date.now() }) });
    const picture = page.locator(".trip-map img.guide");
    assert.equal(await picture.getAttribute("src"), "../postcards/joie.webp");
    assert.equal(await picture.evaluate(img => img.getAnimations().length), 1);
    await page.waitForTimeout(300);
    await isStill(page);
    assert.deepEqual(sheets, ["yoppo-live.js"]);
  });

  await t.test("comes back after the browser drops its graphics context", async t => {
    const { page, mood } = await open(t);
    await mood("greeting");
    await page.evaluate(() => {
      window.lost = [...window.contexts][0].getExtension("WEBGL_lose_context");
      window.lost.loseContext();
    });
    await page.waitForFunction(() => !document.querySelector("canvas"));
    await isStill(page);
    await page.evaluate(() => window.lost.restoreContext());
    await mood("idle");
  });

  for (const [name, options, requested] of [
    ["reduced motion", { reducedMotion: "reduce" }, ["yoppo-live.js"]],
    ["data saving", { init: () => Object.defineProperty(Navigator.prototype, "connection", { value: { saveData: true } }) }, ["yoppo-live.js"]],
    ["no WebGL", { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } }, ["yoppo-live.js", "yoppo-live.webp"]],
    ["Bologna with reduced motion", { city: "bologne", reducedMotion: "reduce" }, ["yoppo-live.js"]],
  ]) await t.test("the still picture stays: " + name, async t => {
    const { page, act, sheets } = await open(t, options);
    await page.waitForTimeout(500);
    await isStill(page);
    await act("passport");
    await act("home");
    await page.waitForTimeout(200);
    await isStill(page);
    assert.deepEqual(sheets, requested);
  });

  for (const city of ["bologne", "montevideo"]) {
    await t.test(city+" reuses one canvas through a quiz, feedback and recall", async t => {
      const { page, act, mood } = await open(t, { city, width: 320, height: 660 });
      await mood("greeting");
      await act("vocabulary");
      await act("practice:quick");
      await mood("thinking");
      const headers = page.locator(".practice-guide.live canvas");
      assert.equal(await headers.count(), 1);
      await act("practice:pick0");
      const correct = await page.locator(".practice .k").innerText();
      await mood(/bien joué/i.test(correct) ? "encourage" : "retry");
      await act("practice:back");
      await act("practice:topics");
      await act("practice:theme0");
      await act("practice:set0");
      for (let i=0; i<5; i++) {
        await act("practice:reveal");
        await act("practice:rate2");
      }
      await mood("proud");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await act("home");
      await page.waitForSelector(".trip-map .postcard.live canvas");
      assert.equal(await page.evaluate(() => window.contexts.size), 1);
    });
    await t.test(city+" practice stays usable without motion", async t => {
      const { page, act, sheets } = await open(t, { city, reducedMotion: "reduce" });
      await act("vocabulary");
      await act("practice:scene");
      await act("practice:model");
      await page.locator(".practice-guide img").evaluate(img => img.decode());
      assert.equal(await page.locator("canvas").count(), 0);
      assert.deepEqual(sheets, ["yoppo-live.js"]);
      await act("practice:next");
    });
  }

  await t.test("the still picture stays when the sheet cannot load", async t => {
    const { page, act } = await open(t, { init: () => {
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () {
        return this.src.includes("yoppo-live") ? Promise.reject(Error("offline")) : decode.call(this);
      };
    } });
    await page.waitForTimeout(400);
    await isStill(page);
    await act("start:0");
    await act("leo-start");
    await page.waitForTimeout(300);
    await isStill(page);
  });
});
