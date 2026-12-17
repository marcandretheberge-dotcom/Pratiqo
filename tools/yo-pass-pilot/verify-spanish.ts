import assert from "node:assert/strict";
import {randomBytes, randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import Stripe from "stripe";
import {isolate} from "./local.mjs";
import {spanishCourseSkus, type SpanishCourseSku} from "../../lib/yo/passPilot/wallet";
import {spanishRehearsalPlan} from "./spanish-rehearsal";

async function main() {
  const plan = spanishRehearsalPlan(process.argv.slice(2), process.env);
  for (const run of plan) {
    if ("error" in run) {
      console.error(run.course + ": " + run.error);
      process.exitCode = 1;
      continue;
    }
    try {
      await verifyCourse(run.course, run.priceId);
    } catch (error) {
      console.error(run.course + ": " + (error instanceof Error ? error.message : "Test failed"));
      process.exitCode = 1;
    }
  }
}

async function verifyCourse(course: SpanishCourseSku, priceId: string) {
  const env = isolate();
  const auth = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const stripe = new Stripe(env.YO_PASS_TEST_KEY);
  const endpoint = env.YO_PASS_ORIGIN + "/api/yo/pass-pilot";
  async function request(body: Record<string,unknown>, cookie = "") {
    const result = await fetch(endpoint, {method:"POST", headers:{"Content-Type":"application/json", cookie}, body:JSON.stringify(body)});
    assert.equal(result.status, 200, String(body.action));
    return result;
  }
  async function learner() {
    const email = "pass-qa-" + randomUUID() + "@example.invalid";
    const password = randomBytes(24).toString("hex");
    const {data,error} = await auth.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{yo_pass_pilot:true}});
    assert.ifError(error);
    return {uid:data.user!.id, async login() {
      const result = await request({action:"login",email,password});
      const cookie = result.headers.getSetCookie().find(value=>value.startsWith("yo_pass_preview="));
      assert.ok(cookie);
      return cookie.split(";")[0];
    }};
  }
  const other = spanishCourseSkus.find(item=>item!==course)!;
  const owner = await learner(), session = await owner.login(), outsider = await (await learner()).login();
  const restore = async (cookie:string, sku:string) =>
    (await (await request({action:"restore_course",course:sku},cookie)).json()).access;
  assert.strictEqual(await restore(session,course),false);
  const id = randomUUID();
  await request({action:"order",sku:course,id},session);
  assert.strictEqual(await restore(session,course),false);
  await request({action:"confirm",id},session);
  const row = await auth.from("yo_pass_pilot_accounts").select("wallet").eq("user_id",owner.uid).single();
  assert.ifError(row.error);
  const order = row.data!.wallet.orders.find((o:{id:string})=>o.id===id);
  const receipt = await stripe.paymentIntents.retrieve(order.intent);
  assert.equal(receipt.livemode,false);
  assert.equal(receipt.status,"succeeded");
  assert.equal(receipt.metadata.account,owner.uid);
  assert.equal(receipt.metadata.sku,course);
  assert.equal(receipt.metadata.price,priceId);
  assert.ok(receipt.amount_received>0 && receipt.amount_received===order.amount);
  const freshSession = await owner.login();
  assert.strictEqual(await restore(freshSession,course),true);
  assert.strictEqual(await restore(freshSession,other),false);
  assert.strictEqual(await restore(outsider,course),false);
  const refund = await stripe.refunds.create({payment_intent:receipt.id},{idempotencyKey:"yo-test-refund-"+id});
  assert.equal(refund.status,"succeeded");
  assert.strictEqual(await restore(freshSession,course),false);
  console.log(course + ": test payment confirmed, restored for the buyer alone, refund verified.");
}
main().catch(error=>{console.error(error instanceof Error ? error.message : "Test failed");process.exitCode=1;});
