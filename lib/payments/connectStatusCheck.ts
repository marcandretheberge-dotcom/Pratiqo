import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  connectStatusFromStripeAccount,
  isTeacherPayoutReadyForCheckout,
  type StripeConnectStatusPayload,
  type TeacherPayoutReadinessInput,
} from "./connect";

/**
 * Daily safety net for Stripe Connect statuses.
 *
 * Bookings rely on the status saved on `teachers`. Stripe notifications keep it
 * current, but a notification that exhausts its retries is lost for good (this
 * happened to a batch on 2026-12-08). This re-reads each account from Stripe.
 *
 * "report" counts what would change and writes nothing. "apply" saves it.
 */
export type ConnectStatusCheckMode = "report" | "apply";

export type ConnectStatusCheckSummary = {
  mode: ConnectStatusCheckMode;
  /** Accounts read from Stripe. */
  checked: number;
  /** Saved status differs from Stripe (saved in "apply", only counted in "report"). */
  changed: number;
  becomeBookable: number;
  stopBeingBookable: number;
  /** Part of `stopBeingBookable`: Stripe allows charges and payouts today; only later information is listed. */
  stopOnlyForLaterInfo: number;
  /** Every checked teacher in that situation, whether or not their status changed. */
  blockedOnlyForLaterInfo: number;
  /** Stripe says the account is gone or no longer ours. Never changed here: a person must look. */
  unreachable: number;
  /** Temporary failure; tried again the next day. */
  failed: number;
  /** A notification or the teacher refreshed the status during this run. */
  refreshedElsewhere: number;
  /** Not reached: time ran out, or more accounts than one run handles. */
  incomplete: boolean;
};

type TeacherRow = TeacherPayoutReadinessInput & {
  id: string;
  stripe_account_id: string;
  stripe_connect_last_synced_at: string | null;
};

type CheckDependencies = {
  admin: SupabaseClient;
  stripe: { accounts: Pick<Stripe["accounts"], "retrieve"> };
  now?: () => number;
};

const COLUMNS =
  "id, stripe_account_id, stripe_connect_onboarding_complete, stripe_connect_charges_enabled, stripe_connect_payouts_enabled, stripe_connect_requirements_due, stripe_connect_disabled_reason, stripe_connect_last_synced_at";
const MAX_ACCOUNTS = 200;
const PARALLEL = 4;
/** Leaves time for the last reads and writes inside the route's 60 seconds. */
const TIME_BUDGET_MS = 40_000;
/** Shorter than a day, so a run that starts early still covers everyone. */
const FRESH_FOR_MS = 18 * 60 * 60 * 1000;

function sameStatus(saved: TeacherRow, current: StripeConnectStatusPayload): boolean {
  const list = (value: unknown) => JSON.stringify(Array.isArray(value) ? [...value].sort() : value ?? []);
  return Boolean(saved.stripe_connect_onboarding_complete) === current.stripe_connect_onboarding_complete
    && Boolean(saved.stripe_connect_charges_enabled) === current.stripe_connect_charges_enabled
    && Boolean(saved.stripe_connect_payouts_enabled) === current.stripe_connect_payouts_enabled
    && (saved.stripe_connect_disabled_reason || null) === (current.stripe_connect_disabled_reason || null)
    && list(saved.stripe_connect_requirements_due) === list(current.stripe_connect_requirements_due);
}

/** Stripe accepts this account today, and lists only information it may ask for later. */
function blockedOnlyForLaterInfo(account: Stripe.Account, status: StripeConnectStatusPayload): boolean {
  return !isTeacherPayoutReadyForCheckout(status)
    && status.stripe_connect_onboarding_complete
    && status.stripe_connect_charges_enabled
    && status.stripe_connect_payouts_enabled
    && !status.stripe_connect_disabled_reason
    && !account.requirements?.currently_due?.length
    && !account.requirements?.past_due?.length;
}

