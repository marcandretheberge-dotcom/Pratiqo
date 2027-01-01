import { test } from "node:test";
import { strict as assert } from "node:assert";
import { generateKeyPairSync, randomUUID, verify } from "node:crypto";
import { createRequire } from "node:module";
import { isInboxEndpoint, notifyCancellation, notifyInbox, webPushConfig } from "@/lib/teamInboxPush";

const req = createRequire(process.cwd() + "/package.json");
const apple = "https://web.push.apple.com/a-fake-apple-push-endpoint";
const chrome = "https://fcm.googleapis.com/fcm/send/test-token:123456789012345";
const firefox = "https://updates.push.services.mozilla.com/wpush/v2/test-token-123456789";
const invalid = [
  "", "http://web.push.apple.com/a-fake-apple-push-endpoint", apple + "?next=x", apple + "#a",
  apple.replace(".com/", ".com.other.test/"), chrome.replace(".com/", ".com:1234/"),
  chrome.replace("fcm/send","other/path"), "https://example.test/" + chrome,
  "https://web.push.apple.com@other.test/abcdefghijklmno", "https://127.0.0.1/test-token-123456789",
  apple + "\n", chrome + "z".repeat(2050),
];

test("accept only supported push paths", () => {
  for (const value of [apple, chrome, firefox]) assert.equal(isInboxEndpoint(value),true);
  for (const value of invalid) assert.equal(isInboxEndpoint(value),false);
});

