import { lstr, t } from "@/lib/yo/localize";
import { IntroAudio } from "../shared/IntroAudio";
import { phrases } from "@/lib/yo/spanish/montevideoArrival";
import type { YoLocale } from "@/lib/yo/types";

const clips = [
  { id: "room", title: lstr("Tenés · remettre une clé", "Tenés · handing over a key", "Tenés · entregar una llave") },
  { id: "food", title: lstr("Sentís · au Mercado del Puerto", "Sentís · at Mercado del Puerto", "Sentís · en el Mercado del Puerto") },
] as const;

export function FeriaNotebook({ locale }: { locale: YoLocale }) {
  return (
    <details className="es-disclosure es-notebook">
      <summary>{t(lstr("Carnet audio de Montevideo", "Montevideo audio notebook", "Cuaderno de audio de Montevideo"), locale)}</summary>
      <small>{t(lstr("Voix de synthèse. Télécharge un extrait pour le réécouter hors ligne.", "Synthetic voice. Download a clip to play it offline.", "Voz sintética. Descargá un fragmento para escucharlo sin conexión."), locale)}</small>
      {clips.map(({ id, title }) => {
        const path = "/audio/yo/es/montevideo/" + id + ".mp3";
        const name = t(title, locale);
        return <div className="es-recording" key={id}>
          <strong>{name}</strong>
          <p lang="es">{phrases[id].es}</p>
          <IntroAudio text={phrases[id].es} path={path} locale={locale} speechLocale="es-UY" label={name} recordedOnly />
          <a className="es-text" href={path} download={"Montevideo-" + id + ".mp3"}>
            {t(lstr("Télécharger", "Download", "Descargar"), locale)} · {name}
          </a>
        </div>;
      })}
    </details>
  );
}