function stripeErrorKind(error: unknown): "key" | "unreachable" | "temporary" {
  const { type, statusCode, code } = (error ?? {}) as { type?: string; statusCode?: number; code?: string };
  if (type === "StripeAuthenticationError" || statusCode === 401) return "key";
  if (statusCode === 403 || statusCode === 404 || code === "account_invalid" || code === "resource_missing") return "unreachable";
  return "temporary";
}

export async function checkConnectStatuses(
  { admin, stripe, now = Date.now }: CheckDependencies,
  mode: ConnectStatusCheckMode,
): Promise<ConnectStatusCheckSummary> {
  const startedAt = now();
  const staleBefore = new Date(startedAt - FRESH_FOR_MS).toISOString();
  const { data, error } = await admin.from("teachers").select(COLUMNS)
    .not("stripe_account_id", "is", null)
    .is("deleted_at", null)
    .or(`stripe_connect_last_synced_at.is.null,stripe_connect_last_synced_at.lt."${staleBefore}"`)
    .order("stripe_connect_last_synced_at", { ascending: true, nullsFirst: true })
    .limit(MAX_ACCOUNTS);
  if (error) throw new Error("Teacher statuses could not be read.");

  const teachers = (data ?? []) as unknown as TeacherRow[];
  const summary: ConnectStatusCheckSummary = {
    mode, checked: 0, changed: 0, becomeBookable: 0, stopBeingBookable: 0, stopOnlyForLaterInfo: 0,
    blockedOnlyForLaterInfo: 0, unreachable: 0, failed: 0, refreshedElsewhere: 0,
    incomplete: teachers.length === MAX_ACCOUNTS,
  };
  let next = 0;
  let badKey = false;

  async function checkOne(teacher: TeacherRow) {
    let account: Stripe.Account;
    try {
      account = await stripe.accounts.retrieve(teacher.stripe_account_id, {}, { timeout: 8_000, maxNetworkRetries: 1 });
      if (account.id !== teacher.stripe_account_id) throw new Error("Unexpected account");
    } catch (reason) {
      const kind = stripeErrorKind(reason);
      if (kind === "key") badKey = true;
      else if (kind === "unreachable") summary.unreachable += 1;
      else summary.failed += 1;
      return;
    }
    if ((account as { deleted?: boolean }).deleted) { summary.unreachable += 1; return; }

    const status = connectStatusFromStripeAccount(account);
    if (mode === "apply") {
      // Write only over the exact status that was read: a notification received
      // meanwhile is newer, and a replaced Stripe account is not this one.
      const update = admin.from("teachers").update(status)
        .eq("id", teacher.id).eq("stripe_account_id", teacher.stripe_account_id);
      const saved = await (teacher.stripe_connect_last_synced_at === null
        ? update.is("stripe_connect_last_synced_at", null)
        : update.eq("stripe_connect_last_synced_at", teacher.stripe_connect_last_synced_at)
      ).select("id");
      if (saved.error) { summary.failed += 1; return; }
      if (!saved.data?.length) { summary.refreshedElsewhere += 1; return; }
    }

    const laterInfoOnly = blockedOnlyForLaterInfo(account, status);
    const before = isTeacherPayoutReadyForCheckout(teacher);
    const after = isTeacherPayoutReadyForCheckout(status);
    summary.checked += 1;
    if (!sameStatus(teacher, status)) summary.changed += 1;
    if (laterInfoOnly) summary.blockedOnlyForLaterInfo += 1;
    if (!before && after) summary.becomeBookable += 1;
    if (before && !after) {
      summary.stopBeingBookable += 1;
      if (laterInfoOnly) summary.stopOnlyForLaterInfo += 1;
    }
  }

  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < teachers.length && !badKey) {
      if (now() - startedAt >= TIME_BUDGET_MS) { summary.incomplete = true; return; }
      const teacher = teachers[next++]!;
      try { await checkOne(teacher); } catch { summary.failed += 1; }
    }
  }));

  if (badKey) throw new Error("Stripe refused the site's key.");
  return summary;
}
