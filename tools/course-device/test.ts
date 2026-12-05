import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import {mkdtempSync,symlinkSync,unlinkSync,rmdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {chromium} from "playwright";
import {specs,work} from "./recordings";
import {safeKey,courseNamespace} from "../../apps/mobile/src/offline/italian/stateKeys";
import {foundationContent} from "../../lib/yo/foundations/catalog.server";
import {foundationSettings,isNewFoundationLanguage} from "../../lib/yo/foundations/experience";
import {emptyCourseProgress,recordCourseAssessment} from "../../lib/yo/italian/course/courseProgress";
import {germanCatalog,germanCourseUnits} from "../../lib/yo/german/courseData";
import {GERMAN_PROGRESS_KEY} from "../../lib/yo/german/courseLogic";
import {portugueseCatalog,portugueseCourseUnits} from "../../lib/yo/portuguese/courseData";
import {PORTUGUESE_PROGRESS_KEY} from "../../lib/yo/portuguese/courseLogic";
import {japaneseCourseUnits} from "../../lib/yo/japaneseCourse";
import {emptyJapaneseProgress,recordJapaneseResult,japaneseUnitPracticeIds,JAPANESE_PROGRESS_KEY} from "../../lib/yo/japaneseCourseProgress";
import {mandarinUnits} from "../../lib/yo/mandarin/course";
import {emptyProgress,MANDARIN_PROGRESS_KEY} from "../../lib/yo/mandarin/progress";
import {testMontevideo} from "./test-montevideo";
import {checkSpanishScene} from "./test-scene";
import {parseReviewAttempt} from "../../lib/yo/review/state";
function checkpoint(language:string){
  if(language==="ja")return {[JAPANESE_PROGRESS_KEY]:JSON.stringify(japaneseUnitPracticeIds(japaneseCourseUnits[0]).reduce((p,id)=>recordJapaneseResult(p,id,true,false),emptyJapaneseProgress()))};
  if(language==="zh"){const p=emptyProgress();for(const e of mandarinUnits[0].exercises)p.results[e.id]={attempts:1,passed:true,independent:true,review:false};return {[MANDARIN_PROGRESS_KEY]:JSON.stringify(p)};}
  const {catalog,units}=isNewFoundationLanguage(language)?foundationContent(language):language==="de"?{catalog:germanCatalog,units:germanCourseUnits}:{catalog:portugueseCatalog,units:portugueseCourseUnits};
  const key=isNewFoundationLanguage(language)?foundationSettings[language].progressKey:language==="de"?GERMAN_PROGRESS_KEY:PORTUGUESE_PROGRESS_KEY;
  const quiz=units[0].quiz;return {[key]:JSON.stringify(recordCourseAssessment(emptyCourseProgress(),catalog,quiz.id,quiz.questions.length,quiz.questions.length,false))};
}
async function test(s:typeof specs[number]){
  const state:Record<string,string>={},failures:string[]=[];
  // Keep Chromium's Windows file URLs below MAX_PATH, like an app-private directory on a phone.
  const temp=mkdtempSync(path.join(tmpdir(),"yo417-")),site=path.join(temp,"c");
  symlinkSync(path.join(work,s.slug),site,"junction");
  try{
  async function launch(){
    const browser=await chromium.launch();
    try{
      const page=await browser.newPage({viewport:{width:390,height:844},offline:true,reducedMotion:"reduce"});
      const skip=page.locator(".yo-film-skip").first();
      await page.addLocatorHandler(skip,()=>skip.click());
      page.setDefaultTimeout(10000);
      page.on("pageerror",e=>failures.push(e.message));
      page.on("request",r=>{if(/^https?:/.test(r.url()))failures.push(r.url());});
      page.on("requestfailed",r=>{if(r.failure()?.errorText.includes("FILE_NOT_FOUND"))failures.push(r.url());});
      await page.exposeFunction("receive",(raw:string)=>{const m=JSON.parse(raw);if(m.type==="store"){if(!safeKey(m.key)){failures.push("Invalid native progress key: "+m.key);return;}if(m.value===null)delete state[m.key];else state[m.key]=m.value;}else if(m.type==="routeError")failures.push("route");});
      await page.addInitScript({content:'window.ReactNativeWebView={postMessage:s=>window.receive(s)};window.Audio=new Proxy(window.Audio,{construct(T,args){const a=Reflect.construct(T,args);a.ontimeupdate=()=>{if(a.currentTime>0)document.body.dataset.heard=a.currentSrc};return a;}});'});
      await page.goto(pathToFileURL(path.join(site,"index.html")).href,{waitUntil:"commit",timeout:30000});
      await page.waitForFunction(()=>typeof window.startOfflineCourse==="function",undefined,{timeout:30000});
      await page.evaluate(saved=>window.startOfflineCourse(saved),state);
      return {browser,page};
    }catch(e){await browser.close();throw e;}
  }
  const first=await launch();
  try{
    await first.page.locator('[data-journey-unit][data-unlocked="false"] button').first().waitFor();
    assert.ok(await first.page.locator('[data-journey-unit][data-unlocked="false"] button').first().isDisabled());
  }finally{await first.browser.close();}
  if(s.language==="es"){
    await testMontevideo(launch,state);
    const saved={...state},session=await launch();
    try{
      await session.page.locator(".yo-shared-continue").click();
      await checkSpanishScene(session.page, async ()=>JSON.parse(state[foundationSettings.es.progressKey]??"{}").activities?.["esf-u01-l01-dialogue"]);
      await session.browser.close();
      const resumed=await launch();
      try {
        const keys=Object.keys(state).filter(k=>k.startsWith("yo.review.v1.es."));
        const values=await resumed.page.evaluate(keys=>keys.map(k=>window.italianStore.getItem(k)),keys);
        const attempts=keys.map((key,i)=>parseReviewAttempt(values[i],key,"es"))
          .filter(a=>a?.itemId==="course:u01:esf-u01-l01:esf-u01-l01-dialogue");
        assert.deepEqual(attempts.map(a=>[a!.correct,a!.assisted]),[[false,false],[true,true]]);
        console.log("Spanish dialogue: two checked replies and review receipts after cold start: PASS");
      } finally {await resumed.browser.close();}
    }finally{
      await session.browser.close();
      for(const key of Object.keys(state))delete state[key];
      Object.assign(state,saved);
    }
  }
  Object.assign(state,checkpoint(s.language));
  const browse=await launch();
  try{
    const city=browse.page.locator('[data-journey-unit="'+s.ids[0]+'"] button');
    await city.click();
    await browse.page.waitForFunction(id=>{
      const map=document.querySelector("[data-shared-world-map]");if(!map)return false;
      const raw=window.italianStore.getItem("yo.map-view.v2."+map.getAttribute("data-shared-world-map"));
      return !!raw&&JSON.parse(raw).destinationId===id&&JSON.parse(raw).position===0;
    },s.ids[0]);
  }finally{await browse.browser.close();}
  const second=await launch();let marker="";
  try{
    const city=(id:string)=>second.page.locator('[data-journey-unit="'+id+'"] button');
    await city(s.ids[1]).waitFor();
    assert.equal(await second.page.locator("[data-shared-world-map]").getAttribute("data-selected-destination"),s.ids[0]);
    assert.equal(await second.page.locator("[data-shared-world-map]").getAttribute("data-canonical-guide"),s.ids[1]);
    await city(s.ids[1]).click();
    assert.equal(await second.page.locator("[data-shared-world-map]").getAttribute("data-selected-destination"),s.ids[1]);
    await second.page.locator(".yo-shared-continue").click();
    const east=["ja","zh"].includes(s.language);
    const stage=east?second.page.getByRole("button",{name:"Suivant",exact:true}).last():second.page.getByRole("button",{name:/^2\. /}).last();
    await stage.click();await second.page.waitForFunction(()=>!document.querySelector("[data-shared-world-map]"));
    if(!east)await second.page.getByRole("button",{name:"Retourner la carte"}).first().click();
    const listen=second.page.getByRole("button",{name:/^Écouter|^Écoute /}).filter({visible:true}).first();
    await listen.click();await second.page.waitForFunction(()=>document.body.dataset.heard?.startsWith("file:"));
    if(s.language==="zh"){
      const menu=second.page.getByRole("combobox",{name:"Étape"});
      await menu.selectOption({label:await menu.getByRole("option",{name:/Traits chinois/i}).innerText()});
      await second.page.getByRole("button",{name:"Trait suivant"}).click();
      await second.page.locator('svg[aria-label*="2/"]').waitFor();
    }
    marker=await second.page.locator("h1,h2,h3,button[aria-current=step]").filter({visible:true}).allTextContents().then(t=>t.join("|"));
    assert.ok(marker);assert.ok(state["offline.course.route"]?.includes("/"+s.ids[1]));
  }catch(e){console.error(s.slug,failures, (await second.page.locator("body").innerText()).slice(0,1250));throw e;}finally{await second.browser.close();}
  const last=await launch();
  try{
    await last.page.waitForFunction(expected=>[...document.querySelectorAll("h1,h2,h3,button[aria-current=step]")].filter(el=>el.getClientRects().length).map(el=>el.textContent).join("|")===expected,marker);
    assert.deepEqual([...new Set(failures)],[]);console.log(s.slug,"locked beginner map; earned second city; saved stage; local audio; cold relaunch: PASS");
  }finally{await last.browser.close();}
  }finally{unlinkSync(site);rmdirSync(temp);}
}
async function main(){
  assert.equal(new Set([courseNamespace({}),...specs.map(s=>courseNamespace({id:s.slug+"-course"}))]).size,8);
  for(const key of ["unrelated/a","yo.review.v1.es.a/../b","yo.review.v1.es.a/%2Fb","yo.review.v1.xx.a/b"])
    assert.equal(safeKey(key),false);
  for(const s of specs.filter(s=>!process.argv[2]||process.argv[2]===s.slug)){
    try{await test(s);}catch(e){console.error(s.slug,e);process.exitCode=1;}
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
