import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";
import { koreanAudioPath, koreanGameAudio } from "../../lib/yo/korean/audio";
import koreanPaths from "../../lib/yo/korean/audioPaths.json";
import { koreanStops, koreanRounds, koreanCheckpoint } from "../../lib/yo/korean/course";
import { interestAudioPath } from "../../lib/yo/interests/audio";
import { interestCorpus } from "../../lib/yo/interests/content";
import { introAudioPaths } from "../../lib/yo/shared/audio.server";
import { findIntroCourse } from "../../lib/yo/shared/course";
import { learningLanguageId } from "../../lib/yo/config/languages";

test("twelve Korean travel stops each teach a distinct scene, a sentence and three words", () => {
  assert.equal(learningLanguageId("ko-KR"), "ko");
  assert.ok(findIntroCourse("coreen"));
  assert.equal(koreanStops.length, 12);
  assert.equal(new Set(koreanStops.map(stop => stop.id)).size, 12);
  assert.equal(new Set(koreanStops.map(stop => stop.exchange.cue)).size, 12);
  for (const stop of koreanStops) {
    const rounds = koreanRounds(stop);
    assert.deepEqual(rounds.map(r => r.kind), ["quiz", "tiles", "word", "word", "word"]);
    for (const locale of ["fr", "en", "es"] as const) {
      assert.ok(stop.title[locale] && stop.tip[locale]);
      assert.ok(rounds.every(r => r.prompt[locale]));
    }
    assert.match(stop.pieces.join(" "), /[가-힣]/);
    assert.ok(stop.words.every(w => /[가-힣]/.test(w.term)));
    for (const round of rounds) {
      if (round.kind !== "tiles") assert.equal(new Set([round.answer, ...round.alternatives]).size, 3);
    }
  }
});

test("the travel checkpoint uses a separate transfer question from every stop", () => {
  assert.equal(koreanCheckpoint.length, 12);
  koreanCheckpoint.forEach((round, i) => {
    assert.ok(round.kind === "quiz");
    assert.notEqual(round.cue, koreanStops[i].exchange.cue);
    assert.ok(round.cue && /[가-힣ㄱ-ㅎ]/.test(round.cue));
    assert.equal(new Set([round.answer, ...round.alternatives]).size, 3);
    for (const locale of ["fr", "en", "es"] as const) assert.ok(round.prompt[locale]);
  });
});

test("Korean recordings cover the introduction, interests, travel games and checkpoint", () => {
  const course = findIntroCourse("coreen")!;
  const recorded = introAudioPaths(course);
  const covered = new Set<string>();
  function check(text: string, path: string | undefined) {
    assert.ok(path, text);
    assert.equal(path, koreanAudioPath(text), text);
    assert.match(path, /^\/audio\/yo\/ko\/v1\/\d{3}\.mp3$/);
    if (!covered.has(text)) {
      const audio = validateMp3(readFileSync("public" + path));
      assert.ok(audio.durationSeconds > 0.3, text);
      covered.add(text);
    }
  }
  for (const phrase of course.phrases) check(phrase.text, recorded[phrase.text]);
  const interest = interestCorpus.ko;
  for (const phrase of [
    ...Object.values(interest.venues).map(venue => venue.question), ...Object.values(interest.directions),
    interest.exit, interest.thanks, interest.repeat,
  ]) check(phrase.text, interestAudioPath(interest.speechLocale, phrase.text));
  for (const rounds of [...koreanStops.map(koreanRounds), koreanCheckpoint]) {
    const paths = koreanGameAudio(rounds);
    for (const round of rounds) {
      if (round.cue) check(round.cue, paths[round.cue]);
      const answer = round.kind === "tiles" ? round.pieces.join(" ") : round.answer;
      check(answer, paths[answer]);
      if (round.kind === "word") for (const word of round.alternatives) check(word, paths[word]);
    }
  }
  assert.equal(covered.size, 116);
  assert.deepEqual(new Set(Object.keys(koreanPaths)), covered);
  assert.equal(new Set(Object.values(koreanPaths)).size, covered.size);
});

test("Korean playback uses exact words, numbers and locale only", () => {
  assert.equal(koreanAudioPath("  문 ".normalize("NFD")), koreanAudioPath("문"));
  assert.notEqual(koreanAudioPath("문"), koreanAudioPath("물"));
  assert.notEqual(koreanAudioPath("09:00"), koreanAudioPath("16:30"));
  for (const text of ["19:00", "2,000원", "안녕하세요?", "constructor", "__proto__"]) {
    assert.equal(koreanAudioPath(text), undefined);
  }
  assert.equal(interestAudioPath("ja-JP", "감사합니다."), undefined);
  const game = koreanGameAudio(koreanRounds(koreanStops[0]));
  assert.equal(game["출구"], undefined, "do not send the rest of the course to the first game");
});

test("the travel maps are distinct 3:2 illustrations with an ordered stop list", async () => {
  const { default: sharp } = await import("sharp");
  const root = "public/images/yo/voyage/atlas/";
  const atlas = JSON.parse(readFileSync(root + "anchors.json", "utf8"));
  for (const [id, count] of [["dominican-republic", 5], ["montevideo", 5], ["punta-del-este", 3]] as const) {
    const map = atlas.maps[id];
    assert.equal(map.stops.length, count);
    assert.equal(new Set(map.stops.map(([name]: [string, number, number]) => name)).size, count);
    for (const [, x, y] of map.stops) assert.ok(x > 0 && x < 1 && y > 0 && y < 1);
    const image = await sharp(root + map.image).metadata();
    assert.deepEqual([image.format, image.width, image.height], ["webp", 1536, 1024]);
  }
});
