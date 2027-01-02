// Local speaking practice. The game never writes a lesson, review or ticket.
(() => {
  "use strict";
  // Only the public first stop has scripted scenes. All other stops draw their
  // own recorded lines from the course already loaded on this device.
  const scenes = {
    "bologne": [
      ["Mi chiamo Nina.", "Au café", "Tu joues Nina. Présente-toi au groupe."],
      ["Come ti chiami?", "À la première rencontre", "Une personne se joint à vous. Demande-lui son prénom."],
      ["Sono di Montréal.", "Sous les portiques", "On te demande d’où tu viens. Réponds que tu es de Montréal."],
      ["Puoi ripetere più lentamente?", "Sur la place", "Ton ami parle très vite. Demande-lui de répéter plus lentement."],
      ["Di dove sei?", "Dans le train", "Ton voisin de siège te parle de son voyage. Demande-lui d’où il vient en le tutoyant."],
      ["Sono di Québec.", "À l’auberge", "On te demande ta ville d’origine. Dis que tu viens de la ville de Québec."],
      ["Come si scrive?", "Au comptoir des billets", "Tu veux noter le nom de ton arrêt. Demande comment ça s’écrit."],
      ["Sto bene, grazie.", "Au déjeuner", "Luca te demande comment tu vas. Dis que tu vas bien et remercie-le."],
      ["Sto così così.", "Après le vol", "Nina te demande comment tu vas. Réponds que ça va comme ci, comme ça."],
      ["Può ripetere, per favore?", "À la réception", "Tu as mal entendu le numéro de ta chambre. Demande de répéter en disant « s’il vous plaît »."],
      ["Ciao, ti chiami Marta?", "Au point de rencontre", "Salue la personne qui t’attend et demande-lui si elle s’appelle Marta."],
      ["La mia amica si chiama Marta.", "Chez tes hôtes", "Tes hôtes veulent connaître le prénom de ton amie. Dis que ton amie s’appelle Marta."],
      ["Piove. Dove sei?", "Sous l’averse", "Luca tarde à arriver. Dis-lui qu’il pleut, puis demande-lui où il est."],
      ["Sono sotto i portici.", "À l’abri", "Nina te cherche sur la place. Dis-lui que tu es sous les portiques."],
      ["Ho i biglietti.", "À l’entrée du cinéma", "Tes amis fouillent dans leurs poches. Rassure-les en disant que tu as les billets."],
      ["Chi ha i biglietti?", "Avant le spectacle", "Il faut montrer les billets pour entrer. Demande au groupe qui les a."],
      ["Ci vediamo qui?", "À la sortie de la gare", "Tu montres l’entrée à Luca. Demande-lui si vous vous retrouvez ici."],
      ["Sono in piazza.", "Au téléphone", "Ton amie t’attend au café. Dis-lui que tu es sur la place."],
      ["Nina è sotto i portici.", "Près des deux tours", "Luca cherche Nina. Dis-lui que Nina est sous les portiques."],
      ["Mi piace il cinema.", "En soirée", "Tes amis parlent de leurs loisirs. Dis que tu aimes le cinéma."],
      ["Sei allo stadio?", "Avant le match", "Tu cherches Luca parmi les partisans. Demande-lui s’il est au stade."],
      ["Sono allo stadio.", "Dans les gradins", "Ton amie te téléphone. Dis-lui que tu es au stade."],
      ["Se piove, andiamo al museo.", "La météo change", "Propose un plan au groupe. Commence par « S’il pleut » et suggère d’aller au musée."],
      ["Io non vado al museo.", "Deux sorties au choix", "Tes amis partent au musée. Insiste sur ton choix en disant « Moi, je ne vais pas au musée »."]
    ],
    "montevideo": [
      ["¿Y vos, cómo te llamás?", "Devant le Palacio Salvo", "Tu viens de te présenter. À ton tour, demande à ton voisin comment il s’appelle."],
      ["¿Y vos, dónde vivís?", "Sur la place", "Tu as dit où tu habitais. Retourne la question à ton amie."],
      ["¿Tenés tiempo mañana?", "Après la visite", "Tu veux revoir ton ami. Demande-lui s’il a du temps demain."],
      ["¿Podés hablar un poco más despacio?", "Dans la rue", "Tu perds le fil. Demande à ton amie de parler un peu plus lentement."],
      ["Hola, buen día.", "Dans le taxi", "Salue le chauffeur et souhaite-lui une bonne journée."],
      ["Me llamo Ana. Soy de Canadá.", "Le message d’Ana", "Reconstitue les mots d’Ana. Elle dit son prénom, puis qu’elle vient du Canada."],
      ["Estoy en la puerta del Palacio Salvo.", "Au téléphone", "Ton guide te cherche. Dis-lui que tu es à la porte du Palacio Salvo."],
      ["En el centro", "Plaza Independencia", "Où se trouve le monument sur la place ? Réponds brièvement « Au centre »."],
      ["En la esquina", "À la sortie de l’hôtel", "Ton amie te demande où l’attendre. Réponds en trois mots « Au coin »."],
      ["José Gervasio Artigas.", "Devant le monument", "Qui est représenté ici ? Donne le nom complet du général Artigas, prénoms d’abord."],
      ["¿Qué avenida empieza en la esquina del Palacio?", "En visite guidée", "Demande à la guide quelle avenue commence au coin du palais."],
      ["Avenida 18 de Julio.", "Dans l’autobus", "On te demande le nom de l’avenue. Réponds « Avenue du 18 juillet »."]
    ]
  };
  const size = 3;
  // Visit transfers must use the same first-stop models as the game.
  function modelWords(data,text,cue) {
    if (typeof text!=="string" || typeof cue!=="string" || !cue.trim()) return null;
    const id=data.audio?.[text];
    if (!Number.isInteger(id) || !data.tracks?.[id]) return null;
    const words=text.trim().split(/\s+/);
    return words.length>=3 && words.length<=8 ? words : null;
  }
  function reviewTracks(city,data) {
    return (scenes[city] || []).filter(([text,,cue])=>modelWords(data,text,cue)).map(([text])=>data.audio[text]);
  }
  function create({city,data,db,save,currentSave,frame,B,I,esc,p,line,lead,player,shuffle,enter,book}) {
    const lang = city==="bologne" ? "it" : "es";
    const marked = text => '<span lang="'+lang+'">'+esc(text)+'</span>';
    const allowed = w => !!w && w===data.weeks[db.week-1] && db.week===w.week &&
      window.yoJourney.validTicket(data,w.week) && (w.week===1 || !!db.seals[w.week-1]) &&
      (!data.tickets?.[w.week] || !!db.log[w.week+"-0"]);
    function items(w) {
      const pool = new Map();
      function add(text,setting,cue) {
        const words = modelWords(data,text,cue);
        if (!words || pool.has(text)) return;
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
    // A bit per completed day. A new slip in a later lesson can bring a
    // mastered line back. No personal text, grades or review dates are read.
    function lessonMisses(w) {
      const missed = new Map();
      const days = data.semester?.[w.week-1] || (w.week===1 && data.sessions);
      if (!Array.isArray(days)) return missed;
      days.forEach((raw,j)=>{
        const record = db.log[w.week+"-"+j];
        if (!record?.done || !Array.isArray(raw) || !Array.isArray(record.missed)) return;
        if (record.wordEdition===1 && !window.yoWordPlay) return;
        const steps = record.wordEdition===1 ? window.yoWordPlay.activities(data,city,w.week,j,raw) : raw;
        if (record.i!==steps.length) return;
        steps.forEach((s,k)=>{
          if (s.kind==="note" || (!record.missed.includes(k) && record.help?.[k]!==true)) return;
          const key = s.keys?.[0];
          if (!key) return;
          const target = s.frame?.includes("___") ? s.frame.replace("___",key) : key;
          missed.set(target,(missed.get(target)||0) | (1<<j));
        });
      });
      return missed;
    }

    // Oldest first. Each row holds a local audio index, the lesson days
    // already accounted for, and a flag for a retry without a starting word.
    // Keep this small and inside the existing learner + city partition.
    const memory = new Map();
    let temporary = false;
    function plan(w,pool) {
      const misses = lessonMisses(w);
      const byTrack = new Map(pool.map(item=>[data.audio[item.text],item]));
      const history = new Map();
      const rows = memory.get(w.week) || db.production?.[w.week];
      if (Array.isArray(rows)) for (const row of rows.slice(-pool.length)) {
        if (!Array.isArray(row) || row.length!==3) continue;
        const [track,days,again] = row;
        if (byTrack.has(track) && Number.isInteger(days) && days>=0 && days<32 && (again===0 || again===1)) {
          history.set(track,row);
        }
      }
      const seen = [...history.keys()].map(track=>byTrack.get(track));
      const fresh = shuffle(pool.filter(item=>!history.has(data.audio[item.text])));
      const revisit = item=>{
        const row = history.get(data.audio[item.text]);
        return !!(row?.[2] || ((misses.get(item.text)||0) & ~(row?.[1]||0)));
      };
      const priority = [...seen,...fresh].filter(revisit);
      const rest = fresh.filter(item=>!revisit(item));
      const solved = seen.filter(item=>!revisit(item));
      // Leave room for a fresh situation, even after a difficult round.
      const focus = priority.slice(0,rest.length ? size-1 : size);
      const set = [...focus,...rest].slice(0,size);
      // Sample the least recent choices when a stop is exhausted. A small
      // stop with just three models must still vary their order.
      if (set.length<size) {
        const older = solved.slice(0,Math.max(size-set.length,solved.length-size));
        set.push(...shuffle(older).slice(0,size-set.length));
      }
      function record(item,assisted) {
        const id = data.audio[item.text];
        history.delete(id);
        history.set(id,[id,misses.get(item.text)||0,assisted?1:0]);
        const rows = [...history.values()];
        memory.set(w.week,rows);
        if (!save || !currentSave?.()) { temporary=true; return; }
        const previous = db.production;
        const next = {...previous,[w.week]:rows};
        const json = JSON.stringify({...db,production:next});
        if (json.length>=495000 || JSON.stringify(json).length>=530000) { temporary=true; return; }
        db.production=next;
        save(false,false);
        temporary=!currentSave();
        if (temporary) {
          if (previous===undefined) delete db.production;
          else db.production=previous;
        }
      }
      return {set,record,priority,seen};
    }
    function entry(w,compact=false) {
      if (!allowed(w)) return "";
      const pool = items(w);
      if (pool.length<size) return "";
      if (compact) return B("production",I("MessageCircle")+"À toi de répondre","second");
      const {set,priority} = plan(w,pool);
      const n = set.filter(item=>priority.includes(item)).length;
      return line("production","MessageCircle","À toi de répondre",
        n ? "3 répliques, dont "+n+" à reprendre" : "3 répliques à composer en touchant les mots");
    }

    let active, actions, total;
    const reset = () => { active=actions=undefined; };
    function screen(index,mood,body) {
      actions = new Map();
      const guide = '<span class="practice-guide" data-reaction="'+mood+'" aria-hidden="true">'+
        '<img class="guide" alt="" src="../postcards/'+(mood==="joy"?"joie":"carte")+'.webp"></span>';
      frame('<header class="focus practice-head">'+B("book",I("ArrowLeft"),"","Carnet")+guide+
        '<div class="meter"><div class="line"><span>À toi de répondre</span><small>'+index+' / '+total+'</small></div>'+
        '<progress aria-label="Réplique" max="'+total+'" value="'+index+'"></progress></div>'+
        B("home",I("X"),"","Retour au voyage")+'</header><main class="practice stage production">'+body()+
        '<span id="audioHint" class="small" role="status"></span></main>');
    }
    function on(id,fn) {
      const key = "prod-"+id;
      actions.set(key,fn);
      return key;
    }
    function start(w,missed) {
      const pool = items(w);
      if (pool.length<size) return;
      const {set,record,priority,seen} = plan(w,pool);
      const round = missed ? missed.map(old=>pool.find(x=>x.text===old.text)).filter(Boolean) : set;
      if (!round.length) return;
      active=w;
      enter();
      total=round.length;
      const retry = [];
      function finish() {
        const count = retry.length;
        const heading = !missed ? "Trois répliques en poche !" : count ? "Encore un peu de pratique ?" :
          total===1 ? "Tu l’as retrouvée !" : "Tu les as retrouvées !";
        const label = count===1 ? "Reprendre ma réplique" : "Reprendre mes "+count+" répliques";
        screen(total,count?"encourage":"joy",()=>'<h1>'+heading+'</h1>'+
          p((total-count)+" sur "+total+" au premier essai, sans indice demandé.","mission")+
          (temporary ? p("La reprise reste disponible jusqu’à la fermeture du voyage.","small") : "")+
          (count ? lead(on("retry",()=>start(w,retry)),label,"RotateCcw")+
            B(on("again",()=>start(w)),"Nouvelle série","second")+
            p("À redire de mémoire","k")+retry.map(item=>
              '<div class="practice-reply">'+p(item.cue)+'<b>'+marked(item.text)+'</b>'+player(item.text)+'</div>').join("") :
            p(total===1?"Redis la réplique à voix haute.":"Redis les répliques à voix haute.")+
            lead(on("again",()=>start(w)),"Nouvelle série","RotateCcw"))+
          B("book","Retour au carnet","link"));
      }
      function turn(i) {
        if (i===total) return finish();
        const item = round[i];
        const {words,setting,cue,text} = item;
        const targeted = priority.includes(item) || !!missed;
        // Fade help within a round and suppress automatic cues on return.
        // The learner can always ask for the next word.
        const level = targeted || seen.includes(item) ? 2 : i;
        const given = level===0 ? 1 : 0;
        const extras = shuffle([...new Set(pool.flatMap(x=>x.words))].filter(s=>!words.includes(s))).slice(0,level);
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
        ][level]+[""," Un mot est en trop."," Deux mots sont en trop."][extras.length];
        function edit(message="",mood="thinking") {
          screen(i+1,mood,()=>p((targeted?"À reprendre · ":"")+setting,"k")+'<h1 class="q">'+esc(cue)+'</h1>'+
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
        function mark() {
          if (!assisted) record(item,true);
          assisted=true;
        }
        function hint() {
          if (complete()) return;
          mark();
          const n=mismatch();
          picked.splice(n-given);
          picked.push(tiles.findIndex((t,k)=>t===words[n] && !picked.includes(k)));
          edit(complete()?"La réplique est complète. Vérifie-la pour l’écouter.":"Voici le début de la réplique. À toi de continuer.","encourage");
        }
        function check() {
          if (!complete()) return;
          const n=mismatch();
          if (n>=0) {
            mark();
            const wrong=answer()[n];
            picked.splice(n-given);
            edit("Dans le modèle, « "+wrong+" » ne vient pas "+(n?"ici. Garde ce début et reprends la suite.":"en premier. Essaie un autre début."),"retry");
            return;
          }
          if (assisted) retry.push(item);
          else record(item,false);
          screen(i+1,"proud",()=>p(setting,"k")+'<h1>Bien joué !</h1>'+p(cue)+
            '<div class="recap-answer">'+marked(text)+'</div>'+player(text)+
            p("Écoute, puis redis la réplique à voix haute.","muted")+
            lead(on("next",()=>turn(i+1)),i===total-1?"Voir le bilan":"Réplique suivante"));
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
  window.yoProduction={create,reviewTracks};
})();
