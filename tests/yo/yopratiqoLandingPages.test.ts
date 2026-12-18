/**
 * YoPratiqo landing-page regression suite.
 *
 * Static-source, server-rendered page and pure-helper tests. No browser, no network, no
 * Stripe, Supabase, RLS, migrations, booking, search internals,
 * Membre Pro, or audio files.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

import YoHubPage from "@/app/yo/page";
import { buildYoLocaleHref } from "@/lib/yo/localize";
import { SITE_URL } from "@/lib/seo/site";
import { buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";
import {
  getYoPratiqoModuleBySlug,
  yopratiqoProductConfig,
  type YoPratiqoModuleSlug,
} from "@/lib/yo/yopratiqoProductConfig";

const REPO_ROOT = process.cwd();
const { JSDOM } = createRequire(join(REPO_ROOT, "package.json"))("jsdom") as {
  JSDOM: new (html: string) => { window: Window };
};

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8").replace(/\r\n/g, "\n");
}

function exists(relativePath: string): boolean {
  return existsSync(join(REPO_ROOT, relativePath));
}

type TestFn = () => void | Promise<void>;
const tests: Array<{ name: string; fn: TestFn }> = [];

function test(name: string, fn: TestFn): void {
  tests.push({ name, fn });
}

const LANDING_ROUTES: Array<{
  slug: YoPratiqoModuleSlug;
  seoId:
    | "englishLanding"
    | "frenchQuebecLanding"
    | "spanishLanding"
    | "japaneseLanding"
    | "italianLanding";
  file: string;
}> = [
  {
    slug: "anglais",
    seoId: "englishLanding",
    file: "app/yo/langues/anglais/page.tsx",
  },
  {
    slug: "francais-quebec",
    seoId: "frenchQuebecLanding",
    file: "app/yo/langues/francais-quebec/page.tsx",
  },
  {
    slug: "espagnol",
    seoId: "spanishLanding",
    file: "app/yo/langues/espagnol/page.tsx",
  },
  {
    slug: "japonais",
    seoId: "japaneseLanding",
    file: "app/yo/langues/japonais/page.tsx",
  },
  {
    slug: "italien",
    seoId: "italianLanding",
    file: "app/yo/langues/italien/page.tsx",
  },
];

test("all five YoPratiqo language landing routes exist", () => {
  assert.equal(yopratiqoProductConfig.currentFreeIntroModules.length, 5);

  for (const route of LANDING_ROUTES) {
    assert.ok(exists(route.file), `${route.file} must exist`);
    const moduleConfig = getYoPratiqoModuleBySlug(route.slug);
    assert.equal(route.file, `app${moduleConfig.landingRoute}/page.tsx`);
  }
});

test("landing pages use the shared landing component and central metadata helper", () => {
  for (const route of LANDING_ROUTES) {
    const src = read(route.file);
    assert.match(src, route.slug === "espagnol" ? /SpanishScreen/ : /YoLanguageLandingPage/);
    assert.match(src, /generateMetadata/);
    assert.ok(
      src.includes(`buildYoPratiqoMetadata("${route.seoId}", params.lang)`),
      `${route.file} must request ${route.seoId}`,
    );
    assert.ok(!/pratiqo\.com\b/.test(src));
  }
});

test("landing config links every page to its intro route and teacher CTA", () => {
  for (const route of LANDING_ROUTES) {
    const moduleConfig = getYoPratiqoModuleBySlug(route.slug);
    assert.ok(moduleConfig.introRoute.endsWith("/intro"));
    assert.ok(moduleConfig.landingRoute.startsWith("/yo/langues/"));
    assert.ok(moduleConfig.teacherSearchUrl.startsWith("/trouver-un-prof?q="));
    assert.ok(!moduleConfig.teacherSearchUrl.includes("pratiqo.com"));
  }

  const landingComponent = read("components/yo/YoLanguageLandingPage.tsx");
  const teacherBridge = read("components/yo/YoTeacherBridgeCard.tsx");
  assert.match(landingComponent, /moduleConfig\.introRoute/);
  assert.match(landingComponent, /moduleConfig\.teacherSearchUrl/);
  assert.match(teacherBridge, /moduleConfig\.teacherSearchUrl/);
});

test("landing pages have a clear primary intro CTA and secondary teacher CTA", () => {
  const landingComponent = read("components/yo/YoLanguageLandingPage.tsx");
  const teacherBridge = read("components/yo/YoTeacherBridgeCard.tsx");

  assert.match(landingComponent, /Start the free intro/);
  assert.match(landingComponent, /Commencer l.intro gratuite/);
  assert.match(landingComponent, /Find a teacher on Pratiqo/);
  assert.match(landingComponent, /Trouver un professeur sur Pratiqo/);
  assert.match(landingComponent, /bg-\[#0F6E56\]/);
  assert.match(teacherBridge, /Find a teacher on Pratiqo/);
  assert.match(teacherBridge, /border border-\[#0F6E56\]/);
});

test("landing metadata canonicals use www.pratiqo.ca and are indexable in phase 1", () => {
  for (const route of LANDING_ROUTES) {
    const moduleConfig = getYoPratiqoModuleBySlug(route.slug);
    const metadata = buildYoPratiqoMetadata(route.seoId, "fr");

    assert.equal(
      metadata.alternates?.canonical,
      `${SITE_URL}${moduleConfig.landingRoute}`,
    );
    assert.ok(JSON.stringify(metadata).includes("https://www.pratiqo.ca"));
    assert.ok(!JSON.stringify(metadata).includes("pratiqo.com"));
    // Phase 1 SEO exposure: language landing pages are indexable. The
    // assertion is keyed off the central config flag so it stays in
    // sync if landing indexing is ever paused later.
    assert.deepEqual(metadata.robots, {
      index: yopratiqoProductConfig.landingPageIndexingEnabled,
      follow: yopratiqoProductConfig.landingPageIndexingEnabled,
    });
    assert.equal(metadata.robots?.index, true);
  }
});

test("landing pages include legal-safe educational disclaimer copy", () => {
  const disclaimer = read("components/yo/YoLegalDisclaimer.tsx");
  assert.match(disclaimer, /garantie de maîtrise d’une langue/);
  assert.match(disclaimer, /no guarantee of language fluency/);
  assert.match(disclaimer, /exam success/);
  assert.match(disclaimer, /immigration outcomes/);
  assert.match(disclaimer, /not legal or immigration advice/);
  assert.match(disclaimer, /teacher marketplace bookings remain separate/);
});

test("landing copy avoids unsafe guarantees, fake social proof, and fake pricing", () => {
  const sources = [
    read("lib/yo/yopratiqoLandingContent.ts"),
    read("components/yo/YoLegalDisclaimer.tsx"),
    read("components/yo/YoLanguageLandingPage.tsx"),
    read("components/yo/YoTeacherBridgeCard.tsx"),
  ].join("\n");

  for (const banned of [
    /guaranteed fluency/i,
    /guaranteed exam success/i,
    /guaranteed immigration result/i,
    /government accredited/i,
    /accrédité par le gouvernement/i,
    /fake reviews/i,
    /fake ratings/i,
    /\b4\.9\b/,
    /\b5-star\b/i,
    /\$\d/,
    /€\d/,
  ]) {
    assert.ok(!banned.test(sources), `unsafe copy matched ${banned}`);
  }
});

test("phase 1 indexing model: hub + landing on, intro pages remain noindex", () => {
  // Hub + landing layer is publicly discoverable.
  assert.equal(yopratiqoProductConfig.hubIndexingEnabled, true);
  assert.equal(yopratiqoProductConfig.landingPageIndexingEnabled, true);
  // Intro lesson surface stays noindex until ready for public ranking.
  assert.equal(yopratiqoProductConfig.introPageIndexingEnabled, false);
  // Backwards-compat alias must NEVER drift away from the intro flag.
  assert.equal(
    yopratiqoProductConfig.moduleIndexingEnabled,
    yopratiqoProductConfig.introPageIndexingEnabled,
    "moduleIndexingEnabled must remain an alias of introPageIndexingEnabled",
  );
  // Course schema becomes available the moment landing pages are
  // indexable; the per-page gate (`shouldPublishYoCourseSchema`)
  // restricts publication to landing pages only.
  assert.equal(yopratiqoProductConfig.courseSchemaEnabled, true);
});

test("lawyer-review document exists and covers required topics", () => {
  const docPath = "docs/legal/yopratiqo-lawyer-review.md";
  assert.ok(exists(docPath), "lawyer review document must exist");
  const src = read(docPath);

  assert.match(src, /DRAFT — FOR LAWYER REVIEW ONLY/);
  for (const topic of [
    /refund and cancellation/i,
    /no fluency guarantee/i,
    /privacy and Law 25/i,
    /tax display/i,
    /AI-generated audio/i,
    /teacher marketplace bookings remain a separate/i,
  ]) {
    assert.match(src, topic);
  }
});

test("the hub offers the catalog, the playable free intro and Québec French in each supported hub language", async () => {
  for (const lang of ["fr", "en"] as const) {
    const html = renderToStaticMarkup(await YoHubPage({ searchParams: Promise.resolve({ lang }) }));
    const dom = new JSDOM(html);
    try {
      const doc = dom.window.document;
      assert.equal(doc.querySelector('[data-testid="yo-paid-courses"]'), null);
      const picker = doc.querySelector('[data-testid="yo-language-quick-start"]');
      assert.equal(picker?.querySelector("h1")?.textContent,lang === "fr" ? "Choisis ta langue" : "Choose a language");
      assert.ok(picker?.querySelector('a[href="' + buildYoLocaleHref("/yo/langues/espagnol",lang) + '"]'));
      assert.ok(picker?.querySelectorAll(".yo-course-row").length);
      assert.ok(Array.from(doc.querySelectorAll("a")).some(link => link.getAttribute("href") === buildYoLocaleHref("/yo/langues", lang)));
      const about = Array.from(doc.querySelectorAll("details")).find(section =>
        section.querySelector("summary")?.textContent?.trim() === (lang === "fr" ? "Découvrir YoPratiqo" : "About YoPratiqo"));
      assert.ok(about);
      const links = Array.from(about.querySelectorAll("a"));
      const intro = links.find(link => link.getAttribute("href") === buildYoLocaleHref("/yo/langues/espagnol/pays/republique-dominicaine/intro", lang));
      assert.ok(intro?.textContent?.trim().startsWith(lang === "fr" ? "Essayer l’introduction gratuite" : "Try the free introduction"));
      assert.ok(links.some(link => link.getAttribute("href") === buildYoLocaleHref("/yo/langues/francais-quebec", lang)));
      assert.ok(!links.some(link => /checkout|buy\.stripe\.com/i.test(link.href)));
    } finally {
      dom.window.close();
    }
  }
});

test("landing-layer files do not import forbidden product areas", () => {
  for (const file of [
    "components/yo/YoLanguageLandingPage.tsx",
    "components/yo/YoTeacherBridgeCard.tsx",
    "components/yo/YoLegalDisclaimer.tsx",
    "lib/yo/yopratiqoLandingContent.ts",
  ]) {
    const src = read(file);
    assert.ok(!/stripe|supabase|rls|\bmigration\b|membre pro|commission/i.test(src));
  }
});

(async () => {
  let passed = 0;

  for (const entry of tests) {
    try {
      await entry.fn();
      passed += 1;
      console.log(`ok - ${entry.name}`);
    } catch (error) {
      console.error(`not ok - ${entry.name}`);
      throw error;
    }
  }

  console.log(`\n${passed} YoPratiqo landing-page assertions passed.`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
