// One account can learn and teach, but never buy its own lessons.
// Runs the real handlers with a closed database double and a fake Stripe.
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import ts from "typescript";

const load=createRequire(import.meta.url);
load("tsx/cjs");
const {teacherLearningPage,workspaceRedirect}=load("../../lib/auth/workspaces.ts");
const owner="owner-user", learner="another-user";

function run(file, rows, stubs) {
  const {outputText}=ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});
  const paid=[], writes=[];
  const admin={from(table){
    assert.ok(table in rows,"unexpected table "+table);
    const found=rows[table]; let columns="*";
    const query={
      select(list){columns=list;return query;},eq:()=>query,in:()=>query,
      insert(row){writes.push({table,row});return query;},update(row){writes.push({table,row});return query;},
      // Only the requested columns come back, as from the real database.
      maybeSingle:async()=>{
        const row=Array.isArray(found)?found[0]:found;
        if(!row||columns==="*")return {data:row??null,error:null};
        const names=columns.split(",").map(name=>name.trim());
        return {data:Object.fromEntries(names.filter(name=>name in row).map(name=>[name,row[name]])),error:null};
      },
      then:(resolve,reject)=>Promise.resolve({data:[].concat(found??[]),error:null}).then(resolve,reject),
    };
    return query;
  }};
  const stripe={checkout:{sessions:{
    create:async input=>{paid.push(input);return {id:"cs_test",url:"https://pay.example.invalid"};},
    retrieve:async()=>{paid.push("reused");return {id:"cs_test",status:"open",url:"https://pay.example.invalid"};},
  }}};
  const shared={"@/lib/stripe":{stripe},"@/lib/supabaseAdmin":{getSupabaseAdmin:()=>admin},...stubs(admin)};
  const exports={};
  new Function("require","exports","process","console",outputText)(name=>shared[name]??load(
    name.startsWith("@/")?"../../"+name.slice(2):name.startsWith(".")?path.resolve(path.dirname(file),name):name),
  exports,{env:{NEXT_PUBLIC_SUPABASE_URL:"https://db.invalid",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test",
    SUPABASE_SERVICE_ROLE_KEY:"test",STRIPE_SECRET_KEY:"test-only"}},{...console,error(){}});
  return {exports,paid,writes};
}
const ready={stripe_account_id:"acct_test",stripe_connect_onboarding_complete:true,stripe_connect_charges_enabled:true,
  stripe_connect_payouts_enabled:true,stripe_connect_requirements_due:[],stripe_connect_disabled_reason:null};

test("group lesson: the teacher cannot join their own, another account can",async()=>{
  for(const [userId,status] of [[owner,400],[learner,200]]){
    const state=run("app/api/group-sessions/checkout/route.ts",{
      group_sessions:{id:"g1",teacher_id:"listing",status:"open",current_participants:1,max_participants:4,price_per_person:20,title:"Test"},
      group_registrations:null,teachers:{...ready,user_id:owner},
    },()=>({
      "@/lib/groupSessionsLaunch":{isGroupSessionsCheckoutEnabled:()=>true},
      "@supabase/supabase-js":{createClient:()=>({auth:{getUser:async()=>({data:{user:{id:userId}}})}})},
    }));
    const response=await state.exports.POST(new Request("https://example.invalid",{method:"POST",
      headers:{authorization:"Bearer test"},body:JSON.stringify({group_session_id:"g1"})}));
    assert.equal(response.status,status);
    assert.equal(state.paid.length,status===200?1:0);
    if(status===400)assert.equal((await response.json()).code,"own_session");
  }
});

test("package: the teacher cannot start their own, another account passes this check",async()=>{
  const offer={id:"offer",teacher_id:"listing",title:"Test",offer_type:"package",status:"published",published_at:"2026-12-01",
    price_cents:20000,currency:"cad",duration_minutes:60,session_count:4};
  const attempt=(studentId,teacher)=>{
    const state=run("lib/offers/createPlannedPackageSessionDraft.ts",{teacher_offers:offer,teachers:teacher},admin=>({
      "@supabase/supabase-js":{createClient:()=>admin},
      "./plannedPackages":{isPlannedPackageOfferType:()=>true},
      "./plannedPackageSessionDrafts":{...load("../../lib/offers/plannedPackageSessionDrafts.ts"),canUsePlannedPackageSessionDrafts:()=>true},
    }));
    return state.exports.createPlannedPackageSessionDraft({studentId,teacherOfferId:"offer",startsAt:[]})
      .then(result=>{assert.deepEqual(state.writes,[]);return result;});
  };
  assert.deepEqual(await attempt(owner,{user_id:owner}),{ok:false,status:400,error:"offer_not_available_for_package_draft"});
  assert.equal((await attempt(learner,{user_id:owner})).error,"invalid_session_count");
  assert.equal((await attempt(learner,null)).status,500);
});

