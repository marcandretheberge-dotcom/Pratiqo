// Run after building both offline players. Optional argument: a screenshot directory.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const output = process.argv[2];
if (output) mkdirSync(output, { recursive: true });
const courses = { espagnol:"URY", anglais:"CAN", "francais-quebec":"CAN", allemand:"DEU", "portugais-bresil":"BRA", japonais:"JPN", mandarin:"CHN", italien:"ITA" };
const browser = await chromium.launch();
try {
  for (const [slug,country] of Object.entries(courses)) {
    const italian = slug==="italien";
    const page = await browser.newPage({offline:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    try {
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("request",r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
      page.on("requestfailed",r=>{if(r.failure()?.errorText.includes("FILE_NOT_FOUND")) errors.push(r.url());});
      await page.addInitScript(()=>{ window.ReactNativeWebView={postMessage:()=>{}}; });
      const file=italian?"build/italian-offline/site/index.html":`build/courses-offline/${slug}/index.html`;
      await page.goto(pathToFileURL(path.resolve(file)).href);
      await page.evaluate(it=>(it?window.startItalianCourse:window.startOfflineCourse)({}),italian);
      const skip=page.locator(".yo-film-skip").first();
      await page.addLocatorHandler(skip,()=>skip.click());
      if(italian){
        await page.getByRole("button",{name:"Passer",exact:true}).first().click();
        await page.getByRole("button",{name:"Commencer ici"}).click();
        if(!await page.locator("details[data-atlas-country]").count()){
          await page.locator(".reward-atlas-index").click();
        }
      }
      const atlas=page.locator(`details[data-atlas-country="${country}"]`).first();
      await atlas.locator("summary").click();
      assert.ok(await atlas.locator(".yo-chart-large").isVisible(),slug);
      assert.ok((await atlas.locator(".yo-chart-large").boundingBox()).width>225,slug);
      if(output)await atlas.screenshot({path:path.join(output,slug+"-pays.png")});
      await atlas.locator("summary").click();
      if(!italian){
        const map=page.locator("[data-shared-world-map]").first();
        const guide=await map.getAttribute("data-canonical-guide");
        const select=map.getByRole("combobox"), roads=[];
        const count=await select.locator("option").count();
        for(let i=0;i<count;i++){
          await select.selectOption(String(i));
          roads.push(await map.locator(".yo-shared-road path").first().getAttribute("d"));
          if(slug!=="espagnol"){
            const art=map.locator("svg[data-regional-plate]");
            assert.equal(await art.getAttribute("data-regional-plate"),String(i+1),slug);
            assert.equal(await art.locator("[data-city-print]").count(),i===1?2:1,slug);
            if(i===1)assert.equal(await map.locator('[data-leg-mode="'+(slug==="francais-quebec"?"ferry":slug==="portugais-bresil"?"flight":"rail")+'"]').count(),1,slug);
            if(output)await map.locator(".yo-shared-atlas").screenshot({path:path.join(output,slug+"-"+(i+1)+".png")});
          }
          assert.equal(await map.getAttribute("data-canonical-guide"),guide);
          assert.equal(await map.locator('.yo-shared-destinations button:not(:disabled)').count()>0, await map.locator(".yo-shared-continue").count()>0);
          const outside=await map.locator(".yo-shared-destinations button, .yo-map-chapter-picker select").evaluateAll(items=>items.some(el=>el.getBoundingClientRect().left< -1||el.getBoundingClientRect().right>innerWidth+1));
          assert.equal(outside,false,slug+" horizontal overflow");
        }
        assert.equal(new Set(roads).size,count);
        await select.selectOption("0");
        if(output)await map.locator(".yo-shared-atlas").screenshot({path:path.join(output,slug+"-monde.png")});
        await page.setViewportSize({width:1280,height:900});
        const terrain=await map.locator(".yo-shared-atlas").boundingBox(), actions=await map.locator(".yo-shared-map-action").boundingBox();
        assert.ok(actions.x>=terrain.x+terrain.width-1,slug+" desktop layout");
      }else if(output){
        const close=page.getByRole("dialog").getByRole("button",{name:"Fermer",exact:true});
        if(await close.count())await close.click();
        await page.locator(".travel-map").screenshot({path:path.join(output,"italien-monde.png")});
      }
      assert.deepEqual(errors,[],slug);
      console.log("PASS",slug,"offline atlas",country);
    } finally {await page.close();}
  }
} finally {await browser.close();}
