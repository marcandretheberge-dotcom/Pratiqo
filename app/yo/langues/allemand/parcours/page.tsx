import type { Metadata } from "next";
import { GermanCourseDashboard } from "@/components/yo/german/GermanCourseDashboard";
import {
  germanCatalog,
  germanSources,
  germanCourseUnits,
  germanFinal,
  germanCultureFinal,
  germanExtendedFinal,
} from "@/lib/yo/german/courseData";
import { germanAudioPaths } from "@/lib/yo/german/courseAudio.server";
import { foundationPlaybackTexts } from "@/lib/yo/foundations/audio.server";
import { getYoLocale } from "@/lib/yo/localize";
type Query = { lang?: string | string[] };
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Query>;
}): Promise<Metadata> {
  const locale = getYoLocale((await searchParams).lang);
  return {
    title: {
      fr: "Allemand · Premiers pas avec Yoppo | YoPratiqo",
      en: "German · First steps with Yoppo | YoPratiqo",
      es: "Alemán · Primeros pasos con Yoppo | YoPratiqo",
    }[locale],
    robots: { index: false, follow: false },
  };
}
export default async function GermanCoursePage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <GermanCourseDashboard
      locale={getYoLocale((await searchParams).lang)}
      catalog={germanCatalog}
      sources={germanSources}
      audioReady={[
        ...germanCourseUnits,
        germanFinal,
        germanCultureFinal,
        germanExtendedFinal,
      ].every(content => {
        const paths = germanAudioPaths(content);
        return foundationPlaybackTexts(content).every(text => Boolean(paths[text]));
      })}
    />
  );
}
