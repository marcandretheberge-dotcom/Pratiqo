import { test } from "node:test";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";

// Intercept the HTTP boundary of the actual Supabase clients. Anything other
// than account verification, role lookup or the inbox RPC fails this test.
test("both inbox routes enforce identity, strict inputs, and private responses", async (t) => {
  const original = global.fetch;
  const previous = process.env;
  process.env = {
    ...previous, NODE_ENV: "test", VERCEL_ENV: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
    NEXT_PUBLIC_SUPABASE_URL: "https://test-inbox.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "fake",
    SUPABASE_SERVICE_ROLE_KEY: "server-only",
  };
  t.after(() => { global.fetch = original; process.env = previous; });
  const account = randomUUID(), team = randomUUID(), id = randomUUID();
  const calls: Record<string, unknown>[] = [];
  let result: object = { unread: 3 };
  const unexpected: string[] = [];
  global.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const token = request.headers.get("authorization")?.split(" ")[1];
    if (url.origin === "https://test-inbox.invalid") {
      if (url.pathname === "/auth/v1/user") {
        if (token === "bad") return Response.json({ message: "expired" }, {status:401});
        return Response.json({ id:token === "team" ? team : account, is_anonymous:token === "guest" });
      }
      if (url.pathname === "/rest/v1/profiles" && request.method === "GET") {
        return Response.json([{ role:url.searchParams.get("id") === "eq." + team ? "admin" : "student" }]);
      }
      if (url.pathname === "/rest/v1/rpc/pratiqo_inbox" && request.method === "POST" && token === "server-only") {
        calls.push(await request.json());
        return Response.json(result);
      }
    }
    unexpected.push(url.pathname);
    throw new Error("Unexpected request");
  };
  const admin = await import("../../app/api/admin/messages/route");
  const member = await import("../../app/api/inbox/route");
  async function run(api: typeof member, token: string, input: string | object) {
    const query = typeof input === "string" ? input : "";
    const init = { headers: { "content-type":"application/json", ...(token ? {authorization:"Bearer "+ token} : {}) } };
    const url = "https://pratiqo.invalid/api/inbox?" + query;
    return typeof input === "string" ? api.GET(new Request(url,init)) :
      api.POST(new Request(url,{...init,method:"POST",body:JSON.stringify(input)}));
  }
  for (const token of ["", "guest", "bad"]) assert.equal((await run(member,token,"view=list")).status,401);
  assert.equal((await run(admin,"client","view=list")).status,403);
  assert.equal((await run(member,"client","view=preview")).status,403);
  assert.equal((await run(member,"client","view=recipient&recipient="+account)).status,403);
  assert.equal((await run(member,"client","view=detail&id="+id+"&id="+account)).status,400);
  const send={action:"send",requestId:randomUUID(),recipient:account,body:"Private test",subject:"Reschedule"};
  assert.equal((await run(member,"client",send)).status,403);
  for (const body of [
    {...send,body:" "}, {...send,body:"x".repeat(3001)}, {...send,subject:"A\nB"},
    {...send,booking:"bad"}, {...send,actor:account}, {...send,admin:true},
    {...send,action:"announce",count:1}, {action:"announce",requestId:randomUUID(),body:"News",subject:"Hello"},
    {action:"reply",requestId:randomUUID(),id,body:"Hi",fromTeam:true}, {action:"read",id,through:0},
  ]) assert.equal((await run(admin,"team",body)).status,400);
  assert.equal(calls.length,0);
  const unread = await run(member,"client","view=unread");
  assert.equal(unread.status,200);
  assert.match(unread.headers.get("Cache-Control")!, /no-store/);
  assert.deepEqual(await unread.json(),{unread:3});
  assert.deepEqual(calls.at(-1),{p_actor:account,p_admin:false,p_action:"unread",p_input:{}});
  result = { id };
  const booking=randomUUID();
  assert.equal((await run(admin,"team",{...send,booking})).status,200);
  assert.deepEqual(calls.at(-1),{p_actor:team,p_admin:true,p_action:"send",p_input:{
    recipient:account,body:send.body,subject:send.subject,requestId:send.requestId,booking,
  }});
  const reply = { id, requestId:randomUUID(),body:"Friday?" };
  assert.equal((await run(member,"client",{action:"reply",...reply})).status,200);
  assert.deepEqual(calls.at(-1),{p_actor:account,p_admin:false,p_action:"reply",p_input:reply});
  result = {error:"not_found"};
  assert.equal((await run(member,"client","view=detail&id="+id)).status,404);
  result = {error:"audience_changed"};
  assert.equal((await run(admin,"team",{action:"announce",requestId:randomUUID(),count:12,subject:"News",body:"Hi"})).status,409);
  result = {error:"secret database issue"};
  const failure=await run(member,"client","view=list");
  assert.equal(failure.status,503);
  assert.deepEqual(await failure.json(), {error:"unavailable"});
  assert.deepEqual(unexpected,[]);
});
