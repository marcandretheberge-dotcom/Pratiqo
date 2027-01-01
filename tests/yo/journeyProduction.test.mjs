import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import { guestSaveKey, seedGuestVisit } from "./journeyVisitFixture.mjs";

const read = name => readFileSync(new URL("../../public/voyages/"+name,import.meta.url),"utf8");
const cities = ["bologne","montevideo"];
const base = () => ({
  week:1, muted:true, log:{}, seals:{}, tests:{},
  cards:{ancien:{box:4,due:12345,fr:"ancien"}}, practice:{v:1,sets:[2],rounds:[]}
});

// Exercise the exact public scripts with only the mutable answer controls mocked.
// No course answers or recordings from later weeks belong in this repository.
function open(city,src=read(city+"/week.js"),saved,storage) {
  let html="", buttons=[], nodes={}, entries=0;
  const main={
    querySelector:s=>nodes[s]??={},
    querySelectorAll:s=>{ assert.equal(s,".bank button"); return buttons; },
  };
  const ctx=vm.createContext({window:{},document:{querySelector:s=>s==="main.production"?main:null}});
  for (const script of [src,read("journey.js"),read("production.js")]) vm.runInContext(script,ctx);
  const data=ctx.window.weekData, db=saved||base();
  let writes=0;
  const B=(act,body)=>'<button data-act="'+act+'">'+body+'</button>';
  const game=ctx.window.yoProduction.create({
    city,data,db, B,lead:B,line:(key,icon,title,body)=>B(key,title+body),
    save:saved ? (progress,calendar)=>{
      assert.equal(progress,false);
      assert.equal(calendar,false);
      writes++;
    } : undefined,
    currentSave:()=>storage!=="stale" && !(storage==="unavailable" && writes),I:x=>x,p:x=>x,esc:x=>x,
    frame(value) {
      html=value;
      assert.doesNotMatch(html,/<textarea|<input|BROUILLON/);
      nodes={};
      buttons=[...html.matchAll(/data-act="prod-tile:(\d+)"><span lang="\w+">([^<]+)<\/span>/g)]
        .map(([,n,word])=>({act:"prod-tile:"+n,word}));
    },
    player(text) {
      assert.ok(Number.isInteger(data.audio[text]) && data.tracks[data.audio[text]],"missing exact recording");
      return "<audio>"+text+"</audio>";
    },
    shuffle:values=>values.slice(),enter:()=>entries++,book:()=>{html="Carnet";},
  });
  const week=()=>data.weeks[db.week-1];
  function click(act) {
    const [cmd,arg]=act.split(":");
    assert.equal(game.handle(cmd,arg,week()),true);
  }
  return {
    data,db,game,click,week,html:()=>html,entries:()=>entries,writes:()=>writes,tiles:()=>buttons,
    answer:()=>nodes[".answer span"]?.textContent || "",
    full:()=>nodes['[data-act="prod-check"]'].disabled===false,
  };
}

function round(o) {
  const before=JSON.stringify(o.db);
  assert.match(o.game.entry(o.week()),/data-act="production"/);
  assert.match(o.game.entry(o.week(),true),/data-act="production"/);
  o.click("production");
  for(let i=0;i<3;i++) {
    assert.match(o.html(),/data-reaction="thinking"/);
    assert.doesNotMatch(o.html(),/<audio>/);
    assert.equal(!!o.answer(),i===0);
    assert.ok(o.html().includes(["premier mot","commence par","de mémoire"][i]));
    const buttons=o.tiles();
    for (const button of buttons.slice(0,buttons.length-i)) o.click(button.act);
    assert.ok(o.full());
    const answer=o.answer();
    o.click("prod-check");
    assert.match(o.html(),/data-reaction="proud"/);
    assert.ok(o.html().includes("<audio>"+answer+"</audio>"));
    o.click("prod-next");
  }
  assert.match(o.html(),/3 sur 3 au premier essai/);
  assert.match(o.html(),/data-reaction="joy"/);
  assert.equal(JSON.stringify(o.db),before);
}

