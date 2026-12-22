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

  function create({city, data, db, save, valid, home, begin, done, B, I, esc, panel, p, img}) {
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
          (c.project?'<span class="medal">'+I("GraduationCap")+'</span>':img(c.image,""))+
          '<span><small>'+number(n)+' · '+esc(c.region||"Italie")+' · '+done(c)+'/5</small><b>'+esc(label(c))+'</b></span>'+
          I(db.seals[n]?"Stamp":ready?"ChevronRight":"LockKeyhole"),"route")
          .replace("<button",'<button'+(n===db.week?' aria-current="step"':'')+(!ready?' disabled':''));
      }).join("");
      panel(title,rows+(!full?p("Première semaine gratuite · 5 séances et le cahier. La suite est en relecture.","paper"):"")+
        (native?B("flight",I("Play")+" Revoir le vol","link"):'<a class="return print" href="'+classic+'">Retrouver mon ancien parcours</a>'));
    }
    function map(w, picture, yop) {
      const block=Math.floor((w.week-1)/4)*4;
      const days=!full;
      const stops=days?w.days:weeks.slice(block,block+4);
      const focus=days?Math.min(4,done(w)):w.week-block-1;
      const points=stops.map((_,i)=>[9+82*i/(stops.length-1),[66,34,60,26,51][i]]);
      const pins=stops.map((c,i)=>{
        const won=days?!!db.log["1-"+i]?.done:!!db.seals[c.week];
        const enabled=days?i<=focus||won:available(c.week);
        const text=days?c.name||c.title:label(c);
        return B((days?"start:":"week:")+(days?i:c.week),
          '<span>'+(won?I("Check"):!enabled?I("LockKeyhole"):c.project?I("Award"):i+1)+'</span>',
          "pin"+(focus===i?" here":""),text)
          .replace("<button",'<button style="left:'+points[i][0]+'%;top:'+points[i][1]+'%"'+
            (enabled?"":" disabled")+(focus===i?' aria-current="step"':""));
      }).join("");
      const region=w.region || (es?"Montevideo":"Italie");
      return '<div class="hero trip-map">'+img(picture,w.city)+img(yop,"Yoppo","yop")+
        '<span class="route-title flex">'+I("MapPin")+esc(w.project?label(w):es?region:w.city)+'</span>'+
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
      const nextStep=db.seals[w.week]
        ? B("week:"+w.week,I(w.project?"Award":"Stamp")+esc(w.stamp||w.endonym)+" · Tampon obtenu","passport-award")
        : count===total
          ? (w.project?lead("seal","Clore mon projet"):lead("culture","Relever le défi culturel"))
          : p(w.project?"Je gagne mon tampon en terminant les "+total+" séances du projet.":
            "Pour mon tampon, je termine les "+total+"\u00a0séances et je réussis le défi culturel.");

      const stats=[["guidé","Guidées"],["autonome","Sans indice"],["aidé","Avec aide"]].map(([key,text])=>
        '<div><dt>'+text+'</dt><dd>'+proof.filter(value=>value===key).length+'</dd></div>').join("");
      const texts=weeks.filter(c=>done(c)).map(c=>{
        const n=done(c);
        return line("writing:"+c.week,c.project?"GraduationCap":"NotebookPen",esc(c.title),
          esc(c.city)+" · "+n+(n===1?" séance":" séances"));
      }).join("");
      const empty='<div class="passport-note">'+I("NotebookPen")+p("Mes textes apparaîtront ici après ma première séance.")+'</div>';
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
        '<section class="passport-stop'+(w.week===1?' first-stop':'')+(es?' rioplatense':'')+'">'+photo(w)+
          '<div class="passport-progress"><div class="line"><h2>Mes séances</h2><b>'+count+' sur '+total+'</b></div>'+
          '<ol class="passport-slots" role="list">'+slots+'</ol>'+nextStep+'</div></section>'+
        '<section><h2>Mes réponses en '+(es?'espagnol':'italien')+'</h2><dl class="passport-stats">'+stats+'</dl></section>'+
        '<section><h2>Mes souvenirs</h2>'+(texts||empty)+duo+'</section>'+
        previous+collection+lead("home","Retour au voyage")+'</div>';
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
    async function enter(j) {
      if (pending) return;
      const w=current(), n=w.week;
      if (!w.days[j] || !available(n)) return;
      if (!db.log[n+"-"+j]?.done && w.days.slice(0,j).some((_,i)=>!db.log[n+"-"+i]?.done))
        return message("Termine d’abord la séance en cours.");
      const travel = native || window.semesterWallet;
      const ticket=data.tickets?.[n];
      if (ticket && j===0 && !db.log[n+"-"+j]) {
        if (!valid() || !travel) return message("Solde à vérifier. Aucun débit.");
        pending=true;
        try {
          if (!await travel.request(ticket,label(w)) || current()!==w) return;
        } catch {
          return message("Solde à vérifier. Ta progression est conservée.");
        } finally { pending=false; }
      }
      begin(j);
    }
    function handle(cmd,arg) {
      if(cmd==="itinerary") overview();
      else if(cmd==="week") select(Number(arg));
      else if(cmd==="start") enter(Number(arg));
      else if(cmd==="flight") native?.send({type:"flightReplay"});
      else if(cmd==="languages") native?.send({type:"semesterExit"});
      else if(cmd==="pdf") native?.send({type:"semesterDocument",file:arg});
      else return false;
      return true;
    }
    return {handle,map,docs,title,full,passport,composer};
  }
  window.yoJourney={create,validate,get native(){return window.semesterHost}};
})();
