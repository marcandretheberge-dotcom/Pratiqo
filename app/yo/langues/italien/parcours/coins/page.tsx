import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ItalyCoinsMap } from "@/components/yo/italian/coins/ItalyCoinsMap";
import { personalizedItalianCatalog } from "@/lib/yo/personalized/courseData";
import { showItalianCoins } from "@/lib/yo/italian/travel/pointStops";
import { getYoLocale } from "@/lib/yo/localize";

export const metadata: Metadata = { title: "Mon voyage en Italie · YoPratiqo", robots: { index: false, follow: false } };

/** Hidden: only local development or a build with NEXT_PUBLIC_YO_COINS_PREVIEW=italian. */
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  if (!showItalianCoins && process.env.NODE_ENV !== "development") notFound();
  const query = await searchParams;
  return <ItalyCoinsMap catalog={personalizedItalianCatalog} locale={getYoLocale(query.lang)} />;
}
