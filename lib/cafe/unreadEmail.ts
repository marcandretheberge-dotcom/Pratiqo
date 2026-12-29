import type { CafeUnreadEmail } from "../email/templates/cafeUnread";
import type { EmailLocale } from "../email/locale";
import { isCafeUnreadEmailEnabled } from "./communityFeatureFlag";
import { isAuthorizedCafeCron } from "./communityCleanupCron";
import { communityJson, type CafeCommunityRpcReply } from "./communityServer";
import { communityRecord, communityTimestamp, communityUuid, isCommunitySameOrigin, readCommunityJson } from "./communityValidation";
import { authenticateCafeRequest } from "./serverAuth";
import { getSupabaseAdmin } from "../supabaseAdmin";

type Rpc = (name: string, args?: Record<string, unknown>) => Promise<CafeCommunityRpcReply>;
export type CafeUnreadClaim = CafeUnreadEmail & { memberId: string; claimedAt: string };

const MAX_EMAILS = 50;
const MAX_MILLISECONDS = 40_000;

/** Montréal daytime, 8:00 to 20:59. What is found at night waits for the morning. */
export function isCafeEmailHour(now: number): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= 8 && hour < 21;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** null: nobody left. undefined: unreadable reply, so stop. Only known fields continue to the email. */
export function projectUnreadClaim(raw: unknown): CafeUnreadClaim | null | undefined {
  const reply = communityRecord(raw);
  if (reply?.ok !== true) return undefined;
  if (reply.email === null) return null;
  const value = communityRecord(reply.email);
  const memberId = communityUuid(value?.memberId), unsubscribeToken = communityUuid(value?.unsubscribeToken);
  const claimedAt = communityTimestamp(value?.claimedAt);
  const conversations = count(value?.conversations), requests = count(value?.requests);
  if (!value || !memberId || !unsubscribeToken || !claimedAt || typeof value.name !== "string"
    || conversations === null || requests === null || conversations + requests === 0 || !Array.isArray(value.contacts)) return undefined;
  const contacts: CafeUnreadEmail["contacts"] = [];
  for (const item of value.contacts.slice(0, 3)) {
    const contact = communityRecord(item), messages = count(contact?.messages);
    if (typeof contact?.name !== "string" || !messages) return undefined;
    contacts.push({ name: contact.name, messages });
  }
  return { memberId, name: value.name, contacts, conversations, requests, unsubscribeToken, claimedAt };
}

type CronDependencies = {
  secret: () => string | undefined;
  enabled: () => boolean;
  /** Checked before anyone is reserved: a missing key must not use up their daily email. */
  canSend: () => boolean;
  rpc: Rpc;
  person: (memberId: string) => Promise<{ email: string; locale: EmailLocale } | null>;
  send: (input: CafeUnreadEmail & { email: string; locale: EmailLocale; idempotencyKey: string }) => Promise<boolean>;
  now?: () => number;
};

export function createCafeUnreadEmailCron(deps: CronDependencies) {
  const now = deps.now ?? Date.now;
  return async (request: Request): Promise<Response> => {
    const summary = { sent: 0, skipped: 0, failed: 0 };
    try {
      const secret = deps.secret()?.trim();
      if (!secret) return communityJson({ ok: false, code: "email_unavailable" }, 503);
      if (!isAuthorizedCafeCron(request, secret)) return communityJson({ ok: false, code: "unauthorized" }, 401);
      if (request.method !== "GET" && request.method !== "POST") return communityJson({ ok: false, code: "method_not_allowed" }, 405, { Allow: "GET, POST" });
      if (request.method === "POST" && !isCommunitySameOrigin(request)) return communityJson({ ok: false, code: "origin_not_allowed" }, 403);
      if (!deps.enabled()) return communityJson({ ok: true, enabled: false });
      if (!deps.canSend()) return communityJson({ ok: false, code: "email_unavailable" }, 503);
      const started = now();
      if (!isCafeEmailHour(started)) return communityJson({ ok: true, enabled: true, quiet: true });
      const seen = new Set<string>();
      while (seen.size < MAX_EMAILS && now() - started < MAX_MILLISECONDS) {
        const reply = await deps.rpc("cafe_unread_email_claim_server");
        const claim = reply.error ? undefined : projectUnreadClaim(reply.data);
        if (claim === undefined) return communityJson({ ok: false, code: "email_unavailable", ...summary }, 503);
        // The database never offers the same person twice; do not depend on it to stop.
        if (claim === null || seen.has(claim.memberId)) break;
        seen.add(claim.memberId);
        const { memberId, claimedAt, ...content } = claim;
        try {
          const person = await deps.person(memberId);
          if (!person) { summary.skipped += 1; continue; }
          const sent = await deps.send({ ...content, ...person, idempotencyKey: `cafe-unread/${memberId}/${claimedAt}` });
          if (sent) summary.sent += 1; else summary.failed += 1;
        } catch { summary.failed += 1; }
      }
      // Totals only: no person, address, name or provider text is logged or returned.
      return communityJson({ ok: true, enabled: true, ...summary });
    } catch {
      return communityJson({ ok: false, code: "email_unavailable", ...summary }, 503);
    }
  };
}

type PreferenceDependencies = {
  enabled: () => boolean;
  authenticate: typeof authenticateCafeRequest;
  limit: (request: Request, actorId: string) => Promise<boolean>;
  rpc: Rpc;
};

