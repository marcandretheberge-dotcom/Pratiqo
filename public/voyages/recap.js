(() => {
  "use strict";
  // Records are keyed by the first authored answer. Last field overrides a raw map or track ID.
  const prompts = {
    bologne: {
      "Nina": ["Reconnaître un prénom", "Écoute la présentation. Quel prénom entends-tu ?", "Lina", "Mina"],
      "Mi chiamo Alex.": ["Se présenter", "Tu joues Alex. Comment donnes-tu ton prénom à Nina ?", "Ti chiami Alex.", "Si chiama Alex."],
      "Sono di Montréal.": ["Dire d’où l’on vient", "Tu viens de Montréal. Quelle réponse donne ton origine ?", "Sono a Montréal.", "Vado a Montréal."],
      "A": ["Trouver le rendez-vous", "Nina propose « Ci vediamo sotto i portici ». Où l’attends-tu ?", "Devant les tours", "Dans le musée", "Sous les portiques"],
      "Sono sotto i portici.": ["Dire où l’on est", "Il pleut. Dis à Nina que tu es sous les portiques.", "Sono davanti al museo.", "Vado sotto i portici."],
      "Mi chiamo Alex. Sono sotto i portici.": ["Donner deux renseignements", "Tu es Alex. Donne ton prénom et précise que tu es sous les portiques.", "Mi chiamo Alex. Sono al museo.", "Si chiama Alex. È sotto i portici."],
      "Bien, merci.": ["Comprendre une réponse", "Écoute la fin de la conversation. Comment va la personne qui répond ?", "Pas très bien.", "Elle ne le dit pas."],
      "Sto bene, grazie.": ["Répondre à une salutation", "Nina demande « Come stai? ». Tu vas bien et tu la remercies.", "Non sto bene, grazie.", "Sto male, grazie."],
      "Montréal": ["Reconnaître une origine", "Écoute la dernière réplique, celle de Luca. De quelle ville vient-il ?", "Bologne", "Québec"],
      "Musée Morandi": ["Transmettre une destination", "Nina annonce « Andiamo al Museo Morandi ». Quel lieu indiques-tu au groupe ?", "Musée de la musique", "Musée Marconi"],
      "Dove sei adesso?": ["Demander une position", "Tu cherches Nina. Demande où elle est en précisant « maintenant ».", "Di dove sei?", "Dove vai adesso?"],
      "Sono di Québec.": ["Dire d’où l’on vient", "Tu es de Québec. Quelle phrase donne ton origine ?", "Sono a Québec.", "Vado a Québec."],
      "Dove sei?": ["Demander une position", "Nina t’attend. Comment lui demandes-tu où elle est ?", "Di dove sei?", "Dove vai?"],
      "Di dove sei?": ["Demander une origine", "Tu rencontres Nina. Demande-lui d’où elle vient.", "Dove sei?", "Dove abiti?"],
      "Buongiorno, Nina!": ["Saluer le matin", "Tu arrives au café le matin. Souhaite le bonjour à Nina.", "Buonasera, Nina!", "Arrivederci, Nina!"],
      "Arrivederci!": ["Prendre congé", "Lina quitte le café. Quelle formule signifie « Au revoir » ?", "Prego!", "Buongiorno!"],
      "ti chiami": ["Tutoyer une amie", "Tu parles à Nina. Complète « Come … ? » en la tutoyant.", "mi chiamo", "si chiama"],
      "si chiama": ["Présenter une amie", "Tu présentes Lina à Yoppo. Complète « La mia amica … Lina ».", "ti chiami", "mi chiamo"],
      "si": ["Nommer un événement", "Quel mot complète « Il festival … chiama Bologna Jazz » ?", "ti", "mi"],
      "Ti chiami Luca?": ["Vérifier un prénom", "Tu tutoies ton voisin. Demande-lui s’il s’appelle Luca.", "Si chiama Luca?", "Mi chiamo Luca?"],
      "Come si chiama?": ["Vouvoyer une personne", "À l’accueil, demande son nom à une inconnue en la vouvoyant.", "Come ti chiami?", "Come mi chiamo?"],
      "Sono canadese.": ["Dire sa nationalité", "Ton badge indique le Canada. Présente ta nationalité.", "Sei canadese.", "Sono in Canada."],
      "Due torri.": ["Compter des monuments", "Comment dis-tu « deux tours » à ton groupe ?", "Due porte.", "Tre torri."],
      "museo": ["Nommer un lieu", "Tu es au musée Morandi. Complète « Sono al … Morandi ».", "cinema", "bar"],
      "Sei allo stadio?": ["Vérifier une position", "Demande à Luca s’il est au stade en ce moment.", "Vai allo stadio?", "Sei al museo?"],
      "Sono allo stadio.": ["Dire où l’on est", "Tu es déjà au stade. Quelle phrase donne ta position ?", "Vado allo stadio.", "Sono al museo."],
      "Sono italiano.": ["Dire sa nationalité", "Tu joues Luca. Dis que tu es italien.", "Sono in Italia.", "Sei italiano."],
      "De répéter.": ["Comprendre une demande", "Écoute la scène. Que demande Lina à Yoppo ?", "De traduire.", "D’écrire un mot."],
      "Può ripetere, per favore?": ["Demander de répéter", "À l’accueil, demande de répéter en vouvoyant la personne.", "Puoi ripetere, per favore?", "Può scriverlo, per favore?"],
      "Au musée Morandi": ["Repérer le lieu final", "Yoppo écrit « Prima sotto i portici. Poi vi aspetto al Museo Morandi ». Où finit le trajet ?", "Sous les portiques", "Au stade"],
      "Io non vado al museo.": ["Exprimer une négation", "Tes amis vont au musée. Dis que tu n’y vas pas.", "Io vado al museo.", "Io non sono al museo."],
      "Nina è sotto i portici.": ["Situer une personne", "Nina est sous les portiques. Donne sa position à Luca.", "Nina va sotto i portici.", "Nina è al museo."],
      "Ho trent’anni.": ["Dire son âge", "Ton badge indique 30 ans. Que réponds-tu à Nina ?", "Ho tredici anni.", "Ho vent’anni."]
    },
    montevideo: {
      "Ana": ["Reconnaître un prénom", "Écoute la voyageuse. Quel prénom donne-t-elle ?", "Alma", "Luz"],
      "Hola, buen día.": ["Saluer le matin", "Écoute Yoppo et retrouve sa formule exacte pour dire bonjour.", "Hola, buenas noches.", "Hola, buenas tardes."],
      "Me llamo Leo. Soy de México.": ["Se présenter", "Tu joues Leo. Donne ton prénom et précise que tu viens du Mexique.", "Me llamo Leo. Estoy en México.", "Me llamo Leo. Soy de Canadá."],
      "Hola, me llamo Leo.": ["Saluer et se présenter", "Tu joues Leo. Salue Ana et donne ton prénom.", "Hola, te llamás Leo.", "Hola, se llama Leo."],
      "2": ["Repérer une position", "Écoute les trois pistes. Laquelle indique où la personne attend ?", "Piste 1", "Piste 3", "Piste 2"],
      "Ana, ¿sos de Canadá?": ["Vérifier une origine", "Tu parles à Ana avec « vos ». Demande-lui si elle vient du Canada.", "Ana, ¿estás en Canadá?", "Ana, ¿vivís en Canadá?"],
      "Me llamo Leo.": ["Donner son prénom", "Tu joues Leo. Ana te demande ton prénom.", "Te llamás Leo.", "Se llama Leo."],
      "Soy de México.": ["Dire d’où l’on vient", "Ton pays d’origine est le Mexique. Comment le dis-tu ?", "Estoy en México.", "Voy a México."],
      "la puerta": ["Repérer le lieu", "Écoute Yoppo. Quel lieu donne-t-il pour le rendez-vous ?", "la plaza", "la torre"],
      "Me llamo Leo. Estoy en la puerta.": ["Donner deux renseignements", "Tu joues Leo. Donne ton prénom et précise que tu es à la porte.", "Me llamo Leo. Estoy en la plaza.", "Me llamo Leo. Voy a la puerta."],
      "À la porte du palais": ["Trouver le rendez-vous", "On te dit « Estoy en la puerta del palacio ». Où est le rendez-vous ?", "Au centre de la place", "À la porte du musée"],
      "¿Dónde estás?": ["Demander une position", "Tu cherches Ana. Demande-lui où elle est en ce moment.", "¿Dónde vivís?", "¿De dónde sos?"],
      "Ya voy": ["Annoncer son arrivée", "Ana t’attend à la porte. Réponds « J’arrive ! ».", "Ya estoy", "Ya llegué"],
      "el tambor": ["Reconnaître un instrument", "Écoute la dernière piste. Quel instrument entends-tu nommer au singulier ?", "los tambores", "el trombón"],
      "Musée Torres García": ["Transmettre une destination", "Dans la première piste, quel musée le groupe va-t-il visiter ?", "Musée Torres Ríos", "Musée Morandi"],
      "Mirá el museo.": ["Attirer le regard", "Tu parles à Ana avec « vos ». Invite-la à regarder le musée.", "Mirá el cuadro.", "Buscá el museo."],
      "Escuchá el tambor.": ["Inviter à écouter", "Un seul tambour joue. Invite Ana à l’écouter.", "Escuchá los tambores.", "Mirá el tambor."],
      "¿Dónde vivís?": ["Demander où l’on habite", "Ana parle de son quartier. Demande-lui où elle habite.", "¿Dónde estás?", "¿De dónde sos?"],
      "Estoy": ["Dire où l’on est", "Tu es de passage sur la place. Complète « … en la plaza ahora » à la première personne.", "Soy", "Estás"],
      "Vivo en": ["Dire où l’on habite", "Montréal est ta ville de résidence. Complète « … Montréal » avec le verbe vivir.", "Vivís en", "Soy de"],
      "Vivís": ["Employer vos", "Avec « vos », demande à Ana si elle habite à Montevideo. Complète « ¿… en Montevideo? ».", "Vivo", "Vive"],
      "dernière": ["Repérer l’accent tonique", "Écoute vivís, tenés et podés. Quelle syllabe est accentuée dans les trois verbes ?", "première", "aucune"],
      "Vivo en Lima.": ["Dire où l’on habite", "Tu joues Sol, qui habite à Lima. Que réponds-tu à « ¿Dónde vivís? » ?", "Vivo en Montevideo.", "Vivís en Lima."],
      "¿Tenés tiempo hoy?": ["Demander une disponibilité", "Avec « vos », demande à Sol si elle a du temps aujourd’hui.", "¿Tenés tiempo mañana?", "¿Tengo tiempo hoy?"],
      "¿Podés repetir?": ["Demander de répéter", "Tu parles à Elena avec « vos ». Demande-lui si elle peut répéter.", "¿Podés escribirlo?", "¿Puedo repetir?"],
      "Mi apellido es Paz.": ["Donner son nom de famille", "Ton nom de famille est Paz. Comment le précises-tu au comptoir ?", "Mi nombre de pila es Paz.", "Tu apellido es Paz."],
      "Parque Batlle": ["Repérer un lieu sur un plan", "Leo lit « El estadio está en el Parque Batlle ». Quel nom de parc doit-il chercher ?", "Parque Rodó", "Parque Prado"],
      "Voy al parque.": ["Annoncer une destination", "Tu pars pour le parc. Comment dis-tu que tu y vas ?", "Estoy en el parque.", "Voy al museo."],
      "¿Dónde está el museo?": ["Demander son chemin", "Tu cherches le musée. Comment demandes-tu où il se trouve ?", "¿Dónde está el estadio?", "¿Estás en el museo?"],
      "Se escribe con z.": ["Préciser une orthographe", "On a noté « Pas » au lieu de « Paz ». Comment corriges-tu la dernière lettre ?", "Se escribe con s.", "Se escribe con c."],
      "Estoy en la puerta del Palacio Salvo.": ["Donner un lieu précis", "Tu es à la porte du Palacio Salvo. Indique exactement ta position.", "Estoy en la puerta del museo.", "Voy a la puerta del Palacio Salvo."],
      "¿Cómo te llamás?": ["Demander un prénom", "Tu rencontres Ana. Demande son nom en utilisant « vos ».", "¿Cómo se llama?", "¿Cómo me llamo?"],
      "Mañana no hay partido.": ["Annoncer une annulation", "Le match de demain est annulé. Annonce qu’il n’y aura pas de match demain.", "Hoy no hay partido.", "Mañana hay partido."],
      "Barrio Sur": ["Repérer la prochaine étape", "Yoppo écrit « Después vamos a Barrio Sur para escuchar los tambores ». Quel quartier vient ensuite ?", "Ciudad Vieja", "Palermo"],
      "Estoy en la puerta del museo.": ["Préciser sa position", "Yoppo est au palais. Dis-lui que tu es à la porte du musée.", "Estoy en la puerta del palacio.", "Voy a la puerta del museo."],
      "¿Puede escribirlo?": ["Faire préciser un nom", "Tu vouvoies l’agent. Demande-lui d’écrire le nom que tu n’as pas compris.", "¿Podés escribirlo?", "¿Puede repetirlo?"],
      "estatua": ["Nommer un repère", "Ana attend près d’une statue. Complète « Estoy al lado de la … ».", "puerta", "plaza"]
    }
  };
  // Reconstruct from authored steps and saved indices only. Never read drafts,
  // notes, prior responses or the contents of the spaced-repetition queue.
  function collect(city, steps, record) {
    if (!record?.done || !Array.isArray(steps) || record.i !== steps.length) return [];
    const items = new Map();
    for (const [index, step] of steps.entries()) {
      const wrong = record.missed.includes(index);
      if ((!wrong && record.help[index] !== true) || step.kind === "note") continue;
      const key = step.keys?.[0], dict = prompts[city];
      if (!key || !dict || !Object.hasOwn(dict,key)) continue;
      const [goal, cue, a, b, correct=key] = dict[key];
      const prior = items.get(key);
      if (prior) {
        prior.wrong ||= wrong;
        continue;
      }
      items.set(key,{goal,cue,correct,options:[correct,a,b],wrong,step});
    }
    return [...items.values()];
  }

  function create({city,data,db,save,retire,currentSave,frame,B,I,esc,p,line,lead,player,shuffle,enter,book}) {
    const language=city==="bologne"?"it":"es";
    const enabled=w=>w?.week===1 && db.week===1 && !w.project &&
      window.yoJourney.validTicket(data,1) && (!data.tickets?.[1] || !!db.log["1-0"]);
    const daySteps=j=>data.semester ? data.semester[0]?.[j] : data.sessions?.[j];
    const originalSteps=(n,j)=>n===1 ? daySteps(j) : null;
    const history=j=>{
      const record=db.log["1-"+j], steps=daySteps(j);
      // Only the new short and extended lessons used the vocabulary variant.
      // Scheduled reminders from the original edition still use originalSteps.
      return collect(city,typeof record?.extended==="boolean"
        ? steps?.map(step=>step.vocabularyTask || step) : steps,record);
    };
    const tally=n=>n===1?"1 réponse à revoir":n+" réponses à revoir";
    const french=new Set(["Sous les portiques","Bien, merci.","Montréal","Musée Morandi","De répéter.",
      "Au musée Morandi","Piste 2","À la porte du palais","Musée Torres García","dernière"]);
    const marked=(item,text)=>'<span lang="'+(french.has(item.correct)?"fr":language)+'">'+esc(text)+'</span>';
    const clip=(text,label)=>text && Number.isInteger(data.audio[text]) && data.tracks[data.audio[text]] ? player(text,label) : "";
    const model=item=>item.step.kind==="spot" ? clip("Sotto i portici.") :
      clip(item.correct) || (item.step.kind==="pick" ? clip(item.step.voice) : "");
    function audio({step}) {
      if (step.voice) return clip(step.voice);
      if (!step.identify || !["2","el tambor","Musée Torres García","Montréal","dernière"].includes(step.keys[0])) return "";
      return (step.source?.listen||[]).map(([label,id,text])=>clip(id?data.clips?.[id]?.text:text,label)).join("");
    }
    function entries(w) {
      if(!enabled(w))return "";
      return w.days.map((_,j)=>{
        const n=history(j).length;
        return n?line("recap:"+j,"RotateCcw","Mes erreurs · Séance "+(j+1),tally(n)):"";
      }).join("");
    }

    // Ungraded reminders. Course scores, XP, and the synced passport
    // are separate. Only store coordinates for exercises, never learner text.
    const DAY=86400000, intervals=[1,3,7,14,30,60,90];
    const object=x=>!!x && typeof x==="object" && !Array.isArray(x);
    const valid=card=>object(card) && Number.isSafeInteger(card.due) && card.due>=0 &&
      card.due<=8e15 && Number.isInteger(card.box) && card.box>=0 && card.box<intervals.length;
    const access=n=>!!data.weeks[n-1] && (n===1 || !!db.seals[n-1]) &&
      window.yoJourney.validTicket(data,n) &&
      (data.weeks[n-1].project || !data.tickets?.[n] || !!db.log[n+"-0"]);
    const stamp=at=>new Date(at).toLocaleString("fr-CA",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"});
    const tomorrow=()=>({box:0,due:Date.now()+DAY});
    function remember(w,j,steps,r) {
      if (!currentSave() || !enabled(w) || db.log[w.week+"-"+j]!==r ||
          (db.reminders!==undefined && !object(db.reminders))) return;
      const additions={};
      for (const {step} of collect(city,steps,r,w.week)) {
        if (step.phrase && Object.hasOwn(db.cards,step.keys[0])) continue;
        const id=w.week+"-"+j+"-"+steps.indexOf(step);
        if (!Object.hasOwn(db.reminders||{},id)) additions[id]=tomorrow();
      }
      if (!Object.keys(additions).length) return;
      const reminders={...db.reminders,...additions};
      const value=JSON.stringify({...db,reminders});
      // Keep room for the next lesson and the escaped native bridge envelope.
      if (value.length<495000 && JSON.stringify(value).length<530000) db.reminders=reminders;
    }
    // Resolve against this attempt's original edition, including earlier stops.
    // Recheck the ticket, completed lesson, index and error on every load.
    function queue() {
      if (!access(db.week)) return [];
      const rows=[], lessons=new Map();
      for (const [id,card] of Object.entries(db.cards)) {
        if (!id || !valid(card) || typeof card.fr!=="string" || !card.fr) continue;
        rows.push({id,card,source:db.cards,item:{cue:card.fr,correct:id,goal:language==="it"?"En italien":"En espagnol",step:{}}});
      }
      if (object(db.reminders)) for (const [id,card] of Object.entries(db.reminders)) {
        if (!valid(card) || !/^[1-9]\d?-\d-\d{1,3}$/.test(id)) continue;
        const [n,j,k]=id.split("-").map(Number), key=n+"-"+j, r=db.log[key];
        if (id!==key+"-"+k || !access(n)) continue;
        // A calendar pointer never grants credit for the source lesson.
        // Resolve it only if this edition contains the actual authored step.
        if (card.remote===0 || card.remote===1) {
          if (card.remote===1 && !window.yoWordPlay) continue;
          const steps=originalSteps(n,j,{wordEdition:card.remote});
          if (!steps?.[k]) continue;
          const record={done:true,i:steps.length,missed:[k],help:{}};
          const item=collect(city,steps,record,n)[0];
          if (item) rows.push({id,card,source:db.reminders,item,week:data.weeks[n-1]});
          continue;
        }
        if (!r?.done) continue;
        if (!lessons.has(key)) {
          const steps=originalSteps(n,j,r);
          const byIndex=new Map();
          if (steps) for(const item of collect(city,steps,r,n)) byIndex.set(steps.indexOf(item.step),item);
          lessons.set(key,byIndex);
        }
        const item=lessons.get(key).get(k);
        if (item) rows.push({id,card,source:db.reminders,item,week:data.weeks[n-1]});
      }
      return rows.sort((a,b)=>a.card.due-b.card.due || a.card.box-b.card.box || a.id.localeCompare(b.id));
    }
    const pending=()=>queue().filter(x=>x.card.due<=Date.now());
    function calendar() {
      const rows=queue(), now=Date.now(), count=rows.filter(x=>x.card.due<=now).length;
      if (!rows.length) return "";
      return count ? line("review","RotateCcw","À réviser · "+count,
        count>20?"20 cartes à la fois":"De mémoire, sans clavier") :
        p("Prochaine révision le "+stamp(rows[0].card.due),"paper");
    }
    // Some translations are identical in both languages. Ask for the
    // meaning in a situation instead of printing the expected word as a cue.
    const cognates=language==="it"?{
      "tu":"Comment désignes-tu la personne que tu tutoies ?",
      "lui":"Quel pronom italien désigne un homme dont on parle ?",
      "un euro":"Comment lis-tu le prix de 1 € ?",
      "l’autobus":"Le véhicule de transport en commun qui circule sur la route.",
      "facile":"Ça se fait sans effort. Quel adjectif emploies-tu ?",
      "difficile":"Ça demande beaucoup d’efforts. Quel adjectif emploies-tu ?",
      "un film":"Qu’est-ce que tu vas voir au cinéma ?",
      "triste":"Comment te sens-tu quand tu as du chagrin ?"
    }:{
      "bien":"On te demande comment ça va. Tout va pour le mieux.",
      "mal":"On te demande comment ça va. Tu ne te sens pas en forme.",
      "un café":"Commande un espresso en deux mots.",
      "gris":"Quelle couleur obtiens-tu en mélangeant du blanc et du noir ?",
      "triste":"Comment te sens-tu quand tu as du chagrin ?"
    };
    function reviewCue({cue,correct,step}) {
      if (!step.kind && Object.hasOwn(cognates,correct) &&
          cue.toLowerCase().trim()===correct.toLowerCase().trim()) return cognates[correct];
      return cue;
    }
    function review() {
      const batch=pending().slice(0,20);
      if (!batch.length) return;
      enter();
      let index=0;
      function screen(mood,body) {
        actions=new Map();
        const meter=index<batch.length ? '<div class="meter"><div class="line"><span>Révision</span><small>'+
          (index+1)+' / '+batch.length+'</small></div><progress aria-label="Révision" max="'+batch.length+
          '" value="'+(index+1)+'"></progress></div>' : '<b>Révision</b>';
        frame('<header class="practice-head focus">'+B("book",I("ArrowLeft"),"","Carnet")+
          '<span class="practice-guide" aria-hidden="true" data-reaction="'+mood+'"><img class="guide" src="../postcards/'+
          (mood==="joy"?"joie":"carte")+'.webp" alt=""></span>'+meter+B("home",I("X"),"","Retour au voyage")+
          '</header><main class="practice recap stack pad">'+body()+'<span id="audioHint" role="status" class="small"></span></main>');
      }
      function unavailable() {
        screen("encourage",()=>'<h1>Révision interrompue</h1>'+p("Rouvre le voyage pour retrouver tes dernières données.")+
          lead("home","Retour au voyage"));
      }
      function ask() {
        if (!currentSave()) return unavailable();
        if (index===batch.length) {
          return screen("joy",()=>'<h1>Révision terminée</h1>'+calendar()+lead("book","Retour au Carnet"));
        }
        const {item,week,id,source,card}=batch[index];
        const {correct,step}=item;
        const cue=reviewCue(item);
        const active=expected=>currentSave() && (source===db.cards || source===db.reminders) &&
          source[id]===expected && access(db.week) && (!week || access(week.week));
        if (!active(card) || card.due>Date.now()) return unavailable();

        // The first request for help commits a retry before any clue is
        // shown. Even closing the page at that point cannot restore credit.
        let assisted;
        function schedule(passed) {
          if (!active(card) || card.due>Date.now()) return;
          const box=passed ? card.box+1 : 0;
          const next=box<intervals.length ? {...card,box,due:Date.now()+intervals[box]*DAY} : null;
          const retired=db.reviewRetired;
          if (next) source[id]=next;
          else { retire?.(id,source===db.cards); delete source[id]; }
          save(false);
          if (currentSave()) return next; // null means the last interval was earned
          source[id]=card;
          if (retired===undefined) delete db.reviewRetired;
          else db.reviewRetired=retired;
        }
        function finish(answer) {
          if (assisted && !active(assisted)) return unavailable();
          const right=answer===correct, passed=right && !assisted;
          const next=assisted || schedule(passed);
          if (next===undefined) return unavailable();
          const outcome=passed?"Trouvé sans aide":right?"Trouvé avec un indice":
            answer===undefined?"Voici la réponse":"À revoir";
          screen(passed?"proud":"encourage",()=>p(outcome,"k")+p(cue)+
            (answer!==undefined && !right?p("Ton choix · "+answer,"muted"):"")+
            '<h1 class="recap-answer">'+marked(item,correct)+'</h1>'+model(item)+
            (next?p("Prochaine révision le "+stamp(next.due),"paper"):
              p("Cycle terminé · Tu as réussi la dernière révision.","paper"))+
            lead(action("due-next",()=>{index++;ask();}),index+1===batch.length?"Terminer":"Suite"));
        }

        // Use the lesson's own contrasts first. For standalone words we
        // draw from the course vocabulary, never the learner's saved text.
        const words=correct.trim().split(/\s+/u);
        function choices() {
          if (item.options?.length>1) return shuffle([...new Set(item.options)]);
          if (words.length>1) return null;
          const terms=data.foundations?.flat().map(([,t,fr])=>[t,fr]) ||
            window.yoPracticeData?.topics?.flatMap(t=>t.pairs) || [];
          const key=t=>t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
          const avoid=new Set([correct,...(step.keys||[])].map(key));
          const translations=new Set([key(item.cue)]);
          for (const [t,fr] of terms) if (avoid.has(key(t))) translations.add(key(fr));
          const list=[correct];
          for (const [t,fr] of shuffle(terms)) {
            if (/\s/u.test(t) || avoid.has(key(t)) || translations.has(key(fr))) continue;
            list.push(t);
            avoid.add(key(t));
            if (list.length===3) break;
          }
          // Older packs can predate the vocabulary list.
          const fallback=language==="it"?["domani","treno","verde","sempre"]:["mañana","tren","verde","siempre"];
          for (const t of fallback) {
            if (list.length===3) break;
            if (!avoid.has(key(t))) list.push(t);
          }
          return shuffle(list);
        }
        const options=choices();
        function wordBank() {
          // Two tiles alone either show the solution or simply need reversing.
          const extras=language==="it"?["di","la","un","con","per"]:["de","la","un","con","por"];
          const filler=shuffle(extras.filter(t=>!words.includes(t)))[0];
          const tiles=shuffle(words.length<=2 ? [...words,filler] : words);
          const at=tiles.findIndex((_,i)=>words.every((word,j)=>tiles[i+j]===word));
          if (at>=0) {
            const other=tiles.findIndex(t=>t!==tiles[at]);
            if (other>=0) [tiles[at],tiles[other]]=[tiles[other],tiles[at]];
          }
          return tiles;
        }
        const bank=options?[]:wordBank(), picked=[];
        const complete=()=>picked.length===words.length;
        const assembled=()=>picked.map(i=>bank[i]).join(" ");
        function refresh() {
          const reply=document.querySelector("main.recap .reply");
          if (!reply) return;
          reply.querySelector(".answer span").textContent=assembled();
          reply.querySelector(".count").textContent=picked.length+" / "+words.length+" mots";
          reply.querySelectorAll(".bank button").forEach((b,i)=>b.disabled=complete() || picked.includes(i));
          reply.querySelector('[data-act="due-undo"]').disabled=!picked.length;
          reply.querySelector('[data-act="due-check"]').disabled=!complete();
        }
        function build() {
          return '<div class="reply"><div class="answer"><span lang="'+language+'" aria-live="polite"></span>'+
            B(action("due-undo",()=>{ picked.pop(); refresh(); }),I("Undo2"),"","Retirer le dernier mot")+'</div>'+
            '<div class="bank">'+bank.map((word,i)=>B(action("due-word:"+i,()=>{
              if (complete() || picked.includes(i)) return;
              picked.push(i);
              refresh();
            }),marked(item,word),"choice")).join("")+'</div><small class="count"></small>'+
            lead(action("due-check",()=>{
              if (!complete()) return;
              const answer=assembled();
              const matches=t=>t.trim().split(/\s+/u).join(" ")===answer;
              finish(matches(correct) || step.keys?.some(matches) ? correct : answer);
            }),"Vérifier","Check")+'</div>';
        }
        function hint() {
          assisted=schedule(false);
          if (!assisted) return unavailable();
          question();
        }
        function clue() {
          if (!options) return "Premier mot · "+words[0];
          const other=options.filter(t=>t!==correct);
          let start="";
          for (const character of correct) {
            start+=character;
            if (!other.some(t=>t.startsWith(start))) break;
          }
          return start===correct ? "Cherche « "+correct+" »." : "Début de la réponse · "+start+"…";
        }
        function question() {
          screen(assisted?"encourage":"thinking",()=>p(item.goal,"k")+'<h1 class="q">'+esc(cue)+'</h1>'+
            audio(item,week)+
            (assisted?p(clue()+" Cette carte reviendra demain.","paper"):p(options?"Choisis la réponse.":bank.length>words.length?"Forme la réponse. Un mot est en trop.":"Remets les mots dans l’ordre.","muted"))+
            (options?'<div class="options">'+options.map((text,i)=>
              B(action("due-pick:"+i,()=>finish(text)),marked(item,text),"choice")).join("")+'</div>':build())+
            (assisted?"":p("Avec de l’aide, tu reverras cette carte demain.","small")+
              B(action("due-hint",hint),"Voir un indice","second"))+
            B(action("due-show",()=>finish()),"Voir la réponse","link"));
          if (!options) refresh();
        }
        question();
      }
      ask();
    }

    let actions;
    const action=(id,fn)=>{ actions.set(id,fn);return id; };
    function open(w,j,items,leave) {
      if (!items.length || !enabled(w)) return false;
      enter();
      function render(mood,body,position) {
        actions=new Map();
        const guide='<span class="practice-guide" aria-hidden="true" data-reaction="'+mood+'">'+
          '<img class="guide" src="../postcards/'+(mood==="joy"?"joie":"carte")+'.webp" alt=""></span>';
        const meter=position?'<div class="meter"><div class="line"><span>Reprise</span><small>'+position[0]+' / '+position[1]+'</small></div>'+
          '<progress aria-label="Reprise" value="'+position[0]+'" max="'+position[1]+'"></progress></div>':'<b>Séance '+(j+1)+'</b>';
        frame('<header class="practice-head focus">'+B(action("recap-back",position?summary:leave),I("ArrowLeft"),"","Retour")+
          guide+meter+B("home",I("X"),"","Retour au voyage")+'</header>'+
          '<main class="practice recap stack pad">'+body()+'<span id="audioHint" class="small" role="status"></span></main>');
      }
      function list(selected) {
        const groups = new Map();
        for(const item of selected) {
          if (!groups.has(item.goal)) groups.set(item.goal,[]);
          groups.get(item.goal).push(item);
        }
        return [...groups].map(([goal,rows])=>'<section class="recap-goal"><h2>'+esc(goal)+'</h2>'+
          rows.map(item=>'<div class="recap-item">'+p(item.wrong?"À reprendre":"Avec un indice","recap-tag")+
            p(item.cue)+ '<strong>'+marked(item,item.correct)+'</strong>'+model(item)+'</div>').join("")+'</section>').join("");
      }
      function summary() {
        render("encourage",()=>p("Séance terminée","k")+'<h1>Mes erreurs et indices</h1>'+
          lead(action("recap-play",()=>quiz(items)),"Rejouer · "+items.length,"Play")+
          list(items)+B(action("recap-done",leave),"Continuer","second"));
      }
      function quiz(batch) {
        const retry=[];
        function ask(i) {
          if (i===batch.length) {
            render(retry.length?"encourage":"joy",()=>'<h1>'+(retry.length?"Encore un petit effort":"Bien joué !")+'</h1>'+
              p((batch.length-retry.length)+" sur "+batch.length+" au premier choix","mission")+
              (retry.length?lead(action("recap-retry",()=>quiz(retry)),"Rejouer mes erreurs","RotateCcw")+list(retry):"")+
              lead(action("recap-done",leave),"Continuer"));
            return;
          }
          const item=batch[i], choices=shuffle(item.options);
          const position=[i+1,batch.length];
          function choose(answer) {
            const ok=answer===item.correct;
            if (!ok) retry.push(item);
            render(ok?"proud":"retry",()=>p(item.goal,"k")+'<h1>'+(ok?"Bien joué !":"À retenir")+'</h1>'+
              p(item.cue)+'<div class="recap-answer">'+marked(item,item.correct)+'</div>'+model(item)+
              (!ok?p("Ton choix · "+answer,"muted"):"")+
              lead(action("recap-next",()=>ask(i+1)),i+1===batch.length?"Voir le résultat":"Suite"),position);
          }
          render("thinking",()=>p(item.goal,"k")+'<h1 class="q">'+esc(item.cue)+'</h1>'+audio(item)+
            '<div class="options">'+choices.map((text,k)=>B(action("recap-pick:"+k,()=>choose(text)),marked(item,text),"choice")).join("")+'</div>',position);
        }
        ask(0);
      }
      summary();
      return true;
    }
    function handle(cmd,arg,w) {
      if(cmd==="review") { review(); return true; }
      if(cmd.startsWith("due-")) {
        actions?.get(arg===undefined?cmd:cmd+":"+arg)?.();
        return true;
      }
      if(cmd==="recap") {
        const j=Number(arg);
        if (enabled(w) && Number.isInteger(j) && w.days[j]) open(w,j,history(j),book);
        return true;
      }
      if(!cmd.startsWith("recap-")) return false;
      if (enabled(w)) actions?.get(cmd+(arg===undefined?"":":"+arg))?.();
      return true;
    }
    return {entries,remember,calendar,pending,handle,reset:()=>{actions=undefined;},finish:(w,j,steps,log,leave)=>open(w,j,collect(city,steps,log),leave)};
  }
  window.yoRecap={create,collect};
})();
