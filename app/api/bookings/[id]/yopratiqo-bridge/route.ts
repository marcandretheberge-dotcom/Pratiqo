import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  BOOKING_BRIDGE_SUMMARY_VERSION,
  buildSafeBookingSummary,
  parseClientConsentPayload,
  type BookingBridgeSummaryJson,
} from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import { bookingBridgeLanguage } from "@/lib/yopratiqo/bookingBridgeLanguage";
import { isNothing, offeredPhrases, practiceToShare, type SharedPractice } from "@/lib/yopratiqo/practiceChoices";
import { loadBookingProgressSummary } from "@/lib/yopratiqo/bookingBridgeProgress";
import { getYoLocale } from "@/lib/yo/localize";
import { teacherBookingTimeZone, zonedWallTimeToUtc } from "@/lib/timezones";
import { yoAccountRateLimit, yoIpRateLimit, type YoRateLimitRoute } from "@/lib/yopratiqo/routeRateLimits";

export const runtime = "nodejs";

type RouteParams = { params: Promise<{ id: string }> };
type BridgeBooking = {
  id: string; student_id: string; teacher_id: string; status: string;
  slot_date: string | null; time_slot: string | null; date: string | null; time: string | null;
  teacher_offer_id: string | null; teacher_offer_discipline_id_snapshot: string | null;
  teacher_offer_specialite_snapshot: string | null; learner_profile_id: string | null;
  teachers: { discipline: string | null; timezone: string | null; teacher_disciplines: { discipline_id: string; specialite: string | null }[] } | null;
  learner_profiles: { owner_user_id: string; relationship: string; context_type: string | null; target_language: string | null } | null;
};

