// Optional local recordings for private semester packs only. No network or public output.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const path=require("node:path");

// Preserve accents, word boundaries and internal punctuation. “i portici” must
// never match “Sotto i portici.” even if a shorter recording is missing.
const form=s=>s.normalize("NFC").trim().toLowerCase().replace(/^[¿¡]|[.?!]+$/gu,"");

function readTrack(file) {
  assert(fs.lstatSync(file).isFile(),file);
  const bytes=fs.readFileSync(file);
  // Skip an optional ID3v2 tag before checking for a Layer III frame.
  let i=0;
  if(bytes.toString("ascii",0,3)==="ID3"){
    const size=bytes.subarray(6,10);
    assert(size.length===4 && size.every(n=>n<128),file);
    i=10+size.reduce((n,b)=>128*n+b,0);
  }
  assert(i+4<bytes.length && bytes[i]===0xff && (bytes[i+1]&0xe6)===0xe2,
    "Expected MP3 audio in "+file);
  const id=createHash("sha256").update(bytes).digest("hex").slice(0,12);
  assert.equal(path.basename(file),"w-"+id+".mp3","Recording content does not match "+file);
  return "data:audio/mpeg;base64,"+bytes.toString("base64");
}

function addFoundationAudio(data,cache,city,topics) {
  if(!fs.existsSync(cache))return;
  assert(["bologne","montevideo"].includes(city));
  const dir=path.join(cache,city);
  for(const folder of [cache,dir,path.join(dir,"audio")])assert(fs.lstatSync(folder).isDirectory(),folder);
  const file=path.join(dir,"index.json");
  assert(fs.lstatSync(file).isFile(),file);
  const index=JSON.parse(fs.readFileSync(file,"utf8"));
  assert(index && typeof index==="object" && !Array.isArray(index) && Object.keys(index).length,file);
  const {tracks,audio}=data;
  const loaded=new Map();
  for(const [label,rel] of Object.entries(index)){
    assert(form(label) && label===label.trim() && label!=="__proto__",file);
    assert(typeof rel==="string" && /^audio\/w-[a-f0-9]{12}\.mp3$/.test(rel),file);
    if(!loaded.has(rel))loaded.set(rel,{label,uri:readTrack(path.join(dir,rel))});
    const track=loaded.get(rel);
    assert.equal(form(label),form(track.label),"Different words share "+rel);
    if(Object.hasOwn(audio,label))continue;
    track.id??=tracks.push(track.uri)-1;
    audio[label]=track.id;
  }

  // Supply an alias only when *one* recording matches the full spoken form.
  const unique=new Map();
  for(const [label,id] of Object.entries(audio)){
    assert(Number.isSafeInteger(id) && tracks[id],label);
    const key=form(label);
    unique.set(key,unique.has(key) && unique.get(key)!==id ? null : id);
  }
  const words=topics.flatMap(t=>t.pairs.map(([word])=>word));
  const lessons=data.weeks.flatMap(w=>w.lessons||[]).flatMap(l=>l.terms||[]);
  for(const label of [...words,...lessons.map(([word])=>word)]){
    const id=unique.get(form(label));
    if(!Object.hasOwn(audio,label) && Number.isInteger(id))audio[label]=id;
  }
  return {covered:words.filter(w=>Object.hasOwn(audio,w)).length,total:words.length};
}

module.exports={addFoundationAudio};
