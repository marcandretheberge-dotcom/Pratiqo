/**
 * Behavior tests for provisionConnectAccount (one connected account per teacher).
 *
 * The fakes mimic the Stripe behaviors that matter here:
 *   • same idempotency key + same params → same account (also while in flight)
 *   • same key + different params → StripeIdempotencyError
 *   • keys can be pruned after 24h → a replay then creates a NEW account
 * and let each scenario inject Supabase failures.
 */

import assert from "node:assert/strict";
import Stripe from "stripe";

import {
  ConnectAttemptUnreconciledError,
  IDEMPOTENCY_SAFE_WINDOW_MS,
  provisionConnectAccount,
  type ConnectAccountCreateParams,
  type ConnectAccountStripePort,
  type ConnectAttempt,
  type ConnectAttemptStore,
  type ProvisioningDeps,
} from "@/lib/payments/connectAccountProvisioning";
import { classifyConnectError } from "@/lib/payments/connectErrors";

const HOUR = 60 * 60 * 1000;
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

class Clock {
  t = Date.parse("2026-11-30T12:00:00Z");
  now = () => new Date(this.t);
  advance(ms: number) {
    this.t += ms;
  }
}

class FakeStripe implements ConnectAccountStripePort {
  accounts: { id: string; params: ConnectAccountCreateParams; createdAt: number }[] = [];
  private keys = new Map<string, { params: string; result: Promise<{ id: string }>; at: number }>();
  failNextCreateBeforeCreating = false;
  failFind = false;
  constructor(private clock: Clock) {}

  /** Stripe may prune keys older than 24h. */
  pruneKeysOlderThan24h() {
    for (const [k, v] of this.keys) if (this.clock.t - v.at >= 24 * HOUR) this.keys.delete(k);
  }

  async createAccount(params: ConnectAccountCreateParams, idempotencyKey: string) {
    const serialized = JSON.stringify(params);
    const seen = this.keys.get(idempotencyKey);
    if (seen) {
      if (seen.params !== serialized) {
        throw new Stripe.errors.StripeIdempotencyError({
          message: "Keys for idempotent requests can only be used with the same parameters",
          type: "idempotency_error",
        });
      }
      return seen.result;
    }
    if (this.failNextCreateBeforeCreating) {
      this.failNextCreateBeforeCreating = false;
      throw new Stripe.errors.StripeConnectionError({ message: "network down", type: "api_error" });
    }
    const result = (async () => {
      await tick();
      const id = `acct_${this.accounts.length + 1}`;
      this.accounts.push({ id, params, createdAt: this.clock.t });
      return { id };
    })();
    this.keys.set(idempotencyKey, { params: serialized, result, at: this.clock.t });
    return result;
  }

  async findAccountsForAttempt(attempt: ConnectAttempt) {
    await tick();
    if (this.failFind) throw new Error("stripe list unavailable");
    return this.accounts.filter((a) => a.params.metadata.pratiqo_attempt_id === attempt.attemptId).map((a) => a.id);
  }
}

class FakeStore implements ConnectAttemptStore {
  attempts = new Map<string, ConnectAttempt>();
  teachers = new Map<string, string | null>();
  failRecordCreated = 0;
  failClaim = 0;

  async getAttempt(userId: string) {
    await tick();
    const a = this.attempts.get(userId);
    return a ? { ...a } : null;
  }
  async insertAttempt(attempt: ConnectAttempt) {
    await tick();
    if (this.attempts.has(attempt.userId)) return "conflict" as const;
    this.attempts.set(attempt.userId, { ...attempt });
    return "inserted" as const;
  }
  async replaceAttempt(previousAttemptId: string, next: ConnectAttempt) {
    await tick();
    const cur = this.attempts.get(next.userId);
    if (!cur || cur.attemptId !== previousAttemptId || cur.stripeAccountId) return false;
    this.attempts.set(next.userId, { ...next });
    return true;
  }
  async recordCreatedAccount(userId: string, attemptId: string, id: string) {
    await tick();
    if (this.failRecordCreated > 0) {
      this.failRecordCreated--;
      throw new Error("supabase down (recordCreatedAccount)");
    }
    const cur = this.attempts.get(userId);
    if (cur && cur.attemptId === attemptId) this.attempts.set(userId, { ...cur, stripeAccountId: id, status: "created" });
  }
  async claimTeacherAccount(teacherId: string, id: string) {
    await tick();
    if (this.failClaim > 0) {
      this.failClaim--;
      throw new Error("supabase down (claimTeacherAccount)");
    }
    const cur = this.teachers.get(teacherId) ?? null;
    if (cur === null) {
      this.teachers.set(teacherId, id);
      return id;
    }
    return cur;
  }
  async markSaved(userId: string, attemptId: string) {
    const cur = this.attempts.get(userId);
    if (cur && cur.attemptId === attemptId) this.attempts.set(userId, { ...cur, status: "saved" });
  }
}

function setup() {
  const clock = new Clock();
  const stripe = new FakeStripe(clock);
  const store = new FakeStore();
  store.teachers.set("t1", null);
  const orphans: Record<string, unknown>[] = [];
  let n = 0;
  const deps: ProvisioningDeps = {
    store,
    stripe,
    now: clock.now,
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
    onOrphan: (d) => orphans.push(d),
  };
  const input = { userId: "u1", teacherId: "t1", email: "prof@example.com" };
  return { clock, stripe, store, deps, input, orphans };
}

