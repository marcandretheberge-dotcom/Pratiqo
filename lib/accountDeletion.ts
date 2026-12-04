import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const ACTIVE_BOOKING_STATUSES = ["pending_payment", "confirmed"] as const;
const ACTIVE_GROUP_SESSION_STATUSES = ["open", "confirmed"] as const;
const ACTIVE_GROUP_REGISTRATION_STATUSES = ["confirmed"] as const;

type DeletionResult = {
  activeBookingsPending: boolean;
};

export async function getTeacherIdForUser(userId: string): Promise<string | null> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.from("teachers").select("id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Account booking verification unavailable");
  return typeof data?.id === "string" ? data.id : null;
}

export async function hasActiveBookings(userId: string): Promise<boolean> {
  const admin = getSupabaseAdmin();
  const teacherId = await getTeacherIdForUser(userId);

  const studentBookings = admin
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("student_id", userId)
    .in("status", [...ACTIVE_BOOKING_STATUSES]);

  const teacherBookings = teacherId
    ? admin
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("teacher_id", teacherId)
        .in("status", [...ACTIVE_BOOKING_STATUSES])
    : null;

  const groupRegistrations = admin
    .from("group_registrations")
    .select("id", { count: "exact", head: true })
    .eq("student_id", userId)
    .in("status", [...ACTIVE_GROUP_REGISTRATION_STATUSES]);

  const groupSessions = teacherId
    ? admin
        .from("group_sessions")
        .select("id", { count: "exact", head: true })
        .eq("teacher_id", teacherId)
        .in("status", [...ACTIVE_GROUP_SESSION_STATUSES])
    : null;

  const [studentRes, teacherRes, groupRegistrationRes, groupSessionRes] = await Promise.all([
    studentBookings,
    teacherBookings,
    groupRegistrations,
    groupSessions,
  ]);

  if ([studentRes, teacherRes, groupRegistrationRes, groupSessionRes].some(result => result !== null && (result.error || result.count === null))) {
    throw new Error("Account booking verification unavailable");
  }
  return Boolean(
    (studentRes.count ?? 0) > 0 ||
      ((teacherRes && (teacherRes.count ?? 0) > 0) ?? false) ||
      (groupRegistrationRes.count ?? 0) > 0 ||
      ((groupSessionRes && (groupSessionRes.count ?? 0) > 0) ?? false),
  );
}

export async function deactivatePublicPresence(userId: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  await admin
    .from("profiles")
    .update({
      is_active: false,
      deactivated_at: now,
      updated_at: now,
    })
    .eq("id", userId);

  await admin
    .from("teachers")
    .update({
      is_public: false,
      deactivated_at: now,
      updated_at: now,
    })
    .eq("user_id", userId);
}

export async function requestAccountDeletion(userId: string): Promise<DeletionResult> {
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const activeBookingsPending = await hasActiveBookings(userId);

  // Read the existing request marker so a retry cannot move the first
  // deletion-request date forward (retention must never rely on a retry).
  const readProfile = async () => {
    const { data, error } = await admin.from("profiles")
      .select("id,is_active,deactivated_at,deletion_requested_at").eq("id", userId).maybeSingle();
    if (error || !data) throw new Error("Account deletion request unavailable");
    return data;
  };
  const profile = await readProfile();
  const firstRequest = profile.deletion_requested_at == null;
  let update = admin.from("profiles").update({
    is_active: false,
    deactivated_at: profile.deactivated_at ?? now,
    ...(firstRequest ? { deletion_requested_at: now } : {}),
    updated_at: now,
  }).eq("id", userId);
  // Two concurrent first requests cannot overwrite one another's marker.
  if (firstRequest) update = update.is("deletion_requested_at", null);
  const { data: saved, error: profileError } = await update.select("id,is_active,deletion_requested_at").maybeSingle();
  if (profileError) throw new Error("Account deletion request unavailable");
  const verified = saved ?? await readProfile();
  if (verified.is_active !== false || !verified.deletion_requested_at) {
    throw new Error("Account deletion request unavailable");
  }

  // This is a separate existing write: report failure honestly, and let a
  // retry repair the teacher visibility without changing the first marker.
  const { error: teacherError } = await admin.from("teachers").update({
    is_public: false,
    deactivated_at: now,
    updated_at: now,
  }).eq("user_id", userId);
  if (teacherError) throw new Error("Account deletion request unavailable");

  // A recorded request is not proof of erasure. Historical financial,
  // booking, dispute and message records still require retention review.
  return { activeBookingsPending };
}

export async function anonymizeProfileIfSafe(_userId: string): Promise<{ skipped: true }> {
  // V1 intentionally does not anonymize automatically. Data retention rules
  // need an admin/legal review before personal fields are stripped.
  return { skipped: true };
}
