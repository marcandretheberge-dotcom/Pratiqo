import assert from "node:assert/strict";
import { webkit, chromium, type Page } from "playwright";
import { expect } from "playwright/test";
import { route, recording, practice, cultureQuiz } from "../../lib/yo/spanish/valeriaPreview/course";
declare global { interface Window { recordPlayback(file:string,event:string):Promise<void>; } }

const host = process.env.PRODUCT_QA_URL || "http://127.0.0.1:54859";
if (!["127.0.0.1", "localhost"].includes(new URL(host).hostname) && !new URL(host).hostname.endsWith(".vercel.app")) throw Error("Use the local or branch preview only");
const url = host + "/yo/langues/espagnol/voyage/apercu-valeria?lang=fr";
const mobile = {locale:"fr-CA", viewport:{width:390,height:844}, hasTouch:true, isMobile:true};
const button = (p:Page,name:string) => p.getByRole("button",{name,exact:true});
async function enter(p:Page) {
  assert.equal((await p.goto(url,{waitUntil:"domcontentloaded"}))?.status(),200);
  const cookies = button(p,"Nécessaires seulement");
  await cookies.waitFor({timeout:2500}).then(()=>cookies.click()).catch(()=>{});
  await expect(p.getByRole("combobox")).toBeEnabled();
}

async function mobileAudio() {
  const browser = await webkit.launch();
  try {
    const p = await browser.newPage(mobile);
    const events:{file:string;event:string}[] = [];
    await p.exposeFunction("recordPlayback",(file:string,event:string)=>{events.push({file,event});});
    await p.addInitScript(()=>{
      const Base = window.Audio;
      window.Audio = class extends Base {
        constructor(src?:string) { super(src);
          for(const event of ["playing","ended"]) this.addEventListener(event,()=>void window.recordPlayback(new URL(this.currentSrc).pathname,event));
        }
      };
    });
    await enter(p);
    for(const [index,stop] of route.entries()) {
      if(index) await p.getByRole("combobox").selectOption(String(index));
      await button(p,"Partir avec Yoppo").click();
      await expect.poll(()=>events.some(e=>e.file===recording(stop.guide.es)&&e.event==="playing"),{timeout:15000}).toBe(true);
      console.log("WebKit plays guide: "+stop.name);
    }
    await p.getByRole("combobox").selectOption("0");
    await button(p,"Partir avec Yoppo").click();
    await button(p,"Jouer l’escale").click();
    const choices=p.getByRole("group",{name:"Réponses"}), term=route[0].vocab[0].term;
    await choices.getByRole("button").filter({hasNotText:term}).first().click();
    await expect(p.locator(".yt-hint")).toBeVisible();
    await choices.getByRole("button",{name:term,exact:true}).click();
    await expect.poll(()=>events.some(e=>e.file===recording(term)&&e.event==="ended"),{timeout:15000}).toBe(true);
    await expect(p.locator(".yt-prompt")).toContainText(route[0].vocab[1].meaning.fr);
    await button(p,"Fermer l’exercice").click();
    await p.reload();
    await button(p,"Reprendre l’escale").click();
    await expect(p.locator(".yt-prompt")).toContainText(route[0].vocab[1].meaning.fr);
    console.log("WebKit: mistake, retry, real recorded answer ended, automatic advance and resume");
  } finally { await browser.close(); }
}

async function completeFive() {
  const browser=await chromium.launch();
  try {
    const p=await browser.newPage(mobile);
    await p.addInitScript(()=>localStorage.setItem("yo.practice.auto-next.v1","off"));
    await enter(p);
    await p.getByRole("checkbox",{name:"Lire sans lecture automatique"}).check();
    await p.reload();
    await expect(p.getByRole("checkbox",{name:"Lire sans lecture automatique"})).toBeChecked();
    await button(p,"Partir avec Yoppo").click();
    for(const [index,stop] of route.entries()) {
      await expect(p.getByRole("heading",{name:stop.name,exact:true})).toBeVisible();
      await button(p,"Jouer l’escale").click();
      const solve = async(rounds:ReturnType<typeof practice>)=>{
        for(const r of rounds){
          const answers=p.getByRole("group",{name:"Réponses"});
          for(const piece of r.kind==="tiles"?r.pieces:[r.answer]) await answers.getByRole("button",{name:piece,exact:true}).first().click();
          await button(p,"Continuer").click();
          // A human reads the next prompt; the shared player ignores trailing taps for 300 ms.
          await p.waitForTimeout(350);
        }
      };
      await solve(practice(stop,"fr"));
      await button(p,"Page suivante").click(); await button(p,"Quiz culturel").click();
      await solve(cultureQuiz(stop));
      if(index<4) await button(p,route[index+1].name).click();
      console.log("Chromium: completed stop "+stop.name);
    }
    await expect(p.getByText("Les cinq escales sont terminées",{exact:true})).toBeVisible();
    assert.equal(await p.evaluate(()=>localStorage.getItem("yopratiqo:uruguay-trip-pilot:v1")),null);
  } finally { await browser.close(); }
}

async function main(){ await Promise.all([mobileAudio(),completeFive()]); }
main().catch(e=>{console.error(e);process.exitCode=1;});
