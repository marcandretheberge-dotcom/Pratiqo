"use client";

import { useEffect, useState } from "react";
import { cafeCommunityTransport, type CafeCommunityTransport } from "@/lib/cafe/communityClient";
import { cafeText, communityError, type CommunityLocale } from "./copy";
import styles from "./community.module.css";

/** Saved immediately. Absent while the emails are not available on the site. */
export function CafeEmailSwitch({ token, transport = cafeCommunityTransport, locale }: {
  token: string; transport?: CafeCommunityTransport; locale: CommunityLocale;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    transport.emailAlerts?.(token, undefined, controller.signal)
      .then(value => { if (!controller.signal.aborted) setEnabled(value.ok ? value.enabled : null); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [token, transport]);
  if (enabled === null) return null;
  const change = async (wanted: boolean) => {
    if (saving) return;
    setSaving(true); setError(""); setEnabled(wanted);
    try {
      const result = await transport.emailAlerts!(token, wanted);
      if (result.ok) setEnabled(result.enabled);
      else { setEnabled(!wanted); setError(communityError(result.code, locale)); }
    } catch { setEnabled(!wanted); setError(communityError("network_error", locale)); }
    finally { setSaving(false); }
  };
  return <div>
    <label className={styles.check}><input type="checkbox" checked={enabled} aria-busy={saving} onChange={event => void change(event.target.checked)} />
      {t("M’envoyer un courriel quand un message m’attend. Un par jour au maximum, sans le texte du message.", "Email me when a message is waiting. One a day at most, without the text of the message.", "Enviarme un correo cuando me espere un mensaje. Como máximo uno al día, sin el texto del mensaje.")}</label>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </div>;
}
