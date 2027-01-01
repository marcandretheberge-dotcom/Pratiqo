// Practice results never change the passport or course log. Learners can
// explicitly add new cards to the local review queue after a round.
(() => {
  "use strict";
  const DAY = 86400000;
  const DAYS = [0, 7, 14, 30];
  const LENGTHS = [6, 2, 2, 2];
  const blockSize = 5;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const fresh = () => ({v:1, sets:[], rounds:[]});

  // Only the last round may be unfinished. A late return must not open three
  // checks at once. Keep the interval after each actual completion.
  function schedule(rounds, now) {
    const index = rounds.findIndex(round => !round.at);
    const i = index < 0 ? rounds.length : index;
    if (i === DAYS.length) return null;
    const due = i ? rounds[i-1].at + (DAYS[i] - DAYS[i-1]) * DAY : 0;
    return {i, due, ready:now >= due, step:rounds[i]?.answers.length || 0};
  }
  function readProgress(value) {
    if (value === undefined) return fresh();
    if (value?.v !== 1 || !Array.isArray(value.sets) || value.sets.length > 100 ||
        new Set(value.sets).size !== value.sets.length ||
        !value.sets.every(n => count(n) && n < 100) || !Array.isArray(value.rounds) ||
        value.rounds.length > DAYS.length) return null;
    for (const [i,r] of value.rounds.entries()) {
      if (!Array.isArray(r?.answers) || !r.answers.length || r.answers.length > LENGTHS[i] ||
          !r.answers.every(a => typeof a === "boolean")) return null;
      if (r.answers.length === LENGTHS[i]) {
        if (!count(r.at) || !r.at || r.at > 8e15 || r.at < schedule(value.rounds.slice(0,i),r.at).due) return null;
      } else if (r.at !== undefined || i !== value.rounds.length-1) return null;
    }
    return value;
  }

  function create({data,db,save,currentSave,frame,B,I,esc,p,it,line,lead,player,shuffle,lang,enter}) {
    if (!window.yoPracticeData) return null;
    const {topics, scene} = window.yoPracticeData;
    const {vocabularyPairs,vocabularyTasks} = window.yoJourney;
    const progress = readProgress(db.practice);
    const language = lang === "it" ? "italien" : "espagnol";
    const status = () => schedule(progress.rounds,Date.now());
    const store = () => { db.practice=progress; save(); };
    const allowed = w => !!w && db.week===w.week && !w.project && window.yoJourney.validTicket(data,w.week) &&
      (w.week===1 || !!db.seals[w.week-1]) && (!data.tickets?.[w.week] || !!db.log[w.week+"-0"]);
    // The first stop may still have a due check while another stop is selected.
    // This shortcut never opens the new stop, even if its ticket is pending.
    const previous = () => db.week>1 && window.yoJourney.validTicket(data,1) && !!db.seals[1] && !!db.log["1-0"] && !!progress?.rounds.length;
    const clip = t => Number.isInteger(data.audio[t]) && data.tracks[data.audio[t]] ? player(t) : "";
    const marked = t => '<span lang="'+lang+'">'+esc(t)+'</span>';
    const label = i => i ? "Jour "+DAYS[i] : "Premier tour";
    const result = r => r.answers.filter(Boolean).length+" / "+r.answers.length;
    const reminder = () => {
      const s = status();
      if (!s) return "Voir mes résultats";
      if (s.step) return "Reprendre · "+label(s.i);
      if (!s.i) return "6 expressions à retrouver aujourd’hui";
      return s.ready ? "Deux situations à essayer maintenant" :
        "Prochain défi le "+new Date(s.due).toLocaleDateString("fr-CA",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"});
    };
    // Only actions registered by the current practice screen can dispatch.
    let actions,activeWeek,fromPrevious=false;
    const action = (id,fn) => { actions.set(id,fn); return "practice:"+id; };
    function screen(title,back,body,position,mood=position?"thinking":"idle") {
      actions = new Map();
      activeWeek = db.week;
      const heading = position
        ? '<div class="meter"><div class="line"><span>'+esc(title)+'</span><small>'+position[0]+' / '+position[1]+'</small></div>'+
          '<progress aria-label="Progression" max="'+position[1]+'" value="'+position[0]+'"></progress></div>'
        : '<b>'+esc(title)+'</b>';
      // Bind the reaction to the new screen. The old canvas may have just been detached.
      const guide = '<span class="practice-guide" data-reaction="'+mood+'" aria-hidden="true">'+
        '<img class="guide" src="../postcards/'+(mood==="joy"?"joie":"carte")+'.webp" alt=""></span>';
      const left = back ? action("back",back) : "book";
      frame('<header class="focus practice-head">'+B(left,I("ArrowLeft"),"",back?"Retour":"Carnet")+
        guide+heading+B("home",I("X"),"","Retour au voyage")+'</header>'+
        '<main class="practice '+(position?"stage":"stack pad")+'">'+body()+
        '<span id="audioHint" class="small" role="status"></span></main>');
    }
    function entry(w,book=false) {
      const prior = book && previous() && status()?.ready
        ? line("first-check","RotateCcw","Défi de "+esc(data.weeks[0].city),reminder()) : "";
      if (!allowed(w) || vocabularyPairs(w).length < 3) return prior;
      const s = progress && w.week===1 && status();
      const due = s?.i && s.ready;
      const title = due ? "Défi disponible · "+label(s.i) : "Vocabulaire et jeux";
      return book ? prior+line("vocabulary","BookOpen",title,due?reminder():"Retrouve les mots de ton voyage")
        : B("vocabulary",I(due?"RotateCcw":"BookOpen")+title,"second");
    }
    const current = () => data.weeks[db.week-1];
    function menu() {
      const w = current();
      screen(w.city,null,()=>{
        if (!progress) return '<h1>Entraînement</h1>'+p("Ces résultats sont illisibles. Ta sauvegarde reste intacte.","warning");
        const first = w.week===1;
        const s = status();
        const challenge = first ? line(action("challenge",challengeHome),"Compass",
          s?.i && s.ready?"Défi disponible · "+label(s.i):"En situation",reminder()) : "";
        const now = first && s?.i && s.ready;
        return '<h1>À toi de jouer</h1>'+
          (now?challenge:"")+
          lead(action("quick",()=>game(vocabularyTasks(w,data.audio))),"Jeu éclair","Play")+
          '<div>'+line(action("memory",()=>recall(shuffle(vocabularyPairs(w)).slice(0,6),menu)),"BookHeart",
            "De mémoire","Expressions de l’escale")+
          (first ? line(action("topics",themes),"BookOpen","Mes 500 premiers mots",progress.sets.length+" / 100 séries · 20 thèmes")+
            line(action("scene",()=>dialogue(0,false)),"MessageCircle","Rejouer la scène","Deux passages, à ton rythme") : "")+
          (now?"":challenge)+'</div>';
      });
    }

    function plan(pairs,back) {
      const missing=new Map(pairs.filter(([t,fr])=>t && fr && !Object.hasOwn(db.cards,t)));
      if (!missing.size) return p("Tes dates de révision restent les mêmes.","muted");
      return B(action("plan",()=>{
        const message=text=>screen("Révision",back,()=>'<h1>'+esc(text)+'</h1>'+
          lead(action("done",back),"Continuer"));
        if (!currentSave()) return message("Rouvre le voyage pour récupérer ta progression.");
        const cards={...db.cards}, due=Date.now()+DAY;
        for (const [t,fr] of missing) if (!Object.hasOwn(cards,t)) cards[t]={fr,box:0,due};
        const previous=db.cards;
        db.cards=cards;
        save(false);
        if (!currentSave()) {
          db.cards=previous;
          return message("Enregistrement impossible sur cet appareil.");
        }
        screen("Révision",back,()=>'<h1>À demain !</h1>'+
          p("Retrouve tes cartes dans le Carnet sur cet appareil.")+
          lead("book","Voir le Carnet"),null,"proud");
      }),"Ajouter aux révisions · "+missing.size,"second");
    }

    // The first result counts once. Missed cards come back after the round.
    function game(tasks,back=menu) {
      const missed = [];
      function ask(i,repeat=false) {
        const list = repeat ? missed : tasks;
        const task = list[i];
        if (!task) {
          if (!repeat && missed.length) return ask(0,true);
          return screen("Jeu éclair",back,()=>'<h1>Jeu terminé</h1>'+
            p((tasks.length-missed.length)+" / "+tasks.length+" au premier choix.","paper")+
            (missed.length ? '<h2>À retenir</h2>'+
              [...new Map(missed.map(t=>[t.target,t])).values()].map(t=>
                '<div class="recap-item">'+marked(t.target)+p(t.reverse?t.q:t.keys[0])+clip(t.target)+'</div>').join("")+
              B(action("revisit",()=>game(missed,back)),"Rejouer mes erreurs","second") : "")+
            (missed.length ? plan(missed.map(t=>[t.target,t.reverse?t.q:t.keys[0]]),back) : "")+
            lead(action("again",back),"Continuer"),null,missed.length?"encourage":"joy");
        }
        const target = task.target;
        const position = [i+1,list.length];
        const choices = shuffle(task.choices);
        const title = repeat ? "Encore une fois" : "Jeu éclair";
        screen(title,back,()=>p(task.reverse?"Retrouve l’expression":"Choisis le sens","k")+
          '<h1 class="q">'+(task.reverse?esc(task.q):marked(task.q))+'</h1>'+
          (task.voice?clip(task.voice):"")+
          '<div class="options">'+choices.map((x,n)=>B(action("pick"+n,()=>{
            const ok = x === task.keys[0];
            if (!ok && !repeat) missed.push(task);
            screen(title,back,()=>p(ok?"Bien joué !":"À retenir","k")+
              '<h1>'+marked(target)+'</h1>'+p(task.reverse?task.q:task.keys[0],"mission")+clip(target)+
              (!ok?p("Ton choix")+"<div>"+(task.reverse?marked(x):esc(x))+"</div>":"")+
              lead(action("next",()=>ask(i+1,repeat)),"Suite"),position,ok?"encourage":"retry");
          }),task.reverse?marked(x):esc(x),"choice")).join("")+'</div>',position);
      }
      ask(0);
    }
    function themes() {
      screen("Vocabulaire",menu,()=>'<h1>Mes 500 premiers mots</h1>'+
        p("Choisis un thème. Chaque série contient cinq mots ou expressions.")+
        '<div>'+topics.map(({title},t)=>{
          const n = progress.sets.filter(id=>Math.floor(id/5)===t).length;
          return line(action("theme"+t,()=>theme(t)),n===5?"Check":"BookOpen",esc(title),n+" / 5 séries");
        }).join("")+'</div>');
    }
    function theme(t) {
      const {title,pairs} = topics[t];
      screen("Mes 500 premiers mots",themes,()=>'<h1>'+esc(title)+'</h1><div>'+
        Array.from({length:5},(_,i)=>{
          const start=i*blockSize, id=t*5+i, batch=pairs.slice(start,start+blockSize);
          const done=progress.sets.includes(id);
          return line(action("set"+i,()=>recall(batch,()=>theme(t),id)),done?"Check":"Play",
            "Série "+(i+1)+(done?" · revue":""),esc(batch.slice(0,2).map(pair=>pair[1]).join(", "))+"…");
        }).join("")+'</div>');
    }
    function recall(batch,back,id) {
      const ratings = ["Pas du tout","Avec hésitation","Facilement"];
      const again = [];
      function card(i,repeat=false) {
        const list = repeat ? again : batch;
        if (i===list.length) {
          if (!repeat && again.length) return card(0,true);
          if (id !== undefined && !progress.sets.includes(id)) { progress.sets.push(id); store(); }
          return screen("De mémoire",back,()=>'<h1>Série terminée</h1>'+
            p("Faciles au premier tour selon toi · "+(batch.length-again.length)+" / "+batch.length)+
            plan(batch,back)+
            (batch.length>=3 ? lead(action("match",()=>game(vocabularyTasks({lessons:[{terms:batch}]},data.audio),back)),"Jouer avec ces mots"):"")+
            B(action("done",back),"Retour","link"),null,"proud");
        }
        const [target,fr] = list[i];
        const title = repeat?"Deuxième tour":"De mémoire";
        const position=[i+1,list.length];
        function reveal() {
          screen(title,back,()=>p(fr,"k")+'<h1>'+marked(target)+'</h1>'+clip(target)+
            p("L’avais-tu retrouvé ?")+'<div class="options">'+ratings.map((rating,n)=>
              B(action("rate"+n,()=>{
                if (!repeat && n<2) again.push(list[i]);
                card(i+1,repeat);
              }),rating,"choice")).join("")+'</div>',position,"idle");
        }
        screen(title,back,()=>p("En "+language,"k")+'<h1>'+esc(fr)+'</h1>'+
          p("Pense à la réponse ou dis-la à voix haute.")+lead(action("reveal",reveal),"Voir la réponse"),position);
      }
      card(0);
    }
    // Play the complete exchange twice, fading the French cues on the second pass.
    function dialogue(i,repeat) {
      const turn = scene.turns[i];
      if (!turn) return screen("Dialogue",menu,()=>'<h1>'+(repeat?"Scène terminée":"À toi, sans les indices")+'</h1>'+
        p(repeat?"Rejoue la scène en changeant un détail si tu veux.":scene.goal)+
        lead(action("again",()=>dialogue(0,!repeat)),repeat?"Rejouer avec les indices":"Rejouer la scène")+
        B(action("return",menu),"Retour aux jeux","link"),null,repeat?"joy":"encourage");
      function show(model) {
        screen(repeat?"Sans indice":"Avec indices",menu,()=>p(scene.goal,"muted")+
          '<h1 class="q">'+marked(turn.other)+'</h1>'+clip(turn.other)+
          '<div class="practice-reply">'+p("Ta réplique","k")+
          (model ? it(turn.you)+clip(turn.you) : p(repeat?"À toi de répondre.":turn.hint))+'</div>'+
          (!model && !repeat ? p("À voix haute ou dans ta tête. Rien n’est enregistré.","small") : "")+
          (model || repeat ? lead(action("next",()=>dialogue(i+1,repeat)),i+1===scene.turns.length?"Terminer":"Suite"):"")+
          (!model?B(action("model",()=>show(true)),"Voir un exemple",repeat?"link":"primary"):""),[i+1,scene.turns.length],model?"idle":"thinking");
      }
      show(false);
    }

    function challengeHome() {
      const s=status();
      screen("Défis",fromPrevious?null:menu,()=>'<h1>En situation</h1>'+
        p("Retrouve six expressions. Après 7, 14 et 30 jours, choisis quoi dire dans de nouvelles situations.")+
        (s?.ready ? lead(action("start",question),s.step?"Reprendre le défi":s.i?"Essayer deux situations":"Commencer"):s?p(reminder(),"paper"):"")+
        '<dl class="practice-results">'+DAYS.map((day,i)=>{
          const r=progress.rounds[i];
          const elapsed=r?.at ? Math.floor((r.at-progress.rounds[0].at)/DAY) : 0;
          return '<div><dt>'+label(i)+(elapsed>day?" · fait à J+"+elapsed:"")+'</dt><dd>'+
            (r?.at?result(r):r?"En cours":s?.i===i && s.ready?"Disponible":"À venir")+'</dd></div>';
        }).join("")+'</dl>'+
        p("Seul ton premier choix compte. Ces résultats portent sur la reconnaissance des expressions. Ils ne donnent pas de niveau CECR.","muted"));
    }
    function question() {
      const s=status();
      if (!s?.ready) return challengeHome();
      const {i,step} = s;
      const q = i ? scene.checks[i-1][step] : scene.checks.flat()[step];
      const correct=q.options[0];
      // Avoid reusing the same trio of options on the delayed check.
      const choices = i ? q.options : [correct,...shuffle(scene.checks.flat()
        .map(item=>item.options[0]).filter(item=>item!==correct)).slice(0,2)];
      const title=label(i), position=[step+1,LENGTHS[i]];
      function answer(x) {
        const next = status();
        if (!next?.ready || next.i!==i || next.step!==step) return challengeHome();
        const round = progress.rounds[i] ??= {answers:[]};
        round.answers.push(x===correct);
        const finished = round.answers.length===LENGTHS[i];
        if (finished) round.at=Date.now();
        store();
        screen(title,challengeHome,()=>p(x===correct?"Bien joué !":"À retenir","k")+
          '<h1 class="q">'+marked(correct)+'</h1>'+clip(correct)+p(i?q.why:q.meaning)+
          (finished?p("Premiers choix réussis · "+result(round),"paper"):"")+
          lead(action("next",finished?challengeHome:question),finished?"Voir mes résultats":"Suite"),position,x===correct?"encourage":"retry");
      }
      screen(title,challengeHome,()=>p(i?"Que dirais-tu ?":"Choisis l’expression","k")+
        '<h1 class="q">'+esc(i?q.cue:q.meaning)+'</h1><div class="options">'+
        shuffle(choices).map((x,n)=>B(action("pick"+n,()=>answer(x)),marked(x),"choice")).join("")+'</div>',position);
    }
    function handle(cmd,arg,w) {
      if (cmd==="first-check") {
        if (previous() && status()?.ready) {
          fromPrevious=true;
          enter();
          challengeHome();
        }
      } else if (cmd==="vocabulary") {
        if (allowed(w)) {
          fromPrevious=false;
          enter();
          menu();
        }
      } else if (cmd==="practice") {
        if (db.week===activeWeek && (fromPrevious ? previous() : allowed(w))) actions?.get(arg)?.();
      } else return false;
      return true;
    }
    function lesson(w,n) {
      if (!allowed(w)) return true;
      const pairs=w.lessons?.[n]?.terms;
      if (!pairs?.length) return true;
      fromPrevious=false;
      enter();
      if (!progress) { menu(); return true; }
      recall(shuffle(pairs),menu);
      return true;
    }
    return {entry,handle,lesson,allowed};
  }
  window.yoPractice={create,readProgress,schedule};
})();
