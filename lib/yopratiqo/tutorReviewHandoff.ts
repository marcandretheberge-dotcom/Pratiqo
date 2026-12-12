/**
 * Tutor → learner review handoff (roadmap item 12).
 *
 * After a completed lesson the booked tutor may tag the objectives that were
 * practiced. Each tag becomes one entry in the learner's review queue for the
 * booked language, due at the first standard review interval after the lesson
 * ends. A tag carries no score, level, strength or difficulty: it only says
 * "this was practiced with your tutor", so it makes no proficiency claim.
 *
 * Storage: `public.yopratiqo_tutor_review_handoffs` (migration
 * 20261207120000). The existing server SRS table is item-level and gated to the
 * Italian pilot, and the scheduler-v2 tables are an isolated candidate, so the
 * handoff keeps its own table and never writes XP or SRS attempt state.
 */
import { REVIEW_INTERVAL_DAYS, SRS_DAY_MS } from "@/lib/yo/srs/intervals";

/** Tags are accepted for this long after the lesson ends. */
export const TUTOR_TAG_WINDOW_MS = 14 * SRS_DAY_MS;
export const MAX_TAGS_PER_REQUEST = 5;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;

export type ObjectiveRef = { courseId: string; moduleId: string };

export type TutorReviewHandoffRow = {
  id: string; booking_id: string; student_id: string; teacher_id: string; language: string;
  course_id: string; module_id: string; objective_title: string;
  lesson_ended_at: string; review_due_at: string; created_at: string;
};

export type ParseTagsResult = { ok: true; value: ObjectiveRef[] } | { ok: false; reason: string };

/** Accepts only identifiers. Titles, notes, scores or learner fields are refused. */
export function parseTutorTagPayload(body: unknown): ParseTagsResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, reason: "Body must be a JSON object" };
  const keys = Object.keys(body);
  if (keys.some(key => key !== "objectives")) return { ok: false, reason: "Only objectives can be submitted" };
  const list = (body as { objectives?: unknown }).objectives;
  if (!Array.isArray(list) || list.length === 0) return { ok: false, reason: "Choose at least one practiced objective" };
  if (list.length > MAX_TAGS_PER_REQUEST) return { ok: false, reason: `Choose at most ${MAX_TAGS_PER_REQUEST} objectives` };
  const out: ObjectiveRef[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { ok: false, reason: "Invalid objective" };
    const { courseId, moduleId, ...rest } = item as Record<string, unknown>;
    if (Object.keys(rest).length) return { ok: false, reason: "Only objective identifiers can be submitted" };
    if (typeof courseId !== "string" || typeof moduleId !== "string" || !ID_PATTERN.test(courseId) || !ID_PATTERN.test(moduleId)) {
      return { ok: false, reason: "Invalid objective" };
    }
    const key = `${courseId}\u0000${moduleId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ courseId, moduleId });
  }
  return { ok: true, value: out };
}

/**
 * The learner's next scheduled review: the first standard interval (one day)
 * after the lesson ends, or now when the tutor tags later than that.
 */
export function nextReviewDueAt(lessonEndedAt: Date, now: Date): Date {
  const scheduled = lessonEndedAt.getTime() + REVIEW_INTERVAL_DAYS[0] * SRS_DAY_MS;
  return new Date(Math.max(scheduled, now.getTime()));
}

export type TagEligibility =
  | { ok: true }
  | { ok: false; status: 403 | 409; error: string };

/** Pure eligibility rule shared by the route and its tests. */
export function tutorTagEligibility(input: {
  bookingStatus: string; bookingTeacherUserId: string | null | undefined; callerUserId: string;
  lessonEndedAt: Date | null; now: Date;
}): TagEligibility {
  if (!input.bookingTeacherUserId || input.bookingTeacherUserId !== input.callerUserId) {
    return { ok: false, status: 403, error: "Only the booked tutor can tag this lesson" };
  }
  if (input.bookingStatus !== "completed") {
    return { ok: false, status: 409, error: "Objectives can be tagged after a completed lesson" };
  }
  if (!input.lessonEndedAt || input.lessonEndedAt.getTime() > input.now.getTime()) {
    return { ok: false, status: 409, error: "The lesson has not ended yet" };
  }
  if (input.now.getTime() - input.lessonEndedAt.getTime() > TUTOR_TAG_WINDOW_MS) {
    return { ok: false, status: 409, error: "The tagging window for this lesson has closed" };
  }
  return { ok: true };
}
