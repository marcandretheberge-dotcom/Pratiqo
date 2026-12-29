// Extract reviewed recordings for Next.js and offline lesson builds. No network or TTS.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const assets = join(root, "assets/yo-recordings");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const manifest = JSON.parse(readFileSync(join(assets, "manifest.json"), "utf8"));
const expected = new Map(manifest.clips.map(c => [c.path, c.sha256]));
assert.equal(expected.size, manifest.clips.length, "Duplicate recording path");
// Verify the exact text-to-path mapping too. Swapping two valid MP3s is still a lesson error.
const indexes = new Map();
for (const {language, text, path} of manifest.clips) {
  if (!path.startsWith("/audio/yo/extension/") && !path.startsWith("/audio/yo/ko/v1/")) continue;
  if (!indexes.has(language)) {
    assert.match(language, /^(ko|de|pt|ja|zh|it|es-do)$/);
    const source = language === "ko" ? "korean/audioPaths"
      : language === "es-do" ? "audio/dominicanPracticePaths" : "audio/extension/" + language;
    indexes.set(language, JSON.parse(readFileSync(join(root, "lib/yo", source + ".json"), "utf8")));
  }
  assert.equal(indexes.get(language)[text], path, path);
}
const emitted = new Set();
const files = readdirSync(assets).filter(name => name.endsWith(".json.gz")).sort();
assert.deepEqual(files, Object.keys(manifest.batches).sort(), "Missing or obsolete recording batch");
for (const name of files) {
  const packed = readFileSync(join(assets, name));
  assert.equal(sha(packed), manifest.batches[name], name);
  const clips = JSON.parse(gunzipSync(packed, { maxOutputLength: 8 * 1024 * 1024 }).toString("utf8"));
  for (const [url, encoded] of Object.entries(clips)) {
    assert.match(url, /^\/audio\/yo\/(?:ko\/v1|extension\/(?:ja|zh|de|pt|it|es-do))\/\d{3}\.mp3$/);
    assert(!emitted.has(url), url);
    const bytes = Buffer.from(encoded, "base64");
    assert.equal(sha(bytes), expected.get(url), url);
    const path = join(root, "public", url);
    if (!existsSync(path) || !readFileSync(path).equals(bytes)) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    }
    emitted.add(url);
  }
}
for (const [url, hash] of expected) {
  if (!emitted.has(url)) {
    // Premium and public week players keep their original hash-based filenames.
    assert.match(url, /^\/(?:audio\/yo\/premium\/[\w-]+\/[a-f0-9]{64}|voyages\/bologne\/audio\/[a-f0-9]{12})\.mp3$/);
    assert.equal(sha(readFileSync(join(root, "public", url))), hash, url);
  }
}
console.log(`Verified ${expected.size} lesson recordings, including ${emitted.size} from offline batches.`);
