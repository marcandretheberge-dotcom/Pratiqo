import {
  sanitizeAdminRedirectPath,
  sanitizeRelativeRedirectPath,
} from "@/lib/auth/redirects";
import {
  needsOnboardingRoleChoice,
  ONBOARDING_ROLE_CHOICE_PATH,
  resolveRoleChoiceRedirectPath,
} from "@/lib/auth/onboardingRoleChoice";
import { hasTeacherOnboardingIntent } from "@/lib/auth/teacherOnboardingIntent";
import type { PreAuthOnboardingIntent } from "@/lib/auth/preAuthOnboardingIntent";
import { hasStudentOnboardingConsent } from "@/lib/auth/studentOnboardingConsent";
import { learnerReturn } from "@/lib/auth/workspaces";

export type ProfileRole = "student" | "teacher" | "admin";

export type PostAuthRedirectOptions = {
  /** When set, pre-auth role was already chosen — never funnel to choose-role again. */
  preAuthIntentConsumed?: PreAuthOnboardingIntent | null;
};

export function resolvePostAuthRedirect(
  role: ProfileRole,
  profile: {
    teacher_onboarding_complete?: boolean | null;
    companion_chosen?: boolean | null;
    student_onboarding_consent_completed_at?: string | null;
    student_onboarding_consent_version?: string | null;
    dashboard?: unknown;
  },
  nextPath?: string | null,
  options?: PostAuthRedirectOptions,
): string {
  const safeNext = sanitizeRelativeRedirectPath(nextPath);

  if (role === "admin") {
    return sanitizeAdminRedirectPath(safeNext) ?? "/admin";
  }

  // Teaching never closes the learning side: their lessons, payments and
  // learner profiles open directly, even while a teaching profile is unfinished.
  const learning = role === "teacher" ? learnerReturn(profile, safeNext) : null;
  if (learning) return learning;

  if (options?.preAuthIntentConsumed) {
    if (role === "teacher") {
      if (safeNext?.startsWith("/onboarding/teacher")) return safeNext;
      if (safeNext?.startsWith("/student")) return "/dashboard";
      if (!profile.teacher_onboarding_complete) return "/onboarding/teacher";
      return safeNext ?? "/dashboard";
    }
    if (profile.companion_chosen !== true) {
      return safeNext === "/student/choose-companion" ? safeNext : "/student/choose-companion";
    }
    if (!hasStudentOnboardingConsent(profile)) {
      return safeNext === "/student/consent" ? safeNext : "/student/consent";
    }
    return safeNext ?? "/dashboard";
  }

  if (needsOnboardingRoleChoice({ role, ...profile })) {
    if (safeNext === ONBOARDING_ROLE_CHOICE_PATH || safeNext?.startsWith(`${ONBOARDING_ROLE_CHOICE_PATH}?`)) {
      return safeNext;
    }
    const teacherIntent = hasTeacherOnboardingIntent(null, safeNext);
    return resolveRoleChoiceRedirectPath(null, safeNext, teacherIntent ? "teacher" : null);
  }

  if (role === "teacher") {
    if (safeNext?.startsWith("/onboarding/teacher")) return safeNext;
    if (safeNext?.startsWith("/student")) return "/dashboard";
    if (!profile.teacher_onboarding_complete) return "/onboarding/teacher";
    return safeNext ?? "/dashboard";
  }
  if (profile.companion_chosen !== true) return "/student/choose-companion";
  if (!hasStudentOnboardingConsent(profile)) return "/student/consent";
  return safeNext ?? "/dashboard";
}
