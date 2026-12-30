import { learningLanguageId } from "@/lib/yo/config/languages";
import { getYoLocale } from "@/lib/yo/localize";
import type { PracticeOffer } from "@/lib/yopratiqo/practiceChoices";
import { loadBookingProgressSummary, loadOwnerProgressSnapshots, modulePreviewRevision, resolveSnapshotModuleTitle } from "@/lib/yopratiqo/bookingBridgeProgress";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  buildSnapshotInsert,
  parseProgressSnapshotPayload,
} from "@/lib/yopratiqo/progressSnapshotPersistence";
import { yoAccountRateLimit, yoIpRateLimit, type YoRateLimitRoute } from "@/lib/yopratiqo/routeRateLimits";

export const runtime = "nodejs";

/**
 * /api/yo/progress
 *
 * Per-user YoPratiqo module progress persistence.
 *
 *   • POST → upsert a snapshot for the authenticated user on
 *     (user_id, course_id, module_id). The user_id is taken from
 *     `auth.getUser()`; any client-provided user_id is silently dropped.
 *   • GET  → return ONLY the authenticated user's own snapshots.
 *
 * Authorization model
 * -------------------
 *   • Caller MUST present a Supabase access token in `Authorization: Bearer`.
 *   • The token must resolve to an authenticated user.
 *   • Teachers cannot read this route in any mode — the GET handler only
 *     returns rows whose user_id matches the authenticated session.
 *
 * Privacy model
 * -------------
 *   • Request body is parsed by `parseProgressSnapshotPayload`, which
 *     rejects every forbidden raw-quiz key (rawQuiz, quizAnswers,
 *     selectedOption, correctOptionId, answerLog, keystrokeHistory, …
 *     enforced by FORBIDDEN_TEACHER_BRIDGE_FIELDS) and silently strips
 *     every unknown top-level key, INCLUDING any client-provided
 *     `user_id`. The route then sets `user_id` from the authenticated
 *     session.
 *   • The progress table itself has no `summary jsonb` and no free-form
 *     metadata column (see migration 078), so smuggling is impossible
 *     even if a future caller bypasses this route.
 *
 * What this route does NOT do
 * ---------------------------
 *   • It does not create a checkout session, refund, or any payment object.
 *   • It does not touch tax logic, commission logic, or Membre Pro state.
 *   • It does not enable any paid YoPratiqo checkout — progress is free.
 *   • It does not share progress with teachers. The booking-time bridge
 *     route (/api/bookings/[id]/yopratiqo-bridge) is the only consent-gated
 *     path that turns a snapshot into a teacher-visible summary.
 */

function getUserClient(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function authenticate(req: Request, route: YoRateLimitRoute) {
  const ipLimited = await yoIpRateLimit(req, route);
  if (ipLimited) return { ok: false as const, response: ipLimited };
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }
  const userClient = getUserClient(token);
  if (!userClient) {
    return { ok: false as const, status: 500, error: "Server misconfigured" };
  }
  const {
    data: { user },
    error: authErr,
  } = await userClient.auth.getUser();
  if (authErr || !user) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }
  const accountLimited = await yoAccountRateLimit(req, route, user.id);
  if (accountLimited) return { ok: false as const, response: accountLimited };
  return { ok: true as const, user };
}

type AuthFailure = { ok: false; response: Response } | { ok: false; status: number; error: string };

function authFailureResponse(failure: AuthFailure): Response {
  if ("response" in failure) return failure.response;
  return NextResponse.json({ error: failure.error }, { status: failure.status });
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req, "progress-write");
  if (!auth.ok) return authFailureResponse(auth);

  // Parse + sanitize the client payload BEFORE doing any DB work. Note
  // that `user_id` is NOT in the allow-list, so it cannot reach the DB
  // from client input.
  const body = await req.json().catch(() => ({}));
  const parsed = parseProgressSnapshotPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.reason }, { status: 400 });
  }

  // Resolve the exact current or supported legacy catalog pair before any write.
  // An unavailable catalog is a retryable server failure, not a bad client ID.
  let title: string | null;
  try {
    title = await resolveSnapshotModuleTitle(parsed.value.courseId, parsed.value.moduleId, parsed.value.moduleTitle);
  } catch {
    return NextResponse.json({ error: "Progress catalog unavailable" }, { status: 503 });
  }
  if (title === null) {
    return NextResponse.json({ error: "Unknown course or module" }, { status: 400 });
  }
  parsed.value.moduleTitle = title;

  // user_id comes from auth.getUser() — never from the client body.
  const row = buildSnapshotInsert(parsed.value, auth.user.id);

  const admin = getSupabaseAdmin();
  const { data, error: upsertErr } = await admin
    .from("yopratiqo_progress_snapshots")
    .upsert(row, { onConflict: "user_id,course_id,module_id" })
    .select("id, course_id, module_id, progress_state, last_activity_at, summary_version")
    .maybeSingle();

  if (upsertErr) {
    return NextResponse.json(
      { error: "Failed to persist progress" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    saved: true,
    snapshot: data ?? null,
  });
}

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req, "progress-read");
  if (!auth.ok) return authFailureResponse(auth);

  const admin = getSupabaseAdmin();
  const requestedLanguage = new URL(req.url).searchParams.get("bridgeLanguage");
  if (requestedLanguage !== null) {
    const language = learningLanguageId(requestedLanguage);
    const locale = getYoLocale(new URL(req.url).searchParams.get("locale"));
    if (!language) return NextResponse.json({ error: "Unknown course language" }, { status: 400 });
    try {
      const current = await loadBookingProgressSummary(admin, auth.user.id, language, locale);
      const offer: PracticeOffer = current?.offer ?? { modules: [], choices: [], revision: modulePreviewRevision(language, []) };
      return NextResponse.json(offer, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return NextResponse.json({ error: "Progress lookup failed" }, { status: 503 });
    }
  }
  try {
    const snapshots = await loadOwnerProgressSnapshots(admin, auth.user.id);
    return NextResponse.json({ snapshots }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Failed to load progress" }, { status: 503 });
  }
}
