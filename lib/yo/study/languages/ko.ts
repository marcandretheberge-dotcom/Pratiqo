import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "다음 열차는 삼십 분 늦게 출발해요.",
    reply: "다섯 시에 갈아타야 해요. 다른 방법이 있을까요?",
    grammarCue: "기차가 늦어요. 다음 기차를 못 타요.",
    grammarAnswer: "기차가 늦으면 다음 기차를 못 타요.",
    grammarNote: lstr("늦다 prend -으면 pour poser une condition. La conséquence vient ensuite.", "Add -으면 to 늦다 to make the delay a condition. The consequence comes next.", "Añade -으면 a 늦다 para plantear una condición. Después viene la consecuencia."),
    terms: ["환승", "승강장", "지연"],
    vocabAnswer: "열차가 지연됐어요. 갈아탈 기차는 어느 승강장에서 출발해요?",
    travelAnswer: "이 표로 다음 기차를 탈 수 있어요?",
  },
  hotel: {
    speaker: "손님 예약은 내일부터인데요.",
    reply: "확인 메일에는 오늘부터라고 되어 있어요. 오늘 묵을 수 있는 방이 있을까요?",
    grammarCue: "예약을 확인해요.",
    grammarAnswer: "예약을 확인해 주시겠어요?",
    grammarNote: lstr("확인해 주시겠어요? demande à la personne de vérifier la réservation pour toi.", "확인해 주시겠어요? politely asks the listener to check something for you.", "확인해 주시겠어요? pide cortésmente que la otra persona compruebe algo por ti."),
    terms: ["예약 확인서", "빈방", "하룻밤"],
    vocabAnswer: "여기 예약 확인서가 있어요. 하룻밤 묵을 빈방이 있나요?",
    travelAnswer: "방이 준비될 때까지 짐을 어디에 맡길 수 있어요?",
  },
  bag: {
    speaker: "잃어버린 가방은 어떻게 생겼어요?",
    reply: "남색 가방인데 지퍼가 고장 났고 안에 공책이 있어요. 찾으면 어디로 받으러 가면 돼요?",
    grammarCue: "버스를 기다려요. 가방이 없다는 걸 알아차려요.",
    grammarAnswer: "버스를 기다리다가 가방이 없다는 걸 알아차렸어요.",
    grammarNote: lstr("-다가 relie l’action en cours au moment où la personne remarque l’absence du sac.", "-다가 connects the ongoing activity with the moment the speaker noticed the bag was missing.", "-다가 enlaza la acción en curso con el momento en que se nota que falta la maleta."),
    terms: ["앞주머니", "지퍼", "수하물표"],
    vocabAnswer: "앞주머니 지퍼가 고장 났어요. 수하물표에 제 이름이 있어요.",
    travelAnswer: "가방 분실 신고는 어디에서 해요? 나중에 분실물 센터에 어떻게 연락해요?",
  },
} satisfies LanguageMaterial;
