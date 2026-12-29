"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Camera, Trash2 } from "lucide-react";
import { cafeCommunityTransport, type CafeCommunityTransport, type CafeIdentity } from "@/lib/cafe/communityClient";
import type { CafeMember } from "@/lib/cafe/communityTypes";
import { CAFE_PHOTO_MAX_BYTES } from "@/lib/cafe/communityPhotoPolicy";
import { cafeText, communityError, type CommunityLocale } from "./copy";
import styles from "./people.module.css";

type Load = (member: CafeMember) => Promise<string | null>;
const Photos = createContext<{ identity: CafeIdentity; transport: CafeCommunityTransport; load: Load } | null>(null);
export function CafePhotoProvider({ identity, transport = cafeCommunityTransport, children }: {
  identity: CafeIdentity; transport?: CafeCommunityTransport; children: ReactNode;
}) {
  // One request per photo, however many times a person appears on the page. Kept in memory only.
  const cache = useRef(new Map<string, Promise<string | null>>());
  const token = identity.accessToken;
  useEffect(() => {
    const photos = cache.current;
    return () => { for (const photo of photos.values()) void photo.then(url => { if (url) URL.revokeObjectURL(url); }); photos.clear(); };
  }, [identity.userId, transport]);
  const value = useMemo(() => ({ identity, transport, load: (member: CafeMember) => {
    const key = `${member.id}:${member.avatarVersion}`, known = cache.current.get(key);
    if (known) return known;
    const photo = (transport.photo?.(token, member.id) ?? Promise.resolve(null)).then(blob => blob ? URL.createObjectURL(blob) : null).catch(() => null);
    cache.current.set(key, photo);
    // A failed photo may be asked for again the next time the person appears.
    void photo.then(url => { if (!url && cache.current.get(key) === photo) cache.current.delete(key); });
    return photo;
  } }), [identity, transport, token]);
  return <Photos.Provider value={value}>{children}</Photos.Provider>;
}

/** Background and letter, each pair above 4.5:1. The colour follows the person, not the page. */
const TINTS = [["#dcefe7", "#125b4e"], ["#e3ebf8", "#2b4f7d"], ["#fbe6dc", "#8a3d1c"], ["#f1e4f6", "#6b3a80"], ["#fdf0cf", "#6f5208"], ["#e0eef2", "#215a6b"]] as const;
const tint = (id: string) => TINTS[Array.from(id).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % TINTS.length];

export function CafeAvatar({ member, large = false, size = large ? 88 : 48, online = false }: { member: CafeMember; large?: boolean; size?: number; online?: boolean }) {
  const load = useContext(Photos)?.load;
  const [image, setImage] = useState<{ key: string; url: string } | null>(null);
  const key = `${member.id}:${member.avatarVersion}`;
  const { id, avatarVersion } = member;
  useEffect(() => {
    if (!load || !avatarVersion) return;
    let active = true;
    void load({ id, avatarVersion } as CafeMember).then(url => { if (active && url) setImage({ key: `${id}:${avatarVersion}`, url }); });
    return () => { active = false; };
  }, [load, id, avatarVersion]);
  const [background, color] = tint(id);
  return <span className={styles.face} style={{ width: size, height: size }}>
    <span className={styles.avatar} style={{ background, color, fontSize: Math.round(size * 0.42) }}>
      {image?.key === key ? <Image src={image.url} alt="" width={size} height={size} unoptimized /> : <span aria-hidden>{Array.from(member.displayName)[0]?.toUpperCase()}</span>}
    </span>
    {online && <span className={styles.dot} style={{ width: Math.min(18, Math.max(10, size * 0.25)), height: Math.min(18, Math.max(10, size * 0.25)) }} />}
  </span>;
}

export function CafePhotoEditor({ member, locale, onSaved }: { member: CafeMember; locale: CommunityLocale; onSaved: () => Promise<void> }) {
  const context = useContext(Photos);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const save = async (file: File | null) => {
    if (!context?.transport.savePhoto || busy) return;
    if (file && (file.size > CAFE_PHOTO_MAX_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      setError(t("Choisis une photo JPG, PNG ou WebP de 4 Mo maximum.", "Choose a JPG, PNG or WebP photo up to 4 MB.", "Elige una foto JPG, PNG o WebP de hasta 4 MB.")); return;
    }
    setBusy(true); setError("");
    try {
      const result = await context.transport.savePhoto(context.identity.accessToken, file);
      if (result.ok) await onSaved(); else setError(communityError(result.code, locale));
    } catch { setError(communityError("network_error", locale)); }
    finally { setBusy(false); }
  };
  return <section className={styles.photoEditor}>
    <CafeAvatar member={member} large />
    <div><label className={styles.upload}><Camera size={18} />
      {busy ? t("Enregistrement…", "Saving…", "Guardando…") : t("Choisir une photo", "Choose a photo", "Elegir una foto")}
      <input aria-label={t("Photo du Café", "Café photo", "Foto del Café")} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={event => { const file = event.target.files?.[0]; if (file) void save(file); event.target.value = ""; }} />
    </label>
    {member.avatarVersion && <button className={styles.iconButton} title={t("Retirer la photo", "Remove photo", "Quitar foto")} aria-label={t("Retirer la photo", "Remove photo", "Quitar foto")} disabled={busy} onClick={() => void save(null)}><Trash2 size={18} /></button>}
    <p className={styles.note}>{t("Facultatif · visible par les membres du Café. Photo recadrée en carré.", "Optional · visible to Café members. Cropped to a square.", "Opcional · visible para miembros del Café. Recorte cuadrado.")}</p></div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
