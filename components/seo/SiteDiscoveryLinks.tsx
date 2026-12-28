import Link from "next/link";
import { isMarketSeoEnabled } from "@/lib/config/markets";
import { findCityBySlug } from "@/lib/constants/cities";
import { SITE_DEFAULT_LOCALE, type Locale } from "@/lib/i18n/types";
import { findDisciplineBySlug } from "@/lib/seo/disciplines";
import { fetchLocalDiscoverySitemapEntries, type LocalDiscoverySitemapEntry } from "@/lib/seo/localTeacherDiscoveryPages";
import { SUBJECT_LANDING_PAGES } from "@/lib/seo/subjectLandingPages";
import { isYoPratiqoRouteIndexable, yopratiqoSeoEntries, type YoPratiqoSeoRouteId } from "@/lib/yo/yopratiqoSeo";

/**
 * Plain, server-rendered links to the pages search engines should find:
 * city hubs, subject × city pages, subject landings and YoPratiqo languages.
 *
 * The homepage teacher grid and search are built in the browser, so before
 * this block Google saw almost no link to these pages (Search Console,
 * 2026-12-13: only the legal footer and /ressources got internal links). Every
 * link comes from the same source as the sitemap, so nothing noindex or empty
 * is ever linked.
 */

export type DiscoveryLink = { href: string; label: string };
export type DiscoveryLinkGroups = { cities: DiscoveryLink[]; subjects: DiscoveryLink[]; languages: DiscoveryLink[]; guides: DiscoveryLink[] };

const MAX_DYNAMIC_LINKS = 12;

const GUIDE_LABELS = {
  fr: { finder: "Trouver mon prof en 20 secondes", spanish: "Apprendre l’espagnol (guide en anglais)", uruguay: "Pratiqo en Uruguay : liste d’attente" },
  en: { finder: "Find my teacher in 20 seconds", spanish: "Learn Spanish", uruguay: "Pratiqo in Uruguay: join the waitlist" },
  es: { finder: "Encontrar mi profesor en 20 segundos", spanish: "Aprender español (guía en inglés)", uruguay: "Pratiqo en Uruguay: lista de espera" },
};

/** "Espagnol avec YoPratiqo — voyage…" → "Espagnol". */
function yoLanguageLabel(title: string): string {
  return title.split(/ — | \| | avec | with /)[0].trim();
}

export function buildDiscoveryLinkGroups(
  localEntries: LocalDiscoverySitemapEntry[],
  locale: Locale = SITE_DEFAULT_LOCALE,
): DiscoveryLinkGroups {
  const cities: DiscoveryLink[] = [];
  const localSubjects: DiscoveryLink[] = [];
  const at = locale === "en" ? "in" : locale === "es" ? "en" : "à";

  for (const { path } of localEntries) {
    const [, section, first, second] = path.split("/");
    if (section === "tuteurs" && first) {
      const city = findCityBySlug(first);
      if (city) cities.push({ href: path, label: city.name });
    } else if (section === "cours" && first && second) {
      const discipline = findDisciplineBySlug(first);
      const city = findCityBySlug(second);
      if (discipline && city) localSubjects.push({ href: path, label: `${discipline.name} ${at} ${city.name}` });
    }
  }

  // A growing list of cities must not push the permanent subject pages out.
  const subjects = localSubjects.slice(0, MAX_DYNAMIC_LINKS);
  for (const page of SUBJECT_LANDING_PAGES) {
    subjects.push({ href: `/cours/${page.slug}`, label: page.content[locale]?.label ?? page.content.fr.label });
  }

  const languages: DiscoveryLink[] = (Object.keys(yopratiqoSeoEntries) as YoPratiqoSeoRouteId[])
    .filter(id => yopratiqoSeoEntries[id].pageType === "landing" && isYoPratiqoRouteIndexable(id))
    .map(id => {
      const entry = yopratiqoSeoEntries[id];
      const copy = (entry.copy as Partial<Record<Locale, { title: string }>>)[locale] ?? entry.copy.fr;
      return { href: entry.route, label: yoLanguageLabel(copy.title) };
    });

  const labels = GUIDE_LABELS[locale];
  const guides: DiscoveryLink[] = [
    { href: "/trouver-mon-prof", label: labels.finder },
    { href: "/en/learn-spanish", label: labels.spanish },
  ];
  if (isMarketSeoEnabled("UY")) guides.push({ href: "/uy", label: labels.uruguay });

  return {
    cities: cities.slice(0, MAX_DYNAMIC_LINKS),
    subjects,
    languages: languages.slice(0, MAX_DYNAMIC_LINKS),
    guides,
  };
}

const HEADINGS: Record<Locale, Record<"title" | keyof DiscoveryLinkGroups, string>> = {
  fr: { title: "Explorer Pratiqo", cities: "Tuteurs par ville", subjects: "Cours populaires", languages: "Langues avec YoPratiqo", guides: "Liens utiles" },
  en: { title: "Explore Pratiqo", cities: "Tutors by city", subjects: "Popular lessons", languages: "Languages with YoPratiqo", guides: "Useful links" },
  es: { title: "Explorar Pratiqo", cities: "Tutores por ciudad", subjects: "Clases populares", languages: "Idiomas con YoPratiqo", guides: "Enlaces útiles" },
};

export async function SiteDiscoveryLinks({ locale = SITE_DEFAULT_LOCALE }: { locale?: Locale }) {
  let localEntries: LocalDiscoverySitemapEntry[] = [];
  try {
    localEntries = await fetchLocalDiscoverySitemapEntries();
  } catch {
    // Supply data unavailable: still link the static landings and languages.
  }
  const groups = buildDiscoveryLinkGroups(localEntries, locale);
  const heading = HEADINGS[locale];
  const columns = (["cities", "subjects", "languages", "guides"] as const).filter(key => groups[key].length > 0);
  if (columns.length === 0) return null;

  return (
    <nav aria-label={heading.title} className="border-t border-[#E8E6DF] bg-white">
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 text-sm sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] sm:px-6">
        {columns.map(key => (
          <div key={key}>
            <h2 className="mb-2 font-semibold text-[#2C2C2A]">{heading[key]}</h2>
            <ul className="space-y-1">
              {groups[key].map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-teal-700 hover:underline">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
