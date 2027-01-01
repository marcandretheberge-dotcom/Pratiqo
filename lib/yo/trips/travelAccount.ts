import { getSupabaseForRequest } from "@/lib/auth/supabaseRouteClient";
import { hasStudentOnboardingConsent, YO_PROGRESS_CONSENT_VERSION } from "@/lib/auth/studentOnboardingConsent";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { yoAccountRateLimit } from "@/lib/yopratiqo/routeRateLimits";
import { learnerScope } from "@/lib/yo/trips/reviewExchange";

export function travelReply(status: number, result: object = { error: "Travel data unavailable" }) {
  return Response.json(result, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" } });
}

// Review calendars and shared lessons must have identical account, profile
// and learning-consent gates. Only the server establishes the database owner.
export async function travelAccount(req: Request, expected: string | undefined, mode: "progress-read" | "progress-write") {
  const client = await getSupabaseForRequest(req);
  if (!client) return travelReply(503);
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return travelReply(401);
  const until = (user as { banned_until?: string }).banned_until;
  if (user.is_anonymous || (until && Date.parse(until) > Date.now())) return travelReply(403);
  const limit = await yoAccountRateLimit(req, mode, user.id);
  if (limit) return limit;
  const scope = learnerScope(user.id);
  if (expected !== undefined && expected !== scope) return travelReply(409);
  const admin = getSupabaseAdmin();
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("id, student_onboarding_consent_completed_at, student_onboarding_consent_version").eq("id", user.id).eq("is_active", true)
    .is("deactivated_at", null).is("deleted_at", null)
    .is("anonymized_at", null).is("deletion_requested_at", null).maybeSingle();
  if (profileError) return travelReply(503);
  if (!profile) return travelReply(403);
  // Direct entry into a static course must respect the same learning-data
  // choice as /yo/mon-parcours. No exchange, even read-only, before consent.
  if (!hasStudentOnboardingConsent(profile)) {
    const { data: receipts, error: receiptError } = await client.from("student_onboarding_consents")
      .select("id").eq("user_id", user.id).eq("consent_version", YO_PROGRESS_CONSENT_VERSION)
      .eq("accepted_terms", true).eq("accepted_privacy", true).eq("accepted_learning_data", true).limit(1);
    if (receiptError) return travelReply(503);
    if (!receipts?.length) return { consentRequired: true, scope } as const;
  }
  return { consentRequired: false, scope, admin, id: user.id } as const;
}
