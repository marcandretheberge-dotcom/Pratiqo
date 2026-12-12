import { notFound } from "next/navigation";
import { HangeulFirst } from "@/components/yo/korean/HangeulFirst";
import { RecordedArrivalJourney } from "@/components/yo/shared/RecordedArrivalJourney";
import { koreanArrival } from "@/lib/yo/korean/arrivalJourney";
import { getYoLocale } from "@/lib/yo/localize";
import { arrivalPreviewEnabled } from "@/lib/yo/shared/arrivalPreviewEnabled";

export const metadata = { title:"인천 → 서울 · YoPratiqo", robots:{index:false,follow:false} };
export default async function KoreanArrivalPage({searchParams}:{searchParams:Promise<{lang?:string|string[]}>}) {
  if(!arrivalPreviewEnabled()) notFound();
  const locale = getYoLocale((await searchParams).lang);
  return <HangeulFirst locale={locale}><RecordedArrivalJourney locale={locale} journey={koreanArrival}/></HangeulFirst>;
}
