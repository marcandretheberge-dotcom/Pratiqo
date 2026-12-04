import {recordV2Attempt, recordV2Exposure, validSchedulerTime, type SchedulerV2Attempt, type SchedulerV2Record} from "./schedulerV2";
import {learningLanguageId} from "../config/languages";
export type VerifiedV2Event = {eventId:string;language:string;itemId:string} & ({kind:"attempt"} & SchedulerV2Attempt | {kind:"exposure";at:number});
export type V2Row={revision:string;record:SchedulerV2Record};
export type V2Status="recorded"|"duplicate"|"receipt_conflict"|"conflict"|"stale"|"ignored";
export interface V2Storage {
 load(owner:string,language:string,itemId:string):Promise<V2Row|null>;
 commit(owner:string,event:VerifiedV2Event,revision:string|null,record:SchedulerV2Record|null,milestones:readonly ("mastery"|"anchored")[]):Promise<V2Status>;
}
/** Internal candidate boundary, not a route or a body parser.
 * Caller must authenticate the active owner and resolve the item against the
 * authored catalog, grade evidence on the server and establish event timing.
 * NEVER pass v1 outbox outcomes or client-asserted correctness into this function.
 */
export async function persistVerifiedV2Event(store:V2Storage,owner:string,event:VerifiedV2Event):Promise<V2Status>{
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!uuid.test(owner)||!uuid.test(event.eventId)||learningLanguageId(event.language)!==event.language||
   !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/.test(event.itemId)||!validSchedulerTime(event.at)||
   (event.kind!=="attempt" && event.kind!=="exposure"))throw Error("invalid_event_identity");
 const verified:VerifiedV2Event=event.kind==="attempt"?{eventId:event.eventId,language:event.language,itemId:event.itemId,kind:"attempt",at:event.at,correct:event.correct,assisted:event.assisted,production:event.production,firstAttempt:event.firstAttempt,doubleFailure:event.doubleFailure??false}:{eventId:event.eventId,language:event.language,itemId:event.itemId,kind:"exposure",at:event.at};
 for(let retry=0;retry<5;retry++){
   const prior=await store.load(owner,verified.language,verified.itemId);
   const result=verified.kind==="attempt"?recordV2Attempt(prior?.record??null,verified):null;
   const next=result?.applied?result.record:verified.kind==="exposure"&&prior&&verified.at>prior.record.lastEventAt?recordV2Exposure(prior.record,verified.at):null;
   const status=await store.commit(owner,verified,prior?.revision??null,next,result?.milestones??[]);
   if(status!=="conflict")return status;
 }
 return "conflict";
}
