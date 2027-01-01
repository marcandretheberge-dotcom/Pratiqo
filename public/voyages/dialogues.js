// First-stop conversations. No network session or microphone is needed to play.
(() => {
  "use strict";
  function create({city,data,db,save,currentSave,frame,B,I,esc,p,line,lead,play,shuffle,enter,book}) {
    const pack=window.yoTalkData;
    if (pack?.city!==city || !Array.isArray(pack.scenes)) return null;
    const scenes=pack.scenes, lang=city==="bologne"?"it":"es-UY";
    const loc=city==="bologne"?"Bologne":"Montevideo";
    const phrase=t=>'<span lang="'+lang+'">'+esc(t)+'</span>';
    const allowed=w=>w===data.weeks[0] && db.week===1 && w?.week===1 &&
      window.yoJourney.validTicket(data,1) && (!data.tickets?.[1] || !!db.log["1-0"]);
    // Course audio indices differ between editions. Never mutate the lesson
    // catalogue or accept file names from a URL or learner save.
    const files=new Map(), ids=new Map();
    for (const [text,uri] of Object.entries(pack.audio)) {
      if (!uri.startsWith("../dialogues/"+city+"/") || !/^[a-f0-9]{12}\.mp3$/.test(uri.split("/").slice(3).join("/"))) continue;
      const id=data.tracks.length+files.size;
      files.set(id,uri);
      ids.set(text,id);
    }
    const track=(n,w)=>allowed(w)?files.get(n):undefined;
    const index=text=>ids.get(text)??data.audio[text];

    // A route is the scene number and the opening choice. Each route has
    // two practice turns. Only small integers and a listening preference
    // enter this device's course partition, never any text or grades.
    const limit=scenes.length*2;
    const valid=(n,max)=>Number.isInteger(n) && n>=0 && n<max;
    const validIds=(a,max)=>new Set(Array.isArray(a)?a.slice(0,max).filter(n=>valid(n,max)):[]);
    const prior=db.dialogues?.v===1 ? db.dialogues : {};
    const finished=validIds(prior.done,limit), misses=validIds(prior.review,limit*2);
    let cursor=valid(prior.cursor,limit*2)?prior.cursor:null;
    let listen=prior.listen===true, temporary=false;
    function persist() {
      temporary=true;
      if (!currentSave()) return;
      const dialogues={v:1,listen,done:[...finished],review:[...misses],cursor};
      const json=JSON.stringify({...db,dialogues});
      if (json.length>=495000 || JSON.stringify(json).length>=530000) return;
      const before=db.dialogues;
      db.dialogues=dialogues;
      save(false,false);
      temporary=!currentSave();
      if (temporary) {
        if (before===undefined) delete db.dialogues;
        else db.dialogues=before;
      }
    }

    let actions, active;
    function reset() { active=null; actions=null; }
    function on(key,fn) {
      actions.set("talk-"+key,fn);
      return "talk-"+key;
    }
    function screen(title,step,mood,body,total=3) {
      actions=new Map();
      const back=step?"dialogues":"book";
      const guide='<span class="practice-guide" data-reaction="'+mood+'" aria-hidden="true">'+
        '<img class="guide" alt="" src="../postcards/'+(mood==="joy"?"joie":"carte")+'.webp"></span>';
      frame('<header class="focus practice-head">'+B(back,I("ArrowLeft"),"",step?"Les dialogues":"Carnet")+guide+
        '<div class="meter"><div class="line"><span>'+esc(title)+'</span>'+(step?'<small>'+step+' / '+total+'</small>':'')+'</div>'+
        (step?'<progress aria-label="Échange" max="'+total+'" value="'+step+'"></progress>':'')+'</div>'+
        B("home",I("X"),"","Retour au voyage")+'</header><main class="practice talk '+(step?'stage':'stack pad')+'">'+
        body()+'<span class="small" id="audioHint" role="status"></span>'+
        (temporary?p("La reprise reste disponible jusqu’à la fermeture du voyage.","small"):"")+'</main>');
      // The hidden prompt cannot take focus in listening mode.
      document.querySelector("main.talk .talk-ask[hidden] + .voice .round")?.focus({preventScroll:true});
    }
    function entry(w,compact=false) {
      if (!allowed(w)) return "";
      return compact ? B("dialogues",I("MessageCircle")+"Dialogues de voyage"+I("ChevronRight"),"second talk-entry") :
        line("dialogues","MessageCircle","Dialogues de voyage",cursor!==null?"Reprendre · "+esc(scenes[Math.floor(cursor/4)].title):
          "8 situations à vivre à "+loc);
    }
    const icons=[
      "M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m4-2v2m4-2v2",
      "M3 19V5m0 11h18v3M3 13h18v3M6 13V9h5v4m2 0V9h5a3 3 0 0 1 3 3v1",
      "M3 17v-5l3-6h12l3 6v5ZM3 11h18M6 14h2m8 0h2M6 17v2m12-2v2M10 6V3h4v3",
      "M4 3v5a3 3 0 0 0 6 0V3M7 3v18m12 0V3q-5 2-5 10h5",
      "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2",
      "M12 2 2 12l10 10 10-10ZM8 15v-4h8m-3-3 3 3-3 3",
      "M5 8h14l2 13H3ZM9 10V6a3 3 0 0 1 6 0v4",
      "M4 20v-2a5 5 0 0 1 10 0v2M9 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6M16 4a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v2"
    ];
    const pending=id=>misses.has(id*2)||misses.has(id*2+1);
    function list() {
      screen(loc,0,"thinking",()=>{
        const resume=cursor===null?"":lead(on("resume",()=>start(Math.floor(cursor/2),cursor%2,true)),
          "Reprendre · "+esc(scenes[Math.floor(cursor/4)].title));
        const drill=misses.size ? B(on("review",()=>practice([...misses])),I("RotateCcw")+
          (misses.size===1?"Ma réplique à revoir":misses.size+" répliques à revoir"),"second") : "";
        const challenge=finished.size ? B(on("mix",mix),I("Play")+"Défi express · 3 situations","second") : "";
        const option=B(on("listen",()=>{listen=!listen;persist();list();}),I("Headphones")+
          "À l’oreille"+'<span>'+(listen?"Activé":"Désactivé")+'</span>',"talk-listen")
          .replace("<button ","<button aria-pressed=\""+listen+"\" ");
        const cards=scenes.map((scene,i)=>{
          const n=Number(finished.has(2*i))+Number(finished.has(2*i+1));
          const badge=pending(2*i)||pending(2*i+1)?"À revoir":n===2?"Les deux parcours":n?"1 parcours sur 2":"";
          const svg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
          return B(on("open:"+i,()=>opening(i)),svg+'<b>'+esc(scene.title)+'</b>'+(badge?'<small>'+badge+'</small>':""),"talk-card");
        }).join("");
        return '<h1>Dialogues de voyage</h1>'+p("Choisis ta première réponse. Elle change la suite de la conversation.","muted")+
          resume+drill+challenge+option+(listen?p("Écoute d’abord. Tu peux afficher le texte à tout moment.","small"):"")+
          '<div class="talk-grid">'+cards+'</div>';
      });
    }

    function ask(scene,question,display={}) {
      const [text,fr]=question,n=index(text);
      const hidden=listen && !display.revealed && Number.isInteger(n);
      return '<section class="talk-bubble">'+p(scene.role,"k")+
        '<h1 class="talk-ask"'+(hidden?' hidden':'')+'>'+phrase(text)+'</h1>'+
        (Number.isInteger(n)?'<div class="voice" data-track="'+n+'">'+
          B("play:"+n,I("Volume2")+"Écouter","round","Écouter")+B("slow:"+n,"0,75 ×","slow","Écouter au ralenti")+
          (hidden?B(on("reveal",()=>{
            display.revealed=true;
            const heading=document.querySelector(".talk-ask");
            heading.hidden=false;
            heading.tabIndex=-1;
            heading.focus({preventScroll:true});
            document.querySelector('[data-act="talk-reveal"]').hidden=true;
          }),"Texte","link","Afficher le texte"):"")+'</div>':"")+
        '<details><summary>En français</summary>'+p(fr)+'</details></section>';
    }
    function hear(question) {
      const n=index(question[0]);
      if (!db.muted && Number.isInteger(n)) play(n);
    }
    function opening(i) {
      const scene=scenes[i];
      screen(scene.title,1,"thinking",()=>{
        const picks=scene.paths.map((path,j)=>{
          const pathId=i*2+j;
          const gloss=listen||finished.has(pathId)?"":'<small>'+esc(path.pick[1])+'</small>';
          return B(on("pick:"+j,()=>start(pathId,0)),phrase(path.pick[0])+gloss+
            (finished.has(pathId)?'<small>'+I("Check")+"Déjà joué</small>":""),"choice talk-pick");
        });
        return ask(scene,scene.ask)+p("À toi de choisir","k")+'<div class="options">'+picks.join("")+'</div>';
      });
      hear(scene.ask);
    }
    function start(route,step,resume=false) {
      cursor=2*route+step;
      persist();
      const queue=step?[cursor]:[cursor,cursor+1];
      run(queue,route,resume);
    }
    // Standalone retries leave a suspended conversation untouched.
    function practice(queue) { if (queue.length) run(queue,null); }
    // Give priority to a hard line, then change the setting. A quick round
    // never finishes a route or changes the suspended conversation.
    function mix() {
      const seen=new Set(), queue=[];
      const add=id=>{
        const scene=Math.floor(id/4);
        if(queue.length===3 || seen.has(scene)) return;
        seen.add(scene);
        queue.push(id);
      };
      const difficult=shuffle([...misses]);
      if(difficult.length) add(difficult[0]);
      const all=shuffle(Array.from({length:limit*2},(_,i)=>i));
      const fresh=all.filter(id=>!finished.has(Math.floor(id/2)) && !pending(Math.floor(id/2)));
      if(fresh.length) add(fresh.find(id=>!seen.has(Math.floor(id/4)))??fresh[0]);
      [...difficult,...fresh,...all].forEach(add);
      run(queue,null,false,true);
    }
    function run(queue,route,resume=false,mixed=false) {
      const activeRoute=route!==null;
      const total=activeRoute?3:queue.length;
      // Loading the conversation again doesn't turn an assisted answer into
      // an independent one. A deliberate retry starts with a clean attempt.
      const helped=resume?[2*route,2*route+1].filter(id=>id<=cursor && misses.has(id)):[];
      function recap() {
        const scene=activeRoute?scenes[Math.floor(route/2)]:null;
        const path=scene?.paths[route%2];
        const retry=helped.filter(id=>misses.has(id));
        screen(scene?.title||(mixed?"Défi express":"Révision"),total,retry.length?"encourage":"joy",()=>{
          const title=mixed?"Défi terminé !":activeRoute?"Conversation terminée !":retry.length?"On continue ?":"Bien joué !";
          const choices=retry.length ? lead(on("retry",()=>practice(retry)),retry.length===1?"Reprendre ma réplique":"Reprendre mes répliques","RotateCcw") : "";
          const again=activeRoute ? B(on("other",()=>opening(Math.floor(route/2))),"Essayer l’autre réponse","second") : "";
          const log=path?'<details class="talk-log"><summary>Relire le dialogue</summary>'+
            [[scene.ask,path.pick],...path.turns.map(t=>[t.ask,t.say])].map(([q,r])=>
              '<div>'+B("play:"+index(q[0]),I("Volume2")+phrase(q[0]),"link")+p(q[1],"small")+
              '<b>'+phrase(r[0])+'</b>'+p(r[1],"small")+'</div>').join("")+'</details>':"";
          const unaided=total-retry.length;
          const result=mixed ? "Tu as réussi "+unaided+(unaided===1?" réplique":" répliques")+" sur "+total+" sans erreur ni indice."
            : path?.end||"Tu as repris les échanges difficiles.";
          return '<h1>'+title+'</h1>'+p(result,"mission")+
            choices+(!retry.length?lead("dialogues","Autres dialogues"):"")+again+log+
            (retry.length?B("dialogues","Autres dialogues","link"):"");
        },total);
      }
      function turn(pos) {
        if (pos===queue.length) {recap();return;}
        const id=queue[pos], scene=scenes[Math.floor(id/4)],path=scene.paths[Math.floor(id/2)%2];
        const k=id%2, step=path.turns[k];
        const display={};
        const show=(mood,body)=>screen(scene.title,activeRoute?k+2:pos+1,mood,body,total);
        let assisted=helped.includes(id);
        const previous=k===0?path.pick[0]:path.turns[0].say[0];
        function mark() {
          if (assisted) return;
          assisted=true;
          misses.add(id);
          helped.push(id);
          persist();
        }
        function accepted() {
          if (!assisted) misses.delete(id);
          if (activeRoute) {
            cursor=k===0?id+1:null;
            if (k===1) finished.add(route);
          }
          persist();
          show("proud",()=>{
            const next=pos+1<queue.length?(activeRoute?"Continuer":"Réplique suivante"):"Voir le bilan";
            return '<h1>Bien joué !</h1><div class="recap-answer">'+phrase(step.say[0])+'</div>'+p(step.say[1])+
              lead(on("next",()=>turn(pos+1)),next);
          });
        }
        const prompt=()=>'<div class="talk-me">'+phrase(previous)+'</div>'+ask(scene,step.ask,display)+p(step.goal,"talk-goal");
        if (k===0 && activeRoute && !finished.has(route)) {
          const options=shuffle([0,1]);
          function choose(error=false) {
            show(error?"retry":"thinking",()=>prompt()+
              (error?'<p class="paper" role="status">'+esc(step.wrong[1])+'</p>':"")+
              '<div class="options">'+options.map(i=>B(on("choice:"+i,i===0?accepted:()=>{mark();choose(true);}),
                phrase(i===0?step.say[0]:step.wrong[0]),"choice"+(i&&error?" bad":""))).join("")+'</div>');
          }
          choose();
        } else {
          // The last reply and all replays require recall. Tile identity is
          // independent of display position, including repeated words.
          const words=step.say[0].split(/\s+/);
          const distractor=step.wrong[0].split(/\s+/).find(w=>!words.includes(w));
          const tiles=distractor?[...words,distractor]:words;
          const order=shuffle(tiles.map((_,i)=>i)), picked=[];
          if (order.every((n,i)=>n===i)) order.reverse();
          const full=()=>picked.length===words.length;
          const mismatch=()=>words.findIndex((word,i)=>word!==tiles[picked[i]]);
          function refresh() {
            const root=document.querySelector("main.talk");
            root.querySelector(".answer span").textContent=picked.map(i=>tiles[i]).join(" ");
            for (const i of order) root.querySelector('[data-act="talk-word:'+i+'"]').disabled=full()||picked.includes(i);
            root.querySelector('[data-act="talk-check"]').disabled=!full();
            root.querySelector('[data-act="talk-undo"]').disabled=!picked.length;
            root.querySelector('[data-act="talk-hint"]').disabled=full();
          }
          function draw(message="",mood="thinking") {
            show(mood,()=>prompt()+
              (message?'<p class="paper" role="status">'+esc(message)+'</p>':"")+
              '<div class="reply"><div class="answer"><span lang="'+lang+'" aria-live="polite"></span>'+
              B(on("undo",()=>{picked.pop();refresh();}),I("Undo2"),"","Retirer le dernier mot")+'</div>'+
              '<div class="bank">'+order.map(i=>B(on("word:"+i,()=>{
                if (!full()&&!picked.includes(i)) {picked.push(i);refresh();}
              }),phrase(tiles[i]),"choice")).join("")+'</div></div>'+
              '<div class="talk-actions">'+B(on("hint",hint),I("CircleHelp")+"Mot suivant","link")+
              lead(on("check",check),"Vérifier","Check")+'</div>');
            refresh();
          }
          function hint() {
            if (full()) return;
            mark();
            const n=mismatch();
            picked.splice(n);
            picked.push(tiles.findIndex((s,i)=>s===words[n]&&!picked.includes(i)));
            draw(full()?"Vérifie ta réponse.":"Continue avec ce début.","encourage");
          }
          function check() {
            if (!full()) return;
            const n=mismatch();
            if (n<0) {accepted();return;}
            mark();
            const wrong=tiles[picked[n]];
            picked.splice(n);
            draw(wrong===distractor?"La réponse ne contient pas « "+wrong+" ».":"Vérifie la place de « "+wrong+" ».","retry");
          }
          draw();
        }
        hear(step.ask);
      }
      turn(0);
    }
    function handle(cmd,arg,w) {
      if (cmd!=="dialogues"&&!cmd.startsWith("talk-")) return false;
      if (!allowed(w)) {
        if (active) {reset();book();}
        return true;
      }
      if (cmd==="dialogues"&&arg===undefined) {
        active=w;
        enter();
        list();
      } else if (active===w) actions?.get(cmd+(arg===undefined?"":":"+arg))?.();
      return true;
    }
    return {entry,reset,handle,track};
  }
  window.yoDialogues={create};
})();
