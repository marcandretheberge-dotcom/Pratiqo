import assert from "node:assert/strict";
import {createSrsOutbox,type SrsSession} from "../../lib/yo/srs/outbox";
const a="00000000-0000-4000-8000-000000000001",b="00000000-0000-4000-8000-000000000002";
let owner=a,online=false,n=0;
const map=new Map<string,string>();
const disk={get length(){return map.size},key:(i:number)=>[...map.keys()][i]??null,getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)},removeItem:(k:string)=>{map.delete(k)}};
const sent:{owner:string;id:string}[]=[];
const deps={storage:()=>disk,session:async():Promise<SrsSession>=>({owner,token:"token-"+owner}),uuid:()=>`00000000-0000-4000-8000-${String(++n).padStart(12,"0")}`,clock:()=>n,changed:()=>{},send:async(s:SrsSession,event:{attemptId:string})=>{sent.push({owner:s.owner,id:event.attemptId});return online}};
async function main(){
 let q=createSrsOutbox(deps);
 assert.equal(await q.enqueue(a,"first",true,false),false);
 assert.equal(q.pending(a).items.length,1);
 const id=q.pending(a).items[0].attemptId;
 assert.ok(![...map.values()].join("").includes("token-"));
 owner=b;online=true;
 q=createSrsOutbox(deps);
 assert.equal(await q.flush(a),false);
 assert.equal(q.pending(b).items.length,0);
 assert.equal(await q.enqueue(a,"stale",true,false),false);
 assert.equal(await q.enqueue(b,"second",false,true),true);
 assert.equal(q.pending(a).items.length,1);
 owner=a;
 assert.equal(await q.flush(a),true);
 assert.equal(q.pending(a).items.length,0);
 assert.deepEqual(sent.filter(s=>s.id===id).map(s=>s.owner),[a,a]);
 assert.equal(sent.filter(s=>s.owner===b).length,1);
 const revision="10000000-0000-4000-8000-000000000011";
 online=false;
 await q.enqueue(a,"retained",false,false,revision);
 await q.enqueue(a,"retained",true,true,revision);
 q=createSrsOutbox(deps);
 assert.deepEqual(q.pending(a).items.map(({attemptId,correct,scheduledReview})=>({attemptId,correct,scheduledReview})),
   [{attemptId:revision,correct:false,scheduledReview:true}], "reload keeps the first response to the shown revision");
 online=true;
 assert.equal(await q.flush(a),true);
 console.log("SRS outbox: offline reload, stable receipts, account switch and retry passed");
}
void main().catch(e=>{console.error(e);process.exitCode=1});
