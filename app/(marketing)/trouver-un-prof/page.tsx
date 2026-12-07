import type { Metadata } from "next";
import Link from "next/link";

import { FAQSchema } from "@/components/seo/FAQSchema";
import { BreadcrumbSchema } from "@/components/seo/BreadcrumbSchema";
import { LandingHeader } from "@/components/marketing/LandingHeader";
import { LandingFooter } from "@/components/marketing/LandingFooter";
import { LandingSkipLink } from "@/components/marketing/LandingSkipLink";
import { publicSearchFilters } from "@/lib/search/publicTeacherSearch";
import { PublicTeacherResults } from "@/components/marketing/PublicTeacherResults";
import { FindTeacherSearch } from "@/components/marketing/FindTeacherSearch";
import { FindTeacherTrustStrip } from "@/components/marketing/FindTeacherTrustStrip";
import { SITE_URL } from "@/lib/seo/site";
import { getLocale, t } from "@/lib/i18n/server";
import { LocalSupplyCityLinks } from "@/components/seo/LocalSupplyCityLinks";

const BASE_URL = SITE_URL;

/**
 * `/trouver-un-prof` — public marketing landing for the find-a-teacher
 * funnel. This is the canonical route referenced by:
 *   - the marketing sitemap (`app/sitemap.ts`)
 *   - every YoPratiqo language module CTA ("Pratique avec un vrai prof")
 *   - inbound SEO links built from `lib/seo/internalLinks.ts`
 *
 * Hard guarantees enforced by `tests/marketing/trouverUnProfPage.test.ts`:
 *   - reuses the shared marketing header (`LandingHeader`) so the logo,
 *     locale switcher (FR/EN/ES), currency selector (CAD-default), and
 *     "Tarifs / Ressources / Devenir professeur / Se connecter" links
 *     stay in sync with the homepage
 *   - never reintroduces the legacy text-only "Pratiqo" header
 *   - all hero / search / trust copy reads from `findTeacher*` keys in
 *     `lib/i18n/locales/{fr,en,es}.json` (no hardcoded French)
 *   - the hero is white/mint, not the old full-teal layout
 *   - search reuses existing components (`LandingLocationSearch` for
 *     the place autocomplete) so the historical "selecting a city
 *     overwrites the subject" bug cannot regress
 *
 * Out-of-scope (no edits in this file may touch them):
 *   Stripe, payments, Supabase RLS, migrations, booking logic, search
 *   engine internals beyond reusing existing search components,
 *   Membre Pro, legal pages, YoPratiqo lesson data/audio, generated
 *   MP3 files.
 */

export const metadata: Metadata = {
  title: "Trouver un prof particulier au Québec | Pratiqo",
  description:
    "Trouvez un professeur particulier ou un tuteur vérifié au Québec en quelques minutes. Mathématiques, musique, langues, sciences — en ligne ou à domicile. Réservation simple sur Pratiqo.",
  keywords: [
    "trouver un prof particulier québec",
    "tuteur privé québec",
    "cours particuliers québec",
    "professeur à domicile montréal",
    "tuteur en ligne québec",
  ],
  openGraph: {
    title: "Trouver un prof particulier au Québec | Pratiqo",
    description:
      "Comparez les profils publics, les matières, les formats et les tarifs. Vérifiez les disponibilités sur le profil du professeur.",
    url: `${BASE_URL}/trouver-un-prof`,
    siteName: "Pratiqo",
    locale: "fr_CA",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Trouver un prof particulier au Québec | Pratiqo",
    description:
      "Recherchez un tuteur vérifié près de chez vous ou en ligne — matières scolaires, musique, langues.",
    images: ["/og-image.png"],
  },
  alternates: {
    canonical: `${BASE_URL}/trouver-un-prof`,
  },
};

const FAQ_ITEMS = [
  {
    question: "Comment fonctionne la recherche de tuteur sur Pratiqo?",
    answer:
      "Entrez la matière, votre ville et votre disponibilité. Vous verrez les profils des professeurs disponibles avec leurs tarifs, avis et niveau de vérification. Réservez directement en ligne.",
  },
  {
    question: "Les professeurs sont-ils vérifiés?",
    answer:
      "Consultez les badges réellement affichés sur chaque profil. La vérification d'identité et celle des diplômes sont des informations distinctes.",
  },
  {
    question: "Quel est le coût d'un cours particulier?",
    answer:
      "Chaque professeur choisit son tarif. Consultez le prix et la durée sur son profil, puis le détail de votre réservation avant de confirmer.",
  },
  {
    question: "Puis-je prendre des cours en ligne?",
    answer:
      "Oui. De nombreux professeurs proposent les cours en ligne via vidéoconférence. Filtrez par mode d'enseignement pour trouver les cours en ligne, à domicile ou les deux.",
  },
];

