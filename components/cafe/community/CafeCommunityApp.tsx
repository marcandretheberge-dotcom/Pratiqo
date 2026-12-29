"use client";

import { productLoginHref } from "@/lib/auth/productReturn";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Coffee, MessageCircle } from "lucide-react";
import type { CafeCommunityTransport, CafeIdentity } from "@/lib/cafe/communityClient";
import type { CafeChatMessage, CafeCommunityRoom, CafeFriend, CafeMember, CafeReportReason } from "@/lib/cafe/communityTypes";
import { cafeLanguageLabel, cafeLanguageOptions, cafeLocalDate, cafeScheduledIso, cafeViewerTimeZone } from "@/lib/cafe/communityLanguages";
import { yoLanguageHome } from "@/lib/yo/localize";
import { CafeEntranceScreen, CommunityFrame } from "./CafeCommunityChrome";
import { cafeText, communityError, type CommunityLocale } from "./copy";
import { LanguagePicker } from "./LanguagePicker";
import { useCafeCommunity } from "./useCafeCommunity";
import styles from "./community.module.css";
import { CafeAvatar, CafePhotoEditor, CafePhotoProvider } from "./CafeAvatar";
import { CafeChat, ChatLoading, Faces } from "./CafeChat";
import { CafeEmailSwitch } from "./CafeEmailSwitch";
import { unsettled } from "./chatModel";
import { CafeInbox, waitingCount } from "./CafeInbox";
import { CafeModal } from "./CafeModal";
import { CafePeople, CafePeopleNav, CafeProfileCard, SayHello, type CafePeopleTab, type Execute } from "./CafePeople";
import { useCafeOutbox } from "./useCafeOutbox";
import social from "./people.module.css";

export { CafeEntranceScreen, CommunityFrame } from "./CafeCommunityChrome";

type ReportDraft = { target: CafeMember; roomId: string | null; messages: CafeChatMessage[]; selectedIds: string[] };
type CafeScreen = "entrance" | "language" | "lobby" | "chat";
type PracticeMode = "group" | "pair";

function Member({ member, locale, online }: { member: CafeMember; locale: CommunityLocale; online?: boolean }) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  return <div className={styles.member}>
    <CafeAvatar member={member} />
    <div className={styles.memberBody}>
      <p className={styles.memberName}>{member.displayName}{online !== undefined && <> · <span className={styles.small}>{online ? t("En ligne", "Online", "En línea") : t("Hors ligne · salon prévu", "Offline · scheduled room", "Sin conexión · sala programada")}</span></>}</p>
      <p className={styles.memberLanguages}>{t("Langue maternelle", "Native", "Lengua materna")} : {member.nativeLanguages.map((code) => cafeLanguageLabel(code, locale)).join(", ")}</p>
      <p className={styles.memberLanguages}>{t("Apprend", "Learning", "Aprende")} : {member.learningLanguages.map((code) => cafeLanguageLabel(code, locale)).join(", ")}</p>
    </div>
  </div>;
}

function ProfileForm({ member, languageHint, locale, busy, onSave, onCancel, peopleEnabled = false }: {
  member: CafeMember | null; languageHint?: string | null; locale: CommunityLocale; busy: boolean;
  onSave: Execute; onCancel?: () => void; peopleEnabled?: boolean;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [name, setName] = useState(member?.displayName ?? "");
  const [native, setNative] = useState(member?.nativeLanguages ?? []);
  const [learning, setLearning] = useState(member?.learningLanguages ?? (languageHint ? [languageHint] : []));
  const [adult, setAdult] = useState(Boolean(member));
  const [rules, setRules] = useState(Boolean(member));
  const [discoverable, setDiscoverable] = useState(member?.discoverable ?? false);
  const [error, setError] = useState("");
  return <form className={styles.form} onSubmit={async (event) => {
    event.preventDefault(); setError("");
    const result = await onSave({ action: "profile.save", displayName: name.trim(), nativeLanguages: native, learningLanguages: learning, adultAgreement: adult, rulesAgreement: rules, ...(peopleEnabled ? { discoverable } : {}) });
    if (!result.ok && result.code !== "superseded") setError(communityError(result.code, locale));
  }}>
    <label className={styles.field}>{t("Ton nom au Café", "Your Café name", "Tu nombre en el Café")}<input value={name} onChange={(event) => setName(event.target.value)} minLength={1} maxLength={40} required autoComplete="nickname" /></label>
    <div className={styles.twoColumns}>
      <LanguagePicker label={t("Langue(s) maternelle(s)", "Native language(s)", "Lengua(s) materna(s)")} value={native} onChange={setNative} locale={locale} disabled={busy} />
      <LanguagePicker label={t("Langue(s) à pratiquer", "Language(s) to practise", "Idioma(s) a practicar")} value={learning} onChange={setLearning} locale={locale} disabled={busy} />
    </div>
    <label className={styles.check}><input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} required />{t("Je confirme avoir 18 ans ou plus.", "I confirm I am 18 or older.", "Confirmo que tengo 18 años o más.")}</label>
    <label className={styles.check}><input type="checkbox" checked={rules} onChange={(event) => setRules(event.target.checked)} required />{t("J’accepte les règles du Café.", "I agree to the Café rules.", "Acepto las reglas del Café.")}</label>
    {peopleEnabled && <label className={styles.check}><input type="checkbox" checked={discoverable} onChange={event => setDiscoverable(event.target.checked)} />{t("Rester visible dans Personnes quand je suis hors ligne et recevoir des invitations. Facultatif.", "Remain visible in People while offline and receive requests. Optional.", "Seguir visible en Personas sin conexión y recibir invitaciones. Opcional.")}</label>}
    <p className={styles.note}>
      <a href="/legal/code-de-conduite" target="_blank" rel="noopener noreferrer">{t("Code de conduite (nouvel onglet)", "Code of conduct (new tab)", "Código de conducta (nueva pestaña)")}</a>
      {" · "}
      <a href="/legal/confidentialite" target="_blank" rel="noopener noreferrer">{t("Confidentialité (nouvel onglet)", "Privacy (new tab)", "Privacidad (nueva pestaña)")}</a>
    </p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.row}>
      <button className={styles.primary} type="submit" disabled={busy || !name.trim() || !native.length || !learning.length || !adult || !rules}>{member ? t("Enregistrer", "Save", "Guardar") : t("Continuer", "Continue", "Continuar")}</button>
      {onCancel && <button className={styles.button} type="button" onClick={onCancel}>{t("Annuler", "Cancel", "Cancelar")}</button>}
    </div>
  </form>;
}

