import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  calculateBookingAmounts,
  getPlatformFeeBasisPoints,
  type LoyaltyTier,
} from "../../lib/payments/commission";
import {
  MEMBRE_PRO_COMMISSION_MODEL,
  MEMBRE_PRO_PLAN,
} from "../../lib/config/membrePro";
import { APPROVED_SECURITY_MIGRATION_EXCEPTIONS } from "../security/postgisRlsException";
import { hasOnlyGuidedStripeReturnChange } from "../helpers/guidedStripeReturnScope";
import { isReviewedAccountChange, TEACHER_SUMMARY_MIGRATION } from "../helpers/reviewedAccountScope";

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
function test(name: string, fn: TestFn): void {
  tests.push({ name, fn });
}

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), "utf8");
}

function readJson(relativePath: string): Record<string, string> {
  return JSON.parse(read(relativePath)) as Record<string, string>;
}

function trackedSourceFiles(): string[] {
  const output = execFileSync("git", ["ls-files"], {
    cwd: root,
    encoding: "utf8",
  });
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((file) =>
      /^(app|components|content\/legal|docs|lib|tests|package\.json)/.test(file),
    )
    .filter((file) => /\.(ts|tsx|json|md)$/.test(file))
    .filter((file) => !file.startsWith("app/yo/"))
    .filter((file) => !file.startsWith("components/yo/"))
    .filter((file) => !file.startsWith("lib/yo/"))
    .filter((file) => !file.startsWith("tests/yo/"))
    .filter((file) => file !== "tests/commission/commissionModelCopy.test.ts")
    .filter((file) => existsSync(join(root, file)));
}

