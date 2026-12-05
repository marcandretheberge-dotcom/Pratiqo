/**
 * Scheduler v2 candidate for the Italian pilot (PR #508 contract).
 * Pure, inactive engine: no production flags, persistence, XP writes or v1
 * behavior changes. Adapters must commit state and unique milestone receipts
 * transactionally and record actual exposure history before pilot activation.
 */
import { isValidSrsRecord, type SrsActivityRecord } from "./engine";
import { SRS_DAY_MS as DAY, SRS_MAX_ATTEMPTS } from "./intervals";

export const V2_INTERVAL_DAYS = [1, 3, 7, 14, 30, 60, 90] as const;
export const V2_TERMINAL_STAGE = 8;

export interface SchedulerV2Record {
  version: 2;
  stage: number;
  attempts: number;
  lastEventAt: number;
  dueAt: number | null;
  completed: boolean;
  independent: boolean;
  masteredEver: boolean;
  anchoredEver: boolean;
}

export interface SchedulerV2Attempt {
  at: number;
  correct: boolean;
  assisted: boolean;
  production: boolean;
  firstAttempt: boolean;
  /** Verified lesson failure followed by failed repractice of the same objective. */
  doubleFailure?: boolean;
}

export interface SchedulerV2Result {
  record: SchedulerV2Record;
  /** Candidate signals only; durable award keys must be unique per user/item. */
  milestones: readonly ("mastery" | "anchored")[];
  applied: boolean;
}

export function validSchedulerTime(at: number): boolean {
  return Number.isSafeInteger(at) && at >= 0 && at <= Number.MAX_SAFE_INTEGER - 90 * DAY;
}

function due(stage: number, at: number, tomorrow = false): number | null {
  if (stage === V2_TERMINAL_STAGE) return null;
  if (stage === 0) return at + (tomorrow ? DAY : 0);
  return at + V2_INTERVAL_DAYS[stage - 1] * DAY;
}

/** Preserve every valid v1 deadline until an actual new event arrives. */
export function importV1Record(value: SrsActivityRecord): SchedulerV2Record {
  if (!isValidSrsRecord(value) || !validSchedulerTime(value.lastAt)) throw new Error("invalid_v1_record");
  return {
    version: 2, stage: value.streak, attempts: value.attempts,
    lastEventAt: value.lastAt, dueAt: value.nextReviewAt,
    completed: value.completed, independent: value.independent,
    masteredEver: value.streak >= 4, anchoredEver: false,
  };
}

/**
 * Advance only on an unassisted first production attempt at/after its due
 * time. An early success or recognition can reinforce an item but cannot
 * demonstrate the next interval. A revealed answer or failure lowers one
 * stage; a verified double failure resets to stage zero.
 */
export function recordV2Attempt(previous: SchedulerV2Record | null, attempt: SchedulerV2Attempt): SchedulerV2Result {
  if (!validSchedulerTime(attempt.at)) throw new Error("invalid_attempt_time");
  if (previous && attempt.at <= previous.lastEventAt) {
    return { record: previous, milestones: [], applied: false };
  }
  const priorStage = previous?.stage ?? 0;
  const qualifies = attempt.correct && !attempt.assisted && attempt.production && attempt.firstAttempt;
  const atDue = !previous || (previous.dueAt !== null && attempt.at >= previous.dueAt);
  let stage = priorStage;
  if (!attempt.correct && attempt.doubleFailure) stage = 0;
  else if (!attempt.correct || attempt.assisted) stage = Math.max(0, priorStage - 1);
  else if (qualifies && atDue) stage = Math.min(V2_TERMINAL_STAGE, priorStage + 1);

  const milestones: ("mastery" | "anchored")[] = [];
  if (qualifies && atDue && stage === 4 && priorStage < 4 && !previous?.masteredEver) milestones.push("mastery");
  if (qualifies && atDue && stage === V2_TERMINAL_STAGE && priorStage === 7 && !previous?.anchoredEver) milestones.push("anchored");
  return {
    applied: true,
    milestones,
    record: {
      version: 2, stage, attempts: Math.min(SRS_MAX_ATTEMPTS, (previous?.attempts ?? 0) + 1),
      lastEventAt: attempt.at,
      dueAt: due(stage, attempt.at, attempt.correct),
      completed: (previous?.completed ?? false) || attempt.correct,
      independent: (previous?.independent ?? false) || qualifies,
      masteredEver: (previous?.masteredEver ?? false) || stage >= 4,
      anchoredEver: (previous?.anchoredEver ?? false) || stage === V2_TERMINAL_STAGE,
    },
  };
}

/** A revealed correction/lesson/recognition is an exposure, not recall proof. */
export function recordV2Exposure(previous: SchedulerV2Record, at: number): SchedulerV2Record {
  if (!validSchedulerTime(at)) throw new Error("invalid_exposure_time");
  if (at <= previous.lastEventAt) return previous;
  return { ...previous, lastEventAt: at, dueAt: due(previous.stage, at, true) };
}

