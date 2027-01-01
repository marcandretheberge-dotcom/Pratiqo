"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { isPratiqoNativeApp } from "@/lib/mobile/nativeBridge";
import { alertOwner, alertRequest, detachAlerts, markAlertOwner, ownerKey } from "@/lib/inboxAlertDevice";
import type { Locale } from "@/lib/i18n/types";
import styles from "./inboxAlerts.module.css";

type Props = { actor: string; language: Locale };
type Device = {
  registration: ServiceWorkerRegistration;
  subscription: PushSubscription | null;
  key: string | null;
};
type State = Device | "install" | "blocked" | "retry" | null;

async function tokenFor(actor: string) {
  const { data: { session } } = await getSupabaseClient().auth.getSession();
  if (!session?.access_token || actor !== session.user.id || session.user.is_anonymous) {
    throw new Error("session_changed");
  }
  return session.access_token;
}

function needsHomeScreen() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return apple && !(navigator as Navigator & { standalone?: boolean }).standalone &&
    !window.matchMedia?.("(display-mode: standalone)").matches;
}

async function inspectDevice(actor: string): Promise<State> {
  if (isPratiqoNativeApp() || !window.isSecureContext || !navigator.serviceWorker) return null;
  const install = needsHomeScreen();
  if (!install && (!window.PushManager || !window.Notification)) return null;
  const token = await tokenFor(actor);
  // A paused deployment must still let existing subscribers turn off this device.
  const initialOwner = alertOwner();
  const config = await alertRequest(token).catch(() => null);
  const key = config?.enabled && config.publicKey || null;
  if (install) return key ? "install" : null;
  if (!key && !initialOwner) return null;
  const registration = await navigator.serviceWorker.ready;
  if (!registration.pushManager) return null;
  let subscription = await registration.pushManager.getSubscription();
  if (initialOwner !== alertOwner()) return null;
  if (subscription && initialOwner !== actor) {
    await tokenFor(actor);
    if (initialOwner !== alertOwner()) return null;
    await detachAlerts(registration, subscription);
    subscription = null;
  }
  if (subscription && key) {
    const previousKey = subscription.options?.applicationServerKey;
    const rotated = previousKey && !sameKey(previousKey, publicKeyBytes(key));
    const status = rotated ? { subscribed: false }
      : await alertRequest(token, { action: "status", endpoint: subscription.endpoint }).catch(() => null);
    if (status?.subscribed === false && alertOwner() === actor) {
      // An expired server record must never silently recreate consent.
      await detachAlerts(registration, subscription, { id: actor, token });
      subscription = null;
    }
  }
  if (!subscription && !key) return null;
  if (!subscription && Notification.permission === "denied") return "blocked";
  return { registration, subscription, key };
}

function sameKey(previous: ArrayBuffer, key: Uint8Array) {
  const bytes = new Uint8Array(previous);
  return bytes.length === key.length && bytes.every((byte, i) => byte === key[i]);
}

function publicKeyBytes(key: string) {
  const encoded = key.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")), c => c.charCodeAt(0));
}

export default function InboxAlerts(props: Props) {
  return <DeviceControl key={props.actor} {...props} />;
}

function DeviceControl({ actor, language }: Props) {
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const operation = useRef(false);
  const round = useRef(0);
  const t = (fr: string, en: string, es: string) => ({ fr, en, es })[language];

  useEffect(() => {
    let active = true;
    const inspect = () => {
      if (operation.current || document.hidden) return;
      const current = ++round.current;
      void inspectDevice(actor).then(next => {
        if (active && round.current === current) setState(next);
      }).catch(() => {
        if (active && round.current === current && alertOwner()) setState("retry");
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ownerKey || event.key === null) inspect();
    };
    inspect();
    document.addEventListener("visibilitychange", inspect);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", inspect);
      window.removeEventListener("storage", onStorage);
    };
  }, [actor]);

  async function toggle() {
    if (!state || operation.current) return;
    operation.current = true;
    round.current++;
    setBusy(true);
    setFailed(false);
    try {
      if (typeof state === "string") {
        setState(await inspectDevice(actor));
        return;
      }
      const { registration, subscription, key } = state;
      if (subscription) {
        const token = await tokenFor(actor).catch(() => undefined);
        if (alertOwner() !== actor) throw new Error("session_changed");
        await detachAlerts(registration, subscription, token ? { id: actor, token } : undefined);
        setState(key ? { registration, subscription: null, key } : null);
      } else if (key) {
        // Ask in the click handler before awaiting network or session work on iOS.
        const permission = Notification.permission === "default"
          ? await Notification.requestPermission() : Notification.permission;
        if (permission !== "granted") {
          if (permission === "denied") setState("blocked");
          return;
        }
        await tokenFor(actor);
        const old = await registration.pushManager.getSubscription();
        if (old && alertOwner() !== actor) await detachAlerts(registration, old);
        const next = await registration.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: publicKeyBytes(key),
        });
        try {
          const token = await tokenFor(actor);
          const result = await alertRequest(token, { action: "subscribe", endpoint: next.endpoint });
          if (!result.subscribed) throw new Error("not_subscribed");
          await tokenFor(actor);
          // Other tabs inspect on storage changes. Only announce ownership
          // once the server record exists, or they may revoke it as stale.
          markAlertOwner(actor);
          setState({ registration, subscription: next, key });
        } catch (error) {
          await detachAlerts(registration, next);
          throw error;
        }
      }
    } catch {
      setFailed(true);
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  if (!state) return null;
  const on = typeof state === "object" && Boolean(state.subscription);
  const help = state === "install"
    ? t("Pour les alertes, touche Partager dans Safari, puis « Sur l’écran d’accueil ». Ouvre Pratiqo depuis son icône.",
      "For alerts, tap Share in Safari, then Add to Home Screen. Open Pratiqo from its icon.",
      "Para recibir avisos, toca Compartir en Safari y Añadir a pantalla de inicio. Abre Pratiqo desde su icono.")
    : state === "blocked" ? t("Autorise les notifications de Pratiqo dans tes réglages pour recevoir des alertes.",
      "Allow Pratiqo notifications in your settings to get alerts.",
      "Permite las notificaciones de Pratiqo en los ajustes para recibir avisos.") : null;
  return <div className={styles.box}>
    {on ? <BellRing aria-hidden size={18}/> : <Bell aria-hidden size={18}/>}
    <span className={styles.text} role="status">
      {help || (state === "retry" ? t("État des alertes indisponible.", "Alert status unavailable.", "Estado de avisos no disponible.")
        : on ? t("Alertes de messages privés sur cet appareil", "Private message alerts on this device", "Avisos de mensajes privados en este dispositivo")
          : t("Une alerte discrète pour les messages privés, sans afficher le texte.", "Get private message alerts without showing message text.", "Recibe avisos de mensajes privados sin mostrar el texto."))}
      {failed && <span role="alert">{t("Modification impossible. Réessaie.", "Couldn’t update alerts. Try again.", "No se pudo cambiar. Inténtalo de nuevo.")}</span>}
    </span>
    {!help && <button type="button" disabled={busy} onClick={toggle}>
      {busy ? "…" : state === "retry" ? t("Réessayer", "Try again", "Reintentar")
        : on ? t("Désactiver", "Turn off alerts", "Desactivar avisos") : t("Activer les alertes", "Turn on alerts", "Activar avisos")}
    </button>}
  </div>;
}
