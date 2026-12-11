import { lstr } from "./localize";
import type { YoLocale, YoLocalizedString } from "./types";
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
  presentationLocales: readonly YoLocale[];
};

// Public discovery only. The legacy product config still owns intro/premium
// access gates; this catalog must never grant access or alter progression.
export const yoPublicCatalog: readonly YoPublicLanguage[] = [
  {
    slug: "anglais", badge: "en", name: lstr("Anglais", "English", "Inglés"),
    detail: lstr("Oser parler · introduction", "Start speaking · introduction", "Atreverse a hablar · introducción"),
    description: lstr("Une introduction gratuite à l’anglais : phrases utiles, faux amis, contexte canadien et pratique orale.", "A free English introduction: useful phrases, false friends, Canadian context and speaking practice."),
    path: "/yo/langues/anglais/demarrer", landingRoute: "/yo/langues/anglais", inLanguage: "en-CA", presentationLocales: ["fr", "en"],
  },
  {
    slug: "francais-quebec", badge: "fr-ca", name: lstr("Français québécois / Francisation", "Quebec French / Francization", "Francés quebequense / Francización"),
    detail: lstr("La vie au Québec · introduction", "Life in Quebec · introduction", "La vida en Quebec · introducción"),
    description: lstr("Une introduction gratuite au français québécois : mots du quotidien, culture locale et repères de francisation.", "A free Quebec French introduction: everyday words, local culture and francization landmarks."),
    path: "/yo/langues/francais-quebec/demarrer", landingRoute: "/yo/langues/francais-quebec", inLanguage: "fr-CA", presentationLocales: ["fr", "en"],
  },
  {
    slug: "espagnol", badge: "es", name: lstr("Espagnol", "Spanish", "Español"),
    detail: lstr("Premières conversations · introduction", "First conversations · introduction", "Primeras conversaciones · introducción"),
    description: lstr("Une introduction gratuite à l’espagnol : premiers mots, culture, phrases de voyage et écoute.", "A free Spanish introduction: first words, culture, travel phrases and listening.", "Una introducción gratuita al español: primeras palabras, cultura, frases de viaje y escucha."),
    path: "/yo/langues/espagnol/demarrer", landingRoute: "/yo/langues/espagnol", inLanguage: "es", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "japonais", badge: "ja", name: lstr("Japonais", "Japanese", "Japonés"),
    detail: lstr("Premiers pas au Japon · 12 modules", "First steps in Japan · 12 modules", "Primeros pasos en Japón · 12 módulos"),
    description: lstr("Douze modules avec Yoppo : dialogues guidés, kana, kanji en contexte, culture, écriture et révisions.", "Twelve modules with Yoppo: guided dialogues, kana, kanji in context, culture, writing and review.", "Doce módulos con Yoppo: diálogos guiados, kana, kanji en contexto, cultura, escritura y repaso."),
    path: "/yo/langues/japonais/demarrer", landingRoute: "/yo/langues/japonais", inLanguage: "ja", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "italien", badge: "it", name: lstr("Italien", "Italian", "Italiano"),
    detail: lstr("La vie en italien · 12 unités", "Life in Italian · 12 units", "La vida en italiano · 12 unidades"),
    description: lstr("Douze unités avec Yoppo : dialogues, écoute, jeux de pratique, lectures, projets et quiz culturel en images.", "Twelve units with Yoppo: dialogues, listening, practice games, readings, projects and a picture-based culture quiz.", "Doce unidades con Yoppo: diálogos, escucha, juegos de práctica, lecturas, proyectos y un quiz cultural con imágenes."),
    path: "/yo/langues/italien/parcours", landingRoute: "/yo/langues/italien", inLanguage: "it", presentationLocales: ["fr", "en"],
  },
  {
    slug: "allemand", badge: "de", name: lstr("Allemand", "German", "Alemán"),
    detail: lstr("Premiers pas avec Yoppo · 12 unités", "First steps with Yoppo · 12 units", "Primeros pasos con Yoppo · 12 unidades"),
    description: lstr("Pratique l’allemand avec Yoppo : douze unités de dialogues, écoute, jeux, lectures, photos et un quiz culturel final.", "Practise German with Yoppo: twelve units with dialogues, listening, games, readings, photos and a final culture quiz.", "Practica alemán con Yoppo: doce unidades de diálogos, escucha, juegos, lecturas, fotos y un quiz cultural final."),
    path: "/yo/langues/allemand/demarrer", landingRoute: "/yo/langues/allemand", inLanguage: "de", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "portugais-bresil", badge: "pt-br", name: lstr("Portugais du Brésil", "Brazilian Portuguese", "Portugués de Brasil"),
    detail: lstr("Premières rencontres au Brésil · 12 unités", "First encounters in Brazil · 12 units", "Primeros encuentros en Brasil · 12 unidades"),
    description: lstr("Pratique le portugais du Brésil avec Yoppo : douze unités de dialogues, écoute, jeux, photos et un quiz culturel final.", "Practise Brazilian Portuguese with Yoppo: twelve units with dialogues, listening, games, photos and a final culture quiz.", "Practica portugués de Brasil con Yoppo: doce unidades con diálogos, escucha, juegos, fotos y un quiz cultural final."),
    path: "/yo/langues/portugais-bresil/demarrer", landingRoute: "/yo/langues/portugais-bresil", inLanguage: "pt-BR", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "mandarin", badge: "zh", name: lstr("Mandarin", "Mandarin", "Mandarín"),
    detail: lstr("Premières conversations · 12 modules et une mission finale", "First conversations · 12 modules and a final mission", "Primeras conversaciones · 12 módulos y una misión final"),
    description: lstr("Découvre le mandarin avec Yoppo : tons, pinyin, caractères simplifiés, dialogues, écoute et culture en douze modules et une mission finale.", "Explore Mandarin with Yoppo: tones, pinyin, simplified characters, dialogues, listening and culture in twelve modules and a final mission.", "Descubre el mandarín con Yoppo: tonos, pinyin, caracteres simplificados, diálogos, escucha y cultura en doce módulos y una misión final."),
    path: "/yo/langues/mandarin/demarrer", landingRoute: "/yo/langues/mandarin", inLanguage: "zh-Hans", presentationLocales: ["fr", "en", "es"],
  },
  {
    slug: "coreen", badge: "ko", name: lstr("Coréen", "Korean", "Coreano"),
    detail: lstr("Voyage en Corée · 12 étapes", "Travel Korean · 12 stops", "Coreano para viajar · 12 etapas"),
    description: lstr("Lis le hangeul et pratique les rencontres, les repas et les trajets de Séoul à Busan.", "Read Hangul and practise introductions, meals and travel from Seoul to Busan.", "Lee hangul y practica encuentros, comidas y viajes de Seúl a Busan."),
    path: "/yo/langues/coreen/demarrer", landingRoute: "/yo/langues/coreen/parcours", inLanguage: "ko-KR", presentationLocales: ["fr","en","es"],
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
