// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
/**
 * YoPratiqo hub.
 *
 * Public, self-contained product entry point for the YoPratiqo learning
 * pillar inside Cours Pratiqo Inc. The nav links here instead of
 * deep-linking to a single discipline so YoPratiqo can grow into a
 * serious product surface.
 *
 * Information architecture (canonical):
 *   YoPratiqo
 *     → Langues          (live)
 *     → Musique          (planned, placeholder only)
 *     → Soutien scolaire (planned, placeholder only)
 *
 * Francisation is NOT a fourth top-level discipline. It lives as a
 * sub-program under Langues → Français québécois / Francisation, and is
 * surfaced on this page as a small "Programme en vedette" shortcut
 * (subordinate to the three families above) so newcomers landing on the
 * YoPratiqo home can jump straight to the existing Quebec French
 * landing page.
 */

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpenCheck,
  Brain,
  CheckCircle2,
  Compass,
  Globe2,
  Headphones,
  Layers,
  Lock,
} from "lucide-react";
import { YoAppHeroCard } from "@/components/yo/YoAppHeroCard";
import { YoAppLandingShell } from "@/components/yo/YoAppLandingShell";
import { YoAppValueStrip } from "@/components/yo/YoAppValueStrip";
import { YoPratiqoLogo } from "@/components/yo/YoPratiqoLogo";
import { YoLanguageQuickStart } from "@/components/yo/YoLanguageQuickStart";
import { YoLanguageSelector } from "@/components/yo/YoLanguageSelector";
import { RankingNavLink } from "@/components/yo/rankings/RankingNavLink";
import { TodayNavLink } from "@/components/yo/daily/TodayNavLink";
import { YoPublicCompanionOnboardingCard } from "@/components/yo/YoPublicCompanionOnboardingCard";
import { buildYoCatalogItemList, buildYoPratiqoMetadata, resolveYoPratiqoInterfaceLocale } from "@/lib/yo/yopratiqoSeo";
import { serializeJsonLd } from "@/lib/seo/jsonLd";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { YoDocumentLanguage } from "@/components/yo/YoDocumentLanguage";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { htmlLangFor, pickYoCopy, t } from "@/lib/yo/localize";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  return buildYoPratiqoMetadata("hub", params.lang);
}

interface PageProps {
  searchParams: Promise<{ lang?: string | string[] }>;
}