test("subscriptions, delivery and expiry never expose content or grant send access to members", async t => {
  const pair = generateKeyPairSync("ec", { namedCurve:"prime256v1" });
  const secret = pair.privateKey.export({format:"der",type:"pkcs8"}).toString("base64");
  const previous = process.env;
  const original = global.fetch;
  const queue: Array<() => Promise<void>> = [];
  const next = req.resolve("next/server");
  const real = req("next/server");
  const saved = req.cache[next]!;
  req.cache[next] = { ...saved, exports: { ...real, after: (job: () => Promise<void>) => queue.push(job) } } as NodeModule;
  process.env = { ...previous, NODE_ENV:"test", VERCEL_ENV:"", UPSTASH_REDIS_REST_URL:"", UPSTASH_REDIS_REST_TOKEN:"",
    NEXT_PUBLIC_SUPABASE_URL:"https://only-test.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY:"mock", SUPABASE_SERVICE_ROLE_KEY:"unit-test",
    PRATIQO_WEB_PUSH_ENABLED:"false", PRATIQO_WEB_PUSH_PRIVATE_KEY:secret };
  t.after(() => { req.cache[next] = saved; process.env = previous; global.fetch = original; });
  const team = randomUUID(), user = randomUUID(), id = randomUUID(), requestId = randomUUID();
  const requests: {p_actor:string; p_action:string; p_input:Record<string,unknown>}[]=[];
  let registration = false;
  let devices: {endpoint:string;version:string}[]=[];
  const cancellationCalls: Record<string,unknown>[]=[];
  const unknown:string[]=[];
  global.fetch=async (input,init)=>{
    const request = new Request(input,init);
    const url = new URL(request.url);
    if (url.origin !== "https://only-test.invalid") { unknown.push(url.origin); throw new Error("external request"); }
    const token = request.headers.get("authorization")?.split(" ")[1];
    if (url.pathname === "/auth/v1/user") return Response.json({id:token==="staff"?team:user,is_anonymous:token==="guest"});
    if (url.pathname === "/rest/v1/profiles") return Response.json([{role:"admin"}]);
    if (url.pathname === "/rest/v1/rpc/pratiqo_inbox") return Response.json({ id });
    if (url.pathname === "/rest/v1/rpc/pratiqo_inbox_push" && token==="unit-test") {
      const args=await request.json();
      requests.push(args);
      if (args.p_action==="claim") return Response.json({items:devices});
      if (args.p_action==="expire") return Response.json({ok:true});
      if (args.p_action==="subscribe") registration=true;
      if (args.p_action==="unsubscribe") registration=false;
      return Response.json({subscribed:registration,private_field:"filtered"});
    }
    if (url.pathname === "/rest/v1/rpc/pratiqo_inbox_cancelled" || url.pathname === "/rest/v1/rpc/pratiqo_inbox_expire_device") {
      cancellationCalls.push(await request.json());
      return Response.json({items:devices.slice(0,1)});
    }
    unknown.push(url.pathname);
    throw new Error("unexpected");
  };
  const alerts = await import("../../app/api/inbox/alerts/route");
  const admin = await import("../../app/api/admin/messages/route");
  const member = await import("../../app/api/inbox/route");
  const { getSupabaseAdmin } = await import("../../lib/supabaseAdmin");
  function call(api: typeof alerts, token: string, obj?:object) {
    const req=new Request("https://local.test/api/inbox/alerts",{
      method:obj?"POST":"GET",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},
      body:obj?JSON.stringify(obj):undefined,
    });
    return obj?api.POST(req):api.GET(req);
  }
  const opt={action:"subscribe",endpoint:apple};
  assert.equal((await call(alerts,"")).status,401);
  assert.equal((await call(alerts,"guest",opt)).status,401);
  assert.deepEqual(await (await call(alerts,"member")).json(),{enabled:false,publicKey:null});
  assert.equal((await call(alerts,"member",opt)).status,503);
  process.env.PRATIQO_WEB_PUSH_ENABLED="true";
  process.env.PRATIQO_WEB_PUSH_PRIVATE_KEY="invalid";
  assert.equal(webPushConfig().enabled,false);
  process.env.PRATIQO_WEB_PUSH_PRIVATE_KEY=secret;
  const configResponse=await call(alerts,"member");
  const config=await configResponse.json();
  assert.match(configResponse.headers.get("cache-control")!,/no-store/);
  assert.deepEqual(Object.keys(config).sort(),["enabled","publicKey"]);
  assert.equal(Buffer.from(config.publicKey,"base64url").length,65);
  assert.equal(config.enabled,true);
  for (const bad of [...invalid.map(endpoint=>({...opt,endpoint})),{...opt,actor:team},{...opt,action:"claim"},{...opt,action:"expire"}]) {
    assert.equal((await call(alerts,"member",bad)).status,400);
  }
  assert.equal(requests.length,0);
  assert.deepEqual(await (await call(alerts,"member",opt)).json(),{subscribed:true});
  assert.deepEqual(requests[0],{p_actor:user,p_action:"subscribe",p_input:{endpoint:apple}});
  assert.deepEqual(await (await call(alerts,"member",{...opt,action:"status"})).json(),{subscribed:true});

  const message={subject:"Private booking",body:"Friday?",requestId};
  assert.equal((await call(admin,"staff",{action:"announce",count:3,...message})).status,200);
  assert.equal((await call(member,"member",{action:"reply",id,body:"Friday",requestId})).status,200);
  assert.equal(queue.length,0);
  assert.equal((await call(admin,"staff",{action:"send",recipient:user,...message})).status,200);
  assert.equal((await call(admin,"staff",{action:"reply",id,body:"Friday",requestId})).status,200);
  assert.equal(queue.length,2);
  for (const run of queue) {
    await run();
    assert.deepEqual(requests.at(-1),{p_actor:team,p_action:"claim",p_input:{id,requestId}});
  }

  devices = [apple,chrome,firefox,invalid[4],chrome+"2",apple+"2"].map(endpoint=>({endpoint,version:randomUUID()}));
  const sent:string[]=[];
  const recorded: Record<string,string>[]=[];
  await notifyInbox(getSupabaseAdmin(),{actor:team,id,requestId},async (endpoint,headers)=>{
    sent.push(endpoint);
    recorded.push(headers);
    if (endpoint===apple) return 410;
    if (endpoint===chrome) return 404;
    if (endpoint===firefox) return 201;
    if (endpoint===chrome+"2") return 503;
    throw new Error("offline");
  });
  assert.deepEqual(sent,[apple,chrome,firefox,chrome+"2",apple+"2"]);
  for (const [i,headers] of recorded.entries()) {
    const endpoint = sent[i];
    assert.equal(headers["Content-Length"],"0");
    assert.equal(headers.TTL,"900");
    const auth=headers.Authorization;
    const match=/^vapid t=([\w-]+\.[\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(auth)!;
    assert.equal(match[3],config.publicKey);
    assert.equal(verify("sha256",Buffer.from(match[1]),{key:pair.publicKey,dsaEncoding:"ieee-p1363"},Buffer.from(match[2],"base64url")),true);
    const claims=JSON.parse(Buffer.from(match[1].split(".")[1],"base64url").toString());
    assert.deepEqual(Object.keys(claims).sort(),["aud","exp","sub"]);
    assert.equal(claims.aud,new URL(endpoint).origin);
    assert.ok(claims.exp > Date.now()/1000 && claims.exp <= Date.now()/1000 + 3600);
  }
  const expired=requests.filter(r=>r.p_action==="expire").map(r=>r.p_input);
  assert.equal(expired.length,2);
  assert.deepEqual(new Set(expired),new Set(devices.slice(0,2)));
  const cancellationEvent = { actor:randomUUID(), recipient:user, booking:randomUUID(), cancelledAt:new Date().toISOString(), language:"es" as const };
  await notifyCancellation(getSupabaseAdmin(),cancellationEvent,async () => 410);
  const [notice,cleanup] = cancellationCalls;
  assert.equal(notice.p_subject,"Clase cancelada");
  assert.equal(notice.p_actor,cancellationEvent.actor);
  assert.equal(notice.p_cancelled_at,cancellationEvent.cancelledAt);
  assert.equal(notice.p_recipient,user);
  assert.equal(notice.p_booking,cancellationEvent.booking);
  assert.deepEqual(cleanup,{p_endpoint:apple,p_version:devices[0].version});
  process.env.PRATIQO_WEB_PUSH_ENABLED="false";
  await notifyCancellation(getSupabaseAdmin(),cancellationEvent,async () => 410);
  assert.equal(cancellationCalls.length,2);
  assert.deepEqual(await (await call(alerts,"member",{...opt,action:"unsubscribe"})).json(),{subscribed:false});
  assert.deepEqual(unknown,[]);
});
