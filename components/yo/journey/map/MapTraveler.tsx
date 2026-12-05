"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useMapReducedMotion } from "./useMapReducedMotion";
import { CompanionAvatar } from "@/components/companion/CompanionAvatar";
import type { YoLocale } from "@/lib/yo/types";
import { approvedRoad, roadPoint, transitAt, type MapRoad, type TravelMode } from "./roadGeometry";
import { MapYoppo } from "./MapYoppo";
import { travelerStyles } from "./travelerStyles";

/** Cosmetic position only. Retargeting never writes the learner's progress. */
export function MapTraveler({ index, locale, active = true, road = approvedRoad, initialPosition, onPosition, accessory, pose = "walking", modes }: {
  index: number; locale: YoLocale; active?: boolean; road?: MapRoad; initialPosition?: number;
  onPosition?: (position: number) => void;
  accessory?: ReactNode; pose?: "walking" | "riding"; modes?:readonly TravelMode[];
}) {
  const position = useMotionValue(Math.max(0, initialPosition ?? index));
  const left = useTransform(position, value => `${roadPoint(value, road)[0] / road.width * 100}%`);
  const top = useTransform(position, value => `${roadPoint(value, road)[1] / road.height * 100}%`);
  const reduce = useMapReducedMotion();
  const [animating, setAnimating] = useState(false);
  const walking = animating && active && !reduce;
  const [facing, setFacing] = useState<"left" | "right">(()=>{
    const at=Math.max(0,initialPosition??index);
    return modes && roadPoint(at+.1,road)[0]<roadPoint(at,road)[0]?"left":"right";
  });
  const [transport,setTransport]=useState(()=>transitAt(initialPosition??index,index,modes));
  const currentMode=useRef(transport);
  const lastX = useRef(roadPoint(Math.max(0, initialPosition ?? index), road)[0]);

  useMotionValueEvent(position, "animationStart", () => setAnimating(true));
  useMotionValueEvent(position, "animationComplete", () => setAnimating(false));
  useMotionValueEvent(position, "animationCancel", () => setAnimating(false));

  useMotionValueEvent(position, "change", value => {
    const mode=transitAt(value,index,modes);
    if(mode!==currentMode.current){currentMode.current=mode;setTransport(mode);}
    const x = roadPoint(value, road)[0];
    if (Math.abs(x - lastX.current) > .1) setFacing(x > lastX.current ? "right" : "left");
    lastX.current = x;
    onPosition?.(value);
  });

  useEffect(() => {
    if (!active || index < 0 || index > road.segments.length) return;
    const from = position.get();
    if (reduce || Math.abs(from - index) < .001) {
      position.set(index); return;
    }
    // Stopping preserves the actual on-screen point, not the previous destination.
    const travel = animate(position, index, {
      duration: Math.max(.2, Math.abs(index - from) * 2.1), ease: "linear",
    });
    return () => travel.stop();
  }, [index, active, reduce, position, road]);

  if (index < 0) return null;
  const label = transport==="rail"?{fr:"Yoppo voyage en train",en:"Yoppo is travelling by train",es:"Yoppo viaja en tren"}[locale]:
    transport==="flight"?{fr:"Yoppo voyage en avion",en:"Yoppo is flying",es:"Yoppo viaja en avión"}[locale]:
    transport==="ferry"?{fr:"Yoppo traverse en bateau",en:"Yoppo is crossing by ferry",es:"Yoppo cruza en barco"}[locale]:{
    fr: walking ? pose === "riding" ? "Yoppo roule vers la ville choisie" : "Yoppo rejoint la ville choisie" : "Yoppo t'attend",
    en: walking ? pose === "riding" ? "Yoppo is riding to your city" : "Yoppo is walking to your city" : "Yoppo awaits",
    es: walking ? pose === "riding" ? "Yoppo va en scooter hacia tu ciudad" : "Yoppo camina hacia tu ciudad" : "Yoppo te espera",
  }[locale];
  return <motion.div data-yoppo-traveler data-destination-index={index} data-transport={modes?transport:undefined} data-motion={walking && transport==="walk" ? "walking" : "idle"}
    data-facing={facing} data-pose={transport==="walk"?pose:"walking"} data-active={active} data-reduced={reduce} className="yo-map-companion" initial={false} style={{ left, top }} role="img" aria-label={label}>
    <style>{travelerStyles}</style>
    <div className="yo-map-rig"><MapYoppo/>{transport==="walk"&&accessory}
      {transport!=="walk"&&<svg aria-hidden="true" className="yo-map-craft" viewBox="0 0 88 34">
        {transport==="rail"?<><path d="M4 6h56q13 0 22 14v6H4Z" fill="#386978" stroke="#294b54" strokeWidth="2"/><path d="M9 10h47v6H9zm53 0q7 1 11 7H62Z" fill="#e6f1e2"/><path d="M6 21h71" stroke="#edb16d" strokeWidth="3"/><path d="M13 28h10m36 0h10" stroke="#364e50" strokeWidth="4"/></>:
         transport==="ferry"?<><path d="M5 12h78L69 28H20Z" fill="#336878" stroke="#234e5e" strokeWidth="2"/><path d="M8 15h69" stroke="#f8d390" strokeWidth="4"/><path d="M61 10V1m0 0 11 3 -11 3" fill="#be6c50" stroke="#785748"/></>:
          <path d="M4 19l3 -12 9 7 20 1 -8 -14 8 1 19 13h17q14 0 14 5 0 5 -16 5H54L36 33l-9 -1 11 -8 -23 -1Z" fill="#fff0cb" stroke="#426d74" strokeWidth="2.5"/>}
      </svg>}</div>
    <span className="yo-map-avatar-fallback" aria-hidden><CompanionAvatar visualId="travel" state="map" locale={locale} size="sm" compact/></span>
  </motion.div>;
}
