import { lstr } from "../localize";
import { tiles, wordRounds, type TapRound, type VocabularyCard } from "../practice/tapRounds";
import type { YoLocalizedString } from "../types";

type Text = YoLocalizedString;
type Exchange = { cue: string; prompt: Text; answer: string; alternatives: string[] };
type Stop = {
  id: string;
  title: Text;
  tip: Text;
  exchange: Exchange;
  pieces: string[];
  words: VocabularyCard[];
  checkpoint: Exchange;
};
const t = lstr;
const word = (term: string, fr: string, en: string, es: string): VocabularyCard => ({ term, meaning: t(fr, en, es) });
const question = (cue: string, prompt: Text, answer: string, ...alternatives: string[]): Exchange => ({ cue, prompt, answer, alternatives });

export const koreanStops: Stop[] = [
  {
    id: "hangeul", title: t("Lire une première enseigne", "Read your first sign", "Leer tu primer letrero"),
    tip: t("Une syllabe tient dans un bloc. Dans 문, ㅁ donne m, ㅜ donne u et ㄴ ferme la syllabe avec n : mun, « porte ».", "Each block is a syllable. In 문, ㅁ gives m, ㅜ gives u and ㄴ closes it with n: mun, “door”.", "Cada bloque es una sílaba. En 문, ㅁ aporta m, ㅜ aporta u y ㄴ la cierra con n: mun, «puerta»."),
    exchange: question("ㅁ + ㅜ + ㄴ", t("Quel mot verras-tu sur la porte ?", "Which word will you see on the door?", "¿Qué palabra verás en la puerta?"), "문", "물", "눈"),
    pieces: ["저", "문으로", "가세요."], words: [word("문","porte","door","puerta"),word("물","eau","water","agua"),word("눈","œil","eye","ojo")],
    checkpoint: question("ㅁ + ㅜ + ㄹ",t("Lis le bloc qui signifie « eau ».","Read the block meaning “water”.","Lee el bloque que significa «agua»."),"물","문","눈"),
  },
  {
    id: "rencontre", title: t("Faire connaissance à Séoul","Meet someone in Seoul","Conocer a alguien en Seúl"),
    tip: t("Ajoute 예요 après un nom qui finit par une voyelle, comme 민서예요. Après une consonne, utilise 이에요 : 학생이에요.","Use 예요 after a vowel, as in 민서예요. After a consonant use 이에요, as in 학생이에요.","Usa 예요 después de una vocal, como en 민서예요. Tras una consonante usa 이에요, como en 학생이에요."),
    exchange: question("이름이 뭐예요?",t("Présente-toi comme Minseo.","Introduce yourself as Minseo.","Preséntate como Minseo."),"저는 민서예요.","내일 만나요.","서울에 가요."),
    pieces: ["저는","캐나다","사람이에요."], words: [word("이름","nom","name","nombre"),word("학생","élève","student","estudiante"),word("친구","ami","friend","amigo")],
    checkpoint: question("학생이에요?",t("Confirme que tu es élève.","Confirm that you are a student.","Confirma que eres estudiante."),"네, 학생이에요.","네, 물이에요.","네, 문이에요."),
  },
  {
    id: "aeroport", title: t("Sortir de l’aéroport","Find the airport exit","Salir del aeropuerto"),
    tip: t("어디예요? demande où se trouve un lieu. 출구 signifie « sortie » et 입구 « entrée ».","어디예요? asks where something is. 출구 means exit and 입구 means entrance.","어디예요? pregunta dónde queda algo. 출구 significa salida e 입구 significa entrada."),
    exchange: question("도착했어요.",t("Demande où est la sortie.","Ask where the exit is.","Pregunta dónde está la salida."),"출구가 어디예요?","얼마예요?","몇 시예요?"),
    pieces: ["공항버스는","어디에서","타요?"], words: [word("출구","sortie","exit","salida"),word("입구","entrée","entrance","entrada"),word("공항","aéroport","airport","aeropuerto")],
    checkpoint: question("입구가 어디예요?",t("Qu’indique ton interlocuteur en disant « 이쪽이에요 » ?","What is the speaker pointing out with “이쪽이에요”?","¿Qué señala al decir «이쪽이에요»?"),"입구","공항버스","출구"),
  },
  {
    id: "metro", title: t("Changer de métro","Change subway lines","Hacer transbordo en metro"),
    tip: t("갈아타다 signifie changer de train ou de véhicule. Pour confirmer une ligne, ajoute 맞아요? après son numéro.","갈아타다 means to change trains or vehicles. To confirm a line, add 맞아요? after its number.","갈아타다 significa cambiar de tren o de vehículo. Añade 맞아요? después del número para confirmar la línea."),
    exchange: question("여기서 이 호선으로 갈아타세요.",t("Sur quelle ligne faut-il changer ?","Which line should you change to?","¿A qué línea debes cambiar?"),"2호선","1호선","3호선"),
    pieces: ["여기에서","갈아타면","돼요?"], words: [word("지하철","métro","subway","metro"),word("환승","correspondance","transfer","transbordo"),word("역","station","station","estación")],
    checkpoint: question("삼 호선으로 갈아타세요.",t("Trouve le numéro à suivre.","Find the line to follow.","Busca la línea que debes seguir."),"3호선","2호선","1호선"),
  },
  {
    id: "cafe", title: t("Commander au café","Order at a café","Pedir en una cafetería"),
    tip: t("잔 compte les tasses. Pour commander deux cafés, dis 커피 두 잔 주세요.","잔 counts cups. To order two coffees, say 커피 두 잔 주세요.","잔 cuenta las tazas. Para pedir dos cafés, di 커피 두 잔 주세요."),
    exchange: question("뭐 드릴까요?",t("Commande un thé.","Order one tea.","Pide un té."),"차 한 잔 주세요.","커피 두 잔 주세요.","물 세 병 주세요."),
    pieces: ["커피","두 잔","주세요."], words: [word("차","thé","tea","té"),word("커피","café","coffee","café"),word("우유","lait","milk","leche")],
    checkpoint: question("커피 세 잔 주세요.",t("Combien de cafés faut-il servir ?","How many coffees should be served?","¿Cuántos cafés hay que servir?"),"3","2","1"),
  },
  {
    id: "marche", title: t("Acheter des fruits","Buy fruit at the market","Comprar fruta en el mercado"),
    tip: t("개 sert à compter des objets. Pour le prix, demande 얼마예요? 원 désigne le won.","개 counts items. Ask 얼마예요? for the price. 원 stands for won.","개 cuenta objetos. Pregunta 얼마예요? para saber el precio. 원 significa won."),
    exchange: question("사과 두 개에 삼천 원이에요.",t("Combien coûtent les deux pommes ?","What is the price for both apples?","¿Cuánto cuestan las dos manzanas?"),"3,000원","2,000원","300원"),
    pieces: ["사과","두 개","주세요."], words: [word("사과","pomme","apple","manzana"),word("딸기","fraise","strawberry","fresa"),word("포도","raisin","grapes","uvas")],
    checkpoint: question("딸기 한 팩에 오천 원이에요.",t("Choisis le prix de la barquette.","Choose the price of the pack.","Elige el precio de la caja."),"5,000원","500원","50원"),
  },
  {
    id: "repas", title: t("Choisir un plat","Choose a dish","Elegir un plato"),
    tip: t("매워요 veut dire « c’est piquant ». 덜 매운 demande quelque chose de moins piquant.","매워요 means “it’s spicy”. 덜 매운 describes something less spicy.","매워요 significa «pica». 덜 매운 describe algo menos picante."),
    exchange: question("이 음식은 아주 매워요.",t("Demande un plat moins piquant.","Ask for a less spicy dish.","Pide un plato menos picante."),"덜 매운 음식이 있어요?","더 맵게 해 주세요.","계산해 주세요."),
    pieces: ["물","한 병","주세요."], words: [word("밥","riz cuit","cooked rice","arroz cocido"),word("국","soupe","soup","sopa"),word("반찬","plat d’accompagnement","side dish","guarnición")],
    checkpoint: question("조금만 맵게 해 주세요.",t("Quel mot limite la quantité ?","Which word limits the amount?","¿Qué palabra limita la cantidad?"),"조금만","아주","많이"),
  },
  {
    id: "hotel", title: t("S’installer à l’hôtel","Check into a hotel","Registrarse en un hotel"),
    tip: t("예약했어요 indique que tu as déjà réservé. 박 compte les nuits dans une réservation.","예약했어요 means you already booked. 박 counts nights in a booking.","예약했어요 indica que ya reservaste. 박 cuenta las noches de una reserva."),
    exchange: question("예약하셨어요?",t("Tu as réservé deux nuits.","You booked two nights.","Reservaste dos noches."),"네, 2박 예약했어요.","내일 떠나요.","문을 열어 주세요."),
    pieces: ["아침 식사는","몇 시에","시작해요?"], words: [word("예약","réservation","reservation","reserva"),word("방","chambre","room","habitación"),word("열쇠","clé","key","llave")],
    checkpoint: question("3박 예약했어요.",t("Combien de nuits sont réservées ?","How many nights are booked?","¿Cuántas noches se reservaron?"),"3","2","1"),
  },
  {
    id: "heure", title: t("Donner rendez-vous","Arrange a meeting","Quedar con alguien"),
    tip: t("Pour trois heures et demie, dis 세 시 반. 에 après l’heure situe le rendez-vous.","Three thirty is 세 시 반. Add 에 after the time to say when the meeting is.","Las tres y media se dice 세 시 반. Añade 에 después de la hora para situar la cita."),
    exchange: question("오후 네 시 반에 만나요.",t("À quelle heure vous retrouvez-vous ?","What time will you meet?","¿A qué hora se encuentran?"),"16:30","04:30","15:30"),
    pieces: ["내일","세 시에","만나요."], words: [word("오늘","aujourd’hui","today","hoy"),word("내일","demain","tomorrow","mañana"),word("오후","après-midi","afternoon","tarde")],
    checkpoint: question("오전 아홉 시에 만나요.",t("Choisis le bon rendez-vous.","Choose the correct meeting time.","Elige la hora correcta."),"09:00","19:00","21:00"),
  },
  {
    id: "gare", title: t("Prendre le train pour Busan","Catch the train to Busan","Tomar el tren a Busan"),
    tip: t("부산행 signifie « à destination de Busan ». 장 compte les billets plats.","부산행 means “bound for Busan”. Use 장 to count tickets.","부산행 significa «con destino a Busan». Usa 장 para contar billetes."),
    exchange: question("어디까지 가세요?",t("Demande un billet pour Busan.","Ask for one ticket to Busan.","Pide un billete a Busan."),"부산행 표 한 장 주세요.","서울역에서 만나요.","부산에서 왔어요."),
    pieces: ["이 기차는","몇 시에","출발해요?"], words: [word("기차","train","train","tren"),word("표","billet","ticket","billete"),word("승강장","quai","platform","andén")],
    checkpoint: question("서울행 표 두 장 주세요.",t("Choisis la destination.","Choose the destination.","Elige el destino."),"서울","부산","인천"),
  },
  {
    id: "retrouver", title: t("Retrouver son sac","Find a lost bag","Recuperar una maleta"),
    tip: t("잃어버렸어요 indique une perte. Place la couleur devant le nom : 파란 가방, un sac bleu.","잃어버렸어요 reports a loss. Put the colour before the noun: 파란 가방, a blue bag.","잃어버렸어요 indica una pérdida. El color va antes del nombre: 파란 가방, una maleta azul."),
    exchange: question("가방이 무슨 색이에요?",t("Décris ton sac bleu.","Describe your blue bag.","Describe tu maleta azul."),"파란색이에요.","어제였어요.","역에 있어요."),
    pieces: ["검은 우산을","기차에","두고 내렸어요."], words: [word("가방","sac","bag","bolsa"),word("우산","parapluie","umbrella","paraguas"),word("지갑","portefeuille","wallet","cartera")],
    checkpoint: question("빨간 지갑을 잃어버렸어요.",t("Quel objet cherche-t-on ?","Which item is missing?","¿Qué objeto falta?"),"지갑","우산","가방"),
  },
  {
    id: "depart", title: t("Raconter le séjour","Talk about your trip","Contar el viaje"),
    tip: t("갔어요 raconte un déplacement passé. 갈 거예요 annonce un déplacement prévu.","갔어요 describes a past trip. 갈 거예요 announces a planned trip.","갔어요 cuenta un desplazamiento pasado. 갈 거예요 anuncia uno previsto."),
    exchange: question("어제 어디에 갔어요?",t("Raconte ta visite au marché hier.","Say that you went to the market yesterday.","Di que ayer fuiste al mercado."),"어제 시장에 갔어요.","내일 시장에 갈 거예요.","지금 출발해요."),
    pieces: ["내일","서울로","돌아갈 거예요."], words: [word("어제","hier","yesterday","ayer"),word("바다","mer","sea","mar"),word("여행","voyage","trip","viaje")],
    checkpoint: question("내일 바다에 갈 거예요.",t("Quand la visite aura-t-elle lieu ?","When is the visit planned?","¿Cuándo está prevista la visita?"),"내일","어제","지난주"),
  },
];

export function koreanRounds(stop: Stop): TapRound[] {
  return [{ kind: "quiz", ...stop.exchange }, tiles(stop.pieces), ...wordRounds(stop.words)];
}

export const koreanCheckpoint: TapRound[] = koreanStops.map(stop => ({ kind: "quiz", ...stop.checkpoint }));
