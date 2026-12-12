import { lstr as L } from "../localize";
import type { YoLocalizedString } from "../types";
import type { TapRound } from "../practice/tapRounds";
import type { ArrivalStage, ArrivalStop, RecordedArrival, RecordedLine } from "../shared/recordedArrival";
import script from "./arrival-lines.json";
import { readingsFor } from "./readings";

const root = "/images/yo/voyage/ko";
const home = "/yo/langues/coreen/parcours";
export const arrivalPath = home + "/arrivee";
const traveller = L("Minseo · ton rôle","Minseo · your role","Minseo · tu papel");
const staff = {
  airport:L("Agent d’accueil","Information desk","Agente de información"),
  hotel:L("Réception de l’hôtel","Hotel receptionist","Recepción del hotel")
};
type Choice = {cue?:number; prompt:YoLocalizedString; answer:string; alternatives:[string,string]; voice:number};
function stage(id:ArrivalStop, title:YoLocalizedString, goal:YoLocalizedString, make:(lines:RecordedLine[])=>Choice[]):ArrivalStage {
  const lines = script.filter(line=>line.id.startsWith(id+"-")).map(line=>({
    id:line.id,target:line.ko,translation:line.translation,speaker:line.role==="traveller"?traveller:staff[id],
    audioSrc:"/audio/yo/ko/arrival-v1/"+line.id+".mp3",
  }));
  const clips:ArrivalStage["clips"]=Object.fromEntries(lines.map(line=>[line.target,line]));
  const rounds:TapRound[]=make(lines).map(({cue,prompt,answer,alternatives,voice})=>{
    clips[answer]=lines[voice];
    return {kind:"quiz",cue:cue===undefined?undefined:lines[cue].target,prompt,answer,alternatives};
  });
  return {title,goal,image:root+"/"+id+".webp",lines,rounds,clips,
    readings:readingsFor(rounds,lines.map(line=>line.target)),
    credit:id==="airport" ? {author:"Arne Müseler / arne-mueseler.com",source:"https://commons.wikimedia.org/wiki/File:Incheon_International_Airport_Terminal_1_Arrival.jpg",license:"CC BY-SA 3.0 DE",url:"https://creativecommons.org/licenses/by-sa/3.0/de/"}:
      {author:"Cmhcjj",source:"https://commons.wikimedia.org/wiki/File:Millennium_Seoul_Hilton_Atrium.jpg",license:"CC BY-SA 4.0",url:"https://creativecommons.org/licenses/by-sa/4.0/"}};
}
export const koreanArrival:RecordedArrival={
  language:"ko",speechLocale:"ko-KR",bookmarkKey:"yo:preview:ko:arrival:v1",home,
  country:L("Cours de coréen","Korean course","Curso de coreano"),place:L("Incheon → Séoul","Incheon → Seoul","Incheon → Seúl"),
  finish:L("Tu as demandé ton chemin, retrouvé ta réservation et compris l’heure du petit-déjeuner.","You asked for directions, checked in and understood the breakfast time.","Pediste indicaciones, confirmaste tu reserva y entendiste a qué hora empieza el desayuno."),
  cover:root+"/arrival-route.svg",coverAlt:L("Itinéraire illustré de l’aéroport d’Incheon à Séoul","Illustrated route from Incheon Airport to Seoul","Ruta ilustrada del aeropuerto de Incheon a Seúl"),
  stages:{
    airport:stage("airport",L("À la sortie d’Incheon","Arriving at Incheon","Llegada a Incheon"),
      L("Tu viens d’atterrir. Avec Minseo, trouve la sortie, puis le bus pour Séoul.","You’ve just landed. Join Minseo to find the exit, then the bus to Seoul.","Acabas de aterrizar. Con Minseo, encuentra la salida y luego el autobús a Seúl."), a=>[
        {prompt:L("Attire poliment l’attention de l’agent et demande où est la sortie.","Get the agent’s attention politely and ask where the exit is.","Llama la atención del agente con cortesía y pregunta dónde está la salida."),answer:a[0].target,voice:0,alternatives:[a[2].target,a[4].target]},
        {cue:1,prompt:L("Pour trouver la sortie, tu tournes de quel côté ?","Which way do you turn to find the exit?","¿Hacia qué lado giras para encontrar la salida?"),answer:"오른쪽",voice:1,alternatives:["왼쪽","뒤쪽"]},
        {prompt:L("Tu as trouvé la sortie. Demande maintenant où prendre le bus de l’aéroport.","You’ve found the exit. Now ask where to catch the airport bus.","Ya encontraste la salida. Pregunta ahora dónde tomar el autobús del aeropuerto."),answer:a[2].target,voice:2,alternatives:[a[0].target,a[4].target]},
        {cue:3,prompt:L("Une fois dehors, de quel côté vas-tu pour le bus ?","Once outside, which way do you go for the bus?","Una vez fuera, ¿hacia qué lado vas para tomar el autobús?"),answer:"왼쪽",voice:3,alternatives:["오른쪽","뒤쪽"]},
      ]),
    hotel:stage("hotel",L("Ta clé à Séoul","Your key in Seoul","Tu llave en Seúl"),
      L("À la réception, tu es Kim Minseo. Tu as réservé deux nuits et tu veux connaître l’heure du petit-déjeuner.","At reception, you’re Kim Minseo. You’ve booked two nights and want to know when breakfast starts.","En recepción eres Kim Minseo. Reservaste dos noches y quieres saber a qué hora empieza el desayuno."), a=>[
        {cue:0,prompt:L("Confirme ta réservation pour deux nuits.","Confirm your two-night reservation.","Confirma tu reserva de dos noches."),answer:a[1].target,voice:1,alternatives:[a[3].target,a[5].target]},
        {cue:2,prompt:L("La réservation est au nom de Kim Minseo. Réponds à la réception.","The booking is under Kim Minseo. Give the receptionist your name.","La reserva está a nombre de Kim Minseo. Responde en recepción."),answer:a[3].target,voice:3,alternatives:[a[1].target,a[5].target]},
        {cue:4,prompt:L("Tu as ta clé. Demande à quelle heure commence le petit-déjeuner.","You have your key. Ask what time breakfast starts.","Ya tienes la llave. Pregunta a qué hora empieza el desayuno."),answer:a[5].target,voice:5,alternatives:[a[1].target,a[3].target]},
        {cue:6,prompt:L("Quelle heure notes-tu pour le petit-déjeuner ?","What time do you note down for breakfast?","¿Qué hora anotas para el desayuno?"),answer:"07:00",voice:6,alternatives:["09:00","19:00"]},
      ])
  }
};
