import { after, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { rateLimitByIp, rateLimitGuardResponse } from "@/lib/rateLimit";
import { parseJsonBody } from "@/lib/validation/api";
import { isInboxEndpoint, notifyInbox, webPushConfig } from "./teamInboxPush";
import { INBOX_BODY_MAX, INBOX_SUBJECT_MAX } from "./teamInbox";

const uuid = z.string().uuid();
const index = z.number().int().positive().safe();
const text = (max: number) => z.string().trim().min(1).max(max)
  .refine(value => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value));
const message = { body: text(INBOX_BODY_MAX), requestId: uuid };
const first = { ...message, subject: text(INBOX_SUBJECT_MAX).refine(s => !/[\r\n]/.test(s)) };
const destination = { recipient: uuid, booking: uuid.optional() };
const reads = z.discriminatedUnion("view", [
  z.strictObject({ view: z.literal("list"), offset: z.coerce.number().int().nonnegative().max(1_000_000).optional() }),
  z.strictObject({ view: z.literal("unread") }),
  z.strictObject({ view: z.literal("detail"), id: uuid, before: z.coerce.number().int().positive().safe().optional() }),
  z.strictObject({ view: z.literal("recipient"), ...destination }),
  z.strictObject({ view: z.literal("preview") }),
]);
const writes = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("read"), id: uuid, through: index }),
  z.strictObject({ action: z.literal("reply"), id: uuid, ...message }),
  z.strictObject({ action: z.literal("send"), ...destination, ...first }),
  // Keep names and email searches out of URLs, logs and browser history.
  z.strictObject({ action: z.literal("search"), q: text(100) }),
  z.strictObject({ action: z.literal("announce"), count: index, ...first }),
]);
const memberActions = new Set(["unread", "list", "detail", "read", "reply"]);
const errors = { forbidden: 403, invalid: 400, not_found: 404, audience_changed: 409, conflict: 409 } as const;
const reply = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store", "Vary": "Authorization" },
});
const fail = (error: string, status: number) => reply({ error }, status);

async function parse(req: Request) {
  if (req.method === "GET") {
    const params = new URL(req.url).searchParams;
    const obj = Object.fromEntries(params);
    if (Object.keys(obj).length !== params.size) return;
    const query = reads.safeParse(obj);
    if (!query.success) return;
    const { view, ...input } = query.data;
    return { action: view, input };
  }
  if (req.method !== "POST" || !/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type") ?? "") ||
      Number(req.headers.get("content-length")) > 32_768) return;
  const command = writes.safeParse(await parseJsonBody(req));
  if (!command.success) return;
  const { action, ...input } = command.data;
  return { action, input };
}

async function member(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return;
  const admin = getSupabaseAdmin();
  // Validate the token remotely. Never derive the acting account from JSON or a decoded claim.
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user || user.is_anonymous) return;
  return { user, admin };
}

/** Both paths intentionally share the handler, but only a server route chooses the scope.
 * Every RPC rechecks account status, role and thread membership in the database.
 * No marketplace chat insert, calendar mutation, Café fan-out, or mail dispatch. */
export async function teamInboxRequest(req: Request, adminScope: boolean) {
  try {
    const auth = adminScope ? await requireAdminApi(req) : await member(req);
    if (!auth) return fail("unauthenticated", 401);
    if ("status" in auth && auth.status === "error") {
      return fail(auth.response.status === 401 ? "unauthenticated" : "forbidden", auth.response.status);
    }
    const cmd = await parse(req);
    if (!cmd) return fail("invalid", 400);
    const { action, input } = cmd;
    if (!adminScope && !memberActions.has(action)) return fail("forbidden", 403);
    if (req.method === "POST" && action !== "read") {
      const limit = action === "search" ? 75 : action === "announce" ? 5 : 24;
      const limited = rateLimitGuardResponse(await rateLimitByIp(req, "team-inbox-" + action, {
        identifier: auth.user.id, limit, windowSeconds: 60,
      }));
      if (limited) return limited;
    }
    const { data, error } = await auth.admin.rpc("pratiqo_inbox", {
      p_actor: auth.user.id, p_admin: adminScope, p_action: action, p_input: input,
    });
    if (error || !data || typeof data !== "object") return fail("unavailable", 503);
    if (data.error) {
      const code = data.error as keyof typeof errors;
      return Object.hasOwn(errors, code) ? fail(code, errors[code]) : fail("unavailable", 503);
    }
    if (adminScope && (action === "send" || action === "reply") && "requestId" in input &&
        typeof data.id === "string" && webPushConfig().enabled) {
      const delivery = { actor: auth.user.id, requestId: input.requestId, id: data.id };
      // The post is already committed. An unavailable push service or a
      // scheduler failure must never turn success into a failed message.
      try {
        after(async () => {
          try { await notifyInbox(auth.admin, delivery); }
          catch { /* The inbox is the durable record. Never log device URLs. */ }
        });
      } catch { /* A runtime without after() still delivers the message. */ }
    }
    return reply(data);
  } catch {
    return fail("unavailable", 503);
  }
}

const deviceCommand = z.strictObject({
  action: z.enum(["subscribe", "unsubscribe", "status"]),
  endpoint: z.string().max(2048).refine(isInboxEndpoint),
});

export async function inboxAlertRequest(req: Request) {
  try {
    const auth = await member(req);
    if (!auth) return fail("unauthenticated", 401);
    if (new URL(req.url).search) return fail("invalid", 400);
    if (req.method === "GET") return reply(webPushConfig());
    if (req.method !== "POST" || !/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type") ?? "") ||
        Number(req.headers.get("content-length")) > 4096) return fail("invalid", 400);
    const cmd = deviceCommand.safeParse(await parseJsonBody(req));
    if (!cmd.success) return fail("invalid", 400);
    const { action, endpoint } = cmd.data;
    if (action === "subscribe" && !webPushConfig().enabled) return fail("unavailable", 503);
    if (action !== "unsubscribe") {
      const limited = rateLimitGuardResponse(await rateLimitByIp(req, "inbox-alerts-" + action, {
        identifier: auth.user.id, limit: action === "subscribe" ? 8 : 45, windowSeconds: 60,
      }));
      if (limited) return limited;
    }
    const { data, error } = await auth.admin.rpc("pratiqo_inbox_push", {
      p_actor: auth.user.id, p_action: action, p_input: { endpoint },
    });
    if (data?.error === "forbidden") return fail("forbidden", 403);
    if (error || typeof data?.subscribed !== "boolean") return fail("unavailable", 503);
    return reply({ subscribed: data.subscribed });
  } catch {
    return fail("unavailable", 503);
  }
}
