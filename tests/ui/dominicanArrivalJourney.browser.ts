import assert from "node:assert/strict";
import { webkit } from "playwright";
import { expect } from "playwright/test";
import { arrivalListeningScenes } from "../../lib/yo/dominicanArrivalListening";
import { journeyPath, journeyRounds, stops } from "../../lib/yo/spanish/dominicanJourney";
import { koreanArrival, arrivalPath } from "../../lib/yo/korean/arrivalJourney";
import { playPrimer } from "./koreanPrimerFlow";

const host = new URL(process.env.PRODUCT_QA_URL || "http://127.0.0.1:54862");
const korean = process.env.QA_ARRIVAL === "ko";
if (!["localhost","127.0.0.1","pratiqo-git-feat-rd-s-d747d0-marcandretheberge-dotcoms-projects.vercel.app"].includes(host.hostname) &&
    !/^pratiqo-git-feat-ko-[a-z0-9-]+-marcandretheberge-dotcoms-projects\.vercel\.app$/.test(host.hostname)) throw Error("Use only the local or PR preview.");
async function main() {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({locale:"fr-CA",viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const events:{path:string;type:string}[] = [];
    await page.exposeFunction("recordPlayback",(path:string,type:string)=>{events.push({path,type});});
    await page.addInitScript(()=>{
      const NativeAudio = window.Audio;
      window.Audio = class extends NativeAudio {
        constructor(src?: string) {
          super(src);
          for(const event of ["playing","ended"]) this.addEventListener(event,()=>{
            if(this.currentSrc) void window.recordPlayback(new URL(this.currentSrc).pathname,event);
          });
        }
      };
    });
    assert.equal((await page.goto(new URL((korean?arrivalPath:journeyPath)+"?lang=fr",host).href,{waitUntil:"domcontentloaded"}))?.status(),200);
    const button = (name:string) => page.getByRole("button",{name,exact:true});
    await button("Nécessaires seulement").waitFor({timeout:2000}).then(()=>button("Nécessaires seulement").click()).catch(()=>{});
    if(korean)await playPrimer(page,true);
    await expect(button("Partir avec Yoppo")).toBeEnabled();
    assert.equal(events.length,0,"opening the map must not speak");
    const options = page.getByRole("group",{name:"Réponses"});
    for(const id of stops) {
      const scene=korean?koreanArrival.stages[id]:arrivalListeningScenes[id];
      const rounds=korean?koreanArrival.stages[id].rounds:journeyRounds(arrivalListeningScenes[id]);
      await button(id==="airport"?"Partir avec Yoppo":"Entrer dans l’hôtel").click();
      for(const line of scene.lines) {
        await expect.poll(()=>events.some(e=>e.path===line.audioSrc&&e.type==="ended"),{timeout:16000}).toBe(true);
      }
      const order=events.filter(e=>e.type==="ended"&&scene.lines.some(line=>line.audioSrc===e.path)).slice(0,scene.lines.length).map(e=>e.path);
      assert.deepEqual(order,scene.lines.map(line=>line.audioSrc));
      const sequence = id==="airport" ? [...rounds,rounds[0]] : rounds;
      for (const [i,r] of sequence.entries()) {
        assert.ok(r.kind!=="tiles");
        await expect(page.locator(".yt-prompt")).toHaveText(r.prompt.fr,{timeout:16000});
        if (id==="airport"&&i===1) {
          await button("Fermer l’exercice").click();
          await page.reload({waitUntil:"domcontentloaded"});
          await button("Reprendre le voyage").click();
          await expect(page.locator(".yt-prompt")).toHaveText(r.prompt.fr);
        }
        // The player ignores trailing taps for 300 ms across questions.
        await page.waitForTimeout(350);
        if (id==="airport"&&i===0) {
          await options.getByRole("button").filter({hasNotText:r.answer}).first().click();
          await expect(page.locator(".yt-hint")).toBeVisible();
        }
        const before=events.length;
        await options.getByRole("button",{name:r.answer,exact:true}).click();
        if(id==="airport"&&i===0) {
          await expect.poll(()=>events.slice(before).some(e=>e.path===scene.lines[0].audioSrc&&e.type==="ended"),{timeout:14000}).toBe(true);
        }
      }
      console.log("WebKit: complete dialogue and all traveller replies: "+id);
    }
    await expect(page.getByRole("heading",{name:"Te voilà à l’hôtel !"})).toBeVisible({timeout:15000});
    await page.reload();
    await expect(button("Refaire le voyage")).toBeEnabled();
    const prefix=korean?"/audio/yo/ko/arrival-v1/":"/audio/yo/es/do/module-2/arrival-v1/";
    const clips=new Set(events.filter(e=>e.path.startsWith(prefix)&&e.type==="ended").map(e=>e.path));
    assert.equal(clips.size,korean?12:14);
    console.log(clips.size+" distinct MP3s finished; one-tap answers, retry, mandatory review and resume verified.");
    await page.getByRole("checkbox",{name:"Voix automatique"}).uncheck();
    const count=events.length;
    await button("Refaire le voyage").click();
    await expect(page.locator('[data-journey-line="airport-01"]')).toBeVisible();
    await button("Réplique suivante").click();
    await expect(page.locator('[data-journey-line="airport-02"]')).toBeVisible();
    await page.reload();
    await expect(page.getByRole("checkbox",{name:"Voix automatique"})).not.toBeChecked();
    await button("Reprendre le voyage").click();
    await expect(page.locator('[data-journey-line="airport-02"]')).toBeVisible();
    assert.equal(events.length,count,"silent mode persists across reload");
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
