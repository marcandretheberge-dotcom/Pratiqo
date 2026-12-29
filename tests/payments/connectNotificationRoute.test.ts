import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Stripe from "stripe";
import {
  isEventNotificationPayload,
  receiveConnectNotification,
} from "../../lib/payments/connectNotificationRoute";

const v2Secret = "whsec_thin_route_test";
const signer = new Stripe("sk_test_not_a_real_key");
const notification = {
  id: "evt_test123", object: "v2.core.event", livemode: false,
  created: "2026-12-11T14:21:13.552Z", type: "v2.core.account.updated",
  related_object: { id: "acct_teacher", type: "v2.core.account", url: "/v2/core/accounts/acct_teacher" },
};

function withEnv(env: Record<string, string | undefined>, run: () => Promise<void>) {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  return run().finally(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
}

function signedRequest(payload: object, secret = v2Secret) {
  const raw = JSON.stringify(payload);
  return new Request("https://example.invalid/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": signer.webhooks.generateTestHeaderString({ payload: raw, secret }) },
    body: raw,
  });
}

test("only v2 event notifications are routed to the Connect handler", () => {
  assert.equal(isEventNotificationPayload(JSON.stringify(notification)), true);
  assert.equal(isEventNotificationPayload(JSON.stringify({ id: "evt_1", object: "event", type: "account.updated" })), false);
  assert.equal(isEventNotificationPayload("not json"), false);
  assert.equal(isEventNotificationPayload("null"), false);
});

test("a thin notification re-wrapped by the classic route is verified with the v2 secret", async () => {
  await withEnv({
    STRIPE_V2_WEBHOOK_SECRET: v2Secret,
    STRIPE_WEBHOOK_SECRET: "whsec_classic_other",
    STRIPE_SECRET_KEY: "sk_test_not_a_real_key",
    VERCEL_ENV: undefined,
  }, async () => {
    // Same steps as app/api/stripe/webhook: read the body, then rebuild the request.
    const original = signedRequest(notification);
    const body = await original.text();
    assert.equal(isEventNotificationPayload(body), true);
    const res = await receiveConnectNotification(
      new Request(original.url, { method: "POST", headers: original.headers, body }),
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { received: true, outcome: "ignored" });

    const forged = await receiveConnectNotification(signedRequest(notification, "whsec_wrong"));
    assert.equal(forged.status, 400);
  });
});

test("the Connect handler refuses to run without its own secret", async () => {
  await withEnv({ STRIPE_V2_WEBHOOK_SECRET: undefined, STRIPE_SECRET_KEY: "sk_test_x" }, async () => {
    assert.equal((await receiveConnectNotification(signedRequest(notification))).status, 503);
  });
  await withEnv({ STRIPE_V2_WEBHOOK_SECRET: "whsec_same", STRIPE_WEBHOOK_SECRET: "whsec_same", STRIPE_SECRET_KEY: "sk_test_x" }, async () => {
    assert.equal((await receiveConnectNotification(signedRequest(notification, "whsec_same"))).status, 503);
  });
});

test("the classic webhook route forwards thin notifications before constructEvent", () => {
  const src = readFileSync("app/api/stripe/webhook/route.ts", "utf8");
  const forward = src.indexOf("isEventNotificationPayload(body)");
  const construct = src.indexOf("stripe.webhooks.constructEvent(");
  assert.ok(forward > 0 && construct > forward);
  assert.match(readFileSync("app/api/stripe/webhook-v2/route.ts", "utf8"), /receiveConnectNotification\(request\)/);
});
