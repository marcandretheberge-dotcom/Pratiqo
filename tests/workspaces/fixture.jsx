import React from "react";
import {createRoot} from "react-dom/client";
import {AuthenticatedShell} from "../../components/AuthenticatedShell";
import Home from "../../app/(app)/dashboard/page";
import Learn from "../../app/(app)/learn/page";
import Teach from "../../app/(app)/teach/page";
import Choose from "../../app/(app)/student/choose-companion/page";
import {scenario,locale} from "./fixture-ports";

const pages={"/dashboard":Home,"/learn":Learn,"/teach":Teach,"/student/choose-companion":Choose};
const labels={fr:["Aperçu","Deux profils","Élève","Prof","Retour","Hors aperçu"],en:["Preview","Both","Student","Teacher","Back","Outside preview"],es:["Prueba","Ambos","Estudiante","Docente","Volver","Fuera de la prueba"]};
const l=labels[locale];
if(location.pathname==="/")location.replace("/dashboard");
const Page=pages[location.pathname]||Home;
const cafe=location.pathname==="/cafe";
const start=(key,value)=>{sessionStorage.setItem(key,value);location.assign(key==="scenario"?"/dashboard":location.pathname)};
const safe=new Set([...Object.keys(pages),"/cafe"]);
document.addEventListener("click",e=>{
  const link=e.target.closest("a");
  if((link && (link.origin!==location.origin || !safe.has(link.pathname))) ||
      e.target.closest('[data-testid="teacher-minimal-submit"]') ||
      (e.target.closest("button") && !e.target.closest("nav,header,[data-preview], [data-testid*=companion]") && location.pathname!=="/student/choose-companion")){
    e.preventDefault();e.stopImmediatePropagation();
    document.getElementById("notice").showModal();
  }
},true);
window.fetch=async(url,init)=>{
  // Changing view must never save anything; the browser test reads this list.
  if((init?.method||"GET")!=="GET")sessionStorage.setItem("writes",(sessionStorage.getItem("writes")||"")+" "+url);
  return new Response("{}",{status:200,headers:{"content-type":"application/json"}});
};
createRoot(document.getElementById("root")).render(<>
  <aside data-preview className="fixed inset-x-0 top-0 z-[100] flex h-10 items-center justify-between gap-1 bg-[#163a34] px-3 text-sm font-semibold text-white">
    {l[0]}
    <select aria-label="Scenario" value={scenario} onChange={e=>start("scenario",e.target.value)} className="h-8 max-w-[46%] rounded-md bg-white px-2 text-base text-[#163a34]">
      {["both","student","teacher"].map((k,i)=><option key={k} value={k}>{l[i+1]}</option>)}
    </select>
    <select aria-label="Language" value={locale} onChange={e=>start("locale",e.target.value)} className="h-8 rounded-md bg-white px-2 text-base text-[#163a34]">
      {Object.keys(labels).map(k=><option key={k} value={k}>{k.toUpperCase()}</option>)}
    </select>
  </aside>
  {cafe?<section data-preview className="mx-auto max-w-md p-6">
    <a href={sessionStorage.getItem("back")||"/dashboard"}>{l[4]}</a>
    <h1 className="mt-10 text-2xl font-bold">Café des langues</h1><p className="mt-4">AlexVoyage · Français / Italiano</p>
  </section>:<AuthenticatedShell><Page/></AuthenticatedShell>}
  <dialog data-preview className="m-auto rounded-lg p-6 text-center shadow-md" id="notice">
    <p>{l[5]}</p><button className="mt-4 min-h-12 rounded-full bg-teal-800 px-5 text-white" onClick={()=>document.getElementById("notice").close()}>{l[4]}</button>
  </dialog>
</>);
if(!cafe)sessionStorage.setItem("back",location.pathname);
