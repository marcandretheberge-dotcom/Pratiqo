import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { addFoundationAudio } from "../../scripts/semester-foundations.cjs";

const mp3=Buffer.concat([Buffer.from([0xff,0xf3,0x84,0xc4]),Buffer.alloc(204)]);
const file="audio/w-"+createHash("sha256").update(mp3).digest("hex").slice(0,12)+".mp3";
const data=()=>({
  tracks:["original","other"],audio:{"Sotto i portici.":0,"Sì.":1},
  weeks:[{lessons:[{terms:[["I portici.","Les portiques"],["Si","Si"]]}]}]
});
const topics=[{pairs:[["i portici","les portiques"],["sì","oui"],["portici","portiques"]]}];
function cache(t,index,bytes=mp3) {
  const root=mkdtempSync(path.join(tmpdir(),"yo-foundations-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=path.join(root,"bologne");
  mkdirSync(path.join(dir,"audio"),{recursive:true});
  writeFileSync(path.join(dir,"index.json"),JSON.stringify(index));
  writeFileSync(path.join(dir,file),bytes);
  return root;
}

test("absent optional cache leaves existing packs unchanged",t=>{
  const d=data(),root=cache(t,{});
  assert.equal(addFoundationAudio(d,path.join(root,"absent"),"bologne",topics),undefined);
  assert.deepEqual(d,data());
});
test("exact words, unique punctuation aliases, existing IDs and shared clips",t=>{
  const d=data();
  const root=cache(t,{"i portici":file,"I portici!":file});
  assert.deepEqual(addFoundationAudio(d,root,"bologne",topics),{covered:2,total:3});
  assert.deepEqual(d.tracks,["original","other","data:audio/mpeg;base64,"+mp3.toString("base64")]);
  assert.equal(d.audio["Sotto i portici."],0);
  for(const key of ["i portici","I portici!","I portici."])assert.equal(d.audio[key],2);
  assert.equal(d.audio["sì"],1);
  assert.equal(d.audio.Si,undefined);
  assert.equal(d.audio.portici,undefined);
});
test("preserve existing matches and skip ambiguous aliases",t=>{
  const d=data();
  d.audio["Sì!"]=0;
  const root=cache(t,{"Sotto i portici.":file});
  addFoundationAudio(d,root,"bologne",topics);
  assert.equal(d.audio["Sotto i portici."],0);
  assert.equal(d.tracks.length,2);
  assert.equal(d.audio["sì"],undefined);
  assert.equal(d.audio["i portici"],undefined);
});
test("abort malformed private packs instead of emitting broken or unrelated audio",t=>{
  for(const index of [[],{},{"i portici":"../outside.mp3"},{"i portici":"audio/w-000000000000.mp3"},
    {"i portici":file,"Sotto i portici.":file}]){
    assert.throws(()=>addFoundationAudio(data(),cache(t,index),"bologne",topics));
  }
  const root=cache(t,{"i portici":file},Buffer.from("invalid audio"));
  assert.throws(()=>addFoundationAudio(data(),root,"bologne",topics),/MP3/);
});

test("swapped or truncated private tracks are rejected even with an intact header",t=>{
  const other=Buffer.from(mp3);
  other[50]=1;
  for(const bytes of [other,mp3.subarray(0,64)]) {
    const root=cache(t,{"i portici":file},bytes);
    assert.throws(()=>addFoundationAudio(data(),root,"bologne",topics),/content does not match/);
  }
});
