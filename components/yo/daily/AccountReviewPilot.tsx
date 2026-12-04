"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useAuth} from "@/components/AuthProvider";
import type {CourseCatalog} from "@/lib/yo/italian/course/courseTypes";
import type {YoLocale} from "@/lib/yo/types";
import {italianCourseHref} from "@/lib/yo/italian/course/courseLinks";
import {fetchAccountDue,flushSrsPending,readSrsPending,type AccountDue} from "@/lib/yo/srs/srsClientSync";
import {SRS_OUTBOX_EVENT} from "@/lib/yo/srs/outbox";
const enabled=process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED==="true";

export function AccountReviewPilot({catalog,locale}:{catalog:CourseCatalog;locale:YoLocale}){
 const {user,loading}=useAuth();
 if(!enabled||loading||!user||user.is_anonymous)return null;
 return <Account key={user.id} owner={user.id} catalog={catalog} locale={locale}/>;
}
function Account({owner,catalog,locale}:{owner:string;catalog:CourseCatalog;locale:YoLocale}){
 const [due,setDue]=useState<AccountDue|null>(null),[loading,setLoading]=useState(true);
 const [pending,setPending]=useState({count:0,persistent:true}),[revision,setRevision]=useState(0);
 const say=(fr:string,en:string,es:string)=>({fr,en,es})[locale];
 useEffect(()=>{
   const update=()=>{const p=readSrsPending(owner);setPending({count:p.items.length,persistent:p.persistent})};
   const refresh=()=>{update();setRevision(value=>value+1)};
   update();window.addEventListener(SRS_OUTBOX_EVENT,refresh);window.addEventListener("storage",update);window.addEventListener("online",refresh);window.addEventListener("focus",refresh);
   return()=>{window.removeEventListener(SRS_OUTBOX_EVENT,refresh);window.removeEventListener("storage",update);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh)};
 },[owner]);
 useEffect(()=>{
   const controller=new AbortController();
   void fetchAccountDue(owner,controller.signal).then(value=>{if(!controller.signal.aborted){setDue(value);setLoading(false)}});
   return()=>controller.abort();
 },[owner,revision]);
 const first=due?.due[0];
 const unit=first&&catalog.units.find(u=>u.lessons.some(l=>l.activityIds.includes(first.itemId)));
 const lesson=unit&&first&&unit.lessons.find(l=>l.activityIds.includes(first.itemId));
 return <section className="my-4 rounded-2xl border border-emerald-200 bg-white p-4" data-yo-account-review-pilot>
   <h3 className="font-semibold">{say("Révisions du compte · pilote","Account reviews · pilot","Repasos de la cuenta · piloto")}</h3>
   <p className="mt-2 text-sm" role="status">{loading?say("Chargement…","Loading…","Cargando…"):due?say(`${due.totalDue} à revoir sur ton compte.`,`${due.totalDue} due on your account.`,`${due.totalDue} pendientes en tu cuenta.`):say("Révisions du compte indisponibles.","Account reviews unavailable.","Repasos de la cuenta no disponibles.")}</p>
   <p className="mt-2 text-sm">{say("Les dates du pilote sont distinctes de tes révisions locales. Elles ne prouvent pas un niveau ou un rappel à 30 jours.","Pilot dates are separate from local reviews. They do not prove proficiency or 30-day recall.","Las fechas del piloto son distintas de los repasos locales. No demuestran un nivel ni recuerdo a 30 días.")}</p>
   {unit&&lesson&&first&&<Link className="mt-3 inline-block underline" href={italianCourseHref(locale,unit.id,lesson.id,first.itemId)}>{say("Ouvrir le prochain exercice","Open the next exercise","Abrir el próximo ejercicio")}</Link>}
   {pending.count>0&&<p className="mt-2 text-sm" role="status">{say(`${pending.count} en attente de confirmation.`,`${pending.count} awaiting confirmation.`,`${pending.count} pendientes de confirmación.`)}</p>}
   {!pending.persistent&&<p className="mt-2 text-sm">{say("Certaines tentatives ne sont gardées que dans cette session.","Some attempts are kept only in this session.","Algunos intentos solo se guardan en esta sesión.")}</p>}
   <button type="button" className="mt-3 min-h-11 rounded-xl border px-3" onClick={()=>{setLoading(true);void flushSrsPending(owner).finally(()=>setRevision(v=>v+1))}}>{say("Actualiser / réessayer","Refresh / retry","Actualizar / reintentar")}</button>
 </section>
}
