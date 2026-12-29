"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, Copy, Flag, LogOut, Phone, RotateCw, SendHorizontal, ShieldOff, SmilePlus, UserMinus, UserRound, X } from "lucide-react";
import type { CafeCallInvitation, CafeCommunityRoomView, CafeFriend, CafeMember, CafeReactionKey } from "@/lib/cafe/communityTypes";
import { CAFE_REACTIONS } from "@/lib/cafe/communityTypes";
import { cafeLanguageLabel } from "@/lib/cafe/communityLanguages";
import { resolveCafeRoomCourseReturn } from "@/lib/cafe/roomCourseReturn";
import { CafeAvatar } from "./CafeAvatar";
import { CafeMenu, type CafeMenuItem } from "./CafeMenu";
import { OnlineState, safetyItems, Starters, type Execute } from "./CafePeople";
import { buildThread, clock, dateLine, isEmojiOnly, REACTIONS, withMyReaction, type OutgoingMessage, type ThreadEntry } from "./chatModel";
import { cafeText, communityError, type CommunityLocale } from "./copy";
import shared from "./community.module.css";
import styles from "./chat.module.css";

const LIMIT = 2_000, COUNT_FROM = 1_800, HISTORY = 100, NEAR = 90;

function CallInvitations({ calls, me, locale, execute, disabled, videoEnabled, courseReturnHref, serverTime }: {
  calls: CafeCallInvitation[]; me: CafeMember; locale: CommunityLocale; execute: Execute; disabled: boolean; videoEnabled: boolean; courseReturnHref?: string | null; serverTime: string;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const current = calls.filter((call) => call.status === "pending" || call.status === "accepted");
  if (!current.length) return null;
  return <section className={shared.calls} aria-label={t("Invitations à un appel", "Call invitations", "Invitaciones a una llamada")}>{current.map((call) => {
    const incoming = call.to.id === me.id;
    const other = incoming ? call.from : call.to;
    const expired = Date.parse(call.status === "accepted" ? call.endsAt ?? call.expiresAt : call.expiresAt) <= Date.parse(serverTime);
    const query = new URLSearchParams({ salon: call.roomId });
    const back = resolveCafeRoomCourseReturn(courseReturnHref ?? undefined);
    if (back) query.set("yoReturn", back);
    return <article className={shared.callCard} key={call.id}>
      <p><strong>{other.displayName}</strong> · {expired ? t("Invitation expirée", "Invitation expired", "Invitación caducada") : call.status === "accepted" ? t("Vous avez tous les deux accepté l’appel.", "You both accepted the call.", "Ambos han aceptado la llamada.") : incoming ? t("te propose un appel.", "invited you to a call.", "te invita a una llamada.") : t("a reçu ton invitation.", "received your invitation.", "ha recibido tu invitación.")}</p>
      {!expired && <><p className={shared.small}>{t("La caméra et le micro restent éteints ici. Tu les prépares sur la page de l’appel.", "Your camera and microphone stay off here. You prepare them on the call page.", "La cámara y el micrófono permanecen apagados aquí. Los prepararás en la página de la llamada.")}</p><div className={shared.row}>
        {call.status === "accepted" && videoEnabled && <a className={shared.primary} href={`/cafe/appels/${encodeURIComponent(call.id)}?${query.toString()}`}>{t("Préparer l’appel", "Prepare the call", "Preparar la llamada")}</a>}
        {call.status === "pending" && incoming && <><button className={shared.primary} disabled={disabled || !videoEnabled} onClick={() => void execute({ action: "call.respond", callId: call.id, accept: true })}>{t("Accepter l’invitation", "Accept invitation", "Aceptar invitación")}</button><button className={shared.button} onClick={() => void execute({ action: "call.respond", callId: call.id, accept: false })} disabled={disabled}>{t("Pas maintenant", "Not now", "Ahora no")}</button></>}
        {(call.status === "accepted" || !incoming) && <button className={shared.button} onClick={() => void execute({ action: "call.end", callId: call.id })}>{t("Annuler l’appel", "Cancel the call", "Cancelar la llamada")}</button>}
      </div></>}
    </article>;
  })}</section>;
}

export function Faces({ members, size = 32, max = 4 }: { members: CafeMember[]; size?: number; max?: number }) {
  return <span className={styles.faces}>{members.slice(0, max).map(member => <CafeAvatar key={member.id} member={member} size={size} />)}{members.length > max && <span className={styles.moreFaces}>+{members.length - max}</span>}</span>;
}

/** Shown the moment a conversation is chosen, before its messages arrive. */
export function ChatLoading({ member, locale }: { member: CafeMember; locale: CommunityLocale }) {
  return <section className={styles.chat} aria-busy="true"><header className={styles.head}><CafeAvatar member={member} size={40} /><div className={styles.headText}><p className={styles.headTitle}>{member.displayName}</p></div></header>
    <div className={styles.log}><p className={styles.srOnly} role="status">{cafeText(locale, "Ouverture de la conversation…", "Opening the conversation…", "Abriendo la conversación…")}</p>{[62, 44, 70, 36].map((width, index) => <span key={width} className={styles.ghost} data-own={index % 2 ? "" : undefined} style={{ width: `${width}%` }} />)}</div>
  </section>;
}

export function CafeChat({ room, friend, me, locale, now, execute, disabled, videoEnabled, outbox, draft, onDraft, onSend, onRetry, onDiscard, onReact, onRead, onBack, onProfile, onReport, onBlock, calls, serverTime, courseReturnHref }: {
  room: CafeCommunityRoomView; friend?: CafeFriend; me: CafeMember; locale: CommunityLocale; now: number; execute: Execute; disabled: boolean; videoEnabled: boolean;
  outbox: OutgoingMessage[]; draft: string; onDraft: (body: string) => void;
  onSend: (body: string, known: ReadonlySet<string>) => void; onRetry: (item: OutgoingMessage) => void; onDiscard: (id: string) => void;
  onReact: (messageId: string, reaction: CafeReactionKey | null) => Promise<unknown>; onRead: (messageId: string) => void;
  /** Leave the screen without leaving the conversation. Absent where there is nowhere to go back to. */
  onBack?: () => void; onProfile?: (member: CafeMember) => void;
  onReport: (member: CafeMember, messageId?: string, block?: boolean) => void; onBlock: (member: CafeMember) => void;
  calls: CafeCallInvitation[]; serverTime: string; courseReturnHref?: string | null;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const direct = room.kind === "direct";
  const other = direct ? room.participants.find(member => member.id !== me.id) : undefined;
  const host = !direct && room.creator.id === me.id;
  const thread = useMemo(() => buildThread(room.messages, outbox, me), [room.messages, outbox, me]);
  const log = useRef<HTMLDivElement>(null), nearBottom = useRef(true);
  const [below, setBelow] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [showPeople, setShowPeople] = useState(false);
  const [myReactions, setMyReactions] = useState<Record<string, CafeReactionKey | null>>({});
  const inviteRequests = useRef(new Map<string, string>());

  // The list button that opened this may be gone (phone): bring keyboard and screen reader here.
  // A touch screen gets the thread, not the box, so its keyboard stays closed.
  const chat = useRef<HTMLElement>(null), moveFocus = !!onBack;
  useEffect(() => {
    if (!moveFocus) return;
    const box = window.matchMedia?.("(pointer: fine)").matches ? chat.current?.querySelector("textarea") : null;
    (box ?? chat.current)?.focus({ preventScroll: true });
  }, [moveFocus]);

  const newest = thread.at(-1);
  const toBottom = () => { if (log.current) log.current.scrollTop = log.current.scrollHeight; nearBottom.current = true; setBelow(false); };
  useLayoutEffect(() => {
    if (nearBottom.current || newest?.pending) toBottom(); else setBelow(true);
  }, [newest?.key, newest?.pending]);
  // A delivery note, a time or a reaction also makes the thread taller.
  useLayoutEffect(() => { if (nearBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight; });
  useEffect(() => {
    // The keyboard opening or the box growing must not hide the last message.
    if (!log.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => { if (nearBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight; });
    observer.observe(log.current);
    return () => observer.disconnect();
  }, []);

  // "Seen" is sent only for a private conversation really on screen, and only when the database supports it.
  const lastFromOther = direct && room.peerReadAt !== undefined ? room.messages.findLast(message => message.sender.id !== me.id)?.id : undefined;
  const marked = useRef<string | null>(null), read = useRef(onRead);
  useLayoutEffect(() => { read.current = onRead; }, [onRead]);
  useEffect(() => {
    const mark = () => {
      if (!lastFromOther || marked.current === lastFromOther || document.hidden || below) return;
      marked.current = lastFromOther; read.current(lastFromOther);
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [lastFromOther, below]);

  const react = async (messageId: string, reaction: CafeReactionKey | null) => {
    setMyReactions(all => ({ ...all, [messageId]: reaction }));
    await onReact(messageId, reaction);
    setMyReactions(all => { const rest = { ...all }; delete rest[messageId]; return rest; });
  };
  const callBusy = calls.some((call) => call.status === "pending" || call.status === "accepted");
  const invite = async (targetId: string) => {
    const requestId = inviteRequests.current.get(targetId) ?? crypto.randomUUID();
    inviteRequests.current.set(targetId, requestId);
    const result = await execute({ action: "call.invite", roomId: room.id, targetId, requestId });
    if (result.ok) inviteRequests.current.delete(targetId);
  };
  const memberMenu = (member: CafeMember): CafeMenuItem[] => [
    ...(onProfile ? [{ label: t("Voir le profil", "View profile", "Ver el perfil"), icon: <UserRound size={18} aria-hidden />, onSelect: () => onProfile(member) }] : []),
    ...(videoEnabled && !direct ? [{ label: t("Proposer un appel", "Invite to a call", "Proponer una llamada"), icon: <Phone size={18} aria-hidden />, disabled: disabled || callBusy, onSelect: () => void invite(member.id) }] : []),
    ...(friend ? [{ label: t("Retirer le contact", "Remove connection", "Eliminar contacto"), icon: <UserMinus size={18} aria-hidden />, disabled, onSelect: () => void execute({ action: "friend.remove", friendshipId: friend.id }) }] : []),
    ...(host ? [{ label: t("Retirer du salon", "Remove from room", "Retirar de la sala"), icon: <LogOut size={18} aria-hidden />, disabled, onSelect: () => void execute({ action: "room.remove", roomId: room.id, targetId: member.id }) }] : []),
    ...safetyItems(member, locale, target => onReport(target), onBlock),
  ];
  const options = (member: CafeMember) => t(`Options pour ${member.displayName}`, `Options for ${member.displayName}`, `Opciones para ${member.displayName}`);
  const start = room.messages.length < HISTORY;

  return <>
    <CallInvitations calls={calls} me={me} locale={locale} execute={execute} disabled={disabled} videoEnabled={videoEnabled} serverTime={serverTime} courseReturnHref={courseReturnHref} />
    <div className={styles.layout} data-direct={direct ? "" : undefined}>
      <section ref={chat} tabIndex={-1} className={styles.chat} aria-label={t("Conversation écrite", "Text conversation", "Conversación por texto")}>
        <header className={styles.head}>
          {onBack && <button type="button" className={`${styles.round} ${styles.back}`} data-direct={direct ? "" : undefined} onClick={onBack} aria-label={direct ? t("Retour aux messages", "Back to messages", "Volver a mensajes") : t("Retour aux salons", "Back to the rooms", "Volver a las salas")}><ArrowLeft size={22} aria-hidden /></button>}
          {direct && other
            ? <button type="button" className={styles.who} disabled={!onProfile} onClick={() => onProfile?.(other)} aria-label={t(`Voir le profil de ${other.displayName}`, `View ${other.displayName}’s profile`, `Ver el perfil de ${other.displayName}`)}><CafeAvatar member={other} size={40} online={friend?.member.online} />
              <span className={styles.headText}><span className={styles.headTitle}>{other.displayName}</span>{friend && <OnlineState online={friend.member.online} locale={locale} />}</span></button>
            : <div className={styles.headText}><h2 className={styles.headTitle}>{room.title}</h2><p className={styles.headSub}>{room.languages.map(code => cafeLanguageLabel(code, locale)).join(" · ")}</p></div>}
          <div className={styles.headActions}>
            {!direct && <button type="button" className={styles.seated} aria-expanded={showPeople} onClick={() => setShowPeople(open => !open)} aria-label={t(`Voir les personnes au salon (${room.participants.length})`, `See who is in the room (${room.participants.length})`, `Ver quién está en la sala (${room.participants.length})`)}><Faces members={room.participants} size={30} max={3} /></button>}
            {!direct && <button type="button" className={styles.leave} disabled={disabled} onClick={() => void execute({ action: host ? "room.end" : "room.leave", roomId: room.id })}><LogOut size={18} aria-hidden /><span>{host ? t("Fermer le salon", "Close the room", "Cerrar la sala") : t("Quitter le salon", "Leave the room", "Salir de la sala")}</span></button>}
            {direct && other && <CafeMenu label={options(other)} items={memberMenu(other)} />}
          </div>
        </header>
        <div className={styles.scroller}>
          <div ref={log} className={styles.log} role="log" aria-live="polite" aria-relevant="additions" aria-label={t("Messages du salon", "Room messages", "Mensajes de la sala")} onScroll={() => {
            const element = log.current; if (!element) return;
            nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR;
            if (nearBottom.current && below) setBelow(false);
          }}>
            {start ? <div className={styles.beginning}>
              {direct && other ? <><CafeAvatar member={other} size={84} /><p className={styles.beginningName}>{other.displayName}</p><p>{t("Conversation privée", "Private conversation", "Conversación privada")}</p></>
                : <><Faces members={room.participants} size={52} /><p className={styles.beginningName}>{t("La conversation commence ici.", "The conversation starts here.", "La conversación empieza aquí.")}</p>{!thread.length && <p>{room.participants.length <= 1 ? t("Ton salon est visible. Écris un premier mot pendant que quelqu’un te rejoint.", "Your room is visible. Write a first hello while someone joins you.", "Tu sala es visible. Escribe un saludo mientras llega alguien.") : t("Un bonjour suffit pour commencer.", "A hello is enough to get started.", "Un hola basta para empezar.")}</p>}</>}
              {!thread.length && !draft && <Starters languages={direct && other ? [...other.nativeLanguages, ...other.learningLanguages] : room.languages} locale={locale} onPick={onDraft} />}
            </div> : <p className={styles.dateLine}>{t("Les 100 derniers messages", "The last 100 messages", "Los últimos 100 mensajes")}</p>}
            {thread.map(entry => <Message key={entry.key} entry={entry} me={me} direct={direct} locale={locale} now={now} selected={selected === entry.key}
              choice={myReactions[entry.message.id]} onSelect={() => setSelected(key => key === entry.key ? null : entry.key)} onReact={react} onReport={onReport} onRetry={onRetry} onDiscard={onDiscard} onProfile={onProfile} />)}
            {direct && newest?.own && !newest.pending && <p className={styles.delivery} role="status">{room.peerReadAt && Date.parse(newest.message.createdAt) <= Date.parse(room.peerReadAt) ? t("Vu", "Seen", "Visto") : t("Envoyé", "Sent", "Enviado")}</p>}
          </div>
          {below && <button type="button" className={styles.newBelow} onClick={toBottom}><ArrowDown size={16} aria-hidden />{t("Nouveaux messages", "New messages", "Mensajes nuevos")}</button>}
        </div>
        <Composer locale={locale} value={draft} onChange={onDraft} name={direct ? other?.displayName : undefined} onSend={body => {
          onSend(body, new Set(room.messages.filter(message => message.sender.id === me.id).map(message => message.id)));
        }} />
      </section>
      {!direct && <aside className={styles.people} data-open={showPeople ? "" : undefined}>
        <div className={styles.peopleTop}><h2>{t("Dans ce salon", "In this room", "En esta sala")} · {room.participants.length}</h2><button type="button" className={`${styles.round} ${styles.peopleClose}`} onClick={() => setShowPeople(false)} aria-label={t("Fermer la liste", "Close the list", "Cerrar la lista")}><X size={20} aria-hidden /></button></div>
        {room.participants.map(member => <div key={member.id} className={styles.seat}><CafeAvatar member={member} size={44} />
          <div><p className={styles.seatName}>{member.displayName}{member.id === room.creator.id && <span>{t("Hôte", "Host", "Anfitrión")}</span>}</p>
            <p>{t("Parle", "Speaks", "Habla")} {member.nativeLanguages.map(code => cafeLanguageLabel(code, locale)).join(", ")}</p>
            <p>{t("Apprend", "Learning", "Aprende")} {member.learningLanguages.map(code => cafeLanguageLabel(code, locale)).join(", ")}</p></div>
          {member.id !== me.id && <CafeMenu label={options(member)} items={memberMenu(member)} />}
        </div>)}
        {videoEnabled && <p className={shared.small}>{t("Faites d’abord connaissance. Un appel se prépare seulement si vous acceptez tous les deux.", "Get to know each other first. A call is prepared only after you both accept.", "Conózcanse primero. La llamada se prepara solo cuando ambos aceptan.")}</p>}
      </aside>}
    </div>
  </>;
}

function Message({ entry, me, direct, locale, now, selected, choice, onSelect, onReact, onReport, onRetry, onDiscard, onProfile }: {
  entry: ThreadEntry; me: CafeMember; direct: boolean; locale: CommunityLocale; now: number; selected: boolean; choice: CafeReactionKey | null | undefined;
  onSelect: () => void; onReact: (messageId: string, reaction: CafeReactionKey | null) => void; onProfile?: (member: CafeMember) => void;
  onReport: (member: CafeMember, messageId?: string, block?: boolean) => void; onRetry: (item: OutgoingMessage) => void; onDiscard: (id: string) => void;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const { message, own, pending } = entry, name = message.sender.displayName;
  const reactions = message.reactions && (choice === undefined ? message.reactions : withMyReaction(message.reactions, choice));
  const mine = reactions?.find(item => item.mine)?.reaction ?? null;
  const label = (key: CafeReactionKey) => cafeText(locale, REACTIONS[key][1], REACTIONS[key][2], REACTIONS[key][3]);
  return <>
    {entry.separator && <p className={styles.dateLine}><time dateTime={message.createdAt}>{dateLine(message.createdAt, now, locale)}</time></p>}
    <article className={styles.message} data-own={own ? "" : undefined} data-first={entry.first ? "" : undefined} data-last={entry.last ? "" : undefined} data-selected={selected ? "" : undefined} data-failed={pending?.status === "failed" ? "" : undefined}>
      {!own && <span className={styles.gutter}>{entry.last && <CafeAvatar member={message.sender} size={28} />}</span>}
      <div className={styles.stack}>
        {!direct && !own && entry.first && (onProfile ? <button type="button" className={styles.sender} onClick={() => onProfile(message.sender)}>{name}</button> : <span className={styles.sender}>{name}</span>)}
        <span className={styles.srOnly}>{own ? t("Toi", "You", "Tú") : name}, {clock(message.createdAt, locale)}</span>
        <div className={styles.line}>
          <div className={`${styles.bubble} ${isEmojiOnly(message.body) ? styles.jumbo : ""}`} dir="auto" title={clock(message.createdAt, locale)} onClick={() => { if (!window.getSelection()?.toString()) onSelect(); }}>{message.body}</div>
          {!pending && <div className={styles.tools}>
            {reactions && <CafeMenu row label={t(`Réagir au message de ${own ? me.displayName : name}`, `React to the message from ${own ? me.displayName : name}`, `Reaccionar al mensaje de ${own ? me.displayName : name}`)} icon={<SmilePlus size={18} aria-hidden />}
              items={CAFE_REACTIONS.map(key => ({ label: label(key), icon: <span className={styles.emoji} aria-hidden>{REACTIONS[key][0]}</span>, selected: mine === key, onSelect: () => onReact(message.id, mine === key ? null : key) }))} />}
            <CafeMenu label={t(`Options du message de ${own ? me.displayName : name}`, `Message options, ${own ? me.displayName : name}`, `Opciones del mensaje de ${own ? me.displayName : name}`)} items={[
              { label: t("Copier le texte", "Copy text", "Copiar el texto"), icon: <Copy size={18} aria-hidden />, onSelect: () => void navigator.clipboard?.writeText(message.body).catch(() => undefined) },
              ...(own ? [] : [
                { label: t("Signaler", "Report", "Denunciar"), icon: <Flag size={18} aria-hidden />, onSelect: () => onReport(message.sender, message.id) },
                { label: t("Bloquer et signaler", "Block and report", "Bloquear y denunciar"), icon: <ShieldOff size={18} aria-hidden />, danger: true, onSelect: () => onReport(message.sender, message.id, true) },
              ])]} />
          </div>}
        </div>
        {!!reactions?.length && <div className={styles.reactions}>{reactions.map(item => <button key={item.reaction} type="button" aria-pressed={item.mine} aria-label={`${label(item.reaction)}, ${item.count}`} onClick={() => onReact(message.id, item.mine ? null : item.reaction)}><span aria-hidden>{REACTIONS[item.reaction][0]}</span>{item.count > 1 && <span aria-hidden>{item.count}</span>}</button>)}</div>}
        {selected && !pending && <time className={styles.stamp} dateTime={message.createdAt}>{clock(message.createdAt, locale)}</time>}
        {pending && pending.status !== "failed" && <p className={styles.delivery} role="status">{pending.status === "sending" ? t("Envoi…", "Sending…", "Enviando…") : t("Envoyé", "Sent", "Enviado")}</p>}
        {pending?.status === "failed" && <div className={styles.failed} role="alert"><p>{t("Non envoyé.", "Not sent.", "No enviado.")}{pending.code && pending.code !== "network_error" && pending.code !== "superseded" ? ` ${communityError(pending.code, locale)}` : ""}</p>
          <button type="button" onClick={() => onRetry(pending)}><RotateCw size={14} aria-hidden />{t("Réessayer", "Try again", "Reintentar")}</button><button type="button" onClick={() => onDiscard(pending.id)}>{t("Supprimer", "Delete", "Eliminar")}</button></div>}
      </div>
    </article>
  </>;
}

function Composer({ locale, value, onChange, onSend, name }: { locale: CommunityLocale; value: string; onChange: (body: string) => void; onSend: (body: string) => void; name?: string }) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    box.current.style.height = "auto";
    box.current.style.height = `${Math.min(box.current.scrollHeight, 148)}px`;
  }, [value]);
  const submit = () => { const body = value.trim(); if (!body) return; onSend(body); onChange(""); box.current?.focus(); };
  return <form className={styles.composer} onSubmit={event => { event.preventDefault(); submit(); }}>
    <textarea ref={box} id="cafe-message" rows={1} dir="auto" value={value} maxLength={LIMIT} onChange={event => onChange(event.target.value)} aria-label={t("Ton message", "Your message", "Tu mensaje")}
      placeholder={name ? t(`Écris à ${name}…`, `Message ${name}…`, `Escribe a ${name}…`) : t("Écris un message…", "Write a message…", "Escribe un mensaje…")} onKeyDown={event => {
        // Enter also confirms a word in Japanese, Korean or Chinese: never send in the middle of one.
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
        // On a phone, Enter is the only way to start a new line.
        if (window.matchMedia?.("(pointer: coarse)").matches) return;
        event.preventDefault(); submit();
      }} />
    {value.length >= COUNT_FROM && <span className={styles.left} role="status">{LIMIT - value.length}</span>}
    <button type="submit" className={styles.send} disabled={!value.trim()} aria-label={t("Envoyer", "Send", "Enviar")} title={t("Envoyer (Entrée)", "Send (Enter)", "Enviar (Intro)")}><SendHorizontal size={20} aria-hidden /></button>
  </form>;
}