const tests: [string, () => Promise<void>][] = [];
const test = (name: string, fn: () => Promise<void>) => tests.push([name, fn]);

test("happy path: one account, saved on the teacher", async () => {
  const { stripe, store, deps, input } = setup();
  const r = await provisionConnectAccount(deps, input);
  assert.equal(r.source, "created");
  assert.equal(stripe.accounts.length, 1);
  assert.equal(store.teachers.get("t1"), r.accountId);
  assert.equal(store.attempts.get("u1")?.status, "saved");
});

test("two concurrent requests (two tabs) create exactly one account", async () => {
  const { stripe, store, deps, input } = setup();
  const [a, b] = await Promise.all([provisionConnectAccount(deps, input), provisionConnectAccount(deps, input)]);
  assert.equal(stripe.accounts.length, 1);
  assert.equal(a.accountId, b.accountId);
  assert.equal(store.teachers.get("t1"), a.accountId);
});

test("Supabase fails to save on the teacher → retry reuses the recorded account", async () => {
  const { stripe, store, deps, input } = setup();
  store.failClaim = 1;
  await assert.rejects(provisionConnectAccount(deps, input), /claimTeacherAccount/);
  assert.equal(stripe.accounts.length, 1);

  const r = await provisionConnectAccount(deps, input);
  assert.equal(r.source, "recovered_from_attempt");
  assert.equal(stripe.accounts.length, 1, "no second account");
  assert.equal(store.teachers.get("t1"), "acct_1");
});

test("both Supabase writes fail, retry AFTER 24h with pruned key → reconciled, no new account", async () => {
  const { clock, stripe, store, deps, input } = setup();
  store.failRecordCreated = 1;
  await assert.rejects(provisionConnectAccount(deps, input), /recordCreatedAccount/);
  assert.equal(stripe.accounts.length, 1);
  assert.equal(store.attempts.get("u1")?.stripeAccountId, null, "id was lost in Supabase");

  clock.advance(25 * HOUR);
  stripe.pruneKeysOlderThan24h();

  const r = await provisionConnectAccount(deps, input);
  assert.equal(r.source, "reconciled_with_stripe");
  assert.equal(r.accountId, "acct_1");
  assert.equal(stripe.accounts.length, 1, "pruned key did NOT lead to a second account");
});

test("uncertain old attempt + Stripe lookup fails → blocked, no new account", async () => {
  const { clock, stripe, store, deps, input } = setup();
  store.failRecordCreated = 1;
  await assert.rejects(provisionConnectAccount(deps, input));
  clock.advance(25 * HOUR);
  stripe.pruneKeysOlderThan24h();
  stripe.failFind = true;

  await assert.rejects(provisionConnectAccount(deps, input), ConnectAttemptUnreconciledError);
  assert.equal(stripe.accounts.length, 1);

  const classified = classifyConnectError(new ConnectAttemptUnreconciledError("x"));
  assert.equal(classified.code, "connect_attempt_needs_review");
  assert.equal(classified.status, 409);
});

test("Stripe never created the account (network error) → after 24h a fresh attempt creates exactly one", async () => {
  const { clock, stripe, store, deps, input } = setup();
  stripe.failNextCreateBeforeCreating = true;
  await assert.rejects(provisionConnectAccount(deps, input), /network down/);
  assert.equal(stripe.accounts.length, 0);

  clock.advance(25 * HOUR);
  const r = await provisionConnectAccount(deps, input);
  assert.equal(r.source, "created");
  assert.equal(stripe.accounts.length, 1);
  assert.equal(store.teachers.get("t1"), r.accountId);
});

test("email changed between retries within the window → frozen params, no idempotency error", async () => {
  const { clock, stripe, store, deps, input } = setup();
  store.failRecordCreated = 1;
  await assert.rejects(provisionConnectAccount(deps, input));

  clock.advance(1 * HOUR);
  assert.ok(1 * HOUR < IDEMPOTENCY_SAFE_WINDOW_MS);
  const r = await provisionConnectAccount(deps, { ...input, email: "nouveau@example.com" });
  assert.equal(r.accountId, "acct_1");
  assert.equal(stripe.accounts.length, 1);
  assert.equal(stripe.accounts[0].params.email, "prof@example.com", "original params were replayed");
});

test("teacher already had another account → keep it and report the orphan", async () => {
  const { store, deps, input, orphans } = setup();
  store.teachers.set("t1", "acct_existing");
  const r = await provisionConnectAccount(deps, input);
  assert.equal(r.accountId, "acct_existing");
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].reason, "teacher_already_had_account");
});

test("StripeIdempotencyError maps to a retryable 409", async () => {
  const c = classifyConnectError(
    new Stripe.errors.StripeIdempotencyError({ message: "in progress", type: "idempotency_error" }),
  );
  assert.equal(c.code, "connect_attempt_in_progress");
  assert.equal(c.status, 409);
});

(async () => {
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      console.error(`not ok - ${name}`);
      throw error;
    }
  }
})().catch(() => process.exit(1));
