// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
/**
 * YoPratiqo — Espagnol · Pays · République dominicaine A1 (Course Home)
 *
 * Canonical position of the RD A1 course inside the YoPratiqo IA:
 *
 *   YoPratiqo → Langues → Espagnol → République dominicaine
 *
 * No-scroll app-style Course Home. Replaces the previous Course Home
 * that mounted the full long-form `<RepubliqueDominicaineContent />`
 * below the app primitives (which made the page a long vertical
 * scroll). The primary view now fits one viewport on every common
 * device size and surfaces five focused affordances:
 *
 *   1. `<YoCourseAppHeader />`       app top bar — single back link
 *                                    to /yo/langues/espagnol, compact
 *                                    YoPratiqo brand mark, real
 *                                    FR/EN/ES language selector.
 *   2. `<YoCourseHero />`            rounded country hero, primary
 *                                    CTA into the Intro deck +
 *                                    secondary "skip to Module 2".
 *   3. `<YoCoursePath />`            5-step roadmap pointing at the
 *                                    real module routes.
 *   4. `<YoCourseCompanionPanel />`  Yoppo, the YoPratiqo companion,
 *                                    with auth-aware progress CTA.
 *   5. "Discover this course" link   secondary entry-point to the
 *                                    long-form discovery sub-route
 *                                    at `/decouvrir` so the legacy
 *                                    educational content (free intro
 *                                    experience, dictionary,
 *                                    flashcards, quiz, unlock card,
 *                                    feature strip, printables) is
 *                                    still one tap away — just no
 *                                    longer in the primary scrolled
 *                                    body.
 *
 * Desktop additionally uses a `<YoDesktopAppWorkspace />` pattern
 * (left rail = Yoppo + path overview, center = hero + roadmap +
 * companion) so the surface no longer feels like a stretched phone
 * on lg+ viewports.
 *
 * Locale: ?lang=en → English, ?lang=es → Spanish, default → French.
 *
 * Privacy / safety profile
 * ------------------------
 *   • Server component. No Supabase write, no payment math, no
 *     marketplace, no audio generation, no RLS edits, no
 *     migrations, no AI summary, no raw quiz exposure. The
 *     booking-time consent surface and the
 *     `<YoStudentCompanionCard />` are NOT touched.
 *   • The page mounts a `<YoPremiumModuleUnlockCTA />` component
 *     twice (after the free intro on the hero screen, and as a
 *     "locked module" tile next to the path). The component
 *     consults `getYopratiqoPremiumCheckoutUrl("dr-spanish-a1")`
 *     which returns `null` while the
 *     `yopratiqoProductConfig.premiumModulesEnabled` flag and the
 *     module's per-entry `checkoutEnabled` / `publicLaunchEnabled`
 *     flags are still `false`. As long as those gates stay false
 *     no Stripe-related markup or URL is rendered on this page.
 *     This file imports no Stripe SDK and no payments library
 *     directly; the URL constant lives in
 *     `lib/yo/yopratiqoPremiumCheckout.ts`.
 *   • The free intro CTA remains the primary affordance and is
 *     never replaced by the paid-module CTA — the paid CTA only
 *     appears below it when the gate flips on.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, ChevronRight } from "lucide-react";

import { SITE_URL } from "@/lib/seo/site";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { buildYoLocaleHref, getYoInterfaceLocale, pickYoCopy, t } from "@/lib/yo/localize";
import type { YoInterfaceLocale } from "@/lib/yo/types";
import { YO_PT_FUNNEL_LOCALES } from "@/lib/yo/ptFunnel";
import { YoCourseAppHeader } from "@/components/yo/YoCourseAppHeader";
import { YoCourseCompanionPanel } from "@/components/yo/YoCourseCompanionPanel";
import { YoCourseHero } from "@/components/yo/YoCourseHero";
import { YoCoursePath, type YoCoursePathStep } from "@/components/yo/YoCoursePath";
import { YoAppShell as _YoAppShell, YoAppShellScroller as _YoAppShellScroller } from "@/components/yo/YoAppShell";
import { YoDesktopAppWorkspace as _YoDesktopAppWorkspace } from "@/components/yo/YoDesktopAppWorkspace";
import { YoAdaptiveStepShell } from "@/components/yo/YoAdaptiveStepShell";
import { YoAppBottomBar } from "@/components/yo/YoAppBottomBar";
import { YoPremiumModuleUnlockCTA } from "@/components/yo/YoPremiumModuleUnlockCTA";
import {
  deriveDominicanRdCourseProgress,
  dominicanRdContinueLabel,
  type DominicanRdCourseProgress,
  type DominicanRdRoadmapStepId,
} from "@/lib/yopratiqo/dominicanRepublicCourseProgress";
import { loadAuthenticatedProgressSnapshots } from "@/lib/yopratiqo/loadAuthenticatedProgressSnapshots";

void _YoAppShell;
void _YoAppShellScroller;
void _YoDesktopAppWorkspace;

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title:
    "YoPratiqo — Espagnol République dominicaine A1",
  description:
    "Apprends à vraiment parler sur place avec culture, expressions locales et missions réelles. Parcours République dominicaine A1, $24,99 CAD.",
  alternates: {
    canonical: `${SITE_URL}/yo/langues/espagnol/pays/republique-dominicaine`,
  },
  openGraph: {
    title: "YoPratiqo — République dominicaine A1",
    description:
      "Espagnol pratique, culture dominicaine et expressions locales. $24,99 CAD.",
    type: "website",
    url: `${SITE_URL}/yo/langues/espagnol/pays/republique-dominicaine`,
    locale: "fr_CA",
  },
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ lang?: string | string[] }>;
}

/**
 * Static per-locale copy for the Course Home roadmap. Mirrors the
 * source data in `lib/yo/dominicanRepublicA1.ts` (where the 5 module
 * routes + titles + statuses live) but renders shorter, app-style
 * outcomes specifically tuned for the roadmap cards.
 */
