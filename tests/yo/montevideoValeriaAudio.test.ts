import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import manifest from "../../docs/yopratiqo/audio/montevideo-valeria-v1/manifest.json";
import { montevideoVoicePath, phrases, type PhraseId } from "../../lib/yo/spanish/montevideoArrival";
import { matchesApprovedMontevideoBytes } from "../helpers/montevideoAudioScope";

const ids = Object.keys(phrases).sort() as PhraseId[];
assert.equal(manifest.voice, "Valeria");
assert.equal(manifest.model, "speech/elevenlabs-v4");
assert.deepEqual(Object.keys(manifest.recordings).sort(), ids);
assert.deepEqual(readdirSync("public/audio/yo/es/montevideo/valeria-v1").sort(), ids.map(id => id + ".mp3"));
for (const id of ids) {
  const take = manifest.recordings[id];
  assert.equal(phrases[id].es, take.text, id);
  const file = "public" + montevideoVoicePath(id), bytes = readFileSync(file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), take.sha256, id);
  assert.ok(matchesApprovedMontevideoBytes(file, bytes));
  assert.ok(!matchesApprovedMontevideoBytes(file, bytes.subarray(1)));
  assert.ok(!matchesApprovedMontevideoBytes(file.replace("valeria-v1", "unapproved"), bytes));
}
console.log(`PASS: ${ids.length} Valeria recordings match their Spanish lines and approved master hashes.`);
