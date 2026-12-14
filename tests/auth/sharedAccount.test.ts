import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { sharedAccountEnabled, authorizeAccount, watchAccount, accountCallback } from "../../lib/mobile/sharedAccount";
import { GET as providerReturn } from "../../app/auth/callback/mobile/route";

test("the HTTPS return forwards only a single code and the originating attempt to the fixed app URL", () => {
  const attempt = crypto.randomUUID();
  const url = accountCallback + "?attempt=" + attempt;
  const code = "test_code_1234";
  const response = providerReturn(new Request(url + "&code=" + code));
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "pratiqo://auth/callback?attempt=" + attempt + "&code=" + code);
  assert.match(response.headers.get("cache-control")!, /no-store/);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  for (const path of [accountCallback, url + "&attempt=" + attempt, accountCallback + "?attempt=wrong"]) {
    const invalid = providerReturn(new Request(path));
    assert.equal(invalid.status, 400);
    assert.equal(invalid.headers.get("location"), null);
  }
  for (const extra of ["&error=cancelled", "&code=duplicate", "&next=https://example.invalid", "&access_token=ignored"]) {
    const invalid = providerReturn(new Request(url + "&code=" + code + extra));
    assert.equal(invalid.headers.get("location"), "pratiqo://auth/callback?attempt=" + attempt + "&error=invalid_return");
  }
});

function browser() {
  const events: Array<{type:string;scope?:string;attempt?:string}> = [];
  let destination = "";
  const origin = "https://www.pratiqo.ca";
  const win = Object.assign(new EventTarget(), {
    setTimeout, clearTimeout,
    location: { origin, replace: (url:string) => { destination = url; } },
    ReactNativeWebView: { postMessage: (raw:string) => events.push(JSON.parse(raw)) },
  });
  Object.assign(win, { top: win });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { window: win, document: doc });
  function enable() { Object.assign(win, { __PRATIQO_ACCOUNT_V1__: "test-only" }); }
  function close() {
    Reflect.deleteProperty(globalThis,"window");
    Reflect.deleteProperty(globalThis,"document");
  }
  return {win,doc,origin,events,enable,close,destination:()=>destination};
}

test("ordinary browsers and legacy native clients stay on their current login flow", () => {
  assert.equal(sharedAccountEnabled(),false);
  const env=browser();
  try {
    assert.equal(sharedAccountEnabled(),false);
    env.enable();
    assert.equal(sharedAccountEnabled(),true);
    Object.assign(env.win,{top:{}});
    assert.equal(sharedAccountEnabled(),false);
  } finally { env.close(); }
});

test("only the current provider attempt can return to the original same-origin callback",async()=>{
  const env=browser();
  env.enable();
  const callback=env.origin+"/auth/callback?next=%2Fcafe";
  const reply=(index:number,status:string,code?:string)=>env.win.dispatchEvent(
    new CustomEvent("pratiqo:account-result",{detail:{attempt:env.events[index].attempt,status,code}}));
  try {
    assert.throws(()=>authorizeAccount("test","https://example.invalid/auth/callback"));
    assert.throws(()=>authorizeAccount("test",env.origin+"/login"));
    const cancelled=authorizeAccount("test",callback);
    reply(0,"cancel");
    await cancelled;
    const active=authorizeAccount("test",callback);
    reply(0,"ok","stale_test_code");
    assert.equal(env.destination(),"");
    reply(1,"ok","synthetic_code_123");
    await active;
    const destination=new URL(env.destination());
    assert.equal(destination.origin,env.origin);
    assert.equal(destination.pathname,"/auth/callback");
    assert.equal(destination.searchParams.get("next"),"/cafe");
    assert.equal(destination.searchParams.get("code"),"synthetic_code_123");
  } finally { env.close(); }
});

test("only a verified partition leaves the active page; background, refresh and stale callbacks cannot undo sign-out",async()=>{
  const env=browser();
  env.enable();
  let id="a";
  let signal: (event:string)=>void = ()=>{};
  let release: (()=>void) | undefined;
  const client={ auth: {
    onAuthStateChange(listener:typeof signal) {
      signal=listener;
      return {data:{subscription:{unsubscribe(){}}}};
    },
    async getSession(){return {data:{session:{user:{id}}}};},
    async getUser(){
      const user={id};
      if(id==="unavailable") throw Error("offline");
      if(id==="delayed") await new Promise<void>(resolve=>{release=resolve;});
      return {data:{user}};
    },
  }};
  const stop=watchAccount(client as unknown as Parameters<typeof watchAccount>[0]);
  async function until(ok:()=>boolean) {
    for(let i=0;i<100&&!ok();i++)await wait(10);
    assert.ok(ok());
  }
  try {
    await until(()=>env.events.length===1);
    const first=env.events[0].scope!;
    assert.match(first,/^[a-f0-9]{64}$/);
    assert.deepEqual(Object.keys(env.events[0]).sort(),["nonce","scope","type"]);
    signal("TOKEN_REFRESHED");
    await wait(20);
    env.doc.hidden=true;
    id="b";signal("SIGNED_IN");
    await wait(10);
    assert.equal(env.events.length,1);
    env.doc.hidden=false;
    env.doc.dispatchEvent(new Event("visibilitychange"));
    await until(()=>env.events.length===2);
    assert.notEqual(first,env.events[1].scope);
    id="unavailable";signal("SIGNED_IN");
    await wait(15);
    assert.equal(env.events.length,2);
    id="delayed";signal("SIGNED_IN");
    await until(()=>!!release);
    signal("SIGNED_OUT");
    release!();
    await wait(20);
    assert.equal(env.events.length,3);
    assert.equal(env.events[2].scope,"");
  } finally { stop(); env.close(); }
});