export interface ReviewItem { id: string; record: SchedulerV2Record }
export interface PlannedReview { id: string; stage: number; nominalDueAt: number; effectiveDueAt: number; pulledForward: boolean }

/**
 * Plan against the complete queue before pagination. Calendar starts are
 * UTC day boundaries for this pure contract; a timezone-aware adapter
 * must supply the learner's intended local date boundaries before rollout.
 * Capacity applies to advanced reviews only. Overflow keeps its real due
 * date; an absent or past departure leaves the schedule unchanged.
 */
export function planTravelReviews(
  items: readonly ReviewItem[], now: number, todayStart: number,
  departureStart: number | null, budget = 20,
): PlannedReview[] {
  if (!validSchedulerTime(now) || !validSchedulerTime(todayStart) || todayStart % DAY !== 0 || now < todayStart || now >= todayStart + DAY) throw new Error("invalid_calendar");
  if (!Number.isSafeInteger(budget) || budget < 0 || budget > 200) throw new Error("invalid_budget");
  if (departureStart !== null && (!validSchedulerTime(departureStart) || departureStart % DAY !== 0)) throw new Error("invalid_departure");
  const seen = new Set<string>();
  const queue: (PlannedReview & { lastEventAt: number })[] = [];
  for (const item of items) {
    if (seen.has(item.id)) throw new Error("duplicate_review_item");
    seen.add(item.id);
    if (item.record.dueAt === null) continue;
    queue.push({ id: item.id, stage: item.record.stage, nominalDueAt: item.record.dueAt,
      effectiveDueAt: item.record.dueAt, pulledForward: false, lastEventAt: item.record.lastEventAt });
  }
  if (departureStart !== null && departureStart > todayStart && budget > 0) {
    const horizon = (departureStart - todayStart) / DAY;
    const windowStart = Math.max(todayStart, departureStart - 7 * DAY);
    const spacingFloor = Math.max(1, Math.floor(horizon * 0.1)) * DAY;
    const capacity = new Map<number, number>();
    const candidates = queue.filter(item => item.nominalDueAt >= departureStart)
      .sort((a, b) => a.stage - b.stage || a.nominalDueAt - b.nominalDueAt || a.id.localeCompare(b.id));
    for (const item of candidates) {
      for (let day = windowStart; day < departureStart; day += DAY) {
        if ((capacity.get(day) ?? 0) >= budget) continue;
        const at = Math.max(day, now, item.lastEventAt + spacingFloor);
        if (at >= day + DAY || at >= item.nominalDueAt) continue;
        item.effectiveDueAt = at;
        item.pulledForward = true;
        capacity.set(day, (capacity.get(day) ?? 0) + 1);
        break;
      }
    }
  }
  return queue.sort((a, b) => a.effectiveDueAt - b.effectiveDueAt || a.id.localeCompare(b.id))
    .map(item => ({ id: item.id, stage: item.stage, nominalDueAt: item.nominalDueAt,
      effectiveDueAt: item.effectiveDueAt, pulledForward: item.pulledForward }));
}

/**
 * An adapter must reconstruct the most recent exposure strictly before the
 * first production attempt, from complete server history (not v1 streaks).
 * This boundary function deliberately refuses incomplete/ambiguous history.
 */
export interface RecallObservation {
  attemptId: string;
  language: string;
  at: number;
  previousExposureAt: number | null;
  historyComplete: boolean;
  firstProductionAttempt: boolean;
  correct: boolean;
  assisted: boolean;
}

export function recallAfterThirtyDays(observations: readonly RecallObservation[], language: string, now: number) {
  if (!validSchedulerTime(now)) throw new Error("invalid_observation_time");
  const byId = new Map<string, RecallObservation>();
  const conflicts = new Set<string>();
  for (const observation of observations) {
    const old = byId.get(observation.attemptId);
    if (old && (old.language !== observation.language || old.at !== observation.at ||
        old.previousExposureAt !== observation.previousExposureAt || old.historyComplete !== observation.historyComplete ||
        old.firstProductionAttempt !== observation.firstProductionAttempt || old.correct !== observation.correct ||
        old.assisted !== observation.assisted)) conflicts.add(observation.attemptId);
    else if (!old) byId.set(observation.attemptId, observation);
  }
  let eligible = 0, successes = 0;
  for (const item of byId.values()) {
    if (conflicts.has(item.attemptId) || item.language !== language || !item.historyComplete ||
        !item.firstProductionAttempt || !validSchedulerTime(item.at) || item.at > now || item.at < now - 90 * DAY ||
        item.previousExposureAt === null || !validSchedulerTime(item.previousExposureAt) ||
        item.at - item.previousExposureAt < 30 * DAY) continue;
    eligible++;
    if (item.correct && !item.assisted) successes++;
  }
  return { eligible, successes, percentage: eligible >= 20 ? successes / eligible * 100 : null };
}