async function ownedBooking(req: Request, { params }: RouteParams, route: YoRateLimitRoute) {
  const ipLimited = await yoIpRateLimit(req, route);
  if (ipLimited) return ipLimited;
  const { id: bookingId } = await params;
  if (!bookingId || typeof bookingId !== "string") {
    return NextResponse.json({ error: "Invalid booking id" }, { status: 400 });
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const supabaseUser = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authErr,
  } = await supabaseUser.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const accountLimited = await yoAccountRateLimit(req, route, user.id);
  if (accountLimited) return accountLimited;

  const admin = getSupabaseAdmin();
  const { data: booking, error: bookingErr } = await admin
    .from("bookings")
    .select("id, student_id, teacher_id, status, slot_date, time_slot, date, time, teacher_offer_id, teacher_offer_discipline_id_snapshot, teacher_offer_specialite_snapshot, learner_profile_id, teachers!teacher_id(discipline,timezone,teacher_disciplines(discipline_id,specialite)), learner_profiles!learner_profile_id(owner_user_id,relationship,context_type,target_language)")
    .eq("id", bookingId)
    .maybeSingle<BridgeBooking>();

  if (bookingErr) {
    return NextResponse.json({ error: "Booking lookup failed" }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (booking.student_id !== user.id) {
    // Teachers (or other users) cannot consent on behalf of a student.
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const learner = booking.learner_profiles;
  const offer = booking.teacher_offer_id || booking.teacher_offer_discipline_id_snapshot
    ? { discipline: booking.teacher_offer_discipline_id_snapshot, specialty: booking.teacher_offer_specialite_snapshot }
    : null;
  const language = booking.learner_profile_id && learner?.owner_user_id !== user.id ? null
    : bookingBridgeLanguage(offer, learner, booking.teachers?.discipline, booking.teachers?.teacher_disciplines.map(row => ({ discipline: row.discipline_id, specialty: row.specialite })));
  const starts = zonedWallTimeToUtc({
    dateIso: booking.slot_date || booking.date || "", slot: booking.time_slot || booking.time || "",
    timeZone: teacherBookingTimeZone(booking.teachers?.timezone),
  });
  const upcoming = ["confirmed", "pending_payment"].includes(booking.status) && starts !== null && starts.getTime() > Date.now();
  return { admin, booking, user, language, upcoming };
}

/** What a teacher reads in a saved summary. One agreed to before learners could choose has lessons only. */
const practiceIn = (summary: BookingBridgeSummaryJson): SharedPractice =>
  ({ goals: summary.goals ?? [], phrases: summary.phrases ?? [], modules: summary.completedModules });

/** The learner checks what is really shared, and what they can choose from. */
export async function GET(req: Request, ctx: RouteParams): Promise<Response> {
  const context = await ownedBooking(req, ctx, "bridge-read");
  if (context instanceof Response) return context;
  const { admin, booking, user, language, upcoming } = context;
  const locale = getYoLocale(new URL(req.url).searchParams.get("locale"));
  const { data: consent, error } = await admin.from("booking_yopratiqo_learning_summaries")
    .select("teacher_id,consent_granted,shared_language,summary_version,summary,updated_at").eq("booking_id", booking.id)
    .eq("student_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Consent lookup failed" }, { status: 503 });
  try {
    const active = ["confirmed", "pending_payment"].includes(booking.status);
    const shared = active && consent?.teacher_id === booking.teacher_id && consent.consent_granted === true && consent.shared_language != null
      && consent.summary_version === BOOKING_BRIDGE_SUMMARY_VERSION && consent.summary?.discipline === consent.shared_language;
    const current = upcoming && language ? await loadBookingProgressSummary(admin, user.id, language, locale) : null;
    return NextResponse.json({
      language: shared ? consent.shared_language : language,
      shared: shared ? practiceIn(consent.summary) : null,
      offer: current?.offer ?? null,
      // The teacher reads it only from then on.
      confirmed: booking.status === "confirmed",
      consentGranted: consent?.consent_granted === true, consentRevision: consent?.updated_at ?? null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Progress lookup failed" }, { status: 503 });
  }
}

export async function POST(req: Request, ctx: RouteParams): Promise<Response> {
  const body = await req.json().catch(() => null);
  const parsed = parseClientConsentPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason }, { status: 400 });
  const context = await ownedBooking(req, ctx, "bridge-write");
  if (context instanceof Response) return context;
  const { admin, booking, user, language, upcoming } = context;
  let summary: BookingBridgeSummaryJson | null = null;
  if (parsed.value.consentGranted) {
    const { choice } = parsed.value;
    // A plain yes, as older pages send, agrees to nothing in particular.
    if (isNothing(choice)) return NextResponse.json({ error: "Choose what to share" }, { status: 400 });
    if (!upcoming || !language || body.language !== language) {
      return NextResponse.json({ error: "Booking language or eligibility changed" }, { status: 409 });
    }
    try {
      // In the words the learner read: the revision below only matches those.
      const current = await loadBookingProgressSummary(admin, user.id, language, getYoLocale(body.locale));
      // Only what was on the learner's screen: this version of the list, and expressions from it.
      // Anything else is refused, never quietly dropped.
      const offered = offeredPhrases(current?.offer.choices ?? []);
      if (current && body.revision === current.offer.revision && choice.phrases.every(phrase => offered.has(phrase))) {
        const { modules, ...chosen } = practiceToShare(choice, current.offer);
        summary = buildSafeBookingSummary({ ...current.summary, ...chosen, completedModules: modules });
      }
    } catch {
      return NextResponse.json({ error: "Progress lookup failed" }, { status: 503 });
    }
    if (!summary) {
      return NextResponse.json({ error: "Review the current list" }, { status: 409 });
    }
  }
  const summaryVersion = summary ? BOOKING_BRIDGE_SUMMARY_VERSION : null;
  const consentGrantedAt = summary ? new Date().toISOString() : null;
  const record = {
    booking_id: booking.id, student_id: user.id, teacher_id: booking.teacher_id,
    consent_granted: parsed.value.consentGranted, consent_granted_at: consentGrantedAt,
    shared_language: summary ? language : null, summary_version: summaryVersion,
    summary,
  };
  const records = admin.from("booking_yopratiqo_learning_summaries");
  // Withdrawal always wins against grants based on an older preview.
  const save = !parsed.value.consentGranted
    ? records.upsert(record, { onConflict: "booking_id" })
    : typeof body.consentRevision === "string"
      ? records.update(record).eq("booking_id", booking.id).eq("student_id", user.id).eq("updated_at", body.consentRevision)
      : records.insert(record);
  const { data: saved, error } = await save.select("booking_id,summary").maybeSingle<{ summary: BookingBridgeSummaryJson | null }>();
  if (error?.code === "23505" || (!error && !saved)) {
    return NextResponse.json({ error: "Refresh the booking before sharing" }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Failed to persist consent" }, { status: 503 });

  return NextResponse.json({
    booking_id: booking.id,
    consent_granted: parsed.value.consentGranted,
    summary_present: summary != null,
    summary_version: summaryVersion,
    // Read back from what was saved, so the page never announces a sharing that did not happen.
    shared: parsed.value.consentGranted && saved?.summary ? practiceIn(saved.summary) : null,
  });
}
