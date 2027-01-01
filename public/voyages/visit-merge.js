// Public first-stop visits only. The caller checks ownership and consent.
// Never spread a guest object into an account, even if the reader accepts it.
(() => {
  "use strict";
  const object=x=>!!x && typeof x==="object" && !Array.isArray(x);
  const index=(i,length)=>Number.isInteger(i) && i>=0 && i<length;
  const union=(a,b)=>[...new Set([...a,...b])];

  function lessons(db,guest,data,now) {
    data.sessions.forEach((steps,j)=>{
      const id="1-"+j, visit=guest.log[id], own=db.log[id];
      if (!visit || own?.done || (own && visit.i<own.i)) return;
      // A mistake can be saved on the step currently open. An untouched
      // opening screen or a draft by itself is not transferable progress.
      const reached=i=>i<=visit.i && steps[i].kind!=="note";
      const missed=visit.missed.filter(reached);
      const hints=Object.keys(visit.help).filter(k=>visit.help[k]===true && reached(+k));
      if (!visit.i && !missed.length && !hints.length) return;
      const row=own || {notes:{},text:{},help:{},missed:[]};
      row.i=visit.i;
      row.done=visit.done;
      row.missed=union(row.missed,missed);
      for (const key of hints) row.help[key]=true;
      db.log[id]=row;
    });
    // validate() requires all five completed days in the guest save itself.
    // Five completed lessons alone do not imply passing the culture quiz.
    const stamp=guest.seals[1];
    if (stamp && stamp<=now && !db.seals[1]) db.seals[1]=stamp;
  }

  function practice(db,guest,now) {
    if (guest.practice===undefined) return;
    const {readProgress,schedule}=window.yoPractice;
    const own=readProgress(db.practice), visit=readProgress(guest.practice);
    if (!own || !visit) return;
    const sets=union(own.sets,visit.sets);
    const rounds=own.rounds;
    const incoming=visit.rounds;
    // Only extend a series with the exact same completed rounds (including
    // timestamps and first answers). Never infer a common start from scores.
    const prefix=rounds.every((row,i)=>row.at && row.at===incoming[i]?.at &&
      row.answers.every((v,j)=>v===incoming[i].answers[j]));
    const validTime=incoming.every(row=>row.at===undefined || row.at<=now) &&
      (!incoming.length || incoming.at(-1).at || schedule(incoming,now).ready);
    if (prefix && validTime) {
      for (const row of incoming.slice(rounds.length)) {
        const clean={answers:[...row.answers]};
        if (row.at!==undefined) clean.at=row.at;
        rounds.push(clean);
      }
    }
    if (sets.length || rounds.length) db.practice={...own,sets,rounds};
  }

  function dialogues(db,guest,city) {
    const pack=window.yoTalkData, visit=guest.dialogues;
    if (pack?.city!==city || !Array.isArray(pack.scenes) || visit?.v!==1) return;
    const routes=pack.scenes.length*2, turns=routes*2;
    const own=db.dialogues ?? {v:1,done:[],review:[],cursor:null,listen:false};
    if (own.v!==1 || !Array.isArray(own.done) || !Array.isArray(own.review)) return;
    const ids=(a,max)=>Array.isArray(a)?a.slice(0,max).filter(i=>index(i,max)):[];
    const done=union(own.done,ids(visit.done,routes));
    const review=union(own.review,ids(visit.review,turns));
    const cursor=own.cursor ?? (index(visit.cursor,turns)?visit.cursor:null);
    if (done.length!==own.done.length || review.length!==own.review.length || cursor!==(own.cursor??null))
      db.dialogues={...own,done,review,cursor};
  }

  function production(db,guest,city,data) {
    const incoming=guest.production?.[1];
    if (!Array.isArray(incoming) || (db.production!==undefined && !object(db.production))) return;
    const tracks=new Set(window.yoProduction.reviewTracks(city,data));
    const own=db.production?.[1]??[];
    if (!Array.isArray(own) || own.length>=tracks.size) return;
    const known=new Set(own.map(row=>row?.[0]));
    const added=new Map();
    for (const row of incoming.slice(-tracks.size)) {
      if (!Array.isArray(row) || row.length!==3) continue;
      const [id,days,again]=row;
      if (tracks.has(id) && !known.has(id) && index(days,32) && (again===0 || again===1))
        added.set(id,[id,days,again]);
    }
    // Keep account rows and their recency, including unresolved replies.
    const rows=[...added.values()].slice(0,tracks.size-own.length);
    if (rows.length) db.production={...db.production,1:[...rows,...own]};
  }

  function merge(data,account,guest,now=Date.now()) {
    const w=data?.weeks?.[0];
    const city=w?.code==="it" && w.city==="Bologne"?"bologne":
      w?.code==="es" && w.city==="Palacio Salvo"?"montevideo":null;
    if (!city || !Array.isArray(data.weeks) || data.weeks.length!==1 || w.week!==1 ||
        w.days?.length!==5 || !Array.isArray(data.sessions) || data.sessions.length!==5 ||
        data.sessions.some(s=>!Array.isArray(s) || !s.length) || w.project ||
        data.tickets!==undefined || data.semester!==undefined || data.storageKey!==undefined ||
        !Number.isSafeInteger(now) || now<1) throw Error("Invalid public journey");
    const validate=db=>window.yoJourney.validate(db,data.weeks,(_,j)=>data.sessions[j]);
    const original=validate(account===null?{week:1,log:{},seals:{},tests:{},cards:{},muted:false}:account);
    validate(guest);
    const before=JSON.stringify(original);
    const db=JSON.parse(before);
    lessons(db,guest,data,now);
    practice(db,guest,now);
    dialogues(db,guest,city);
    production(db,guest,city,data);
    const after=JSON.stringify(validate(db));
    if (after===before) return null;
    if (after.length>=495000 || JSON.stringify(after).length>=530000) throw Error("Journey save too large");
    return db;
  }
  window.yoVisitMerge={merge};
})();
