import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import { CryptoDigestAlgorithm, digest } from "expo-crypto";
import { fetch as expoFetch } from "expo/fetch";
import { installPack, mediaUrl, type Pack, type Media } from "./library";
import { missionDocument } from "./document";

export const reviewOnly=process.env.EXPO_PUBLIC_OFFLINE_REVIEW==="1";
let ns=process.env.EXPO_PUBLIC_NATIVE_MODE==="isolated"?"pratiqo-offline-device-review-v1":"pratiqo-offline-v1";
export function selectReviewStorage(){ns="pratiqo-offline-device-review-v1";}
const root=()=>new Directory(Paths.document,ns);
const file=(f:Media)=>new File(root(),f.sha);
const receipt=(p:Pack)=>ns+":installed:"+p.id;
const stateKey=(k:string)=>ns+":state:"+k;
const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256,new Uint8Array(b))),v=>v.toString(16).padStart(2,"0")).join("");
const valid=async(f:Media)=>{const v=file(f);return v.exists && v.size===f.bytes && await hash(await v.bytes())===f.sha;};
export const installed=async(p:Pack)=>await AsyncStorage.getItem(receipt(p))===p.revision && p.files.every(f=>file(f).exists && file(f).size===f.bytes);
export const saveProgress=(key:string,value:string)=>AsyncStorage.setItem(stateKey(key),value);
export const lastLibrary=()=>AsyncStorage.getItem(ns+":screen");
export const rememberLibrary=(show:boolean)=>AsyncStorage.setItem(ns+":screen",show?"library":"web");
export const lastMission=()=>AsyncStorage.getItem(ns+":lastMission");
export const rememberMission=(id:string|null)=>id?AsyncStorage.setItem(ns+":lastMission",id):AsyncStorage.removeItem(ns+":lastMission");

export async function downloadMission(pack:Pack, progress:(n:number)=>void){
  root().create({idempotent:true,intermediates:true});
  await AsyncStorage.removeItem(receipt(pack));
  await installPack(pack,{
    valid,
    async commitFile(f,bytes){
      const dest=file(f),tmp=new File(root(),f.sha+".part");
      tmp.create({overwrite:true});await tmp.write(bytes);
      if(dest.exists)dest.delete();
      await tmp.move(dest);
    },
    mark:p=>AsyncStorage.setItem(receipt(p),p.revision),
  }, async f=>{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const res=await expoFetch(mediaUrl(f),{signal:controller.signal, credentials:"omit"});
      if(!res.ok||Number(res.headers.get("content-length")??0)>f.bytes)throw Error("Download failed");
      return new Uint8Array(await res.arrayBuffer());
    }finally{clearTimeout(timeout);}
  }, hash, progress);
}

const types:Record<string,string>={mp3:"audio/mpeg",png:"image/png",webp:"image/webp",woff2:"font/woff2"};
export async function openMission(p:Pack){
  if(!await installed(p))throw Error("Not installed");
  const data:Record<string,string>={};
  for(const f of p.files){
    if(!await valid(f)){await AsyncStorage.removeItem(receipt(p));throw Error("Repair required");}
    data[f.name]="data:"+types[f.name.split(".").pop()!]+";base64,"+await file(f).base64();
  }
  const progress:Record<string,string>={};
  for(const k of [p.key,p.key+".lang"]){const value=await AsyncStorage.getItem(stateKey(k));if(value)progress[k]=value;}
  return missionDocument(p,data,progress);
}
