// Only the numbered review calendar travels between devices. The lesson log,
// answers, notes, tickets and passport never enter the transport.
(() => {
  "use strict";
  const keyPattern=/^(?:v(?:[1-9]\d?|[1-4]\d{2}|500)|[sp](?:[1-9]|1[0-6])-[0-4]-(?:0|[1-9]\d?)-[01])$/;
  const scopePattern=/^[a-f0-9]{64}$/;
  const valid=(box,due)=>Number.isInteger(box)&&box>=0&&box<=7&&Number.isSafeInteger(due)&&
    due>=0&&due<=8e15&&(box===7)===(due===0);
  const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
  const match=(a,b)=>a===b||!!(a&&b&&a[0]===b[0]&&a[1]===b[1]);
  function check(reply,destination,scope) {
    if(!reply||reply.destination!==destination||!scopePattern.test(reply.scope)||reply.scope!==scope||
       !Array.isArray(reply.cards)||reply.cards.length>2000)throw Error("Invalid review reply");
    const keys=new Set();
    for(const row of reply.cards) {
      if(!Array.isArray(row)||row.length!==4)throw Error("Invalid review");
      const [key,rev,box,due]=row;
      if(typeof key!=="string"||!keyPattern.test(key)||keys.has(key)||!Number.isSafeInteger(rev)||
         rev<1||!valid(box,due))throw Error("Invalid review");
      keys.add(key);
    }
    return reply.cards;
  }

  async function post(body) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),5500);
    try {
      const text=JSON.stringify(body);
      const response=await fetch("/api/yo/travel/reviews",{method:"POST",credentials:"same-origin",
        redirect:"error",cache:"no-store",headers:{"Content-Type":"application/json"},body:text,
        signal:controller.signal,keepalive:text.length<60000});
      if(response.status===401||response.status===403||response.status===409)throw Error("account_changed");
      if(!response.ok&&response.status!==428)throw Error("Unavailable");
      const reply=await response.json();
      if(response.status===428&&reply?.consentRequired!==true)throw Error("Consent required");
      return reply;
    } finally { clearTimeout(timer); }
  }
  function connect(destination,native) {
    if(native) {
      const scope=native.reviewScope;
      if(!scopePattern.test(scope)||typeof native.reviews!=="function")return null;
      return {destination,scope,send:changes=>native.reviews(changes)};
    }
    // A cookie name is only a hint. Never infer ownership from the previous
    // browser user, a URL, or the contents of the unscoped guest save.
    let cookies;
    try { cookies=document.cookie||""; } catch { return null; }
    if(!/(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/.test(cookies))return null;
    return post({destination}).then(reply=>{
      const scope=reply.scope;
      check(reply,destination,scope);
      async function confirm() {
        const current=await post({destination,scope,changes:[]});
        check(current,destination,scope);
        if(current.consentRequired===true)throw Error("Consent required");
      }
      return {destination,scope,initial:reply,confirm,send:changes=>post({destination,scope,changes})};
    }).catch(()=>({unavailable:true}));
  }

  // Stable edition 1 indices. Shared vocabulary comes first. Only bind an
  // exercise to the base edition when it has the same authored answer.
  function catalog(data,city,db) {
    const words=new Map(), byKey=new Map(), prompts=new Map();
    const base=data.foundations?.flat().map(([,t,fr])=>[t,fr])||
      window.yoPracticeData?.topics?.flatMap(topic=>topic.pairs)||[];
    const access=n=>!!data.weeks[n-1]&&(n===1||!!db.seals[n-1])&&window.yoJourney.validTicket(data,n)&&
      (data.weeks[n-1].project||!data.tickets?.[n]||!!db.log[n+"-0"]);
    function word(key,t,fr,n) {
      if(!t||!fr||words.has(t)||!keyPattern.test(key))return;
      const entry={key,id:t,fr,n};
      words.set(t,entry);
      byKey.set(key,entry);
    }
    if(base.length===500)base.forEach(([t,fr],i)=>word("v"+(i+1),t,fr,1));
    function expand() {
      for(const {week:n,days} of data.weeks) {
        if(!access(n)||prompts.has(n))continue;
        prompts.set(n,true);
        days.forEach((_,j)=>{
          const raw=data.semester?.[n-1]?.[j]||(n===1&&data.sessions?.[j]);
          if(!raw)return;
          const sets=[raw];
          if(data.semester&&window.yoWordPlay)sets.push(window.yoWordPlay.activities(data,city,n,j,raw));
          sets.forEach((steps,edition)=>steps.forEach((step,k)=>{
            const t=step.keys?.[0];
            if(!t||step.kind==="note"||k>99)return;
            const id=n+"-"+j+"-"+k;
            const version=raw[k]?.keys?.[0]===t?0:edition;
            const key="p"+id+"-"+version;
            prompts.set(id+"-"+edition,key);
            byKey.set(key,{key,id,n,edition:version});
            if(step.phrase)word("s"+id+"-"+version,t,step.translation||step.q,n);
          }));
        });
      }
    }
    function snapshot() {
      expand();
      const cards=new Map();
      function add(entry,c) {
        if(entry&&access(entry.n)&&c&&c.box!==7&&valid(c.box,c.due))cards.set(entry.key,[c.box,c.due]);
      }
      for(const [t,c] of Object.entries(db.cards))add(words.get(t),c);
      for(const [id,c] of Object.entries(db.reminders||{})) {
        const [n,j]=id.split("-");
        const edition=c?.remote??db.log[n+"-"+j]?.wordEdition??0;
        add(byKey.get(prompts.get(id+"-"+edition)),c);
      }
      return cards;
    }
    return {snapshot,resolve:key=>{const entry=byKey.get(key);return entry&&access(entry.n)?entry:null;}};
  }

  function create({account,city,data,db,save,currentSave,B,p,update}) {
    if(!account)return null;
    if(account.unavailable)return {
      status:()=>p("Session indisponible. Les révisions restent sur cet appareil.","small")+
        B("sync-reviews","Retenter la connexion","second"),
      refresh:()=>location.reload(),start(){},queue(){}
    };
    const {scope,destination,send}=account;
    const index=catalog(data,city,db);
    let busy=false,again=false,timer,paused=false,initial=account.initial;
    let authorized=false,needsConsent=false;
    function authorizedRows(reply) {
      const cards=check(reply,destination,scope);
      if(reply.consentRequired===true)throw Error("consent");
      authorized=true;
      if(needsConsent){needsConsent=false;update()}
      return cards;
    }
    let message="Synchronisation en cours…";
    const prior=()=>object(db.reviewSync)?db.reviewSync:{};
    function pending(snapshot) {
      const rows=[], baseline=prior();
      for(const [key,[box,due]] of snapshot) {
        const prev=baseline[key];
        if(!prev||prev[1]!==box||prev[2]!==due)rows.push([key,prev?.[0]||0,box,due]);
      }
      // Retirement is explicit. Missing or gated content never deletes a card.
      for(const key of db.reviewRetired||[]) {
        if(!snapshot.has(key)&&index.resolve(key))rows.push([key,baseline[key]?.[0]||0,7,0]);
      }
      return rows;
    }
    function merge(rows,sent,before) {
      if(!currentSave())throw Error("stale");
      const latest=index.snapshot(), baseline={...prior()}, retired=new Set(db.reviewRetired||[]);
      const writes=[], changed=new Set(sent.map(row=>row[0]));
      for(const [key,rev,box,due] of rows) {
        const target=index.resolve(key);
        if(!target||rev<(baseline[key]?.[0]||0))continue;
        const {id,fr,edition}=target;
        const existing=fr?db.cards[id]:db.reminders?.[id];
        // Never replace a different challenge occupying the same slot.
        if(!fr&&existing&&!latest.has(key))continue;
        const value=latest.get(key);
        const inFlight=!match(value,before.get(key))||retired.has(key)&&!changed.has(key);
        const prev=baseline[key];
        const dirty=value&&(!prev||!match(value,prev.slice(1)));
        // First web response is a read. Retain unsent edits until the CAS.
        if(!changed.has(key)&&(dirty||retired.has(key)))continue;
        baseline[key]=[rev,box,due];
        if(inFlight)continue;
        retired.delete(key);
        if(match(value,[box,due])||(!value&&box===7))continue;
        const source=fr?db.cards:(db.reminders??={});
        writes.push([source,id,existing]);
        if(box===7)delete source[id];
        else source[id]=fr?{box,due,fr}:{box,due,remote:edition};
      }
      const next={...db,reviewSync:baseline,reviewRetired:[...retired]};
      const json=JSON.stringify(next);
      if(json.length>=495000||JSON.stringify(json).length>=530000) {
        for(const [source,id,original] of writes.reverse()) {
          if(original===undefined)delete source[id];else source[id]=original;
        }
        throw Error("capacity");
      }
      db.reviewSync=baseline;
      db.reviewRetired=next.reviewRetired;
      save(false,false);
      if(!currentSave())throw Error("stale");
      return writes.length>0;
    }
    function queue() {
      if(paused||needsConsent)return;
      clearTimeout(timer);
      timer=setTimeout(()=>exchange(false),1500);
    }
    async function exchange(force) {
      clearTimeout(timer);
      if(paused||!currentSave())return;
      if(busy){again=true;return}
      busy=true;
      try {
        if(!authorized) {
          // The native reader also verifies consent before its first upload.
          const reply=initial||await send([]);
          initial=null;
          if(merge(authorizedRows(reply),[],index.snapshot()))update();
          force=false;
        }
        const before=index.snapshot(),changes=pending(before);
        if(changes.length||force) {
          const rows=authorizedRows(await send(changes));
          if(merge(rows,changes,before))update();
        }
        message="Révisions synchronisées";
        if(pending(index.snapshot()).length)queue();
      } catch(error) {
        if(error.message==="consent") {
          authorized=false;
          needsConsent=true;
          message="Révisions locales. Pour les partager, confirme ton accord dans Mon YoPratiqo sur pratiqo.ca.";
          update();
          return;
        }
        paused=error.message==="account_changed"||error.message==="stale";
        message=paused?"Session modifiée. Rouvre le voyage.":"Hors ligne · Révisions conservées sur cet appareil";
      } finally {
        busy=false;
        const label=document.querySelector("[data-review-status]");
        if(label)label.textContent=message;
        if(again){again=false;queue()}
      }
    }
    const refresh=()=>paused?location.reload():exchange(true);
    function start() {
      window.addEventListener("online",refresh);
      window.addEventListener("pagehide",()=>exchange(false));
      document.addEventListener("visibilitychange",()=>exchange(!document.hidden));
      return refresh();
    }
    function retire(id,word) {
      for(const key of index.snapshot().keys()) {
        const entry=index.resolve(key);
        if(entry.id===id&&!!entry.fr===word) {
          db.reviewRetired=[...new Set([...(db.reviewRetired||[]),key])];
          break;
        }
      }
    }
    return {start,queue,refresh,retire,status:()=>'<div class="stack"><small data-review-status role="status">'+message+
      '</small>'+(needsConsent&&!window.semesterHost?
        '<a class="link" href="/yo/mon-parcours?reprendre=%2Fvoyages%2F'+city+'%2Findex.html">Gérer mon accord</a>':"")+
      B("sync-reviews",paused?"Rouvrir":"Synchroniser mes révisions","second")+'</div>'};
  }
  window.yoReviews={connect,create,catalog};
})();
