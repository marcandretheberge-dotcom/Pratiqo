/**
 * Browser calls to /api/yo/travel. Every failure returns null: the screen
 * then says the account could not be reached and writes nothing.
 * Signed-out learners, and builds without NEXT_PUBLIC_YO_TRAVEL_SERVER_ENABLED,
 * stay on the device ledger exactly as before.
 */
import { getSupabaseClient } from "@/lib/supabase";
import { parseTravelState, type TravelAction, type TravelState } from "./travelAccount";
import type { Destination } from "./travelPoints";
import type { TravelApi } from "./travelSync";

export const travelServerEnabled = () => process.env.NEXT_PUBLIC_YO_TRAVEL_SERVER_ENABLED === "true";

export type TravelSession = { token: string; owner: string };

export async function travelSession(): Promise<TravelSession | null> {
  if (!travelServerEnabled()) return null;
  try {
    const { data: { session } } = await getSupabaseClient().auth.getSession();
    return session?.access_token && session.user?.id && !session.user.is_anonymous
      ? { token: session.access_token, owner: session.user.id } : null;
  } catch {
    return null;
  }
}

async function call(session: TravelSession, destination: Destination, init?: { action: TravelAction; stop: string }): Promise<TravelState | null> {
  try {
    const response = await fetch(init ? "/api/yo/travel" : `/api/yo/travel?destination=${encodeURIComponent(destination.id)}`, {
      method: init ? "POST" : "GET",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(12_000),
      headers: { Authorization: `Bearer ${session.token}`, ...(init ? { "Content-Type": "application/json" } : {}) },
      body: init ? JSON.stringify({ action: init.action, destination: destination.id, stop: init.stop }) : undefined,
    });
    if (!response.ok) return null;
    return parseTravelState(await response.json(), destination);
  } catch {
    return null;
  }
}

export const travelApi = (session: TravelSession): TravelApi => ({
  open: destination => call(session, destination),
  act: (action, destination, stop) => call(session, destination, { action, stop }),
});
