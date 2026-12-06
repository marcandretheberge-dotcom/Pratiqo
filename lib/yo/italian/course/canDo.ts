import type { YoLessonMeta } from "../../types";

// P4 specifies candidate units. Only an author can confirm the exact practice in a lesson.
export const pendingItalianCanDos = {
  canDoIds: [],
  canDoEmptyReason: "P4 désigne des unités candidates. Le rattachement de cette leçon attend la validation d’auteur.",
} as const satisfies YoLessonMeta;

// P4 unit-level descriptors. A lesson link or an assessment link requires its own evidence.
export interface ItalianCanDo {
  id: string;
  descriptor: string;
  unitIds: readonly string[];
  evidenceIds?: readonly string[];
}

export const italianCanDos: readonly ItalianCanDo[] = [
  { id: "it-a1-lis-01", descriptor: "Comprendre des salutations ou une présentation lente", unitIds: ["u01", "u02"] },
  { id: "it-a1-lis-02", descriptor: "Comprendre un prix, une heure ou une date annoncés", unitIds: ["u05", "u08"] },
  { id: "it-a1-lis-03", descriptor: "Comprendre l’acceptation ou le refus d’une invitation", unitIds: ["u09"] },
  { id: "it-a1-lis-04", descriptor: "Comprendre la météo et ses conséquences", unitIds: ["u09", "u11"] },
  { id: "it-a1-rea-01", descriptor: "Lire des mots et groupes de lettres fréquents", unitIds: ["u01"] },
  { id: "it-a1-rea-02", descriptor: "Lire un court message de routine", unitIds: ["u04"] },
  { id: "it-a1-rea-03", descriptor: "Lire un menu, un prix ou une quantité", unitIds: ["u05", "u07"] },
  { id: "it-a1-int-01", descriptor: "Saluer et se présenter", unitIds: ["u01", "u02"] },
  { id: "it-a1-int-02", descriptor: "Commander poliment au café", unitIds: ["u05"] },
  { id: "it-a1-int-03", descriptor: "Demander où est un lieu et vérifier", unitIds: ["u06", "u08"] },
  { id: "it-a1-int-04", descriptor: "Demander de l’aide ou faire répéter", unitIds: ["u01", "u10"] },
  { id: "it-a1-int-05", descriptor: "Proposer, accepter, décliner ou proposer un autre moment", unitIds: ["u09"] },
  { id: "it-a1-spk-01", descriptor: "Dire qui je suis", unitIds: ["u02"] },
  { id: "it-a1-spk-02", descriptor: "Décrire ma famille et des objets", unitIds: ["u03"] },
  { id: "it-a1-spk-03", descriptor: "Raconter ma journée", unitIds: ["u04"] },
  { id: "it-a1-spk-04", descriptor: "Expliquer une réservation ou un problème simple", unitIds: ["u10"] },
  { id: "it-a1-spk-05", descriptor: "Raconter un fait passé et parler de demain", unitIds: ["u11", "u12"] },
  { id: "it-a1-wri-01", descriptor: "Écrire une courte présentation", unitIds: ["u02", "u12"] },
  { id: "it-a1-wri-02", descriptor: "Écrire une demande de réservation", unitIds: ["u10"] },
  { id: "it-a1-wri-03", descriptor: "Écrire quelques phrases sur hier et demain", unitIds: ["u11"] },
];
