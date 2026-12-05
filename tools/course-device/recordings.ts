import {japaneseFoundationAudio} from "../../lib/yo/audio/japaneseFoundationAudio";
import {foundationContent} from "../../lib/yo/foundations/catalog.server";
import {foundationAudioPaths} from "../../lib/yo/foundations/audio.server";
import {foundationSettings} from "../../lib/yo/foundations/experience";
import {germanCourseUnits} from "../../lib/yo/german/courseData";
import {portugueseCourseUnits} from "../../lib/yo/portuguese/courseData";
import {mandarinUnits} from "../../lib/yo/mandarin/course";
import {japaneseCourseUnits} from "../../lib/yo/japaneseCourse";
import fs from "node:fs";
import path from "node:path";

export const work=path.resolve("build/courses-offline");
export const specs=[
  ...(["en","es","fr-CA"] as const).map(language=>{
    const {units,final}=foundationContent(language);
    const audio=[...units,final].flatMap(u=>{
      const paths=foundationAudioPaths(language,u);
      const questions="lessons" in u?[...u.lessons.flatMap(l=>l.activities),...u.quiz.questions,...(u.midpoint?.questions??[])]:u.questions;
      for(const q of questions){
        const text=q.kind==="listen"?q.stimulus:q.kind==="type"?q.listeningText:undefined;
        if((q.kind==="listen"&&!text)||(text&&!paths[text]))throw Error("Unrecorded listening exercise: "+language+"/"+q.id);
      }
      return Object.values(paths);
    });
    return {language,slug:foundationSettings[language].slug,title:foundationSettings[language].name,ids:units.map(u=>u.id),
      lessons:units.flatMap(u=>u.lessons).length,media:[...new Set(audio)],dirs:language==="es"?["audio/yo/premium/es-419","audio/yo/premium/es-MX"]:["audio/yo/premium/"+(language==="en"?"en-CA":"fr-CA")]};
  }),
  {language:"de",slug:"allemand",title:"Deutsch",ids:germanCourseUnits.map(u=>u.id),lessons:germanCourseUnits.flatMap(u=>u.lessons).length,media:[],dirs:["audio/yo/de","images/yo/german","audio/yo/premium/de-DE"]},
  {language:"pt-BR",slug:"portugais-bresil",title:"Português do Brasil",ids:portugueseCourseUnits.map(u=>u.id),lessons:portugueseCourseUnits.flatMap(u=>u.lessons).length,media:[],dirs:["audio/yo/pt-br","images/yo/portuguese-br","audio/yo/premium/pt-BR"]},
  {language:"ja",slug:"japonais",title:"日本語 · Japonais",ids:japaneseCourseUnits.map(u=>u.slug),media:japaneseFoundationAudio.map(i=>i.storagePath),dirs:["audio/yo/premium/ja-JP"]},
  {language:"zh",slug:"mandarin",title:"中文 · Mandarin",ids:mandarinUnits.map(u=>u.id),media:[],dirs:["audio/yo/zh","images/yo/mandarin","audio/yo/premium/zh-CN"]}
];
export async function original(key:string){
  if(!/^yo\/(?:ja|es|fr)\/[a-z0-9_./-]+\.mp3$/.test(key)||key.includes(".."))throw Error("Unknown recording "+key);
  const file=path.join(work,"originals",key);
  let bytes:Buffer;
  if(fs.existsSync(file))bytes=fs.readFileSync(file);
  else{
    // Public, previously released audio only; this URL never enters the device player.
    const r=await fetch("https://jwlbwmxoradmbuvqfkhe.supabase.co/storage/v1/object/public/yopratiqo-audio/"+key,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error("Existing recording unavailable: "+r.status+" "+key);
    bytes=Buffer.from(await r.arrayBuffer());
  }
  if(bytes.length<256||!(bytes.toString("ascii",0,3)==="ID3"||bytes[0]===255))throw Error("Not MP3: "+key);
  if(!fs.existsSync(file)){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);}
  return bytes;
}
