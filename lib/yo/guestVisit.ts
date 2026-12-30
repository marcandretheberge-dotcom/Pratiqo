/**
 * What someone learning without an account is told, and when. Said once per visit each:
 * a notice before the first lesson, then Yoppo's offer to sign up after the first finished mission.
 * « Terminer ma visite » is always there, for shared devices.
 *
 * Used by the pages (components/yo/GuestVisit.tsx) and by the standalone voyages (./learningOwner.page.ts).
 */
/** A mission was just finished. Any lesson may say so; only a visit without an account listens. */
export const MISSION_DONE = "yo-mission-done";
export const missionDone = () => { window.dispatchEvent(new Event(MISSION_DONE)); };

/** Calls `show` once nothing else is open: a film, a game or a question always comes first. Returns how to stop. */
export function whenCalm(show: () => void): () => void {
  const clock = setInterval(() => {
    if (document.hidden || document.querySelector('.yo-film, dialog[open], [role="dialog"], [role="alertdialog"]')) return;
    clearInterval(clock); show();
  }, 700);
  return () => clearInterval(clock);
}

export const GUEST_WORDS = {
  fr: {
    notice: ["En mode invité, tu repars à zéro à ta prochaine visite. ", "Connecte-toi", " pour conserver ta progression."], gotIt: "Compris",
    offer: ["Première mission réussie!", "Connecte-toi ou crée un compte gratuit pour garder ta progression et la retrouver sur cet appareil à ta prochaine visite.", "Garder ma progression", "Plus tard"],
    signIn: "Me connecter à YoPratiqo", end: "Terminer ma visite", back: { notebook: "Retour au carnet", course: "Retour au parcours", close: "Fermer" },
    ask: ["Terminer ta visite?", "Tes leçons se fermeront pour tout le monde, et la prochaine personne partira de zéro. Pour les garder, connecte-toi avant de terminer.", "Terminer ma visite", "Continuer d’apprendre"],
    ended: ["Visite terminée", "Tes leçons ne s’affichent plus. Une copie peut rester dans ce navigateur : pour l’effacer, supprime les données du site dans ses réglages.", "Commencer une nouvelle visite"],
  },
  en: {
    notice: ["In guest mode, you start from zero on your next visit. ", "Sign in", " to keep your progress."], gotIt: "Got it",
    offer: ["First mission complete!", "Sign in or create a free account to keep your progress and find it again on this device on your next visit.", "Keep my progress", "Later"],
    signIn: "Sign in to YoPratiqo", end: "End my visit", back: { notebook: "Back to the notebook", course: "Back to the course", close: "Close" },
    ask: ["End your visit?", "Your lessons will close for everyone, and the next person will start from zero. To keep them, sign in before you end.", "End my visit", "Keep learning"],
    ended: ["Visit ended", "Your lessons are no longer shown. A copy may stay in this browser: to erase it, delete the site’s data in its settings.", "Start a new visit"],
  },
  es: {
    notice: ["En modo invitado, empiezas de cero en tu próxima visita. ", "Inicia sesión", " para conservar tu progreso."], gotIt: "Entendido",
    offer: ["¡Primera misión cumplida!", "Inicia sesión o crea una cuenta gratis para conservar tu progreso y encontrarlo en este dispositivo en tu próxima visita.", "Conservar mi progreso", "Más tarde"],
    signIn: "Entrar a YoPratiqo", end: "Terminar mi visita", back: { notebook: "Volver al cuaderno", course: "Volver al curso", close: "Cerrar" },
    ask: ["¿Terminar tu visita?", "Tus lecciones se cerrarán para todos y la próxima persona empezará de cero. Para conservarlas, inicia sesión antes de terminar.", "Terminar mi visita", "Seguir aprendiendo"],
    ended: ["Visita terminada", "Tus lecciones ya no se muestran. Puede quedar una copia en este navegador: para borrarla, elimina los datos del sitio en sus ajustes.", "Empezar una nueva visita"],
  },
} as const;
