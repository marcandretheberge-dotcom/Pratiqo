// Optional, in-memory practice. The game never writes a lesson, review or ticket.
(() => {
  "use strict";
  // Only the public first stop has scripted scenes. All other stops draw their
  // own recorded lines from the course already loaded on this device.
  const scenes = {
    bologne: [
      ["Mi chiamo Nina.", "Au café", "Tu joues Nina. Présente-toi au groupe."],
      ["Come ti chiami?", "À la première rencontre", "Une personne se joint à vous. Demande-lui son prénom."],
      ["Sono di Montréal.", "Sous les portiques", "On te demande d’où tu viens. Réponds que tu es de Montréal."],
      ["Puoi ripetere più lentamente?", "Sur la place", "Ton ami parle très vite. Demande-lui de répéter plus lentement."],
    ],
    montevideo: [
      ["¿Y vos, cómo te llamás?", "Devant le Palacio Salvo", "Tu viens de te présenter. À ton tour, demande à ton voisin comment il s’appelle."],
      ["¿Y vos, dónde vivís?", "Sur la place", "Tu as dit où tu habitais. Retourne la question à ton amie."],
      ["¿Tenés tiempo mañana?", "Après la visite", "Tu veux revoir ton ami. Demande-lui s’il a du temps demain."],
      ["¿Podés hablar un poco más despacio?", "Dans la rue", "Tu perds le fil. Demande à ton amie de parler un peu plus lentement."],
    ],
  };
  const size = 3;
  function create({city,data,db,frame,B,I,esc,p,line,lead,player,shuffle,enter,book}) {
    const lang = city==="bologne" ? "it" : "es";
    const marked = text => '<span lang="'+lang+'">'+esc(text)+'</span>';
    const recorded = text => Number.isInteger(data.audio?.[text]) && !!data.tracks?.[data.audio[text]];
    const allowed = w => !!w && w===data.weeks[db.week-1] && db.week===w.week &&
      window.yoJourney.validTicket(data,w.week) && (w.week===1 || !!db.seals[w.week-1]) &&
      (!data.tickets?.[w.week] || !!db.log[w.week+"-0"]);
    function items(w) {
      const pool = new Map();
      function add(text,setting,cue) {
        if (typeof text!=="string" || typeof cue!=="string" || !cue.trim() || !recorded(text)) return;
        const words = text.trim().split(/\s+/);
        if (words.length<3 || words.length>8 || pool.has(text)) return;
        pool.set(text,{text,words,setting:setting || w.city,cue});
      }
      if (w.week===1) {
        for (const scene of scenes[city] || []) add(...scene);
      } else if (w.project) {
        for (const s of data.semester?.[w.week-1]?.flat() || []) {
          if (s.phrase===true) add(s.keys?.[0],s.lesson,s.q);
        }
      } else {
        for (const lesson of w.lessons || []) {
          for (const [text,fr] of lesson.terms) add(text,lesson.title,fr);
        }
      }
      return [...pool.values()];
    }
    function entry(w,compact=false) {
      if (!allowed(w) || items(w).length<size) return "";
      return compact ? B("production",I("MessageCircle")+"À toi de répondre","second") :
        line("production","MessageCircle","À toi de répondre","3 répliques à composer en touchant les mots");
    }

    let active, actions;
    const reset = () => { active=actions=undefined; };
    function screen(index,mood,body) {
      actions = new Map();
      const guide = '<span class="practice-guide" data-reaction="'+mood+'" aria-hidden="true">'+
        '<img class="guide" alt="" src="../postcards/'+(mood==="joy"?"joie":"carte")+'.webp"></span>';
      frame('<header class="focus practice-head">'+B("book",I("ArrowLeft"),"","Carnet")+guide+
        '<div class="meter"><div class="line"><span>À toi de répondre</span><small>'+index+' / '+size+'</small></div>'+
        '<progress aria-label="Réplique" max="'+size+'" value="'+index+'"></progress></div>'+
        B("home",I("X"),"","Retour au voyage")+'</header><main class="practice stage production">'+body()+
        '<span id="audioHint" class="small" role="status"></span></main>');
    }
    function on(id,fn) {
      const key = "prod-"+id;
      actions.set(key,fn);
      return key;
    }
    function start(w) {
      const pool = items(w);
      if (pool.length<size) return;
      active=w;
      enter();
      const set = shuffle(pool).slice(0,size);
      const retry = [];
      function finish() {
        screen(size,"joy",()=>'<h1>Trois répliques en poche !</h1>'+
          p((size-retry.length)+" sur "+size+" au premier essai, sans indice demandé.","mission")+
          (retry.length ? p("À redire de mémoire","k")+retry.map(item=>
            '<div class="practice-reply">'+p(item.cue)+'<b>'+marked(item.text)+'</b>'+player(item.text)+'</div>').join("") :
            p("Essaie maintenant de redire les trois répliques à voix haute."))+
          lead(on("again",()=>start(w)),"Rejouer","RotateCcw")+B("book","Retour au carnet","link"));
      }
      function turn(i) {
        if (i===size) return finish();
        const item = set[i];
        const {words,setting,cue,text} = item;
        // Begin with the first word, then just its initial, then no opening cue.
        // Keep distinct tile identities even when a word appears twice.
        const given = i===0 ? 1 : 0;
        const extras = shuffle([...new Set(pool.flatMap(x=>x.words))].filter(s=>!words.includes(s))).slice(0,i);
        const tiles = shuffle([...words.slice(given),...extras]);
        const picked = [];
        let assisted = false;
        const answer = () => [...words.slice(0,given),...picked.map(n=>tiles[n])];
        const complete = () => answer().length===words.length;
        const mismatch = () => words.findIndex((word,n)=>answer()[n]!==word);
        const initial = words[0].match(/^[¿¡]?./u)[0];
        const instruction = [
          "Le premier mot est donné. Touche les mots dans l’ordre.",
          "La réplique commence par « "+initial+"… ».",
          "Compose la réplique de mémoire.",
        ][i]+[""," Un mot est en trop."," Deux mots sont en trop."][extras.length];
        function edit(message="",mood="thinking") {
          screen(i+1,mood,()=>p(setting,"k")+'<h1 class="q">'+esc(cue)+'</h1>'+
            p(message || instruction,message?"paper":"muted")+
            '<div class="reply"><div class="answer"><span lang="'+lang+'" aria-live="polite"></span>'+
            B(on("undo",()=>{picked.pop();refresh();}),I("Undo2"),"","Retirer le dernier mot")+'</div>'+
            '<div class="bank">'+tiles.map((word,n)=>B(on("tile:"+n,()=>{
              if (complete() || picked.includes(n)) return;
              picked.push(n);
              refresh();
            }),marked(word),"choice")).join("")+'</div></div>'+
            '<div class="line"><small class="count"></small>'+B(on("hint",hint),I("CircleHelp")+"Mot suivant","link")+'</div>'+
            lead(on("check",check),"Vérifier","Check"));
          refresh();
        }
        // Keep the bank still while tapping, including when the same word occurs twice.
        function refresh() {
          const main = document.querySelector("main.production");
          main.querySelector(".answer span").textContent=answer().join(" ");
          main.querySelector(".count").textContent=answer().length+" / "+words.length+" mots";
          main.querySelectorAll(".bank button").forEach((button,n)=>button.disabled=picked.includes(n) || complete());
          main.querySelector('[data-act="prod-undo"]').disabled=!picked.length;
          main.querySelector('[data-act="prod-check"]').disabled=!complete();
          main.querySelector('[data-act="prod-hint"]').disabled=complete();
        }
        function hint() {
          if (complete()) return;
          assisted=true;
          const n=mismatch();
          picked.splice(n-given);
          picked.push(tiles.findIndex((t,k)=>t===words[n] && !picked.includes(k)));
          edit(complete()?"La réplique est complète. Vérifie-la pour l’écouter.":"Voici le début de la réplique. À toi de continuer.","encourage");
        }
        function check() {
          if (!complete()) return;
          const n=mismatch();
          if (n>=0) {
            assisted=true;
            const wrong=answer()[n];
            picked.splice(n-given);
            edit("Dans le modèle, « "+wrong+" » ne vient pas "+(n?"ici. Garde ce début et reprends la suite.":"en premier. Essaie un autre début."),"retry");
            return;
          }
          if (assisted) retry.push(item);
          screen(i+1,"proud",()=>p(setting,"k")+'<h1>Bien joué !</h1>'+p(cue)+
            '<div class="recap-answer">'+marked(text)+'</div>'+player(text)+
            p("Écoute, puis redis la réplique à voix haute.","muted")+
            lead(on("next",()=>turn(i+1)),i===size-1?"Voir le bilan":"Réplique suivante"));
        }
        edit();
      }
      turn(0);
    }
    function handle(cmd,arg,w) {
      if (cmd!=="production" && !cmd.startsWith("prod-")) return false;
      if (!allowed(w)) {
        if (active) { reset(); book(); }
        return true;
      }
      if (cmd==="production" && arg===undefined) start(w);
      else if (active===w) actions?.get(cmd+(arg===undefined?"":":"+arg))?.();
      return true;
    }
    return {entry,handle,reset};
  }
  window.yoProduction={create};
})();
