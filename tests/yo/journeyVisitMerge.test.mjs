import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const now=Date.UTC(2027,0,1,13), day=86400000;
const fresh=()=>({week:1,log:{},tests:{},seals:{},cards:{},muted:false});
const row=(i,done=false)=>({i,done,missed:[],help:{},notes:{},text:{}});
const activity=(sets=[],rounds=[])=>({v:1,sets,rounds});
const start=now-30*day;
const checks=()=>[0,7,14,30].map((d,i)=>({at:start+d*day,answers:i?[true,false]:[true,false,true,false,false,true]}));
const marker="GUEST_DRAFT_MUST_STAY_LOCAL";
const plain=x=>JSON.parse(JSON.stringify(x));

function load(city) {
  // No storage, cookies, browser DOM or network APIs are available here.
  const ctx=vm.createContext({window:{}});
  for (const file of [city+"/week.js","journey.js",city+"/practice-data.js","practice.js",
    "production.js","dialogues/"+city+".js","visit-merge.js"]) {
    const source=readFileSync(new URL("../../public/voyages/"+file,import.meta.url),"utf8");
    vm.runInContext(source,ctx,{filename:file});
  }
  const {weekData:data,yoVisitMerge,yoPractice,yoProduction}=ctx.window;
  const merge=(account,guest,time=now,course=data)=>plain(yoVisitMerge.merge(course,account,guest,time));
  const tracks=Array.from(yoProduction.reviewTracks(city,data));
  return {data,merge,tracks,schedule:yoPractice.schedule};
}

