import assert from "node:assert/strict";
import test from "node:test";
import { koreanStops, koreanRounds, koreanCheckpoint } from "../../lib/yo/korean/course";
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