function CreateRoomForm({ locale, mode: initialMode, languages: initialLanguages, execute, onCreated, busy }: {
  locale: CommunityLocale; mode: "now" | "scheduled"; languages: string[]; execute: Execute; onCreated: () => void; busy: boolean;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [mode, setMode] = useState(initialMode);
  const [title, setTitle] = useState("");
  const [languages, setLanguages] = useState(initialLanguages);
  const [start, setStart] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [error, setError] = useState("");
  const request = useRef<{ fingerprint: string; id: string } | null>(null);
  return <form className={styles.form} onSubmit={async (event) => {
    event.preventDefault(); setError("");
    const startsAt = mode === "scheduled" ? cafeScheduledIso(start) : null;
    if (mode === "scheduled" && !startsAt) { setError(t("Choisis une date valide dans les 90 prochains jours, dans ton fuseau horaire.", "Choose a valid date in the next 90 days, in your time zone.", "Elige una fecha válida en los próximos 90 días, en tu zona horaria.")); return; }
    const fingerprint = JSON.stringify({ title: title.trim(), languages, mode, startsAt, capacity });
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
    const result = await execute({ action: "room.create", requestId: request.current.id, title: title.trim(), languages, mode, startsAt, capacity });
    if (result.ok) onCreated();
    else if (result.code !== "superseded") setError(communityError(result.code, locale));
  }}>
    <p className={styles.note}>{t("Donne envie de te rejoindre : un sujet, une question ou simplement une pause pour discuter.", "Give people a reason to join: a topic, a question or simply a break to chat.", "Invita a los demás con un tema, una pregunta o una pausa para charlar.")}</p>
    <label className={styles.field}>{t("Nom du salon", "Room name", "Nombre de la sala")}<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("Un café et des nouvelles du jour", "Coffee and a catch-up", "Un café y las novedades del día")} /></label>
    <LanguagePicker label={t("Langues de la conversation", "Conversation languages", "Idiomas de la conversación")} value={languages} onChange={setLanguages} locale={locale} disabled={busy} />
    <div className={styles.twoColumns}>
      <label className={styles.field}>{t("Quand ?", "When?", "¿Cuándo?")}<select value={mode} onChange={(event) => setMode(event.target.value as "now" | "scheduled")}><option value="now">{t("Maintenant", "Now", "Ahora")}</option><option value="scheduled">{t("À une date future", "On a future date", "En una fecha futura")}</option></select></label>
      <label className={styles.field}>{t("Places, toi compris", "Places, including you", "Plazas, contigo incluido")}<select value={capacity} onChange={(event) => setCapacity(Number(event.target.value))}>{[2,3,4,5,6,7,8].map((number) => <option key={number}>{number}</option>)}</select></label>
    </div>
    {mode === "scheduled" && <label className={styles.field}>{t("Date et heure", "Date and time", "Fecha y hora")} · {cafeViewerTimeZone()}<input type="datetime-local" required value={start} onChange={(event) => setStart(event.target.value)} /><span className={styles.note}>{t("Chacun verra l’heure dans son propre fuseau horaire. Tu ouvres le salon à l’heure prévue.", "Everyone will see their local time. You open the room at the scheduled time.", "Cada persona verá su hora local. Tú abres la sala a la hora prevista.")}</span></label>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <button className={styles.primary} type="submit" disabled={busy || !title.trim() || !languages.length}>{mode === "now" ? t("Ouvrir mon salon et attendre", "Open my room and wait", "Abrir mi sala y esperar") : t("Programmer le salon", "Schedule the room", "Programar la sala")}</button>
  </form>;
}

function RoomCard({ room, me, locale, disabled, execute, serverTime }: { room: CafeCommunityRoom; me: CafeMember; locale: CommunityLocale; disabled: boolean; execute: Execute; serverTime: string }) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const scheduled = room.state === "scheduled";
  const creator = room.creator.id === me.id;
  const seated = room.participants.some((member) => member.id === me.id);
  const startReached = room.startsAt && Date.parse(room.startsAt) <= Date.parse(serverTime);
  const full = room.participants.length >= room.capacity && !seated;
  return <article className={styles.roomCard}>
    <p className={styles.roomState} data-live={scheduled ? undefined : ""}>{scheduled ? room.startsAt && cafeLocalDate(room.startsAt, locale) : room.participants.length <= 1 ? t("En attente de compagnie", "Waiting for company", "Esperando compañía") : t("Conversation en cours", "Chatting now", "Conversación en curso")}</p>
    <h3>{room.title}</h3>
    <p className={styles.roomLanguages}>{room.languages.map((code) => cafeLanguageLabel(code, locale)).join(" · ")}</p>
    <div className={styles.roomPeople}><Faces members={room.participants.length ? room.participants : [room.creator]} />
      <p>{t("Avec", "With", "Con")} {room.creator.displayName}<span>{scheduled ? room.rsvpCount === 1 ? t("1 personne intéressée", "1 person interested", "1 persona interesada") : t(`${room.rsvpCount} personnes intéressées`, `${room.rsvpCount} people interested`, `${room.rsvpCount} personas interesadas`) : `${room.participants.length}/${room.capacity} ${t("places", "places", "plazas")}`}</span></p></div>
    <div className={styles.row}>
      {!scheduled && <button className={styles.primary} disabled={disabled || full} onClick={() => void execute({ action: "room.join", roomId: room.id })}>{full ? t("Complet", "Full", "Completa") : seated ? t("Retourner au chat", "Back to the chat", "Volver al chat") : t("Rejoindre le chat", "Join the chat", "Entrar al chat")}</button>}
      {scheduled && creator && <button className={styles.primary} disabled={disabled || !startReached} onClick={() => void execute({ action: "room.join", roomId: room.id })}>{t("Ouvrir mon salon", "Open my room", "Abrir mi sala")}</button>}
      {scheduled && !creator && <button className={styles.button} disabled={disabled} onClick={() => void execute({ action: "room.rsvp", roomId: room.id, attending: !room.myRsvp })}>{room.myRsvp ? t("Retirer ma participation", "Cancel my RSVP", "Cancelar mi participación") : t("Ça m’intéresse", "I’m interested", "Me interesa")}</button>}
      {scheduled && creator && <button className={styles.quiet} disabled={disabled} onClick={() => void execute({ action: "room.end", roomId: room.id })}>{t("Annuler ce salon", "Cancel this room", "Cancelar esta sala")}</button>}
    </div>
  </article>;
}

