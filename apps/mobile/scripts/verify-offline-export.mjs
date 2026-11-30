import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const dir=new URL("../.expo/offline-only/",import.meta.url);
const {fileMetadata}=JSON.parse(readFileSync(new URL("metadata.json",dir),"utf8"));
for(const platform of ["ios","android"]){
  const bytes=readFileSync(new URL(fileMetadata[platform].bundle,dir));
  for(const required of ["pratiqo-offline-device-review-v1","raw.githubusercontent.com","it-bologna"])
    assert.ok(bytes.includes(required),platform+": missing offline library");
  for(const forbidden of ["PratiqoMobile/1.0","/__sandbox/mobile-config","pratiqo://auth/callback","disabled-in-isolated-preview"])
    assert.ok(!bytes.includes(forbidden),platform+": online shell bundled");
  console.log(platform,"contains local mission player, no online shell or Auth callback");
}
