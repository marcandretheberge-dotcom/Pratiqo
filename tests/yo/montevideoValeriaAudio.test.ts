import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import manifest from "../../docs/yopratiqo/audio/montevideo-valeria-v1/manifest.json";
import { montevideoVoicePath, phrases, type PhraseId } from "../../lib/yo/spanish/montevideoArrival";

const ids = Object.keys(phrases).sort() as PhraseId[];
assert.equal(manifest.voice, "Valeria");
assert.equal(manifest.model, "speech/elevenlabs-v4");
assert.deepEqual(Object.keys(manifest.recordings).sort(), ids);
assert.deepEqual(readdirSync("public/audio/yo/es/montevideo/valeria-v1").sort(), ids.map(id => id + ".mp3"));
for (const id of ids) {
  const take = manifest.recordings[id];
  assert.equal(phrases[id].es, take.text, id);
  assert.equal(createHash("sha256").update(readFileSync("public" + montevideoVoicePath(id))).digest("hex"), take.sha256, id);
}
console.log(`PASS: ${ids.length} Valeria recordings match their Spanish lines and approved master hashes.`);
