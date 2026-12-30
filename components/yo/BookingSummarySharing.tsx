"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import type { YoLocale } from "@/lib/yo/types";
import { learningLanguages, type YoLearningLanguage } from "@/lib/yo/config/languages";

const copy = {
  fr: { label: "Fiche YoPratiqo", share: "Partager ces modules", revoke: "Retirer mon consentement", shared: "Fiche partagée pour ce rendez-vous.", waiting: "Partage accepté. Ton professeur verra cette liste une fois la réservation confirmée.", legacy: "L’ancienne fiche est masquée. Tu peux revoir son contenu avant de le partager.", empty: "Aucun module terminé à partager pour ce rendez-vous.", loading: "Chargement…", retry: "Réessayer", failed: "Impossible de confirmer le partage pour le moment." },
  en: { label: "YoPratiqo summary", share: "Share these modules", revoke: "Withdraw consent", shared: "Summary shared for this appointment.", waiting: "Sharing accepted. Your teacher will see this list once the booking is confirmed.", legacy: "The old summary is hidden. Review the content before sharing it again.", empty: "No completed modules to share for this appointment.", loading: "Loading…", retry: "Try again", failed: "Sharing status is unavailable right now." },
  es: { label: "Resumen YoPratiqo", share: "Compartir estos módulos", revoke: "Retirar mi consentimiento", shared: "Resumen compartido para esta cita.", waiting: "Has aceptado compartirlo. Tu profesor verá esta lista cuando la reserva esté confirmada.", legacy: "El resumen anterior está oculto. Revisa el contenido antes de volver a compartirlo.", empty: "No hay módulos completados para compartir en esta cita.", loading: "Cargando…", retry: "Reintentar", failed: "No se pudo confirmar el estado del resumen." },
};

type Preview = { language: YoLearningLanguage | null; modules: string[]; shared: boolean; confirmed?: boolean; consentGranted: boolean; revision: string | null; consentRevision: string | null };

export function BookingSummarySharing({ bookingId, locale }: { bookingId: string; locale: YoLocale }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = `/api/bookings/${bookingId}/yopratiqo-bridge`;
  const t = copy[locale] ?? copy.fr;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const { data: { session } } = await getSupabaseClient().auth.getSession();
        if (!session) throw new Error();
        const result = await fetch(url, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store", signal: controller.signal });
        if (!result.ok) throw new Error();
        const state: Preview = await result.json();
        if (!controller.signal.aborted) setPreview(state);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [open, revision, url]);

  function reload() {
    setFailed(false);
    setPreview(null);
    refresh(n => n + 1);
  }

  async function save(granted: boolean) {
    if (busy || !preview) return;
    setBusy(true);
    setFailed(false);
    try {
      const { data: { session } } = await getSupabaseClient().auth.getSession();
      if (!session) throw new Error();
      const result = await fetch(url, {
        method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ consent_granted: granted, language: preview.language, revision: preview.revision, consentRevision: preview.consentRevision }),
      });
      if (!result.ok) throw new Error();
      reload();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }

  return (
    <details className="text-sm" onToggle={e => { setOpen(e.currentTarget.open); if (e.currentTarget.open) reload(); }}>
      <summary className="cursor-pointer font-medium">{t.label}</summary>
      {open && <div className="space-y-2 py-2" aria-live="polite">
        {failed ? <p>{t.failed} <button type="button" className="underline" onClick={reload}>{t.retry}</button></p> : !preview && <p>{t.loading}</p>}
        {preview && <>
          {preview.shared ? <p>{preview.confirmed === false ? t.waiting : t.shared}</p> : preview.consentGranted && <p>{t.legacy}</p>}
          {preview.language && <p>{learningLanguages[preview.language].name[locale]}</p>}
          {preview.modules.length > 0 ? <ul className="list-inside list-disc">{preview.modules.map(title => <li key={title}>{title}</li>)}</ul> : <p>{t.empty}</p>}
          {!preview.shared && preview.modules.length > 0 && <button type="button" className="ds-btn-primary" disabled={busy} onClick={() => void save(true)}>{t.share}</button>}
          {preview.consentGranted && <button type="button" className="underline" disabled={busy} onClick={() => void save(false)}>{t.revoke}</button>}
        </>}
      </div>}
    </details>
  );
}
