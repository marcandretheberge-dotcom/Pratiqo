// Usage: node scripts/prepare-semesters.cjs <authored editions> <mobile root> <private output> [--tickets]
// Never emit review content in the site. No network, microphone, account or generation services.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const {buildSync}=require("esbuild");
const {addFoundationAudio}=require("./semester-foundations.cjs");
const [source,mobile,output,flag]=process.argv.slice(2);
assert(source&&mobile&&output&&(!flag||flag==="--tickets"));
const root=path.resolve(__dirname,".."), shared=path.join(root,"public/voyages");
const dest=path.resolve(output);
function outside(site,dir) {
  const rel=path.relative(fs.realpathSync(site),dir);
  return rel.startsWith(".."+path.sep)||path.isAbsolute(rel);
}
assert(outside(root,dest)&&outside(mobile,dest),"Use a private staging folder outside both projects");
fs.mkdirSync(dest,{recursive:true});
assert(outside(root,fs.realpathSync(dest))&&outside(mobile,fs.realpathSync(dest)));
assert(fs.readdirSync(dest).length===0,"Use a new empty folder");
const text=f=>fs.readFileSync(f,"utf8");
const copy=(src,file)=>fs.copyFileSync(src,file);
const nativeLib=path.resolve(mobile,"../../lib/yo/trips");
const courses=[
  ["bologne","italia","Italia","italian-course"],
  ["montevideo","rio","Rio","espagnol-course"]
];
const stops=Array.from({length:12},(_,i)=>"u"+String(i+1).padStart(2,"0"));
const acceptedTickets=courses.flatMap(([,,,id])=>stops.map((s,i)=>i?"trip:"+id+":"+s:"flight:"+id));
const wallet=buildSync({entryPoints:[path.join(__dirname,"semester-wallet.js")],bundle:true,write:false,
  alias:{"travel-coins":path.join(nativeLib,"travelCoins.ts")},platform:"browser",format:"iife"}).outputFiles[0].text;
