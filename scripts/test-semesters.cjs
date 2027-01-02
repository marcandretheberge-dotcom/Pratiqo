// Drive the actual buttons, text fields and stamp rules. Only media autoplay
// is muted during the long run. The native transport is simulated, not iOS.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const http=require("node:http");
const {chromium}=require("playwright");
const [, ,target,mode="review",which]=process.argv;
const publicDir=path.resolve(__dirname,"../public");
const dir=path.resolve(target);
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost").pathname;
  const root=url.startsWith("/companion/")?publicDir:dir;
  const file=path.resolve(root,"."+url);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const type=({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".mp3":"audio/mpeg",".pdf":"application/pdf",".mp4":"video/mp4",".webp":"image/webp"})[path.extname(file)]||"application/octet-stream";
  res.setHeader("Content-Type",type);
  fs.createReadStream(file).pipe(res);
});
async function complete(n) {
  const D=window.weekData,week=D.weeks[n-1],tasks=D.semester?.[n-1]||D.sessions,quiz=week.quiz;
  const key=D.storageKey||'visit:'+JSON.parse(localStorage.getItem("pratiqo.voyage-visit.v1")).id+
    ':yopratiqo.public.'+location.pathname.split('/')[1]+'.1';
  const db=()=>JSON.parse(window.semesterHost?semesterHost.getItem(key):localStorage.getItem(key));
  const find=s=>document.querySelector(s);
  const fail=key=>{throw Error(n+" "+key+' · '+document.body.innerText.slice(0,200))};
  function act(key){
    const el=find((find('dialog[open]')?'dialog[open] ':'')+'[data-act="'+key+'"]');
    if(!el||el.disabled)fail(key);
    el.click();
  }
  function pick(key){
    const el=[...document.querySelectorAll('.choice')].find(x=>x.textContent===key&&!x.disabled);
    if(!el)fail('option '+key);
    el.click();
  }
  function type(s){
    const t=find('textarea');
    if(!t)fail('field');
    if(t.hidden)act('input-mode');
    t.value=s;t.dispatchEvent(new Event('input'));act('check');
  }
  if(n>1){
    act('itinerary');act('week:'+n);
    if(db().week!==n)fail("cannot go to next week");
  }
  act('book');
  if(!find('.print'))fail("print");
  act('home');
  for(const [j,a] of tasks.entries()){
    act('start:'+j);
    if(window.semesterHost && j===0 && !week.project) {
      for(let k=0;k<60&&!find(".stage");k++)await new Promise(resolve=>setTimeout(resolve,10));
    }
    if(n===1&&!j)act('mute');
    // Cover every authored item, including the optional extended path.
    if(find('[data-act="leo-extended"]'))act('leo-extended');
    for(const [index,original] of a.entries()){
      const s=original.vocabularyTask || original;
      if(document.documentElement.scrollWidth>innerWidth+1)fail("overflow "+index);
      if(s.scene&&!find('.voices span'))fail('scene '+s.scene);
      if(s.learn)act('hide');
      if(s.kind==='note'){
        type(s.example||'¿Podés confirmar el cambio para mañana?');
        act('accept');continue;
      }
      if(s.kind==='tiles')s.keys[0].split(/\s+/).forEach(pick);
      else if(s.kind==='type')type(s.keys[0]);
      else if(s.kind==='spot')act('spot:A');
      else pick(s.choices.find(choice=>s.keys.some(key=>key.toLowerCase()===choice.toLowerCase()))||s.keys[0]);
      act('next');
    }
    if(!db().log[n+'-'+j].done)fail('unfinished '+j);
    if(j<4&&db().seals[n])fail('early seal');
    if(!quiz&&j===4){act('passport');act('home')}else act('home');
  }
  if(quiz){
    act('culture');act('quiz');
    if(n===1){
      for(const q of quiz)pick(q[3]);
      if(db().seals[n])fail('wrong stamp');
      act('quiz');
    }
    quiz.forEach((q,i)=>pick(i===0?q[3]:q[2]));
    if(!db().seals[n])fail('missing seal');
    act('duo');act('role:0');act('duo');act('role:1');act('duo');act('compareduo');
    find('dialog summary').click();act('agreed');if(find('dialog[open]'))act('shut');act('home');
  }
  if(!db().seals[n])fail('missing project');
  return tasks.flat().length;
}
async function check(browser,city) {
  const ctx=await browser.newContext({viewport:{width:390,height:844},locale:"fr-CA"});
  const origin="http://127.0.0.1:"+server.address().port;
  const page=await ctx.newPage(), errors=[];
  page.setDefaultTimeout(8000);
  page.on("pageerror",e=>{errors.push(e.message);if(errors.length===1)console.log(e.stack?.slice(0,310))});
  page.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url())});
  if(mode==="native")await page.addInitScript(()=>{
    window.ReactNativeWebView={postMessage:json=>{
      const msg=JSON.parse(json);
      if(msg.type==="ready")window.startSemester(JSON.parse(localStorage.saved||"{}"));
      if(msg.type==="store")localStorage.saved=JSON.stringify({[msg.key]:msg.value});
      if(msg.type==="travel")setTimeout(()=>window.confirmTravel(msg.id,true),0);
    }};
  });
  const url=origin+"/"+city+"/index.html";
  await page.goto(url);
  const film=page.locator("yo-departure dialog[open] video");
  if(mode!=="native"){
    await film.waitFor();
    await page.waitForFunction(()=>document.querySelector("yo-departure").shadowRoot.querySelector("video").currentTime>.1);
    await page.locator("yo-departure header button").click();
  }
  await page.locator(".trip-map").waitFor();
  const snap=tag=>page.screenshot({path:path.join(process.env.YO_TEST_OUT||path.dirname(dir),mode+"-"+city+"-"+tag+".png")});
  if(mode==="public")await page.locator("#visit-notice-ok").click();
  await snap("home");
  assert.ok(await page.locator("header .itinerary").evaluate(e=>e.offsetHeight<70));
  assert.ok(await page.locator("main .primary").first().evaluate(e=>e.getBoundingClientRect().bottom<innerHeight-60));
  if(mode==="native"){
    await page.evaluate(()=>window.semesterTab("journal"));
    await page.locator('[data-act=notes]').first().waitFor();
    await page.evaluate(()=>window.semesterTab("passport"));
    await page.getByRole("heading",{name:"Mon passeport"}).waitFor();
    await page.evaluate(()=>window.semesterTab("map"));
    await page.locator(".trip-map").waitFor();
  }
  const total=await page.evaluate(()=>weekData.weeks.length);
  assert.equal(total,mode==="public"?1:16);
  if(mode==="tickets"){
    await testTickets(ctx,page,url,city);
    await ctx.close();return;
  }
  for(let i=1,sum=0;i<=total;i++){
    try{sum+=await page.evaluate(complete,i)}
    catch(e){await snap("fail");throw e}
    if(i%4===0||i===total)console.log(city,"week",i,"activities",sum);
    if(i%4===0 || i===1){
      await page.reload();
      await page.locator(".trip-map").waitFor();
      if(mode==="native")await page.evaluate(()=>window.semesterTab("passport"));
      else await page.locator('nav [data-act=passport]').click();
      assert.equal(await page.locator(total===1?'.passport-award':'.won').count(),i);
      if(i===total){await page.waitForTimeout(320);await snap("passport");}
      if(mode==="native")await page.evaluate(()=>window.semesterTab("map"));
      else await page.locator('nav [data-act=home]').click();
    }
  }
  assert.deepEqual(errors,[]);
  console.log(city, "passed",total*5,"sessions", total,"stamps");
  await ctx.close();
}
async function testTickets(ctx,page,url,city) {
  const two=await ctx.newPage();await two.goto(url);
  const enter=p=>p.locator("main .primary").first().click();
  const buy=p=>p.locator('button[value=yes]').click();
  const wallet=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("yopratiqo:semester:wallet:v1")));
  await enter(page);await enter(two);
  await Promise.all([buy(page),buy(two)]);
  await page.locator(".stage").first().waitFor();
  assert.deepEqual((await wallet()).map(x=>x.amount),[2000,-1500]);
  await two.goto(url.replace(city,city==="bologne"?"montevideo":"bologne"));
  await two.locator("yo-departure header button").click();
  await enter(two);
  await two.getByText(/Il manque 1000 pièces/).waitFor();
  assert.equal((await wallet()).length,2);
  console.log(city,"two tabs: one debit, second country insufficient");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=await chromium.launch({executablePath:process.env.YO_CHROME || (process.platform==="win32"?"C:/Program Files/Google/Chrome/Application/chrome.exe":undefined)});
  try{for(const city of which?[which]:["bologne","montevideo"])await check(browser,city)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