function changedFilesAgainstMain(): string[] | null {
  try {
    const mergeBase = execFileSync("git", ["merge-base", "HEAD", "origin/main"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    const output = execFileSync("git", ["diff", "--name-only", mergeBase, "HEAD"], {
      cwd: root,
      encoding: "utf8",
    });
    return output
      .split(/\r?\n/)
      .map((file) => file.trim())
      .filter(Boolean);
  } catch {
    console.warn("# skipped commission branch boundary scan — could not diff against origin/main");
    return null;
  }
}

function changedPatchAgainstMain(relativePath: string): string | null {
  try {
    const mergeBase = execFileSync("git", ["merge-base", "HEAD", "origin/main"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    return execFileSync("git", ["diff", mergeBase, "HEAD", "--", relativePath], {
      cwd: root,
      encoding: "utf8",
    });
  } catch {
    return null;
  }
}

const staleOldModelPatterns: Array<{ label: string; re: RegExp }> = [
  { label: "old 10% to 7% range", re: /10\s*%\s*(?:->|to|a|à|-|–|→)\s*7\s*%/i },
  { label: "old 10 percent to 7 percent range", re: /10\s+percent\s+(?:to|a|à)\s+7\s+percent/i },
  { label: "old reverse 7% to 10% range", re: /7\s*%\s*(?:->|to|a|à|-|–|→)\s*10\s*%/i },
  { label: "old free commission at 10%", re: /\b(?:free|gratuit|gratis|standard)\b[^\r\n]{0,120}\b10\s*%/i },
  { label: "old silver commission at 9%", re: /\b(?:silver|argent|plata)\b[^\r\n]{0,120}\b9\s*%/i },
  { label: "old gold commission at 8%", re: /\b(?:gold|or|oro)\b[^\r\n]{0,120}\b8\s*%/i },
  { label: "old platinum commission at 7%", re: /\b(?:platinum|platine|platino)\b[^\r\n]{0,120}\b7\s*%/i },
  { label: "old flat 10% commission", re: /\b(?:flat\s+10\s*%|10\s*%\s+flat|commission\s+fixe[^\r\n]{0,80}10\s*%|10\s*%\s+fixe)\b/i },
  { label: "old 10% commission context", re: /\bcommission\b[^\r\n]{0,120}\b10\s*%/i },
  { label: "old literal booking commission fallback", re: /\bcommissionRate\s*=\s*0\.1\b/ },
  { label: "old free commission config", re: /\bfreeCommissionPercent\s*:\s*10\b/ },
];

test("canonical payment calculator uses the new Free and Pro tier rates", () => {
  const freeExpected: Record<LoyaltyTier, number> = {
    bronze: 1500,
    argent: 1400,
    or: 1300,
    platine: 1200,
  };
  const proExpected: Record<LoyaltyTier, number> = {
    bronze: 500,
    argent: 450,
    or: 400,
    platine: 350,
  };

  for (const tier of Object.keys(freeExpected) as LoyaltyTier[]) {
    assert.equal(
      getPlatformFeeBasisPoints({ teacherPlan: "free", loyaltyTier: tier }),
      freeExpected[tier],
    );
    assert.equal(
      getPlatformFeeBasisPoints({ teacherPlan: "pro", loyaltyTier: tier }),
      proExpected[tier],
    );
  }

  const bronzeFree = calculateBookingAmounts({
    subtotalCents: 20_000,
    teacherPlan: "free",
    loyaltyTier: "bronze",
  });
  assert.equal(bronzeFree.platformFeeCents, 3_000);
  assert.equal(bronzeFree.teacherNetCents, 17_000);
});

test("Membre Pro config exposes the canonical price, ranges, and annual ristourne rules", () => {
  // Source of truth: Stripe Price referenced by STRIPE_PRO_MONTHLY_PRICE_ID
  // has unit_amount = 2999 (= $29.99 CAD). The numeric constant exposed by
  // lib/config/membrePro must stay in lockstep with that dashboard value.
  assert.equal(MEMBRE_PRO_PLAN.proMonthlyPriceCad, 29.99);
  // Locale-aware display strings keep FR/ES "29,99" and EN "29.99" consistent
  // across every user-facing surface that quotes the monthly price.
  assert.equal(MEMBRE_PRO_PLAN.proMonthlyPriceCadDisplay.fr, "29,99");
  assert.equal(MEMBRE_PRO_PLAN.proMonthlyPriceCadDisplay.en, "29.99");
  assert.equal(MEMBRE_PRO_PLAN.proMonthlyPriceCadDisplay.es, "29,99");
  assert.equal(MEMBRE_PRO_PLAN.freeCommissionPercent, 15);
  assert.equal(MEMBRE_PRO_PLAN.proCommissionPercent, 5);
  assert.deepEqual(MEMBRE_PRO_COMMISSION_MODEL.freeCommissionRange, {
    startPercent: 15,
    bestPercent: 12,
  });
  assert.deepEqual(MEMBRE_PRO_COMMISSION_MODEL.proCommissionRange, {
    startPercent: 5,
    bestPercent: 3.5,
  });
  assert.deepEqual(MEMBRE_PRO_COMMISSION_MODEL.proRistourneRange, {
    goldPercent: 0.5,
    platinumPercent: 1,
  });
  assert.equal(MEMBRE_PRO_COMMISSION_MODEL.annualProfitSharingPoolPercent, 5);
  assert.equal(MEMBRE_PRO_COMMISSION_MODEL.annualProfitSharingPoolCapCad, 150_000);
  assert.equal(MEMBRE_PRO_COMMISSION_MODEL.annualProfitSharingMinimumEligibleTeachers, 10);
  assert.equal(MEMBRE_PRO_COMMISSION_MODEL.annualProfitSharingMaxPerTeacherCad, 10_000);
});

test("FR, EN, and ES pricing dictionaries expose the new commission table", () => {
  const fr = readJson("lib/i18n/locales/fr.json");
  const en = readJson("lib/i18n/locales/en.json");
  const es = readJson("lib/i18n/locales/es.json");

  for (const dict of [fr, en, es]) {
    assert.match(dict.pricingPagePctFreeBronze ?? "", /\b15\s*%/);
    assert.match(dict.pricingPagePctFreeSilver ?? "", /\b14\s*%/);
    assert.match(dict.pricingPagePctFreeGold ?? "", /\b13\s*%/);
    assert.match(dict.pricingPagePctFreePlatinum ?? "", /\b12\s*%/);
    assert.match(dict.pricingPagePctProBronze ?? "", /\b5\s*%/);
    assert.match(dict.pricingPagePctProSilver ?? "", /\b4[.,]5\s*%/);
    assert.match(dict.pricingPagePctProGold ?? "", /\b4\s*%/);
    assert.match(dict.pricingPagePctProGold ?? "", /\b0[.,]5\s*%/);
    assert.match(dict.pricingPagePctProPlatinum ?? "", /\b3[.,]5\s*%/);
    assert.match(dict.pricingPagePctProPlatinum ?? "", /\b1\s*%/);
    assert.match(
      dict.pricingPageCommissionFootnote ?? "",
      /not.{0,240}guaranteed income|ni un revenu garanti|ni un ingreso garantizado|non garantie|n['’]est pas garantie|no est[aá] garantizada/i,
    );
  }

  assert.match(fr.btRistourneBody ?? "", /rabais commercial r.troactif conditionnel sur volume/i);
  assert.match(en.btRistourneBody ?? "", /conditional retroactive commercial volume rebate/i);
  assert.match(es.btRistourneBody ?? "", /reembolso comercial retroactivo condicional sobre volumen/i);
  assert.match(fr.btRistourneBody ?? "", /YoPratiqo/);
  assert.match(en.btRistourneBody ?? "", /YoPratiqo/);
  assert.match(es.btRistourneBody ?? "", /YoPratiqo/);
});

test("teacher welcome email no longer advertises the old 10% to 7% model", () => {
  const welcome = read("lib/email/messages/welcome.ts");
  assert.match(welcome, /15 % \/ 5 %/);
  assert.match(welcome, /15% \/ 5%/);
  assert.match(welcome, /13 % \/ 4 % \+ 0,5 % ristourne/);
  assert.match(welcome, /13% \/ 4% \+ 0\.5% rebate/);
  assert.match(welcome, /12 % \/ 3,5 % \+ 1 % reembolso/);
});

test("tracked source has no stale old commission model claims", () => {
  const offenders: string[] = [];
  for (const file of trackedSourceFiles()) {
    const source = read(file);
    for (const { label, re } of staleOldModelPatterns) {
      if (re.test(source)) {
        offenders.push(`${file}: ${label} (${re})`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

function isApprovedDisabledGroupSessionCheckoutGateChange(file: string): boolean {
  if (file !== "app/api/group-sessions/checkout/route.ts") return false;

  const source = read(file);
  const disabledGateIndex = source.indexOf("if (!isGroupSessionsCheckoutEnabled())");
  const stripeSecretIndex = source.indexOf("process.env.STRIPE_SECRET_KEY");
  const stripeSessionIndex = source.indexOf("stripe.checkout.sessions.create");
  assert.ok(disabledGateIndex >= 0, "group checkout route must keep disabled launch gate");
  assert.ok(stripeSecretIndex > disabledGateIndex, "disabled gate must run before Stripe env checks");
  assert.ok(stripeSessionIndex > disabledGateIndex, "disabled gate must run before Stripe session creation");
  assert.match(source, /code:\s*"group_sessions_checkout_disabled"/);
  assert.match(source, /status:\s*403/);

  const patch = changedPatchAgainstMain(file);
  if (patch) {
    const changedLines = patch
      .split(/\r?\n/)
      .filter((line) => /^[+-]/.test(line) && !/^(?:\+\+\+|---)/.test(line))
      .join("\n");
    assert.doesNotMatch(
      changedLines,
      /stripe\.checkout\.sessions\.create|payment_intent_data|application_fee_amount|transfer_data|price_data|unit_amount|GROUP_COMMISSION|calculateBookingAmounts|MEMBRE_PRO|@\/lib\/payments/,
      "group checkout exception may only touch the disabled launch gate, not payment behavior",
    );
  }

  return true;
}

test("commission model branch may update canonical commission files but not restricted systems", () => {
  const changed = changedFilesAgainstMain();
  if (!changed) return;

  const allowedCommissionFiles = new Set([
    "lib/config/membrePro.ts",
    "lib/payments/commission.ts",
    "tests/commission/commissionModelCopy.test.ts",
    "tests/marketing/membreProCommissionModel.test.ts",
    "tests/payments/commissionSubtotal.test.ts",
    "tests/payments/stripeTaxInclusive.test.ts",
    "tests/email/welcome.test.ts",
  ]);

  for (const file of allowedCommissionFiles) {
    if (changed.includes(file)) {
      assert.ok(true, `${file} is an approved commission-model update surface`);
    }
  }

  const restrictedRules: Array<{ label: string; re: RegExp }> = [
    { label: "Stripe routes", re: /^app\/api\/stripe\// },
    { label: "checkout routes", re: /^app\/api\/.*checkout/i },
    { label: "webhook routes", re: /^app\/api\/.*webhook/i },
    { label: "payment routes", re: /^app\/api\/(payments|payouts|refunds)\// },
    { label: "tax logic", re: /^lib\/payments\/.*tax/i },
    { label: "payment infrastructure outside canonical commission math", re: /^lib\/payments\/(?!commission\.ts$)/ },
    { label: "Supabase migrations", re: /^supabase\/migrations\// },
    { label: "RLS/security helpers", re: /^lib\/(rls|security)\// },
    { label: "booking flow outside commission disclosure success page", re: /^app\/\(app\)\/booking\/(?!success\/page\.tsx$)/ },
    { label: "cron jobs", re: /^app\/api\/cron\/|^\.github\/workflows\/.*cron/i },
  ];

  // Approved Stripe route exceptions for narrowly-scoped consent-gate
  // edits on later legal-mechanic PRs (e.g. V9 R02 Membre Pro
  // automatic-renewal consent). Each entry is justified inline and
  // defended by a dedicated assertion in another test suite — see
  // tests/legal/p0ConsentAndSafetyGates.test.ts ("A6"+"A7") which
  // verifies the consent gate does NOT change Stripe IDs / payment
  // math / subscription mechanics.
  const approvedStripeRouteExceptions = new Set<string>([
    "app/api/stripe/pro/checkout/route.ts",
    // Payment-trust launch hardening — metadata only; defended by
    // tests/payments/paymentTrustLaunchHardening.test.ts.
    "app/api/stripe/checkout/route.ts",
    "app/api/stripe/webhook/route.ts",
    // Connect onboarding error handling only (no payment math, IDs or fees).
    // Defended by tests/payments/stripeConnectErrors.test.ts.
    "app/api/stripe/connect/route.ts",
  ]);

  const approvedPaymentHelperExceptions = new Set<string>([
    "lib/payments/connect.ts",
    // Pure Connect error classifier. Defended by tests/payments/stripeConnectErrors.test.ts.
    "lib/payments/connectErrors.ts",
    // Durable Connect account provisioning (one account per teacher). Defended by
    // tests/payments/connectAccountProvisioning.test.ts.
    "lib/payments/connectAccountProvisioning.ts",
    "lib/payments/connectProvisioningAdapters.ts",
  ]);

  const approvedStudentConsentMigrationExceptions = new Set<string>([
    // Student/minor onboarding consent ledger — owner-only RLS table.
    // Defended by tests/auth/studentOnboardingConsentGate.test.ts.
    "supabase/migrations/084_student_onboarding_consents.sql",
  ]);

  // Learner P0: exact approved files, guarded by safeDisclosures and real PG tests.
  const approvedLearnerFunnelMigrationExceptions = new Set<string>([
    "supabase/migrations/129_learner_demand_consent.sql",
    "supabase/migrations/130_booking_interval_exclusion.sql",
    "supabase/migrations/131_learner_funnel_measurement.sql",
    "supabase/migrations/132_shared_teacher_slot_claims.sql",
    "supabase/migrations/133_package_fulfillment_slot_date_cast.sql",
    // YoPratiqo audit: server-only writes. Defended by tests/security/yopratiqoServerOnlyWrites.test.ts.
    "supabase/migrations/20261130120000_yopratiqo_server_only_writes.sql",
    // Stripe Connect attempt ledger (service-role only). Defended by
    // tests/payments/connectAccountProvisioning.test.ts + rlsCoverage.
    "supabase/migrations/20261130130000_stripe_connect_account_attempts.sql",
  ]);

  const approvedAmbassadorMigrationExceptions = new Set<string>([
    // Migration-number cleanup before PR #303: learner demand moved from 088 to 089.
    "supabase/migrations/088_learner_demand_funnel.sql",
    "supabase/migrations/089_learner_demand_funnel.sql",
    // Ambassador referral/reward infrastructure draft PR (#303).
    // Defended by tests/ambassadors/* and tests/security/rlsCoverage.test.ts.
    "supabase/migrations/090_ambassador_referral_tracking.sql",
    "supabase/migrations/091_ambassador_rewards_v1.sql",
    "supabase/migrations/092_ambassador_rewards_version_hardening.sql",
    "supabase/migrations/093_harden_recent_program_tables_rls.sql",
    "supabase/migrations/094_ambassador_net_contribution_economics.sql",
  ]);

  const approvedPlannedPackageMigrationExceptions = new Set<string>([
    // Planned package refund quote engine — quote/audit tables only, no Stripe refund.
    // Defended by tests/offers/plannedPackageRefundQuote.test.ts.
    "supabase/migrations/119_planned_package_cancellation_refund_quotes.sql",
    "supabase/migrations/120_planned_package_refund_executions.sql",
    "supabase/migrations/121_planned_package_payout_eligibility_ledger.sql",
  ]);

  const approvedTeacherDiscoveryFirstMigrationExceptions = new Set<string>([
    // PR #387: teacher discovery-first visibility + deferred no-payment requests.
    // This exact migration persists learner requests for discovery-visible
    // teachers before Stripe setup is complete. It does not alter Stripe
    // checkout, webhooks, payment math, refunds, transfers, payouts,
    // commissions, Membre Pro, auth provider flow, YoPratiqo, public SEO, or
    // PostGIS behavior.
    "supabase/migrations/125_teacher_discovery_first_visibility.sql",
    // Hotfix: restores list_public_teachers() after the 125 UUID-regex typo.
    "supabase/migrations/126_restore_list_public_teachers.sql",
    "supabase/migrations/127_teacher_marketplace_discovery_opt_out.sql",
  ]);

  assert.deepEqual([...approvedTeacherDiscoveryFirstMigrationExceptions], [
    "supabase/migrations/125_teacher_discovery_first_visibility.sql",
    "supabase/migrations/126_restore_list_public_teachers.sql",
    "supabase/migrations/127_teacher_marketplace_discovery_opt_out.sql",
  ]);
  assert.equal(approvedTeacherDiscoveryFirstMigrationExceptions.has("supabase/migrations/*"), false);
  assert.equal(
    approvedTeacherDiscoveryFirstMigrationExceptions.has("supabase/migrations/126_unrelated.sql"),
    false,
  );

  const violations: string[] = [];
  for (const file of changed) {
    // Teacher summaries: this one migration, by name and exact content (tests/legal/reviewedAccountScope.test.ts).
    if (file === TEACHER_SUMMARY_MIGRATION && isReviewedAccountChange(file, readFileSync(file, "utf8"))) continue;
    if (hasOnlyGuidedStripeReturnChange(file)) continue;
    if (approvedStripeRouteExceptions.has(file)) continue;
    if (approvedPaymentHelperExceptions.has(file)) continue;
    if (approvedStudentConsentMigrationExceptions.has(file)) continue;
    if (approvedLearnerFunnelMigrationExceptions.has(file)) continue;
    if (approvedAmbassadorMigrationExceptions.has(file)) continue;
    if (approvedPlannedPackageMigrationExceptions.has(file)) continue;
    if (approvedTeacherDiscoveryFirstMigrationExceptions.has(file)) continue;
    // Launch-safety PR exception: group-session checkout is disabled at launch,
    // and this branch only centralizes the fail-closed gate so public disabled
    // SEO surfaces share the same source of truth. The helper above verifies the
    // patch does not alter Stripe session creation, fees, payment intent data,
    // payment math, Membre Pro, or commission logic.
    if (isApprovedDisabledGroupSessionCheckoutGateChange(file)) continue;
    if (APPROVED_SECURITY_MIGRATION_EXCEPTIONS.has(file)) continue;
    for (const rule of restrictedRules) {
      if (rule.re.test(file)) {
        violations.push(`${file} (${rule.label})`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `commission-model branch touched restricted systems:\n  ${violations.join("\n  ")}`,
  );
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
  console.log(`[commission:model] ${tests.length} tests passed`);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
