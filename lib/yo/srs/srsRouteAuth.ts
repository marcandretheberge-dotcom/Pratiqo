/**
 * Bearer-token authentication for the /api/yo/srs routes.
 *
 * The exact pattern of app/api/yo/progress/route.ts: the caller presents a
 * Supabase access token in `Authorization: Bearer`, the token must resolve
 * to an authenticated user, and `user_id` always comes from that session —
 * never from the request body.
 */

import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

function getUserClient(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type SrsAuthResult =
  | { ok: true; user: { id: string }; admin: ReturnType<typeof getSupabaseAdmin>; timezone: string }
  | { ok: false; status: number; error: string };

export async function authenticateSrsRequest(req: Request): Promise<SrsAuthResult> {
  if (process.env.YO_SRS_SERVER_ENABLED !== "true") {
    return { ok: false, status: 404, error: "Not found" };
  }
  return authenticateYoLearner(req);
}

/**
 * The learner check shared by the YoPratiqo account routes (review, travel):
 * a valid, non-anonymous, active account. Each route applies its own feature flag first.
 */
export async function authenticateYoLearner(req: Request): Promise<SrsAuthResult> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(\S+)$/i.exec(authHeader)?.[1];
  if (!token || token.length > 8192) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  const userClient = getUserClient(token);
  if (!userClient) {
    return { ok: false, status: 500, error: "Server misconfigured" };
  }
  const {
    data: { user },
    error: authErr,
  } = await userClient.auth.getUser();
  if (authErr || !user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  const bannedUntil = (user as { banned_until?: string }).banned_until;
  if (user.is_anonymous || (bannedUntil && Date.parse(bannedUntil) > Date.now())) {
    return { ok: false, status: 403, error: "Account unavailable" };
  }
  try {
    const admin = getSupabaseAdmin();
    const { data: profile, error } = await admin.from("profiles")
      .select("timezone").eq("id", user.id).eq("is_active", true)
      .is("deactivated_at", null).is("deleted_at", null)
      .is("anonymized_at", null).is("deletion_requested_at", null).maybeSingle();
    if (error) return { ok: false, status: 503, error: "Account lookup unavailable" };
    if (!profile) return { ok: false, status: 403, error: "Account unavailable" };
    return { ok: true, user: { id: user.id }, admin, timezone: profile.timezone ?? "America/Toronto" };
  } catch {
    return { ok: false, status: 503, error: "Account lookup unavailable" };
  }
}
