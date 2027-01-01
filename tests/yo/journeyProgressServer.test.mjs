import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as progress from "../../lib/yo/trips/progressExchange.ts";
import * as reviews from "../../lib/yo/trips/reviewExchange.ts";

const origin = "https://www.pratiqo.ca";
const learner = "00000000-0000-4000-8000-000000000001";
const scope = reviews.learnerScope(learner);
const day = 86400000, start = Date.now() - 40 * day;
const journey = () => ({
  v: 1, days: [[9,1],[0,0],[0,0],[0,0],[0,0]], sets: [0,1,99], dialogues: [0,15], stamp: 0,
  rounds: [[start,[1,1,0,1,1,0]], [start+7*day,[1,0]], [start+14*day,[1,1]], [start+30*day,[0,0]]],
});
const request = (body, headers = {}) => new Request(origin + "/api/yo/travel/progress", {
  method: "POST", body: JSON.stringify(body), headers: {origin, "content-type": "application/json", ...headers},
});
const payload = {scope, destination:"it", progress:journey()};

test("only scoped, bounded numeric journey data can leave the player", async () => {
  const parse = (...args) => progress.progressRequest(request(...args));
  assert.deepEqual(await parse(payload), payload);
  assert.deepEqual(await parse({...payload, progress:null}), {...payload, progress:null});
  for (const headers of [{origin:"https://another.invalid"}, {origin:"null"}, {"content-type":"text/plain"},
      {"content-length":"5000"}]) assert.equal(await parse(payload, headers), null);
  for (const extra of [{user_id:learner}, {scope:1}, {destination:"fr"}, {scope:undefined},
      {progress:"x".repeat(4097)}, {progress:{...journey(), notes:"draft"}}, {progress:undefined}])
    assert.equal(await parse({...payload,...extra}),null);
  for (const change of [
    x=>x.days.pop(), x=>x.days[3]=[9,1], x=>x.days[0]=[2,1], x=>x.days[2]=[1,2],
    x=>x.sets=[1,1], x=>x.dialogues=[16], x=>x.stamp=start, x=>x.rounds[0][1][0]="1",
    x=>x.rounds[2][0]--, x=>x.rounds[3][0]--, x=>x.rounds[3][0]=Date.now()+600000,
    x=>x.rounds[0][0]=0, x=>x.rounds[1].push("invalid"), x=>x.rounds[1][1].pop(),
  ]) {
    const invalid=journey();
    change(invalid);
    assert.equal(await parse({...payload,progress:invalid}),null);
  }
  const pending=journey();
  pending.rounds[3]=[0,[1]];
  assert.ok(progress.validProgress(pending,"it"));
  assert.ok(!progress.validProgress(pending,"uy"));
});

test("concurrent updates retry from the newer version without changing a recorded first choice", async () => {
  const remote=journey();
  remote.sets=[4];
  remote.rounds[0][1][0]=0;
  let calls=0;
  const value=await progress.exchangeProgress("it",journey(),async (revision, data)=>{
    calls++;
    if(calls===1) return {revision:0,progress:null,applied:false};
    if(calls===2) return {revision:1,progress:remote,applied:false};
    assert.equal(revision,1);
    assert.deepEqual(data.rounds,remote.rounds);
    assert.deepEqual(data.sets,[0,1,4,99]);
    return {revision:2,progress:data,applied:true};
  });
  assert.equal(calls,3);
  assert.deepEqual(value.rounds,remote.rounds);
  let attempts=0;
  await assert.rejects(progress.exchangeProgress("it",journey(),async()=>({
    progress:remote,revision:++attempts,applied:false,
  })), /busy/);
  assert.equal(attempts,5);
  await assert.rejects(progress.exchangeProgress("it",null,async()=>({progress:{},revision:1,applied:false})));
});

// Run both real Next handlers with isolated authentication, throttling and
// database dependencies. Never send HTTP traffic or access a real profile.
function handler(mode, state) {
  const db = {
    from(name) { state.tables.push(name); return this; },
    select(){return this;}, eq(){return this;}, is(){return this;},
    async maybeSingle(){return {data:state.active?{id:learner}:null};},
    async limit(){return {data:state.receipt?[{}]:[]};},
    async rpc(fn, args) {
      state.calls.push([fn,args]);
      if(state.fail)return {error:{message:"private error"}};
      if(fn==="yo_journey_reviews_exchange")return {data:[]};
      return {data:{revision:args.p_progress?1:0,progress:args.p_progress,applied:!!args.p_progress}};
    },
    auth:{getUser:async()=>({data:{user:state.user}})},
  };
  const modules={
    "@/lib/yo/trips/progressExchange":progress, "@/lib/yo/trips/reviewExchange":reviews,
    "@/lib/auth/supabaseRouteClient":{getSupabaseForRequest:async()=>db},
    "@/lib/auth/studentOnboardingConsent":{hasStudentOnboardingConsent:()=>state.allowed,YO_PROGRESS_CONSENT_VERSION:"test"},
    "@/lib/supabaseAdmin":{getSupabaseAdmin:()=>db},
    "@/lib/yopratiqo/routeRateLimits":{
      yoIpRateLimit:async()=>state.ip?new Response(null,{status:429}):null,
      yoAccountRateLimit:async()=>state.rate?new Response(null,{status:429}):null,
    },
  };
  function load(file) {
    const source=readFileSync(new URL("../../"+file,import.meta.url),"utf8");
    const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const exports={};
    runInNewContext(code,{exports,require:key=>modules[key],Response});
    return exports;
  }
  modules["@/lib/yo/trips/travelAccount"]=load("lib/yo/trips/travelAccount.ts");
  return load("app/api/yo/travel/"+mode+"/route.ts").POST;
}
for(const mode of ["progress","reviews"])test(mode+" enforces the same account, profile and consent before every exchange",async()=>{
  const state={tables:[],calls:[],active:true,allowed:true,user:{id:learner}};
  const post=handler(mode,state);
  const body=mode==="progress"?payload:{destination:"it",scope,changes:[]};
  async function status(code,overrides={}) {
    const res=await post(request({...body,...overrides}));
    assert.equal(res.status,code);
    if(code!==429)assert.match(res.headers.get("Cache-Control"),/no-store/);
    return res;
  }
  state.ip=true; await status(429); state.ip=false;
  state.user=null; await status(401);
  state.user={id:learner,is_anonymous:true}; await status(403);
  state.user={id:learner,banned_until:"2099-01-01"}; await status(403);
  state.user={id:learner};
  state.rate=true; await status(429); state.rate=false;
  await status(409,{scope:"b".repeat(64)});
  state.active=false; await status(403); state.active=true;
  state.allowed=false;
  const held=await (await status(428)).json();
  assert.equal(held.consentRequired,true);
  assert.equal(held.scope,scope);
  assert.equal(state.calls.length,0);
  state.receipt=true;
  const result=await (await status(200)).json();
  assert.equal(result.scope,scope);
  if(mode==="progress")assert.deepEqual(result.progress,payload.progress);
  else assert.deepEqual(result.cards,[]);
  assert.ok(state.calls.every(([,a])=>a.p_user_id===learner&&a.p_destination==="it"));
  state.fail=true;
  const failed=await status(503);
  assert.doesNotMatch(await failed.text(),/private error/);
});
