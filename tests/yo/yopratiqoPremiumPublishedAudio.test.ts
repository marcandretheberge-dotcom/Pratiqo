import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import { test } from "node:test";
import recordings from "@/lib/yo/audio/premiumPublished.json";
import publicIndex from "@/lib/yo/audio/premiumIndex.json";
import provenance from "../../docs/product/yopratiqo-premium-recordings-provenance.json";
import retakes from "../../docs/product/yopratiqo-foundation-retakes.json";
import { isPublishedPremiumLocalAudioPath, publishedPremiumAudioPath } from "@/lib/yo/audio/premiumPublished";
import { buildPublicAudioUrl } from "@/lib/yo/audio/audioUrl";
import { introCourses } from "@/lib/yo/shared/course";
import { introAudioPaths } from "@/lib/yo/shared/audio.server";
import { courseAudioPaths } from "@/lib/yo/italian/course/courseAudio.server";
import { italianViolettaPath } from "@/lib/yo/audio/italianPremium";
import { interestCorpus } from "@/lib/yo/interests/content";
import { interestAudioPath } from "@/lib/yo/interests/audio";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";
import { buildPremiumAudioPlan } from "../../scripts/lib/premiumAudioPlan";

test("every published local path has the exact reviewed MP3 bytes and source evidence", () => {
  assert.equal(recordings.length, 1471);
  assert.equal(provenance.counts.published, 1460);
  assert.equal(retakes.clips.length, 11);
  assert.equal(provenance.counts.newPublished, 1205);
  assert.equal(provenance.preservedPublication.count, 255);
  const preservedRegistry = `${JSON.stringify(recordings.slice(0, 255), null, 2)}\n`;
  assert.equal(createHash("sha256").update(preservedRegistry).digest("hex"), provenance.preservedPublication.registrySha256,
    "the 255 previously published records are preserved byte for byte");
  const prior = JSON.stringify(recordings.slice(0, provenance.counts.published), null, 2) + "\n";
  assert.equal(createHash("sha256").update(prior).digest("hex"), "b710feb3bfa8c30d219e4365a3146d53770ba0b87ba9413cc7844a20f11ada34");
  assert.equal(provenance.clips.length, provenance.counts.published);
  assert.equal(provenance.clips.length + retakes.clips.length, recordings.length);
  assert.equal(new Set(recordings.map(item => `${item.locale}:${item.text}`)).size, recordings.length);
  assert.equal(Object.values(publicIndex).reduce((total, texts) => total + Object.keys(texts).length, 0), recordings.length,
    "the compact browser index cannot add unreviewed recordings");
  const actualFiles = readdirSync(resolve("public/audio/yo/premium"), { recursive: true })
    .map(String).filter(name => name.endsWith(".mp3")).map(name => `/audio/yo/premium/${name.split(sep).join("/")}`);
  assert.deepEqual(new Set(actualFiles), new Set(recordings.map(item => item.storagePath)));
  const clips = new Map([...provenance.clips, ...retakes.clips].map(item => [item.storagePath, item]));
  let bytes = 0;
  for (const item of recordings) {
    assert.equal(item.storagePath, `/audio/yo/premium/${item.locale}/${item.sha256}.mp3`);
    assert.equal(isPublishedPremiumLocalAudioPath(item.storagePath), true);
    assert.equal(publishedPremiumAudioPath(item.locale, item.text), item.storagePath);
    const data = readFileSync(resolve("public", item.storagePath.slice(1)));
    assert.equal(createHash("sha256").update(data).digest("hex"), item.sha256, item.text);
    const mp3 = validateMp3(data);
    assert.ok(Math.abs(mp3.durationSeconds - item.seconds) < .06, item.text);
    const clip = clips.get(item.storagePath);
    assert.ok(clip, item.text);
    assert.equal(clip.text, item.text);
    assert.equal(clip.locale, item.locale);
    assert.equal(clip.sha256, item.sha256);
    assert.equal(clip.bytes, data.byteLength);
    assert.equal(clip.status, "verified_clip");
    assert.equal(clip.fullDecodeVerified, true);
    assert.equal(clip.nativeAccentReviewed, false);
    assert.equal(item.nativeAccentReviewed, false);
    assert.ok(clip.independentTranscript.trim());
    assert.ok(clip.leadingSilenceSeconds >= .1 && clip.trailingSilenceSeconds >= .15);
    if ("batch" in clip) {
      const batch = provenance.batches.find(batch => batch.index === clip.batch);
      assert.ok(batch, item.text);
      assert.equal(item.sourceBatchSha256, batch.sha256);
      assert.equal(item.model, batch.model);
      assert.equal(item.voice, batch.voice);
      bytes += data.byteLength;
    } else {
      assert.match(clip.sourceSha256, /^[a-f0-9]{64}$/);
      assert.equal(item.sourceBatchSha256, clip.sourceSha256);
      assert.equal(item.model, retakes.model);
      assert.equal(item.voice, clip.voice);
      assert.equal(item.verifiedAt, retakes.verifiedAt);
      assert.ok(data.subarray(0, 512).includes("Info"), item.text);
    }
  }
  assert.equal(bytes, provenance.counts.bytes);
  const serialized = JSON.stringify([provenance, retakes]);
  assert.ok(!serialized.includes("/workspace/") && !serialized.includes("https://"), "no temporary paths or signed source URLs in published evidence");
});

