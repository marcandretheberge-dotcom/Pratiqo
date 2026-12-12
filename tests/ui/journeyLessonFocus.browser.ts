import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { expect } from "playwright/test";

async function main() {
  const browser = await (process.env.QA_ENGINE === "webkit" ? webkit : chromium).launch({
    executablePath: process.env.QA_EXECUTABLE,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "fr-CA" });
    const base = process.env.PRODUCT_QA_URL ?? "http://127.0.0.1:54859";
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    // Observe native playback, including detached audio elements. Do not synthesize media events.
    await page.addInitScript(() => {
      const NativeAudio = window.Audio;
      window.Audio = class extends NativeAudio {
        constructor(src?: string) {
          super(src);
          for (const event of ["playing","ended"]) this.addEventListener(event, () => {
            if (this.currentSrc.includes("/valeria-v1/") || this.currentSrc.includes("/palacio-valeria-v1/")) {
              const log = document.body.dataset.voiceEvents ?? "";
              document.body.dataset.voiceEvents = log + "|" + this.currentSrc.split("/").pop() + ":" + event;
            }
          });
        }
      };
    });
    const country = process.env.QA_COUNTRY_MAP === "1";
    await page.goto(base + (country ? "/yo/langues/espagnol?lang=fr" : "/yo/langues/espagnol/cours/uruguay/arrivee?lang=fr"), {timeout: 120000, waitUntil: "domcontentloaded"});
    const consent = page.getByRole("button", {name: "Nécessaires seulement", exact: true});
    if (await consent.waitFor({timeout:4000}).then(()=>true,()=>false)) await consent.click();
    const frame = page.locator("dialog.journey-frame:modal");
    const at = (id: string) => frame.locator('[data-uy-arrival="' + id + '"]');
    const click = (name: string) => frame.getByRole("button", {name,exact:true}).click();
    if (country) {
      await page.getByTestId("yo-course-uruguay").click();
      await expect(page.locator(".es-trip-yoppo svg")).toBeVisible();
      await expect(page.locator("#carnet .es-postcards a")).toHaveCount(6);
      await expect(page.locator("#carnet .es-postcards a").first()).toBeHidden();
      await expect(page.locator(".es-trip-board .es-primary")).toHaveCount(1);
    }
    await page.getByRole("button", {name:country ? "Commencer mon voyage" : "Commencer la visite"}).click();
    await expect(at("arrival")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-voice-events", /arrival\.mp3:playing/);
    await click("Lima");
    await expect(at("arrival")).toContainText("Pas tout à fait");
    await expect(frame.getByRole("button",{name:"Vérifier", exact:true})).toHaveCount(0);
    await click("Montevideo");
    await expect(at("arrival")).toContainText("Bien compris");
    await expect(at("coast")).toBeVisible({timeout:35000});
    await expect(page.locator("body")).toHaveAttribute("data-voice-events", /arrival\.mp3:ended\|coast\.mp3:playing/);
    // A distinct answer on the new question, not a second tap from the previous one.
    await page.waitForTimeout(350);
    await click("El Río de la Plata");
    await click("Rester ici");
    await expect(page.locator("body")).toHaveAttribute("data-voice-events", /coast\.mp3:ended/, {timeout:30000});
    await page.waitForTimeout(1600);
    await expect(at("coast")).toBeVisible();
    const next=frame.getByRole("button",{name:"Poursuivre le voyage",exact:true});
    const box=await next.boundingBox();
    assert.ok(box && box.height>=44 && box.y>=0 && box.y+box.height<=845);
    await page.reload({waitUntil:"domcontentloaded"});
    await page.getByRole("button",{name:country ? "Reprendre mon voyage" : "Reprendre la visite"}).click();
    await expect(at("coast")).toBeVisible();
    await page.waitForTimeout(1600);
    await expect(next).toBeVisible();
    await next.click();
    await expect(at("hotel")).toBeVisible();
    await click("Quitter le mode concentration");
    await page.getByRole("button",{name:country ? "Reprendre mon voyage" : "Sans voix"}).click();
    await expect(frame.locator("progress")).toHaveAttribute("value","3");
    const hotel = at("hotel");
    await expect(hotel.getByText("Lucía · Réceptionniste", {exact:true})).toBeVisible();
    const reception = hotel.getByRole("img", {name:/À la réception/});
    await expect.poll(() => reception.evaluate(img => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && decodeURIComponent(img.currentSrc).includes("recepcion.jpg"))).toBe(true);
    await hotel.getByText("Traduction des paroles de Lucía", {exact:true}).click();
    await expect(hotel.locator("details p")).toContainText("Moi, c’est Lucía.");
    await expect(hotel.locator("fieldset")).toHaveAccessibleName("À toi : tu es Leo et tu viens du Mexique. Que réponds-tu à Lucía ?");
    await expect(hotel).not.toContainText("Ana");
    await expect(hotel.getByRole("img",{name:"Yoppo"})).toHaveCount(0);
    await page.waitForTimeout(350);
    await click("Me llamo Leo. Soy de México.");
    await expect(at("room")).toBeVisible({timeout:35000});
    // A separate answer comes after the trailing double-tap guard on scene changes.
    await page.waitForTimeout(350);
    await click("La valija");
    await page.getByRole("button",{name:/Nature.*Pocitos/}).click({timeout:35000});
    await expect(at("nature")).toBeVisible();
    if (!country) await click("Écouter : Caminamos por la rambla. Sentí la brisa. Desde acá vemos el agua y la arena de la playa de Pocitos.");
    await expect(page.locator("body")).toHaveAttribute("data-voice-events", /nature\.mp3:playing/);
    await click("La brisa");
    await expect(at("return")).toBeVisible({timeout:35000});
    await expect(page.locator("body")).toHaveAttribute("data-voice-events", /nature\.mp3:ended/);
    await page.waitForTimeout(350);
    await click("La llave");
    await expect(page.locator('[data-uy-arrival="done"]')).toBeVisible({timeout:35000});
    if (country) {
      await page.getByRole("button",{name:"Retrouver ma carte"}).click();
      await expect(page.locator(".es-trip-board .es-primary")).toHaveCount(1);
      await page.getByRole("button",{name:/Voyager vers Palacio Salvo/}).click();
      const palace = page.getByRole("dialog",{name:"Rendez-vous au Palacio Salvo"});
      await expect(palace).toBeVisible();
      await expect(palace.getByRole("button",{name:"Vérifier",exact:true})).toHaveCount(0);
      for (const [file, reply] of [["saludo", "De mañana."], ["present", "De Canadá."], ["residencia", "Vivo en Montevideo."],
        ["puerta-palacio", "La puerta."], ["encuentro", "Sí, mañana puedo."], ["despacio", "La velocidad al hablar."]]) {
        const button = palace.getByRole("button", {name:reply,exact:true});
        await expect(button).toBeVisible({timeout:25000});
        // A new navigation can require one native audio gesture in Safari.
        if (await palace.locator("[data-audio-tap-required]").isVisible()) await palace.getByRole("button",{name:/^Écouter :/}).click();
        await expect(page.locator("body")).toHaveAttribute("data-voice-events",new RegExp(file+"\\.mp3:playing"));
        await page.waitForTimeout(350);
        await button.click();
        await expect(page.locator("body")).toHaveAttribute("data-voice-events",new RegExp(file+"\\.mp3:ended"),{timeout:20000});
      }
      await expect(palace.getByRole("button",{name:"Frente al Palacio Salvo, a las cinco.",exact:true})).toBeVisible({timeout:25000});
      await page.waitForTimeout(350);
      await palace.getByRole("button",{name:"Frente al Palacio Salvo, a las cinco.",exact:true}).click();
      await expect(palace.getByRole("button",{name:"Llego en cinco minutos.",exact:true})).toBeVisible();
      await palace.getByRole("button",{name:"Fermer l’exercice"}).click();
      await page.getByRole("link",{name:"Carte de Montevideo",exact:true}).first().click();
      await page.getByRole("link",{name:/Reprendre à Palacio Salvo/}).click();
      await expect(palace.getByRole("button",{name:"Llego en cinco minutos.",exact:true})).toBeVisible();
      await expect(palace.locator(".yt-pass")).toHaveText("4");
    } else await expect(page.getByRole("link",{name:"Retrouver ma carte"})).toBeVisible();
    assert.deepEqual(errors, []);
    console.log("PASS: real Valeria playback, one-tap retry, advance after ended, hold, checked reload, mobile footer, exit and silent resume.");
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
