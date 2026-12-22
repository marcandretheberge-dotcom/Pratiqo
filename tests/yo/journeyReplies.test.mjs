import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import send from "next/dist/compiled/send/index.js";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";

const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = fileURLToPath(new URL("../../public/", import.meta.url));

test("first exchanges in both journeys", async t => {
  // WebKit fetches audio outside Playwright's route interceptor. Support real byte ranges.
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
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
    executablePath: engine === chromium && !existsSync(engine.executablePath()) && existsSync(chrome) ? chrome : undefined,
  });
  t.after(() => browser.close());
  for (const city of ["montevideo", "bologne"]) {
    const es = city === "montevideo";
    const key = "yopratiqo.public." + city + ".1";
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

    await t.test(city + " can finish with taps, including the two messages", async t => {
      const { page, tile, act } = await open(t, 0);
      const steps = await page.evaluate(() => window.weekData.sessions[0]);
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
            ? step.previous ? ["Estoy en", "la Plaza Independencia,", "en la puerta", "del Palacio Salvo."] : ["¡Hola!", "Me llamo", "Sol.", "Soy de", "Canadá."]
            : step.previous ? ["Ciao!", "Come", "ti", "chiami?"] : ["Ciao Nina!", "Mi chiamo", "Lina.", "Sono", "sotto i portici."])
            : step.words && step.voice === "Come ti chiami?" ? ["Mi", "chiamo", "Alex.", "Sono", "sotto", "i portici."]
            : step.words && es ? ["Me", "llamo", "Leo.", "Estoy", "en", "la puerta."]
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
      const q = es ? "¿Y vos, cómo te llamás?" : "Come ti chiami?";
      const track = await page.evaluate(q => window.weekData.audio[q], q);
      assert.ok(Number.isInteger(track));
      await act("play:" + track);
      await page.waitForFunction(() => document.querySelector("audio").currentTime > 0);
      await act("slow:" + track);
      await page.waitForFunction(() => {
        const a = document.querySelector("audio");
        return a.playbackRate < 1 && a.currentTime > 0;
      });
      const first = es ? "Me" : "Mi";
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
      assert.deepEqual(style.slice(0,4), ["rgb(22, 59, 53)", "rgb(255, 255, 255)", "rgb(22, 59, 53)", "auto"]);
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
