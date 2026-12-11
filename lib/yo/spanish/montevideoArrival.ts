import { interestIds, type InterestId } from "../interests/preferences";
import { tr } from "../scenarios/practice";

const line = (es: string, fr: string, en: string) => ({ es, fr, en });
export const phrases = {
  arrival: line("¡Hola! ¿Cómo estás? Soy Yoppo. Mirá el mapa: estamos en Uruguay. Montevideo es la capital. Primero vamos al hotel.", "Salut ! Comment vas-tu ? C’est Yoppo. Regarde la carte : on est en Uruguay. Montevideo est la capitale. On va d’abord à l’hôtel.", "Hi! How are you? I'm Yoppo. Look at the map: we're in Uruguay. Montevideo is the capital. First we're going to the hotel."),
  coast: line("Desde la ventana veo el agua. No es el mar: es el Río de la Plata. La gente pasea por la rambla.", "De la fenêtre, je vois de l’eau. Ce n’est pas la mer : c’est le Río de la Plata. Les gens se promènent sur la rambla.", "I can see water from the window. It isn't the sea: it's the Río de la Plata. People walk along the waterfront."),
  hotel: line("Buenas tardes. ¿Cómo te llamás? ¿De dónde sos? Yo soy Lucía. Trabajo en este hotel.", "Bonjour. Comment t’appelles-tu ? D’où viens-tu ? Moi, c’est Lucía. Je travaille dans cet hôtel.", "Good afternoon. What's your name? Where are you from? I'm Lucía. I work at this hotel."),
  room: line("Acá tenés la llave de tu habitación. ¿Ves tu valija? Está al lado de la puerta.", "Voici la clé de ta chambre. Tu vois ta valise ? Elle est à côté de la porte.", "Here's your room key. See your suitcase? It's beside the door."),
  food: line("¿Sentís el olor del fuego? En el Mercado del Puerto, la carne se cocina en la parrilla. Un asado también es una ocasión para reunirse.", "Tu sens l’odeur du feu ? Au Mercado del Puerto, la viande cuit sur le gril. Un asado, c’est aussi une occasion de se réunir.", "Can you smell the fire? At the Mercado del Puerto, meat cooks on the grill. An asado is also a reason to get together."),
  music: line("Escuchá los tambores. En Barrio Sur y Palermo, el candombe es parte de la vida de la comunidad afrouruguaya. Vamos a escuchar, sin interrumpir.", "Écoute les tambours. À Barrio Sur et Palermo, le candombe fait partie de la vie de la communauté afro-uruguayenne. Allons écouter sans interrompre.", "Listen to the drums. In Barrio Sur and Palermo, candombe is part of Afro-Uruguayan community life. Let's listen without interrupting."),
  nature: line("Caminamos por la rambla. Sentí la brisa. Desde acá vemos el agua y la arena de la playa de Pocitos.", "On marche sur la rambla. Sens la brise. D’ici, on voit l’eau et le sable de la plage de Pocitos.", "We walk along the waterfront. Feel the breeze. From here we can see the water and the sand of Pocitos beach."),
  art: line("Hoy vamos al Museo Torres García. Mirá el cuadro. ¿Qué ves primero: un color o una forma?", "Aujourd’hui, on va au musée Torres García. Regarde le tableau. Que vois-tu en premier : une couleur ou une forme ?", "Today we're going to the Torres García Museum. Look at the painting. What do you notice first: a colour or a shape?"),
  history: line("Entramos en la Ciudad Vieja. Buscá la Puerta de la Ciudadela: es un recuerdo de la antigua ciudad amurallada.", "On entre dans la vieille ville. Cherche la porte de la citadelle : elle rappelle l’ancienne ville fortifiée.", "We're entering the old town. Look for the Citadel Gate: it is a reminder of the old walled city."),
  sport: line("Vamos a ver un partido de fútbol. En la entrada, Yoppo muestra su entrada y busca su asiento.", "On va voir un match de soccer. À l’entrée, Yoppo montre son billet et cherche son siège.", "We're going to a football match. At the entrance, Yoppo shows his ticket and looks for his seat."),
  return: line("Volvemos al hotel. Tengo la valija, pero no puedo abrir la puerta. ¿Qué necesito?", "On revient à l’hôtel. J’ai la valise, mais je ne peux pas ouvrir la porte. De quoi ai-je besoin ?", "We're back at the hotel. I have my suitcase, but I can't open the door. What do I need?"),
  llave: line("la llave", "la clé", "the key"), puerta: line("la puerta", "la porte", "the door"),
  valija: line("la valija", "la valise", "the suitcase"), habitacion: line("la habitación", "la chambre", "the room"),
  rambla: line("la rambla", "la promenade en bord de l’eau", "the waterfront promenade"), agua: line("el agua", "l’eau", "the water"),
  ventana: line("la ventana", "la fenêtre", "the window"), playa: line("la playa", "la plage", "the beach"),
  fuego: line("el fuego", "le feu", "the fire"), carne: line("la carne", "la viande", "the meat"), parrilla: line("la parrilla", "le gril", "the grill"),
  tambor: line("el tambor", "le tambour", "the drum"), escuchar: line("escuchar", "écouter", "to listen"),
  arena: line("la arena", "le sable", "the sand"), brisa: line("la brisa", "la brise", "the breeze"),
  cuadro: line("el cuadro", "le tableau", "the painting"), color: line("el color", "la couleur", "the colour"),
  ciudad: line("la ciudad", "la ville", "the city"), antigua: line("antigua", "ancienne", "old"),
  entrada: line("la entrada", "le billet / l’entrée", "the ticket / entrance"), asiento: line("el asiento", "le siège", "the seat"),
  present: line("Me llamo Ana. Soy de Canadá.", "Je m’appelle Ana. Je viens du Canada.", "My name is Ana. I'm from Canada."),
};
export type PhraseId = keyof typeof phrases;
export const montevideoVoicePath = (id: PhraseId) => `/audio/yo/es/montevideo/valeria-v1/${id}.mp3`;
type Scene = { title: string; words: PhraseId[]; ask: string; choices: [string, string, string]; answer: number };
export const scenes = {
  arrival: {title:"Destino: Montevideo",words:[],ask:"¿En qué capital aterrizamos?",choices:["Lima","Montevideo","Buenos Aires"],answer:1},
  coast: {title:"Por la ventanilla",words:["ventana","agua","rambla"],ask:"¿Qué agua ve Yoppo?",choices:["El Río de la Plata","El océano Pacífico","Un lago"],answer:0},
  hotel: {title:"Buenas tardes",words:[],ask:"Sos Leo y venís de México. ¿Cómo le respondés a Lucía?",choices:["Me llamo Leo. Soy de Uruguay.","Me llamo Lucía. Soy de México.","Me llamo Leo. Soy de México."],answer:2},
  room: {title:"Tu habitación",words:["llave","habitacion","valija","puerta"],ask:"Según Lucía, ¿qué está al lado de la puerta?",choices:["La valija","La recepción","La llave"],answer:0},
  food: {title:"Mercado del Puerto",words:["parrilla","carne","fuego"],ask:"¿Dónde se cocina la carne?",choices:["En la mesa","En la parrilla","En la entrada"],answer:1},
  music: {title:"Una llamada de tambores",words:["tambor","escuchar"],ask:"¿Qué instrumento escuchamos en el candombe?",choices:["El piano de cola","La guitarra eléctrica","El tambor"],answer:2},
  nature: {title:"La playa de Pocitos",words:["playa","arena","brisa"],ask:"¿Qué sentimos al caminar junto al agua?",choices:["El fuego","La brisa","El humo"],answer:1},
  art: {title:"Museo Torres García",words:["cuadro","color"],ask:"¿Qué objeto te muestra Yoppo en el museo?",choices:["Un cuadro","Un boleto","Una maleta"],answer:0},
  history: {title:"Ciudad Vieja",words:["ciudad","antigua","puerta"],ask:"¿Qué te propone buscar Yoppo en la Ciudad Vieja?",choices:["La playa","El estadio","La Puerta de la Ciudadela"],answer:2},
  sport: {title:"Día de partido",words:["entrada","asiento"],ask:"¿Qué muestra Yoppo para entrar?",choices:["Su llave","Su entrada","Su valija"],answer:1},
  return: {title:"De vuelta al hotel",words:[],ask:"¿Qué le pasás a Yoppo?",choices:["La valija","La llave","La puerta"],answer:1},
} satisfies Record<string, Scene>;
export const arrivalKey = "yo.es.montevideo.arrival.v1";
export const voices = {
  yoppo: { label: tr("Yoppo · Ton guide", "Yoppo · Your guide", "Yoppo · Tu guía"), translation: tr("Traduction des paroles de Yoppo", "Translate Yoppo’s words", "Traducción de lo que dice Yoppo") },
  lucia: { label: tr("Lucía · Réceptionniste", "Lucía · Receptionist", "Lucía · Recepcionista"), translation: tr("Traduction des paroles de Lucía", "Translate Lucía’s words", "Traducción de lo que dice Lucía") },
  narrator: { label: tr("Au stade · Narration", "At the stadium · Narration", "En el estadio · Narración"), translation: tr("Traduction du récit", "Translate the narration", "Traducción del relato") },
};
function cue(id: keyof typeof scenes, voice: keyof typeof voices, fr: string, en: string) {
  return { voice, task: tr(fr, en, scenes[id].ask) };
}
export const sceneCues = {
  arrival: cue("arrival", "yoppo", "Repère sur la carte la capitale où tu atterris avec Yoppo.", "Find the capital where you and Yoppo are landing on the map."),
  coast: cue("coast", "yoppo", "D’après Yoppo, quelle étendue d’eau voit-il de sa fenêtre ?", "Which body of water does Yoppo see from his window?"),
  hotel: cue("hotel", "lucia", "À toi : tu es Leo et tu viens du Mexique. Que réponds-tu à Lucía ?", "Your turn: you’re Leo and you’re from Mexico. How do you answer Lucía?"),
  room: cue("room", "lucia", "Tu viens de recevoir ta clé. D’après Lucía, qu’y a-t-il à côté de la porte ?", "You have your key. What does Lucía say is beside the door?"),
  food: cue("food", "yoppo", "Au marché avec Yoppo, sur quoi voit-on cuire la viande ?", "At the market with Yoppo, what is the meat cooking on?"),
  music: cue("music", "yoppo", "Quel instrument Yoppo t’invite-t-il à écouter ?", "Which instrument does Yoppo invite you to listen to?"),
  nature: cue("nature", "yoppo", "À Pocitos, qu’est-ce que Yoppo t’invite à sentir au bord de l’eau ?", "At Pocitos, what does Yoppo invite you to feel by the water?"),
  art: cue("art", "yoppo", "Au musée, quel objet Yoppo te montre-t-il ?", "At the museum, which object does Yoppo show you?"),
  history: cue("history", "yoppo", "Quel monument Yoppo te propose-t-il de chercher ?", "Which landmark does Yoppo suggest you look for?"),
  sport: cue("sport", "narrator", "Tu accompagnes Yoppo au stade. Que montre-t-il pour entrer ?", "You’re with Yoppo at the stadium. What does he show to get in?"),
  return: cue("return", "yoppo", "Yoppo te demande de l’aide. Que lui tends-tu pour ouvrir la porte ?", "Yoppo asks for your help. What do you hand him to open the door?"),
} satisfies Record<keyof typeof scenes, ReturnType<typeof cue>>;
export const itinerary = (interest: InterestId) => ["arrival","coast","hotel","room","choose",interest,"return","done"] as const;
export const landmarkPhotos = {
  art: {
    file:"museo-torres-garcia.webp", place:"Museo Torres García", width:1120, height:630,
    alt:tr("L’entrée du musée Torres García et son enseigne rouge", "The entrance to the Torres García Museum and its red sign", "La entrada del Museo Torres García y su cartel rojo"),
    author:"Fedaro", original:"https://commons.wikimedia.org/wiki/File:MuseoTorresGarcia.jpg",
    license:"CC BY-SA 3.0", licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/",
  },
  history: {
    file:"puerta-de-la-ciudadela.webp", place:"Puerta de la Ciudadela", width:1120, height:630,
    alt:tr("L’arche en pierre de la Puerta de la Ciudadela, entre deux palmiers", "The stone arch of the Puerta de la Ciudadela between two palm trees", "El arco de piedra de la Puerta de la Ciudadela entre dos palmeras"),
    author:"Santiago Mazzarovich / Intendencia de Montevideo", original:"https://commons.wikimedia.org/wiki/File:Puerta_de_la_Ciudadela_-_20230613dicimouysm17884.jpg",
    license:"CC BY-SA 4.0", licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",
  },
  sport: {
    file:"estadio-centenario.webp", place:"Estadio Centenario", width:1120, height:630,
    alt:tr("La pelouse et la tribune olympique du Centenario, dominée par la Torre de los Homenajes", "The Centenario pitch and Olympic stand beneath the Torre de los Homenajes", "La cancha y la Tribuna Olímpica del Centenario con la Torre de los Homenajes"),
    author:"Uwebart", original:"https://commons.wikimedia.org/wiki/File:Estadio_Centenario_(Montevideo)_Tribuna_Olimpica_with_Torre_de_los_Homenajes.jpg",
    license:"CC BY-SA 3.0", licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/",
  },
};
const pictures = {
  ...landmarkPhotos,
  city: { file:"carte-illustree.webp", width:1536, height:1024, alt:tr("Vue illustrée de Montevideo", "Illustrated view of Montevideo", "Vista ilustrada de Montevideo") },
  coast: { file:"rambla.jpg", width:640, height:480, alt:tr("La rambla de Pocitos, à Montevideo", "The Pocitos waterfront in Montevideo", "La rambla de Pocitos, Montevideo") },
  hotel: { file:"recepcion.jpg", width:1280, height:512, alt:tr("À la réception : une clé sur le comptoir, une valise près de la porte fermée.", "At reception: a key on the counter and a bag beside the closed door.", "En recepción hay una llave sobre el mostrador y una valija junto a la puerta cerrada.") },
  market: { file:"asado.jpg", width:489, height:356, alt:tr("Asado au Mercado del Puerto", "Asado at the Mercado del Puerto", "Asado en el Mercado del Puerto") },
  music: { file:"candombe.jpg", width:1126, height:635, alt:tr("Candombe à Montevideo", "Candombe in Montevideo", "Candombe en Montevideo") },
};
const scenePictures = {
  arrival:"city", coast:"coast", hotel:"hotel", room:"hotel", choose:"city",
  food:"market", music:"music", nature:"coast", art:"art", history:"history", sport:"sport",
  return:"hotel", done:"city",
} as const satisfies Record<ReturnType<typeof itinerary>[number], keyof typeof pictures>;
export function scenePicture(id: keyof typeof scenePictures) {
  return pictures[scenePictures[id]];
}
export type TravelDraft = {step:number; interest:InterestId; closed:boolean; answered:boolean};
export const initialDraft:TravelDraft = { step:0, interest:"nature", closed:false, answered:false };
export function readDraft(raw:string|null): TravelDraft|null {
  try {
    const d = JSON.parse(raw ?? "null");
    return d && Number.isInteger(d.step) && d.step>=0 && d.step<itinerary("nature").length && interestIds.includes(d.interest)
      && typeof d.closed==="boolean" && typeof d.answered==="boolean" ? d : null;
  } catch { return null; }
}
export function outings(interests:readonly InterestId[]): InterestId[] {
  return interests.length ? [...new Set(interests)] : ["nature","food","music","history","art","sport"];
}
