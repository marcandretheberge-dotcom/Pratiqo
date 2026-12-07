// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
/**
 * YoPratiqo — Espagnol · Intro globale A1
 *
 * Hardcoded content for `/yo/langues/espagnol/intro`. Designed to sit
 * above the country modules in the new YoPratiqo information
 * architecture: a friendly, university-inspired tour of Spanish as a
 * world language before the learner picks a destination.
 *
 * Bilingual contract (same as the RD data file):
 *   - every learner-language string carries both FR and EN via
 *     `lstr(fr, en)`
 *   - Spanish target phrases are plain strings so they keep `lang="es"`
 *
 * A1 safety rule: kid/family-friendly only. No vulgar slang, no graphic
 * history, no political sloganeering. Numbers ("around 500 million
 * speakers") are intentionally rounded for an A1 audience.
 *
 * No Supabase, no Stripe, no payment math, no migrations. This file is
 * the single source of truth consumed by the intro page.
 */

import { lstr } from "@/lib/yo/localize";
import type {
  YoCoachOption,
  YoFlashcard,
  YoLocalizedString,
  YoQuizQuestion,
  YoReadingSection,
} from "@/lib/yo/types";

// ─────────────────────────────────────────────────────────────────────
// 1) Spanish in the world
// ─────────────────────────────────────────────────────────────────────

export interface SpanishStat {
  id: string;
  value: YoLocalizedString;
  label: YoLocalizedString;
}

const worldStats: SpanishStat[] = [
  {
    id: "stat_speakers",
    value: lstr("~500 M", "~500 M", undefined, "~500 mi"),
    label: lstr("personnes parlent espagnol", "people speak Spanish", undefined, "de pessoas falam espanhol"),
  },
  {
    id: "stat_countries",
    value: lstr("20+", "20+", undefined, "20+"),
    label: lstr(
      "pays où l’espagnol est officiel",
      "countries where Spanish is official",
      undefined,
      "países onde o espanhol é língua oficial",
    ),
  },
  {
    id: "stat_rank",
    value: lstr("2e / 3e", "2nd / 3rd", undefined, "2ª / 3ª"),
    label: lstr(
      "langue la plus parlée au monde",
      "most-spoken language in the world",
      undefined,
      "língua mais falada do mundo",
    ),
  },
  {
    id: "stat_continents",
    value: lstr("4", "4", undefined, "4"),
    label: lstr(
      "continents qui parlent espagnol",
      "continents that speak Spanish",
      undefined,
      "continentes que falam espanhol",
    ),
  },
];

const worldIntro: YoLocalizedString = lstr(
  "L’espagnol n’est pas une seule voix : c’est une famille de voix qui s’étend de l’Europe à l’Afrique, en passant par tout un continent américain. Apprendre l’espagnol, c’est ouvrir une porte vers un demi-milliard de personnes.",
  "Spanish is not one voice — it is a family of voices stretching from Europe to Africa to a whole American continent. Learning Spanish opens a door to half a billion people.",
  undefined,
  "O espanhol não é uma voz só — é uma família de vozes que vai da Europa à África e a todo um continente americano. Aprender espanhol abre a porta para meio bilhão de pessoas.",
);

// ─────────────────────────────────────────────────────────────────────
// 2) Origin of the language
// ─────────────────────────────────────────────────────────────────────

export interface SpanishOriginStep {
  id: string;
  era: YoLocalizedString;
  description: YoLocalizedString;
}

