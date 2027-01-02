/**
 * Turns a paid `pending_payment` booking into a `confirmed` one, exactly once.
 *
 * Stripe announces one lesson payment with two events
 * (`payment_intent.succeeded` and `checkout.session.completed`) that can arrive
 * in the same instant, and the checkout success page can confirm the booking
 * too. All of them may read `pending_payment` before any of them writes, so only
 * one update matches a row.
 *
 * Losing that race is normal. It must never be read as "this booking cannot be
 * paid": doing so refunded a real lesson that had just been confirmed by the
 * very same payment (2026-12-30).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type PaidBookingClaim =
  /** This call confirmed the booking. It owns the confirmation emails. */
  | { kind: "claimed" }
  /** The same payment already confirmed the booking. Nothing to refund. */
  | { kind: "already_confirmed" }
  /**
   * The same payment confirmed the booking earlier and the booking has moved on
   * (e.g. cancelled). The cancellation flow owns the money from there.
   */
  | { kind: "already_settled"; bookingStatus: string }
  /** The booking really cannot take this payment. The money must go back. */
  | { kind: "refund_required"; bookingStatus: string | null }
  /** The database rejected the confirmation. */
  | { kind: "claim_failed"; message: string };

const CONFIRMED_STATUSES = new Set(["confirmed", "completed"]);

export async function claimPaidBooking(
  admin: SupabaseClient,
  input: { bookingId: string; paymentIntentId: string },
): Promise<PaidBookingClaim> {
  const { data: claimedRows, error: claimErr } = await admin
    .from("bookings")
    .update({ status: "confirmed", stripe_payment_intent_id: input.paymentIntentId })
    .eq("id", input.bookingId)
    .eq("status", "pending_payment")
    .select("id");

  if (claimErr) return { kind: "claim_failed", message: claimErr.message };
  if (claimedRows?.length) return { kind: "claimed" };

  // No row matched: find out why before anyone touches the money.
  const { data, error: readErr } = await admin
    .from("bookings")
    .select("status, stripe_payment_intent_id")
    .eq("id", input.bookingId)
    .maybeSingle();

  // Without an answer, refunding is a guess. Throwing makes the webhook return
  // a 500, and Stripe delivers the event again later.
  if (readErr) {
    throw new Error(`Could not re-read booking ${input.bookingId} after payment: ${readErr.message}`);
  }

  const current = data as { status?: string | null; stripe_payment_intent_id?: string | null } | null;
  const bookingStatus = current?.status ?? null;

  // `stripe_payment_intent_id` is only written when a payment confirms the
  // booking, so a match proves this payment was already accepted.
  if (bookingStatus && current?.stripe_payment_intent_id === input.paymentIntentId) {
    return CONFIRMED_STATUSES.has(bookingStatus)
      ? { kind: "already_confirmed" }
      : { kind: "already_settled", bookingStatus };
  }

  return { kind: "refund_required", bookingStatus };
}