test("bundled recordings work without Supabase and only exact approved paths resolve", () => {
  const prior = process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    for (const item of recordings) assert.equal(buildPublicAudioUrl(item.storagePath), item.storagePath);
    const path = recordings[0].storagePath;
    assert.equal(buildPublicAudioUrl(path, { version: "review & 2" }), `${path}?v=review%20%26%202`);
    assert.equal(buildPublicAudioUrl("yo/not-published.mp3"), null);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://audio.example.test/";
    const unknown = `/audio/yo/premium/en-CA/${"0".repeat(64)}.mp3`;
    for (const invalid of [unknown, path.slice(1), `/${path}`, `${path}?download=1`, `${path}#fragment`, path.replace(".mp3", ".wav"), "/audio/yo/premium/../private.mp3", path.replace("premium/", "premium/%2e%2e/")]) {
      assert.equal(isPublishedPremiumLocalAudioPath(invalid), false, invalid);
      assert.equal(buildPublicAudioUrl(invalid), null, invalid);
    }
    assert.equal(buildPublicAudioUrl("yo/it/existing.mp3"), "https://audio.example.test/storage/v1/object/public/yopratiqo-audio/yo/it/existing.mp3");
    assert.equal(buildPublicAudioUrl(path, { bucket: "unrelated-bucket" }), path);
  } finally {
    if (prior === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prior;
  }
});

test("displayed phrases resolve only to recordings published for their language", () => {
  for (const course of introCourses) {
    const paths = introAudioPaths(course);
    for (const phrase of course.phrases) {
      const path = paths[phrase.text.normalize("NFC").trim()];
      assert.ok(path, `${course.slug}: ${phrase.text}`);
      if (course.speechLocale === "ko-KR") assert.match(path, /^\/audio\/yo\/ko\/v1\/\d{3}\.mp3$/);
    }
  }
  for (const corpus of Object.values(interestCorpus)) {
    const texts = [...Object.values(corpus.venues).map(venue => venue.question.text), ...Object.values(corpus.directions).map(direction => direction.text), corpus.exit.text, corpus.thanks.text, corpus.repeat.text];
    assert.equal(texts.length, 12);
    for (const text of texts) {
      const path = interestAudioPath(corpus.speechLocale, text);
      assert.ok(path, `${corpus.speechLocale}: ${text}`);
      if (corpus.speechLocale === "ko-KR") assert.match(path, /^\/audio\/yo\/ko\/v1\/\d{3}\.mp3$/);
    }
  }
  const italian = recordings.filter(item => item.locale === "it-IT");
  const paths = courseAudioPaths(italian.map(item => item.text));
  for (const item of italian) {
    assert.equal(publishedPremiumAudioPath("it-IT", item.text), item.storagePath);
    assert.equal(paths[item.text], italianViolettaPath(item.text) ?? item.storagePath);
  }
  const french = recordings.find(item => item.locale === "fr-CA" && item.text.includes("é"));
  assert.ok(french);
  assert.equal(publishedPremiumAudioPath(french.locale, ` ${french.text.normalize("NFD")} `), french.storagePath);
  assert.equal(publishedPremiumAudioPath("fr-FR", french.text), undefined, "never substitute a different regional locale");
  assert.equal(publishedPremiumAudioPath("en-CA", "This exact text was never recorded."), undefined);
  assert.equal(publishedPremiumAudioPath("en-CA", "constructor"), undefined);
  assert.equal(publishedPremiumAudioPath("__proto__", "text"), undefined);
});

test("the corrected Italian prompts use Violetta, not the rejected originals", () => {
  const plan = buildPremiumAudioPlan("all");
  assert.deepEqual(plan.items, []);
  assert.equal(provenance.unpublishedSources.filter(item => item.locale === "it-IT").length, 2);
  for (const text of ["di / e", "Montréal / Bologna / Roma / Paris"]) {
    assert.equal(publishedPremiumAudioPath("it-IT", text), undefined);
    const path = courseAudioPaths([text])[text];
    assert.ok(path.startsWith("/audio/yo/italian-voice/v1/"));
    assert.equal(buildPublicAudioUrl(path), path);
  }
  assert.ok(buildPremiumAudioPlan("introductions").coverage.every(row => row.recorded === row.total && row.missing === 0));
  assert.ok(buildPremiumAudioPlan("interests").coverage.every(row => row.recorded === 12 && row.missing === 0));
});
