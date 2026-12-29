import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const { clips: catalog } = JSON.parse(readFileSync("assets/yo-recordings/manifest.json", "utf8"));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const subset = process.env.YO_AUDIO_SET ?? "all";
assert.ok(["all", "lessons", "practice"].includes(subset));
const isPractice = path => path.startsWith("/audio/yo/practice/");
const clips = catalog.filter(c => subset === "all" || isPractice(c.path) === (subset === "practice"));
const languages = ["ko", "en", "fr", "es", "es-do", "de", "pt", "ja", "zh", "it"]
  .filter(language => subset !== "practice" || language !== "es-do");

// Each new MP3 must decode in the browser. Exercise the playback clock
// at both rates. Practice always plays to the end, including longer replies.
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
        let index = 0;
        async function worker() {
          while (index < clips.length) {
            const {path, seconds} = clips[index++];
            try {
              const res = await fetch(path);
              const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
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
      const complete = language === "ko" || items.filter(item => !isPractice(item.path)).length <= 12 ||
        process.env.YO_AUDIO_FULL === "1";
      const batchSize = subset === "practice" ? 8 : 10;
      for (const slow of [false, true]) {
        for (let start = 0; start < items.length; start += batchSize) {
          // Use the player's rate. Mandarin direct practice uses IntroAudio
          // whereas Mandarin course lessons have a separate 0.8× player.
          const batch = items.slice(start, start + batchSize).map(({ path, seconds, slowRate }) => ({
            path, seconds, playToEnd: complete || isPractice(path),
            speed: !slow ? 1 : slowRate ?? (path.startsWith("/voyages/") ? 0.75 :
              language === "zh" && !isPractice(path) ? 0.8 : 0.78),
          }));
          await page.evaluate(batch => {
            window.results = null;
            document.querySelector("button").onclick = () => {
              window.results = Promise.all(batch.map(({path, seconds, speed, playToEnd}) => new Promise(resolve => {
                const a = new Audio(path);
                const done = msg => {
                  clearTimeout(timer);
                  a.onended = a.onerror = a.ontimeupdate = null;
                  a.pause();
                  resolve(msg ? [path, speed, msg] : null);
                };
                const timer = setTimeout(() => done("timeout"), (seconds / speed + 12) * 1000);
                let advanced = false;
                a.playbackRate = speed;
                a.ontimeupdate = () => {
                  if (!advanced && a.currentTime > 0.1 && Math.abs(a.playbackRate - speed) < 0.01) {
                    advanced = true;
                  }
                  if (!playToEnd && advanced && a.currentTime >= 0.5) done("");
                };
                a.onended = () => done(advanced && a.currentTime >= seconds - 0.25 ? "" : "clock stopped early");
                a.onerror = () => done(a.error?.message || "media error");
                a.play().catch(e => done(String(e)));
              })));
            };
          }, batch);
          await page.getByRole("button").tap();
          const result = await page.evaluate(() => window.results);
          assert.deepEqual(result.filter(Boolean), []);
        }
      }
      t.diagnostic(items.length + " decoded, " + items.length + " played at both speeds");
    });
  }
});
