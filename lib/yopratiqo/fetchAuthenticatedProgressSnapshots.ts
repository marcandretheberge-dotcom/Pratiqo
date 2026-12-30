/**
 * Browser-side fetch for the authenticated student's YoPratiqo snapshots.
 *
 * Returns `null` when signed out or the request fails (caller should fall
 * back to Intro-first defaults). Returns `[]` when signed in with no rows.
 */

import { getSupabaseClient } from "@/lib/supabase";
import type { YoLearningLanguage } from "@/lib/yo/config/languages";
import { suggestPhrases } from "@/lib/yopratiqo/deviceSuggestions";
import type { PracticeOffer } from "@/lib/yopratiqo/practiceChoices";
import type { ProgressSnapshotRow } from "@/lib/yopratiqo/progressSnapshotPersistence";

export async function fetchAuthenticatedProgressSnapshots(): Promise<
  ProgressSnapshotRow[] | null
> {
  try {
    const supabase = getSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) return null;

    const res = await fetch("/api/yo/progress", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;

    const body = (await res.json().catch(() => ({}))) as {
      snapshots?: ProgressSnapshotRow[];
    };
    return Array.isArray(body.snapshots) ? body.snapshots : [];
  } catch {
    return null;
  }
}

/** What the learner can choose from, by the server's own list, with this device's suggestions first. Nothing is chosen yet. */
export type BookingPreview = PracticeOffer & { suggestions: string[] };

/** The booking preview uses the same server projection as the eventual share. */
export async function fetchBookingModulePreview(language: YoLearningLanguage, locale: string, signal: AbortSignal): Promise<BookingPreview | null> {
  const { data: { session } } = await getSupabaseClient().auth.getSession();
  if (!session?.access_token) return null;
  const response = await fetch(`/api/yo/progress?bridgeLanguage=${encodeURIComponent(language)}&locale=${encodeURIComponent(locale)}`, {
    headers: { Authorization: `Bearer ${session.access_token}` }, signal, cache: "no-store",
  });
  if (!response.ok) return null;
  const offer: PracticeOffer = await response.json();
  return Array.isArray(offer.modules) && Array.isArray(offer.choices) && typeof offer.revision === "string"
    ? { ...offer, suggestions: suggestPhrases(language, session.user.id, offer.choices) } : null;
}