for (const city of ["bologne","montevideo"]) {
  const {data,merge,tracks,schedule}=load(city);
  function complete() {
    return {...fresh(),log:Object.fromEntries(data.sessions.map((s,i)=>["1-"+i,row(s.length,true)]))};
  }

  test(city+" · a clean account receives only reached lesson coordinates and true hints",()=>{
    const guest={...fresh(),muted:true,owner:marker,tickets:{1:marker},xp:500,notes:marker,
      pairs:{1:now},reviewRetired:["v1"],reviewSync:{v1:[3,2,now]},cards:{[marker]:{box:3,fr:marker,due:now}},
      reminders:{"1-0-0":{box:2,due:now}},private:{key:marker}};
    guest.log["1-0"]={...row(2),missed:[0,0,2,5],help:{0:true,1:marker,2:true,3:true,4:false},
      text:{1:marker},notes:{0:marker},learned:{0:marker},initial:{1:marker},evidence:{0:marker},hidden:marker};
    const before=plain(guest);
    const result=merge(null,guest);
    const expected=fresh();
    expected.log["1-0"]={...row(2),missed:[0,2],help:{0:true,2:true}};
    assert.deepEqual(result,expected);
    assert.deepEqual(guest,before);
    assert.equal(merge(result,guest),null);
    assert.ok(!JSON.stringify(result).includes(marker));
    assert.equal(merge(null,{...guest,log:{"1-0":{...row(0),text:{0:marker}}}}),null);
  });

  test(city+" · keep account drafts, stamps, preferences, receipts and calendar, never go backwards",()=>{
    const account={...fresh(),muted:true,owner:"account",cards:{kept:{box:3,due:now+day,fr:"kept"}},
      reminders:{"1-0-0":{box:1,due:now}},reviewSync:{v1:[4,3,now]},reviewRetired:["v2"],pairs:{1:now-1}};
    account.log["1-0"]={...row(1),help:{0:true},missed:[0],notes:{0:"account note"},text:{0:"account draft"},other:"existing"};
    account.log["1-1"]=row(4);
    const guest=fresh();
    guest.log["1-0"]={...row(3),help:{1:true},missed:[1],text:{0:marker}};
    guest.log["1-1"]={...row(1),missed:[0]};
    const before=plain(account),expected=plain(account);
    Object.assign(expected.log["1-0"],{i:3,missed:[0,1],help:{0:true,1:true}});
    const result=merge(account,guest);
    assert.deepEqual(result,expected);
    result.log["1-0"].notes[0]="changed";
    result.cards.kept.box=0;
    assert.deepEqual(account,before);
    assert.equal(merge(expected,guest),null);
  });

  test(city+" · preserve the earned stamp exactly, never infer one or import a quiz result",()=>{
    const guest=complete();
    guest.tests[1]={i:3,errors:[1],note:marker};
    assert.deepEqual(merge(null,guest),complete());
    guest.seals[1]=now-1;
    const account=complete();
    account.log["1-0"].done=false;
    const result=merge(account,guest);
    assert.deepEqual(result,{...complete(),seals:{1:now-1}});
    assert.equal(merge({...complete(),seals:{1:now-100}},guest),null);
    assert.equal(merge(complete(),{...guest,seals:{1:now+1}}),null);
    delete guest.log["1-3"];
    assert.throws(()=>merge(account,guest),/Invalid journey/);
  });

  test(city+" · all challenge milestones retain their actual timestamps, including unfinished rounds",()=>{
    for (let i=0;i<4;i++) {
      const series=checks().slice(0,i+1);
      series[i]={answers:[false]};
      const guest={...fresh(),practice:{...activity([0,2],series),personal:marker}};
      guest.practice.rounds[0].draft=marker;
      const before=plain(guest);
      const result=merge(null,guest);
      const expected=plain(series);
      delete expected[0].draft;
      assert.deepEqual(result.practice,activity([0,2],expected));
      assert.deepEqual(plain(schedule(result.practice.rounds,now)),plain(schedule(series,now)));
      assert.deepEqual(guest,before);
      assert.equal(merge(result,guest),null);
    }
    const done=merge(null,{...fresh(),practice:activity([3],checks())});
    assert.deepEqual(done.practice.rounds,checks());
    assert.equal(schedule(done.practice.rounds,now),null);
    const late=checks().slice(0,2);
    late[1].at=now-2*day;
    const after=merge(null,{...fresh(),practice:activity([],late)});
    assert.equal(schedule(after.practice.rounds,now).due,now+5*day);
  });

  test(city+" · merge vocabulary sets, extend matching completed rounds, never splice conflicting attempts",()=>{
    const guest={...fresh(),practice:activity([3,4],checks())};
    const account={...fresh(),practice:{...activity([1,3],checks().slice(0,2)),custom:"kept"}};
    const result=merge(account,guest);
    assert.deepEqual(result.practice,{...activity([1,3,4],checks()),custom:"kept"});
    assert.equal(account.practice.rounds.length,2);
    for (const modify of [
      r=>{ r[0].at--; },r=>{ r[0].answers[3]=true; },r=>{ r[1]={answers:[true]}; }
    ]) {
      const copy=plain(account);
      modify(copy.practice.rounds);
      const merged=merge(copy,guest);
      assert.deepEqual(merged.practice.rounds,copy.practice.rounds);
      assert.deepEqual(merged.practice.sets,[1,3,4]);
    }
    const tooSoon=checks().slice(0,2);
    tooSoon[0].at=now-day;
    tooSoon[1]={answers:[true]};
    assert.equal(merge(null,{...fresh(),practice:activity([],tooSoon)}),null);
    assert.equal(merge(null,guest,now-day).practice.rounds.length,0);
    assert.equal(merge(null,{...fresh(),practice:activity([101],checks())}),null);
    assert.equal(merge(null,{...fresh(),practice:activity([],[{answers:[marker]}])}),null);
    assert.equal(merge({...fresh(),practice:{v:2,sets:[]}},guest),null);
  });

  test(city+" · dialogue routes, resume and unresolved turns stay bounded and account-first",()=>{
    const guest={...fresh(),dialogues:{v:1,listen:true,done:[0,0,15,16,marker],review:[1,31,32,-1],cursor:0,notes:marker}};
    const base=merge(null,guest);
    assert.deepEqual(base.dialogues,{v:1,listen:false,done:[0,15],review:[1,31],cursor:0});
    const account={...fresh(),dialogues:{v:1,listen:true,done:[1,15],review:[4],cursor:5,custom:"keep"}};
    const next=merge(account,guest);
    assert.deepEqual(next.dialogues,{...account.dialogues,done:[1,15,0],review:[4,1,31]});
    assert.equal(merge(next,guest),null);
    assert.equal(merge(null,{...fresh(),dialogues:{v:1,listen:true,done:[],review:[],cursor:32}}),null);
  });

  test(city+" · production only imports authored prompts and does not erase account retries",()=>{
    assert.equal(tracks.length,city==="bologne"?24:12);
    const other=data.tracks.findIndex((_,i)=>!tracks.includes(i));
    assert.ok(other>=0);
    const account={...fresh(),production:{1:[[tracks[0],3,1]],custom:"keep"}};
    const guest={...fresh(),production:{1:[[tracks[0],5,0],[tracks[1],31,1],[tracks[2],0,0],
      [other,2,1],[tracks[4],32,0],[tracks[5],0,marker],[tracks[6],1,1,marker],[marker,1,0]],
      other:marker}};
    const result=merge(account,guest);
    assert.deepEqual(result.production,{1:[[tracks[1],31,1],[tracks[2],0,0],[tracks[0],3,1]],custom:"keep"});
    assert.equal(merge(result,guest),null);
  });

  test(city+" · reject other editions and unsafe core saves before transferring any progress",()=>{
    const guest={...fresh(),practice:activity([5])};
    for (const extra of [{tickets:{1:"u01"}},{semester:[data.sessions]},{weeks:[...data.weeks,...data.weeks]},
      {storageKey:"private"},{weeks:[{...data.weeks[0],city:"unknown"}]}])
      assert.throws(()=>merge(null,guest,now,{...data,...extra}),/Invalid public/);
    for (const invalid of [{},{...guest,week:2},{...guest,log:{"1-0":row(999)}},
      {...guest,log:{"1-0":{...row(1),missed:[-1]}}}]) {
      assert.throws(()=>merge(null,invalid),/Invalid journey/);
      assert.throws(()=>merge(invalid,guest),/Invalid journey/);
    }
    assert.throws(()=>merge({...fresh(),private:"x".repeat(495000)},guest),/too large/);
  });
}
