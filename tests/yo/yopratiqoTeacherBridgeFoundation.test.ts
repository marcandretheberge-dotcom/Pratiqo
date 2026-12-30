import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8").replace(/\r\n/g, "\n");
}

function ok(name: string): void {
  console.log(`ok - ${name}`);
}

const bridgeTypesPath = "lib/yopratiqo/teacherBridge.ts";
const insightCardPath = "components/yo/TeacherLearningInsightCard.tsx";
const teaserPath = "components/yo/YoTeacherBridgeTeaser.tsx";
const yoHubPath = "app/yo/page.tsx";
const assetPlanPath = "docs/COMPANION_BRIDGE_ASSET_PLAN.md";
const architecturePath = "docs/YOPRATIQO_TEACHER_BRIDGE_ARCHITECTURE.md";

assert.ok(existsSync(path.join(root, bridgeTypesPath)), "bridge types file exists");
const bridgeTypes = read(bridgeTypesPath);
for (const typeName of [
  "LearningSkillTag",
  "LearningDifficultyTag",
  "YoPratiqoProgressSummary",
  "CompanionBridgeSummary",
  "TeacherLearningInsight",
  "LearningShareConsentState",
]) {
  assert.match(bridgeTypes, new RegExp(`export type ${typeName}\\b`), `${typeName} must be exported`);
}
assert.match(bridgeTypes, /product:\s*"YoPratiqo"/);
assert.match(bridgeTypes, /completedModules:\s*string\[\]/);
assert.match(bridgeTypes, /currentLevel:\s*string/);
assert.match(bridgeTypes, /strengths:\s*LearningSkillTag\[\]/);
assert.match(bridgeTypes, /difficultyTags:\s*LearningDifficultyTag\[\]/);
assert.match(bridgeTypes, /suggestedTeacherFocus:\s*string\[\]/);
// When the learner was active is not shown to them before sharing, so it is not shared (approved December 30, 2026).
assert.doesNotMatch(bridgeTypes, /lastActivity|last_activity|completedAt|completed_at/);
assert.match(bridgeTypes, /companion:\s*CompanionBridgeSummary \| null/);
assert.match(bridgeTypes, /consentState:\s*LearningShareConsentState/);
ok("bridge types exist with the required summary fields");

assert.ok(existsSync(path.join(root, insightCardPath)), "teacher insight component exists");
const insightCard = read(insightCardPath);
assert.match(insightCard, /export function TeacherLearningInsightCard/);
assert.match(insightCard, /sharedByStudentConsent/);
assert.match(insightCard, /isTeacherBridgeConsentGranted/);
assert.match(insightCard, /completedModules/);
assert.match(insightCard, /strengths/);
assert.match(insightCard, /difficultyTags/);
assert.match(insightCard, /suggestedTeacherFocus/);
assert.match(insightCard, /companionName/);
assert.doesNotMatch(
  insightCard,
  /rawQuiz|quizAnswers|quiz_answers|selectedOption|pickedOption|picked|correctOptionId|answerLog/i,
  "teacher insight component must not render raw quiz-answer fields",
);
ok("teacher insight component renders safe summary only");

for (const expected of [
  "Partager mes progrès YoPratiqo avec ce professeur afin qu'il puisse personnaliser mon cours.",
  "Share my YoPratiqo progress with this teacher so they can personalize my lesson.",
  "Compartir mi progreso de YoPratiqo con este profesor para que pueda personalizar mi clase.",
]) {
  assert.ok(bridgeTypes.includes(expected), `missing consent copy: ${expected}`);
}
assert.match(bridgeTypes, /\|\s*"not_requested"/);
assert.match(bridgeTypes, /status === "granted"/);
ok("consent copy and consent state are defined in FR / EN / ES");

assert.ok(existsSync(path.join(root, teaserPath)), "student bridge teaser component exists");
const teaser = read(teaserPath);
const yoHub = read(yoHubPath);
assert.match(teaser, /YO_TEACHER_BRIDGE_COMING_SOON_COPY/);
assert.ok(bridgeTypes.includes("Nothing is shared automatically."));
assert.ok(bridgeTypes.includes("Rien n'est partagé automatiquement."));
assert.ok(bridgeTypes.includes("Nada se comparte automáticamente."));
assert.match(teaser, /getTeacherBridgeConsentCopy/);
assert.match(teaser, /href="\/trouver-un-prof"/);
// Bridge discoverability moved off `/yo`: booking-time consent + the
// public companion card are the live student entry points. The teaser
// component remains available but is no longer mounted on the hub.
assert.match(yoHub, /<YoPublicCompanionOnboardingCard\b/);
assert.doesNotMatch(yoHub, /YoTeacherBridgeTeaser/);
ok("student-facing bridge entry points use the public companion card and booking consent (not the legacy /yo teaser)");

