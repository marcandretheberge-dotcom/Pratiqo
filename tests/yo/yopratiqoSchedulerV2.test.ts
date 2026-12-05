import assert from "node:assert/strict";
import { recordAttempt } from "../../lib/yo/srs/engine";
import { importV1Record, recordV2Attempt, recordV2Exposure, planTravelReviews, recallAfterThirtyDays, type RecallObservation } from "../../lib/yo/srs/schedulerV2";
import { SRS_DAY_MS as DAY } from "../../lib/yo/srs/intervals";

const start = 20_000 * DAY;
const good = (day: number) => ({ at: start + day * DAY, correct: true, assisted: false, production: true, firstAttempt: true });
let record = recordV2Attempt(null, good(0)).record;
assert.equal(record.stage, 1);
assert.equal(record.dueAt, start + DAY);
for (const [day, next, stage] of [[1, 4, 2], [4, 11, 3], [11, 25, 4], [25, 55, 5], [55, 115, 6], [115, 205, 7]]) {
  const result = recordV2Attempt(record, good(day));
  assert.equal(result.record.stage, stage);
  assert.equal(result.record.dueAt, start + next * DAY);
  assert.deepEqual(result.milestones, stage === 4 ? ["mastery"] : []);
  record = result.record;
}
assert.equal(record.anchoredEver, false);
const early = recordV2Attempt(record, good(204));
assert.equal(early.record.stage, 7);
assert.equal(early.record.dueAt, start + 294 * DAY);
assert.deepEqual(early.milestones, []);
assert.equal(recordV2Exposure(record, start + 204 * DAY).dueAt, start + 294 * DAY);
const anchored = recordV2Attempt(record, good(205));
assert.equal(anchored.record.stage, 8);
assert.equal(anchored.record.dueAt, null);
assert.deepEqual(anchored.milestones, ["anchored"]);
assert.equal(recordV2Attempt(anchored.record, good(205)).applied, false);
assert.equal(recordV2Attempt(anchored.record, good(204)).applied, false);
const lost = recordV2Attempt(anchored.record, { ...good(206), correct: false }).record;
assert.equal(lost.stage, 7);
assert.equal(lost.dueAt, start + 296 * DAY);
assert.deepEqual(recordV2Attempt(lost, good(296)).milestones, []);
const assisted = recordV2Attempt(record, { ...good(205), assisted: true }).record;
assert.equal(assisted.stage, 6);
const reset = recordV2Attempt(record, { ...good(205), correct: false, doubleFailure: true }).record;
assert.equal(reset.stage, 0);
assert.equal(reset.dueAt, start + 205 * DAY);
assert.equal(recordV2Attempt(record, { ...good(205), production: false }).record.stage, 7);
assert.equal(recordV2Attempt(record, { ...good(205), firstAttempt: false }).record.stage, 7);

const legacy = recordAttempt(null, true, false, start);
const imported = importV1Record(legacy);
assert.equal(imported.dueAt, legacy.nextReviewAt);
assert.equal(imported.stage, legacy.streak);
assert.equal(recordV2Attempt(imported, good(1)).record.stage, 2);

const items = Array.from({ length: 21 }, (_, i) => ({
  id: String(i).padStart(2, "0"),
  record: { ...record, lastEventAt: start - DAY, dueAt: start + 90 * DAY },
}));
const plan = planTravelReviews(items, start, start, start + DAY);
assert.equal(plan.filter(item => item.pulledForward).length, 20);
assert.equal(plan.filter(item => !item.pulledForward)[0].nominalDueAt, start + 90 * DAY);
assert.deepEqual(planTravelReviews([...items].reverse(), start, start, start + DAY), plan);
assert.ok(planTravelReviews(items, start, start, null).every(item => !item.pulledForward));
assert.ok(planTravelReviews(items, start, start, start).every(item => !item.pulledForward));
assert.ok(planTravelReviews([{ id: "anchor", record: anchored.record }], start, start, start + DAY).length === 0);
assert.ok(planTravelReviews([{ id: "recent", record: { ...record, lastEventAt: start, dueAt: start + 90 * DAY } }], start, start, start + DAY).every(item => !item.pulledForward));

const observation: RecallObservation = { attemptId: "first", language: "it", at: start + 30 * DAY,
  previousExposureAt: start, historyComplete: true, firstProductionAttempt: true, correct: true, assisted: false };
const end = start + 31 * DAY;
assert.equal(recallAfterThirtyDays([{ ...observation, previousExposureAt: start + 29 * DAY }], "it", end).eligible, 0);
assert.equal(recallAfterThirtyDays([{ ...observation, historyComplete: false }], "it", end).eligible, 0);
assert.equal(recallAfterThirtyDays([{ ...observation, firstProductionAttempt: false }], "it", end).eligible, 0);
assert.equal(recallAfterThirtyDays([observation, observation], "it", end).eligible, 1);
assert.equal(recallAfterThirtyDays([observation, { ...observation, correct: false }], "it", end).eligible, 0);
const observations = Array.from({ length: 20 }, (_, i) => ({ ...observation, attemptId: String(i), correct: i < 15 }));
assert.equal(recallAfterThirtyDays(observations.slice(0, 19), "it", end).percentage, null);
assert.deepEqual(recallAfterThirtyDays(observations, "it", end), { eligible: 20, successes: 15, percentage: 75 });
assert.equal(recallAfterThirtyDays(observations, "es", end).eligible, 0);
console.log("Scheduler v2: all simulated deadlines, recall evidence, and travel-budget assertions passed");