const originTimeline: SpanishOriginStep[] = [
  {
    id: "origin_latin",
    era: lstr("Antiquité", "Antiquity", undefined, "Antiguidade"),
    description: lstr(
      "Les soldats et marchands romains apportent le latin populaire dans la péninsule ibérique.",
      "Roman soldiers and merchants bring everyday Latin to the Iberian Peninsula.",
      undefined,
      "Soldados e comerciantes romanos levam o latim do dia a dia para a Península Ibérica.",
    ),
  },
  {
    id: "origin_castilian",
    era: lstr("Moyen Âge", "Middle Ages", undefined, "Idade Média"),
    description: lstr(
      "Le latin se transforme lentement en castillan, une langue née dans le nord de l’Espagne, autour de la Castille.",
      "Latin slowly turns into Castilian, a language born in northern Spain, around the kingdom of Castile.",
      undefined,
      "Aos poucos, o latim se transforma no castelhano, uma língua nascida no norte da Espanha, em torno do reino de Castela.",
    ),
  },
  {
    id: "origin_court",
    era: lstr("XIIIe siècle", "13th century", undefined, "Século XIII"),
    description: lstr(
      "Le roi Alphonse X « le Sage » fait écrire l’histoire, le droit et la science en castillan. La langue devient officielle.",
      "King Alfonso X “the Wise” has history, law, and science written in Castilian. The language becomes official.",
      undefined,
      "O rei Afonso X, “o Sábio”, manda escrever história, leis e ciência em castelhano. A língua se torna oficial.",
    ),
  },
  {
    id: "origin_americas",
    era: lstr("XVe–XVIe siècles", "15th–16th centuries", undefined, "Séculos XV–XVI"),
    description: lstr(
      "L’espagnol traverse l’Atlantique avec les voyages européens et rencontre des dizaines de langues autochtones, ce qui enrichira son vocabulaire pour toujours.",
      "Spanish crosses the Atlantic with European voyages and meets dozens of Indigenous languages, which will enrich its vocabulary forever.",
      undefined,
      "O espanhol atravessa o Atlântico com as viagens europeias e encontra dezenas de línguas indígenas, que vão enriquecer seu vocabulário para sempre.",
    ),
  },
  {
    id: "origin_today",
    era: lstr("Aujourd’hui", "Today", undefined, "Hoje"),
    description: lstr(
      "L’espagnol moderne reste une langue romane, proche du français et de l’italien, mais avec sa propre musique sur chaque continent.",
      "Modern Spanish is still a Romance language, close to French and Italian, but with its own music on every continent.",
      undefined,
      "O espanhol moderno continua sendo uma língua latina, próxima do português, do francês e do italiano, mas com uma música própria em cada continente.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 3) Spanish-speaking countries
// ─────────────────────────────────────────────────────────────────────

export interface SpanishRegion {
  id: string;
  region: YoLocalizedString;
  countries: YoLocalizedString;
  note: YoLocalizedString;
}

const regions: SpanishRegion[] = [
  {
    id: "region_europe",
    region: lstr("Europe", "Europe", undefined, "Europa"),
    countries: lstr("Espagne", "Spain", undefined, "Espanha"),
    note: lstr(
      "Le pays d’origine. On y parle aussi le catalan, le galicien et le basque selon la région.",
      "The country of origin. Catalan, Galician, and Basque are also spoken depending on the region.",
      undefined,
      "O país de origem. Dependendo da região, também se fala catalão, galego e basco.",
    ),
  },
  {
    id: "region_north_america",
    region: lstr("Amérique du Nord", "North America", undefined, "América do Norte"),
    countries: lstr("Mexique", "Mexico", undefined, "México"),
    note: lstr(
      "Le plus grand pays hispanophone par sa population, avec des accents très variés du nord au sud.",
      "The largest Spanish-speaking country by population, with accents that vary widely from north to south.",
      undefined,
      "O país hispanófono mais populoso, com sotaques que mudam muito do norte ao sul.",
    ),
  },
  {
    id: "region_central_america",
    region: lstr("Amérique centrale", "Central America", undefined, "América Central"),
    countries: lstr(
      "Guatemala, Honduras, Salvador, Nicaragua, Costa Rica, Panama",
      "Guatemala, Honduras, El Salvador, Nicaragua, Costa Rica, Panama",
      undefined,
      "Guatemala, Honduras, El Salvador, Nicarágua, Costa Rica, Panamá",
    ),
    note: lstr(
      "Des usages variés selon les communautés et les situations. Les exemples de cette introduction ne représentent pas tous ces pays.",
      "Usage varies between communities and situations. This introduction's examples do not represent all these countries.",
      undefined,
      "Os usos variam entre comunidades e situações. Os exemplos desta introdução não representam todos esses países.",
    ),
  },
  {
    id: "region_caribbean",
    region: lstr("Caraïbes", "Caribbean", undefined, "Caribe"),
    countries: lstr(
      "Cuba, République dominicaine, Porto Rico",
      "Cuba, Dominican Republic, Puerto Rico",
      undefined,
      "Cuba, República Dominicana, Porto Rico",
    ),
    note: lstr(
      "Des communautés et des usages divers. Le parcours dominicain existant explore des situations de voyage en République dominicaine, sans représenter toutes les Caraïbes.",
      "Diverse communities and usage. The existing Dominican journey explores travel situations in the Dominican Republic, not the whole Caribbean.",
      undefined,
      "Comunidades e usos diversos. O percurso dominicano explora situações de viagem na República Dominicana, não o Caribe inteiro.",
    ),
  },
  {
    id: "region_south_america",
    region: lstr("Amérique du Sud", "South America", undefined, "América do Sul"),
    countries: lstr(
      "Colombie, Venezuela, Équateur, Pérou, Bolivie, Chili, Argentine, Uruguay, Paraguay",
      "Colombia, Venezuela, Ecuador, Peru, Bolivia, Chile, Argentina, Uruguay, Paraguay",
      undefined,
      "Colômbia, Venezuela, Equador, Peru, Bolívia, Chile, Argentina, Uruguai, Paraguai",
    ),
    note: lstr(
      "Le Brésil n’est pas hispanophone : on y parle portugais. À garder en tête sur une carte.",
      "Brazil is not Spanish-speaking — Portuguese is the language there. Worth keeping in mind on a map.",
      undefined,
      "O Brasil não é hispanófono — lá se fala português, como você bem sabe. Vale lembrar ao olhar o mapa.",
    ),
  },
  {
    id: "region_africa",
    region: lstr("Afrique", "Africa", undefined, "África"),
    countries: lstr("Guinée équatoriale", "Equatorial Guinea", undefined, "Guiné Equatorial"),
    note: lstr(
      "L’espagnol y est une langue officielle, héritée d’une histoire coloniale plus tardive.",
      "Spanish is an official language there, inherited from a later colonial history.",
      undefined,
      "Lá o espanhol é língua oficial, herança de uma história colonial mais tardia.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 4) Why Spanish changes by country
// ─────────────────────────────────────────────────────────────────────

export interface SpanishVariation {
  id: string;
  title: YoLocalizedString;
  body: YoLocalizedString;
  /** Plain Spanish — rendered with `lang="es"`. */
  example?: string;
}

const variations: SpanishVariation[] = [
  {
    id: "variation_tu_vos_usted",
    title: lstr("Tú, vos, usted", "Tú, vos, usted", undefined, "Tú, vos, usted"),
    body: lstr(
      "« Tú », « vos » et « usted » servent à s’adresser à une personne. Leur usage dépend de la région, de la relation et de la situation : un pays n’emploie pas une seule forme.",
      "“Tú,” “vos” and “usted” address one person. Usage depends on the region, relationship and situation: a country does not use just one form.",
      "«Tú», «vos» y «usted» se usan para dirigirse a una persona. Su uso depende de la región, la relación y la situación: un país no utiliza una sola forma.",
      "“Tú”, “vos” e “usted” servem para falar com uma pessoa. O uso depende da região, da relação e da situação: um país não usa uma forma só.",
    ),
    example: "¿Cómo estás? · ¿Cómo está?",
  },
  {
    id: "variation_accent",
    title: lstr("L’accent change", "The accent changes", undefined, "O sotaque muda"),
    body: lstr(
      "Il existe plusieurs accents au sein d’un même pays. Écoute une personne dans une situation précise plutôt que d’attribuer une vitesse ou une clarté à toute une région.",
      "There are several accents within the same country. Listen to a person in a specific situation rather than assigning a speed or clarity to an entire region.",
      "Hay varios acentos dentro de un mismo país. Escucha a una persona en una situación concreta en vez de atribuir una velocidad o claridad a toda una región.",
      "Existem vários sotaques dentro de um mesmo país. Escute a pessoa numa situação concreta, em vez de atribuir uma velocidade ou clareza a uma região inteira.",
    ),
  },
  {
    id: "variation_vocab",
    title: lstr("Le vocabulaire varie", "Vocabulary varies", undefined, "O vocabulário varia"),
    body: lstr(
      "Un mot courant dans un pays peut être inconnu dans un autre. Exemple : « guagua » veut dire « autobus » en République dominicaine et à Cuba, mais « bébé » au Chili.",
      "A common word in one country can be unknown in another. For example, “guagua” means “bus” in the Dominican Republic and Cuba, but “baby” in Chile.",
      undefined,
      "Uma palavra comum em um país pode ser desconhecida em outro. Por exemplo, “guagua” quer dizer “ônibus” na República Dominicana e em Cuba, mas “bebê” no Chile.",
    ),
    example: "la guagua",
  },
  {
    id: "variation_register",
    title: lstr("La politesse aussi", "Politeness too", undefined, "A cortesia também"),
    body: lstr(
      "Observe comment ton interlocuteur s’adresse à toi. La politesse dépend aussi de la relation et du contexte, pas seulement du pays. Tu peux demander quelle forme utiliser.",
      "Notice how the other person addresses you. Politeness also depends on the relationship and context, not just the country. You can ask which form to use.",
      "Observa cómo se dirige a ti la otra persona. La cortesía también depende de la relación y del contexto, no solo del país. Puedes preguntar qué forma usar.",
      "Repare em como a outra pessoa fala com você. A cortesia também depende da relação e do contexto, não só do país. Você pode perguntar qual forma usar.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 5) Universal first words (pan-Hispanic, A1-safe)
// ─────────────────────────────────────────────────────────────────────

export interface SpanishUniversalWord {
  /** Plain Spanish — rendered with `lang="es"`. */
  target: string;
  translation: YoLocalizedString;
  hint?: YoLocalizedString;
}

const universalWords: SpanishUniversalWord[] = [
  {
    target: "Hola",
    translation: lstr("Bonjour / Salut", "Hello / Hi", undefined, "Olá / Oi"),
    hint: lstr(
      "Le mot le plus universel. Marche partout, du Mexique à l’Espagne.",
      "The most universal word. Works everywhere, from Mexico to Spain.",
      undefined,
      "A palavra mais universal. Funciona em todo lugar, do México à Espanha.",
    ),
  },
  {
    target: "Gracias",
    translation: lstr("Merci", "Thank you", undefined, "Obrigado / Obrigada"),
  },
  {
    target: "Por favor",
    translation: lstr("S’il vous plaît", "Please", undefined, "Por favor"),
  },
  {
    target: "Sí / No",
    translation: lstr("Oui / Non", "Yes / No", undefined, "Sim / Não"),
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
    target: "¿Cómo estás?",
    translation: lstr("Comment vas-tu ?", "How are you?", undefined, "Como vai?"),
    hint: lstr(
      "Phrase universelle pour saluer.",
      "Universal greeting phrase.",
      undefined,
      "Cumprimento universal.",
    ),
  },
  {
    target: "Me llamo…",
    translation: lstr("Je m’appelle…", "My name is…", undefined, "Meu nome é…"),
  },
  {
    target: "Mucho gusto",
    translation: lstr("Enchanté", "Nice to meet you", undefined, "Prazer em conhecer"),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 6) Quiz (5 questions, A1-friendly, pan-Hispanic)
// ─────────────────────────────────────────────────────────────────────

const quizQuestions: YoQuizQuestion[] = [
  {
    id: "spanish_quiz_countries",
    prompt: lstr(
      "Combien de pays ont l’espagnol comme langue officielle ?",
      "How many countries have Spanish as an official language?",
      undefined,
      "Em quantos países o espanhol é língua oficial?",
    ),
    options: [
      { id: "a", label: lstr("Environ 20", "About 20", undefined, "Cerca de 20") },
      { id: "b", label: lstr("Seulement 3", "Only 3", undefined, "Só 3") },
      { id: "c", label: lstr("Plus de 80", "More than 80", undefined, "Mais de 80") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "Environ 20 pays utilisent l’espagnol comme langue officielle. Cela inclut l’Espagne, presque toute l’Amérique latine et la Guinée équatoriale.",
      "Around 20 countries use Spanish as an official language. That includes Spain, nearly all of Latin America, and Equatorial Guinea.",
      undefined,
      "Cerca de 20 países têm o espanhol como língua oficial. Isso inclui a Espanha, quase toda a América Latina e a Guiné Equatorial.",
    ),
  },
  {
    id: "spanish_quiz_brazil",
    prompt: lstr(
      "Au Brésil, quelle est la langue officielle ?",
      "What is the official language of Brazil?",
      undefined,
      "Qual é a língua oficial do Brasil?",
    ),
    options: [
      { id: "a", label: lstr("Le portugais", "Portuguese", undefined, "Português") },
      { id: "b", label: lstr("L’espagnol", "Spanish", undefined, "Espanhol") },
      { id: "c", label: lstr("Le français", "French", undefined, "Francês") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "Le Brésil est entouré de pays hispanophones, mais sa langue officielle est le portugais. Astuce de carte utile à connaître.",
      "Brazil is surrounded by Spanish-speaking countries, but its official language is Portuguese. A useful map tip to know.",
      undefined,
      "O Brasil é cercado de países hispanófonos, mas a língua oficial é o português. Essa você já sabia!",
    ),
  },
  {
    id: "spanish_quiz_origin",
    prompt: lstr(
      "L’espagnol vient surtout de quelle langue ancienne ?",
      "Spanish mostly comes from which ancient language?",
      undefined,
      "O espanhol vem principalmente de qual língua antiga?",
    ),
    options: [
      { id: "a", label: lstr("Le latin", "Latin", undefined, "Latim") },
      { id: "b", label: lstr("Le grec ancien", "Ancient Greek", undefined, "Grego antigo") },
      { id: "c", label: lstr("L’arabe", "Arabic", undefined, "Árabe") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "L’espagnol descend du latin parlé par les Romains dans la péninsule ibérique. L’arabe a laissé du vocabulaire, mais la structure de la langue reste romane.",
      "Spanish descends from the Latin spoken by Romans on the Iberian Peninsula. Arabic left vocabulary behind, but the structure of the language is still Romance.",
      undefined,
      "O espanhol descende do latim falado pelos romanos na Península Ibérica. O árabe deixou vocabulário, mas a estrutura da língua continua latina.",
    ),
  },
  {
    id: "spanish_quiz_greeting",
    prompt: lstr(
      "Quelle est la salutation la plus universelle en espagnol ?",
      "Which is the most universal Spanish greeting?",
      undefined,
      "Qual é o cumprimento mais universal em espanhol?",
    ),
    options: [
      { id: "a", label: lstr("Hola", "Hola", undefined, "Hola") },
      { id: "b", label: lstr("¡Tato!", "¡Tato!", undefined, "¡Tato!") },
      { id: "c", label: lstr("Buenas guaguas", "Buenas guaguas", undefined, "Buenas guaguas") },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "« Hola » fonctionne dans tous les pays hispanophones. « ¡Tato! » est une expression dominicaine locale, et « buenas guaguas » n’existe pas.",
      "“Hola” works in every Spanish-speaking country. “¡Tato!” is a local Dominican expression, and “buenas guaguas” isn't a real phrase.",
      undefined,
      "“Hola” funciona em todos os países hispanófonos. “¡Tato!” é uma expressão local dominicana, e “buenas guaguas” não é uma frase de verdade.",
    ),
  },
  {
    id: "spanish_quiz_variation",
    prompt: lstr(
      "Pourquoi l’espagnol change-t-il selon le pays ?",
      "Why does Spanish change from one country to another?",
      undefined,
      "Por que o espanhol muda de um país para outro?",
    ),
    options: [
      {
        id: "a",
        label: lstr(
          "Les communautés et les situations ont des usages et des histoires différents",
          "Communities and situations have different usage and histories",
          undefined,
          "As comunidades e as situações têm usos e histórias diferentes",
        ),
      },
      {
        id: "b",
        label: lstr(
          "Parce que ce n’est pas vraiment la même langue",
          "Because it isn't really the same language",
          undefined,
          "Porque não é realmente a mesma língua",
        ),
      },
      {
        id: "c",
        label: lstr(
          "Parce que personne ne se comprend",
          "Because no one understands each other",
          undefined,
          "Porque ninguém se entende",
        ),
      },
    ],
    correctOptionId: "a",
    explanation: lstr(
      "Les variétés partagent une langue commune, mais certains mots et usages dépendent du contexte. Demander une reformulation aide quand un mot est nouveau pour toi.",
      "The varieties share a common language, but some words and usage depend on context. Asking someone to rephrase helps when a word is new to you.",
      undefined,
      "As variedades compartilham uma língua comum, mas algumas palavras e usos dependem do contexto. Pedir para a pessoa reformular ajuda quando uma palavra é nova para você.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 7) Flashcards (universal first words, pan-Hispanic)
// ─────────────────────────────────────────────────────────────────────

const flashcards: YoFlashcard[] = [
  {
    id: "spanish_flash_hola",
    front: "Hola",
    back: lstr("Bonjour / Salut", "Hello / Hi", undefined, "Olá / Oi"),
    hint: lstr(
      "Marche dans tous les pays hispanophones.",
      "Works in every Spanish-speaking country.",
      undefined,
      "Funciona em todos os países hispanófonos.",
    ),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
  },
  {
    id: "spanish_flash_gracias",
    front: "Gracias",
    back: lstr("Merci", "Thank you", undefined, "Obrigado / Obrigada"),
    tag: lstr("politesse", "politeness", undefined, "cortesia"),
  },
  {
    id: "spanish_flash_por_favor",
    front: "Por favor",
    back: lstr("S’il vous plaît", "Please", undefined, "Por favor"),
    tag: lstr("politesse", "politeness", undefined, "cortesia"),
  },
  {
    id: "spanish_flash_si_no",
    front: "Sí / No",
    back: lstr("Oui / Non", "Yes / No", undefined, "Sim / Não"),
    tag: lstr("essentiels", "essentials", undefined, "essenciais"),
  },
  {
    id: "spanish_flash_buenos_dias",
    front: "Buenos días",
    back: lstr("Bonjour le matin", "Good morning", undefined, "Bom dia"),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
  },
  {
    id: "spanish_flash_buenas_tardes",
    front: "Buenas tardes",
    back: lstr("Bon après-midi", "Good afternoon", undefined, "Boa tarde"),
    tag: lstr("salutations", "greetings", undefined, "cumprimentos"),
  },
  {
    id: "spanish_flash_como_estas",
    front: "¿Cómo estás?",
    back: lstr("Comment vas-tu ?", "How are you?", undefined, "Como vai?"),
    tag: lstr("conversation", "conversation", undefined, "conversa"),
  },
  {
    id: "spanish_flash_me_llamo",
    front: "Me llamo…",
    back: lstr("Je m’appelle…", "My name is…", undefined, "Meu nome é…"),
    tag: lstr("présentation", "introductions", undefined, "apresentações"),
  },
  {
    id: "spanish_flash_mucho_gusto",
    front: "Mucho gusto",
    back: lstr("Enchanté", "Nice to meet you", undefined, "Prazer em conhecer"),
    tag: lstr("présentation", "introductions", undefined, "apresentações"),
  },
  {
    id: "spanish_flash_adios",
    front: "Adiós",
    back: lstr("Au revoir", "Goodbye", undefined, "Tchau"),
    tag: lstr("au revoir", "goodbyes", undefined, "despedidas"),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 7b) Guided reading — "Mi primer texto en español"
//
// Pedagogical contract:
//   - Spanish body is intentionally simple A1 (Hola / me llamo / vivo /
//     quiero / no entiendo). Roughly 80 words split into two short
//     paragraphs so it reads well on mobile.
//   - Vocabulary helper carries BOTH French and English so the box looks
//     useful regardless of which UI locale the learner picked.
//   - Comprehension questions are localized in the UI language; correct
//     answers stay in Spanish-target form so the learner re-anchors on
//     the words from the reading.
// ─────────────────────────────────────────────────────────────────────

const readingSection: YoReadingSection = {
  id: "spanish_reading_first_text",
  eyebrow: lstr("Lecture guidée", "Guided reading", undefined, "Leitura guiada"),
  title: lstr(
    "Mi primer texto en español",
    "Mi primer texto en español",
    undefined,
    "Mi primer texto en español",
  ),
  subtitle: lstr(
    "Un court texte A1 pour entendre l’espagnol couler dans ta tête.",
    "A short A1 text so you can feel Spanish flow in your head.",
    undefined,
    "Um texto curto de nível A1 para você sentir o espanhol fluindo na cabeça.",
  ),
  bodyLines: [
    "Hola. Me llamo Ana. Hablo español. Vivo en Canadá, pero quiero viajar a la República Dominicana.",
    "Quiero aprender palabras útiles para el hotel, el restaurante y la playa. Me gusta practicar con frases simples. No hablo perfecto, pero puedo decir: hola, gracias, por favor y no entiendo. Para viajar, quiero hablar un poco más cada día.",
  ],
  vocabulary: [
    {
      target: "me llamo",
      translation: lstr("je m’appelle", "my name is", undefined, "meu nome é"),
    },
    {
      target: "vivo",
      translation: lstr("j’habite", "I live", undefined, "eu moro"),
    },
    {
      target: "quiero",
      translation: lstr("je veux", "I want", undefined, "eu quero"),
    },
    {
      target: "viajar",
      translation: lstr("voyager", "to travel", undefined, "viajar"),
    },
    {
      target: "palabras útiles",
      translation: lstr("mots utiles", "useful words", undefined, "palavras úteis"),
    },
    {
      target: "no entiendo",
      translation: lstr("je ne comprends pas", "I don’t understand", undefined, "não entendo"),
    },
  ],
  questions: [
    {
      id: "reading_q_name",
      prompt: lstr(
        "Comment s’appelle la personne dans le texte ?",
        "What is the name of the person in the text?",
        undefined,
        "Qual é o nome da pessoa do texto?",
      ),
      options: [
        { id: "a", label: lstr("Ana", "Ana", undefined, "Ana") },
        { id: "b", label: lstr("María", "María", undefined, "María") },
        { id: "c", label: lstr("Carmen", "Carmen", undefined, "Carmen") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "« Me llamo Ana » veut dire « Je m’appelle Ana ».",
        "“Me llamo Ana” means “My name is Ana.”",
        undefined,
        "“Me llamo Ana” quer dizer “Meu nome é Ana”.",
      ),
    },
    {
      id: "reading_q_where_lives",
      prompt: lstr(
        "Où vit Ana ?",
        "Where does Ana live?",
        undefined,
        "Onde a Ana mora?",
      ),
      options: [
        { id: "a", label: lstr("En République dominicaine", "In the Dominican Republic", undefined, "Na República Dominicana") },
        { id: "b", label: lstr("Au Canada", "In Canada", undefined, "No Canadá") },
        { id: "c", label: lstr("En Espagne", "In Spain", undefined, "Na Espanha") },
      ],
      correctOptionId: "b",
      explanation: lstr(
        "Le texte dit « Vivo en Canadá », ce qui veut dire « J’habite au Canada ». Ana vit au Canada mais veut voyager.",
        "The text says “Vivo en Canadá,” which means “I live in Canada.” Ana lives in Canada but wants to travel.",
        undefined,
        "O texto diz “Vivo en Canadá”, que quer dizer “Moro no Canadá”. A Ana mora no Canadá, mas quer viajar.",
      ),
    },
    {
      id: "reading_q_what_wants",
      prompt: lstr(
        "Pourquoi Ana veut-elle apprendre des mots utiles ?",
        "Why does Ana want to learn useful words?",
        undefined,
        "Por que a Ana quer aprender palavras úteis?",
      ),
      options: [
        {
          id: "a",
          label: lstr(
            "Pour l’hôtel, le restaurant et la plage",
            "For the hotel, the restaurant, and the beach",
            undefined,
            "Para o hotel, o restaurante e a praia",
          ),
        },
        {
          id: "b",
          label: lstr(
            "Pour passer un examen à l’école",
            "To pass a school exam",
            undefined,
            "Para passar numa prova da escola",
          ),
        },
        {
          id: "c",
          label: lstr(
            "Pour écrire un livre",
            "To write a book",
            undefined,
            "Para escrever um livro",
          ),
        },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Le texte dit : « para el hotel, el restaurante y la playa ». C’est du vocabulaire de voyage.",
        "The text says: “para el hotel, el restaurante y la playa.” That’s travel vocabulary.",
        undefined,
        "O texto diz: “para el hotel, el restaurante y la playa”. É vocabulário de viagem.",
      ),
    },
    {
      id: "reading_q_phrase",
      prompt: lstr(
        "Quelle phrase Ana sait-elle déjà dire ?",
        "Which phrase does Ana already know how to say?",
        undefined,
        "Qual frase a Ana já sabe dizer?",
      ),
      options: [
        { id: "a", label: lstr("Hola", "Hola", undefined, "Hola") },
        { id: "b", label: lstr("Hasta mañana", "Hasta mañana", undefined, "Hasta mañana") },
        { id: "c", label: lstr("Buenas guaguas", "Buenas guaguas", undefined, "Buenas guaguas") },
      ],
      correctOptionId: "a",
      explanation: lstr(
        "Ana mentionne « hola, gracias, por favor y no entiendo ». « Hola » est dans cette liste.",
        "Ana mentions “hola, gracias, por favor y no entiendo.” “Hola” is in that list.",
        undefined,
        "A Ana cita “hola, gracias, por favor y no entiendo”. “Hola” está nessa lista.",
      ),
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────
// 7c) YoPratiqo Coach options (deterministic next-step recommendations)
//
// A1 rule applies here too: each recommendation must point at something
// the learner can actually do on this page right now — pronunciation
// button, reading text, flashcards, or culture sections.
// ─────────────────────────────────────────────────────────────────────

const coachOptions: YoCoachOption[] = [
  {
    id: "pronunciation",
    label: lstr("Prononciation", "Pronunciation", undefined, "Pronúncia"),
    recommendation: lstr(
      "Pratique 5 mots avec le bouton audio, puis lis le texte de la lecture guidée à voix haute. Ralentis sur les voyelles « a, e, i, o, u ».",
      "Practice 5 words with the audio button, then read the guided-reading text out loud. Slow down on the vowels “a, e, i, o, u.”",
      undefined,
      "Pratique 5 palavras com o botão de áudio e depois leia em voz alta o texto da leitura guiada. Vá devagar nas vogais “a, e, i, o, u”.",
    ),
  },
  {
    id: "vocabulary",
    label: lstr("Vocabulaire", "Vocabulary", undefined, "Vocabulário"),
    recommendation: lstr(
      "Refais les flashcards en mode lecture auto. Concentre-toi sur les cartes que tu as classées « Difficile » : elles reviennent en premier.",
      "Run the flashcards again in autoplay mode. Focus on the ones you rated “Hard” — those come back first.",
      undefined,
      "Repasse os flashcards no modo automático. Foque nos que você marcou como “Difícil” — eles voltam primeiro.",
    ),
  },
  {
    id: "comprehension",
    label: lstr("Compréhension", "Understanding", undefined, "Compreensão"),
    recommendation: lstr(
      "Relis la lecture guidée une deuxième fois, sans regarder les mots utiles. Puis refais le quiz de lecture : si tu fais 3 bonnes réponses, tu es prêt.",
      "Read the guided text a second time without peeking at the helper box. Then redo the reading quiz — if you get 3 right, you’re ready.",
      undefined,
      "Leia o texto guiado uma segunda vez sem olhar a caixa de ajuda. Depois refaça o quiz de leitura — se acertar 3, você está pronto.",
    ),
  },
  {
    id: "culture",
    label: lstr("Culture", "Culture", undefined, "Cultura"),
    recommendation: lstr(
      "Plonge dans la section « Pourquoi l’espagnol change selon le pays ». Choisis ensuite un pays dans « Choisis ta destination » et explore son module.",
      "Dive into the “Why Spanish changes by country” section. Then pick a country in “Choose your destination” and explore its module.",
      undefined,
      "Mergulhe na seção “Por que o espanhol muda de país para país”. Depois escolha um país em “Escolha seu destino” e explore o módulo dele.",
    ),
  },
  {
    id: "unsure",
    label: lstr("Je ne sais pas encore", "I’m not sure yet", undefined, "Ainda não sei"),
    recommendation: lstr(
      "Commence simple : écoute 3 mots avec le bouton audio, relis le texte une fois, puis fais le quiz éclair. Tu sauras ensuite quoi cibler.",
      "Start small: listen to 3 words with the audio button, reread the text once, then take the quick quiz. You’ll know what to target after that.",
      undefined,
      "Comece aos poucos: ouça 3 palavras com o botão de áudio, releia o texto uma vez e faça o quiz rápido. Depois disso você vai saber no que focar.",
    ),
  },
];

// ─────────────────────────────────────────────────────────────────────
// 8) Destinations (cards on the "Choose your destination" section)
// ─────────────────────────────────────────────────────────────────────

export interface SpanishDestination {
  id: string;
  name: YoLocalizedString;
  flavor: YoLocalizedString;
  status: "available" | "coming_soon";
  href?: string;
}

const destinations: SpanishDestination[] = [
  {
    id: "destination_do",
    name: lstr("République dominicaine", "Dominican Republic", undefined, "República Dominicana"),
    flavor: lstr(
      "A1 voyage · culture · expressions locales · $24,99 CAD",
      "A1 travel · culture · local expressions · $24.99 CAD",
      undefined,
      "A1 viagem · cultura · expressões locais · $24,99 CAD",
    ),
    status: "available",
    href: "/yo/langues/espagnol/pays/republique-dominicaine",
  },
  {
    id: "destination_mx",
    name: lstr("Mexique", "Mexico", undefined, "México"),
    flavor: lstr("À venir", "Coming soon", undefined, "Em breve"),
    status: "coming_soon",
  },
  {
    id: "destination_uy",
    name: lstr("Uruguay", "Uruguay", undefined, "Uruguai"),
    flavor: lstr("À venir", "Coming soon", undefined, "Em breve"),
    status: "coming_soon",
  },
  {
    id: "destination_es",
    name: lstr("Espagne", "Spain", undefined, "Espanha"),
    flavor: lstr("À venir", "Coming soon", undefined, "Em breve"),
    status: "coming_soon",
  },
  {
    id: "destination_co",
    name: lstr("Colombie", "Colombia", undefined, "Colômbia"),
    flavor: lstr("À venir", "Coming soon", undefined, "Em breve"),
    status: "coming_soon",
  },
];

// ─────────────────────────────────────────────────────────────────────
// Public export consumed by the intro page
// ─────────────────────────────────────────────────────────────────────

export const spanishIntroA1 = {
  worldIntro,
  worldStats,
  originTimeline,
  regions,
  variations,
  universalWords,
  quizQuestions,
  flashcards,
  readingSection,
  coachOptions,
  destinations,
};

export type SpanishIntroA1Data = typeof spanishIntroA1;