for (const city of cities) {
  test(city+" · three touch replies fade cues, play exact models and preserve the entire save",()=>{
    const o=open(city);
    round(o);
    o.click("prod-again");
    assert.equal(o.entries(),2);
    assert.match(o.html(),/premier mot/);
    const initial=o.html();
    o.game.reset();
    o.click("prod-hint");
    assert.equal(o.html(),initial);
  });

  test(city+" · retry keeps the correct prefix, undo and hints cannot double-count",()=>{
    const o=open(city);
    o.click("production");
    const heading=o.html(), first=o.answer();
    o.click("prod-next");
    o.click("prod-tile:9999");
    o.click("prod-check");
    assert.equal(o.html(),heading);
    o.click("prod-tile:0");
    const once=o.answer();
    o.click("prod-tile:0");
    assert.equal(o.answer(),once);
    o.click("prod-undo");
    assert.equal(o.answer(),first);
    for(const button of [...o.tiles()].reverse()) o.click(button.act);
    o.click("prod-check");
    assert.match(o.html(),/data-reaction="retry"/);
    assert.equal(o.answer(),first);
    for(let i=0;i<3;i++){
      for(let n=0;n<8 && !o.full();n++) o.click("prod-hint");
      assert.ok(o.full());
      o.click("prod-check");
      assert.match(o.html(),/data-reaction="proud"/);
      o.click("prod-check");
      o.click("prod-next");
    }
    assert.match(o.html(),/0 sur 3 au premier essai/);
    assert.equal(o.html().match(/<audio>/g).length,3);
    assert.deepEqual(o.db,base());
  });

  test(city+" · ticket, missing files, current week and stamp checks apply to both entry and action",()=>{
    const o=open(city);
    const locked=()=>{
      assert.equal(o.game.entry(o.week()),"");
      o.click("production");
      assert.equal(o.entries(),0);
    };
    o.data.tickets={1:"u01"};
    locked();
    o.db.log["1-0"]={done:false,i:0,notes:{0:"BROUILLON"}};
    o.data.tickets[1]="u02";
    locked();
    o.data.tickets[1]="u01";
    assert.equal(o.game.entry({...o.week()}),"");
    const tracks=o.data.tracks;
    o.data.tracks=[];
    locked();
    o.data.tracks=tracks;
    o.click("production");
    assert.equal(o.entries(),1);
    delete o.db.log["1-0"];
    o.click("prod-hint");
    assert.equal(o.html(),"Carnet");
    assert.equal(o.game.handle("home",undefined,o.week()),false);
  });

  test(city+" · a free project uses only its own recorded review prompts, including repeated words",()=>{
    const o=open(city);
    o.data.tickets={1:"u01",2:"u02",3:"u03"};
    o.data.weeks.push({week:2},{week:3},{week:4,project:true,city:"Projet"});
    o.db.week=4;
    const words=["A B C","D D E","F G H"];
    const prompts=words.map((text,i)=>{
      o.data.audio[text]=o.data.tracks.push("project"+i+".mp3")-1;
      return {phrase:true,keys:[text],q:"Consigne "+i};
    });
    o.data.semester=[[],[],[],[[{kind:"note",q:"BROUILLON"},...prompts]]];
    assert.equal(o.game.entry(o.week()),"");
    o.click("production");
    assert.equal(o.entries(),0);
    o.db.seals={1:1,2:2,3:3};
    round(o);
  });

  // The test shuffle keeps tiles in authored order with distractors at the end.
  // Complete a round without reading the model or taking a hint.
  function solve(o) {
    for (const button of o.tiles()) {
      if (o.full()) break;
      if (!button.disabled) o.click(button.act);
    }
    const answer=o.answer();
    o.click("prod-check");
    assert.match(o.html(),/data-reaction="proud"/);
    assert.ok(o.html().includes("<audio>"+answer+"</audio>"));
    o.click("prod-next");
    return answer;
  }

  test(city+" · recorded scenes rotate before repeating, even across page reloads",()=>{
    const expected=city==="bologne"?24:12;
    const db=base(), used=new Set();
    for(let n=0;n<expected;n+=3) {
      const o=open(city,undefined,db);
      o.click("production");
      for(let i=0;i<3;i++) {
        const sentence=solve(o);
        assert.ok(!used.has(sentence));
        used.add(sentence);
      }
      assert.match(o.html(),/3 sur 3 au premier essai/);
      assert.doesNotMatch(o.html(),/prod-retry/);
      assert.equal(o.writes(),3);
    }
    assert.equal(used.size,expected);
    assert.equal(db.production[1].length,expected);
    assert.ok(db.production[1].every(row=>row.length===3 && row.every(Number.isInteger)));
    const again=open(city,undefined,db);
    again.click("production");
    assert.equal(again.answer(),"");
    for (let i=0;i<3;i++) solve(again);
    assert.equal(db.production[1].length,expected);
    const {production,...other}=db;
    assert.deepEqual(other,base());
  });

  test(city+" · retry focuses on one missed reply, can shrink to zero and stays local",()=>{
    const db=base(), o=open(city,undefined,db);
    o.click("production");
    solve(o);
    o.click("prod-hint");
    const trouble=solve(o);
    solve(o);
    assert.match(o.html(),/2 sur 3 au premier essai/);
    assert.match(o.html(),/Reprendre ma réplique/);
    assert.equal(o.writes(),3);
    o.click("prod-retry");
    assert.match(o.html(),/1 \/ 1/);
    assert.match(o.html(),/À reprendre/);
    assert.equal(o.answer(),"");
    assert.equal(solve(o),trouble);
    assert.match(o.html(),/1 sur 1 au premier essai/);
    assert.doesNotMatch(o.html(),/data-act="prod-retry"/);
    assert.equal(o.writes(),4);
    const next=open(city,undefined,db);
    next.click("production");
    assert.doesNotMatch(next.html(),/À reprendre/);
    assert.notEqual(solve(next),trouble);
    assert.ok(db.production[1].every(row=>row[2]===0));
  });

  test(city+" · persist a mistake immediately, carry it across exit, reserve a fresh turn",()=>{
    const db=base(), o=open(city,undefined,db);
    o.click("production");
    for(const button of [...o.tiles()].reverse()) o.click(button.act);
    o.click("prod-check");
    assert.equal(o.writes(),1);
    const before=JSON.stringify(db);
    o.game.reset();
    o.click("prod-check");
    assert.equal(JSON.stringify(db),before);
    const resumed=open(city,undefined,db);
    assert.match(resumed.game.entry(resumed.week()),/dont 1 à reprendre/);
    resumed.click("production");
    assert.equal(resumed.answer(),"");
    assert.match(resumed.html(),/À reprendre/);
    for(let n=0;n<3;n++){
      resumed.click("prod-hint");
      solve(resumed);
    }
    assert.equal(db.production[1].filter(row=>row[2]===1).length,3);
    resumed.click("prod-again");
    for (let i=0;i<2;i++) {
      assert.match(resumed.html(),/À reprendre/);
      solve(resumed);
    }
    assert.doesNotMatch(resumed.html(),/À reprendre/);
    solve(resumed);
    assert.equal(db.production[1].length,4);
  });

  test(city+" · completed lesson errors and hints return once, never notes or unrelated answers",()=>{
    const db=base(), o=open(city,undefined,db);
    const expected=city==="bologne"?"Sono sotto i portici.":"Estoy en la puerta del Palacio Salvo.";
    const steps=o.data.sessions;
    const j=steps.findIndex(steps=>steps.some(s=>s.keys?.[0]===expected));
    assert.ok(j>=0);
    const index=steps[j].findIndex(s=>s.keys?.[0]===expected);
    const r=db.log["1-"+j]={done:false,i:steps[j].length,missed:[index],help:{},notes:{0:"BROUILLON"},text:{0:"BROUILLON"}};
    o.click("production");
    assert.doesNotMatch(o.html(),/À reprendre/);
    o.game.reset();
    r.done=true;
    const original=JSON.stringify(db.log);
    o.click("production");
    assert.match(o.html(),/À reprendre/);
    assert.equal(solve(o),expected);
    assert.equal(original,JSON.stringify(db.log));
    o.game.reset();
    o.click("production");
    assert.doesNotMatch(o.html(),/À reprendre/);
    const day=(j+1)%5;
    steps[day]=[{kind:"note",keys:["BROUILLON"]},{kind:"tiles",keys:[expected]}];
    db.log["1-"+day]={done:true,i:2,missed:[0],help:{1:true}};
    o.game.reset();
    o.click("production");
    assert.match(o.html(),/À reprendre/);
    assert.equal(solve(o),expected);
    assert.equal(JSON.stringify(db.production).includes(expected),false);
  });

  test(city+" · stale, full and unavailable saves keep a session-only retry without overwriting",()=>{
    for(const kind of ["stale","full","unavailable"]) {
      const db=base();
      if(kind==="full") db.buffer="a".repeat(495000);
      const original=JSON.stringify(db);
      const o=open(city,undefined,db,kind);
      o.click("production");
      o.click("prod-hint");
      solve(o);
      solve(o);
      solve(o);
      assert.match(o.html(),/fermeture du voyage/);
      assert.equal(JSON.stringify(db),original);
      assert.equal(o.writes(),kind==="unavailable"?1:0);
      o.game.reset();
      o.click("production");
      assert.match(o.html(),/À reprendre/);
    }
  });

  test(city+" · malformed or unrelated history cannot add a model",()=>{
    const db=base();
    db.production={1:[[-1,0,1],[555555,0,1],["BROUILLON",0,1],null,[0,33,1],[0,0,2]],2:[[0,0,1]]};
    const o=open(city,undefined,db);
    o.click("production");
    assert.doesNotMatch(o.html(),/À reprendre/);
    solve(o);
    assert.equal(db.production[1].length,1);
    assert.deepEqual(db.production[2],[[0,0,1]]);
  });

  if (process.env.YO_SEMESTER_ROOT) test(city+" · all 16 on-device stops",()=>{
    const o=open(city,readFileSync(join(process.env.YO_SEMESTER_ROOT,city,"native.js"),"utf8"));
    assert.equal(o.data.weeks.length,16);
    for (const w of o.data.weeks) {
      o.db.week=w.week;
      if (!w.project) {
        assert.equal(o.game.entry(w),"");
        o.db.log[w.week+"-0"]={done:false,i:0};
      }
      round(o);
      o.db.seals[w.week]=1;
    }
  });
}

