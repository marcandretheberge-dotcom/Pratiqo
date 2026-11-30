import React from "react";
import {createRoot} from "react-dom/client";
import Home from "../../app/yo/langues/italien/parcours/page";
import Unit from "../../app/yo/langues/italien/parcours/[unitId]/page";
import Assessment from "../../app/yo/langues/italien/parcours/bilans/[assessmentId]/page";
import Words from "../../app/yo/langues/italien/parcours/[unitId]/vocabulaire/page";
import Report from "../../app/yo/langues/italien/parcours/[unitId]/bilan/page";
import {ITALIAN_COURSE_PATH as base} from "../../lib/yo/italian/course/courseLinks";
import {OnDemandLearningAudio} from "../../components/yo/personalized/LearningAudio";
import {getYoLocale} from "../../lib/yo/localize";

declare global {
  interface Window {
    ReactNativeWebView?: {postMessage:(message:string)=>void};
    startItalianCourse:(saved:Record<string,string>)=>void;
    italianStore: Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">;
    italianNavigate:(href:string)=>void;
  }
}
const post=(data:object)=>window.ReactNativeWebView?.postMessage(JSON.stringify(data));
const root=createRoot(document.getElementById("root")!);
const origin="https://course.invalid";
const routeKey="offline.italian.route";
let started=false;
window.startItalianCourse=(seed)=>{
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
    if(url.origin!==origin||!url.pathname.startsWith(base)||!/^($|\/u(?:0[1-9]|1[0-2])(?:\/(?:vocabulaire|bilan))?|\/bilans\/[\w-]+)$/.test(tail)){
      post({type:"outside",mission:url.origin===origin&&url.pathname==="/practice/it/bologna/"?"it-bologna":null});
      return;
    }
    const token=++generation;
    const searchParams=Promise.resolve(Object.fromEntries(url.searchParams));
    const [,id,sub]=tail.split("/");
    const params=Promise.resolve({unitId:id,assessmentId:sub});
    document.documentElement.lang=getYoLocale(url.searchParams.get("lang"));
    const page=await (!id?Home({searchParams}):id==="bilans"?Assessment({params,searchParams}):
      sub==="vocabulaire"?Words({params,searchParams}):sub==="bilan"?Report({params,searchParams}):Unit({params,searchParams}));
    if(token!==generation)return;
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
