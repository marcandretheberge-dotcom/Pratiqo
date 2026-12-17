import { test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { handleConnectNotification } from "../../lib/payments/connectNotifications";

const secret = "whsec_thin_unit_test";
const event = {
  id: "evt_test123", object: "v2.core.event", livemode: true,
  created: "2026-12-11T14:21:13.552Z", type: "v2.core.account[requirements].updated",
  related_object: { id: "acct_teacher", type: "v2.core.account", url: "/v2/core/accounts/acct_teacher" },
};

function setup(failure?: "read" | "unlinked" | "fetch" | "write" | "unlinkedDuringWrite") {
  const stripe = new Stripe("sk_test_not_a_real_key");
  const reads: string[] = [];
  const writes: Record<string, unknown>[] = [];
  let queries = 0;
  stripe.accounts.retrieve = (async (id: string) => {
    reads.push(id);
    if (failure === "fetch") throw Error("API failure");
    return { id, charges_enabled: true, payouts_enabled: false, details_submitted: true,
      requirements: { currently_due: ["verification.document"] } };
  }) as typeof stripe.accounts.retrieve;
  const admin = () => ({
    from(table: string) {
      queries++;
      assert.equal(table, "teachers");
      const filters: Record<string, string> = {};
      let update: Record<string, unknown> | null = null;
      return {
        select(field: string) { assert.equal(field, "id"); return this; },
        eq(field: string, value: string) { filters[field] = value; return this; },
        update(data: Record<string, unknown>) { update = data; return this; },
        async maybeSingle() {
          assert.equal(filters.stripe_account_id, "acct_teacher");
          if (update) {
            assert.equal(filters.id, "teacher1");
            if (failure === "write") return {error: Error("write")};
            if (failure === "unlinkedDuringWrite") return {data: null};
            writes.push(update);
          }
          if (failure === "read") return {error: Error("read")};
          return {data: failure === "unlinked" ? null : {id:"teacher1"}};
        },
      };
    },
  } as unknown as SupabaseClient);
  function deliver(payload: object = event, key = secret, tamper = false) {
    const raw = JSON.stringify(payload, null, 2);
    const headers = key ? { "stripe-signature": stripe.webhooks.generateTestHeaderString({payload:raw,secret:key}) } : undefined;
    return handleConnectNotification(new Request("https://example.invalid/api/stripe/webhook-v2",
      {method:"POST",headers,body:tamper?raw+" ":raw}), {stripe,secret,live:true,admin});
  }
  return {deliver, reads, writes, queries:()=>queries};
}

test("signed requirements events and resends refresh only the linked teacher from current account state", async () => {
  const {deliver,reads,writes}=setup();
  for (let i=0;i<2;i++) {
    const result=await deliver();
    assert.equal(result.status,200);
    assert.deepEqual(await result.json(),{received:true,outcome:"synced"});
  }
  assert.deepEqual(reads,["acct_teacher","acct_teacher"]);
  assert.equal(writes.length,2);
  assert.deepEqual(writes[0].stripe_connect_requirements_due,["verification.document"]);
  assert.equal(writes[0].stripe_connect_payouts_enabled,false);
  assert.deepEqual({...writes[0],stripe_connect_last_synced_at:null},{...writes[1],stripe_connect_last_synced_at:null});
});

test("requires unaltered bytes, a separate signature, the right mode and a valid account", async () => {
  const {deliver,queries}=setup();
  for (const r of [
    await deliver(event,""), await deliver(event,"whsec_payment_test"), await deliver(event,secret,true),
    await deliver({...event,object:"event"}), await deliver({...event,livemode:false}),
    await deliver({...event,related_object:{...event.related_object,id:"../other"}}),
    await deliver({...event,related_object:null}),
  ]) assert.equal(r.status,400);
  assert.equal(queries(),0);
});

test("other signed notifications and unlinked accounts have no side effects",async()=>{
  const {deliver,queries,reads,writes}=setup("unlinked");
  assert.equal((await (await deliver({...event,type:"v2.core.account.updated"})).json()).outcome,"ignored");
  assert.equal(queries(),0);
  assert.equal((await (await deliver()).json()).outcome,"not_linked");
  assert.equal(queries(),1);
  assert.deepEqual([reads,writes],[[],[]]);
});

test("lookup, retrieval and persistence failures remain retryable",async()=>{
  for(const kind of ["read","fetch","write","unlinkedDuringWrite"] as const) {
    assert.equal((await setup(kind).deliver()).status,503);
  }
});
