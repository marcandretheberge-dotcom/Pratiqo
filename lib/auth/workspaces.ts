import { hasStudentOnboardingConsent } from "./studentOnboardingConsent";

type Profile = Parameters<typeof hasStudentOnboardingConsent>[0] & {
  role?: string | null;
  companion_chosen?: boolean | null;
};

// URL selects a view, never a permission. Shared bookings still authorize
// by the participants on the booking, not by this selection.
const learnerPages = new Set([
  "/student/search", "/student/progress", "/student/learners", "/student/payments",
  "/student/packages", "/student/group-sessions",
]);

export function learnerReady(profile: Profile | null | undefined) {
  return profile?.companion_chosen === true && hasStudentOnboardingConsent(profile);
}

export function mayEnrollTeacher(profile: Profile | null, body: Record<string, unknown>) {
  return profile?.role === "student" && learnerReady(profile) && body.addTeaching === true &&
    typeof body.name === "string" && body.name.trim().length >= 2 && body.name.trim().length <= 120 &&
    body.independentStatusAccepted === true && body.taxResponsibilityAccepted === true &&
    body.profileAccuracyAccepted === true && body.privateProfileAccepted === true &&
    body.tax_status_acknowledged === true && body.no_exclusivity_acknowledged === true &&
    body.no_income_guarantee_acknowledged === true;
}

// Shown right after paying for a lesson, so always on the learning side.
const learnerReceipts = new Set(["/booking/success", "/packages/planned/success"]);

export function teacherLearningPage(path: string | null) {
  return path === "/learn" || learnerReceipts.has(path ?? "") || path === "/student/choose-companion" || learnerPages.has(path ?? "");
}

export function workspaceRedirect(profile: Profile, path: string) {
  if (profile.role === "teacher") {
    if (path === "/teach") return "/dashboard";
    if (path === "/student/choose-companion" && profile.companion_chosen) return "/learn";
    if (learnerPages.has(path) && !learnerReady(profile)) return "/learn";
    if (path.startsWith("/student") && !teacherLearningPage(path)) return "/dashboard";
  }
  if (profile.role === "student" && path === "/learn") return "/dashboard";
  if (profile.role === "student" && path === "/teach" && !learnerReady(profile)) return "/dashboard";
  if (profile.role !== "teacher" && profile.role !== "student" &&
      (path === "/learn" || path === "/teach")) return "/dashboard";
  return null;
}

export function workspaceLinks(role: string | null | undefined, path: string | null) {
  // Learners keep their usual menu and get the discreet BecomeTeacherLink.
  if (role !== "teacher") return null;
  return { learning: teacherLearningPage(path), learn: "/learn", teach: "/dashboard" };
}
