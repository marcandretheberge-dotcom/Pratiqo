/**
 * Per-user YoPratiqo progress snapshot persistence — typed shapes + server
 * sanitization.
 *
 * What this file provides
 * -----------------------
 *   • `ProgressSnapshotRow` — the row shape stored in
 *     `public.yopratiqo_progress_snapshots`.
 *   • `parseProgressSnapshotPayload(unknown)` — validates the JSON body
 *     the student client POSTs to the progress API. Rejects malformed
 *     payloads, rejects any forbidden raw-quiz field, strips unknown
 *     top-level keys, and never trusts a client-provided user_id.
 *   • `buildSnapshotInsert(input, userId)` — converts a sanitized payload
 *     into the row shape ready for upsert. The `user_id` always comes from
 *     the authenticated session, never from the client.
 *   • `summarizeSnapshotsForBridge(rows)` — projects the user's own
 *     snapshots into a `BookingBridgeSummaryJson` ready to persist on
 *     `booking_yopratiqo_learning_summaries.summary`. Idempotent.
 *
 * Privacy contract
 * ----------------
 *   • Same deny-list as the teacher bridge: `FORBIDDEN_TEACHER_BRIDGE_FIELDS`
 *     is the single source of truth — if a name is forbidden on the
 *     teacher surface, it is forbidden on the persistence surface too.
 *   • The progress table itself has NO `summary jsonb` and NO free-form
 *     metadata column. The sanitizer also rejects unknown top-level keys
 *     so a future client cannot smuggle a hidden payload through.
 *   • Teachers never read this table — see migration 078. The only
 *     teacher-visible path is the consent-gated summary on
 *     `booking_yopratiqo_learning_summaries`, which itself goes through
 *     `lib/yopratiqo/teacherBridgeBookingPersistence.ts`.
 */

import { learningLanguages, type YoLearningLanguage } from "@/lib/yo/config/languages";
import { bridgeCourseIds } from "./bookingBridgeLanguage";
import {
  FORBIDDEN_TEACHER_BRIDGE_FIELDS,
} from "@/lib/yopratiqo/teacherBridgeSummary";
import {
  type BookingBridgeSummaryJson,
  buildSafeBookingSummary,
} from "@/lib/yopratiqo/teacherBridgeBookingPersistence";
import type {
  LearningDifficultyTag,
  LearningSkillTag,
} from "@/lib/yopratiqo/teacherBridge";

/** Schema version token stored on every snapshot row. */
export const PROGRESS_SNAPSHOT_VERSION = "yopratiqo-progress-v1";

/** Narrow allow-list of progress lifecycle states, mirrored in the SQL CHECK. */
export const PROGRESS_STATES = ["started", "completed", "reviewed"] as const;
export type ProgressState = (typeof PROGRESS_STATES)[number];

/** Narrow allow-list of opaque score bands (no numeric score is ever stored). */
export const SCORE_BANDS = [
  "needs_practice",
  "developing",
  "solid",
  "confident",
] as const;
export type ScoreBand = (typeof SCORE_BANDS)[number];

/**
 * The DB row shape returned from `public.yopratiqo_progress_snapshots`.
 * Mirrors migration 078 exactly.
 */
export type ProgressSnapshotRow = {
  id: string;
  user_id: string;
  course_id: string;
  module_id: string;
  module_title: string;
  discipline: string;
  level_label: string | null;
  completed_at: string | null;
  last_activity_at: string;
  progress_state: ProgressState;
  skill_tags: LearningSkillTag[];
  difficulty_tags: LearningDifficultyTag[];
  score_band: ScoreBand | null;
  companion_stage: string | null;
  summary_version: string;
  created_at: string;
  updated_at: string;
};

/**
 * Allow-list of top-level keys the client may set when POSTing a snapshot.
 * The server NEVER reads `user_id` from the body — it always comes from
 * the authenticated session.
 */
export const ALLOWED_PROGRESS_SNAPSHOT_KEYS = [
  "course_id",
  "module_id",
  "module_title",
  "discipline",
  "level_label",
  "progress_state",
  "skill_tags",
  "difficulty_tags",
  "score_band",
  "companion_stage",
] as const;

const ALLOWED_KEYS_SET = new Set<string>(ALLOWED_PROGRESS_SNAPSHOT_KEYS);

/**
 * Validated client payload that the progress API route accepts.
 *
 * Note: there is intentionally no `user_id` field — the API route forces
 * it from `auth.getUser()`.
 */
export type ParsedProgressSnapshotPayload = {
  courseId: string;
  moduleId: string;
  moduleTitle: string;
  discipline: string;
  levelLabel: string | null;
  progressState: ProgressState;
  skillTags: LearningSkillTag[];
  difficultyTags: LearningDifficultyTag[];
  scoreBand: ScoreBand | null;
  companionStage: string | null;
};

