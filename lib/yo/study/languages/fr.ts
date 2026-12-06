import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "Votre train est annulé. Le prochain part à seize heures dix.",
    reply: "J’ai une correspondance à dix-sept heures. Si je prends ce train-là, je risque de la manquer. Y a-t-il un autre trajet possible?",
    grammarCue: "Le prochain train a du retard. Je vais manquer ma correspondance.",
    grammarAnswer: "Si le prochain train a du retard, je vais manquer ma correspondance.",
    grammarNote: lstr("Si présente une condition réelle au présent. Je vais manquer situe sa conséquence dans l’avenir.", "Si introduces a real condition in the present. Je vais manquer places its consequence in the future.", "Si introduce una condición real en presente. Je vais manquer sitúa la consecuencia en el futuro."),
    terms: ["une correspondance", "un quai", "un retard"],
    vocabAnswer: "Mon train a du retard. De quel quai part ma correspondance?",
    travelAnswer: "Est-ce que mon billet est valide pour le prochain train?",
  },
  hotel: {
    speaker: "J’ai une réservation pour demain, mais je ne trouve rien à votre nom pour ce soir.",
    reply: "Mon courriel de confirmation indique bien ce soir. Je peux vous le montrer. Auriez-vous une chambre pour cette nuit?",
    grammarCue: "Vérifiez la date de nouveau.",
    grammarAnswer: "Pourriez-vous vérifier la date de nouveau, s’il vous plaît?",
    grammarNote: lstr("Pourriez-vous associe le conditionnel de pouvoir au vouvoiement. L’action demandée reste à l’infinitif.", "Pourriez-vous combines the conditional of pouvoir with formal vous. The requested action stays in the infinitive.", "Pourriez-vous combina el condicional de pouvoir con el trato de vous. La acción solicitada queda en infinitivo."),
    terms: ["la confirmation", "une chambre libre", "pour une nuit"],
    vocabAnswer: "Voici ma confirmation. Avez-vous une chambre libre pour une nuit?",
    travelAnswer: "Où est-ce que je peux laisser mes bagages en attendant que la chambre soit prête?",
  },
  bag: {
    speaker: "On a trouvé deux valises près de l’entrée. À quoi ressemble la vôtre? Qu’est-ce qu’il y a dedans?",
    reply: "La mienne est bleu marine et la fermeture éclair est brisée. Il y a un carnet à l’intérieur. Comment puis-je la récupérer?",
    grammarCue: "J’attendais l’autobus. J’ai remarqué que ma valise avait disparu.",
    grammarAnswer: "J’attendais l’autobus quand j’ai remarqué que ma valise avait disparu.",
    grammarNote: lstr("L’imparfait attendais pose le décor. Le passé composé ai remarqué marque la découverte. Avait disparu situe la perte avant celle-ci.", "The imperfect attendais sets the scene. The passé composé ai remarqué marks the discovery. Avait disparu places the loss before it.", "El imperfecto attendais presenta la situación. El passé composé ai remarqué marca el descubrimiento. Avait disparu sitúa la pérdida antes."),
    terms: ["la poche avant", "la fermeture éclair", "l’étiquette à bagage"],
    vocabAnswer: "La fermeture éclair de la poche avant est brisée et mon nom est sur l’étiquette à bagage.",
    travelAnswer: "Où puis-je signaler la perte de ma valise? Comment pourrai-je joindre le service des objets trouvés plus tard?",
  },
} satisfies LanguageMaterial;
