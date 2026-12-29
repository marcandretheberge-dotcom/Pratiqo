"use client";

import { useRef, useState, type ReactNode } from "react";
import { Check, Coffee, Flag, HeartHandshake, MessageCircle, Search, ShieldOff, UserMinus, UserPlus, Users } from "lucide-react";
import type { CafeCommunityCommand, CafeCommunityCommandResult, CafeCommunitySnapshot, CafeFriend, CafeMember, CafePerson } from "@/lib/cafe/communityTypes";
import { cafeLanguageLabel, cafeLanguageOptions } from "@/lib/cafe/communityLanguages";
import { CafeAvatar } from "./CafeAvatar";
import { CafeMenu, type CafeMenuItem } from "./CafeMenu";
import { helloStarters } from "./chatModel";
import { cafeText, communityError, type CommunityLocale } from "./copy";
import styles from "./people.module.css";

export type CafePeopleTab = "people" | "messages" | "rooms";
export type Execute = (command: CafeCommunityCommand) => Promise<CafeCommunityCommandResult>;
const PEOPLE_AT_ONCE = 12;
const STRIP = 14;

function isMutualExchange(me: CafeMember | null, person: CafeMember): boolean {
  return !!me && me.learningLanguages.some(language => person.nativeLanguages.includes(language))
    && me.nativeLanguages.some(language => person.learningLanguages.includes(language));
}

/**
 * The iPhone app presses these three buttons by position, reads the badge from the second one,
 * and hides the page header they live in. Keep the order, the label and the number alone in its span.
 */
export function CafePeopleNav({ tab, onChange, incoming, locale }: {
  tab: CafePeopleTab; onChange: (tab: CafePeopleTab) => void; incoming: number; locale: CommunityLocale;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <nav className={styles.tabs} aria-label={t("Au Café", "Inside the Café", "En el Café")}>
    <button type="button" aria-current={tab === "people" ? "page" : undefined} onClick={() => onChange("people")}><Users size={22} aria-hidden />{t("Personnes", "People", "Personas")}</button>
    <button type="button" aria-current={tab === "messages" ? "page" : undefined} onClick={() => onChange("messages")}><MessageCircle size={22} aria-hidden />{t("Messages", "Messages", "Mensajes")}{incoming > 0 && <span className={styles.count}>{incoming}</span>}</button>
    <button type="button" aria-current={tab === "rooms" ? "page" : undefined} onClick={() => onChange("rooms")}><Coffee size={22} aria-hidden />{t("Salons", "Rooms", "Salas")}</button>
  </nav>;
}

const names = (codes: string[], locale: CommunityLocale) => codes.map(code => cafeLanguageLabel(code, locale)).join(", ");

function Languages({ member, locale }: { member: CafeMember; locale: CommunityLocale }) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <dl className={styles.languages}>
    <div><dt>{t("Parle", "Speaks", "Habla")}</dt><dd>{names(member.nativeLanguages, locale)}</dd></div>
    <div><dt>{t("Apprend", "Learning", "Aprende")}</dt><dd>{names(member.learningLanguages, locale)}</dd></div>
  </dl>;
}

/** Report and block stay one tap away from every person, message and conversation. */
export function safetyItems(member: CafeMember, locale: CommunityLocale, onReport: (member: CafeMember) => void, onBlock: (member: CafeMember) => void): CafeMenuItem[] {
  return [
    { label: cafeText(locale, "Signaler", "Report", "Denunciar"), icon: <Flag size={18} aria-hidden />, onSelect: () => onReport(member) },
    { label: cafeText(locale, "Bloquer", "Block", "Bloquear"), icon: <ShieldOff size={18} aria-hidden />, danger: true, onSelect: () => onBlock(member) },
  ];
}

