/**
 * Pre-lesson refresh of the appointment-specific YoPratiqo summary (roadmap item 12).
 *
 * About 24 hours before a lesson the shared summary is rebuilt from the
 * learner's current completion evidence, so the teacher sees what was
 * completed since consent was given. The refresh stays inside the consent the
 * learner previewed: the same booking, the same teacher, the same booked
 * language and the same allow-listed fields (authored module titles only;
 * strengths stay empty and difficulties stay `not_enough_signal`).
 *
 * The refresh never grants anything. It only rewrites a row whose consent is
 * still granted, and its update is conditional on the row being unchanged
 * since it was read, so a withdrawal that lands mid-run always wins. The
 * teacher read policy (migration 20261201044408) rechecks consent and booking
 * status on every read regardless of what this job did.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { BOOKING_BRIDGE_SUMMARY_VERSION, type BookingBridgeSummaryJson } from "./teacherBridgeBookingPersistence";
import { loadBookingProgressSummary } from "./bookingBridgeProgress";
import {
  BRIDGE_BOOKING_SELECT, BRIDGE_SHAREABLE_STATUSES, bridgeBookingLanguage, bridgeBookingStartsAt,
  isBridgeShareableStatus, type BridgeBooking,
} from "./bookingBridgeContext";

const HOUR_MS = 3_600_000;
/**
 * Lessons starting 23–25 hours from now. The hourly scheduler therefore sees
 * every lesson at least once; a second pass is a no-op when nothing changed.
 */
export const BRIDGE_REFRESH_WINDOW = { fromMs: 23 * HOUR_MS, toMs: 25 * HOUR_MS } as const;

export type BridgeRefreshOutcome =
  | "refreshed" | "unchanged" | "no_evidence" | "no_consent" | "ineligible" | "language_changed" | "conflict" | "failed";

export type BridgeRefreshSummary = {
  candidates: number;
  counts: Record<BridgeRefreshOutcome, number>;
};

type ConsentRow = {
  booking_id: string; student_id: string; teacher_id: string; consent_granted: boolean;
  shared_language: string | null; summary_version: string | null; summary: BookingBridgeSummaryJson | null; updated_at: string;
};

/** UTC calendar days that can hold a lesson starting inside the window, in any time zone. */
export function refreshCandidateDates(now: Date): string[] {
  const out: string[] = [];
  for (let offset = -1; offset <= 2; offset++) {
    out.push(new Date(now.getTime() + offset * 24 * HOUR_MS).toISOString().slice(0, 10));
  }
  return out;
}

export function isInsideRefreshWindow(booking: BridgeBooking, now: Date): boolean {
  const starts = bridgeBookingStartsAt(booking);
  if (!starts) return false;
  const lead = starts.getTime() - now.getTime();
  return lead >= BRIDGE_REFRESH_WINDOW.fromMs && lead <= BRIDGE_REFRESH_WINDOW.toMs;
}

/** Decide, without side effects, whether one consent row may be refreshed. */
export function refreshDecision(booking: BridgeBooking, consent: ConsentRow | null):
  { ok: true; language: NonNullable<ReturnType<typeof bridgeBookingLanguage>> } | { ok: false; outcome: BridgeRefreshOutcome } {
  if (!isBridgeShareableStatus(booking.status)) return { ok: false, outcome: "ineligible" };
  if (!consent || consent.consent_granted !== true || consent.student_id !== booking.student_id
    || consent.teacher_id !== booking.teacher_id || consent.summary_version !== BOOKING_BRIDGE_SUMMARY_VERSION
    || !consent.shared_language) {
    return { ok: false, outcome: "no_consent" };
  }
  const language = bridgeBookingLanguage(booking);
  // Consent covered one language; a booking that now resolves differently is not refreshed.
  if (!language || language !== consent.shared_language) return { ok: false, outcome: "language_changed" };
  return { ok: true, language };
}

/** jsonb reorders object keys, so compare a key-sorted form. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical((value as Record<string, unknown>)[key])]));
  }
  return value;
}

function sameSummary(a: BookingBridgeSummaryJson | null, b: BookingBridgeSummaryJson): boolean {
  return a != null && JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

export async function refreshUpcomingBookingSummaries(admin: SupabaseClient, now = new Date()): Promise<BridgeRefreshSummary> {
  const counts: Record<BridgeRefreshOutcome, number> = {
    refreshed: 0, unchanged: 0, no_evidence: 0, no_consent: 0, ineligible: 0, language_changed: 0, conflict: 0, failed: 0,
  };
  const dates = refreshCandidateDates(now);
  const { data: bookingRows, error: bookingErr } = await admin.from("bookings")
    .select(BRIDGE_BOOKING_SELECT)
    .in("status", [...BRIDGE_SHAREABLE_STATUSES])
    .or(`slot_date.in.(${dates.join(",")}),and(slot_date.is.null,date.in.(${dates.join(",")}))`)
    .limit(500);
  if (bookingErr) throw new Error("Booking lookup failed");
  const upcoming = ((bookingRows ?? []) as unknown as BridgeBooking[]).filter(booking => isInsideRefreshWindow(booking, now));
  if (!upcoming.length) return { candidates: 0, counts };

  const { data: consentRows, error: consentErr } = await admin.from("booking_yopratiqo_learning_summaries")
    .select("booking_id,student_id,teacher_id,consent_granted,shared_language,summary_version,summary,updated_at")
    .in("booking_id", upcoming.map(booking => booking.id))
    .eq("consent_granted", true);
  if (consentErr) throw new Error("Consent lookup failed");
  const consentByBooking = new Map(((consentRows ?? []) as ConsentRow[]).map(row => [row.booking_id, row]));

  for (const booking of upcoming) {
    const consent = consentByBooking.get(booking.id) ?? null;
    const decision = refreshDecision(booking, consent);
    if (!decision.ok || !consent) {
      counts[decision.ok ? "no_consent" : decision.outcome]++;
      continue;
    }
    try {
      const summary = await loadBookingProgressSummary(admin, booking.student_id, decision.language);
      // Never replace a shared list with an empty one; the teacher keeps what the learner previewed.
      if (!summary) {
        counts.no_evidence++;
        continue;
      }
      if (sameSummary(consent.summary, summary)) {
        counts.unchanged++;
        continue;
      }
      // Only the summary changes. Consent fields are never written here, and the
      // update matches the exact row read above so a concurrent withdrawal wins.
      const { data: saved, error } = await admin.from("booking_yopratiqo_learning_summaries")
        .update({ summary })
        .eq("booking_id", booking.id).eq("student_id", booking.student_id).eq("teacher_id", booking.teacher_id)
        .eq("consent_granted", true).eq("shared_language", decision.language)
        .eq("updated_at", consent.updated_at)
        .select("booking_id").maybeSingle();
      if (error) counts.failed++;
      else if (!saved) counts.conflict++;
      else counts.refreshed++;
    } catch {
      counts.failed++;
    }
  }
  return { candidates: upcoming.length, counts };
}
