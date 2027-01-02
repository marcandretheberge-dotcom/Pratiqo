/**
 * Decides whether a student may write to a teacher.
 *
 * The chat is not a free contact channel: a student needs a booking that was
 * really confirmed with this teacher. It used to require a booking that is
 * confirmed *right now*, which closed the chat just when the pair needed it:
 * after a cancellation (to pick another date) and after a completed lesson (to
 * plan the next one). Closing it there pushes people to talk elsewhere.
 *
 * Contact details stay masked until the first completed lesson. That rule lives
 * in `contactGate.ts` and is independent of this one.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Locale } from "@/lib/i18n/types";

/** How long the chat stays open after a confirmed booking is cancelled. */
export const CANCELLED_BOOKING_CHAT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Bookings paid from a package are created confirmed, without their own Stripe payment. */
const PREPAID_SOURCES = new Set(["package_credit", "planned_package"]);

export type BookingGateRow = {
  status?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  stripe_payment_intent_id?: string | null;
  booking_payment_source?: string | null;
};

export type StudentChatAccess =
  | { allowed: true }
  | { allowed: false; reason: "no_booking" | "cancellation_window_closed" };

/**
 * A cancelled booking keeps no trace of its previous status. The payment does:
 * the Stripe id is only written at confirmation. An unpaid booking that was
 * abandoned therefore never opens the chat.
 */
function wasConfirmed(row: BookingGateRow): boolean {
  return (
    Boolean(row.stripe_payment_intent_id?.trim()) || PREPAID_SOURCES.has(row.booking_payment_source ?? "")
  );
}

export function evaluateStudentChatAccess(rows: BookingGateRow[], now: Date = new Date()): StudentChatAccess {
  let hadConfirmedBooking = false;

  for (const row of rows) {
    if (row.status === "confirmed" || row.status === "completed" || row.completed_at) {
      return { allowed: true };
    }
    if (row.status !== "cancelled" || !wasConfirmed(row)) continue;

    hadConfirmedBooking = true;
    const cancelledAt = row.cancelled_at ? Date.parse(row.cancelled_at) : Number.NaN;
    if (now.getTime() - cancelledAt <= CANCELLED_BOOKING_CHAT_DAYS * DAY_MS) return { allowed: true };
  }

  return { allowed: false, reason: hadConfirmedBooking ? "cancellation_window_closed" : "no_booking" };
}

/** Throws when the bookings cannot be read, so the caller never reports a wrong reason. */
export async function loadStudentChatAccess(
  admin: SupabaseClient,
  input: { studentId: string; teacherRowId: string },
  now: Date = new Date(),
): Promise<StudentChatAccess> {
  const { data, error } = await admin
    .from("bookings")
    .select("status, completed_at, cancelled_at, stripe_payment_intent_id, booking_payment_source")
    .eq("student_id", input.studentId)
    .eq("teacher_id", input.teacherRowId)
    .in("status", ["confirmed", "completed", "cancelled"]);

  if (error) throw new Error(`Could not check the booking relationship: ${error.message}`);
  return evaluateStudentChatAccess((data ?? []) as BookingGateRow[], now);
}

const BLOCKED_COPY: Record<"no_booking" | "cancellation_window_closed" | "unavailable", Record<Locale, string>> = {
  no_booking: {
    fr: "Réservez d'abord un cours.",
    en: "Book a lesson first.",
    es: "Primero reserva una clase.",
  },
  cancellation_window_closed: {
    fr: `Votre réservation est annulée depuis plus de ${CANCELLED_BOOKING_CHAT_DAYS} jours. Pour choisir une nouvelle date, réservez un autre cours ou écrivez à info@pratiqo.ca.`,
    en: `Your booking was cancelled more than ${CANCELLED_BOOKING_CHAT_DAYS} days ago. To choose a new date, book another lesson or write to info@pratiqo.ca.`,
    es: `Tu reserva se canceló hace más de ${CANCELLED_BOOKING_CHAT_DAYS} días. Para elegir otra fecha, reserva otra clase o escribe a info@pratiqo.ca.`,
  },
  unavailable: {
    fr: "Votre message n'a pas été envoyé. Réessayez dans un instant.",
    en: "Your message was not sent. Try again in a moment.",
    es: "Tu mensaje no se envió. Inténtalo de nuevo en un momento.",
  },
};

export function studentChatBlockedMessage(reason: keyof typeof BLOCKED_COPY, locale: Locale): string {
  return BLOCKED_COPY[reason][locale];
}
