import { getSupabaseForRequest } from "@/lib/auth/supabaseRouteClient";
import { hasStudentOnboardingConsent, YO_PROGRESS_CONSENT_VERSION } from "@/lib/auth/studentOnboardingConsent";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { yoAccountRateLimit, yoIpRateLimit } from "@/lib/yopratiqo/routeRateLimits";
import { learnerScope, reviewRequest, validReviews } from "@/lib/yo/trips/reviewExchange";

export const runtime = "nodejs";

const reply = (status: number, result: object = { error: "Review calendar unavailable" }) =>
  Response.json(result, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" } });

export async function POST(req: Request): Promise<Response> {
  try {
    const ipLimit = await yoIpRateLimit(req, "progress-write");
    if (ipLimit) return ipLimit;
    const input = await reviewRequest(req);
    if (!input) return reply(400);
    const client = await getSupabaseForRequest(req);
    if (!client) return reply(503);
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) return reply(401);
    const until = (user as { banned_until?: string }).banned_until;
    if (user.is_anonymous || (until && Date.parse(until) > Date.now())) return reply(403);
    const limit = await yoAccountRateLimit(req, "progress-write", user.id);
    if (limit) return limit;
    const scope = learnerScope(user.id);
    if (input.scope !== undefined && input.scope !== scope) return reply(409);
    const admin = getSupabaseAdmin();
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("id, student_onboarding_consent_completed_at, student_onboarding_consent_version").eq("id", user.id).eq("is_active", true)
      .is("deactivated_at", null).is("deleted_at", null)
      .is("anonymized_at", null).is("deletion_requested_at", null).maybeSingle();
    if (profileError) return reply(503);
    if (!profile) return reply(403);
    const { destination, changes } = input;
    // Direct entry into a static course must respect the same learning-data
    // choice as /yo/mon-parcours. No exchange, even read-only, before consent.
    if (!hasStudentOnboardingConsent(profile)) {
      const { data: receipts, error: receiptError } = await client.from("student_onboarding_consents")
        .select("id").eq("user_id", user.id).eq("consent_version", YO_PROGRESS_CONSENT_VERSION)
        .eq("accepted_terms", true).eq("accepted_privacy", true).eq("accepted_learning_data", true).limit(1);
      if (receiptError) return reply(503);
      if (!receipts?.length) return reply(428, { scope, destination, cards: [], consentRequired: true });
    }
    const { data: cards, error } = await admin.rpc("yo_journey_reviews_exchange", {
      p_user_id: user.id, p_destination: destination, p_changes: changes,
    });
    if (error || !validReviews(cards, 1)) return reply(503);
    return reply(200, { destination, scope, cards });
  } catch {
    return reply(503);
  }
}
