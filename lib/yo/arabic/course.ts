import { lstr } from "../localize";
import { tiles, wordRounds, type TapRound, type VocabularyCard } from "../practice/tapRounds";
import type { YoLocalizedString } from "../types";

/**
 * Travel Arabic around Amman, same shape as the Korean course: 12 stops and a checkpoint.
 * Read and write in standard Arabic (signs, labels); speak in Levantine (Jordanian) Arabic.
 * DRAFT: every Arabic line needs a native Levantine review before the language is published.
 */
type Text = YoLocalizedString;
type Exchange = { cue: string; prompt: Text; answer: string; alternatives: string[] };
export type ArabicStop = {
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

export const ARABIC_TRAVEL_GAME_PREFIX = "ar:travel:v1:";
export const ARABIC_TRAVEL_PATH = "/yo/langues/arabe/parcours";

export const arabicStops: ArabicStop[] = [
  {
    id: "alphabet", title: t("Lire une première enseigne", "Read your first sign", "Leer tu primer letrero"),
    tip: t("L’arabe se lit de droite à gauche. Sur une porte, مخرج (makhraj) veut dire « sortie » et مدخل (madkhal) « entrée ». Les deux commencent par م (m).",
      "Arabic reads from right to left. On a door, مخرج (makhraj) means “exit” and مدخل (madkhal) means “entrance”. Both start with م (m).",
      "El árabe se lee de derecha a izquierda. En una puerta, مخرج (makhraj) significa «salida» y مدخل (madkhal) «entrada». Las dos empiezan con م (m)."),
    exchange: question("م + خ + ر + ج", t("Quel mot verras-tu au-dessus de la sortie ?", "Which word will you see above the exit?", "¿Qué palabra verás sobre la salida?"), "مخرج", "مدخل", "مطعم"),
    pieces: ["المخرج", "من", "هون."], words: [word("مخرج", "sortie", "exit", "salida"), word("مدخل", "entrée", "entrance", "entrada"), word("مطعم", "restaurant", "restaurant", "restaurante")],
    checkpoint: question("م + د + خ + ل", t("Lis le mot qui signifie « entrée ».", "Read the word meaning “entrance”.", "Lee la palabra que significa «entrada»."), "مدخل", "مخرج", "مطعم"),
  },
  {
    id: "rencontre", title: t("Faire connaissance à Amman", "Meet someone in Amman", "Conocer a alguien en Amán"),
    tip: t("اسمي veut dire « mon nom ». Pour demander son nom à un homme, dis شو اسمك؟ (shu ismak) ; à une femme, shu ismik.",
      "اسمي means “my name”. To ask a man his name, say شو اسمك؟ (shu ismak); to a woman, shu ismik.",
      "اسمي significa «mi nombre». Para preguntarle el nombre a un hombre, di شو اسمك؟ (shu ismak); a una mujer, shu ismik."),
    exchange: question("شو اسمك؟", t("Présente-toi comme Layla.", "Introduce yourself as Layla.", "Preséntate como Layla."), "اسمي ليلى.", "بدي قهوة.", "وين الفندق؟"),
    pieces: ["أنا", "من", "كندا."], words: [word("اسم", "nom", "name", "nombre"), word("صاحب", "ami", "friend", "amigo"), word("طالب", "étudiant", "student", "estudiante")],
    checkpoint: question("إنتِ طالبة؟", t("Confirme que tu es étudiante.", "Confirm that you are a student.", "Confirma que eres estudiante."), "آه، أنا طالبة.", "آه، أنا من عمّان.", "لا، شكراً."),
  },
  {
    id: "langues", title: t("Parler de ses langues", "Talk about your languages", "Hablar de tus idiomas"),
    tip: t("بحكي veut dire « je parle ». بحكي فرنساوي : je parle français. شوي (shwayy) veut dire « un peu ».",
      "بحكي means “I speak”. بحكي فرنساوي: I speak French. شوي (shwayy) means “a little”.",
      "بحكي significa «hablo». بحكي فرنساوي: hablo francés. شوي (shwayy) significa «un poco»."),
    exchange: question("بتحكي عربي؟", t("Réponds que tu parles un peu arabe.", "Say you speak a little Arabic.", "Responde que hablas un poco de árabe."), "بحكي عربي شوي.", "بحكي فرنساوي.", "أنا من كندا."),
    pieces: ["بحكي", "فرنساوي", "وإنجليزي."], words: [word("عربي", "arabe", "Arabic", "árabe"), word("فرنساوي", "français", "French", "francés"), word("إنجليزي", "anglais", "English", "inglés")],
    checkpoint: question("بحكي إنجليزي وفرنساوي.", t("Quelle langue n’est pas citée ?", "Which language is not mentioned?", "¿Qué idioma no se menciona?"), "عربي", "فرنساوي", "إنجليزي"),
  },
  {
    id: "payer", title: t("Compter et payer", "Count and pay", "Contar y pagar"),
    tip: t("قديش؟ (qaddesh) demande « combien ? ». Les prix sont en dinars jordaniens (JD). Sur les étiquettes, tu verras aussi ces chiffres : ١ = 1, ٢ = 2, ٣ = 3, ٥ = 5.",
      "قديش؟ (qaddesh) asks “how much?”. Prices are in Jordanian dinars (JD). On labels you will also see these digits: ١ = 1, ٢ = 2, ٣ = 3, ٥ = 5.",
      "قديش؟ (qaddesh) pregunta «¿cuánto?». Los precios están en dinares jordanos (JD). En las etiquetas también verás estas cifras: ١ = 1, ٢ = 2, ٣ = 3, ٥ = 5."),
    exchange: question("الشاي بدينار.", t("Combien coûte le thé ?", "How much is the tea?", "¿Cuánto cuesta el té?"), "1 JD", "2 JD", "10 JD"),
    pieces: ["قديش", "هاد", "لو سمحت؟"], words: [word("واحد", "un", "one", "uno"), word("اثنين", "deux", "two", "dos"), word("ثلاثة", "trois", "three", "tres")],
    checkpoint: question("٣ دنانير", t("Lis le prix sur l’étiquette.", "Read the price on the label.", "Lee el precio en la etiqueta."), "3 JD", "5 JD", "2 JD"),
  },
  {
    id: "cafe", title: t("Commander au café", "Order at a café", "Pedir en un café"),
    tip: t("بدي (biddi) veut dire « je veux ». بدي قهوة، لو سمحت : un café, s’il te plaît. Un thé à la menthe se dit شاي بنعنع.",
      "بدي (biddi) means “I want”. بدي قهوة، لو سمحت: a coffee, please. Mint tea is شاي بنعنع.",
      "بدي (biddi) significa «quiero». بدي قهوة، لو سمحت: un café, por favor. El té con menta se dice شاي بنعنع."),
    exchange: question("شو بتحب تشرب؟", t("Commande un thé à la menthe.", "Order a mint tea.", "Pide un té con menta."), "بدي شاي بنعنع، لو سمحت.", "بدي قهوة بدون سكر.", "الحساب، لو سمحت."),
    pieces: ["بدي", "قهوة", "بدون سكر."], words: [word("قهوة", "café", "coffee", "café"), word("شاي", "thé", "tea", "té"), word("سكر", "sucre", "sugar", "azúcar")],
    checkpoint: question("قهوة بدون سكر", t("Comment le client veut-il son café ?", "How does the customer want the coffee?", "¿Cómo quiere el café el cliente?"), "بدون سكر", "مع حليب", "مع سكر"),
  },
  {
    id: "orientation", title: t("Se repérer", "Find your way", "Orientarse"),
    tip: t("وين؟ (wen) demande « où ? ». يمين : à droite, شمال : à gauche, دغري (dughri) : tout droit.",
      "وين؟ (wen) asks “where?”. يمين: right, شمال: left, دغري (dughri): straight ahead.",
      "وين؟ (wen) pregunta «¿dónde?». يمين: derecha, شمال: izquierda, دغري (dughri): todo recto."),
    exchange: question("روحي دغري، وبعدين لفّي يمين.", t("Où tournes-tu après avoir marché tout droit ?", "Which way do you turn after going straight?", "¿Hacia dónde giras después de seguir recto?"), "يمين", "شمال", "دغري"),
    pieces: ["وين", "المتحف،", "لو سمحت؟"], words: [word("يمين", "à droite", "right", "a la derecha"), word("شمال", "à gauche", "left", "a la izquierda"), word("دغري", "tout droit", "straight ahead", "todo recto")],
    checkpoint: question("المتحف على الشمال.", t("De quel côté est le musée ?", "Which side is the museum on?", "¿De qué lado está el museo?"), "شمال", "يمين", "دغري"),
  },
  {
    id: "taxi", title: t("Prendre un taxi", "Take a taxi", "Tomar un taxi"),
    tip: t("Dans un taxi, demande le compteur : شغّل العداد، لو سمحت. Pour descendre, dis وقّف هون (waqqif hon), « arrête-toi ici ».",
      "In a taxi, ask for the meter: شغّل العداد، لو سمحت. To get out, say وقّف هون (waqqif hon), “stop here”.",
      "En un taxi, pide el taxímetro: شغّل العداد، لو سمحت. Para bajar, di وقّف هون (waqqif hon), «para aquí»."),
    exchange: question("وين رايحة؟", t("Demande d’allumer le compteur.", "Ask the driver to start the meter.", "Pide que encienda el taxímetro."), "شغّل العداد، لو سمحت.", "وقّف هون.", "بدي شاي."),
    pieces: ["وقّف", "هون،", "لو سمحت."], words: [word("تكسي", "taxi", "taxi", "taxi"), word("عداد", "compteur", "meter", "taxímetro"), word("هون", "ici", "here", "aquí")],
    checkpoint: question("وقّف هون.", t("Quel mot veut dire « ici » ?", "Which word means “here”?", "¿Qué palabra significa «aquí»?"), "هون", "وقّف", "عداد"),
  },
  {
    id: "hotel", title: t("S’installer à l’hôtel", "Check into a hotel", "Registrarse en un hotel"),
    tip: t("عندي حجز (ʿindi hajez) : j’ai une réservation. ليلة compte les nuits ; deux nuits se dit ليلتين.",
      "عندي حجز (ʿindi hajez): I have a booking. ليلة counts nights; two nights is ليلتين.",
      "عندي حجز (ʿindi hajez): tengo una reserva. ليلة cuenta las noches; dos noches se dice ليلتين."),
    exchange: question("أهلا وسهلا! عندك حجز؟", t("Tu as réservé deux nuits.", "You booked two nights.", "Reservaste dos noches."), "آه، عندي حجز ليلتين.", "بدي تكسي.", "المخرج من هون."),
    pieces: ["وين", "المفتاح،", "لو سمحت؟"], words: [word("حجز", "réservation", "booking", "reserva"), word("غرفة", "chambre", "room", "habitación"), word("مفتاح", "clé", "key", "llave")],
    checkpoint: question("عندي حجز ثلاث ليالي.", t("Combien de nuits sont réservées ?", "How many nights are booked?", "¿Cuántas noches se reservaron?"), "3", "2", "1"),
  },
  {
    id: "famille", title: t("Parler de sa famille", "Talk about your family", "Hablar de tu familia"),
    tip: t("Pour dire « mon » ou « ma », ajoute ي : أختي (ukhti), ma sœur ; أخوي (akhuy), mon frère. عندك…؟ demande « as-tu… ? ».",
      "To say “my”, add ي: أختي (ukhti), my sister; أخوي (akhuy), my brother. عندك…؟ asks “do you have…?”.",
      "Para decir «mi», añade ي: أختي (ukhti), mi hermana; أخوي (akhuy), mi hermano. عندك…؟ pregunta «¿tienes…?»."),
    exchange: question("عندك إخوة؟", t("Réponds que tu as une sœur.", "Say you have one sister.", "Responde que tienes una hermana."), "عندي أخت وحدة.", "عندي حجز.", "أنا من كندا."),
    pieces: ["هاي", "أختي", "سارة."], words: [word("أخ", "frère", "brother", "hermano"), word("أخت", "sœur", "sister", "hermana"), word("عيلة", "famille", "family", "familia")],
    checkpoint: question("هاد أخوي سامي.", t("Qui est Sami pour la personne qui parle ?", "Who is Sami to the speaker?", "¿Quién es Sami para quien habla?"), "أخوي", "أختي", "صاحبي"),
  },
  {
    id: "heure", title: t("Donner rendez-vous", "Arrange a meeting", "Quedar con alguien"),
    tip: t("قديش الساعة؟ (qaddesh is-saʿa) demande l’heure. الساعة أربعة ونص : quatre heures et demie. بكرة (bukra) veut dire « demain » et الصبح (is-subeh) « le matin ».",
      "قديش الساعة؟ (qaddesh is-saʿa) asks the time. الساعة أربعة ونص: half past four. بكرة (bukra) means “tomorrow” and الصبح (is-subeh) “in the morning”.",
      "قديش الساعة؟ (qaddesh is-saʿa) pregunta la hora. الساعة أربعة ونص: las cuatro y media. بكرة (bukra) significa «mañana» y الصبح (is-subeh) «por la mañana»."),
    exchange: question("بنشوفك بكرة الساعة أربعة ونص.", t("À quelle heure vous retrouvez-vous ?", "What time will you meet?", "¿A qué hora se encuentran?"), "4:30", "5:30", "4:00"),
    pieces: ["بنشوفك", "بكرة", "الصبح."], words: [word("اليوم", "aujourd’hui", "today", "hoy"), word("بكرة", "demain", "tomorrow", "mañana"), word("الساعة", "l’heure", "the time", "la hora")],
    checkpoint: question("الساعة تسعة الصبح.", t("Choisis la bonne heure.", "Choose the correct time.", "Elige la hora correcta."), "9:00", "7:00", "21:00"),
  },
  {
    id: "repas", title: t("Invité à manger", "Invited for a meal", "Invitado a comer"),
    tip: t("À table, on entend صحتين (sahtein), « bon appétit ». Pour refuser poliment, dis لا، شكراً، شبعت (shbiʿit), « je n’ai plus faim ». Le منسف (mansaf) est le grand plat de fête jordanien.",
      "At the table you’ll hear صحتين (sahtein), “enjoy your meal”. To decline politely, say لا، شكراً، شبعت (shbiʿit), “I’m full”. منسف (mansaf) is Jordan’s great festive dish.",
      "En la mesa oirás صحتين (sahtein), «buen provecho». Para rechazar con cortesía, di لا، شكراً، شبعت (shbiʿit), «ya estoy lleno». El منسف (mansaf) es el gran plato de fiesta de Jordania."),
    exchange: question("تفضّلي، كُلي كمان!", t("Refuse poliment : tu n’as plus faim.", "Decline politely: you’re full.", "Rechaza con cortesía: ya no tienes hambre."), "لا، شكراً، شبعت.", "بدي كمان.", "الحساب، لو سمحت."),
    pieces: ["الأكل", "كتير", "طيب!"], words: [word("أكل", "nourriture", "food", "comida"), word("منسف", "mansaf (agneau, riz et yaourt)", "mansaf (lamb, rice and yogurt)", "mansaf (cordero, arroz y yogur)"), word("طيب", "bon, délicieux", "tasty", "rico")],
    checkpoint: question("شو أشهر أكلة أردنية؟", t("Nomme le plat de fête vu dans cette étape.", "Name the festive dish from this stop.", "Nombra el plato de fiesta de esta etapa."), "منسف", "قهوة", "شاي"),
  },
  {
    id: "journee", title: t("Raconter sa journée", "Talk about your day", "Contar tu día"),
    tip: t("رحت (riht) veut dire « je suis allé·e » et أكلت (akalt) « j’ai mangé ». مبارح (mbareh) : hier. بكرة رايحة (rayha) : j’y vais demain ; un homme dit رايح (rayeh).",
      "رحت (riht) means “I went” and أكلت (akalt) “I ate”. مبارح (mbareh): yesterday. بكرة رايحة (rayha): I’m going tomorrow; a man says رايح (rayeh).",
      "رحت (riht) significa «fui» y أكلت (akalt) «comí». مبارح (mbareh): ayer. بكرة رايحة (rayha): voy mañana; un hombre dice رايح (rayeh)."),
    exchange: question("شو عملتي مبارح؟", t("Raconte que tu es allé·e à la Citadelle hier.", "Say you went to the Citadel yesterday.", "Di que ayer fuiste a la Ciudadela."), "مبارح رحت على القلعة.", "بكرة رايحة على القلعة.", "أنا من كندا."),
    pieces: ["مبارح", "أكلت", "منسف."], words: [word("مبارح", "hier", "yesterday", "ayer"), word("القلعة", "la Citadelle", "the Citadel", "la Ciudadela"), word("البحر الميت", "la mer Morte", "the Dead Sea", "el mar Muerto")],
    checkpoint: question("بكرة رايحة على البحر الميت.", t("Quand le voyage est-il prévu ?", "When is the trip planned?", "¿Cuándo está previsto el viaje?"), "بكرة", "مبارح", "اليوم"),
  },
];

export function arabicRounds(stop: ArabicStop): TapRound[] {
  return [{ kind: "quiz", ...stop.exchange }, tiles(stop.pieces), ...wordRounds(stop.words)];
}

export const arabicCheckpoint: TapRound[] = arabicStops.map(stop => ({ kind: "quiz", ...stop.checkpoint }));

/* ---------- Final mission: a visit to the Citadel, then the culture quiz ---------- */

type Fact = { text: Text; source: { title: string; url: string } };
export type CultureQuestion = Exchange & { /** The stop (or "citadelle") where this fact is taught. */ taughtIn: string };

const ANTIQUITIES = { title: "Department of Antiquities of Jordan · Jabal Al-Qal‘a", url: "https://doa.gov.jo/EN/ListDetails/Archeological_Sites/1157/2" };

export const arabicCitadel = {
  id: "citadelle",
  title: t("Mission finale : la Citadelle", "Final mission: the Citadel", "Misión final: la Ciudadela"),
  tip: t("Tu visites جبل القلعة (Jabal al-Qalʿa), la colline de la Citadelle, avec un guide. تذكرة (tazkara) veut dire « billet » ; deux billets se dit تذكرتين. معبد (maʿbad) veut dire « temple ».",
    "You visit جبل القلعة (Jabal al-Qalʿa), the Citadel hill, with a guide. تذكرة (tazkara) means “ticket”; two tickets is تذكرتين. معبد (maʿbad) means “temple”.",
    "Visitas جبل القلعة (Jabal al-Qalʿa), la colina de la Ciudadela, con un guía. تذكرة (tazkara) significa «entrada»; dos entradas se dice تذكرتين. معبد (maʿbad) significa «templo»."),
  facts: [
    { text: t("Les Romains ont bâti plusieurs temples sur la Citadelle, dont le temple d’Hercule : معبد هرقل (maʿbad Hirqil).",
        "The Romans built several temples on the Citadel, including the Temple of Hercules: معبد هرقل (maʿbad Hirqil).",
        "Los romanos construyeron varios templos en la Ciudadela, entre ellos el templo de Hércules: معبد هرقل (maʿbad Hirqil)."), source: ANTIQUITIES },
    { text: t("À l’époque hellénistique, Ptolémée II a rebaptisé la ville Philadelphia : فيلادلفيا.",
        "In the Hellenistic period, Ptolemy II renamed the city Philadelphia: فيلادلفيا.",
        "En la época helenística, Ptolomeo II rebautizó la ciudad como Philadelphia: فيلادلفيا."), source: ANTIQUITIES },
    { text: t("On y visite aussi le palais omeyyade : القصر الأموي (il-qasr il-umawi).",
        "You can also visit the Umayyad palace there: القصر الأموي (il-qasr il-umawi).",
        "Allí también se visita el palacio omeya: القصر الأموي (il-qasr il-umawi)."), source: ANTIQUITIES },
  ] satisfies Fact[],
  /** An unseen visit that reuses earlier stops: tickets (payer), directions, a photo, telling your day. */
  dialogue: [
    question("تذكرة وحدة؟", t("Demande deux billets.", "Ask for two tickets.", "Pide dos entradas."), "لا، تذكرتين، لو سمحت.", "آه، وحدة.", "بدي شاي."),
    question("من وين إنتِ؟", t("Le guide demande d’où tu viens. Réponds.", "The guide asks where you’re from. Answer.", "El guía te pregunta de dónde eres. Responde."), "أنا من كندا.", "اسمي ليلى.", "بحكي فرنساوي."),
    question("معبد هرقل على اليمين.", t("De quel côté est le temple ?", "Which side is the temple on?", "¿De qué lado está el templo?"), "يمين", "شمال", "دغري"),
    question("بدك صورة؟", t("Accepte la photo avec plaisir.", "Happily accept the photo.", "Acepta la foto con gusto."), "آه، أكيد! شكراً.", "لا، شكراً، شبعت.", "وقّف هون."),
    question("شو عملتي اليوم؟", t("Raconte que tu es allé·e à la Citadelle aujourd’hui.", "Say you went to the Citadel today.", "Di que hoy fuiste a la Ciudadela."), "اليوم رحت على القلعة.", "بكرة رايحة على القلعة.", "مبارح أكلت منسف."),
  ],
  pieces: ["القلعة", "كتير", "حلوة!"],
  words: [word("تذكرة", "billet", "ticket", "entrada"), word("معبد", "temple", "temple", "templo"), word("صورة", "photo", "photo", "foto")],
};

/** Asks only about facts taught in the mission or an earlier stop. Pass mark 5/6; retrying is free. */
export const ARABIC_CULTURE_PASS_MARK = 5;
export const arabicCultureQuiz: CultureQuestion[] = [
  { ...question("معبد ___", t("Quel héros donne son nom au temple romain de la Citadelle ?", "Which hero gives his name to the Citadel’s Roman temple?", "¿Qué héroe da nombre al templo romano de la Ciudadela?"), "هرقل (Hirqil)", "زيوس (Zius)", "أبولو (Apollo)"), taughtIn: "citadelle" },
  { ...question("عمّان", t("Quel nom Ptolémée II a-t-il donné à la ville ?", "What name did Ptolemy II give the city?", "¿Qué nombre le dio Ptolomeo II a la ciudad?"), "فيلادلفيا (Philadelphia)", "البتراء (il-Batra)", "جرش (Jarash)"), taughtIn: "citadelle" },
  { ...question("القصر", t("Quel palais se visite aussi sur la Citadelle ?", "Which palace can you also visit on the Citadel?", "¿Qué palacio también se visita en la Ciudadela?"), "القصر الأموي (il-umawi)", "قصر الحمراء (il-Hamra)", "القصر الروماني (ir-rumani)"), taughtIn: "citadelle" },
  { ...question("أكلة أردنية", t("Quel est le grand plat de fête jordanien ?", "What is Jordan’s great festive dish?", "¿Cuál es el gran plato de fiesta de Jordania?"), "منسف", "قهوة", "شاي بنعنع"), taughtIn: "repas" },
  { ...question("٣ دنانير", t("En quelle monnaie paie-t-on en Jordanie ?", "Which currency do you pay with in Jordan?", "¿Con qué moneda se paga en Jordania?"), "JD", "€", "$"), taughtIn: "payer" },
  { ...question("بكرة رايحة على…", t("Quel lieu était prévu pour le lendemain ?", "Which place was planned for the next day?", "¿Qué lugar estaba previsto para el día siguiente?"), "البحر الميت", "القلعة", "المتحف"), taughtIn: "journee" },
];

export function arabicCitadelRounds(): TapRound[] {
  return [...arabicCitadel.dialogue.map(exchange => ({ kind: "quiz" as const, ...exchange })), tiles(arabicCitadel.pieces), ...wordRounds(arabicCitadel.words)];
}
export const arabicCultureRounds: TapRound[] = arabicCultureQuiz.map(q => ({ kind: "quiz", cue: q.cue, prompt: q.prompt, answer: q.answer, alternatives: q.alternatives }));

/** The learner's path: 12 stops, the Citadel mission, its culture quiz, then the travel checkpoint. */
export const ARABIC_FINAL_STEPS = ["citadelle", "quiz", "bilan"] as const;
export const arabicSequence: string[] = [...arabicStops.map(stop => stop.id), ...ARABIC_FINAL_STEPS];
