// Local-only visual and geometry regression. Run with node --import tsx.
import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {chromium} from "playwright";
const require=createRequire(import.meta.url);
const {introCourses}=require("../../lib/yo/shared/course.ts");
const {freshIntro,introKey}=require("../../lib/yo/shared/state.ts");
const {courseSteps}=require("../../lib/yo/shared/steps.ts");
const slug=process.argv[4]??"espagnol",spanish=slug==="espagnol";
const course=introCourses.find(c=>c.slug===slug), key=introKey(course.language);
const mode=slug==="francais-quebec"||spanish?"ferry":slug==="portugais-bresil"?"flight":"rail";
const url=new URL("/yo/langues/"+slug+"/demarrer?lang=fr",process.argv[2]??"http://127.0.0.1:55963");
assert.equal(url.hostname,"127.0.0.1");
const output=process.argv[3];if(output)mkdirSync(output,{recursive:true});
const state={...freshIntro(course),profile:{entry:2,experience:"some",goal:"travel",minutes:30},visited:courseSteps(course).map(s=>s.id)};
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===url.origin?route.continue():route.abort());
 await page.addInitScript(([k,s])=>{if(!localStorage[k])localStorage[k]=JSON.stringify(s);},[key,state]);
 const errors=[];page.on("pageerror",err=>errors.push(err.message));
 assert.equal((await page.goto(url.href,{waitUntil:"domcontentloaded"})).status(),200);
 const map=page.locator("[data-shared-world-map]"),sheet=map.locator(".yo-shared-atlas"),pick=map.getByRole("combobox");
 await pick.waitFor();
 const original=await page.evaluate(k=>localStorage[k],key),guide=await map.getAttribute("data-canonical-guide");
 const stops=spanish?[3,3,4,4,2]:[3,3,4];
 assert.equal(await pick.locator("option").count(),stops.length);
 for(let i=0;i<stops.length;i++){
   await pick.selectOption(String(i));
   const nodes=sheet.locator("li button");
   assert.equal(await nodes.count(),stops[i]);
   if(!spanish)assert.equal(await sheet.locator('[data-regional-plate] [data-city-print]').count(),i===1?2:1);
   assert.equal(await sheet.getAttribute("data-journey-plate"),String(i+1));
   assert.ok(await nodes.evaluateAll(items=>items.every(el=>{
     const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&el.textContent.trim()===""&&!!el.getAttribute("aria-label");
   })));
   const land=await sheet.evaluate(el=>{
     const bank=el.querySelector("[data-bank]"),roads=Array.from(el.querySelectorAll('[data-leg-mode="walk"] path:first-child'));
     return roads.every(p=>Array.from({length:151},(_,i)=>bank?.isPointInFill(p.getPointAtLength(p.getTotalLength()*i/150))).every(Boolean));
   });assert.ok(land,"walking on water: card "+(i+1));
   if(i===1){
     if(mode==="ferry"){
       const water=await sheet.evaluate(el=>{const p=el.querySelector('[data-leg-mode="ferry"] path'),bank=el.querySelector("[data-bank]");return !bank.isPointInFill(p.getPointAtLength(p.getTotalLength()/2));});assert.ok(water);
     }
     await nodes.nth(2).click();await sheet.locator('[data-transport="'+mode+'"]').waitFor();
     await nodes.first().click();
     await sheet.locator('[data-transport="walk"][data-motion="idle"][data-destination-index="0"]').waitFor();
   }
   if(i===3){
     await nodes.nth(1).click();await sheet.locator('[data-transport="flight"]').waitFor();
     await sheet.locator('[data-motion="idle"][data-transport="walk"]').waitFor();
   }
   await page.emulateMedia({reducedMotion:"reduce"});
   if(i===0){await nodes.nth(1).click();await sheet.locator('[data-destination-index="1.5"][data-reduced="true"]').waitFor();}
   if(output)await sheet.screenshot({path:path.join(output,`carte-${i+1}.png`)});
   await page.emulateMedia({reducedMotion:"no-preference"});
   assert.equal(await map.getAttribute("data-canonical-guide"),guide);
 }
 assert.equal(await page.evaluate(k=>localStorage[k],key),original);
 assert.equal(page.url(),url.href);assert.deepEqual(errors,[]);
 await page.setViewportSize({width:1280,height:900});await pick.selectOption("0");
 if(output)await map.screenshot({path:path.join(output,"ordinateur.png")});
 const beginner={...freshIntro(course),profile:{...state.profile,entry:0,experience:"new"}};
 await page.evaluate(([key,value])=>{localStorage.clear();sessionStorage.clear();localStorage["pratiqo.learning-owner.v1"] ||= "visitor"; if(!/pratiqo_guest=/.test(document.cookie)) document.cookie="pratiqo_guest=planted-visit; path=/"; localStorage["pratiqo.learning-guest.v1"] ||= JSON.stringify({session:/pratiqo_guest=([^;]+)/.exec(document.cookie)[1],at:Date.now(),asked:""});localStorage.setItem(key,JSON.stringify(value));},[key,beginner]);
 await page.setViewportSize({width:320,height:740});await page.reload({waitUntil:"domcontentloaded"});
 const skip=page.locator(".yo-film-skip").first();await page.addLocatorHandler(skip,()=>skip.click());
 await pick.selectOption("1");assert.equal(await sheet.locator("li button:not(:disabled)").count(),0);
 assert.equal(await map.locator(".yo-shared-continue").count(),0);
 assert.ok(await sheet.evaluate(el=>el.getBoundingClientRect().right<=window.innerWidth));
 if(output)await sheet.screenshot({path:path.join(output,"debutant-verrouille.png")});
 console.log("PASS",slug,stops.length,"plates; land geometry, transport, retargeting, reduced motion, locked stops, touch targets and unchanged progress");
}finally{await browser.close();}
