import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
import {italianViolettaPath} from "../../lib/yo/audio/italianPremium";
import {personalizedItalianCatalog as catalog,personalizedItalianLegacyUnits,personalizedItalianUnits} from "../../lib/yo/personalized/courseData";
import {italianInterestAllUnits} from "../../lib/yo/italian/interests/unitOne";
import {ITALIAN_INTEREST_SELECTION_KEY,parseItalianInterestSelection,selectedItalianUnitOne,projectItalianUnitOne} from "../../lib/yo/italian/interests/selection";
import {emptyCourseProgress,recordCourseAssessment} from "../../lib/yo/italian/course/courseProgress";
import {profileKey,GUIDED_PROGRESS_KEY} from "../../lib/yo/personalized/profile";

const file=pathToFileURL(resolve("build/italian-offline/site/index.html")).href;
const state:Record<string,string>={};
const failures:string[]=[];
async function launch(){
  const browser=await chromium.launch();
  const ctx=await browser.newContext({offline:true,viewport:{width:390,height:844},reducedMotion:"reduce"});
  const page=await ctx.newPage();
  const skipFilm=page.locator(".yo-film-skip").first();
  await page.addLocatorHandler(skipFilm,()=>skipFilm.click());
  page.setDefaultTimeout(12000);
  page.on("pageerror",e=>{failures.push(e.message);console.error(e.message);});
  page.on("request",r=>{if(/^https?:/.test(r.url()))failures.push("Network: "+r.url());});
  page.on("requestfailed",r=>{if(r.url().startsWith("file:")&&r.failure()?.errorText.includes("FILE_NOT_FOUND"))failures.push("Missing "+r.url().split("/site/").at(-1));});
  await page.exposeFunction("receive",(raw:string)=>{const m=JSON.parse(raw);if(m.type==="store"){if(m.value===null)delete state[m.key];else state[m.key]=m.value;}if(m.type==="routeError")failures.push("Route error");});
  await page.addInitScript({content:`window.ReactNativeWebView={postMessage: s=>window.receive(s)};
    window.Audio=new Proxy(window.Audio,{construct(Target,args){
      const audio=Reflect.construct(Target,args);
      audio.addEventListener("timeupdate",()=>{if(audio.currentTime>0)document.documentElement.dataset.testHeard=audio.currentSrc;});
      return audio;
    }});`});
  try {
    await page.goto(file,{waitUntil:"commit",timeout:30000});
    await page.waitForFunction(()=>typeof window.startItalianCourse==="function",undefined,{timeout:30000});
    await page.evaluate(s=>window.startItalianCourse(s),state);
  } catch(e){await browser.close();throw e;}
  return {page,browser};
}
async function test(){
  const first=await launch();
  try{
    await first.page.getByRole("button",{name:"Passer",exact:true}).first().waitFor();
    await first.page.getByRole("button",{name:"Passer",exact:true}).first().click();
    await first.page.getByRole("button",{name:"Commencer ici"}).click();
    await first.page.waitForFunction(()=>document.querySelector("main")&&document.body.textContent?.includes("Bologne")||document.body.textContent?.includes("Bologna"));
    assert.ok(state[profileKey("it")]);
    assert.equal(await first.page.locator('[data-city="u02"]').getAttribute("aria-disabled"),"true");
    console.log("Fresh learner: real onboarding and first city offline.");
  } finally {await first.browser.close();}
  // An earned checkpoint fixture exercises exactly the persisted native snapshot, not special map unlocks.
  const bank={units:italianInterestAllUnits,legacyUnits:personalizedItalianLegacyUnits};
  const selection=parseItalianInterestSelection(state[ITALIAN_INTEREST_SELECTION_KEY],bank,0);
  assert.ok(selection);
  const firstUnit=selectedItalianUnitOne(bank,selection,[]);
  const earned=recordCourseAssessment(emptyCourseProgress(),projectItalianUnitOne(catalog,firstUnit),firstUnit.quiz.id,firstUnit.quiz.questions.length,firstUnit.quiz.questions.length,false);
  state[GUIDED_PROGRESS_KEY]=JSON.stringify(earned);
  const second=await launch();let expression="";
  try{
    const parma=second.page.locator('[data-city="u02"]');
    await parma.waitFor();
    await second.page.locator('[data-city="u02"][aria-disabled="false"]').waitFor();
    await parma.click();
    await second.page.locator("[data-travel-continue]").click();
    await second.page.locator("[data-yoppo-mission-window] button").first().click({trial:true});
    await second.page.waitForFunction(()=>document.body.textContent?.includes("Parma")||document.body.textContent?.includes("Parme")||!!document.querySelector("[data-italian-guided]"));
    await second.page.waitForFunction(()=>window.italianStore.getItem("offline.italian.route")?.includes("u02"));
    const briefing=second.page.locator("[data-yoppo-mission-briefing]");
    if(await briefing.isVisible())await briefing.getByRole("button").first().click();
    await second.page.getByRole("button",{name:"Expression suivante"}).click();
    await second.page.locator(".yo-expression-count").filter({hasText:"Expression 2"}).waitFor();
    expression=await second.page.locator(".yo-expression-text").innerText();
    await second.page.locator("[data-vocabulary-study]").getByRole("button",{name:/^Écouter/}).click();
    await second.page.waitForFunction(()=>document.documentElement.dataset.testHeard?.startsWith("file:"));
    const numberClip=italianViolettaPath("Diciotto.");
    assert.ok(numberClip, "Missing Violetta number recording");
    const audio=await second.page.evaluate(async path=>{
      const a=new Audio("./media"+path);
      return new Promise<number>((res,rej)=>{
        a.onloadeddata=()=>res(a.duration);
        a.onerror=()=>rej(Error("Offline audio decode"));
        a.load();
      });
    },numberClip);
    assert.ok(audio>0);console.log("Second unit and recorded audio from disk:",audio,"seconds");
  } finally {await second.browser.close();}
  const last=await launch();
  try{
    await last.page.locator("[data-yoppo-mission-window]").waitFor();
    await last.page.locator(".yo-expression-count").filter({hasText:"Expression 2"}).waitFor();
    assert.equal(await last.page.locator(".yo-expression-text").innerText(),expression);
    assert.match(state["offline.italian.route"],/\/u02/);
    assert.ok(state[GUIDED_PROGRESS_KEY]);
    console.log("Cold relaunch without network: second unit and checkpoint retained.");
    assert.deepEqual([...new Set(failures)],[]);
  } finally{await last.browser.close();}
  let travelerProgress=earned;
  for(const {quiz} of personalizedItalianUnits.slice(1,11)){
    travelerProgress=recordCourseAssessment(travelerProgress,projectItalianUnitOne(catalog,firstUnit),quiz.id,quiz.questions.length,quiz.questions.length,false);
  }
  state[GUIDED_PROGRESS_KEY]=JSON.stringify(travelerProgress);
  delete state["offline.italian.route"];
  state["yo.it.travel.cosmetics.v1"]=JSON.stringify({version:1,arrived:true,selected:"u11",positions:{independence:2}});
  const sicily=await launch();
  try{
    const road=sicily.page.locator('[data-illustrated-map="independence"]');
    await road.locator('[data-leg-mode="flight"]').waitFor();
    await sicily.page.emulateMedia({reducedMotion:"no-preference"});
    await road.locator('[data-city="u11"]').click();
    await road.locator('[data-destination-index="2"][data-transport="walk"][data-motion="idle"]').waitFor();
    const before=state[GUIDED_PROGRESS_KEY];
    await road.locator('[data-city="u12"]').click();
    await road.locator('[data-transport="flight"]').waitFor();
    await road.locator('[data-destination-index="3"][data-transport="walk"][data-motion="idle"]').waitFor();
    assert.equal(state[GUIDED_PROGRESS_KEY],before);
    assert.deepEqual([...new Set(failures)],[]);
    console.log("Roma to Palermo: plane in transit, idle on arrival; no lesson or award in airplane mode.");
  }finally{await sicily.browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
