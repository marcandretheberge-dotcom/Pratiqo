/**
 * Sending a learner's choices right after they book. Browser only.
 *
 * Sharing never decides whether a booking or a payment goes through. The choice is kept in this tab until
 * the server confirms it, so the next page can say what really happened and offer to try again.
 */
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { isGoal, practiceToShare, samePractice, type PracticeChoice, type PracticeOffer } from "./practiceChoices";

const KEY = "pratiqo.practice-share.v1";
/** A slow server must not hold back the payment page. */
const PATIENCE_MS = 6000;

type Pending = { bookingId: string; owner: string; choice: PracticeChoice };

/** The choice this person made for this booking, when the server has not confirmed it. */
export function pendingShare(bookingId: string, owner: string): PracticeChoice | null {
  try {
    const pending = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Pending> | null, choice = pending?.choice;
    if (!choice || pending.bookingId !== bookingId || pending.owner !== owner) return null;
    if (!Array.isArray(choice.goals) || !choice.goals.every(isGoal) || !Array.isArray(choice.phrases) || !choice.phrases.every(phrase => typeof phrase === "string")) return null;
    return { goals: choice.goals, phrases: choice.phrases, lessons: choice.lessons === true };
  } catch { return null; }
}

/** Whether a choice for this booking is still waiting, without reading whose it is. */
export function isShareWaiting(bookingId: string): boolean {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null")?.bookingId === bookingId; } catch { return false; }
}

export function rememberShare(pending: Pending): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(pending)); } catch { /* No storage: the page still shows the real status. */ }
}

export function forgetPendingShare(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* No storage: nothing was kept. */ }
}

/** Sends nothing without the learner's yes to the exact list. Never throws, and never waits long. */
export async function sharePractice({ consentGranted, bookingId, owner, accessToken, language, locale, offer, choice }: Pending & {
  consentGranted: boolean; accessToken: string; language: YoLearningLanguage; locale: string; offer: PracticeOffer;
}): Promise<void> {
  if (!consentGranted) return;
  rememberShare({ bookingId, owner, choice });
  try {
    const response = await fetch(`/api/bookings/${bookingId}/yopratiqo-bridge`, {
      method: "POST", signal: AbortSignal.timeout(PATIENCE_MS),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ consent_granted: consentGranted, language, locale, revision: offer.revision, ...choice }),
    });
    const shared = response.ok ? (await response.json()).shared : null;
    if (shared && samePractice(shared, practiceToShare(choice, offer))) forgetPendingShare();
  } catch { /* Kept in this tab: the confirmation page says so and offers to try again. */ }
}
