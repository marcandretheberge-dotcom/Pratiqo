// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
/**
 * YoPratiqo — Travel section — Spanish Dominican Republic A1
 *
 * Hardcoded MVP content for Phase 1. Shaped exactly like the future Supabase
 * rows in yo_modules / yo_lessons / yo_lesson_sections / yo_quiz_questions /
 * yo_flashcards / yo_dictionary_expressions so the same `YoIntroPageData`
 * object can later be returned by a server route powered by the database.
 * No Supabase imports here on purpose.
 *
 * Bilingual contract: every learner-language string carries both French
 * and English values via `lstr(fr, en)`. Spanish phrases — the language
 * being taught — stay as plain strings so they keep `lang="es"`.
 *
 * Locked product decisions baked into this file:
 *   - price_cents = 2499   ($24,99 CAD in FR / $24.99 CAD in EN)
 *   - currency    = "CAD"
 *   - cefr_level  = "A1"   (kid/family-friendly content only)
 *   - product_line = "voyage"
 *
 * A1 content rule: NO slang/vulgar/ambiguous expressions. B1+ may later add
 * "à reconnaître mais ne pas utiliser" content (e.g. coño, singar, cuero),
 * but the data exported here must stay travel-, food-, and politeness-
 * focused.
 */

import { lstr } from "@/lib/yo/localize";
import type {
  YoDialogueScenarioData,
  YoDominicanExpression,
  YoFlashcard,
  YoFeature,
  YoIntroDetailedSection,
  YoIntroPageData,
  YoIntroProgressStats,
  YoLesson,
  YoLessonCard,
  YoLessonPathStep,
  YoModule,
  YoQuizQuestion,
} from "@/lib/yo/types";

// ─────────────────────────────────────────────────────────────────────────
// Intro lesson — cards (the surface trigger for each detailed section)
// ─────────────────────────────────────────────────────────────────────────

const YO_DO_IMAGES = {
  hero: "/images/yo/voyage/do/hero-dominican-republic.webp",
  map: "/images/yo/voyage/do/map-dominican-republic.webp",
  food: "/images/yo/voyage/do/food-bandera-dominicana.webp",
  history: "/images/yo/voyage/do/history-zona-colonial.webp",
  conversation: "/images/yo/voyage/do/conversation-hotel-checkin.webp",
  flashcard: "/images/yo/voyage/do/flashcard-tropical-bg.webp",
  culture: "/images/yo/voyage/do/dominican-culture-music.webp",
} as const;

const YO_DO_IMAGE_ALT = {
  hero: lstr(
    "Plage tropicale et ambiance caribéenne en République dominicaine",
    "Tropical beach and Caribbean atmosphere in the Dominican Republic",
    undefined,
    "Praia tropical e clima caribenho na República Dominicana",
  ),
  map: lstr(
    "Carte de voyage illustrant les régions clés de la République dominicaine",
    "Travel map showing key regions of the Dominican Republic",
    undefined,
    "Mapa de viagem com as principais regiões da República Dominicana",
  ),
  history: lstr(
    "Rues coloniales colorées de la Zona Colonial à Saint-Domingue",
    "Colorful colonial streets in Santo Domingo's Zona Colonial",
    undefined,
    "Ruas coloniais coloridas da Zona Colonial de Santo Domingo",
  ),
  food: lstr(
    "Assiette dominicaine traditionnelle avec riz, haricots et plantain",
    "Traditional Dominican plate with rice, beans, and plantain",
    undefined,
    "Prato dominicano tradicional com arroz, feijão e banana-da-terra",
  ),
  conversation: lstr(
    "Accueil à la réception d'un hôtel en République dominicaine",
    "Hotel reception check-in in the Dominican Republic",
    undefined,
    "Check-in na recepção de um hotel na República Dominicana",
  ),
  flashcard: lstr(
    "Fond tropical dominicain pour pratiquer le vocabulaire espagnol",
    "Dominican tropical background for practicing Spanish vocabulary",
    undefined,
    "Fundo tropical dominicano para praticar vocabulário em espanhol",
  ),
  culture: lstr(
    "Musique, culture et voyage en République dominicaine",
    "Music, culture, and travel in the Dominican Republic",
    undefined,
    "Música, cultura e viagem na República Dominicana",
  ),
} as const;

