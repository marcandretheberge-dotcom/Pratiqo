import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getYoLocale } from "@/lib/yo/localize";
import { MontevideoGuidePreview } from "@/components/yo/spanish/MontevideoGuidePreview";

export const metadata: Metadata = { title: "Montevideo · Valeria | YoPratiqo", robots: { index: false, follow: false } };
export default async function Preview({searchParams}:{searchParams:Promise<{lang?:string|string[]}>}) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return <MontevideoGuidePreview locale={getYoLocale((await searchParams).lang)}/>;
}
