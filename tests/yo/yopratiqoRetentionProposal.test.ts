import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("proposed learner-wide retention on a synthetic account history", async () => {
  const db = new PGlite();
  try {
    const sql = await readFile("docs/yo/retention-preview.sql", "utf8");
    await db.exec(`
      SET TIME ZONE 'America/Toronto';
      CREATE TABLE retention_example_accounts(id text PRIMARY KEY, deletion_requested_at timestamptz, history_complete boolean NOT NULL);
      CREATE TABLE retention_example_paid_access(learner_id text, course text, ends_at timestamptz NOT NULL);
      CREATE TABLE retention_example_events(learner_id text, course text, kind text, saved_at timestamptz NOT NULL);
      INSERT INTO retention_example_accounts VALUES
        ('free', null, true), ('paid', null, true), ('empty', null, true),
        ('legacy', null, false), ('deleted', '2028-02-20 10:00Z', false);
      INSERT INTO retention_example_paid_access VALUES
        ('paid', 'es', '2027-04-01 12:00Z'), ('paid', 'it', '2027-09-01 12:00Z'),
        ('deleted', 'de', '2030-05-01 12:00Z');
      INSERT INTO retention_example_events VALUES
        ('free', 'ja', 'lesson', '2024-02-29 23:30Z'),
        ('paid', 'es', 'lesson', '2027-01-01 00:00Z'),
        ('legacy', 'de', 'review', '2020-06-02 08:00Z'),
        ('empty', 'it', 'sign_in', '2025-06-02 08:00Z'),
        ('empty', 'it', 'welcome_pass', '2025-06-02 08:00Z');
    `);

    type Row = { id: string; decision: string; learning_anniversary: Date | null };
    async function preview(at: string) {
      const { rows } = await db.query<Row>(sql, [at]);
      return Object.fromEntries(rows.map(({ id, decision, learning_anniversary }) =>
        [id, [decision, learning_anniversary?.toISOString() ?? null]]));
    }
    const before = await preview("2025-02-28T23:29:59.999999Z");
    assert.deepEqual(before.free, ["retain", "2025-02-28T23:30:00.000Z"]);
    assert.deepEqual((await preview("2025-02-28T23:30Z")).free, ["eligible_for_expiry", before.free[1]]);
    assert.deepEqual(before.empty, ["no_clock", null]);
    assert.deepEqual(before.legacy, ["reconcile_history", null]);
    assert.deepEqual(before.paid, ["retain", "2028-09-01T12:00:00.000Z"]);

    // The latest saved activity can be free and in a different language from the paid access.
    await db.exec(`INSERT INTO retention_example_events VALUES
      ('paid', 'fr', 'practice', '2027-11-15 11:00Z'),
      ('paid', 'pt', 'review', '2027-12-01 18:00Z'),
      ('paid', 'en', 'summary_refresh', '2028-01-19 00:00Z'),
      ('paid', 'en', 'attempted_purchase', '2028-02-01 00:00Z')`);
    const activity = await preview("2028-09-01T12:00Z");
    assert.deepEqual(activity.paid, ["retain", "2028-12-01T18:00:00.000Z"]);
    assert.deepEqual(activity.deleted, ["erase_on_request", null]);
    // A delayed duplicate carries the original save time.
    await db.exec("INSERT INTO retention_example_events VALUES ('paid', 'es', 'lesson', '2027-01-01 00:00Z')");
    assert.deepEqual(await preview("2028-09-01T12:00Z"), activity);

    await db.exec("INSERT INTO retention_example_paid_access VALUES ('paid', 'zh', '2028-12-10 12:00Z')");
    const renewed = await preview("2028-12-01T18:00Z");
    assert.deepEqual(renewed.paid, ["retain", "2029-12-10T12:00:00.000Z"]);
    assert.deepEqual(renewed.free, activity.free);
    const expired = await preview("2029-12-10T12:00Z");
    assert.deepEqual(expired.paid, ["eligible_for_expiry", renewed.paid[1]]);
    assert.deepEqual(await preview("2029-12-10T12:00Z"), expired);

    await db.exec("UPDATE retention_example_accounts SET deletion_requested_at='2028-01-15 09:00Z' WHERE id='paid'");
    assert.equal((await preview("2028-01-15T09:00Z")).paid[0], "erase_on_request");
  } finally {
    await db.close();
  }
});
