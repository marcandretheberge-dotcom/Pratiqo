import { lstr } from "../localize";
import type { StudyScene } from "./navigation";

export const tasks = {
  train: {
    intermediate: lstr("Tu as une correspondance à 17 h. Explique pourquoi le train proposé te pose problème et demande un autre itinéraire.", "You have a connection at 5 pm. Explain why the proposed train is a problem and ask for another route.", "Tienes una conexión a las cinco. Explica por qué el tren propuesto te complica el viaje y pide otra ruta."),
    grammar: lstr("Le prochain train risque d’être en retard. Relie cette éventualité à sa conséquence pour ta correspondance.", "The next train might be late. Link that possibility to the consequence for your connection.", "El próximo tren podría retrasarse. Relaciona esa posibilidad con la consecuencia para tu conexión."),
    vocabulary: lstr("Explique qu’il y a du retard et demande de quel quai part ta correspondance.", "Mention the delay and ask which platform your connection leaves from.", "Menciona el retraso y pregunta de qué andén sale tu conexión."),
    travel: lstr("Tu as déjà un billet. Demande s’il est aussi valable dans le prochain train.", "You already have a ticket. Find out whether you can use it on the next train.", "Ya tienes un billete. Averigua si también sirve para el próximo tren."),
    meanings: [lstr("une correspondance", "a connection", "una conexión"), lstr("un quai", "a platform", "un andén"), lstr("un retard", "a delay", "un retraso")],
  },
  hotel: {
    intermediate: lstr("Ton courriel indique ce soir. Explique le malentendu et demande une solution pour cette nuit.", "Your email says tonight. Explain the discrepancy and ask for a way to stay tonight.", "Tu correo indica esta noche. Explica la diferencia y pide una solución para hoy."),
    grammar: lstr("Transforme cette instruction en demande polie à la réception. Garde le même sens.", "Turn this direct instruction into a polite request at reception. Keep the meaning.", "Convierte esta instrucción directa en una petición cortés en recepción. Mantén el sentido."),
    vocabulary: lstr("Montre ta confirmation et demande une chambre disponible pour une nuit.", "Show your confirmation and ask for an available room for one night.", "Muestra tu confirmación y pide una habitación disponible para una noche."),
    travel: lstr("Ta chambre sera prête plus tard. Demande où tu peux laisser tes bagages en attendant.", "Your room will be ready later. Ask where you can leave your bags in the meantime.", "Tu habitación estará lista más tarde. Pregunta dónde puedes dejar el equipaje mientras esperas."),
    meanings: [lstr("la confirmation", "confirmation", "la confirmación"), lstr("une chambre disponible", "an available room", "una habitación disponible"), lstr("pour une nuit", "for one night", "para una noche")],
  },
  bag: {
    intermediate: lstr("Ta valise est bleu marine, sa fermeture est cassée et elle contient un carnet. Donne assez de détails pour l’identifier et demande comment la récupérer.", "Your navy suitcase has a broken zipper and a notebook inside. Identify it and ask how to collect it.", "Tu maleta es azul marino, tiene el cierre roto y lleva un cuaderno dentro. Identifícala y pregunta cómo recuperarla."),
    grammar: lstr("Tu attendais le bus quand tu as remarqué la disparition de ta valise. Distingue l’action en cours du moment où tu t’en es aperçu.", "You were waiting for the bus when you noticed your suitcase was missing. Distinguish the ongoing action from the moment of discovery.", "Esperabas el autobús cuando notaste que faltaba tu maleta. Distingue la acción en curso del momento del hallazgo."),
    vocabulary: lstr("Indique que la fermeture de la poche avant est cassée et que l’étiquette porte ton nom.", "Explain that the front pocket’s zipper is broken and the luggage tag has your name on it.", "Explica que el cierre del bolsillo delantero está roto y que la etiqueta lleva tu nombre."),
    travel: lstr("Demande où signaler une valise perdue et comment joindre ensuite le service des objets trouvés.", "Ask where to report a missing suitcase and how to contact lost property later.", "Pregunta dónde avisar de la pérdida de una maleta y cómo contactar después con objetos perdidos."),
    meanings: [lstr("la poche avant", "the front pocket", "el bolsillo delantero"), lstr("la fermeture à glissière", "the zipper", "el cierre"), lstr("l’étiquette à bagage", "the luggage tag", "la etiqueta del equipaje")],
  },
} satisfies Record<StudyScene, unknown>;
