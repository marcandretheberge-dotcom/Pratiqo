// Add an MPEG Info frame to the legacy CBR lessons that WebKit can end
// prematurely at reduced speed. This never decodes or rewrites speech frames.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const audio = join(root, "public/audio/yo");
const registry = join(root, "lib/yo/audio/indexedFoundations.json");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const directories = [
  "de/german-course-foundations/v1/german-standard/sentence",
  "pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence",
  "zh/mandarin-foundations/v2/mandarin-standard/sentence",
];

function withIndex(source, name) {
  // These releases use 24 kHz MPEG-2 mono, no padding. Keep the original
  // Mandarin ID3v2.4 tag. Reject other formats instead of guessing offsets.
  const tag = source.subarray(0, 10).equals(Buffer.from("49443304000000000023", "hex")) ? 45 : 0;
  const header = source.readUInt32BE(tag);
  assert.ok(header === 0xfff3c4c4 || header === 0xfff3a4c4, name);
  const size = header === 0xfff3c4c4 ? 384 : 288;
  const count = (source.length - tag) / size;
  assert.ok(Number.isInteger(count) && count > 1, name);
  for (let pos = tag; pos < source.length; pos += size) {
    assert.equal(source.readUInt32BE(pos), header, name);
  }
  const index = Buffer.alloc(size);
  index.writeUInt32BE(header - 4); // Same format, clear the original-media bit.
  index.write("Info", 13);
  index.writeUInt32BE(15, 17); // frame count, byte count, seek table, quality
  index.writeUInt32BE(count, 21);
  index.writeUInt32BE((count + 1) * size, 25);
  // Percentile 0 starts at the beginning. Other entries point to the end
  // of each percentile's speech frame, including the leading Info frame.
  for (let i = 1; i < 100; i++) {
    const end = 2 + Math.floor(i * count / 100);
    index[29 + i] = Math.min(255, Math.floor(256 * end / (count + 1)));
  }
  return Buffer.concat([source.subarray(0, tag), index, source.subarray(tag)]);
}

const paths = {};
let generated = 0, shared = 0;
mkdirSync(join(audio, "indexed/foundations"), { recursive: true });
for (const directory of directories) {
  const group = paths["/audio/yo/" + directory + "/"] = {};
  for (const name of readdirSync(join(audio, directory)).filter(f => f.endsWith(".mp3")).sort()) {
    const source = readFileSync(join(audio, directory, name));
    const indexed = withIndex(source, name);
    const file = sha(indexed).slice(0, 16) + ".mp3";
    // Reuse previously verified intro and scenario files when identical.
    const existing = ["indexed/" + file, "scenario-indexed/" + sha(source) + ".mp3"]
      .find(path => existsSync(join(audio, path)));
    if (existing) {
      assert.ok(readFileSync(join(audio, existing)).equals(indexed), existing);
      group[name] = existing;
      shared++;
    } else {
      const relative = "indexed/foundations/" + file;
      const output = join(audio, relative);
      if (!existsSync(output) || !readFileSync(output).equals(indexed)) writeFileSync(output, indexed);
      group[name] = relative;
      generated++;
    }
  }
}
// Refresh the checked-in URL index explicitly after reviewing any audio edits.
if (process.argv.includes("--refresh-indexed-foundations")) {
  writeFileSync(registry, JSON.stringify(paths, null, 2) + "\n");
}
assert.deepEqual(paths, JSON.parse(readFileSync(registry, "utf8")), "Outdated indexed foundation audio URLs");
console.log(`Indexed ${generated} legacy speech clips and verified ${shared} existing copies.`);
