// Offline QA only: compare the two staged packs to the editorial scripts, not to an old invoice.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const [packs,editions,dest]=process.argv.slice(2);
assert(packs && editions && dest,"Use <device packs> <authored editions> <private report directory>");
const read=p=>fs.readFileSync(p,"utf8");
const rows=[], audioRows=[], it=[], es=[];
function load(city,name){
  const root=path.join(packs,city);
  const source=read(path.join(root,"native.js")).trim();
  assert(source.startsWith("window.weekData=") && source.endsWith(";"));
  const d=JSON.parse(source.slice(16,-1));
  const byTrack=new Map();
  for(const [text,id] of Object.entries(d.audio)){
    assert(Number.isSafeInteger(id)&&d.tracks[id],text);
    if(!byTrack.has(id))byTrack.set(id,[]);
    byTrack.get(id).push(text);
  }
  d.tracks.forEach((file,id)=>{
    assert.equal(file,"audio/"+id+".mp3");
    assert(fs.statSync(path.join(root,file)).size>0);
    const entries=byTrack.get(id);
    assert(entries?.length);
    audioRows.push([name,file,entries[0],entries.slice(1).join(" | ")]);
  });
  assert.equal(d.semester.length,16);
  let hasAudio=0,referenceCount=0;
  for(const [i,lessons] of d.semester.entries()){
    assert.equal(lessons.length,5);
    const week=d.weeks[i];
    for(const [day,session] of lessons.entries()){
      const scripted=new Set();
      for(const step of session){
        const add=text=>{
          assert(text && Object.hasOwn(d.audio,text),name+" S"+(i+1)+" reference missing: "+text);
          scripted.add(d.tracks[d.audio[text]]);
          referenceCount++;
        };
        if(step.voice)add(step.voice);
        for(const [,key,t] of step.source?.listen||[])add(key?d.clips[key]?.text:t);
      }
      const lesson=week.days[day];
      if(scripted.size)hasAudio++;
      rows.push([name,i+1,week.city,day+1,lesson.name||lesson.title,
        week.project?"Projet":"Escale",scripted.size,[...scripted].join(" | ")]);
    }
  }
  console.log(name,{files:d.tracks.length,hasAudio,referenceCount});
  return d;
}
const italy=load("bologne","Italie"),rio=load("montevideo","Aventure rioplatense");
assert(italy.duoScript?.length && Number.isInteger(italy.audio[italy.duoKey]));
const draft=JSON.parse(read(path.join(editions,"italia","voix","Lots.json")));
const known=new Set();
for(const batch of draft.batches){
  const lines=batch.script.split("\n");
  assert.equal(lines.length,batch.lines.length);
  for(const [i,text] of lines.entries()){
    if(Object.hasOwn(italy.audio,text)||known.has(text))continue;
    known.add(text);
    it.push([batch.week,italy.weeks[batch.week-1].city,batch.id,batch.lines[i],text]);
  }
}
const missing=new Set();
for(const week of rio.weeks){
  const {cast,lines,sender,update}=week.unit;
  assert.equal(cast.length,2);
  for(const [i,text] of [...lines,update].entries()){
    if(Object.hasOwn(rio.audio,text)||missing.has(text))continue;
    missing.add(text);
    const notice=i===lines.length;
    es.push([week.week,week.region,week.city,notice?"Avis":"Dialogue",notice?1:i+1,notice?sender:cast[i%2],text]);
  }
}
assert(!it.some(row=>row[0]===1),"Check Bologna before adding any new takes");
assert.equal(rows.length,160);
fs.mkdirSync(dest,{recursive:true});
const out=fs.realpathSync(dest);
const rel=path.relative(fs.realpathSync(path.resolve(__dirname,"../..")),out);
assert(path.isAbsolute(rel)||rel.startsWith(".."+path.sep),"Do not put editorial scripts in the website");
const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
function csv(name,header,data){
  fs.writeFileSync(path.join(out,name+".csv"),"\ufeff"+[header,...data].map(row=>row.map(quote).join(";")).join("\r\n")+"\r\n");
}
csv("Italie-a-relire",["Semaine","Lieu","Lot initial","Repère","Texte proposé"],it);
csv("Rio-a-relire",["Semaine","Région","Lieu","Scène","Tour","Rôle","Texte proposé"],es);
csv("Seances",["Parcours","Semaine","Lieu","Séance","Titre","Type","Pistes explicites distinctes","Fichiers du parcours"],rows);
csv("Pistes",["Parcours","Fichier","Libellé dans le parcours","Autres clés du même fichier"],audioRows);
console.log("Editorial only, not a quote:",it.length,"Italian excerpts;",es.length,"Spanish lines including notices");
