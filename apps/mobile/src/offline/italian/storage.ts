import AsyncStorage from "@react-native-async-storage/async-storage";
import {Asset} from "expo-asset";
import {File,Directory,Paths,FileMode} from "expo-file-system";
import {fetch as nativeFetch} from "expo/fetch";
import {digest,CryptoDigestAlgorithm} from "expo-crypto";
import pack,{type CourseFile,type CoursePack} from "./catalog";
import {installPack} from "../library";

export const italian:CoursePack|null=pack;
const ns="pratiqo-offline-device-review-v1:italian:";
const dir=(p:CoursePack)=>new Directory(Paths.document,"italian-course",p.revision);
const pathFor=(p:CoursePack,f:CourseFile)=>new File(dir(p),...f.name.split("/"));
export const coursePage=(p:CoursePack)=>new File(dir(p),"index.html").uri;
export const readScope=(p:CoursePack)=>dir(p).uri.replace(/\/?$/,"/");
const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256,new Uint8Array(b))),v=>v.toString(16).padStart(2,"0")).join("");
export async function isReady(p:CoursePack){
  if(await AsyncStorage.getItem(ns+"receipt")!==p.revision)return false;
  const page=p.files.find(f=>f.name==="index.html"&&f.chunk!==undefined);
  return !!page && pathFor(p,page).exists && (await hash(await pathFor(p,page).bytes()))===page.sha
    && p.files.every(f=>{const file=pathFor(p,f);return file.exists&&file.size===f.bytes;});
}
export async function installItalian(p:CoursePack,progress:(n:number)=>void){
  await AsyncStorage.removeItem(ns+"receipt");
  dir(p).create({idempotent:true,intermediates:true});
  const local=new Map<number,File>();
  await installPack<CourseFile,CoursePack>(p,{
    async valid(f){const x=pathFor(p,f);return x.exists&&x.size===f.bytes&&await hash(await x.bytes())===f.sha;},
    async commitFile(f,b){const dest=pathFor(p,f);dest.parentDirectory.create({idempotent:true,intermediates:true});
      const part=new File(dest.parentDirectory,dest.name+".part");part.create({overwrite:true});await part.write(b);
      if(dest.exists)dest.delete();await part.move(dest);},
    mark:()=>AsyncStorage.setItem(ns+"receipt",p.revision)
  },async f=>{
    if(f.chunk!==undefined && f.offset!==undefined){
      let file=local.get(f.chunk);
      if(!file){const asset=await Asset.fromModule(p.chunks[f.chunk]).downloadAsync();
        if(!asset.localUri)throw Error("Missing bundled recordings");file=new File(asset.localUri);local.set(f.chunk,file);}
      const handle=file.open(FileMode.ReadOnly);try{handle.offset=f.offset;return await handle.readBytes(f.bytes);}finally{handle.close();}
    }
    if(!f.path||!/^public\/(audio|images|companion|fonts)\/[\w./-]+$/.test(f.path)||f.path.includes("..")||!/^[a-f0-9]{40}$/.test(p.pin))throw Error("Unexpected media");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    try{const r=await nativeFetch("https://raw.githubusercontent.com/marcandretheberge-dotcom/Pratiqo/"+p.pin+"/"+f.path,{credentials:"omit",signal:controller.signal});
      if(!r.ok||Number(r.headers.get("content-length")??0)>f.bytes)throw Error("Download failed");return new Uint8Array(await r.arrayBuffer());}
    finally{clearTimeout(timer);}
  },hash,progress);
}
const prefix=ns+"state:";
export function safeKey(k:unknown):k is string{return typeof k==="string"&&/^[a-zA-Z][a-zA-Z0-9:._-]{0,159}$/.test(k)&&!["__proto__","constructor","prototype"].includes(k);}
export async function readState(){
  const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(prefix));
  return Object.fromEntries((await AsyncStorage.multiGet(keys)).filter(([,v])=>v!==null).map(([k,v])=>[k.slice(prefix.length),v]));
}
export async function save(k:string,v:string|null){if(!safeKey(k)||!(v===null||typeof v==="string"&&v.length<512000))throw Error("Invalid local progress");
  if(v===null)await AsyncStorage.removeItem(prefix+k);else await AsyncStorage.setItem(prefix+k,v);}
