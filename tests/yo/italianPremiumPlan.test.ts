import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { buildPublicAudioUrl } from "../../lib/yo/audio/audioUrl";
import interest from "../../lib/yo/audio/italianInterestPublished.json";
import { italianPremiumPath, italianViolettaPath } from "../../lib/yo/audio/italianPremium";
import { publishedPremiumAudioPath } from "../../lib/yo/audio/premiumPublished";
import voiceIndex from "../../lib/yo/audio/italianVoiceIndex.json";
import voiceBatches from "../../docs/product/italian-voice-provenance.json";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";
import published from "../../lib/yo/audio/premiumPublished.json";
import { courseAudioPaths } from "../../lib/yo/italian/course/courseAudio.server";
import { personalizedItalianUnits } from "../../lib/yo/personalized/courseData";
import { italianPremiumPlan, italianRecordingScript } from "../../scripts/plan-yo-italian-premium";
import { hasOnlyItalianVoiceAddition, matchesItalianVoiceBytes } from "../helpers/italianVoiceScope";

test("the Italian addition gate rejects altered bytes, renames, new clips and replacements", () => {
  const [first, second] = new Set(Object.values(voiceIndex));
  const file = "public/audio/yo/italian-voice/v1/" + first + ".mp3";
  const bytes = readFileSync(file);
  assert.ok(matchesItalianVoiceBytes(file, bytes));
  assert.equal(matchesItalianVoiceBytes(file, bytes.subarray(1)), false);
  assert.equal(matchesItalianVoiceBytes(file.replace(first, second), bytes), false);
  assert.equal(matchesItalianVoiceBytes(file.replace(first, "0".repeat(64)), bytes), false);
  assert.equal(hasOnlyItalianVoiceAddition(file, "HEAD"), false);
});

test("every existing Italian premium clip resolves to the hash-verified local MP3", () => {
  const records = [...published.filter(r => r.locale === "it-IT"), ...interest.recordings];
  const paths = courseAudioPaths(records.map(r => r.text));
  for (const r of records) {
    if ("locale" in r) assert.equal(publishedPremiumAudioPath(r.locale, r.text), r.storagePath);
    assert.equal(paths[r.text], italianViolettaPath(r.text) ?? r.storagePath);
    assert.equal(buildPublicAudioUrl(r.storagePath), r.storagePath);
    assert.equal(buildPublicAudioUrl(paths[r.text]), paths[r.text]);
    const bytes = readFileSync(join("public", r.storagePath));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), r.sha256);
  }
});

test("the Violetta edition exposes only the verified lesson keys and locally decodable MP3s", () => {
  const known = new Map<string, string>();
  for (const batch of voiceBatches) {
    assert.equal(batch.model, "speech/elevenlabs-v4");
    assert.equal(batch.voiceId, interest.recordings[0].voiceId);
    assert.equal(batch.nativeAccentReviewed, false);
    assert.ok(batch.independentTranscript.text.trim());
    assert.match(batch.sourceSha256, /^[a-f0-9]{64}$/);
    const script = batch.clips.map(clip => clip.script).join("\n");
    assert.equal(createHash("sha256").update(script).digest("hex"), batch.scriptSha256);
    for (const clip of batch.clips) {
      const path = `/audio/yo/italian-voice/v1/${clip.sha256}.mp3`;
      const bytes = readFileSync(join("public", path));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), clip.sha256);
      assert.ok(Math.abs(validateMp3(bytes).durationSeconds - clip.seconds) < 0.06);
      assert.equal(buildPublicAudioUrl(path), path);
      assert.equal(buildPublicAudioUrl(path.slice(1)), null);
      assert.ok(clip.endSeconds > clip.startSeconds);
      for (const key of clip.keys) {
        assert.ok(!known.has(key));
        known.set(key, clip.sha256);
        assert.equal(italianRecordingScript(key).toLowerCase(), clip.script.toLowerCase());
        assert.equal(italianPremiumPath(key), path);
        assert.equal(courseAudioPaths([key])[key], path);
      }
    }
  }
  assert.deepEqual(Object.fromEntries(known), voiceIndex);
  assert.equal(buildPublicAudioUrl(`/audio/yo/italian-voice/v1/${"0".repeat(64)}.mp3`), null);
  const report = italianPremiumPlan(true);
  assert.deepEqual(report.prompts.filter(p => p.status !== "premium").map(p => p.key), []);
  assert.equal(report.summary.takes, 0);
});

test("reuse only the two reviewed number forms, never guesses about questions or accents", () => {
  for (const word of ["Dodici", "Diciotto"]) {
    const path = italianPremiumPath(word.toLowerCase());
    assert.ok(path);
    assert.equal(italianPremiumPath(" " + word + ". "), italianViolettaPath(word + "."));
    assert.ok(italianViolettaPath(word + "."));
    assert.equal(italianPremiumPath(word + "?"), undefined);
  }
  assert.equal(italianPremiumPath("Sto cosi cosi."), undefined);
  assert.equal(italianPremiumPath("__proto__"), undefined);
});

test("all units, interest variants, placement, travel and legacy material have a deterministic order", () => {
  const plan = italianPremiumPlan();
  const sources = new Set(plan.prompts.flatMap(p => p.sources));
  for (const source of [...personalizedItalianUnits.map(u => u.id), "intro", "bologna", "florence",
    "interests", "placement", "exams", "legacy:u01"]) assert.ok(sources.has(source), source);
  assert.equal([...sources].filter(s => s.startsWith("u01:")).length, 6);
  assert.deepEqual(italianPremiumPlan().summary, plan.summary);
  assert.ok(plan.batches.every(batch => batch.text.length <= 1600));
  assert.deepEqual(plan.batches, italianPremiumPlan(true).batches.filter(b => b.group !== "otherVoice"));
});

test("only unrecorded or explicitly selected replacement lines are queued, once each", () => {
  for (const singleVoice of [false, true]) {
    const { prompts, batches } = italianPremiumPlan(singleVoice);
    const queued = batches.flatMap(b => b.takes.flatMap(t => t.keys));
    assert.deepEqual(queued.sort(), prompts.filter(p => p.status !== "premium").map(p => p.key).sort());
    assert.equal(new Set(queued).size, queued.length);
    const scripts = batches.flatMap(b => b.takes.map(t => t.script));
    assert.equal(new Set(scripts).size, scripts.length);
    for (const p of prompts) {
      if (!singleVoice && italianPremiumPath(p.key)) assert.ok(!queued.includes(p.key));
      if (p.status === "missing") assert.equal(p.path, null);
    }
    for (const r of interest.recordings) assert.ok(!queued.includes(r.text));
  }
});

test("prices, dates and times are spoken naturally; risky names and conjunctions are flagged", () => {
  assert.equal(italianRecordingScript("15,50 €"), "quindici euro e cinquanta.");
  assert.equal(italianRecordingScript("9:15"), "nove e un quarto.");
  assert.equal(italianRecordingScript("1 giugno."), "primo giugno.");
  assert.equal(italianRecordingScript("Come stai?"), "Come stai?");
  assert.throws(() => italianRecordingScript("1.000 €"), /Review spoken form/);
  const queue = italianPremiumPlan().batches.flatMap(b => b.takes);
  for (const key of ["di / e", "Montréal / Bologna / Roma / Paris"]) {
    if (!italianPremiumPath(key)) assert.ok(queue.find(t => t.keys.includes(key))?.review);
  }
});
