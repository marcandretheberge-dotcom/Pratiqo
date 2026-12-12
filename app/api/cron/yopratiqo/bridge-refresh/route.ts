import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/cron/auth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { refreshUpcomingBookingSummaries } from "@/lib/yopratiqo/bookingBridgeRefresh";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Refresh consented YoPratiqo booking summaries about 24 hours before each
 * lesson (roadmap item 12). Scheduled hourly by
 * .github/workflows/yopratiqo-bridge-refresh.yml; the logs carry counts only.
 */
async function runCron(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  const summary = await refreshUpcomingBookingSummaries(getSupabaseAdmin());
  console.info("[cron/yopratiqo/bridge-refresh]", summary);
  return NextResponse.json({ ok: true, ...summary });
}

/** Scheduler GET requests and secured manual reruns share one path. */
export async function GET(request: Request) {
  try {
    return await runCron(request);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cron failed";
    console.error("[cron/yopratiqo/bridge-refresh]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
