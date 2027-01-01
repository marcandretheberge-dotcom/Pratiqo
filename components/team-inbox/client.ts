import { getSupabaseClient } from "@/lib/supabase";

export class InboxError extends Error {}
export type Target = { recipient: string; booking?: string };

export function inboxClient(actor: string, admin: boolean) {
  const path = admin ? "/api/admin/messages" : "/api/inbox";
  async function request<T>(url: string, payload?: object): Promise<T> {
    const { data: { session } } = await getSupabaseClient().auth.getSession();
    if (!session || session.user.id !== actor || session.user.is_anonymous) throw new InboxError("unauthenticated");
    const res = await fetch(url, {
      method: payload ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: { Authorization: "Bearer " + session.access_token, ...(payload ? { "Content-Type": "application/json" } : {}) },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json();
    if (!res.ok) throw new InboxError(res.status === 429 ? "limited" : data.error);
    return data as T;
  }
  return {
    get<T>(view: string, args: Record<string, string | undefined> = {}) {
      const params = new URLSearchParams({ view });
      for (const [key,value] of Object.entries(args)) if (value !== undefined) params.set(key, value);
      return request<T>(path + "?" + params.toString());
    },
    post<T>(action: string, input: object) { return request<T>(path, { ...input, action }); },
  };
}
export type InboxClient = ReturnType<typeof inboxClient>;

export function inboxChanged() {
  window.dispatchEvent(new Event("pratiqo:inbox-changed"));
}
