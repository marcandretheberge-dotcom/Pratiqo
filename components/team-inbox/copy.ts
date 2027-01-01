import type { Locale } from "@/lib/i18n/types";
import { InboxError } from "./client";

export function teamCopy(locale: Locale) {
  const t = (fr: string, en: string, es: string) => ({ fr, en, es })[locale];
  return {
    locale, t,
    team: t("Équipe Pratiqo", "Pratiqo team", "Equipo Pratiqo"),
    title: t("Messages de Pratiqo", "Messages from Pratiqo", "Mensajes de Pratiqo"),
    back: t("Retour", "Back", "Volver"),
    list: t("Tous les messages", "All messages", "Todos los mensajes"),
    retry: t("Réessayer", "Try again", "Reintentar"),
    refresh: t("Actualiser", "Refresh", "Actualizar"),
    send: t("Envoyer", "Send", "Enviar"),
    sending: t("Envoi…", "Sending…", "Enviando…"),
    loading: t("Chargement…", "Loading…", "Cargando…"),
    notice: t("Annonce", "Announcement", "Anuncio"),
    direct: t("Privé", "Private", "Privado"),
    you: t("Toi", "You", "Tú"),
    unread: t("Non lu", "Unread", "Sin leer"),
    older: t("Messages précédents", "Earlier messages", "Mensajes anteriores"),
    cancel: t("Annuler", "Cancel", "Cancelar"),
    login: t("Se connecter", "Sign in", "Iniciar sesión"),
    lesson: t("Réservation", "Booking", "Reserva"),
    placeholder: t("Ta réponse…", "Write a reply…", "Escribe una respuesta…"),
    sent: t("Message envoyé", "Message sent", "Mensaje enviado"),
    error(e: unknown) {
      const code = e instanceof InboxError ? e.message : "";
      if (code === "audience_changed") return t("Le nombre de destinataires a changé. Vérifie le nouvel aperçu.", "The audience changed. Review the new preview.", "Cambió el número de destinatarios. Revisa la nueva vista previa.");
      if (code === "not_found" || code === "forbidden") return t("Ce destinataire ou ce message n’est plus accessible.", "This recipient or message is unavailable.", "El destinatario o el mensaje ya no está disponible.");
      if (code === "unauthenticated") return t("Reconnecte-toi pour continuer.", "Sign in again to continue.", "Vuelve a iniciar sesión para continuar.");
      if (code === "limited") return t("Trop de tentatives. Réessaie dans une minute.", "Please try again in a minute.", "Vuelve a intentarlo en un minuto.");
      if (code === "invalid") return t("Vérifie le destinataire et le texte.", "Check the recipient and text.", "Comprueba el destinatario y el texto.");
      if (code === "conflict") return t("Actualise la boîte avant de réessayer.", "Refresh your inbox before trying again.", "Actualiza tu buzón antes de reintentar.");
      return t("Impossible de confirmer cette action. Vérifie ta connexion et réessaie.", "We couldn’t confirm this action. Check your connection and try again.", "No pudimos confirmar la acción. Comprueba tu conexión y vuelve a intentarlo.");
    },
  };
}
export type Copy = ReturnType<typeof teamCopy>;
