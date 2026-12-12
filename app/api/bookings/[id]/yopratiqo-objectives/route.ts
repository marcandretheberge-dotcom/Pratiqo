import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { BRIDGE_BOOKING_SELECT, bridgeBookingEndsAt, bridgeBookingLanguage, type BridgeBooking } from "@/lib/yopratiqo/bookingBridgeContext";
import { listBookedObjectives, resolveBookedObjective, type BookedObjective } from "@/lib/yopratiqo/bookingBridgeProgress";
import { authenticateYoRoute } from "@/lib/yopratiqo/yoRouteAuth";
import type { YoRateLimitRoute } from "@/lib/yopratiqo/routeRateLimits";
import { nextReviewDueAt, parseTutorTagPayload, tutorTagEligibility } from "@/lib/yopratiqo/tutorReviewHandoff";

export const runtime = "nodejs";

type RouteParams = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Roadmap item 12: the booked tutor tags objectives practiced in a completed
 * lesson. Only identifiers are accepted; the server resolves each one against
 * the booked language's authored catalog and schedules the learner's review.
 */
async function tutorBooking(req: Request, { params }: RouteParams, route: YoRateLimitRoute) {
  const auth = await authenticateYoRoute(req, route);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!id || !UUID.test(id)) return NextResponse.json({ error: "Invalid booking id" }, { status: 400 });
  const admin = getSupabaseAdmin();
  const { data: booking, error } = await admin.from("bookings").select(BRIDGE_BOOKING_SELECT).eq("id", id).maybeSingle<BridgeBooking>();
  if (error) return NextResponse.json({ error: "Booking lookup failed" }, { status: 503 });
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  const now = new Date();
  const lessonEndedAt = bridgeBookingEndsAt(booking);
  const eligibility = tutorTagEligibility({
    bookingStatus: booking.status, bookingTeacherUserId: booking.teachers?.user_id, callerUserId: auth.user.id, lessonEndedAt, now,
  });
  if (!eligibility.ok && eligibility.status === 403) return NextResponse.json({ error: eligibility.error }, { status: 403 });
  const language = bridgeBookingLanguage(booking);
  return { admin, booking, language, lessonEndedAt, now, eligibility };
}

async function taggedFor(admin: ReturnType<typeof getSupabaseAdmin>, bookingId: string) {
  const { data, error } = await admin.from("yopratiqo_tutor_review_handoffs")
    .select("course_id,module_id,objective_title,review_due_at").eq("booking_id", bookingId).order("created_at");
  if (error) throw new Error("Tag lookup failed");
  return (data ?? []).map(row => ({ courseId: row.course_id, moduleId: row.module_id, title: row.objective_title, reviewDueAt: row.review_due_at }));
}

export async function GET(req: Request, ctx: RouteParams): Promise<Response> {
  const context = await tutorBooking(req, ctx, "tutor-tags-read");
  if (context instanceof Response) return context;
  const { admin, booking, language, eligibility } = context;
  if (!eligibility.ok) return NextResponse.json({ canTag: false, reason: eligibility.error, objectives: [], tagged: [] }, { headers: NO_STORE });
  if (!language) return NextResponse.json({ canTag: false, reason: "This lesson is not linked to one YoPratiqo language", objectives: [], tagged: [] }, { headers: NO_STORE });
  try {
    const [objectives, tagged] = await Promise.all([listBookedObjectives(language), taggedFor(admin, booking.id)]);
    return NextResponse.json({ canTag: true, language, objectives, tagged }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Objectives unavailable" }, { status: 503 });
  }
}

export async function POST(req: Request, ctx: RouteParams): Promise<Response> {
  const body = await req.json().catch(() => null);
  const parsed = parseTutorTagPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason }, { status: 400 });
  const context = await tutorBooking(req, ctx, "tutor-tags-write");
  if (context instanceof Response) return context;
  const { admin, booking, language, lessonEndedAt, now, eligibility } = context;
  if (!eligibility.ok) return NextResponse.json({ error: eligibility.error }, { status: eligibility.status });
  if (!language || !lessonEndedAt) {
    return NextResponse.json({ error: "This lesson is not linked to one YoPratiqo language" }, { status: 409 });
  }
  const resolved: BookedObjective[] = [];
  for (const ref of parsed.value) {
    const objective = await resolveBookedObjective(language, ref.courseId, ref.moduleId);
    // Every objective must come from the booked course catalog; one bad entry rejects the request.
    if (!objective) return NextResponse.json({ error: "Choose objectives from the booked course" }, { status: 400 });
    resolved.push(objective);
  }
  const reviewDueAt = nextReviewDueAt(lessonEndedAt, now).toISOString();
  const rows = resolved.map(objective => ({
    booking_id: booking.id, student_id: booking.student_id, teacher_id: booking.teacher_id, language,
    course_id: objective.courseId, module_id: objective.moduleId, objective_title: objective.title,
    lesson_ended_at: lessonEndedAt.toISOString(), review_due_at: reviewDueAt,
  }));
  // Re-tagging the same objective for the same lesson keeps the first schedule.
  const { error } = await admin.from("yopratiqo_tutor_review_handoffs")
    .upsert(rows, { onConflict: "booking_id,course_id,module_id", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "Failed to save the practiced objectives" }, { status: 503 });
  try {
    return NextResponse.json({ ok: true, language, tagged: await taggedFor(admin, booking.id) }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ ok: true, language, tagged: null }, { headers: NO_STORE });
  }
}
