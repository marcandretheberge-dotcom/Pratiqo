import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { packs, readProgressMessage } from "../src/offline/library";
import { missionDocument } from "../src/offline/document";
import { fieldMissions } from "../../../lib/yo/scenarios/fieldMissions";
import { hotel } from "../../../lib/yo/scenarios/checkIn";
import { answer } from "../../../lib/yo/train/mission";

async function run(){
 const types:Record<string,string>={mp3:"audio/mpeg",png:"image/png",webp:"image/webp",woff2:"font/woff2"};
 for(const p of packs){
  const media=Object.fromEntries(p.files.map(f=>[f.name,"data:"+types[f.name.split(".").pop()!]+";base64,"+readFileSync(f.path).toString("base64")]));
  const memory:Record<string,string>={[p.key+".lang"]:"en"};
  for(let launch=0;launch<2;launch++){
   const browser=await chromium.launch();
   try{
    const ctx=await browser.newContext({offline:true,viewport:{width:390,height:844},locale:"en"});
    const page=await ctx.newPage(),errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    await page.exposeFunction("nativePost",(raw:string)=>{const m=readProgressMessage(raw,p);if(m)memory[m.key]=m.value;});
    await page.evaluate("window.ReactNativeWebView={postMessage:raw=>window.nativePost(raw)}");
    await page.setContent(missionDocument(p,media,memory));
    await page.getByRole("heading",{level:1}).waitFor();
    await page.waitForFunction(()=>/Available offline|Disponible hors ligne|Disponible sin conexi/.test(document.querySelector("footer")?.textContent??""),undefined,{timeout:5000})
      .catch(async()=>{throw Error(p.id+" offline badge: "+await page.locator("footer").innerText()+"; "+errors.join("; "));});
    const beat=(p.id==="es-hotel"?hotel:fieldMissions.find(m=>m.id===p.id))?.visits.guided.beats;
    if(!launch){
      const correct=p.id==="it-bologna"?answer("guided",0):beat![0].answer;
      if(beat && "clip" in beat[0].prompt)await page.getByRole("button",{name:"Listen",exact:true}).click();
      await page.getByRole("button",{name:correct,exact:false}).first().click();
      await page.waitForFunction(()=>JSON.parse((window as unknown as {__yoStorage:Storage;__yoMissionKey:string}).__yoStorage.getItem((window as unknown as {__yoMissionKey:string}).__yoMissionKey)!).version===1);
      await page.waitForTimeout(100);assert.ok(memory[p.key]);
    }else{
      assert.equal(typeof JSON.parse(memory[p.key]).guided==="number"?JSON.parse(memory[p.key]).guided:JSON.parse(memory[p.key]).guided.step,1);
      if(beat)await page.getByRole("heading",{name:beat[1].task.en}).waitFor();
      const audio=Object.keys(media).find(n=>n.endsWith(".mp3"))!;
      await page.getByRole("heading",{level:1}).click();
      assert.ok(await page.evaluate(`(async()=>{const a=new Audio(window.__yoMedia[${JSON.stringify(audio)}]);await a.play();await new Promise((r,j)=>{a.onended=r;a.onerror=j});return a.duration>0})()`));
    }
    assert.deepEqual(errors,[]);
   }finally{await browser.close();}
  }
  console.log(p.id,"fresh browser, saved step, offline audio: PASS");
 }
}
void run().catch(e=>{console.error(e);process.exitCode=1;});
