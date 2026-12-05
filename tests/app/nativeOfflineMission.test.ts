import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { installPack, mediaUrl, packs, readProgressMessage, type Media } from "../../apps/mobile/src/offline/library";
import { createRequire } from "node:module";

const hash=async(b:Uint8Array)=>createHash("sha256").update(b).digest("hex");
test("early worker config may have no web environment; explicit backend credentials are always refused",()=>{
  const keys=["EAS_BUILD_PROFILE","EXPO_PUBLIC_OFFLINE_REVIEW","EXPO_PUBLIC_WEB_ORIGIN","EXPO_PUBLIC_NATIVE_MODE","EXPO_PUBLIC_SUPABASE_URL","EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY","EXPO_PUBLIC_SUPABASE_ANON_KEY"];
  const before=keys.map(k=>process.env[k]);
  // The web-only CI install intentionally has no Expo type dependencies.
  const configure=createRequire(import.meta.url)("../../apps/mobile/app.config.ts").default;
  const read=()=>configure({config:{}});
  try{
    for(const k of keys)delete process.env[k];
    for(const profile of ["offline-review","italian-review","courses-review"]){
      process.env.EAS_BUILD_PROFILE=profile;
      assert.equal(read().ios?.bundleIdentifier,"ca.pratiqo.app");
      for(const k of keys.slice(1)){process.env[k]="not-an-isolated-setting";assert.throws(read);delete process.env[k];}
    }
    process.env.EAS_BUILD_PROFILE="preview";assert.throws(read);
  }finally{keys.forEach((k,i)=>{if(before[i]===undefined)delete process.env[k];else process.env[k]=before[i];});}
});
test("internal airplane-mode build can only start in the device library",()=>{
  const eas=JSON.parse(readFileSync("apps/mobile/eas.json","utf8")),profile=eas.build["offline-review"];
  assert.equal(profile.extends,"preview");
  assert.deepEqual(eas.build["italian-review"],{extends:"offline-review",distribution:"internal"});
  assert.deepEqual(eas.build["courses-review"],{extends:"italian-review",distribution:"internal"});
  assert.equal(profile.environment,"development");
  assert.equal(eas.build.preview.distribution,"internal");
  assert.equal(profile.env.EXPO_PUBLIC_WEB_ORIGIN,"https://mobile-review.invalid");
  assert.equal(profile.env.EXPO_PUBLIC_OFFLINE_REVIEW,"1");
  assert.equal(profile.env.EXPO_PUBLIC_NATIVE_MODE,"isolated");
  for(const key of ["EXPO_PUBLIC_SUPABASE_URL","EXPO_PUBLIC_SUPABASE_ANON_KEY","EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"])
    assert.equal(profile.env[key],"disabled-in-isolated-preview");
  assert.equal(eas.build.production.env.EXPO_PUBLIC_OFFLINE_REVIEW,undefined);
});
test("all playable packs use immutable public media and the exact reviewed bytes",async()=>{
  assert.equal(new Set(packs.map(p=>p.key)).size,8);
  for(const p of packs)for(const f of p.files){
    assert.match(mediaUrl(f),/^https:\/\/raw\.githubusercontent\.com\/marcandretheberge-dotcom\/Pratiqo\/[a-f0-9]{40}\/(?:public|tools\/field-missions\/recordings|apps\/mobile\/offline-media)\//);
    const b=readFileSync(f.path);assert.equal(b.length,f.bytes);assert.equal(await hash(b),f.sha);
  }
});
test("interrupted or corrupted download never receives an installed receipt; retry reuses verified files",async()=>{
  const p=packs[0],saved=new Set<string>();let marked=false;
  const store={valid:async(f:Media)=>saved.has(f.sha),commitFile:async(f:Media)=>{saved.add(f.sha);},mark:async()=>{marked=true;}};
  await assert.rejects(installPack(p,store,async f=>saved.size?new Uint8Array(f.bytes):readFileSync(f.path),hash,()=>{}));
  assert.equal(marked,false);assert.equal(saved.size,1);
  let reads=0;await installPack(p,store,async f=>{reads++;return readFileSync(f.path)},hash,()=>{});
  assert.equal(marked,true);assert.equal(reads,p.files.length-1);
});
test("only tiny current-mission progress and language preferences may leave the offline player",()=>{
  const p=packs[0],msg=(key:string,value:string)=>JSON.stringify({type:"practice.save",key,value});
  assert.ok(readProgressMessage(msg(p.key,'{"version":1}'),p));
  for(const raw of [msg(packs[1].key,'{"version":1}'),msg(p.key+".lang","other"),msg("account","token"),msg(p.key,"x".repeat(4097))])assert.equal(readProgressMessage(raw,p),null);
});
