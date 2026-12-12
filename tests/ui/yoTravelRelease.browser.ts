import assert from "node:assert/strict";
import { chromium } from "playwright";
import { getYoPublicLanguages } from "../../lib/yo/publicCatalog";
import { dominicanRepublicA1ListeningDemo as demo } from "../../lib/yo/dominicanRepublicA1";

async function run() {
  const base = process.env.PRODUCT_QA_URL || "http://127.0.0.1:3510";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    page.setDefaultTimeout(45000);
    const skip = page.locator(".yo-film-skip:visible").first();
    await page.addLocatorHandler(skip, () => skip.click(), { noWaitAfter: true });
    await page.goto(base + "/yo?lang=en");
    await page.getByTestId("cookie-consent-banner").getByRole("button",{name:/necessary only|nécessaires seulement/i}).click();
    assert.equal(await page.getByTestId("yo-paid-courses").getByRole("link").count(), 2);
    await page.getByTestId("yo-course-uruguay").click();
    const notebook = page.getByRole("link",{name:/Montevideo with Valeria/});
    await notebook.click();
    await page.getByRole("button",{name:"Go with Yoppo",exact:true}).click();
    await page.getByText("Yoppo · Valeria",{exact:true}).waitFor();
    assert.equal(await page.getByRole("combobox").count(),0);
    await page.getByRole("link",{name:"Montevideo map",exact:true}).click();
    await page.getByRole("button",{name:"Start my journey",exact:true}).click();
    await page.locator('[data-uy-arrival="arrival"]').getByRole("button",{name:"Montevideo",exact:true}).click();
    await page.getByText("You got it.",{exact:true}).waitFor();
    await page.goto(base + "/yo/langues/espagnol/cours/uruguay?lang=en&vue=carnet");
    await page.locator('a[href*="/cours/uruguay/a1?"]').click();
    await page.getByRole("button", { name: "Una empanada, por favor.", exact: true }).click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).waitFor();
    console.log("Uruguay: first market order accepted.");

    const catalog = new URL("/yo/langues?lang=en", base);
    const languages = getYoPublicLanguages();
    assert.equal(languages.length, 9);
    for (const language of languages) {
      await page.goto(catalog.toString());
      const list = page.getByTestId("yo-language-quick-start");
      const direct = ["espagnol", "coreen"].includes(language.slug);
      const path = direct ? language.landingRoute : language.path;
      const link = list.locator('a[href="' + path + '?lang=en"]').first();
      if (!direct) {
        await list.getByRole("button", { name: new RegExp(language.name.en.split(" / ")[0]) }).click();
      }
      await link.click();
      await page.waitForURL(url => url.pathname === path || url.pathname.startsWith("/yo/langues/" + language.slug + "/"));
      assert.ok((await page.locator("body").innerText()).length > 20);
      assert.equal(await page.getByRole("heading", { name: /page (not found|introuvable)/i }).count(), 0);
      console.log("Mobile entry: " + language.slug + " → " + new URL(page.url()).pathname);
    }
    await page.goto(base + "/yo?lang=en");
    await page.getByTestId("yo-course-republique-dominicaine").click();
    assert.equal(await page.locator('[data-yo-premium-unlock-cta-button], a[href*="buy.stripe.com"], a[href*="checkout.stripe.com"]').count(), 0);
    await page.locator('[data-testid="yo-course-hero-primary-cta"]:visible').first().click();
    const deck = page.getByTestId("yo-lesson-deck");
    for (const screen of ["scene", "mission", "country", "history", "food"]) {
      await deck.locator('[data-yo-lesson-deck-screen-host-id="' + screen + '"]').waitFor();
      await deck.locator("footer button").last().click();
    }
    const exercise = deck.locator('section[aria-labelledby="' + demo.id + '-title"]');
    for (const [index, item] of demo.items.entries()) {
      const audio = exercise.getByRole("button", { name: "Play the phrase", exact: true });
      const playing = page.waitForFunction(id => document.querySelector('section[aria-labelledby="' + id + '-title"] [data-yo-audio-state="playing"]') !== null, demo.id);
      await audio.click();
      await playing;
      await exercise.getByRole("button", { name: "Read the phrase" }).click();
      assert.equal(await exercise.locator('[lang="es-419"]').innerText(), item.audioText);
      const correct = item.options.find(option => option.id === item.correctOptionId)!;
      await exercise.getByRole("button", { name: new RegExp(correct.label.en + "$") }).click();
      await exercise.getByRole("button", { name: index === demo.items.length - 1 ? "Finish" : "Next", exact: true }).click();
    }
    await exercise.getByRole("heading", { name: "Practice complete" }).waitFor();
    assert.match(await exercise.innerText(), /Correct on the first try\s*·\s*3\s*\/\s*3/i);
    await exercise.getByRole("button",{name:"Restart",exact:true}).click();
    const first = demo.items[0];
    const wrong = first.options.find(option => option.id !== first.correctOptionId)!;
    const right = first.options.find(option => option.id === first.correctOptionId)!;
    await exercise.getByRole("button",{name:new RegExp(wrong.label.en + "$")}).click();
    await exercise.getByText(first.retryHint.en!,{exact:true}).waitFor();
    assert.equal(await exercise.getByRole("button",{name:"Next",exact:true}).count(),0);
    await exercise.getByRole("button",{name:new RegExp(right.label.en + "$")}).click();
    await exercise.getByRole("button",{name:"Next",exact:true}).click();
    await exercise.getByRole("heading",{name:demo.items[1].prompt.en,exact:true}).waitFor();
    console.log("Dominican Republic: all three recordings played, transcripts matched, 3/3 and checkout closed.");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
