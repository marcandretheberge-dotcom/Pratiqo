/** The migration on a Café that already has conversations: nothing lost, no false "unread" or "seen". */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const NAME = "20261229150000_cafe_conversation_state.sql";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [alice, bob] = [id(2), id(3)];
const db = new PGlite();
async function run() {
  const apply = (name: string) => db.exec(readFileSync(`supabase/migrations/${name}`, "utf8"));
  await db.exec(readFileSync("tests/cafe/sql/setup.sql", "utf8").replace(/^\\.*$/gm, "").replace(/^CREATE EXTENSION.*$/m, ""));
  const names = readdirSync("supabase/migrations").filter(name => /^\d+_cafe_.*\.sql$/.test(name)).sort();
  assert.ok(names.includes(NAME));
  for (const name of names.slice(0, names.indexOf(NAME))) await apply(name);
  const call = async (sql: string, args: unknown[], role = "service_role") => {
    await db.exec(`SET ROLE ${role}`);
    try { return (await db.query<{ r: Record<string, never> }>(sql, args)).rows[0].r as Record<string, any>; } // eslint-disable-line @typescript-eslint/no-explicit-any
    finally { await db.exec("RESET ROLE"); }
  };
  const command = (actor: string, action: string, payload: object) => call("SELECT public.cafe_community_people_command_server($1,$2,$3) r", [actor, action, JSON.stringify(payload)]);
  const view = (actor: string, room: string | null = null) => call("SELECT public.cafe_community_people_snapshot_server($1,$2) r", [actor, room]);
  for (const actor of [alice, bob]) assert.equal((await command(actor, "profile.save", { displayName: "Test", nativeLanguages: ["fr"], learningLanguages: ["it"], adultAgreement: true, rulesAgreement: true, discoverable: true })).ok, true);
  const { friendshipId } = await command(alice, "friend.request", { targetId: bob, introduction: "Ciao", requestId: randomUUID() });
  await command(bob, "friend.respond", { friendshipId, accept: true });
  const send = (body: string) => command(alice, "message.send", { roomId: friendshipId, body, requestId: randomUUID() });
  await send("Before");
  const before = await view(bob, friendshipId);
  assert.equal("unread" in before.friends[0], false);

  await apply(NAME);
  const after = await view(bob, friendshipId);
  assert.equal(after.friends[0].unread, 0, "history is not announced as unread");
  assert.equal(after.friends[0].lastMessage.body, "Before");
  assert.equal((await view(alice, friendshipId)).room.peerReadAt, null, "history is not claimed as seen");
  assert.deepEqual(after.room.messages.map(({ reactions, ...rest }: { reactions: unknown[] }) => { assert.deepEqual(reactions, []); return rest; }), before.room.messages);
  assert.deepEqual(Object.keys(after).sort(), Object.keys(before).sort());
  await send("After");
  assert.equal((await view(bob)).friends[0].unread, 1);
  assert.equal((await command(bob, "conversation.read", { roomId: friendshipId, messageId: (await view(bob, friendshipId)).room.messages[1].id })).ok, true);
  assert.ok((await view(alice, friendshipId)).room.peerReadAt);

  for (const role of ["anon", "authenticated"]) await assert.rejects(call("SELECT public.cafe_community_people_snapshot_server($1,NULL) r", [alice], role), /permission denied/);
  await assert.rejects(call("SELECT cafe_private.community_people_command_base($1,'x','{}') r", [alice]), /permission denied/);
  await assert.rejects(call("SELECT to_jsonb(count(*)) r FROM cafe_private.community_reads", []), /permission denied/);
  await db.query("DELETE FROM auth.users WHERE id=$1", [alice]);
  const left = await db.query<{ n: number }>("SELECT (SELECT count(*) FROM cafe_private.community_reads)::int+(SELECT count(*) FROM cafe_private.community_reactions)::int n");
  assert.equal(left.rows[0].n, 0, "deleting an account removes its reading positions and reactions");
  console.log("PASS conversation state on an existing Café: history kept, no false unread or seen, private access, account deletion");
}
run().finally(() => db.close()).catch(error => { console.error(error); process.exitCode = 1; });
