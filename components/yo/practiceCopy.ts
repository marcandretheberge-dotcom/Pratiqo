import type { YoLocale } from "@/lib/yo/types";

type Copy = {
  title: (teacher: string) => string; intro: string; privacy: (teacher: string) => string; when: (teacher: string) => string;
  share: string; without: string; change: string; choose: string;
  willSee: (teacher: string) => string; withBooking: (teacher: string) => string; nothing: string;
  shared: (teacher: string) => string; waiting: (teacher: string) => string; withdraw: string;
  notSent: (teacher: string) => string; unchanged: (teacher: string) => string; stillShared: (teacher: string) => string; withdrawn: string; retry: string; unknown: string; loading: string; legacy: string; empty: string; cancel: string;
};

/** « avec Lucía E. »: a short name already ends the sentence. */
const end = (teacher: string) => teacher.endsWith(".") ? teacher : teacher + ".";

/** The same words before booking, on the confirmation page and in the learner's bookings. */
export const PRACTICE_COPY: Record<YoLocale, Copy> = {
  fr: {
    title: teacher => `Ce que je veux pratiquer avec ${teacher}`,
    intro: "Coche ce qui t’aiderait. C’est facultatif.",
    privacy: teacher => `Pour ce cours, ${teacher} verra seulement ce que tu coches. Tes réponses et tes résultats restent privés. Tu peux retirer le partage dans ta réservation.`,
    when: teacher => `Une fois la réservation confirmée, ${teacher} recevra aussi une idée d’activité liée à tes choix.`,
    share: "Partager pour ce cours", without: "Continuer sans partager", change: "Modifier mes choix", choose: "Choisir quoi partager",
    willSee: teacher => `Ce que ${teacher} verra`,
    withBooking: teacher => `Ton choix part avec ta réservation. Il sera visible pour ${teacher} une fois la réservation confirmée.`,
    nothing: "Rien ne sera partagé pour ce cours.",
    shared: teacher => `Partagé avec ${teacher} pour ce cours.`,
    waiting: teacher => `Ton choix est enregistré. Il sera visible pour ${teacher} une fois la réservation confirmée.`,
    withdraw: "Retirer le partage",
    notSent: teacher => `Ton choix n’a pas été partagé avec ${end(teacher)} Ta réservation n’est pas touchée.`,
    unchanged: teacher => `Ton changement n’a pas été enregistré. Voici ce qui est encore partagé avec ${end(teacher)}`,
    stillShared: teacher => `Le retrait n’a pas fonctionné. Ton choix est encore partagé avec ${end(teacher)}`,
    withdrawn: "Partage retiré. Rien n’est partagé pour ce cours.",
    retry: "Réessayer", unknown: "Impossible de vérifier le partage pour le moment. Ta réservation n’est pas touchée.", loading: "Chargement…",
    legacy: "Ton ancien partage est masqué. Choisis de nouveau ce que tu veux partager.",
    empty: "Aucune leçon terminée dans la langue de ce cours pour le moment.", cancel: "Annuler",
  },
  en: {
    title: teacher => `What I want to practise with ${teacher}`,
    intro: "Tick what would help you. This is optional.",
    privacy: teacher => `For this lesson, ${teacher} will only see what you tick. Your answers and results stay private. You can stop sharing from your booking.`,
    when: teacher => `Once the booking is confirmed, ${teacher} will also get an activity idea based on your choices.`,
    share: "Share for this lesson", without: "Continue without sharing", change: "Change my choices", choose: "Choose what to share",
    willSee: teacher => `What ${teacher} will see`,
    withBooking: teacher => `Your choice goes with your booking. It becomes visible to ${teacher} once the booking is confirmed.`,
    nothing: "Nothing will be shared for this lesson.",
    shared: teacher => `Shared with ${teacher} for this lesson.`,
    waiting: teacher => `Your choice is saved. It becomes visible to ${teacher} once the booking is confirmed.`,
    withdraw: "Stop sharing",
    notSent: teacher => `Your choice was not shared with ${end(teacher)} Your booking is not affected.`,
    unchanged: teacher => `Your change was not saved. This is still shared with ${end(teacher)}`,
    stillShared: teacher => `We could not stop the sharing. Your choice is still shared with ${end(teacher)}`,
    withdrawn: "Sharing stopped. Nothing is shared for this lesson.",
    retry: "Try again", unknown: "We can’t check the sharing right now. Your booking is not affected.", loading: "Loading…",
    legacy: "What you shared before is hidden. Choose again what you want to share.",
    empty: "No finished lessons in the language of this lesson yet.", cancel: "Cancel",
  },
  es: {
    title: teacher => `Lo que quiero practicar con ${teacher}`,
    intro: "Marca lo que te ayudaría. Es opcional.",
    privacy: teacher => `Para esta clase, ${teacher} solo verá lo que marques. Tus respuestas y tus resultados siguen siendo privados. Puedes dejar de compartir desde tu reserva.`,
    when: teacher => `Cuando la reserva esté confirmada, ${teacher} también recibirá una idea de actividad según lo que elijas.`,
    share: "Compartir para esta clase", without: "Continuar sin compartir", change: "Cambiar mi elección", choose: "Elegir qué compartir",
    willSee: teacher => `Lo que verá ${teacher}`,
    withBooking: teacher => `Tu elección se envía con la reserva. Será visible para ${teacher} cuando la reserva esté confirmada.`,
    nothing: "No se compartirá nada para esta clase.",
    shared: teacher => `Compartido con ${teacher} para esta clase.`,
    waiting: teacher => `Tu elección está guardada. Será visible para ${teacher} cuando la reserva esté confirmada.`,
    withdraw: "Dejar de compartir",
    notSent: teacher => `Tu elección no se compartió con ${end(teacher)} Tu reserva no se ve afectada.`,
    unchanged: teacher => `Tu cambio no se guardó. Esto sigue compartido con ${end(teacher)}`,
    stillShared: teacher => `No se pudo dejar de compartir. Tu elección sigue compartida con ${end(teacher)}`,
    withdrawn: "Ya no compartes nada para esta clase.",
    retry: "Reintentar", unknown: "No podemos comprobar lo compartido por ahora. Tu reserva no se ve afectada.", loading: "Cargando…",
    legacy: "Lo que compartiste antes está oculto. Elige de nuevo lo que quieres compartir.",
    empty: "Aún no hay lecciones terminadas en el idioma de esta clase.", cancel: "Cancelar",
  },
};

const ANYONE: Record<YoLocale, string> = { fr: "ton professeur", en: "your teacher", es: "tu profesor" };
export const practiceTeacher = (name: string | null | undefined, locale: YoLocale) => name?.trim() || ANYONE[locale];
