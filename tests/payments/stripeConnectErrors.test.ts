/**
 * /api/stripe/connect error handling.
 *
 *   1. Each Stripe error class maps to a stable code + HTTP status.
 *   2. Raw Stripe / internal messages never reach the teacher.
 *   3. Logs keep type / code / requestId for Sentry and Stripe support.
 *   4. The route checks the teacher insert and no longer returns e.message.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Stripe from "stripe";

import {
  TeacherConnectSaveError,
  classifyConnectError,
  classifyTeacherSaveError,
  connectErrorResponseBody,
} from "@/lib/payments/connectErrors";

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

const SECRET_LOOKING = "acct_secret_detail_should_not_leak";

function raw(message: string) {
  return { message, type: "invalid_request_error" as const, requestId: "req_test_123", statusCode: 403 };
}

test("StripePermissionError → platform_restricted 503 with safe message", () => {
  const c = classifyConnectError(new Stripe.errors.StripePermissionError(raw(SECRET_LOOKING)));
  assert.equal(c.code, "platform_restricted");
  assert.equal(c.status, 503);
  assert.doesNotMatch(c.publicMessage, new RegExp(SECRET_LOOKING));
  assert.equal(c.log.requestId, "req_test_123");
  assert.equal(c.log.name, "StripePermissionError");
  assert.equal(c.log.message, SECRET_LOOKING);
});

test("StripeAuthenticationError → stripe_auth_misconfigured 503", () => {
  const c = classifyConnectError(new Stripe.errors.StripeAuthenticationError(raw("Invalid API Key")));
  assert.equal(c.code, "stripe_auth_misconfigured");
  assert.equal(c.status, 503);
  assert.doesNotMatch(c.publicMessage, /API Key/i);
});

test("rate limit, connection and API errors map to retryable codes", () => {
  assert.equal(classifyConnectError(new Stripe.errors.StripeRateLimitError(raw("x"))).status, 429);
  assert.equal(classifyConnectError(new Stripe.errors.StripeConnectionError(raw("x"))).code, "stripe_unavailable");
  assert.equal(classifyConnectError(new Stripe.errors.StripeAPIError(raw("x"))).code, "stripe_unavailable");
});

test("invalid request keeps the Connect-not-enabled special case", () => {
  const notEnabled = classifyConnectError(
    new Stripe.errors.StripeInvalidRequestError(raw("You can only create new accounts if you've signed up for Connect")),
  );
  assert.equal(notEnabled.code, "connect_not_enabled");
  assert.equal(notEnabled.status, 502);

  const other = classifyConnectError(new Stripe.errors.StripeInvalidRequestError(raw(SECRET_LOOKING)));
  assert.equal(other.code, "stripe_request_rejected");
  assert.equal(other.status, 400);
  assert.doesNotMatch(other.publicMessage, new RegExp(SECRET_LOOKING));
});

test("non-Stripe errors → unexpected 500 without leaking the message", () => {
  const c = classifyConnectError(new Error(SECRET_LOOKING));
  assert.equal(c.code, "unexpected");
  assert.equal(c.status, 500);
  assert.doesNotMatch(c.publicMessage, new RegExp(SECRET_LOOKING));
  assert.equal(c.log.message, SECRET_LOOKING);
});

test("teacher save failure keeps the orphan Stripe account id in the log only", () => {
  const c = classifyTeacherSaveError(
    new TeacherConnectSaveError("insert failed", { stripeAccountId: "acct_123", dbMessage: SECRET_LOOKING }),
  );
  assert.equal(c.code, "teacher_save_failed");
  assert.equal(c.log.stripeAccountId, "acct_123");
  const body = connectErrorResponseBody(c);
  assert.deepEqual(Object.keys(body).sort(), ["code", "error"]);
  assert.doesNotMatch(JSON.stringify(body), /acct_123|secret_detail/);
});

test("route uses the classifier, checks the insert, and never returns e.message", () => {
  const route = readFileSync(join(process.cwd(), "app/api/stripe/connect/route.ts"), "utf8");
  assert.match(route, /classifyConnectError/);
  assert.match(route, /const \{ error: insertErr \} = await admin\.from\("teachers"\)\.insert\(/);
  assert.match(route, /if \(insertErr\)/);
  assert.doesNotMatch(route, /error:\s*e instanceof Error \? e\.message/);
  assert.doesNotMatch(route, /error:\s*message\s*\}/);
});
