/**
 * Shared booking lookup for every YoPratiqo tutor-bridge path: the learner's
 * consent route, the pre-lesson summary refresh and the tutor's objective tags.
 * One select and one language rule keep the three paths in agreement about
 * which course a booking belongs to and when the lesson takes place.
 */
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { teacherBookingTimeZone, zonedWallTimeToUtc } from "@/lib/timezones";
import { bookingBridgeLanguage } from "./bookingBridgeLanguage";

export const BRIDGE_BOOKING_SELECT = "id, student_id, teacher_id, status, slot_date, time_slot, date, time, duration_minutes, teacher_offer_id, teacher_offer_discipline_id_snapshot, teacher_offer_specialite_snapshot, learner_profile_id, teachers!teacher_id(user_id,discipline,timezone,teacher_disciplines(discipline_id,specialite)), learner_profiles!learner_profile_id(owner_user_id,relationship,context_type,target_language)";

export type BridgeBooking = {
  id: string; student_id: string; teacher_id: string; status: string;
  slot_date: string | null; time_slot: string | null; date: string | null; time: string | null;
  duration_minutes?: number | null;
  teacher_offer_id: string | null; teacher_offer_discipline_id_snapshot: string | null;
  teacher_offer_specialite_snapshot: string | null; learner_profile_id: string | null;
  teachers: {
    user_id?: string | null; discipline: string | null; timezone: string | null;
    teacher_disciplines: { discipline_id: string; specialite: string | null }[];
  } | null;
  learner_profiles: { owner_user_id: string; relationship: string; context_type: string | null; target_language: string | null } | null;
};

/** Statuses during which a learner's consent lets the booked teacher read the summary. */
export const BRIDGE_SHAREABLE_STATUSES = ["confirmed", "pending_payment"] as const;

export function isBridgeShareableStatus(status: string): boolean {
  return (BRIDGE_SHAREABLE_STATUSES as readonly string[]).includes(status);
}

/**
 * The booked language, or null when the booking does not name exactly one
 * YoPratiqo language. A profile booked for someone else never resolves.
 */
export function bridgeBookingLanguage(booking: BridgeBooking): YoLearningLanguage | null {
  const learner = booking.learner_profiles;
  if (booking.learner_profile_id && learner?.owner_user_id !== booking.student_id) return null;
  const offer = booking.teacher_offer_id || booking.teacher_offer_discipline_id_snapshot
    ? { discipline: booking.teacher_offer_discipline_id_snapshot, specialty: booking.teacher_offer_specialite_snapshot }
    : null;
  return bookingBridgeLanguage(offer, learner, booking.teachers?.discipline,
    booking.teachers?.teacher_disciplines.map(row => ({ discipline: row.discipline_id, specialty: row.specialite })));
}

/** Lesson start in UTC, using the teacher's booking time zone. */
export function bridgeBookingStartsAt(booking: BridgeBooking): Date | null {
  return zonedWallTimeToUtc({
    dateIso: booking.slot_date || booking.date || "", slot: booking.time_slot || booking.time || "",
    timeZone: teacherBookingTimeZone(booking.teachers?.timezone),
  });
}

/** Lesson end; bookings without a stored length use the standard 60 minutes. */
export function bridgeBookingEndsAt(booking: BridgeBooking): Date | null {
  const start = bridgeBookingStartsAt(booking);
  if (!start) return null;
  const minutes = typeof booking.duration_minutes === "number" && booking.duration_minutes > 0 && booking.duration_minutes <= 600
    ? booking.duration_minutes : 60;
  return new Date(start.getTime() + minutes * 60_000);
}
