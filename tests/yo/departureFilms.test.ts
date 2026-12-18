import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { DepartureFilm } from "@/components/yo/DepartureFilm";
import { JourneyLink } from "@/components/yo/JourneyLink";
import { yoLanguageHome } from "@/lib/yo/localize";
import { YoNavButton } from "@/components/yo/YoNavButton";
import CountryMap from "@/app/yo/langues/espagnol/cours/[cours]/page";

test("standalone journeys use document navigation, not a flight request to static HTML", () => {
  for (const path of ["/yo/langues/italien/parcours", "/yo/langues/espagnol/cours/uruguay"]) {
    for (const href of [path, path + "?lang=fr"]) {
      const link = JourneyLink({ href, children: "Voyage" });
      assert.equal(link.type, "a");
      assert.equal(link.props.href, href);
    }
    for (const suffix of ["?lang=en", "?lang=es", "?vue=carte-postale", "/u01", "?niveau=A1"]) {
      assert.notEqual(JourneyLink({ href: path + suffix }).type, "a");
    }
  }
  assert.notEqual(JourneyLink({ href: "/yo/langues/espagnol/cours/republique-dominicaine" }).type, "a");
});

test("brand navigation opens the picker, not a country or a login route", () => {
  for (const variant of ["desktop", "mobile"] as const) {
    const html = renderToStaticMarkup(createElement(YoNavButton, { variant }));
    assert.match(html, /href="\/yo\/langues"/);
  }
  assert.equal(yoLanguageHome("en"), "/yo/langues?lang=en");
  assert.equal(yoLanguageHome("es"), "/yo/langues?lang=es");
  assert.equal(yoLanguageHome("unsupported"), "/yo/langues");
});

for (const city of ["bologne", "montevideo"] as const) {
  test(`${city}: standalone and React pages share a player with a local film per UI language`, () => {
    const page = readFileSync(`public/voyages/${city}/index.html`, "utf8");
    assert.ok(page.includes(`<yo-departure city="${city}">`));
    assert.ok(page.includes('/companion/travel/departures/player.js'));
    for (const locale of ["fr", "en", "es"] as const) {
      const markup = renderToStaticMarkup(createElement(DepartureFilm, { city, locale }));
      assert.ok(markup.includes(`city="${city}" lang="${locale}"`));
      assert.doesNotMatch(markup, /\.mp4/, "no movie preload in the picker");
      assert.ok(statSync(`public/companion/travel/departures/${city}-${locale}.mp4`).size > 1024);
    }
  });
}

test("Montevideo opens its flight on entry but not on a saved map or a Dominican route", async () => {
  const map = async (cours: string, vue?: string) => renderToStaticMarkup(await CountryMap({
    params: Promise.resolve({ cours }), searchParams: Promise.resolve({ lang: "fr", vue }),
  }));
  await assert.rejects(map("uruguay"), { digest: "NEXT_REDIRECT;replace;/voyages/montevideo/index.html?lang=fr;307;" });
  const main = await map("uruguay","carnet");
  assert.match(main, /Aventure rioplatense/);
  const english = renderToStaticMarkup(await CountryMap({
    params: Promise.resolve({cours:"uruguay"}),searchParams:Promise.resolve({lang:"en"})
  }));
  assert.match(english, /<yo-departure city="montevideo"/);
  assert.doesNotMatch(await map("uruguay", "carnet"), /<yo-departure/);
  assert.doesNotMatch(await map("republique-dominicaine"), /<yo-departure/);
});
