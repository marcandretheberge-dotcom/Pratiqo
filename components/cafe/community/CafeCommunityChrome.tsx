"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { yoLanguageHome } from "@/lib/yo/localize";
import { OfficialInboxLink } from "@/components/inbox/OfficialInboxLink";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CafeHeroMedia } from "@/components/cafe/CafeHeroMedia";
import { resolveCafeRoomCourseReturn } from "@/lib/cafe/roomCourseReturn";
import { CafePraktikosAnimation } from "./CafePraktikosAnimation";
import { cafeText, type CommunityLocale } from "./copy";
import styles from "./community.module.css";
import social from "./people.module.css";

export function CommunityFrame({ locale, courseReturnHref, children, compact = false, cinematic = false, people = false, fixed = false, thread = false, nav, profile }: {
  locale: CommunityLocale; courseReturnHref?: string | null; children: ReactNode; compact?: boolean; cinematic?: boolean; people?: boolean;
  /** Exactly one screen tall: lists and messages scroll inside it. */
  fixed?: boolean;
  /** A conversation is open: on a phone it takes the whole screen. */
  thread?: boolean; nav?: ReactNode; profile?: ReactNode;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const back = resolveCafeRoomCourseReturn(courseReturnHref ?? undefined);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    // An iPhone keyboard covers the page instead of shrinking it: follow the part that is really visible.
    const view = window.visualViewport, element = main.current;
    if (!fixed || !view || !element) return;
    const fit = () => { element.style.setProperty("--cafe-height", `${Math.round(view.height)}px`); if (view.offsetTop) window.scrollTo(0, 0); };
    fit();
    view.addEventListener("resize", fit);
    return () => { view.removeEventListener("resize", fit); element.style.removeProperty("--cafe-height"); };
  }, [fixed]);
  if (people && !cinematic) return <main ref={main} className={`${styles.page} ${styles.peopleTheme} ${social.app}`} lang={locale} data-cafe-screen="standard" data-fixed={fixed ? "" : undefined} data-thread={thread ? "" : undefined}>
    <header className={social.bar}>
      <div className={social.barTop}><div className={social.barStart}>{back && <a className={social.backLink} href={back}><ArrowLeft size={18} aria-hidden /><span>{t("Retour à mon parcours", "Back to my learning", "Volver a mi curso")}</span></a>}
        {/* Full-document entry resets this private view and tears down its presence lease. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={social.brand} href="/cafe">Café des langues</a></div>
      <div className={social.barEnd}><nav aria-label={t("Navigation Café", "Café navigation", "Navegación del Café")}><Link href="/" prefetch={false}>Pratiqo</Link><Link href={yoLanguageHome(locale)} prefetch={false}>YoPratiqo</Link></nav><OfficialInboxLink from="cafe" locale={locale} />{profile}</div></div>
      {nav}
    </header>
    <div className={social.body}>{children}</div>
  </main>;
  return <main className={`${styles.page} ${cinematic ? styles.cinematic : ""} ${people && !cinematic ? styles.peopleTheme : ""}`} lang={locale} data-cafe-screen={cinematic ? "cinematic" : "standard"}>
    <header className={`${styles.topbar} ${cinematic ? styles.topbarCinematic : ""}`}><div className={styles.topbarInner}>
      {/* Full-document entry resets this private room view and tears down its presence lease. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className={styles.brand} href="/cafe">Café des langues <small>{t("par Pratiqo", "by Pratiqo", "por Pratiqo")}</small></a>
      <nav className={styles.topLinks} aria-label={t("Navigation Café", "Café navigation", "Navegación del Café")}>
        <OfficialInboxLink from="cafe" locale={locale} />
        {back && <a href={back}>{t("Retour à mon parcours", "Back to my learning", "Volver a mi curso")}</a>}
        <Link href="/" prefetch={false}>Pratiqo</Link><Link href={yoLanguageHome(locale)} prefetch={false}>YoPratiqo</Link>
      </nav>
    </div></header>
    <div className={`${styles.wrap} ${compact ? styles.activeWrap : ""} ${cinematic ? styles.wrapCinematic : ""}`}>{children}</div>
  </main>;
}

/** Screen 1 — video with its own invitations, Praktikos below, title, Entrer CTA. */
export function CafeEntranceScreen({ locale, heroVideoSrc = null, onEnter, enterHref, enterLabel }: {
  locale: CommunityLocale; heroVideoSrc?: string | null; onEnter?: () => void; enterHref?: string; enterLabel?: string;
}) {
  const t = (fr: string, en: string, es: string) => cafeText(locale, fr, en, es);
  const label = enterLabel ?? t("Entrer", "Enter", "Entrar");
  return <section className={styles.screen} data-cafe-step="entrance" aria-labelledby="cafe-entrance-title">
    {/* No overlay: CafeHeroMedia keeps its original in-film invitation captions. */}
    <CafeHeroMedia locale={locale} videoSrc={heroVideoSrc} className={styles.entranceFilm} />
    <CafePraktikosAnimation locale={locale} />
    <h1 id="cafe-entrance-title" className={styles.entranceTitle}>Café des langues</h1>
    {enterHref ? <a className={styles.primary} href={enterHref}>{label}</a> : <button className={styles.primary} type="button" disabled={!onEnter} onClick={onEnter}>{label}</button>}
  </section>;
}
