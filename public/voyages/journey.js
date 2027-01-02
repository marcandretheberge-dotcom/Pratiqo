// The public edition ships just one week. Review packs supply the other weeks
// locally; neither a URL parameter nor a saved stamp can add course content.
(() => {
  const plain = x => !!x && typeof x === "object" && !Array.isArray(x);
  const ensure = ok => { if (!ok) throw Error("Invalid journey progress"); };
  const numbered = (key, max) => /^[1-9]\d*$/.test(key) && +key <= max;
  const stepIndex = (key, max) => /^(0|[1-9]\d*)$/.test(key) && +key < max;
  function validate(db, weeks, session) {
    ensure(plain(db) && Number.isInteger(db.week) && weeks[db.week-1] && typeof db.muted === "boolean");
    for (const k of ["log","tests","cards","seals"]) ensure(plain(db[k]));
    const complete = n => weeks[n-1].days.every((_,j)=>db.log[n+"-"+j]?.done);
    for (const [key,r] of Object.entries(db.log)) {
      const [n,j] = key.split("-").map(Number);
      ensure(key===n+"-"+j && weeks[n-1]?.days[j] && plain(r));
      const length = session(n,j).length;
      ensure(Number.isInteger(r.i) && r.i>=0 && r.i<=length && typeof r.done==="boolean" && (!r.done||r.i===length));
      ensure(Array.isArray(r.missed) && r.missed.every(i=>Number.isInteger(i)&&i>=0&&i<length));
      for (const k of ["notes","text","help","initial","evidence","learned"]) {
        if (!(k in r) && !["notes","text","help"].includes(k)) continue;
        ensure(plain(r[k]) && Object.keys(r[k]).every(i=>stepIndex(i,length)));
      }
    }
    for (const [key,date] of Object.entries(db.seals)) {
      ensure(numbered(key,weeks.length) && Number.isSafeInteger(date) && date>0 && complete(+key));
    }
    for (const [key,t] of Object.entries(db.tests)) {
      ensure(numbered(key,weeks.length) && !weeks[key-1].project && complete(+key) && plain(t));
      ensure(Number.isInteger(t.i) && t.i>=0 && t.i<6 && Array.isArray(t.errors) &&
        t.errors.every(i=>Number.isInteger(i)&&i>=0&&i<t.i));
    }
    for (const card of Object.values(db.cards)) ensure(plain(card) && Number.isFinite(card.due));
    if ("pairs" in db) ensure(plain(db.pairs) && Object.keys(db.pairs).every(k=>numbered(k,weeks.length)));
    // An older free preview could finish individual days in any order.
    for (let i=1;i<weeks.length;i++) {
      if (db.week>i || db.seals[i+1] || weeks[i].days.some((_,j)=>db.log[(i+1)+"-"+j])) ensure(db.seals[i]);
    }
    return db;
  }

  // Free previews and the review edition have no fares. Private ticketed
  // editions count only stops, so week 5 consumes u04 after the free project.
  function validTicket(data,n) {
    const w=data.weeks[n-1];
    if (!w || w.week!==n) return false;
    if (w.project || (data.tickets===undefined && !data.storageKey?.endsWith(".tickets.v1"))) return true;
    const stop=data.weeks.slice(0,n).filter(week=>!week.project).length;
    return stop<=12 && plain(data.tickets) && Object.hasOwn(data.tickets,n) &&
      data.tickets[n]==="u"+String(stop).padStart(2,"0");
  }

  function create({city, data, db, save, valid, home, begin, done, next, B, I, esc, panel, p, img}) {
    const native = window.semesterHost;
    const es = city === "montevideo", weeks=data.weeks, full=weeks.length>1;
    const title = es ? "Aventure rioplatense" : "Premiers pas en Italie";
    const label = w => w.project ? "Projet "+w.week/4 : w.city;
    const classic = es ? "/yo/langues/espagnol/cours/uruguay?vue=carnet" : "/yo/langues/italien/parcours?vue=classique";
    const available = n => n===1 || !!db.seals[n-1];
    const lock = n => "Termine la semaine "+(n-1)+" pour ouvrir cette étape.";
    const message = text => panel("Mon voyage",p(text)+B("home","Retour au voyage","second"));
    const current = () => weeks[db.week-1];
    const number = n => String(n).padStart(2,"0");
    const place = es ? "Montevideo" : "Bologne";
    const landmark = es ? "Le Palacio Salvo sur la Plaza Independencia" : "Les deux tours vues des portiques de Bologne";
    const artwork = "../postcards/"+(es?"montevideo":"bologna")+".webp";
    // Leave room for sticky navigation and the speaker. A browser can
    // re-centre the player after details opens, especially on a short screen.
    function positionPlayer(note,expanding,transcript=false) {
      if (!note?.isConnected) return;
      const nav=document.querySelector("#app > nav")?.getBoundingClientRect();
      const bottom=nav?.height ? Math.min(nav.top,window.innerHeight) : window.innerHeight;
      const player=note.querySelector(".voice")?.getBoundingClientRect();
      const guide=document.querySelector(".trip-map .postcard img.guide")?.getBoundingClientRect();
      const overlap=note.getBoundingClientRect().bottom+8-bottom;
      let shift=expanding?Math.max(0,Math.ceil(overlap)):0;
      if (!transcript && player && guide) {
        const minimum=Math.ceil(player.bottom+8-bottom);
        const maximum=Math.floor(guide.top-8);
        // If the text is too large to fit both, keep the controls reachable.
        shift=Math.max(minimum,Math.min(shift,maximum));
      }
      if (shift) window.scrollBy(0,shift);
    }
    document.addEventListener("toggle",event=>{
      if (!event.target.matches("details[open]")) return;
      const note=event.target.closest(".field-note[open]");
      positionPlayer(note,true,event.target!==note);
    },true);
    document.addEventListener("click",event=>{
      const button=event.target.closest?.(".field-note[open] .voice button");
      positionPlayer(button?.closest?.(".field-note"),false);
    },true);
    // Lesson hints share this ID. Clear only listening and practice errors on recovery.
    document.querySelector("audio")?.addEventListener("playing",()=>{
      const hint=document.querySelector(".field-note #audioHint, .practice #audioHint");
      if (hint) hint.textContent="";
    });
    const phrases = es ? [
      ["Hola, buen día.", "Salut, bonjour !"],
      ["el tambor", "le tambour"],
      ["¿Y vos, dónde vivís?", "Et toi, où est-ce que tu habites ?"],
      ["En la esquina", "Au coin de la rue"],
      ["la puerta", "la porte"]
    ] : [
      ["Sotto i portici.", "Sous les portiques."],
      ["Come stai?", "Comment ça va ?"],
      ["Arrivederci!", "Au revoir !"],
      ["Due torri.", "Deux tours."],
      ["Chi ha i biglietti?", "Qui a les billets ?"]
    ];
    function postcard(celebrate=false) {
      // ../yoppo-live.js reads these two attributes.
      return '<figure class="post postcard" data-days="'+done(weeks[0])+'"'+(celebrate?' data-joy':'')+'>'+img(artwork,landmark)+
        img("../postcards/"+(celebrate?"joie":"carte")+".webp","Yoppo","guide")+
        '<figcaption>'+esc(place)+'</figcaption></figure>';
    }
    // One source of truth for the first stop, including older out-of-order saves.
    // The short route is a view of the original coordinates. The review
    // history, existing drafts and cross-device milestones keep their IDs.
    function coreRoute(steps, record) {
      if (!es || record?.extended) return null;
      const route = steps.flatMap((step,i) => step.core ? [i] : []);
      return route.includes(record?.i ?? 0) ? route : null;
    }
    function mission(w) {
      const j=next(w);
      if(j>=0){
        const d=w.days[j], r=db.log[w.week+"-"+j];
        const steps=(data.semester ? data.semester[w.week-1] : data.sessions)[j];
        const route=coreRoute(steps,r);
        const total=route?.length ?? steps.length;
        const index=route ? route.indexOf(r?.i ?? 0) : r?.i;
        const action="start:"+j;
        const cta=!r ? "Commencer la séance" : r.i===steps.length ? "Terminer la séance" :
          "Reprendre · activité "+(index+1)+" sur "+total;
        const intro=es?"Tu joues Leo, du Mexique. Rencontre une voyageuse et retrouve Yoppo.":
          "Il pleut ! Présente-toi et fixe un rendez-vous à l’abri.";
        // A synced cursor doesn't include the other device's practice preference.
        const alternate=route && r?.i>0 && r.extended===undefined
          ? B("resume-extended:"+j,"Reprendre l’entraînement complet · "+(r.i+1)+" sur "+steps.length,"link") : "";
        return {j, action, cta, alternate, title:d.name||d.title, aim:j===0?intro:d.aim||d.context};
      }
      if(db.seals[w.week]){
        const onward=weeks[w.week];
        return {j,action:onward?"week:"+onward.week:"passport",cta:onward?"Suite · "+label(onward):"Voir mon passeport",
          title:"Tampon obtenu",aim:"Tu as terminé les cinq séances et réussi le défi de "+w.city+"."};
      }
      const test=db.tests[w.week];
      return {j,action:test?"quiz":"culture",cta:test?"Reprendre · question "+(test.i+1)+" sur "+w.quiz.length:"Découvrir les indices",
        title:"Défi culturel",aim:"Cinq bonnes réponses sur six et tu gagnes le tampon de "+w.city+"."};
    }
    // Standalone study guide for the public web journey only. No navigation
    // out of native or ticketed packs, and no extra week in the saved course.
    function programme() {
      if (!es || full || native || data.storageKey || !/^https?:$/.test(window.location?.protocol)) return "";
      const lang = new URLSearchParams(window.location.search).get("lang");
      const suffix = ["fr","es","en"].includes(lang) ? "?lang="+lang : "";
      return '<a class="second flex" href="/voyages/rio/index.html'+suffix+'">'+
        'Programme de 16 semaines'+I("ChevronRight")+'</a>';
    }
    function firstStop(w,lead,player,reviews,practice="") {
      const {j,action,cta,alternate="",title,aim}=mission(w);
      const phrase=phrases[j];
      const listen=phrase && Number.isInteger(data.audio[phrase[0]]) ?
        '<details class="field-note"><summary>'+I("Headphones")+'L’écoute du jour'+I("ChevronDown")+'</summary>'+
        player(phrase[0])+'<p id="audioHint" role="status"></p>'+
        '<details><summary>Voir la phrase et sa traduction</summary><p lang="'+(es?"es-UY":"it")+'">'+esc(phrase[0])+'</p>'+p(phrase[1])+'</details></details>' : "";
      return map(w)+
        '<div class="pad stack briefing"><div class="line"><span class="k">'+(j<0?"Fin de l’escale":"Mission du jour")+'</span>'+
        '<span class="locale">'+I("MapPin")+(es?"Palacio Salvo":"Due Torri")+'</span></div>'+
        '<h1 class="headline">'+esc(title)+'</h1>'+p(aim,"mission")+
        '<div class="flex"><progress aria-label="Séances terminées" max="'+w.days.length+'" value="'+done(w)+'"></progress>'+
        '<small>'+done(w)+' / '+w.days.length+' séances</small></div>'+lead(action,esc(cta))+alternate+
        // Keep Yoppo in view during playback, above optional games and review cards.
        listen+
        '<div class="half">'+B("days",I("NotebookPen")+"Séances","second")+B("discover",I("Compass")+"Découvrir","second")+'</div>'+
        programme()+practice+(reviews?B("review",I("RotateCcw")+" Révision · "+reviews,"link"):"")+'</div>';
    }
    function sessions(w,line) {
      const focus=next(w);
      return w.days.map((d,j)=>{
        const finished=db.log[w.week+"-"+j]?.done, locked=!finished && focus!==j;
        const row=line("start:"+j,finished?"Check":locked?"LockKeyhole":"PenLine",
          (j+1)+". "+esc(d.name||d.title),esc(d.aim||d.context));
        return locked?row.replace("<button","<button disabled"):focus===j?row.replace("<button",'<button aria-current="step"'):row;
      }).join("");
    }
    let pending = false;
    // A composed reply and a free draft are independent. Switching input
    // methods must never discard a draft or open the keyboard on entry.
    function composer(step, bank, draft) {
      const lang=es?"es-UY":"it", note=step.kind==="note";
      const selected=[];
      let typing=!!draft;
      const label=()=>typing ? I("Undo2")+" Mots" : I("PenLine")+" Écrire";
      const html='<div class="reply">'+
        '<div class="line"><b>Ma réponse</b>'+B("input-mode",label(),"switch-input")+'</div>'+
        '<div class="pieces"'+(typing?" hidden":"")+'>'+
          '<div class="answer"><span lang="'+lang+'" aria-live="polite"></span>'+
          B("undo",I("Undo2"),"","Retirer le dernier mot")+'</div>'+
          '<div class="bank" lang="'+lang+'">'+bank.map((x,i)=>B("tile:"+i,esc(x),"choice")).join("")+'</div></div>'+
        '<textarea lang="'+lang+'" aria-label="Réponse" rows="'+(note?4:1)+'" maxlength="2500" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="'+
          (note?"Ton message…":es?"En espagnol…":"En italien…")+'"'+(typing?"":" hidden")+'>'+esc(draft||"")+'</textarea></div>';
      const get=selector=>document.querySelector(".reply "+selector);
      function value() {
        return typing ? get("textarea").value.trim() : selected.map(i=>bank[i]).join(" ");
      }
      function draw(){
        get(".answer span").textContent=value();
        get(".answer button").disabled=!selected.length;
        get(".bank").querySelectorAll("button").forEach((b,i)=>b.disabled=selected.includes(i));
      }
      function toggle(){
        typing=!typing;
        get(".pieces").hidden=typing;
        const field=get("textarea");
        field.hidden=!typing;
        get(".switch-input").innerHTML=label();
        if(typing)field.focus();
      }
      function change(index){
        if(typing)return;
        if(index===undefined)selected.pop();
        else selected.push(index);
        draw();
        return step.kind==="tiles" && selected.length===step.keys[0].split(/\s+/).length;
      }
      return {html, value, toggle, change, reset(){selected.length=0;if(!typing)draw()}};
    }
    function overview() {
      const rows=weeks.map(c=>{
        const n=c.week, ready=available(n);
        return B("week:"+n,
          (c.project?'<span class="medal">'+I("GraduationCap")+'</span>':img(n===1?artwork:c.image,""))+
          '<span><small>'+number(n)+' · '+esc(c.region||"Italie")+' · '+done(c)+'/5</small><b>'+esc(label(c))+'</b></span>'+
          I(db.seals[n]?"Stamp":ready?"ChevronRight":"LockKeyhole"),"route")
          .replace("<button",'<button'+(n===db.week?' aria-current="step"':'')+(!ready?' disabled':''));
      }).join("");
      panel(title,rows+programme()+(!full?p("Première semaine gratuite · 5 séances et le cahier. La suite est en relecture.","paper"):"")+
        (native?B("flight",I("Play")+" Revoir le vol","link"):'<a class="return print" href="'+classic+'">Retrouver mon ancien parcours</a>'));
    }
    function map(w, picture, yop) {
      const block=Math.floor((w.week-1)/4)*4;
      const days=!full;
      const stops=days?w.days:weeks.slice(block,block+4);
      const focus=days?next(w):w.week-block-1;
      const points=stops.map((_,i)=>[9+82*i/(stops.length-1),[66,34,60,26,51][i]]);
      const pins=stops.map((c,i)=>{
        const won=days?!!db.log["1-"+i]?.done:!!db.seals[c.week];
        const enabled=days?i===focus||won:available(c.week);
        const text=days?c.name||c.title:label(c);
        return B((days?"start:":"week:")+(days?i:c.week),
          '<span>'+(won?I("Check"):!enabled?I("LockKeyhole"):c.project?I("Award"):i+1)+'</span>',
          "pin"+(focus===i?" here":""),text)
          .replace("<button",'<button style="left:'+points[i][0]+'%;top:'+points[i][1]+'%"'+
            (enabled?"":" disabled")+(focus===i?' aria-current="step"':""));
      }).join("");
      const region=w.region || (es?"Montevideo":"Italie");
      const scene=w.week===1?postcard(!!db.seals[1]):img(picture,w.city)+img(yop,"Yoppo","yop")+
        '<span class="route-title flex">'+I("MapPin")+esc(w.project?label(w):es?region:w.city)+'</span>';
      return '<div class="hero trip-map">'+scene+
        '<div class="rail"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+
        points.join(" ")+'"/></svg>'+pins+'</div></div>';
    }
    function passport({photo,line,lead}) {
      const w=current(), count=done(w), total=w.days.length;
      const sealed=weeks.filter(c=>db.seals[c.week]);
      const stampCount=sealed.length+(native?.previousStamps?.length||0);
      const projects=weeks.filter(c=>c.project);
      const awards=sealed.filter(c=>c.project).length;
      const proof=Object.values(db.log).flatMap(r=>Object.values(r.evidence||{}));
      const pairs=weeks.filter(c=>db.pairs?.[c.week]).map(label);

      // Legacy previews allowed sessions out of order. Stamp only the actual days.
      const slots=w.days.map((d,i)=>{
        const finished=!!db.log[w.week+"-"+i]?.done;
        return '<li class="'+(finished?'finished':'')+'"><span aria-hidden="true">'+
          (finished?I("Check"):i+1)+'</span><span class="slot-label">Séance '+(i+1)+' : '+
          esc(d.name||d.title)+(finished?', terminée':', à terminer')+'</span></li>';
      }).join("");
      const task=w.week===1?mission(w):null;
      const nextStep=db.seals[w.week]
        ? B("week:"+w.week,I(w.project?"Award":"Stamp")+esc(w.stamp||w.endonym)+" · Tampon obtenu","passport-award")
        : task ? lead(task.action,esc(task.action==="culture"?"Relever le défi culturel":task.cta))
        : count===total
          ? (w.project?lead("seal","Clore mon projet"):lead("culture","Relever le défi culturel"))
          : p(w.project?"Je gagne mon tampon en terminant les "+total+" séances du projet.":
            "Pour mon tampon, je termine les "+total+"\u00a0séances et je réussis le défi culturel.");

      const stats=[["guidé","Guidées"],["autonome","Sans indice"],["aidé","Avec aide"]].map(([key,text])=>
        '<div><dt>'+text+'</dt><dd>'+proof.filter(value=>value===key).length+'</dd></div>').join("");
      const texts=weeks.filter(c=>c.days.some((_,j)=>{
        const saved=db.log[c.week+"-"+j];
        return saved?.done && Object.keys(saved.notes).length;
      })).map(c=>{
        const n=done(c);
        return line("writing:"+c.week,c.project?"GraduationCap":"NotebookPen",esc(c.title),
          esc(c.city)+" · "+n+(n===1?" séance":" séances"));
      }).join("");
      const empty='<div class="passport-note">'+I("NotebookPen")+p("Tes messages apparaîtront ici quand tu en auras écrit un.")+'</div>';
      const duo=pairs.length
        ? '<div class="passport-note">'+I("CheckCheck")+p("Accord trouvé en duo : "+pairs.join(", ")+".")+'</div>'
        : line("duo","MessageCircle","Ma mission en duo","Je note notre accord.");
      const previous=native?.previousStamps?.length
        ? '<section><h2>Mes tampons du parcours classique</h2><ul class="previous-stamps">'+
          native.previousStamps.map(name=>'<li>'+I("Stamp")+esc(name)+'</li>').join("")+'</ul></section>':"";
      const collection=full?'<section><h2>Mes tampons du voyage</h2>'+
        p((sealed.length-awards)+" / "+(weeks.length-projects.length)+" escales · "+awards+" / "+projects.length+" projets","muted")+
        '<div class="stampgrid">'+sealed.map(c=>B("week:"+c.week,I(c.project?"Award":"Stamp")+esc(c.endonym),"won")).join("")+'</div></section>':"";

      return '<div class="passport">'+
        '<div class="passport-title"><div>'+p(title,"k")+'<h1>Mon passeport</h1></div>'+
          '<span class="passport-count">'+I("Stamp")+stampCount+(stampCount>1?" tampons":" tampon")+'</span></div>'+
        '<section class="passport-stop'+(w.week===1?' first-stop':'')+'">'+(w.week===1?postcard(!!db.seals[1]):photo(w))+
          '<div class="passport-progress"><div class="line"><h2>Mes séances</h2><b>'+count+' sur '+total+'</b></div>'+
          '<ol class="passport-slots" role="list">'+slots+'</ol>'+nextStep+'</div></section>'+
        '<section><h2>Mes réponses en '+(es?'espagnol':'italien')+'</h2><dl class="passport-stats">'+stats+'</dl></section>'+
        '<section><h2>Mes souvenirs</h2>'+(texts||empty)+duo+'</section>'+
        previous+collection+B("home","Retour au voyage","link")+'</div>';
    }
    function docs(w) {
      const list=data.documents?.[w.week] || [["cahier.pdf","Cahier de la semaine"],["corrige.pdf","Corrigé"],["fiche-a.pdf","Fiche A · Partenaire"],["fiche-b.pdf","Fiche B · Partenaire"]];
      return list.map(([url,title])=>native ? B("pdf:"+url,I("Printer")+esc(title),"flex print")
        : '<a class="flex print" href="'+esc(url)+'" target="_blank" rel="noopener">'+I("Printer")+esc(title)+'</a>').join("");
    }
    async function select(n) {
      if (pending || !weeks[n-1]) return;
      if (!available(n)) return message(lock(n));
      if (n!==db.week && !valid()) return message("Sauvegarde à vérifier. Aucune modification.");
      db.week=n;
      save();
      home();
    }
    // Inspecting a map, a lesson description or a document is always free.
    // The first exercise at an unvisited place is the only ticket boundary.
    async function enter(j,extended=false) {
      if (pending) return;
      const w=current(), n=w.week;
      if (!Number.isInteger(j) || !w.days[j] || !available(n)) return;
      if (!db.log[n+"-"+j]?.done && w.days.slice(0,j).some((_,i)=>!db.log[n+"-"+i]?.done))
        return message("Termine d’abord la séance en cours.");
      if (n!==db.week || !validTicket(data,n))
        return message("Billet indisponible. Ta progression est conservée.");
      const account=window.yoAccountTrip;
      const travel=account || native || window.semesterWallet;
      const ticket=!w.project && data.tickets?.[n];
      if (ticket && (account || (j===0 && !db.log[n+"-"+j]))) {
        if (!valid() || !travel) return message("Solde à vérifier. Aucun débit.");
        pending=true;
        try {
          const approved=await travel.request(ticket,label(w));
          if (current()!==w || approved===false) return;
          if (approved!==true || !valid() || !available(n) || !validTicket(data,n) ||
              data.tickets?.[n]!==ticket || account!==window.yoAccountTrip ||
              travel!==(window.yoAccountTrip || window.semesterHost || window.semesterWallet))
            return message("Billet à vérifier. Ta progression est conservée.");
        } catch {
          return message("Solde à vérifier. Ta progression est conservée.");
        } finally { pending=false; }
      }
      begin(j,extended);
    }
    function handle(cmd,arg) {
      if(cmd==="itinerary") overview();
      else if(cmd==="week") select(Number(arg));
      else if(cmd==="start") enter(Number(arg));
      else if(cmd==="resume-extended" && es) enter(Number(arg),true);
      else if(cmd==="flight") native?.send({type:"flightReplay"});
      else if(cmd==="languages") native?.send({type:"semesterExit"});
      else if(cmd==="pdf") native?.send({type:"semesterDocument",file:arg});
      else return false;
      return true;
    }
    return {handle,map,docs,title,full,passport,composer,firstStop,postcard,sessions,artwork,coreRoute};
  }
  // Guided vocabulary games are practice only, not independent assessment.
  function vocabularyPairs(w) {
    const target=new Set(), source=new Set(), pairs=[];
    for(const lesson of Array.isArray(w?.lessons)?w.lessons:[]) for(const pair of Array.isArray(lesson?.terms)?lesson.terms:[]) {
      if(!Array.isArray(pair)||typeof pair[0]!=="string"||typeof pair[1]!=="string")continue;
      const [t,fr]=[pair[0].trim(),pair[1].trim()];
      const key=x=>x.normalize("NFC").toLowerCase();
      if(!t||!fr||target.has(key(t))||source.has(key(fr)))continue;
      target.add(key(t));source.add(key(fr));pairs.push([t,fr]);
    }
    return pairs;
  }
  function vocabularyTasks(w,audio={}) {
    const pairs=vocabularyPairs(w);
    if(pairs.length<3)return [];
    const shuffled=items=>{
      const a=items.slice();
      for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
      return a;
    };
    const batch=shuffled(pairs).slice(0,6);
    // Both translations can work in these pairs. Never pit them against each other.
    const synonyms = [["È vero?","Davvero?"],["hasta luego","chau"]];
    const tasks=(reverse)=>batch.map(([t,fr])=>{
      const key=reverse?t:fr, prompt=reverse?fr:t;
      const exclude = synonyms.find(group=>group.includes(t)) || [t];
      const distractors=shuffled(pairs.filter(p=>!exclude.includes(p[0]))).slice(0,2).map(p=>p[reverse?0:1]);
      return {kind:"pick",label:reverse?"Vocabulaire · Retrouver":"Vocabulaire · Comprendre",
        q:prompt,keys:[key],choices:[key,...distractors],target:t,reverse,
        ...(!reverse&&Number.isInteger(audio[t])?{voice:t}:{}),
        hint:"La réponse commence par "+key.slice(0,2)+"…",feedback:t+" — "+fr};
    });
    const game = [...tasks(false),...tasks(true)];
    return game.every(t=>t.choices.length===3) ? game : [];
  }
  window.yoJourney={create,validate,validTicket,vocabularyPairs,vocabularyTasks,get native(){return window.semesterHost}};
})();
