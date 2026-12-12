import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { arrivalListeningScenes } from "../../lib/yo/dominicanArrivalListening";
import { departure, journeyLine, journeyRounds, restoreBookmark, stops } from "../../lib/yo/spanish/dominicanJourney";

test("the two stops use the 14 actual recordings, with speaking roles separate from listening questions", () => {
  const used = new Set<string>();
  for (const id of stops) {
    const scene = arrivalListeningScenes[id];
    const rounds = journeyRounds(scene);
    assert.equal(rounds.length, id === "airport" ? 4 : 7);
    for (const line of scene.lines) used.add(line.audioSrc);
    for (const [i,r] of rounds.entries()) {
      assert.equal(r.alternatives.length,2,"three choices fit the mobile focus screen");
      assert.ok(!r.alternatives.includes(r.answer));
      const model = journeyLine(scene,r.answer);
      assert.ok(model && existsSync("public"+model.audioSrc));
      assert.equal(model.isLearner, i < scene.roleplay.length);
      used.add(model.audioSrc);
      if (r.cue) assert.equal(journeyLine(scene,r.cue)?.isLearner,false);
    }
  }
  assert.ok(!arrivalListeningScenes.hotel.lines.some(l => l.id === "hotel-repeat"));
  const dir = "/audio/yo/es/do/module-2/arrival-v1/";
  assert.equal(used.size,14);
  assert.deepEqual(used,new Set(readdirSync("public"+dir).filter(f=>f.endsWith(".mp3")).map(f=>dir+f)));
});

test("reopen at the actual line or practice; reject corrupt bookmarks", () => {
  for (const raw of ["{","null",'{"stop":"airport","phase":"done","line":0}', '{"stop":"hotel","phase":"dialogue","line":8}']) assert.deepEqual(restoreBookmark(raw),departure);
  for(const p of [{stop:"airport",phase:"practice",line:4},{stop:"hotel",phase:"dialogue",line:6},{stop:"hotel",phase:"done",line:7}]) assert.deepEqual(restoreBookmark(JSON.stringify(p)),p);
});
