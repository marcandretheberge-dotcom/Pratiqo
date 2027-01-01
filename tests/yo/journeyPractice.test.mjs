import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const day = 86400000, start = Date.UTC(2027,0,1);
const read = path => readFileSync(new URL("../../public/voyages/"+path,import.meta.url),"utf8");
const saved = () => ({
  week:1, muted:true, cards:{"old":{box:3,fr:"avant",due:1}},
  tests:{}, seals:{}, log:{"1-0":{done:false,i:1,missed:[],notes:{},text:{},help:{}}}
});

// Drive the actual wrappers in script order without requiring a browser for unit tests.
function open(city, db=saved(), options={}) {
  let now=start, json=JSON.stringify(db);
  const root={}, listeners={}, audio={pause(){},play:async()=>{},addEventListener(){}};
  const elements={"#app":root,dialog:{addEventListener(){},showModal(){this.open=true}},audio};
  const ctx=vm.createContext({
    Date:class extends Date {static now(){return now;}},
    clearTimeout,URLSearchParams,location:{search:""},scrollTo(){},addEventListener(){},
    document:{
      querySelector:s=>elements[s],querySelectorAll:()=>[],
      addEventListener:(type,fn)=>listeners[type]=fn
    },
    localStorage:{getItem:()=>json,setItem:(key,value)=>{json=value;}}
  });
  ctx.window=ctx;
  for (const [,path] of read(city+"/index.html").matchAll(/<script src="([^"]+)"/g)) {
    if (path==="voyage.js" && options.locked) ctx.weekData.tickets={1:"u01"};
    if (path==="voyage.js" && options.nextStop) {
      const d=ctx.weekData;
      d.weeks.push({...d.weeks[0],week:2,city:"Next"});
      d.semester=[d.sessions,d.sessions];
      d.tickets={1:"u01",2:"u02"};
    }
    vm.runInContext(read(city+"/"+path),ctx,{filename:path});
  }
  function click(act,force=false) {
    if (!force) assert.ok(root.innerHTML.includes('data-act="'+act+'"'),"missing "+act+" on "+root.innerHTML.replace(/<[^>]*>/g," ").slice(0,300));
    listeners.click({target:{closest:()=>({isConnected:true,dataset:{act}})}});
    if (!act.startsWith("recall:")) assert.doesNotMatch(root.innerHTML,/<textarea|<input/);
  }
  return {
    ctx,click,html:()=>root.innerHTML,go:name=>click("practice:"+name),
    now:n=>{now=start+n*day;},db:()=>JSON.parse(json),
    otherTab:()=>{json=JSON.stringify({...db,muted:false});}
  };
}

