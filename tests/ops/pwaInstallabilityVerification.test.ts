import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import manifestRoute from "../../app/manifest";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8").replace(/\r\n/g, "\n");
}

function readJson(relativePath: string): Record<string, unknown> {
  return JSON.parse(read(relativePath)) as Record<string, unknown>;
}

function ok(name: string): void {
  console.log(`ok - ${name}`);
}

function pngDimensions(relativePath: string): { width: number; height: number } {
  const buffer = readFileSync(path.join(root, relativePath));
  assert.equal(buffer.toString("ascii", 1, 4), "PNG", `${relativePath} must be a PNG`);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

const publicManifest = readJson("public/manifest.json");
const manifest = manifestRoute() as Record<string, unknown>;
const appManifestSrc = read("app/manifest.ts");
const sharedManifestSrc = read("lib/pwa/manifest.ts");
const layoutSrc = read("app/layout.tsx");
const swSrc = read("public/sw.js");
const pwaServiceWorkerSrc = read("components/PwaServiceWorker.tsx");
const offlineSrc = read("app/offline/page.tsx");
const packageJson = readJson("package.json") as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

assert.equal(manifest.name, "Pratiqo");
assert.equal(manifest.short_name, "Pratiqo");
assert.equal(manifest.description, "Trouvez et réservez des professeurs indépendants près de chez vous.");
assert.equal(manifest.start_url, "/");
assert.equal(manifest.scope, "/");
assert.equal(manifest.display, "standalone");
assert.equal(manifest.background_color, "#ffffff");
assert.equal(manifest.theme_color, "#1D9E75");
assert.equal(manifest.orientation, "portrait");
assert.equal(manifest.lang, "fr-CA");
assert.deepEqual(manifest.categories, ["education", "lifestyle", "productivity"]);
assert.deepEqual(publicManifest, manifest);
ok("generated manifest has required installability fields and public manifest mirrors it");

for (const required of [
  "PRATIQO_WEB_MANIFEST",
  "PRATIQO_PWA_BACKGROUND_COLOR",
  "PRATIQO_PWA_THEME_COLOR",
  '"lifestyle"',
  'src: "/icons/icon-192-maskable.png"',
]) {
  assert.ok(`${appManifestSrc}\n${sharedManifestSrc}`.includes(required), `PWA manifest source missing ${required}`);
}
ok("app manifest route is the canonical installable PWA metadata source");

const icons = manifest.icons as Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
assert.ok(Array.isArray(icons), "manifest icons must be an array");
for (const expected of [
  { src: "/icons/icon-192.png", sizes: "192x192", file: "public/icons/icon-192.png", width: 192 },
  { src: "/icons/icon-512.png", sizes: "512x512", file: "public/icons/icon-512.png", width: 512 },
  {
    src: "/icons/icon-192-maskable.png",
    sizes: "192x192",
    file: "public/icons/icon-192-maskable.png",
    width: 192,
    purpose: "maskable",
  },
  {
    src: "/icons/icon-512-maskable.png",
    sizes: "512x512",
    file: "public/icons/icon-512-maskable.png",
    width: 512,
    purpose: "maskable",
  },
]) {
  const icon = icons.find((entry) => entry.src === expected.src);
  assert.ok(icon, `manifest missing ${expected.src}`);
  assert.equal(icon.sizes, expected.sizes);
  assert.equal(icon.type, "image/png");
  if (expected.purpose) assert.equal(icon.purpose, expected.purpose);
  assert.ok(existsSync(path.join(root, expected.file)), `${expected.file} exists`);
  assert.deepEqual(pngDimensions(expected.file), { width: expected.width, height: expected.width });
}
ok("PWA icons exist with correct sizes, including maskable icon");

assert.match(layoutSrc, /import type \{ Metadata, Viewport \} from "next"/);
assert.match(layoutSrc, /applicationName:\s*"Pratiqo"/);
assert.match(layoutSrc, /manifest:\s*"\/manifest\.json"/);
assert.match(layoutSrc, /appleWebApp:\s*\{/);
assert.match(layoutSrc, /capable:\s*true/);
assert.match(layoutSrc, /title:\s*"Pratiqo"/);
assert.match(layoutSrc, /statusBarStyle:\s*"default"/);
assert.match(layoutSrc, /export const viewport: Viewport = \{/);
assert.match(layoutSrc, /width:\s*"device-width"/);
assert.match(layoutSrc, /initialScale:\s*1/);
assert.match(layoutSrc, /viewportFit:\s*"cover"/);
assert.match(layoutSrc, /themeColor:\s*PRATIQO_PWA_THEME_COLOR/);
assert.match(layoutSrc, /url: "\/apple-touch-icon\.png", sizes: "180x180"/);
assert.doesNotMatch(layoutSrc, /<meta name="theme-color"/);
assert.doesNotMatch(layoutSrc, /<link rel="manifest"/);
assert.doesNotMatch(layoutSrc, /<link rel="apple-touch-icon"/);
ok("root metadata and viewport exports reference manifest, theme color, and Apple icon");

assert.match(pwaServiceWorkerSrc, /^"use client"/);
assert.match(pwaServiceWorkerSrc, /useEffect\(\(\) =>/);
assert.match(pwaServiceWorkerSrc, /"serviceWorker" in navigator/);
assert.match(pwaServiceWorkerSrc, /window\.location\.protocol !== "https:" && window\.location\.hostname !== "localhost"/);
assert.match(pwaServiceWorkerSrc, /navigator\.serviceWorker\.register\("\/sw\.js", \{ scope: "\/" \}\)/);
assert.match(pwaServiceWorkerSrc, /best-effort/);
assert.doesNotMatch(pwaServiceWorkerSrc, /PushManager|Notification|subscribe\(/);
ok("service worker registration is browser-only and safe in development");

const precacheSlice = swSrc.slice(swSrc.indexOf("const PRECACHE_URLS"), swSrc.indexOf("const AUTHENTICATED_PREFIXES"));
for (const safe of [
  "/offline",
  "/manifest.json",
  "/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512.png",
  "/icons/icon-512-maskable.png",
]) {
  assert.match(precacheSlice, new RegExp(safe.replace(/[/.]/g, "\\$&")));
}
assert.match(swSrc, /pathname\.endsWith\("\.webmanifest"\)/);
assert.doesNotMatch(swSrc, /PushManager|pushsubscriptionchange|requestPermission|event\.data|notification\.data/);
assert.match(swSrc, /self\.clients\.openWindow\("\/account\/inbox"\)/);
assert.match(swSrc, /self\.registration\.showNotification\("Pratiqo",/);
for (const forbidden of [
  "/api",
  "/account",
  "/admin",
  "/booking",
  "/checkout",
  "/dashboard",
  "/legal",
  "/loyalty",
  "/messages",
  "/onboarding",
  "/profile",
  "/resolution",
  "/student",
  "/teacher",
  "/upgrade",
  "/yo/checkout",
]) {
  assert.match(swSrc, new RegExp(`"${forbidden.replace("/", "\\/")}"`), `SW must bypass ${forbidden}`);
  assert.doesNotMatch(precacheSlice, new RegExp(forbidden.replace("/", "\\/")), `SW must not precache ${forbidden}`);
}
assert.match(swSrc, /request\.method !== "GET" \|\| url\.origin !== self\.location\.origin \|\| isSensitivePath\(url\.pathname\)/);
assert.match(swSrc, /request\.mode === "navigate"[\s\S]*caches\.match\("\/offline"\)/);
assert.match(swSrc, /if \(!isStaticAsset\(url\.pathname\)\) \{\s*return;\s*\}/);
ok("service worker bypasses sensitive routes and only caches safe static assets");

assert.ok(existsSync(path.join(root, "app/offline/page.tsx")), "offline page exists");
assert.match(offlineSrc, /OfflineFallback/);
const offlineFallbackSrc = read("components/app/OfflineFallback.tsx");
assert.match(offlineFallbackSrc, /offlineTitle/);
assert.match(offlineFallbackSrc, /offlineBody/);
assert.match(offlineFallbackSrc, /min-h-\[100dvh\]/);
ok("offline fallback exists and explains protected routes require an active connection");

const allDeps = {
  ...(packageJson.dependencies ?? {}),
  ...(packageJson.devDependencies ?? {}),
};
assert.ok(!("@ducanh2912/next-pwa" in allDeps), "Do not add @ducanh2912/next-pwa for this QA branch");
assert.ok(!("next-pwa" in allDeps), "Do not add next-pwa for this QA branch");
ok("no next-pwa dependency was added");

const status = execSync("git status --porcelain -uall", { cwd: root, encoding: "utf8" });
const changed = status
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => line.replace(/^[ MADRCU?!]{1,2}\s+/, "").replace(/^"|"$/g, ""));

const ignoredUntracked = new Set([
  "Untitled",
  "docs/LAUNCH_READINESS_ANALYSIS.md",
  "pratiqo-legal-export-20260528-2221.zip",
]);

const allowed = new Set([
  "app/layout.tsx",
  "app/manifest.ts",
  "app/app/page.tsx",
  "app/offline/page.tsx",
  "app/providers.tsx",
  "components/app/AppInstallHelpContent.tsx",
  "components/app/InstallAppPrompt.tsx",
  "components/app/OfflineFallback.tsx",
  "lib/pwa/copy.ts",
  "lib/pwa/manifest.ts",
  "public/manifest.json",
  "public/sw.js",
  "public/apple-touch-icon.png",
  "public/icons/icon-192-maskable.png",
  "docs/APP_READINESS_RUNBOOK.md",
  "docs/product/pratiqo-pwa-app.md",
  "tests/app/pwaInstallableMobileShell.test.ts",
  "tests/app/inboxPushWorker.test.ts",
  "tests/ops/pwaAppReadiness.test.ts",
  "tests/ops/pwaInstallabilityVerification.test.ts",
  "tests/teacherProfile/homeLessonsMinorLaunchGate.test.ts",
  // Google-only login restore on /login — uses full-page OAuth redirect (PWA/mobile safe).
  "app/login/page.tsx",
  "lib/auth.ts",
  "lib/i18n/locales/fr.json",
  "lib/i18n/locales/en.json",
  "lib/i18n/locales/es.json",
  "package.json",
  "tests/auth/googleOnlyLaunch.test.ts",
  "tests/auth/googleTeacherSignup.test.ts",
  "tests/auth/onboardingRoleChoice.test.ts",
  "tests/auth/studentOnboardingConsentGate.test.ts",
  "app/api/student/onboarding-consent/route.ts",
  "components/student/StudentOnboardingConsentGate.tsx",
  "lib/auth/profileEnsure.ts",
  "lib/auth/clientAccessToken.ts",
  "lib/auth/supabaseRouteClient.ts",
  "tests/auth/adminAuthorization.test.ts",
  "tests/auth/oauthRedirectOrigin.test.ts",
  "tests/auth/teacherOnboardingIntent.test.ts",
  "tests/auth/emailPasswordAuth.test.ts",
  "lib/auth/authenticatedLoginDestination.ts",
  "lib/auth/oauthCallback.ts",
  "lib/auth/oauthReturnHandoff.ts",
  "proxy.ts",
  "components/marketing/LandingAuthGate.tsx",
  "components/marketing/LandingHeader.tsx",
  "app/connexion/page.tsx",
  "tests/auth/deterministicGoogleCallback.test.ts",
  "tests/auth/teacherSetupFlow.test.ts",
  // Phase 2a mobile-first polish: visual spacing/tap-target changes only.
  "components/AppShell.tsx",
  "components/Dashboard.tsx",
  "app/(app)/student/choose-companion/page.tsx",
  "app/(app)/onboarding/teacher/page.tsx",
  "tests/auth/teacherOnboardingFlow.test.ts",
  "tests/commission/commissionModelCopy.test.ts",
  "tests/marketing/trouverUnProfPage.test.ts",
  "tests/yo/yopratiqoDominicanResponsiveLayout.test.ts",
]);

const restrictedPatterns = [
  /^app\/api\/stripe\//,
  /^app\/api\/.*checkout/,
  /^app\/api\/.*payment/,
  /^supabase\//,
  /^content\/legal\//,
  /^app\/\(app\)\/legal\//,
  /^lib\/payments\//,
  /^lib\/config\/membrePro\.ts$/,
  /^app\/sitemap\.ts$/,
  /^app\/robots\.ts$/,
  /CourseJsonLd|CourseSchema/,
  /\.mp3$/,
  /^scripts\/generate-yopratiqo-audio\.ts$/,
];

for (const file of changed) {
  if (ignoredUntracked.has(file)) continue;
  assert.ok(allowed.has(file), `unexpected file touched by PWA installability QA: ${file}`);
  for (const pattern of restrictedPatterns) {
    assert.ok(!pattern.test(file), `restricted file touched by PWA installability QA: ${file}`);
  }
}
ok("PWA installability QA does not touch restricted systems");

console.log("[ops:pwa-installability-verification] tests passed");
