import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import test from "node:test";
import {fresh,restore,ready,submit,line,lines,visits,modes,type State} from "../../lib/yo/scenarios/checkIn";
import {progressFor} from "../../lib/yo/scenarios/practice";
import {practiceRecap} from "../../lib/yo/scenarios/recap";

test("authored reception tasks each have one valid answer and only registered recordings",()=>{
  for(const mode of modes)for(const beat of visits[mode].beats){
    assert.equal(new Set(beat.choices).size,3);assert.equal(beat.choices.filter(v=>v===beat.answer).length,1);
    for(const lang of ["fr","en","es"] as const){assert.ok(beat.task[lang]);assert.ok(beat.hint[lang]);}
    if("clip"in beat.prompt)assert.ok(line(beat.prompt.clip).speechText);
  }
  for(const l of lines)assert.ok(existsSync("public"+l.audioSrc));
  assert.notEqual(visits.tomorrow.guest,visits.guided.guest);
  assert.ok(visits.guided.beats.some(b=>b.answer===line("hotel-repeat").target));
  assert.equal(visits.tomorrow.beats.at(-1)?.answer,"402");
});
test("no premature recall; wrong answers retry, correction persists and completion is idempotent",()=>{
  const now=new Date(2026,10,23,23,55).getTime();let s=fresh();
  assert.equal(submit(s,"tomorrow",visits.tomorrow.beats[0].answer,now),s);
  for(const beat of visits.guided.beats){const before=s;s=submit(s,"guided","not offered",now);assert.equal(s,before);s=restore(JSON.stringify(submit(s,"guided",beat.answer,now)));}
  assert.equal(ready(s,s.due!-1),false);assert.equal(ready(s,s.due!),true);
  const again=submit(s,"guided","204",now);assert.equal(again,s);
  const due=s.due!;s=submit(s,"tomorrow",visits.tomorrow.beats[0].choices[0],due);
  assert.equal(s.tomorrow,0);assert.equal(s.corrected,true);
  for(const beat of visits.tomorrow.beats)s=restore(JSON.stringify(submit(s,"tomorrow",beat.answer,due)));
  assert.equal(s.tomorrow,visits.tomorrow.beats.length);assert.equal(s.corrected,true);assert.equal(s.due,due);
});
test("corrupt data is not treated as completed work",()=>{
  for(const bad of ["{",JSON.stringify({...fresh(),tomorrow:1}),JSON.stringify({...fresh(),guided:99}),JSON.stringify({...fresh(),corrected:true} satisfies State)])assert.deepEqual(restore(bad),fresh());
});

 test("recap preserves first choices and revealed assistance, supports one local retry, and never invents legacy evidence",()=>{
  const api=progressFor(visits),now=Date.UTC(2026,11,4,12);
  let s=fresh();
  const first=visits.guided.beats[0],second=visits.guided.beats[1];
  const wrong=first.choices.find(choice=>choice!==first.answer)!;
  s=api.answer(s,"guided",wrong,now);
  assert.equal(s.guided,0);
  s=api.restore(JSON.stringify(s));
  s=api.answer(s,"guided",first.answer,now);
  s=api.help(s,"guided",now);
  s=api.restore(JSON.stringify(s));
  s=api.answer(s,"guided",second.answer,now);
  for(const beat of visits.guided.beats.slice(2))s=api.answer(s,"guided",beat.answer,now);
  const recap=practiceRecap(s,visits,"guided");
  assert.equal(recap.known,6);
  assert.deepEqual(recap.items.map(row=>[row.index,row.correct,row.assisted]),[[0,false,false],[1,true,true]]);
  assert.equal(recap.items[0].selected,wrong);
  const before=s;
  s=api.retry(s,"guided",0,first.answer);
  assert.equal(practiceRecap(s,visits,"guided").items[0].retryMatch,true);
  assert.equal(api.retry(s,"guided",0,"another answer"),s);
  assert.equal(api.retry(s,"guided",3,visits.guided.beats[3].answer),s);
  s=api.retry(s,"guided",1,"not the model");
  assert.equal(practiceRecap(api.restore(JSON.stringify(s)),visits,"guided").items[1].retryMatch,false);
  assert.equal(practiceRecap(s,visits,"guided").pending.length,0);
  assert.equal(s.guided,before.guided);
  assert.equal(s.due,before.due);
  const legacy=api.restore(JSON.stringify({...before,recap:undefined}));
  assert.equal(practiceRecap(legacy,visits,"guided").known,0);
  assert.equal(practiceRecap(legacy,visits,"guided").total,6);
  assert.equal(api.answer(fresh(),"tomorrow",visits.tomorrow.beats[0].answer,now).recap,undefined);
 });
