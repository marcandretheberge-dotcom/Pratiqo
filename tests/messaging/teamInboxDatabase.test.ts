import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Addressee, Destination, TeamDetail, TeamList } from "../../lib/teamInbox";

// Exercise the migration itself against PostgreSQL in memory. No credentials,
// running Supabase, network, or existing user data are required.
test("service inbox in PostgreSQL", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const team = randomUUID(), coworker = randomUUID(), student = randomUUID();
  const tutor = randomUUID(), other = randomUUID(), booking = randomUUID();
  const teacherRow = "teacher-alex";
  const blocked = ["inactive", "deactivated", "deleting", "deleted", "anonymized",
    "guest", "removed", "banned", "missingAuth"].map(() => randomUUID());

  async function addAccount(id: string, name: string, role = "student") {
    await db.query("INSERT INTO auth.users(id,email) VALUES ($1,$2)", [id, name + "@example.test"]);
    await db.query("INSERT INTO public.profiles(id,name,email,role) VALUES ($1,$2,$3,$4)",
      [id, name, name + "@example.test", role]);
  }
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY, email text, is_anonymous boolean DEFAULT false,
      deleted_at timestamptz, banned_until timestamptz
    );
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY, name text, email text, role text, is_active boolean DEFAULT true,
      deactivated_at timestamptz, deletion_requested_at timestamptz, deleted_at timestamptz,
      anonymized_at timestamptz
    );
    CREATE TABLE public.teachers (id text PRIMARY KEY, user_id uuid);
    CREATE TABLE public.bookings (
      id uuid PRIMARY KEY, teacher_id text, student_id uuid, slot_date date, time_slot text, date text, time text
    );
  `);
  await db.exec(readFileSync("supabase/migrations/20261231120000_pratiqo_inbox.sql", "utf8"));
  await addAccount(team, "Admin", "admin");
  await addAccount(coworker, "OtherAdmin", "admin");
  await addAccount(student, "Kim");
  await addAccount(tutor, "Alex", "teacher");
  await addAccount(other, "Lee"); // Never booked or started a lesson.
  for (const [i, id] of blocked.entries()) await addAccount(id, "Disabled" + i);
  await db.exec(`
    UPDATE public.profiles SET is_active=false WHERE id='${blocked[0]}';
    UPDATE public.profiles SET deactivated_at=now() WHERE id='${blocked[1]}';
    UPDATE public.profiles SET deletion_requested_at=now() WHERE id='${blocked[2]}';
    UPDATE public.profiles SET deleted_at=now() WHERE id='${blocked[3]}';
    UPDATE public.profiles SET anonymized_at=now() WHERE id='${blocked[4]}';
    UPDATE auth.users SET is_anonymous=true WHERE id='${blocked[5]}';
    UPDATE auth.users SET deleted_at=now() WHERE id='${blocked[6]}';
    UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id='${blocked[7]}';
    DELETE FROM auth.users WHERE id='${blocked[8]}';
    INSERT INTO public.teachers VALUES ('${teacherRow}', '${tutor}');
    INSERT INTO public.bookings VALUES ('${booking}', '${teacherRow}', '${student}',
      '2027-01-08', '13:00', '2027-01-07', '12:00');
  `);
  type Input = Record<string, unknown>;
  type Id = { id: string };
  async function rpc<T = unknown>(actor: string, admin: boolean, action: string, input: Input = {}) {
    await db.exec("SET ROLE service_role");
    try {
      const result = await db.query<{ data: T }>("SELECT public.pratiqo_inbox($1,$2,$3,$4) AS data",
        [actor, admin, action, JSON.stringify(input)]);
      return result.rows[0].data;
    } finally {
      await db.exec("RESET ROLE");
    }
  }
  const admin = <T = unknown>(action: string, input?: Input) => rpc<T>(team, true, action, input);
  const member = <T = unknown>(action: string, input?: Input) => rpc<T>(student, false, action, input);
  const first = { recipient: student, booking, subject: "Horaire", body: "Quel autre jour te conviendrait ?", requestId: randomUUID() };

  await t.test("no direct table, private helper or public RPC access from user roles", async () => {
    const permissions = await db.query<{ relrowsecurity: boolean }>(`
      SELECT relname, relrowsecurity FROM pg_class
      WHERE relnamespace = 'pratiqo_mail'::regnamespace AND relkind='r'
    `);
    assert.equal(permissions.rows.length, 3);
    assert.ok(permissions.rows.every(r => r.relrowsecurity));
    for (const role of ["anon", "authenticated", "service_role"]) {
      await db.exec("SET ROLE " + role);
      try {
        await assert.rejects(db.query("SELECT * FROM pratiqo_mail.posts"), /permission denied/);
        await assert.rejects(db.query("SELECT * FROM pratiqo_mail.accounts"), /permission denied/);
        if (role !== "service_role") {
          await assert.rejects(db.query("SELECT public.pratiqo_inbox($1,true,'preview','{}')", [team]), /permission denied/);
        }
      } finally { await db.exec("RESET ROLE"); }
    }
    assert.deepEqual(await rpc(student, true, "preview"), {error:"forbidden"});
    for (const action of ["preview", "announce", "search", "recipient", "send"]) {
      assert.deepEqual(await member(action, first), {error:"forbidden"});
    }
    for (const actor of [...blocked, randomUUID()]) {
      assert.deepEqual(await rpc(actor, false, "list"), {error:"forbidden"});
      assert.deepEqual(await admin("send", {...first, recipient: actor, booking: undefined}), {error:"not_found"});
    }
    assert.deepEqual(await admin("send", {...first, recipient: coworker, booking: undefined}), {error:"not_found"});
    assert.deepEqual(await rpc(team, false, "list"), {items:[], unread:0, more:false});
    assert.deepEqual(await rpc(team, false, "unread"), {unread:0});
  });

  await t.test("search, preview and the booking shortcut use the same eligible accounts", async () => {
    assert.deepEqual(await admin("preview"), {count:3});
    const matches = await admin<{items:Addressee[]}>("search", {q:"ExAMple"});
    assert.deepEqual(matches.items.map(m => m.id), [tutor, student, other]);
    assert.deepEqual(await admin("search",{q:"%"}), {items:[]});
    assert.deepEqual(await admin("search",{q:"_"}), {items:[]});
    for (const recipient of [student, tutor]) {
      const target = await admin<Destination>("recipient", {recipient, booking});
      assert.equal(target.recipient.id, recipient);
      assert.equal(target.booking, booking);
      assert.equal(target.participant, recipient === tutor ? "teacher" : "student");
      assert.equal(target.lessonDate, "2027-01-08");
      assert.equal(target.lessonTime, "13:00");
    }
    assert.deepEqual(await admin("recipient",{recipient:other,booking}), {error:"not_found"});
    assert.deepEqual(await admin("send",{...first,recipient:other}), {error:"not_found"});
    assert.deepEqual(await admin("send",{...first,booking:randomUUID()}), {error:"not_found"});
    await db.exec("UPDATE public.bookings SET slot_date=NULL, time_slot=NULL");
    const fallback = await admin<Destination>("recipient", {recipient:student,booking});
    assert.equal(fallback.lessonDate,"2027-01-07");
    assert.equal(fallback.lessonTime,"12:00");
    assert.deepEqual(await admin("send",{...first,body:"  \n\t"}), {error:"invalid"});
    assert.deepEqual(await admin("send",{...first,body:"x".repeat(3001)}), {error:"invalid"});
    assert.deepEqual(await admin("send",{...first,subject:"x".repeat(121)}), {error:"invalid"});
    assert.deepEqual(await admin("send",{...first,requestId:null}), {error:"invalid"});
    assert.deepEqual(await admin("list",{offset:-1}), {error:"invalid"});
  });

  const {id} = await admin<Id>("send", first);
  assert.ok(id);
  await t.test("two-way private conversation, shared staff state, no teacher or sender metadata leak", async () => {
    assert.deepEqual(await admin("send", first), {id});
    assert.deepEqual(await admin("send", {...first, body:"different"}), {error:"conflict"});
    assert.deepEqual(await admin("reply", {id, ...first}), {error:"conflict"});
    const inbox = await member<TeamList>("list");
    assert.equal(inbox.unread,1);
    assert.equal(inbox.items.length,1);
    assert.equal(inbox.items[0].booking,booking);
    assert.equal(inbox.items[0].preview,first.body);
    assert.equal(inbox.items[0].lessonTime,"12:00");
    assert.equal(inbox.more,false);
    const detail = await member<TeamDetail>("detail",{id});
    assert.equal(detail.item.id,id);
    assert.equal(detail.messages[0].fromTeam,true);
    for (const data of [detail, inbox]) {
      const text=JSON.stringify(data);
      for (const privateField of [team, tutor, student, "@example.test", "requestId", "recipient", "audience", "author"]) {
        assert.equal(text.includes(privateField),false);
      }
    }
    for (const action of ["read","reply","detail"]) {
      assert.deepEqual(await rpc(tutor,false,action,{id,body:"bad",requestId:randomUUID(),through:1}), {error:"not_found"});
    }
    assert.deepEqual(await rpc(tutor,false,"list"), {items:[],unread:0,more:false});
    assert.deepEqual(await member("unread"),{unread:1}); // Reading metadata does not mark it.
    assert.deepEqual(await member("read",{id,through:2}),{error:"invalid"});
    assert.deepEqual(await member("read",{id,through:1}),{ok:true});
    assert.deepEqual(await member("unread"),{unread:0});
    const response = {id, requestId:randomUUID(), body:"Samedi à 11 h", fromTeam:true, recipient:other};
    assert.deepEqual(await member("reply",response),{id});
    assert.deepEqual(await member("reply",response),{id});
    assert.deepEqual(await member("reply",{...response,body:"edited"}),{error:"conflict"});
    assert.deepEqual(await member("unread"),{unread:0});
    const staff = await admin<TeamDetail>("detail",{id});
    assert.equal(staff.messages.length,2);
    assert.equal(staff.messages[1].fromTeam,false);
    assert.equal(staff.messages[1].body,response.body);
    assert.equal(staff.item.recipient?.id,student);
    assert.equal(staff.item.recipient?.email,"Kim@example.test");
    assert.deepEqual(await rpc(coworker,true,"unread"), {unread:1});
    assert.deepEqual(await rpc(coworker,true,"read",{id,through:2}),{ok:true});
    assert.deepEqual(await admin("unread"),{unread:0});
    assert.deepEqual(await admin("reply",{id,body:"Merci",requestId:randomUUID()}),{id});
    assert.deepEqual(await member("read",{id,through:1}),{ok:true});
    assert.deepEqual(await member("unread"),{unread:1});
    assert.deepEqual(await member("read",{id,through:3}),{ok:true});
    assert.deepEqual(await member("read",{id,through:2}),{ok:true});
    assert.deepEqual(await member("unread"),{unread:0});
  });

  await t.test("announcements are atomic, private, one-way and frozen at send time", async () => {
    const post = {requestId:randomUUID(), subject:"Support", body:"Info", count:3};
    assert.deepEqual(await admin("announce",{...post, count:2}),{error:"audience_changed"});
    assert.deepEqual(await admin("announce",{...post,booking}),{error:"invalid"});
    assert.deepEqual(await admin("announce",{...post,recipient:tutor}),{error:"invalid"});
    assert.deepEqual(await member("unread"),{unread:0});
    assert.equal((await admin<TeamList>("list")).items.length,1);
    const announcement = await admin<Id>("announce",post);
    assert.ok(announcement.id);
    const late = randomUUID();
    await addAccount(late,"Later");
    assert.deepEqual(await admin("preview"),{count:4});
    assert.deepEqual(await admin("announce",post),announcement);
    assert.deepEqual(await admin("announce",{...post,count:4}),{error:"conflict"});
    assert.deepEqual(await rpc(late,false,"list"),{items:[],more:false,unread:0});
    const teamView = await admin<TeamDetail>("detail",announcement);
    assert.equal(teamView.item.count,3);
    assert.equal(teamView.item.announcement,true);
    assert.deepEqual(await admin("unread"),{unread:0});
    for (const person of [student,other,tutor]) {
      const inbox = await rpc<TeamList>(person,false,"list");
      assert.equal(inbox.unread,1);
      assert.equal(inbox.items[0].id,announcement.id);
      assert.equal(inbox.items[0].count,undefined);
      assert.equal(inbox.items[0].recipient,undefined);
      assert.equal(inbox.items[0].booking,null);
      assert.deepEqual(await rpc(person,false,"reply",{...announcement,body:"Hello",requestId:randomUUID()}),{error:"forbidden"});
    }
    assert.deepEqual(await admin("reply",{...announcement,body:"Hello",requestId:randomUUID()}),{error:"forbidden"});
    assert.deepEqual(await rpc(other,false,"read",{...announcement,through:1}),{ok:true});
    assert.deepEqual(await rpc(other,false,"unread"),{unread:0});
    assert.deepEqual(await member("unread"),{unread:1});
    assert.deepEqual(await rpc(tutor,false,"unread"),{unread:1});
    assert.deepEqual(await member("read",{...announcement,through:1}),{ok:true});
  });

  await t.test("cursor pages are ordered and contain no gaps or duplicates", async () => {
    for (let i=4; i<=53; i++) {
      assert.deepEqual(await member("reply",{id,body:String(i),requestId:randomUUID()}),{id});
    }
    const latest = await member<TeamDetail>("detail",{id});
    assert.equal(latest.messages.length,50);
    assert.equal(latest.more,true);
    assert.equal(latest.messages[0].id,4);
    assert.equal(latest.messages[49].id,53);
    const earlier = await member<TeamDetail>("detail",{id,before:latest.messages[0].id});
    assert.deepEqual(earlier.messages.map(m => m.id),[1,2,3]);
    assert.equal(earlier.more,false);
    for (let i=0; i<29; i++) {
      const result=await admin<Id>("send",{...first,subject:"N"+i,requestId:randomUUID()});
      assert.ok(result.id);
    }
    const a=await member<TeamList>("list"), b=await member<TeamList>("list",{offset:30});
    assert.equal(a.more,true);
    assert.equal(a.unread,29);
    assert.equal(b.unread,29);
    assert.equal(b.more,false);
    assert.equal(a.items.length,30);
    assert.equal(b.items.length,1);
    assert.equal(new Set([...a.items,...b.items].map(v=>v.id)).size,31);
  });

  await t.test("deactivation prevents both future messages and access, old threads remain with staff", async () => {
    await db.query("UPDATE public.profiles SET is_active=false WHERE id=$1", [student]);
    assert.deepEqual(await member("list"),{error:"forbidden"});
    assert.deepEqual(await admin("reply",{id,body:"Hello",requestId:randomUUID()}),{error:"not_found"});
    assert.equal((await admin<TeamDetail>("detail",{id})).item.id,id);
    await db.query("UPDATE public.profiles SET role='teacher' WHERE id=$1", [team]);
    assert.deepEqual(await admin("list"),{error:"forbidden"});
  });
});
