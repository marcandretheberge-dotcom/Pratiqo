"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Inbox, Megaphone, MessageCircle, PenLine, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n/types";
import { INBOX_PAGE_SIZE, type TeamList } from "@/lib/teamInbox";
import { teamCopy } from "./copy";
import { inboxChanged, inboxClient, type Target } from "./client";
import { Compose } from "./Compose";
import InboxAlerts from "./InboxAlerts";
import { InboxPending } from "./InboxPending";
import { Conversation } from "./Conversation";
import styles from "./inbox.module.css";

type Props = { admin?: boolean; target?: Target; back: string; language?: Locale };
type Screen = { mode: "list" | "announce" } | {mode:"write"; target?: Target} | {mode:"detail"; id:string};

export default function TeamInbox(props: Props) {
  const { user, loading } = useAuth();
  const { locale } = useLocale();
  const lang = props.language ?? locale;
  const c = useMemo(() => teamCopy(lang), [lang]);
  if (loading) return <InboxPending language={lang}><p className={styles.state} role="status">{c.loading}</p></InboxPending>;
  if (!user || user.is_anonymous) return <div className={styles.state}>
    <Link href="/login?next=%2Faccount%2Finbox">{c.login}</Link>
  </div>;
  // Tear down all drafts and pending reads on an account or target change.
  return <Mailbox key={JSON.stringify([user.id, props.admin, props.target])} {...props} actor={user.id} c={c}/>;
}

