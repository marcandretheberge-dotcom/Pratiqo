// Run from a checkout with the real web mission packs already built.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url)), require = createRequire(import.meta.url);
const { fieldMissions } = require(path.join(root, "lib/yo/scenarios/fieldMissions.ts"));
const { hotel } = require(path.join(root, "lib/yo/scenarios/checkIn.ts"));
const { key: trainKey } = require(path.join(root, "lib/yo/train/mission.ts"));
const pin = process.argv[2];
if (!/^[a-f0-9]{40}$/.test(pin ?? "")) throw Error("Specify the immutable media source commit");
const prepare = process.argv.includes("--prepare");
const tree = execFileSync("git", ["ls-tree", "-rz", pin, "--", "public", "tools/field-missions/recordings", "apps/mobile/offline-media"], {cwd:root, maxBuffer:32 * 1024 ** 2}).toString().split("\0");
const paths = new Map(tree.filter(Boolean).map(row => { const [meta, name] = row.split("\t"); return [meta.split(" ")[2],name]; }));
const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");
const packs = [
  {id:"it-bologna", entry:"it/bologna", key:trainKey, title:"L’Italie en train", city:"Bologne"},
  {id:"es-hotel",entry:"es/hotel",key:hotel.key,title:hotel.title.fr,city:hotel.visits.guided.city},
  ...fieldMissions.map(m => ({id:m.id,entry:"field/"+m.id,key:m.key,title:m.title.fr,city:m.visits.guided.city}))
];
const generated = path.join(root,"apps/mobile/src/offline/generated");
fs.mkdirSync(generated,{recursive:true});
const result = [];
for(const pack of packs){
  const dir=path.join(root,"public/practice",pack.entry);
  const names=fs.readdirSync(dir).filter(n=>/\.(mp3|webp|woff2|png)$/.test(n));
  if(pack.id==="it-bologna") for(const n of ["ask.mp3","platform.mp3"]) if(!names.includes(n)) names.push(n);
  const files=names.sort().map(name=>{
    let source=path.join(dir,name);
    if(!fs.existsSync(source)) source=path.join(root,"apps/mobile/offline-media",pack.id+"-"+name);
    const bytes=fs.readFileSync(source), sha=digest("sha256",bytes);
    const blob=digest("sha1",Buffer.concat([Buffer.from("blob "+bytes.length+"\0"),bytes]));
    let asset=paths.get(blob);
    if(!asset){
      asset="apps/mobile/offline-media/"+pack.id+"-"+name;
      if(!prepare)throw Error("Media missing from pinned revision: "+asset);
      const dest=path.join(root,asset);
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      if(!fs.existsSync(dest))fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL);
      if(digest("sha256",fs.readFileSync(dest))!==sha)throw Error("Conflicting fixture: "+asset);
    }
    return {name,path:asset,bytes:bytes.length,sha};
  });
  if(!files.some(f=>f.name.endsWith(".mp3")))throw Error("Missing recording for "+pack.id);
  result.push({...pack,revision:digest("sha256",JSON.stringify(files)).slice(0,16),files});
}
if(!prepare){
  fs.writeFileSync(path.join(generated,"catalog.json"),JSON.stringify({pin,packs:result},null,2)+"\n");
  const runtime={};
  for(const kind of ["train","practice"]){
    const entry=kind==="train"?'import "./tools/italy-by-train/TrainPreview"':
      'import {mountPractice} from "./tools/hotel-check-in/Hotel"; import {hotel} from "./lib/yo/scenarios/checkIn"; import {fieldMissions} from "./lib/yo/scenarios/fieldMissions"; mountPractice([hotel,...fieldMissions].find(s=>s.key===window.__yoMissionKey));';
    const r=await build({stdin:{contents:entry,resolveDir:root},bundle:true,write:false,outdir:"out",minify:true,
      jsx:"automatic",target:"safari16",external:["./inter.woff2","./newsreader.woff2"],define:{"process.env.NODE_ENV":'"production"',localStorage:"window.__yoStorage"},
      plugins:[{name:"verified-native-media",setup(b){b.onLoad({filter:/practiceMedia\.ts$/},()=>({contents:'export const installedOnDevice=true;export const practiceMedia=name=>window.__yoMedia[name];'}));}}]});
    runtime[kind]={js:r.outputFiles.find(f=>f.path.endsWith(".js")).text,css:r.outputFiles.find(f=>f.path.endsWith(".css")).text};
  }
  fs.writeFileSync(path.join(generated,"player.json"),JSON.stringify(runtime)+"\n");
}
console.log(prepare?"Media prepared":"Player and catalog generated",packs.length,"missions");
