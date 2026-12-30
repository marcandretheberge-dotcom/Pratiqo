/** Per-appointment consent and the allow-listed summary shared with a teacher. */
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { isGoal, MAX_PHRASE_LENGTH, MAX_PHRASES, type Goal, type PracticeChoice } from "@/lib/yopratiqo/practiceChoices";
import { assertSafeTeacherBridgeSummary } from "@/lib/yopratiqo/teacherBridgeSummary";
import type {
  CompanionBridgeSummary,
  LearningDifficultyTag,
  LearningShareConsentState,
  LearningSkillTag,
  YoPratiqoProgressSummary,
} from "@/lib/yopratiqo/teacherBridge";

/** Storable jsonb shape for the summary column. Mirrors the safe summary. */
export type BookingBridgeSummaryJson = {
  product: "YoPratiqo";
  discipline: string;
  courseTitle: string;
  /** What each finished lesson works on: a first line, then its details, one per line. */
  completedModules: string[];
  currentLevel: string | null;
  strengths: LearningSkillTag[];
  difficultyTags: LearningDifficultyTag[];
  /** What the learner ticked for this class. Absent from summaries agreed to before these choices existed. */
  goals?: Goal[];
  phrases?: string[];
  suggestedTeacherFocus: string[];
  companion: CompanionBridgeSummary | null;
};

/** Full row shape returned from `booking_yopratiqo_learning_summaries`. */
export type BookingTeacherBridgeRow = {
  id: string;
  booking_id: string;
  student_id: string;
  teacher_id: string;
  consent_granted: boolean;
  consent_granted_at: string | null;
  shared_language?: YoLearningLanguage | null;
  summary_version: string | null;
  summary: BookingBridgeSummaryJson | null;
  created_at: string;
  updated_at: string;
};

/**
 * Version token. Bump when the storable summary shape changes in a way
 * that requires reader migration. Older rows keep their original token.
 */
export const BOOKING_BRIDGE_SUMMARY_VERSION = "v2";

/**
 * The latest finished lessons one summary holds: enough to prepare a class, and short enough
 * for the learner to read before agreeing. Each holds what was worked on and a few details.
 */
export const MAX_SHARED_MODULES = 6;
export const MAX_SHARED_MODULE_LENGTH = 640;

/**
 * Top-level keys allowed inside the storable summary. Anything else is
 * stripped by `buildSafeBookingSummary` and rejected by the parser.
 */
export const ALLOWED_BOOKING_BRIDGE_SUMMARY_KEYS = [
  "product",
  "discipline",
  "courseTitle",
  "completedModules",
  "currentLevel",
  "strengths",
  "difficultyTags",
  "goals",
  "phrases",
  "suggestedTeacherFocus",
  "companion",
] as const satisfies readonly (keyof BookingBridgeSummaryJson)[];

/**
 * Validated client payload that the API route accepts.
 *
 * The booking_id, student_id, and teacher_id come from the URL + the
 * authenticated user — they are NEVER taken from the JSON body.
 */
export type ParsedClientConsentPayload = {
  consentGranted: boolean;
  /** The boxes the learner ticked. The route refuses any phrase that is not in their finished lessons. */
  choice: PracticeChoice;
};

