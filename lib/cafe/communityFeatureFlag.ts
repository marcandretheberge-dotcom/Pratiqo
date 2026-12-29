import { isCafeV1Enabled } from "./featureFlag";

/** Separate release gate: the community migration must land before this flag is enabled. */
export function isCafeCommunityEnabled(): boolean {
  return isCafeV1Enabled() && process.env.CAFE_COMMUNITY_ENABLED?.trim().toLowerCase() === "true";
}

/** Disabled until the people-first migration and its private photo bucket are reviewed. */
export function isCafePeopleEnabled(): boolean {
  return isCafeCommunityEnabled() && process.env.CAFE_PEOPLE_ENABLED === "true";
}

/** "Something is waiting" emails: off until their migration, scheduler and sending are approved. */
export function isCafeUnreadEmailEnabled(): boolean {
  return isCafePeopleEnabled() && process.env.CAFE_UNREAD_EMAIL_ENABLED === "true";
}
