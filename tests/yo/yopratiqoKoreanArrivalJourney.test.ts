import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { koreanArrival as course } from "../../lib/yo/korean/arrivalJourney";
import { stops, restoreArrival, departure } from "../../lib/yo/shared/recordedArrival";
import { bookmarkKey } from "../../lib/yo/spanish/dominicanJourney";
import { koreanStops } from "../../lib/yo/korean/course";

test("two Korean stops teach their replies and use packaged, distinct recordings",()=>{
  assert.equal(course.speechLocale,"ko-KR");
  assert.notEqual(bookmarkKey,course.bookmarkKey);
  const files=new Set<string>();
  for(const stop of stops) {
    const scene=course.stages[stop];
    assert.ok(statSync("public"+scene.image).size>1000);
    assert.ok(scene.credit?.license);
    for(const line of scene.lines) {
      for(const locale of ["en","fr","es"] as const) assert.ok(line.translation[locale] && line.speaker[locale]);
      assert.match(line.target,/[가-힣]/);
      assert.ok(statSync("public"+line.audioSrc).size>4000);
      files.add(line.audioSrc.split("/").pop()!);
    }
    assert.equal(scene.rounds.length,4);
    for(const round of scene.rounds) {
      assert.ok(round.kind!=="tiles");
      assert.equal(new Set([round.answer,...round.alternatives]).size,3);
      assert.ok(scene.lines.some(l=>l.id===scene.clips[round.answer]?.id));
      if(round.cue) assert.ok(scene.clips[round.cue]);
    }
  }
  assert.equal(files.size,12);
  assert.deepEqual(files,new Set(readdirSync("public/audio/yo/ko/arrival-v1")));
  const bus=koreanStops.find(s=>s.id==="aeroport")!,hotel=koreanStops.find(s=>s.id==="hotel")!;
  assert.ok(course.stages.airport.clips[bus.pieces.join(" ")]);
  assert.ok(course.stages.hotel.clips[hotel.exchange.answer]);
  assert.ok(course.stages.hotel.clips[hotel.pieces.join(" ")]);
});

test("Korean bookmark validates against Korean dialogue lengths, not the Dominican lines",()=>{
  const last={stop:"hotel",line:6,phase:"dialogue"};
  assert.deepEqual(restoreArrival(JSON.stringify(last),course.stages),last);
  assert.deepEqual(restoreArrival(JSON.stringify({...last,line:7}),course.stages),departure);
});
