// Guard the Dominican flag and the choice hierarchy on the Spanish hub.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const REPO_ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(REPO_ROOT, rel), "utf8").replace(/\r\n/g, "\n");
}

type TestFn = () => void | Promise<void>;
const tests: Array<{ name: string; fn: TestFn }> = [];
function test(name: string, fn: TestFn): void {
  tests.push({ name, fn });
}

const PAGE_PATH = "app/yo/langues/espagnol/page.tsx";
const BADGE_PATH = "components/yo/YoLanguageBadge.tsx";
const pageSrc = read(PAGE_PATH);
const badgeSrc = read(BADGE_PATH);

// ─────────────────────────────────────────────────────────────────────────
// 1. Shared flag mapping has a real Dominican Republic entry
// ─────────────────────────────────────────────────────────────────────────

test("YoLanguageBadge declares a Dominican Republic ('do') flag distinct from Spain ('es')", () => {
  assert.match(
    badgeSrc,
    /YoLanguageBadgeId\s*=[^;]*"do"/,
    "YoLanguageBadgeId must add 'do' (Dominican Republic) alongside the language ids",
  );
  assert.match(
    badgeSrc,
    /do:\s*FlagDominicanRepublic/,
    "the language-flags map must route 'do' to its own renderer, not the Spain renderer",
  );
  // The Dominican Republic flag's colours (ultramarine blue + red)
  // must be present and distinct from Spain's flag colours.
  assert.match(
    badgeSrc,
    /#002d62/i,
    "Dominican Republic flag must paint its ultramarine blue (#002d62)",
  );
  assert.match(
    badgeSrc,
    /#ce1126/i,
    "Dominican Republic flag must paint its red (#ce1126)",
  );
});

// ─────────────────────────────────────────────────────────────────────────
test("the shared immersion entry identifies the Dominican Republic on both layouts", () => {
  assert.match(pageSrc, /<YoLanguageBadge language="do"/);
  assert.match(pageSrc, /<ImmersionEntry locale=\{locale\} href=\{primaryHref\}/);
  assert.match(pageSrc, /mobile=\{[\s\S]*?\{entry\}/);
  assert.match(pageSrc, /desktop=\{[\s\S]*?\{entry\}/);
});

test("the desktop course leaves full width to its content and discloses secondary paths", () => {
  assert.doesNotMatch(pageSrc, /(?:leftRail|rightRail):/);
  assert.match(pageSrc, /desktop=\{[\s\S]*?<details className="product-disclosure">/);
  assert.match(pageSrc, /<summary>\{otherLabel\}<\/summary>/);
  assert.doesNotMatch(pageSrc, /whitespace-nowrap|\bw-\[\d{3,}px\]/);
});

async function run() {
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      console.error(`not ok - ${name}`);
      throw error;
    }
  }
  console.log(`[yo:spanish-hub-flags-and-layout] ${tests.length} tests passed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