function Mailbox({ admin=false, target, back, actor, c }: Props & { actor: string; c: ReturnType<typeof teamCopy> }) {
  const { t } = c;
  const { profile, profileHydrated } = useAuth();
  const role = profileHydrated && profile?.id === actor ? profile.role : null;
  const client = useMemo(() => inboxClient(actor, admin), [actor, admin]);
  const [screen, setScreen] = useState<Screen>(target ? { mode: "write", target } : { mode: "list" });
  const [success, setSuccess] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const [list, setList] = useState<TeamList>();
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const offsetRef = useRef(0);
  const activeRequest = useRef({ generation: 0 });
  const show = (next: Screen, sent=false) => {
    setSuccess(sent);
    setScreen(next);
    if (next.mode === "list") {setList(undefined);setOffset(0);}
    if (admin && target && window.location.pathname === "/admin/messages" && window.location.search) {
      window.history.replaceState(window.history.state, "", "/admin/messages");
    }
    top.current?.focus({preventScroll:true});
    top.current?.scrollIntoView({block:"nearest"});
  };
  const close = () => show({ mode:"list" });
  const refresh = useCallback(async (start: number) => {
    const request = ++activeRequest.current.generation;
    try {
      const data = await client.get<TeamList>("list", { offset:String(start) });
      if (request !== activeRequest.current.generation) return;
      setList(data); setError(""); setOffset(start);
    } catch (e) {
      if (request === activeRequest.current.generation) setError(c.error(e));
    } finally {
      if (request === activeRequest.current.generation) setBusy(false);
    }
  }, [client,c]);
  const loadPage = (start: number) => {
    setBusy(true);
    void refresh(start);
  };
  useEffect(() => {
    if (screen.mode !== "list") return;
    const requests = activeRequest.current;
    void refresh(0);
    const tick = () => {
      if (document.visibilityState === "visible" && !offsetRef.current) void refresh(0);
    };
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange",tick);
    return () => { requests.generation++; window.clearInterval(timer); document.removeEventListener("visibilitychange",tick); };
  }, [refresh, screen.mode]);
  useEffect(() => { offsetRef.current = offset; }, [offset]);

  return <div className={styles.shell + " ph-no-capture"} data-ph-no-capture="" data-sentry-block="" lang={c.locale}>
    <Link className={styles.ghost} href={back}><ArrowLeft size={17}/>{admin ? "Admin" : c.back}</Link>
    <div className={styles.title}>
      <div className={styles.mark}><ShieldCheck size={26} aria-hidden/></div>
      <div>
        <h1 ref={top} tabIndex={-1}>{admin ? t("Messagerie de l’équipe", "Team inbox", "Buzón del equipo") : c.title}</h1>
        <p>{admin ? t("Les réponses privées arrivent ici.", "Private replies arrive here.", "Las respuestas privadas llegan aquí.") :
          t("La même boîte dans Pratiqo, YoPratiqo et le Café.", "One inbox for Pratiqo, YoPratiqo and the Café.", "Un buzón para Pratiqo, YoPratiqo y el Café.")}</p>
      </div>
    </div>
    {success && <p role="status" className={styles.sent}>{c.sent}</p>}
    {screen.mode==="list" && <>
      {!admin && (role === "student" || role === "teacher") && <InboxAlerts actor={actor} language={c.locale}/>}
      {!admin && role === "admin" && <Link className={styles.primary} href="/admin/messages">
        <Inbox size={17} aria-hidden/>{t("Messagerie de l’équipe", "Team inbox", "Buzón del equipo")}
      </Link>}
      {admin && <div className={styles.buttons}>
        <button className={styles.primary} onClick={()=>show({mode:"write"})}><PenLine size={17}/>{t("Écrire à une personne","Message one person","Escribir a una persona")}</button>
        <button className={styles.secondary} onClick={()=>show({mode:"announce"})}><Megaphone size={17}/>{t("Créer une annonce","New announcement","Crear un anuncio")}</button>
      </div>}
      <section className={styles.panel} aria-busy={busy || (!list && !error)}>
        <header className={styles.toolbar}>
          <h2>{c.list}{!!list?.unread && <span className={styles.badge} aria-label={c.unread+" · "+list.unread}>{list.unread}</span>}</h2>
          <button className={styles.ghost} disabled={busy} onClick={()=>loadPage(offset)} aria-label={c.refresh}><RefreshCw size={17}/></button>
        </header>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!list && !error && <div className={styles.state} role="status">{c.loading}</div>}
        {list && !list.items.length && <div className={styles.state}><Inbox size={33} aria-hidden/>
          <h2>{t("Aucun message pour le moment", "No messages yet", "Aún no hay mensajes")}</h2>
          {!admin && <p>{t("Les messages de notre équipe apparaîtront ici.", "Messages from our team will appear here.", "Aquí aparecerán los mensajes del equipo.")}</p>}
        </div>}
        {list?.items.map(item => <button key={item.id} className={styles.thread} data-unread={item.unread}
          onClick={() => show({mode:"detail",id:item.id})}>
          <span className={styles.icon}>{item.announcement ? <Megaphone size={18}/> : <MessageCircle size={18}/>}</span>
          <span className={styles.info}>
            <span className={styles.meta}>
              <span>{item.announcement ? c.notice : admin ? item.recipient?.name || item.recipient?.email || item.recipient?.id.slice(0,8) : c.team}</span>
              {item.unread && <b>{c.unread}</b>}
              <time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleDateString(c.locale,{month:"short",day:"numeric",year:"numeric"})}</time>
            </span>
            <strong dir="auto">{item.subject}</strong>
            <span className={styles.excerpt} dir="auto">{item.preview}</span>
          </span>
          <ChevronRight size={18} aria-hidden/>
        </button>)}
        {(offset>0 || list?.more) && <div className={styles.buttons}>
          {offset>0 && <button className={styles.ghost} disabled={busy} onClick={() => void refresh(offset-INBOX_PAGE_SIZE)}>{t("Plus récents","Newer","Más recientes")}</button>}
          {list?.more && <button className={styles.ghost} disabled={busy} onClick={() => void refresh(offset+INBOX_PAGE_SIZE)}>{c.older}</button>}
        </div>}
      </section>
    </>}
    {admin && (screen.mode==="write" || screen.mode==="announce") &&
      <Compose c={c} client={client} close={close} broadcast={screen.mode==="announce"} target={screen.mode==="write"?screen.target:undefined}
        sent={id=>{inboxChanged();show({mode:"detail",id},true);}}/>}
    {screen.mode==="detail" && <Conversation key={screen.id} c={c} client={client} admin={admin} id={screen.id} close={close}/>}
  </div>;
}
