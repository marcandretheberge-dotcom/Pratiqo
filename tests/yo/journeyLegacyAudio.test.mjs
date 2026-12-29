import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";

const engine = process.env.REPLY_BROWSER === "webkit" ? webkit : chromium;
const root = fileURLToPath(new URL("../../", import.meta.url));

// Short CBR clips used to end at time 0 or close the WebKit page. Start slow
// on a fresh recording and then replay normally through the same lesson UI.
test("legacy DE, PT-BR and Mandarin phrases finish at both speeds on mobile", async t => {
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { ItalianAudioProvider } from "./components/yo/italian/ItalianAudioProvider";
        import { ItalianModuleAudio } from "./components/yo/italian/ItalianModuleAudio";
        import { MandarinAudio } from "./components/yo/mandarin/MandarinAudio";
        import { germanPublishedAudio } from "./lib/yo/german/courseAudioPublished";
        import { portuguesePublishedAudio } from "./lib/yo/portuguese/courseAudioPublished";
        import mandarin from "./lib/yo/mandarin/audioPaths.json";
        const rows = [
          ["de", germanPublishedAudio, ["Fünf Euro", "Drei Sätze"]],
          ["pt-BR", portuguesePublishedAudio, ["Está chovendo", "Siga em frente."]],
          ["zh", mandarin, ["月", "一遍"]],
        ];
        createRoot(document.querySelector("main")).render(rows.flatMap(([language, paths, texts]) =>
          texts.map(text => <section key={text} lang={language} data-path={paths[text]}>
            {language === "zh" ? <MandarinAudio text={text} locale="fr"/> :
              <ItalianAudioProvider language={language} paths={paths}>
                <ItalianModuleAudio text={text} locale="fr"/>
              </ItalianAudioProvider>}
          </section>)));
      `,
      resolveDir: root, loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", platform: "browser", format: "iife",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' }, alias: { "@": root },
  });
  const index = JSON.parse(readFileSync(root + "lib/yo/audio/indexedFoundations.json", "utf8"));
  const slowPaths = new Map(Object.entries(index).flatMap(([directory, group]) =>
    Object.entries(group).map(([name, file]) => [directory + name, "/audio/yo/" + file])));
  const allowed = new Set([...slowPaths.keys(), ...slowPaths.values()]);
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(12000);
  await page.route("**/*", route => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== "https://legacy.test") return route.abort();
    if (pathname === "/") return route.fulfill({
      contentType: "text/html", body: '<meta name="viewport" content="width=device-width,initial-scale=1"><main></main>',
    });
    return allowed.has(pathname)
      ? route.fulfill({ path: root + "public" + pathname, contentType: "audio/mpeg" })
      : route.abort();
  });
  await page.goto("https://legacy.test/");
  await page.evaluate(() => {
    window.ended = [];
    window.Audio = class extends window.Audio {
      constructor(src) {
        super(src);
        this.addEventListener("ended", () => window.ended.push({
          src: new URL(this.currentSrc).pathname, rate: this.playbackRate, end: this.currentTime, duration: this.duration,
        }));
      }
    };
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const clips = page.locator("section[data-path]");
  await clips.first().waitFor();
  assert.equal(await clips.count(), 6);
  for (const clip of await clips.all()) {
    const original = await clip.getAttribute("data-path");
    const slow = await clip.getAttribute("lang") === "zh" ? 0.8 : 0.78;
    for (const [rate, path] of [[slow, slowPaths.get(original)], [1, original]]) {
      await clip.locator("button[aria-pressed]").tap();
      await clip.getByRole("button").first().tap();
      await page.waitForFunction(([rate, path]) => window.ended.some(item =>
        item.src === path && Math.abs(item.rate - rate) < 0.01 &&
        item.end > 0.3 && Math.abs(item.end - item.duration) < 0.1), [rate, path]);
    }
  }
});
