import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { guestSaveKey, seedGuestVisit } from "./journeyVisitFixture.mjs";

const root = fileURLToPath(new URL("../../public/", import.meta.url));
const folder = join(root, "voyages", "dialogues");
const cities = ["bologne", "montevideo"];
const themes = ["cafe", "hotel", "taxi", "restaurant", "ticket", "directions", "shop", "friends"];

function catalogue(city) {
  const window = {};
  const course = join(root, "voyages", city);
  vm.runInNewContext(readFileSync(join(course, "week.js"), "utf8"), {window});
  const file = join(folder, city + ".js");
  const script = readFileSync(file, "utf8");
  assert.doesNotMatch(script, /data:audio|data:image|\.cache|file:\/\/|native\.js|\.semester/);
  vm.runInNewContext(script, {window}, {filename:file});
  return {course, data:window.yoTalkData, week:window.weekData};
}

// Dialogue files live alongside the two previews. Nothing else from a course
// archive, including unused audio, belongs in the public dialogue folder.
test("the dialogue folder contains only the two public manifests and their clips", () => {
  assert.deepEqual(readdirSync(folder).sort(), cities.flatMap(c=>[c,c+".js"]).sort());
});

for (const city of cities) test(city + " · distinct routes and exact recordings for every interlocutor line", () => {
  const {course, data, week} = catalogue(city);
  assert.deepEqual(Object.keys(data).sort(), ["audio","city","scenes"]);
  assert.equal(data.city, city);
  assert.deepEqual(Array.from(data.scenes, scene=>scene.id), themes);
  const lines = new Set();
  const files = new Set();
  const clips = new Set();
  function written(text) {
    assert.ok(typeof text==="string" && text.trim()===text && text.length>0);
    assert.doesNotMatch(text, /[<>{}]|TODO|BROUILLON/);
  }
  function pair(value) {
    assert.ok(Array.isArray(value) && value.length===2);
    value.forEach(written);
  }
  function prompt(ask) {
    pair(ask);
    const text = ask[0];
    assert.ok(text.length<=35, text);
    assert.ok(!lines.has(text), text);
    lines.add(text);
    let path;
    if (Object.hasOwn(data.audio, text)) {
      const url = data.audio[text];
      const prefix = "../dialogues/"+city+"/";
      assert.ok(url.startsWith(prefix), url);
      const name = url.slice(prefix.length);
      assert.match(name, /^[a-f0-9]{12}\.mp3$/);
      files.add(name);
      path=join(folder,city,name);
    } else {
      const id=week.audio[text];
      assert.ok(Number.isInteger(id), "Missing recording for "+text);
      assert.match(week.tracks[id], /^audio\/[a-f0-9]{12}\.mp3$/);
      path=join(course,week.tracks[id]);
    }
    assert.ok(lstatSync(path).isFile());
    const bytes=readFileSync(path);
    assert.ok(bytes.length>1024, "Empty clip for "+text);
    const sha=createHash("sha256").update(bytes).digest("hex");
    assert.ok(path.endsWith(sha.slice(0,12)+".mp3"), "Unexpected audio bytes for "+text);
    assert.ok(!clips.has(sha), "Different prompts share a recording: "+text);
    clips.add(sha);
  }
  for (const scene of data.scenes) {
    written(scene.title);
    written(scene.role);
    prompt(scene.ask);
    assert.equal(scene.paths.length,2);
    assert.notEqual(scene.paths[0].pick[0],scene.paths[1].pick[0]);
    assert.notEqual(scene.paths[0].end,scene.paths[1].end);
    for (const branch of scene.paths) {
      pair(branch.pick);
      written(branch.end);
      assert.equal(branch.turns.length,2);
      for (const turn of branch.turns) {
        prompt(turn.ask);
        written(turn.goal);
        pair(turn.say);
        pair(turn.wrong);
        assert.notEqual(turn.say[0],turn.wrong[0]);
        const count=turn.say[0].split(/\s+/).length;
        assert.ok(count>=3 && count<=7, turn.say[0]);
      }
    }
  }
  assert.equal(lines.size,40);
  assert.ok(Object.keys(data.audio).every(text=>lines.has(text)));
  assert.deepEqual(readdirSync(join(folder,city)).sort(),[...files].sort());
});

