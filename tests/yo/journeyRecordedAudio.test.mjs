import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const { clips } = JSON.parse(readFileSync("assets/yo-recordings/manifest.json", "utf8"));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const languages = ["ko", "en", "fr", "es", "es-do", "de", "pt", "ja", "zh", "it"];

// Each new MP3 must decode in the browser. Exercise the playback clock
// at both rates. For large sets check the first half-second after a full decode.
test("Recorded speech on mobile", async t => {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const sources = new Set(clips.map(c => c.path));
  assert.equal(sources.size, clips.length);
  assert.deepEqual(new Set(clips.map(c => c.language)), new Set(languages));
  for (const language of languages) {
    await t.test(language, async t => {
      const items = clips.filter(c => c.language === language).sort((a,b) => a.seconds - b.seconds);
      const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
      t.after(() => page.close());
      await page.route("**/*", r => {
        const { origin, pathname } = new URL(r.request().url());
        if (origin !== "https://speech.test") return r.abort();
        if (pathname === "/") return r.fulfill({ contentType:"text/html", body:'<meta name="viewport" content="width=device-width"><button>Play</button>' });
        return sources.has(pathname) ? r.fulfill({ contentType: "audio/mpeg", path: "public" + pathname }) : r.abort();
      });
      await page.goto("https://speech.test/");
      const failed = await page.evaluate(async clips => {
        const ctx = new AudioContext();
        const errors = [];
        window.clips = new Map();
        let index = 0;
        async function worker() {
          while (index < clips.length) {
            const {path, seconds} = clips[index++];
            try {
              const res = await fetch(path);
              const source = await res.blob();
              // A Playwright route does not emulate HTTP range requests. Give the
              // engine the exact bytes through a seekable, page-local object URL.
              window.clips.set(path, URL.createObjectURL(source));
              const buffer = await ctx.decodeAudioData(await source.arrayBuffer());
              if (Math.abs(buffer.duration - seconds) > 0.22 ||
                  !buffer.getChannelData(0).some(x => Math.abs(x) > 0.015)) errors.push([path, buffer.duration, seconds]);
            } catch (error) { errors.push([path, String(error)]); }
          }
        }
        await Promise.all([worker(), worker(), worker()]);
        await ctx.close();
        return errors;
      }, items);
      assert.deepEqual(failed, []);
      const complete = language === "ko" || items.length <= 12 || process.env.YO_AUDIO_FULL === "1";
      for (const speed of [1, language === "zh" ? 0.8 : 0.78]) {
        for (let start = 0; start < items.length; start += 10) {
          await page.evaluate(({ batch, speed, complete }) => {
            window.results = null;
            document.querySelector("button").onclick = () => {
              window.results = Promise.all(batch.map(({path, seconds}) => new Promise(resolve => {
                const a = new Audio(window.clips.get(path));
                const done = msg => {
                  clearTimeout(timer);
                  a.onended = a.onerror = a.ontimeupdate = null;
                  a.pause();
                  a.removeAttribute("src");
                  a.load();
                  resolve(msg ? [path, speed, msg] : null);
                };
                const timer = setTimeout(() => done("timeout"), (seconds / speed + 12) * 1000);
                let advanced = false;
                const playbackRate = speed !== 1 && path.startsWith("/voyages/") ? 0.75 : speed;
                a.playbackRate = playbackRate;
                a.ontimeupdate = () => {
                  if (!advanced && a.currentTime > 0.1 && Math.abs(a.playbackRate - playbackRate) < 0.01) {
                    advanced = true;
                  }
                  if (!complete && advanced && a.currentTime >= 0.5) done("");
                };
                a.onended = () => done(advanced && a.currentTime >= seconds - 0.25 ? "" : "clock stopped early");
                a.onerror = () => done(a.error?.message || "media error");
                a.play().catch(e => done(String(e)));
              })));
            };
          }, { batch: items.slice(start,start+10), speed, complete });
          await page.getByRole("button").tap();
          const result = await page.evaluate(() => window.results);
          assert.deepEqual(result.filter(Boolean), []);
        }
      }
      t.diagnostic(items.length + " decoded, " + items.length + " played at both speeds");
    });
  }
});