for (const city of ["bologne","montevideo"]) {
  test(city+" all closed prompts have unambiguous touch corrections and no draft text",()=>{
    const {ctx}=open(city);
    const {sessions}=ctx.weekData;
    for (const day of sessions) {
      for (const [index,step] of day.entries()) {
        const state={i:day.length,done:true,missed:[index,index],help:{[index]:true},notes:{},text:{}};
        const items=ctx.yoRecap.collect(city,day,state);
        if (step.kind==="note") { assert.equal(items.length,0);continue; }
        assert.equal(items.length,1,step.q);
        const [{goal,cue,options,correct,wrong}]=items;
        assert.ok(goal && cue && wrong);
        assert.equal(new Set(options).size,3);
        assert.ok(options.includes(correct) && !["A","2"].includes(correct));
        const normalize=t=>t.normalize("NFD").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
        const accepted=new Set(step.keys.map(normalize));
        for(const option of options) if(option!==correct) assert.ok(!accepted.has(normalize(option)),cue);
      }
    }
  });

  test(city+" a completed session opens a private recap and a failed retry can be played again",()=>{
    const data=open(city).ctx.weekData, state=saved(), r=state.log["1-0"];
    const day=data.sessions[0], first=day[0].keys[0];
    r.i=day.length; r.missed=[0];r.help={0:true,1:true};
    r.notes[day.length-1]="SECRET"; r.text[1]="<b>SECRET</b>";
    const {html,click,db}=open(city,state);
    click("start:0");
    assert.match(html(),/Mes erreurs et indices/);
    assert.doesNotMatch(html(),/SECRET/);
    assert.equal((html().match(/class="recap-item"/g)||[]).length,2);
    const after=db();
    assert.deepEqual(after,{...state,log:{"1-0":{...r,done:true}},
      reminders:{"1-0-0":{box:0,due:start+86400000},"1-0-1":{box:0,due:start+86400000}}});
    const choose=(word,ok)=>{
      const all=Array.from(html().matchAll(/data-act="(recap-pick:\d)".*?<span[^>]*>(.*?)<\/span>/g));
      assert.equal(all.length,3);
      click(all.find(m=>(m[2]===word)===ok)[1]);
      assert.ok(html().includes(word));
      click("recap-next");
    };
    click("recap-play");
    choose(first,false);
    choose(day[1].keys[0],true);
    click("recap-retry");
    choose(first,true);
    assert.doesNotMatch(html(),/recap-retry/);
    click("recap-done");
    assert.match(html(),/Séance suivante/);
    assert.deepEqual(db(),after);
    const b=open(city,after,{locked:true});
    b.ctx.weekData.tickets[1]="u02";
    b.click("book");
    b.click("recap:0",true);
    assert.doesNotMatch(b.html(),/recap-play|recap:0/);
    assert.deepEqual(b.db(),after);
  });

  test(city+" has 500 distinct entries and all dialogue models have exact tracks",()=>{
    const {ctx}=open(city);
    const d=ctx.weekData, {topics,scene}=ctx.yoPracticeData;
    assert.equal(topics.length,20);
    const pairs=topics.flatMap(t=>t.pairs);
    assert.equal(pairs.length,500);
    for(const col of [0,1]) assert.equal(new Set(pairs.map(pair=>pair[col].trim().toLowerCase())).size,500);
    for(const topic of topics) {
      assert.equal(topic.pairs.length,25);
      for(let i=0;i<25;i+=5) {
        const terms=topic.pairs.slice(i,i+5);
        const tasks=ctx.yoJourney.vocabularyTasks({lessons:[{terms}]},d.audio);
        assert.equal(tasks.length,10);
        for(const task of tasks) {
          assert.equal(new Set(task.choices).size,3);
          assert.ok(task.choices.includes(task.keys[0]));
          if(task.reverse) assert.equal(task.voice,undefined);
        }
      }
    }
    for(const {other,you} of scene.turns) for(const text of [other,you]) {
      assert.ok(Number.isInteger(d.audio[text]) && d.tracks[d.audio[text]],text);
    }
    assert.equal(scene.checks.length,3);
    for (const check of scene.checks) {
      assert.equal(check.length,2);
      for(const q of check) {
        assert.ok(q.meaning && q.why && q.cue && q.meaning!==q.cue);
        assert.equal(new Set(q.options).size,3);
        for(const text of q.options)assert.ok(JSON.stringify(d).includes(text),text);
      }
    }
  });

  test(city+" wrong choices come back once, recall waits for reveal and dialogue fades cues",()=>{
    const {click,go,ctx,html,db}=open(city);
    click("vocabulary"); go("quick");
    const targets = ctx.weekData.weeks[0].lessons.flatMap(l=>l.terms);
    for(let i=0;i<13;i++){
      const question=html().match(/<h1[^>]*>(.*?)<\/h1>/)[1].replace(/<[^>]*>/g,"");
      const pair=targets.find(x=>x.includes(question));
      const key=pair.find(x=>x!==question);
      const choices=Array.from(html().matchAll(/data-act="practice:pick(\d)".*?>(.*?)<\/button>/g));
      const choice=choices.find(m=>(m[2].replace(/<[^>]*>/g,"")===key)===(i!==0));
      go("pick"+choice[1]); go("next");
    }
    assert.match(html(),/11 \/ 12/);
    assert.match(html(),/practice:revisit/);
    go("again"); go("scene");
    for (const {hint,you} of ctx.yoPracticeData.scene.turns) {
      assert.ok(html().includes(hint)); go("model"); assert.ok(html().includes(you)); go("next");
    }
    go("again");
    for(const {hint} of ctx.yoPracticeData.scene.turns) {
      assert.ok(!html().includes(hint)); go("next");
    }
    go("return"); go("topics"); go("theme0"); go("set0");
    for(let i=0;i<7;i++){
      assert.doesNotMatch(html(),/practice:rate|data-track/);
      go("reveal"); go("rate"+Math.min(i,2));
    }
    assert.match(html(),/3 \/ 5/);
    go("match"); assert.match(html(),/1 \/ 10/);
    assert.deepEqual(db(),{...saved(),practice:{v:1,sets:[0],rounds:[]}});
  });

  test(city+" choosing to schedule a set adds only the missing terms with a one-day delay",()=>{
    const a=open(city);
    const pairs=a.ctx.yoPracticeData.topics[0].pairs.slice(0,5);
    const [target,fr]=pairs[0];
    const existing={fr,due:start+7*day,box:2};
    for(const stale of [true,false]) {
      const state=saved();
      state.cards={[target]:existing};
      const b=open(city,state);
      b.click("vocabulary"); b.go("topics"); b.go("theme0"); b.go("set0");
      for (const _ of pairs) { b.go("reveal"); b.go("rate2"); }
      assert.deepEqual(b.db().cards,state.cards);
      if (stale) b.otherTab();
      const original=b.db();
      b.go("plan");
      if(stale) { assert.deepEqual(b.db(),original); continue; }
      assert.deepEqual(b.db(),{...original,cards:{...state.cards,...Object.fromEntries(
        pairs.slice(1).map(([t,fr])=>[t,{fr,due:start+day,box:0}]))}});
      b.click("book");
      assert.match(b.html(),/Prochaine révision/);
      b.now(1); b.click("home"); b.click("review");
      assert.match(b.html(),/1 \/ 4/);
      assert.doesNotMatch(b.html(),/<textarea/);
    }
  });

  test(city+" D7, D14 and D30 preserve first answers and keep course progress intact",()=>{
    let a=open(city);
    const begin=()=>{a.click("vocabulary");a.go("challenge");a.go("start");};
    begin();
    for(let i=0;i<6;i++){a.go("pick0");a.go("next");}
    for(const d of [7,14,30]){
      a=open(city,a.db()); a.now(d-0.00001);
      a.click("book"); a.click("vocabulary"); a.go("challenge");
      assert.doesNotMatch(a.html(),/practice:start/);
      a.now(d);a.click("home"); begin();
      a.go("pick1");
      const prev=a.db().practice.rounds.at(-1).answers;
      a=open(city,a.db());a.now(d);begin();
      assert.match(a.html(),/2 \/ 2/);
      a.go("pick2");a.go("next");
      const round=a.db().practice.rounds.at(-1);
      assert.equal(round.answers.length,2);
      assert.deepEqual(round.answers.slice(0,1),prev);
      assert.equal(round.at,start+d*day);
    }
    assert.doesNotMatch(a.html(),/practice:start/);
    const {practice,...course}=a.db();
    assert.equal(practice.rounds.length,4);
    assert.deepEqual(course,saved());
  });

  test(city+" an earned check remains available at a later ticketed stop",()=>{
    const db=saved();
    const d=open(city).ctx.weekData;
    d.sessions.forEach((steps,j)=>{
      db.log["1-"+j]={...db.log["1-0"],i:steps.length,done:true};
    });
    db.week=2;
    db.seals[1]=start;
    db.practice={v:1,sets:[],rounds:[{answers:Array(6).fill(true),at:start}]};
    const a=open(city,db,{nextStop:true});
    a.now(7);
    a.click("book");
    assert.doesNotMatch(a.html(),/data-act="vocabulary"/);
    a.click("first-check");a.go("start");
    for(let i=0;i<2;i++){a.go("pick0");a.go("next");}
    assert.equal(a.db().practice.rounds.length,2);
    assert.equal(a.db().week,2);
    assert.deepEqual(a.db().log,db.log);
    a.click("book");
    assert.doesNotMatch(a.html(),/data-act="(first-check|vocabulary)"/);
  });

  test(city+" workbook tap recall stays separate from the optional original SRS route",()=>{
    const a=open(city);
    a.click("book");a.click("memorize:0");
    const terms=a.ctx.weekData.weeks[0].lessons[0].terms;
    for(const _ of terms){a.go("reveal");a.go("rate2");}
    assert.deepEqual(a.db(),saved());
    a.click("home");a.click("book");a.click("recall:0");
    assert.match(a.html(),/<textarea/);
    assert.match(a.html(),/data-act="check"/);
    assert.deepEqual(a.db(),saved());
  });

  test(city+" an invalid ticket cannot expose practice and a stale tab cannot start a lesson",async()=>{
    const a=open(city,saved(),{locked:true});
    a.ctx.weekData.tickets[1]="u02";
    a.click("book");
    assert.doesNotMatch(a.html(),/data-act="(vocabulary|memorize:|recall:)/);
    const db=saved();
    db.log={};
    const b=open(city,db,{locked:true});
    let calls=0;
    b.ctx.semesterWallet={request:async()=>{calls++;b.otherTab();return true;}};
    b.click("start:0");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(calls,1);
    assert.deepEqual(b.db().log,{});
    assert.doesNotMatch(b.html(),/class="stage"/);
  });

  test(city+" tickets, invalid optional results and concurrent writes fail safely",()=>{
    const db={...saved(),log:{}};
    const locked=open(city,db,{locked:true});
    assert.doesNotMatch(locked.html(),/data-act="vocabulary"/);
    locked.click("book");
    assert.doesNotMatch(locked.html(),/data-act="(vocabulary|memorize:|recall:)/);
    locked.click("vocabulary",true);locked.click("memorize:0",true);locked.click("recall:0",true);
    assert.doesNotMatch(locked.html(),/practice:quick|practice:reveal/);
    assert.deepEqual(locked.db(),db);
    const active=open(city,saved(),{locked:true});
    active.click("vocabulary");active.go("challenge");active.go("start");
    active.otherTab();active.go("pick0");
    assert.match(active.html(),/Mode temporaire/);
    assert.deepEqual(active.db(),{...saved(),muted:false});
    const broken=open(city,{...db,practice:{v:1,sets:[-1],rounds:[]}});
    broken.click("vocabulary");assert.match(broken.html(),/intacte/);
    assert.deepEqual(broken.db().practice.sets,[-1]);
  });
}

test("a late check cannot unlock its successor immediately",()=>{
  const {schedule,readProgress}=open("bologne").ctx.yoPractice;
  const rounds=[{answers:Array(6).fill(true),at:start},{answers:[true,false],at:start+30*day}];
  assert.equal(schedule(rounds,start+30*day).ready,false);
  assert.equal(schedule(rounds,start+37*day).ready,true);
  const progress={v:1,sets:[],rounds};
  assert.ok(readProgress(progress));
  assert.equal(readProgress({...progress,sets:[0,0]}),null);
  assert.equal(readProgress({...progress,rounds:[...rounds,{answers:[1]}]}),null);
  assert.equal(readProgress({...progress,rounds:[...rounds,rounds[1]]}),null);
});
