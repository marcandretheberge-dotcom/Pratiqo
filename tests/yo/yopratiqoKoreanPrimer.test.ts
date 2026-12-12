import assert from "node:assert/strict";
import test from "node:test";
import { followsStroke, initialPrimer, munStrokes, restorePrimer } from "../../lib/yo/korean/hangeulPrimer";
import { reading, readingsFor } from "../../lib/yo/korean/readings";
import { koreanRounds,koreanStops,koreanCheckpoint } from "../../lib/yo/korean/course";
import { koreanArrival } from "../../lib/yo/korean/arrivalJourney";

test("문 has six directional strokes; a tap, reversed stroke, wrong corner or shortcut is not writing",()=>{
  for(const [i,stroke] of munStrokes.entries()){
    assert.ok(followsStroke(i,stroke));
    assert.equal(followsStroke(i,[...stroke].reverse()),false);
    assert.equal(followsStroke(i,[stroke[0],stroke[0]]),false);
  }
  assert.equal(followsStroke(1,[[34,15],[66,38]]),false);
  assert.equal(followsStroke(5,[[32,70],[70,70],[70,85]]),false);
  assert.equal(followsStroke(0,[[34,15],[80,20],[34,38]]),false);
});
test("partial writing survives reload, and corrupt storage cannot certify completion",()=>{
  for (const p of [{step:2,strokes:3,letters:0},{step:3,strokes:6,letters:0},{step:3,strokes:2,letters:3}])
    assert.deepEqual(restorePrimer(JSON.stringify(p)),p);
  for (const raw of [null,"NaN",'{"step":3,"strokes":0,"letters":0}'])assert.deepEqual(restorePrimer(raw),initialPrimer);
});
test("every Korean prompt, choice, tile and recorded line has a Latin reading without altering the Korean key",()=>{
  const stages=Object.values(koreanArrival.stages);
  for (const rounds of [...koreanStops.map(koreanRounds),koreanCheckpoint,...stages.map(s=>s.rounds)]) {
    const readings=readingsFor(rounds);
    for (const r of rounds) for(const text of r.kind==="tiles"?[...r.pieces,r.pieces.join(" ")]:[r.cue??"",r.answer,...r.alternatives])
      if(/[가-힣ㄱ-ㅣ]/u.test(text))assert.ok(readings[text]&&!/[가-힣ㄱ-ㅣ]/u.test(readings[text]),text);
  }
  for(const stage of stages)for(const line of stage.lines)assert.ok(stage.readings?.[line.target],line.target);
  assert.equal(reading("문"),"mun");assert.equal(reading("감사합니다."),"gamsahamnida.");assert.equal(reading("07:00"),undefined);
});