export type ParseClientConsentResult =
  | { ok: true; value: ParsedClientConsentPayload }
  | { ok: false; reason: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function asStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

function asSkillTagArray(value: unknown): LearningSkillTag[] {
  const allowed: LearningSkillTag[] = [
    "greetings",
    "pronunciation",
    "listening",
    "vocabulary",
    "grammar",
    "culture",
    "conversation",
    "teacher_practice",
  ];
  const allowedSet = new Set<string>(allowed);
  if (!Array.isArray(value)) return [];
  const out: LearningSkillTag[] = [];
  for (const item of value) {
    if (typeof item === "string" && allowedSet.has(item)) {
      out.push(item as LearningSkillTag);
    }
  }
  return Array.from(new Set(out));
}

function asDifficultyTagArray(value: unknown): LearningDifficultyTag[] {
  const allowed: LearningDifficultyTag[] = [
    "needs_speaking_practice",
    "needs_listening_repetition",
    "needs_pronunciation_support",
    "needs_vocabulary_review",
    "needs_cultural_context",
    "not_enough_signal",
  ];
  const allowedSet = new Set<string>(allowed);
  if (!Array.isArray(value)) return [];
  const out: LearningDifficultyTag[] = [];
  for (const item of value) {
    if (typeof item === "string" && allowedSet.has(item)) {
      out.push(item as LearningDifficultyTag);
    }
  }
  return Array.from(new Set(out));
}

function asCompanion(value: unknown): CompanionBridgeSummary | null {
  if (!isPlainObject(value)) return null;
  const id = asString(value.companionId, 64);
  const name = asString(value.companionName, 64);
  const stage = asString(value.stageName, 64);
  const stageIndex = typeof value.stageIndex === "number" && Number.isFinite(value.stageIndex)
    ? Math.max(0, Math.floor(value.stageIndex))
    : 0;
  const progressPercent = typeof value.progressPercent === "number" && Number.isFinite(value.progressPercent)
    ? Math.max(0, Math.min(100, Math.floor(value.progressPercent)))
    : 0;
  if (!id || !name || !stage) return null;
  return {
    companionId: id,
    companionName: name,
    stageName: stage,
    stageIndex,
    progressPercent,
  };
}

/**
 * Convert a `YoPratiqoProgressSummary` (or any client-provided JSON-shaped
 * object) into the strict storable jsonb shape. Drops every key that is
 * not on the allow-list, including any forbidden raw-data key. The output
 * is then re-validated by `assertSafeTeacherBridgeSummary` for defense in
 * depth.
 */
export function buildSafeBookingSummary(
  input: YoPratiqoProgressSummary | Record<string, unknown>,
): BookingBridgeSummaryJson {
  const src = input as Record<string, unknown>;
  const safe: BookingBridgeSummaryJson = {
    product: "YoPratiqo",
    discipline: asString(src.discipline, 80) ?? "Languages",
    courseTitle: asString(src.courseTitle, 120) ?? "YoPratiqo course",
    completedModules: asStringArray(src.completedModules, MAX_SHARED_MODULES, MAX_SHARED_MODULE_LENGTH),
    currentLevel: asString(src.currentLevel, 32),
    strengths: asSkillTagArray(src.strengths),
    difficultyTags: asDifficultyTagArray(src.difficultyTags),
    goals: Array.isArray(src.goals) ? [...new Set(src.goals.filter(isGoal))] : [],
    phrases: asStringArray(src.phrases, MAX_PHRASES, MAX_PHRASE_LENGTH),
    suggestedTeacherFocus: asStringArray(src.suggestedTeacherFocus, 5, 160),
    companion: asCompanion(src.companion),
  };

  // Defense in depth: ensure no forbidden key sneaks through the recursive
  // walk inside the runtime guard. `safe` has only the allow-listed keys
  // by construction; this assertion is the contract test.
  assertSafeTeacherBridgeSummary(safe);
  return safe;
}

/**
 * The server builds the shared content. The learner says yes or no, and which boxes they ticked.
 * A list that can't be read is refused whole: nothing is shared that they did not see.
 */
export function parseClientConsentPayload(body: unknown): ParseClientConsentResult {
  if (!isPlainObject(body)) {
    return { ok: false, reason: "Body must be a JSON object" };
  }

  if (![true, false, "true", "false"].includes(body.consent_granted as boolean | string)) {
    return { ok: false, reason: "Explicit consent is required" };
  }
  // Older clients may include a locally prepared summary. No client can supply
  // the contents or version of a teacher-visible record.
  if (body.summary != null) {
    return { ok: false, reason: "Only the booking consent can be submitted" };
  }
  const { goals = [], phrases = [], lessons = false } = body;
  if (!Array.isArray(goals) || !goals.every(isGoal) || typeof lessons !== "boolean"
    || !Array.isArray(phrases) || phrases.length > MAX_PHRASES || !phrases.every(phrase => typeof phrase === "string")) {
    return { ok: false, reason: "Unreadable choices" };
  }
  return {
    ok: true,
    value: {
      consentGranted: body.consent_granted === true || body.consent_granted === "true",
      choice: { goals: [...new Set(goals)], phrases: [...new Set(phrases)], lessons },
    },
  };
}

/**
 * Convenience: project a `BookingTeacherBridgeRow` into the
 * `LearningShareConsentState` the bridge components consume.
 */
export function rowToConsentState(row: BookingTeacherBridgeRow): LearningShareConsentState {
  return {
    status: row.consent_granted ? "granted" : "revoked",
    grantedAt: row.consent_granted_at,
    revokedAt: row.consent_granted ? null : row.updated_at,
    scope: "summary_only",
    teacherId: row.teacher_id,
    bookingId: row.booking_id,
  };
}
