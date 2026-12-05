/** Account-scoped pilot delivery. Never persist credentials or free-text answers.
 * Old v1 outcomes are NOT evidence of delayed recall for Scheduler v2. */
export type SrsSession = {owner:string; token:string};
export type QueuedAttempt = {version:1; attemptId:string; itemId:string; correct:boolean; assisted:boolean; queuedAt:number; scheduledReview?: true};
type Disk=Pick<Storage,"length"|"key"|"getItem"|"setItem"|"removeItem">;
type Dependencies={storage:()=>Disk|null;session:()=>Promise<SrsSession|null>;send:(session:SrsSession,attempt:QueuedAttempt)=>Promise<boolean>;uuid:()=>string;clock:()=>number;changed:()=>void};
export const SRS_OUTBOX_EVENT="yo:srs-outbox";
const prefix="yo.srs.pending.v1.";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const item=/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/;
const key=(owner:string,id:string)=>prefix+owner+"."+id;
export function createSrsOutbox(deps:Dependencies){
  const flights=new Map<string,Promise<boolean>>();
  const memory=new Map<string,QueuedAttempt>();
  function disk(){try{return deps.storage()}catch{return null}}
  function pending(owner:string){
    const entries=new Map<string,QueuedAttempt>(),store=disk();
    let persistent=!!store;
    if(store)try{
      for(let i=0;i<store.length;i++){
        const k=store.key(i);
        if(!k?.startsWith(prefix+owner+"."))continue;
        try{
          const raw=store.getItem(k);if(!raw||raw.length>600)continue;
          const a=JSON.parse(raw) as QueuedAttempt;
          if(a.version===1&&uuid.test(a.attemptId)&&key(owner,a.attemptId)===k&&item.test(a.itemId)&&
             typeof a.correct==="boolean"&&typeof a.assisted==="boolean"&&Number.isSafeInteger(a.queuedAt)&&a.queuedAt>=0&&
             (a.scheduledReview===undefined||a.scheduledReview===true))
            entries.set(k,{version:1,attemptId:a.attemptId,itemId:a.itemId,correct:a.correct,assisted:a.assisted,queuedAt:a.queuedAt,...(a.scheduledReview?{scheduledReview:true as const}:{})});
        }catch{/* invalid local record never leaves device */}
      }
    }catch{persistent=false}
    for(const [k,a] of memory)if(k.startsWith(prefix+owner+".")){
      if(!entries.has(k)){entries.set(k,a);persistent=false;}
    }
    return {items:[...entries.values()].sort((a,b)=>a.queuedAt-b.queuedAt||a.attemptId.localeCompare(b.attemptId)),persistent};
  }
  async function enqueue(owner:string,itemId:string,correct:boolean,assisted:boolean,reviewRevision?:string){
    if(!uuid.test(owner)||!item.test(itemId)||itemId==="constructor"||itemId==="prototype"||
       typeof correct!=="boolean"||typeof assisted!=="boolean")return false;
    const account=await deps.session().catch(()=>null);
    if(account?.owner!==owner)return false;
    const queued=pending(owner).items;
    if(reviewRevision && queued.some(a=>a.attemptId===reviewRevision))return flush(owner);
    if(queued.length>=500)return false;
    const attempt:QueuedAttempt={version:1,attemptId:reviewRevision??deps.uuid(),itemId,correct,assisted,queuedAt:deps.clock(),...(reviewRevision?{scheduledReview:true as const}:{})};
    if(!uuid.test(attempt.attemptId))return false;
    const k=key(owner,attempt.attemptId);
    try{const store=disk();if(!store)throw Error("storage");store.setItem(k,JSON.stringify(attempt))}
    catch{memory.set(k,attempt)}
    deps.changed();
    return flush(owner);
  }
  function flush(owner:string):Promise<boolean>{
    if(!uuid.test(owner))return Promise.resolve(false);
    const existing=flights.get(owner);if(existing)return existing;
    const delivery=(async()=>{
      // Read again after every acknowledged receipt: new local attempts can
      // arrive during a network request, and another tab can drain the queue.
      for(let n=0;n<500;n++){
        const next=pending(owner).items[0];if(!next)return true;
        const account=await deps.session().catch(()=>null);
        if(account?.owner!==owner)return false;
        if(!await deps.send(account,next).catch(()=>false))return false;
        const k=key(owner,next.attemptId);
        try{disk()?.removeItem(k)}catch{return false}
        memory.delete(k);deps.changed();
      }
      return pending(owner).items.length===0;
    })().finally(()=>flights.delete(owner));
    flights.set(owner,delivery);return delivery;
  }
  return {pending,enqueue,flush};
}
