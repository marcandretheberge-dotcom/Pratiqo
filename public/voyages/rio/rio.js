// A read-only companion to the two existing courses. Practice stays in memory.
// The hosts of the graded lessons remain responsible for access and progress.
(() => {
  "use strict";
  const { weeks, grammar } = window.rioProgramme;
  const { topics } = window.yoPracticeData;
  const $ = selector => document.querySelector(selector);
  const main = $("main");
  const dialog = $("dialog");
  const requested = new URLSearchParams(location.search).get("lang");
  const lang = ["fr", "en", "es"].includes(requested) ? requested : "fr";
  const trip = "/voyages/montevideo/index.html?lang=" + lang;
  const classic = "/yo/langues/espagnol/parcours";
  const cities = ["Montevideo", "Montevideo", "Colonia del Sacramento", "Buenos Aires"];
  const chapters = ["Se faire comprendre", "Se débrouiller en ville", "Choisir ensemble", "Raconter et changer de plan"];
  const pad = n => String(n).padStart(2, "0");
  const escape = text => text.replace(/[<>&"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const words = topics.flatMap(topic => topic.pairs.map(([es, fr]) => ({ es, fr, theme: topic.title })));
  weeks.forEach((week, i) => {
    week.sessions.forEach((session, j) => {
      for (const id of session.words || []) Object.assign(words[id-1], { week: i+1, day: j+1 });
    });
    for (const id of week.extra || []) words[id-1].week = i+1;
  });
  $("#back").href += "?lang=" + lang;

  function home() {
    const blocks = chapters.map((chapter, b) => {
      const rows = weeks.slice(4*b, 4*b+4).map((week, i) => {
        const n = 4*b+i+1;
        return `<a class="stop" data-week="${n}" href="#s${n}">
          <span class="n">${pad(n)}</span>
          <span><strong>${!week.extra ? "Projet · " : ""}${escape(week.place)}</strong>
          <small>${escape(week.title)}</small></span><span aria-hidden="true">›</span></a>`;
      }).join("");
      return `<section class="block c${b}"><p class="k">${cities[b]} · S${4*b+1} à S${4*b+4}</p>
        <h2>${chapter}</h2>${rows}</section>`;
    }).join("");
    main.innerHTML = `<div class="cover">
        <div><p class="k">Débutant · 16 semaines</p>
          <h1>Espagnol du Río de la Plata</h1>
          <p>De Montevideo à Buenos Aires, apprends à te présenter, à organiser une sortie et à raconter ta journée.</p>
          <a class="primary" href="${trip}">Ouvrir le voyage à Montevideo <span aria-hidden="true">→</span></a>
        </div><img src="../postcards/montevideo.webp" alt="Palacio Salvo à Montevideo"></div>
      <div class="intro"><h2>Ton itinéraire</h2>
        <p>La première semaine comprend les séances audio et le passeport. Dans ce guide, explore les 16 semaines et entraîne-toi avec 80 jeux de phrases.</p></div>
      <div class="blocks">${blocks}</div>
      <details><summary>Comment avancer à ton rythme</summary>
        <p>Prévois cinq séances de 15 à 20 minutes par semaine. À chaque escale, découvre trois expressions par séance pendant quatre jours, puis réutilise-les dans la mission. Toutes les quatre semaines, un projet rassemble les acquis.</p>
        <p>Tu connais déjà les bases ? Choisis directement une semaine, une notion de grammaire ou un thème du lexique. Les jeux de ce guide sont libres. Les tampons se gagnent dans le voyage.</p>
      </details>
      <a class="classic" href="${classic}?lang=${lang}&amp;vue=carte#carte">Espagnol du quotidien · Retrouver mes 12 unités →</a>`;
  }

  function sessionRow(session, i) {
    const notes = (session.words || []).map(id => {
      const word = words[id-1];
      return `<div><dt lang="es">${escape(word.es)}</dt><dd>${escape(word.fr)}</dd></div>`;
    }).join("");
    let lesson = "";
    if (session.lesson) {
      const unit = session.lesson.split("-")[1];
      const link = classic + "/" + unit + "?lang=" + lang + "&amp;lesson=" + session.lesson;
      lesson = `<a class="legacy" href="${link}">Leçon · ${escape(session.name)} →</a>`;
    }
    return `<section class="session">
      <h3><span>${pad(i+1)}</span> ${escape(session.title)}</h3>
      ${notes ? "<dl>" + notes + "</dl>" : ""}
      <div class="actions"><button class="outline" data-play="${i}">Construire la phrase</button>${lesson}</div>
    </section>`;
  }

  function itinerary(n) {
    const w = weeks[n-1];
    const city = cities[Math.floor((n-1)/4)];
    const rows = w.sessions.map(sessionRow);
    const warmup = n === 1 ? rows.shift() : "";
    const review = w.reviews.map((text,i) =>
      `<p><b>J${[7,14,30][i]} · </b>${escape(text)}</p>`).join("");
    main.innerHTML = `<a class="crumb" href="#parcours">‹ Toutes les semaines</a>
      <div class="k">${city} · Semaine ${n} sur 16</div>
      <h1>${escape(w.place)}</h1><h2>${escape(w.title)}</h2>
      ${w.role ? `<p><strong data-role>${escape(w.role)}</strong></p>` : ""}
      <p>${escape(w.goal)}</p>
      ${warmup}
      ${n === 1 ? '<a class="primary" href="'+trip+'">Accéder aux séances avec audio →</a>' : ""}
      <aside><strong>${w.extra ? "Grammaire" : "À réutiliser"}</strong><p>${escape(w.rule)}</p></aside>
      <div class="line"><h2>Pratique libre</h2>${w.extra ? `<a href="#lexique-${n}">Mots de l’escale</a>` : ""}</div>
      <p class="sub">Ces jeux ne modifient pas ton passeport.${w.extra ? " Les liens de leçon suivent ta progression dans Espagnol du quotidien." : ""}</p>
      ${rows.join("")}
      <details><summary>Objectif et idées de révision</summary><p>${escape(w.mission)}</p>${review}</details>
      <div class="line"><a href="${n===1?"#parcours":"#s"+(n-1)}">‹ ${n===1?"Parcours":"Semaine "+(n-1)}</a>
        <a href="${n===16?"#parcours":"#s"+(n+1)}">${n===16?"Parcours":"Semaine "+(n+1)} ›</a></div>`;
    for (const button of main.querySelectorAll("[data-play]")) {
      button.onclick = () => play(w, Number(button.dataset.play));
    }
  }

  function shuffled(tiles) {
    const order = [...tiles];
    for (let i = order.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.join(" ") === tiles.join(" ")) order.push(order.shift());
    return order;
  }

  function play(week, index) {
    const { tiles, fr } = week.sessions[index];
    const role = week.role ? `<p id="speaker" data-role><strong>${escape(week.role)}</strong></p>` : "";
    if (role) dialog.setAttribute("aria-describedby", "speaker");
    else dialog.removeAttribute("aria-describedby");
    const bank = shuffled(tiles);
    // Choose by position, not spelling. Some sentences repeat a word.
    const chosen = [];
    const model = tiles.join(" ");
    dialog.innerHTML = `<div class="line"><p class="k">Phrase ${index+1} sur 5</p>
      <button data-close aria-label="Fermer">×</button></div>
      ${role}<h2 id="prompt">${escape(fr)}</h2>
      <p class="sub">Retrouve la phrase modèle en touchant les mots dans l’ordre.</p>
      <div class="answer" lang="es" aria-live="polite"></div>
      <div class="bank" lang="es">${bank.map((word,i) => `<button data-tile="${i}">${escape(word)}</button>`).join("")}</div>
      <div data-result role="status"></div>
      <div class="tools"><button data-undo>Annuler</button><button data-model>Voir le modèle</button></div>
      <button class="primary" data-check>Vérifier</button>`;
    const result = $("[data-result]");
    const check = $("[data-check]");
    const undo = $("[data-undo]");
    const answer = () => chosen.map(i => bank[i]).join(" ");
    function draw() {
      $(".answer").textContent = answer();
      result.textContent = "";
      undo.disabled = !chosen.length;
      check.disabled = chosen.length !== bank.length;
      dialog.querySelectorAll("[data-tile]").forEach((button, i) => button.disabled = chosen.includes(i));
    }
    $("[data-close]").onclick = () => dialog.close();
    dialog.querySelectorAll("[data-tile]").forEach((button, i) => {
      button.onclick = () => { chosen.push(i); draw(); };
    });
    undo.onclick = () => { chosen.pop(); draw(); };
    $("[data-model]").onclick = () => { result.textContent = model; };
    check.onclick = () => {
      if (answer() !== model) {
        const mismatch = chosen.findIndex((id, i) => bank[id] !== tiles[i]);
        chosen.splice(Math.max(0,mismatch));
        draw();
        result.textContent = mismatch > 0 ? "Bon début ! Reprends à partir d’ici." : "Essaie un autre début.";
        return;
      }
      dialog.innerHTML = `<p class="k">¡Muy bien!</p>${role}<h2 id="prompt" data-result lang="es">${escape(model)}</h2>
        <p>${escape(fr)}</p>
        ${index < 4 ? '<button class="primary" data-next>Phrase suivante →</button>' : ""}
        <button data-close>Retour à la semaine</button>`;
      $("[data-close]").onclick = () => dialog.close();
      if ($("[data-next]")) $("[data-next]").onclick = () => play(week, index+1);
      dialog.querySelector("button").focus();
    };
    draw();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("[data-close]").focus({preventScroll:true});
  }

  function grammarGuide() {
    main.innerHTML = `<p class="k">Les repères du voyage</p><h1>Grammaire</h1>
      <p>Choisis une notion pour la reconnaître, construire une phrase et la réutiliser dans une autre situation.</p>
      ${grammar.map(([name,...steps]) => `<details><summary>${escape(name)}</summary>
        ${steps.map(([n,body],i) => `<a href="#s${n}" class="stage">
          <strong>${["Reconnaître","Construire","Réutiliser"][i]} · Semaine ${n} →</strong>
          <span>${escape(body)}</span></a>`).join("")}</details>`).join("")}`;
  }

  const fold = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f¿¡?!.]/g, "").trim();
  function lexicon(n) {
    main.innerHTML = `<p class="k">500 mots et expressions</p><h1>Lexique</h1>
      <p>Commence par les 144 priorités du voyage. Explore les 356 autres expressions à ton rythme.</p>
      <form class="filters" role="search">
        <label>Mot en français ou en espagnol<input id="query" type="search" placeholder="Ex. valija, billet"></label>
        <label>Groupe<select id="kind"><option value="">Tous les mots</option><option value="priority">Priorités</option>
          <option value="extra">Pour aller plus loin</option></select></label>
        <label>Escale<select id="week"><option value="">Toutes</option>
          ${weeks.map((w,i) => w.extra ? `<option value="${i+1}">${pad(i+1)} · ${escape(w.place)}</option>` : "").join("")}</select></label>
        <label>Thème<select id="topic"><option value="">Tous les thèmes</option>
          ${topics.map(t => `<option>${escape(t.title)}</option>`).join("")}</select></label>
      </form><div class="line"><strong id="count" role="status"></strong><button id="clear">Tout effacer</button></div>
      <div id="list"></div>`;
    const form = $(".filters");
    form.onsubmit = e => e.preventDefault();
    if (weeks[n-1]?.extra) $("#week").value = String(n);
    function filter() {
      const q = fold($("#query").value), group = $("#kind").value;
      const theme = $("#topic").value, week = Number($("#week").value);
      const visible = words.filter(w =>
        (!week || week === w.week) && (!theme || theme === w.theme) &&
        (!group || (w.day ? "priority" : "extra") === group) && fold(w.es+" "+w.fr).includes(q));
      $("#count").textContent = visible.length === 0 ? "Aucun résultat" : visible.length+" résultat"+(visible.length===1?"":"s");
      $("#list").innerHTML = visible.map(w => `<div class="word">
        <div><strong lang="es">${escape(w.es)}</strong><p>${escape(w.fr)}</p>
        <small>${w.day ? "Priorité · " : ""}${escape(w.theme)}</small></div>
        <a href="#s${w.week}">Semaine ${w.week} ›</a></div>`).join("");
    }
    form.oninput = filter;
    $("#clear").onclick = () => { form.reset(); filter(); };
    filter();
  }

  function render() {
    if (dialog.open) dialog.close();
    const hash = location.hash.slice(1);
    const week = Number(/^s(\d{1,2})$/.exec(hash)?.[1]);
    const lex = /^lexique(?:-(\d{1,2}))?$/.exec(hash);
    const tab = lex ? "lexique" : hash === "grammaire" ? hash : "parcours";
    for (const a of document.querySelectorAll("nav a")) {
      if (a.hash === "#"+tab) a.setAttribute("aria-current","page");
      else a.removeAttribute("aria-current");
    }
    if (lex) lexicon(Number(lex[1]));
    else if (tab === "grammaire") grammarGuide();
    else if (weeks[week-1]) itinerary(week);
    else home();
    const heading = $("h1");
    document.title = heading.textContent+" · YoPratiqo";
    heading.tabIndex = -1;
    heading.focus({ preventScroll:true });
    window.scrollTo(0,0);
  }
  window.addEventListener("hashchange", render);
  render();
})();