const ROADMAP_BASE: ReadonlyArray<
  Omit<YoCoursePathStep, "ctaLabel" | "title" | "outcome" | "status">
  & { id: DominicanRdRoadmapStepId }
> = [
  {
    id: "intro",
    position: 1,
    level: "A1",
    href: "/yo/langues/espagnol/pays/republique-dominicaine/intro",
  },
  {
    id: "module-2",
    position: 2,
    level: "A1",
    href: "/yo/langues/espagnol/pays/republique-dominicaine/module-2",
  },
  {
    id: "module-3",
    position: 3,
    level: "A1",
    href: "/yo/langues/espagnol/pays/republique-dominicaine/module-3",
  },
  {
    id: "module-4",
    position: 4,
    level: "A1",
    href: "/yo/langues/espagnol/pays/republique-dominicaine/module-4",
  },
  {
    id: "module-5",
    position: 5,
    level: "A2",
    href: "/yo/langues/espagnol/pays/republique-dominicaine/module-5",
  },
];

const ROADMAP_COPY = {
  fr: {
    intro: {
      title: "Intro",
      outcome: "Premières phrases utiles, culture et expressions du quotidien.",
      cta: "Commencer",
    },
    module2: {
      title: "Hôtel & aéroport",
      outcome: "Passer la douane, prendre un taxi, faire le check-in.",
      cta: "Ouvrir",
    },
    module3: {
      title: "Bouffe & culture locale",
      outcome: "Lire un menu, commander, payer, demander l’addition.",
      cta: "Ouvrir",
    },
    module4: {
      title: "Se déplacer & explorer",
      outcome: "Demander son chemin, prendre la guagua, raconter ta journée.",
      cta: "Ouvrir",
    },
    module5: {
      title: "Mission finale A2",
      outcome: "Capstone voyage : résoudre les imprévus et clore ton parcours.",
      cta: "Mission finale",
    },
  },
  en: {
    intro: {
      title: "Intro",
      outcome: "First useful phrases, culture, and everyday expressions.",
      cta: "Start",
    },
    module2: {
      title: "Hotel & airport",
      outcome: "Customs, taxi, hotel check-in, the first 30 minutes on the ground.",
      cta: "Open",
    },
    module3: {
      title: "Food & local culture",
      outcome: "Reading a menu, ordering, paying, asking for the bill.",
      cta: "Open",
    },
    module4: {
      title: "Get around & explore",
      outcome: "Asking directions, taking the guagua, telling your day.",
      cta: "Open",
    },
    module5: {
      title: "Final A2 mission",
      outcome: "Travel capstone: handle the unexpected and close your trip.",
      cta: "Final mission",
    },
  },
  es: {
    intro: {
      title: "Intro",
      outcome: "Primeras frases útiles, cultura y expresiones del día a día.",
      cta: "Empezar",
    },
    module2: {
      title: "Hotel y aeropuerto",
      outcome: "Aduana, taxi, check-in en el hotel, los primeros 30 minutos.",
      cta: "Abrir",
    },
    module3: {
      title: "Comida y cultura local",
      outcome: "Leer un menú, pedir, pagar, pedir la cuenta.",
      cta: "Abrir",
    },
    module4: {
      title: "Moverte y explorar",
      outcome: "Pedir direcciones, tomar la guagua, contar tu día.",
      cta: "Abrir",
    },
    module5: {
      title: "Misión final A2",
      outcome: "Capstone de viaje: resolver imprevistos y cerrar tu trayecto.",
      cta: "Misión final",
    },
  },
  // pt-BR: native review pending (docs/i18n/pt-BR-native-review.md).
  pt: {
    intro: {
      title: "Introdução",
      outcome: "Primeiras frases úteis, cultura e expressões do dia a dia.",
      cta: "Começar",
    },
    module2: {
      title: "Hotel e aeroporto",
      outcome: "Alfândega, táxi, check-in no hotel: os primeiros 30 minutos por lá.",
      cta: "Abrir",
    },
    module3: {
      title: "Comida e cultura local",
      outcome: "Ler um cardápio, fazer o pedido, pagar e pedir a conta.",
      cta: "Abrir",
    },
    module4: {
      title: "Circular e explorar",
      outcome: "Pedir informações, pegar a guagua, contar como foi o seu dia.",
      cta: "Abrir",
    },
    module5: {
      title: "Missão final A2",
      outcome: "Desafio final da viagem: resolver imprevistos e fechar o seu percurso.",
      cta: "Missão final",
    },
  },
} as const;

