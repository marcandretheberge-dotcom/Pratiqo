"use client";

import { useState } from "react";
import { MessageCircle, Search, UserMinus, UserRound } from "lucide-react";
import type { CafeCommunitySnapshot, CafeFriend, CafeMember } from "@/lib/cafe/communityTypes";
import { CafeAvatar } from "./CafeAvatar";
import { CafeMenu } from "./CafeMenu";
import { ConnectionActions, OnlineState, safetyItems, type Execute } from "./CafePeople";
import { shortAgo } from "./chatModel";
import { cafeText, type CommunityLocale } from "./copy";
import styles from "./people.module.css";

const SEARCH_FROM = 6;

const activity = (friend: CafeFriend) => Math.max(Date.parse(friend.updatedAt), friend.lastMessage ? Date.parse(friend.lastMessage.createdAt) : 0);

/** Conversations with something new, and people waiting for an answer. The open conversation is being read. */
export function waitingCount(friends: CafeFriend[], openId: string | null): number {
  return friends.filter(friend => friend.status === "pending" ? friend.direction === "incoming" : friend.id !== openId && (friend.unread ?? 0) > 0).length;
}

export function CafeInbox({ snapshot, locale, execute, disabled, openId, onOpen, onHello, onProfile, onReport, onBlock, onMeet }: {
  snapshot: CafeCommunitySnapshot; locale: CommunityLocale; execute: Execute; disabled: boolean; openId: string | null;
  onOpen: (friend: CafeFriend) => void; onHello: (member: CafeMember) => void; onProfile: (member: CafeMember) => void;
  onReport: (member: CafeMember) => void; onBlock: (member: CafeMember) => void; onMeet: () => void;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [search, setSearch] = useState("");
  const now = Date.parse(snapshot.serverTime);
  const friends = [...snapshot.friends ?? []].sort((a, b) => activity(b) - activity(a));
  const query = search.trim().toLocaleLowerCase(locale);
  const matching = friends.filter(friend => !query || friend.member.displayName.toLocaleLowerCase(locale).includes(query));
  const incoming = matching.filter(friend => friend.status === "pending" && friend.direction === "incoming");
  const accepted = matching.filter(friend => friend.status === "accepted");
  const outgoing = matching.filter(friend => friend.status === "pending" && friend.direction === "outgoing");
  // The iPhone app looks for this section and its articles, and for a button reading "Écrire" in each conversation.
  return <section className={styles.inbox} aria-label={t("Mes conversations", "My conversations", "Mis conversaciones")}>
    <h2 className={styles.inboxTitle}>{t("Messages", "Messages", "Mensajes")}</h2>
    {friends.length >= SEARCH_FROM && <label className={styles.search}><Search size={18} aria-hidden /><input type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label={t("Chercher une conversation", "Search conversations", "Buscar una conversación")} placeholder={t("Chercher une conversation", "Search conversations", "Buscar una conversación")} autoComplete="off" /></label>}
    {incoming.length > 0 && <div className={styles.inboxGroup}><h3>{t("Veulent faire connaissance", "Want to connect", "Quieren conocerte")}</h3>
      {incoming.map(friend => <article className={styles.request} key={friend.id}>
        <button type="button" className={styles.personPhoto} aria-label={t(`Voir le profil de ${friend.member.displayName}`, `View ${friend.member.displayName}’s profile`, `Ver el perfil de ${friend.member.displayName}`)} onClick={() => onProfile(friend.member)}><CafeAvatar member={friend.member} size={56} online={friend.member.online} /></button>
        <div><p className={styles.rowName}>{friend.member.displayName}<time dateTime={friend.updatedAt}>{shortAgo(friend.updatedAt, now, locale)}</time></p>
          <p className={styles.introduction} dir="auto">{friend.introduction}</p>
          <ConnectionActions member={friend.member} friend={friend} execute={execute} disabled={disabled} locale={locale} onOpen={onOpen} onHello={onHello} /></div>
        <CafeMenu className={styles.rowMenu} label={t(`Options pour ${friend.member.displayName}`, `Options for ${friend.member.displayName}`, `Opciones para ${friend.member.displayName}`)} items={safetyItems(friend.member, locale, onReport, onBlock)} />
      </article>)}
    </div>}
    {accepted.length > 0 && <div className={styles.inboxGroup}>{incoming.length > 0 && <h3>{t("Conversations", "Conversations", "Conversaciones")}</h3>}
      {accepted.map(friend => {
        const unread = friend.id === openId ? 0 : friend.unread ?? 0, last = friend.lastMessage;
        return <article className={styles.row} key={friend.id} data-active={friend.id === openId ? "" : undefined} data-unread={unread ? "" : undefined}>
          <CafeAvatar member={friend.member} size={56} online={friend.member.online} />
          <div className={styles.rowText}>
            <p className={styles.rowName}>{friend.member.displayName}</p>
            <p className={styles.rowPreview}><span dir="auto">{last ? last.mine ? `${t("Toi : ", "You: ", "Tú: ")}${last.body}` : last.body
              : last === null ? t("Dis bonjour !", "Say hello!", "¡Saluda!") : friend.introduction}</span>{(last || friend.updatedAt) && <time dateTime={last?.createdAt ?? friend.updatedAt}> · {shortAgo(last?.createdAt ?? friend.updatedAt, now, locale)}</time>}</p>
          </div>
          {unread > 0 && <span className={styles.unread}>{unread > 99 ? "99+" : unread}<span className={styles.srOnly}> {t(unread === 1 ? "nouveau message" : "nouveaux messages", unread === 1 ? "new message" : "new messages", unread === 1 ? "mensaje nuevo" : "mensajes nuevos")}</span></span>}
          <span className={styles.srOnly}><OnlineState online={friend.member.online} locale={locale} /></span>
          <button type="button" className={styles.cover} disabled={disabled} aria-current={friend.id === openId ? "true" : undefined} onClick={() => onOpen(friend)}
            aria-label={t(`Écrire à ${friend.member.displayName}`, `Message ${friend.member.displayName}`, `Escribir a ${friend.member.displayName}`)}><span className={styles.srOnly}>{t("Écrire", "Message", "Escribir")}</span></button>
          <CafeMenu className={styles.rowMenu} label={t(`Options pour ${friend.member.displayName}`, `Options for ${friend.member.displayName}`, `Opciones para ${friend.member.displayName}`)} items={[
            { label: t("Voir le profil", "View profile", "Ver el perfil"), icon: <UserRound size={18} aria-hidden />, onSelect: () => onProfile(friend.member) },
            { label: t("Retirer le contact", "Remove connection", "Eliminar contacto"), icon: <UserMinus size={18} aria-hidden />, disabled, onSelect: () => void execute({ action: "friend.remove", friendshipId: friend.id }) },
            ...safetyItems(friend.member, locale, onReport, onBlock)]} />
        </article>;
      })}
    </div>}
    {outgoing.length > 0 && <div className={styles.inboxGroup}><h3>{t("En attente de réponse", "Awaiting a reply", "Esperando respuesta")}</h3>
      {outgoing.map(friend => <article className={styles.request} key={friend.id}>
        <button type="button" className={styles.personPhoto} aria-label={t(`Voir le profil de ${friend.member.displayName}`, `View ${friend.member.displayName}’s profile`, `Ver el perfil de ${friend.member.displayName}`)} onClick={() => onProfile(friend.member)}><CafeAvatar member={friend.member} size={56} online={friend.member.online} /></button>
        <div><p className={styles.rowName}>{friend.member.displayName}</p><p className={styles.introduction} dir="auto">{friend.introduction}</p>
          <ConnectionActions member={friend.member} friend={friend} execute={execute} disabled={disabled} locale={locale} onOpen={onOpen} onHello={onHello} /></div>
      </article>)}
    </div>}
    {!matching.length && <div className={styles.empty}><MessageCircle size={34} aria-hidden />{query
      ? <h3>{t("Aucune conversation à ce nom.", "No conversation with that name.", "Ninguna conversación con ese nombre.")}</h3>
      : <><h3>{t("Ta prochaine conversation commence par un bonjour.", "Your next conversation starts with hello.", "Tu próxima conversación empieza con un hola.")}</h3><button type="button" className={styles.primary} onClick={onMeet}>{t("Rencontrer des gens", "Meet people", "Conocer gente")}</button></>}</div>}
  </section>;
}
