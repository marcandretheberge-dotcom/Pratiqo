import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { dominicanRepublicA1 } from "@/lib/yo/dominicanRepublicA1";
import { buildYoLocaleHref, formatYoPrice, lstr, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";
import { isYoPremiumModuleCheckoutEnabled } from "@/lib/yo/yopratiqoProductConfig";
import { DOMINICAN_RD_ROUTES, type DominicanRdCourseProgress } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";

const copy = {
  subject: lstr("Espagnol de voyage", "Travel Spanish", "Español para viajar"),
  destination: lstr("République dominicaine", "Dominican Republic", "República Dominicana"),
  lesson: lstr("Commencer la leçon gratuite", "Start the free lesson", "Empezar la lección gratuita"),
  resume: lstr("Reprendre ma leçon", "Resume my lesson", "Retomar mi lección"),
  review: lstr("Revoir le parcours", "Review my course", "Repasar mi curso"),
  full: lstr("Voir le cours complet", "View full course", "Ver el curso completo"),
  closed: lstr("Inscriptions fermées", "Enrollment closed", "Inscripciones cerradas"),
};

export function DominicanCourseEntry({ locale, progress }: { locale: YoLocale; progress: DominicanRdCourseProgress }) {
  const course = dominicanRepublicA1.module;
  const action = progress.courseComplete ? copy.review : progress.nextStepId === "intro" ? copy.lesson : copy.resume;
  return (
    <section aria-labelledby="yo-course-destination" data-testid="yo-featured-course-entry"
      className="grid overflow-hidden rounded-3xl border border-[#e1ded3] bg-[#fffdf7] text-[#173e33] md:grid-cols-2">
      {course.heroImagePath && <Image src={course.heroImagePath} alt="" width={1200} height={700}
        sizes="(min-width: 768px) 30rem, 100vw" loading="eager"
        className="h-[clamp(8rem,23svh,13rem)] w-full object-cover md:order-last md:h-full" />}
      <div className="min-w-0 p-5 sm:p-8 md:self-center">
        <p className="text-sm font-semibold text-[#42695a]">{t(copy.subject, locale)} · {course.cefrLevel}</p>
        <h1 id="yo-course-destination" className="mt-2 font-yo-app-display text-[clamp(2.1rem,6vw,3.7rem)] leading-[1.03] tracking-tight">{t(copy.destination, locale)}</h1>
        <Link href={buildYoLocaleHref(progress.continueHref, locale)} data-testid="yo-featured-lesson"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#10583f] px-4 py-3 text-center font-bold text-white hover:bg-[#0b4531] focus-visible:outline-2 focus-visible:outline-offset-4 md:w-auto">
          {t(action, locale)} <ArrowRight size={18} aria-hidden />
        </Link>
        {!progress.courseComplete && <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
          <Link href={buildYoLocaleHref(DOMINICAN_RD_ROUTES.courseHome, locale)} data-testid="yo-full-course"
            className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-[#9caf9e] underline-offset-4">
            {t(copy.full, locale)}
          </Link>
          <span className="text-xs text-[#526458]">{isYoPremiumModuleCheckoutEnabled("dr-spanish-a1")
            ? formatYoPrice(course.priceCents, locale, course.currency) : t(copy.closed, locale)}</span>
        </div>}
      </div>
    </section>
  );
}
