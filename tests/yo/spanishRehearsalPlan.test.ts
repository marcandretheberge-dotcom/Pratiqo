import assert from "node:assert/strict";
import {test} from "node:test";
import {spanishRehearsalPlan} from "../../tools/yo-pass-pilot/spanish-rehearsal";

for (const [course, variable] of [
  ["uy-spanish", "YO_PASS_TEST_PRICE_URUGUAY"],
  ["dr-spanish-a1", "YO_PASS_TEST_PRICE_DOMINICAN"],
] as const) {
  test(`${course} can run independently using its existing test price`, () => {
    const env = {[variable]: "price_123"};
    const eligible = {course, priceId: "price_123"};
    assert.deepEqual(spanishRehearsalPlan([course], env), [eligible]);
    const batch = spanishRehearsalPlan([], env);
    assert.deepEqual(batch.find(item => item.course === course), eligible);
    assert.ok(batch.some(item => item.course !== course && "error" in item));
  });
}
test("a shared price, an invalid price or an unknown selection cannot start a payment", () => {
  const same = {YO_PASS_TEST_PRICE_URUGUAY: "price_123", YO_PASS_TEST_PRICE_DOMINICAN: "price_123"};
  assert.ok(spanishRehearsalPlan([], same).every(item => "error" in item));
  assert.ok("error" in spanishRehearsalPlan(["uy-spanish"], {YO_PASS_TEST_PRICE_URUGUAY: "prod_123"})[0]);
  assert.throws(() => spanishRehearsalPlan(["italy"], same));
  assert.throws(() => spanishRehearsalPlan(["uy-spanish", "extra"], same));
});
