import { lstr } from "../localize";
import type { YoLocalizedString } from "../types";
import type { Destination, SpanishLevel } from "./destinations";

export type DestinationLesson = {
  title: YoLocalizedString;
  voice: string;
  task: YoLocalizedString;
  model: string;
};
function lesson(title: YoLocalizedString, voice: string, task: YoLocalizedString, model: string): DestinationLesson {
  return { title, voice, task, model };
}
// Short practice tasks organized by intended difficulty. Completion is self-reported.
export const destinationLessons: Record<Destination, Record<SpanishLevel, DestinationLesson>> = {
  uruguay: {
    A1: lesson(lstr("Commander au marché", "Order at the market", "Pedir en el mercado"),
      "Buen día, ¿qué te sirvo?", lstr("Salue la personne. Commande une empanada et demande le prix.", "Say hello, order an empanada and ask the price.", "Saludá, pedí una empanada y preguntá el precio."),
      "Buen día. Una empanada, por favor. ¿Cuánto cuesta?"),
    A2: lesson(lstr("Se retrouver au théâtre", "Meet at the theatre", "Encontrarse en el teatro"),
      "Nos vemos a las seis en el Solís. ¿Te queda bien?", lstr("Dis que tu finis à six heures. Propose une autre heure et précise où vous retrouver.", "Say you finish at six. Suggest another time and a specific meeting point.", "Decí que terminás a las seis. Proponé otra hora y un punto de encuentro."),
      "A las seis todavía estoy trabajando. ¿Nos vemos a las seis y media en la puerta del teatro?"),
    B1: lesson(lstr("Changer les plans", "Change your plans", "Cambiar de planes"),
      "Pensábamos caminar por la rambla, pero se largó a llover. ¿Qué hacemos?", lstr("Propose une activité à l’intérieur. Explique pourquoi elle te tente et comment vous y rendre.", "Suggest an indoor activity. Say why you like it and how to get there.", "Proponé una actividad bajo techo, explicá por qué te interesa y cómo llegar."),
      "Podríamos ir al teatro. Nunca lo visité y me gustaría conocerlo por dentro. Si sigue lloviendo, compartimos un taxi."),
    B2: lesson(lstr("Trouver un compromis", "Find a compromise", "Llegar a un acuerdo"),
      "En la plaza quieren extender una feria hasta la medianoche. A los feriantes les sirve, pero quienes viven enfrente piden poder dormir.", lstr("Réponds comme résident du quartier. Reconnais l’intérêt de la foire, propose un compromis et précise comment en évaluer les effets.", "Reply as a neighbour. Acknowledge the fair’s benefits, propose a compromise and explain how to evaluate it.", "Respondé como vecino: reconocé un beneficio, proponé un acuerdo y explicá cómo evaluarlo."),
      "Entiendo que cerrar temprano achique las ventas. ¿Y si durante un mes la feria siguiera hasta las once, pero sin amplificación después de las nueve? Después compararíamos las ventas y las quejas."),
    C1: lesson(lstr("Animer une assemblée", "Chair a neighbourhood meeting", "Moderar una asamblea"),
      "Una guía dice: «Si dejan de venir grupos, varios perdemos el trabajo». Una vecina responde: «Cada vez reconozco menos mi cuadra». Te toca cerrar la reunión de Ciudad Vieja.",
      lstr("Reformule les deux préoccupations sans les réduire à un conflit pour ou contre le tourisme. Invite chaque personne à se prononcer sur une mesure concrète.", "Reframe both concerns without reducing them to a debate for or against tourism. Invite each speaker to respond to a specific measure.", "Reformulá ambas inquietudes sin reducirlas a estar a favor o en contra del turismo. Invitá a cada parte a valorar una medida concreta."),
      "Si les entendí bien, está en juego tanto la continuidad del trabajo como la posibilidad de seguir habitando la cuadra en sus propios términos. ¿Qué les parecería ensayar grupos más chicos en horarios acordados y revisar juntos qué cambió?"),
    C2: lesson(lstr("Faire entendre le sous-entendu", "Convey the subtext", "Transmitir el doble sentido"),
      "Al ver otra postal que llama «joya escondida» a su barrio, un librero comenta: «Tan escondidos estamos que hoy tuve que hacer cola para entrar a mi propio local».",
      lstr("Rends son ironie dans une chronique de deux phrases. Réécris ensuite la même idée pour un compte rendu municipal neutre, en préservant ce qu’il critique.", "Capture the irony in a two-sentence column. Then restate it for neutral council minutes while preserving the criticism.", "Recogé la ironía en dos frases de crónica y trasladala después a un acta municipal neutral sin diluir la crítica."),
      "Ciudad Vieja guarda tan bien su secreto que hasta el librero necesita turno para entrar. Quizás convenga esconder un poco menos a quienes la habitan. En el acta: un comerciante señaló que la promoción del barrio como lugar poco concurrido contrasta con la congestión que dificulta el acceso a los locales."),
  },
  "republique-dominicaine": {
    A1: lesson(lstr("Arriver à l’hôtel", "Arrive at the hotel", "Llegar al hotel"),
      "Buenas tardes. ¿A nombre de quién está la reserva?", lstr("Salue la réceptionniste. Donne le nom de la réservation et le nombre de nuits.", "Greet the receptionist. Give the name on the booking and the number of nights.", "Saluda, di el nombre de la reserva y el número de noches."),
      "Buenas tardes. La reserva está a nombre de Luna Pérez. Son dos noches."),
    A2: lesson(lstr("Prendre la guagua", "Catch the bus", "Tomar la guagua"),
      "Esta guagua no llega al centro. Tienes que cambiar más adelante.", lstr("Demande où descendre et combien coûte le deuxième trajet.", "Ask where to get off and how much the second ride costs.", "Pregunta dónde bajarte y cuánto cuesta el segundo viaje."),
      "Gracias. ¿Dónde me bajo para cambiar de guagua? ¿Cuánto cuesta el otro pasaje?"),
    B1: lesson(lstr("Expliquer un contretemps", "Explain a change of plan", "Explicar un imprevisto"),
      "La visita por la Zona Colonial ya empezó. ¿Por qué no llegaste? ¿Qué hacemos ahora?", lstr("Explique ton retard, excuse-toi et propose une façon de rejoindre le groupe.", "Explain the delay, apologize and suggest how to rejoin the group.", "Explica el retraso, discúlpate y propón cómo reunirte con el grupo."),
      "Perdona, me bajé en la parada equivocada. Si me dices cuál es la próxima plaza que van a visitar, los espero allí."),
    B2: lesson(lstr("Négocier une autre sortie", "Negotiate another excursion", "Negociar otra excursión"),
      "La excursión de Puerto Plata cambió de recorrido. La agencia ofrece otra fecha, pero el grupo sale mañana.", lstr("Explique pourquoi cette solution ne convient pas. Compare deux autres options et propose une condition acceptable pour le groupe.", "Explain why the offer does not work. Compare two alternatives and propose a condition the group could accept.", "Explica por qué la oferta no sirve, compara dos opciones y plantea una condición aceptable."),
      "Cambiar la fecha nos dejaría sin excursión porque salimos mañana. Preferiríamos una visita más corta hoy a un crédito que no podremos usar, siempre que ajusten el precio."),
    C1: lesson(lstr("Réunir deux points de vue", "Bring two views together", "Conciliar dos posturas"),
      "Una vendedora dice: «La feria trae clientes». Un músico responde: «Nos piden tocar gratis por la visibilidad». Preparas la próxima feria con ambos.",
      lstr("Résume leur désaccord sans prendre parti. Propose une entente qui distingue la visibilité d’un revenu et invite les deux personnes à préciser leurs limites.", "Summarize the disagreement impartially. Propose an agreement that distinguishes visibility from income and invite both parties to set limits.", "Resume el desacuerdo sin tomar partido. Distingue entre exposición e ingresos y pide que ambas partes definan sus límites."),
      "La feria genera ventas, pero esa ganancia no llega del mismo modo a quienes actúan. Podríamos presupuestar un pago fijo por presentación y acordar por separado la difusión. ¿Qué mínimo necesitaría cada parte para participar?"),
    C2: lesson(lstr("Traduire le ton d’une chronique", "Recast a columnist’s tone", "Reformular el tono de una crónica"),
      "«Han puesto tantas flechas para descubrir espontáneamente la Zona Colonial que hasta perderse requiere instrucciones», escribe una cronista.",
      lstr("Écris une réponse de guide qui prolonge l’ironie sans ridiculiser les visiteurs. Reformule ensuite l’objection en proposition pour un comité d’accessibilité.", "Reply as a guide, extending the irony without mocking visitors. Then recast the objection as a proposal for an accessibility committee.", "Responde como guía prolongando la ironía sin burlarte de los visitantes. Después convierte la objeción en una propuesta para un comité de accesibilidad."),
      "A este paso tendremos que dibujar un desvío oficial para quien quiera improvisar. Para el comité: mantengamos las señales imprescindibles para orientarse y distingámoslas de las sugerencias turísticas, de modo que cada visitante pueda elegir su recorrido."),
  },
};
