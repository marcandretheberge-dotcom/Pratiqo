import Link from "next/link";
import type Stripe from "stripe";
import {
  CheckCircle2,
  Calendar,
  Download,
  LayoutDashboard,
  User,
  Clock,
  MapPin,
  AlertCircle,
  MessageSquare,
  ReceiptText,
  Video,
} from "lucide-react";
import { stripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  sendBookingConfirmedStudent,
  sendBookingConfirmedTeacher,
} from "@/lib/email";
import { resolveEmailLocaleForUser } from "@/lib/email/locale";
import { formatEmailLessonScheduleLabels } from "@/lib/email/formatSchedule";
import { formatEmailTeachingLocation } from "@/lib/email/messages/booking";
import { SuccessCleaner } from "./SuccessCleaner";
import { BookingSummarySharing } from "@/components/yo/BookingSummarySharing";
import { formatPublicTeacherDisplayName } from "@/lib/identity/displayName";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { localeToBcp47 } from "@/lib/i18n/types";
import { getPlatformFeeRate } from "@/lib/payments/amounts";
import { loadActiveFounderPromo, rowToSnapshot } from "@/lib/admin/founderPromo";
import {
  chargeIdFromPaymentIntent,
  retrievePaymentIntentChargeId,
  upsertPaidBookingPayment,
} from "@/lib/payments/ledger";
import { issueLessonPaymentReceipt } from "@/lib/payments/receipts";
import { maybeCreatePackageEntitlementAfterPaidBooking } from "@/lib/offers/packageEntitlements";
import { shouldDeferLessonPaymentFinalization } from "@/lib/payments/tax";
import {
  bookingWallTimeRangeToUtc,
  formatBookingTimeForBothZones,
} from "@/lib/timezones";
import { formatCurrencyAmount } from "@/lib/formatters";

export const dynamic = "force-dynamic";

// ─── Types ───────────────────────────────────────────────────────────────────

type VerifyResult =
  | { ok: true; booking: BookingDetails }
  | { ok: false; reason: "no_session_id" | "payment_not_paid" | "booking_not_found" | "stripe_error" };

interface BookingDetails {
  teacherName: string;
  studentName: string;
  discipline: string;
  date: string;
  time: string;
  durationMinutes: number;
  /** Display — translate with bookingOnline | bookingHome | bookingStudio */
  locationKind: "online" | "domicile" | "person";
  amountLabel: string;
  bookingId: string;
  status: string;
  alreadyConfirmed: boolean;
  studentHasProfileName: boolean;
  learnerName: string | null;
  startIso: string | null;
  endIso: string | null;
  studentTimeZone: string | null;
  teacherTimeZone: string | null;
  meetingUrl: string | null;
  taxFinalizationPending: boolean;
}

function parseBookingStart(dateIso: string, slot: string): Date | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  const time = /^(\d{1,2})h(\d{2})$/.exec(slot);
  if (!date || !time) return null;
  return new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Number(time[1]), Number(time[2]));
}

