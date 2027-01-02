import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

const load=createRequire(import.meta.url);
load("tsx/cjs");
const {STUDENT_ONBOARDING_CONSENT_VERSION:version}=load("../../lib/auth/studentOnboardingConsent.ts");
const user={id:"test-learner"};
const learner={role:"student",id:user.id,companion_chosen:true,student_onboarding_consent_version:version,
  student_onboarding_consent_completed_at:"2026-12-02",dashboard:{existing:true},country_code:"CA"};
const registration={name:"Alex",addTeaching:true,independentStatusAccepted:true,taxResponsibilityAccepted:true,
  profileAccuracyAccepted:true,privateProfileAccepted:true,tax_status_acknowledged:true,
  no_exclusivity_acknowledged:true,no_income_guarantee_acknowledged:true};
const learn={product:"learn",actorType:"self_14_plus",acceptedTerms:true,acceptedPrivacy:true,
  acceptedLearningData:true,acknowledgedMinorLessons:true,companionType:"forest",locale:"fr"};

// Test the actual route handlers with a closed database double. No unlisted
// table (in particular bookings, payments or Café profiles) can be touched.
function route(which, opts={}) {
  const profile={...learner,...opts.profile};
  const writes=[];
  const auth={auth:{getUser:async()=>({data:{user:opts.guest?null:user}})}};
  const admin={from(table){
    if(table==="teachers"){
      const filters={};
      return {
        eq(key,value){filters[key]=value;return this;},
        select(){return this;},
        maybeSingle(){
          assert.deepEqual(filters,{user_id:user.id,id:user.id});
          return {data:opts.existing};
        },
      };
    }
    if(table==="student_onboarding_consents")return {upsert:async data=>{
      writes.push({table,data});
      return {error:opts.failReceipt?{code:"unavailable"}:null};
    }};
    assert.equal(table,"profiles");
    let update;
    const filter={};
    const query={
      eq(key,value){filter[key]=value;return query;},
      update(data){update=data;return query;},
      select(){
        if(!update)return query;
        assert.equal(filter.id,user.id);
        assert.equal(filter.role,which==="teach"?"student":"teacher");
        if(which==="teach"){
          assert.equal(filter.student_onboarding_consent_version,version);
          assert.equal(filter.student_onboarding_consent_completed_at,learner.student_onboarding_consent_completed_at);
          assert.equal(filter.companion_chosen,true);
        }
        if(opts.race)return {data:[]};
        writes.push({table,data:update});
        Object.assign(profile,update);
        return which==="teach"?{data:[{id:user.id}]}:query;
      },
      maybeSingle(){assert.equal(filter.id,user.id);return {data:profile};},
    };
    return query;
  }};
  let drafts=0;
  const dependencies={
    "@supabase/supabase-js":{createClient:()=>auth},
    "@/lib/auth/supabaseRouteClient":{getSupabaseForRequest:async()=>auth},
    "@/lib/supabaseAdmin":{getSupabaseAdmin:()=>admin},
    "@/lib/auth/profileEnsure":{},
    "@/lib/rateLimit":{rateLimitByIp:async()=>({}),rateLimitGuardResponse:()=>null},
    "@/lib/teachers/ensureTeacherProfileRow":{
      DRAFT_TEACHER_ROW_INSERT:load("../../lib/teachers/ensureTeacherProfileRow.ts").DRAFT_TEACHER_ROW_INSERT,
      ensureTeacherProfileRow:async(_,id)=>{
      assert.equal(id,user.id);drafts++;
      return opts.failDraft?{error:"test failure"}:{result:{teacherId:id,created:!opts.existing}};
    }},
  };
  const file=which==="teach"?"app/api/teacher/onboarding/complete/route.ts":"app/api/student/onboarding-consent/route.ts";
  const {outputText}=ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
  const exports={};
  new Function("require","exports","process",outputText)(
    name=>dependencies[name]??load(name.replace(/^@\//,"../../")),exports,
    {env:{NEXT_PUBLIC_SUPABASE_URL:"https://example.invalid",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test"}});
  return {profile,writes,drafts:()=>drafts,submit:body=>exports.POST(new Request("https://example.invalid/",{
    method:"POST",headers:{authorization:"Bearer test"},body:JSON.stringify(body),
  }))};
}

test("anonymous, admin, stale consent and unconfirmed learners cannot add teaching",async()=>{
  for(const options of [{guest:true},{profile:{role:"admin"}},{profile:{student_onboarding_consent_version:"old"}},{}]){
    const state=route("teach",options);
    const res=await state.submit(Object.keys(options).length?registration:{...registration,addTeaching:false});
    assert.ok([401,403].includes(res.status));
    assert.equal(state.drafts(),0);
    assert.deepEqual(state.writes,[]);
  }
});

test("failed setup and conflicting role updates never activate teaching",async()=>{
  for(const options of [{failDraft:true},{race:true}]){
    const state=route("teach",options);
    assert.equal((await state.submit(registration)).ok,false);
    assert.deepEqual(state.profile,learner);
  }
});

test("only an unfinished private teacher draft can be resumed by a learner",async()=>{
  const draft={...load("../../lib/teachers/ensureTeacherProfileRow.ts").DRAFT_TEACHER_ROW_INSERT,id:user.id};
  for(const attributes of [{is_public:true},{is_verified:true},{discipline:"Italian"},{id:"unrelated"}]){
    const state=route("teach",{existing:{...draft,...attributes}});
    assert.equal((await state.submit(registration)).status,409);
    assert.deepEqual(state.writes,[]);
  }
  const retry=route("teach",{existing:draft});
  assert.equal((await retry.submit(registration)).status,200);
});

test("one explicit registration retains learner records, repeat denied and no listing edits",async()=>{
  const state=route("teach");
  const res=await state.submit({...registration,discipline:"attempt",is_public:true});
  assert.equal(res.status,200);
  assert.equal(state.profile.role,"teacher");
  assert.equal(state.profile.dashboard.existing,true);
  assert.equal(state.profile.student_onboarding_consent_version,version);
  assert.equal(state.profile.companion_chosen,true);
  assert.equal((await state.submit(registration)).status,403);
  assert.equal(state.writes.length,1);
});

test("learn only writes its own consent and companion fields, not the teacher dashboard",async()=>{
  const state=route("learn",{profile:{role:"teacher"}});
  assert.equal((await state.submit({...learn,acknowledgedMinorLessons:false})).status,400);
  assert.equal((await state.submit({...learn,product:undefined})).status,403);
  assert.equal(state.writes.length,0);
  for(let i=0;i<2;i++)assert.equal((await state.submit(learn)).status,200);
  assert.equal(state.writes[0].data.id,state.writes[2].data.id);
  assert.equal(state.writes[0].data.user_id,user.id);
  assert.deepEqual(Object.keys(state.writes[1].data).sort(),["companion_chosen","companion_type",
    "student_onboarding_consent_completed_at","student_onboarding_consent_version"]);
  assert.equal(state.profile.role,"teacher");
  const failed=route("learn",{profile:{role:"teacher"},failReceipt:true});
  assert.equal((await failed.submit(learn)).ok,false);
  assert.equal(failed.writes.length,1);
  for(const role of ["student","admin"]){
    const denied=route("learn",{profile:{role}});
    assert.equal((await denied.submit(learn)).status,403);
    assert.equal(denied.writes.length,0);
  }
});

test("teacher cannot book their own listing even when the listing ID differs",async()=>{
  const {validateBookingSubmission}=load("../../lib/bookings/validateBookingSubmission.ts");
  const actor="a4e9e31c-6b4f-4393-9707-e59bee2a0ceb";
  const listing="488c6a18-bc42-4351-9004-1dfd938029ad";
  const query={select:()=>query,eq:()=>query,maybeSingle:()=>({data:{id:listing,user_id:actor}})};
  const result=await validateBookingSubmission({from:()=>query},actor,{teacherId:listing});
  assert.deepEqual(result,{ok:false,error:"invalid_teacher",status:400});
});
