import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createRequire } from "node:module";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PaidSpanishCourses } from "@/components/yo/PaidSpanishCourses";
import { deriveDominicanRdCourseProgress, DOMINICAN_RD_ROUTES } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";
import { DOMINICAN_RD_COURSE_ID } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import { YoAppHeader } from "@/components/yo/YoAppHeader";
import { YoLanguageQuickStart } from "@/components/yo/YoLanguageQuickStart";
import { yopratiqoProductConfig } from "@/lib/yo/yopratiqoProductConfig";
import { catalogRouteExists } from "./sharedRouteAssertion";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";

const read = (file: string) => readFileSync(file, "utf8");
const catalog = read("app/yo/langues/page.tsx");
const quick = read("components/yo/YoLanguageQuickStart.tsx");
const publicCatalog = read("lib/yo/publicCatalog.ts");
const { JSDOM } = createRequire(import.meta.url)("jsdom");
const expected = ["/yo/langues/anglais/demarrer", "/yo/langues/francais-quebec/demarrer",
 "/yo/langues/espagnol", "/yo/langues/japonais/demarrer", "/yo/langues/italien/parcours",
 "/yo/langues/allemand/demarrer", "/yo/langues/portugais-bresil/demarrer", "/yo/langues/mandarin/demarrer", "/yo/langues/coreen"];

