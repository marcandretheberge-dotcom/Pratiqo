// The two public city readers share a short-lived visit. A login cookie is
// only a change signal. Only the reviews endpoint can establish a learner.
(() => {
  "use strict";
  const META="pratiqo.voyage-visit.v1", COOKIE="pratiqo_voyage", TTL=7200000;
  const cities=["bologne","montevideo"];
  const idPattern=/^[0-9a-f]{32}$/;
  const key=(id,city)=>"visit:"+id+":yopratiqo.public."+city+".1";
  const byId=id=>document.getElementById("visit-"+id);
  const cookies=()=>document.cookie.split(/;\s*/);
  function identity() {
    try { return cookies().filter(s=>/^sb-[^=;]+-auth-token(?:\.\d+)?=/.test(s)).sort().join(";"); }
    catch { return null; }
  }
  const ticket=()=>cookies().find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  function setTicket(id) {
    document.cookie=COOKIE+"="+id+"; Path=/; SameSite=Lax"+
      (location.protocol==="https:"?"; Secure":"")+(id?"":"; Max-Age=0");
  }
  const locked=fn=>navigator.locks?navigator.locks.request(META,fn):fn();
  function read() {
    const raw=localStorage.getItem(META);
    try { return raw?JSON.parse(raw):null; } catch { return null; }
  }
  function active(v) {
    const age=Date.now()-v?.at;
    return v?.closed===false && typeof v.id==="string" && idPattern.test(v.id) &&
      typeof v.owner==="string" && (v.owner==="" || /^[a-f0-9]{64}$/.test(v.owner)) &&
      Number.isSafeInteger(v.at) && age>=0 && age<TTL && ticket()===v.id;
  }
  function write(v) { localStorage.setItem(META,JSON.stringify(v)); }
  function close(v) {
    if (!v || typeof v.id!=="string" || !idPattern.test(v.id) || read()?.id!==v.id) return;
    // Revoke the ticket even if quota prevents a tombstone. Only remove
    // these two temporary journey saves, never an account or an old bare key.
    if (ticket()===v.id) setTicket("");
    localStorage.removeItem(META);
    for (const city of cities) localStorage.removeItem(key(v.id,city));
  }
  // As soon as this reader observes a sign-in, do not reopen the same
  // visit anonymously after logout, even if account verification fails.
  function signingIn() {
    try {
      const v=read();
      if (active(v) && !v.owner && !v.pending) write({...v,pending:true});
    } catch { /* Unavailable storage is never a reason to fall back to a bare key. */ }
  }
  function begin(scope) {
    let v=read();
    if (!active(v)) { close(v); v=null; }
    if (scope) {
      if (!v || (v.owner && v.owner!==scope)) return null;
      if (!v.owner) { v.owner=scope; delete v.pending; write(v); }
      return v;
    }
    if (v && !v.owner && !v.pending) return v;
    if (v) close(v);
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
    setTicket(id);
    if (ticket()!==id) throw Error("Visit cookie unavailable");
    v={id,at:Date.now(),owner:"",closed:false,notice:false,offer:""};
    write(v);
    return v;
  }

  function banner(where,html) {
    const el=document.createElement("aside");
    el.className="visit-strip";
    el.innerHTML=html;
    where(el);
    return el;
  }
  function memory(root,guard) {
    let value=null;
    const strip=banner(el=>root.before(el),"<p role='status'>Séance temporaire. Tes progrès seront perdus dès que tu quitteras cette page.</p>");
    return {remove:()=>{ value=null; strip.remove(); },
      storage:{getItem(){guard(); return value;},setItem(_,s){guard(); value=s;}}};
  }
  function guestUI(root,city,update,finish) {
    const href="/connexion?next="+encodeURIComponent("/voyages/"+city+"/index.html");
    const notice=banner(el=>root.before(el),
      '<p>En mode invité, tu repars à zéro à ta prochaine visite. <a href="'+href+'">Connecte-toi</a> pour conserver ta progression.</p>'+
      '<button id="visit-notice-ok" class="link">Compris</button>');
    const footer=banner(el=>root.after(el),
      '<a id="visit-signin" href="'+href+'">Me connecter</a><button id="visit-end" class="link">Terminer ma visite</button>');
    footer.id="visit-footer";
    const offer=banner(el=>root.before(el),
      '<a href="'+href+'">Garder ma progression</a><button id="visit-later" class="link">Plus tard</button>');
    offer.id="visit-offer";
    offer.setAttribute("aria-live","polite");
    const dialog=document.createElement("dialog");
    dialog.setAttribute("aria-labelledby","visit-title");
    dialog.innerHTML='<div class="pad stack"><h2 id="visit-title">Terminer ta visite ?</h2>'+
      '<p>Tu ne pourras plus reprendre ces activités. Des copies peuvent rester sur cet appareil jusqu’à l’effacement des données du navigateur.</p>'+
      '<button id="visit-confirm-end" class="primary">Terminer ma visite</button>'+
      '<button id="visit-cancel" class="second" autofocus>Revenir au voyage</button></div>';
    dialog.onclose=()=>dialog.remove();
    byId("notice-ok").onclick=()=>update({notice:true});
    byId("later").onclick=()=>update({offer:"done"});
    byId("end").onclick=()=>{
      document.body.append(dialog);
      byId("cancel").onclick=()=>dialog.close();
      byId("confirm-end").onclick=finish;
      dialog.showModal();
    };
    return {
      show(v) {
        offer.hidden=v.offer!=="due";
        notice.hidden=v.notice===true || !offer.hidden;
      },
      remove(){ for (const el of [notice,footer,offer,dialog]) el.remove(); }
    };
  }

  // The question contains no sample, score, name, private text or count.
  // Snapshot BOTH revisions before showing it. No await separates the final
  // check from the one atomic write of the resulting learner JSON.
  async function decide(root,data,city,account,name,id,guard) {
    if (account.initial.consentRequired===true) return;
    const tmp=key(id,city);
    const current=()=>{
      const v=guard();
      if (!v || v.added?.includes(city)) throw Error("Visit no longer available");
      return v;
    };
    if (guard()?.added?.includes(city)) return;
    const source=localStorage.getItem(tmp);
    if (source===null) return;
    const original=localStorage.getItem(name);
    let next;
    try {
      const own=JSON.parse(original);
      if (original!==null && own===null) return;
      next=window.yoVisitMerge.merge(data,own,JSON.parse(source));
    }
    catch { return; } // Unrecognized or damaged data cannot be attributed safely.
    if (!next) return;
    root.innerHTML='<main class="visit-decision pad stack">'+
      '<img alt="" src="../postcards/carte.webp" width="128" height="128">'+
      '<h1>Continuer ton apprentissage ?</h1>'+
      '<p>Si tu as fait les activités de cette visite, tu peux les ajouter à ton parcours sur cet appareil.</p>'+
      '<p class="muted">Tes résultats déjà enregistrés ont priorité. Les notes et le calendrier de révision de la visite restent à part.</p>'+
      '<button class="primary" id="visit-accept">Ajouter ma progression</button>'+
      '<button class="second" id="visit-decline">Continuer sans importer</button>'+
      '<small>Sans importation, la visite se termine pour les deux villes.</small>'+
      '<p id="visit-status" role="status"></p></main>';
    await new Promise(resolve=>{
      const accept=byId("accept"),decline=byId("decline"),status=byId("status");
      let recheck=false;
      async function choose(yes) {
        if (accept.disabled) return;
        accept.disabled=decline.disabled=true;
        status.textContent="Vérification…";
        try {
          if (yes) {
            current();
            await account.confirm();
          }
          await locked(()=>{
            const v=current();
            if (!yes) return close(v);
            if (localStorage.getItem(tmp)!==source || localStorage.getItem(name)!==original)
              throw Error("Journey changed");
            localStorage.setItem(name,JSON.stringify(next));
            // The account write has succeeded. Never retry it on a cleanup
            // error. A retained copy is still bound to this owner and visit.
            try {
              localStorage.removeItem(tmp);
              v.added=[...(v.added||[]),city];
              write(v);
            } catch { /* An identical merge is a no-op. */ }
          });
          if (!yes && recheck) { location.reload(); return; }
          resolve();
        } catch {
          recheck=true;
          status.innerHTML='Ajout interrompu. Vérifie ta connexion et ton espace disponible. <a href="">Rouvrir le parcours</a>';
          accept.disabled=decline.disabled=false;
        }
      }
      accept.onclick=()=>choose(true);
      decline.onclick=()=>choose(false);
    });
  }

  async function open({root,city,data,account,name,initialIdentity,temporary}) {
    if (!cities.includes(city)) throw Error("Unknown city");
    const scope=account?.scope||"";
    let stopped=false,ui,timer,v,id,pending=false,at=Date.now();
    function stop() {
      if (stopped) return;
      stopped=true;
      clearInterval(timer);
      ui?.remove();
      for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
      for (const media of document.querySelectorAll("video,audio")) media.pause();
      root.hidden=true;
      root.style.display="none";
      root.replaceChildren();
      const end=document.createElement("main");
      end.className="visit-decision pad stack";
      end.innerHTML='<h1>'+(scope?'Session modifiée':'Visite terminée')+'</h1>'+
        '<a id="visit-again" class="primary" href="">'+(scope?'Rouvrir le parcours':'Commencer une nouvelle visite')+'</a>';
      root.after(end);
    }
    function guard() {
      if (stopped) throw Error("Closed");
      if (identity()!==initialIdentity) {
        if (!scope && identity()) signingIn();
        stop();
        throw Error("Session changed");
      }
      if (temporary) {
        if (Date.now()-at>=TTL || Date.now()<at) { stop(); throw Error("Visit ended"); }
        return null;
      }
      if (scope && !pending) return null;
      const current=read();
      if (!active(current) || current.id!==id || current.owner!==scope || current.pending) {
        if (current?.id===id && !active(current)) close(current);
        stop();
        throw Error("Visit changed");
      }
      return current;
    }
    if (identity()!==initialIdentity) { stop(); return null; }
    if (initialIdentity===null) temporary=true;
    if (!temporary) try {
      v=await locked(()=>{
        if (identity()!==initialIdentity) throw Error("Session changed");
        return begin(scope);
      });
    } catch {
      if (scope || identity()!==initialIdentity) throw Error("Session unavailable");
      temporary=true;
    }
    id=v?.id;
    pending=!!(scope && id && !account.initial.consentRequired);
    function refresh(touch=false) {
      if (stopped) return;
      try {
        const state=guard();
        if (temporary && touch) at=Date.now();
        if (state && !scope) {
          if (touch && Date.now()-state.at>=1000) { state.at=Date.now(); write(state); }
          ui?.show(state);
        }
      } catch { stop(); }
    }
    addEventListener("storage",e=>{if (!e.key || e.key===META) refresh();});
    addEventListener("pageshow",()=>refresh());
    addEventListener("focus",()=>refresh());
    document.addEventListener("visibilitychange",()=>refresh());
    for (const type of ["pointerdown","keydown"]) document.addEventListener(type,()=>refresh(true),true);
    timer=setInterval(refresh,15000);
    if (temporary) {
      ui=memory(root,guard);
      return {storage:ui.storage,saved(){}};
    }
    if (pending) {
      guard();
      await decide(root,data,city,account,name,id,guard);
      pending=false;
    }
    function update(changes) {
      try {
        const state=guard();
        Object.assign(state,changes,{at:Date.now()});
        write(state);
        ui.show(state);
      } catch { stop(); }
    }
    if (!scope) {
      ui=guestUI(root,city,update,()=>{
        try { close(guard()); } finally { stop(); }
      });
      ui.show(guard());
    }
    const target=scope?name:key(id,city);
    guard();
    return {
      storage:{
        getItem(){ guard(); return localStorage.getItem(target); },
        setItem(_,value){ guard(); localStorage.setItem(target,value); }
      },
      saved(db) {
        if (scope || stopped) return;
        if (Object.values(db.log).some(r=>r.done) || db.practice?.rounds?.[0]?.at || db.dialogues?.done?.length) {
          const state=guard();
          if (!state.offer) update({offer:"due",notice:true});
        }
      }
    };
  }
  window.yoVisit={identity,signingIn,open};
})();
