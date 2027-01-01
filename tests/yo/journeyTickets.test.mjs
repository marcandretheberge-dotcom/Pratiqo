import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const script=readFileSync(new URL("../../public/voyages/journey.js",import.meta.url),"utf8");
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(week=1,host="semesterWallet",reply=()=>true) {
  const weeks=Array.from({length:16},(_,i)=>({week:i+1,project:(i+1)%4===0,days:[{},{}]}));
  const data={weeks,tickets:{},storageKey:"yopratiqo.semester.montevideo.tickets.v1"};
  let stop=0;
  for(const w of weeks) if(!w.project) data.tickets[w.week]="u"+String(++stop).padStart(2,"0");
  const db={week,log:{},seals:{[week-1]:1}};
  const result={asked:[],started:[],errors:0,valid:true};
  const window={};
  if(host) window[host]={request:async ticket=>{result.asked.push(ticket);return reply()}};
  runInNewContext(script,{window,document:{addEventListener(){},querySelector:()=>null}});
  const journey=window.yoJourney.create({city:"montevideo",data,db,
    valid:()=>result.valid,B:()=>"",p:()=>"",panel:()=>result.errors++,begin:j=>result.started.push(j)});
  return {data,db,window,result,start:(j=0)=>journey.handle("start",String(j)),
    validTicket:()=>window.yoJourney.validTicket(data,week)};
}

test("all twelve tickets match the stop, skipping projects and concurrent taps",async()=>{
  for(const host of ["semesterWallet","semesterHost","yoAccountTrip"]){
    let stop=0;
    for(let n=1;n<=16;n++){
      const f=fixture(n,host);
      if(n%4===0)f.data.tickets[n]="u01"; // Even a stray fare cannot turn a project into a purchase.
      assert.equal(f.validTicket(),true);
      f.start();
      if(n%4)f.start();
      await settle();
      assert.deepEqual(f.result.asked,n%4?["u"+String(++stop).padStart(2,"0")]:[]);
      assert.deepEqual(f.result.started,[0]);
    }
  }
});

test("an omitted or malformed fare cannot make a ticketed lesson free, including on replay",async()=>{
  for(const n of [1,5,15])for(const table of [undefined,null,{},[],{[n]:""},{[n]:"u13"},{[n]:n===1?"u02":"u01"}]){
    const f=fixture(n);
    f.data.tickets=table;
    assert.equal(f.validTicket(),false);
    f.start();
    f.db.log[n+"-0"]={done:true};
    f.start(1);
    await settle();
    assert.deepEqual(f.result,{asked:[],started:[],errors:2,valid:true});
  }
});

test("free samples, free review packs and previously opened local sessions need no new ticket",async()=>{
  for(const key of [undefined,"yopratiqo.semester.bologne.review.v1"]){
    const f=fixture();
    delete f.data.tickets;
    f.data.storageKey=key;
    assert.equal(f.validTicket(),true);
    f.start();
    assert.deepEqual(f.result.started,[0]);
    assert.deepEqual(f.result.asked,[]);
  }
  const f=fixture();
  f.start(1);
  f.start(.5);
  assert.deepEqual(f.result.started,[]);
  f.db.log["1-0"]={done:true};
  f.start();f.start(1);
  assert.deepEqual(f.result.asked,[]);
  assert.deepEqual(f.result.started,[0,1]);
});

test("cancellation, malformed approval, missing wallet and transaction failure never start a lesson",async()=>{
  for(const value of [false,1,"true",{},null,undefined]){
    const f=fixture(1,"semesterWallet",()=>value);
    f.start();await settle();
    assert.deepEqual(f.result.started,[]);
    assert.equal(f.result.errors,value===false?0:1);
  }
  for(const host of [null,"semesterWallet"]){
    const f=fixture(1,host,()=>{throw Error("failed")});
    f.start();await settle();
    assert.deepEqual(f.result.started,[]);
    assert.equal(f.result.errors,1);
  }
});

test("approval is bound to the original account, week, fare, prerequisites and working storage",async()=>{
  for(const change of [
    f=>{f.window.yoAccountTrip={}},
    f=>{f.db.week=1},
    f=>{f.data.tickets[5]="u05"},
    f=>{delete f.db.seals[4]},
    f=>{f.result.valid=false}
  ]){
    const f=fixture(5,"yoAccountTrip");
    f.start();change(f);
    await settle();
    assert.deepEqual(f.result.asked,["u04"]);
    assert.deepEqual(f.result.started,[]);
  }
  const f=fixture(5);
  f.result.valid=false;
  f.start();await settle();
  assert.deepEqual(f.result.asked,[]);
  assert.deepEqual(f.result.started,[]);
});

test("a cancelled request can be retried exactly once and the current account checks a resumed lesson",async()=>{
  let ok=false;
  const f=fixture(1,"yoAccountTrip",()=>ok);
  f.start();await settle();
  ok=true;
  f.start();f.start();await settle();
  f.db.log["1-0"]={done:true};
  f.start(1);await settle();
  assert.deepEqual(f.result.asked,["u01","u01","u01"]);
  assert.deepEqual(f.result.started,[0,1]);
});
