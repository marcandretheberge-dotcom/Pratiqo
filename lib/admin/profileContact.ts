import { isUuidString } from "@/lib/uuid";

export type ContactProfile = {
  id: string;
  role?: string | null;
  is_active?: boolean | null;
  deletion_requested_at?: string | null;
  deactivated_at?: string | null;
  deleted_at?: string | null;
  anonymized_at?: string | null;
};

// Presentation only. The messaging service rechecks account eligibility,
// admin privileges and the booking participants before any delivery.
export function contactProfileId(profile: ContactProfile | undefined): string | null {
  if (
    !profile ||
    (profile.role !== "student" && profile.role !== "teacher") ||
    profile.is_active === false ||
    profile.deletion_requested_at ||
    profile.deactivated_at ||
    profile.deleted_at ||
    profile.anonymized_at ||
    !isUuidString(profile.id)
  ) return null;
  return profile.id.trim();
}

export function adminComposeHref(recipient: string | null, booking?: string): string | null {
  if (!recipient || !isUuidString(recipient)) return null;
  const query = new URLSearchParams({ recipient: recipient.trim() });
  if (booking !== undefined) {
    if (!isUuidString(booking)) return null;
    query.set("booking", booking.trim());
  }
  return `/admin/messages?${query.toString()}`;
}
