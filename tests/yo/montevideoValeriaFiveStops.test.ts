import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import manifest from "../../docs/yopratiqo/audio/uruguay/MASTER-ESCALES-VALERIA.json";
import clips from "../../lib/yo/spanish/valeriaPreview/clips.json";
import {route, recording, restorePreview, practice, cultureQuiz} from "../../lib/yo/spanish/valeriaPreview/course";
import {matchesApprovedMontevideoBytes} from "../helpers/montevideoAudioScope";

test("the priced five-stop lot is complete and only the pinned, decodable audio bytes are authorized",()=>{
  const rows=readFileSync("docs/yopratiqo/audio/uruguay/PRISES-VALERIA-MONTEVIDEO.tsv","utf8").split(/\r?\n/).map(l=>l.split("\t")).filter(r=>/^M[1-5]$/.test(r[1]));
  assert.equal(rows.length,72);assert.equal(manifest.takes.length,67);assert.equal(rows.reduce((a,r)=>a+Number(r[4]),0),110);
  assert.equal(clips.length,72);assert.equal(new Set(clips.map(c=>c.path)).size,72);
  const dir="public/audio/yo/es/montevideo/escales-valeria-v1/";
  assert.deepEqual(readdirSync(dir).sort(),manifest.takes.map(t=>t.file).sort());
  for(const [id,,,text,cost,,original] of rows){
    const f="public"+recording(text), expected=Number(cost)?dir+id.toLowerCase()+".mp3":"public"+original;
    assert.equal(f,expected);const bytes=readFileSync(f);
    assert.ok(matchesApprovedMontevideoBytes(f,bytes));assert.ok(!matchesApprovedMontevideoBytes(f,bytes.subarray(1)));
  }
});

test("all five guides, vocab, scenes, tiles and culture quizzes map to an exact recorded phrase; preview progress is separate",()=>{
  const uses=new Set<string>();
  function hear(s:string){const p=recording(s);assert.ok(p,s);uses.add(p);}
  assert.equal(route.length,5);
  for(const stop of route){
    hear(stop.guide.es);assert.equal(stop.vocab.length,6);assert.equal(stop.facts.length,2);
    for(const v of stop.vocab){assert.ok(stop.guide.es.includes(v.term));hear(v.term);}
    for(const f of stop.facts)hear(f.es);
    for(const l of ["fr","en","es"] as const)for(const r of [...practice(stop,l),...cultureQuiz(stop)]){
      if(r.cue)hear(r.cue);hear(r.kind==="tiles"?r.pieces.join(" "):r.answer);assert.ok(r.prompt[l]);
    }
  }
  assert.equal(uses.size,72);assert.equal(recording("Me llamo Leo en el Palacio."),undefined);
  assert.deepEqual(restorePreview('{"stop":9,"phase":"quiz"}'),{stop:0,phase:"welcome"});
  assert.deepEqual(restorePreview('{"stop":3,"phase":"fact2"}'),{stop:3,phase:"fact2"});
});
