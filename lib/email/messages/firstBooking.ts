import type { EmailLocale } from "@/lib/email/locale";

/**
 * Sent once, after a student's first paid booking. Every promise here must match the
 * cancellation policy (app/(app)/legal/annulation) and the first-lesson guarantee
 * (lib/guarantee/firstLesson.ts). The credit amounts are not written here: the template
 * reads them from the code that awards them.
 */
export type FirstBookingEmailCopy = {
  subject: string;
  heroTitle: string;
  heroSubtitle: (teacherName: string | null) => string;
  greeting: (name: string | null) => string;
  intro: string;
  guaranteeTitle: string;
  guaranteeBefore: string;
  paymentsPage: string;
  guaranteeAfter: string;
  cancelTitle: string;
  cancelBody: string;
  creditsTitle: string;
  creditsBody: string;
  creditRow: (lessons: number) => string;
  keepTitle: string;
  keepBody: string;
  terms: string;
  closing: string;
  signature: string;
  cta: string;
  why: string;
  unsubscribe: string;
};

const ENGLISH_ORDINAL = new Intl.PluralRules("en", { type: "ordinal" });
const ENGLISH_SUFFIX: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };

const FIRST_BOOKING_COPY: Record<EmailLocale, FirstBookingEmailCopy> = {
  fr: {
    subject: "Ton premier cours est réservé : voici tes avantages",
    heroTitle: "Voici tes avantages",
    heroSubtitle: (teacherName) =>
      teacherName ? `Ton premier cours avec ${teacherName} est réservé.` : "Ton premier cours est réservé.",
    greeting: (name) => (name ? `Bonjour ${name},` : "Bonjour,"),
    intro: "En passant par Pratiqo, tu as trois avantages :",
    guaranteeTitle: "Ton premier cours est couvert par notre garantie satisfaction.",
    guaranteeBefore:
      "S'il ne répond pas à tes attentes, fais une demande dans les 24 heures suivant la fin du cours, depuis ",
    paymentsPage: "Mes paiements et reçus",
    guaranteeAfter: ". Notre équipe étudie chaque demande.",
    cancelTitle: "Tu peux annuler l'esprit tranquille.",
    cancelBody:
      "Plus de 24 heures avant le cours, tu obtiens un remboursement complet ou un crédit complet. C'est la même chose si ton prof annule.",
    creditsTitle: "Tes cours te rapportent des crédits.",
    creditsBody:
      "Ton compagnon évolue au fil de tes cours, et chaque étape te donne un crédit pour tes prochaines réservations :",
    creditRow: (lessons) => `${lessons}${lessons === 1 ? "er" : "e"} cours terminé`,
    keepTitle: "Pour garder ces avantages,",
    keepBody:
      "réserve et paie tous tes cours sur Pratiqo. Un cours payé ailleurs n'est pas couvert et ne compte pas pour tes crédits.",
    terms: "Conditions complètes :",
    closing: "Bon premier cours!",
    signature: "L'équipe de Cours Pratiqo inc.",
    cta: "Voir mes crédits",
    why: "Tu reçois ce courriel parce que tu viens de faire ta première réservation sur Pratiqo.",
    unsubscribe: "Ne plus recevoir de courriels promotionnels",
  },
  en: {
    subject: "Your first lesson is booked: here's what you get",
    heroTitle: "Here's what you get",
    heroSubtitle: (teacherName) =>
      teacherName ? `Your first lesson with ${teacherName} is booked.` : "Your first lesson is booked.",
    greeting: (name) => (name ? `Hello ${name},` : "Hello,"),
    intro: "Booking through Pratiqo gives you three advantages:",
    guaranteeTitle: "Your first lesson is covered by our satisfaction guarantee.",
    guaranteeBefore:
      "If it doesn't meet your expectations, file a request within 24 hours of the end of the lesson, from ",
    paymentsPage: "My payments and receipts",
    guaranteeAfter: ". Our team reviews every request.",
    cancelTitle: "You can cancel with peace of mind.",
    cancelBody:
      "More than 24 hours before the lesson, you get a full refund or a full credit. The same applies if your teacher cancels.",
    creditsTitle: "Your lessons earn you credits.",
    creditsBody:
      "Your companion evolves as you take lessons, and each stage gives you a credit towards future bookings:",
    creditRow: (lessons) => `${lessons}${ENGLISH_SUFFIX[ENGLISH_ORDINAL.select(lessons)] ?? "th"} lesson completed`,
    keepTitle: "To keep these advantages,",
    keepBody:
      "book and pay for all your lessons on Pratiqo. A lesson paid for elsewhere isn't covered and doesn't count towards your credits.",
    terms: "Full terms (in French):",
    closing: "Enjoy your first lesson!",
    signature: "The Cours Pratiqo inc. team",
    cta: "See my credits",
    why: "You are receiving this email because you just made your first booking on Pratiqo.",
    unsubscribe: "Stop receiving promotional emails",
  },
  es: {
    subject: "Tu primera clase está reservada: estas son tus ventajas",
    heroTitle: "Estas son tus ventajas",
    heroSubtitle: (teacherName) =>
      teacherName ? `Tu primera clase con ${teacherName} está reservada.` : "Tu primera clase está reservada.",
    greeting: (name) => (name ? `Hola, ${name}:` : "Hola:"),
    intro: "Al reservar en Pratiqo tenés tres ventajas:",
    guaranteeTitle: "Tu primera clase está cubierta por nuestra garantía de satisfacción.",
    guaranteeBefore:
      "Si no cumple con tus expectativas, hacé una solicitud dentro de las 24 horas posteriores al final de la clase, desde ",
    paymentsPage: "Mis pagos y recibos",
    guaranteeAfter: ". Nuestro equipo examina cada solicitud.",
    cancelTitle: "Podés cancelar con tranquilidad.",
    cancelBody:
      "Más de 24 horas antes de la clase, recibís un reembolso completo o un crédito completo. Lo mismo vale si tu profesor cancela.",
    creditsTitle: "Tus clases te dan créditos.",
    creditsBody:
      "Tu compañero evoluciona con tus clases, y cada etapa te da un crédito para tus próximas reservas:",
    creditRow: (lessons) => `${lessons}.ª clase terminada`,
    keepTitle: "Para conservar estas ventajas,",
    keepBody:
      "reservá y pagá todas tus clases en Pratiqo. Una clase pagada por fuera no está cubierta y no cuenta para tus créditos.",
    terms: "Condiciones completas (en francés):",
    closing: "¡Que disfrutes tu primera clase!",
    signature: "El equipo de Cours Pratiqo inc.",
    cta: "Ver mis créditos",
    why: "Recibís este correo porque acabás de hacer tu primera reserva en Pratiqo.",
    unsubscribe: "No recibir más correos promocionales",
  },
};

export function getFirstBookingEmailCopy(locale: EmailLocale): FirstBookingEmailCopy {
  return FIRST_BOOKING_COPY[locale];
}
