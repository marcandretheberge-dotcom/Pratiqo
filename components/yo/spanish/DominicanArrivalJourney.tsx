import { RecordedArrivalJourney } from "../shared/RecordedArrivalJourney";
import { arrivalListeningScenes } from "@/lib/yo/dominicanArrivalListening";
import { lstr } from "@/lib/yo/localize";
import { bookmarkKey, countryPath, journeyLine, journeyRounds } from "@/lib/yo/spanish/dominicanJourney";
import type { ArrivalStop, ArrivalStage, RecordedArrival } from "@/lib/yo/shared/recordedArrival";
import type { YoLocale } from "@/lib/yo/types";

function stage(id:ArrivalStop, image:string):ArrivalStage {
  const scene=arrivalListeningScenes[id], rounds=journeyRounds(scene);
  const clips:ArrivalStage["clips"]={};
  for(const text of rounds.flatMap(r=>[r.cue,r.answer])) {
    const line=text && journeyLine(scene,text);
    if(text && line) clips[text]=line;
  }
  return {title:scene.title,goal:scene.goal,lines:scene.lines,rounds,clips,image};
}
const journey:RecordedArrival={
  language:"es",speechLocale:"es-DO",bookmarkKey,home:countryPath,
  country:lstr("République dominicaine","Dominican Republic","República Dominicana"),place:lstr("Santo Domingo","Santo Domingo","Santo Domingo"),
  finish:lstr("Tu as trouvé un taxi, présenté ton passeport et demandé le mot de passe du wifi.","You found a taxi, showed your passport and asked for the Wi-Fi password.","Encontraste un taxi, mostraste tu pasaporte y pediste la contraseña del wifi."),
  cover:"/images/yo/voyage/do/map-dominican-republic.webp",coverAlt:lstr("Carte de la République dominicaine","Map of the Dominican Republic","Mapa de la República Dominicana"),
  stages:{airport:stage("airport","/images/yo/voyage/do/hero-dominican-republic.webp"),hotel:stage("hotel","/images/yo/voyage/do/conversation-hotel-checkin.webp")},
};
export function DominicanArrivalJourney({locale}:{locale:YoLocale}) {
  return <RecordedArrivalJourney locale={locale} journey={journey}/>;
}