// The mobile CI matrix sets REPLY_BROWSER. Keep the data checks runnable on
// developer machines that do not have Playwright browser binaries installed.
if (process.env.REPLY_BROWSER) test("tap replies from home and the Carnet in both public journeys",async t=>{
  const {createServer}=await import("node:http");
  const {once}=await import("node:events");
  const {fileURLToPath}=await import("node:url");
  const {default:send}=await import("next/dist/compiled/send/index.js");
  const {chromium,webkit}=await import("playwright");
  const root=fileURLToPath(new URL("../../public/",import.meta.url));
  const server=createServer((req,res)=>{
    const path=new URL(req.url,"http://localhost").pathname;
    if (!path.startsWith("/voyages/") && !path.startsWith("/companion/")) return res.writeHead(404).end();
    send(req,path,{root}).pipe(res);
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const engine=process.env.REPLY_BROWSER==="webkit" ? webkit : chromium;
  const browser=await engine.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH});
  t.after(()=>browser.close());
  for (const city of cities) for (const width of [320,390]) await t.test(city+" at "+width,async t=>{
    const page=await browser.newPage({
      viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true,reducedMotion:"reduce",locale:"fr-CA",
    });
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
    page.setDefaultTimeout(12000);
    const key=guestSaveKey(city);
    await seedGuestVisit(page);
    await page.addInitScript(([city,key,save])=>{
      localStorage.setItem("yo:departure:v1:"+city,"seen");
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(save));
    },[city,key,base()]);
    const tap=act=>page.locator('button[data-act="'+act+'"]').first().tap();
    const fit=async()=>{
      assert.equal(await page.locator("textarea,input").count(),0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
        [...document.querySelectorAll("main button")].every(b=>b.getBoundingClientRect().right<=innerWidth+1)));
    };
    await page.goto("http://127.0.0.1:"+server.address().port+"/voyages/"+city+"/index.html");
    await tap("production");
    await fit();
    await tap("home");
    await tap("book");
    await tap("production");
    for(let i=0;i<3;i++) {
      const before=await page.locator(".answer span").textContent();
      assert.equal(!!before,i===0);
      await tap("prod-tile:0");
      await tap("prod-undo");
      assert.equal(await page.locator(".answer span").textContent(),before);
      await tap("prod-hint");
      await page.evaluate(()=>{
        for(let n=0;n<8 && document.querySelector('[data-act="prod-check"]').disabled;n++)
          document.querySelector('[data-act="prod-hint"]').click();
      });
      await fit();
      const text=await page.locator(".answer span").textContent();
      await tap("prod-check");
      assert.equal(await page.locator(".practice-guide").getAttribute("data-reaction"),"proud");
      assert.equal(await page.locator(".recap-answer span").textContent(),text);
      assert.ok(await page.evaluate(s=>+document.querySelector(".voice").dataset.track===window.weekData.audio[s],text));
      await fit();
      await tap("prod-next");
    }
    assert.equal(await page.locator(".practice-guide").getAttribute("data-reaction"),"encourage");
    await tap("prod-retry");
    assert.equal(await page.locator(".answer span").textContent(),"");
    assert.match(await page.locator(".production .k").textContent(),/À reprendre/);
    await page.reload();
    await tap("book");
    assert.match(await page.locator('[data-act="production"]').textContent(),/dont 2 à reprendre/);
    await tap("production");
    assert.equal(await page.locator(".answer span").textContent(),"");
    assert.match(await page.locator(".production .k").textContent(),/À reprendre/);
    await fit();
    await tap("book");
    const {production,...rest}=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(production[1].length,3);
    assert.ok(production[1].every(row=>row[2]===1));
    assert.deepEqual(rest,base());
  });
});
