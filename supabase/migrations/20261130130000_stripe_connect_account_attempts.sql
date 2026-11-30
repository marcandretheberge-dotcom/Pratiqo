-- =============================================================================
-- 20261130130000_stripe_connect_account_attempts.sql
--
-- Durable record of each attempt to create a teacher's Stripe Connect
-- (Express) account, written BEFORE the Stripe call.
--
-- Why
-- ---
-- One teacher accumulated 7 connected accounts. The previous fix relied on a
-- Stripe idempotency key alone, which leaves two gaps:
--   1. Stripe may prune idempotency keys after 24 hours. If Stripe created the
--      account but saving its id in `teachers` failed, a retry after 24h could
--      create another account.
--   2. Stripe rejects a reused key with different params (e.g. the teacher
--      changed their email between retries).
-- This table pins, per user, the key and the exact params used, and keeps the
-- created account id even when the `teachers` update fails. The API recovers
-- from it, and refuses to create a new account while an older attempt's
-- outcome is unknown and cannot be reconciled with Stripe.
--
-- Access
-- ------
-- Server-only (service role via /api/stripe/connect). No client policies,
-- no grants to client roles.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.stripe_connect_account_attempts (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  teacher_id text NOT NULL,
  attempt_id uuid NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  email text,
  started_at timestamptz NOT NULL DEFAULT now(),
  stripe_account_id text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'created', 'saved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.stripe_connect_account_attempts IS
  'One row per user: the in-flight or last Stripe Connect account creation attempt (idempotency key + frozen params + created account id). Written before calling Stripe. Service-role only.';

CREATE INDEX IF NOT EXISTS stripe_connect_account_attempts_account_idx
  ON public.stripe_connect_account_attempts (stripe_account_id)
  WHERE stripe_account_id IS NOT NULL;

ALTER TABLE public.stripe_connect_account_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.stripe_connect_account_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.stripe_connect_account_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.stripe_connect_account_attempts_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_scaa_set_updated_at ON public.stripe_connect_account_attempts;
CREATE TRIGGER trg_scaa_set_updated_at
  BEFORE UPDATE ON public.stripe_connect_account_attempts
  FOR EACH ROW EXECUTE FUNCTION public.stripe_connect_account_attempts_set_updated_at();

COMMIT;
