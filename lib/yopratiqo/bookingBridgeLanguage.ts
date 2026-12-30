import { getTaxonomyDisciplineById } from "@/lib/taxonomy/disciplines";
import { learningLanguageId, learningLanguages, YO_LANGUAGE_IDS, type YoLearningLanguage } from "@/lib/yo/config/languages";
import { DOMINICAN_RD_COURSE_ID } from "@/lib/yo/dominicanRepublicProgressPayloads";
import { NOTEBOOK_COURSE, VOYAGE_COURSE } from "@/lib/yo/spanish/montevideoStops";

export const bridgeCourseIds: Record<YoLearningLanguage, readonly string[]> = {
  es: [DOMINICAN_RD_COURSE_ID, "yopratiqo:es:dr", "es-course", NOTEBOOK_COURSE, VOYAGE_COURSE],
  ja: ["japanese-foundations", "ja-foundations"],
  fr: ["yopratiqo:fr:quebec", "fr-course"],
  it: ["italian-course-a1", "it-course"],
  en: ["en-course"],
  de: ["de-course"],
  pt: ["pt-course"],
  ko: [],
  zh: ["zh-foundations"],
};

type Subject = { discipline?: string | null; specialty?: string | null };
type Learner = { relationship: string; context_type: string | null; target_language: string | null };

function subjectLanguage(value?: string | null): YoLearningLanguage | null {
  if (!value) return null;
  const subject = getTaxonomyDisciplineById(value);
  if (subject?.internalGroup === "francisation") return "fr";
  const text = value.trim().toLowerCase();
  return learningLanguageId(text) ?? YO_LANGUAGE_IDS.find(id => {
    const lang = learningLanguages[id];
    return lang.slug === text || Object.values(lang.name).some(label => label.toLowerCase() === text)
      || (subject?.internalGroup === "langues" && lang.name.en === subject.labelEn)
      || (id === "fr" && subject?.id === "francais") || (id === "pt" && subject?.id === "portugais");
  }) ?? null;
}

/** A generic subject, multiple languages, or an unrelated specialty cannot
 * silently select a course on the learner's behalf. */
function offerLanguage(offer: Subject, target: YoLearningLanguage | null) {
  const specific = subjectLanguage(offer.discipline);
  const specialty = subjectLanguage(offer.specialty);
  if (specific) return specialty && specialty !== specific ? null : specific;
  if (!offer.discipline?.trim()) return specialty;
  if (getTaxonomyDisciplineById(offer.discipline)?.id !== "langues") return null;
  if (specialty) return specialty;
  return !offer.specialty?.trim() || getTaxonomyDisciplineById(offer.specialty)?.id === "langues" ? target : null;
}

export function bookingBridgeLanguage(
  offer: Subject | null,
  learner: Learner | null,
  teacherDiscipline?: string | null,
  subjects: readonly Subject[] = [],
): YoLearningLanguage | null {
  if (learner && learner.relationship !== "self") return null;
  const target = learner?.context_type === "language" ? subjectLanguage(learner.target_language) : null;
  if (offer) return offerLanguage(offer, target);
  if (learner && (learner.context_type === "academic" || learner.context_type === "music")) return null;
  if (learner?.target_language?.trim() && !target) return null;
  const offered = (subjects.length ? subjects : [{ discipline: teacherDiscipline }]).map(subject => offerLanguage(subject, target));
  if (target) return offered.includes(target) ? target : null;
  const [only] = offered;
  return only && offered.every(language => language === only) ? only : null;
}
