// From the repository root: node --import tsx tools/italian-device/build.ts
// Input: read-only export of the public Italian recordings, never a database dump.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {build} from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import {personalizedItalianUnits as units,personalizedItalianLegacyUnits,moduleBank,placementChecks} from "../../lib/yo/personalized/courseData";
import {italianInterestAllUnits} from "../../lib/yo/italian/interests/unitOne";
import {courseAssessments} from "../../lib/yo/italian/course/courseData";
import {activitySpeech,assessmentSpeech,unitSpeech} from "../../lib/yo/italian/course/courseSpeech";
import {courseAudioPaths} from "../../lib/yo/italian/course/courseAudio.server";
import {italianInterestAudioPaths} from "../../lib/yo/audio/italianInterestPublished";
import {FLORENCE_DISCOVERY_PHRASES} from "../../lib/yo/italian/travel/journey";

const root=process.cwd(),work=path.join(root,"build/italian-offline");
const out=path.join(root,"apps/mobile/src/offline/italian/prepared");
const pin=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const all=[...units,...personalizedItalianLegacyUnits,...italianInterestAllUnits];
const speech=[...all.flatMap(unitSpeech),...courseAssessments.flatMap(assessmentSpeech),...placementChecks.flatMap(c=>activitySpeech(c.activity)),...units.flatMap(u=>moduleBank(u).map(w=>w.it)),...FLORENCE_DISCOVERY_PHRASES];
const audio={...courseAudioPaths(speech),...italianInterestAudioPaths()};
const sources=new Map<string,Buffer>();
const rootRel=(s:string)=>s.replace(/(["'`(])\/(images|companion|fonts)\//g,"$1./media/$2/");
const fileType=/\.(?:mp3|mp4|webp|png|jpg|jpeg|woff2)$/i;
const files:{name:string;sha:string;bytes:number;path?:string;chunk?:number;offset?:number}[]=[];
const chunks: Buffer[][]=[];
let length=0;
function add(name:string,bytes:Buffer,repo?:string){
  if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.includes("..")||path.isAbsolute(name)||!bytes.length)throw Error("Invalid media "+name);
  if(sources.has(name))return;
  sources.set(name,bytes);
  const base={name,bytes:bytes.length,sha:sha(bytes)};
  if(repo){files.push({...base,path:repo});return;}
  if(!chunks.length||length+bytes.length>8*1024*1024){chunks.push([]);length=0;}
  files.push({...base,chunk:chunks.length-1,offset:length});chunks.at(-1)!.push(bytes);length+=bytes.length;
}
function publicFile(key:string){const repo="public/"+key;add("media/"+key,fs.readFileSync(repo),repo);}
function tree(dir:string){
  for(const item of fs.readdirSync("public/"+dir,{withFileTypes:true})){
    const key=dir+"/"+item.name;
    if(item.isDirectory())tree(key);
    else if(fileType.test(key)&&!key.endsWith(".source.mp4"))publicFile(key);
  }
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const activities=[...all.flatMap(u=>[...u.lessons.flatMap(l=>l.activities),...u.quiz.questions,...(u.midpoint?.questions??[])]),...courseAssessments.flatMap(a=>a.questions),...placementChecks.map(c=>c.activity)];
  for(const text of activities){
    if(text.kind==="listen"&&(!text.stimulus||!audio[text.stimulus]))throw Error("Unrecorded listening exercise: "+text.id);
  }
  for(const key of new Set(Object.values(audio))){
    if(key.startsWith("/audio/yo/")){publicFile(key.slice(1));continue;}
    if(!/^yo\/it\/[a-z0-9/-]+\.mp3$/.test(key))throw Error("Unexpected recording path: "+key);
    let input=path.join(work,key.slice(3));
    if(fs.statSync(input).isDirectory()){
      const versions=fs.readdirSync(input);if(versions.length!==1)throw Error("Ambiguous recording: "+key);
      input=path.join(input,versions[0]);
    }
    const bytes=fs.readFileSync(input);
    if(bytes.length<256||!(bytes.toString("ascii",0,3)==="ID3"||bytes[0]===255))throw Error("Invalid recording: "+key);
    add("media/"+key,bytes);
  }
  for(const dir of ["images/yo/italian","images/yo/vocabulary","companion/travel"])tree(dir);
  publicFile("fonts/inter.woff2");
  const shim=path.join(root,"tools/italian-design-review/next-shims.tsx");
  const result=await build({entryPoints:["tools/italian-device/player.tsx"],bundle:true,write:false,minify:true,jsx:"automatic",target:"safari16",
    define:{"process.env":'{}',"process.env.NODE_ENV":'"production"',"process.env.VERCEL_ENV":'""',"process.env.NEXT_PUBLIC_SUPABASE_URL":'""',
      "window.location.assign":"window.italianNavigate","window.location.replace":"window.italianNavigate",localStorage:"window.italianStore","window.localStorage":"window.italianStore"},
    plugins:[{name:"device-only",setup(b){
      b.onResolve({filter:/^next\/(image|link|navigation)$/},a=>({path:a.path,namespace:"next"}));
      b.onLoad({filter:/.*/,namespace:"next"},a=>({contents:a.path.endsWith("navigation")?'export {usePathname,useSearchParams,useRouter,notFound} from '+JSON.stringify(shim):'export {'+(a.path.endsWith("image")?"Image":"Link")+' as default} from '+JSON.stringify(shim),resolveDir:root}));
      b.onResolve({filter:/\/audio\/audioUrl$/},()=>({path:"recordings",namespace:"course"}));
      b.onLoad({filter:/.*/,namespace:"course"},()=>({contents:'export const YOPRATIQO_AUDIO_VERSION_PARAM="v";export const buildPublicAudioUrl=k=>/^\\/?(?:audio\\/yo|yo\\/it)\\/[a-z0-9/_.-]+\\.mp3$/i.test(k)?"./media/"+k.replace(/^\\//,""):null;'}));
      b.onResolve({filter:/^@\/lib\/supabase$/},()=>({path:"no-account",namespace:"offline-auth"}));
      b.onLoad({filter:/.*/,namespace:"offline-auth"},()=>({contents:'export function getSupabaseClient(){throw Error("No account in the offline player")};'}));
    }}]});
  const css=await postcss([tailwind()]).process('@import "tailwindcss" source(none);\n@source "../../components/yo";\n@source "../../components/companion";',{from:path.join(root,"tools/italian-device/styles.css")});
  const cssImports=[...fs.readFileSync("app/yo/langues/italien/parcours/layout.tsx","utf8").matchAll(/import "@\/(.+?\.css)"/g)].map(m=>fs.readFileSync(m[1],"utf8"));
  cssImports.push(fs.readFileSync("components/yo/travel/travelFilm.css","utf8"));
  cssImports.push(fs.readFileSync("components/yo/onboarding/yoppoJournal.css","utf8"));
  const js=rootRel(result.outputFiles[0].text).replace(/<\/script/gi,"<\\/script");
  const hash=createHash("sha256").update(js).digest("base64");
  const csp="default-src 'none'; connect-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; img-src file: data:; media-src file:; font-src file:; base-uri 'none'; form-action 'none'; frame-src 'none'";
  const html='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>Italiano · YoPratiqo</title><style>'+rootRel([css.css,...cssImports].join("\n"))+'</style><div id="root"></div><script>'+js+'</script></html>';
  add("index.html",Buffer.from(html));
  const tracked=new Map(execFileSync("git",["ls-tree","-rz",pin,"public"],{maxBuffer:64*1024*1024}).toString().split("\0").filter(Boolean).map(row=>{const [m,k]=row.split("\t");return [k,m.split(" ")[2]];}));
  for(const f of files.filter(f=>f.path)){
    const b=sources.get(f.name)!;
    if(tracked.get(f.path!)!==createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"))throw Error("Unpinned file "+f.path);
  }
  for(const [i,parts] of chunks.entries())fs.writeFileSync(path.join(out,"course"+i+".db"),Buffer.concat(parts));
  const revision=sha(JSON.stringify(files));
  fs.writeFileSync(path.join(out,"index.js"),"export default "+JSON.stringify({revision,pin,units:units.length,lessons:units.reduce((n,u)=>n+u.lessons.length,0),files}).replace(/}$/ ,',chunks:['+chunks.map((_,i)=>'require("./course'+i+'.db")').join(",")+']}')+";\n");
  const site=path.join(work,"site");
  for(const [k,v] of sources){fs.mkdirSync(path.dirname(path.join(site,k)),{recursive:true});fs.writeFileSync(path.join(site,k),v);}
  console.log({revision,units:units.length,lessons:units.flatMap(u=>u.lessons).length,recordings:files.filter(f=>f.name.endsWith(".mp3")).length,totalBytes:files.reduce((n,f)=>n+f.bytes,0),publicDownloadBytes:files.reduce((n,f)=>n+(f.path?f.bytes:0),0)});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
