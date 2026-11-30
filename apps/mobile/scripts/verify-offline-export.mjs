import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {createHash} from "node:crypto";
const dir=new URL("../.expo/offline-only/",import.meta.url);
const {fileMetadata}=JSON.parse(readFileSync(new URL("metadata.json",dir),"utf8"));
const prepared=new URL("../src/offline/italian/prepared/",import.meta.url);
const withItalian=process.argv.includes("--italian");
const revision=withItalian?readFileSync(new URL("index.js",prepared),"utf8").match(/"revision":"([a-f0-9]{64})"/)?.[1]:null;
const hash=b=>createHash("sha256").update(b).digest("hex");
const chunks=withItalian?readdirSync(prepared).filter(n=>/^course\d+\.db$/.test(n)).map(n=>hash(readFileSync(new URL(n,prepared)))):[];
for(const platform of ["ios","android"]){
  const bytes=readFileSync(new URL(fileMetadata[platform].bundle,dir));
  for(const required of ["pratiqo-offline-device-review-v1","raw.githubusercontent.com","it-bologna"])
    assert.ok(bytes.includes(required),platform+": missing offline library");
  for(const forbidden of ["PratiqoMobile/1.0","/__sandbox/mobile-config","pratiqo://auth/callback","disabled-in-isolated-preview"])
    assert.ok(!bytes.includes(forbidden),platform+": online shell bundled");
  if(withItalian){
    assert.ok(revision&&chunks.length&&bytes.includes(revision),platform+": missing Italian course revision");
    const assets=new Set(fileMetadata[platform].assets.map(a=>hash(readFileSync(new URL(a.path,dir)))));
    for(const chunk of chunks)assert.ok(assets.has(chunk),platform+": missing/incorrect bundled course data");
  }
  console.log(platform,withItalian?"Italian course, recordings and original missions":"Original offline missions","verified; no online shell or Auth callback");
}