const introCards: YoLessonCard[] = [
  {
    id: "intro_card_geography",
    kind: "text",
    title: lstr("Panorama du pays", "Country panorama", undefined, "Panorama do país"),
    description: lstr(
      "Capitale, île, langue, zones touristiques et vie quotidienne au-delà du resort.",
      "Capital, island, language, tourist zones, and daily life beyond the resort.",
      undefined,
      "Capital, ilha, língua, regiões turísticas e o dia a dia além do resort.",
    ),
    ctaLabel: lstr("Explorer la carte", "Explore the map", undefined, "Explorar o mapa"),
    ctaHref: "#geography",
    iconHint: "map",
    visualHint: "dominican-map",
    imagePath: YO_DO_IMAGES.map,
    imageAlt: YO_DO_IMAGE_ALT.map,
  },
  {
    id: "intro_card_history",
    kind: "text",
    title: lstr(
      "Panorama historique",
      "Historical panorama",
      undefined,
      "Panorama histórico",
    ),
    description: lstr(
      "Taïnos, Santo Domingo, indépendance et culture moderne, sans mémoriser une liste de dates.",
      "Taíno presence, Santo Domingo, independence, and modern culture without memorizing a date list.",
      undefined,
      "Presença taína, Santo Domingo, independência e cultura moderna, sem decorar uma lista de datas.",
    ),
    // Audio is intentionally absent — the visual placeholder shows
    // "Audio bientôt disponible" / "Audio coming soon" until a real
    // recording is uploaded.
    ctaLabel: lstr("Lire la mini-histoire", "Read the mini history", undefined, "Ler a mini-história"),
    ctaHref: "#history",
    iconHint: "book",
    visualHint: "history-colonial",
    imagePath: YO_DO_IMAGES.history,
    imageAlt: YO_DO_IMAGE_ALT.history,
  },
  {
    id: "intro_card_food",
    kind: "text",
    title: lstr("Bouffer comme un local", "Eat like a local", undefined, "Comer como um local"),
    description: lstr(
      "Saveurs, plats typiques et expressions de la table.",
      "Flavours, classic dishes, and table-side expressions.",
      undefined,
      "Sabores, pratos clássicos e expressões à mesa.",
    ),
    ctaLabel: lstr("Voir et apprendre", "See and learn", undefined, "Ver e aprender"),
    ctaHref: "#food",
    iconHint: "utensils",
    visualHint: "food-bandera",
    imagePath: YO_DO_IMAGES.food,
    imageAlt: YO_DO_IMAGE_ALT.food,
  },
  {
    id: "intro_card_first_phrases",
    kind: "phrases",
    title: lstr(
      "Tes premières phrases utiles",
      "Your first useful phrases",
      undefined,
      "Suas primeiras frases úteis",
    ),
    description: lstr(
      "Salutations, politesse, présentation et au revoir, avec un mini-dialogue à l’hôtel.",
      "Greetings, politeness, introductions, and goodbyes — plus a hotel mini-dialogue.",
      undefined,
      "Cumprimentos, cortesia, apresentações e despedidas — e um minidiálogo no hotel.",
    ),
    ctaLabel: lstr("Pratiquer", "Practice", undefined, "Praticar"),
    ctaHref: "#first-phrases",
    iconHint: "message-circle",
    visualHint: "conversation-bubbles",
    imagePath: YO_DO_IMAGES.conversation,
    imageAlt: YO_DO_IMAGE_ALT.conversation,
    phrases: [
      { target: "Buenos días", translation: lstr("Bonjour", "Good morning", undefined, "Bom dia") },
      {
        target: "Buenas tardes",
        translation: lstr("Bon après-midi", "Good afternoon", undefined, "Boa tarde"),
      },
      {
        target: "Buenas noches",
        translation: lstr("Bonsoir / Bonne nuit", "Good evening / Good night", undefined, "Boa noite"),
      },
      {
        target: "Mucho gusto",
        translation: lstr("Ravi de vous rencontrer", "Nice to meet you", undefined, "Prazer em conhecer"),
      },
      {
        target: "Hasta luego",
        translation: lstr("À plus tard", "See you later", undefined, "Até logo"),
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Detailed Intro sections (revealed by progressive disclosure).
// Each section's id matches one of the four cards above.
// ─────────────────────────────────────────────────────────────────────────

const geographySection: YoIntroDetailedSection = {
  id: "intro_card_geography",
  emoji: "📍",
  title: lstr("Panorama du pays", "Country panorama", undefined, "Panorama do país"),
  intro: lstr(
    "La République dominicaine n’est pas seulement une destination de plage. C’est un pays caribéen d’environ 11 millions d’habitants, avec une capitale historique, une vie musicale très forte et un espagnol qui a son propre rythme.",
    "The Dominican Republic is not just a beach destination. It is a Caribbean country of around 11 million people, with a historic capital, a strong musical life, and Spanish with its own rhythm.",
    undefined,
    "A República Dominicana não é só um destino de praia. É um país caribenho de cerca de 11 milhões de habitantes, com uma capital histórica, uma vida musical intensa e um espanhol com ritmo próprio.",
  ),
  highlightTitle: lstr("Plus qu’un resort", "More than a resort", undefined, "Muito além do resort"),
  highlightBody: lstr(
    "Dans un resort, tu peux survivre avec quelques phrases. Dans la vraie vie dominicaine, tu comprends mieux les gens quand tu connais aussi le pays, les habitudes et le ton.",
    "At a resort, you can survive with a few phrases. In real Dominican life, you understand people better when you also know the country, habits, and tone.",
    undefined,
    "Num resort, dá para sobreviver com poucas frases. Na vida dominicana de verdade, você entende melhor as pessoas quando também conhece o país, os costumes e o jeito de falar.",
  ),
  sectionLeadIn: lstr(
    "Repères essentiels :",
    "Essential landmarks:",
    undefined,
    "Referências essenciais:",
  ),
  bullets: [
    {
      label: lstr("Capitale : Santo Domingo", "Capital: Santo Domingo", undefined, "Capital: Santo Domingo"),
      description: lstr(
        "cœur politique, culturel et historique du pays.",
        "the country's political, cultural, and historical center.",
        undefined,
        "o centro político, cultural e histórico do país.",
      ),
    },
    {
      label: lstr("Langue officielle : espagnol", "Official language: Spanish", undefined, "Língua oficial: espanhol"),
      description: lstr(
        "mais l’espagnol dominicain sonne plus rapide, plus musical et plus local que l’espagnol de manuel.",
        "but Dominican Spanish can sound faster, more musical, and more local than textbook Spanish.",
        undefined,
        "mas o espanhol dominicano pode soar mais rápido, mais musical e mais local que o espanhol dos livros.",
      ),
    },
    {
      label: lstr("Île : Hispaniola", "Island: Hispaniola", undefined, "Ilha: Hispaniola"),
      description: lstr(
        "la République dominicaine partage l’île avec Haïti.",
        "the Dominican Republic shares the island with Haiti.",
        undefined,
        "a República Dominicana divide a ilha com o Haiti.",
      ),
    },
    {
      label: lstr("Religion et traditions", "Religion and traditions", undefined, "Religião e tradições"),
      description: lstr(
        "le christianisme est très présent, avec des traditions catholiques et évangéliques importantes dans la vie sociale.",
        "Christianity is very present, with Catholic and evangelical traditions playing an important role in social life.",
        undefined,
        "O cristianismo é muito presente, e as tradições católicas e evangélicas têm um papel importante na vida social.",
      ),
    },
    {
      label: lstr("Punta Cana / Bávaro", "Punta Cana / Bávaro", undefined, "Punta Cana / Bávaro"),
      description: lstr(
        "resorts, plages, première destination de nombreux Québécois.",
        "resorts, beaches — the most popular spot for travellers from Quebec.",
        undefined,
        "resorts e praias — o destino mais procurado pelos turistas.",
      ),
    },
    {
      label: lstr("Puerto Plata / Sosúa", "Puerto Plata / Sosúa", undefined, "Puerto Plata / Sosúa"),
      description: lstr(
        "côte nord, plages, montagnes, ambiance plus locale.",
        "north coast, beaches, mountains, a more local vibe.",
        undefined,
        "costa norte, praias, montanhas e um clima mais local.",
      ),
    },
    {
      label: lstr("Santo Domingo", "Santo Domingo", undefined, "Santo Domingo"),
      description: lstr(
        "capitale, histoire, ville coloniale, culture urbaine.",
        "capital city, history, colonial old town, urban culture.",
        undefined,
        "capital, história, centro histórico colonial e cultura urbana.",
      ),
    },
  ],
  practicalPhrasesIntro: lstr(
    "Première passerelle entre carte et conversation :",
    "First bridge between map and conversation:",
    undefined,
    "Primeira ponte entre o mapa e a conversa:",
  ),
  practicalPhrases: [
    {
      target: "Soy de Quebec.",
      translation: lstr("Je viens du Québec.", "I’m from Quebec.", undefined, "Sou do Quebec."),
    },
    {
      target: "Soy de Canadá.",
      translation: lstr("Je viens du Canada.", "I’m from Canada.", undefined, "Sou do Canadá."),
    },
    {
      target: "Quiero conocer el país.",
      translation: lstr("Je veux connaître le pays.", "I want to get to know the country.", undefined, "Quero conhecer o país."),
    },
  ],
  vocabulary: [
    { target: "el país", translation: lstr("le pays", "the country", undefined, "o país") },
    { target: "la isla", translation: lstr("l’île", "the island", undefined, "a ilha") },
    { target: "la playa", translation: lstr("la plage", "the beach", undefined, "a praia") },
    { target: "la capital", translation: lstr("la capitale", "the capital", undefined, "a capital") },
    { target: "la ciudad", translation: lstr("la ville", "the city", undefined, "a cidade") },
    { target: "el resort", translation: lstr("le resort", "the resort", undefined, "o resort") },
    { target: "la vida diaria", translation: lstr("la vie quotidienne", "daily life", undefined, "o dia a dia") },
  ],
  visualHint: "dominican-map",
  imagePath: YO_DO_IMAGES.map,
  imageAlt: YO_DO_IMAGE_ALT.map,
};

const historySection: YoIntroDetailedSection = {
  id: "intro_card_history",
  emoji: "⏳",
  title: lstr(
    "Panorama historique",
    "Historical panorama",
    undefined,
    "Panorama histórico",
  ),
  intro: lstr(
    "L’histoire de la République dominicaine aide à comprendre pourquoi Santo Domingo compte autant dans les Amériques, et pourquoi la fierté culturelle est si présente aujourd’hui.",
    "The history of the Dominican Republic helps explain why Santo Domingo matters so much in the Americas, and why cultural pride is so present today.",
    undefined,
    "A história da República Dominicana ajuda a entender por que Santo Domingo é tão importante nas Américas e por que o orgulho cultural é tão presente hoje.",
  ),
  highlightTitle: lstr("Pourquoi ça compte", "Why it matters", undefined, "Por que isso importa"),
  highlightBody: lstr(
    "Tu n’as pas besoin de mémoriser toutes les dates. L’objectif est de comprendre les grandes couches: peuples autochtones, colonisation espagnole, capitale historique, indépendance et culture moderne.",
    "You do not need to memorize every date. The goal is to understand the big layers: Indigenous peoples, Spanish colonization, historic capital, independence, and modern culture.",
    undefined,
    "Você não precisa decorar todas as datas. O objetivo é entender as grandes camadas: povos indígenas, colonização espanhola, capital histórica, independência e cultura moderna.",
  ),
  timeline: [
    {
      year: lstr("Avant l’Europe", "Before Europe", undefined, "Antes da Europa"),
      description: lstr(
        "Des peuples taïnos vivent sur l’île d’Hispaniola. Pour parler du pays avec respect, on se rappelle que son histoire ne commence pas avec les Européens.",
        "Taíno peoples live on the island of Hispaniola. To speak about the country with respect, we remember that its history does not begin with Europeans.",
        undefined,
        "Os povos taínos vivem na ilha de Hispaniola. Para falar do país com respeito, lembramos que a sua história não começa com os europeus.",
      ),
    },
    {
      year: lstr("1492", "1492", undefined, "1492"),
      description: lstr(
        "Christophe Colomb arrive sur Hispaniola. L’île devient un lieu central du premier contact durable entre l’Espagne et les Amériques.",
        "Christopher Columbus reaches Hispaniola. The island becomes central to early sustained contact between Spain and the Americas.",
        undefined,
        "Cristóvão Colombo chega a Hispaniola. A ilha se torna central nos primeiros contatos duradouros entre a Espanha e as Américas.",
      ),
    },
    {
      year: lstr("1496", "1496", undefined, "1496"),
      description: lstr(
        "Nueva Isabela est fondée, puis l’histoire de la ville se poursuit sous le nom de Santo Domingo, capitale de la première colonie espagnole du Nouveau Monde.",
        "Nueva Isabela is founded, and the city's story continues under the name Santo Domingo, capital of the first Spanish colony in the New World.",
        undefined,
        "Nueva Isabela é fundada, e a história da cidade continua com o nome de Santo Domingo, capital da primeira colônia espanhola no Novo Mundo.",
      ),
    },
    {
      year: lstr("1502", "1502", undefined, "1502"),
      description: lstr(
        "Après un ouragan, la ville est reconstruite sur la rive ouest de l’Ozama. Cette nouvelle implantation devient la Zona Colonial que l’on visite encore aujourd’hui.",
        "After a hurricane, the city is rebuilt on the west bank of the Ozama River. This new site becomes the Zona Colonial people still visit today.",
        undefined,
        "Depois de um furacão, a cidade é reconstruída na margem oeste do rio Ozama. Esse novo local se torna a Zona Colonial que as pessoas visitam até hoje.",
      ),
    },
    {
      year: lstr("1844", "1844", undefined, "1844"),
      description: lstr(
        "La République dominicaine proclame son indépendance. C’est une date-clé pour comprendre la fierté nationale.",
        "The Dominican Republic declares independence. This is a key date for understanding national pride.",
        undefined,
        "A República Dominicana declara a independência. É uma data-chave para entender o orgulho nacional.",
      ),
    },
    {
      year: lstr("20e siècle", "20th century", undefined, "Século XX"),
      description: lstr(
        "Le pays traverse une période de dictature et de mémoire difficile. Dans cette intro A1, on retient surtout que l’histoire moderne influence encore la culture et la société.",
        "The country goes through a period of dictatorship and difficult memory. In this A1 intro, we mainly remember that modern history still influences culture and society.",
        undefined,
        "O país passa por um período de ditadura e de memória difícil. Nesta introdução A1, guardamos principalmente que a história moderna ainda influencia a cultura e a sociedade.",
      ),
    },
    {
      year: lstr("Aujourd’hui", "Today", undefined, "Hoje"),
      description: lstr(
        "Tourisme, musique, baseball, cacao, rhum, cigares et diaspora font partie de l’identité du pays et de sa présence dans le monde.",
        "Tourism, music, baseball, cocoa, rum, cigars, and the diaspora are part of the country's identity and its presence in the world.",
        undefined,
        "Turismo, música, beisebol, cacau, rum, charutos e a diáspora fazem parte da identidade do país e da sua presença no mundo.",
      ),
    },
  ],
  learningNote: lstr(
    "Quand tu connais cette histoire, tu ne visites plus seulement un décor. Tu comprends pourquoi une ville, une chanson, un plat ou une expression peut porter beaucoup de fierté.",
    "When you know this history, you are not just visiting scenery. You understand why a city, a song, a dish, or an expression can carry a lot of pride.",
    undefined,
    "Quando você conhece essa história, não está só visitando uma paisagem. Você entende por que uma cidade, uma música, um prato ou uma expressão podem carregar tanto orgulho.",
  ),
  vocabulary: [
    { target: "la historia", translation: lstr("l’histoire", "history", undefined, "história") },
    {
      target: "la independencia",
      translation: lstr("l’indépendance", "independence", undefined, "independência"),
    },
    { target: "la ciudad", translation: lstr("la ville", "the city", undefined, "a cidade") },
    { target: "hoy", translation: lstr("aujourd’hui", "today", undefined, "hoje") },
    { target: "el país", translation: lstr("le pays", "the country", undefined, "o país") },
    { target: "la capital", translation: lstr("la capitale", "the capital", undefined, "a capital") },
    { target: "la independencia", translation: lstr("l’indépendance", "independence", undefined, "independência") },
  ],
  visualHint: "history-colonial",
  imagePath: YO_DO_IMAGES.history,
  imageAlt: YO_DO_IMAGE_ALT.history,
  audioComingSoonLabel: lstr(
    "Audio bientôt disponible",
    "Audio coming soon",
    undefined,
    "Áudio em breve",
  ),
};

const foodSection: YoIntroDetailedSection = {
  id: "intro_card_food",
  emoji: "🍽️",
  title: lstr("Bouffer comme un local", "Eat like a local", undefined, "Comer como um local"),
  intro: lstr(
    "La cuisine dominicaine est généreuse, simple et généralement moins piquante que la cuisine mexicaine.",
    "Dominican food is generous, simple, and generally less spicy than Mexican cooking.",
    undefined,
    "A comida dominicana é farta, simples e em geral menos apimentada que a mexicana.",
  ),
  highlightTitle: lstr("La Bandera Dominicana", "La Bandera Dominicana", undefined, "La Bandera Dominicana"),
  highlightBody: lstr(
    "On l’appelle « la bandera » parce que c’est le plat national du quotidien.",
    "It’s called “la bandera” because it’s the everyday national dish.",
    undefined,
    "Ela se chama “la bandera” (a bandeira) porque é o prato nacional do dia a dia.",
  ),
  bulletGroups: [
    {
      heading: lstr("Assiette typique", "Typical plate", undefined, "Prato típico"),
      items: [
        { target: "arroz blanco", translation: lstr("riz blanc", "white rice", undefined, "arroz branco") },
        {
          target: "habichuelas rojas",
          translation: lstr("haricots rouges", "red beans", undefined, "feijão vermelho"),
        },
        {
          target: "pollo ou carne",
          translation: lstr("poulet ou viande", "chicken or meat", undefined, "frango ou carne"),
        },
        {
          target: "plátano frito",
          translation: lstr(
            "banane plantain frite",
            "fried plantain",
            undefined,
            "banana-da-terra frita",
          ),
        },
      ],
    },
    {
      heading: lstr("Autres plats", "Other dishes", undefined, "Outros pratos"),
      items: [
        {
          target: "mangú",
          translation: lstr(
            "purée de plantain vert",
            "green plantain mash",
            undefined,
            "purê de banana-da-terra verde",
          ),
        },
        {
          target: "sancocho",
          translation: lstr(
            "soupe-ragoût familiale",
            "hearty family stew",
            undefined,
            "ensopado farto de família",
          ),
        },
        {
          target: "tres golpes",
          translation: lstr(
            "mangú, œuf, salami frit",
            "mangú, fried egg, and fried salami",
            undefined,
            "mangú, ovo frito e salame frito",
          ),
        },
      ],
    },
    {
      heading: lstr("Boissons", "Drinks", undefined, "Bebidas"),
      items: [
        {
          target: "café dominicano",
          translation: lstr(
            "petit café fort et sucré",
            "small, strong, sweet coffee",
            undefined,
            "cafezinho forte e doce",
          ),
        },
        {
          target: "jugo de chinola",
          translation: lstr(
            "jus de fruit de la passion",
            "passion fruit juice",
            undefined,
            "suco de maracujá",
          ),
        },
        {
          target: "cerveza fría",
          translation: lstr("bière froide", "cold beer", undefined, "cerveja gelada"),
        },
      ],
    },
  ],
  practicalPhrasesIntro: lstr(
    "Phrase utile à connaître :",
    "A useful phrase to know:",
    undefined,
    "Uma frase útil para saber:",
  ),
  practicalPhrases: [
    {
      target: "La cuenta, por favor.",
      translation: lstr(
        "L’addition, s’il vous plaît.",
        "The bill, please.",
        undefined,
        "A conta, por favor.",
      ),
    },
  ],
  vocabulary: [
    { target: "el arroz", translation: lstr("le riz", "rice", undefined, "arroz") },
    { target: "el pollo", translation: lstr("le poulet", "chicken", undefined, "frango") },
    {
      target: "el plátano",
      translation: lstr("la banane plantain", "plantain", undefined, "banana-da-terra"),
    },
    { target: "el café", translation: lstr("le café", "coffee", undefined, "café") },
    {
      target: "la cerveza fría",
      translation: lstr("la bière froide", "cold beer", undefined, "cerveja gelada"),
    },
    {
      target: "la cuenta, por favor",
      translation: lstr(
        "l’addition, s’il vous plaît",
        "the bill, please",
        undefined,
        "a conta, por favor",
      ),
    },
  ],
  miniMission: {
    title: lstr("Mini mission au restaurant", "Mini mission at the restaurant", undefined, "Minimissão no restaurante"),
    intro: lstr(
      "Tu es au restaurant. Choisis une phrase simple pour commander :",
      "You're at a restaurant. Pick one simple phrase to order:",
      undefined,
      "Você está num restaurante. Escolha uma frase simples para pedir:",
    ),
    options: [
      "Quiero café, por favor.",
      "Quiero agua, por favor.",
      "La cuenta, por favor.",
    ],
  },
  visualHint: "food-bandera",
  imagePath: YO_DO_IMAGES.food,
  imageAlt: YO_DO_IMAGE_ALT.food,
};

const hotelCheckinDialogue: YoDialogueScenarioData = {
  title: lstr(
    "Ta première interaction au resort",
    "Your first interaction at the resort",
    undefined,
    "Sua primeira conversa no resort",
  ),
  lines: [
    {
      speakerLabel: lstr("Réceptionniste", "Receptionist", undefined, "Recepcionista"),
      speakerKind: "host",
      target: "¡Buenas tardes! ¿Cómo está?",
    },
    {
      speakerLabel: lstr("Toi", "You", undefined, "Você"),
      speakerKind: "self",
      target: "Buenas tardes. Muy bien, gracias. ¿Y usted?",
    },
    {
      speakerLabel: lstr("Réceptionniste", "Receptionist", undefined, "Recepcionista"),
      speakerKind: "host",
      target: "Todo bien. ¿Su nombre, por favor?",
    },
    {
      speakerLabel: lstr("Toi", "You", undefined, "Você"),
      speakerKind: "self",
      target: "Me llamo Marc. Soy de Quebec.",
    },
    {
      speakerLabel: lstr("Réceptionniste", "Receptionist", undefined, "Recepcionista"),
      speakerKind: "host",
      target: "Mucho gusto. Bienvenido.",
    },
    {
      speakerLabel: lstr("Toi", "You", undefined, "Você"),
      speakerKind: "self",
      target: "Mucho gusto. Gracias.",
    },
  ],
};

const firstPhrasesSection: YoIntroDetailedSection = {
  id: "intro_card_first_phrases",
  emoji: "👋",
  title: lstr(
    "Tes premières phrases utiles",
    "Your first useful phrases",
    undefined,
    "Suas primeiras frases úteis",
  ),
  bulletGroups: [
    {
      heading: lstr("Salutations", "Greetings", undefined, "Cumprimentos"),
      items: [
        {
          target: "Hola",
          translation: lstr("Salut / Bonjour", "Hi / Hello", undefined, "Oi / Olá"),
        },
        {
          target: "Buenos días",
          translation: lstr("Bonjour le matin", "Good morning", undefined, "Bom dia"),
        },
        {
          target: "Buenas tardes",
          translation: lstr("Bon après-midi", "Good afternoon", undefined, "Boa tarde"),
        },
        {
          target: "Buenas noches",
          translation: lstr(
            "Bonsoir / Bonne nuit",
            "Good evening / Good night",
            undefined,
            "Boa noite",
          ),
        },
      ],
    },
    {
      heading: lstr("Comment ça va", "How are you", undefined, "Como vai"),
      items: [
        {
          target: "¿Cómo estás?",
          translation: lstr("Comment vas-tu ?", "How are you? (informal)", undefined, "Tudo bem? (informal)"),
        },
        {
          target: "¿Cómo está?",
          translation: lstr("Comment allez-vous ?", "How are you? (formal)", undefined, "Como vai o senhor / a senhora? (formal)"),
        },
        {
          target: "Bien, gracias",
          translation: lstr("Bien, merci", "Good, thanks", undefined, "Bem, obrigado"),
        },
        {
          target: "Todo bien",
          translation: lstr("Tout va bien", "All good", undefined, "Tudo certo"),
        },
      ],
    },
    {
      heading: lstr("Se présenter", "Introduce yourself", undefined, "Apresentar-se"),
      items: [
        {
          target: "Me llamo [ton prénom]",
          translation: lstr(
            "Je m’appelle...",
            "My name is...",
            undefined,
            "Meu nome é...",
          ),
        },
        {
          target: "Soy de Quebec",
          translation: lstr("Je viens du Québec", "I’m from Quebec", undefined, "Sou do Quebec"),
        },
        {
          target: "Soy de Canadá",
          translation: lstr("Je viens du Canada", "I’m from Canada", undefined, "Sou do Canadá"),
        },
        {
          target: "Mucho gusto",
          translation: lstr("Enchanté", "Nice to meet you", undefined, "Prazer em conhecer"),
        },
      ],
    },
    {
      heading: lstr("Au revoir", "Goodbye", undefined, "Tchau"),
      items: [
        { target: "Adiós", translation: lstr("Au revoir", "Goodbye", undefined, "Tchau") },
        {
          target: "Hasta luego",
          translation: lstr("À plus tard", "See you later", undefined, "Até logo"),
        },
        {
          target: "Hasta mañana",
          translation: lstr("À demain", "See you tomorrow", undefined, "Até amanhã"),
        },
        {
          target: "Hasta la próxima",
          translation: lstr("À la prochaine", "Until next time", undefined, "Até a próxima"),
        },
        {
          target: "Nos vemos",
          translation: lstr("On se revoit", "We’ll see each other", undefined, "A gente se vê"),
        },
      ],
    },
  ],
  dialogue: hotelCheckinDialogue,
  visualHint: "conversation-bubbles",
  imagePath: YO_DO_IMAGES.conversation,
  imageAlt: YO_DO_IMAGE_ALT.conversation,
};

const detailedSections: YoIntroDetailedSection[] = [
  geographySection,
  historySection,
  foodSection,
  firstPhrasesSection,
];

// ─────────────────────────────────────────────────────────────────────────
// Dominican Republic pocket dictionary (A1-safe).
// Strictly kid/family-friendly: NO coño, NO singar, NO cuero, NO mature
// slang. Those land in a future "à reconnaître mais ne pas utiliser"
// B1+ list, never here.
// ─────────────────────────────────────────────────────────────────────────

const dominicanDictionary: YoDominicanExpression[] = [
  {
    id: "dict_que_lo_que",
    target: "¿Qué lo qué?",
    translation: lstr("Quoi de neuf ?", "What’s up?", undefined, "E aí?"),
  },
  {
    id: "dict_tato",
    target: "¡Tato!",
    translation: lstr("Parfait / OK", "Perfect / OK", undefined, "Perfeito / Beleza"),
  },
  {
    id: "dict_vaina",
    target: "una vaina",
    translation: lstr("un truc / une affaire", "a thing / a deal", undefined, "uma coisa / um negócio"),
  },
  {
    id: "dict_chin",
    target: "un chin",
    translation: lstr("un peu", "a little bit", undefined, "um pouquinho"),
  },
  {
    id: "dict_chevere",
    target: "¡Qué chévere!",
    translation: lstr("C’est cool", "How cool!", undefined, "Que legal!"),
  },
  {
    id: "dict_guagua",
    target: "la guagua",
    translation: lstr("l’autobus / minibus", "the bus / minibus", undefined, "o ônibus / micro-ônibus"),
  },
  {
    id: "dict_napa",
    target: "la ñapa",
    translation: lstr(
      "le petit extra gratuit",
      "the small free extra",
      undefined,
      "o chorinho (o extra de graça)",
    ),
  },
  {
    id: "dict_chinola",
    target: "chinola",
    translation: lstr("fruit de la passion", "passion fruit", undefined, "maracujá"),
  },
  {
    id: "dict_lechosa",
    target: "lechosa",
    translation: lstr("papaye", "papaya", undefined, "mamão"),
  },
  {
    id: "dict_colmado",
    target: "el colmado",
    translation: lstr(
      "petite épicerie de quartier",
      "neighborhood corner store",
      undefined,
      "a vendinha do bairro",
    ),
  },
  {
    id: "dict_provecho",
    target: "¡Provecho!",
    translation: lstr("Bon appétit", "Enjoy your meal", undefined, "Bom apetite"),
  },
  {
    id: "dict_salud",
    target: "¡Salud!",
    translation: lstr("Santé", "Cheers", undefined, "Saúde"),
  },
  {
    id: "dict_diache",
    target: "¡Diache!",
    translation: lstr("Sapristi / wow", "Goodness / wow", undefined, "Nossa! / Caramba!"),
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Lessons. Intro is free_preview, Modules 2-3 are live premium previews,
// and Modules 4-5 remain coming-soon placeholders with no fake route.
// ─────────────────────────────────────────────────────────────────────────

const lessons: YoLesson[] = [
  {
    id: "voyage_es_do_intro",
    position: 1,
    title: lstr("Intro", "Intro", undefined, "Introdução"),
    subtitle: lstr(
      "Géographie, culture, premières phrases et expressions du quotidien.",
      "Geography, culture, first phrases, and everyday expressions.",
      undefined,
      "Geografia, cultura, primeiras frases e expressões do dia a dia.",
    ),
    status: "free_preview",
    estimatedMinutes: 12,
    cards: introCards,
  },
  {
    id: "voyage_es_do_arrival",
    position: 2,
    title: lstr("Arrivée et hôtel", "Arrival and hotel", undefined, "Chegada e hotel"),
    subtitle: lstr(
      "Passer la douane, prendre un taxi, parler à la réception.",
      "Going through customs, catching a taxi, speaking with reception.",
      undefined,
      "Passar pela alfândega, pegar um táxi, falar com a recepção.",
    ),
    status: "available",
    estimatedMinutes: 18,
    cards: [],
  },
  {
    id: "voyage_es_do_food",
    position: 3,
    title: lstr("Manger et commander", "Eating and ordering", undefined, "Comer e pedir"),
    subtitle: lstr(
      "Lire un menu, commander, payer, demander l’addition.",
      "Reading a menu, ordering, paying, asking for the bill.",
      undefined,
      "Ler um cardápio, fazer o pedido, pagar e pedir a conta.",
    ),
    status: "available",
    estimatedMinutes: 20,
    cards: [],
  },
  {
    id: "voyage_es_do_navigation",
    position: 4,
    title: lstr(
      "Se déplacer et explorer",
      "Getting around and exploring",
      undefined,
      "Circular e explorar",
    ),
    subtitle: lstr(
      "Demander son chemin, prendre la guagua ou un taxi, raconter une petite aventure.",
      "Asking for directions, taking the guagua or a taxi, telling a small adventure.",
      undefined,
      "Pedir informações, pegar a guagua ou um táxi, contar uma pequena aventura.",
    ),
    status: "available",
    estimatedMinutes: 22,
    cards: [],
  },
  {
    id: "voyage_es_do_conversation",
    position: 5,
    title: lstr(
      "Imprévus et mission finale A2",
      "Unexpected situations and final A2 mission",
      undefined,
      "Imprevistos e missão final A2",
    ),
    subtitle: lstr(
      "Capstone A2 voyage : résoudre les imprévus, comprendre l'espagnol rapide et terminer ton voyage.",
      "A2 travel capstone: handle unexpected situations, understand fast Spanish, and complete your trip.",
      undefined,
      "Desafio final de viagem A2: lidar com imprevistos, entender espanhol rápido e concluir a sua viagem.",
    ),
    status: "available",
    estimatedMinutes: 28,
    cards: [],
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Lesson path (compact view used on the page above the Intro cards)
// ─────────────────────────────────────────────────────────────────────────

const lessonPath: YoLessonPathStep[] = lessons.map((lesson) => ({
  id: lesson.id,
  position: lesson.position,
  title: lesson.title,
  ctaLabel:
    lesson.status === "free_preview"
      ? lstr("Commencer", "Start", "Empezar", "Começar")
      : lesson.status === "available"
        ? lstr("Ouvrir", "Open", "Abrir", "Abrir")
        : lstr("Bientôt", "Coming soon", "Próximamente", "Em breve"),
  status: lesson.status,
  href:
    lesson.id === "voyage_es_do_arrival"
      ? "/yo/langues/espagnol/pays/republique-dominicaine/module-2"
      : lesson.id === "voyage_es_do_food"
        ? "/yo/langues/espagnol/pays/republique-dominicaine/module-3"
        : lesson.id === "voyage_es_do_navigation"
          ? "/yo/langues/espagnol/pays/republique-dominicaine/module-4"
          : lesson.id === "voyage_es_do_conversation"
            ? "/yo/langues/espagnol/pays/republique-dominicaine/module-5"
            : undefined,
}));

// ─────────────────────────────────────────────────────────────────────────
// Flashcard deck (12 cards). A1 = friendly Dominican expressions only.
// ─────────────────────────────────────────────────────────────────────────

const flashcardDeck: YoFlashcard[] = ([
  {
    id: "deck_que_lo_que",
    front: "¿Qué lo qué?",
    back: lstr("Quoi de neuf ?", "What’s up?", undefined, "E aí?"),
    hint: lstr(
      "Salutation informelle typique en République dominicaine, entre amis ou en famille.",
      "Informal greeting that's typical in the Dominican Republic — used with friends or family.",
      undefined,
      "Cumprimento informal típico da República Dominicana — usado com amigos ou família.",
    ),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
    isLocalExpression: true,
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_tato",
    front: "¡Tato!",
    back: lstr("Parfait / OK", "Perfect / OK", undefined, "Perfeito / Beleza"),
    hint: lstr(
      "Expression dominicaine très courante pour confirmer que tout est correct.",
      "Very common Dominican expression to confirm everything is alright.",
      undefined,
      "Expressão dominicana muito comum para confirmar que está tudo certo.",
    ),
    tag: lstr("expressions", "expressions", undefined, "expressões"),
    isLocalExpression: true,
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_buenos_dias",
    front: "Buenos días",
    back: lstr("Bonjour le matin", "Good morning", undefined, "Bom dia"),
    hint: lstr(
      "Salutation à utiliser jusqu’à midi environ.",
      "Greeting to use until about noon.",
      undefined,
      "Cumprimento para usar até mais ou menos o meio-dia.",
    ),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_buenas_tardes",
    front: "Buenas tardes",
    back: lstr("Bon après-midi", "Good afternoon", undefined, "Boa tarde"),
    hint: lstr(
      "Salutation utilisée de l’après-midi jusqu’en début de soirée.",
      "Greeting used from the afternoon until early evening.",
      undefined,
      "Cumprimento usado da tarde até o começo da noite.",
    ),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_buenas_noches",
    front: "Buenas noches",
    back: lstr(
      "Bonsoir / Bonne nuit",
      "Good evening / Good night",
      undefined,
      "Boa noite",
    ),
    hint: lstr(
      "Sert aussi bien à dire bonsoir qu’à souhaiter bonne nuit.",
      "Works for both saying good evening and wishing good night.",
      undefined,
      "Serve tanto para cumprimentar à noite quanto para dar boa-noite ao se despedir.",
    ),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_mucho_gusto",
    front: "Mucho gusto",
    back: lstr("Enchanté", "Nice to meet you", undefined, "Prazer em conhecer"),
    hint: lstr(
      "À dire quand on rencontre quelqu’un pour la première fois.",
      "To say when you meet someone for the first time.",
      undefined,
      "Para dizer quando você conhece alguém pela primeira vez.",
    ),
    tag: lstr("présentation", "introductions", undefined, "apresentações"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_hasta_luego",
    front: "Hasta luego",
    back: lstr("À plus tard", "See you later", undefined, "Até logo"),
    hint: lstr(
      "Au revoir poli et neutre, à utiliser presque partout.",
      "Polite, neutral goodbye — works almost everywhere.",
      undefined,
      "Despedida educada e neutra — funciona em quase todo lugar.",
    ),
    tag: lstr("au revoir", "goodbyes", undefined, "despedidas"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_el_pais",
    front: "el país",
    back: lstr("le pays", "the country", undefined, "o país"),
    tag: lstr("vocabulaire", "vocabulary", undefined, "vocabulário"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_santo_domingo",
    front: "Santo Domingo",
    back: lstr("la capitale historique", "the historic capital", undefined, "a capital histórica"),
    hint: lstr(
      "Ville essentielle pour comprendre l’histoire des Amériques et la Zona Colonial.",
      "An essential city for understanding the history of the Americas and the Zona Colonial.",
      undefined,
      "Uma cidade essencial para entender a história das Américas e a Zona Colonial.",
    ),
    tag: lstr("pays", "country facts", undefined, "dados do país"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_el_arroz",
    front: "el arroz",
    back: lstr("le riz", "rice", undefined, "arroz"),
    tag: lstr("table", "table", undefined, "à mesa"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_teacher_bridge_conversation",
    front: "Quiero practicar la conversación.",
    back: lstr(
      "Je veux pratiquer la conversation.",
      "I want to practice conversation.",
      undefined,
      "Quero praticar conversação.",
    ),
    hint: lstr(
      "Phrase passerelle à dire à ton professeur pour transformer tes flashcards en pratique orale.",
      "A bridge phrase to tell your teacher so your flashcards become speaking practice.",
      undefined,
      "Uma frase-ponte para dizer ao seu professor, para que seus flashcards virem prática de conversa.",
    ),
    tag: lstr("professeur", "teacher practice", undefined, "prática com professor"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
  {
    id: "deck_la_cuenta",
    front: "la cuenta, por favor",
    back: lstr(
      "l’addition, s’il vous plaît",
      "the bill, please",
      undefined,
      "a conta, por favor",
    ),
    hint: lstr(
      "Phrase universellement comprise au restaurant.",
      "Universally understood phrase at restaurants.",
      undefined,
      "Frase entendida em qualquer restaurante.",
    ),
    tag: lstr("table", "table", undefined, "à mesa"),
    visualHint: "tropical-flashcard",
    imagePath: YO_DO_IMAGES.flashcard,
  },
] satisfies YoFlashcard[]).map((card) => ({
  ...card,
  imagePath: YO_DO_IMAGES.flashcard,
  imageAlt: YO_DO_IMAGE_ALT.flashcard,
}));

// ─────────────────────────────────────────────────────────────────────────
// Quiz questions (5 questions, single-answer multiple choice).
// Notable EN difference: option C of the capital question is rendered as
// "Santo Domingo" in EN (vs. "Saint-Domingue" in FR), matching the
// product spec.
// ─────────────────────────────────────────────────────────────────────────

const quizQuestions: YoQuizQuestion[] = [
  {
    id: "quiz_capital",
    prompt: lstr(
      "Pourquoi Santo Domingo est-elle importante dans l’histoire des Amériques ?",
      "Why is Santo Domingo important in the history of the Americas?",
      undefined,
      "Por que Santo Domingo é importante na história das Américas?",
    ),
    options: [
      {
        id: "a",
        label: lstr(
          "Parce que c’est une capitale historique liée aux premières colonies espagnoles du Nouveau Monde",
          "Because it is a historic capital linked to the first Spanish colonies in the New World",
          undefined,
          "Porque é uma capital histórica ligada às primeiras colônias espanholas no Novo Mundo",
        ),
      },
      { id: "b", label: lstr("Parce que c’est la plus grande plage du pays", "Because it is the country's biggest beach", undefined, "Porque é a maior praia do país") },
      { id: "c", label: lstr("Parce que tout le monde y parle français", "Because everyone there speaks French", undefined, "Porque lá todo mundo fala francês") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "Santo Domingo est liée aux débuts de la présence espagnole dans les Amériques. La Zona Colonial permet encore de voir une partie de cette histoire.",
      "Santo Domingo is linked to the early Spanish presence in the Americas. The Zona Colonial still lets you see part of that history.",
      undefined,
      "Santo Domingo está ligada à primeira presença espanhola nas Américas. A Zona Colonial ainda deixa ver parte dessa história.",
    ),
  },
  {
    id: "quiz_morning_greeting",
    prompt: lstr(
      "Quel est le meilleur début de réponse si quelqu’un te dit : « Buenas tardes, ¿cómo está? »",
      "What is the best way to start answering if someone says: “Buenas tardes, ¿cómo está?”",
      undefined,
      "Qual é a melhor forma de começar a responder se alguém disser: “Buenas tardes, ¿cómo está?”",
    ),
    options: [
      { id: "a", label: lstr("Buenas tardes. Muy bien, gracias.", "Buenas tardes. Muy bien, gracias.", undefined, "Buenas tardes. Muy bien, gracias.") },
      { id: "b", label: lstr("La cuenta, por favor.", "La cuenta, por favor.", undefined, "La cuenta, por favor.") },
      { id: "c", label: lstr("Hasta mañana.", "Hasta mañana.", undefined, "Hasta mañana.") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "Tu reprends la salutation de l’autre personne, puis tu réponds simplement : « Muy bien, gracias. »",
      "You echo the other person's greeting, then answer simply: “Muy bien, gracias.”",
      undefined,
      "Você repete o cumprimento da outra pessoa e depois responde de forma simples: “Muy bien, gracias.”",
    ),
  },
  {
    id: "quiz_mucho_gusto",
    prompt: lstr(
      "« Mucho gusto » veut dire…",
      "“Mucho gusto” means…",
      undefined,
      "“Mucho gusto” quer dizer…",
    ),
    options: [
      { id: "a", label: lstr("Enchanté", "Nice to meet you", undefined, "Prazer em conhecer") },
      { id: "b", label: lstr("À demain", "See you tomorrow", undefined, "Até amanhã") },
      { id: "c", label: lstr("Je veux du café", "I want coffee", undefined, "Quero café") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "« Mucho gusto » se dit lorsqu’on rencontre quelqu’un pour la première fois. Littéralement : « beaucoup de plaisir ».",
      "“Mucho gusto” is said when meeting someone for the first time. Literally: “much pleasure.”",
      undefined,
      "“Mucho gusto” se diz ao conhecer alguém pela primeira vez. Literalmente: “muito prazer”.",
    ),
  },
  {
    id: "quiz_bandera",
    prompt: lstr(
      "Le plat « La Bandera Dominicana » contient souvent…",
      "“La Bandera Dominicana” usually contains…",
      undefined,
      "“La Bandera Dominicana” costuma ter…",
    ),
    options: [
      {
        id: "a",
        label: lstr(
          "Riz, haricots et viande",
          "Rice, beans, and meat",
          undefined,
          "Arroz, feijão e carne",
        ),
      },
      {
        id: "b",
        label: lstr(
          "Pâtes, fromage et tomate",
          "Pasta, cheese, and tomato",
          undefined,
          "Macarrão, queijo e tomate",
        ),
      },
      {
        id: "c",
        label: lstr("Sushi et sauce soya", "Sushi and soy sauce", undefined, "Sushi e shoyu"),
      },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "C’est le plat national du quotidien : arroz blanco, habichuelas rojas, pollo ou carne, souvent avec du plátano frito.",
      "It’s the everyday national dish: arroz blanco, habichuelas rojas, pollo or carne, often with plátano frito.",
      undefined,
      "É o prato nacional do dia a dia: arroz blanco, habichuelas rojas, pollo ou carne, muitas vezes com plátano frito.",
    ),
  },
  {
    id: "quiz_que_lo_que",
    prompt: lstr(
      "Pourquoi « ¿Qué lo qué? » n’est-il pas exactement comme l’espagnol de manuel ?",
      "Why is “¿Qué lo qué?” not exactly like textbook Spanish?",
      undefined,
      "Por que “¿Qué lo qué?” não é exatamente o espanhol dos livros?",
    ),
    options: [
      {
        id: "a",
        label: lstr("Parce que c’est une salutation locale dominicaine, surtout informelle", "Because it is a local Dominican greeting, mostly informal", undefined, "Porque é um cumprimento local dominicano, sobretudo informal"),
      },
      { id: "b", label: lstr("Parce que c’est une phrase écrite seulement dans les hôtels", "Because it is only a written phrase in hotels", undefined, "Porque é uma frase que só aparece escrita nos hotéis") },
      { id: "c", label: lstr("Parce que cela veut dire « merci beaucoup »", "Because it means “thank you very much”", undefined, "Porque quer dizer “muito obrigado”") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "C’est une expression dominicaine familière. Tu peux la reconnaître, mais dans une première rencontre formelle, reste avec « Buenos días » ou « Buenas tardes ».",
      "It is a familiar Dominican expression. You can recognize it, but in a first formal meeting, stay with “Buenos días” or “Buenas tardes.”",
      undefined,
      "É uma expressão dominicana informal. Você pode reconhecê-la, mas num primeiro encontro formal fique com “Buenos días” ou “Buenas tardes”.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Intro progress strip
// ─────────────────────────────────────────────────────────────────────────

export const dominicanRepublicA1PanoramaMiniQuizzes = {
  geography: [
    {
      id: "rd_intro_geography_demo_quiz",
      prompt: lstr(
        "Question démo sur le panorama du pays.",
        "Demo question about the country panorama.",
        undefined,
        "Pergunta de demonstração sobre o panorama do país.",
      ),
      options: [
        { id: "a", label: lstr("Réponse démo A", "Demo answer A", undefined, "Resposta de demonstração A") },
        { id: "b", label: lstr("Réponse démo B", "Demo answer B", undefined, "Resposta de demonstração B") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Feedback démo à remplacer par le vrai contenu révisé.",
        "Demo feedback to replace with reviewed content.",
        undefined,
        "Feedback de demonstração, a ser substituído por conteúdo revisado.",
      ),
    },
  ],
  history: [
    {
      id: "rd_intro_history_demo_quiz",
      prompt: lstr(
        "Question démo sur le panorama historique.",
        "Demo question about the historical panorama.",
        undefined,
        "Pergunta de demonstração sobre o panorama histórico.",
      ),
      options: [
        { id: "a", label: lstr("Réponse démo A", "Demo answer A", undefined, "Resposta de demonstração A") },
        { id: "b", label: lstr("Réponse démo B", "Demo answer B", undefined, "Resposta de demonstração B") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Feedback démo à remplacer par le vrai contenu révisé.",
        "Demo feedback to replace with reviewed content.",
        undefined,
        "Feedback de demonstração, a ser substituído por conteúdo revisado.",
      ),
    },
  ],
  food: [
    {
      id: "rd_intro_food_demo_quiz",
      prompt: lstr(
        "Question démo sur le panorama gastronomique.",
        "Demo question about the food panorama.",
        undefined,
        "Pergunta de demonstração sobre o panorama gastronômico.",
      ),
      options: [
        { id: "a", label: lstr("Réponse démo A", "Demo answer A", undefined, "Resposta de demonstração A") },
        { id: "b", label: lstr("Réponse démo B", "Demo answer B", undefined, "Resposta de demonstração B") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Feedback démo à remplacer par le vrai contenu révisé.",
        "Demo feedback to replace with reviewed content.",
        undefined,
        "Feedback de demonstração, a ser substituído por conteúdo revisado.",
      ),
    },
  ],
  phrases: [
    {
      id: "rd_intro_phrases_demo_quiz",
      prompt: lstr(
        "Question démo sur les premières phrases.",
        "Demo question about the first phrases.",
        undefined,
        "Pergunta de demonstração sobre as primeiras frases.",
      ),
      options: [
        { id: "a", label: lstr("Réponse démo A", "Demo answer A", undefined, "Resposta de demonstração A") },
        { id: "b", label: lstr("Réponse démo B", "Demo answer B", undefined, "Resposta de demonstração B") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Feedback démo à remplacer par le vrai contenu révisé.",
        "Demo feedback to replace with reviewed content.",
        undefined,
        "Feedback de demonstração, a ser substituído por conteúdo revisado.",
      ),
    },
  ],
  culture: [
    {
      id: "rd_intro_culture_demo_quiz",
      prompt: lstr(
        "Question démo sur le panorama culturel.",
        "Demo question about the cultural panorama.",
        undefined,
        "Pergunta de demonstração sobre o panorama cultural.",
      ),
      options: [
        { id: "a", label: lstr("Réponse démo A", "Demo answer A", undefined, "Resposta de demonstração A") },
        { id: "b", label: lstr("Réponse démo B", "Demo answer B", undefined, "Resposta de demonstração B") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Feedback démo à remplacer par le vrai contenu révisé.",
        "Demo feedback to replace with reviewed content.",
        undefined,
        "Feedback de demonstração, a ser substituído por conteúdo revisado.",
      ),
    },
  ],
} satisfies Record<string, YoQuizQuestion[]>;

export const dominicanRepublicA1ListeningDemo = {
  id: "rd-intro-listening-demo",
  title: lstr("Se repérer à Saint-Domingue", "Finding your way in Santo Domingo", "Orientarse en Santo Domingo", "Achando o caminho em Santo Domingo"),
  subtitle: lstr(
    "Écoute trois phrases en espagnol latino-américain. Tu peux aussi lire chaque phrase.",
    "Listen to three phrases in Latin American Spanish. You can also read each phrase.",
    "Escucha tres frases en español latinoamericano. También puedes leer cada frase.",
    "Ouça três frases em espanhol latino-americano. Você também pode ler cada frase.",
  ),
  audioLocale: "es-419",
  items: [
    {
      id: "rd-intro-airport-exit",
      audioText: "Disculpe, ¿dónde está la salida?",
      prompt: lstr("À l’aéroport, que cherche la personne ?", "At the airport, what is the traveller looking for?", "En el aeropuerto, ¿qué busca la persona?", "No aeroporto, o que o viajante está procurando?"),
      options: [
        { id: "market", label: lstr("Le marché", "The market", "El mercado", "O mercado") },
        { id: "exit", label: lstr("La sortie", "The exit", "La salida", "A saída") },
        { id: "stadium", label: lstr("Le stade", "The stadium", "El estadio", "O estádio") },
      ],
      correctOptionId: "exit",
      explanation: lstr("« La salida » désigne la sortie.", "“La salida” means the exit.", "La persona quiere saber por dónde se sale.", "“La salida” quer dizer a saída."),
    },
    {
      id: "rd-intro-street-direction",
      audioText: "Gire a la izquierda.",
      prompt: lstr("Dans la rue, quelle direction te donne-t-on ?", "In the street, which direction are you given?", "En la calle, ¿qué indicación te dan?", "Na rua, qual direção indicam para você?"),
      options: [
        { id: "straight", label: lstr("Continuer tout droit", "Keep going straight", "Seguir todo recto", "Seguir em frente") },
        { id: "right", label: lstr("Tourner à droite", "Turn right", "Girar a la derecha", "Virar à direita") },
        { id: "left", label: lstr("Tourner à gauche", "Turn left", "Girar a la izquierda", "Virar à esquerda") },
      ],
      correctOptionId: "left",
      explanation: lstr("« A la izquierda » signifie « à gauche ».", "“A la izquierda” means to the left.", "La indicación es doblar a la izquierda.", "“A la izquierda” quer dizer à esquerda."),
    },
    {
      id: "rd-intro-repeat",
      audioText: "¿Puede repetir, por favor?",
      prompt: lstr("Que demande la personne qui vient d’entendre l’itinéraire ?", "What does the traveller ask after hearing the directions?", "¿Qué pide la persona después de escuchar las indicaciones?", "O que o viajante pede depois de ouvir as indicações?"),
      options: [
        { id: "repeat", label: lstr("De répéter les indications", "To hear the directions again", "Que le repitan las indicaciones", "Que repitam as indicações") },
        { id: "write", label: lstr("D’écrire le nom de la rue", "To have the street name written down", "Que le escriban el nombre de la calle", "Que escrevam o nome da rua") },
        { id: "time", label: lstr("De lui donner l’heure", "To be told the time", "Que le digan la hora", "Que digam as horas") },
      ],
      correctOptionId: "repeat",
      explanation: lstr("« Repetir » veut dire « répéter ». « Por favor » rend la demande polie.", "“Repetir” means to repeat. “Por favor” makes the request polite.", "« Repetir » es decir algo otra vez. « Por favor » expresa cortesía.", "“Repetir” quer dizer repetir. “Por favor” deixa o pedido educado."),
    },
  ],
};

const introProgress: YoIntroProgressStats = {
  title: lstr(
    "Commence ton intro gratuite",
    "Start your free intro",
    undefined,
    "Comece sua introdução gratuita",
  ),
  description: lstr(
    "Cette intro te donne les bases pour comprendre le pays, saluer, te présenter, reconnaître quelques expressions dominicaines et tester ta mémoire avec quiz + flashcards.",
    "This intro gives you the basics to understand the country, greet people, introduce yourself, recognize a few Dominican expressions, and test your memory with the quiz and flashcards.",
    undefined,
    "Esta introdução dá a você o básico para entender o país, cumprimentar as pessoas, se apresentar, reconhecer algumas expressões dominicanas e testar sua memória com o quiz e os flashcards.",
  ),
  stats: [
    {
      id: "stat_sections",
      value: 4,
      label: lstr("sections à explorer", "sections to explore", undefined, "seções para explorar"),
    },
    {
      id: "stat_questions",
      value: 5,
      label: lstr("questions de quiz", "quiz questions", undefined, "perguntas de quiz"),
    },
    {
      id: "stat_flashcards",
      value: 12,
      label: lstr("cartes flash", "flashcards", undefined, "flashcards"),
    },
    {
      id: "stat_dialogue",
      value: 1,
      label: lstr("mini-dialogue", "mini-dialogue", undefined, "minidiálogo"),
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────
// Marketing features
// ─────────────────────────────────────────────────────────────────────────

const unlockFeatures: YoFeature[] = [
  {
    id: "unlock_modules",
    label: lstr("5 modules complets", "5 full modules", undefined, "5 módulos completos"),
    icon: "layers",
  },
  {
    id: "unlock_missions",
    label: lstr("Missions réelles", "Real-world missions", undefined, "Missões da vida real"),
    icon: "compass",
  },
  {
    id: "unlock_quiz_audio",
    label: lstr(
      "Quiz + Flashcards + Audio",
      "Quiz + Flashcards + Audio",
      undefined,
      "Quiz + Flashcards + Áudio",
    ),
    icon: "headphones",
  },
  {
    id: "unlock_expressions",
    label: lstr(
      "Expressions locales dominicaines",
      "Local Dominican expressions",
      undefined,
      "Expressões dominicanas locais",
    ),
    icon: "sparkles",
  },
  {
    id: "unlock_smart_review",
    label: lstr("Révision intelligente", "Smart review", undefined, "Revisão inteligente"),
    icon: "shield-check",
  },
  {
    id: "unlock_one_time",
    label: lstr("Paiement unique", "One-time payment", undefined, "Pagamento único"),
    icon: "infinity",
  },
];

const bottomFeatures: YoFeature[] = [
  {
    id: "feat_audio_examples",
    label: lstr("Écouter les expressions", "Listen to the expressions", "Escucha las expresiones", "Ouça as expressões"),
    icon: "headphones",
  },
  {
    id: "feat_flashcards",
    label: lstr("Cartes de vocabulaire", "Vocabulary flashcards", "Tarjetas de vocabulario", "Flashcards de vocabulário"),
    icon: "layers",
  },
  {
    id: "feat_daily_missions",
    label: lstr("Missions du quotidien", "Everyday missions", "Misiones cotidianas", "Missões do dia a dia"),
    icon: "compass",
  },
  {
    id: "feat_real_teachers",
    label: lstr(
      "Professeurs réels sur Pratiqo",
      "Real teachers on Pratiqo",
      "Profesores en Pratiqo",
      "Professores de verdade na Pratiqo",
    ),
    icon: "graduation-cap",
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Module
// ─────────────────────────────────────────────────────────────────────────

const module_: YoModule = {
  id: "voyage_es_do",
  productLine: "voyage",
  targetLanguage: "es",
  destinationCountry: "DO",
  destinationLabel: lstr("République dominicaine", "Dominican Republic", undefined, "República Dominicana"),
  cefrLevel: "A1",
  priceCents: 2499,
  currency: "CAD",
  freeLessonsCount: 1,
  productLabel: lstr("YoPratiqo · Voyage", "YoPratiqo · Travel", undefined, "YoPratiqo · Viagem"),
  heroTitle: lstr(
    "Espagnol pratique — République dominicaine",
    "Practical Spanish — Dominican Republic",
    undefined,
    "Espanhol prático — República Dominicana",
  ),
  heroSubtitle: lstr(
    "Apprends à vraiment parler sur place, avec culture, expressions locales et missions réelles.",
    "Learn how to actually speak on-site, with culture, local expressions, and real-life missions.",
    undefined,
    "Aprenda a falar de verdade quando estiver lá, com cultura, expressões locais e missões da vida real.",
  ),
  heroVisualHint: "hero-tropical",
  heroImagePath: YO_DO_IMAGES.hero,
  heroImageAlt: YO_DO_IMAGE_ALT.hero,
  cultureImagePath: YO_DO_IMAGES.culture,
  cultureImageAlt: YO_DO_IMAGE_ALT.culture,
  lessons,
};

// ─────────────────────────────────────────────────────────────────────────
// Public export consumed by the page
// ─────────────────────────────────────────────────────────────────────────

export const dominicanRepublicA1: YoIntroPageData = {
  module: module_,
  lessonPath,
  detailedSections,
  dominicanDictionary,
  flashcardDeck,
  quizQuestions,
  introProgress,
  unlockFeatures,
  bottomFeatures,
  // Legacy aliases — first item of each new array
  flashcardSample: flashcardDeck[0]!,
  quizSample: quizQuestions[0]!,
};
