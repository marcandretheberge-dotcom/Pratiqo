// Run with node --import tsx scripts/review/test-semester-wallet.cjs <apps/mobile>.
// Disposable in-memory Postgres, no production URLs, accounts or environment variables.
const {PGlite}=require("@electric-sql/pglite");
const {readFileSync}=require("node:fs");
const {createHash,randomUUID}=require("node:crypto");
const path=require("node:path");
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {watchAccount}=require("../../lib/mobile/sharedAccount.ts");
const mobile=path.resolve(process.argv[2] || "apps/mobile");
const {reviewWallet,quote}=require(path.join(mobile,"src/offline/travel.ts"));
const {accountNotice,walletRequest}=require(path.join(mobile,"src/offline/accountPolicy.ts"));
const stops=Array.from({length:12},(_,i)=>"u"+String(i+1).padStart(2,"0"));
const courses=[{stops},{id:"espagnol-course",semester:{stops},stops}];
const flight="flight:espagnol-course",market="trip:espagnol-course:u02",italy="flight:italian-course";
const alex=randomUUID(),nina=randomUUID();
const scope=id=>createHash("sha256").update("pratiqo:offline:"+id).digest("hex");
function phone(id){
  const store=new Map();
  return reviewWallet({
    getItem:async key=>store.get(key)??null,
    setItem:async(key,value)=>store.set(key,value)
  },courses,Date.now,"learner:"+scope(id)+":");
}
const db=new PGlite();
async function user(id){
  await db.query("select set_config('test.account',$1,false)",[id]);
}
async function sync(owner,tickets){
  const r=await db.query("select public.yo_review_travel_sync($1,$2::text[]) as ledger",[owner,tickets]);
  return r.rows[0].ledger;
}
const total=entries=>entries.reduce((n,x)=>n+x.amount,0);

test("isolated semester receipts",async t=>{
  t.after(async()=>db.close());
  await db.exec(`
    create role authenticated; create role anon; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.account',true),'')::uuid$$;
  `);
  await db.query("insert into auth.users values ($1),($2)",[alex,nina]);
  await db.exec(readFileSync(path.join(__dirname,"semester-wallet.sql"),"utf8"));
  await db.exec("set role anon");
  await assert.rejects(sync(scope(alex),[]),/permission denied/);
  await db.exec("set role authenticated");
  await user(alex);
  await assert.rejects(db.query("select * from yo_review.wallet"),/permission denied/);
  await assert.rejects(sync(scope(nina),[]),/wrong_account/);
  for(const ticket of ["welcome","month:2027-01","trip:italian-course:u01","flight:fake",null]){
    await assert.rejects(sync(scope(alex),[ticket]),/invalid_ticket/);
  }
  await assert.rejects(sync(scope(alex),[market]),/missing_flight/);
  const a=phone(alex),b=phone(alex),owner=scope(alex);
  await t.test("both offline devices send the same flight and the same Mercado under two names",async()=>{
    await a.pay(flight);await b.pay(flight);
    await a.pay("trip:espagnol-course:mercado-del-puerto");
    await b.pay(market);
    const one=await a.ticketIds(owner),two=await b.ticketIds(owner);
    assert.deepEqual(one,[flight,market]);assert.deepEqual(one,two);
    const [left,right]=await Promise.all([sync(owner,one),sync(owner,two)]);
    assert.deepEqual(left,right);
    assert.equal(left.length,3);
    assert.equal((await a.reconcile(owner,left)).after,300);
    assert.equal((await b.reconcile(owner,right)).after,300);
    assert.equal(quote(courses[1],"mercado-del-puerto",(await a.read()).ledger),undefined);
  });
  await t.test("stale receipt and overspending never remove an offline ticket or change the server",async()=>{
    const stale=await sync(owner,[]);
    await a.pay("trip:espagnol-course:u03");
    await assert.rejects(a.reconcile(owner,stale),/wallet_conflict/);
    assert.equal((await a.read()).after,100);
    await assert.rejects(sync(owner,[...await a.ticketIds(owner),italy]),/insufficient_coins/);
    assert.deepEqual(await sync(owner,[]),stale);
    const current=await sync(owner,await a.ticketIds(owner));
    assert.equal((await b.reconcile(owner,current)).after,100);
    await assert.rejects(b.reconcile(scope(nina),current),/wrong_account/);
    await user(nina);
    assert.equal(total(await sync(scope(nina),[])),2000);
    await user(alex);
    assert.equal(total(await sync(owner,[])),100);
  });
  await t.test("six missed UTC months are granted once, then Italy uses the same balance",async()=>{
    await db.exec("reset role");
    await db.query(`update yo_review.wallet set entries=(select jsonb_agg(
        jsonb_set(item,'{at}',to_jsonb((extract(epoch from
          (date_trunc('month',now() at time zone 'UTC') - interval '6 months') at time zone 'UTC')*1000)::bigint))
        order by ord) from jsonb_array_elements(entries) with ordinality as j(item,ord)) where owner=$1`,[nina]);
    await db.exec("set role authenticated");
    await user(nina);
    const first=await sync(scope(nina),[flight]);
    assert.equal(total(first),1700);
    assert.deepEqual(await sync(scope(nina),[]),first);
    const final=await sync(scope(nina),[flight,italy]);
    assert.equal(total(final),200);
    assert.equal((await phone(nina).reconcile(scope(nina),final)).after,200);
    await user(alex);
  });
  await t.test("verified web account to native wallet bridge and back",async()=>{
    const page="https://www.pratiqo.ca/cafe",origin=new URL(page).origin,nonce=randomUUID();
    const device=phone(alex);
    const win=Object.assign(new EventTarget(),{setTimeout,clearTimeout,location:{origin},__PRATIQO_ACCOUNT_V1__:nonce});
    Object.assign(globalThis,{window:win,document:Object.assign(new EventTarget(),{hidden:false})});
    Object.defineProperty(navigator,"onLine",{value:true,configurable:true});
    const client={
      auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
        getSession:async()=>({data:{session:{user:{id:alex},access_token:"never-sent"}}}),
        getUser:async()=>({data:{user:{id:alex}}})},
      rpc:async(name,args)=>{
        assert.equal(name,"yo_review_travel_sync");
        assert.deepEqual(Object.keys(args).sort(),["p_scope","p_tickets"]);
        return {data:await sync(args.p_scope,args.p_tickets)};
      }
    };
    const attempt=randomUUID();
    const done=Promise.withResolvers();
    win.top=win;
    win.ReactNativeWebView={async postMessage(raw){
      try{
        assert.ok(!raw.includes("never-sent"));
        const msg=accountNotice(page,raw,nonce);
        assert.equal(msg.scope,owner);
        if(msg.type==="offer"){
          const request=walletRequest(nonce,owner,attempt,await device.ticketIds(owner));
          new Function("window","location",request)(win,win.location);
        }else if(msg.type==="receipt"){
          assert.equal(msg.attempt,attempt);
          done.resolve(await device.reconcile(owner,msg.entries));
        }
      }catch(error){done.reject(error)}
    }};
    const end=watchAccount(client,true);
    const timeout=setTimeout(()=>done.reject(Error("missing receipt")),3500);
    try{assert.equal((await done.promise).after,100)}
    finally{clearTimeout(timeout);end();delete globalThis.window;delete globalThis.document;delete navigator.onLine}
  });
});
