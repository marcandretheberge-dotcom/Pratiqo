/** Who gets the "something is waiting" email, when, and what it may contain. Real SQL, synthetic people. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const NAME = "20261229180000_cafe_unread_email.sql";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [alice, bob, chloe, dan] = [id(2), id(3), id(4), id(5)];
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const db = new PGlite();

async function run() {
  await db.exec(readFileSync("tests/cafe/sql/setup.sql", "utf8").replace(/^\\.*$/gm, "").replace(/^CREATE EXTENSION.*$/m, ""));
  const names = readdirSync("supabase/migrations").filter(name => /^\d+_cafe_.*\.sql$/.test(name)).sort();
  assert.ok(names.indexOf(NAME) > names.indexOf("20261229150000_cafe_conversation_state.sql"));
  for (const name of names) await db.exec(readFileSync(`supabase/migrations/${name}`, "utf8"));

  const call = async (sql: string, args: unknown[] = [], role = "service_role"): Promise<Row> => {
    await db.exec(`SET ROLE ${role}`);
    try { return (await db.query<{ r: Row }>(sql, args)).rows[0].r; } finally { await db.exec("RESET ROLE"); }
  };
  const command = async (actor: string, action: string, payload: object) => {
    const result = await call("SELECT public.cafe_community_people_command_server($1,$2,$3) r", [actor, action, JSON.stringify(payload)]);
    assert.equal(result.ok, true, `${action}: ${result.code}`);
    return result;
  };
  const claim = async () => (await call("SELECT public.cafe_unread_email_claim_server() r")).email as Row | null;
  const preference = (actor: string, enabled: boolean | null = null) => call("SELECT public.cafe_unread_email_preference_server($1,$2) r", [actor, enabled]);
  /** Time passes for everything already stored. */
  const later = (interval: string) => db.exec(`
    UPDATE cafe_private.community_messages SET created_at=created_at-interval '${interval}';
    UPDATE cafe_private.community_connections SET created_at=created_at-interval '${interval}',updated_at=updated_at-interval '${interval}',accepted_at=accepted_at-interval '${interval}';
    UPDATE cafe_private.community_reads SET read_at=read_at-interval '${interval}',counted_from=counted_from-interval '${interval}';
    UPDATE cafe_private.community_presence SET last_seen_at=last_seen_at-interval '${interval}';
    UPDATE cafe_private.community_email_settings SET last_sent_at=last_sent_at-interval '${interval}',covered_until=covered_until-interval '${interval}';`);
  const connect = async (from: string, to: string) => {
    const { friendshipId } = await command(from, "friend.request", { targetId: to, introduction: "PRIVATE-INTRO", requestId: randomUUID() });
    await command(to, "friend.respond", { friendshipId, accept: true });
    return friendshipId as string;
  };
  const send = (from: string, roomId: string, body = "PRIVATE-BODY") => command(from, "message.send", { roomId, body, requestId: randomUUID() });
  for (const [actor, displayName] of [[alice, "Alice"], [bob, "Bob"], [chloe, "Chloé"], [dan, "Dan"]]) {
    await command(actor, "profile.save", { displayName, nativeLanguages: ["fr"], learningLanguages: ["it"], adultAgreement: true, rulesAgreement: true, discoverable: true });
  }

  assert.equal(await claim(), null, "nothing waiting, nobody is written to");
  const ab = await connect(alice, bob);
  await send(alice, ab); await send(alice, ab);
  await later("29 minutes");
  assert.equal(await claim(), null, "someone may still answer by themselves for 30 minutes");
  await later("2 minutes");
  await command(bob, "presence.heartbeat", { presenceSessionId: randomUUID(), roomId: null });
  assert.equal(await claim(), null, "nobody present at the Café gets an email");
  await later("5 minutes");
  const cb = await connect(chloe, bob);
  await send(chloe, cb);
  const first = (await claim())!;
  assert.deepEqual({ ...first, unsubscribeToken: 0, claimedAt: 0 }, {
    memberId: bob, name: "Bob", contacts: [{ name: "Chloé", messages: 1 }, { name: "Alice", messages: 2 }],
    conversations: 2, messages: 3, requests: 0, unsubscribeToken: 0, claimedAt: 0,
  });
  assert.doesNotMatch(JSON.stringify(first), /PRIVATE|@/, "no message, introduction or address leaves the database");
  assert.equal(await claim(), null, "a second scheduler finds nobody left");

  await later("2 days");
  assert.equal(await claim(), null, "the same messages are never announced twice, even unread");
  await send(alice, ab); await later("40 minutes");
  assert.equal((await claim())!.messages, 4, "a newer message allows one more email, counting everything still unread");
  await later("1 hour"); await send(alice, ab); await later("2 hours");
  assert.equal(await claim(), null, "at most one email a day");
  await later("22 hours");
  assert.equal((await claim())!.memberId, bob, "the next day it may be announced");

  await later("2 days"); await send(alice, ab); await later("1 hour");
  const room = await call("SELECT public.cafe_community_people_snapshot_server($1,$2) r", [bob, ab]);
  await command(bob, "conversation.read", { roomId: ab, messageId: room.room.messages.at(-1).id });
  assert.equal(await claim(), null, "a message that was read is not announced");

  await send(alice, ab); await later("1 hour");
  assert.deepEqual(await preference(bob), { ok: true, enabled: true }, "on by default");
  assert.deepEqual(await preference(bob, false), { ok: true, enabled: false });
  assert.equal(await claim(), null, "switched off in the profile");
  assert.deepEqual(await preference(bob, true), { ok: true, enabled: true });
  assert.equal((await claim())!.memberId, bob, "switched back on");

  await later("2 days"); await send(alice, ab); await later("1 hour");
  assert.deepEqual(await call("SELECT public.cafe_unread_email_unsubscribe_server($1) r", [randomUUID()]), { ok: true });
  assert.equal((await preference(bob)).enabled, true, "an unknown link changes nobody");
  assert.deepEqual(await call("SELECT public.cafe_unread_email_unsubscribe_server($1) r", [first.unsubscribeToken]), { ok: true });
  assert.equal((await preference(bob)).enabled, false, "the link of an older email still works");
  assert.equal(await claim(), null);

  await command(dan, "friend.request", { targetId: alice, introduction: "PRIVATE-INTRO", requestId: randomUUID() });
  await later("1 hour");
  const request = (await claim())!;
  assert.deepEqual([request.memberId, request.contacts, request.conversations, request.requests], [alice, [], 0, 1], "a stranger is counted, never named");
  assert.doesNotMatch(JSON.stringify(request), /PRIVATE|Dan/);

  const ac = await connect(alice, chloe);
  await later("2 days"); await send(chloe, ac); await later("1 hour");
  await db.query("UPDATE public.profiles SET is_active=false WHERE id=$1", [alice]);
  assert.equal(await claim(), null, "closed accounts are not written to");
  await db.query("UPDATE public.profiles SET is_active=true WHERE id=$1", [alice]);
  await command(alice, "member.block", { targetId: chloe });
  assert.equal((await claim())?.conversations ?? 0, 0, "a blocked person never triggers or appears in an email");
  await later("8 days");
  const cd = await connect(chloe, dan);
  await send(chloe, cd); await later("1 hour");
  await db.query("INSERT INTO cafe_private.community_blocks(blocker_id,blocked_id) VALUES($1,$2)", [dan, chloe]);
  assert.equal(await claim(), null, "a block wins even over a connection still open");
  await db.query("DELETE FROM cafe_private.community_blocks WHERE blocker_id=$1", [dan]);
  await later("8 days");
  assert.equal(await claim(), null, "nothing older than a week");
  await send(chloe, cd); await later("1 hour");
  assert.equal((await claim())!.messages, 1, "an old message is not counted with the new one");

  assert.equal((await preference(id(6))).code, "agreement_required", "only Café members have the setting");
  for (const role of ["anon", "authenticated"]) for (const sql of ["cafe_unread_email_claim_server()", "cafe_unread_email_preference_server(NULL,NULL)", "cafe_unread_email_unsubscribe_server(NULL)"]) {
    await assert.rejects(call(`SELECT public.${sql} r`, [], role), /permission denied/);
  }
  await assert.rejects(call("SELECT to_jsonb(count(*)) r FROM cafe_private.community_email_settings"), /permission denied/);
  await assert.rejects(call("SELECT to_jsonb(count(*)) r FROM cafe_private.community_waiting(now())"), /permission denied/);
  await db.query("DELETE FROM auth.users WHERE id=$1", [bob]);
  assert.equal((await db.query("SELECT 1 FROM cafe_private.community_email_settings WHERE profile_id=$1", [bob])).rows.length, 0, "deleting an account removes its setting");
  console.log("PASS unread email rules: 30 minutes, absent people only, once per message, once a day, off switch, link, no private text, access");
}
run().finally(() => db.close()).catch(error => { console.error(error); process.exitCode = 1; });
