/**
 * Brazilian Portuguese (pt-BR) — targeted Spanish-learning funnel.
 *
 * Covers: locale normalization and Accept-Language detection, the pt → es → en
 * dictionary fallback, the YoPratiqo `t()` / `lstr()` / `pickYoCopy()` helpers,
 * the funnel entry redirect, SEO alternates, email fallback, and a static scan
 * proving every inline string on the targeted pages carries a `pt` value.
 *
 * Run: node --import tsx tests/i18n/ptBrazilianPortuguese.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import en from "../../lib/i18n/locales/en.json";
import es from "../../lib/i18n/locales/es.json";
import pt from "../../lib/i18n/locales/pt.json";
import { getFallbackDictionary, translate } from "../../lib/i18n/dictionaries";
import { PT_TARGETED_KEYS } from "../../lib/i18n/ptTargetedKeys";
import {
  SUPPORTED_LOCALES,
  completeLocale,
  isLocale,
  localeFromAcceptLanguage,
  localeToBcp47,
  normalizeLocale,
  type TranslationKey,
} from "../../lib/i18n/types";
import { normalizeEmailLocale, resolveEmailLocaleFromOptional } from "../../lib/email/locale";
import {
  formatYoPrice,
  getYoInterfaceLocale,
  getYoLocale,
  htmlLangFor,
  lstr,
  pickYoCopy,
  t,
  yoLegacyLocale,
} from "../../lib/yo/localize";
import { isYoPtFunnelPath, resolveYoPtEntryRedirect } from "../../lib/yo/ptFunnel";
import {
  getYoPratiqoLanguageAlternates,
  isYoPratiqoRouteIndexable,
  resolveYoPratiqoInterfaceLocale,
  resolveYoPratiqoPageLocale,
} from "../../lib/yo/yopratiqoSeo";
import { yoPresentationLocaleFor, yoPublicCatalog } from "../../lib/yo/publicCatalog";
import { dominicanRepublicA1 } from "../../lib/yo/dominicanRepublicA1";
import { spanishIntroA1 } from "../../lib/yo/spanishIntroA1";
import { YO_COPY } from "../../lib/yo/copy";

type TestFn = () => void | Promise<void>;
const tests: Array<{ name: string; fn: TestFn }> = [];
function test(name: string, fn: TestFn) {
  tests.push({ name, fn });
}
const ROOT = process.cwd();
const read = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");

// ── Locale infrastructure ────────────────────────────────────────────────

test("pt is a supported interface locale", () => {
  assert.ok((SUPPORTED_LOCALES as readonly string[]).includes("pt"));
  assert.equal(isLocale("pt"), true);
  assert.equal(localeToBcp47("pt"), "pt-BR");
});

test("normalizeLocale maps pt, pt-BR, pt_BR and human names to pt", () => {
  for (const value of ["pt", "pt-BR", "pt_BR", "pt-br", "PT_br", "português", "Portugues", "Portuguese", "Português (Brasil)"]) {
    assert.equal(normalizeLocale(value), "pt", value);
  }
  // Existing behaviour is untouched.
  assert.equal(normalizeLocale("es-UY"), "es");
  assert.equal(normalizeLocale("fr_CA"), "fr");
  assert.equal(normalizeLocale("klingon"), "en");
});

test("Accept-Language picks pt-BR by quality and skips unsupported tags", () => {
  assert.equal(localeFromAcceptLanguage("pt-BR,pt;q=0.9,en-US;q=0.8"), "pt");
  assert.equal(localeFromAcceptLanguage("de-DE, pt-BR;q=0.8, en;q=0.5"), "pt");
  assert.equal(localeFromAcceptLanguage("en;q=0.4, pt-BR;q=0.9"), "pt");
  assert.equal(localeFromAcceptLanguage("es-UY,es;q=0.9"), "es");
  assert.equal(localeFromAcceptLanguage("de-DE", "fr"), "fr");
  assert.equal(localeFromAcceptLanguage(null, "fr"), "fr");
  assert.equal(localeFromAcceptLanguage("pt-BR;q=0"), "en");
});

test("completeLocale sends pt to the Spanish copy tables and emails", () => {
  assert.equal(completeLocale("pt"), "es");
  assert.equal(completeLocale("fr"), "fr");
  assert.equal(normalizeEmailLocale("pt-BR"), "es");
  assert.equal(resolveEmailLocaleFromOptional("pt"), "es");
});

// ── Dictionary fallback ──────────────────────────────────────────────────

test("every targeted funnel key is authored in pt.json", () => {
  const dict = pt as Record<string, string>;
  const missing = PT_TARGETED_KEYS.filter((key) => !dict[key]?.trim());
  assert.deepEqual(missing, []);
  for (const key of PT_TARGETED_KEYS) assert.equal(translate("pt", key), dict[key]);
});

test("pt.json only contains keys that exist in en.json, without duplicates", () => {
  const extra = Object.keys(pt).filter((key) => !(key in en));
  assert.deepEqual(extra, []);
  const raw = read("lib/i18n/locales/pt.json");
  const scanned = [...raw.matchAll(/^ {2}"((?:[^"\\]|\\.)+)"\s*:/gm)].map((m) => m[1]);
  assert.equal(scanned.length, Object.keys(pt).length, "duplicate key in pt.json");
});

test("missing pt keys fall back to es, then en — never to a raw key", () => {
  const esDict = es as Record<string, string>;
  const ptDict = pt as Record<string, string>;
  const missing = Object.keys(en).find((key) => !(key in ptDict) && esDict[key]) as TranslationKey;
  assert.ok(missing, "expected at least one key that pt does not author");
  assert.equal(translate("pt", missing), esDict[missing]);

  const full = getFallbackDictionary("pt");
  for (const key of Object.keys(en) as TranslationKey[]) {
    assert.ok(full[key] && full[key] !== key, `pt resolved ${key} to a raw key`);
  }
  // Complete locales are unaffected.
  assert.equal(translate("fr", "loginWorking"), (JSON.parse(read("lib/i18n/locales/fr.json")) as Record<string, string>).loginWorking);
});

// ── YoPratiqo helpers ────────────────────────────────────────────────────

test("Yo locale parsing: pt on funnel surfaces, es fallback elsewhere", () => {
  assert.equal(getYoInterfaceLocale("pt"), "pt");
  assert.equal(getYoInterfaceLocale("pt-BR"), "pt");
  assert.equal(getYoInterfaceLocale(["pt_BR"]), "pt");
  assert.equal(getYoInterfaceLocale("xx"), "fr");
  assert.equal(getYoLocale("pt"), "es", "untranslated Yo pages read ?lang=pt as Spanish");
  assert.equal(getYoLocale("en"), "en");
  assert.equal(yoLegacyLocale("pt"), "es");
  assert.equal(htmlLangFor("pt"), "pt-BR");
});

test("lstr keeps its positional API and accepts an optional pt argument or object", () => {
  assert.deepEqual(lstr("Bonjour"), { fr: "Bonjour", en: "Bonjour" });
  assert.deepEqual(lstr("Bonjour", "Hello"), { fr: "Bonjour", en: "Hello" });
  assert.deepEqual(lstr("Bonjour", "Hello", "Hola"), { fr: "Bonjour", en: "Hello", es: "Hola" });
  assert.deepEqual(lstr("Bonjour", "Hello", "Hola", "Olá"), { fr: "Bonjour", en: "Hello", es: "Hola", pt: "Olá" });
  assert.deepEqual(lstr("Bonjour", "Hello", undefined, "Olá"), { fr: "Bonjour", en: "Hello", pt: "Olá" });
  assert.deepEqual(lstr({ fr: "Bonjour", pt: "Olá" }), { fr: "Bonjour", en: "Bonjour", pt: "Olá" });
});

test("t() resolves pt → es → en → fr", () => {
  assert.equal(t(lstr("Bonjour", "Hello", "Hola", "Olá"), "pt"), "Olá");
  assert.equal(t(lstr("Bonjour", "Hello", "Hola"), "pt"), "Hola");
  assert.equal(t({ fr: "Bonjour", en: "Hello" }, "pt"), "Hello");
  assert.equal(t({ fr: "Bonjour", en: "" }, "pt"), "Bonjour");
  // Existing locales keep their behaviour.
  assert.equal(t(lstr("Bonjour", "Hello"), "es"), "Bonjour");
  assert.equal(t(lstr("Bonjour", "Hello", "Hola", "Olá"), "fr"), "Bonjour");
  assert.equal(pickYoCopy({ fr: "Ouvrir", en: "Open", pt: "Abrir" }, "pt"), "Abrir");
  assert.equal(pickYoCopy({ fr: "Ouvrir", en: "Open", es: "Abrir (es)" }, "pt"), "Abrir (es)");
});

test("formatYoPrice keeps CAD (no BRL) with a comma decimal for pt", () => {
  assert.equal(formatYoPrice(2499, "pt"), "$24,99 CAD");
  assert.equal(formatYoPrice(2499, "en"), "$24.99 CAD");
});

// ── Funnel entry, catalog and SEO ────────────────────────────────────────

test("funnel paths cover /yo and the Spanish course, not other languages", () => {
  for (const path of ["/yo", "/yo/", "/yo/langues/espagnol", "/yo/langues/espagnol/intro", "/yo/langues/espagnol/pays/republique-dominicaine/intro"]) {
    assert.equal(isYoPtFunnelPath(path), true, path);
  }
  for (const path of ["/yo/langues", "/yo/langues/italien", "/yo/langues/espagnolx", "/yo/langues/espagnol/pays/uruguay", "/student/search"]) {
    assert.equal(isYoPtFunnelPath(path), false, path);
  }
});

test("Brazilian visitors entering the funnel from outside land on ?lang=pt", () => {
  const base = {
    pathname: "/yo/langues/espagnol",
    search: "?utm_source=instagram",
    acceptLanguage: "pt-BR,pt;q=0.9,en;q=0.8",
    localeCookie: null,
    secFetchDest: "document",
    secFetchSite: "cross-site",
  };
  assert.equal(resolveYoPtEntryRedirect(base), "/yo/langues/espagnol?utm_source=instagram&lang=pt");
  assert.equal(resolveYoPtEntryRedirect({ ...base, secFetchSite: "none", search: "" }), "/yo/langues/espagnol?lang=pt");
  // Same-site navigation (e.g. clicking "FR" in the selector) is never redirected.
  assert.equal(resolveYoPtEntryRedirect({ ...base, secFetchSite: "same-origin" }), null);
  // Explicit ?lang wins.
  assert.equal(resolveYoPtEntryRedirect({ ...base, search: "?lang=fr" }), null);
  // An explicit site-wide locale choice wins over the browser language.
  assert.equal(resolveYoPtEntryRedirect({ ...base, localeCookie: "fr" }), null);
  assert.equal(resolveYoPtEntryRedirect({ ...base, acceptLanguage: "fr-CA", localeCookie: "pt" }), "/yo/langues/espagnol?utm_source=instagram&lang=pt");
  // Non-Portuguese browsers, sub-resources and non-funnel pages are untouched.
  assert.equal(resolveYoPtEntryRedirect({ ...base, acceptLanguage: "fr-CA,fr;q=0.9" }), null);
  assert.equal(resolveYoPtEntryRedirect({ ...base, secFetchDest: "empty" }), null);
  assert.equal(resolveYoPtEntryRedirect({ ...base, pathname: "/yo/langues/italien" }), null);
});

test("catalog links the Spanish landing in pt and other languages in es", () => {
  const spanish = yoPublicCatalog.find((item) => item.slug === "espagnol");
  const italian = yoPublicCatalog.find((item) => item.slug === "italien");
  const japanese = yoPublicCatalog.find((item) => item.slug === "japonais");
  assert.ok(spanish && italian && japanese);
  assert.equal(yoPresentationLocaleFor(spanish, "pt"), "pt");
  assert.equal(yoPresentationLocaleFor(japanese, "pt"), "es");
  assert.equal(yoPresentationLocaleFor(italian, "pt"), "fr");
  for (const item of yoPublicCatalog) {
    assert.ok(item.name.pt && item.detail.pt, `${item.slug} needs pt name/detail`);
  }
});

test("SEO: pt resolves on funnel routes and adds a pt-BR alternate", () => {
  assert.equal(resolveYoPratiqoInterfaceLocale("hub", "pt"), "pt");
  assert.equal(resolveYoPratiqoInterfaceLocale("spanishLanding", "pt-BR"), "pt");
  assert.equal(resolveYoPratiqoInterfaceLocale("spanishIntro", "pt"), "pt");
  // Routes without pt copy fall back to es when they have it, else the default.
  assert.equal(resolveYoPratiqoInterfaceLocale("japaneseLanding", "pt"), "es");
  assert.notEqual(resolveYoPratiqoInterfaceLocale("languageHub", "pt"), "pt", "untranslated hub never claims pt");
  assert.equal(resolveYoPratiqoInterfaceLocale("languageHub", "fr"), resolveYoPratiqoPageLocale("languageHub", "fr"));
  for (const routeId of ["hub", "spanishLanding"] as const) {
    if (!isYoPratiqoRouteIndexable(routeId)) continue;
    const alternates = getYoPratiqoLanguageAlternates(routeId);
    assert.match(alternates["pt-BR"] ?? "", /[?&]lang=pt$/, `${routeId} pt-BR alternate`);
  }
});

// ── Translated content coverage ──────────────────────────────────────────

function collectMissingPt(value: unknown, path: string, out: string[], seen = new Set<unknown>()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  const record = value as Record<string, unknown>;
  if (typeof record.fr === "string" && typeof record.en === "string") {
    if (typeof record.pt !== "string") out.push(`${path}: ${record.en}`);
    return;
  }
  for (const [key, child] of Object.entries(record)) collectMissingPt(child, `${path}.${key}`, out, seen);
}

test("Spanish intro, Dominican course data and lesson chrome carry pt strings", () => {
  const missing: string[] = [];
  collectMissingPt(spanishIntroA1, "spanishIntroA1", missing);
  collectMissingPt(dominicanRepublicA1, "dominicanRepublicA1", missing);
  for (const section of ["reading", "quiz", "flash", "coach", "unlock", "finalCta", "dialogue", "flashAutoplay", "pronunciation"] as const) {
    collectMissingPt(YO_COPY[section], `YO_COPY.${section}`, missing);
  }
  assert.deepEqual(missing, [], "add a pt value (4th lstr argument) or document the exception");
});

/**
 * Static scan of the targeted page/component sources: every `lstr(...)` call
 * with string-literal arguments has a 4th (pt) argument, and every inline
 * `{ fr: "...", en: "..." }` copy object has a `pt` entry.
 */