const DISCIPLINES = [
  { label: "Mathématiques", href: "/trouver-un-prof?q=mathematiques" },
  { label: "Français", href: "/trouver-un-prof?q=francais" },
  { label: "Anglais", href: "/trouver-un-prof?q=anglais" },
  { label: "Piano", href: "/trouver-un-prof?q=piano" },
  { label: "Guitare", href: "/trouver-un-prof?q=guitare" },
  { label: "Espagnol", href: "/trouver-un-prof?q=espagnol" },
  { label: "Francisation", href: "/trouver-un-prof?q=francisation" },
  { label: "Coach / entraîneur", href: "/cours/coach-entraineur" },
  { label: "Cuisine", href: "/cours/cuisine" },
  { label: "Arts martiaux", href: "/cours/arts-martiaux" },
  { label: "Danse", href: "/cours/danse" },
  { label: "Photographie", href: "/cours/photographie" },
];

const CITIES = [
  { label: "Montréal", slug: "montreal" },
  { label: "Québec", slug: "quebec" },
  { label: "Laval", slug: "laval" },
  { label: "Longueuil", slug: "longueuil" },
  { label: "Sherbrooke", slug: "sherbrooke" },
  { label: "Gatineau", slug: "gatineau" },
];

export default async function TrouverUnProfPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const filters = publicSearchFilters(params);
  // Server-rendered hero copy ensures the H1 and CTA labels ship in
  // the initial HTML, regardless of whether JS hydrates. Mirrors the
  // homepage's `LandingHeroStatic` strategy — see `app/page.tsx`.
  const locale = await getLocale();

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Accueil", href: "/" },
          { name: "Trouver un prof", href: "/trouver-un-prof" },
        ]}
      />
      <FAQSchema items={FAQ_ITEMS} />

      <div lang={locale} className="relative flex min-h-[100dvh] flex-col bg-[#FAFCFB]">
        <LandingHeader serverLocale={locale} />
        <LandingSkipLink locale={locale} />

        <main id="main-content" className="flex-1">
          <section className="mx-auto w-full max-w-[1200px] px-4 pt-8 sm:px-6 sm:pt-12">
            <h1 className="mb-5 max-w-3xl text-balance text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              {t(locale, "findTeacherHeroTitle")}
            </h1>
            <FindTeacherSearch key={JSON.stringify(filters)} initial={filters} />
          </section>

          <section id="resultats" aria-labelledby="public-results-heading" className="mx-auto w-full max-w-[1200px] scroll-mt-6 px-4 py-8 sm:px-6">
            <h2 id="public-results-heading" className="mb-5 text-2xl font-bold">{t(locale, "publicTeacherResults")}</h2>
            <PublicTeacherResults filters={filters} locale={locale} dominicanPilot={params.pilot === "rd" && filters.q === "espagnol"} />
          </section>

          <details className="product-disclosure mx-auto mb-10 w-full max-w-[1200px] px-4 sm:px-6">
            <summary>{{ fr: "Explorer les matières et les villes", en: "Browse subjects and cities", es: "Explorar materias y ciudades" }[locale]}</summary>
          {/* ── DISCIPLINES (SEO chips) ────────────────────────────────── */}
          <section className="bg-white px-4 py-12 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1200px]">
              <h2 className="text-xl font-bold text-[#1a1f1d] sm:text-2xl">
                Toutes les matières
              </h2>
              <p className="mt-2 text-sm text-[#4A5560] sm:text-base">
                Musique, langues, matières scolaires et plus — trouvez votre spécialité.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {DISCIPLINES.map((d) => (
                  <Link
                    key={d.href}
                    href={d.href}
                    className="rounded-full border border-[#DCEAE3] bg-white px-4 py-2 text-sm font-semibold text-[#2C2C2A] transition-colors hover:border-teal-500 hover:text-teal-700"
                  >
                    {d.label}
                  </Link>
                ))}
              </div>
            </div>
          </section>

          <LocalSupplyCityLinks />
          {/* The city search remains available without asserting inventory in every city. */}
          <section className="bg-[#F3FAF6] px-4 py-12 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1200px]">
              <h2 className="text-xl font-bold text-[#1a1f1d] sm:text-2xl">
                Rechercher dans une ville
              </h2>
              <p className="mt-2 text-sm text-[#4A5560] sm:text-base">
                Consultez les profils locaux lorsqu&apos;ils existent et les alternatives clairement indiquées.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {CITIES.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/tuteurs/${c.slug}`}
                    className="rounded-full border border-[#DCEAE3] bg-white px-4 py-2 text-sm font-semibold text-[#2C2C2A] transition-colors hover:border-teal-500 hover:text-teal-700"
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
          </section>

          </details>
          <details className="product-disclosure mx-auto mb-12 w-full max-w-[1200px] px-4 sm:px-6">
            <summary>{{ fr: "Comment fonctionne Pratiqo ?", en: "How does Pratiqo work?", es: "¿Cómo funciona Pratiqo?" }[locale]}</summary>
            <FindTeacherTrustStrip />
          {/* ── FAQ ────────────────────────────────────────────────────── */}
          <section className="bg-white px-4 py-12 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[900px]">
              <h2 className="text-xl font-bold text-[#1a1f1d] sm:text-2xl">
                Questions fréquentes
              </h2>
              <div className="mt-6 space-y-4">
                {FAQ_ITEMS.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-[#E8E6DF] bg-white p-5 shadow-sm"
                  >
                    <p className="text-sm font-bold text-[#1a1f1d]">{item.question}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#4A5560]">{item.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
          </details>
        </main>

        <LandingFooter />
      </div>
    </>
  );
}