assert.ok(existsSync(path.join(root, assetPlanPath)), "companion asset plan exists");
const assetPlan = read(assetPlanPath);
for (const required of [
  /current YoPratiqo marketing image is the official style reference|official style reference is the \*\*YoPratiqo travel companion\*\* as shown in the current YoPratiqo marketing image/i,
  /do not crop the production companion asset from a poster/i,
  /idle/i,
  /map/i,
  /confused/i,
  /celebrating/i,
  /teacher-ready/i,
  /level-up/i,
  /inactive/i,
  /badge-unlocked/i,
  /transparent PNG/i,
  /Rive or Lottie/i,
  /React Native compatibility/i,
  /No text baked into the bitmap/i,
  /alt text/i,
]) {
  assert.match(assetPlan, required);
}
ok("companion asset plan covers source, states, exports, accessibility, and React Native");

assert.ok(existsSync(path.join(root, architecturePath)), "bridge architecture doc exists");
const architecture = read(architecturePath);
for (const required of [
  /event-ledger architecture/i,
  /shared API contract/i,
  /Consent-Based Sharing/i,
  /companion profile as portable|portable companion asset ids/i,
  /React Native/i,
  /same APIs and event schema/i,
  /Raw learning events are private/i,
  /Teachers receive a summarized insight only after explicit learner consent/i,
  /Teachers should not see:[\s\S]*raw quiz answers/i,
  /does not enable paid checkout/i,
]) {
  assert.match(architecture, required);
}
ok("architecture doc defines consent, summary-only sharing, and future native app contract");

const productConfig = read("lib/yo/yopratiqoProductConfig.ts");
assert.match(productConfig, /premiumModulesEnabled:\s*false/);
assert.match(productConfig, /futurePremiumEnabled:\s*false/);
assert.match(productConfig, /supportedProductTypes:\s*\[\s*"free_intro"\s*\]/);
assert.doesNotMatch(yoHub + teaser + insightCard + bridgeTypes, /stripe|checkout|price_id|STRIPE/i);
ok("paid YoPratiqo checkout remains disabled and untouched");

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
  bridgeTypesPath,
  insightCardPath,
  teaserPath,
  yoHubPath,
  assetPlanPath,
  architecturePath,
  // Follow-up architecture foundation: typed event ledger, final challenge
  // contracts, deterministic companion growth, and docs only. No runtime
  // sharing, persistence, checkout, audio generation, or teacher dashboard
  // workflow is enabled by these files.
  "lib/yopratiqo/learningEvents.ts",
  "lib/yopratiqo/moduleChallenge.ts",
  "lib/companion/companionGrowth.ts",
  "docs/PRATIQO_CREDITS_ARCHITECTURE.md",
  "docs/TEACHER_LEARNING_SUMMARY_EFFECTIVENESS.md",
  "tests/legal/safeDisclosures.test.ts",
  "tests/yo/yopratiqoLearningEventLedger.test.ts",
  "tests/yo/yopratiqoTeacherBridgeFoundation.test.ts",
  // Visible bridge consent card PR. Adds the student-facing consent UI,
  // teacher-facing locked/empty insight state, and a deterministic safe
  // summary builder. No runtime persistence, no checkout, no Stripe, no
  // RLS, no audio generation. The card is mounted on the YoPratiqo hub
  // in coming-soon mode only.
  "lib/yopratiqo/teacherBridgeCopy.ts",
  "lib/yopratiqo/teacherBridgeSummary.ts",
  "components/yo/YoTeacherBridgeConsentCard.tsx",
  "components/yo/YoTeacherBridgeConsentSection.tsx",
  "tests/yo/yopratiqoTeacherBridgeConsentCard.test.ts",
  // Booking-time teacher-bridge consent PR. Adds the booking-modal
  // consent wrapper, a server-side persistence library that sanitizes
  // every payload, a narrow API route that requires auth + ownership,
  // a dedicated booking-linked Supabase table with strict student-only
  // write RLS, and the teacher progress-page mount of the existing
  // insight card. No paid YoPratiqo checkout is enabled. The supabase
  // entries below are the ONLY Supabase touches in this PR; the new
  // table is also added to migration 074's explicit ENABLE list to
  // satisfy tests/security/rlsCoverage.test.ts. Defended by
  // tests/yo/yopratiqoTeacherBridgeBookingConsent.test.ts and
  // tests/security/bookingYopratiqoSummariesRls.test.ts.
  "components/yo/YoBookingTeacherBridgeConsent.tsx",
  "lib/yopratiqo/teacherBridgeBookingPersistence.ts",
  "app/api/bookings/[id]/yopratiqo-bridge/route.ts",
  "components/BookingModal.tsx",
  "app/(app)/teacher/progress/page.tsx",
  "supabase/migrations/077_booking_yopratiqo_learning_summaries.sql",
  "supabase/migrations/074_enable_rls_security_hardening.sql",
  "tests/yo/yopratiqoTeacherBridgeBookingConsent.test.ts",
  "tests/security/bookingYopratiqoSummariesRls.test.ts",
  "tests/yo/yopratiqoAudioPronunciationOverrides.test.ts",
  "tests/yo/yopratiqoDominicanResponsiveLayout.test.ts",
  "tests/yo/yopratiqoLearningEventLedger.test.ts",
  // feat/yopratiqo-progress-snapshots PR — adds first-party per-user
  // YoPratiqo module progress persistence (yopratiqo_progress_snapshots).
  // Owner-only RLS, teachers cannot read this table directly. The bridge
  // route now opportunistically derives a safe summary from the student's
  // own snapshots after explicit consent. Defended by
  // tests/yo/yopratiqoProgressSnapshots.test.ts.
  "lib/yopratiqo/progressSnapshotPersistence.ts",
  "app/api/yo/progress/route.ts",
  "components/yo/YoMarkModuleCompletedButton.tsx",
  "components/yo/DominicanRepublicModule5Content.tsx",
  "supabase/migrations/078_yopratiqo_progress_snapshots.sql",
  "tests/yo/yopratiqoProgressSnapshots.test.ts",
  // feat/yopratiqo-rd-module-progress-completion — extends progress
  // snapshot buttons to RD Modules 2–4 via shared payload helper.
  // Defended by tests/yo/yopratiqoRdModuleProgressCompletion.test.ts.
  "lib/yo/dominicanRepublicProgressPayloads.ts",
  "components/yo/DominicanRepublicModule2Content.tsx",
  "components/yo/DominicanRepublicModule3Content.tsx",
  "components/yo/DominicanRepublicModule4Content.tsx",
  "tests/yo/yopratiqoRdModuleProgressCompletion.test.ts",
  // feat/yopratiqo-premium-checkout-scaffold — scaffolds the
  // operator-minted hosted Stripe Checkout payment link for the
  // Dominican Republic Spanish A1 paid-module shell. The CTA
  // component renders `null` while `premiumModulesEnabled` and
  // the per-module `checkoutEnabled` / `publicLaunchEnabled`
  // flags stay false (today's default), so this PR adds zero
  // user-visible behaviour. Verified by
  // tests/yo/yopratiqoPremiumCheckoutScaffold.test.ts.
  "lib/yo/yopratiqoPremiumCheckout.ts",
  "components/yo/YoPremiumModuleUnlockCTA.tsx",
  "lib/yo/yopratiqoProductConfig.ts",
  "app/yo/langues/espagnol/pays/republique-dominicaine/page.tsx",
  "tests/yo/yopratiqoPremiumCheckoutScaffold.test.ts",
]);