function ReportForm({ draft, locale, execute, onClose }: { draft: ReportDraft; locale: CommunityLocale; execute: Execute; onClose: () => void }) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [reason, setReason] = useState<CafeReportReason>("sexual_harassment");
  const [selected, setSelected] = useState(draft.selectedIds);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  if (saved) return <div className={styles.stack}><p className={styles.success} role="status">{t("Ton signalement a été enregistré pour l’équipe de modération.", "Your report was saved for the moderation team.", "Tu denuncia se guardó para el equipo de moderación.")}</p><button className={styles.primary} onClick={onClose}>{t("Fermer", "Close", "Cerrar")}</button></div>;
  return <form className={styles.form} onSubmit={async (event) => {
    event.preventDefault(); setPending(true); setError("");
    const result = await execute({ action: "report.submit", targetId: draft.target.id, roomId: draft.roomId, reason, messageIds: selected, details });
    setPending(false);
    if (result.ok) setSaved(true);
    else if (result.code !== "superseded") setError(communityError(result.code, locale));
  }}>
    <p className={styles.note}>{t("Personne signalée", "Person reported", "Persona denunciada")} : <strong>{draft.target.displayName}</strong>. {t("Seuls les messages sélectionnés ci-dessous sont joints. Annuler ce formulaire ne retire pas un blocage déjà enregistré.", "Only the messages you select below are attached. Cancelling this form does not undo a saved block.", "Solo se adjuntan los mensajes que selecciones abajo. Cancelar este formulario no deshace un bloqueo guardado.")}</p>
    <label className={styles.field}>{t("Motif", "Reason", "Motivo")}<select value={reason} onChange={(event) => setReason(event.target.value as CafeReportReason)}>
      <option value="sexual_harassment">{t("Propos sexuels non souhaités", "Unwanted sexual comments", "Comentarios sexuales no deseados")}</option><option value="harassment">{t("Harcèlement", "Harassment", "Acoso")}</option><option value="spam">Spam</option><option value="other">{t("Autre", "Other", "Otro")}</option>
    </select></label>
    {draft.messages.length > 0 && <fieldset className={styles.picker}><legend>{t("Messages à joindre (10 maximum)", "Messages to attach (up to 10)", "Mensajes para adjuntar (hasta 10)")}</legend><div className={styles.reportMessages}>{draft.messages.map((message) => <label key={message.id} className={styles.check}><input type="checkbox" checked={selected.includes(message.id)} disabled={!selected.includes(message.id) && selected.length >= 10} onChange={() => setSelected((ids) => ids.includes(message.id) ? ids.filter((id) => id !== message.id) : [...ids, message.id])} /><blockquote>{message.body}</blockquote></label>)}</div></fieldset>}
    <label className={styles.field}>{t("Précisions (facultatif)", "Details (optional)", "Detalles (opcional)")}<textarea value={details} maxLength={2000} onChange={(event) => setDetails(event.target.value)} /></label>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.row}><button className={styles.primary} type="submit" disabled={pending}>{t("Envoyer le signalement", "Submit report", "Enviar denuncia")}</button><button className={styles.button} type="button" onClick={onClose}>{t("Annuler le signalement", "Cancel report", "Cancelar denuncia")}</button></div>
  </form>;
}

