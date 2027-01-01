import { isPratiqoNativeApp } from "./mobile/nativeBridge";

// The local marker only guards against carrying an opt-in to another account.
// Authorisation always comes from a verified session. Keep credentials and
// the subscription URL out of localStorage, navigation, analytics and logs.
export const ownerKey = "pratiqo:inbox-alerts:owner";
const url = "/api/inbox/alerts";
export type AlertSession = { id: string; token: string };
export type AlertConfig = { enabled: boolean; publicKey: string | null };

export function alertOwner(): string | null {
  try { return window.localStorage.getItem(ownerKey); } catch { return null; }
}

export function markAlertOwner(id: string) {
  // If device storage is blocked, don't leave an untracked subscription.
  window.localStorage.setItem(ownerKey, id);
}

export async function alertRequest(
  token: string,
  command?: { action: "status" | "subscribe" | "unsubscribe"; endpoint: string },
) {
  const response = await fetch(url, {
    method: command ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    keepalive: command?.action === "unsubscribe",
    headers: { Authorization: "Bearer " + token, ...(command ? { "Content-Type": "application/json" } : {}) },
    body: command && JSON.stringify(command),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("alerts_unavailable");
  return response.json() as Promise<Partial<AlertConfig & { subscribed: boolean }>>;
}

// Logout, auth-state updates and a newly mounted inbox can all notice the
// same stale endpoint. Only one revocation should run per endpoint.
const revoking = new Map<string, Promise<void>>();
export function detachAlerts(
  registration: ServiceWorkerRegistration, subscription: PushSubscription | null, previous?: AlertSession,
) {
  const endpoint = subscription?.endpoint ?? "";
  const running = revoking.get(endpoint);
  if (running) return running;
  const pending = revoke(registration, subscription, previous).finally(() => revoking.delete(endpoint));
  revoking.set(endpoint, pending);
  return pending;
}

async function revoke(
  registration: ServiceWorkerRegistration, subscription: PushSubscription | null, previous?: AlertSession,
) {
  // Local revocation is independent of server availability, including on sign-out.
  if (subscription && previous && previous.id === alertOwner()) {
    void alertRequest(previous.token, { action: "unsubscribe", endpoint: subscription.endpoint }).catch(() => {});
  }
  void registration.getNotifications?.({ tag: "pratiqo-inbox" })
    .then(items => items.forEach(item => item.close())).catch(() => {});
  const owner = alertOwner();
  if (subscription && !await subscription.unsubscribe() && await registration.pushManager.getSubscription()) {
    throw new Error("alerts_still_enabled");
  }
  if (owner && owner === alertOwner()) {
    try { window.localStorage.removeItem(ownerKey); } catch { /* Browser has already revoked the endpoint. */ }
  }
}

/** Invoked from auth changes without blocking profile hydration or logout.
 * Never send a previous device's URL with the incoming user's access token. */
export async function reconcileAlertOwner(actor: string | null, previous?: AlertSession) {
  if (typeof window === "undefined" || isPratiqoNativeApp() || !navigator.serviceWorker) return;
  const owner = alertOwner();
  if ((owner && owner === actor) || (!owner && !previous)) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration?.pushManager) return;
  const sub = await registration.pushManager.getSubscription();
  if (owner === alertOwner()) await detachAlerts(registration, sub, previous);
}
