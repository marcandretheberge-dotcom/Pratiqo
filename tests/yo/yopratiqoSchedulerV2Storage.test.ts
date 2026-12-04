import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {persistVerifiedV2Event,type V2Storage,type V2Status,type VerifiedV2Event} from "../../lib/yo/srs/schedulerV2Persistence";
import {SRS_DAY_MS as DAY} from "../../lib/yo/srs/intervals";
async function main(){
 const db=new PGlite();
 try{
 await db.exec("CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;");
 await db.exec(await readFile("docs/yo/scheduler-v2-storage-candidate.sql","utf8"));
 const a=randomUUID(),b=randomUUID();await db.query("INSERT INTO auth.users VALUES($1),($2)",[a,b]);
 const perms=await db.query<{allowed:boolean}>("SELECT has_table_privilege('authenticated','public.yo_srs_v2_items','SELECT') OR has_table_privilege('anon','public.yo_srs_v2_receipts','INSERT') OR has_function_privilege('authenticated','public.yo_srs_v2_commit(uuid,uuid,text,text,uuid,jsonb,jsonb,text[])','EXECUTE') AS allowed");
 assert.equal(perms.rows[0].allowed,false);
 await db.exec("SET ROLE service_role");
 const store:V2Storage={
 async load(owner,lang,item){const r=await db.query<{revision:string;stage:number;attempts:number;last_event_at:number|string;due_at:number|string|null;completed:boolean;independent:boolean;mastered_ever:boolean;anchored_ever:boolean}>("SELECT * FROM public.yo_srs_v2_items WHERE user_id=$1 AND language=$2 AND item_id=$3",[owner,lang,item]);const row=r.rows[0];return row?{revision:row.revision,record:{version:2,stage:row.stage,attempts:row.attempts,lastEventAt:Number(row.last_event_at),dueAt:row.due_at===null?null:Number(row.due_at),completed:row.completed,independent:row.independent,masteredEver:row.mastered_ever,anchoredEver:row.anchored_ever}}:null},
 async commit(owner,e,revision,r,m){const result=await db.query<{status:V2Status}>("SELECT public.yo_srs_v2_commit($1,$2,$3,$4,$5,$6,$7,$8) AS status",[owner,e.eventId,e.language,e.itemId,revision,JSON.stringify(e),r?JSON.stringify(r):null,[...m]]);return result.rows[0].status}
 };
 const at=20_000*DAY;
 const event=(day:number):VerifiedV2Event=>({eventId:randomUUID(),language:"it",itemId:"objective-1",kind:"attempt",at:at+day*DAY,correct:true,assisted:false,production:true,firstAttempt:true});
 const first=event(0);assert.equal(await persistVerifiedV2Event(store,a,first),"recorded");
 assert.equal(await persistVerifiedV2Event(store,a,first),"duplicate");
 assert.equal(await persistVerifiedV2Event(store,a,{...first,itemId:"different"}),"receipt_conflict");
 assert.equal(await store.load(b,"it","objective-1"),null);
 for(const day of [1,4,11,25,55,115,205])assert.equal(await persistVerifiedV2Event(store,a,event(day)),"recorded");
 assert.equal((await store.load(a,"it","objective-1"))?.record.stage,8);
 assert.equal((await store.load(a,"it","objective-1"))?.record.dueAt,null);
 const count=async()=>Number((await db.query<{n:number}>("SELECT count(*) AS n FROM public.yo_srs_v2_milestones WHERE user_id=$1",[a])).rows[0].n);
 assert.equal(await count(),2);
 const failure=event(206);if(failure.kind!=="attempt")throw Error("fixture");failure.correct=false;
 assert.equal(await persistVerifiedV2Event(store,a,failure),"recorded");
 assert.equal(await persistVerifiedV2Event(store,a,event(296)),"recorded");assert.equal(await count(),2);
 assert.equal(await persistVerifiedV2Event(store,a,event(100)),"ignored");
 await db.exec("RESET ROLE;ALTER TABLE public.yo_srs_v2_receipts ADD CONSTRAINT injected_failure CHECK(item_id<>'rollback');SET ROLE service_role");
 const bad={...event(0),itemId:"rollback"};await assert.rejects(persistVerifiedV2Event(store,a,bad));assert.equal(await store.load(a,"it","rollback"),null);
 await db.exec("RESET ROLE;ALTER TABLE public.yo_srs_v2_receipts DROP CONSTRAINT injected_failure;SET ROLE service_role");
 assert.equal(await persistVerifiedV2Event(store,a,bad),"recorded");
 await db.exec("RESET ROLE");await db.query("DELETE FROM auth.users WHERE id=$1",[a]);
 assert.equal(await store.load(a,"it","objective-1"),null);assert.equal(await count(),0);
 console.log("Scheduler v2 storage candidate: account isolation, atomic receipts, replay, milestone uniqueness, rollback and cascade passed");
 }finally{await db.close()}
}
void main().catch(e=>{console.error(e);process.exitCode=1});
