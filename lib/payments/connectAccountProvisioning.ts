/**
 * One Stripe Connect (Express) account per teacher — provisioning with a
 * durable attempt record.
 *
 * Problem
 * -------
 * A teacher accumulated 7 connected accounts. An idempotency key alone is not
 * enough:
 *   • Stripe may prune idempotency keys after 24h. If Stripe created the
 *     account but saving its id in Supabase failed, a later retry could
 *     create a second account.
 *   • Stripe rejects a reused key with different params (e.g. the teacher's
 *     email changed between retries).
 *
 * Algorithm (per user)
 * --------------------
 *   1. Load or create the attempt row BEFORE calling Stripe. The row freezes
 *      the idempotency key and the params (email) used for that attempt.
 *      Concurrent requests race on the row's primary key; the loser reuses
 *      the winner's row, so both send the same key + params to Stripe.
 *   2. Row already knows the account id → reuse it (recovery path; no
 *      Stripe create).
 *   3. Row is younger than the safe idempotency window → (re)send the frozen
 *      create request. Stripe returns the same account for the same key.
 *   4. Row is older than the window and has no account id → the outcome is
 *      uncertain. Reconcile with Stripe (accounts created around that time
 *      carrying this attempt's id in metadata). Found → reuse. Not found →
 *      Stripe never created it, so a fresh attempt is safe. If the lookup
 *      fails we STOP: no new account while the outcome is unknown.
 *   5. Save the account id on the teacher with compare-and-set
 *      (stripe_account_id IS NULL). If another account was already saved,
 *      keep that one and report the extra id as an orphan.
 *
 * Pure orchestration: storage and Stripe are injected ports so tests can
 * simulate failures, concurrency and the 24h window.
 */

export const CONNECT_ATTEMPT_KEY_PREFIX = "pratiqo-connect-account-v2";

/**
 * Stripe keeps idempotency keys for AT LEAST 24h. Stay well inside that so a
 * replay within the window is guaranteed to hit the stored result.
 */
export const IDEMPOTENCY_SAFE_WINDOW_MS = 23 * 60 * 60 * 1000;

export type ConnectAttemptStatus = "pending" | "created" | "saved";

export type ConnectAttempt = {
  userId: string;
  teacherId: string;
  attemptId: string;
  idempotencyKey: string;
  /** Frozen at attempt start so replays send identical params. */
  email: string | null;
  startedAt: string;
  stripeAccountId: string | null;
  status: ConnectAttemptStatus;
};

export type ConnectAccountCreateParams = {
  type: "express";
  country: "CA";
  email?: string;
  metadata: {
    pratiqo_user_id: string;
    pratiqo_teacher_id: string;
    pratiqo_attempt_id: string;
  };
};

export interface ConnectAttemptStore {
  /** Throws on storage errors (never returns null for a failed read). */
  getAttempt(userId: string): Promise<ConnectAttempt | null>;
  /** "conflict" when a row for this user already exists. Throws on other errors. */
  insertAttempt(attempt: ConnectAttempt): Promise<"inserted" | "conflict">;
  /**
   * Replace an uncertain attempt with a fresh one, only if the stored row
   * still has `previousAttemptId` (compare-and-set). Returns false if another
   * request replaced it first.
   */
  replaceAttempt(previousAttemptId: string, next: ConnectAttempt): Promise<boolean>;
  /** Persist the created account id on the attempt row. Throws on failure. */
  recordCreatedAccount(userId: string, attemptId: string, stripeAccountId: string): Promise<void>;
  /**
   * Compare-and-set on the teacher: set stripe_account_id only if it is null.
   * Returns the id now stored on the teacher. Throws on failure.
   */
  claimTeacherAccount(teacherId: string, stripeAccountId: string): Promise<string>;
  /** Best-effort bookkeeping. */
  markSaved(userId: string, attemptId: string): Promise<void>;
}

export interface ConnectAccountStripePort {
  createAccount(params: ConnectAccountCreateParams, idempotencyKey: string): Promise<{ id: string }>;
  /** Accounts carrying `metadata.pratiqo_attempt_id === attempt.attemptId`. Throws if Stripe can't be queried. */
  findAccountsForAttempt(attempt: ConnectAttempt): Promise<string[]>;
}

export type ProvisioningDeps = {
  store: ConnectAttemptStore;
  stripe: ConnectAccountStripePort;
  now: () => Date;
  newId: () => string;
  /** Logged, never thrown. */
  onOrphan?: (details: Record<string, unknown>) => void;
};

export type ProvisionInput = {
  userId: string;
  teacherId: string;
  email: string | null;
};

export type ProvisionResult = {
  accountId: string;
  /** How the id was obtained, for logs/tests. */
  source: "created" | "recovered_from_attempt" | "reconciled_with_stripe";
};

export class ConnectAttemptConflictError extends Error {
  constructor(message: string, readonly details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ConnectAttemptConflictError";
  }
}

export class ConnectAttemptUnreconciledError extends Error {
  constructor(message: string, readonly details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ConnectAttemptUnreconciledError";
  }
}

