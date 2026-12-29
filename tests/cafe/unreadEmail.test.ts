/** From the database to the mail provider, with a provider that sends nothing. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test, { after, before } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createCafeEmailPreferenceHandler, createCafeUnreadEmailCron, createCafeUnsubscribeHandler, isCafeEmailHour, projectUnreadClaim } from "../../lib/cafe/unreadEmail";
import { buildCafeUnreadEmail, safeCafeName, sendCafeUnreadEmail } from "../../lib/email/templates/cafeUnread";

const SECRET = "test-only-cron-secret-that-is-not-a-real-credential";
const SITE = "https://pratiqo.example";
const NOON = Date.parse("2026-12-29T17:00:00Z");
const TOKEN = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [alice, bob] = [id(2), id(3)];
const db = new PGlite();
const rpc = async (name: string, args: Record<string, unknown> = {}) => {
  const keys = Object.keys(args);
  await db.exec("SET ROLE service_role");
  try {
    const values = keys.map(key => args[key] !== null && typeof args[key] === "object" ? JSON.stringify(args[key]) : args[key]);
    return { data: (await db.query<{ r: unknown }>(`SELECT public.${name}(${keys.map((key, i) => `${key}=>$${i + 1}`).join(",")}) r`, values)).rows[0].r, error: null };
  } catch (error) { return { data: null, error: { code: (error as { code?: string }).code } }; } finally { await db.exec("RESET ROLE"); }
};
const command = async (actor: string, action: string, payload: object) => (await rpc("cafe_community_people_command_server", { p_actor_id: actor, p_action: action, p_payload: payload })).data as Record<string, string>;

before(async () => {
  await db.exec(readFileSync("tests/cafe/sql/setup.sql", "utf8").replace(/^\\.*$/gm, "").replace(/^CREATE EXTENSION.*$/m, ""));
  for (const name of readdirSync("supabase/migrations").filter(name => /^\d+_cafe_.*\.sql$/.test(name)).sort()) await db.exec(readFileSync(`supabase/migrations/${name}`, "utf8"));
  for (const [actor, displayName] of [[alice, "Alice"], [bob, "Bob"]]) await command(actor, "profile.save", { displayName, nativeLanguages: ["fr"], learningLanguages: ["it"], adultAgreement: true, rulesAgreement: true, discoverable: true });
  const { friendshipId } = await command(alice, "friend.request", { targetId: bob, introduction: "PRIVATE-INTRO", requestId: randomUUID() });
  await command(bob, "friend.respond", { friendshipId, accept: true });
  await command(alice, "message.send", { roomId: friendshipId, body: "PRIVATE-BODY", requestId: randomUUID() });
  await db.exec("UPDATE cafe_private.community_messages SET created_at=created_at-interval '1 hour'; UPDATE cafe_private.community_reads SET counted_from=counted_from-interval '2 hours'");
});
after(() => db.close());

const cronRequest = (secret = SECRET, method = "POST", headers: Record<string, string> = {}) => new Request(`${SITE}/api/cron/cafe-unread-emails`, { method, headers: { Authorization: `Bearer ${secret}`, ...headers } });
const claimOf = (n: number, extra: object = {}) => ({ data: { ok: true, email: { memberId: id(n), name: "Bob", contacts: [{ name: "Alice", messages: 1 }], conversations: 1, messages: 1, requests: 0, unsubscribeToken: TOKEN, claimedAt: "2026-12-29T17:00:00+00:00", ...extra } }, error: null });
const cron = (over: Partial<Parameters<typeof createCafeUnreadEmailCron>[0]> = {}) => createCafeUnreadEmailCron({
  secret: () => SECRET, enabled: () => true, canSend: () => true, now: () => NOON, rpc: async () => { throw new Error("must not be called"); },
  person: async () => ({ email: "bob@example.test", locale: "fr" }), send: async () => { throw new Error("must not be called"); }, ...over,
});

test("one real unread message becomes one request to the provider, then the emailed link switches emails off", async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "re_mock_only";
  const mails: { body: Record<string, any>; key: string | null }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  globalThis.fetch = async (_url, init) => {
    mails.push({ body: JSON.parse(String(init?.body)), key: new Headers(init?.headers).get("idempotency-key") });
    return Response.json({ id: "mock" });
  };
  try {
    const handler = cron({ rpc, send: sendCafeUnreadEmail });
    const [first, second] = await Promise.all([handler(cronRequest()), handler(cronRequest())]);
    const totals = [await first.json(), await second.json()] as { ok: boolean; sent: number; failed: number }[];
    assert.ok(totals.every(total => total.ok && total.failed === 0), JSON.stringify(totals));
    assert.equal(totals[0].sent + totals[1].sent, 1, "two schedulers at once send one email");
    assert.equal(mails.length, 1);
    const mail = mails[0].body;
    assert.deepEqual([mail.to].flat(), ["bob@example.test"]);
    assert.equal(mail.subject, "Alice t’a écrit au Café des langues");
    assert.doesNotMatch(JSON.stringify(mail), /PRIVATE/);
    assert.match(mails[0].key!, new RegExp(`^cafe-unread/${bob}/`));
    assert.equal(mail.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
    const link = new URL(/^<(https:[^>]+)>$/.exec(mail.headers["List-Unsubscribe"])![1]);
    assert.equal(link.pathname, "/api/cafe/emails/unsubscribe");
    const unsubscribe = createCafeUnsubscribeHandler({ limit: async () => true, rpc });
    const enabled = async () => ((await rpc("cafe_unread_email_preference_server", { p_actor_id: bob, p_enabled: null })).data as { enabled: boolean }).enabled;
    assert.equal((await unsubscribe(new Request(link))).status, 405);
    assert.equal(await enabled(), true, "a scanner that opens the link changes nothing");
    const oneClick = await unsubscribe(new Request(link, { method: "POST", body: "List-Unsubscribe=One-Click", headers: { "Content-Type": "application/x-www-form-urlencoded" } }));
    assert.deepEqual([oneClick.status, await oneClick.json()], [200, { ok: true }]);
    assert.equal(await enabled(), false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = originalKey;
  }
});

test("nobody is reserved without the secret, the switch, the mail key or daytime", async () => {
  const cases: [Response, number, object][] = [
    [await cron({ secret: () => " " })(cronRequest()), 503, { ok: false, code: "email_unavailable" }],
    [await cron()(cronRequest("wrong")), 401, { ok: false, code: "unauthorized" }],
    [await cron()(cronRequest(SECRET, "PUT")), 405, { ok: false, code: "method_not_allowed" }],
    [await cron()(cronRequest(SECRET, "POST", { Origin: "https://attacker.example" })), 403, { ok: false, code: "origin_not_allowed" }],
    [await cron({ enabled: () => false })(cronRequest()), 200, { ok: true, enabled: false }],
    [await cron({ canSend: () => false })(cronRequest()), 503, { ok: false, code: "email_unavailable" }],
    [await cron({ now: () => Date.parse("2026-12-29T07:00:00Z") })(cronRequest()), 200, { ok: true, enabled: true, quiet: true }],
  ];
  for (const [response, status, body] of cases) assert.deepEqual([response.status, await response.json()], [status, body]);
  // Winter and summer time in Montreal.
  assert.deepEqual(["2026-12-29T12:59:00Z", "2026-12-29T13:00:00Z", "2026-12-30T01:59:00Z", "2026-12-30T02:00:00Z", "2026-07-01T12:00:00Z", "2026-07-01T04:00:00Z"].map(at => isCafeEmailHour(Date.parse(at))), [false, true, true, false, true, false]);
});

test("one failure does not stop the others; runaway or unreadable answers stop the run", async () => {
  let n = 1;
  const mixed = cron({
    rpc: async () => ++n > 5 ? { data: { ok: true, email: null }, error: null } : claimOf(n),
    person: async memberId => { if (memberId === id(2)) return null; if (memberId === id(3)) throw new Error("secret detail"); return { email: "x@example.test", locale: "en" }; },
    send: async input => !input.idempotencyKey.includes(id(4)),
  });
  assert.deepEqual(await (await mixed(cronRequest())).json(), { ok: true, enabled: true, sent: 1, skipped: 1, failed: 2 });
  let sent = 0;
  await cron({ rpc: async () => claimOf(2), send: async () => { sent += 1; return true; } })(cronRequest());
  assert.equal(sent, 1, "the same person is never written to twice in one run");
  sent = 0; n = 100;
  await cron({ rpc: async () => claimOf(n++), send: async () => { sent += 1; return true; } })(cronRequest());
  assert.equal(sent, 50, "bounded number of emails per run");
  for (const reply of [{ data: null, error: { code: "PGRST202" } }, { data: { ok: true, email: { memberId: "x" } }, error: null }]) {
    assert.equal((await cron({ rpc: async () => reply })(cronRequest())).status, 503);
  }
  assert.equal(projectUnreadClaim(claimOf(2, { conversations: 0, contacts: [] }).data), undefined, "an empty announcement is not an email");
});

test("wording in three languages, no advertising through names, nothing injected", () => {
  const base = { name: "Bob", contacts: [{ name: "Alice", messages: 2 }], conversations: 1, requests: 0, unsubscribeToken: TOKEN };
  assert.equal(buildCafeUnreadEmail({ ...base, locale: "en" }).subject, "Alice wrote to you at Café des langues");
  assert.equal(buildCafeUnreadEmail({ ...base, locale: "es" }).subject, "Alice te escribió en el Café des langues");
  assert.equal(buildCafeUnreadEmail({ ...base, conversations: 5, locale: "fr" }).subject, "5 conversations t’attendent au Café des langues");
  assert.match(buildCafeUnreadEmail({ ...base, conversations: 5, locale: "fr" }).html, /4 autres conversations/);
  const request = buildCafeUnreadEmail({ ...base, contacts: [], conversations: 0, requests: 1, locale: "fr" });
  assert.equal(request.subject, "Quelqu’un aimerait te parler au Café des langues");
  assert.match(request.html, /Voir la demande/);
  for (const bad of ["evil.com", "www site", "http://a", "a@b", "x/y", "promo.shop maintenant", "\u202Egnp", "<b>x</b>"]) {
    const name = safeCafeName(bad);
    assert.ok(name === null || name === "gnp", `${bad} -> ${name}`);
  }
  for (const good of ["Marc-André", "J. Smith", "Zoë 🌿", "李雷", "O'Brien"]) assert.equal(safeCafeName(good), good);
  const spam = buildCafeUnreadEmail({ ...base, contacts: [{ name: "Gagne sur evil.com", messages: 1 }], locale: "fr" });
  assert.equal(spam.subject, "Un message t’attend au Café des langues");
  assert.doesNotMatch(spam.html, /evil/);
  assert.doesNotMatch(buildCafeUnreadEmail({ ...base, name: "\"><img src=x>", locale: "fr" }).html, /<img src=x/);
  for (const locale of ["fr", "en", "es"] as const) {
    const mail = buildCafeUnreadEmail({ ...base, locale });
    assert.ok(mail.html.includes(`/cafe/courriels?t=${TOKEN}&amp;l=${locale}`));
    assert.ok(mail.html.includes("/cafe?step=messages"));
  }
});

test("profile switch: signed-in member only, same site only, strict value, hidden while off", async () => {
  const seen: unknown[] = [];
  const make = (over: Partial<Parameters<typeof createCafeEmailPreferenceHandler>[0]> = {}) => createCafeEmailPreferenceHandler({
    enabled: () => true, authenticate: async () => ({ ok: true, id: bob, email: null }), limit: async () => true,
    rpc: async (_name, args) => { seen.push(args); return { data: { ok: true, enabled: args?.p_enabled ?? true }, error: null }; }, ...over,
  });
  const request = (method = "GET", body?: unknown, headers: Record<string, string> = {}) => new Request(`${SITE}/api/cafe/community/emails`, { method, headers: { "Content-Type": "application/json", ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  assert.deepEqual(await (await make()(request())).json(), { ok: true, enabled: true });
  assert.deepEqual(await (await make()(request("POST", { enabled: false, actorId: alice }))).json(), { ok: true, enabled: false });
  assert.deepEqual(seen, [{ p_actor_id: bob, p_enabled: null }, { p_actor_id: bob, p_enabled: false }], "the person always comes from the session");
  assert.equal((await make({ enabled: () => false })(request())).status, 404);
  assert.equal((await make({ authenticate: async () => ({ ok: false, status: 401, error: "x" }) })(request())).status, 401);
  assert.equal((await make({ limit: async () => false })(request())).status, 429);
  assert.equal((await make()(request("POST", { enabled: "no" }))).status, 400);
  assert.equal((await make()(request("POST", { enabled: false }, { Origin: "https://attacker.example" }))).status, 403);
  assert.equal((await make({ rpc: async () => ({ data: null, error: { code: "PGRST202" } }) })(request())).status, 503, "migration not applied yet");
  assert.equal(seen.length, 2);
});

test("the page button returns to the page; a broken link or outage says so", async () => {
  const post = (query: string, ok = true) => createCafeUnsubscribeHandler({ limit: async () => true, rpc: async () => ok ? { data: { ok: true }, error: null } : { data: null, error: {} } })(new Request(`${SITE}/api/cafe/emails/unsubscribe?${query}`, { method: "POST" }));
  const done = await post(`t=${TOKEN}&l=en&page=1`);
  assert.deepEqual([done.status, done.headers.get("Location")], [303, "/cafe/courriels?etat=fait&l=en"]);
  assert.equal((await post("t=x&page=1&l=//evil.example")).headers.get("Location"), "/cafe/courriels?etat=lien&l=fr");
  assert.equal((await post(`t=${TOKEN}&page=1`, false)).headers.get("Location"), `/cafe/courriels?etat=erreur&l=fr&t=${TOKEN}`);
  assert.equal((await post("t=x")).status, 400);
});

test("the schedule is opt-in and carries no code or secret", () => {
  const workflow = readFileSync(".github/workflows/cafe-unread-emails.yml", "utf8");
  assert.match(workflow, /if: \$\{\{ vars\.CAFE_UNREAD_EMAIL_ENABLED == 'true' \}\}/);
  assert.match(workflow, /permissions: \{\}/);
  assert.doesNotMatch(workflow, /uses:|npm |npx |curl /);
  assert.doesNotMatch(readFileSync("vercel.json", "utf8"), /cafe-unread-emails/);
});
