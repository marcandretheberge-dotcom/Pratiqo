import Image from "next/image";
import Link from "next/link";
import { JourneyLink } from "@/components/yo/JourneyLink";
import { ArrowRight } from "lucide-react";
import { buildYoLocaleHref, lstr, t } from "@/lib/yo/localize";
import { destinations, mapPath, type Destination } from "@/lib/yo/spanish/destinations";
import type { YoLocale } from "@/lib/yo/types";
import { DOMINICAN_RD_ROUTES, type DominicanRdCourseProgress } from "@/lib/yopratiqo/dominicanRepublicCourseProgress";

const paidCourses: ReadonlyArray<{ id: Destination; href: string }> = [
  { id: "uruguay", href: mapPath("uruguay") },
  { id: "republique-dominicaine", href: DOMINICAN_RD_ROUTES.courseHome },
];

const title = lstr("Choisis ta destination", "Choose your destination", "Elige tu destino");
const resume = lstr("Reprendre ma leçon en République dominicaine", "Resume my Dominican Republic lesson", "Retomar mi lección de República Dominicana");

export function PaidSpanishCourses({ locale, progress, heading: Heading = "h1" }: {
  locale: YoLocale;
  progress: DominicanRdCourseProgress;
  heading?: "h1" | "h2";
}) {
  return (
    <section className="es-journey-options" aria-labelledby="yo-paid-title" data-testid="yo-paid-courses">
      <Heading id="yo-paid-title" className="mb-4 font-yo-app-display text-2xl leading-[1.2] tracking-normal text-[#173e33] dark:text-[#f4f7f5]">
        {t(title, locale)}
      </Heading>
      <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2">
        {paidCourses.map(({ id, href }) => {
          const course = destinations[id];
          return (
            <li key={id} className="min-w-0">
              <JourneyLink href={buildYoLocaleHref(href, locale)} data-testid={`yo-course-${id}`}
                className="group flex h-full min-h-26 items-center overflow-hidden rounded-2xl border border-[#d6ded6] bg-[#fffdf8] text-[#173e33] hover:border-[#729585] focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex-col sm:items-stretch">
                <Image src={course.cover} alt="" width={700} height={420} sizes="(min-width: 640px) 29rem, 30vw"
                  loading="eager" className="h-auto w-[30%] shrink-0 self-stretch object-cover sm:h-40 sm:w-full" />
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-3 sm:px-5">
                  <span className="min-w-0">
                    <strong className="block text-[17px] leading-tight [overflow-wrap:anywhere] sm:text-xl">{t(course.name, locale)}</strong>
                    <span className="mt-1 block text-sm text-[#53685f]">{course.city}</span>
                  </span>
                  <ArrowRight size={19} aria-hidden className="shrink-0 text-[#195c45]" />
                </span>
              </JourneyLink>
            </li>
          );
        })}
      </ul>
      {progress.completedModuleIds.length > 0 && !progress.courseComplete && (
        <Link href={buildYoLocaleHref(progress.continueHref, locale)} data-testid="yo-resume-dominican"
          className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#195c45] dark:text-[#96e2bd] underline underline-offset-4">
          {t(resume, locale)}
        </Link>
      )}
    </section>
  );
}
