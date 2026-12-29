import { verifyCronSecret } from "@/lib/cron/auth";
import { checkConnectStatuses } from "@/lib/payments/connectStatusCheck";
import { stripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const maxDuration = 60;

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Compares each teacher's saved Stripe status with Stripe.
 * `?mode=apply` saves the differences; anything else only counts them.
 */
export async function POST(request: Request) {
  if (!verifyCronSecret(request)) return reply({ ok: false, code: "unauthorized" }, 401);

  const mode = new URL(request.url).searchParams.get("mode") ?? "report";
  if (mode !== "report" && mode !== "apply") return reply({ ok: false, code: "unknown_mode" }, 400);

  // A test key would make every real account look missing.
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!key || (process.env.VERCEL_ENV === "production" && !/^(sk|rk)_live_/.test(key))) {
    console.error("[cron/stripe-connect-status] unavailable: Stripe key missing or not live");
    return reply({ ok: false, code: "stripe_unavailable" }, 503);
  }

  try {
    const summary = await checkConnectStatuses({ admin: getSupabaseAdmin(), stripe }, mode);
    // Totals only, and only in the site's private logs: no name, account or address.
    console.info("[cron/stripe-connect-status]", JSON.stringify(summary));
    const nothingWorked = summary.checked + summary.refreshedElsewhere === 0
      && summary.unreachable + summary.failed > 0;
    return reply({ ok: !nothingWorked, ...summary }, nothingWorked ? 502 : 200);
  } catch (error) {
    console.error("[cron/stripe-connect-status]", error instanceof Error ? error.message : "failed");
    return reply({ ok: false, code: "check_failed" }, 503);
  }
}