export function SayHello({ member, execute, disabled, locale, onDone }: { member: CafeMember; execute: Execute; disabled: boolean; locale: CommunityLocale; onDone: () => void }) {
  const [body, setBody] = useState(""), [error, setError] = useState("");
  const nonce = useRef<{ body: string; id: string } | null>(null);
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <form className={styles.invite} onSubmit={async event => {
    event.preventDefault(); setError("");
    if (nonce.current?.body !== body.trim()) nonce.current = { body: body.trim(), id: crypto.randomUUID() };
    const result = await execute({ action: "friend.request", targetId: member.id, introduction: body.trim(), requestId: nonce.current.id });
    if (result.ok) onDone(); else if (result.code !== "superseded") setError(communityError(result.code, locale));
  }}>
    <div className={styles.inviteWho}><CafeAvatar member={member} size={56} /><Languages member={member} locale={locale} /></div>
    <Starters languages={[...member.nativeLanguages, ...member.learningLanguages]} locale={locale} onPick={setBody} />
    <label>{t("Un mot pour faire connaissance", "A note to say hello", "Un mensaje para conocerse")}
      <textarea data-autofocus maxLength={300} required rows={3} dir="auto" value={body} onChange={event => setBody(event.target.value)} placeholder={t("Salut ! J’apprends l’espagnol. Et toi ?", "Hi! I’m learning French. How about you?", "¡Hola! Estoy aprendiendo francés. ¿Y tú?")} />
    </label>
    <p className={styles.note}>{t("La conversation privée s’ouvre quand la personne accepte.", "Private messaging opens after acceptance.", "El chat privado se abre tras aceptar.")}</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <button className={styles.primary} disabled={disabled || !body.trim()} type="submit"><UserPlus size={18} aria-hidden />{t("Envoyer l’invitation", "Send request", "Enviar invitación")}</button>
  </form>;
}

export function Starters({ languages, locale, onPick }: { languages: string[]; locale: CommunityLocale; onPick: (text: string) => void }) {
  const starters = helloStarters(languages);
  if (!starters.length) return null;
  return <div className={styles.starters} role="group" aria-label={cafeText(locale, "Idées pour commencer", "Ways to start", "Ideas para empezar")}>
    {starters.map(({ language, text }) => <button key={language} type="button" lang={language} dir="auto" onClick={() => onPick(text)}>{text}</button>)}
  </div>;
}