/** The switch in "My profile". It answers 404 while the emails are off, and the profile hides it. */
export function createCafeEmailPreferenceHandler(deps: PreferenceDependencies) {
  return async (request: Request): Promise<Response> => {
    const fail = (code: string, status: number, headers?: HeadersInit) => communityJson({ ok: false, code }, status, headers);
    try {
      if (!deps.enabled()) return fail("not_found", 404);
      if (request.method !== "GET" && request.method !== "POST") return fail("method_not_allowed", 405, { Allow: "GET, POST" });
      if (request.method === "POST" && !isCommunitySameOrigin(request)) return fail("origin_not_allowed", 403);
      const auth = await deps.authenticate(request);
      if (!auth.ok) return fail("unauthorized", auth.status === 401 ? 401 : 503);
      const actorId = communityUuid(auth.id);
      if (!actorId) return fail("cafe_unavailable", 503);
      if (!await deps.limit(request, actorId)) return fail("rate_limited", 429);
      let enabled: boolean | null = null;
      if (request.method === "POST") {
        const body = await readCommunityJson(request);
        if (!body.ok) return fail(body.code, body.status);
        const value = communityRecord(body.value)?.enabled;
        if (typeof value !== "boolean") return fail("invalid_request", 400);
        enabled = value;
      }
      const reply = await deps.rpc("cafe_unread_email_preference_server", { p_actor_id: actorId, p_enabled: enabled });
      const value = reply.error ? null : communityRecord(reply.data);
      if (value?.ok === false) return fail("not_allowed", 403);
      return typeof value?.enabled === "boolean" ? communityJson({ ok: true, enabled: value.enabled }) : fail("cafe_unavailable", 503);
    } catch { return fail("cafe_unavailable", 503); }
  };
}

type UnsubscribeDependencies = { limit: (request: Request) => Promise<boolean>; rpc: Rpc };

/**
 * Two callers: the mail application's own button (one click, no page) and the form on
 * /cafe/courriels. Opening a link never unsubscribes: mail scanners open links too.
 * It keeps working when the Café or its emails are switched off.
 */
export function createCafeUnsubscribeHandler(deps: UnsubscribeDependencies) {
  return async (request: Request): Promise<Response> => {
    const query = new URL(request.url).searchParams;
    const page = query.get("page") === "1";
    const locale = ["en", "es"].includes(query.get("l") ?? "") ? query.get("l")! : "fr";
    const answer = (state: "fait" | "lien" | "erreur", status: number) => {
      if (!page) return communityJson(state === "fait" ? { ok: true } : { ok: false, code: state === "lien" ? "invalid_link" : "cafe_unavailable" }, status);
      const back = new URLSearchParams({ etat: state, l: locale });
      const token = communityUuid(query.get("t"));
      if (state === "erreur" && token) back.set("t", token);
      return new Response(null, { status: 303, headers: { Location: `/cafe/courriels?${back}`, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
    };
    try {
      if (request.method !== "POST") return communityJson({ ok: false, code: "method_not_allowed" }, 405, { Allow: "POST" });
      const token = communityUuid(query.get("t"));
      if (!token) return answer("lien", 400);
      if (!await deps.limit(request)) return answer("erreur", 429);
      const reply = await deps.rpc("cafe_unread_email_unsubscribe_server", { p_token: token });
      return !reply.error && communityRecord(reply.data)?.ok === true ? answer("fait", 200) : answer("erreur", 503);
    } catch { return answer("erreur", 503); }
  };
}

const rpc: Rpc = async (name, args) => {
  const result = await getSupabaseAdmin().rpc(name, args);
  return { data: result.data as unknown, error: result.error ? { code: result.error.code } : null };
};

export const cafeUnreadEmailCron = createCafeUnreadEmailCron({
  secret: () => process.env.CRON_SECRET,
  enabled: isCafeUnreadEmailEnabled,
  canSend: () => Boolean(process.env.RESEND_API_KEY?.trim()),
  rpc,
  person: async memberId => {
    const { resolveEmailLocaleForUser } = await import("../email/locale");
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.auth.admin.getUserById(memberId);
    if (error) throw new Error("account_lookup_failed");
    // Only a confirmed address of a permanent account.
    if (!data.user?.email || !data.user.email_confirmed_at || data.user.is_anonymous) return null;
    return { email: data.user.email, locale: await resolveEmailLocaleForUser(admin, memberId) };
  },
  send: async input => (await import("../email/templates/cafeUnread")).sendCafeUnreadEmail(input),
});

export const cafeEmailPreference = createCafeEmailPreferenceHandler({
  enabled: isCafeUnreadEmailEnabled,
  authenticate: authenticateCafeRequest,
  limit: async (request, actorId) => {
    const { rateLimitByIp } = await import("../rateLimit");
    return (await rateLimitByIp(request, "cafe-email-preference", { identifier: actorId, limit: 30, windowSeconds: 60 })).allowed;
  },
  rpc,
});

export const cafeUnsubscribe = createCafeUnsubscribeHandler({
  limit: async request => {
    const { rateLimitByIp } = await import("../rateLimit");
    const result = await rateLimitByIp(request, "cafe-email-unsubscribe", { limit: 60, windowSeconds: 60 });
    // Leaving must stay possible when the counter itself is down.
    return result.allowed || result.infrastructureUnavailable === true;
  },
  rpc,
});