/** The production view also accepts an explicit transport for deterministic component tests. */
export function CafeCommunityApp({ identity, locale, transport, cafeHref = "/cafe", initialRoomId = null, openMessages = false, languageHint, courseReturnHref, videoEnabled = false, heroVideoSrc = null, peopleEnabled = false }: {
  identity: CafeIdentity; locale: CommunityLocale; transport?: CafeCommunityTransport; cafeHref?: string; initialRoomId?: string | null; openMessages?: boolean;
  languageHint?: string | null; courseReturnHref?: string | null; videoEnabled?: boolean; heroVideoSrc?: string | null; peopleEnabled?: boolean;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const community = useCafeCommunity(identity, transport, initialRoomId);
  const { snapshot, execute, quiet } = community;
  const outbox = useCafeOutbox(quiet);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [requestedScreen, setScreen] = useState<CafeScreen>(peopleEnabled || initialRoomId ? "lobby" : "entrance");
  const [peopleTab, setPeopleTab] = useState<CafePeopleTab>(initialRoomId ? "rooms" : openMessages ? "messages" : "people");
  /** A table can be put aside without leaving it. */
  const [aside, setAside] = useState(false);
  const [opening, setOpening] = useState<CafeFriend | null>(null);
  const room = snapshot?.room ?? null;
  const roomTab: CafePeopleTab = room?.kind === "direct" ? "messages" : "rooms";
  const chatOpen = !!room && (!peopleEnabled || (peopleTab === roomTab && !aside));
  const screen: CafeScreen = chatOpen ? "chat" : (peopleEnabled || initialRoomId) && snapshot && !snapshot.me ? "language" : requestedScreen;
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("group");
  const [filter, setFilter] = useState(languageHint ?? "");
  const [create, setCreate] = useState<"now" | "scheduled" | null>(null);
  const [profile, setProfile] = useState(false);
  const [settings, setSettings] = useState(false);
  const [report, setReport] = useState<ReportDraft | null>(null);
  const [notice, setNotice] = useState("");
  const [failedBlock, setFailedBlock] = useState<CafeMember | null>(null);
  const [person, setPerson] = useState<CafeMember | null>(null);
  const [greeting, setGreeting] = useState<CafeMember | null>(null);

  useEffect(() => {
    if (languageHint) setFilter(languageHint);
  }, [languageHint]);
  const { settle } = outbox;
  useEffect(() => { if (room) settle(room.id, room.messages, identity.userId); }, [room, settle, identity.userId]);
  useEffect(() => {
    if (!notice || failedBlock) return;
    const timer = setTimeout(() => setNotice(""), 5_000);
    return () => clearTimeout(timer);
  }, [notice, failedBlock]);

  const friends = useMemo(() => snapshot?.friends ?? [], [snapshot?.friends]);
  const directId = room?.kind === "direct" ? room.id : null;
  const waiting = peopleEnabled ? waitingCount(friends, chatOpen ? directId : null) : 0;
  useEffect(() => {
    if (!peopleEnabled) return;
    const bare = document.title.replace(/^\(\d+\) /, "");
    document.title = waiting ? `(${waiting}) ${bare}` : bare;
    return () => { document.title = bare; };
  }, [waiting, peopleEnabled]);

  const languageOptions = useMemo(() => cafeLanguageOptions(locale, [
    ...(snapshot?.me?.learningLanguages ?? []),
    ...(snapshot?.rooms.flatMap((room) => room.languages) ?? []),
  ]), [locale, snapshot?.me?.learningLanguages, snapshot?.rooms]);

  const practiceLanguage = filter || snapshot?.me?.learningLanguages[0] || "";
  const onlinePeople = snapshot?.people.filter((person) => person.online) ?? [];
  const invitedRoom = snapshot?.rooms.find(room => room.id === initialRoomId);
  const matchingRooms = (snapshot?.rooms ?? []).filter((room) => {
    if (room.id === initialRoomId) return false;
    if (practiceMode === "pair" && room.capacity > 2) return false;
    if (practiceMode === "group" && room.capacity <= 2) return false;
    // Explicit filter only — practice language is a preference, never a dead end.
    if (filter && !room.languages.includes(filter)) return false;
    return true;
  });
  const liveRooms = matchingRooms.filter((room) => room.state === "live" || room.state === "waiting");
  const scheduledRooms = matchingRooms.filter((room) => room.state === "scheduled");
  const seatedRoom = snapshot?.rooms.find(room => room.id === community.seatId);

  const blockMember = async (member: CafeMember) => {
    setPerson(null);
    setNotice(t("Blocage en cours…", "Blocking…", "Bloqueando…"));
    const result = await community.block(member);
    if (result.ok) { setFailedBlock(null); setNotice(t("Personne bloquée.", "Person blocked.", "Persona bloqueada.")); }
    else if (result.code !== "superseded") { setFailedBlock(member); setNotice(t("Blocage non confirmé. Réessaie.", "Block not confirmed. Try again.", "Bloqueo no confirmado. Reintenta.")); }
  };
  const beginReport = (member: CafeMember, messageId?: string, block = false) => {
    const here = room?.participants.some(participant => participant.id === member.id) || room?.messages.some(message => message.sender.id === member.id);
    const messages = room?.messages.filter((message) => message.sender.id === member.id) ?? [];
    setPerson(null);
    setReport({ target: { ...member }, roomId: here ? room!.id : null, messages: messages.map((message) => ({ ...message })), selectedIds: messageId ? [messageId] : [] });
    if (block) void blockMember(member);
  };
  const enterFromDoor = () => setScreen(peopleEnabled && snapshot?.me ? "lobby" : "language");
  const saveProfile: Execute = async (command) => {
    const result = await execute(command);
    if (result.ok && command.action === "profile.save") setFilter(command.learningLanguages[0] ?? "");
    return result;
  };
  /** Entering a table shows it, wherever the button was. */
  const atTables: Execute = async command => {
    const result = await execute(command);
    if (result.ok && (command.action === "room.join" || (command.action === "room.create" && command.mode === "now"))) { setAside(false); setPeopleTab("rooms"); }
    return result;
  };
  const openConversation = async (friend: CafeFriend) => {
    setPerson(null); setAside(false); setPeopleTab("messages");
    if (friend.id === directId) return;
    setOpening(friend);
    await execute({ action: "room.join", roomId: friend.id });
    setOpening(null);
  };
  const changeTab = (tab: CafePeopleTab) => { setAside(tab === "rooms" && tab === peopleTab && chatOpen ? true : false); setPeopleTab(tab); };
  const backToTable = () => { if (room?.id === community.seatId) { setAside(false); setPeopleTab("rooms"); } else if (community.seatId) void atTables({ action: "room.join", roomId: community.seatId }); };

  const seatBanner = seatedRoom && !(chatOpen && room?.id === seatedRoom.id) && <div className={social.seatBanner}>
    <Coffee size={20} aria-hidden /><p>{t("Tu es toujours à la table", "You are still at the table", "Sigues en la mesa")} <strong>{seatedRoom.title}</strong></p>
    <button type="button" className={social.primary} disabled={community.busy} onClick={backToTable}>{t("Y retourner", "Go back", "Volver")}</button>
  </div>;

  const cinematic = screen === "entrance";
  const me = snapshot?.me;
  const chat = me && room && <CafeChat key={room.id} room={room} friend={friends.find(friend => friend.id === room.id)} me={me} locale={locale} now={Date.parse(snapshot.serverTime)}
    execute={execute} disabled={!community.canWrite} videoEnabled={videoEnabled} calls={snapshot.calls} serverTime={snapshot.serverTime} courseReturnHref={courseReturnHref}
    outbox={unsettled(outbox.items.filter(item => item.roomId === room.id), room.messages, me.id)} onRetry={outbox.retry} onDiscard={outbox.discard} onSend={(body, known) => outbox.post(room.id, body, known)}
    draft={drafts[room.id] ?? ""} onDraft={body => setDrafts(all => ({ ...all, [room.id]: body }))}
    onReact={(messageId, reaction) => quiet({ action: "message.react", roomId: room.id, messageId, reaction })} onRead={messageId => void quiet({ action: "conversation.read", roomId: room.id, messageId })}
    onBack={!peopleEnabled ? undefined : room.kind === "direct" ? () => void execute({ action: "room.leave", roomId: room.id }) : () => setAside(true)}
    onProfile={peopleEnabled ? setPerson : undefined} onReport={beginReport} onBlock={(member) => void blockMember(member)} />;
  const cardPerson = person && (snapshot?.people.find(item => item.id === person.id) ?? friends.find(friend => friend.member.id === person.id)?.member ?? person);

  return <CafePhotoProvider identity={identity} transport={transport}><CommunityFrame locale={locale} courseReturnHref={courseReturnHref} compact={screen === "chat"} cinematic={cinematic} people={peopleEnabled}
    fixed={peopleEnabled && !!me && (chatOpen || peopleTab === "messages")} thread={peopleEnabled && (chatOpen || !!opening)}
    nav={peopleEnabled && me && screen !== "language" && <CafePeopleNav tab={peopleTab} onChange={changeTab} incoming={waiting} locale={locale} />}
    profile={peopleEnabled && me && <span className={social.me}><CafeAvatar member={me} size={40} /><button type="button" className={social.cover} title={me.displayName} onClick={() => setSettings(true)}><span className={social.srOnly}>{t("Mon profil", "My profile", "Mi perfil")}</span></button></span>}>
    {community.error && !(initialRoomId && community.error === "not_room_member" && snapshot) && <div className={styles.error} role="alert"><p>{communityError(community.error, locale)}</p><div className={styles.row}><button className={styles.button} onClick={() => void community.refresh()}>{t("Actualiser", "Refresh", "Actualizar")}</button>{community.error === "unauthenticated" && <a className={styles.button} href={productLoginHref(cafeHref)}>{t("Me reconnecter", "Sign in again", "Volver a entrar")}</a>}</div></div>}
    {community.connection === "stale" && snapshot && !community.error && <p className={styles.notice}>{t("Connexion à rétablir.", "Connection needs refreshing.", "Hay que restablecer la conexión.")}</p>}
    {notice && <div className={failedBlock ? styles.error : styles.notice} role="status">{notice}{failedBlock && <button className={styles.button} onClick={() => void blockMember(failedBlock)}>{t("Réessayer", "Retry", "Reintentar")}</button>}</div>}
    {!snapshot && (community.connection === "loading"
      ? <div className={styles.loading}><p role="status" className={peopleEnabled ? social.srOnly : undefined}>{t("Ouverture du Café…", "Opening the Café…", "Abriendo el Café…")}</p>{peopleEnabled && <div className={social.grid} aria-hidden>{Array.from({ length: 6 }, (_, index) => <span key={index} className={social.ghost} />)}</div>}</div>
      : <p className={styles.loading} role="status">{t("Le Café ne peut pas être chargé pour le moment.", "The Café cannot be loaded right now.", "No se puede cargar el Café en este momento.")}</p>)}

    {snapshot && screen === "entrance" && <CafeEntranceScreen locale={locale} heroVideoSrc={heroVideoSrc} onEnter={enterFromDoor} />}

    {snapshot && screen === "language" && <section className={`${styles.screen} ${styles.screenScroll}`} data-cafe-step="language" aria-labelledby="cafe-language-title">
      <h1 id="cafe-language-title" className={styles.screenTitle}>{t("On pratique quelle langue ?", "Which language are we practising?", "¿Qué idioma practicamos?")}</h1>
      <div className={`${styles.panel} ${styles.languagePanel}`}>
        <ProfileForm peopleEnabled={peopleEnabled} member={snapshot.me} locale={locale} languageHint={languageHint ?? (filter || null)} busy={community.busy} onSave={async (command) => { const result = await saveProfile(command); if (result.ok) setScreen("lobby"); return result; }} onCancel={snapshot.me ? () => setScreen("lobby") : undefined} />
      </div>
    </section>}

    {peopleEnabled && me && screen !== "language" && <h1 className={social.srOnly}>{chatOpen ? t("Ta conversation au Café", "Your Café conversation", "Tu conversación en el Café") : t("Au Café", "Inside the Café", "En el Café")}</h1>}
    {peopleEnabled && me && screen !== "language" && peopleTab === "messages" && <div className={social.messenger} data-thread={(chatOpen && directId) || opening ? "" : undefined}>
      <div className={social.inboxPane}>{seatBanner}
        <CafeInbox snapshot={snapshot} locale={locale} execute={execute} disabled={community.busy} openId={opening?.id ?? (chatOpen ? directId : null)} onOpen={friend => void openConversation(friend)} onHello={setGreeting} onProfile={setPerson}
          onReport={beginReport} onBlock={member => void blockMember(member)} onMeet={() => setPeopleTab("people")} /></div>
      <div className={social.threadPane}>{opening && opening.id !== directId ? <ChatLoading member={opening.member} locale={locale} /> : chatOpen && directId ? chat
        : <div className={social.empty}><MessageCircle size={40} aria-hidden /><h3>{friends.some(friend => friend.status === "accepted") ? t("Choisis une conversation.", "Choose a conversation.", "Elige una conversación.") : t("Tes conversations s’ouvriront ici.", "Your conversations will open here.", "Tus conversaciones se abrirán aquí.")}</h3></div>}</div>
    </div>}
    {peopleEnabled && me && screen === "lobby" && peopleTab === "people" && <CafePeople snapshot={snapshot} locale={locale} execute={execute} disabled={!community.canWrite} onBlock={member => void blockMember(member)} onReport={beginReport}
      onShowRooms={() => changeTab("rooms")} onProfile={setPerson} onOpen={friend => void openConversation(friend)} onHello={setGreeting} languageHint={languageHint} banner={seatBanner} />}

    {me && screen === "lobby" && (!peopleEnabled || peopleTab === "rooms") && <section className={peopleEnabled ? social.content : `${styles.screen} ${styles.screenScroll}`} data-cafe-step="lobby" aria-label={peopleEnabled ? t("Salons", "Rooms", "Salas") : undefined} aria-labelledby={peopleEnabled ? undefined : "cafe-lobby-title"}>
      {seatBanner}
      {!peopleEnabled && <div className={styles.lobbyHeader}>
        <div>
          <p className={styles.eyebrow}>{practiceLanguage ? cafeLanguageLabel(practiceLanguage, locale) : t("Toutes les langues", "All languages", "Todos los idiomas")}</p>
          <h1 id="cafe-lobby-title" className={styles.screenTitle}>{t("Au Café", "Inside the Café", "En el Café")}</h1>
          {onlinePeople.length > 0 && community.connection === "ready" && <p className={styles.onlineCount}>{onlinePeople.length === 1 ? t("1 personne en ligne", "1 person online", "1 persona en línea") : t(`${onlinePeople.length} personnes en ligne`, `${onlinePeople.length} people online`, `${onlinePeople.length} personas en línea`)}</p>}
        </div>
        <div className={styles.row}>
          <button className={styles.button} type="button" onClick={() => setScreen("language")}>{t("Langues", "Languages", "Idiomas")}</button>
          <button className={styles.button} type="button" onClick={() => setSettings(true)}>{t("Mon profil", "My profile", "Mi perfil")} · {me.displayName}</button>
        </div>
      </div>}
      {peopleEnabled && <div className={social.heading}><div><h2>{t("Les tables du Café", "The Café tables", "Las mesas del Café")}</h2><p>{t("Une conversation écrite à plusieurs, dans la langue de ton choix.", "A written conversation with a few people, in the language you choose.", "Una conversación escrita entre varios, en el idioma que elijas.")}</p></div></div>}
      {initialRoomId && (invitedRoom
        ? <div className={styles.invited} aria-label={t("Salon invité", "Invited room", "Sala invitada")}><RoomCard room={invitedRoom} me={me} locale={locale} disabled={!community.canWrite} execute={atTables} serverTime={snapshot.serverTime} /></div>
        : <p className={styles.note}>{t("Ce salon est indisponible. Tu peux en choisir un autre.", "This room is unavailable. You can choose another.", "Esta sala no está disponible. Puedes elegir otra.")}</p>)}
      <div className={styles.roomBar}>
        <div className={styles.modeTabs} role="group" aria-label={t("Mode", "Mode", "Modo")}>
          <button type="button" className={styles.tab} aria-pressed={practiceMode === "group"} onClick={() => setPracticeMode("group")}>{t("En groupe", "In a group", "En grupo")}</button>
          <button type="button" className={styles.tab} aria-pressed={practiceMode === "pair"} onClick={() => setPracticeMode("pair")}>{t("À deux", "One to one", "De dos")}</button>
        </div>
        <select className={styles.filterSelect} value={filter} onChange={(event) => setFilter(event.target.value)} aria-label={t("Langue de pratique", "Practice language", "Idioma de práctica")}>
          <option value="">{t("Toutes les langues", "All languages", "Todos los idiomas")}</option>
          {languageOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
        </select>
        {liveRooms.length > 0 && <div className={styles.roomBarActions}>
          <button className={styles.button} type="button" disabled={!community.canWrite} onClick={() => setCreate("scheduled")}>{t("Plus tard", "Later", "Más tarde")}</button>
          <button className={styles.primary} type="button" disabled={!community.canWrite} onClick={() => setCreate("now")}>{t("Écrire maintenant", "Write now", "Escribir ahora")}</button>
        </div>}
      </div>
      {practiceMode === "pair" && <p className={styles.note}>{videoEnabled
        ? t("Conversation à deux par écrit. Un appel reste optionnel et demande le consentement de chacun.", "One-to-one text chat. A call stays optional and needs both people’s consent.", "Chat de dos por escrito. La llamada sigue siendo opcional y requiere el consentimiento de ambos.")
        : t("Conversation à deux par écrit. Les appels vidéo ne sont pas ouverts pour le moment.", "One-to-one text chat. Video calls are not open yet.", "Chat de dos por escrito. Las videollamadas aún no están abiertas.")}</p>}
      <div className={peopleEnabled ? styles.stack : styles.lobbyGrid}>
        <div className={styles.stack}>
          <h2 className={peopleEnabled ? social.srOnly : styles.smallHeading}>{t("Conversations", "Conversations", "Conversaciones")}</h2>
          {liveRooms.length ? <div className={styles.grid}>{liveRooms.map((room) => <RoomCard key={room.id} room={room} me={me} locale={locale} disabled={!community.canWrite} execute={atTables} serverTime={snapshot.serverTime} />)}</div> : <div className={styles.empty}>
            <h3>{t("Personne n’a encore ouvert de salon.", "No one has opened a room yet.", "Nadie ha abierto una sala todavía.")}</h3>
            <p className={styles.note}>{t("Tu peux commencer. Seules les vraies présences apparaissent ici.", "You can start one. Only real presence appears here.", "Puedes empezar una. Aquí solo aparece la presencia real.")}</p>
            <div className={styles.row}>
              <button className={styles.primary} type="button" disabled={!community.canWrite} onClick={() => setCreate("now")}>{practiceMode === "pair" ? t("Ouvrir une conversation à deux", "Open a one-to-one chat", "Abrir un chat de dos") : t("Ouvrir un salon", "Open a room", "Abrir una sala")}</button>
              <button className={styles.button} type="button" disabled={!community.canWrite} onClick={() => setCreate("scheduled")}>{t("Plus tard", "Later", "Más tarde")}</button>
            </div>
          </div>}
          {scheduledRooms.length > 0 && <section className={styles.stack} aria-labelledby="cafe-upcoming-title">
            <h2 id="cafe-upcoming-title" className={styles.smallHeading}>{t("À venir", "Upcoming", "Próximas")}</h2>
            <div className={styles.grid}>{scheduledRooms.map((room) => <RoomCard key={room.id} room={room} me={me} locale={locale} disabled={!community.canWrite} execute={atTables} serverTime={snapshot.serverTime} />)}</div>
          </section>}
        </div>
        {!peopleEnabled && <aside className={styles.panel}>
          <h2 className={styles.smallHeading}>{t("Présents", "Present", "Presentes")} · {onlinePeople.length}</h2>
          {onlinePeople.length ? onlinePeople.slice(0, 8).map((person) => <div className={styles.memberRow} key={person.id}><Member member={person} locale={locale} online /></div>) : <p className={styles.note}>{t("Personne d’autre pour le moment.", "No one else right now.", "Nadie más por ahora.")}</p>}
        </aside>}
      </div>
    </section>}

    {me && screen === "chat" && !(peopleEnabled && directId) && <>
      {!peopleEnabled && <div className={styles.chatTop}>
        <h1 className={styles.activeTitle}>{t("Ta conversation au Café", "Your Café conversation", "Tu conversación en el Café")}</h1>
        <button className={styles.button} type="button" onClick={() => setSettings(true)}>{t("Mon profil", "My profile", "Mi perfil")} · {me.displayName}</button>
      </div>}
      {chat}
    </>}

    {create && me && <CafeModal title={t("Ton salon", "Your room", "Tu sala")} closeLabel={t("Fermer", "Close", "Cerrar")} onClose={() => setCreate(null)}>
      <CreateRoomForm locale={locale} mode={create} languages={practiceLanguage ? [practiceLanguage] : me.learningLanguages} execute={async (command) => {
        if (command.action === "room.create") {
          const capacity = practiceMode === "pair" ? 2 : Math.max(command.capacity, 3);
          return atTables({ ...command, capacity });
        }
        return execute(command);
      }} busy={community.busy} onCreated={() => setCreate(null)} />
    </CafeModal>}
    {cardPerson && me && <CafeModal easy title={t("Profil", "Profile", "Perfil")} closeLabel={t("Fermer le profil", "Close profile", "Cerrar el perfil")} onClose={() => setPerson(null)}>
      <CafeProfileCard person={cardPerson} me={me} friend={friends.find(friend => friend.member.id === cardPerson.id)} locale={locale} execute={execute} disabled={community.busy} inConversation={chatOpen && !!directId && room?.participants.some(member => member.id === cardPerson.id)}
        onReport={beginReport} onBlock={member => void blockMember(member)} onOpen={friend => void openConversation(friend)} onHello={member => { setPerson(null); setGreeting(member); }} />
    </CafeModal>}
    {greeting && me && <CafeModal title={t(`Dire bonjour à ${greeting.displayName}`, `Say hello to ${greeting.displayName}`, `Saludar a ${greeting.displayName}`)} closeLabel={t("Fermer", "Close", "Cerrar")} onClose={() => setGreeting(null)}>
      <SayHello member={greeting} locale={locale} execute={execute} disabled={community.busy} onDone={() => { setGreeting(null); setNotice(t("Invitation envoyée.", "Request sent.", "Invitación enviada.")); }} />
    </CafeModal>}
    {settings && me && <CafeModal title={t("Mon profil", "My profile", "Mi perfil")} closeLabel={t("Fermer mon profil", "Close my profile", "Cerrar mi perfil")} onClose={() => { setSettings(false); setProfile(false); }}>
      {peopleEnabled && <CafePhotoEditor member={me} locale={locale} onSaved={community.refresh} />}
      {profile ? <ProfileForm peopleEnabled={peopleEnabled} member={me} locale={locale} busy={community.busy} onCancel={() => setProfile(false)} onSave={async (command) => { const result = await saveProfile(command); if (result.ok) setProfile(false); return result; }} /> : <div className={styles.stack}><Member member={me} locale={locale} /><button className={styles.button} onClick={() => setProfile(true)}>{t("Modifier", "Edit", "Editar")}</button>{peopleEnabled && <CafeEmailSwitch token={identity.accessToken} transport={transport} locale={locale} />}<h3 className={styles.smallHeading}>{t("Bloqués", "Blocked", "Bloqueados")}</h3>{snapshot.blockedMembers.length ? snapshot.blockedMembers.map((member) => <div key={member.id} className={styles.spread}><span>{member.displayName}</span><button className={styles.button} disabled={community.busy} onClick={() => void execute({ action: "member.unblock", targetId: member.id })}>{t("Débloquer", "Unblock", "Desbloquear")}</button></div>) : <p className={styles.note}>{t("Aucun.", "None.", "Ninguno.")}</p>}
        {peopleEnabled && <nav className={social.elsewhere} aria-label={t("Ailleurs sur Pratiqo", "Elsewhere on Pratiqo", "En otras partes de Pratiqo")}><Link href="/" prefetch={false}>Pratiqo</Link><Link href={yoLanguageHome(locale)} prefetch={false}>YoPratiqo</Link></nav>}</div>}
    </CafeModal>}
    {report && <CafeModal title={t("Signaler", "Report", "Denunciar")} closeLabel={t("Fermer", "Close", "Cerrar")} onClose={() => setReport(null)}><ReportForm key={report.target.id} draft={report} locale={locale} execute={execute} onClose={() => setReport(null)} /></CafeModal>}
  </CommunityFrame></CafePhotoProvider>;
}