const DISCOVER_COPY = {
  fr: {
    label: "Découvrir le cours",
    hint: "Contenu détaillé : intro libre, dictionnaire, flashcards, quiz, imprimables.",
  },
  en: {
    label: "Discover this course",
    hint: "Long-form details: free intro, dictionary, flashcards, quiz, printables.",
  },
  es: {
    label: "Descubrir el curso",
    hint: "Contenido detallado: intro libre, diccionario, flashcards, cuestionarios, imprimibles.",
  },
  pt: {
    label: "Conhecer o curso",
    hint: "Conteúdo detalhado: introdução gratuita, dicionário, flashcards, quizzes, materiais para imprimir.",
  },
} as const;

function buildRoadmap(
  locale: YoInterfaceLocale,
  progress: DominicanRdCourseProgress,
): YoCoursePathStep[] {
  const copy = ROADMAP_COPY[locale];
  return ROADMAP_BASE.map((step) => {
    const c =
      step.id === "intro"
        ? copy.intro
        : step.id === "module-2"
          ? copy.module2
          : step.id === "module-3"
            ? copy.module3
            : step.id === "module-4"
              ? copy.module4
              : copy.module5;
    return {
      position: step.position,
      title: c.title,
      outcome: c.outcome,
      level: step.level,
      status: progress.roadmapStatuses[step.id],
      ctaLabel: c.cta,
      href: step.href ? buildYoLocaleHref(step.href, locale) : undefined,
    };
  });
}