export function ConnectionActions({ member, friend, execute, disabled, locale, onOpen, onHello }: {
  member: CafeMember; friend: CafeFriend | undefined; execute: Execute; disabled: boolean; locale: CommunityLocale;
  onOpen: (friend: CafeFriend) => void; onHello: (member: CafeMember) => void;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  if (!friend) return <div className={styles.actions}><button type="button" className={styles.tinted} disabled={disabled} onClick={() => onHello(member)}><UserPlus size={18} aria-hidden />{t("Faire connaissance", "Say hello", "Conocernos")}</button></div>;
  if (friend.status === "accepted") return <div className={styles.actions}><button type="button" className={styles.primary} disabled={disabled} onClick={() => onOpen(friend)}><MessageCircle size={18} aria-hidden />{t("Écrire", "Message", "Escribir")}</button></div>;
  return <div className={styles.actions}>{friend.direction === "incoming" ? <>
    <button type="button" className={styles.primary} disabled={disabled} onClick={() => void execute({ action: "friend.respond", friendshipId: friend.id, accept: true })}><Check size={18} aria-hidden />{t("Accepter", "Accept", "Aceptar")}</button>
    <button type="button" className={styles.secondary} disabled={disabled} onClick={() => void execute({ action: "friend.respond", friendshipId: friend.id, accept: false })}>{t("Refuser", "Decline", "Rechazar")}</button>
  </> : <>
    <span className={styles.sentNote}><Check size={16} aria-hidden />{t("Invitation envoyée", "Request sent", "Invitación enviada")}</span>
    <button type="button" className={styles.secondary} disabled={disabled} onClick={() => void execute({ action: "friend.remove", friendshipId: friend.id })}>{t("Annuler", "Cancel", "Cancelar")}</button>
  </>}</div>;
}

export function OnlineState({ online, locale }: { online: boolean; locale: CommunityLocale }) {
  return <span className={online ? styles.online : styles.offline}>{online ? cafeText(locale, "En ligne", "Online", "En línea") : cafeText(locale, "Hors ligne", "Offline", "Sin conexión")}</span>;
}

/** A person's card: in a dialog, or beside a private conversation. */
export function CafeProfileCard({ person, me, friend, locale, execute, disabled, onReport, onBlock, onOpen, onHello, inConversation = false }: {
  person: CafeMember & { online?: boolean }; me: CafeMember; friend: CafeFriend | undefined; locale: CommunityLocale; execute: Execute; disabled: boolean;
  onReport: (member: CafeMember) => void; onBlock: (member: CafeMember) => void; onOpen: (friend: CafeFriend) => void; onHello: (member: CafeMember) => void; inConversation?: boolean;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <div className={styles.profile}>
    <CafeAvatar member={person} size={112} online={person.online} />
    <p className={styles.profileName}>{person.displayName}</p>
    {person.online !== undefined && <OnlineState online={person.online} locale={locale} />}
    {isMutualExchange(me, person) && <p className={styles.exchange}><HeartHandshake size={17} aria-hidden />{t("Vous pouvez vous entraider", "You can help each other", "Pueden ayudarse mutuamente")}</p>}
    <Languages member={person} locale={locale} />
    {friend?.status === "pending" && friend.direction === "incoming" && <p className={styles.introduction} dir="auto">{friend.introduction}</p>}
    {!inConversation && <ConnectionActions member={person} friend={friend} execute={execute} disabled={disabled} locale={locale} onOpen={onOpen} onHello={onHello} />}
    <div className={styles.profileSafety}>
      {friend?.status === "accepted" && <button type="button" disabled={disabled} onClick={() => void execute({ action: "friend.remove", friendshipId: friend.id })}><UserMinus size={18} aria-hidden />{t("Retirer le contact", "Remove connection", "Eliminar contacto")}</button>}
      <button type="button" onClick={() => onReport(person)}><Flag size={18} aria-hidden />{t("Signaler", "Report", "Denunciar")}</button>
      <button type="button" data-danger onClick={() => onBlock(person)}><ShieldOff size={18} aria-hidden />{t("Bloquer", "Block", "Bloquear")}</button>
    </div>
  </div>;
}

const plain = (text: string) => text.toLocaleLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function CafePeople({ snapshot, locale, execute, disabled, onBlock, onReport, onShowRooms, onProfile, onOpen, onHello, languageHint, banner }: {
  snapshot: CafeCommunitySnapshot; locale: CommunityLocale; execute: Execute; disabled: boolean;
  onBlock: (member: CafeMember) => void; onReport: (member: CafeMember) => void; onShowRooms: () => void;
  onProfile: (member: CafeMember) => void; onOpen: (friend: CafeFriend) => void; onHello: (member: CafeMember) => void; languageHint?: string | null; banner?: ReactNode;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [language, setLanguage] = useState(languageHint ?? "");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [match, setMatch] = useState<"either" | "native" | "learning">("either");
  const [search, setSearch] = useState("");
  // "Show more" belongs to one set of filters: a new search starts again from the top.
  const view = [language, onlineOnly, match, search].join("|");
  const [more, setMore] = useState({ view, count: PEOPLE_AT_ONCE });
  const shown = more.view === view ? more.count : PEOPLE_AT_ONCE;
  const friends = snapshot.friends ?? [];
  const representedLanguages = new Set([...snapshot.people.flatMap(person => [...person.nativeLanguages, ...person.learningLanguages]), language].filter(Boolean));
  const languageOptions = cafeLanguageOptions(locale, [...representedLanguages]).filter(option => representedLanguages.has(option.code));
  const query = plain(search.trim());
  const people = snapshot.people.filter(person => (!onlineOnly || person.online) && (!query || plain(person.displayName).includes(query)) && (!language ||
    (match !== "learning" && person.nativeLanguages.includes(language)) || (match !== "native" && person.learningLanguages.includes(language))))
    .map(person => ({ person, mutual: isMutualExchange(snapshot.me, person), waiting: friends.some(friend => friend.member.id === person.id && friend.status === "pending" && friend.direction === "incoming") }))
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || Number(b.person.online) - Number(a.person.online) || Number(b.mutual) - Number(a.mutual));
  const online = snapshot.people.filter(person => person.online);
  const filtersActive = !!language || onlineOnly || match !== "either" || !!query;
  const resetFilters = () => { setLanguage(""); setOnlineOnly(false); setMatch("either"); setSearch(""); };
  return <section className={styles.content} aria-label={t("Rencontrer", "Meet people", "Conocer personas")}>
    {banner}
    <div className={styles.heading}>
      <div>
        <h2>{t("On jase ?", "Language partners", "¿Charlamos?")}</h2>
        <p>{t("Dis bonjour à quelqu’un ou rejoins une table pour jaser par texte.", "Say hello to someone or join a table to chat by text.", "Saluda a alguien o únete a una mesa para charlar por escrito.")}</p>
      </div>
      <button className={styles.secondary} type="button" onClick={onShowRooms}><Coffee size={18} aria-hidden />{t("Voir les tables", "See the tables", "Ver las mesas")}</button>
    </div>
    {online.length > 0 && !filtersActive && <div className={styles.strip} role="group" aria-label={t("En ligne en ce moment", "Around right now", "Conectados en este momento")}>
      {online.slice(0, STRIP).map(person => <button key={person.id} type="button" onClick={() => onProfile(person)}><CafeAvatar member={person} size={60} online /><span>{person.displayName}</span></button>)}
    </div>}
    <div className={styles.filters}>
      <label className={styles.search}><Search size={18} aria-hidden /><input type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label={t("Chercher un nom", "Search by name", "Buscar un nombre")} placeholder={t("Chercher un nom", "Search by name", "Buscar un nombre")} autoComplete="off" /></label>
      <select className={styles.chip} data-on={language ? "" : undefined} aria-label={t("Langue", "Language", "Idioma")} value={language} onChange={event => { setLanguage(event.target.value); if (!event.target.value) setMatch("either"); }}><option value="">{t("Toutes les langues", "All languages", "Todos los idiomas")}</option>{languageOptions.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}</select>
      {language && <select className={styles.chip} data-on={match !== "either" ? "" : undefined} aria-label={t("La personne", "The person", "La persona")} value={match} onChange={event => setMatch(event.target.value as typeof match)}><option value="either">{t("Parle ou apprend", "Speaks or learns", "Habla o aprende")}</option><option value="native">{t("Langue maternelle", "Native language", "Lengua materna")}</option><option value="learning">{t("Apprend", "Is learning", "Aprende")}</option></select>}
      <label className={styles.chip} data-on={onlineOnly ? "" : undefined}><input type="checkbox" checked={onlineOnly} onChange={event => setOnlineOnly(event.target.checked)} />{t("En ligne maintenant", "Online now", "En línea ahora")}</label>
    </div>
    <div className={styles.grid}>{people.slice(0, shown).map(({ person, mutual }) => <PersonCard key={person.id} person={person} mutual={mutual} friend={friends.find(item => item.member.id === person.id)}
      locale={locale} execute={execute} disabled={disabled} onReport={onReport} onBlock={onBlock} onProfile={onProfile} onOpen={onOpen} onHello={onHello} />)}</div>
    {people.length > shown && <button className={`${styles.secondary} ${styles.more}`} type="button" onClick={() => setMore({ view, count: shown + PEOPLE_AT_ONCE })}>{t("Voir plus de personnes", "Show more people", "Ver más personas")}</button>}
    {!people.length && <div className={styles.empty}>
      <Users size={34} aria-hidden />
      <h3>{filtersActive
        ? t("Personne ne correspond à ces filtres.", "No one matches these filters.", "Nadie coincide con estos filtros.")
        : t("Personne à afficher pour le moment.", "No one to show right now.", "No hay nadie para mostrar por ahora.")}</h3>
      <p>{t("Tu peux ouvrir une table maintenant ou choisir une heure.", "You can open a table now or pick a time.", "Puedes abrir una mesa ahora o elegir una hora.")}</p>
      {filtersActive && <button className={styles.secondary} type="button" onClick={resetFilters}>{t("Effacer les filtres", "Clear filters", "Quitar filtros")}</button>}
    </div>}
  </section>;
}

function PersonCard({ person, mutual, friend, locale, execute, disabled, onReport, onBlock, onProfile, onOpen, onHello }: {
  person: CafePerson; mutual: boolean; friend: CafeFriend | undefined; locale: CommunityLocale; execute: Execute; disabled: boolean;
  onReport: (member: CafeMember) => void; onBlock: (member: CafeMember) => void; onProfile: (member: CafeMember) => void;
  onOpen: (friend: CafeFriend) => void; onHello: (member: CafeMember) => void;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <article className={styles.person}>
    <button type="button" className={styles.personPhoto} aria-label={t(`Voir le profil de ${person.displayName}`, `View ${person.displayName}’s profile`, `Ver el perfil de ${person.displayName}`)} onClick={() => onProfile(person)}><CafeAvatar member={person} large online={person.online} /></button>
    <div className={styles.personBody}>
      <h3>{person.displayName}</h3>
      <OnlineState online={person.online} locale={locale} />
      <Languages member={person} locale={locale} />
      {mutual && <p className={styles.exchange}><HeartHandshake size={16} aria-hidden />{t("Vous pouvez vous entraider", "You can help each other", "Pueden ayudarse mutuamente")}</p>}
      {friend?.status === "pending" && friend.direction === "incoming" && <p className={styles.introduction} dir="auto">{friend.introduction}</p>}
    </div>
    <ConnectionActions member={person} friend={friend} execute={execute} disabled={disabled} locale={locale} onOpen={onOpen} onHello={onHello} />
    <CafeMenu className={styles.personMenu} label={t(`Options pour ${person.displayName}`, `Options for ${person.displayName}`, `Opciones para ${person.displayName}`)} items={safetyItems(person, locale, onReport, onBlock)} />
  </article>;
}
