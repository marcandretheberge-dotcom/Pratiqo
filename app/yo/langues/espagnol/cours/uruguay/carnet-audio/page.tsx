import type { Metadata } from "next";
import { MontevideoGuidePreview } from "@/components/yo/spanish/MontevideoGuidePreview";
import { getYoLocale } from "@/lib/yo/localize";

export const metadata: Metadata = { title: "Montevideo · Valeria | YoPratiqo", robots: {index:false,follow:true} };
export default async function AudioNotebook({searchParams}:{searchParams:Promise<{lang?:string|string[]}>}) {
  return <MontevideoGuidePreview learner locale={getYoLocale((await searchParams).lang)}/>;
}
