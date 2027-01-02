import type { SupabaseClient } from "@supabase/supabase-js";
import type { EmailLocale } from "@/lib/email/locale";
import { sendFirstBookingEmail } from "@/lib/email/templates/firstBooking";

type AdminLike = Pick<SupabaseClient, "from">;

export type FirstBookingEmailRequest = {
  studentId: string;
  bookingId: string;
  email: string | null;
  studentName: string | null;
  teacherName: string | null;
  locale: EmailLocale;
};

export type FirstBookingEmailOutcome = "sent" | "switched_off" | "no_email" | "not_first" | "failed";

/** Paid at some point, even if the money was returned or contested afterwards. */
const EVER_PAID = ["paid", "partially_refunded", "refunded", "disputed"];

/**
 * True when this student has no other booking that was ever paid. The bookings table is
 * checked too because the oldest paid lessons have no row in the payment ledger.
 */
async function isFirstPaidBooking(admin: AdminLike, studentId: string, bookingId: string): Promise<boolean> {
  const [payments, bookings] = await Promise.all([
    admin
      .from("booking_payments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .neq("booking_id", bookingId)
      .in("payment_status", EVER_PAID),
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .neq("id", bookingId)
      .in("status", ["confirmed", "completed"]),
  ]);
  if (payments.error || bookings.error || payments.count === null || bookings.count === null) {
    throw new Error("first_booking_lookup_failed");
  }
  return payments.count === 0 && bookings.count === 0;
}

/**
 * Explains the guarantee, free cancellation and credits after a student's first paid booking.
 *
 * Call it only where a booking has just moved to "confirmed": that happens once per booking,
 * so the email goes out once per student without a marker in the database.
 *
 * It sends nothing until PRATIQO_MAILING_ADDRESS is set, and it never throws: an email must
 * not hold up a payment.
 */
export async function maybeSendFirstBookingEmail(
  admin: AdminLike,
  request: FirstBookingEmailRequest,
  deliver: typeof sendFirstBookingEmail = sendFirstBookingEmail,
): Promise<FirstBookingEmailOutcome> {
  const mailingAddress = process.env.PRATIQO_MAILING_ADDRESS?.trim();
  if (!mailingAddress) return "switched_off";
  if (!request.email) return "no_email";

  try {
    if (!(await isFirstPaidBooking(admin, request.studentId, request.bookingId))) return "not_first";
    const sent = await deliver({
      email: request.email,
      name: request.studentName?.trim() || null,
      teacherName: request.teacherName?.trim() || null,
      mailingAddress,
      locale: request.locale,
      idempotencyKey: `first-booking/${request.studentId}`,
    });
    return sent ? "sent" : "failed";
  } catch (error) {
    console.error("[first-booking-email] not sent", {
      bookingId: request.bookingId,
      reason: error instanceof Error ? error.message : "unknown",
    });
    return "failed";
  }
}
