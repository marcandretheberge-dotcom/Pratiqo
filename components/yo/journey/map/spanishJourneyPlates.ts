import type { MapRoad, TravelMode } from "./roadGeometry";
import type { AtlasCountry, AtlasPin } from "@/lib/yo/travelAtlas";

type Plate = { title:string; road:MapRoad; modes:readonly TravelMode[] };
function plate(title:string, segments:MapRoad["segments"], modes:Plate["modes"]):Plate {
  return {title,road:{width:480,height:600,segments},modes};
}
// An illustrated itinerary, not extra lesson locations. Nodes keep the original
// chapter's 0..3 bookmark scale, including the midpoint for three-stop pages.
export const spanishJourneyPlates:readonly Plate[]=[
  plate("Montevideo",[
    [[125,490],[111,426],[197,441],[204,375]],
    [[204,375],[208,321],[270,315],[280,263]],
    [[280,263],[285,218],[329,204],[333,150]],
  ],["walk","walk","walk"]),
  plate("Río de la Plata",[
    [[374,502],[419,473],[347,431],[361,394]],
    [[361,394],[379,347],[349,334],[341,280]],
    [[341,280],[268,259],[178,284],[101,351]],
  ],["walk","walk","ferry"]),
  plate("Buenos Aires",[
    [[360,488],[374,429],[295,447],[269,388]],
    [[269,388],[249,335],[175,360],[146,297]],
    [[146,297],[113,240],[192,218],[181,159]],
  ],["walk","walk","walk"]),
  plate("Madrid → Guatemala",[
    [[348,158],[242,96],[75,151],[92,293]],
    [[92,293],[169,227],[311,280],[349,379]],
    [[349,379],[304,465],[175,424],[155,507]],
  ],["flight","flight","flight"]),
  plate("Quito · Buenos Aires",[
    [[123,186],[250,168],[185,265],[253,290]],
    [[253,290],[328,317],[248,376],[291,410]],
    [[291,410],[314,431],[361,448],[341,500]],
  ],["flight","flight","flight"]),
];
// Backdrops for the same conversation, not additional cities in the learner's record.
export function spanishItineraryPlace(chapter:number,position:number):{country:AtlasCountry;pin:AtlasPin}|undefined {
  if(chapter===2 || (chapter===1 && position===3))return {country:"ARG",pin:{name:"Buenos Aires",lon:-58.38,lat:-34.60}};
  if(chapter===1 && position>0)return {country:"URY",pin:{name:"Colonia del Sacramento",lon:-57.84,lat:-34.47}};
}
