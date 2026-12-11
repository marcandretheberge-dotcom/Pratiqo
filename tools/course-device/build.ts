// Build the actual course routes, not replicas of their activities or unlock rules.
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {build,type Plugin} from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import {foundationContent} from "../../lib/yo/foundations/catalog.server";
import {isNewFoundationLanguage} from "../../lib/yo/foundations/experience";
import {foundationAudioCoverage,foundationAudioPaths} from "../../lib/yo/foundations/audio.server";
import {specs,original,work} from "./recordings";
import type {CourseFile} from "../../apps/mobile/src/offline/italian/catalog";

const root=process.cwd(),out=path.resolve("apps/mobile/src/offline/courses/prepared");
const pin=execFileSync("git",["log","-1","--format=%H","--","public"],{encoding:"utf8"}).trim();
const tree=new Map(execFileSync("git",["ls-tree","-rz",pin,"public"],{maxBuffer:64*1024*1024}).toString().split("\0").filter(Boolean).map(row=>{
  const [meta,name]=row.split("\t");return [name,meta.split(" ")[2]];
}));
const hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
type Spec=typeof specs[number];
function routes(s:Spec){
  const path="/yo/langues/"+s.slug+"/parcours", pages="./app"+path;
  const f=isNewFoundationLanguage(s.language);
  const east=s.language==="ja"||s.language==="zh";
  const extra=east?["bilan","bilan-initial",...(s.language==="ja"?["carnet"]:["bilan-fondations"])]:f?["final"]:["final","bilan-initial","culture"];
  return (f?'import {FoundationHome as Home,FoundationUnit as Unit} from "./components/yo/foundations/FoundationRoutes";':
    'import Home from "'+pages+'/page";import Unit from "'+pages+(east?'/[unit]':'/[unitId]')+'/page";')+
    (s.language==="ja"?'import Notebook from "'+pages+'/carnet/page";':'')+
    (fs.existsSync("app"+path+"/layout.tsx")?'import Layout from "'+pages+'/layout";':'const Layout=({children})=>children;')+
    'export const base='+JSON.stringify(path)+';export const routeKey="offline.course.route";const allowed=new Set('+JSON.stringify(["",...s.ids,...extra])+');'+
    'export const accepts=tail=>allowed.has(tail.replace(/^\\//,""));export async function renderCourse(tail,searchParams){const id=tail.slice(1);const props={language:'+JSON.stringify(s.language)+',searchParams,params:Promise.resolve({unit:id,unitId:id})};const page=await ('+(s.language==="ja"?'id==="carnet"?Notebook(props):':'')+'id?Unit(props):Home(props));return Layout({children:page});}';
}
function adapter(s:Spec):Plugin{
  const shim=JSON.stringify(path.resolve("tools/italian-design-review/next-shims.tsx"));
  const modules:Record<string,string>={routes:routes(s),link:'export {Link as default} from '+shim,image:'export {Image as default} from '+shim,
    navigation:'export {notFound} from '+shim+';export const useRouter=()=>({push:window.italianNavigate,replace:window.italianNavigate,refresh:()=>window.italianNavigate(window.offlineUrl.pathname+window.offlineUrl.search)});export const usePathname=()=>window.offlineUrl.pathname;export const useSearchParams=()=>window.offlineUrl.searchParams;',
    audio:'export const YOPRATIQO_AUDIO_VERSION_PARAM="v";export const buildPublicAudioUrl=k=>{const v=String(k).replace(/^(?:\\.\\/media\\/|\\/)/,"");return /^(?:audio\\/yo|yo\\/(?:ja|es|fr))\\/[\\w./-]+\\.mp3$/.test(v)&&!v.includes("..")?"./media/"+v:null;};',
    account:'export function YoMarkModuleCompletedButton(){return null;}',
    ranking:'const localOnly=()=>{};export const useRankingAttempt=()=>localOnly;export const RankingNavLink=()=>null;',
    speech:'export const YoSpeechPractice=({locale})=>({fr:"La conversation vocale avec Yoppo nécessite une connexion.",en:"Voice conversations with Yoppo require a connection.",es:"Las conversaciones de voz con Yoppo requieren conexión."})[locale];',
    auth:'export function getSupabaseClient(){throw Error("Accounts are not available offline");}'};
  if(isNewFoundationLanguage(s.language)){
    const content=foundationContent(s.language),all=[...content.units,content.final];
    modules.foundation='const content='+JSON.stringify(content)+';export const foundationContent=()=>content;';
    modules.foundationAudio='const audio='+JSON.stringify(Object.fromEntries(all.map(u=>[u.id,foundationAudioPaths(s.language as Parameters<typeof foundationContent>[0],u)])))+';export const foundationAudioPaths=(_,u)=>audio[u.id];export const foundationAudioCoverage=()=>('+JSON.stringify(foundationAudioCoverage(s.language,all))+');';
  }
  if(s.language==="zh"){
    const folder="public/yo/mandarin-strokes";
    const strokes=Object.fromEntries(fs.readdirSync(folder).filter(n=>n.endsWith(".json")).map(n=>[n.slice(0,-5),JSON.parse(fs.readFileSync(path.join(folder,n),"utf8")).strokes]));
    modules.strokes='const strokes='+JSON.stringify(strokes)+';export async function loadCharacter(char,signal){if(signal.aborted)throw Error("aborted");const paths=strokes[char.codePointAt(0).toString(16)];return {ok:!!paths,json:async()=>({strokes:paths})};}';
  }
  return {name:"isolated-course",setup(b){
    const bind=(filter:RegExp,id:string)=>b.onResolve({filter},()=>({path:id,namespace:"local-course"}));
    bind(/^\.\/routes$/,"routes");for(const name of ["link","image","navigation"])bind(new RegExp("^next/"+name+"$"),name);
    bind(/\/audio\/audioUrl$/,"audio");bind(/\/YoMarkModuleCompletedButton$/,"account");bind(/^@\/lib\/supabase$/,"auth");
    bind(/\/rankings\/(?:attemptClient|RankingNavLink)$/,"ranking");bind(/\/speech\/YoSpeechPractice$/,"speech");
    if(modules.strokes)bind(/^\.\/loadCharacter$/,"strokes");
    if(modules.foundation){bind(/\/foundations\/catalog\.server$/,"foundation");bind(/\/foundations\/audio\.server$/,"foundationAudio");}
    b.onLoad({filter:/.*/,namespace:"local-course"},a=>({contents:modules[a.path],resolveDir:root}));
  }};
}
const relative=(s:string)=>s.replace(/(["'`(])\/(images|companion|audio|fonts|brand)\//g,"$1./media/$2/");
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const css=await postcss([tailwind()]).process('@import "tailwindcss" source(none);\n@source "../../components/yo";\n@source "../../components/companion";',{from:path.resolve("tools/course-device/styles.css")});
  const styles=relative([css.css,...["components/yo/onboarding/yoppoJournal.css","components/yo/travel/travelFilm.css"].map(f=>fs.readFileSync(f,"utf8"))].join("\n"));
  const only=process.argv[2];
  if(only&&!specs.some(s=>s.slug===only))throw Error("Unknown course: "+only);
  for(const s of specs.filter(s=>!only||s.slug===only)){
    const files:CourseFile[]=[],chunks:Buffer[][]=[],seen=new Set<string>();
    const dst=path.join(out,s.slug),site=path.join(work,s.slug);
    fs.mkdirSync(dst,{recursive:true});
    let size=0;
    function add(name:string,b:Buffer,repo?:string){
      if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.includes("..")||!b.length)throw Error("Bad file "+name);
      if(seen.has(name))return;seen.add(name);
      const f:CourseFile={name,bytes:b.length,sha:hash(b)};files.push(f);
      if(repo){
        if(tree.get(repo)!==createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"))throw Error("Unpinned "+repo);
        f.path=repo;
      }else{
        if(!chunks.length||size+b.length>8*1024*1024){chunks.push([]);size=0;}
        f.chunk=chunks.length-1;f.offset=size;chunks.at(-1)!.push(b);size+=b.length;
      }
      const target=path.join(site,name);
      if(!fs.existsSync(target)||hash(fs.readFileSync(target))!==f.sha){fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);}
    }
    const publicMedia=(key:string)=>add("media/"+key,fs.readFileSync("public/"+key),"public/"+key);
    if(s.language==="es"){
      // Pack the complete stop locally; review builds do not depend on a public branch URL.
      for(const dir of ["images/yo/montevideo","audio/yo/es/montevideo","audio/yo/es/montevideo/valeria-v1"])
        for(const name of fs.readdirSync("public/"+dir).sort())if(/\.(?:jpg|svg|webp|mp3)$/.test(name) &&
          (dir!=="audio/yo/es/montevideo" || ["rambla-wash.mp3","parrilla-fire.mp3"].includes(name)))
          add("media/"+dir+"/"+name,fs.readFileSync("public/"+dir+"/"+name));
    }
    for(const key of s.media)if(key.startsWith("/"))publicMedia(key.slice(1));else add("media/"+key,await original(key));
    const dirs=["companion/travel","images/yo/vocabulary",...s.dirs];
    for(const repo of tree.keys())if(dirs.some(d=>repo.startsWith("public/"+d+"/"))&&!repo.includes("/animations/")&&/\.(mp3|mp4|png|webp|jpg|jpeg)$/i.test(repo))publicMedia(repo.slice(7));
    publicMedia("fonts/inter.woff2");
    if(s.language==="ja")publicMedia("brand/yopratiqo-logo.png");
    const result=await build({entryPoints:["tools/italian-device/player.tsx"],bundle:true,minify:true,write:false,jsx:"automatic",target:"safari16",plugins:[adapter(s)],
      define:{"process.env":"{}","process.env.NODE_ENV":'"production"',"window.location.assign":"window.italianNavigate","window.location.replace":"window.italianNavigate",
        localStorage:"window.italianStore","window.localStorage":"window.italianStore",sessionStorage:"window.italianStore","window.sessionStorage":"window.italianStore"}});
    const js=relative(result.outputFiles[0].text).replace(/<\/script/gi,"<\\/script");
    const csp="default-src 'none'; connect-src 'none'; script-src 'sha256-"+createHash("sha256").update(js).digest("base64")+"'; style-src 'unsafe-inline'; img-src file: data:; media-src file:; font-src file:; base-uri 'none'; form-action 'none'; frame-src 'none'";
    const license=s.language==="zh"?'<details><summary>Make Me a Hanzi · Licence</summary><pre>'+fs.readFileSync("public/yo/mandarin-strokes/LICENSE.txt","utf8").replace(/&/g,"&amp;").replace(/</g,"&lt;")+'</pre></details>':'';
    add("index.html",Buffer.from('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>'+s.title+' · YoPratiqo</title><style>'+styles+'</style><div id="root"></div>'+license+'<script>'+js+'</script></html>'));
    for(const [i,parts] of chunks.entries())fs.writeFileSync(path.join(dst,"course"+i+".db"),Buffer.concat(parts));
    const manifest={id:s.slug+"-course",title:s.title,pin,units:s.ids.length,lessons:s.lessons,revision:hash(JSON.stringify(files)),files};
    fs.writeFileSync(path.join(dst,"index.js"),'export default {...'+JSON.stringify(manifest)+',chunks:['+chunks.map((_,i)=>'require("./course'+i+'.db")').join(",")+']};\n');
    console.log(s.slug,s.ids.length+" units",files.filter(f=>f.name.endsWith(".mp3")).length+" recordings",files.length+" verified files");
  }
  fs.writeFileSync(path.join(out,"index.js"),specs.map((s,i)=>'import c'+i+' from "./'+s.slug+'/index";').join("\n")+'\nexport default ['+specs.map((_,i)=>'c'+i).join(",")+'];\n');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
