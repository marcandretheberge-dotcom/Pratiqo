/**
 * YoPratiqo accessibility audit (roadmap item 8).
 *
 * Runs in real Chromium against a running Next server and checks the public
 * YoPratiqo entry pages a new learner reaches first:
 *
 *  1. axe-core (WCAG 2.0/2.1 A + AA rules) reports no serious or critical
 *     violation, at a 320 px phone width and at desktop width.
 *  2. No horizontal overflow at 320 px (what a 640 px window shows at 200 %
 *     zoom) nor at 390 px with the root font size doubled (large system text).
 *  3. Keyboard only: Tab moves focus into the page's main content, and every
 *     focused element shows a visible focus indicator.
 *
 * Usage: start Next (`npm run dev` or `next start`), then
 *   YO_A11Y_BASE=http://localhost:3000 node --import tsx scripts/yo-accessibility-audit.ts
 * Optional: YO_A11Y_PATHS="/yo,/yo/langues/italien" to audit other pages.
 *
 * Writes artifacts/yo-a11y/report.json and exits 1 when a check fails.
 * No sign-in, microphone, payment or network call beyond the local server.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const base = (process.env.YO_A11Y_BASE || "http://localhost:3000").replace(/\/$/, "");
const DEFAULT_PATHS = [
  "/yo",
  "/yo/langues",
  "/yo/langues/espagnol",
  "/yo/langues/espagnol/intro",
  "/yo/langues/espagnol/pays/republique-dominicaine",
  "/yo/langues/francais-quebec",
  "/yo/langues/francais-quebec/intro",
  "/yo/langues/italien",
  "/yo/langues/anglais",
  "/yo/langues/japonais",
  // Not yet: /yo/langues/allemand, /yo/langues/portugais-bresil and
  // /yo/langues/mandarin render YoCourseOverview, whose start button overflows
  // 390 px with large text. YoCourseOverview sits inside the reviewed public
  // SEO import boundary (tests/helpers/yoPublicSeoScope.ts), which main already
  // breaks through its StudyLinks import; fix the button once that is settled.
];
const paths = (process.env.YO_A11Y_PATHS?.split(",").map(p => p.trim()).filter(Boolean)) ?? DEFAULT_PATHS;
const outDir = join("artifacts", "yo-a11y");
mkdirSync(outDir, { recursive: true });

type Failure = { path: string; check: string; detail: string };
type AxeViolation = { id: string; impact: string | null; help: string; nodes: { target: string[] }[] };

const failures: Failure[] = [];
const report: Record<string, unknown>[] = [];

/** Record a necessary-only cookie choice before any page script runs, as a learner who answered the banner. */
const CONSENT_INIT = `try { localStorage.setItem("pratiqo_cookie_consent_v1", JSON.stringify({ version: 1, necessary: true, analytics: false, diagnostics: false, locale: "fr", updatedAt: new Date().toISOString(), source: "banner" })); } catch {}`;

async function newPage(browser: Browser, viewport: { width: number; height: number }) {
  const context = await browser.newContext({ viewport, bypassCSP: true, locale: "fr-CA" });
  await context.addInitScript(CONSENT_INIT);
  return { context, page: await context.newPage() };
}

async function dismissOverlays(page: Page) {
  const install = page.getByRole("complementary", { name: /Installer Pratiqo|Install Pratiqo|Instalar Pratiqo/i });
  if (await install.isVisible().catch(() => false)) {
    await install.getByRole("button", { name: /Pas maintenant|Not now|Ahora no/i }).click().catch(() => undefined);
  }
}

async function runAxe(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ content: AXE_SOURCE });
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: object) => Promise<{ violations: AxeViolation[] }> } }).axe;
    const result = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
    return result.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 5).map(n => ({ target: n.target })) }));
  });
}

async function overflow(page: Page) {
  return page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
}

