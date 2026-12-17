// Keeps static media out of the proxy so YoPratiqo audio and video don't spend
// Vercel Active CPU. Reads the matcher as text (no Next.js import needed) and
// evaluates it the way Next.js does: anchored to the whole pathname.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../proxy.ts", import.meta.url), "utf8");
const block = src.slice(src.indexOf("matcher:"));
const sources = [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].slice(0, 2).map((m) => JSON.parse(`"${m[1]}"`));
const runsProxy = (path) => sources.some((s) => new RegExp(`^${s}$`).test(path));

test("media files from /public skip the proxy", () => {
  for (const path of [
    "/audio/yo/fr/tiens-tenez-v1.mp3",
    "/audio/yo/premium/ja-JP/abc.mp3",
    "/videos/intro.mp4",
    "/videos/intro.webm",
    "/videos/intro.fr.vtt",
    "/audio/clip.m4a",
    "/images/hero.avif",
    "/manifest.json",
  ]) {
    assert.equal(runsProxy(path), false, `${path} should not run the proxy`);
  }
});

test("pages still run the proxy", () => {
  for (const path of ["/", "/yo", "/yo/langues/italien", "/dashboard", "/teacher/settings", "/login"]) {
    assert.equal(runsProxy(path), true, `${path} should run the proxy`);
  }
});
