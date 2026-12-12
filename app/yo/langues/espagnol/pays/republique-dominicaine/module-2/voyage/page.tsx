import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DominicanArrivalJourney } from "@/components/yo/spanish/DominicanArrivalJourney";
import { getYoLocale } from "@/lib/yo/localize";
import { dominicanJourneyPreviewEnabled } from "@/lib/yo/spanish/dominicanJourneyPreview";

export const metadata: Metadata = { title: "Santo Domingo · YoPratiqo", robots: { index: false, follow: false } };
export default async function ArrivalJourneyPage({searchParams}: {searchParams: Promise<{lang?: string | string[]}>}) {
  if (!dominicanJourneyPreviewEnabled()) notFound();
  return <DominicanArrivalJourney locale={getYoLocale((await searchParams).lang)}/>;
}
