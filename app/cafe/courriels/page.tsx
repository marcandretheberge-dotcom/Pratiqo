import type { Metadata } from "next";
import { CommunityFrame } from "@/components/cafe/community/CafeCommunityChrome";
import { cafeText, communityLocale } from "@/components/cafe/community/copy";
import styles from "@/components/cafe/community/community.module.css";
import { communityUuid } from "@/lib/cafe/communityValidation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Courriels du Café des langues",
  robots: { index: false, follow: false },
  // The address of this page contains the personal link of the email.
  referrer: "no-referrer",
};

type Query = Record<string, string | string[] | undefined>;

/** Reached from the email, without signing in. Only the button changes something, never the visit. */
export default async function CafeEmailsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const one = (key: string) => typeof query[key] === "string" ? query[key] : "";
  const locale = communityLocale(one("l"));
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const token = communityUuid(one("t"));
  const state = one("etat");
  const done = state === "fait";
  return <CommunityFrame locale={locale} people>
    <section className={`${styles.panel} ${styles.narrow} ${styles.stack}`} aria-labelledby="cafe-emails-title">
      <h1 id="cafe-emails-title" className={styles.heading}>{done
        ? t("C’est fait", "Done", "Listo")
        : t("Courriels du Café", "Café emails", "Correos del Café")}</h1>
      {done ? <p role="status">{t("Tu ne recevras plus de courriel quand un message t’attend. Tu peux les réactiver dans « Mon profil », au Café.", "You will no longer get an email when a message is waiting. You can turn them back on in “My profile”, at the Café.", "Ya no recibirás un correo cuando te espere un mensaje. Puedes volver a activarlos en «Mi perfil», en el Café.")}</p>
        : token ? <>
          {state === "erreur" && <p className={styles.error} role="alert">{t("Ça n’a pas fonctionné. Réessaie dans un instant.", "That did not work. Try again in a moment.", "No funcionó. Inténtalo de nuevo en un momento.")}</p>}
          <p>{t("Tu ne veux plus recevoir de courriel quand un message t’attend au Café ? Tes conversations restent intactes.", "Do you want to stop getting an email when a message is waiting at the Café? Your conversations stay as they are.", "¿Ya no quieres recibir un correo cuando te espere un mensaje en el Café? Tus conversaciones no cambian.")}</p>
          <form method="post" action={`/api/cafe/emails/unsubscribe?${new URLSearchParams({ t: token, l: locale, page: "1" })}`}>
            <button className={styles.primary} type="submit">{t("Ne plus recevoir ces courriels", "Stop these emails", "No recibir más estos correos")}</button>
          </form>
        </> : <p>{t("Ce lien n’est pas complet. Tu peux aussi désactiver ces courriels dans « Mon profil », au Café.", "This link is incomplete. You can also turn these emails off in “My profile”, at the Café.", "Este enlace está incompleto. También puedes desactivar estos correos en «Mi perfil», en el Café.")}</p>}
      <p className={styles.row}>
        {/* Full-document entry: the Café starts with a fresh private view. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={styles.button} href="/cafe">{t("Aller au Café", "Go to the Café", "Ir al Café")}</a>
      </p>
    </section>
  </CommunityFrame>;
}
