import { handleConnectNotification } from "@/lib/payments/connectNotifications";
import { stripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_V2_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key || secret === process.env.STRIPE_WEBHOOK_SECRET) {
    return Response.json({ error: "Connect webhook unavailable." }, { status: 503 });
  }

  return handleConnectNotification(request, {
    stripe,
    secret,
    live: process.env.VERCEL_ENV === "production" || /^(sk|rk)_live_/.test(key),
    admin: getSupabaseAdmin,
  });
}
