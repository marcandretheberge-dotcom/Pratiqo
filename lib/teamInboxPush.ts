import { createPrivateKey, createPublicKey, sign, type KeyObject } from "node:crypto";
import { request } from "node:https";
import type { getSupabaseAdmin } from "./supabaseAdmin";
import { isUuidString } from "./uuid";
import type { Locale } from "./i18n/types";

type Admin = ReturnType<typeof getSupabaseAdmin>;
type SigningKey = { privateKey: KeyObject; publicKey: string };
type Delivery = { actor: string; id: string; requestId: string };
type Device = { endpoint: string; version: string };

// One stable, server-only PKCS#8 key per environment. Derive the browser key
// from it to avoid publishing a public/private pair that no longer matches.
function signingKey(): SigningKey | null {
  if (process.env.PRATIQO_WEB_PUSH_ENABLED !== "true") return null;
  const value = process.env.PRATIQO_WEB_PUSH_PRIVATE_KEY?.trim();
  if (!value) return null;
  try {
    const privateKey = createPrivateKey({ key: Buffer.from(value, "base64"), format: "der", type: "pkcs8" });
    const { crv, x, y } = createPublicKey(privateKey).export({ format: "jwk" });
    if (crv !== "P-256" || !x || !y) return null;
    const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]);
    return { privateKey, publicKey: publicKey.toString("base64url") };
  } catch { return null; }
}

export function webPushConfig() {
  const key = signingKey();
  return { enabled: !!key, publicKey: key?.publicKey ?? null };
}

// Only known push provider paths may receive outbound requests. Validate on
// registration AND delivery. No redirects, ports, username, query or fragment.
export function isInboxEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  return /^https:\/\/(?:web\.push\.apple\.com\/|fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[A-Za-z0-9_:=.-]{16,}$/.test(value);
}

// RFC 8292 application server identification. Only the push provider's
// origin appears in the token. Node signs ES256 using the JOSE signature format.
function authorization(endpoint: string, key: SigningKey) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ typ: "JWT", alg: "ES256" });
  const claims = encode({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 3600,
    sub: "https://www.pratiqo.ca",
  });
  const token = header + "." + claims;
  const signature = sign("sha256", Buffer.from(token), { key: key.privateKey, dsaEncoding: "ieee-p1363" });
  return "vapid t=" + token + "." + signature.toString("base64url") + ", k=" + key.publicKey;
}

type Transport = (endpoint: string, headers: Record<string, string>) => Promise<number>;

// Avoid Next's fetch cache and URL logging. A zero-byte wake-up carries no
// message content, sender, thread, booking or member identifier.
const emptyPost: Transport = (endpoint, headers) => new Promise((resolve, reject) => {
  const req = request(endpoint, {
    method: "POST", headers, signal: AbortSignal.timeout(4500),
  }, res => {
    res.on("error", reject);
    res.resume();
    resolve(res.statusCode || 0);
  });
  req.on("error", reject);
  req.end();
});

export async function notifyInbox(
  admin: Admin, delivery: Delivery, transport: Transport = emptyPost,
): Promise<void> {
  const key = signingKey();
  if (!key) return;
  const { actor, id, requestId } = delivery;
  const { data, error } = await admin.rpc("pratiqo_inbox_push", {
    p_actor: actor, p_action: "claim", p_input: { id, requestId },
  });
  if (error || !Array.isArray(data?.items)) return;
  await deliver(data.items, key, transport, async ({ endpoint, version }) => {
    await admin.rpc("pratiqo_inbox_push", {
      p_actor: actor, p_action: "expire", p_input: { endpoint, version },
    });
  });
}

async function deliver(
  items: Device[], key: SigningKey, transport: Transport, expire: (device: Device) => Promise<void>,
) {
  const devices = items.slice(0, 8);
  await Promise.allSettled(devices.map(async ({ endpoint, version }) => {
    if (!isInboxEndpoint(endpoint) || !isUuidString(version)) return;
    const status = await transport(endpoint, {
      Authorization: authorization(endpoint, key), TTL: "900", Urgency: "high", "Content-Length": "0",
    });
    if (status === 404 || status === 410) await expire({ endpoint, version });
  }));
}

// The cancellation transaction, status and participants are rechecked by
// the service-only RPC. Do not include a cancellation reason, payment data
// or a particular refund outcome. The thread displays its own booking date.
const cancellation = {
  fr: ["Cours annulé", "Ce cours a été annulé. Si tu as besoin d’aide pour trouver une autre date, réponds ici à l’équipe Pratiqo."],
  en: ["Lesson cancelled", "This lesson has been cancelled. For help finding another time, reply here to the Pratiqo team."],
  es: ["Clase cancelada", "Se ha cancelado esta clase. Si necesitas ayuda para encontrar otra fecha, responde aquí al equipo de Pratiqo."],
};

export async function notifyCancellation(
  admin: Admin,
  event: { actor: string; recipient: string; booking: string; cancelledAt: string; language: Locale },
  transport: Transport = emptyPost,
) {
  const key = signingKey();
  if (!key) return;
  const [subject, body] = cancellation[event.language];
  const { data, error } = await admin.rpc("pratiqo_inbox_cancelled", {
    p_actor: event.actor, p_recipient: event.recipient, p_booking: event.booking,
    p_cancelled_at: event.cancelledAt, p_subject: subject, p_body: body,
  });
  if (error || !Array.isArray(data?.items)) return;
  await deliver(data.items, key, transport, async ({ endpoint, version }) => {
    await admin.rpc("pratiqo_inbox_expire_device", { p_endpoint: endpoint, p_version: version });
  });
}