const HUB_COPY = {
  badge: {
    fr: "Nouveau pilier Pratiqo",
    en: "New Pratiqo pillar",
    pt: "Novo pilar da Pratiqo",
  },
  navCta: {
    fr: "Voir le parcours",
    en: "View the course",
    pt: "Ver o curso",
  },
  languageToggle: {
    fr: "View in English",
    en: "Voir en français",
    pt: "Ver em francês",
  },
  title: {
    fr: "YoPratiqo te permet d’apprendre à ton rythme.",
    en: "YoPratiqo lets you learn at your own pace.",
    pt: "Com o YoPratiqo, você aprende no seu ritmo.",
  },
  subtitle: {
    fr: "Choisis une langue et pratique à ton rythme avec Yoppo.",
    en: "Choose a language and practise at your own pace with Yoppo.",
    pt: "Escolha um idioma e pratique no seu ritmo com o Yoppo.",
  },
  heroPrimary: {
    fr: "Choisir une langue",
    en: "Choose a language",
    pt: "Escolher um idioma",
  },
  heroSecondary: {
    fr: "Explorer le produit",
    en: "Explore the product",
    pt: "Conhecer o produto",
  },
  navCtaLangues: {
    fr: "Voir les langues",
    en: "Browse languages",
    pt: "Ver os idiomas",
  },
  featuredCta: {
    fr: "Essayer l’introduction gratuite",
    en: "Try the free introduction",
    pt: "Experimentar a introdução gratuita",
  },
  featuredEyebrow: {
    fr: "Espagnol en voyage",
    en: "Spanish for travel",
    pt: "Espanhol para viajar",
  },
  featuredTitle: {
    fr: "En République dominicaine · pour débutants (A1)",
    en: "In the Dominican Republic · for beginners (A1)",
    pt: "Na República Dominicana · para iniciantes (A1)",
  },
  featuredBody: {
    fr: "Écoute ou lis trois phrases de voyage. Trouve la sortie de l’aéroport, suis une indication dans la rue et demande à ton interlocuteur de répéter.",
    en: "Listen to or read three travel phrases. Find the airport exit, follow a street direction and ask someone to repeat what they said.",
    pt: "Ouça ou leia três frases de viagem. Encontre a saída do aeroporto, siga uma indicação na rua e peça para a pessoa repetir o que disse.",
  },
  priceLabel: {
    fr: "Paiement unique",
    en: "One-time payment",
    pt: "Pagamento único",
  },
  productTitle: {
    fr: "Une langue à pratiquer dans des situations du quotidien",
    en: "Language practice for everyday situations",
    pt: "Prática de idiomas para situações do dia a dia",
  },
  productBody: {
    fr: "Choisis une langue, écoute un dialogue et essaie de répondre. Tu peux reprendre une leçon pour retravailler les phrases qui te manquent.",
    en: "Choose a language, listen to a dialogue and try answering. Come back to a lesson to practise the phrases you still need.",
    pt: "Escolha um idioma, ouça um diálogo e tente responder. Volte a uma lição para praticar as frases que ainda faltam.",
  },
  sectionsTitle: {
    fr: "Ce que YoPratiqo apporte",
    en: "What YoPratiqo brings",
    pt: "O que o YoPratiqo oferece",
  },
  finalTitle: {
    fr: "Quelle langue veux-tu pratiquer ?",
    en: "Which language would you like to practise?",
    pt: "Qual idioma você quer praticar?",
  },
  finalBody: {
    fr: "Explore les introductions et les parcours de langues disponibles. Musique et Soutien scolaire restent en préparation.",
    en: "Explore the available language introductions and courses. Music and Academic support are still in preparation.",
    pt: "Explore as introduções e os cursos de idiomas disponíveis. Música e Reforço escolar ainda estão em preparação.",
  },
  finalCta: {
    fr: "Découvrir les langues",
    en: "Discover the languages",
    pt: "Descobrir os idiomas",
  },
  // ── Featured-program shortcut (Francisation) ─────────────────────────
  // Francisation is intentionally NOT a fourth top-level discipline. It
  // lives under Langues → Français québécois / Francisation. This pill
  // surfaces it as a smaller, subordinate shortcut so newcomers can
  // jump straight to the existing landing page without us inventing a
  // competing IA branch.
  featuredProgramEyebrow: {
    fr: "Programme en vedette",
    en: "Featured program",
    pt: "Programa em destaque",
  },
  featuredProgramTitle: {
    fr: "Français québécois / Francisation",
    en: "Quebec French / Francization",
    pt: "Francês do Quebec / Francização",
  },
  featuredProgramBody: {
    fr: "Commence par l’introduction gratuite ou pratique le français du quotidien et du travail au Québec. Ce parcours autonome ne délivre pas de certification officielle.",
    en: "Start with the free introduction or practise French for daily life and work in Québec. This self-paced course does not award an official certification.",
    pt: "Comece pela introdução gratuita ou pratique o francês do dia a dia e do trabalho no Quebec. Este curso autônomo não dá direito a certificação oficial.",
  },
  featuredProgramCta: {
    fr: "Voir Français québécois",
    en: "See Quebec French",
    pt: "Ver Francês do Quebec",
  },
  twelveMonthAccessLabel: {
    fr: "Accès 12 mois",
    en: "12-month access",
    pt: "Acesso por 12 meses",
  },
  moneyBackLabel: {
    fr: "30 jours satisfait ou remboursé",
    en: "30-day money-back",
    pt: "Satisfação garantida ou seu dinheiro de volta em 30 dias",
  },
  legalLinkLabel: {
    fr: "Voir les conditions",
    en: "See the terms",
    pt: "Ver as condições",
  },
};

const pillars = [
  {
    icon: Compass,
    title: { fr: "Contexte réel", en: "Real context", pt: "Contexto real" },
    body: {
      fr: "On apprend pour une situation précise, pas dans le vide.",
      en: "You learn for a precise situation, not in a vacuum.",
      pt: "Você aprende para uma situação concreta, não no vazio.",
    },
  },
  {
    icon: Brain,
    title: { fr: "Quiz actifs", en: "Active quizzes", pt: "Quizzes ativos" },
    body: {
      fr: "Des questions courtes pour retenir sans lourdeur.",
      en: "Short questions that help memory without feeling heavy.",
      pt: "Perguntas curtas que ajudam a memorizar sem pesar.",
    },
  },
  {
    icon: Layers,
    title: { fr: "Flashcards utiles", en: "Useful flashcards", pt: "Flashcards úteis" },
    body: {
      fr: "Du vocabulaire prêt pour le moment où tu en as besoin.",
      en: "Vocabulary ready for the moment you need it.",
      pt: "Vocabulário pronto para a hora em que você precisar.",
    },
  },
  {
    icon: Headphones,
    title: { fr: "Écoute et pratique", en: "Listen and practise", pt: "Ouça e pratique" },
    body: {
      fr: "Des dialogues à écouter et à retravailler. Les voix de pratique sont synthétiques.",
      en: "Listen to dialogues and practise them again. Practice voices are synthetic.",
      pt: "Ouça diálogos e pratique de novo. As vozes de prática são sintéticas.",
    },
  },
];