test("package payment: an older order for your own package never reaches Stripe",async()=>{
  for(const [studentId,session] of [[owner,null],[owner,"cs_old"],[learner,null]]){
    const state=run("lib/offers/createPlannedPackageStripeCheckoutSession.ts",{
      planned_package_pending_orders:{id:"order",student_id:studentId,teacher_id:"listing",teacher_offer_id:"offer",draft_id:"draft",
        status:"pending_payment",session_count:1,duration_minutes:60,price_cents_snapshot:20000,currency_snapshot:"CAD",title_snapshot:"Test",
        hold_expires_at:new Date(Date.now()+600000).toISOString(),updated_at:"2026-12-29",stripe_checkout_session_id:session},
      planned_package_session_holds:[{id:"hold",status:"active",expires_at:new Date(Date.now()+600000).toISOString()}],
      teachers:{...ready,id:"listing",user_id:owner},
    },admin=>({
      "@supabase/supabase-js":{createClient:()=>admin},
      "./plannedPackageStripeCheckout":{...load("../../lib/offers/plannedPackageStripeCheckout.ts"),canUsePlannedPackageStripeCheckout:()=>true,
        canCreatePlannedPackageCheckoutInCurrentEnvironment:()=>true,getPlannedPackageCheckoutEnvironmentBlockers:()=>[]},
      "./plannedPackageHoldQueries":{expireStalePlannedPackageHolds:async()=>{}},
      "./plannedPackagePublicTerms":{loadTeacherPackageTerms:async()=>({}),teacherPackageTermsGateInput:()=>({}),
        learnerPackageTermsFromOrder:()=>({learnerTermsAccepted:true})},
      "./runPlannedPackageCheckoutPreflight":{runPlannedPackageCheckoutPreflight:async()=>({ok:true,result:{sessions:[{valid:true}]}})},
    }));
    const result=await state.exports.createPlannedPackageStripeCheckoutSession({studentId,orderId:"order"});
    if(studentId===owner){
      assert.deepEqual(result,{ok:false,status:400,error:"own_package"});
      assert.deepEqual(state.paid,[]);
    }else{
      assert.equal(result.ok,true); assert.equal(state.paid.length,1);
    }
  }
});

test("after paying, everyone returns to their own lessons",()=>{
  for(const page of ["/booking/success","/packages/planned/success"])assert.equal(teacherLearningPage(page),true);
  assert.equal(workspaceRedirect({role:"student"},"/learn"),"/dashboard");
  assert.equal(workspaceRedirect({role:"teacher"},"/learn"),null);
  for(const file of ["app/(app)/booking/success/page.tsx","app/(app)/packages/planned/success/page.tsx"]){
    const source=readFileSync(file,"utf8");
    assert.match(source,/"\/learn"/); assert.doesNotMatch(source,/"\/(dashboard|student\/bookings)"/);
  }
});

test("both views are private: signed-out visitors go to login and search engines stay out",()=>{
  const {NextRequest}=load("next/server");
  const {proxy}=load("../../proxy.ts");
  const {isPrivateSeoRoute}=load("../../lib/seo/urls.ts");
  const {ROBOTS_DISALLOW_PATHS}=load("../../lib/seo/config.ts");
  for(const page of ["/learn","/teach"]){
    const response=proxy(new NextRequest("http://localhost"+page));
    assert.equal(response.status,307);
    const target=new URL(response.headers.get("location"));
    assert.match(target.pathname,/^\/(login|connexion)/);
    assert.match(target.search,new RegExp(encodeURIComponent(page)));
    assert.equal(isPrivateSeoRoute(page),true);
    assert.ok(ROBOTS_DISALLOW_PATHS.includes(page));
  }
  assert.equal(proxy(new NextRequest("http://localhost/teacher/profile/example")).headers.get("location"),null);
});
