"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, LockKeyhole, Megaphone, Search, Send } from "lucide-react";
import { INBOX_BODY_MAX, INBOX_SUBJECT_MAX, lessonLabel, type Addressee, type Destination } from "@/lib/teamInbox";
import { InboxError, type InboxClient, type Target } from "./client";
import type { Copy } from "./copy";
import styles from "./inbox.module.css";

type Props = {
  client: InboxClient; c: Copy; target?: Target; broadcast: boolean;
  close: () => void; sent: (id: string) => void;
};

function Name({ person }: { person: Addressee }) {
  return <span className={styles.name}>
    <strong>{person.name?.trim() || person.email || person.id}</strong>
    <small>{person.name && person.email ? person.email : person.id.slice(0, 8)}</small>
  </span>;
}

function FindPerson({ client, c, choose }: Pick<Props, "client" | "c"> & { choose: (target: Target) => void }) {
  const { t } = c;
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Addressee[]>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  async function search() {
    if (!q.trim() || loading) return;
    const attempt = ++generation.current;
    setLoading(true); setError(""); setResults(undefined);
    try {
      const data = await client.post<{ items: Addressee[] }>("search", { q: q.trim() });
      if (generation.current === attempt) setResults(data.items);
    } catch (e) {
      if (generation.current === attempt) setError(c.error(e));
    } finally {
      if (generation.current === attempt) setLoading(false);
    }
  }
  return <div className={styles.form}>
    <form onSubmit={e => { e.preventDefault(); void search(); }}>
      <label htmlFor="team-search">{t("À qui veux-tu écrire ?", "Who are you writing to?", "¿A quién quieres escribir?")}</label>
      <div className={styles.row}>
        <input type="search" id="team-search" autoComplete="off" maxLength={100} value={q}
          placeholder={t("Nom ou courriel", "Name or email", "Nombre o correo")}
          onChange={e => { generation.current++; setQ(e.target.value); setResults(undefined); setError(""); setLoading(false); }} />
        <button className={styles.primary} disabled={!q.trim() || loading} aria-label={t("Rechercher", "Search", "Buscar")}><Search size={19}/></button>
      </div>
    </form>
    {loading && <p role="status">{c.loading}</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {results && !results.length && <p role="status">{t("Aucun compte trouvé.", "No accounts found.", "No se encontraron cuentas.")}</p>}
    {results?.map(person => <button className={styles.person} key={person.id}
      onClick={() => choose({ recipient: person.id })}><Name person={person} /></button>)}
    {results?.length === 20 && <p>{t("Précise ta recherche pour affiner les résultats.", "Narrow your search for more precise results.", "Afina tu búsqueda para obtener resultados más precisos.")}</p>}
  </div>;
}

export function Compose({ client, c, broadcast, target, close, sent }: Props) {
  const { t } = c;
  const [person, setPerson] = useState(target);
  const [to, setTo] = useState<Destination>();
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<number>();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  // Retain a request ID through an ambiguous network failure. A changed draft
  // is a new intent. Never send a private draft to a different recipient.
  const receipt = useRef<{ draft: string; requestId: string } | null>(null);
  useEffect(() => {
    if (broadcast || !person) return;
    let live = true;
    void client.get<Destination>("recipient", { ...person }).then(result => {
      if (!live) return;
      if (result.recipient.id !== person.recipient || (result.booking ?? null) !== (person.booking ?? null)) {
        setFailure(c.error(new InboxError("not_found")));
      } else setTo(result);
    }).catch(e => { if (live) setFailure(c.error(e)); });
    return () => { live = false; };
  }, [person, broadcast, client, c, attempt]);

  const date = to && lessonLabel(to, c.locale);
  const canSend = Boolean(subject.trim() && body.trim() && (broadcast || to));
  const review = audience !== undefined;
  function template() {
    const when = date ? " (" + date + ")" : "";
    setSubject(t("Nouvelle date pour votre cours", "Rescheduling your lesson", "Cambio de fecha de tu clase"));
    if (to?.participant === "teacher") {
      setBody(t(
        "Bonjour, pour reporter votre cours" + when + ", pourriez-vous nous proposer deux autres créneaux à transmettre à votre élève ? Merci !",
        "Hi, could you suggest two other times for your lesson" + when + "? We’ll check with your student. Thank you!",
        "Hola, ¿nos puedes proponer otros dos horarios para tu clase" + when + "? Los consultaremos con tu estudiante. ¡Gracias!"
      ));
      return;
    }
    setBody(t(
      "Bonjour, votre prof ne pourra pas donner le cours prévu" + when + ". Pourriez-vous nous proposer deux autres dates et heures qui vous conviendraient ? Merci !",
      "Hi, your teacher can’t make the scheduled lesson" + when + ". Could you send us two other dates and times that would work for you? Thank you!",
      "Hola, tu profe no podrá dar la clase prevista" + when + ". ¿Nos puedes proponer otras dos fechas y horas que te vengan bien? ¡Gracias!"
    ));
  }
  async function submit() {
    if (pending.current || !canSend || (review && (!confirmed || !audience))) return;
    pending.current = true; setBusy(true); setError("");
    try {
      if (broadcast && !review) {
        const result = await client.get<{count: number}>("preview");
        setAudience(result.count); setConfirmed(false);
        return;
      }
      const message = { subject: subject.trim(), body: body.trim() };
      const payload = broadcast ? { ...message, count: audience } : { ...message, ...person };
      const draft = JSON.stringify(payload);
      if (receipt.current?.draft !== draft) receipt.current = { draft, requestId: crypto.randomUUID() };
      const result = await client.post<{ id: string }>(broadcast ? "announce" : "send", {
        ...payload, requestId: receipt.current.requestId,
      });
      sent(result.id);
    } catch (e) {
      if (e instanceof InboxError && e.message === "audience_changed") {
        setConfirmed(false); setAudience(undefined); receipt.current = null;
      }
      setError(c.error(e));
    } finally { pending.current = false; setBusy(false); }
  }

  return <section className={styles.panel}>
    <header className={styles.toolbar}>
      <button className={styles.ghost} onClick={close} disabled={busy}><ArrowLeft size={17}/>{c.cancel}</button>
      <span className={styles.tag}>{broadcast ? <><Megaphone size={15}/>{c.notice}</> : <><LockKeyhole size={15}/>{c.direct}</>}</span>
    </header>
    {!broadcast && !person ? <FindPerson client={client} c={c} choose={setPerson}/> :
      !broadcast && !to ? <div className={styles.form}>{failure ?
        <><p role="alert">{failure}</p><button className={styles.secondary} onClick={() => { setFailure(""); setAttempt(n => n + 1); }}>{c.retry}</button></>
        : <p role="status">{c.loading}</p>}</div> :
      <form className={styles.form} onSubmit={e => { e.preventDefault(); void submit(); }}>
        {to && <div className={styles.destination}>
          <Name person={to.recipient}/>
          {to.booking && <p>{c.lesson} · {date || to.booking.slice(0, 8)}</p>}
          <small>{t("Seule cette personne recevra le message.", "Only this person will receive the message.", "Solo esta persona recibirá el mensaje.")}
            {to.booking && t(" La réservation ne change pas.", " The booking stays unchanged.", " La reserva no cambia.")}</small>
        </div>}
        {broadcast && <div className={styles.destination}>
          <strong>{t("Tous les élèves et profs actifs", "All active students and teachers", "Todo el alumnado y profesorado activo")}</strong>
          <p>{t("Une annonce par compte, visible dans les trois espaces. Sans courriel ni réponse. N’inclus aucune information personnelle.", "One announcement per account across all three spaces. No email or replies. Leave out personal details.", "Un anuncio por cuenta en los tres espacios. Sin correo ni respuestas. No incluyas datos personales.")}</p>
        </div>}
        {to?.booking && !subject && !body && <button type="button" className={styles.secondary} onClick={template}>
          {t("Proposer un changement de date", "Suggest rescheduling", "Proponer un cambio de fecha")}
        </button>}
        {!review ? <>
          <label>{t("Objet", "Subject", "Asunto")}
            <input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={INBOX_SUBJECT_MAX} required disabled={busy}/>
          </label>
          <label>{t("Message", "Message", "Mensaje")}
            <textarea rows={6} value={body} maxLength={INBOX_BODY_MAX} onChange={e=>setBody(e.target.value)} required disabled={busy}/>
          </label>
        </> : <>
          <article className={styles.preview}>
            <small>{c.team} · {c.notice}</small><h2>{subject.trim()}</h2><p>{body.trim()}</p>
          </article>
          <label className={styles.confirm}><input type="checkbox" checked={confirmed} disabled={busy || audience === 0}
            onChange={e=>setConfirmed(e.target.checked)} />
            {audience === 1 ? t("Je confirme l’envoi à 1 compte.", "I confirm sending to 1 account.", "Confirmo el envío a 1 cuenta.")
              : t("Je confirme l’envoi à ces " + audience + " comptes.", "I confirm sending to " + audience + " accounts.", "Confirmo el envío a " + audience + " cuentas.")}
          </label>
        </>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.buttons}>
          {review && <button type="button" className={styles.secondary} disabled={busy} onClick={() => {
            setAudience(undefined); setConfirmed(false); setError("");
          }}>{t("Modifier", "Edit", "Editar")}</button>}
          <button type="submit" disabled={busy || !canSend || (review && (!confirmed || !audience))} className={styles.primary}>
            {broadcast && !review ? <><Megaphone size={17}/>{busy ? c.loading : t("Vérifier l’annonce", "Preview announcement", "Revisar anuncio")}</> :
              <>{review ? <Check size={18}/> : <Send size={18}/>}{busy ? c.sending : review ? t("Publier l’annonce", "Publish announcement", "Publicar anuncio") : c.send}</>}
          </button>
        </div>
      </form>}
  </section>;
}
