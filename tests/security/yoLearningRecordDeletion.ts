import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Use the shipped Yo schemas. Only their pre-existing platform dependencies are fixtures.
export async function checkLearningRecordDeletion() {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA auth;
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
      CREATE TABLE auth.users(id uuid PRIMARY KEY, is_anonymous boolean DEFAULT false, banned_until timestamptz, deleted_at timestamptz);
      CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
        is_active boolean DEFAULT true, deactivated_at timestamptz, deletion_requested_at timestamptz, deleted_at timestamptz, anonymized_at timestamptz);
      CREATE TABLE public.teachers(id text PRIMARY KEY, user_id uuid);
      CREATE TABLE public.bookings(id uuid PRIMARY KEY, student_id uuid, teacher_id text, status text);
    `);
    for (const migration of [
      "077_booking_yopratiqo_learning_summaries", "078_yopratiqo_progress_snapshots",
      "20261124155352_yo_srs_server_state", "20261124200500_yo_daily_loop",
      "20261125020143_yo_speech_bounded_practice", "20261127012305_yo_real_xp_rankings",
      "20261130120000_yopratiqo_server_only_writes", "20261201044408_yopratiqo_booking_scoped_summaries",
      "20261204043230_yopratiqo_preserve_progress_completion", "20261204044634_yopratiqo_preserve_module_completion",
      "20261204065435_yopratiqo_align_completion_state",
    ]) {
      await db.exec(await readFile(`supabase/migrations/${migration}.sql`, "utf8"));
    }
    const ownerGuard = await readFile("docs/yo/srs-active-owner.sql", "utf8");
    await db.exec(ownerGuard);
    await db.exec(ownerGuard);
    const requested = randomUUID(), other = randomUUID(), friend = randomUUID();
    const personalRows = [
      ["booking_yopratiqo_learning_summaries", "(student_id,booking_id,teacher_id,consent_granted,consent_granted_at,summary_version,shared_language,summary) VALUES ($1,$1,'t',true,now(),'v2','it','{\"discipline\":\"it\"}')"],
      ["yopratiqo_progress_snapshots", "(user_id,course_id,module_id,module_title,discipline) VALUES ($1,'italian','intro','Lesson','Languages')"],
      ["yo_srs_items", "(user_id,item_id,language,course_id,last_at,next_review_at) VALUES ($1,'phrase','it','italian',100,200)"],
      ["yo_learning_events", "(user_id,attempt_id,event_type) VALUES ($1,$1,'practice')"],
      ["yo_srs_import_state", "(user_id) VALUES ($1)"],
      ["yo_daily_preferences", "(user_id,timezone) VALUES ($1,'America/Toronto')"],
      ["yo_daily_completions", "(user_id,day,kind,item_id) VALUES ($1,current_date,'mission','phrase')"],
      ["yo_daily_artifacts", "(user_id,artifact_id) VALUES ($1,'artifact-it-u01')"],
      ["yo_speech_usage", "(user_id,request_id,language,scenario,consent_version,remember_corrections) VALUES ($1,$1,'it','cafe','yo-voice-2026-11-24',true)"],
      ["yo_error_events", "(user_id,id,language,locale,target,hint,srs,due_at) VALUES ($1,$1,'it','fr','grazie','merci','{}',100)"],
      ["yo_speech_review_receipts", "(user_id,attempt_id,item_id) VALUES ($1,$1,$1)"],
      ["yo_ranking_profiles", "(user_id) VALUES ($1)"],
      ["yo_ranked_events", "(user_id,language,item_id) VALUES ($1,'it','course:phrase')"],
      ["yo_rank_limits", "(user_id,kind,minute_started,minute_count,day_started,day_count) VALUES ($1,'attempt',now(),1,current_date,1)"],
    ] as const;
    for (const owner of [requested, other, friend]) {
      await db.query("INSERT INTO auth.users(id) VALUES ($1)", [owner]);
      await db.query("INSERT INTO public.profiles(id) VALUES ($1)", [owner]);
    }
    for (const owner of [requested, other]) {
      await db.query("INSERT INTO public.bookings VALUES ($1,$1,'t','confirmed')", [owner]);
      for (const [table, values] of personalRows) await db.query(`INSERT INTO public.${table} ${values}`, [owner]);
    }
    // Exercise both ends of each relationship, and an unrelated pair that must survive.
    for (const [left, right] of [[requested, other], [friend, requested], [other, friend]]) {
      await db.query("INSERT INTO public.yo_rank_friendships(requester_id,recipient_id,status) VALUES ($1,$2,'accepted')", [left,right]);
      await db.query("INSERT INTO public.yo_rank_blocks(blocker_id,blocked_id) VALUES ($1,$2)", [left,right]);
    }
    await db.exec("UPDATE public.yo_speech_budget SET reserved_micro_usd=400000");

    async function verifyOwners(requestedRows: number) {
      for (const [table] of personalRows) {
        const ownerColumn = table === "booking_yopratiqo_learning_summaries" ? "student_id" : "user_id";
        const { rows } = await db.query<{ mine: number; survivor: number }>(
          `SELECT count(*) FILTER (WHERE ${ownerColumn}=$1)::int AS mine,
                  count(*) FILTER (WHERE ${ownerColumn}=$2)::int AS survivor FROM public.${table}`, [requested, other]);
        assert.deepEqual(rows[0], { mine: requestedRows, survivor: 1 }, table);
      }
    }
    await db.query("UPDATE public.profiles SET is_active=false, deletion_requested_at=now() WHERE id=$1", [requested]);
    await db.exec("SET ROLE service_role");
    const guardedTables = ["yo_srs_items", "yo_srs_import_state", "yo_learning_events", "yo_daily_preferences", "yo_daily_completions", "yo_daily_artifacts"];
    for (const [table, values] of personalRows.filter(([table]) => guardedTables.includes(table))) {
      await assert.rejects(db.query(`INSERT INTO public.${table} ${values}`, [requested]), /yo_learning_owner_inactive/, table);
    }
    await assert.rejects(db.query("UPDATE public.yo_srs_items SET attempts=attempts+1 WHERE user_id=$1", [requested]), /yo_learning_owner_inactive/);
    await db.query("UPDATE public.yo_srs_items SET attempts=attempts+1 WHERE user_id=$1", [other]);
    await db.exec("RESET ROLE");
    // Exercise each lifecycle signal independently, including a previously
    // signed-in owner who still has an undelivered attempt on another device.
    for (const [table, field, blocked, restored] of [
      ["public.profiles","is_active","false","true"],
      ["public.profiles","deactivated_at","now()","NULL"],
      ["public.profiles","anonymized_at","now()","NULL"],
      ["public.profiles","deleted_at","now()","NULL"],
      ["public.profiles","deletion_requested_at","now()","NULL"],
      ["auth.users","deleted_at","now()","NULL"],
      ["auth.users","is_anonymous","true","false"],
      ["auth.users","banned_until","now()+interval '1 day'","now()-interval '1 day'"],
    ]) {
      await db.query(`UPDATE ${table} SET ${field}=${blocked} WHERE id=$1`, [other]);
      const update = () => db.query("UPDATE public.yo_srs_items SET attempts=attempts+1 WHERE user_id=$1", [other]);
      await assert.rejects(update(), /yo_learning_owner_inactive/, field);
      await db.query(`UPDATE ${table} SET ${field}=${restored} WHERE id=$1`, [other]);
      await update();
    }
    await verifyOwners(1); // Recording a request alone has never promised physical erasure.
    for (let run = 0; run < 2; run++) {
      await db.query("DELETE FROM auth.users WHERE id=$1", [requested]);
      await verifyOwners(0);
      for (const [table, left, right] of [
        ["yo_rank_friendships","requester_id","recipient_id"], ["yo_rank_blocks","blocker_id","blocked_id"],
      ]) {
        const { rows } = await db.query(`SELECT ${left} AS a, ${right} AS b FROM public.${table}`);
        assert.deepEqual(rows, [{ a: other, b: friend }], table);
      }
      const { rows } = await db.query("SELECT reserved_micro_usd::int AS amount FROM public.yo_speech_budget");
      assert.deepEqual(rows, [{ amount: 400000 }], "deletion cannot replenish the shared provider budget");
    }
    console.log("Account erasure cascades across 16 YoPratiqo tables and preserves the second learner and the provider budget");
  } finally {
    await db.close();
  }
}
