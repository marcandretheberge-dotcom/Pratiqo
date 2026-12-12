import { webkit } from "playwright";
import { expect } from "playwright/test";
import { arrivalKey, initialDraft, itinerary, phrases, sceneCues, scenes, voices } from "../../lib/yo/spanish/montevideoArrival";
import type { InterestId } from "../../lib/yo/interests/preferences";

const cases = [
  ["arrival", "yoppo", "carte-illustree.webp"], ["coast", "yoppo", "rambla.jpg"],
  ["hotel", "lucia", "recepcion.jpg"], ["room", "lucia", "recepcion.jpg"],
  ["food", "yoppo", "asado.jpg"], ["music", "yoppo", "candombe.jpg"], ["nature", "yoppo", "rambla.jpg"],
  ["art", "yoppo", "museo-torres-garcia.webp"], ["history", "yoppo", "puerta-de-la-ciudadela.webp"],
  ["sport", "narrator", "estadio-centenario.webp"], ["return", "yoppo", "recepcion.jpg"],
] as const;
const route = "/yo/langues/espagnol/cours/uruguay/arrivee";

async function main() {
  const browser = await webkit.launch();
  try {
    for (const locale of ["fr", "en", "es"] as const) {
      const page = await browser.newPage({locale, isMobile:true, hasTouch:true, viewport:{width:390,height:844}});
      const url = (process.env.PRODUCT_QA_URL || "http://127.0.0.1:54859") + route + "?lang=" + locale;
      await page.goto(url, {waitUntil:"domcontentloaded"});
      const consent = page.getByRole("button", {name:/Nécessaires seulement|Necessary only|Essential only|Essential cookies only|Strictly necessary|Solo.*necesari/i});
      if (await consent.first().waitFor({timeout:3000}).then(()=>true,()=>false)) await consent.first().click();
      for (const [id, speaker, file] of cases) {
        const interest = (["food","music","nature","art","history","sport"] as string[]).includes(id) ? id as InterestId : "nature";
        const step = itinerary(interest).indexOf(id);
        await page.evaluate(([key, value]) => localStorage.setItem(key,value),
          [arrivalKey, JSON.stringify({...initialDraft,interest,step})] as const);
        await page.reload({waitUntil:"domcontentloaded"});
        const start = page.getByRole("button",{name:/Sans voix|Without narration|Sin narración/});
        const pictureLoaded = async (img: HTMLImageElement, filename: string) =>
          img.complete && img.naturalWidth > 0 && decodeURIComponent(img.currentSrc).includes("/montevideo/" + filename);
        await start.waitFor();
        await expect.poll(() => start.locator("xpath=ancestor::section[1]").locator("img").first()
          .evaluate(pictureLoaded,file), {message:id+" resume picture"}).toBe(true);
        await start.click();
        const scene = page.locator('[data-uy-arrival="'+id+'"]');
        await expect.poll(() => scene.locator("img").first().evaluate(pictureLoaded,file)).toBe(true);
        await expect(scene.getByText(voices[speaker].label[locale],{exact:true})).toBeVisible();
        await expect(scene.getByText(phrases[id].es,{exact:true})).toBeVisible();
        await expect(scene.locator("fieldset")).toHaveAccessibleName(sceneCues[id].task[locale]);
        await expect(scene.locator("fieldset button")).toHaveText(scenes[id].choices);
        if (locale !== "es") {
          await scene.getByText(voices[speaker].translation[locale],{exact:true}).click();
          await expect(scene.locator("details p")).toHaveText(phrases[id][locale]);
        } else {
          await expect(scene.locator("details")).toHaveCount(0);
        }
        if (id==="art" || id==="sport" || id==="history") {
          const place = {art:"Museo Torres García",history:"Puerta de la Ciudadela",sport:"Estadio Centenario"}[id];
          await expect(scene.getByText(place+" · 6/8",{exact:true})).toBeVisible();
          const box = await scene.locator("img").first().boundingBox();
          expect(box).not.toBeNull();
          expect(box!.width/box!.height).toBeCloseTo(16/9, 1);
        }
        const word = scenes[id].words[0];
        if (word) {
          await scene.getByRole("button",{name:phrases[word].es,exact:true}).first().click();
          await expect(scene.locator("dt")).toHaveText(phrases[word].es);
          if (locale!=="es") {
            await expect(scene.locator("dd")).toHaveText(phrases[word][locale]);
            await expect(scene.locator("details p")).toHaveText(phrases[id][locale]);
          }
        }
      }
      console.log(locale+": 11 scenes verified on resume and in the lesson");
      await page.close();
    }
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
