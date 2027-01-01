import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import send from "next/dist/compiled/send/index.js";
import { chromium, webkit } from "playwright";

const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || (engine === chromium
  ? process.env.YO_CHROME || (!existsSync(engine.executablePath()) && existsSync(chrome) ? chrome : undefined)
  : undefined);
const root = fileURLToPath(new URL("../../public/", import.meta.url));
const draft = "BROUILLON-PRIVÉ-À-NE-PAS-AFFICHER";

test("end-of-session recap on a phone", async t => {
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!/^\/voyages\/[\w./-]+$/.test(path) && path !== "/companion/travel/departures/player.js") return res.writeHead(404).end();
    send(req, path, { root }).pipe(res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const browser = await engine.launch({ executablePath });
  t.after(() => browser.close());
  for (const city of ["bologne", "montevideo"]) {
    const src = readFileSync(root + "voyages/" + city + "/week.js", "utf8");
    const day = JSON.parse(src.trim().slice("window.weekData=".length, -1)).sessions[0];
    const answers = day.slice(0, 2).map(s => s.keys[0]);
    const key = "yopratiqo.public." + city + ".1";
    const url = "http://127.0.0.1:" + server.address().port + "/voyages/" + city + "/index.html";
    for (const width of [320, 390]) await t.test(city + " at " + width, async t => {
      const errors = [];
      const page = await browser.newPage({
        viewport: { width, height: width === 320 ? 568 : 844 }, isMobile: true,
        hasTouch: true, locale: "fr-CA", reducedMotion: "reduce",
      });
      page.on("pageerror", e => errors.push(e.message));
      t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
      page.setDefaultTimeout(8000);
      const notes = { [day.length - 1]: draft };
      const state = {
        week: 1, muted: true, cards: { [answers[1]]: { box: 1, fr: "Exemple", due: 2000000000000 } },
        tests: {}, seals: {}, practice: { v: 1, sets: [0], rounds: [] },
        log: { "1-0": { i: day.length, done: true, notes, text: { 1: draft, ...notes }, missed: [0], help: { 0: true, 1: true } } },
      };
      await page.addInitScript(([city, key, value]) => {
        localStorage.setItem("yo:departure:v1:" + city, "seen");
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
      }, [city, key, state]);
      const act = name => page.locator('button[data-act="' + name + '"]').first().tap();
      const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const recap = page.locator("main.recap");
      const check = async () => {
        await recap.waitFor();
        assert.equal(await page.locator("textarea,input").count(), 0);
        assert.ok(!(await recap.textContent()).includes(draft));
        assert.ok(await recap.evaluate(el => document.documentElement.scrollWidth <= innerWidth + 1 &&
          [...el.querySelectorAll("button")].every(b => b.getBoundingClientRect().right <= innerWidth + 1)));
        assert.deepEqual(await saved(), state);
      };
      await page.goto(url);
      await act("book");
      await act("recap:0");
      await check();
      for (const answer of answers) assert.ok((await recap.innerText()).includes(answer));
      await act("recap-play");
      await check();
      const choices = page.locator('button[data-act^="recap-pick:"]');
      const labels = (await choices.allInnerTexts()).map(s => s.trim());
      assert.equal(new Set(labels).size, 3);
      const correct = labels.filter(s => answers.includes(s));
      assert.equal(correct.length, 1);
      await choices.nth(labels.findIndex(s => s !== correct[0])).tap();
      await check();
      assert.ok((await recap.innerText()).includes(correct[0]));
      await act("recap-next");
      await check();
      await act("home");
      await page.locator(".trip-map").waitFor();
      assert.deepEqual(await saved(), state);

      // A later session can review a missed prompt with taps only. Check both
      // the private state boundary and the actual model, not just the button.
      const due=Date.now()-1;
      await page.evaluate(([k,db,when])=>localStorage.setItem(k, JSON.stringify({
        ...db, reminders:{"1-0-0":{box:0,due:when}}
      })), [key,state,due]);
      await page.reload();
      await act("review");
      assert.equal(await page.locator("textarea,input").count(),0);
      assert.ok(!(await recap.innerText()).includes(answers[0]));
      await act("due-show");
      assert.ok((await recap.innerText()).includes(answers[0]));
      assert.ok(!(await recap.innerText()).includes(draft));
      assert.ok(await recap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const start=await page.evaluate(()=>Date.now());
      await act("due-easy");
      const {reminders,...unchanged}=await saved();
      assert.deepEqual(unchanged,state);
      assert.equal(reminders["1-0-0"].box,1);
      assert.ok(reminders["1-0-0"].due>=start+3*86400000);
      await act("due-next");
      await act("book");
      assert.equal(await page.locator('button[data-act="review"]').count(),0);
      assert.ok((await page.locator('main').innerText()).includes("Prochaine révision"));

      // A completed day without errors or hints has no catch-up exercise.
      Object.assign(state.log["1-0"], { missed: [], help: {} });
      await page.evaluate(([k, db]) => localStorage.setItem(k, JSON.stringify(db)), [key, state]);
      await page.reload();
      await act("book");
      await page.locator('button[data-act="days"]').first().waitFor();
      assert.equal(await page.locator('[data-act="recap:0"]').count(), 0);
      assert.deepEqual(await saved(), state);
    });
  }
});
