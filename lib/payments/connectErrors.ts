/**
 * Classify errors thrown while setting up a teacher's Stripe Connect account.
 *
 * Why this exists
 * ---------------
 * `/api/stripe/connect` used to special-case only `StripeInvalidRequestError`.
 * Everything else (notably `StripePermissionError`, which Stripe returns while
 * the PLATFORM account is under review or restricted) fell into a catch-all
 * that returned Stripe's raw message to the teacher with a 500, and logged to
 * Sentry without the error type or request id.
 *
 * Rules
 * -----
 *   • The teacher only ever sees a short, friendly message plus a stable
 *     `code` the UI can switch on. Raw Stripe / internal messages never reach
 *     the browser.
 *   • The log payload keeps what Stripe support asks for: type, code,
 *     statusCode, requestId, and Stripe's message.
 *   • Pure function: no I/O, safe to unit-test.
 */

import Stripe from "stripe";

import {
  ConnectAttemptConflictError,
  ConnectAttemptUnreconciledError,
} from "@/lib/payments/connectAccountProvisioning";
import { ConnectStoreError } from "@/lib/payments/connectProvisioningAdapters";

export type ConnectErrorCode =
  | "connect_not_enabled"
  | "platform_restricted"
  | "stripe_auth_misconfigured"
  | "stripe_rate_limited"
  | "stripe_unavailable"
  | "stripe_request_rejected"
  | "teacher_save_failed"
  | "connect_attempt_in_progress"
  | "connect_attempt_needs_review"
  | "unexpected";

export type ClassifiedConnectError = {
  code: ConnectErrorCode;
  status: number;
  /** Safe to show to the teacher. */
  publicMessage: string;
  /** Safe to log (no tokens, no secrets). */
  log: Record<string, unknown>;
};

const MESSAGES: Record<ConnectErrorCode, string> = {
  connect_not_enabled:
    "Stripe Connect is not enabled for this platform account. Enable Connect in Stripe Dashboard, then try again.",
  platform_restricted:
    "La configuration des paiements est temporairement indisponible pendant une vérification de notre compte Stripe. Réessaie un peu plus tard.",
  stripe_auth_misconfigured:
    "La configuration des paiements est temporairement indisponible. Notre équipe a été avertie.",
  stripe_rate_limited: "Trop de tentatives en peu de temps. Réessaie dans une minute.",
  stripe_unavailable: "Stripe ne répond pas pour le moment. Réessaie dans quelques minutes.",
  stripe_request_rejected: "Stripe Connect request could not be completed.",
  teacher_save_failed:
    "Ton profil de professeur n'a pas pu être préparé pour les paiements. Réessaie plus tard ou contacte le soutien Pratiqo.",
  connect_attempt_in_progress:
    "La création de ton compte de paiement est déjà en cours. Réessaie dans une minute.",
  connect_attempt_needs_review:
    "Nous devons vérifier ta configuration de paiement avant de continuer. Notre équipe a été avertie; réessaie plus tard.",
  unexpected: "Une erreur inattendue est survenue. Réessaie dans quelques minutes.",
};

export function connectErrorResponseBody(c: Pick<ClassifiedConnectError, "code" | "publicMessage">) {
  return { error: c.publicMessage, code: c.code };
}

// Stripe v22 errors leave `name` as "Error", so the class is recorded
// explicitly by the branch that matched (bundlers may also mangle
// constructor names, so we don't rely on those either).
function stripeLogFields(
  e: InstanceType<typeof Stripe.errors.StripeError>,
  errorClass: string,
): Record<string, unknown> {
  return {
    name: errorClass,
    type: e.type,
    code: e.code ?? null,
    statusCode: e.statusCode ?? null,
    requestId: e.requestId ?? null,
    message: e.message,
  };
}

function isConnectNotEnabledMessage(message: string): boolean {
  const msg = message.toLowerCase();
  return (
    msg.includes("signed up for connect") ||
    msg.includes("dashboard.stripe.com/connect") ||
    /create new accounts.*connect/i.test(message)
  );
}

function make(code: ConnectErrorCode, status: number, log: Record<string, unknown>): ClassifiedConnectError {
  return { code, status, publicMessage: MESSAGES[code], log: { ...log, classifiedAs: code } };
}

export function classifyConnectError(e: unknown): ClassifiedConnectError {
  if (e instanceof ConnectStoreError) {
    return make("teacher_save_failed", 500, { name: e.name, message: e.message, ...e.details });
  }
  if (e instanceof ConnectAttemptConflictError) {
    return make("connect_attempt_in_progress", 409, { name: e.name, message: e.message, ...e.details });
  }
  if (e instanceof ConnectAttemptUnreconciledError) {
    // Never create a new account while an old attempt's outcome is unknown.
    return make("connect_attempt_needs_review", 409, { name: e.name, message: e.message, ...e.details });
  }
  if (e instanceof Stripe.errors.StripeError) {
    if (e instanceof Stripe.errors.StripeIdempotencyError) {
      // Same key still in flight (parallel tab) or reused with other params.
      return make("connect_attempt_in_progress", 409, stripeLogFields(e, "StripeIdempotencyError"));
    }
    if (e instanceof Stripe.errors.StripePermissionError) {
      // Platform account restricted / under review, or key lacks permission.
      return make("platform_restricted", 503, stripeLogFields(e, "StripePermissionError"));
    }
    if (e instanceof Stripe.errors.StripeAuthenticationError) {
      // Secret key revoked, rotated, or wrong mode in the environment.
      return make("stripe_auth_misconfigured", 503, stripeLogFields(e, "StripeAuthenticationError"));
    }
    if (e instanceof Stripe.errors.StripeRateLimitError) {
      return make("stripe_rate_limited", 429, stripeLogFields(e, "StripeRateLimitError"));
    }
    if (e instanceof Stripe.errors.StripeConnectionError) {
      return make("stripe_unavailable", 503, stripeLogFields(e, "StripeConnectionError"));
    }
    if (e instanceof Stripe.errors.StripeAPIError) {
      return make("stripe_unavailable", 503, stripeLogFields(e, "StripeAPIError"));
    }
    if (e instanceof Stripe.errors.StripeInvalidRequestError) {
      const log = stripeLogFields(e, "StripeInvalidRequestError");
      if (isConnectNotEnabledMessage(e.message)) return make("connect_not_enabled", 502, log);
      return make("stripe_request_rejected", 400, log);
    }
    return make("unexpected", 500, stripeLogFields(e, "StripeError"));
  }

  return make("unexpected", 500, {
    name: e instanceof Error ? e.name : typeof e,
    message: e instanceof Error ? e.message : String(e),
  });
}

/** Thrown by the route when a Supabase write fails after a Stripe call succeeded. */
export class TeacherConnectSaveError extends Error {
  constructor(
    message: string,
    readonly details: Record<string, unknown>,
  ) {
    super(message);
    this.name = "TeacherConnectSaveError";
  }
}

export function classifyTeacherSaveError(e: TeacherConnectSaveError): ClassifiedConnectError {
  return make("teacher_save_failed", 500, { name: e.name, message: e.message, ...e.details });
}
