"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, LockKeyhole, Megaphone, RefreshCw, Send } from "lucide-react";
import { INBOX_BODY_MAX, lessonLabel, type TeamDetail, type TeamLine } from "@/lib/teamInbox";
import type { Copy } from "./copy";
import { inboxChanged, type InboxClient } from "./client";
import styles from "./inbox.module.css";

type Props = { id: string; client: InboxClient; admin: boolean; c: Copy; close: () => void };

export function Conversation({ id, client, admin, c, close }: Props) {
  const { t } = c;
  const [detail, setDetail] = useState<TeamDetail>();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedSend, setFailedSend] = useState("");
  const [readError, setReadError] = useState(false);
  const pending = useRef(false);
  const receipt = useRef<{ body:string; requestId:string } | null>(null);
  const latest = useRef({ generation: 0 });
  const bottom = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const load = useCallback(async (before?: number) => {
    const generation = ++latest.current.generation;
    try {
      const next = await client.get<TeamDetail>("detail", { id, before: before?.toString() });
      if (generation !== latest.current.generation) return;
      setError("");
      setDetail(prev => {
        if (!prev) return next;
        const byId = new Map<number, TeamLine>();
        for (const m of [...prev.messages, ...next.messages]) byId.set(m.id, m);
        // A long offline gap may span more than a full page.
        if (!before && next.messages[0]?.id > prev.messages.at(-1)!.id + 1) return next;
        return {
          item: before ? prev.item : next.item,
          messages: [...byId.values()].sort((a, b) => a.id - b.id),
          more: before ? next.more : prev.more,
        };
      });
    } catch (e) {
      if (generation === latest.current.generation) setError(c.error(e));
    } finally {
      if (generation === latest.current.generation) setLoading(false);
    }
  }, [client, id, c]);

  useEffect(() => {
    const requests = latest.current;
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible" && !pending.current) void load();
    };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      requests.generation++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const item = detail?.item;
  const through = detail?.messages.at(-1)?.id;
  useEffect(() => {
    if (!through || !item?.unread || !bottom.current) return;
    let disposed = false, started = false;
    const node = bottom.current;
    const read = () => {
      if (started || disposed || document.visibilityState !== "visible") return;
      const box = node.getBoundingClientRect();
      if (box.top > window.innerHeight || box.bottom < 0) return;
      started = true;
      void client.post("read", { id, through }).then(() => {
        if (disposed) return;
        setReadError(false);
        setDetail(old => old?.messages.at(-1)?.id === through
          ? { ...old, item: { ...old.item, unread: false } } : old);
        inboxChanged();
      }).catch(() => { if (!disposed) { setReadError(true); started = false; } });
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(read) : null;
    observer?.observe(node);
    document.addEventListener("visibilitychange", read);
    read();
    return () => {
      disposed = true;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", read);
    };
  }, [id, client, through, item?.unread, item?.updatedAt, detail?.messages]);

  useEffect(() => {
    if (!through || !first.current) return;
    first.current = false;
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [through, detail]);

  async function send() {
    const body = draft.trim();
    if (!body || pending.current || !item || item.announcement) return;
    pending.current = true; setSending(true); setFailedSend("");
    try {
      if (receipt.current?.body !== body) receipt.current = { body, requestId: crypto.randomUUID() };
      await client.post("reply", { id, ...receipt.current });
      receipt.current = null; setDraft("");
      first.current = true;
      inboxChanged();
      await load();
    } catch (e) {
      setFailedSend(c.error(e));
    } finally {
      pending.current = false; setSending(false);
    }
  }
  const person = item?.recipient;
  const contact = person?.name || person?.email || person?.id.slice(0, 8);
  return <section className={styles.panel}>
    <header className={styles.toolbar}>
      <button className={styles.ghost} disabled={sending} onClick={close}><ArrowLeft size={17}/>{c.list}</button>
      <button className={styles.ghost} aria-label={c.refresh} disabled={loading || sending} onClick={() => { setLoading(true); void load(); }}>
        <RefreshCw size={18}/>
      </button>
    </header>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!detail && (!error || loading) && <p className={styles.state} role="status">{c.loading}</p>}
    {detail && item && <>
      <div className={styles.topic}>
        <span className={styles.tag}>{item.announcement ? <><Megaphone size={15}/>{c.notice}</> : <><LockKeyhole size={15}/>{c.direct}</>}</span>
        <h2>{item.subject}</h2>
        {admin && person && <p>{contact} {person.name && person.email && <small>· {person.email}</small>}</p>}
        {admin && item.announcement && <small>{item.count} {item.count === 1 ? t("compte", "account", "cuenta") : t("comptes", "accounts", "cuentas")}</small>}
        {item.booking && <p>{c.lesson} · {lessonLabel(item, c.locale) || item.booking.slice(0, 8)}</p>}
      </div>
      {detail.more && <button className={styles.ghost} disabled={loading} onClick={() => { setLoading(true); void load(detail.messages[0].id); }}>{c.older}</button>}
      <ol className={styles.lines} aria-live="polite" aria-relevant="additions">
        {detail.messages.map(m => <li key={m.id} className={m.fromTeam === admin ? styles.mine : styles.theirs}>
          <div><strong>{m.fromTeam ? c.team : admin ? contact : c.you}</strong>
            <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString(c.locale, {dateStyle:"medium",timeStyle:"short"})}</time>
          </div>
          <p dir="auto">{m.body}</p>
        </li>)}
      </ol>
      <div ref={bottom} className={styles.end}/>
      {readError && <p role="status" className={styles.error}>{t("Lecture non enregistrée. Actualise pour réessayer.", "Could not mark as read. Refresh to retry.", "No se pudo marcar como leído. Actualiza para reintentar.")}</p>}
      {item.announcement ?
        <p className={styles.notice}>{t("Les réponses sont désactivées pour cette annonce.", "Replies are off for this announcement.", "Las respuestas están desactivadas para este anuncio.")}</p> :
        <form className={styles.composer} onSubmit={e => {e.preventDefault(); void send();}}>
          {failedSend && <p role="alert" className={styles.error}>{failedSend}</p>}
          <label htmlFor="team-reply">{admin ? t("Répondre au nom de Pratiqo", "Reply as Pratiqo", "Responder como Pratiqo") :
            t("Répondre à l’équipe Pratiqo", "Reply to the Pratiqo team", "Responder al equipo Pratiqo")}</label>
          <div className={styles.row}>
            <textarea id="team-reply" value={draft} rows={2} placeholder={c.placeholder} maxLength={INBOX_BODY_MAX}
              disabled={sending} onChange={e=>setDraft(e.target.value)} />
            <button disabled={!draft.trim() || sending} className={styles.primary} aria-label={sending ? c.sending : c.send}>
              <Send size={18}/><span>{sending ? c.sending : c.send}</span>
            </button>
          </div>
        </form>}
    </>}
  </section>;
}
