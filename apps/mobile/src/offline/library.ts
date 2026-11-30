import catalog from "./generated/catalog.json";

export const packs = catalog.packs;
export type Pack = (typeof packs)[number];
export type Media = Pack["files"][number];
export const mediaUrl = (f: Media) =>
  "https://raw.githubusercontent.com/marcandretheberge-dotcom/Pratiqo/" +
  catalog.pin + "/" + f.path.split("/").map(encodeURIComponent).join("/");

type IntegrityFile = {bytes:number;sha:string};
export interface DownloadStore<F extends IntegrityFile=Media, P=Pack> {
  valid(f: F): Promise<boolean>;
  commitFile(f: F, bytes: Uint8Array): Promise<void>;
  mark(pack: P): Promise<void>;
}

// Write the receipt last. After interruption, valid files can be reused, but
// a partial download must never appear as a completed mission.
export async function installPack<F extends IntegrityFile, P extends {files:F[]}>(pack: P & {files:F[]}, store: DownloadStore<F,P>,
  download: (f: F) => Promise<Uint8Array>, hash: (b: Uint8Array) => Promise<string>,
  progress: (done: number) => void) {
  let done = 0;
  for (const f of pack.files) {
    if (!await store.valid(f)) {
      const bytes = await download(f);
      if (bytes.length !== f.bytes || await hash(bytes) !== f.sha) throw Error("Media integrity");
      await store.commitFile(f, bytes);
    }
    progress(++done);
  }
  await store.mark(pack);
}

export function readProgressMessage(raw: string, pack: Pack): {key:string;value:string}|null {
  if(raw.length>10000)return null;
  try {
    const m=JSON.parse(raw);
    if(m?.type!=="practice.save" || typeof m.value!=="string" || m.value.length>4096)return null;
    if(m.key===pack.key+".lang" && ["en","es","fr"].includes(m.value))return {key:m.key,value:m.value};
    if(m.key===pack.key && JSON.parse(m.value)?.version===1)return {key:m.key,value:m.value};
  } catch { /* Ignore unrelated WebView messages. */ }
  return null;
}
