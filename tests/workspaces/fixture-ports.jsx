import React from "react";
import {t as translate} from "../../lib/translations";
export const scenario = sessionStorage.getItem("scenario") || "both";
const role = scenario === "student" ? "student" : "teacher";
const user={id:"synthetic-user",email:"alex@example.invalid",user_metadata:{full_name:"Alex Martin"}};
const profile={id:user.id, name:"Alex Martin",role,dashboard:{onboarding_role_confirmed:true},
  companion_type:"forest",companion_chosen:scenario!=="teacher",teacher_onboarding_complete:role==="teacher",
  student_onboarding_consent_completed_at:scenario!=="teacher"?"2026-10-12":null,
  student_onboarding_consent_version:"student_onboarding_consent_v1_2026_06",country_code:"CA",timezone:"America/Toronto"};
const teacher={name:"Alex Martin",id:"studio",user_id:user.id,discipline:"Piano",category:"Musique",city:"Québec",country_code:"CA",timezone:profile.timezone,teaching_mode:"online",price_per_lesson:50,availability:[]};
const instructor={...teacher,id:"language",user_id:"tutor",discipline:"Italien",name:"Sofia Bianchi"};
function lesson(days,time,teacher_id,student_id){
  const date=new Date(Date.now()+days*86400000).toISOString().slice(0,10);
  return {id:"qa-"+days,teacher_id,student_id,status:"confirmed",date,time,slot_date:date,time_slot:time,duration_minutes:60,teaching_mode:"online",price:50,created_at:new Date().toISOString()};
}
const rows={
  bookings:[lesson(1,"14:00-15:00",instructor.id,user.id),lesson(3,"10:00-11:00",teacher.id,"pupil")],
  teachers:role==="teacher"?[teacher,instructor]:[instructor],
  profiles:[profile,{id:"pupil",name:"Camille Roy"}],
};
const db={
  auth:{getSession:async()=>({data:{session:{user,access_token:"test-only"}}}),getUser:async()=>({data:{user}})},
  from(table){
    let data=rows[table]||[];
    const query={
      select:()=>query,order:()=>query,limit:()=>query,neq:()=>query,gt:()=>query,gte:()=>query,lt:()=>query,lte:()=>query,is:()=>query,or:()=>query,
      eq(k,v){data=data.filter(row=>row[k]===v);return query;},
      in(k,vs){data=data.filter(row=>vs.includes(row[k]));return query;},
      maybeSingle:async()=>({data:data[0]||null}),single:async()=>({data:data[0]||null}),
      then:(resolve,reject)=>Promise.resolve({data,error:null}).then(resolve,reject)
    };
    return query;
  },
  channel(){return {on(){return this},subscribe(){return this}}},removeChannel(){},
};
export const getSupabaseClient=()=>db;
export const useAuth=()=>({user,profile,profileHydrated:true,loading:false});
export const usePathname=()=>location.pathname;
export const useSearchParams=()=>new URLSearchParams(location.search);
const router={replace:url=>location.replace(url),push:url=>location.assign(url),prefetch:()=>{}};
export const useRouter=()=>router;
export const locale=sessionStorage.getItem("locale")||"fr";
const language={locale,setLocale:next=>{sessionStorage.setItem("locale",next);location.reload();},t:key=>translate(key,locale),currency:"CAD",formatPrice:n=>n+" CAD"};
export const useLocale=()=>language;
export const fetchUnreadMessageCount=async()=>0;
export const NotificationCenter=()=>null;
export const CreditsWidget=()=>null;
export const logout=()=>{};
export default function Element({src,href,children,...props}){
  for(const attr of ["priority","fill","prefetch","unoptimized"])delete props[attr];
  return src?React.createElement("img",{src,...props}):<a href={href} {...props}>{children}</a>;
}
