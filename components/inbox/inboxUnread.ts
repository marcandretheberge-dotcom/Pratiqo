import { useCallback, useSyncExternalStore } from "react";
import { getSupabaseClient } from "@/lib/supabase";

type Audience = "member" | "admin";
type Notify = () => void;
const zero = () => 0;

// One request and timer per account and audience, even when the mobile
// header, desktop header and Messages list are mounted simultaneously.
function tracker(userId: string, audience: Audience) {
  const listeners = new Set<Notify>();
  const endpoint = audience === "admin" ? "/api/admin/messages?view=unread" : "/api/inbox?view=unread";
  let count = 0;
  let request: AbortController | undefined;
  let timer: number;

  function update(next: number) {
    if (count === next) return;
    count = next;
    listeners.forEach(notify => notify());
  }

  async function refresh() {
    if (document.hidden || request) return;
    const current = new AbortController();
    request = current;
    try {
      const { data: { session } } = await getSupabaseClient().auth.getSession();
      if (current.signal.aborted) return;
      if (!session?.access_token || session.user.id !== userId || session.user.is_anonymous) {
        update(0);
        return;
      }
      const result = await fetch(endpoint, {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store", signal: current.signal,
      });
      const next = result.ok ? (await result.json()).unread : null;
      if (!current.signal.aborted) update(Number.isSafeInteger(next) && next > 0 ? next : 0);
    } catch {
      // A service outage must not interrupt the course or existing messages.
      if (!current.signal.aborted) update(0);
    } finally {
      if (request === current) request = undefined;
    }
  }

  function changed() {
    request?.abort();
    request = undefined;
    void refresh();
  }

  return {
    snapshot: () => count,
    subscribe(notify: Notify) {
      listeners.add(notify);
      if (listeners.size === 1) {
        void refresh();
        timer = window.setInterval(refresh, 90_000);
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("focus", refresh);
        window.addEventListener("pratiqo:inbox-changed", changed);
      }
      return () => {
        listeners.delete(notify);
        if (listeners.size) return;
        request?.abort();
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", refresh);
        window.removeEventListener("focus", refresh);
        window.removeEventListener("pratiqo:inbox-changed", changed);
        active.delete(audience + ":" + userId);
      };
    },
  };
}

const active = new Map<string, ReturnType<typeof tracker>>();

export function useInboxUnread(userId: string | undefined, audience: Audience = "member") {
  const key = audience + ":" + userId;
  const subscribe = useCallback((notify: Notify) => {
    if (!userId) return () => {};
    const store = active.get(key) ?? tracker(userId, audience);
    active.set(key, store);
    return store.subscribe(notify);
  }, [userId, key, audience]);
  return useSyncExternalStore(subscribe, () => active.get(key)?.snapshot() ?? 0, zero);
}
