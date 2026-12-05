import React from "react";
import {createRoot} from "react-dom/client";
import {base,routeKey,accepts,renderCourse} from "./routes";
import {OnDemandLearningAudio} from "../../components/yo/personalized/LearningAudio";
import {getYoLocale} from "../../lib/yo/localize";

declare global {
  interface Window {
    ReactNativeWebView?: {postMessage:(message:string)=>void};
    startItalianCourse:(saved:Record<string,string>)=>void;
    startOfflineCourse:(saved:Record<string,string>)=>void;
    offlineUrl:URL;
    italianStore: Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">;
    italianNavigate:(href:string)=>void;
  }
}
const post=(data:object)=>window.ReactNativeWebView?.postMessage(JSON.stringify(data));
const root=createRoot(document.getElementById("root")!);
const origin="https://course.invalid";
let started=false;
window.startOfflineCourse=window.startItalianCourse=(seed)=>{
  if(started)return;
  started=true;
  const values=new Map(Object.entries(seed));
  window.italianStore={
    getItem:k=>values.get(k)??null,
    setItem(k,v){if(values.get(k)!==v){values.set(k,v);post({type:"store",key:k,value:v});}},
    removeItem(k){if(values.delete(k))post({type:"store",key:k,value:null});},
    key:n=>Array.from(values.keys())[n]??null,get length(){return values.size;},
  };
  let generation=0;
  async function render(href:string){
    const url=new URL(href,origin);
    const tail=url.pathname.slice(base.length);
    if(url.origin!==origin||!url.pathname.startsWith(base)||!accepts(tail)){
      post({type:"outside",mission:url.origin===origin&&url.pathname==="/practice/it/bologna/"?"it-bologna":null});
      return;
    }
    const token=++generation;
    const searchParams=Promise.resolve(Object.fromEntries(url.searchParams));
    document.documentElement.lang=getYoLocale(url.searchParams.get("lang"));
    const page=await renderCourse(tail,searchParams);
    if(token!==generation)return;
    window.offlineUrl=url;
    window.italianStore.setItem(routeKey,url.pathname+url.search);
    root.render(<OnDemandLearningAudio key={url.pathname+url.search}>{page}</OnDemandLearningAudio>);
    window.scrollTo(0,0);
  }
  window.italianNavigate=href=>{void render(href).catch(()=>post({type:"routeError"}));};
  document.addEventListener("click",event=>{
    const a=(event.target as Element)?.closest?.("a");
    if(!a)return;
    event.preventDefault();
    const href=a.getAttribute("href");
    if(href&&!href.startsWith("#"))window.italianNavigate(href);
  },true);
  window.italianNavigate(values.get(routeKey)??base);
};
post({type:"ready"});