export function buildCreateParams(attempt: ConnectAttempt): ConnectAccountCreateParams {
  return {
    type: "express",
    country: "CA",
    ...(attempt.email ? { email: attempt.email } : {}),
    metadata: {
      pratiqo_user_id: attempt.userId,
      pratiqo_teacher_id: attempt.teacherId,
      pratiqo_attempt_id: attempt.attemptId,
    },
  };
}

function newAttempt(deps: ProvisioningDeps, input: ProvisionInput): ConnectAttempt {
  const attemptId = deps.newId();
  return {
    userId: input.userId,
    teacherId: input.teacherId,
    attemptId,
    idempotencyKey: `${CONNECT_ATTEMPT_KEY_PREFIX}-${input.userId}-${attemptId}`,
    email: input.email?.trim() || null,
    startedAt: deps.now().toISOString(),
    stripeAccountId: null,
    status: "pending",
  };
}

async function loadOrStartAttempt(deps: ProvisioningDeps, input: ProvisionInput): Promise<ConnectAttempt> {
  const existing = await deps.store.getAttempt(input.userId);
  if (existing) return existing;

  const fresh = newAttempt(deps, input);
  const result = await deps.store.insertAttempt(fresh);
  if (result === "inserted") return fresh;

  // A concurrent request inserted first: use ITS key and params.
  const winner = await deps.store.getAttempt(input.userId);
  if (!winner) {
    throw new ConnectAttemptConflictError("attempt row conflict but no row found", { userId: input.userId });
  }
  return winner;
}

async function createAndRecord(deps: ProvisioningDeps, attempt: ConnectAttempt): Promise<string> {
  const account = await deps.stripe.createAccount(buildCreateParams(attempt), attempt.idempotencyKey);
  // If this write fails, the request fails, but a retry inside the window
  // replays the same key and gets the same account back.
  await deps.store.recordCreatedAccount(attempt.userId, attempt.attemptId, account.id);
  return account.id;
}

function isWithinWindow(deps: ProvisioningDeps, attempt: ConnectAttempt): boolean {
  const started = Date.parse(attempt.startedAt);
  if (!Number.isFinite(started)) return false;
  return deps.now().getTime() - started < IDEMPOTENCY_SAFE_WINDOW_MS;
}

async function resolveAccountId(
  deps: ProvisioningDeps,
  input: ProvisionInput,
  attempt: ConnectAttempt,
): Promise<ProvisionResult & { attemptId: string }> {
  if (attempt.stripeAccountId) {
    return { accountId: attempt.stripeAccountId, source: "recovered_from_attempt", attemptId: attempt.attemptId };
  }

  if (isWithinWindow(deps, attempt)) {
    return { accountId: await createAndRecord(deps, attempt), source: "created", attemptId: attempt.attemptId };
  }

  // Outcome of the old attempt is uncertain and its key may be pruned.
  let found: string[];
  try {
    found = await deps.stripe.findAccountsForAttempt(attempt);
  } catch (e) {
    throw new ConnectAttemptUnreconciledError("could not reconcile previous attempt with Stripe", {
      userId: attempt.userId,
      attemptId: attempt.attemptId,
      cause: e instanceof Error ? e.message : String(e),
    });
  }

  if (found.length > 0) {
    const [keep, ...extra] = found;
    if (extra.length > 0) {
      deps.onOrphan?.({ reason: "multiple_accounts_for_attempt", keep, extra, attemptId: attempt.attemptId });
    }
    await deps.store.recordCreatedAccount(attempt.userId, attempt.attemptId, keep);
    return { accountId: keep, source: "reconciled_with_stripe", attemptId: attempt.attemptId };
  }

  // Stripe confirms nothing was created for that attempt: start a new one.
  const next = newAttempt(deps, input);
  const replaced = await deps.store.replaceAttempt(attempt.attemptId, next);
  if (!replaced) {
    throw new ConnectAttemptConflictError("another request replaced the attempt first", {
      userId: attempt.userId,
      previousAttemptId: attempt.attemptId,
    });
  }
  return { accountId: await createAndRecord(deps, next), source: "created", attemptId: next.attemptId };
}

/**
 * Ensure the teacher has exactly one connected account and return its id.
 * Call only when the teacher row has no stripe_account_id yet.
 */
export async function provisionConnectAccount(
  deps: ProvisioningDeps,
  input: ProvisionInput,
): Promise<ProvisionResult> {
  const attempt = await loadOrStartAttempt(deps, input);
  const resolved = await resolveAccountId(deps, input, attempt);

  const savedId = await deps.store.claimTeacherAccount(input.teacherId, resolved.accountId);
  if (savedId !== resolved.accountId) {
    deps.onOrphan?.({
      reason: "teacher_already_had_account",
      orphanStripeAccountId: resolved.accountId,
      keptStripeAccountId: savedId,
      teacherId: input.teacherId,
    });
  }

  try {
    await deps.store.markSaved(input.userId, resolved.attemptId);
  } catch {
    /* bookkeeping only */
  }
  return { accountId: savedId, source: resolved.source };
}
