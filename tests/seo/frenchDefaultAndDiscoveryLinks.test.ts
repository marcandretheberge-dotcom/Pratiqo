/**
 * Search Console (2026-12-13): pages declared lang="fr" were served in English
 * to Google, and city, subject and language pages had almost no crawlable
 * internal link. These tests keep both fixes in place.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_LOCALE, SITE_DEFAULT_LOCALE, isCrawlerUserAgent, normalizeLocale } from "../../lib/i18n/types";
import { buildDiscoveryLinkGroups } from "../../components/seo/SiteDiscoveryLinks";
import { isMarketSeoEnabled } from "../../lib/config/markets";
import { SUBJECT_LANDING_PATHS } from "../../lib/seo/subjectLandingPages";

test("a visitor without a saved preference gets French; unknown stored values keep the English fallback", () => {
  assert.equal(SITE_DEFAULT_LOCALE, "fr");
  assert.equal(DEFAULT_LOCALE, "en", "email and stored-value fallbacks are unchanged");
  assert.equal(normalizeLocale("klingon"), "en");
  const server = readFileSync("lib/i18n/server.ts", "utf8");
  assert.match(server, /saved \? normalizeLocale\(saved\) : SITE_DEFAULT_LOCALE/);
  const context = readFileSync("lib/locale-context.tsx", "utf8");
  assert.match(context, /useState<Locale>\(SITE_DEFAULT_LOCALE\)/, "first client render matches the French server render");
  assert.match(context, /isCrawlerUserAgent\(navigator\.userAgent\)\) return;/, "crawlers are never switched by geo or browser language");
});

test("crawler detection covers search engines and leaves real browsers alone", () => {
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1",
  ]) assert.equal(isCrawlerUserAgent(ua), true, ua);
  for (const ua of [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    "",
  ]) assert.equal(isCrawlerUserAgent(ua), false, ua || "empty");
  assert.equal(isCrawlerUserAgent(null), false);
});

test("discovery links only use sitemap paths and label them in the page language", () => {
  const groups = buildDiscoveryLinkGroups([
    { path: "/tuteurs/montreal" },
    { path: "/cours/espagnol/montreal" },
    { path: "/tuteurs/not-a-city" },
    { path: "/cours/espagnol/not-a-city" },
    { path: "/something/else" },
  ], "fr");
  assert.deepEqual(groups.cities, [{ href: "/tuteurs/montreal", label: "Montréal" }]);
  assert.deepEqual(groups.subjects[0], { href: "/cours/espagnol/montreal", label: "Espagnol à Montréal" });
  assert.ok(groups.subjects.some(link => link.href === "/cours/arts-martiaux"), "subject landings are linked");
  assert.ok(groups.subjects.every(link => !link.href.includes("not-a-city")), "unknown slugs are never linked");
  assert.ok(groups.languages.length > 0, "indexable YoPratiqo languages are linked");
  assert.ok(groups.languages.every(link => link.href.startsWith("/yo/langues/") && link.label.length > 0));
  assert.equal(buildDiscoveryLinkGroups([{ path: "/cours/espagnol/montreal" }], "en").subjects[0].label, "Espagnol in Montréal");
});

test("local results never crowd out permanent subject pages and the discovery shortcuts", () => {
  const paths = [
    "/cours/espagnol/montreal", "/cours/francais/montreal", "/cours/mathematiques/varennes",
    "/cours/piano/saint-georges", "/cours/guitare/saint-georges", "/cours/musique/saint-georges",
    "/cours/espagnol/saint-georges", "/cours/francais/saint-georges",
  ];
  for (const locale of ["fr", "en", "es"] as const) {
    const groups = buildDiscoveryLinkGroups(paths.map(path => ({ path })), locale);
    assert.deepEqual(groups.subjects.map(link => link.href), [...paths, ...SUBJECT_LANDING_PATHS]);
    assert.equal(groups.subjects.filter(link => link.href === "/cours/photographie").length, 1);
    const guides = groups.guides.map(link => link.href);
    assert.ok(guides.includes("/trouver-mon-prof"));
    assert.ok(guides.includes("/en/learn-spanish"));
    assert.equal(guides.includes("/uy"), isMarketSeoEnabled("UY"));
    assert.ok(groups.guides.every(link => link.label.trim()));
  }
});

test("the homepage, subject landings and public profiles render the links on the server", () => {
  for (const file of ["app/page.tsx", "app/cours/[disciplineSlug]/page.tsx", "app/professeurs/[slug]/page.tsx"]) {
    assert.match(readFileSync(file, "utf8"), /<SiteDiscoveryLinks locale=\{locale\} \/>/, file);
  }
  assert.doesNotMatch(readFileSync("components/seo/SiteDiscoveryLinks.tsx", "utf8"), /"use client"/);
});
