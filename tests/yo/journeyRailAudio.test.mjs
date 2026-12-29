import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import { indexedRecording } from "../../tools/field-missions/indexedRecording.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;

test("Bologna train players keep native controls and play both speeds on mobile", async t => {
  // Exercise the real component with its packaged MP3s without enabling the account pilot.
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { RailAudio } from "./components/yo/italian/pass/RailAudio";
        createRoot(document.querySelector("main")).render(
          <><RailAudio clip="ask" /><RailAudio clip="platform" /></>
        );
      `,
      resolveDir: root, loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  page.setDefaultTimeout(12000);
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://train.test") return route.abort();
    if (url.pathname === "/") return route.fulfill({
      contentType: "text/html", body: '<meta name="viewport" content="width=device-width"><main></main>',
    });
    const clip = /^\/practice\/it\/bologna\/(indexed-)?(ask|platform)\.mp3$/.exec(url.pathname);
    if (!clip) return route.abort();
    const path = root + "apps/mobile/offline-media/it-bologna-" + clip[2] + ".mp3";
    return route.fulfill({ contentType: "audio/mpeg", ...(clip[1] ? { body: await indexedRecording(path) } : { path }) });
  });
  await page.goto("https://train.test/");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const file of ["ask", "platform"]) {
    const audio = page.locator('audio[controls][src$="' + file + '.mp3"]');
    const toggle = audio.locator("..").getByRole("button", { name: "Ralentir" });
    assert.equal(await audio.getAttribute("src"), "/practice/it/bologna/" + file + ".mp3");
    for (const rate of [0.78, 1]) {
      await toggle.tap();
      if (rate !== 1) assert.equal(await audio.getAttribute("src"), "/practice/it/bologna/indexed-" + file + ".mp3");
      await audio.evaluate(node => node.play());
      await page.waitForFunction(([file, rate]) => {
        const node = document.querySelector('audio[src$="' + file + '.mp3"]');
        return node.ended && node.currentTime > 0.3 && Math.abs(node.playbackRate - rate) < 0.01;
      }, [file, rate]);
      assert.equal(await toggle.getAttribute("aria-pressed"), String(rate < 1));
    }
  }
});