const TARGETED_SOURCES = [
  "app/yo/page.tsx",
  "app/yo/langues/espagnol/page.tsx",
  "app/yo/langues/espagnol/intro/page.tsx",
  "components/yo/DominicanRepublicIntroContent.tsx",
  "components/yo/YoLanguageQuickStart.tsx",
  "components/yo/YoListeningExercisePreview.tsx",
  "components/yo/daily/TodayNavLink.tsx",
  "components/yo/study/StudyLinks.tsx",
  "lib/yo/study/navigation.ts",
  "lib/yo/publicCatalog.ts",
];

test("targeted sources have no lstr() call or inline copy object without pt", () => {
  const str = String.raw`"(?:[^"\\]|\\.)*"`;
  const lstrWithoutPt = new RegExp(String.raw`\blstr\(\s*${str}\s*,\s*${str}\s*(?:,\s*${str}\s*)?,?\s*\)`, "g");
  const inlineCopy = /\{[^{}]*\bfr:\s*"[^{}]*\ben:\s*"[^{}]*\}/g;
  const problems: string[] = [];
  for (const rel of TARGETED_SOURCES) {
    const source = read(rel);
    for (const match of source.matchAll(lstrWithoutPt)) problems.push(`${rel}: ${match[0].slice(0, 90)}`);
    for (const match of source.matchAll(inlineCopy)) {
      if (!/\bpt:/.test(match[0])) problems.push(`${rel}: ${match[0].replace(/\s+/g, " ").slice(0, 90)}`);
    }
  }
  assert.deepEqual(problems, []);
});

test("legal pages are not machine-translated: pt readers get a notice", () => {
  const layout = read("components/LegalLayout.tsx");
  assert.match(layout, /locale === "pt"/);
  assert.match(layout, /Versão em português em preparação/);
  for (const page of ["cgu", "confidentialite", "paiements-remboursements", "yo-remboursement"]) {
    assert.match(read(`app/(app)/legal/${page}/page.tsx`), /completeLocale\(normalizeLocale\(localeCookie\)\)/, page);
  }
  // No Portuguese legal markdown was added.
  assert.equal(/\.pt\.md/.test(read("app/(app)/legal/cgu/page.tsx")), false);
});

async function run() {
  for (const { name, fn } of tests) {
    await fn();
    console.log(`ok - ${name}`);
  }
  console.log(`[i18n:pt-BR] ${tests.length} tests passed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
