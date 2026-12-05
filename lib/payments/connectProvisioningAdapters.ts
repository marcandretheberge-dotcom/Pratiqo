/**
 * Supabase + Stripe adapters for `provisionConnectAccount`.
 * Every storage error throws: a failed read must never look like "no row".
 */

import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  ConnectAccountStripePort,
  ConnectAttempt,
  ConnectAttemptStatus,
  ConnectAttemptStore,
} from "@/lib/payments/connectAccountProvisioning";

const TABLE = "stripe_connect_account_attempts";

type AttemptRow = {
  user_id: string;
  teacher_id: string;
  attempt_id: string;
  idempotency_key: string;
  email: string | null;
  started_at: string;
  stripe_account_id: string | null;
  status: ConnectAttemptStatus;
};

function fromRow(r: AttemptRow): ConnectAttempt {
  return {
    userId: r.user_id,
    teacherId: r.teacher_id,
    attemptId: r.attempt_id,
    idempotencyKey: r.idempotency_key,
    email: r.email,
    startedAt: r.started_at,
    stripeAccountId: r.stripe_account_id,
    status: r.status,
  };
}

function toRow(a: ConnectAttempt): AttemptRow {
  return {
    user_id: a.userId,
    teacher_id: a.teacherId,
    attempt_id: a.attemptId,
    idempotency_key: a.idempotencyKey,
    email: a.email,
    started_at: a.startedAt,
    stripe_account_id: a.stripeAccountId,
    status: a.status,
  };
}

export class ConnectStoreError extends Error {
  constructor(message: string, readonly details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ConnectStoreError";
  }
}

function fail(op: string, error: { code?: string | null; message: string }, extra: Record<string, unknown> = {}): never {
  throw new ConnectStoreError(`connect attempt store: ${op} failed`, {
    op,
    dbCode: error.code ?? null,
    dbMessage: error.message,
    ...extra,
  });
}

export function createSupabaseConnectAttemptStore(admin: SupabaseClient): ConnectAttemptStore {
  return {
    async getAttempt(userId) {
      const { data, error } = await admin.from(TABLE).select("*").eq("user_id", userId).maybeSingle();
      if (error) fail("getAttempt", error, { userId });
      return data ? fromRow(data as AttemptRow) : null;
    },

    async insertAttempt(attempt) {
      const { error } = await admin.from(TABLE).insert(toRow(attempt));
      if (!error) return "inserted";
      if (error.code === "23505") return "conflict";
      fail("insertAttempt", error, { userId: attempt.userId });
    },

    async replaceAttempt(previousAttemptId, next) {
      const { data, error } = await admin
        .from(TABLE)
        .update(toRow(next))
        .eq("user_id", next.userId)
        .eq("attempt_id", previousAttemptId)
        .is("stripe_account_id", null)
        .select("user_id");
      if (error) fail("replaceAttempt", error, { userId: next.userId });
      return Array.isArray(data) && data.length > 0;
    },

    async recordCreatedAccount(userId, attemptId, stripeAccountId) {
      const { error } = await admin
        .from(TABLE)
        .update({ stripe_account_id: stripeAccountId, status: "created" })
        .eq("user_id", userId)
        .eq("attempt_id", attemptId);
      if (error) fail("recordCreatedAccount", error, { userId, stripeAccountId });
    },

    async claimTeacherAccount(teacherId, stripeAccountId) {
      const { data: claimed, error } = await admin
        .from("teachers")
        .update({ stripe_account_id: stripeAccountId })
        .eq("id", teacherId)
        .is("stripe_account_id", null)
        .select("id");
      if (error) fail("claimTeacherAccount", error, { teacherId, stripeAccountId });
      if (Array.isArray(claimed) && claimed.length > 0) return stripeAccountId;

      const { data: current, error: rereadErr } = await admin
        .from("teachers")
        .select("stripe_account_id")
        .eq("id", teacherId)
        .maybeSingle();
      if (rereadErr) fail("claimTeacherAccount.reread", rereadErr, { teacherId, stripeAccountId });
      const saved = (current as { stripe_account_id?: string | null } | null)?.stripe_account_id?.trim() || null;
      if (!saved) {
        throw new ConnectStoreError("connect attempt store: teacher row missing or not updated", {
          teacherId,
          stripeAccountId,
        });
      }
      return saved;
    },

    async markSaved(userId, attemptId) {
      await admin.from(TABLE).update({ status: "saved" }).eq("user_id", userId).eq("attempt_id", attemptId);
    },
  };
}

/** Accounts are searched in a bounded creation window around the attempt. */
const RECONCILE_BEFORE_S = 10 * 60;
const RECONCILE_AFTER_S = 26 * 60 * 60;

export function createStripeConnectPort(stripe: Stripe): ConnectAccountStripePort {
  return {
    async createAccount(params, idempotencyKey) {
      const account = await stripe.accounts.create(params, { idempotencyKey });
      return { id: account.id };
    },

    async findAccountsForAttempt(attempt) {
      const startedS = Math.floor(Date.parse(attempt.startedAt) / 1000);
      const ids: string[] = [];
      for await (const account of stripe.accounts.list({
        limit: 100,
        created: { gte: startedS - RECONCILE_BEFORE_S, lte: startedS + RECONCILE_AFTER_S },
      })) {
        if (account.metadata?.pratiqo_attempt_id === attempt.attemptId) ids.push(account.id);
      }
      return ids;
    },
  };
}
