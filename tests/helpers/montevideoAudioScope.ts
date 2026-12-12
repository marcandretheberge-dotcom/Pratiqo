import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { validateMp3 } from "../../scripts/generate-yopratiqo-audio";
import valeria from "../../docs/yopratiqo/audio/montevideo-valeria-v1/manifest.json";
import fiveStops from "../../docs/yopratiqo/audio/uruguay/MASTER-ESCALES-VALERIA.json";

const dir = "public/audio/yo/es/montevideo/";
// Approved as additions for #417, never as replacements.
const approved = new Map(Object.entries({
  "agua.mp3": "de9fb8e78fe3423f70fd88c83c2b8fe16397ed1e03e929c57581abebfa3fdfb1",
  "antigua.mp3": "2565fc748b595848813f581966d5d331274c7dd517dce1f5934c460cde3572e5",
  "arena.mp3": "768d328a04de4631eafb38dbe6c013da1b41edc81716968ce5a25e8ae1f4c9ac",
  "arrival.mp3": "514d7408b17acef343110bd503dde7cd1eb0a8233eabd7071a54c45f6550100d",
  "art.mp3": "b2ff5ddd1345741ed340949018dbfd006bcc367217cdf9137c6202d16bc3b45c",
  "asiento.mp3": "17da143df5f0e4627ad61b9224b072583e12644dd54af5958351ba8d291498bf",
  "brisa.mp3": "ec5249a719fc968e16787aab9582684120b53273d2d67429ebdb10c515d55b62",
  "carne.mp3": "31c3d49a51f808b42364ab1eb28fd2f31f69e8145fbd5c3b58f89031388fd086",
  "ciudad.mp3": "f94111660fbead21b398286b9f64437fb40d3cc41eaa1180fc44e5ff40a7b33c",
  "coast.mp3": "01f59b10dc5186f569e6bb0531bdb6d91367b052d9f0d619a22d28f44796034a",
  "color.mp3": "f3aebffbce78988776abe375007a440d9f9463f66b78452e05fb236125e61877",
  "cuadro.mp3": "aa44b9fbe09a21ca3ee4e9e334ad3083ee2a0fe0501996c863ff35144c1b6cad",
  "entrada.mp3": "075de734fbd0a5ff0772fe0dc6c3afa2ed5f07b4193e973e9e129eb9ee01c7dd",
  "escuchar.mp3": "79ce90f8185e04a3e9c85668af6758594c99a8745905b64a1400abd505a30267",
  "food.mp3": "23edeccb4626f3a3c2df3ce3323681535262fbc9fd91f870bfec9d8a37e58676",
  "fuego.mp3": "7e44b54e4284d05f4da0419f7e5e7ceb28159fd378438190e8276447c5fde784",
  "habitacion.mp3": "ec1e1a6fdcbcafb0528a6bbc9c2c2ca475b2a10ab6dad7f6be9ee9a113d59f87",
  "history.mp3": "da834b2688fe38feedab9e28078132d2d006b1d6e106eade42f8c039dfd25c00",
  "hotel.mp3": "099ad1f85e9fb0670424f08764eb34294727edc6a8e3610a0db679f488e394c1",
  "llave.mp3": "308e1151ff2891dc47e3c5a4c3145fece0c87dc187a9047a1dce6b6915bd8871",
  "music.mp3": "50ea1dd9865422dc5e6573bc201bf3fdf79d3755ddec920a4913c33506aafce7",
  "nature.mp3": "a1e852742ba8ba9e4c4bf3211748a1f969e1c229e080cdb771d6c9afdada0ecb",
  "parrilla-fire.mp3": "acd82649fbd18b94669f956569d7fc2c45f1539e55110995e7acac3470f108c5",
  "parrilla.mp3": "ea888c08c1c3eef17c37b0092b40633668975222e17d16e0e1a1b2f85ced57eb",
  "playa.mp3": "f8f8a806c03c63a5a170bd74877d062443484c63bacce45040473185a99c7181",
  "present.mp3": "b339fe48639811a54329d95a005d157585996ec5b2f9f550924512cfced24452",
  "puerta.mp3": "7caffad30d0b5fe60a9bcb6f194cde7714c0fb47f143a8576b274030aa2b993a",
  "rambla-wash.mp3": "3d654bc78cc0832e05f71c64f251eb7afc7e34ec63008fe4f12c81058ff52ca2",
  "rambla.mp3": "91854cd76de18298390c4d19b5bf72df5e50937b8ff52b9b61aba6be596d165d",
  "return.mp3": "744cd4bd4b8dda80e4c2e69ee4f352dd6b821ea90a67c61e85cfaa1ce939623a",
  "room.mp3": "1a362ed25b7ac0495a68b4d41f8b720e105932db8875be51b1d5b830bf827340",
  "sport.mp3": "2168a88d98adaa3b5b60d58caf78e0a647921fa70748c04cf181789d383638f6",
  "tambor.mp3": "949d95c0be75673765c3c63a3b98f5a9f237bbf4a1b7b3d89f38f6fec28f00bb",
  "valija.mp3": "dcb2fccaf2e9503f68b2dba85a7fd761b3d87ad971a6095e450ea343d40b1aa1",
  "ventana.mp3": "55c6c4a5450a568d24b014ad527ef3b98a1b7ac6eed428554c81520ffbd13beb"
}).map(([name, hash]) => [dir + name, hash]));
const originals = new Map<string, Set<string>>();
// The five auditioned Palacio masters are additions only, pinned by path AND bytes.
const palacio = new Map(Object.entries({
  "saludo": "c53a469bfb2b1aa1ec4c030cd552124eb9a2a30763f9738e2b17634662d44961",
  "residencia": "56494a827847d57ac881e49a0826705b30d0fa458c69a17475eaeff0ef5eb6eb",
  "puerta-palacio": "c01a4afe5f45be79bc12efd49a9ae52f85f27adf580d670e80997417aa31d5a6",
  "encuentro": "582d9e2f250cd52642ed3821ba31e419e1890447fca805637d147127958665ed",
  "despacio": "d82b795d2fe5b85b78fdc33190b2eadd07e4e11f2debbce2779b0eda36d343d8",
}).map(([id, hash]) => [dir + "palacio-valeria-v1/" + id + ".mp3", hash]));
for (const [file, hash] of palacio) approved.set(file, hash);