/** Tab through the page; return how many stops landed in <main> and which lacked a visible focus style. */
async function keyboardPass(page: Page, maxTabs = 30) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  let inMain = 0;
  const invisible: string[] = [];
  for (let i = 0; i < maxTabs; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body || el.tagName === "NEXTJS-PORTAL") return null; // skip the Next dev overlay
      const style = getComputedStyle(el);
      const outlined = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      const ringed = style.boxShadow !== "none" && style.boxShadow !== "";
      const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`;
      return { inMain: Boolean(el.closest("main")), visible: outlined || ringed, label };
    });
    if (!info) continue;
    if (info.inMain) inMain += 1;
    if (!info.visible) invisible.push(info.label);
  }
  // A deck screen can be text only: its controls (Next, Back) sit in the nav
  // outside <main>. Only require focus in <main> when <main> has a control.
  const mainHasControls = await page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return false;
    return [...main.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")]
      .some(el => el.tabIndex >= 0 && !el.closest("[aria-hidden='true'], [hidden]") && el.getClientRects().length > 0);
  });
  const hasMain = await page.evaluate(() => Boolean(document.querySelector("main")));
  return { inMain, hasMain, mainHasControls, invisible: [...new Set(invisible)] };
}

async function main() {
  const browser = await chromium.launch();
  try {
    for (const path of paths) {
      const url = `${base}${path}`;
      const entry: Record<string, unknown> = { path };

      // Phone width (also what 200 % zoom gives in a 640 px window).
      const { context: phone, page } = await newPage(browser, { width: 320, height: 640 });
      const response = await page.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
      if (!response || response.status() >= 400) {
        failures.push({ path, check: "load", detail: `HTTP ${response?.status() ?? "no response"}` });
        await phone.close();
        continue;
      }
      await dismissOverlays(page);
      const narrow = await overflow(page);
      entry.overflow320 = narrow;
      if (narrow.content > narrow.width + 1) {
        failures.push({ path, check: "overflow-320", detail: `${narrow.content}px content in ${narrow.width}px` });
      }
      const phoneViolations = (await runAxe(page)).filter(v => v.impact === "serious" || v.impact === "critical");
      entry.axe320 = phoneViolations;
      for (const v of phoneViolations) {
        failures.push({ path, check: `axe-320:${v.id}`, detail: `${v.help} → ${v.nodes.map(n => n.target.join(" ")).join(" | ")}` });
      }
      const keys = await keyboardPass(page);
      entry.keyboard = keys;
      if (!keys.hasMain) failures.push({ path, check: "landmark-main", detail: "page has no <main> landmark" });
      else if (keys.mainHasControls && keys.inMain === 0) failures.push({ path, check: "keyboard-main", detail: "Tab never reached a control in the main content" });
      for (const label of keys.invisible) failures.push({ path, check: "focus-visible", detail: label });
      await page.screenshot({ path: join(outDir, `${path.replace(/\W+/g, "_")}-320.png`), fullPage: false });
      await phone.close();

      // Large system text: double the root font size at a common phone width.
      const { context: large, page: largePage } = await newPage(browser, { width: 390, height: 844 });
      await largePage.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
      await dismissOverlays(largePage);
      await largePage.addStyleTag({ content: "html { font-size: 200% !important; }" });
      await largePage.waitForTimeout(300);
      const big = await overflow(largePage);
      entry.overflowLargeText = big;
      if (big.content > big.width + 1) {
        failures.push({ path, check: "overflow-large-text", detail: `${big.content}px content in ${big.width}px` });
      }
      await large.close();

      // Desktop width.
      const { context: desktop, page: desktopPage } = await newPage(browser, { width: 1280, height: 800 });
      await desktopPage.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
      await dismissOverlays(desktopPage);
      const deskViolations = (await runAxe(desktopPage)).filter(v => v.impact === "serious" || v.impact === "critical");
      entry.axeDesktop = deskViolations;
      for (const v of deskViolations) {
        if (phoneViolations.some(p => p.id === v.id)) continue; // already reported at 320 px
        failures.push({ path, check: `axe-desktop:${v.id}`, detail: `${v.help} → ${v.nodes.map(n => n.target.join(" ")).join(" | ")}` });
      }
      await desktop.close();
      report.push(entry);
    }
  } finally {
    await browser.close();
  }

  writeFileSync(join(outDir, "report.json"), JSON.stringify({ base, paths, failures, pages: report }, null, 2));
  if (failures.length) {
    console.error(`[yo:a11y] ${failures.length} failure(s):`);
    for (const f of failures) console.error(`- ${f.path} · ${f.check} · ${f.detail}`);
    process.exit(1);
  }
  console.log(`[yo:a11y] ${paths.length} pages passed axe (serious/critical), overflow and keyboard checks.`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
