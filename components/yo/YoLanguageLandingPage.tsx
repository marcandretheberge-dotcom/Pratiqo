import Link from "next/link";
import { YoAppHeader } from "./YoAppHeader";
import { YoLegalDisclaimer } from "./YoLegalDisclaimer";
import { YoDocumentLanguage } from "./YoDocumentLanguage";
import { YoLanguageBadge } from "./YoLanguageBadge";
import { StudyLinks } from "./study/StudyLinks";
import { CourseStartAction } from "./study/StudyBookmark";
import { SITE_URL } from "@/lib/seo/site";
import { buildYopratiqoCourseSchema } from "@/lib/seo/yopratiqoCourseSchema";
import { serializeJsonLd } from "@/lib/seo/jsonLd";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { learningLanguageId } from "@/lib/yo/config/languages";
import { yoPublicCatalog } from "@/lib/yo/publicCatalog";
import { canInjectYoPratiqoCourseSchema, type YoPratiqoModuleConfig } from "@/lib/yo/yopratiqoProductConfig";
import type { YoPratiqoLandingContent } from "@/lib/yo/yopratiqoLandingContent";
import type { YoLocale, YoLocalizedString } from "@/lib/yo/types";

const INTRO_CTA = lstr("Commencer l’intro gratuite", "Start the free intro", "Empezar la intro gratis");
const INFO = lstr("À propos du cours", "About the course", "Acerca del curso");
const TEACHER = lstr("Trouver un professeur sur Pratiqo", "Find a teacher on Pratiqo", "Buscar un profesor en Pratiqo");
export function YoLanguageLandingPage({
  locale,
  moduleConfig,
  content,
  entryHref,
  entryCta,
  entryBadge,
  languageLabelOverride,
}: {
  locale: YoLocale;
  moduleConfig: YoPratiqoModuleConfig;
  content: YoPratiqoLandingContent;
  /** A complete course may follow its retained orientation intro. */
  entryHref?: string;
  entryCta?: YoLocalizedString;
  entryBadge?: YoLocalizedString;
  languageLabelOverride?: YoLocalizedString;
}) {
  const catalog = yoPublicCatalog.find(course => course.slug === moduleConfig.slug);
  const introHref = buildYoLocaleHref(moduleConfig.introRoute, locale);
  const primaryHref = buildYoLocaleHref(entryHref ?? moduleConfig.introRoute, locale);
  const localizedTeacherUrl = buildYoLocaleHref(moduleConfig.teacherSearchUrl, locale);
  const shouldInjectCourseSchema = canInjectYoPratiqoCourseSchema(moduleConfig);
  const courseSchema = shouldInjectCourseSchema
    ? buildYopratiqoCourseSchema({
        name: t(content.heroTitle, locale),
        description: t(content.heroSubtitle, locale),
        url: `${SITE_URL}${buildYoLocaleHref(moduleConfig.landingRoute, locale)}`,
        inLanguage: moduleConfig.inLanguage,
        educationalLevel: moduleConfig.educationalLevel,
        isAccessibleForFree: moduleConfig.isAccessibleForFree,
        teaches: content.learnBullets.map(item => t(item, locale)),
      })
    : null;

  const languageLabel = t(
    languageLabelOverride ?? lstr(moduleConfig.languageLabelFr, moduleConfig.languageLabelEn),
    locale,
  );

  const shortDescription = t(entryBadge ?? catalog?.detail ?? content.introCardBody, locale);

  const primaryLabel = entryCta ?? (primaryHref === introHref ? INTRO_CTA : undefined);

  return <div lang={locale} className="product-course">
    <YoDocumentLanguage locale={locale} />
    {courseSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(courseSchema) }} />}
    <YoAppHeader locale={locale} backHref={buildYoLocaleHref("/yo/langues", locale)}
      backLabel={t(lstr("Langues", "Languages", "Idiomas"), locale)} title={languageLabel}
      selectorPath={moduleConfig.landingRoute} availableLocales={catalog?.presentationLocales} surfaceId={moduleConfig.slug + "-landing"} />
    <main id="main-content" className="product-course-content">
      {catalog && <div className="mb-5" aria-hidden="true"><YoLanguageBadge language={catalog.badge} size="sm" ariaLabel={languageLabel}/></div>}
      <h1>{t(content.heroTitle, locale)}</h1>
      <p className="mt-3 text-base text-[var(--product-muted)]">{shortDescription}</p>
      <div className="yo-course-actions">
        <CourseStartAction language={learningLanguageId(moduleConfig.inLanguage)} locale={locale}
          entryHref={primaryHref} courseName={languageLabel}
          startLabel={primaryLabel && t(primaryLabel, locale)} />
      </div>
      <StudyLinks language={moduleConfig.inLanguage} locale={locale} showResume={false}/>
      <details className="product-disclosure">
        <summary>{t(INFO, locale)}</summary>
        <div className="product-course-support">
          <p>{t(content.heroSubtitle, locale)}</p>
          <ul className="list-disc space-y-1 pl-5">{content.learnBullets.map(item => <li key={item.fr}>{t(item, locale)}</li>)}</ul>
          {primaryHref !== introHref && <Link href={introHref}>{t(INTRO_CTA, locale)}</Link>}
          <Link href={localizedTeacherUrl}>{t(TEACHER, locale)}</Link>
          <YoLegalDisclaimer locale={locale}/>
        </div>
      </details>
    </main>
  </div>;
}
