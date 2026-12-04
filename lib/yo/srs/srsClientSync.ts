/**
 * Browser-side write-through sync for server SRS state (spec §1.5, §2.7
 * step 2). Mirrors lib/yopratiqo/fetchAuthenticatedProgressSnapshots.ts:
 * the Supabase session token travels in `Authorization: Bearer`, and every
 * failure is swallowed — localStorage remains the offline cache and the
 * learner's flow NEVER blocks on the network. Signed-out learners simply
 * stay local-only, exactly as before this step.
 */

import { getSupabaseClient } from "@/lib/supabase";
import type { DailyAnswer, DailySummary } from "@/lib/yo/daily/contract";
import { createSrsOutbox, SRS_OUTBOX_EVENT } from "./outbox";

async function learningSession() {
  if (process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED !== "true") return null;
  try {
    const supabase = getSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token && session.user?.id ? { token: session.access_token, owner: session.user.id } : null;
  } catch {
    return null;
  }
}

async function accessToken() {
  return (await learningSession())?.token ?? null;
}

const outbox = createSrsOutbox({
  storage:()=>typeof window==="undefined"?null:window.localStorage,
  session:learningSession,
  uuid:()=>crypto.randomUUID(),
  clock:Date.now,
  changed:()=>{if(typeof window!=="undefined")window.dispatchEvent(new Event(SRS_OUTBOX_EVENT))},
  async send(session,attempt){
    const response=await fetch("/api/yo/srs/record",{
      method:"POST",cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(12_000),
      headers:{Authorization:`Bearer ${session.token}`,"Content-Type":"application/json"},
      body:JSON.stringify({attemptId:attempt.attemptId,itemId:attempt.itemId,language:"it",correct:attempt.correct,assisted:attempt.assisted,scheduledReview:attempt.scheduledReview}),
    });
    if(!response.ok)return false;
    const value=await response.json();
    return value?.duplicate===true||Boolean(value?.record)||(attempt.scheduledReview===true&&value?.superseded===true);
  },
});
export const readSrsPending=(owner:string)=>outbox.pending(owner);
export const flushSrsPending=(owner:string)=>process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED==="true"?outbox.flush(owner):Promise.resolve(false);

/** An owner captured at the actual learner action is mandatory; never
 * attach an old browser answer to whichever account signs in later. */
export async function syncSrsActivityRecord(itemId:string,correct:boolean,assisted:boolean,owner?:string):Promise<boolean>{
  if(!owner||process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED!=="true")return false;
  return outbox.enqueue(owner,itemId,correct,assisted).catch(()=>false);
}

/**
 * One-time import of the raw localStorage progress (the server enforces
 * one-time-ness via yo_srs_import_state; a 409 simply means "done").
 * Returns the server's counts, or null when signed out / failed.
 */
export async function importLocalSrsProgress(
  rawLocal: string,
): Promise<{ imported: number; dropped: number } | null> {
  try {
    const token = await accessToken();
    if (!token) return null;
    const res = await fetch("/api/yo/srs/import", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ progress: rawLocal }),
    });
    if (res.status === 409) return { imported: 0, dropped: 0 };
    if (!res.ok) return null;
    const body = (await res.json().catch(() => ({}))) as {
      imported?: number;
      dropped?: number;
    };
    return {
      imported: typeof body.imported === "number" ? body.imported : 0,
      dropped: typeof body.dropped === "number" ? body.dropped : 0,
    };
  } catch {
    return null;
  }
}


export function onItalianTodayAccountChange(refresh: () => void) {
  if (process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED !== "true") return () => {};
  try {
    const { data: { subscription } } = getSupabaseClient().auth.onAuthStateChange(() => refresh());
    return () => subscription.unsubscribe();
  } catch { return () => {}; }
}

async function dailyRequest<T>(url: string, signal: AbortSignal, body?: unknown, method = "GET", expectedOwner?: string) {
  try {
    const session = await learningSession();
    if (!session || signal.aborted || (expectedOwner && session.owner !== expectedOwner)) return { value: null, status: 0 };
    const response = await fetch(url, {
      method, headers: { Authorization: `Bearer ${session.token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store", signal,
    });
    return { value: response.ok ? await response.json() as T : null, status: response.status, owner: session.owner };
  } catch { return { value: null, status: 0 }; }
}

export async function fetchItalianToday(signal: AbortSignal) {
  const result = await dailyRequest<DailySummary>("/api/yo/today", signal);
  return result.value && result.owner ? { summary: result.value, owner: result.owner } : null;
}

export function answerItalianDaily(body: { day: string; kind: "mission" | "trivia"; itemId: string; choice: number }, signal: AbortSignal, owner: string) {
  return dailyRequest<DailyAnswer>("/api/yo/daily/complete", signal, body, "POST", owner);
}

export function saveItalianDailyGoal(goal: number | null, signal: AbortSignal, owner: string) {
  return dailyRequest<{ goal: number | null }>("/api/yo/daily/goal", signal, { goal }, "PUT", owner);
}

export type DueItem = {itemId:string; dueAt:number; streak:number; revision:string};
export type AccountDue={due:DueItem[];totalDue:number};

export async function submitAccountReview(owner:string, item:DueItem, result:{correct:boolean;assisted:boolean}) {
  const sent = await outbox.enqueue(owner,item.itemId,result.correct,result.assisted,item.revision).catch(()=>false);
  if (sent) return "confirmed";
  return outbox.pending(owner).items.some(a=>a.attemptId===item.revision) ? "pending" : "unavailable";
}
export async function fetchAccountDue(owner:string,signal:AbortSignal):Promise<AccountDue|null>{
  const result=await dailyRequest<AccountDue>("/api/yo/srs/due?language=it&limit=20",signal,undefined,"GET",owner);
  const v=result.value;
  if(!v||result.owner!==owner||!Array.isArray(v.due)||!Number.isSafeInteger(v.totalDue)||v.totalDue<v.due.length||
    !v.due.every(x=>x&&typeof x.itemId==="string"&&typeof x.revision==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.revision)&&Number.isSafeInteger(x.dueAt)&&x.dueAt>=0&&Number.isInteger(x.streak)&&x.streak>=0&&x.streak<=4))return null;
  return v;
}