for(const file of ["journey.css","journey.js","practice.js","recap.js","reviews.js","progress.js","visit-merge.js","visit.js","visit.css","production.js","dialogues.js","inter.woff2","news.woff2","yoppo.png"])copy(path.join(shared,file),path.join(dest,file));
fs.mkdirSync(path.join(dest,"postcards"));
for(const file of ["bologna.webp","montevideo.webp","carte.webp","joie.webp","yoppo-live.webp","papier.webp",
  "newsreader.woff2","newsreader-OFL.txt","caveat.woff2","caveat-OFL.txt"]){
  copy(path.join(shared,"postcards",file),path.join(dest,"postcards",file));
}
copy(path.join(shared,"yoppo-live.js"),path.join(dest,"yoppo-live.js"));
fs.writeFileSync(path.join(dest,"wallet.js"),wallet);
for(const [city,lang,file,courseId] of courses) {
  const input=path.resolve(source,lang), preview=path.join(shared,city);
  const dir=path.join(dest,city);
  fs.mkdirSync(dir);
  const html=text(path.join(input,file+".html"));
  const D=JSON.parse(html.split("const D=")[1].split(", icons=D.icons")[0]);
  const {session}=require(path.join(input,"parcours.js"));
  const publicWeek=JSON.parse(text(path.join(preview,"week.js")).trim().slice("window.weekData=".length,-1));
  assert.equal(D.weeks.length,16);
  D.courseId=courseId;
  D.storageKey="yopratiqo.semester."+city+"."+(flag?"tickets":"review")+".v1";
  D.acceptedTickets=acceptedTickets;
  D.documents={};
  D.tickets={};
  const files=fs.readdirSync(path.join(input,"Semaines"));
  let stop=0;
  D.semester=D.weeks.map((w,i)=>{
    assert.equal(w.week,i+1);assert.equal(w.days.length,5);
    assert.equal(!!w.project,w.week%4===0);
    if(!w.project){
      assert.equal(w.quiz.length,6);
      D.tickets[w.week]=stops[stop++];
      assert(w.image.startsWith("data:image/"));
      const [meta,b64]=w.image.split(",");
      const ext=meta.match(/^data:image\/(webp|png|jpeg);base64$/)?.[1];
      assert(ext);
      w.image="place-"+w.week+"."+ext;
      fs.writeFileSync(path.join(dir,w.image),Buffer.from(b64,"base64"));
    }
    const docs=D.documents[w.week]=[];
    for(const [suffix,label] of [["","Cahier"],["-Corrige","Corrigé"]]){
      const matches=files.filter(f=>f.startsWith(String(w.week).padStart(2,"0")+"-")&&f.endsWith(".pdf")&&f.endsWith("-Corrige.pdf")===!!suffix);
      assert.equal(matches.length,1);
      const name="week-"+w.week+suffix+".pdf";
      copy(path.join(input,"Semaines",matches[0]),path.join(dir,name));
      docs.push([name,label+" · semaine "+w.week]);
    }
    if(!i)for(const role of ["a","b"]){
      const name="fiche-"+role+".pdf";
      copy(path.join(preview,name),path.join(dir,name));
      docs.push([name,"Fiche "+role.toUpperCase()+" · Partenaire"]);
    }
    for(const [,clip] of w.shorts||[]){
      assert(/^Clips\/j\d+-[\w-]+\.mp4$/.test(clip));
      fs.mkdirSync(path.join(dir,"Clips"),{recursive:true});
      copy(path.join(input,clip),path.join(dir,clip));
    }
    const lessons=w.days.map((_,j)=>session(D,w.week,j));
    for(const step of lessons.flat()) {
      if(step.voice)assert(Number.isInteger(D.audio[step.voice]),step.voice);
      for(const [,id] of step.source?.listen||[])if(id)assert(D.clips[id],id);
    }
    return lessons;
  });
  assert.equal(stop,12);
  assert.deepEqual(D.semester[0].map(day=>day.length),publicWeek.sessions.map(day=>day.length));
  // Keep the opening exchanges at the same saved step indexes in both editions.
  publicWeek.sessions.forEach((day,j)=>day.forEach((step,i)=>{
    if(j!==0&&!step.words)return;
    if(step.voice&&!Number.isInteger(D.audio[step.voice])){
      const file=publicWeek.tracks[publicWeek.audio[step.voice]];
      assert(/^audio\/[a-f0-9]{12}\.mp3$/.test(file),step.voice);
      const audio=fs.readFileSync(path.join(preview,file));
      D.audio[step.voice]=D.tracks.push("data:audio/mpeg;base64,"+audio.toString("base64"))-1;
    }
    D.semester[0][j][i]=step;
  }));
  for(const [name,label] of [["Carnet.pdf","Carnet intégral"],["Fiches-A.pdf","Recueil · fiches A"],["Fiches-B.pdf","Recueil · fiches B"]]){
    copy(path.join(input,name),path.join(dir,name));
    if(!flag)for(const docs of Object.values(D.documents))docs.push([name,label]);
  }
  const practiceFile=path.join(preview,"practice-data.js");
  copy(practiceFile,path.join(dir,"practice-data.js"));
  const practice=JSON.parse(text(practiceFile).trim().slice("window.yoPracticeData=".length,-1));
  const cache=path.join(root,".cache","yopratiqo-audio","semester-foundations");
  const coverage=addFoundationAudio(D,cache,city,practice.topics);
  if(coverage)console.log(city,"practice audio",coverage.covered+"/"+coverage.total);
  fs.mkdirSync(path.join(dir,"audio"));
  D.tracks=D.tracks.map((uri,i)=>{
    const [meta,b64]=uri.split(",");
    assert(/^data:audio\/(mp3|mpeg);base64$/.test(meta),meta);
    const file="audio/"+i+".mp3";
    fs.writeFileSync(path.join(dir,file),Buffer.from(b64,"base64"));
    return file;
  });
  for(const f of fs.readdirSync(preview))if(f.endsWith(".webp"))copy(path.join(preview,f),path.join(dir,f));
  const sceneFile=path.join("dialogues",city+".js");
  const dialogue=JSON.parse(text(path.join(shared,sceneFile)).trim().slice("window.yoTalkData=".length,-1));
  assert.equal(dialogue.city,city);
  fs.mkdirSync(path.join(dest,"dialogues",city),{recursive:true});
  copy(path.join(shared,sceneFile),path.join(dest,sceneFile));
  for(const uri of Object.values(dialogue.audio)) {
    assert(uri.startsWith("../dialogues/"+city+"/") && /^[a-f0-9]{12}\.mp3$/.test(uri.split("/").slice(3).join("/")));
    copy(path.join(shared,uri.slice(3)),path.join(dest,uri.slice(3)));
  }
  for(const scene of dialogue.scenes){
    for(const [key] of [scene.ask,...scene.paths.flatMap(p=>p.turns.map(t=>t.ask))]){
      if(dialogue.audio[key] || Number.isInteger(D.audio[key]))continue;
      const track=publicWeek.tracks[publicWeek.audio[key]];
      assert(/^audio\/[a-f0-9]{12}\.mp3$/.test(track),key);
      copy(path.join(preview,track),path.join(dir,track));
      D.audio[key]=D.tracks.push(track)-1;
    }
  }
  const index=text(path.join(preview,"index.html"));
  const web=index.replace('<script src="voyage.js">',(flag?'<script src="../wallet.js"></script>':"")+'<script src="voyage.js">');
  fs.writeFileSync(path.join(dir,"index.html"),web);
  copy(path.join(preview,"voyage.js"),path.join(dir,"voyage.js"));
  const native=JSON.stringify(D).replaceAll("<","\\u003c");
  fs.writeFileSync(path.join(dir,"native.js"),"window.weekData="+native+";");
  if(!flag)delete D.tickets;
  fs.writeFileSync(path.join(dir,"week.js"),"window.weekData="+JSON.stringify(D).replaceAll("<","\\u003c")+";");
  console.log(city,D.semester.flat().length,"sessions",D.semester.flat(2).length,"activities",D.tracks.length,"audio files");
}
