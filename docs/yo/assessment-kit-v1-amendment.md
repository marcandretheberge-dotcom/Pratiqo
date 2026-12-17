# P4 · Amendement au kit d’évaluation v1

Décisions du 5 décembre 2026. Ce contrat précise les §2–7 de la spécification. Il concerne le pilote. Le cumul des trois instruments ne produit aucun niveau certifié.

## Vocabulaire

Tirer sans remise six mots de chacune des cinq bandes (1–300, 301–600, 601–900, 901–1400, 1401–2500) et dix pseudo-mots. Mélanger les quarante items. Ouvrir le contrôle seulement avec une banque versionnée, sourcée et revue (au moins 200 mots réels distincts par bande et 100 pseudo-mots vérifiés par langue). Si le stock admissible est insuffisant, différer la passation. Aucun retour par item.

| Priorité | Condition | Résultat |
|---|---|---|
| 1 | Passation incomplète | Reprendre les mêmes items dans le même ordre. |
| 2 | Au moins quatre pseudo-mots cochés | Résultat non interprétable, sans bande. |
| 3 | Somme des réponses positives réelles moins trois fois les fausses alarmes ≤ 0 | Signal insuffisant, sans bande. |
| 4 | Autre passation complète | Présenter les observations par bande, par exemple « Tu as déclaré reconnaître 5 des 6 mots présentés dans la bande 601–900 ». |

D1. Afficher la plage de fréquence des items et leur nombre reconnu. Une estimation de taille et son intervalle exigent une validation sur le pilote. Avec 24 réponses positives réelles et une fausse alarme, le score corrigé vaut 21. Aucune conversion numérique de ce score en taille de vocabulaire n’est validée.

## Contrat local

Clé de métadonnées : `yopratiqo:assessment-kit:v1`. Les identifiants désignent des entités stables et sont validés au chargement. Les dates sont des millisecondes UTC finies et entières. Les données d’un apprenant connecté et celles d’un invité sur le même appareil doivent être isolées selon le mécanisme d’identité du parcours.

```ts
type CanDoRecord = { state: "not_yet" | "assisted" | "independent"; updatedAt: number };
type PromptId = "read_aloud" | "free_response";
type SpeakingBand = "working" | "understandable" | "comfortable";
type VocabResult = {
  sessionId: string;
  takenAt: number;
  bankVersion: string;
  scoringVersion: string;
  hitsByBand: [number, number, number, number, number]; // chaque valeur : 0–6
  falseAlarms: number; // 0–10
  outcome: "observed" | "insufficient_signal" | "not_interpretable";
};
interface CourseAssessmentKit {
  canDo: Record<string, CanDoRecord>;
  vocabChecks: VocabResult[]; // 4 derniers
  activeSession: null | {
    id: string;
    startedAt: number;
    bankVersion: string;
    itemIds: string[];
    answers: Record<string, boolean>;
  };
  lastCheckpointPromptAttempt: Record<string, number>;
}
interface AssessmentKit {
  version: 1;
  courses: Record<string, CourseAssessmentKit>;
  vocabSeenAt: Record<string, Record<string, number>>; // langue cible → item → date
}
interface LocalSpeakingTake {
  courseId: string;
  promptId: PromptId;
  takenAt: number;
  audio: Blob;
  selfBand: SpeakingBand | null;
}
```

Identifier le parcours par langue, édition et niveau. Le placement en francisation reste distinct par compétence. Pour la cadence, retrouver la dernière soumission de la même langue et du même instrument même après changement de niveau. Après toute soumission complète, prochaine tentative à J+14. Remplacer « quand tu veux » par la date effective dans les trois langues.

Horodater chaque item à sa première présentation, même sans réponse. Une session interrompue reprend là où elle était. Exclure un item d’une nouvelle session pendant 30 jours, toutes éditions de la langue confondues, puis purger cette entrée. Une mise à jour de banque conserve les identifiants lexicaux et permet de reprendre la version commencée. Une même soumission, même depuis deux onglets, produit un seul résultat. Sérialiser la réservation et la soumission entre onglets. Vérifier les limites et les erreurs de stockage avant d’annoncer une sauvegarde.

## Auto-évaluation et parole

D2. L’apprenant réécoute et choisit une bande distincte pour chaque prompt. IndexedDB conserve une seule prise par couple (parcours, prompt), dans l’espace de l’apprenant. Le blob et sa bande sont dans le même enregistrement. La transaction de remplacement installe la nouvelle prise avec une bande vide. Un échec conserve la précédente. Une suppression ou une éviction rend immédiatement « Pas encore mesuré ». Aucun entraînement de modèle, transfert automatique ou envoi audio dans le brief. Pour le professeur, seul le texte approuvé pour cette réservation et cette langue est transmissible.

D3. Aucun XP pour les déclarations. Une réussite indépendante peut afficher « Preuve associée : bilan 1 réussi » à côté de plusieurs items. Elle ne modifie aucune déclaration. Une production utilise son identifiant réel et sa date. L’invite facultative après bilan est dédupliquée par identifiant de bilan et tentative terminée. Le tableau italien s’appuie sur `ItalianCourseDashboard`, le résultat sur `ItalianCourseAssessment` et les preuves sur `CourseProgress.assessments`, `productions` et `productionsUpdatedAt`.

D4. Francisation : niveaux 1–4 selon le contenu disponible, étiquette Échelle et bande CECR indicative, placement par compétence. Réserver le schéma des niveaux 5–12. Le sprint C1 couvre les descripteurs du **parcours dominicain**. Les fondations d’espagnol général disposent déjà d’évaluations distinctes.

## Cas d’acceptation additionnels

- 30 vrais et 10 pseudo-mots cochés → non interprétable ; 2 vrais et 3 pseudo-mots → signal insuffisant ; 24 vrais et 1 pseudo-mot → observations par bande.
- Abandon, reprise, soumission simultanée, puis revisite à J+13, J+14 et J+30. Vérifier le nombre de résultats, les identifiants exclus et les frontières temporelles.
- Remplacement audio interrompu, quota atteint, suppression et éviction. Vérifier les deux prompts séparément et l’isolation des apprenants.
- Réussir le bilan 1 puis recharger le résultat. Vérifier les preuves associées, la persistance de la fermeture de l’invite et l’absence de cochage automatique.