if (process.env.REPLY_BROWSER) test("dialogues on a phone · choice, retry, playback and reload",async t=>{
  const {default:send}=await import("next/dist/compiled/send/index.js");
  const {chromium,webkit}=await import("playwright");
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
    const {data,week}=catalogue(city);
    const scene=data.scenes[0];
    const page=await browser.newPage({
      viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true,
      reducedMotion:"reduce",locale:"fr-CA",serviceWorkers:"block"
    });
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
    page.setDefaultTimeout(15000);
    const key=guestSaveKey(city);
    const save={
      week:1, muted:true, log:{}, seals:{}, tests:{},
      cards:{ancien:{box:4,due:12345,fr:"ancien"}}, production:{1:[[0,0,1]]}
    };
    await seedGuestVisit(page);
    await page.addInitScript(({city,key,save})=>{
      localStorage.setItem("yo:departure:v1:"+city,"seen");
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(save));
      window.plays=[];
      for (const event of ["playing","ended","error"]) document.addEventListener(event,e=>{
        const audio=e.target;
        if (audio.tagName==="AUDIO") window.plays.push([event,audio.currentSrc,audio.playbackRate]);
      },true);
    },{city,key,save});
    const button=act=>page.locator('button[data-act="'+act+'"]').first();
    const tap=act=>button(act).tap();
    const fit=async()=>assert.ok(await page.evaluate(()=>
      !document.querySelector("#app :is(input,textarea,[contenteditable=true])") &&
      document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll("main button")].every(b=>{
        const {left,right}=b.getBoundingClientRect();
        return left>=-1 && right<=innerWidth+1;
      })
    ),"Dialogue must fit and require no keyboard");
    const prompt=async text=>{
      assert.ok((await page.locator(".talk-ask").first().textContent()).includes(text),text);
      const src=data.audio[text] ?? week.tracks[week.audio[text]];
      const expected=new URL(src,page.url()).href;
      assert.equal(await page.locator('main .voice [data-act^="play:"]').count(),1);
      assert.equal(await page.locator('main .voice [data-act^="slow:"]').count(),1);
      await fit();
      return expected;
    };
    const playback=async expected=>{
      for (const [cmd,rate] of [["play",1],["slow",0.75]]) {
        await page.evaluate(()=>{ window.plays.length=0; });
        await page.locator('main .voice [data-act^="'+cmd+':"]').first().tap();
        await page.waitForFunction(()=>window.plays.some(([event])=>event==="ended" || event==="error"));
        const events=await page.evaluate(()=>window.plays);
        assert.equal(events[0][0],"playing");
        assert.equal(events.at(-1)[0],"ended");
        assert.ok(events.every(([,url,speed])=>url===expected && speed===rate));
      }
    };
    const solve=async text=>{
      await page.evaluate(text=>{
        const button=act=>document.querySelector('button[data-act="'+act+'"]');
        for (const [n,word] of text.split(" ").entries()) {
          const tile=button("talk-word:"+n);
          if (!tile || tile.textContent.trim()!==word) throw Error("Unexpected tile for "+word);
          if (!tile.disabled) tile.click();
        }
        if (button("talk-check").disabled) throw Error("Cannot check a complete sentence");
        button("talk-check").click();
        if (!document.querySelector("main").textContent.includes(text)) throw Error("Missing response model");
        button("talk-next").click();
      },text);
    };
    await page.goto("http://127.0.0.1:"+server.address().port+"/voyages/"+city+"/index.html");
    for (const [index,branch] of scene.paths.entries()) {
      if (index===1) {
        await page.reload();
        await tap("book");
      }
      await tap("dialogues");
      assert.equal(await page.locator('button[data-act^="talk-open:"]').count(),8);
      await fit();
      await tap("talk-open:0");
      await prompt(scene.ask[0]);
      await tap("talk-pick:"+index);
      const [choice,assembly]=branch.turns;
      const src=await prompt(choice.ask[0]);
      if (index===0) {
        if (width===320) await playback(src);
        await page.reload();
        await tap("dialogues");
        await tap("talk-resume");
        await prompt(choice.ask[0]);
        await tap("talk-choice:1");
        assert.ok((await page.locator("main").textContent()).includes(choice.wrong[1]));
        await prompt(choice.ask[0]);
      }
      await tap("talk-choice:0");
      await tap("talk-next");
      await prompt(assembly.ask[0]);
      assert.ok(await button("talk-check").isDisabled());
      await tap("talk-word:0");
      await tap("talk-undo");
      assert.ok(await button("talk-word:0").isEnabled());
      if (index===1) await tap("talk-hint");
      await solve(assembly.say[0]);
      assert.ok((await page.locator("main").textContent()).includes(branch.end));
      await fit();
      await tap("talk-retry");
      // Exactly one miss in each branch. A clean correction must finish the
      // replay without showing the other turn or changing the scored lesson.
      const missed=index===0?choice:assembly;
      await prompt(missed.ask[0]);
      assert.equal(await page.locator(".meter small").textContent(),"1 / 1");
      assert.equal(await page.locator(".answer span").textContent(),"");
      await solve(missed.say[0]);
      assert.equal(await button("talk-retry").count(),0);
      assert.equal(await button("talk-choice:0").count(),0);
      assert.equal(await button("talk-check").count(),0);
      const {dialogues,...unchanged}=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.deepEqual(dialogues.done,index?[0,1]:[0]);
      assert.deepEqual(dialogues.review,[]);
      assert.equal(dialogues.cursor,null);
      assert.deepEqual(unchanged,save);
    }

    await tap("dialogues");
    await tap("talk-listen");
    assert.equal(await button("talk-listen").getAttribute("aria-pressed"),"true");
    await tap("talk-open:0");
    assert.ok(await page.locator(".talk-ask").isHidden());
    assert.ok(await page.locator(".voice .round").evaluate(b=>document.activeElement===b));
    await tap("talk-reveal");
    assert.ok(await page.locator(".talk-ask").evaluate(b=>document.activeElement===b));
    assert.ok(await page.locator(".talk-ask").isVisible());
    await prompt(scene.ask[0]);
    // After the first run the same route asks for both sentences with tiles.
    // Revealing the text is per prompt, including across corrective redraws.
    await tap("talk-pick:0");
    assert.ok(await page.locator(".talk-ask").isHidden());
    await tap("talk-reveal");
    const retry=scene.paths[0].turns[0];
    const words=retry.say[0].split(" ");
    const distractor=button("talk-word:"+words.length);
    const extra=(await distractor.textContent()).trim();
    assert.ok(await page.locator(".bank .choice").evaluateAll(nodes=>nodes.every(b=>{
      const box=b.getBoundingClientRect();
      return box.width>=44 && box.height>=44;
    })));
    await distractor.tap();
    for(let i=1;i<words.length;i++) await tap("talk-word:"+i);
    await tap("talk-check");
    assert.ok((await page.locator("p.paper").textContent()).includes("« "+extra+" »"));
    assert.ok(await page.locator(".talk-ask").isVisible());
    await tap("talk-hint");
    assert.ok(await page.locator(".talk-ask").isVisible());
    await solve(retry.say[0]);
    assert.ok(await page.locator(".talk-ask").isHidden());
    const suspended=async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).dialogues,key);
    assert.equal((await suspended()).cursor,1);
    await tap("dialogues");
    await tap("talk-mix");
    const seen=new Set();
    for(let i=0;i<3;i++) {
      assert.equal(await page.locator(".meter small").textContent(),(i+1)+" / 3");
      const question=await page.locator(".talk-ask").textContent();
      if(!i) assert.equal(question,retry.ask[0]);
      const chosen=data.scenes.find(s=>s.paths.some(p=>p.turns.some(t=>t.ask[0]===question)));
      assert.ok(chosen && !seen.has(chosen.id));
      seen.add(chosen.id);
      const turn=chosen.paths.flatMap(p=>p.turns).find(t=>t.ask[0]===question);
      await prompt(question);
      if(i===1) await tap("talk-hint");
      await solve(turn.say[0]);
    }
    assert.match(await page.locator("main").textContent(),/2 répliques sur 3 sans erreur ni indice/);
    const mixed=await suspended();
    assert.deepEqual(mixed.done,[0,1]);
    assert.equal(mixed.cursor,1);
    assert.equal(mixed.review.length,1);
    await tap("dialogues");
    await tap("talk-review");
    const id=mixed.review[0];
    const missed=data.scenes[Math.floor(id/4)].paths[Math.floor(id/2)%2].turns[id%2];
    await prompt(missed.ask[0]);
    await solve(missed.say[0]);
    assert.equal((await suspended()).cursor,1);
    assert.deepEqual((await suspended()).review,[]);
    await tap("dialogues");
    await tap("talk-resume");
    await prompt(scene.paths[0].turns[1].ask[0]);
    const {dialogues:state,...rest}=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.equal(state.cursor,1);
    assert.deepEqual(rest,save);
  });
});
