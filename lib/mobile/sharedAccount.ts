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
export function watchAccount(client: SupabaseClient) {
  let generation = 0;
  let disposed = false;
  let timer: number | undefined;
  let confirmed: string | undefined;
  const active = () => !document.hidden && !disposed;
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
    if (id === generation) publish(Array.from(digest, b => b.toString(16).padStart(2, "0")).join(""));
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
  refresh();
  return () => {
    disposed = true;
    ++generation;
    window.clearTimeout(timer);
    subscription.unsubscribe();
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("online", refresh);
  };
}
