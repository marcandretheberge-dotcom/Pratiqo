import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

type Input = Record<string, unknown>;
type Device = { endpoint: string; version: string };

test("private inbox push registrations and single-use delivery claims in PostgreSQL", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const admin = randomUUID(), second = randomUUID(), student = randomUUID(), teacher = randomUUID();
  const endpoint = "https://push.example.test/phone";
  const phone = { endpoint };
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
      id uuid PRIMARY KEY, teacher_id text, student_id uuid, slot_date date, time_slot text, date text, time text,
      status text, cancelled_at timestamptz, cancelled_by uuid, cancelled_by_role text
    );
  `);
  for (const file of ["20261231120000_pratiqo_inbox", "20261231130000_pratiqo_inbox_push"]) {
    await db.exec(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
  }
  for (const [id, role] of [[admin,"admin"], [second,"admin"], [student,"student"], [teacher,"teacher"]]) {
    await db.query("INSERT INTO auth.users(id) VALUES ($1)", [id]);
    await db.query("INSERT INTO public.profiles(id,role) VALUES ($1,$2)", [id,role]);
  }

  async function rpc<T>(sql: string, params: unknown[]) {
    await db.exec("SET ROLE service_role");
    try {
      const result = await db.query<{ value: T }>(sql, params);
      return result.rows[0].value;
    } finally {
      await db.exec("RESET ROLE");
    }
  }
  const push = <T = unknown>(actor: string, action: string, input: Input) =>
    rpc<T>("SELECT public.pratiqo_inbox_push($1,$2,$3) AS value", [actor, action, JSON.stringify(input)]);
  const inbox = (actor: string, action: string, input: Input) =>
    rpc<{id:string}>("SELECT public.pratiqo_inbox($1,$2,$3,$4) AS value",
      [actor, actor === admin, action, JSON.stringify(input)]);
  const send = async (recipient: string) => {
    const requestId = randomUUID();
    const {id} = await inbox(admin, "send", { recipient, requestId, subject: "Lesson timing", body: "Private" });
    assert.ok(id);
    return {id,requestId};
  };
  const claim = (message: Input) => push<{items:Device[]}>(admin, "claim", message);
  const denied = {error:"forbidden"}, yes = {subscribed:true}, no = {subscribed:false};

  await t.test("server-only grants, active profiles and role boundaries", async () => {
    for (const role of ["anon","authenticated","service_role"]) {
      await db.exec("SET ROLE " + role);
      try {
        await assert.rejects(db.query("SELECT endpoint FROM pratiqo_mail.push_devices"), /permission denied/);
        if (role !== "service_role") {
          await assert.rejects(db.query("SELECT public.pratiqo_inbox_cancelled(NULL,NULL,NULL,NULL,NULL,NULL)"), /permission denied/);
          await assert.rejects(db.query("SELECT public.pratiqo_inbox_expire_device(NULL,NULL)"), /permission denied/);
          await assert.rejects(db.query("SELECT public.pratiqo_inbox_push($1,'claim','{}')",[admin]),/permission denied/);
        }
      } finally { await db.exec("RESET ROLE"); }
    }
    assert.deepEqual(await push(student,"claim",{}), denied);
    assert.deepEqual(await push(teacher,"expire",phone), denied);
    assert.deepEqual(await push(admin,"subscribe",phone), denied);
    assert.deepEqual(await push(randomUUID(),"status",phone), denied);
    for (const bad of [null, 123, "http://push.example.test/abc", endpoint + " ", endpoint + "a".repeat(2048)]) {
      assert.deepEqual(await push(student,"subscribe",{endpoint:bad}), {error:"invalid"});
    }
  });

  await t.test("direct student message and admin reply, no alerts for read posts or announcements", async () => {
    const earlier = await send(student);
    assert.deepEqual(await push(student,"subscribe",phone), yes);
    assert.deepEqual(await claim(earlier),{items:[]});
    const direct = await send(student);
    assert.deepEqual(await push(second,"claim",direct),{items:[]});
    assert.deepEqual(await claim({...direct,id:earlier.id}),{items:[]});
    const {items} = await claim(direct);
    assert.equal(items.length,1);
    assert.deepEqual(Object.keys(items[0]).sort(), ["endpoint","version"]);
    assert.equal(items[0].endpoint, endpoint);
    assert.ok(items[0].version);
    assert.deepEqual(await claim(direct),{items:[]});
    const id = direct.id;
    const fromStudent = {id,requestId:randomUUID()};
    await inbox(student,"reply",{...fromStudent,body:"Next Monday?"});
    assert.deepEqual(await claim(fromStudent),{items:[]});
    const fromAdmin = {id,requestId:randomUUID()};
    await inbox(admin,"reply",{...fromAdmin,body:"Sure."});
    assert.equal((await claim(fromAdmin)).items.length,1);
    const read = await send(student);
    await inbox(student,"read",{id:read.id,through:1});
    assert.deepEqual(await claim(read),{items:[]});
    const requestId = randomUUID();
    const announcement = await inbox(admin,"announce",{requestId,count:2,subject:"News",body:"News!"});
    assert.ok(announcement.id);
    assert.deepEqual(await claim({id:announcement.id,requestId}),{items:[]});
  });

  await t.test("shared browser transfer, delayed stale rejection and opt-out are owner-safe", async () => {
    const previous = (await claim(await send(student))).items[0];
    const queued = await send(student);
    assert.deepEqual(await push(teacher,"status",phone), no);
    assert.deepEqual(await push(teacher,"unsubscribe",phone), no);
    assert.deepEqual(await push(student,"status",phone), yes);
    assert.deepEqual(await push(teacher,"subscribe",phone), yes);
    assert.deepEqual(await claim(queued),{items:[]});
    assert.deepEqual(await push(student,"unsubscribe",phone), no);
    assert.deepEqual(await push(admin,"expire",previous), {ok:true});
    assert.deepEqual(await push(teacher,"status",phone), yes);
    const current = (await claim(await send(teacher))).items[0];
    assert.notEqual(previous.version,current.version);
    assert.deepEqual(await push(admin,"expire",current), {ok:true});
    assert.deepEqual(await push(teacher,"status",phone), no);
    await push(teacher,"subscribe",phone);
    assert.deepEqual(await push(teacher,"unsubscribe",phone),no);
    assert.deepEqual(await claim(await send(teacher)),{items:[]});
  });

  await t.test("eligibility is rechecked at claim time, and stale posts stay silent", async () => {
    await push(student,"subscribe",phone);
    const hidden = await send(student);
    await db.query("UPDATE public.profiles SET deletion_requested_at = now() WHERE id=$1",[student]);
    assert.deepEqual(await push(student,"subscribe",phone),denied);
    assert.deepEqual(await claim(hidden),{items:[]});
    await db.query("UPDATE public.profiles SET deletion_requested_at = NULL WHERE id=$1",[student]);
    assert.deepEqual(await claim(hidden),{items:[]});
    const blocked = await send(student);
    await db.query("UPDATE auth.users SET banned_until = now()+interval '1 day' WHERE id=$1",[student]);
    assert.deepEqual(await push(student,"status",phone),denied);
    assert.deepEqual(await claim(blocked),{items:[]});
    await db.query("UPDATE auth.users SET banned_until = NULL WHERE id=$1",[student]);
    assert.deepEqual(await claim(blocked),{items:[]});
  });

  await t.test("only a committed cancellation of this booking creates one notice for the opposite participant", async () => {
    const booking = randomUUID(), secondBooking = randomUUID();
    await db.query("INSERT INTO public.teachers(id,user_id) VALUES ('tutor',$1)",[teacher]);
    await db.query("INSERT INTO public.bookings(id,student_id,teacher_id,status) VALUES ($1,$3,'tutor','confirmed'),($2,$3,'tutor','confirmed')",
      [booking,secondBooking,student]);
    const teacherPhone = {endpoint: endpoint + "teacher"};
    const cancel = (id: string, actor: string, at: string, recipient: string) =>
      rpc<{items:Device[]}>("SELECT public.pratiqo_inbox_cancelled($1,$2,$3,$4,$5,$6) AS value",
        [actor,id,at,recipient,"Cancelled lesson","Open the booking for details."]);
    const stamp = async (id: string, actor: string, role: string) => {
      const result = await db.query<{at:string}>(`
        UPDATE public.bookings SET status='cancelled', cancelled_by=$2,
          cancelled_at=clock_timestamp(), cancelled_by_role=$3 WHERE id=$1 RETURNING cancelled_at::text AS at
      `,[id,actor,role]);
      return result.rows[0].at;
    };
    const skipped = {items:[]};
    await push(teacher,"subscribe",teacherPhone);
    assert.deepEqual(await cancel(booking,teacher,"2026-01-01",student),skipped);
    const at = await stamp(booking,teacher,"teacher");
    assert.deepEqual(await cancel(booking,teacher,"2026-01-01",student),skipped);
    assert.deepEqual(await cancel(booking,student,at,teacher),skipped);
    assert.deepEqual(await cancel(booking,teacher,at,teacher),skipped);
    assert.deepEqual(await cancel(booking,teacher,at,second),skipped);
    await db.query("UPDATE public.bookings SET cancelled_by_role='student' WHERE id=$1",[booking]);
    assert.deepEqual(await cancel(booking,teacher,at,student),skipped);
    await db.query("UPDATE public.bookings SET cancelled_by_role='teacher' WHERE id=$1",[booking]);
    await db.query("UPDATE public.profiles SET is_active=false WHERE id=$1",[student]);
    assert.deepEqual(await cancel(booking,teacher,at,student),skipped);
    await db.query("UPDATE public.profiles SET is_active=true WHERE id=$1",[student]);
    const notice = await cancel(booking,teacher,at,student);
    assert.deepEqual(notice.items.map(device => device.endpoint),[endpoint]);
    assert.deepEqual(await cancel(booking,teacher,at,student),skipped);
    const messages = await db.query<{member:string; system:boolean; unread:boolean}>(`
      SELECT d.member, m.author IS NULL AND m.from_team AND m.push_claimed_at IS NOT NULL AS system,
             d.seen < m.n AS unread
      FROM pratiqo_mail.threads th JOIN pratiqo_mail.deliveries d ON d.thread=th.id
      JOIN pratiqo_mail.posts m ON m.thread=th.id WHERE th.booking=$1
    `,[booking]);
    assert.deepEqual(messages.rows,[{member:student,system:true,unread:true}]);
    const reverse = await stamp(secondBooking,student,"student");
    const teacherDevices = (await cancel(secondBooking,student,reverse,teacher)).items;
    assert.deepEqual(teacherDevices.map(device => device.endpoint),[teacherPhone.endpoint]);
    const expire = (device:Device) => rpc("SELECT public.pratiqo_inbox_expire_device($1,$2)",[device.endpoint,device.version]);
    await push(teacher,"subscribe",teacherPhone);
    await expire(teacherDevices[0]);
    assert.deepEqual(await push(teacher,"status",teacherPhone),yes);
    const latest = (await claim(await send(teacher))).items[0];
    await expire(latest);
    assert.deepEqual(await push(teacher,"status",teacherPhone),no);
    const noDevice = randomUUID();
    await db.query("INSERT INTO public.bookings(id,student_id,teacher_id,status) VALUES ($1,$2,'tutor','confirmed')",
      [noDevice,student]);
    const beforeSubscription = await stamp(noDevice,student,"student");
    assert.deepEqual(await cancel(noDevice,student,beforeSubscription,teacher),skipped);
    await push(teacher,"subscribe",teacherPhone);
    assert.deepEqual(await cancel(noDevice,student,beforeSubscription,teacher),skipped);
    assert.equal((await db.query("SELECT id FROM pratiqo_mail.threads WHERE booking=$1",[noDevice])).rows.length,0);
    await push(teacher,"unsubscribe",teacherPhone);
  });

  await t.test("bounded registrations and removal on account deletion", async () => {
    for (let i=1; i<=8; i++) {
      assert.deepEqual(await push(student,"subscribe",{endpoint:endpoint+i}),yes);
    }
    assert.deepEqual(await push(student,"status",phone),no);
    const active = await claim(await send(student));
    assert.equal(active.items.length,8);
    assert.equal(new Set(active.items.map(device => device.endpoint)).size,8);
    await db.query("DELETE FROM public.profiles WHERE id=$1",[student]);
    const result = await db.query("SELECT * FROM pratiqo_mail.push_devices WHERE member=$1",[student]);
    assert.equal(result.rows.length,0);
  });
});
