// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
import { lstr } from "./localize";
import type { YoInterfaceLocale, YoLocalizedString } from "./types";
import type { YoLanguageBadgeId } from "@/components/yo/YoLanguageBadge";
import { findYoPratiqoModuleBySlug, isYoLandingPageIndexable, yopratiqoProductConfig } from "./yopratiqoProductConfig";

export type YoPublicLanguage = {
  slug: string;
  badge: YoLanguageBadgeId;
  name: YoLocalizedString;
  detail: YoLocalizedString;
  description: YoLocalizedString;
  path: string;
  landingRoute: string;
  inLanguage: string;
  /** Locales the landing page is authored in (`pt` only on the Spanish funnel). */
  presentationLocales: readonly YoInterfaceLocale[];
};

// Public discovery only. The legacy product config still owns intro/premium
// access gates; this catalog must never grant access or alter progression.
export const yoPublicCatalog: readonly YoPublicLanguage[] = [
  {
    slug: "anglais", badge: "en", name: lstr("Anglais", "English", "Inglés", "Inglês"),
    detail: lstr("Oser parler · introduction", "Start speaking · introduction", "Atreverse a hablar · introducción", "Perder o medo de falar · introdução"),
    description: lstr("Une introduction gratuite à l’anglais : phrases utiles, faux amis, contexte canadien et pratique orale.", "A free English introduction: useful phrases, false friends, Canadian context and speaking practice.", undefined, "Uma introdução gratuita ao inglês: frases úteis, falsos cognatos, contexto canadense e prática de conversa."),
    path: "/yo/langues/anglais/demarrer", landingRoute: "/yo/langues/anglais", inLanguage: "en-CA", presentationLocales: ["fr", "en"],
  },
  {
    slug: "francais-quebec", badge: "fr-ca", name: lstr("Français québécois / Francisation", "Quebec French / Francization", "Francés quebequense / Francización", "Francês do Quebec / Francização"),
    detail: lstr("La vie au Québec · introduction", "Life in Quebec · introduction", "La vida en Quebec · introducción", "A vida no Quebec · introdução"),
    description: lstr("Une introduction gratuite au français québécois : mots du quotidien, culture locale et repères de francisation.", "A free Quebec French introduction: everyday words, local culture and francization landmarks.", undefined, "Uma introdução gratuita ao francês do Quebec: palavras do dia a dia, cultura local e referências de francização."),
    path: "/yo/langues/francais-quebec/demarrer", landingRoute: "/yo/langues/francais-quebec", inLanguage: "fr-CA", presentationLocales: ["fr", "en"],
  },
  {
    slug: "espagnol", badge: "es", name: lstr("Espagnol", "Spanish", "Español", "Espanhol"),
    detail: lstr("Premières conversations · introduction", "First conversations · introduction", "Primeras conversaciones · introducción", "Primeiras conversas · introdução"),
    description: lstr("Une introduction gratuite à l’espagnol : premiers mots, culture, phrases de voyage et écoute.", "A free Spanish introduction: first words, culture, travel phrases and listening.", "Una introducción gratuita al español: primeras palabras, cultura, frases de viaje y escucha.", "Uma introdução gratuita ao espanhol: primeiras palavras, cultura, frases de viagem e escuta."),
    path: "/yo/langues/espagnol/demarrer", landingRoute: "/yo/langues/espagnol", inLanguage: "es", presentationLocales: ["fr", "en", "es", "pt"],
  },
  {
    slug: "japonais", badge: "ja", name: lstr("Japonais", "Japanese", "Japonés", "Japonês"),
    detail: lstr("Premiers pas au Japon · 12 modules", "First steps in Japan · 12 modules", "Primeros pasos en Japón · 12 módulos", "Primeiros passos no Japão · 12 módulos"),
    description: lstr("Douze modules avec Yoppo : dialogues guidés, kana, kanji en contexte, culture, écriture et révisions.", "Twelve modules with Yoppo: guided dialogues, kana, kanji in context, culture, writing and review.", "Doce módulos con Yoppo: diálogos guiados, kana, kanji en contexto, cultura, escritura y repaso.", "Doze módulos com o Yoppo: diálogos guiados, kana, kanji em contexto, cultura, escrita e revisão."),
    path: "/yo/langues/japonais/demarrer", landingRoute: "/yo/langues/japonais", inLanguage: "ja", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "italien", badge: "it", name: lstr("Italien", "Italian", "Italiano", "Italiano"),
    detail: lstr("La vie en italien · 12 unités", "Life in Italian · 12 units", "La vida en italiano · 12 unidades", "A vida em italiano · 12 unidades"),
    description: lstr("Douze unités avec Yoppo : dialogues, écoute, jeux de pratique, lectures, projets et quiz culturel en images.", "Twelve units with Yoppo: dialogues, listening, practice games, readings, projects and a picture-based culture quiz.", "Doce unidades con Yoppo: diálogos, escucha, juegos de práctica, lecturas, proyectos y un quiz cultural con imágenes.", "Doze unidades com o Yoppo: diálogos, escuta, jogos de prática, leituras, projetos e um quiz cultural com imagens."),
    path: "/yo/langues/italien/parcours", landingRoute: "/yo/langues/italien", inLanguage: "it", presentationLocales: ["fr", "en"],
  },
  {
    slug: "allemand", badge: "de", name: lstr("Allemand", "German", "Alemán", "Alemão"),
    detail: lstr("Premiers pas avec Yoppo · 12 unités", "First steps with Yoppo · 12 units", "Primeros pasos con Yoppo · 12 unidades", "Primeiros passos com o Yoppo · 12 unidades"),
    description: lstr("Pratique l’allemand avec Yoppo : douze unités de dialogues, écoute, jeux, lectures, photos et un quiz culturel final.", "Practise German with Yoppo: twelve units with dialogues, listening, games, readings, photos and a final culture quiz.", "Practica alemán con Yoppo: doce unidades de diálogos, escucha, juegos, lecturas, fotos y un quiz cultural final.", "Pratique alemão com o Yoppo: doze unidades com diálogos, escuta, jogos, leituras, fotos e um quiz cultural final."),
    path: "/yo/langues/allemand/demarrer", landingRoute: "/yo/langues/allemand", inLanguage: "de", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "portugais-bresil", badge: "pt-br", name: lstr("Portugais du Brésil", "Brazilian Portuguese", "Portugués de Brasil", "Português do Brasil"),
    detail: lstr("Premières rencontres au Brésil · 12 unités", "First encounters in Brazil · 12 units", "Primeros encuentros en Brasil · 12 unidades", "Primeiros encontros no Brasil · 12 unidades"),
    description: lstr("Pratique le portugais du Brésil avec Yoppo : douze unités de dialogues, écoute, jeux, photos et un quiz culturel final.", "Practise Brazilian Portuguese with Yoppo: twelve units with dialogues, listening, games, photos and a final culture quiz.", "Practica portugués de Brasil con Yoppo: doce unidades con diálogos, escucha, juegos, fotos y un quiz cultural final.", "Pratique português do Brasil com o Yoppo: doze unidades com diálogos, escuta, jogos, fotos e um quiz cultural final."),
    path: "/yo/langues/portugais-bresil/demarrer", landingRoute: "/yo/langues/portugais-bresil", inLanguage: "pt-BR", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "mandarin", badge: "zh", name: lstr("Mandarin", "Mandarin", "Mandarín", "Mandarim"),
    detail: lstr("Premières conversations · 12 modules et une mission finale", "First conversations · 12 modules and a final mission", "Primeras conversaciones · 12 módulos y una misión final", "Primeiras conversas · 12 módulos e uma missão final"),
    description: lstr("Découvre le mandarin avec Yoppo : tons, pinyin, caractères simplifiés, dialogues, écoute et culture en douze modules et une mission finale.", "Explore Mandarin with Yoppo: tones, pinyin, simplified characters, dialogues, listening and culture in twelve modules and a final mission.", "Descubre el mandarín con Yoppo: tonos, pinyin, caracteres simplificados, diálogos, escucha y cultura en doce módulos y una misión final.", "Descubra o mandarim com o Yoppo: tons, pinyin, caracteres simplificados, diálogos, escuta e cultura em doze módulos e uma missão final."),
    path: "/yo/langues/mandarin/demarrer", landingRoute: "/yo/langues/mandarin", inLanguage: "zh-Hans", presentationLocales: ["fr", "en", "es"],
  },
];

export function isYoPublicLanguageIndexable(slug: string): boolean {
  const entry = yoPublicCatalog.find((course) => course.slug === slug);
  if (!entry) return false;
  return findYoPratiqoModuleBySlug(slug)
    ? isYoLandingPageIndexable(slug)
    : yopratiqoProductConfig.landingPagesEnabled && yopratiqoProductConfig.landingPageIndexingEnabled;
}

export function getYoPublicLanguages(): readonly YoPublicLanguage[] {
  return yoPublicCatalog.filter((course) => {
    const legacy = findYoPratiqoModuleBySlug(course.slug);
    return !legacy || legacy.isAccessibleForFree;
  });
}

/**
 * Locale to link a language's landing page in. Brazilian Portuguese
 * visitors land on Spanish when the page has no pt copy (pt → es), and
 * on French — the source locale — when it has neither.
 */
export function yoPresentationLocaleFor(
  item: Pick<YoPublicLanguage, "presentationLocales">,
  locale: YoInterfaceLocale,
): YoInterfaceLocale {
  if (item.presentationLocales.includes(locale)) return locale;
  if (locale === "pt" && item.presentationLocales.includes("es")) return "es";
  return "fr";
}
