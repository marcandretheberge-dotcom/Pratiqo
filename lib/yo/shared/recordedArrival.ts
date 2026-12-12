import type { YoLocalizedString } from "../types";
import type { TapRound } from "../practice/tapRounds";

export const stops = ["airport", "hotel"] as const;
export type ArrivalStop = typeof stops[number];
export type Bookmark = {stop: ArrivalStop; phase: "dialogue" | "practice" | "done"; line: number};
export const departure: Bookmark = {stop:"airport", phase:"dialogue", line:0};
export type Clip = {id:string; target:string; audioSrc:string};
export type RecordedLine = Clip & {speaker:YoLocalizedString; translation:YoLocalizedString};
export type ArrivalStage = {
  title:YoLocalizedString; goal:YoLocalizedString; image:string;
  credit?:{author:string;source:string;license:string;url:string};
  lines:RecordedLine[]; rounds:TapRound[]; clips:Record<string,Clip>;
  readings?:Record<string,string>;
};
export type RecordedArrival = {
  language:string; speechLocale:string; bookmarkKey:string; home:string;
  country:YoLocalizedString; place:YoLocalizedString; finish:YoLocalizedString;
  cover:string; coverAlt:YoLocalizedString; stages:Record<ArrivalStop,ArrivalStage>;
};
export function restoreArrival(raw:string|null, scenes:Record<ArrivalStop,{lines:readonly unknown[]}>):Bookmark {
  try {
    const p = JSON.parse(raw ?? "null") as Bookmark | null;
    if (p && stops.includes(p.stop) && Number.isInteger(p.line) && p.line >= 0 &&
      p.line < scenes[p.stop].lines.length &&
      (p.phase === "dialogue" || p.phase === "practice" || (p.phase === "done" && p.stop === "hotel"))) {
      return {stop:p.stop, phase:p.phase, line:p.line};
    }
  } catch { /* A corrupt bookmark must not prevent departure. */ }
  return {...departure};
}
