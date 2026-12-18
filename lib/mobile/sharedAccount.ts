import type { SupabaseClient } from "@supabase/supabase-js";

declare global {
  interface Window {
    __PRATIQO_ACCOUNT_V1__?: string;
  }
}

// Supabase allows the apex HTTPS domain, not the app's private URL scheme.
export const accountCallback = "https://pratiqo.ca/auth/callback/mobile";

export function sharedAccountEnabled() {
  return typeof window !== "undefined" && window.top === window &&
    !!window.__PRATIQO_ACCOUNT_V1__ && !!window.ReactNativeWebView;
}

// Only the provider sheet runs outside the web session. The PKCE verifier
// remains in this browser's cookie store for the normal server callback.
export function authorizeAccount(url: string, redirect: string): Promise<void> {
  const callback = new URL(redirect);
  if (!sharedAccountEnabled() || callback.origin !== window.location.origin ||
      callback.pathname !== "/auth/callback" || callback.username || callback.password) {
    throw new Error("Invalid account return");
  }
  const attempt = crypto.randomUUID();
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => finish("timeout"), 180000);
    function finish(status: string, code?: string) {
      window.clearTimeout(timer);
      window.removeEventListener("pratiqo:account-result", result);
      window.removeEventListener("pagehide", cancel);
      if (status === "ok" && code && /^[A-Za-z0-9_-]{10,2048}$/.test(code)) {
        callback.searchParams.set("code", code);
        window.location.replace(callback.href);
      } else if (status !== "cancel") {
        reject(new Error("Sign-in did not complete"));
        return;
      }
      resolve();
    }
    function cancel() { finish("cancel"); }
    function result(event: Event) {
      const detail = (event as CustomEvent).detail;
      if (detail?.attempt === attempt) finish(detail.status, detail.code);
    }
    window.addEventListener("pratiqo:account-result", result);
    window.addEventListener("pagehide", cancel, { once: true });
    window.ReactNativeWebView!.postMessage(JSON.stringify({ type: "account.authorize", attempt, url, nonce: window.__PRATIQO_ACCOUNT_V1__ }));
  });
}

// The active web client alone owns session renewal. A non-secret local
// partition key is not an auth token and cannot grant backend access.
export function watchAccount(client: SupabaseClient, syncEnabled = false) {
  let generation = 0;
  let disposed = false;
  let timer: number | undefined;
  let confirmed: string | undefined;
  // Opt-in for a disposable review database only. Never transfer an access token to native.
  const active = () => !document.hidden && !disposed;
  async function syncTickets(event: Event) {
    const detail = (event as CustomEvent).detail;
    const scope = confirmed;
    if (!syncEnabled || !active() || !scope || detail?.scope !== scope ||
      typeof detail.attempt !== "string" || !/^[a-f0-9-]{36}$/.test(detail.attempt) ||
      !Array.isArray(detail.tickets) || detail.tickets.length > 112 ||
      !detail.tickets.every((ticket:unknown)=>typeof ticket==="string" && /^(flight|trip):[a-z0-9:-]{1,90}$/.test(ticket))) return;
    const version = generation;
    let entries:unknown = null;
    try {
      const result = await client.rpc("yo_review_travel_sync", {p_scope:scope,p_tickets:detail.tickets});
      if(!result.error) entries=result.data;
    }catch { /* Leave the offline ledger untouched when the review server is unreachable. */ }
    if(active() && version===generation && scope===confirmed)
      window.ReactNativeWebView?.postMessage(JSON.stringify({type:"wallet.receipt",scope,attempt:detail.attempt,entries,nonce:window.__PRATIQO_ACCOUNT_V1__}));
  }
  function publish(scope: string) {
    if (!active() || scope === confirmed) return;
    confirmed = scope;
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "account.changed", scope, nonce: window.__PRATIQO_ACCOUNT_V1__ }));
  }
  async function check(id: number) {
    const { data, error } = await client.auth.getSession();
    if (id !== generation || error || !active()) return;
    if (!data.session) {
      if (navigator.onLine) publish("");
      return;
    }
    const verified = await client.auth.getUser();
    if (verified.error || !verified.data.user || verified.data.user.id !== data.session.user.id) return;
    const bytes = new TextEncoder().encode("pratiqo:offline:" + verified.data.user.id);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (id !== generation || !active()) return;
    const scope = Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
    publish(scope);
    if (syncEnabled && navigator.onLine)
      window.ReactNativeWebView?.postMessage(JSON.stringify({type:"wallet.offer",scope,nonce:window.__PRATIQO_ACCOUNT_V1__}));
  }
  function refresh() {
    const id = ++generation;
    window.clearTimeout(timer);
    // Do not re-enter Supabase while the auth event holds its client lock.
    if (active()) timer = window.setTimeout(() => { void check(id).catch(() => {}); }, 0);
  }
  const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      ++generation;
      publish("");
    } else refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);
  if(syncEnabled)window.addEventListener("pratiqo:review-tickets",syncTickets);
  refresh();
  return () => {
    disposed = true;
    ++generation;
    window.clearTimeout(timer);
    subscription.unsubscribe();
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("online", refresh);
    if(syncEnabled)window.removeEventListener("pratiqo:review-tickets",syncTickets);
  };
}