/**
 * YoPratiqo top-level disciplines.
 *
 * Canonical IA: Langues, Musique, Soutien scolaire. Francisation is
 * NOT a fourth family — it lives under Langues → Français québécois /
 * Francisation and is rendered as a separate "Featured program"
 * shortcut, not as a peer to these three families.
 *
 * Musique and Soutien scolaire are placeholders. They render with no
 * `href` (no fake routes) until each program is built.
 */
const productLines = [
  {
    status: "available" as const,
    title: { fr: "Langues", en: "Languages", pt: "Idiomas" },
    body: {
      fr: "Introductions et parcours avec Yoppo : écoute, dialogues, jeux utiles et culture.",
      en: "Introductions and courses with Yoppo: listening, dialogues, useful games and culture.",
      pt: "Introduções e cursos com o Yoppo: escuta, diálogos, jogos úteis e cultura.",
    },
    href: "/yo/langues",
  },
  {
    status: "planned" as const,
    title: { fr: "Musique", en: "Music", pt: "Música" },
    body: {
      fr: "Théorie, rythme, écoute et pratique entre les cours. Bientôt disponible.",
      en: "Theory, rhythm, listening, and practice between lessons. Coming soon.",
      pt: "Teoria, ritmo, escuta e prática entre as aulas. Em breve.",
    },
    href: null,
  },
  {
    status: "planned" as const,
    title: { fr: "Soutien scolaire", en: "Academic support", pt: "Reforço escolar" },
    body: {
      fr: "Révisions courtes et exercices ciblés entre les séances avec un prof. Bientôt disponible.",
      en: "Short reviews and targeted exercises between sessions with a teacher. Coming soon.",
      pt: "Revisões curtas e exercícios direcionados entre as sessões com um professor. Em breve.",
    },
    href: null,
  },
];