for (const locale of ["fr", "en", "es"] as const) test(`${locale}: all available languages have real SSR learning-entry links`, () => {
 const html = renderToStaticMarkup(React.createElement(YoLanguageQuickStart, {locale}));
 const document = new JSDOM(html).window.document as Document;
 const cards = Array.from(document.querySelectorAll("ul > li"));
 const hrefs = cards.map(card => card.querySelector("a.yo-course-row, a.yo-course-primary")!.getAttribute("href")!);
 assert.equal(document.querySelector('a[href^="/voyages/bologne/"]')?.getAttribute("href"), `/voyages/bologne/index.html?lang=${locale}`);
 assert.equal(hrefs.length, getYoPublicLanguages().length);
 for (const [index, card] of cards.entries()) {
   const details = card.querySelector("details");
   const item = getYoPublicLanguages()[index];
   if (item.slug === "espagnol" || item.slug === "coreen") {
     assert.equal(details, null);
     assert.equal(card.querySelectorAll("a").length, 1);
     assert.equal(card.querySelector("a.yo-course-row")?.getAttribute("href")?.split("?")[0], item.landingRoute);
     continue;
   }
   assert.ok(details);
   assert.equal(details.open, false);
   assert.equal(details.getAttribute("name"), "yo-quick-start-language");
   const summary = details.querySelector(":scope > summary");
   assert.ok(summary);
   assert.equal(summary.querySelector("a, button"), null);
   assert.equal(card.querySelectorAll("a").length, details.querySelectorAll("a").length);
   const program = card.querySelector('a[data-yo-action="program"]');
   assert.ok(program, "optional program link must not replace direct learning");
   assert.equal(program.getAttribute("href")!.split("?")[0], getYoPublicLanguages()[index].landingRoute);
 }
 assert.deepEqual(hrefs.map(href=>href.split("?")[0]).sort(), [...expected].sort());
 for (const href of hrefs) {
   const url = new URL(href, "https://www.pratiqo.ca");
   assert.equal(url.searchParams.get("lang"), locale === "fr" ? null : locale);
   assert.ok(catalogRouteExists(url.pathname), href);
 }
 assert.match(html, /Yoppo/);
 assert.equal(document.querySelector("a[hidden], a[aria-disabled=true], a[href*=checkout]"), null);
 assert.match(html, /min-w-0/);
 assert.match(html, /break-words/);
});
for (const locale of ["fr", "en", "es"] as const) test(`both paid courses are one tap away in ${locale} with or without saved progress`, () => {
  for (const ids of [[], ["module-2"], ["module-2", "module-3", "module-4", "module-5"]]) {
    const progress = deriveDominicanRdCourseProgress(ids.map(module_id => ({
      course_id: DOMINICAN_RD_COURSE_ID, module_id, progress_state: "completed" as const,
    })));
    const html = renderToStaticMarkup(React.createElement(PaidSpanishCourses, { locale, progress }));
    const doc = new JSDOM(html).window.document as Document;
    const links = [...doc.querySelectorAll("ul > li > a")];
    assert.deepEqual(links.map(link => link.getAttribute("href")), [
      "/yo/langues/espagnol/cours/uruguay", DOMINICAN_RD_ROUTES.courseHome,
    ].map(path => buildYoLocaleHref(path, locale)));
    assert.deepEqual(links.map(link => link.querySelector("strong")?.textContent), [
      { fr: "Aventure rioplatense", en: "Río de la Plata adventure", es: "Aventura rioplatense" }[locale],
      { fr: "République dominicaine", en: "Dominican Republic", es: "República Dominicana" }[locale],
    ]);
    assert.equal(doc.querySelector("details, a[href*=checkout], a[href*='stripe.com']"), null);
    assert.equal(doc.querySelector('[data-testid="yo-resume-dominican"]')?.getAttribute("href") ?? null,
      ids.length === 1 ? buildYoLocaleHref(DOMINICAN_RD_ROUTES["module-3"], locale) : null);
  }
});
test("the catalog header groups secondary destinations and the display language in one menu", () => {
 const html = renderToStaticMarkup(React.createElement(YoAppHeader, {
   locale: "fr", surfaceId: "langues", selectorPath: "/yo/langues", title: "Langues", backHref: "/",
 }));
 const document = new JSDOM(html).window.document as Document;
 const trigger = document.querySelector("button[popovertarget]");
 assert.ok(trigger);
 const menu = document.getElementById(trigger.getAttribute("popovertarget")!);
 assert.equal(menu?.getAttribute("popover"), "auto");
 const destinations = Array.from(menu!.querySelectorAll("a"), link => link.getAttribute("href"));
 for (const href of ["/yo/aujourdhui", "/yo/classement", "/cafe", "/yo/langues?lang=en", "/yo/langues?lang=es"]) {
   assert.ok(destinations.includes(href), href);
 }
 assert.deepEqual(Array.from(document.querySelectorAll("header a")).filter(link => !menu!.contains(link)).map(link => link.getAttribute("href")), ["/"]);
});
test("catalog uses a real viewport shell, a scrollable list, shared header and desktop workspace", () => {
 for (const component of ["YoAppShell", "YoAppShellScroller", "YoAppHeader", "YoDesktopAppWorkspace", "YoLanguageQuickStart"])
   assert.match(catalog, new RegExp("<"+component+"\\b"));
 assert.doesNotMatch(catalog, /YoStepNavigator|YoAdaptiveStepShell|YoScreenPager/);
 assert.match(catalog, /backHref="\/"\s+backLabel=\{t\(lstr\("Retour à Pratiqo"/);
 const header = read("components/yo/YoAppHeader.tsx");
 assert.match(header, /<YoPratiqoLogo/);
 assert.match(header, /<YoLanguageSelector/);
});
test("language choice comes first; Spanish destinations remain grouped under Spanish", () => {
 const home=read("app/yo/page.tsx"), student=read("components/yo/YoStudentHubContent.tsx");
 assert.match(read("app/yo/langues/espagnol/page.tsx"), /<PaidSpanishCourses[\s\S]*?<details/);
 assert.match(home, /<YoLanguageQuickStart locale=\{locale\} headingLevel="h1"[\s\S]*?<details/);
 assert.doesNotMatch(home, /<PaidSpanishCourses/);
 assert.match(student, /buildYoLocaleHref\("\/yo\/langues", l\)[\s\S]*?<details>[\s\S]*?<PaidSpanishCourses/);
 assert.match(home, /<YoLanguageSelector locale=\{locale\}/);
});
test("the live catalog keeps francisation within Quebec French and never advertises unfinished languages", () => {
 for(const label of ["Français québécois / Francisation","Quebec French / Francization","Francés quebequense / Francización"]) assert.ok(publicCatalog.includes(label));
 assert.ok(!getYoPublicLanguages().some(course => course.slug === "musique" || course.slug === "portugais"));
 assert.match(publicCatalog, /isAccessibleForFree/);
 assert.equal(yopratiqoProductConfig.premiumModulesEnabled,false);
});
test("catalog remains free of privileged APIs, payment code and generated audio", () => {
 for(const source of [catalog,quick]) assert.doesNotMatch(source,/from\s+["'](?:stripe|@supabase|openai|@\/lib\/(?:stripe|payments|tax|membrePro)|@\/scripts\/)|service[_-]?role/i);
});