function DiscoverLink({
  href,
  locale,
}: {
  href: string;
  locale: YoInterfaceLocale;
}): React.JSX.Element {
  const copy = DISCOVER_COPY[locale];
  return (
    <Link
      data-testid="yo-course-home-discover-link"
      data-yo-course-discover="true"
      href={href}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E7DFCF] bg-white/85 p-4 shadow-[0_1px_2px_rgba(23,38,66,0.04)] transition hover:bg-white"
    >
      <div className="flex items-start gap-3">
        <BookOpenCheck className="mt-0.5 size-5 shrink-0 text-[#13A085]" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#172642]">{copy.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#566073]">{copy.hint}</p>
        </div>
      </div>
      <ChevronRight
        className="size-4 shrink-0 text-[#172642]/55 transition group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

export default async function YoEspagnolRepubliqueDominicainePage({
  searchParams,
}: PageProps) {
  const resolvedSearchParams = await searchParams;
  // `?lang=pt` renders Brazilian Portuguese (targeted Spanish funnel).
  const locale = getYoInterfaceLocale(resolvedSearchParams.lang);
  const langSuffix = locale === "fr" ? "" : `?lang=${locale}`;

  const { module } = dominicanRepublicA1;
  const heroImageAlt = t(module.heroImageAlt ?? module.destinationLabel, locale);

  // Back nav points one step up the canonical IA — to the
  // Spanish-language hub — so the user can fan back out to other
  // Spanish countries / the global Spanish intro quickly.
  const backHref = `/yo/langues/espagnol${langSuffix}`;
  const toggleHref = buildYoLocaleHref(
    "/yo/langues/espagnol/pays/republique-dominicaine",
    locale === "fr" ? "en" : "fr",
  );
  const discoverHref = `/yo/langues/espagnol/pays/republique-dominicaine/decouvrir${langSuffix}`;

  const progressSnapshots = await loadAuthenticatedProgressSnapshots();
  const courseProgress = deriveDominicanRdCourseProgress(progressSnapshots, {
    langSuffix,
  });
  const roadmap = buildRoadmap(locale, courseProgress);
  const continueHref = courseProgress.continueHref;
  const continueLabel = dominicanRdContinueLabel(locale, courseProgress);

  const heroBlock = (
    <YoCourseHero
      locale={locale}
      heroImagePath={module.heroImagePath ?? "/images/yo/app/hero.png"}
      heroImageAlt={heroImageAlt}
      primaryHref={continueHref}
      primaryLabel={continueLabel}
    />
  );
  const pathBlock = (
    <div
      data-yo-course-path-complete={courseProgress.courseComplete ? "true" : "false"}
      data-yo-course-continue-href={continueHref}
    >
      <YoCoursePath locale={locale} steps={roadmap} />
    </div>
  );
  const companionBlock = <YoCourseCompanionPanel locale={locale} />;
  const discoverBlock = <DiscoverLink href={discoverHref} locale={locale} />;

  // Scaffolded YoPratiqo paid-module unlock surfaces. Both render
  // `null` while `premiumModulesEnabled` (or the per-module
  // `checkoutEnabled` / `publicLaunchEnabled` flag) is still
  // `false`, so production behaviour is unchanged. When the
  // operator flips the launch gate, both surfaces light up:
  //
  //   • `unlockInlineBlock` — compact "Débloquer le module"
  //     button right after the free intro CTA, so users finishing
  //     the intro see the next paid step.
  //
  //   • `unlockLockedCardBlock` — full "locked module" tile next
  //     to the path, so users browsing the roadmap see what is
  //     gated and how to unlock it.
  //
  // The Stripe hosted-checkout URL itself lives in
  // `lib/yo/yopratiqoPremiumCheckout.ts` keyed by the
  // `"dr-spanish-a1"` module id — never inlined here.
  const PAID_MODULE_ID = "dr-spanish-a1" as const;
  const unlockInlineBlock = (
    <YoPremiumModuleUnlockCTA
      moduleId={PAID_MODULE_ID}
      locale={locale}
      variant="inline"
      surfaceId="rd-course-home-after-intro"
    />
  );
  const unlockLockedCardBlock = (
    <YoPremiumModuleUnlockCTA
      moduleId={PAID_MODULE_ID}
      locale={locale}
      variant="locked-card"
      surfaceId="rd-course-home-locked-card"
    />
  );

  // Mobile mounts the same building blocks (preserves audit-tested
  // visual + a11y contracts) but lays them out as 3 paged screens:
  //
  //   Screen 1 — hero + primary CTA + Yoppo
  //   Screen 2 — path / roadmap
  //   Screen 3 — companion details + discover link
  //
  // so a 360x740 phone never has to vertically scroll the Course
  // Home. The intro deck CTA stays on screen 1 as the obvious
  // primary affordance.
  const startLabel = continueLabel;
  const startHint = courseProgress.courseComplete
    ? pickYoCopy({ fr: "Modules 2–5 terminés · rejoue n’importe quelle étape depuis ton parcours", en: "Modules 2–5 complete · replay any step from your path", es: "Módulos 2–5 completos · repite cualquier paso desde tu ruta", pt: "Módulos 2–5 concluídos · refaça qualquer etapa pelo seu caminho" }, locale)
    : pickYoCopy({ fr: "Intro gratuite · ~10 min · audio + flashcards", en: "Free intro · ~10 min · audio + flashcards", es: "Intro gratis · ~10 min · audio + flashcards", pt: "Introdução gratuita · ~10 min · áudio + flashcards" }, locale);

  // Each mobile screen is `flex flex-col gap-4` (no `flex-1` on the
  // inner blocks). Previously `flex h-full w-full flex-col gap-4` plus
  // `flex-1` on a short hero pushed the companion block to the screen
  // bottom and left ~400 px of empty whitespace in between, which read
  // as "text cramped on half the card." Without `flex-1` each block
  // sits its natural height and the screen wraps tightly.
  const mobileHeroScreen = (
    <div className="flex w-full flex-col gap-4 px-4 py-4">
      {heroBlock}
      {/* Gated paid-module CTA — renders null today. */}
      {unlockInlineBlock}
      {companionBlock}
    </div>
  );
  const mobilePathScreen = (
    <div className="flex w-full flex-col gap-4 px-4 py-4">
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#0F6E56]/70">
        {pickYoCopy({ fr: "Ton parcours · Intro → Modules 2-5", en: "Your path · Intro → Modules 2-5", es: "Tu ruta · Intro → Módulos 2-5", pt: "Seu caminho · Introdução → Módulos 2-5" }, locale)}
      </p>
      {pathBlock}
      {/* Gated "locked module" tile — renders null today. */}
      {unlockLockedCardBlock}
    </div>
  );
  const mobileDetailsScreen = (
    <div className="flex w-full flex-col gap-4 px-4 py-4">
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#0F6E56]/70">
        {pickYoCopy({ fr: "Plus de détails ?", en: "Want more details?", es: "¿Quieres más detalles?", pt: "Quer mais detalhes?" }, locale)}
      </p>
      {discoverBlock}
      <section className="rounded-3xl border border-[#DDF4F1] bg-white/90 p-4 shadow-[0_1px_2px_rgba(15,58,52,0.04)]">
        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#1D9E75]">
          {pickYoCopy({ fr: "Pont vers les profs", en: "Teacher bridge", es: "Puente con profesores", pt: "Ponte com os professores" }, locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[#0F6E56]/82">
          {pickYoCopy({ fr: "Tu pratiques en autonomie ici ; quand tu es prêt·e, réserve un vrai prof Pratiqo — pas d’auto-routage, pas d’enregistrement, pas de transfert de données.", en: "Practice on your own here; when you're ready, book a real Pratiqo teacher — no auto-routing, no recording, no data forwarding.", es: "Practica por tu cuenta aquí; cuando estés listo, reserva un profesor Pratiqo real — sin enrutado automático, sin grabación, sin envío de datos.", pt: "Aqui você pratica por conta própria; quando se sentir pronto, reserve um professor de verdade da Pratiqo — sem direcionamento automático, sem gravação, sem repasse de dados." }, locale)}
        </p>
      </section>
    </div>
  );

  return (
    <YoAdaptiveStepShell
      surfaceId="rd-course-home"
      mobile={{
        header: (
          <YoCourseAppHeader
            locale={locale}
            backHref={backHref}
            toggleHref={toggleHref}
            availableLocales={YO_PT_FUNNEL_LOCALES}
          />
        ),
        locale,
        background: "bg-[#F4EFE6]",
        stepsAriaLabel:
          pickYoCopy({ fr: "Étapes du cours de République dominicaine", en: "Dominican Republic course home steps", es: "Pasos del curso de República Dominicana", pt: "Etapas da página do curso República Dominicana" }, locale),
        rootBackHref: backHref,
        // The "Done" CTA on the last step IS the primary affordance
        // out of the Course Home: start the free intro deck.
        lastStepNextHref: continueHref,
        lastStepNextLabel: startLabel,
        steps: [
          {
            id: "hero",
            label:
              pickYoCopy({ fr: "Identité du cours", en: "Course identity", es: "Identidad del curso", pt: "Sobre o curso" }, locale),
            content: mobileHeroScreen,
          },
          {
            id: "path",
            label:
              pickYoCopy({ fr: "Parcours", en: "Path", es: "Ruta", pt: "Caminho" }, locale),
            content: mobilePathScreen,
          },
          {
            id: "details",
            label:
              pickYoCopy({ fr: "Détails", en: "Details", es: "Detalles", pt: "Detalhes" }, locale),
            content: mobileDetailsScreen,
          },
        ],
        // Back-compat: the static mobile-no-scroll contract still
        // asserts a `<YoAppBottomBar>` Intro CTA on the Course Home.
        // Phase 4 will rewrite that test against the new
        // `lastStepNextHref` contract and let us drop this slot.
        bottom: (
          <YoAppBottomBar
            surfaceId="rd-course-home"
            primaryHref={continueHref}
            primaryLabel={startLabel}
            hint={startHint}
          />
        ),
      }}
      desktop={{
        header: (
          <YoCourseAppHeader
            locale={locale}
            backHref={backHref}
            toggleHref={toggleHref}
            availableLocales={YO_PT_FUNNEL_LOCALES}
          />
        ),
        background: "bg-[#F4EFE6]",
        leftRail: (
          <div className="flex flex-col gap-4">
            {companionBlock}
            {discoverBlock}
          </div>
        ),
        center: (
          <div className="flex flex-col gap-5">
            {heroBlock}
            {/* Gated paid-module CTA — renders null today. */}
            {unlockInlineBlock}
            {pathBlock}
            {/* Gated "locked module" tile — renders null today. */}
            {unlockLockedCardBlock}
          </div>
        ),
        rightRail: (
          <div className="flex flex-col gap-4">
            <section className="rounded-3xl border border-[#DDF4F1] bg-white/90 p-5 shadow-[0_1px_2px_rgba(15,58,52,0.04)]">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#1D9E75]">
                {pickYoCopy({ fr: "Pont vers les profs", en: "Teacher bridge", es: "Puente con profesores", pt: "Ponte com os professores" }, locale)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#0F6E56]/82">
                {pickYoCopy({ fr: "Pratique en autonomie ici ; quand tu es prêt·e, réserve un vrai prof Pratiqo — pas d’auto-routage, pas d’enregistrement, pas de transfert de données.", en: "Practice solo here; when you're ready, book a real Pratiqo teacher — no auto-routing, no recording, no data forwarding.", es: "Practica solo aquí; cuando estés listo, reserva un profesor Pratiqo real — sin enrutado automático, sin grabación, sin envío de datos.", pt: "Aqui você pratica sozinho; quando se sentir pronto, reserve um professor de verdade da Pratiqo — sem direcionamento automático, sem gravação, sem repasse de dados." }, locale)}
              </p>
            </section>
          </div>
        ),
      }}
    />
  );
}