export default async function YoHubPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  // `?lang=pt` renders the Brazilian Portuguese hub (targeted Spanish funnel).
  const locale = resolveYoPratiqoInterfaceLocale("hub", resolvedSearchParams.lang);
  const yoModule = dominicanRepublicA1.module;
  const langSuffix = locale === "fr" ? "" : `?lang=${locale}`;
  // Primary path: nudge users into the new IA tree.
  const languesHref = `/yo/langues${langSuffix}`;
  const featuredIntroHref = `/yo/langues/espagnol/pays/republique-dominicaine/intro${langSuffix}`;
  // Featured PROGRAM shortcut (Francisation). Subordinate to the three
  // top-level families — Francisation is a sub-program of Langues, not
  // a fourth IA branch.
  const francisationHref = `/yo/langues/francais-quebec${langSuffix}`;

  return (
    <div lang={locale === "pt" ? htmlLangFor(locale) : locale} className="min-h-[100dvh] bg-[#f5f8f7] text-[#172642]">
      <YoDocumentLanguage locale={locale} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildYoCatalogItemList(locale)) }} />
      {/* The direct language list replaces the redundant mobile header shortcut. */}
      <header className="sticky top-0 z-50 border-b border-emerald-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/yo" aria-label="YoPratiqo" className="shrink-0">
            <YoPratiqoLogo size="sm" priority={false} />
          </Link>
          <nav aria-label="YoPratiqo" className="flex items-center gap-2">
            <RankingNavLink locale={locale} compact />
            <YoLanguageSelector locale={locale} pathname="/yo" availableLocales={["fr", "en", "pt"]} />
            <Link
              href={languesHref}
              className="hidden items-center rounded-full border border-[#13A085]/30 bg-[#E3F1EB] px-4 py-2 text-sm font-bold text-[#172642] shadow-[0_1px_0_rgba(19,160,133,0.18)] transition hover:bg-[#d8ecdf] sm:inline-flex"
            >
              {t(HUB_COPY.navCtaLangues, locale)}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
          <h1 className="mb-4 text-sm font-semibold text-emerald-900">YoPratiqo</h1>
          <TodayNavLink locale={locale} />
          <YoLanguageQuickStart locale={locale} />
          <Link href="/" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-900 underline underline-offset-4">
            {pickYoCopy({fr: "Retour à Pratiqo", en: "Back to Pratiqo", pt: "Voltar para a Pratiqo", es: "Volver a Pratiqo"}, locale)}
          </Link>
        </div>
        <details className="border-t border-emerald-100">
          <summary className="mx-auto max-w-5xl cursor-pointer px-5 py-5 text-sm font-semibold text-emerald-900">
            {pickYoCopy({fr: "Découvrir YoPratiqo", en: "About YoPratiqo", pt: "Conhecer o YoPratiqo", es: "Descubrir YoPratiqo"}, locale)}
          </summary>
        {/*
         * App-like onboarding screen. Below `lg`: mobile-first,
         * narrow column, warm cream background, premium serif
         * headline + teal script accent + navy brush quote — see
         * YoAppHeroCard for the full composition. At `lg+`: the
         * shell lays the hero + value strip out next to the
         * featured RD course card (passed as `visual`) so the
         * desktop hero reads as headline+CTA-left /
         * visual-card-right instead of a narrow phone mockup
         * stretched onto a wide monitor. The existing marketing
         * sections below remain unchanged in structure (pillars,
         * disciplines, companion onboarding, final CTA) and are
         * now read as the "browse further" surface beneath the
         * onboarding hero.
         */}
        <YoAppLandingShell
          visual={
            <div className="relative" id="yo-featured-course">
              <div className="absolute -inset-3 rounded-[2rem] bg-[#13A085]/12 blur-2xl" aria-hidden />
              <div className="relative overflow-hidden rounded-[2rem] border border-[#E7DFCF] bg-white shadow-[0_18px_46px_rgba(23,38,66,0.08)]">
                {yoModule.heroImagePath ? (
                  <Image
                    src={yoModule.heroImagePath}
                    alt={t(yoModule.heroImageAlt ?? yoModule.destinationLabel, locale)}
                    width={1500}
                    height={900}
                    priority={false}
                    sizes="(min-width: 1024px) 480px, 100vw"
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : null}
                <div className="border-t border-[#E7DFCF] bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.16em] text-[#13A085]">
                        {t(HUB_COPY.featuredEyebrow, locale)}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#172642]">
                        {t(HUB_COPY.featuredTitle, locale)}
                      </h2>
                    </div>

                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-[#566073]">
                    {t(HUB_COPY.featuredBody, locale)}
                  </p>
                  <Link
                    href={featuredIntroHref}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#13A085] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#16B597]"
                  >
                    {t(HUB_COPY.featuredCta, locale)}
                    <span aria-hidden>→</span>
                  </Link>

                </div>
              </div>
            </div>
          }
        >
          <YoAppHeroCard locale={locale} headingLevel="h2" />
          <YoAppValueStrip locale={locale} />
        </YoAppLandingShell>

        <section id="yo-product" className="bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div className="max-w-xl">
                <h2 className="text-3xl font-semibold tracking-tight text-[#0F6E56] sm:text-4xl">
                  {t(HUB_COPY.productTitle, locale)}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#0F6E56]/72">
                  {t(HUB_COPY.productBody, locale)}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {pillars.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <article key={pillar.title.fr} className="rounded-3xl border border-[#DDF4F1] bg-[#F8FFFD] p-5 shadow-[0_1px_2px_rgba(15,110,86,0.04)]">
                      <div className="mb-4 flex size-11 items-center justify-center rounded-2xl bg-[#DDF4F1] text-[#0F6E56]">
                        <Icon className="size-5" aria-hidden />
                      </div>
                      <h3 className="text-base font-bold text-[#0F6E56]">{t(pillar.title, locale)}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#0F6E56]/70">{t(pillar.body, locale)}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#DDF4F1] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-tight text-[#0F6E56] sm:text-3xl">
                {t(HUB_COPY.sectionsTitle, locale)}
              </h2>
              <span className="rounded-full border border-[#F4B400]/50 bg-[#FFF4D6] px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-[#0F6E56]">
                {pickYoCopy({ fr: "Méthode", en: "Method", pt: "Método" }, locale)}
              </span>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {productLines.map((line) => {
                const isAvailable = line.status === "available";
                const href = line.href
                  ? `${line.href}${langSuffix}`
                  : null;
                const articleClass = cn(
                  "flex h-full flex-col rounded-3xl border p-5 shadow-[0_8px_26px_rgba(15,110,86,0.08)] transition",
                  isAvailable
                    ? "border-[#F4B400]/45 bg-[#FFF4D6] hover:bg-[#ffefbd]"
                    : "border-white/80 bg-white/82",
                );
                const inner = (
                  <>
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <div className={cn("flex size-11 items-center justify-center rounded-2xl", isAvailable ? "bg-[#F4B400]/25 text-[#0F6E56]" : "bg-[#DDF4F1] text-[#0F6E56]/70")}>
                        {isAvailable ? <CheckCircle2 className="size-5" aria-hidden /> : <Lock className="size-5" aria-hidden />}
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0F6E56]/60">
                        {isAvailable
                          ? pickYoCopy({ fr: "Disponible", en: "Available", pt: "Disponível" }, locale)
                          : pickYoCopy({ fr: "À venir", en: "Coming", pt: "Em breve" }, locale)}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0F6E56]">{t(line.title, locale)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#0F6E56]/72">{t(line.body, locale)}</p>
                    {href ? (
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-bold text-[#0F6E56]">
                        {pickYoCopy({ fr: "Ouvrir", en: "Open", pt: "Abrir" }, locale)} <span aria-hidden>→</span>
                      </span>
                    ) : null}
                  </>
                );
                return href ? (
                  <Link key={line.title.fr} href={href} className={articleClass}>
                    {inner}
                  </Link>
                ) : (
                  <article key={line.title.fr} className={articleClass} aria-disabled="true">
                    {inner}
                  </article>
                );
              })}
            </div>

            {/* Featured PROGRAM shortcut (Francisation).
                Sub-callout, intentionally smaller than the three
                top-level family cards above. Francisation is NOT a
                fourth top-level discipline — it's a sub-program under
                Langues → Français québécois / Francisation. */}
            <Link
              href={francisationHref}
              className="mt-6 flex flex-col gap-1.5 rounded-2xl border border-[#0F6E56]/15 bg-white/80 px-4 py-3 text-sm shadow-[0_2px_8px_rgba(15,110,86,0.06)] transition hover:bg-white sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#F4B400]/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#8a5a17]">
                  {t(HUB_COPY.featuredProgramEyebrow, locale)}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0F6E56]">
                    {t(HUB_COPY.featuredProgramTitle, locale)}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#0F6E56]/72">
                    {t(HUB_COPY.featuredProgramBody, locale)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F6E56]">
                {t(HUB_COPY.featuredProgramCta, locale)} <span aria-hidden>→</span>
              </span>
            </Link>
          </div>
        </section>

        {/*
         * Public bridge explainer. Replaces the legacy pair of
         * teaser + consent-section components which together rendered
         * a misleading "Bientôt" consent checkbox with fake demo
         * data and no companion image. Real consent now lives
         * exclusively in BookingModal via the booking-time consent
         * surface, and real student-side companion state lives on
         * /student/progress. This card is honest about that split
         * and surfaces auth-aware CTAs to bridge to both.
         */}
        <YoPublicCompanionOnboardingCard locale={locale} />

        <section className="bg-[#0F6E56] px-5 py-12 text-white sm:px-8 sm:py-16">
          <div className="mx-auto grid max-w-6xl gap-8 rounded-[2rem] border border-white/15 bg-white/8 p-6 shadow-[0_20px_60px_rgba(3,42,33,0.24)] sm:p-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-[#FFF4D6]">
                <Globe2 className="size-3.5" aria-hidden />
                {pickYoCopy({ fr: "Langues", en: "Languages", pt: "Idiomas" }, locale)}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {t(HUB_COPY.finalTitle, locale)}
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/78 sm:text-base">
                {t(HUB_COPY.finalBody, locale)}
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <Link
                href={languesHref}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FFF4D6] px-5 py-3 text-sm font-black text-[#0F6E56] transition hover:bg-[#ffefbd]"
              >
                <BookOpenCheck className="size-4" aria-hidden />
                {t(HUB_COPY.finalCta, locale)}
              </Link>
              {/* The featured Spanish RD course already exposes its
                  price up top. The bottom CTA points to the Langues
                  hub so it reads as a discipline-level entry point,
                  with the featured free introduction linked above. */}
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFF4D6]/72">
                {getYoPublicLanguages().length} {pickYoCopy({ fr: "langues à explorer", en: "languages to explore", pt: "idiomas para explorar" }, locale)}
              </p>
            </div>
          </div>
        </section>
        </details>
      </main>
    </div>
  );
}
