// Spanish catalog routes, CEFR workshops and navigation contracts.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const REPO_ROOT = process.cwd();
function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8").replace(
    /\r\n/g,
    "\n",
  );
}
function exists(relativePath: string): boolean {
  return existsSync(join(REPO_ROOT, relativePath));
}

type TestFn = () => void | Promise<void>;
const tests: Array<{ name: string; fn: TestFn }> = [];
function test(name: string, fn: TestFn): void {
  tests.push({ name, fn });
}

function stripJsComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const SPANISH_HUB_PATH = "app/yo/langues/espagnol/page.tsx";
const COURSE_HOME_PATH =
  "app/yo/langues/espagnol/pays/republique-dominicaine/page.tsx";

const hubSrc = read(SPANISH_HUB_PATH);
const hubCode = stripJsComments(hubSrc);
const courseHomeSrc = read(COURSE_HOME_PATH);

test("each destination has a map, an authored activity per level and localized titles", async () => {
  const { destinationIds, destinations, mapPath, levels } = await import("../../lib/yo/spanish/destinations");
  const { destinationLessons } = await import("../../lib/yo/spanish/destinationLessons");
  assert.deepEqual(destinationIds, ["uruguay", "republique-dominicaine"]);
  assert.deepEqual(levels, ["A1", "A2", "B1", "B2", "C1", "C2"]);
  for (const id of destinationIds) {
    assert.ok(exists("public" + destinations[id].map));
    assert.equal(mapPath(id), "/yo/langues/espagnol/cours/" + id);
    assert.equal(new Set(levels.map(level => destinationLessons[id][level].rounds[0].cue)).size, levels.length);
    for (const level of levels) {
      const lesson = destinationLessons[id][level];
      assert.ok(lesson.rounds.length >= 3 && lesson.title.en && lesson.title.es);
      assert.ok(mapPath(id, level).endsWith("?niveau=" + level));
    }
  }
  assert.ok(exists("app/yo/langues/espagnol/cours/[cours]/[niveau]/page.tsx"));
  assert.ok(exists(COURSE_HOME_PATH));
  assert.match(hubCode, /<SpanishScreen/);
  assert.match(read("components/yo/spanish/SpanishScreen.tsx"), /<YoAppHeader/);
});

// ─── 9. SEO metadata ─────────────────────────────────────────────
test("Spanish hub keeps the central SEO metadata helper", () => {
  assert.match(
    hubSrc,
    /buildYoPratiqoMetadata\("spanishLanding",\s*params\.lang\)/,
    "Spanish hub must request its SEO metadata via buildYoPratiqoMetadata(\"spanishLanding\", ...)",
  );
  assert.match(
    hubSrc,
    /export\s+async\s+function\s+generateMetadata/,
    "Spanish hub must export generateMetadata",
  );
});

// ─── 10. RD Course Home back-nav points one level up ─────────────
test("Dominican Republic Course Home wires its back link to the Spanish hub", () => {
  assert.match(
    courseHomeSrc,
    /["']\/yo\/langues\/espagnol["']|`\/yo\/langues\/espagnol\$\{langSuffix\}`/,
    "Course Home back link must target /yo/langues/espagnol (one level up)",
  );
});

// ─── 12. No restricted system touched ────────────────────────────
test("Spanish hub imports no restricted systems", () => {
  const forbidden = [
    /from\s+["']stripe["']/i,
    /from\s+["']@supabase\/supabase-js["']/i,
    /from\s+["']@\/lib\/stripe/i,
    /from\s+["']@\/lib\/supabase\/server/i,
    /from\s+["']@\/lib\/membrePro/i,
    /from\s+["']@\/lib\/tax/i,
    /from\s+["']@\/lib\/payments/i,
    /from\s+["']openai["']/i,
    /from\s+["']@\/scripts\//i,
    /service[_-]?role/i,
  ];
  for (const re of forbidden) {
    assert.ok(
      !re.test(hubSrc),
      `Spanish hub must not import ${re.source}`,
    );
  }
});

// ─── Run ──────────────────────────────────────────────────────────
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
  console.log(
    `[yo:spanish-path-simplification] ${tests.length} tests passed`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
