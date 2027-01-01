// Shared first stop only. The native wallet, notes, review scheduler and
// choices from later weeks always stay outside this exchange.
(() => {
  "use strict";
  const lengths={it:[9,11,11,8,8],uy:[11,10,10,7,11]};
  const int=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const requireValid=ok=>{ if(!ok)throw Error("invalid_progress"); };
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function indices(raw,max) {
    requireValid(Array.isArray(raw)&&raw.length<=max&&raw.every(n=>int(n,max-1)));
    return [...new Set(raw)].sort((a,b)=>a-b);
  }
  function clean(raw,destination) {
    if(raw===null)return null;
    requireValid(raw?.v===1&&Object.keys(raw).sort().join()==="days,dialogues,rounds,sets,stamp,v"&&
      Array.isArray(raw.days)&&raw.days.length===5&&int(raw.stamp,8e15)&&
      Array.isArray(raw.rounds)&&raw.rounds.length<=4);
    const days=raw.days.map((row,i)=>{
      const max=lengths[destination][i];
      requireValid(Array.isArray(row)&&row.length===2&&int(row[0],max)&&int(row[1],1)&&
        (!row[1]||row[0]===max)&&(!raw.stamp||row[1]));
      return [row[0],row[1]];
    });
    let due=1;
    const rounds=raw.rounds.map((row,i)=>{
      requireValid(Array.isArray(row)&&row.length===2&&int(row[0],8e15)&&Array.isArray(row[1]));
      const [at,answers]=row, size=i?2:6;
      requireValid(answers.every(n=>int(n,1))&&(at?at>=due&&answers.length===size:
        i===raw.rounds.length-1&&answers.length>0&&answers.length<size));
      due=at+(i===2?16:7)*86400000;
      return [at,[...answers]];
    });
    return {v:1,days,stamp:raw.stamp,sets:indices(raw.sets,100),dialogues:indices(raw.dialogues,16),rounds};
  }

  function snapshot(db,dest) {
    const days=lengths[dest].map((_,j)=>{
      const row=db.log["1-"+j];
      return row?[row.i,row.done?1:0]:[0,0];
    });
    const practice=db.practice;
    requireValid(!practice||practice.v===1);
    const rounds=(practice?.rounds??[]).map(row=>{
      requireValid(Array.isArray(row.answers)&&row.answers.every(a=>typeof a==="boolean"));
      return [row.at??0,row.answers.map(a=>a?1:0)];
    });
    return clean({v:1,days,stamp:db.seals[1]??0,sets:practice?.sets??[],
      dialogues:db.dialogues?.v===1?db.dialogues.done:[],rounds},dest);
  }
  const meaningful=s=>s.days.some(([i])=>i>0)||s.sets.length||s.dialogues.length||s.rounds.length;

  // Merge before practice and dialogue controllers capture their arrays. Keep
  // all existing local text and preferences, and never create a ticket.
  function apply(db,local,remote,native) {
    const log={...db.log},seals={...db.seals};
    remote.days.forEach(([step,done],j)=>{
      const k="1-"+j, old=log[k];
      requireValid(step>=local.days[j][0]&&done>=local.days[j][1]);
      if(!step || old?.done || (old?.i===step&&!done))return;
      const blank={notes:{},text:{},help:{},missed:[]};
      if(native&&window.yoWordPlay)Object.assign(blank,{wordEdition:1,wordRound:0});
      log[k]={...(old||blank),i:step,done:!!done};
    });
    requireValid(local.sets.every(n=>remote.sets.includes(n))&&
      local.dialogues.every(n=>remote.dialogues.includes(n))&&(!local.stamp||remote.stamp));
    if(remote.stamp)seals[1]=remote.stamp;
    const next={...db,log,seals};
    if(remote.sets.length||remote.rounds.length) {
      next.practice={...db.practice,v:1,sets:remote.sets,rounds:remote.rounds.map(([at,a])=>
        ({...(at?{at}:{}),answers:a.map(n=>n===1)}))};
    }
    if(remote.dialogues.length)next.dialogues={v:1,review:[],cursor:null,listen:false,
      ...db.dialogues,done:remote.dialogues};
    const data=JSON.stringify(next);
    requireValid(data.length<495000&&JSON.stringify(data).length<530000);
    Object.assign(db,next);
  }

  async function web(body) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5000);
    try {
      const response=await fetch("/api/yo/travel/progress",{method:"POST",credentials:"same-origin",
        cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},
        signal:controller.signal,keepalive:true,body:JSON.stringify(body)});
      if([401,403,409].includes(response.status))throw Error("wrong_account");
      if(response.status===428)throw Error("consent");
      if(!response.ok)throw Error("offline");
      return await response.json();
    } finally { clearTimeout(timer); }
  }

  async function open({account,native,city,data,db,save,currentSave}) {
    const dest=city==="bologne"?"it":city==="montevideo"?"uy":null;
    if(!dest||account?.destination!==dest||!/^[a-f0-9]{64}$/.test(account.scope)||
       (native&&typeof native.progress!=="function"))return null;
    const sessions=data.semester?.[0]??data.sessions;
    if(!Array.isArray(sessions)||sessions.length!==5||
        !sessions.every((day,i)=>day.length===lengths[dest][i]))return null;
    const scope=account.scope;
    const entitled=()=>!data.tickets ||
      (data.tickets[1]==="u01"&&window.yoJourney.validTicket(data,1)&&!!db.log["1-0"]);
    let timer,busy=false,again=false,paused=false,reopen=false,verified=false,baseline;
    let consent=account.initial?.consentRequired===true;
    const ready="Progression et défis synchronisés";
    const withheld="Progression locale. Confirme ton accord dans Mon YoPratiqo pour la synchroniser.";
    let label=consent?withheld:"Progression sur cet appareil";
    function show() {
      const status=document.querySelector("[data-progress-status]");
      const action=document.querySelector('[data-act="sync-progress"]');
      if(status)status.textContent=label;
      if(action)action.textContent=button();
    }
    function button() {
      return paused||reopen?"Rouvrir le voyage":"Synchroniser ma progression";
    }
    function check() {
      if(!currentSave())throw Error("stale");
      if(native?.reviewScope!==undefined&&native.reviewScope!==scope)throw Error("wrong_account");
      if(!entitled())throw Error("locked");
    }
    async function send(progress) {
      check();
      const reply=native?await native.progress(progress):await web({destination:dest,scope,progress});
      check();
      if(!reply)throw Error("offline");
      if(reply.scope!==scope||reply.destination!==dest)throw Error("wrong_account");
      if(reply.consentRequired===true)throw Error("consent");
      const remote=clean(reply.progress,dest);
      requireValid(progress===null||remote!==null);
      return remote;
    }
    function queue() {
      if(paused||consent||!entitled()||!currentSave())return;
      try { if(same(snapshot(db,dest),baseline))return; }
      catch { label="Progression locale à vérifier";show();return; }
      if(busy){again=true;return;}
      if(!timer)timer=setTimeout(()=>exchange(false),3500);
      if(!reopen)label="Progression à synchroniser";
      show();
    }
    async function exchange(force,opening=false) {
      clearTimeout(timer);
      timer=null;
      if(paused||consent||!entitled())return;
      if(busy){again=true;return;}
      busy=true;
      try {
        check();
        const local=snapshot(db,dest);
        if(!force&&same(local,baseline))return;
        let remote;
        // Never submit even the numeric snapshot before the account and
        // learning-data choice have been checked by the progress service.
        if(!verified) {
          remote=await send(null);
          verified=true;
        }
        if(meaningful(local)&&!same(local,baseline)&&!same(local,remote))remote=await send(local);
        else if(remote===undefined)remote=await send(null);
        const after=snapshot(db,dest);
        baseline=local;
        if(!same(after,local)) { again=true;return; }
        if(remote&&!same(remote,local)) {
          if(!opening) {
            reopen=true;
            label="Ta progression a changé. Rouvre le voyage pour la retrouver.";
            return;
          }
          const before={...db};
          apply(db,local,remote,native);
          save(false,false);
          if(!currentSave()) {
            for(const k of Object.keys(db))if(!(k in before))delete db[k];
            Object.assign(db,before);
            throw Error("stale");
          }
          baseline=remote;
        }
        reopen=false;
        label=ready;
      } catch(error) {
        verified=false;
        if(error.message==="consent") {consent=true;label=withheld;}
        else if(["wrong_account","stale","account_changed"].includes(error.message)) {
          paused=true;label="Session modifiée. Rouvre le voyage.";
        } else label="Progression sur cet appareil. Réessaie la synchronisation.";
      } finally {
        busy=false;
        show();
        if(again){again=false;queue();}
      }
    }
    function refresh() {
      if(paused||reopen)return native?native.reopen?.():location.reload();
      consent=false;
      return exchange(true);
    }
    function status() {
      if(!entitled())return "";
      return '<div class="stack"><small data-progress-status role="status">'+label+
        '</small><button type="button" data-act="sync-progress" class="second">'+button()+'</button></div>';
    }
    if(entitled())await exchange(true,true);
    window.addEventListener("online",()=>exchange(true));
    window.addEventListener("pagehide",()=>exchange(false));
    document.addEventListener("visibilitychange",()=>exchange(!document.hidden));
    return {queue,refresh,status};
  }
  window.yoProgress={open};
})();
