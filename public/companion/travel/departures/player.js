// One player for the standalone week-one pages and the Next.js journeys.
const cities = {
  bologne: ["Bologne", "Bologna", "Bolonia"],
  montevideo: ["Montevideo", "Montevideo", "Montevideo"],
};

function subtitles(video, city, lang, t) {
  if (!window.VTTCue || !video.addTextTrack) return;
  const track = video.addTextTrack("captions", t("Français", "English", "Español"), lang);
  const line = (start, end, text) => track.addCue(new VTTCue(start, end, text));
  const italy = city === "bologne";
  const fare = t(14.52, 14.44, 14.76);
  line(.42, t(3.1, 3.46, 3.78), t("Brrr… Même mes piquants ont froid !", "Brrr… Even my quills are freezing!", "¡Brrr! ¡Hasta mis púas tienen frío!"));
  line(5.47, 8.2, t(italy ? "Bologne… Ça te dit, l’Italie ?" : "Ça te dit ?", "Want to come along?", "¿Te vienes conmigo?"));
  line(11.72, fare, t("Pour ton premier voyage, tu as deux mille pièces.", "You get two thousand coins for your first trip.", "Tienes dos mil monedas para tu primer viaje."));
  line(fare, 17.9, t("Le billet en coûte mille cinq cents. On y va ?", "A flight costs fifteen hundred. Ready?", "El vuelo cuesta mil quinientas. ¿Vamos?"));
  line(20.37, 22.3, t("Il t’en reste cinq cents.", "That leaves five hundred.", "Te quedan quinientas."));
  line(27.62, 29.7, t("Et voilà, on décolle !", "Here we go!", "¡Despegamos!"));
  line(32.84, 35.4, t("Regarde… C’est comme sur la carte !", "Look! Just like the postcard!", "¡Mira! ¡Igual que en la postal!"));
  if (italy) {
    line(36.83, 40, "Ciao! Sono Yoppo. Benvenuto in Italia!\n" + t("Salut ! Je suis Yoppo. Bienvenue en Italie !", "Hi! I’m Yoppo. Welcome to Italy!", "¡Hola! Soy Yoppo. ¡Bienvenido a Italia!"));
  } else {
    line(36.66, 40, "¡Hola! Soy Yoppo. ¿Cómo te llamás?" + t("\nSalut ! Moi, c’est Yoppo. Et toi ?", "\nHi! I’m Yoppo. What’s your name?", ""));
  }
  track.mode = "showing";
}

class DepartureFilm extends HTMLElement {
  connectedCallback() {
    const city = this.getAttribute("city");
    if (!Object.hasOwn(cities, city) || typeof HTMLDialogElement === "undefined" || window.yoLearner?.asking) return;
    const requested = this.lang || new URLSearchParams(location.search).get("lang");
    const lang = ["en", "es"].includes(requested) ? requested : "fr";
    const t = (fr, en, es) => ({ fr, en, es })[lang];
    const key = "yo:departure:v1:" + city;
    const mode = this.getAttribute("mode");
    let seen = false;
    try { seen = localStorage.getItem(key) === "seen"; } catch { /* private browsing */ }

    const root = this.shadowRoot || this.attachShadow({mode:"open"});
    root.innerHTML = `
      <style>
        :host { font: 600 16px/1.35 system-ui, sans-serif }
        button { min-height:44px; padding:8px 12px; border:0; border-radius:8px; font:inherit; cursor:pointer; background:#e0f6ef; color:#13392f }
        .replay { color:inherit; background:none; text-decoration:underline; text-underline-offset:4px }
        dialog { inset:0; width:100%; height:100%; height:100dvh; max-height:none; max-width:none; border:none; padding:0; margin:0; background:#0e1b19; color:#fff }
        dialog::backdrop { background:#0e1b19 }
        dialog[open] { display:grid; grid-template-rows:auto minmax(0,1fr) auto }
        header, footer { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px max(16px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left)) }
        header { padding-top:max(8px,env(safe-area-inset-top)) }
        footer { padding-bottom:max(8px,env(safe-area-inset-bottom)); min-height:44px }
        video { width:100%; height:100%; object-fit:contain; min-height:0 }
        small { color:#d6e8e3; font-weight:400; font-size:16px }
        footer button { flex-shrink:0 }
      </style>
      <button type="button" class="replay" hidden></button>
      <dialog aria-labelledby="route">
        <header><span id="route"></span><button type="button" autofocus></button></header>
        <video playsinline controls preload="none"></video>
        <footer><small role="status"></small><button type="button" hidden></button></footer>
      </dialog>`;
    const dialog = root.querySelector("dialog");
    const replay = root.querySelector(".replay");
    const skip = root.querySelector("header button");
    const sound = root.querySelector("footer button");
    const status = root.querySelector("small");
    const video = root.querySelector("video");
    const route = t("Montréal", "Montreal", "Montreal") + " → " + t(...cities[city]);
    root.querySelector("#route").textContent = route;
    replay.textContent = t("Revoir le vol", "Replay flight", "Volver a ver el vuelo") + " · " + route;
    skip.textContent = t("Passer", "Skip", "Saltar");
    const note = t("Pièces fictives du film. Aucun débit.", "Story coins only. No charge.", "Monedas de la historia. Sin cargo.");
    const remember = () => {
      try { localStorage.setItem(key, "seen"); } catch { /* storage is optional */ }
    };
    const finish = () => {
      if (!dialog.open) return;
      video.pause();
      dialog.close();
      video.removeAttribute("src");
      video.load();
      if (mode !== "intro") replay.hidden = false;
    };
    const skipFilm = () => { remember(); finish(); };
    skip.onclick = skipFilm;
    dialog.oncancel = event => { event.preventDefault(); skipFilm(); };
    video.onended = skipFilm;
    video.onplaying = () => { remember(); status.textContent = note; };
    video.onerror = () => {
      if (!dialog.open) return;
      status.textContent = t("Film indisponible. Tu peux continuer.", "Film unavailable. You can continue.", "Video no disponible. Podés continuar.");
      skip.textContent = t("Continuer", "Continue", "Continuar");
      sound.hidden = true;
    };
    const syncSound = () => { sound.hidden = !video.muted; };
    video.onvolumechange = syncSound;
    sound.textContent = t("Activer le son", "Sound on", "Activar sonido");
    sound.onclick = () => {
      video.muted = false;
      video.play().catch(() => { video.controls = true; });
    };
    const show = async () => {
      if (dialog.open || !this.isConnected || !dialog.showModal) return;
      status.textContent = note;
      skip.textContent = t("Passer", "Skip", "Saltar");
      dialog.showModal();
      if (!video.src || video.error) video.src = "/companion/travel/departures/" + city + "-" + lang + ".mp4";
      else video.currentTime = 0;
      video.muted = false;
      syncSound();
      try {
        await video.play();
      } catch (error) {
        if (!dialog.open || error.name !== "NotAllowedError") return;
        // iOS may only permit muted inline autoplay. Native controls remain available in Low Power Mode.
        video.muted = true;
        syncSound();
        try { await video.play(); } catch { /* use native Play */ }
      }
    };
    replay.onclick = show;
    this.cleanup = () => {
      finish();
      video.onerror = null;
      window.removeEventListener("pagehide", finish);
    };
    window.addEventListener("pagehide", finish);
    if (!seen && mode !== "replay") show();
    else if (seen && mode !== "intro") replay.hidden = false;
    subtitles(video, city, lang, t);
  }

  disconnectedCallback() { this.cleanup?.(); }
}

if (!customElements.get("yo-departure")) customElements.define("yo-departure", DepartureFilm);
