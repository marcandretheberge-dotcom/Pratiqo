import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import send from "next/dist/compiled/send/index.js";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";
import { advancePracticeClock, guestSaveKey, seedGuestVisit } from "./journeyVisitFixture.mjs";

const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = fileURLToPath(new URL("../../public/", import.meta.url));

test("first exchanges in both journeys", async t => {
  // WebKit fetches audio outside Playwright's route interceptor. Support real byte ranges.
  let unavailableTrack;
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === unavailableTrack) {
      res.writeHead(503, { "Cache-Control": "no-store" }).end();
      return;
    }
    if (!/^\/voyages\/[\w./-]+$/.test(path) && path !== "/companion/travel/departures/player.js") {
      res.writeHead(404).end();
      return;
    }
    send(req, path, { root }).pipe(res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await engine.launch({
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
      (engine === chromium && !existsSync(engine.executablePath()) && existsSync(chrome) ? chrome : undefined),
  });
  t.after(() => browser.close());
  for (const city of ["montevideo", "bologne"]) {
    const es = city === "montevideo";
    const key = guestSaveKey(city);
    const url = origin + "/voyages/" + city + "/index.html";
    async function open(t, start, width = 390) {
      const errors = [];
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 667 }, hasTouch: true, isMobile: true,
        locale: "fr-CA", colorScheme: "dark", reducedMotion: "reduce",
      });
      t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
      page.setDefaultTimeout(5000);
      page.on("pageerror", e => errors.push(e.message));
      await seedGuestVisit(page);
      await page.addInitScript(([key, i]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
          week: 1, muted: true, cards: {}, tests: {}, seals: {},
          log: { "1-0": { i, notes: {}, text: {}, help: {}, missed: [], done: false } },
        }));
      }, [key, start]);
      const act = k => page.locator('[data-act="' + k + '"]').click();
      const tile = word => page.locator(".bank").getByRole("button", { name: word, exact: true, disabled: false }).first().click();
      const enter = async () => {
        await page.goto(url);
        const skip = page.locator("yo-departure header button");
        if (await skip.isVisible()) await skip.click();
        await page.locator('.primary[data-act="start:0"]').click();
      };
      await enter();
      return { page, act, tile, enter };
    }

    await t.test(city + " touch practice, dialogue audio and delayed answers survive reload", async t => {
      const { page, act } = await open(t, 0, es ? 320 : 390);
      await act("exit");
      const original = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const step = async name => {
        await act("practice:" + name);
        assert.equal(await page.locator("textarea,input").count(), 0);
        const overflow = await page.evaluate(() => {
          const width = document.documentElement.scrollWidth;
          const controls = Array.from(document.querySelectorAll(".practice button"))
            .filter(button => button.getBoundingClientRect().right > innerWidth + 1);
          return width <= innerWidth + 1 && !controls.length ? null :
            { width, viewport:innerWidth, controls:controls.map(b => b.dataset.act) };
        });
        assert.deepEqual(overflow,null,city+" / "+name+" "+JSON.stringify(overflow));
      };
      await act("vocabulary");
      await step("quick");
      await step("pick0");
      await step("next");
      await step("back");
      await step("scene");
      for (const [selector,rate] of [[".round",1],[".slow",.75]]) {
        await page.locator(".practice " + selector).tap();
        await page.waitForFunction(speed => {
          const audio = document.querySelector("audio");
          return audio.currentTime > 0 && audio.playbackRate === speed;
        },rate);
      }
      for (let i=0; i<3; i++) {
        await step("model");
        await step("next");
      }
      await step("again");
      for (let i=0; i<3; i++) await step("next");
      await step("return");
      await step("topics");
      await step("theme0");
      await step("set0");
      for (let i=0; i<6; i++) {
        assert.equal(await page.locator(".practice .voice").count(),0);
        await step("reveal");
        await step(i ? "rate2" : "rate0");
      }
      await step("done");
      await step("back");
      await step("back");
      await step("challenge");
      await step("start");
      for (let i=0; i<6; i++) {
        await step("pick0");
        await step("next");
      }
      assert.equal(await page.locator('[data-act="practice:start"]').count(),0);
      const start = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).practice.rounds[0].at, key);
      const day = 86400000;
      await advancePracticeClock(page, start + 7*day);
      await page.reload();
      await act("book");
      await act("vocabulary");
      await step("challenge");
      await step("start");
      await page.locator(".practice .choice").getByText(es ? "Soy de México." : "Come stai?", {exact:true}).click();
      await page.reload();
      await act("vocabulary");
      await step("challenge");
      await step("start");
      assert.match(await page.locator(".practice h1").innerText(),es ? /orthographe/ : /bracelet/);
      await page.locator(".practice .choice").getByText(es ? "¿Cómo se escribe?" : "Si chiama Anna.", {exact:true}).click();
      await step("next");
      assert.equal(await page.locator(".practice-results dd").nth(1).innerText(),"1 / 2");
      const {practice,...untouched} = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      assert.deepEqual(practice.sets,[0]);
      assert.deepEqual(practice.rounds[1].answers,[false,true]);
      assert.deepEqual(untouched,original);
    });

    await t.test(city + " postcard, audio and passport resume the same activity", async t => {
      const { page, act } = await open(t, 0, 320);
      await page.setViewportSize({ width: 320, height: 568 });
      if (es) await act("leo-start");
      await page.locator(".options").getByText(es ? "Ana" : "Nina", { exact: true }).click();
      await act("next");
      const question = await page.locator(".stage .q").innerText();
      await act("exit");
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const cta = page.locator(".briefing .primary");
      assert.match(await cta.innerText(), /Reprendre · activité 2 sur /);
      const position = await cta.boundingBox();
      assert.ok(position.y + position.height <= (await page.locator("nav").boundingBox()).y);
      assert.ok(await page.locator(".trip-map .postcard").isVisible());
      assert.ok(await page.evaluate(() => ["Newsreader", "Caveat"].every(name =>
        Array.from(document.fonts).some(f => f.family === name && f.status === "loaded"))));
      const before = await page.evaluate(k => localStorage.getItem(k), key);
      await page.locator(".field-note > summary").click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      await page.locator(".field-note .round").tap();
      await page.waitForFunction(() => document.querySelector("audio").currentTime > 0);
      await page.locator(".field-note .slow").tap();
      await page.waitForFunction(() => {
        const audio = document.querySelector("audio");
        return audio.currentTime > 0 && audio.playbackRate === 0.75;
      });
      await page.locator(".field-note details summary").click();
      assert.equal(await page.locator(".field-note [lang]").innerText(), es ? "Hola, buen día." : "Sotto i portici.");
      await page.waitForFunction(() => document.querySelector(".field-note details").getBoundingClientRect().bottom <=
        document.querySelector("nav").getBoundingClientRect().top);
      await act("passport");
      assert.equal(await page.evaluate(k => localStorage.getItem(k), key), before);
      await page.locator(".passport-stop .primary").click();
      assert.equal(await page.locator(".stage .q").innerText(), question);
    });

    await t.test(city + " clears the daily listening warning when the same track plays again", async t => {
      const { page, act } = await open(t, 0);
      await act("exit");
      const before = await page.evaluate(k => localStorage.getItem(k), key);
      await page.locator(".field-note > summary").tap();
      unavailableTrack = await page.locator(".field-note .voice").evaluate(el =>
        new URL(window.weekData.tracks[el.dataset.track], location.href).pathname);
      try {
        await page.locator(".field-note .round").tap();
        await page.locator(".field-note #audioHint").filter({ hasText: "Lecture interrompue" }).waitFor();
      } finally {
        unavailableTrack = undefined;
      }
      await page.locator(".field-note .slow").tap();
      await page.waitForFunction(() => document.querySelector("audio").currentTime > 0 &&
        document.querySelector(".field-note #audioHint").textContent === "");
      assert.equal(await page.evaluate(k => localStorage.getItem(k), key), before);
    });

    await t.test(city + " days 2 to 5 can start with slow audio and reveal the translation", async t => {
      const { page } = await open(t, 0);
      const phrases = es ? ["el tambor", "¿Y vos, dónde vivís?", "En la esquina", "la puerta"]
        : ["Come stai?", "Arrivederci!", "Due torri.", "Chi ha i biglietti?"];
      for (const [previous, phrase] of phrases.entries()) {
        await page.evaluate(([k, i]) => {
          const saved = JSON.parse(localStorage.getItem(k));
          saved.log["1-" + i] = {
            i: window.weekData.sessions[i].length, notes: {}, text: {}, help: {}, missed: [], done: true,
          };
          localStorage.setItem(k, JSON.stringify(saved));
        }, [key, previous]);
        await page.reload();
        await page.evaluate(() => document.fonts.ready);
        await page.locator(".field-note > summary").tap();
        await page.locator(".field-note .slow").tap();
        await page.waitForFunction(text => {
          const audio = document.querySelector("audio");
          return audio.getAttribute("src") === window.weekData.tracks[window.weekData.audio[text]] &&
            audio.playbackRate === 0.75 && audio.currentTime > 0.35;
        }, phrase);
        await page.locator(".field-note details summary").tap();
        assert.equal(await page.locator(".field-note [lang]").innerText(), phrase);
        await page.waitForFunction(() => document.querySelector(".field-note details").getBoundingClientRect().bottom <=
          document.querySelector("nav").getBoundingClientRect().top);
      }
    });

    await t.test(city + " can resume an unfinished challenge but cannot earn a stamp by opening it", async t => {
      const { page, act } = await open(t, 0);
      await page.evaluate(k => {
        const saved = JSON.parse(localStorage.getItem(k));
        for (const [index, steps] of window.weekData.sessions.entries()) {
          saved.log["1-" + index] = { i: steps.length, notes: {}, text: {}, help: {}, missed: [], done: true };
        }
        saved.tests[1] = { i: 2, errors: [0] };
        localStorage.setItem(k, JSON.stringify(saved));
      }, key);
      await page.reload();
      assert.match(await page.locator(".briefing .primary").innerText(), /question 3 sur 6/);
      await page.locator("nav [data-act=passport]").click();
      assert.equal(await page.locator(".passport-award").count(), 0);
      await act("quiz");
      const question = await page.evaluate(() => window.weekData.weeks[0].quiz[2][1]);
      assert.equal((await page.locator(".stage .q").innerText()).replaceAll("\u00a0", " "), question);
      assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).seals, key), {});
    });

    if (es) await t.test("Leo learns words first, answers one question at a time and resumes at the right exchange", async t => {
      const { page, tile, act, enter } = await open(t, 0, 320);
      const text = () => page.locator("main").innerText();
      const row = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).log["1-0"], key);
      assert.match(await text(), /Tu joues Leo/);
      assert.match(await text(), /Tu viens du Mexique/);
      assert.match(await text(), /Je m’appelle/);
      assert.match(await text(), /Je viens de/);
      assert.match(await text(), /la porte/);
      assert.equal(await page.locator(".options, .bank, textarea").count(), 0);
      assert.equal(await page.locator("audio").getAttribute("src"), null);
      const track = async phrase => {
        const expected = await page.evaluate(q => window.weekData.audio[q], phrase);
        assert.equal(await page.locator("main .voice").getAttribute("data-track"), String(expected));
      };
      await act("leo-start");
      await track("Me llamo Ana. Soy de Canadá.");
      await page.locator(".options").getByText("Ana", { exact: true }).click();
      await act("next");
      await track("Hola, buen día.");
      for (const word of ["Hola,", "buen", "día."]) await tile(word);
      await act("next");
      await act("exit");
      assert.match(await page.locator(".briefing .primary").innerText(), /activité 3 sur 5/);
      await enter();
      await track("¿Y vos, cómo te llamás?");
      assert.match(await text(), /Tu joues Leo/);
      assert.doesNotMatch(await page.locator(".bank").innerText(), /Canadá|México|puerta/);
      for (const word of ["Me", "llamo", "Leo."]) await tile(word);
      assert.ok(await page.locator("footer.good").isVisible());
      await act("next");
      assert.match(await text(), /¿De dónde sos/);
      assert.equal(await page.locator("main .voice").count(), 0);
      for (const word of ["Soy", "de", "México."]) await tile(word);
      await act("next");
      await track("Estoy en la puerta del Palacio Salvo.");
      assert.doesNotMatch(await page.locator(".bank").innerText(), /Leo|llamo/);
      for (const word of ["la", "puerta"]) await tile(word);
      await act("check");
      await act("next");
      const state = await row();
      assert.equal(state.i, 11);
      assert.equal(state.done, true);
      assert.deepEqual(state.notes, {});
      assert.deepEqual(state.missed, []);
      assert.deepEqual(Object.keys(state.evidence), ["1", "6", "7", "8"]);
      const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      assert.equal(saved.cards["la puerta"].fr, "la porte");
      assert.equal(saved.reminders?.["1-0-8"], undefined);
      assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).seals, key), {});
    });

    if (es) await t.test("a missed door exercise replays the word and never schedules the old two-part prompt", async t => {
      const { page, act, tile } = await open(t, 8);
      await act("hint");
      await tile("la");
      await tile("puerta");
      await act("check");
      await act("next");
      const answer = page.locator(".recap-item strong");
      assert.equal(await answer.innerText(), "la puerta");
      const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      assert.equal(saved.cards["la puerta"].box, 0);
      assert.equal(saved.reminders?.["1-0-8"], undefined);
      await page.reload();
      await act("book");
      await act("recap:0");
      assert.equal(await answer.innerText(), "la puerta");
    });

    if (es) await t.test("an imported position lets Leo resume the extended route without losing the draft", async t => {
      const { page, act } = await open(t, 8);
      await act("exit");
      await page.evaluate(k => {
        const saved = JSON.parse(localStorage.getItem(k));
        const row = saved.log["1-0"];
        delete row.extended;
        row.text[8] = "Estoy en la puerta.";
        localStorage.setItem(k, JSON.stringify(saved));
      }, key);
      await page.reload();
      await act("resume-extended:0");
      assert.match(await page.locator(".meter small").innerText(), /9 \/ 11/);
      assert.equal(await page.locator("textarea").inputValue(), "Estoy en la puerta.");
      await act("check");
      await act("next");
      assert.match(await page.locator(".meter small").innerText(), /10 \/ 11/);
    });

    await t.test(city + " can finish with taps, including the two messages", async t => {
      const { page, tile, act } = await open(t, 0);
      if (es) await act("leo-extended");
      const steps = await page.evaluate(() => window.weekData.sessions[0].map(s => s.vocabularyTask || s));
      for (const step of steps) {
        assert.equal(await page.locator(".stage .q").innerText().then(x => x.replaceAll("\u00a0", " ")), step.q);
        assert.equal(await page.locator("textarea:visible").count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (step.kind === "pick") {
          await page.locator(".options").getByText(step.identify ? "Piste 2" : step.keys[0], { exact: true }).click();
        } else if (step.kind === "spot") {
          await act("spot:" + step.keys[0]);
        } else {
          const words = step.kind === "note" ? (es
            ? step.previous ? ["Estoy en", "la Plaza Independencia,", "en la puerta", "del Palacio Salvo."] : ["¡Hola!", "Me llamo", "Leo.", "Soy de", "México."]
            : step.previous ? ["Ciao!", "Come", "ti", "chiami?"] : ["Ciao Nina!", "Mi chiamo", "Lina.", "Sono", "sotto i portici."])
            : step.words && step.voice === "Come ti chiami?" ? ["Mi", "chiamo", "Alex.", "Sono", "sotto", "i portici."]
            : step.words && es ? ["la", "puerta"]
            : step.keys[0].split(" ");
          for (const word of words) await tile(word);
          if (step.words) await act("check");
        }
        await act(step.kind === "note" ? "accept" : "next");
      }
      const record = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).log["1-0"], key);
      assert.ok(record.done);
      assert.equal(Object.keys(record.notes).length, 2);
      assert.deepEqual([...new Set(Object.values(record.evidence))], ["guidé"]);
    });

    await t.test(city + " question, undo, keyboard, saved draft and hint", async t => {
      const { page, tile, act, enter } = await open(t, es ? 8 : 6, 320);
      const q = es ? "Estoy en la puerta del Palacio Salvo." : "Come ti chiami?";
      const track = await page.evaluate(q => window.weekData.audio[q], q);
      assert.ok(Number.isInteger(track));
      await act("play:" + track);
      await page.waitForFunction(() => document.querySelector("audio").currentTime > 0);
      await act("slow:" + track);
      await page.waitForFunction(() => {
        const a = document.querySelector("audio");
        return a.playbackRate < 1 && a.currentTime > 0;
      });
      const first = es ? "la" : "Mi";
      await tile(first);
      await act("undo");
      assert.equal(await page.locator(".answer span").innerText(), "");
      await tile(first);
      await act("input-mode");
      const field = page.locator("textarea");
      const text = es ? "Me llamo Leo. Estoy en la puerta." : "Mi chiamo Alex. Sono sotto i portici.";
      await field.fill(text);
      const style = await field.evaluate(el => {
        const css = getComputedStyle(el);
        return [css.color, css.backgroundColor, css.webkitTextFillColor, css.aspectRatio, el.offsetHeight];
      });
      assert.deepEqual(style.slice(0,4), ["rgb(59, 42, 46)", "rgb(255, 251, 242)", "rgb(59, 42, 46)", "auto"]);
      assert.ok(style[4] >= 48 && style[4] <= 136);
      await act("input-mode");
      assert.equal(await page.locator(".answer span").innerText(), first);
      await act("input-mode");
      assert.equal(await field.inputValue(), text);
      await enter();
      assert.equal(await field.inputValue(), text);
      await act("hint");
      await act("check");
      assert.ok(await page.locator("footer.good").isVisible());
      assert.equal(await field.evaluate(el => getComputedStyle(el).opacity), "1");
    });
  }
});
