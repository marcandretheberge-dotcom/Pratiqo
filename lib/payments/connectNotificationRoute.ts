import { handleConnectNotification } from "@/lib/payments/connectNotifications";
import { stripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Stripe "thin" event destinations (Accounts v2, e.g. the requirements
 * notification that tells us a teacher finished Connect onboarding) send a
 * `v2.core.event` notification instead of a classic webhook payload.
 * `stripe.webhooks.constructEvent` rejects those, so they must go through
 * `parseEventNotification` with the destination's own signing secret.
 */
export function isEventNotificationPayload(body: string): boolean {
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === "object" && parsed !== null
      && (parsed as { object?: unknown }).object === "v2.core.event";
  } catch {
    return false;
  }
}

export async function receiveConnectNotification(request: Request): Promise<Response> {
  const secret = process.env.STRIPE_V2_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key || secret === process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("[stripe/webhook-v2] unavailable: STRIPE_V2_WEBHOOK_SECRET missing or reused", {
      hasSecret: Boolean(secret),
      hasKey: Boolean(key),
    });
    return Response.json({ error: "Connect webhook unavailable." }, { status: 503 });
  }

  return handleConnectNotification(request, {
    stripe,
    secret,
    live: process.env.VERCEL_ENV === "production" || /^(sk|rk)_live_/.test(key),
    admin: getSupabaseAdmin,
  });
}
