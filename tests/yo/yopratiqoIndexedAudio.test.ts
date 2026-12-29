import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { indexedPlaybackPath } from "@/lib/yo/audio/indexedPlayback";
import index from "@/lib/yo/audio/indexedFoundations.json";
import { germanPublishedAudio } from "@/lib/yo/german/courseAudioPublished";
import { portuguesePublishedAudio } from "@/lib/yo/portuguese/courseAudioPublished";
import mandarin from "@/lib/yo/mandarin/audioPaths.json";

const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

test("the reduced-speed index covers only the active DE, PT-BR and Mandarin foundation catalogs", () => {
  const sources = [germanPublishedAudio, portuguesePublishedAudio, mandarin].flatMap(paths => Object.values(paths));
  const keys = Object.entries(index).flatMap(([directory, files]) => Object.keys(files).map(file => directory + file));
  assert.deepEqual(keys.sort(), sources.sort());
  assert.equal(new Set(keys.map(indexedPlaybackPath)).size, keys.length);
  for (const outside of [sources[0] + "?v=test", "https://example.test" + sources[0],
    sources[0].replace(/[^/]+$/, "constructor"), Object.values(mandarin)[0].replace("/v2/", "/v1/")]) {
    assert.equal(indexedPlaybackPath(outside), outside);
  }
});

for (const [language, files] of Object.entries({ de: germanPublishedAudio, pt: portuguesePublishedAudio, zh: mandarin })) {
  test(language + " slow copies preserve every original MPEG frame and have a valid seek index", () => {
    for (const path of Object.values(files)) {
      const target = indexedPlaybackPath(path);
      assert.notEqual(target, path);
      const source = readFileSync("public" + path);
      const indexed = readFileSync("public" + target);
      const digest = target.includes("/scenario-indexed/") ? sha(source) : sha(indexed).slice(0, 16);
      assert.ok(target.endsWith("/" + digest + ".mp3"), target);
      const tag = language === "zh" ? 45 : 0;
      const size = language === "zh" ? 288 : 384;
      assert.equal(indexed.length, source.length + size);
      assert.deepEqual(indexed.subarray(0, tag), source.subarray(0, tag));
      assert.deepEqual(indexed.subarray(tag + size), source.subarray(tag));
      assert.equal(indexed.toString("ascii", tag + 13, tag + 17), "Info");
      assert.equal(indexed.readUInt32BE(tag + 21), (source.length - tag) / size);
      assert.equal(indexed.readUInt32BE(tag + 25), indexed.length - tag);
      const table = indexed.subarray(tag + 29, tag + 129);
      assert.equal(table[0], 0);
      assert.ok(table[99] > 250 && table.every((v, i) => !i || v >= table[i - 1]));
    }
  });
}
