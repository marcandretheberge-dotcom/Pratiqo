import { notFound } from "next/navigation";
import { RecordedArrivalJourney } from "@/components/yo/shared/RecordedArrivalJourney";
import { koreanArrival } from "@/lib/yo/korean/arrivalJourney";
import { getYoLocale } from "@/lib/yo/localize";
import { arrivalPreviewEnabled } from "@/lib/yo/shared/arrivalPreviewEnabled";

export const metadata = { title:"인천 → 서울 · YoPratiqo", robots:{index:false,follow:false} };
export default async function KoreanArrivalPage({searchParams}:{searchParams:Promise<{lang?:string|string[]}>}) {
  if(!arrivalPreviewEnabled()) notFound();
  return <RecordedArrivalJourney locale={getYoLocale((await searchParams).lang)} journey={koreanArrival}/>;
}
