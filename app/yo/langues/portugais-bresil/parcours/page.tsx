import type { Metadata } from "next";
import { GermanCourseDashboard } from "@/components/yo/german/GermanCourseDashboard";
import {
  portugueseCatalog,
  portugueseSources,
  portugueseCourseUnits,
  portugueseFinal,
  portugueseCultureFinal,
  portugueseExtendedFinal,
} from "@/lib/yo/portuguese/courseData";
import { portugueseAudioPaths } from "@/lib/yo/portuguese/courseAudio.server";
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
      fr: "Portugais du Brésil · Premiers pas avec Yoppo | YoPratiqo",
      en: "Brazilian Portuguese · First steps with Yoppo | YoPratiqo",
      es: "Portugués de Brasil · Primeros pasos con Yoppo | YoPratiqo",
    }[locale],
    robots: { index: false, follow: false },
  };
}
export default async function PortugueseCoursePage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <GermanCourseDashboard
      locale={getYoLocale((await searchParams).lang)}
      catalog={portugueseCatalog}
      sources={portugueseSources}
      audioReady={[
        ...portugueseCourseUnits,
        portugueseFinal,
        portugueseCultureFinal,
        portugueseExtendedFinal,
      ].every(content => {
        const paths = portugueseAudioPaths(content);
        return foundationPlaybackTexts(content).every(text => Boolean(paths[text]));
      })}
    />
  );
}