const stopsDir = dir + "escales-valeria-v1/";
const stopsFingerprint = createHash("sha256").update(fiveStops.takes.map(t => t.file + ":" + t.sha256).sort().join("\n")).digest("hex");
if (stopsFingerprint === "1264f51f38828cbebe6e722a466e7c8e1740baca86346ba4162646ac7cc74927") {
  for (const take of fiveStops.takes) approved.set(stopsDir + take.file, take.sha256);
}

export function hasOnlyValeriaAudioAddition(file: string, base: string): boolean {
  return (file.startsWith(dir + "valeria-v1/") || file.startsWith(stopsDir) || palacio.has(file)) && hasOnlyMontevideoAudioAddition(file, base);
}
// The approved set is pinned separately: editing the manifest cannot authorize a different take.
const takes = Object.entries(valeria.recordings);
const fingerprint = createHash("sha256").update(takes.map(([id,r]) => id + ":" + r.sha256).sort().join("\n")).digest("hex");
if (fingerprint === "b12e1103cd40210458c037ce48ffe97975e240c74f46756a05e2d27b3bad8e3e") {
  for (const [id,r] of takes) approved.set(dir + "valeria-v1/" + id + ".mp3", r.sha256);
}

export function matchesApprovedMontevideoBytes(file: string, bytes: Buffer): boolean {
  const expected = approved.get(file);
  return expected !== undefined && createHash("sha256").update(bytes).digest("hex") === expected
    && validateMp3(bytes).durationSeconds > 0.2;
}

export function hasOnlyMontevideoAudioAddition(file: string, base: string): boolean {
  if (!approved.has(file)) return false;
  try {
    let paths = originals.get(base);
    if (!paths) {
      paths = new Set(execFileSync("git", ["ls-tree", "-rz", "--name-only", base, "--", dir], { encoding: "utf8" }).split("\0"));
      originals.set(base, paths);
    }
    if (paths.has(file) || !lstatSync(file).isFile()) return false;
    return matchesApprovedMontevideoBytes(file, readFileSync(file));
  } catch {
    return false;
  }
}
