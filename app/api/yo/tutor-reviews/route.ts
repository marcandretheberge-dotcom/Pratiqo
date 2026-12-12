import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { authenticateYoRoute } from "@/lib/yopratiqo/yoRouteAuth";

export const runtime = "nodejs";

/**
 * GET /api/yo/tutor-reviews?language=<lang>
 *
 * The signed-in learner's review entries handed off by their tutors for one
 * language (roadmap item 12), soonest first. `due` holds the entries whose
 * scheduled review has arrived; `upcoming` the rest. Reads are pinned to the
 * session user; the table has no client write path.
 */
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticateYoRoute(req, "tutor-reviews-read");
  if (auth instanceof Response) return auth;
  const language = learningLanguageId(new URL(req.url).searchParams.get("language") ?? "");
  if (!language) return NextResponse.json({ error: "Choose a supported language" }, { status: 400 });
  const { data, error } = await getSupabaseAdmin().from("yopratiqo_tutor_review_handoffs")
    .select("id,booking_id,student_id,language,course_id,module_id,objective_title,review_due_at")
    .eq("student_id", auth.user.id).eq("language", language)
    .order("review_due_at", { ascending: true }).limit(50);
  if (error) return NextResponse.json({ error: "Review queue unavailable" }, { status: 503 });
  const now = Date.now();
  const entries = (data ?? []).filter(row => row.student_id === auth.user.id && row.language === language).map(row => ({
    id: row.id, bookingId: row.booking_id, courseId: row.course_id, moduleId: row.module_id,
    title: row.objective_title, dueAt: row.review_due_at, source: "tutor" as const,
  }));
  return NextResponse.json({
    language,
    due: entries.filter(entry => Date.parse(entry.dueAt) <= now),
    upcoming: entries.filter(entry => Date.parse(entry.dueAt) > now),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