export type ParseProgressSnapshotResult =
  | { ok: true; value: ParsedProgressSnapshotPayload }
  | { ok: false; reason: string };

const MAX_ID_LENGTH = 96;
const MAX_TITLE_LENGTH = 160;
const MAX_DISCIPLINE_LENGTH = 64;
const MAX_LEVEL_LENGTH = 32;
const MAX_COMPANION_STAGE_LENGTH = 64;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

/** Identifiers must be exact catalog keys, never truncated to a different key. */
function asId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_ID_LENGTH ? trimmed : null;
}

function asEnumString<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  if (typeof value !== "string") return null;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/**
 * Parse + validate the JSON body the student client POSTs to the progress
 * API route. Hard-rejects any forbidden raw-quiz key. Silently strips
 * unknown top-level keys (defense in depth). Never trusts a client
 * `user_id`.
 */
export function parseProgressSnapshotPayload(
  body: unknown,
): ParseProgressSnapshotResult {
  if (!isPlainObject(body)) {
    return { ok: false, reason: "Body must be a JSON object" };
  }

  // Hard reject: any forbidden raw-quiz key in the client payload makes
  // the request invalid (don't silently strip — we want to catch broken
  // callers loudly).
  for (const key of Object.keys(body)) {
    if (FORBIDDEN_TEACHER_BRIDGE_FIELDS.includes(key)) {
      return {
        ok: false,
        reason: `body contains forbidden raw-data key: ${key}`,
      };
    }
  }

  // Soft strip: drop any unknown top-level key, INCLUDING any attempt to
  // set `user_id` from the client. The route uses auth.getUser() instead.
  const filtered: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (ALLOWED_KEYS_SET.has(key)) filtered[key] = value;
  }

  const courseId = asId(filtered.course_id);
  const moduleId = asId(filtered.module_id);
  const moduleTitle = asString(filtered.module_title, MAX_TITLE_LENGTH);
  const discipline = asString(filtered.discipline, MAX_DISCIPLINE_LENGTH);

  if (!courseId) return { ok: false, reason: "course_id is required" };
  if (!moduleId) return { ok: false, reason: "module_id is required" };
  if (!moduleTitle) return { ok: false, reason: "module_title is required" };
  if (!discipline) return { ok: false, reason: "discipline is required" };

  const progressState =
    asEnumString(filtered.progress_state, PROGRESS_STATES) ?? "started";
  const levelLabel = asString(filtered.level_label, MAX_LEVEL_LENGTH);
  const companionStage = asString(
    filtered.companion_stage,
    MAX_COMPANION_STAGE_LENGTH,
  );

  return {
    ok: true,
    value: {
      courseId,
      moduleId,
      moduleTitle,
      discipline,
      levelLabel,
      progressState,
      // A learner marking an activity does not establish assessed proficiency.
      skillTags: [],
      difficultyTags: ["not_enough_signal"],
      scoreBand: null,
      companionStage,
    },
  };
}

/**
 * Build the row payload for `yopratiqo_progress_snapshots` upsert. The
 * `user_id` is supplied by the API route from `auth.getUser()` and is
 * intentionally a separate argument — never read from the client body.
 */
export function buildSnapshotInsert(
  input: ParsedProgressSnapshotPayload,
  userId: string,
): Omit<ProgressSnapshotRow, "id" | "created_at" | "updated_at"> {
  const now = new Date().toISOString();
  return {
    user_id: userId,
    course_id: input.courseId,
    module_id: input.moduleId,
    module_title: input.moduleTitle,
    discipline: input.discipline,
    level_label: input.levelLabel,
    completed_at: input.progressState === "completed" ? now : null,
    last_activity_at: now,
    progress_state: input.progressState,
    skill_tags: input.skillTags,
    difficulty_tags: input.difficultyTags,
    score_band: input.scoreBand,
    companion_stage: input.companionStage,
    summary_version: PROGRESS_SNAPSHOT_VERSION,
  };
}

/** Lifecycle snapshots record activity. Even older scored-looking rows are self-reports. */
export function summarizeSnapshotsForBridge(
  rows: readonly Pick<ProgressSnapshotRow, "last_activity_at" | "module_title" | "progress_state" | "course_id">[],
  language: YoLearningLanguage,
): BookingBridgeSummaryJson | null {
  const courses = bridgeCourseIds[language];
  const completed = rows
    .filter(row => courses.includes(row.course_id) && (row.progress_state === "completed" || row.progress_state === "reviewed"))
    .sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at));
  if (!completed.length) return null;

  return buildSafeBookingSummary({
    discipline: language,
    courseTitle: learningLanguages[language].name.fr,
    completedModules: completed.map(row => row.module_title),
    currentLevel: null,
    strengths: [],
    difficultyTags: ["not_enough_signal"],
    suggestedTeacherFocus: [],
    lastActivityDate: completed[0].last_activity_at,
    companion: null,
  });
}
