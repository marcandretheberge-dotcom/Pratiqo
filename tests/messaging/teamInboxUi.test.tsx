import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import * as React from "react";
import { PGlite } from "@electric-sql/pglite";

// Drive the actual React inbox and SQL through a fake transport in one local
// process. Authenticated identities, user names and lessons are fictional.
const req = createRequire(process.cwd()+"/package.json");
const { JSDOM } = req("jsdom");
const dom = new JSDOM("<!doctype html><body></body>",{url:"https://pratiqo.invalid/admin/messages",pretendToBeVisual:true});
Object.assign(dom.window.HTMLElement.prototype, { scrollIntoView() {} });
for (const [key,value] of Object.entries({
  window:dom.window, document:dom.window.document, navigator:dom.window.navigator, self:dom.window,
  HTMLElement:dom.window.HTMLElement, MutationObserver:dom.window.MutationObserver, Event:dom.window.Event,
  IS_REACT_ACT_ENVIRONMENT:true, React,
})) Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
req.extensions[".css"] = mod => {mod.exports = {};};
const { render, cleanup, fireEvent, waitFor, screen, configure } = req("@testing-library/react") as typeof import("@testing-library/react");
configure({asyncUtilTimeout:8000});
const admin = randomUUID(), student = randomUUID(), tutor = randomUUID(), booking = randomUUID();
let actor = admin;
function substitute(id: string, exports: object) {
  const filename=req.resolve(id);
  req.cache[filename]={id:filename,filename,loaded:true,exports} as NodeModule;
}
substitute("./components/AuthProvider.tsx",{useAuth:()=>({
  user:{id:actor}, loading:false, profileHydrated:true,
  profile:{id:actor, role:actor===admin?"admin":actor===student?"student":"teacher"},
})});
substitute("./components/team-inbox/InboxAlerts.tsx",{__esModule:true, default:()=><button>Device alerts</button>});
substitute("./lib/locale-context.tsx",{useLocale:()=>({locale:"fr"})});
substitute("./lib/supabase.ts",{getSupabaseClient:()=>({ auth:{getSession:async()=>({data:{session:{user:{id:actor},access_token:actor}}})} })});
substitute("next/link",{__esModule:true,default:(props:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a {...props}/>});
const TeamInbox = req("./components/team-inbox/TeamInbox.tsx").default as typeof import("@/components/team-inbox/TeamInbox").default;

test("booking conversation, personal replies, lost acknowledgement and confirmed announcements",async t=>{
  const db = new PGlite();
  const original=global.fetch;
  t.after(async()=>{ cleanup();dom.window.close();global.fetch=original;await db.close(); });
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY,email text,is_anonymous boolean DEFAULT false,deleted_at timestamptz,banned_until timestamptz);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY,name text,email text,role text,is_active boolean DEFAULT true,
      deactivated_at timestamptz, deletion_requested_at timestamptz,deleted_at timestamptz,anonymized_at timestamptz);
    CREATE TABLE public.teachers (id text PRIMARY KEY,user_id uuid);
    CREATE TABLE public.bookings (id uuid PRIMARY KEY,teacher_id text,student_id uuid,slot_date date,time_slot text,date text,time text);
  `);
  await db.exec(readFileSync("supabase/migrations/20261231120000_pratiqo_inbox.sql","utf8"));
  for (const [id,name,role] of [[admin,"Staff","admin"],[student,"Kim","student"],[tutor,"Alex","teacher"]]) {
    await db.query("insert into auth.users(id) values($1)",[id]);
    await db.query("insert into public.profiles(id,name,email,role) values($1,$2,$3,$4)",[id,name,name+"@example.test",role]);
  }
  await db.query("insert into public.teachers values('teacher', $1)",[tutor]);
  await db.query("insert into public.bookings values($1,'teacher',$2,'2027-01-08','13:00',null,null)",[booking,student]);
  const log:string[]=[];
  const attempts:string[]=[];
  let loseAck=true;
  global.fetch=async(input,init)=>{
    const url=new URL(String(input),"https://pratiqo.invalid");
    assert.equal(url.origin,"https://pratiqo.invalid");
    const team=url.pathname==="/api/admin/messages";
    assert.ok(team || url.pathname==="/api/inbox");
    const id=new Headers(init?.headers).get("authorization")!.slice(7);
    const payload=init?.body?JSON.parse(String(init.body)):Object.fromEntries(url.searchParams);
    const {action,view,...args}=payload;
    const command=action||view;
    log.push(command);
    const result=await db.query<{data:{error?:string}}>("SELECT public.pratiqo_inbox($1,$2,$3,$4) AS data",[id,team,command,JSON.stringify(args)]);
    if(command==="send"){
      attempts.push(args.requestId);
      if(loseAck){loseAck=false;throw new Error("ack lost");}
    }
    const data=result.rows[0].data;
    return Response.json(data,{status:data.error?409:200});
  };
  const click=async(text:string|RegExp)=>fireEvent.click(await screen.findByRole("button",{name:text}));
  const fill=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  render(<TeamInbox back="/yo" language="en"/>);
  assert.equal(screen.getByRole("link",{name:"Team inbox"}).getAttribute("href"),"/admin/messages");
  assert.equal(screen.queryByRole("button",{name:"Device alerts"}), null);
  await screen.findByText("No messages yet");
  cleanup();

  render(<TeamInbox admin target={{recipient:tutor,booking}} back="/admin" language="en"/>);
  await screen.findByText("Alex");
  await click("Suggest rescheduling");
  const draft = (screen.getByLabelText("Message") as HTMLTextAreaElement).value;
  assert.match(draft,/your student/);
  assert.match(draft,/January 8, 2027 · 13:00/);
  assert.doesNotMatch(draft,/your teacher/);
  assert.equal(attempts.length,0);
  cleanup();

  render(<TeamInbox admin target={{recipient:student,booking}} back="/admin"/>);
  await screen.findByText("Kim");
  assert.equal(screen.queryByText("Alex"),null);
  await click("Proposer un changement de date");
  assert.match((screen.getByLabelText("Message") as HTMLTextAreaElement).value,/8 janvier 2027 · 13:00/);
  await click("Envoyer");
  await screen.findByRole("alert");
  await click("Envoyer");
  await screen.findByText("Message envoyé");
  await screen.findByText("Nouvelle date pour votre cours");
  assert.equal(attempts.length,2);
  assert.equal(new Set(attempts).size,1);
  cleanup();

  actor=student;
  render(<TeamInbox back="/yo" language="en"/>);
  assert.ok(screen.getByRole("button",{name:"Device alerts"}));
  assert.equal(screen.queryByRole("link",{name:"Team inbox"}), null);
  await click(/New|Nouvelle date/);
  await screen.findByText(/votre prof/);
  await screen.findByText(/Booking · January 8, 2027 · 13:00/);
  assert.equal(screen.queryByText(/@example.test/),null);
  assert.equal(screen.queryByText("Staff"),null);
  assert.equal(screen.queryByText("New announcement"),null);
  await waitFor(()=>assert.ok(log.includes("read")));
  fill("Reply to the Pratiqo team","Friday after 3? <b>Thanks</b>");
  await click("Send");
  const answer=await screen.findByText("Friday after 3? <b>Thanks</b>");
  assert.equal(answer.querySelector("b"),null);
  cleanup();

  actor=tutor;
  render(<TeamInbox back="/cafe" language="es"/>);
  assert.ok(screen.getByRole("button",{name:"Device alerts"}));
  await screen.findByText("Aún no hay mensajes");
  cleanup();

  actor=admin;
  render(<TeamInbox admin back="/admin"/>);
  await click(/Nouvelle date/);
  await screen.findByText("Friday after 3? <b>Thanks</b>");
  await click("Tous les messages");
  await click("Créer une annonce");
  fill("Objet","Entretien du site");fill("Message","De retour à midi");
  await click("Vérifier l’annonce");
  const checkbox=await screen.findByRole("checkbox",{name:/2 comptes/});
  assert.ok((screen.getByRole("button",{name:"Publier l’annonce"}) as HTMLButtonElement).disabled);
  assert.equal(log.includes("announce"),false);
  await db.query("update profiles set is_active=false where id=$1",[tutor]);
  fireEvent.click(checkbox);
  await click("Publier l’annonce");
  await screen.findByText(/nombre de destinataires a changé/);
  await click("Vérifier l’annonce");
  fireEvent.click(await screen.findByRole("checkbox",{name:/1 compte\./}));
  await click("Publier l’annonce");
  await screen.findByText("Message envoyé");
  await screen.findByText("De retour à midi");
  cleanup();

  actor=student;
  render(<TeamInbox back="/cafe" language="es"/>);
  await click(/Entretien du site/);
  await screen.findByText("De retour à midi");
  assert.equal(screen.queryByRole("textbox"),null);
  assert.ok(screen.getByText(/respuestas están desactivadas/));
  cleanup();
});
