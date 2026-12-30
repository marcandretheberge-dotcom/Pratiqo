// In-memory PostgreSQL only. No DATABASE_URL, network or production credentials.
// A learner saves a project, then starts teaching: it stays theirs, and only theirs.
import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// The site and the database must agree on which learner terms are in force.
const version = /STUDENT_ONBOARDING_CONSENT_VERSION = "([^"]+)"/.exec(fs.readFileSync("lib/auth/studentOnboardingConsent.ts", "utf8"))[1];
const db = new PGlite();
const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const as = n => db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '${id(n)}', false);`);
const mine = async () => (await db.query("SELECT user_id, subject FROM student_learning_projects")).rows;
const save = subject => db.query("SELECT save_student_learning_project_v2('save',$1,'self','online','')", [subject]);
const migration = (name, folder = "migrations") => db.exec(fs.readFileSync("supabase/" + folder + "/" + name + ".sql", "utf8"));
const rules = async () => (await db.query("SELECT polname, polcmd, pg_get_expr(polqual, polrelid) AS reads, pg_get_expr(polwithcheck, polrelid) AS writes FROM pg_policy WHERE polrelid='student_learning_projects'::regclass ORDER BY 1")).rows;
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated, anon;
    CREATE TABLE profiles (id uuid PRIMARY KEY, role text NOT NULL, companion_chosen boolean, student_onboarding_consent_completed_at timestamptz, student_onboarding_consent_version text,
      name text, email text, city text, created_at timestamptz DEFAULT now(), is_active boolean, deactivated_at timestamptz, deleted_at timestamptz, anonymized_at timestamptz);
    INSERT INTO profiles (id, role, companion_chosen, student_onboarding_consent_completed_at, student_onboarding_consent_version) VALUES
      ('${id(1)}','student',true,now(),'${version}'), ('${id(2)}','student',true,now(),'${version}'), ('${id(3)}','teacher',false,NULL,NULL), ('${id(4)}','teacher',true,NULL,'${version}');
    ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY self_read ON profiles FOR SELECT TO authenticated USING (id = auth.uid());
    GRANT SELECT ON profiles TO authenticated, service_role;`);
  await migration("135_student_learning_projects");
  await migration("136_learning_project_save_and_directory");
  await as(1); await save("Espagnol");
  await as(2); await save("Guitare");
  await db.exec(`RESET ROLE; UPDATE profiles SET role='teacher' WHERE id='${id(1)}'`);
  await as(1); assert.deepEqual(await mine(), [], "today: hidden as soon as they teach");
  await assert.rejects(save("Piano"), /row-level security/);

  await db.exec("RESET ROLE"); const before = await rules(); await migration("20261229190000_learning_project_for_teachers_who_learn");
  assert.deepEqual((await rules()).filter(rule => rule.polname !== "student_learning_project_teaching_owner"), before, "existing rules are untouched");
  await as(1); assert.deepEqual(await mine(), [{ user_id: id(1), subject: "Espagnol" }], "nothing was lost, and only their own");
  await save("Piano"); assert.equal((await mine())[0].subject, "Piano");
  await db.query("UPDATE student_learning_projects SET subject='x' WHERE user_id=$1", [id(2)]);
  await assert.rejects(db.query("INSERT INTO student_learning_projects(user_id) VALUES ($1)", [id(3)]), /row-level security/);
  for (const n of [3, 4]) { await as(n); assert.deepEqual(await mine(), []); await assert.rejects(save("Piano"), /row-level security/, "only teaches"); }
  // Terms accepted long ago, or never recorded: closed until the ones in force are accepted, then everything is back.
  for (const old of ["'student_onboarding_consent_v0'", "NULL", "''"]) {
    await db.exec(`RESET ROLE; UPDATE profiles SET student_onboarding_consent_version=${old} WHERE id='${id(1)}'`);
    await as(1); assert.deepEqual(await mine(), [], "old terms: " + old); await assert.rejects(save("Chant"), /row-level security/);
  }
  await db.exec(`RESET ROLE; UPDATE profiles SET student_onboarding_consent_version='${version}' WHERE id='${id(1)}'`);
  await as(1); assert.equal((await mine())[0].subject, "Piano", "nothing was lost meanwhile");
  await as(2); assert.deepEqual(await mine(), [{ user_id: id(2), subject: "Guitare" }], "learners: unchanged");
  await db.exec("RESET ROLE; SET ROLE anon"); await assert.rejects(db.query("SELECT teaches_and_learns()"), /permission denied/);

  await db.exec("RESET ROLE");
  // Twice: running the undo again by mistake must be harmless.
  for (let i = 0; i < 2; i++) await migration("20261229190000_learning_project_for_teachers_who_learn", "rollbacks");
  assert.deepEqual(await rules(), before, "back to exactly the rules of today");
  await as(1); assert.deepEqual(await mine(), []);
  await as(2); assert.equal((await mine()).length, 1);
  await db.exec("RESET ROLE"); assert.equal((await mine()).length, 2, "undoing it removes no project");
  console.log("PASS: a learner who starts teaching keeps their project; everyone else is unchanged; reversible.");
} finally { await db.close(); }
