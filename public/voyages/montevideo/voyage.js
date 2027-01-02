(async ()=>{
"use strict";
const D=window.weekData,icons=D.icons,clips=D.clips,yop="../yoppo.png";
// These are task-specific anchors, not a grammar or proficiency grade.
function missingDetail(code,week,j,stage,raw){
 const t=raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 if(!t||new Set(t.split(' ')).size<2)return 'Écris un message avec au moins deux mots différents.';
 if(week!==1)return '';
 const fields={
 it:[
  [[/\b(ciao|buongiorno|salve|buonasera)\b/,'Salue la personne.'],[/\b(mi chiamo|sono)\s+\p{L}+/u,'Présente-toi par ton prénom.'],[/\b(sotto (i |ai )?portici|sotto il portico)\b/,'Où peut-on te retrouver à l’abri ?']],
  [[/\b(come ti chiami|il tuo nome)\b/,'Demande le prénom de ton nouvel interlocuteur, pas sa position.']],
  [[/\bbologna\b/,'Dans quelle ville es-tu maintenant ?'],[/\b(dove (sei|ti trovi)|tu dove)\b/,'Demande à Luca où il est.']],
  [[/\b(come si chiama|qual e il suo nome|il suo nome)\b/,'Au comptoir, demande le nom en vouvoyant.']],
  [[/\bmorandi\b/,'Quel musée ?'],[/\b(dove (sei|ti trovi)|tu dove)\b/,'Demande à Nina où elle est.']],
  [[/\bportic[oi]\b/,'Où es-tu encore à l’abri ?'],[/\bdove\b/,'Demande sa position à Luca.']]
 ],
 es:[
  [[/\b(hola|buen dia|buenos dias|buenas)\b/,'Commence par saluer.'],[/\b(me llamo|mi nombre es|soy)\s+\p{L}+/u,'Donne ton prénom.'],[/\b(soy|vengo) de \p{L}+/u,'Donne ton origine.']],
  [[/\b(plaza independencia|plaza de la independencia)\b/,'Quelle place ?'],[/\b(puerta|entrada)\b/,'Indique où exactement tu attends.'],[/\b(palacio|salvo)\b/,'De quel édifice parles-tu ?']],
  [[/\bbarrio sur\b/,'Quel quartier ?'],[/\b(escucha|escuchar|escuchemos|oi|oir)\b/,'Propose d’écouter.']],
  [[/\b(despacio|lento|despacito)\b/,'Demande de ralentir.'],[/\bmanana\b/,'Vérifie sa disponibilité pour demain.']],
  [[/\btorres garcia\b/,'Quel musée ?'],[/\bciudad vieja\b/,'Quel quartier ?'],[/\bmanana\b/,'Quand Ana serait-elle libre ?']],
  [[/\bbarrio sur\b/,'Quel est le prochain quartier ?'],[/\b(candombe|tambours)\b/,'Qu’allez-vous écouter ?']]
 ],
 de:[
  [[/\b(ich heisse|mein name ist|ich bin) \p{L}+/u,'Présente-toi en allemand.'],[/\bberlin\b/,'Précise la ville.']],
  [[/\bbrandenburger tor\b/,'Nomme le monument.'],[/\b(wie heisst du|wie ist dein name|dein name)\b/,'Demande le prénom en tutoyant.']],
  [[/\b(koln|koeln)\b/,'Où habites-tu maintenant ?'],[/\bwoher\b/,'Demande à Max son origine.']],
  [[/\b(wie heisst du|dein name)\b/,'Demande le prénom avec du.'],[/\bwoher\b/,'Demande aussi l’origine.']],
  [[/\b(philharmonie|konzert)\b/,'Précise ta sortie avec Mia.']],
  [[/\b(galerie|galerie est|lieu|change|parti|quitte)\b/,'Explique le changement en français.'],[/\bolympiastadion\b/,'Précise où se trouve Max en allemand.']]
 ]};
 const checks=fields[code]?.[stage?j+1:j===0?0:-1]||[];
 return checks.find(([re])=>!re.test(t))?.[1]||'';
}

// Shared by the offline learner, print checks and course audit.
function normalize(text){
  return text.normalize('NFC').toLocaleLowerCase('es-UY').replace(/['’‘ʼ‛]/g,"'").replace(/[.,?!¿¡;:«»“”"…]/g,' ').replace(/\s*'\s*/g,"'").replace(/\s+/g,' ').trim();
}
function solution(s,a){
  return s.keys.some(k=>normalize(a)===normalize(k));
}

function session(data,week,day){
  const steps=data.semester ? data.semester[week-1]?.[day] : week===1 && data.sessions[day];
  if(!Array.isArray(steps)||!steps.length)throw Error('Séance indisponible');
  // Keep the original keys in weekData for older app review IDs. The lesson
  // practices the new word and schedules it under its own vocabulary ID.
  return steps.map(step=>step.vocabularyTask || step);
}
function printWeek(){return group('À imprimer',journey.docs(w))}
function languageLink(){
 if(yoJourney.native)return B('languages',I('ArrowLeft')+'Langues','flex return');
 const lang=new URLSearchParams(location.search).get('lang');
 const suffix=['en','es','fr'].includes(lang)?'?lang='+lang:'';
 return '<a class="flex return" href="/yo/langues'+suffix+'">'+I('ArrowLeft')+'Langues</a>';
}
function pauseFilm(){
 const film=document.querySelector('dialog video');
 if(film)film.pause();
}
function shorts(){
 if(!w.shorts)return w.week===1?line('short','Play','Demander de répéter','Avec Yoppo · 40 s'):'';
 return w.shorts.map(([title],i)=>line('short:'+i,'Play',esc(title),'Avec Yoppo · Montevideo')).join('');
}
function repeatFilm(i){
 if(w.shorts?.[i]){
   const [label,file]=w.shorts[i];
   panel(label,'<video class="short" playsinline controls preload="none" src="'+esc(file)+'"></video>'+lead('days','Mes séances'));
   return;
 }
 panel('À la Plaza Independencia',
   '<video class="short" playsinline controls preload="none" aria-label="Demander à quelqu’un de parler moins vite" src="repetis.mp4"></video>'+
   group('Lire la phrase',it('Perdón, ¿me lo repetís más despacio?')+p('Pardon, peux-tu me le répéter plus lentement ?'))+
   p('Ana te donne une adresse trop vite. Demande-lui de répéter. Puis précise que c’est le numéro qui te manque.')+
   group('Comparer après ton essai',it('Perdón, ¿me lo repetís más despacio? ¿Qué número es?'))+lead('days','Mes séances'));
 const video=modal.querySelector('video');
 video.muted=db.muted;
 video.play().catch(()=>{ /* Native controls remain available. */ });
}

const $=s=>document.querySelector(s), root=$('#app'), modal=$('dialog'), audio=$('audio');
const I=k=>icons[k].replace('<svg ','<svg aria-hidden="true" ');
const esc=x=>String(x).replace(/[<>&"']/g,v=>'&#'+v.charCodeAt(0)+';');
const B=(k,body,cls='',alt='')=>'<button type="button" data-act="'+k+'" class="'+cls+'" '+(alt?'aria-label="'+esc(alt)+'" title="'+esc(alt)+'"':'')+'>'+body+'</button>';
const line=(key,icon,title,sub)=>B(key,'<span class="medal">'+I(icon)+'</span><span><b>'+title+'</b><small>'+sub+'</small></span>'+I('ChevronRight'),'row');
const lead=(key,text,icon='ArrowRight')=>B(key,text+I(icon),'primary');

const {weeks}=D, storageName=D.storageKey||'yopratiqo.public.montevideo.1';
const webVisit=!D.storageKey && !D.semester && !yoJourney.native && /^https?:$/.test(location.protocol);
if(webVisit && (!window.yoVisit || !window.yoVisitMerge || !window.yoReviews)){
  root.innerHTML='<main class="pad stack"><p>Le carnet est indisponible. <a href="">Réessayer</a></p></main>';
  return;
}
const initialIdentity=webVisit?window.yoVisit.identity():null;
if(initialIdentity)window.yoVisit.signingIn();
const connection=window.yoReviews?.connect("uy",yoJourney.native);
const signIn='<a class="link" href="/connexion?next=%2Fvoyages%2Fmontevideo%2Findex.html">Connexion pour synchroniser mes révisions</a>';
if(connection&&!yoJourney.native)root.innerHTML='<main class="stack pad"><p role="status">Ouverture de ton carnet…</p></main>';
let accountReviews=connection?await connection:null;
if(accountReviews?.unavailable){
  // A disconnected browser cannot safely guess which local save belongs to
  // the current learner. Only open the guest partition on explicit request.
  root.innerHTML='<main class="stack pad"><h1>Session indisponible</h1>'+
    '<p>Réessaie pour retrouver tes révisions ou poursuis en mode invité sur cet appareil.</p>'+
    '<button type="button" class="primary" id="retry-session">Réessayer</button>'+signIn+
    '<button type="button" class="second" id="guest-session">Continuer comme invité</button></main>';
  $('#retry-session').onclick=()=>location.reload();
  await new Promise(resolve=>{$('#guest-session').onclick=resolve});
  accountReviews=null;
}
const name=accountReviews?.scope&&!yoJourney.native?"learner:"+accountReviews.scope+":"+storageName:storageName;
let visit;
if(webVisit){
  try {
    visit=await window.yoVisit.open({city:"montevideo",data:D,account:accountReviews,name,root,
      initialIdentity,temporary:!!connection&&!accountReviews});
  } catch {
    root.innerHTML='<main class="pad stack"><p>Impossible d’ouvrir ton carnet. <a href="">Réessayer</a></p></main>';
  }
  if(!visit)return;
}
const fresh=()=>({week:1,log:{},seals:{},tests:{},cards:{},muted:false});
let db=fresh(),local=true, w, day, log, steps, curr, ix, mode, auto, hold, replay, timer, seq=0, bank=[], reply, writing=false;
const dayKey=(week,j)=>week+'-'+j;
const storage=yoJourney.native||visit?.storage||{
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value)
};
let revision, reviews, progress, section;
function save(_sync=true,notify=true){
  if(!local)return;
  try{
    if(storage.getItem(name)!==revision)throw Error('Autre séance en cours');
    const next=JSON.stringify(db);
    if(next!==revision) storage.setItem(name,next);
    const changed=next!==revision;
    revision=next;
    if(changed)visit?.saved(db);
    if(changed)progress?.queue();
    if(changed&&notify)reviews?.queue();
  }catch{local=false}
}
try{
  revision=storage.getItem(name);
  if(revision!==null)db=yoJourney.validate(JSON.parse(revision),weeks,(n,j)=>session(D,n,j));
}catch{local=false}
const record=(n,j)=>db.log[dayKey(n,j)];
const empty=()=>({i:0,notes:{},text:{},help:{},missed:[],done:false});
const done=c=>c.days.filter((_,i)=>record(c.week,i)?.done).length;
const next=c=>c.days.findIndex((_,j)=>!record(c.week,j)?.done);
const track=t=>Object.hasOwn(D.audio,t)?D.audio[t]:-1;
const due=()=>recap?.pending?.() ?? Object.keys(db.cards).filter(k=>db.cards[k].due<=Date.now());
const img=(src,alt,cls='scene')=>'<img class="'+cls+'" src="'+src+'" alt="'+esc(alt)+'">';
const weekImage=c=>c.project?weeks[c.week-2].image:c.image;
const photo=(c,cls='post')=>'<figure class="'+cls+'">'+img(weekImage(c),c.photo?.label||c.city)+'<span class="tag">'+I('MapPin')+esc(c.photo?.label||c.city)+'</span></figure>';
const group=(title,body,open=false)=>'<details'+(open?' open':'')+'><summary>'+title+'</summary><div class="panel">'+body+'</div></details>';
const p=(x,cls='')=>x?'<p class="'+cls+'">'+esc(x)+'</p>':'';
const it=x=>x?'<p class="ital" lang="es-UY">'+esc(x)+'</p>':'';
const sourceLink=(label,url)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
const shut=()=>{pauseFilm();if(modal.open)modal.close()};
function panel(title,body){
  pauseFilm();
  stop();modal.innerHTML='<div class="line"><h2 id="dialogTitle">'+esc(title)+'</h2>'+B('shut',I('X'),'','Fermer')+'</div>'+body;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function stop(){
  seq++;clearTimeout(timer);audio.onended=audio.onerror=null;audio.pause();
  document.querySelectorAll('.playing').forEach(v=>v.classList.remove('playing'));
}
function play(n,slow=false,after){
  stop();const k=seq;
  const source=D.tracks[n]||dialogues?.track(n,w);
  if(!source)return;
  const boxes=[...document.querySelectorAll('[data-track="'+n+'"]')];
  boxes.forEach(v=>v.classList.add('playing'));
  function finish(ok){
    if(seq!==k)return;seq++;boxes.forEach(v=>v.classList.remove('playing'));
    if(ok&&after)after();
    if(!ok){const feedback=$('#audioHint');if(feedback)feedback.textContent='Lecture interrompue. Touche le haut-parleur pour réécouter.'}
  }
  audio.onended=()=>finish(true);audio.onerror=()=>finish(false);
  audio.src=source;audio.playbackRate=slow ? .75 : 1;audio.play().catch(()=>finish(false));
}
const bars=Array.from({length:74},(_,j)=>'<i style="height:'+(6+Math.round(26*Math.abs(Math.sin(j*.65)*Math.cos(j*.25))))+'px"></i>').join('');
function player(t,label='Écouter'){
  const n=track(t);if(n<0)return '';
  return '<div class="voice" data-track="'+n+'">'+B('play:'+n,I('Volume2'),'round','Écouter')+'<div style="min-width:0;flex:1">'+(label==='Écouter'?'<div class="bars" aria-hidden="true">'+bars+'</div>':'<b>'+esc(label)+'</b>')+'</div>'+B('slow:'+n,'0,75 ×','slow','Écouter au ralenti')+'</div>';
}
const warning=()=>local?'':p('Mode temporaire. La sauvegarde est inaccessible. Les données existantes ne seront pas remplacées.','warning');
function spoken(t){
  return track(t)<0?it(t):B('play:'+track(t),I('Volume2')+'<span lang="es-UY">'+esc(t)+'</span>','track');
}
function answerTrack(s){

  if(s.frame?.includes('___')){
    const full=track(s.frame.replace('___',s.keys[0]));
    if(full>=0)return full;
  }
  return track(s.keys[0]);
}
function frame(body){
  shut();stop();root.innerHTML=warning()+body;window.scrollTo(0,0);
  const h=$('#app h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
}
// Restore before the practice and dialogue controllers capture their arrays.
if(local&&webVisit&&accountReviews?.scope)
  progress=await window.yoProgress?.open({account:accountReviews,city:"montevideo",data:D,db,save,currentSave});
const practice=window.yoPractice?.create({data:D,db,save,currentSave,frame,B,I,esc,p,it,line,lead,player,shuffle,
  lang:'es-UY',enter:()=>{mode='practice'}});
// A ticket dialog can stay open while another tab updates this learner.
function currentSave(){
  try { return local && storage.getItem(name)===revision; }
  catch { return false; }
}
const recap=window.yoRecap?.create({city:"montevideo",data:D,db,save,currentSave,frame,B,I,esc,p,line,lead,player,shuffle,
  retire:(id,word)=>reviews?.retire?.(id,word),enter:()=>{mode="recap"},book});
const dialogues=window.yoDialogues?.create({city:"montevideo",data:D,db,save,currentSave,frame,B,I,esc,p,line,lead,play,shuffle,
  enter:()=>{mode="dialogues"},book});
const production=window.yoProduction?.create({city:"montevideo",data:D,db,save,currentSave,frame,B,I,esc,p,line,lead,player,shuffle,
  enter:()=>{mode="production"},book});
const journey=yoJourney.create({city:'montevideo',data:D,db,save,valid:currentSave,home,begin,done,next,B,I,esc,panel,p,img});
function main(body,page='Voyage',wide=false){
  recap?.reset();
  production?.reset();
  dialogues?.reset();
  section=page;
  mode='main';
  frame('<header>'+languageLink()+B('itinerary',I('Map')+' Itinéraire '+I('ChevronDown'),'itinerary')+'</header><main class="'+(wide?'welcome':'stack pad')+'">'+body+'</main><nav>'+
  [['home','Map','Voyage'],['book','BookOpen','Carnet'],['passport','Stamp','Passeport']].map(([key,icon,title])=>B(key,I(icon)+title).replace('<button','<button'+(page===title?' aria-current="page"':''))).join('')+'</nav>');
}
function home(){
  w=weeks[db.week-1];
  if(w.week===1)return main(journey.firstStop(w,lead,player,due().length,(dialogues?.entry(w,true)||'')+(practice?.entry(w)||'')+(production?.entry(w,true)||'')),'Voyage',true);
  const j=next(w), stamped=!!db.seals[w.week];
  const resume=j>=0&&record(w.week,j);
  const title=w.unit.title;
  const onward=stamped && w.week<weeks.length;
  const label=j>=0?(resume?'Reprendre':'Commencer')+' · '+(w.days[j].name||w.days[j].title)
    :onward?'Suite · '+weeks[w.week].city:stamped?'Voir mon passeport':w.project?'Clore le projet':'Défi culturel';
  const action=j>=0?'start:'+j:onward?'week:'+(w.week+1):stamped?'passport':w.project?'seal':'culture';
  main(journey.map(w,weekImage(w),yop)+
  '<div class="pad stack"><div class="line"><span class="k">'+(w.project?'Projet':w.region||'Montevideo')+' · Semaine '+w.week+(journey.full?' / 16':'')+'</span>'+'<span class="under">'+(w.project?'Enquête':'Espagnol')+'</span>'+'</div>'+
  '<h1 class="headline">'+esc(title)+'</h1>'+p(w.unit.goal,'mission')+
  '<div class="flex"><progress max="5" value="'+done(w)+'"></progress><small>'+done(w)+' / 5 séances</small></div>'+lead(action,esc(label))+
  '<div class="half">'+B('days',I('NotebookPen')+'Séances','second')+B(w.project?'duo':'discover',I(w.project?'MessageCircle':'Compass')+(w.project?'En duo':'Découvrir'),'second')+'</div>'+
  (production?.entry(w,true)||'')+
  (due().length?B('review',I('RotateCcw')+' Révision · '+due().length,'link'):'')+'</div>','Voyage',true);
}
function days(){
  panel(w.city,p(w.unit.goal,'paper')+journey.sessions(w,line)+(w.project?'':line('discover','Compass','Découvrir '+esc(w.city),'Quatre haltes culturelles'))+line('duo','MessageCircle','En duo','Deux rôles à se partager'));
}
function fact(c,i){
  const [genre,title,txt,tr,extra,tr2,source,url]=c.culture[i];
  return '<div class="stack strip">'+p(genre,'k')+'<h2>'+esc(title)+'</h2>'+spoken(txt)+group('En français',p(tr))+group('Un peu plus loin',spoken(extra)+p(tr2))+sourceLink(source,url)+'</div>';
}
function credits(c){
  const x=c.photo;
  return '<div class="under">'+(x.source?sourceLink(x.author,x.source):esc(x.author))+
    (x.licenseUrl?' · '+sourceLink(x.license,x.licenseUrl):'')+
    (x.source?' · Cadrage à l’écran, licence inchangée.':'')+'</div>';
}
function walks(c){
  return (c.guides||[]).map(([name,id,words,facts,questions,prompt,summary])=>{
    const text=i=>clips['mv'+i].text;
    return group(name,p(prompt)+player(text(id),'Écouter Yoppo')+
      group('Vérifier après l’écoute',p(summary)+it(text(id)))+
      group('Mots de la balade',words.map(i=>spoken(text(i))).join(''))+
      group('Deuxième écoute',facts.map(i=>spoken(text(i))).join('')+
        questions.map(([q,r])=>player(text(q),'Question')+group('Lire la question',it(text(q)))+group('Comparer ma réponse',spoken(text(r)))).join('')));
  }).join('');
}
function discover(){
  panel(w.city,'<div class="stack">'+img(w.image,w.photo.label,'shot')+credits(w)+shorts()+walks(w)+
    w.culture.map((_,i)=>fact(w,i)).join('')+(done(w)===5?lead('quiz','Défi culturel · 6 questions'):lead('days','Retour aux séances'))+'</div>');
}
function duo(){
  panel('Une situation, deux rôles',p('En duo · Environ 10 minutes','k')+
    p(w.partnerTask||w.goal,'paper')+
    p('Lis ta fiche sans la montrer. Ferme-la avant de passer le téléphone. Parlez en espagnol et notez chacun votre décision avant de la comparer.')+
    line('role:0','BookOpen','Fiche A','Premier partenaire')+line('role:1','BookOpen','Fiche B','Second partenaire')+
    lead('compareduo','Comparer après l’échange'));
}
function role(i){
  panel('Fiche '+(i?'B':'A'),p('Tes renseignements','k')+it((w.partner||w.roles)[i])+
    group('Un coup de pouce',spoken(w.prompts[i*2])+p(w.prompts[i*2+1])+spoken('¿Podés hablar un poco más despacio?')+p('Peux-tu parler un peu plus lentement ?')+
      spoken('¿Podés repetir, por favor?')+p('Peux-tu répéter, s’il te plaît ?')+it('¿Dónde nos vemos?'))+
    p('Reformule le plan en espagnol. Écris ta décision sans la montrer à ton partenaire.')+lead('duo','Masquer ma fiche'));
}
function compareDuo(){
  panel('Nos deux décisions',p('Comparez vos notes. Manque-t-il un détail pour que le plan fonctionne ?')+
    group('Vérifier ensemble',w.partner?p(w.partner[2])+group('Exemple d’échange',it(w.partner[3])+it(w.partner[4])):p(w.days[3].proof))+
    p('Si vous êtes d’accord, vous pouvez noter votre échange dans le Passeport. Ce n’est pas une évaluation de la parole.')+
    lead('agreed','Nous avons trouvé un accord')+B('duo','Reprendre nos rôles','link'));
}
function lesson(l,n){
  const rows=l.terms.map(([t,fr])=>{
    const label='<span lang="es-UY">'+esc(t)+'<small lang="fr">'+esc(fr)+'</small></span>';
    if(track(t)<0)return '<div class="track">'+I('BookOpen')+label+'</div>';
    return B('play:'+track(t),I('Volume2')+label,'track');
  }).join('');
  const actions=practice && !practice.allowed(w)?'':
    (practice?lead('memorize:'+n,'Retrouver les expressions'):'')+
    B('recall:'+n,'Révision espacée par écrit · Facultatif','link');
  return group(l.title,rows+p(l.usage,'muted')+actions);
}
function recordings(){
  const tapes=(d,label)=> {
    const list=d.audio||d.listen||[];
    return list.length?group(label,list.map(([who,id],i)=>player(clips[id].text,(i+1)+' · '+who)).join('')+group('Après l’écoute',list.map(([who,id])=>p(who,'small')+it(clips[id].text)+p(clips[id].fr)).join(''))):'';
  };
  return group('Écoutes du cahier',w.days.map((d,j)=>tapes(d,(j+1)+'. '+esc(d.name||d.title))).join('')+
    (w.project?tapes(w.exam,'Bilan'):''));
}
function transcript(u,which){
  const part=which==='A'?u.lines:[u.update];
  return '<div class="voices">'+part.map((x,i)=>'<div><b>'+esc(which==='A'?u.cast[i%2]:u.sender)+'</b><span lang="es-UY">'+esc(x)+'</span></div>').join('')+'</div>';
}
function workshop(u){
  return group('Fil rouge · '+esc(u.title),p(u.goal)+
    p('Scènes à lire en solo ou à faire lire à un partenaire. Les nouvelles voix ne sont pas encore enregistrées.','muted')+
    group('1 · Avant de partir',it(u.bridge[0])+p(u.bridge[1])+p(u.start[0]))+
    group('2 · Scène A',p(u.ask)+transcript(u,'A'))+
    group('3 · Le mot juste',it(u.form[0].join('\n'))+p(u.form[1])+it(u.form[2])+group('Après ton essai',it(u.form[2].replace('___',u.form[3]))+p(u.form[4])))+
    group('4 · Rencontre',p(u.relay))+
    group('5 · Message B',it(u.ticket)+p(u.write[0])+transcript(u,'B')+p(u.write[2]))+
    line('days','NotebookPen','Retour aux séances','Travailler la mission'));
}
function scene(s){
  const u=w.unit,first=s.scene==='A',intro=s.kind==='pick'||!first&&s.kind==='type';
  return (first?'':'<div class="stub">'+p('Avant le changement','small')+it(u.ticket)+'</div>')+
    group((first?'Scène A':'Message B')+' · '+(intro?'Lire ou faire lire':'Relire'),transcript(u,s.scene),intro);
}
function book(){
  main(p('Semaine '+w.week+' · Espagnol','k')+'<h1>Carnet de voyage</h1>'+(dialogues?.entry(w)||'')+(practice?.entry(w,true)||'')+(production?.entry(w)||'')+(recap?.calendar?.()||'')+(progress?.status()||'')+(reviews?.status()||(!accountReviews&&!yoJourney.native?signIn:''))+(recap?.entries(w)||'')+line('days','MapPin',esc(w.city),'Mes cinq séances')+printWeek()+shorts()+recordings()+workshop(w.unit)+
    (w.project?p(w.unit.goal)+line('days','NotebookPen','Les cinq missions',esc(w.unit.title)):
    '<div>'+w.lessons.map(lesson).join('')+group('Les sons',p(w.sound[0])+w.sound.slice(1).map(id=>player(clips[id].text,clips[id].text)).join(''))+
    group(w.form.title,w.form.examples.map(spoken).join('')+p(w.form.ask)+group('À retenir',p(w.form.rule))+p(w.form.task)+p(w.form.criteria))+
    walks(w)+
    group('Alphabet et épellation',it(Object.entries(D.letters.names).map(([k,v])=>k+' · '+v).join('   '))+player(Object.values(D.letters.names).join(', ')+'.','Les lettres')+spoken(D.letters.question)+spoken(D.letters.repeat)+p(D.letters.note))+
    line('discover','Compass','Découvrir '+w.city,'Quatre lectures et leurs sources')+'</div>')+
    line('duo','MessageCircle','En duo','Deux rôles, une mission')+
    line('notes','NotebookPen','Mes textes','Messages et réécritures de cette semaine')+
    (!recap?.calendar && due().length?lead('review','Réviser · '+due().length):'')+
    p('Espagnol du Río de la Plata · Voix de synthèse : Valeria.','under'),'Carnet');
}
function notes(){
  const content=w.days.map((d,j)=>{
    const items=Object.entries(record(w.week,j)?.notes||{});
    if(!items.length)return '';
    const list=session(D,w.week,j);
    return '<h2>'+esc(d.title||d.name)+'</h2>'+items.map(([i,t])=>'<div class="receipt">'+p(list[i].q,'small')+(record(w.week,j).initial?.[i]&&record(w.week,j).initial[i]!==t?group('Premier jet',p(record(w.week,j).initial[i],'writ')):'')+p(t,'writ')+group('Repères',p(list[i].proof)+it(list[i].example))+'</div>').join('');
  }).join('');
  panel('Mes textes · '+w.city,content||p('Tes messages de cette semaine seront conservés ici sur cet appareil.'));
}
function passport(){
  main(journey.passport({photo,line,lead}),'Passeport');
}

function sources(s,open=false){
  const list=s.listen||[],reading=(s.facts||[]).map(i=>w.culture?.[i]).filter(Boolean);
  return '<div class="stack">'+(open?p(s.aim,'muted'):'')+list.map(([label,id,t])=>player(id?clips[id].text:t,label)).join('')+
    (s.text||list.length?group('Texte et repères',(!open?p(s.aim,'muted'):'')+((s.text&&!list.some(([,id,t])=>(id?clips[id].text:t)===s.text))?spoken(s.text):it(s.text))+reading.map(f=>spoken(f[2])).join('')+
      (list.length?group('Ce que tu entends',list.map(([who,id,t])=>p(who,'small')+it(id?clips[id].text:t)+(id?p(clips[id].fr):'')).join('')):'')+
      (s.gloss?group('En français',p(s.gloss)+reading.map(f=>p(f[3])).join('')):''),open&&(!list.length||s.showDialogue)):'')+'</div>';
}
function shuffle(arr){
  const v=arr.slice();for(let n=v.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[v[n],v[j]]=[v[j],v[n]]}return v;
}
// The role comes before any autoplay or graded choice. These expressions
// are a reference, so opening or replaying them records no hint or result.
let route=null;
function welcomeLeo(){
  mode='welcome';
  const expressions=[
    ["Hola, buen día.","Bonjour"],
    ["Me llamo…","Je m’appelle…"],
    ["Soy de…","Je viens de…"],
    ["la puerta","la porte"]
  ];
  const cards=expressions.map(([es,fr])=>{
    const n=track(es);
    const words='<span lang="es-UY">'+esc(es)+'</span><span>'+esc(fr)+'</span>';
    return n<0?'<div>'+words+'</div>':B("play:"+n,words+I("Volume2"),"","Écouter "+es+" · "+fr);
  }).join("");
  frame('<header class="focus">'+B("exit",I("X"),"","Retour au voyage")+
    '<b>Palacio Salvo · Séance 1</b>'+B("mute",I(db.muted?"Play":"Volume2"),"chip",db.muted?"Activer la lecture automatique":"Désactiver la lecture automatique")+'</header>'+
    '<main class="stage leo-start">'+p("Ton rôle pour toute la séance","k")+
    '<div class="leo-card"><span aria-hidden="true">🇲🇽</span><div><h1>Tu joues Leo.</h1>'+p("Tu viens du Mexique.")+'</div></div>'+
    '<h2>4 expressions pour commencer</h2><div class="leo-words">'+cards+'</div>'+
    '<span id="audioHint" role="status"></span>'+lead("leo-start","Jouer les 5 échanges")+
    B("leo-extended","Entraînement complet · 11 activités","link")+'</main>');
}
function begin(j,extended=false){
  day=j;mode='lesson';steps=session(D,w.week,j);
  const id=dayKey(w.week,j);replay=!!db.log[id]?.done;
  log=replay?empty():(db.log[id]??=empty());save();
  if(extended && steps[0].core && log.i)log.extended=true;
  route=journey.coreRoute?.(steps,log);
  if(log.i===steps.length)return endDay();
  if(day===0 && w.week===1 && !log.i && steps[0].core)return welcomeLeo();
  // A learner already in one of the optional exercises keeps that route.
  if(steps[0].core){log.extended=!route;save()}
  show();
}
function reviewList(tasks,type='review'){
  if(!tasks.length){home();return}
  mode=type;log=empty();steps=tasks;show();
}
function quizStart(){
  if(w.project||done(w)!==5)return;
  mode='quiz';steps=w.quiz.map(([index,q,key,x,y])=>({kind:'pick',label:'Défi culturel · '+w.city,q,keys:[key],choices:[key,x,y],index}));
  log=db.tests[w.week]??=empty();log.errors??=[];save();show();
}
function study(t,fr){return {kind:'type',phrase:true,q:fr,label:'Espagnol · De mémoire',keys:[t],hint:'Premier son à retrouver : '+t.slice(0,2)+'…'}}
function exit(){
  if(mode==='quiz'&&log.i>=steps.length)delete db.tests[w.week];
  save();home();
}
function header(i,n){
  if(mode==='lesson' && route){i=route.indexOf(i-1)+1;n=route.length}
  return '<header class="focus">'+B('exit',I('X'),'','Retour au voyage')+
    '<div class="meter"><div class="line"><span class="small">'+esc(mode==='lesson'?w.endonym+' · Séance '+(day+1):mode==='quiz'?'Défi culturel':'Révision')+'</span><small>'+i+' / '+n+'</small></div><progress max="'+n+'" value="'+i+'"></progress></div>'+
    B('mute',I(db.muted?'Play':'Volume2'),'chip',db.muted?'Activer la lecture automatique':'Désactiver la lecture automatique')+'</header>';
}
function show(){
  ix=log.i;curr=steps[ix];auto=false;hold=false;writing=false;reply=null;
  const s=curr,hasText=s.kind==='note'||s.kind==='type',studyFirst=s.learn&&!log.learned?.[ix]&&!log.text[ix]&&!log.help[ix];
  const dayData=w.days[day];
  const hintable=mode!=='quiz'&&s.kind!=='note';
  const audioId=s.voice||(s.first||s.kind==='note'&&!s.previous?clips[s.source?.listen?.[0]?.[1]]?.text:null);
  const ill=s.cover&&w.week===1?journey.postcard():s.photo?img(w.image,w.photo.label,'shot'):s.story?photo(w):'';
  let entry='',bottom='';
  if(s.kind==='pick'){
    bank=mode==='lesson'&&w.week===1&&day===0&&ix===0?s.choices:shuffle(s.choices);
    entry='<div class="options">'+bank.map((x,n)=>B('pick:'+n,esc(x),'choice')).join('')+'</div>';
  }

  if(s.kind==='tiles'||s.words){
    bank=shuffle(s.words||[...s.keys[0].split(/\s+/),...(s.extra||[])]);
    reply=journey.composer(s,bank,log.text[ix]);
    entry=(s.previous?group('Ton premier message',p(log.notes[ix-1],'writ')):'')+reply.html;
    if(s.extension&&day===0&&mode==='lesson')entry=(w.week<=3?it(w.unit.bridge[0]):group('Les mots pour commencer',it(w.unit.bridge[0])))+entry;
    bottom=lead('check',s.kind==='note'?'Relire mon texte':'Vérifier');
  }else if(hasText){
    entry=(s.previous?group('Ton premier message',p(log.notes[ix-1],'writ')):'')+
     '<textarea aria-label="Réponse" autocomplete="off" autocorrect="off" spellcheck="false" rows="'+(s.kind==='note'?4:1)+'" maxlength="2500" placeholder="'+(s.kind==='note'?'Ton message…':s.identify?'Ta réponse…':'En espagnol…')+'">'+esc(log.text[ix]||'')+'</textarea>';
    bottom=lead('check',s.kind==='note'?'Relire mon texte':'Vérifier');
  }
  let middle=(s.notice?it(s.notice.examples.join('\n'))+p(s.notice.ask):'')+
    '<h1 class="q">'+esc(s.q).replaceAll(' :','&nbsp;:').replaceAll(' ?','&nbsp;?')+'</h1>'+ill+(s.voice?player(s.voice):'')+(s.frame?it(s.frame):'')+
    (s.scene?scene(s):'')+(s.source?sources(s.source,s.first||s.kind==='note'&&!s.previous):'')+p(s.placeCue,'say')+
    (s.probe?p(s.probe,'muted'):'')+(!s.extension&&w.project&&day===3&&s.kind==='note'?B('duo',I('MessageCircle')+' Ouvrir les deux rôles','link'):'')+(s.lesson?p(s.lesson,'small'):'')+entry+
    (s.kind==='note'?group('Un coup de pouce',p(s.hint)):hintable?'<div class="controls">'+(mode==='repair'?'':B('hint',I('CircleHelp')+'Indice','link'))+B('reveal','Montre-moi','link')+'</div>':'');
  if(studyFirst){
    middle=p(s.lesson,'muted')+it(s.keys[0])+player(s.keys[0])+'<h1 class="q">'+esc(s.q)+'</h1>'+p('Dis-le à voix haute. Essaie ensuite de le retrouver sans le texte.');bottom=lead('hide','À moi de le dire');
  }
  const leo=mode==="lesson" && w.week===1 && (day===0 || day===1);
  const who=leo?'<div class="leo-role"><span aria-hidden="true">🇲🇽</span> Tu joues Leo · Mexique</div>':"";
  frame(header(ix+1,steps.length)+'<main class="stage'+(leo?' leo-scene':'')+'">'+who+'<span class="k">'+esc(s.label)+'</span>'+middle+'<span id="audioHint" role="status" class="small"></span></main><footer>'+bottom+'</footer>');

  if(mode==='lesson')document.querySelectorAll('main details:not([open])').forEach(d=>d.addEventListener('toggle',()=>{if(d.open&&d.isConnected&&!auto&&!s.identify&&s.kind!=='note'){log.help[ix]=true;save()}}));
  const area=$('textarea');
  if(area){
    area.oninput=()=>{log.text[ix]=area.value;save()};
    area.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&s.kind!=='note'&&!auto){e.preventDefault();checkText()}};
  }
  if(!db.muted&&(studyFirst||audioId))play(track(studyFirst?s.keys[0]:audioId));
}
function hint(reveal=false,msg){
  stop();const s=curr;log.help[ix]=true;save();
  const footer=$('footer');footer.className='help';
  footer.innerHTML='<div class="feedback" role="status">'+p(msg||(reveal?'Un modèle':'Un indice'),'small')+
    (reveal?it(s.keys[0])+p(s.feedback):p(s.hint))+
    (reveal?B('retry','À moi de le refaire '+I('RotateCcw'),'link'):'')+'</div>'+(!reveal&&$('textarea')?lead('check','Vérifier'):'');
  if(reveal){hold=true;if(!db.muted)play(answerTrack(s))}
}
function checkText(){
  const val=reply?reply.value():$('textarea').value.trim();
  if(!val){$('#audioHint').textContent='Il manque ta réponse.';return}
  if(curr.kind==='note'){
    const issue=curr.extension?'':missingDetail('es',curr.photo?0:w.week,day,curr.previous?1:0,val);
    if(issue){$('#audioHint').textContent=issue;return}
    if(!/\p{L}/u.test(val)||val.length<3||(curr.previous&&normalize(val)===normalize(log.notes[ix-1]||''))){
      $('#audioHint').textContent=curr.previous?'Qu’est-ce qui change dans ta nouvelle réponse ?':'Écris ton idée avant de comparer.';return;
    }
    if(curr.extension){
      if(normalize(val).split(' ').length<2){$('#audioHint').textContent='Essaie une phrase plutôt qu’un mot isolé.';return}
      log.initial??={};log.initial[ix]??=val;
    }
    log.text[ix]=val;save();compare(val);
  }else answer(val);
}
function compare(val){
  stop();writing=true;
  frame(header(ix+1,steps.length)+'<main class="stage">'+p('Relecture personnelle','k')+'<h1>Ton message suffit-il ?</h1>'+p(curr.q)+p(val,'paper writ')+p(curr.proof)+(curr.draft?group('Réexaminer le changement',it(w.unit.ticket)+transcript(w.unit,'B')):'')+
    (curr.example?group('Comparer avec une proposition',p(curr.example,'say')+player(curr.example,'Le modèle en espagnol')):'')+
    p(curr.extension?'Autoévaluation. Ton texte est conservé sans note.':'Repères ciblés seulement. Le sens complet et la grammaire ne sont pas notés.','small muted')+B('edit',I('PenLine')+' Modifier','link')+'</main><footer>'+lead('accept','Conserver mon texte')+'</footer>');
}
// Only a new lesson can introduce a phrase. Existing cards belong to
// the scheduled review, even if they are overdue during free practice.
function introducePhrase(s){
  if(mode!=='lesson'||replay||!s.phrase||s.identify||s.kind==='pick'||s.kind==='spot')return;
  const t=s.keys?.[0];
  if(!t||Object.hasOwn(db.cards,t))return;
  db.cards[t]={box:0,fr:s.translation||s.q,due:Date.now()+86400000};
}
function answer(val,el){
  const s=curr,ok=solution(s,val);
  stop();
  window.yoYoppo?.answer?.(ok);
  if(mode==='quiz'){
    if(!ok)log.errors.push(ix);
    log.i++;if(log.i===steps.length){delete db.tests[w.week];quizResult()}else{save();show()}return;
  }
  if(!ok&&mode!=='repair'){
    if(!log.missed.includes(ix))log.missed.push(ix);
    const near=normalize(val).normalize('NFD').replace(/\p{M}/gu,'')===normalize(s.keys[0]).normalize('NFD').replace(/\p{M}/gu,'');
    hint(false,near?'Presque ! Vérifie les accents.':'Essaie encore');
    el?.classList.add('bad');
    if(s.kind==='tiles')reply.reset();
    return;
  }
  if(mode==='lesson'&&!replay&&!s.identify&&['type','tiles'].includes(s.kind)){
    log.evidence??={};log.evidence[ix]=log.help[ix]?'aidé':reply||s.notice||s.frame||s.learn?'guidé':'autonome';
  }
  auto=true;el?.classList.add('ok');introducePhrase(s);
  if($('textarea'))$('textarea').disabled=true;
  if(reply)root.querySelectorAll('.reply button').forEach(b=>b.disabled=true);
  const footer=$('footer');footer.className=ok?'good':'help';
  footer.innerHTML='<div class="feedback" role="status"><strong>'+esc(mode==='repair'&&!ok?'À retenir':s.kind==='spot'?s.feedback:s.keys[0])+'</strong>'+
    (s.kind==='spot'?'':p(s.feedback||(!ok?s.hint:log.help[ix]?'Retrouvé avec un indice.':'Bien joué !')))+
    '<div class="controls">'+(mode==='repair'&&!ok?'':B('stay','Relire','link'))+B('next','Suite '+I('ArrowRight'),'link')+'</div></div>';
  const n=answerTrack(s);save();
  const advance=()=>{timer=setTimeout(nextStep,n>=0?350:1000)};
  if(n>=0&&!db.muted)play(n,false,ok||mode!=='repair'?advance:null);
  else if(ok)timer=setTimeout(nextStep,s.feedback?2500:1150);
}
function nextStep(){
  stop();auto=false;hold=false;
  if(mode==="lesson" && route) {
    // Advance only the cursor. No synthetic answers, notes or review credit.
    log.i=route[route.indexOf(log.i)+1] ?? steps.length;
  } else log.i++;
  save();
  if(log.i<steps.length)show();
  else if(mode==='lesson')endDay();
  else if(mode==='repair')finishPage();
  else frame('<main class="stage">'+p('Carnet','k')+'<h1>Révision terminée</h1>'+p('Les expressions reviennent dans le Carnet à leur prochaine révision.')+lead('book','Retour au Carnet')+'</main>');
}
function endDay(){
  const missed=[...new Set([...log.missed,...Object.keys(log.help).map(Number)])].filter(i=>steps[i]?.keys.length&&!steps[i].identify&&['tiles','type'].includes(steps[i].kind));
  const first=!replay && !log.done;
  log.done=true;
  if(first)recap?.remember?.(w,day,steps,log);
  save();
  // The first week has authored touch prompts. Other weeks retain their review.
  if (recap && w.week===1 && !w.project) {
    if (!recap.finish(w,day,steps,log,finishPage)) finishPage();
    return;
  }
  if(missed.length){
    const tasks=missed.map(i=>({...steps[i],kind:'type',words:steps[i].words||(steps[i].kind==='tiles'?[...steps[i].keys[0].split(/\s+/),...(steps[i].extra||[])]:null),source:null,notice:null,learn:false,first:false,label:'Essaie encore'}));
    reviewList(tasks,'repair');
  }else finishPage();
}
function finishPage(){
  mode='summary';const last=next(w)<0;
  if(last&&w.project&&!db.seals[w.week])return seal();
  const d=w.days[day],k=d.facts?.[0],culture=w.culture?.[k];
  frame('<main class="stack pad">'+p(w.city+' · '+done(w)+'/5 séances','k')+'<h1>'+esc(d.name||d.title)+'</h1>'+
    p(replay?'Révision terminée. Ta progression est conservée.':Object.keys(log.notes).length?'Séance terminée. Tes messages sont dans le Carnet.':'Séance terminée !')+(culture?photo(w)+fact(w,k):'')+
    (w.sound&&(w.soundDay??0)===day?group('À prononcer',p(w.sound[0])+w.sound.slice(1).map(id=>player(clips[id].text,clips[id].text)).join(''),true):'')+
    (last?line('duo','MessageCircle','Une rencontre en duo','Pour deux personnes, sans note automatique'):'')+B('home','Retour au voyage','link')+'</main><footer>'+
    lead(last?(w.project?'home':'culture'):'start:'+next(w),last?(w.project?'Voir le projet':'La visite et le défi'):'Séance suivante')+'</footer>');
}
function culture(){
  if(done(w)!==5||w.project)return;
  mode='visit';frame('<main class="stack pad">'+p('Visite · '+w.city,'k')+'<h1>Dans les pas de Yoppo</h1>'+photo(w)+
    walks(w)+w.culture.map((_,i)=>fact(w,i)).join('')+credits(w)+p('Cinq bonnes réponses sur six pour le tampon. Tu peux réessayer gratuitement.')+B('home','Retour au voyage','link')+'</main><footer>'+lead('quiz',db.tests[w.week]?'Reprendre le défi':'Commencer le défi')+'</footer>');
}
function quizResult(){
  const score=6-log.errors.length;save();if(score>=5)return seal(score);
  mode='result';frame('<main class="stack pad">'+p('Défi · '+score+' / 6','k')+'<h1>Repars de ces indices</h1>'+p('Il faut cinq réponses sur six. Tes séances sont conservées.')+
    [...new Set(log.errors.map(i=>w.quiz[i][0]))].map(i=>fact(w,i)).join('')+B('home','Retour au voyage','link')+'</main><footer>'+lead('quiz','Réessayer gratuitement')+'</footer>');
}
function seal(score){
  if(done(w)!==5||(!w.project&&!(score>=5)))return;
  db.seals[w.week]??=Date.now();save();
  yoJourney.native?.send({type:'haptic',kind:'stamp'});mode='result';
  frame('<main class="stack pad"><div class="done"><span class="seal">'+I('Stamp')+'<strong>'+esc(w.stamp||w.endonym)+'</strong><span>'+esc(w.region||'Montevideo')+' · '+w.week+'</span></span></div>'+
    p(w.project?'Projet terminé':'Défi culturel · '+score+' / 6','k')+'<h1>'+esc(w.project?w.title:'Un souvenir de '+w.city)+'</h1>'+
    p('Ton tampon est dans le Passeport.')+(!w.project?line('duo','MessageCircle','Mission finale à deux',esc(w.partnerTask)):'')+(!w.project&&score===5?fact(w,w.quiz[log.errors[0]][0]):'')+
    B('passport','Mon passeport','link')+'</main><footer>'+lead('home','Retour au voyage')+'</footer>');
  $('.done').style.backgroundImage='url('+(w.week===1?journey.artwork:weekImage(w))+')';
}

if(yoJourney.native)document.addEventListener('yo-section',({detail})=>{
  if(detail==='book')book();
  if(detail==='passport')passport();
  if(detail==='home')home();
});
document.addEventListener('click',event=>{
  const el=event.target.closest('button[data-act]');
  if(!el||!el.isConnected||el.disabled)return;
  const [cmd,arg]=el.dataset.act.split(':'),n=Number(arg);
  if(cmd==='short'){repeatFilm(n);return}
  if(cmd==='shut'){stop();shut();return}
  if(cmd==='play'||cmd==='slow'){play(n,cmd==='slow');return}
  if(cmd==='mute'){
    db.muted=!db.muted;save();stop();el.innerHTML=I(db.muted?'Play':'Volume2');
    el.title=db.muted?'Activer la lecture automatique':'Désactiver la lecture automatique';el.setAttribute('aria-label',el.title);return;
  }
  if(cmd==='exit'){exit();return}
  if(cmd==='home'){home();return}
  if(mode==='welcome'){
    if(cmd!=='leo-start' && cmd!=='leo-extended')return;
    if(cmd==='leo-extended'){log.extended=true;route=null}
    else {log.extended=false;route=journey.coreRoute?.(steps,log)}
    mode='lesson';save();show();return;
  }


  if(cmd==='writing'&&weeks[n-1]&&done(weeks[n-1])){db.week=n;save();home();notes();return}
  if(cmd==='days'){days();return}
  if(cmd==='sync-progress'){progress?.refresh();return}
  if(cmd==='sync-reviews'){reviews?.refresh();return}
  if(dialogues?.handle(cmd,arg,w))return;
  if(production?.handle(cmd,arg,w))return;
  if(recap?.handle(cmd,arg,w))return;
  if(practice?.handle(cmd,arg,w))return;
  if(journey.handle(cmd,arg))return;
  if(cmd==='passport'){passport();return}
  if(cmd==='book'){book();return}
  if(cmd==='role'){role(n);return}
  if(cmd==='compareduo'){compareDuo();return}
  if(cmd==='agreed'){db.pairs??={};db.pairs[w.week]=Date.now();save();passport();return}
  if(cmd==='duo'){duo();return}

  if(cmd==='notes'){notes();return}
  if(cmd==='discover'){discover();return}
  if(cmd==='culture'){culture();return}
  if(cmd==='quiz'){quizStart();return}
  if(cmd==='seal'){seal();return}
  if(cmd==='memorize'){practice?.lesson(w,n);return}
  if(cmd==='recall'&&practice&&!practice.allowed(w))return;
  if(cmd==='recall'){replay=false;reviewList(shuffle(w.lessons[n].terms).map(([t,fr])=>study(t,fr)));return}
  if(cmd==='review'){replay=false;reviewList(due().slice(0,20).map(t=>study(t,db.cards[t].fr)));return}
  if(cmd==='stay'){stop();el.remove();return}
  if(cmd==='next'&&auto){nextStep();return}
  if(cmd==='retry'){log.text[ix]='';save();show();return}
  if(cmd==='hide'){log.learned??={};log.learned[ix]=true;save();show();return}
  if(auto||hold)return;
  if(cmd==='reveal'){if(mode==='repair')answer('');else hint(true);return}
  if(cmd==='hint'){hint();return}
  if(cmd==='check'){checkText();return}
  if(cmd==='edit'){show();return}
  if(cmd==='accept'&&writing){log.notes[ix]=log.text[ix].trim();writing=false;nextStep();return}
  if(cmd==='pick'){answer(bank[n],el);return}
  if(cmd==='spot'){answer(arg,el);return}
  if(cmd==='input-mode'){reply.toggle();return}
  if(cmd==='tile'||cmd==='undo'){
    $('#audioHint').textContent='';
    if(reply.change(cmd==='tile'?n:undefined))answer(reply.value());
  }
});
modal.addEventListener('cancel',stop);
modal.addEventListener('close',pauseFilm);
window.addEventListener('pagehide',pauseFilm);
window.addEventListener('pagehide',stop);
if(local)reviews=window.yoReviews?.create({account:accountReviews,city:"montevideo",data:D,db,save,currentSave,B,p,
  update:()=>{if(mode==='main'&&!modal.open){if(section==='Carnet')book();else if(section==='Voyage')home()}}});
home();
reviews?.start();

})();
