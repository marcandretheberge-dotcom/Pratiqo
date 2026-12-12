import type { Metadata } from "next";
import { TripMapDemo } from "@/components/yo/trips/TripMapDemo";
import { getYoLocale } from "@/lib/yo/localize";
import "@/components/yo/trips/tripMap.css";

export const metadata: Metadata = {
  title: "Carte de voyage · démonstration | YoPratiqo",
  robots: { index: false, follow: false },
};

export default async function TripMapDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  return <TripMapDemo locale={getYoLocale((await searchParams).lang)} />;
}