function googleDateValue(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function buildGoogleCalendarUrl(booking: BookingDetails, locationLabel: string): string | null {
  const start = booking.startIso ? new Date(booking.startIso) : parseBookingStart(booking.date, booking.time);
  if (!start) return null;
  const end = booking.endIso
    ? new Date(booking.endIso)
    : new Date(start.getTime() + Math.max(30, booking.durationMinutes || 60) * 60_000);
  const title = `Pratiqo · ${booking.discipline} avec ${booking.teacherName}`;
  const details = `Cours confirmé avec ${booking.teacherName}. Consultez votre tableau de bord Pratiqo pour les détails à jour.`;
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", title);
  url.searchParams.set("dates", `${googleDateValue(start)}/${googleDateValue(end)}`);
  url.searchParams.set("details", details);
  url.searchParams.set("location", locationLabel);
  return url.toString();
}

function parseLocationKind(teaching_mode: unknown): BookingDetails["locationKind"] {
  const m = String(teaching_mode ?? "person");
  if (m === "online") return "online";
  if (m === "domicile") return "domicile";
  return "person";
}

// ─── Core verification + idempotent confirmation ──────────────────────────────

async function verifyAndConfirm(sessionId: string, locale: Locale): Promise<VerifyResult> {
  const dict = getDictionary(locale);
  const admin = getSupabaseAdmin();

  // 1. Retrieve Stripe session
  let session: Awaited<ReturnType<typeof stripe.checkout.sessions.retrieve>>;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items", "payment_intent"],
    });
  } catch (err) {
    console.error("[booking/success] Stripe retrieve failed:", sessionId, err);
    return { ok: false, reason: "stripe_error" };
  }

  // 2. Guard: payment must be complete
  if (session.payment_status !== "paid") {
    console.warn("[booking/success] payment_status is not paid:", session.payment_status);
    return { ok: false, reason: "payment_not_paid" };
  }

  const bookingId = session.metadata?.booking_id ?? session.client_reference_id ?? null;
  if (!bookingId) {
    console.error("[booking/success] No booking_id in session metadata:", sessionId);
    return { ok: false, reason: "booking_not_found" };
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : typeof session.payment_intent === "object" && session.payment_intent !== null
        ? (session.payment_intent as { id: string }).id
        : null;
  const paymentIntent =
    typeof session.payment_intent === "object" && session.payment_intent !== null
      ? (session.payment_intent as Stripe.PaymentIntent)
      : null;

  const bookingRes = await admin
    .from("bookings")
    .select(
      "id, teacher_id, student_id, status, date, time, slot_date, time_slot, price, duration_minutes, teaching_mode, credits_applied, learner_profile_id, meeting_url, teacher_offer_id, teacher_offer_title_snapshot, teacher_offer_type_snapshot, teacher_offer_format_snapshot, teacher_offer_price_cents_snapshot, teacher_offer_currency_snapshot, teacher_offer_duration_minutes_snapshot, teacher_offer_session_count_snapshot, teacher_offer_discipline_id_snapshot, teacher_offer_specialite_snapshot, teacher_offer_short_description_snapshot, teacher_offer_snapshot_version",
    )
    .eq("id", bookingId)
    .maybeSingle();

  const booking = bookingRes.data;
  if (!booking) {
    console.error("[booking/success] booking not found:", bookingId);
    return { ok: false, reason: "booking_not_found" };
  }

  // Fetch teacher + student profiles
  const [teacherData, studentData] = await Promise.all([
    admin.from("teachers").select("user_id, name, discipline, timezone").eq("id", booking.teacher_id).maybeSingle(),
    admin.from("profiles").select("name, email, plan, timezone").eq("id", booking.student_id).maybeSingle(),
  ]);

  const studentProfileName = studentData.data?.name as string | null | undefined;
  const teacherName =
    (teacherData.data?.name as string | null) ?? dict.bookingFallbackTeacherName ?? "Teacher";
  const teacherDiscipline =
    (teacherData.data?.discipline as string | null) ?? dict.bookingFallbackDiscipline ?? "Private lesson";
  const studentName = studentProfileName ?? dict.studentDefaultName;
  const studentEmail = (studentData.data as { email?: string | null } | null)?.email ?? null;

  const alreadyConfirmed = booking.status === "confirmed";

  const sessionMetadata = (session.metadata ?? {}) as Record<string, string>;
  const paymentMetadata = (paymentIntent?.metadata ?? sessionMetadata) as Record<string, string>;
  const deferPaymentFinalization = shouldDeferLessonPaymentFinalization(paymentMetadata);

  if (paymentIntentId && !deferPaymentFinalization) {
    const amountCents = session.amount_total ?? Number(paymentMetadata.amount_cents ?? 0);
    const taxTotalCents = Math.max(0, Number(paymentMetadata.tax_total_cents ?? 0));
    const subtotalFromMetadata = Number(paymentMetadata.subtotal_cents ?? NaN);
    const subtotalCents = Number.isFinite(subtotalFromMetadata)
      ? Math.max(0, Math.round(subtotalFromMetadata))
      : Math.max(0, amountCents - taxTotalCents);
    const platformFeeCents = Number(paymentMetadata.platform_fee_cents ?? 0);
    const teacherNetCents = Number(
      paymentMetadata.teacher_net_cents ?? Math.max(0, subtotalCents - platformFeeCents),
    );
    const stripeChargeId = (paymentIntent ? chargeIdFromPaymentIntent(paymentIntent) : null) ??
      (await retrievePaymentIntentChargeId(paymentIntentId).catch(() => null));

    await upsertPaidBookingPayment(admin, {
      bookingId,
      teacherId: booking.teacher_id as string,
      studentId: booking.student_id as string,
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      stripeChargeId,
      amountCents,
      subtotalCents,
      taxTotalCents,
      platformFeeCents,
      teacherNetCents,
      currency: session.currency ?? "cad",
      transferGroup: paymentMetadata.transfer_group ?? `booking_${bookingId}`,
      metadata: {
        ...paymentMetadata,
        fallback_source: "booking_success_page",
      },
    }).catch((e) => console.error("[booking/success] booking payment ledger upsert failed", e));

    await maybeCreatePackageEntitlementAfterPaidBooking({
      admin,
      bookingId,
      booking,
    }).catch((e) => console.error("[booking/success] package entitlement create failed", e));

    await issueLessonPaymentReceipt(admin, {
      bookingId,
      stripeChargeId,
      sendEmail: true,
    }).catch((e) => console.error("[booking/success] lesson receipt issue failed", e));
  } else if (deferPaymentFinalization) {
    console.info("[booking/success] deferring ledger/receipt until Stripe Tax webhook finalizes", {
      bookingId,
      sessionId,
    });
  }

  // Idempotent fallback confirmation: only runs if the webhook hasn't fired yet
  if (!alreadyConfirmed && booking.status === "pending_payment" && paymentIntentId) {
    const { data: updatedRows } = await admin
      .from("bookings")
      .update({ status: "confirmed", stripe_payment_intent_id: paymentIntentId })
      .eq("id", bookingId)
      .eq("status", "pending_payment")
      .select("id");

    if (updatedRows?.length) {
      let teacherEmail: string | null = null;
      let commissionRate = getPlatformFeeRate("free", "individual");
      if (teacherData.data?.user_id) {
        const teacherUserId = teacherData.data.user_id as string;
        const { data: teacherProf } = await admin
          .from("profiles")
          .select("email, plan")
          .eq("id", teacherUserId)
          .maybeSingle();
        teacherEmail = (teacherProf as { email?: string | null } | null)?.email ?? null;
        const plan = (teacherProf as { plan?: string | null } | null)?.plan ?? "free";
        // Founder-promo lookup: idempotent fallback path only runs when
        // the webhook hasn't fired. We use the same precedence as the
        // checkout route so the receipt's commission row is consistent
        // with what was quoted at checkout. The lookup is a single
        // service-role read; no N+1 (this fallback runs at most once
        // per booking).
        const founderPromoRow = await loadActiveFounderPromo(admin, teacherUserId);
        const founderPromoSnapshot = rowToSnapshot(founderPromoRow);
        commissionRate = getPlatformFeeRate(plan, "individual", founderPromoSnapshot);
      }

      const bookingTiming = {
        slot_date: (booking as { slot_date?: string | null }).slot_date,
        date: booking.date as string | null,
        time_slot: (booking as { time_slot?: string | null }).time_slot,
        time: booking.time as string | null,
      };
      const bookingPrice = Number((booking as { price?: number | string | null }).price ?? 0);
      const bookingDuration = Number((booking as { duration_minutes?: number | null }).duration_minutes ?? 60);
      const bookingMode = (booking as { teaching_mode?: string | null }).teaching_mode ?? "person";
      const meetingUrl = (booking as { meeting_url?: string | null }).meeting_url ?? null;
      const [studentLocale, teacherLocale] = await Promise.all([
        resolveEmailLocaleForUser(admin, booking.student_id as string),
        teacherData.data?.user_id
          ? resolveEmailLocaleForUser(admin, teacherData.data.user_id as string)
          : Promise.resolve(locale),
      ]);
      const studentLocationLabel = formatEmailTeachingLocation(studentLocale, bookingMode, meetingUrl);
      const teacherLocationLabel = formatEmailTeachingLocation(teacherLocale, bookingMode, meetingUrl);
      const studentSchedule = formatEmailLessonScheduleLabels(bookingTiming, studentLocale);
      const teacherSchedule = formatEmailLessonScheduleLabels(bookingTiming, teacherLocale);

      const creditsApplied = Number(
        (booking as { credits_applied?: number | string | null }).credits_applied ?? 0,
      );

      if (studentEmail) {
        await sendBookingConfirmedStudent({
          email: studentEmail,
          name: studentName,
          teacherName,
          discipline: teacherDiscipline,
          date: studentSchedule.dateLabel,
          time: studentSchedule.timeLabel,
          durationMinutes: bookingDuration,
          price: bookingPrice,
          creditsApplied,
          location: studentLocationLabel,
          locale: studentLocale,
        }).catch((e) => console.error("[booking/success] student email failed", e));
      }

      if (teacherEmail) {
        await sendBookingConfirmedTeacher({
          email: teacherEmail,
          name: teacherName,
          studentName,
          discipline: teacherDiscipline,
          date: teacherSchedule.dateLabel,
          time: teacherSchedule.timeLabel,
          durationMinutes: bookingDuration,
          price: bookingPrice,
          commissionRate,
          location: teacherLocationLabel,
          locale: teacherLocale,
        }).catch((e) => console.error("[booking/success] teacher email failed", e));
      }
    }
  }

  // Build display data
  const displayDate =
    (booking.date as string | null) ??
    (booking as { slot_date?: string | null }).slot_date ??
    null;
  const displayTime =
    (booking.time as string | null) ??
    (booking as { time_slot?: string | null }).time_slot ??
    null;
  const bookingMode = (booking as { teaching_mode?: string | null }).teaching_mode ?? "person";

  const total = session.amount_total;
  const cur = (session.currency || "cad").toUpperCase();
  const amountLabel =
    total != null
      ? formatCurrencyAmount(total / 100, cur, localeToBcp47(locale))
      : "";

  const locationKind = parseLocationKind(bookingMode);
  const durationMinutes = Number((booking as { duration_minutes?: number | string | null }).duration_minutes ?? 60);
  const teacherTimeZone = (teacherData.data as { timezone?: string | null } | null)?.timezone ?? null;
  const studentTimeZone = (studentData.data as { timezone?: string | null } | null)?.timezone ?? null;
  const utcRange =
    displayDate && displayTime
      ? bookingWallTimeRangeToUtc({
          dateIso: displayDate,
          slot: displayTime,
          durationMinutes,
          timeZone: teacherTimeZone,
        })
      : null;
  const learnerId = (booking as { learner_profile_id?: string | null }).learner_profile_id ?? null;
  let learnerName: string | null = null;
  if (learnerId) {
    const { data: learner } = await admin
      .from("learner_profiles")
      .select("display_name")
      .eq("id", learnerId)
      .eq("owner_user_id", booking.student_id)
      .maybeSingle();
    learnerName = (learner as { display_name?: string | null } | null)?.display_name ?? null;
  }

  return {
    ok: true,
    booking: {
      teacherName,
      studentName,
      discipline: teacherDiscipline,
      date: displayDate ?? "",
      time: displayTime ?? "",
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 60,
      locationKind,
      amountLabel,
      bookingId,
      status: String(booking.status ?? "confirmed"),
      alreadyConfirmed,
      studentHasProfileName: Boolean(studentProfileName?.trim()),
      learnerName,
      startIso: utcRange?.start.toISOString() ?? null,
      endIso: utcRange?.end.toISOString() ?? null,
      studentTimeZone,
      teacherTimeZone,
      meetingUrl:
        typeof (booking as { meeting_url?: string | null }).meeting_url === "string" &&
        (booking as { meeting_url?: string | null }).meeting_url!.trim()
          ? (booking as { meeting_url?: string | null }).meeting_url!.trim()
          : null,
      taxFinalizationPending: deferPaymentFinalization,
    },
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Search = { session_id?: string };

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const sp = await searchParams;
  const sessionId = sp.session_id;

  // No session_id in URL
  if (!sessionId) {
    return (
      <div className="max-w-lg mx-auto py-12 space-y-6">
        <ErrorCard
          title={dict.bookingErrorIncompleteSessionTitle}
          message={dict.bookingErrorIncompleteSessionMessage}
          href="/booking"
          cta={dict.bookingRecoverLinkCta}
          dictionary={dict}
        />
      </div>
    );
  }

  const result = await verifyAndConfirm(sessionId, locale);

  if (!result.ok) {
    const config: Record<typeof result.reason, { title: string; message: string; href?: string; cta: string }> = {
      stripe_error: {
        title: dict.bookingErrorStripeTitle,
        message: dict.bookingErrorStripeMessage,
        href: "/dashboard",
        cta: dict.dashboard,
      },
      payment_not_paid: {
        title: dict.bookingErrorPaymentPendingTitle,
        message: dict.bookingErrorPaymentPendingMessage,
        href: "/dashboard",
        cta: dict.dashboard,
      },
      booking_not_found: {
        title: dict.bookingErrorBookingNotFoundTitle,
        message: dict.bookingErrorBookingNotFoundMessage,
        href: "/dashboard",
        cta: dict.dashboard,
      },
      no_session_id: {
        title: dict.bookingErrorIncompleteSessionTitle,
        message: dict.bookingErrorNoSessionBody,
        href: "/dashboard",
        cta: dict.dashboard,
      },
    };
    const { title, message, href, cta } = config[result.reason];
    return (
      <div className="max-w-lg mx-auto py-12">
        <ErrorCard
          title={title}
          message={message}
          href={href ?? "/dashboard"}
          cta={cta}
          sessionId={sessionId}
          dictionary={dict}
        />
      </div>
    );
  }

  const { booking } = result;

  const thanksLine = dict.bookingSuccessThanksLine.replace("{{name}}", booking.studentName);
  const locationLabel =
    booking.locationKind === "online"
      ? dict.bookingOnline
      : booking.locationKind === "domicile"
        ? dict.bookingHome
        : dict.bookingStudio;
  const googleCalendarUrl = buildGoogleCalendarUrl(booking, locationLabel);
  const calendarDownloadUrl = `/api/bookings/${encodeURIComponent(booking.bookingId)}/calendar?session_id=${encodeURIComponent(sessionId)}`;
  const timeLabels =
    booking.startIso && booking.endIso
      ? formatBookingTimeForBothZones({
          startIso: booking.startIso,
          endIso: booking.endIso,
          userTimeZone: booking.studentTimeZone,
          teacherTimeZone: booking.teacherTimeZone,
          locale: localeToBcp47(locale),
        })
      : null;
  const meetingNote =
    booking.locationKind === "online"
      ? (booking.meetingUrl ? dict.onlineLessonLink : dict.onlineLessonLinkPending)
      : booking.locationKind === "domicile"
        ? dict.bookingExactAddressAfterConfirmation
        : dict.bookingExactAddressAfterConfirmation;

  return (
    <>
      <SuccessCleaner />

      <div className="max-w-xl mx-auto space-y-6 py-4">
        <div
          className="rounded-[28px] p-8 sm:p-10 text-white shadow-[0_24px_80px_rgb(80_190_178/0.25)] border border-white/20"
          style={{ background: "linear-gradient(145deg, var(--palette-teal-500) 0%, var(--palette-teal-700) 100%)" }}
        >
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center border border-white/25">
              <CheckCircle2 className="w-9 h-9 text-white" strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9fe1cb]">
                {dict.paymentConfirmed}
              </p>
              <h1 className="text-[26px] sm:text-[32px] font-semibold leading-tight mt-2">
                {dict.bookingConfirmedTitle}
              </h1>
              <p className="text-sm text-white/85 mt-3 leading-relaxed">
                {booking.studentHasProfileName ? (
                  <>
                    {thanksLine}
                  </>
                ) : null}
                {dict.bookingSuccessLessonBefore}
                <strong className="text-white font-semibold">{booking.teacherName}</strong>
                {dict.bookingSuccessLessonAfter} {dict.bookingConfirmedSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="ds-card p-6 sm:p-8 space-y-5 border border-[var(--p-light-teal-bg)]">
          <h2 className="text-xs font-bold text-[var(--p-text-muted)] uppercase tracking-widest">
            {dict.bookingDetails}
          </h2>

          <ul className="space-y-4 text-[15px] text-[var(--p-text)]">
            {booking.amountLabel ? (
              <li className="flex items-center justify-between gap-4 border-b border-[var(--p-light-teal-bg)] pb-4">
                <span className="text-[var(--p-text-muted)] font-medium">{dict.amountPaid}</span>
                <span className="font-semibold tabular-nums" style={{ color: "var(--palette-teal-500)" }}>
                  {booking.amountLabel}
                </span>
              </li>
            ) : null}

            <li className="flex items-center gap-3">
              <User className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
              <div>
                <span className="font-medium">{booking.teacherName}</span>
                {booking.discipline ? (
                  <span className="ml-2 text-sm text-[var(--p-text-muted)]">· {booking.discipline}</span>
                ) : null}
              </div>
            </li>

            {booking.learnerName ? (
              <li className="flex items-center gap-3">
                <User className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
                <span>{dict.studentCourseForLearner} : {booking.learnerName}</span>
              </li>
            ) : null}

            {(booking.date || booking.time) ? (
              <li className="flex items-center gap-3">
                <Calendar className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
                <span>{timeLabels?.userLabel || [booking.date, booking.time].filter(Boolean).join(" · ")}</span>
              </li>
            ) : null}

            {timeLabels?.showTeacherTime ? (
              <li className="flex items-center gap-3 text-sm text-[var(--p-text-muted)]">
                <Clock className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
                <span>{dict.teacherLocalTime} : {timeLabels.teacherLabel}</span>
              </li>
            ) : null}

            <li className="flex items-center gap-3">
              {booking.locationKind === "online" ? (
                <Clock className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
              ) : (
                <MapPin className="w-5 h-5 shrink-0" style={{ color: "var(--palette-teal-500)" }} />
              )}
              <span>{locationLabel}</span>
            </li>

            <li className="flex items-center justify-between gap-4 border-t border-[var(--p-light-teal-bg)] pt-4">
              <span className="text-[var(--p-text-muted)] font-medium">{dict.bookingDurationLabel}</span>
              <span className="font-semibold">{booking.durationMinutes} min</span>
            </li>

            <li className="flex items-center justify-between gap-4">
              <span className="text-[var(--p-text-muted)] font-medium">{dict.bookingStatusLabel}</span>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
                {dict.bookingStatusConfirmed}
              </span>
            </li>
          </ul>

          {booking.taxFinalizationPending ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              {dict.bookingSuccessTaxFinalizationPendingNote}
            </div>
          ) : null}

          <div className="rounded-2xl border border-[#DCEAE3] bg-[#F3FAF6] px-4 py-3 text-xs text-slate-700">
            {meetingNote}
          </div>

          {booking.locationKind === "online" && booking.meetingUrl ? (
            <a
              href={booking.meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:opacity-95"
              style={{ backgroundColor: "var(--palette-teal-700)" }}
            >
              <Video className="w-4 h-4" />
              {dict.joinCall}
            </a>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {googleCalendarUrl ? (
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold border border-[var(--p-border-light)] text-[var(--p-text)] hover:bg-[var(--p-light-teal-bg)]/60 transition"
              >
                <Calendar className="w-4 h-4" />
                {dict.bookingAddToGoogleCalendar}
              </a>
            ) : null}
            <a
              href={calendarDownloadUrl}
              className="inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold border border-[var(--p-border-light)] text-[var(--p-text)] hover:bg-[var(--p-light-teal-bg)]/60 transition"
            >
              <Download className="w-4 h-4" />
              {dict.bookingDownloadCalendarFile}
            </a>
          </div>

          <Link
            href="/student/payments"
            className="flex items-start gap-3 rounded-2xl border border-[#DCEAE3] bg-[#F3FAF6] px-4 py-3.5 transition hover:border-teal-500/40 hover:bg-teal-50/50"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm">
              <ReceiptText className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-sm font-semibold text-[var(--p-text)]">{dict.bookingSuccessViewReceipt}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--p-text-muted)]">
                {dict.bookingSuccessReceiptHint}
              </span>
            </span>
          </Link>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-95"
              style={{ backgroundColor: "var(--palette-teal-500)" }}
            >
              <LayoutDashboard className="w-4 h-4" />
              {dict.bookingViewMyLessons}
            </Link>
            <Link
              href="/messages"
              className="inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold border border-[var(--p-border-light)] text-[var(--p-text)] hover:bg-[var(--p-light-teal-bg)]/60 transition"
            >
              <MessageSquare className="w-4 h-4" />
              {dict.bookingMessageTeacher}
            </Link>
          </div>
        </div>

        {/* Whether the choice made while booking reached the server. The booking never depends on it. */}
        <BookingSummarySharing
          bookingId={booking.bookingId}
          teacherName={formatPublicTeacherDisplayName(booking.teacherName)}
          locale={locale}
          afterBooking
        />

        <p className="text-center text-xs text-[var(--p-text-muted)] px-4">
          {dict.bookingSuccessFooterProblem}{" "}
          <a
            href="mailto:info@pratiqo.ca"
            className="underline hover:text-teal-700 transition-colors"
          >
            info@pratiqo.ca
          </a>
        </p>
      </div>
    </>
  );
}

// ─── Error card component ─────────────────────────────────────────────────────

function ErrorCard({
  title,
  message,
  href,
  cta,
  sessionId,
  dictionary,
}: {
  title: string;
  message: string;
  href: string;
  cta: string;
  sessionId?: string;
  dictionary: Dictionary;
}) {
  return (
    <div className="ds-card p-8 text-center border border-rose-100 space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mx-auto">
        <AlertCircle className="w-7 h-7 text-rose-500" strokeWidth={2} />
      </div>
      <div>
        <h1 className="text-[18px] font-semibold text-[var(--p-text)]">{title}</h1>
        <p className="text-sm text-[var(--p-text-muted)] mt-2 leading-relaxed">{message}</p>
        {sessionId ? (
          <p className="text-xs text-[var(--p-text-muted)] mt-3 font-mono opacity-60">
            {dictionary.bookingReferenceAbbrev}: {sessionId.slice(0, 32)}…
          </p>
        ) : null}
      </div>
      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
        <Link
          href={href}
          className="inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
          style={{ backgroundColor: "var(--palette-teal-500)" }}
        >
          {cta}
        </Link>
        <a
          href="mailto:info@pratiqo.ca"
          className="inline-flex items-center justify-center rounded-2xl px-6 py-3.5 text-sm font-semibold border border-[var(--p-border-light)] text-[var(--p-text)] hover:bg-[var(--p-light-teal-bg)]/60 transition"
        >
          {dictionary.bookingSuccessContactSupport}
        </a>
      </div>
    </div>
  );
}
