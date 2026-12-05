import assert from "node:assert/strict";
import type {Browser,Page} from "playwright";
import { arrivalKey, phrases, readDraft, scenes } from "../../lib/yo/spanish/montevideoArrival";
import { interestPreferenceKey } from "../../lib/yo/interests/preferences";
import { foundationSettings } from "../../lib/yo/foundations/experience";

export async function testMontevideo(launch:()=>Promise<{page:Page;browser:Browser}>, state:Record<string,string>) {
  const progress=state[foundationSettings.es.progressKey];
  const stop=(p:Page,id:string)=>p.locator('[data-uy-arrival="'+id+'"]');
  async function answer(p:Page,id:keyof typeof scenes) {
    const s=scenes[id], box=stop(p,id);
    await box.getByRole("group").getByRole("button",{name:s.choices[s.answer],exact:true}).click();
    await box.getByRole("button",{name:"Poursuivre le voyage",exact:true}).click();
  }
  state[interestPreferenceKey("es")]='["food","music"]';
  const first=await launch();
  try{
    const p=first.page, box=stop(p,"arrival");
    await box.waitFor();
    assert.equal(await p.evaluate(()=>document.body.dataset.heard),undefined);
    await box.getByRole("button",{name:"Voir le vol"}).click();
    await box.getByRole("button",{name:"Passer le vol"}).click();
    await box.getByRole("button",{name:/^Écouter/}).click();
    await p.waitForFunction(()=>document.body.dataset.heard?.endsWith("/montevideo/arrival.mp3"));
    await box.getByRole("button",{name:"Lima",exact:true}).click();
    assert.equal(await box.getByRole("button",{name:"Poursuivre le voyage"}).count(),0);
    await answer(p,"arrival");
    const coast=stop(p,"coast");
    await coast.getByRole("button",{name:"Le clapotis"}).click();
    await p.waitForFunction(()=>{const a=document.querySelector("audio");return a&&!a.paused&&a.currentTime>0;});
    await coast.getByRole("button",{name:/^Écouter/}).click();
    await p.waitForFunction(()=>document.body.dataset.heard?.endsWith("/coast.mp3")&&document.querySelector("audio")?.paused);
    await answer(p,"coast");await answer(p,"hotel");
    await stop(p,"room").getByRole("button",{name:"La valija",exact:true}).last().click();
    await p.waitForFunction(key=>JSON.parse(window.italianStore.getItem(key)??"{}").answered,arrivalKey);
    assert.equal(readDraft(state[arrivalKey])?.step,3);
  }finally{await first.browser.close();}
  const second=await launch();
  try{
    const p=second.page;
    await stop(p,"room").getByRole("button",{name:"Poursuivre le voyage"}).click();
    const choice=stop(p,"choose");
    assert.equal(await choice.getByRole("button",{name:/Sport/}).count(),0);
    await choice.getByRole("button",{name:/Cuisine/}).click();
    await stop(p,"food").getByRole("button",{name:"la parrilla",exact:true}).first().click();
    await stop(p,"food").getByRole("button",{name:"Écouter : la parrilla",exact:true}).click();
    await p.waitForFunction(()=>document.body.dataset.heard?.endsWith("/montevideo/parrilla.mp3"));
    await answer(p,"food");await answer(p,"return");
    const notebook=stop(p,"done");
    await notebook.getByRole("button",{name:"la parrilla",exact:true}).waitFor();
    assert.equal(await notebook.getByRole("button",{name:"el tambor",exact:true}).count(),0);
    await notebook.getByRole("button",{name:"Retrouver ma carte",exact:true}).click();
    assert.equal(state[foundationSettings.es.progressKey],progress);
    // Decode every shipped lesson clip, including all alternative outings, from local media.
    const durations=await p.evaluate(async ids=>{
      const lengths=[];
      for(const id of ids){
        const a=new Audio("./media/audio/yo/es/montevideo/"+id+".mp3");
        lengths.push(await new Promise<number>((resolve,reject)=>{a.onloadedmetadata=()=>resolve(a.duration);a.onerror=()=>reject(Error(id));a.load();}));
      }
      return lengths;
    },Object.keys(phrases));
    assert.ok(durations.every(n=>Number.isFinite(n)&&n>0.25));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }finally{await second.browser.close();}
  const last=await launch();
  try{
    await last.page.locator("[data-uy-resume]").click();
    await stop(last.page,"done").waitFor();
    assert.equal(state[foundationSettings.es.progressKey],progress);
  }finally{await last.browser.close();}
  console.log("Montevideo: flight skip, real local audio, retry, exact cold resume, filtered outing, picture transfer and notebook: PASS");
}
