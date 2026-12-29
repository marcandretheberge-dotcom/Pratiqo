/**
 * Spanish home = one trip with one next action (December 2026 reorganisation).
 *
 *  - The Spanish home leads with destination choice (Uruguay pilot, Dominican
 *    Republic); free practice and the 12-unit course stay below.
 *  - Destination mini-lessons are numbered postcards: no A1–C2 label on the
 *    hub, the destination map or a postcard page, and the old /a1…/c2 URLs
 *    still resolve.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import SpanishHome from "@/app/yo/langues/espagnol/page";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { studyFocuses, studyHref } from "@/lib/yo/study/navigation";
import CountryMap from "@/app/yo/langues/espagnol/cours/[cours]/page";
import MissionPage from "@/app/yo/langues/espagnol/cours/[cours]/[niveau]/page";
import { destinationIds, levels, mapPath, postcardNumber, spanishHub } from "@/lib/yo/spanish/destinations";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import { montevideoStops, tripPath } from "@/lib/yo/spanish/uruguayTrip";
import { generateMetadata as boardMetadata } from "@/app/yo/langues/espagnol/voyage/page";
import UruguayStopPage, { generateMetadata as stopMetadata } from "@/app/yo/langues/espagnol/voyage/[escale]/page";

const { JSDOM } = createRequire(import.meta.url)("jsdom");
const doc = (html: string): Document => new JSDOM(html).window.document;
const CEFR = /\b(?:A1|A2|B1|B2|C1|C2)\b/;
const visibleText = (page: Document) => page.querySelector("main")?.textContent ?? "";

for (const locale of ["fr", "en", "es"] as const) {
  test(`Spanish home leads with destinations, then free practice (${locale})`, async () => {
    const page = doc(renderToStaticMarkup(await SpanishHome({ searchParams: Promise.resolve({ lang: locale }) })));
    assert.equal(page.querySelector("#yo-paid-title")?.textContent, { fr: "Choisis ta destination", en: "Choose your destination", es: "Elige tu destino" }[locale]);
    assert.equal(page.querySelector('[data-testid="yo-course-uruguay"] strong')?.textContent,
      { fr: "Aventure rioplatense", en: "Río de la Plata adventure", es: "Aventura rioplatense" }[locale]);
    const freeWeek = page.querySelector('a[href^="/voyages/montevideo/"]');
    assert.equal(freeWeek?.getAttribute("href"), `/voyages/montevideo/index.html?lang=${locale}`);
    assert.ok(freeWeek?.textContent?.includes({ fr: "Semaine 1 gratuite", en: "Free first week", es: "Primera semana gratis" }[locale]));
    const destinationsLinks = [...page.querySelectorAll('[data-testid="yo-paid-courses"] a')].map(a => a.getAttribute("href"));
    assert.deepEqual(destinationsLinks, [buildYoLocaleHref(mapPath("uruguay"), locale), buildYoLocaleHref(spanishHub + "/pays/republique-dominicaine", locale)]);
    assert.equal(page.querySelectorAll("a.es-primary, button.es-primary").length, 0, "a first visit spends nothing: choosing a destination comes first");
    const hrefs = [...page.querySelectorAll("a")].map(a => a.getAttribute("href"));
    const target = learningLanguageId("es")!;
    for (const path of [buildYoLocaleHref(tripPath, locale),
      buildYoLocaleHref(mapPath("uruguay") + "?vue=carnet", locale),
      buildYoLocaleHref(mapPath("republique-dominicaine") + "?vue=carnet", locale),
      ...studyFocuses.map(focus => studyHref(target, focus, locale)),
      buildYoLocaleHref("/yo/langues/espagnol/parcours?vue=carte#carte", locale), buildYoLocaleHref(spanishHub + "/intro?vue=carte", locale)])
      assert.ok(hrefs.includes(path), `home links to ${path}`);
    assert.doesNotMatch(visibleText(page), CEFR, "the home claims no CEFR level");
  });
}

test("destination maps list numbered postcards without CEFR labels", async () => {
  for (const cours of destinationIds) {
    const page = doc(renderToStaticMarkup(await CountryMap({ params: Promise.resolve({ cours }), searchParams: Promise.resolve({ lang: "fr", vue: cours==="uruguay" ? "carnet" : undefined }) })));
    const postcards = [...page.querySelectorAll(".es-postcards a")];
    assert.equal(postcards.length, levels.length);
    postcards.forEach((link, index) => {
      assert.equal(link.getAttribute("href"), buildYoLocaleHref(`${mapPath(cours)}/${levels[index].toLowerCase()}`, "fr"));
      assert.match(link.textContent ?? "", new RegExp(`Carte postale ${index + 1}`));
    });
    assert.doesNotMatch(visibleText(page), CEFR, `${cours} map claims no CEFR level`);
  }
});

test("old /a1…/c2 postcard URLs still open, numbered and unlabelled", async () => {
  for (const level of levels) {
    const page = doc(renderToStaticMarkup(await MissionPage({
      params: Promise.resolve({ cours: "uruguay", niveau: level.toLowerCase() }), searchParams: Promise.resolve({ lang: "fr" }),
    })));
    assert.match(page.querySelector(".es-kicker")?.textContent ?? "", new RegExp(`Carte postale ${postcardNumber(level)}$`));
    assert.doesNotMatch(page.querySelector(".es-kicker")?.textContent ?? "", CEFR);
  }
});

test("the Uruguay trip pilot stays out of the index and only knows its two stops", async () => {
  const board = await boardMetadata({ searchParams: Promise.resolve({ lang: "fr" }) });
  assert.deepEqual(board.robots, { index: false, follow: false });
  for (const stop of montevideoStops) {
    const meta = await stopMetadata({ params: Promise.resolve({ escale: stop.id }), searchParams: Promise.resolve({ lang: "fr" }) });
    assert.deepEqual(meta.robots, { index: false, follow: false });
  }
  await assert.rejects(() => UruguayStopPage({ params: Promise.resolve({ escale: "punta-del-este" }), searchParams: Promise.resolve({}) }));
});