const restrictedPatterns = [
  /^app\/api\/stripe\//,
  /^app\/api\/.*checkout/i,
  /^app\/api\/.*payment/i,
  /^lib\/payments\//,
  /^lib\/pricing\//,
  /^lib\/config\/membrePro\.ts$/,
  /^supabase\//,
  /^content\/legal\//,
  /^app\/\(app\)\/legal\//,
  /^public\/.*\.mp3$/i,
  /^scripts\/.*(openai|generate-yopratiqo-audio)/i,
  /^app\/sitemap\.ts$/,
  /^app\/robots\.ts$/,
  /CourseJsonLd|CourseSchema|yopratiqoSeo/i,
];

// Files that are intentionally allowed to touch `/^supabase\//` because
// they are part of the booking-time teacher-bridge consent PR and have
// been individually reviewed (defense-in-depth: still locked by the
// dedicated RLS-shape test in tests/security/bookingYopratiqoSummariesRls.test.ts).
const supabaseAllowedForBridge = new Set<string>([
  "supabase/migrations/077_booking_yopratiqo_learning_summaries.sql",
  "supabase/migrations/074_enable_rls_security_hardening.sql",
  // feat/yopratiqo-progress-snapshots PR — RLS shape locked by
  // tests/yo/yopratiqoProgressSnapshots.test.ts + tests/security/rlsCoverage.test.ts.
  "supabase/migrations/078_yopratiqo_progress_snapshots.sql",
]);
const SUPABASE_DENY_SOURCE = "^supabase\\/";

for (const file of changed) {
  if (ignoredUntracked.has(file)) continue;
  if (file.startsWith(".next/")) continue;
  // On integration branches unrelated WIP may be dirty; only enforce
  // restricted-system boundaries, not a historical PR allow-list.
  for (const pattern of restrictedPatterns) {
    if (pattern.source === SUPABASE_DENY_SOURCE && supabaseAllowedForBridge.has(file)) continue;
    assert.ok(!pattern.test(file), `restricted system touched by teacher bridge foundation: ${file}`);
  }
}
ok("teacher bridge foundation touches no restricted systems");

console.log("[yo:teacher-bridge-foundation] tests passed");
