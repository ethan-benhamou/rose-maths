(function () {
  "use strict";
  const D = window.DATA;
  const CH = Object.fromEntries(D.chapters.map((c) => [c.id, c]));
  const QB = Object.fromEntries(D.questions.map((q) => [q.id, q]));
  const app = document.getElementById("app");

  // ---------------------------------------------------------------- icônes
  const svg = (p, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
  const I = {
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    games: svg('<rect x="2" y="7" width="20" height="12" rx="4"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="14" r="1"/>'),
    book: svg('<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 8h6M8 12h6"/>'),
    bolt: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/>'),
    flame: svg('<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 9-1-1-2-2-2-4-1 2-1 4-1 7 0 4 3 7 7 7z" fill="currentColor"/>'),
    check: svg('<path d="M5 12l5 5 9-10"/>', 'stroke-width="3"'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    back: svg('<path d="M15 18l-6-6 6-6"/>'),
    timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
    split: svg('<path d="M12 3v18"/><path d="M5 9l-2 3 2 3M19 9l2 3-2 3"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    play: svg('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
  };

  // ---------------------------------------------------------------- outils
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const math = (el = app) => window.renderMathInElement?.(el, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
  const isEN = (ch) => CH[ch]?.lang === "en";
  const pad = (n) => String(n).padStart(2, "0");
  const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const starStr = (n) => "★".repeat(n) + "☆".repeat(3 - n);

  // ---------------------------------------------------------------- état local
  const KEY = "rz_state_v1", QKEY = "rz_queue_v1";
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const S = Object.assign({ device: rid(), xp: 0, days: [], ans: {}, missed: {}, journal: [], missions: {}, best: {}, time: {} }, lsGet(KEY) || {});
  S.time ||= {};
  const save = () => lsSet(KEY, S);
  save();

  function markDay() { const t = dayStr(); if (!S.days.includes(t)) { S.days.push(t); save(); } }
  function streak() {
    const set = new Set(S.days); let n = 0; const d = new Date();
    if (!set.has(dayStr(d))) d.setDate(d.getDate() - 1);
    while (set.has(dayStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // temps de travail du jour (en secondes), compté question par question, plafonné pour ne pas compter les pauses
  const DAILY_MIN = 15;
  let lastTick = Date.now(), pend = 0;
  function tick(reset) {
    const now = Date.now();
    if (!reset) { const dt = Math.min(150, (now - lastTick) / 1000); const d = dayStr(); S.time[d] = (S.time[d] || 0) + dt; pend += dt; save(); }
    lastTick = now;
  }
  const takeDt = () => { const x = Math.round(pend); pend = 0; return x; };
  const minutesToday = () => Math.floor((S.time[dayStr()] || 0) / 60);
  function addXP(n) { S.xp += n; save(); const c = document.querySelector("[data-xp]"); if (c) c.textContent = S.xp; }

  // ---------------------------------------------------------------- envoi au serveur (suivi d'Ethan)
  let queue = lsGet(QKEY) || [];
  let flushTimer = null;
  function track(ev) {
    ev.t = Date.now();
    queue.push(ev);
    if (queue.length > 800) queue = queue.slice(-800);
    lsSet(QKEY, queue);
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 1200);
  }
  async function flush() {
    if (!queue.length) return;
    const batch = queue.slice(0, 100);
    try {
      const r = await fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device: S.device, events: batch }), keepalive: true });
      if (r.ok) { queue = queue.slice(batch.length); lsSet(QKEY, queue); if (queue.length) flushTimer = setTimeout(flush, 400); }
    } catch { /* hors ligne : on réessaiera plus tard */ }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("online", flush);

  // ---------------------------------------------------------------- les 14 séances des vacances (une nouvelle par jour)
  const SEANCES = [
    { id: "j1", court: "10ⁿ", titre: "Les puissances de 10", desc: "Passer de $10^n$ à l'écriture décimale et inversement, avec les exposants négatifs.", chs: { p10: 9 }, gen: { p10: 3 } },
    { id: "j2", court: "Règles", titre: "Les trois règles de calcul", desc: "Produit, quotient, puissance de puissance : additionner, soustraire, multiplier.", chs: { regles: 8 }, gen: { p10: 2, regles: 2 } },
    { id: "j3", court: "Règles 2", titre: "Les règles avec des exposants négatifs", desc: "Les mêmes règles, mais avec des signes moins partout. Les parenthèses vont te sauver.", chs: { regles: 6 }, gen: { regles: 6 } },
    { id: "j4", court: "Préfixes", titre: "Les préfixes, de exa à atto", desc: "kilo, méga, giga, milli, micro, nano… et les conversions.", chs: { prefixes: 9 }, gen: { prefixes: 2, regles: 2 } },
    { id: "j5", court: "Écrire", titre: "Écrire en notation scientifique", desc: "Un seul chiffre avant la virgule, le bon exposant, et comparer deux nombres.", chs: { sci: 9 }, gen: { sci: 2, prefixes: 1 } },
    { id: "j6", court: "Calculer", titre: "Calculer en notation scientifique", desc: "Regrouper les nombres et les puissances de 10, puis réajuster.", chs: { scicalc: 8 }, gen: { scicalc: 3, sci: 1 } },
    { id: "j7", court: "/20", exam: true, titre: "Contrôle blanc n°1", desc: "Tout ce que tu as vu cette semaine, comme un vrai contrôle. Tu obtiens une note sur 20.", chs: { p10: 2, regles: 3, prefixes: 2, sci: 3, scicalc: 2 }, gen: { p10: 1, regles: 2, prefixes: 1, sci: 2, scicalc: 2 } },
    { id: "j8", court: "Relatifs", titre: "Puissances d'un nombre relatif", desc: "$a^n$, $a^0$, $a^1$, $a^{-n}$ et le signe d'une puissance.", chs: { rel: 9 }, gen: { rel: 2, scicalc: 1 } },
    { id: "j9", court: "Signes", titre: "Signes, parenthèses et priorités", desc: "$(-3)^2$ ou $-3^2$ ? Pair ou impair ? Les pièges classiques du contrôle.", chs: { rel: 6 }, gen: { rel: 6 } },
    { id: "j10", court: "Racines", titre: "Les racines carrées", desc: "Radical, radicande, carrés parfaits et $\\left(\\sqrt a\\right)^2=a$.", chs: { racine: 9 }, gen: { racine: 2, rel: 1 } },
    { id: "j11", court: "Racines 2", titre: "Encadrer une racine", desc: "Encadrer entre deux entiers, racines de décimaux, et le piège $\\sqrt{a+b}$.", chs: { racine: 6 }, gen: { racine: 6 } },
    { id: "j12", court: "Problèmes", titre: "Problèmes de la vraie vie", desc: "La lumière du Soleil, les octets d'une clé USB, les globules rouges…", chs: { pb: 8 }, gen: { pb: 4 } },
    { id: "j13", court: "Mélange", titre: "Le grand mélange", desc: "Tout le chapitre, tiré au hasard, pour vérifier que rien n'a été oublié.", chs: {}, gen: { p10: 1, regles: 2, prefixes: 2, sci: 2, scicalc: 2, rel: 2, racine: 2, pb: 1 } },
    { id: "j14", court: "20/20", exam: true, titre: "Contrôle blanc final", desc: "Tout le chapitre, comme le jour J. Objectif : 20/20.", chs: { p10: 2, regles: 2, prefixes: 2, sci: 2, scicalc: 2, pb: 2, rel: 3, racine: 3 }, gen: { regles: 1, racine: 1 } },
  ];
  const nbQ = (m) => [...Object.values(m.chs), ...Object.values(m.gen || {})].reduce((a, b) => a + b, 0);
  function seanceState() {
    const next = SEANCES.find((m) => !S.missions[m.id]) || null;
    const today = dayStr();
    const doneToday = SEANCES.filter((m) => S.missions[m.id]?.day === today);
    return { next, doneToday, today };
  }
  const noteSur20 = (score, total) => Math.round((40 * score) / total) / 2;

  function chapterStats(ch) {
    const qs = D.questions.filter((q) => q.ch === ch);
    const tried = qs.filter((q) => S.ans[q.id]);
    const mastered = qs.filter((q) => S.ans[q.id]?.last === true).length;
    const nb = tried.reduce((a, q) => a + S.ans[q.id].n, 0);
    const ok = tried.reduce((a, q) => a + S.ans[q.id].ok, 0);
    const missed = qs.filter((q) => S.missed[q.id]).length;
    return { total: qs.length, mastered, pct: Math.round((100 * mastered) / qs.length), rate: nb ? Math.round((100 * ok) / nb) : null, missed };
  }
  function pickFromChapter(ch, n) {
    const qs = D.questions.filter((q) => q.ch === ch);
    const notYet = shuffle(qs.filter((q) => S.ans[q.id]?.last !== true));
    const done = shuffle(qs.filter((q) => S.ans[q.id]?.last === true));
    return [...notYet, ...done].slice(0, n).sort((a, b) => a.lvl - b.lvl);
  }
  function missionQuestions(m) {
    const bank = Object.entries(m.chs).flatMap(([ch, n]) => pickFromChapter(ch, n));
    const gen = [];
    const seen = new Set(bank.map((q) => q.q.replace(/\s|\\dfrac|\\frac/g, "")));
    for (const [ch, n] of Object.entries(m.gen || {})) {
      for (let k = 0, tries = 0; k < n && tries < 50; tries++) { const g = window.genFor(ch); const key = g && g.q.replace(/\s|\\dfrac|\\frac/g, ""); if (g && !seen.has(key)) { seen.add(key); gen.push(g); k++; } }
    }
    const all = [...bank, ...gen];
    return m.exam ? shuffle(all).sort((a, b) => a.lvl - b.lvl) : all.sort((a, b) => a.lvl - b.lvl);
  }
  const missedIds = () => Object.keys(S.missed).filter((id) => QB[id]);

  const plot = (fig) => (fig && fig.svg ? `<div class="figure">${fig.svg}</div>` : "");

  // ---------------------------------------------------------------- squelette commun
  function chrome(active, inner) {
    const nMiss = missedIds().length;
    return `<div class="shell">
      <header class="topbar">
        <a class="brand" href="#/"><span class="brand-mark">20</span>Objectif 20/20</a>
        <div class="chips">
          <span class="chip streak" title="Jours d'affilée">${I.flame}${streak()}</span>
          <span class="chip xp" title="Points d'expérience">${I.bolt}<span data-xp>${S.xp}</span></span>
        </div>
      </header>
      <nav class="tabs" aria-label="Navigation">
        <a href="#/" ${active === "home" ? 'aria-current="page"' : ""}>${I.home}Accueil</a>
        <a href="#/jeux" ${active === "jeux" ? 'aria-current="page"' : ""}>${I.games}Jeux</a>
        <a href="#/carnet" ${active === "carnet" ? 'aria-current="page"' : ""}>${I.book}Carnet${nMiss ? `<span class="badge">${nMiss}</span>` : ""}</a>
      </nav>
      ${inner}
    </div>`;
  }
  function render(html) { app.innerHTML = html; math(); window.scrollTo(0, 0); }

  // ---------------------------------------------------------------- accueil
  function viewHome() {
    const { next, doneToday } = seanceState();
    const allDone = !next;
    const num = next ? SEANCES.indexOf(next) + 1 : SEANCES.length;
    const stations = SEANCES.map((x, k) => {
      const d = S.missions[x.id];
      const cls = (d ? "done" : "") + (next && x.id === next.id ? " now" : "") + (x.exam ? " compo" : "");
      return `<li class="${cls}"><span class="dot">${d ? I.check : ""}</span><b>${x.exam ? (k === SEANCES.length - 1 ? "Final" : "Bilan") : "J" + (k + 1)}</b><span>${x.court}</span></li>`;
    }).join("");
    const lastToday = doneToday[doneToday.length - 1];
    const resToday = lastToday ? S.missions[lastToday.id] : null;
    let hero;
    if (allDone) {
      const fin = S.missions.j14;
      hero = `<div class="day">Programme des vacances terminé</div>
        <h1 id="mission-title">Prête pour le 20/20</h1>
        <p>Les 14 séances sont faites${fin ? ` et tu as eu <b>${fin.best ?? fin.note}/20</b> au contrôle blanc final` : ""}. Continue un quart d'heure par jour avec l'entraînement libre et tes erreurs à rejouer.</p>
        <div class="row"><a class="btn light" href="#/quiz/libre">${I.play}Entraînement libre</a><a class="btn ghost-light" href="#/quiz/mission/j14">Refaire le contrôle final</a></div>`;
    } else if (doneToday.length) {
      hero = `<div class="day">Jour ${SEANCES.indexOf(lastToday) + 1} · fait ${I.check.replace("<svg", '<svg width="16" height="16"')}</div>
        <h1 id="mission-title">Bravo, à demain !</h1>
        <p>${lastToday.exam ? `Ta note : <b>${resToday.note}/20</b>.` : `Score : <b>${resToday.score}/${resToday.total}</b>.`} Demain : <b>${esc(next.titre)}</b>. Si tu as encore un peu de temps, rejoue tes erreurs ou fais un jeu.</p>
        <div class="row">
          ${missedIds().length ? `<a class="btn light" href="#/quiz/rejeu">${I.play}Rejouer mes erreurs</a>` : `<a class="btn light" href="#/quiz/libre">${I.play}Entraînement libre</a>`}
          <a class="btn ghost-light" href="#/quiz/mission/${next.id}">Prendre de l'avance</a>
        </div>`;
    } else {
      hero = `<div class="day">Jour ${num} sur ${SEANCES.length}${next.exam ? " · contrôle blanc" : ""}</div>
        <h1 id="mission-title">${esc(next.titre)}</h1>
        <p>${next.desc} ${nbQ(next)} questions, ${next.exam ? "une vingtaine de minutes" : "un quart d'heure"}.</p>
        <div class="row"><a class="btn light" href="#/quiz/mission/${next.id}">${I.play}${next.exam ? "Commencer le contrôle" : "Lancer la séance du jour"}</a></div>`;
    }
    const mins = minutesToday(), pct = Math.min(100, Math.round((100 * mins) / DAILY_MIN));
    const row = (c) => {
      const s = chapterStats(c.id);
      return `<a class="chap-row" href="#/ch/${c.id}">
        <div><h3>${esc(c.titre)}</h3><div class="formula">${c.formule}</div></div>
        <div class="ring" style="--p:${s.pct}" title="${s.mastered} questions réussies sur ${s.total}"><span>${s.pct}%</span></div>
      </a>`;
    };
    const nMiss = missedIds().length;
    const notes = SEANCES.filter((x) => x.exam && S.missions[x.id]).map((x) => `<span class="note-chip">${x.id === "j14" ? "Final" : "Bilan"} : <b>${S.missions[x.id].best ?? S.missions[x.id].note}/20</b></span>`).join("");
    render(chrome("home", `
      <section class="mission" aria-labelledby="mission-title">
        ${hero}
        <nav class="track" aria-label="Les 14 séances" style="--n:7">
          <ol>${stations}</ol>
        </nav>
      </section>

      <div class="goal">
        <div class="bar"><strong>${mins >= DAILY_MIN ? "Objectif du jour atteint" : "Aujourd'hui"} : ${mins}${mins >= DAILY_MIN ? "" : ` / ${DAILY_MIN}`} min</strong>
          <div class="meter" role="progressbar" aria-valuenow="${Math.min(mins, DAILY_MIN)}" aria-valuemax="${DAILY_MIN}"><i style="width:${pct}%"></i></div>
        </div>
        <span class="muted">${mins >= DAILY_MIN ? "Bravo !" : `encore ${DAILY_MIN - mins} min`}</span>
      </div>
      ${notes ? `<div class="goal"><div class="bar"><strong>Mes contrôles blancs</strong><div class="notes">${notes}</div></div></div>` : ""}

      ${nMiss ? `<div class="goal"><div class="bar"><strong>${nMiss} question${nMiss > 1 ? "s" : ""} à rejouer</strong><div class="muted" style="font-size:.9rem">Celles que tu as ratées, jusqu'à ce qu'elles passent.</div></div><a class="btn ink small" href="#/quiz/rejeu">Rejouer</a></div>` : ""}

      <section class="section">
        <div class="section-head"><h2>Tous les chapitres</h2><p>Le cours, un quiz et de l'entraînement sans fin</p></div>
        <div class="chap-list">${D.chapters.map(row).join("")}</div>
      </section>
      <section class="section">
        <div class="section-head"><h2>Pour souffler un peu</h2></div>
        ${gamesGrid()}
      </section>
    `));
  }

  function gamesGrid() {
    return `<div class="games">
      <a class="game chrono" href="#/jeu/chrono">${I.timer}<h3>60 secondes</h3><p>Un maximum de bonnes réponses avant la fin du chrono.</p><span class="best">${S.best.chrono ? `Record : ${S.best.chrono}` : "Pas encore de record"}</span></a>
      <a class="game vf" href="#/jeu/vf">${I.split}<h3>Vrai ou faux</h3><p>Dix affirmations, dont pas mal de pièges classiques.</p><span class="best">${S.best.vf != null ? `Meilleur score : ${S.best.vf}/10` : "Jamais joué"}</span></a>
      <a class="game trouve" href="#/jeu/trouve">${I.search}<h3>Trouve l'erreur</h3><p>Une correction contient une faute. Tape sur la bonne ligne.</p><span class="best">${S.best.trouve != null ? `Meilleur score : ${S.best.trouve}/5` : "Jamais joué"}</span></a>
    </div>`;
  }
  function viewGames() {
    render(chrome("jeux", `<div class="section-head"><h2>Jeux</h2><p>Chaque bonne réponse rapporte des XP</p></div>${gamesGrid()}`));
  }

  // ---------------------------------------------------------------- chapitre
  function viewChapter(id) {
    const c = CH[id]; if (!c) return go("#/");
    const s = chapterStats(id);
    const en = c.lang === "en";
    render(chrome("home", `
      <a class="back" href="#/">${I.back}Accueil</a>
      <div class="chap-hero">
        <span class="lang">Puissances &amp; racines carrées</span>
        <h1>${esc(c.titre)}</h1>
        <div class="formula">${c.formule}</div>
      </div>
      <div class="actions">
        <a class="btn primary" href="#/quiz/chap/${id}">${I.play}Quiz du chapitre</a>
        ${window.GEN[id] ? `<a class="btn ghost" href="#/quiz/inf/${id}">Entraînement sans fin</a>` : ""}
      </div>
      <div class="stats">
        <div class="stat"><b>${s.mastered}/${s.total}</b><span>questions réussies</span></div>
        <div class="stat"><b>${s.rate == null ? "–" : s.rate + "%"}</b><span>de bonnes réponses</span></div>
        <div class="stat"><b>${s.missed}</b><span>à rejouer</span></div>
      </div>
      <section class="section">
        <div class="section-head"><h2>${en ? "Key facts" : "L'essentiel"}</h2><p>${en ? "Read this before the quiz" : "À relire avant le quiz"}</p></div>
        <ul class="essentiel">${c.essentiel.map((e) => `<li>${e}</li>`).join("")}</ul>
      </section>
    `));
  }

  // ---------------------------------------------------------------- moteur de quiz
  const FEEL = [["lu", "J'ai mal lu"], ["calcul", "Erreur de calcul"], ["regle", "J'avais oublié la règle"], ["pascompris", "Je ne comprends pas encore"]];

  function runQuiz(opts) {
    // opts: { mode, label, ch?, missionId?, items?: [], gen?: () => question, total }
    const start = Date.now();
    const results = [];
    let i = 0, xp = 0, current = null, onKey = null;

    function nextItem() {
      if (opts.items) return opts.items[i] || null;
      return opts.gen();
    }
    function segs() {
      if (!opts.items) return `<div class="segments" aria-hidden="true">${results.slice(-12).map((r) => `<i class="${r.ok ? "ok" : "ko"}"></i>`).join("")}<i class="cur"></i></div>`;
      return `<div class="segments" aria-hidden="true">${opts.items.map((_, k) => `<i class="${k < results.length ? (results[k].ok ? "ok" : "ko") : k === i ? "cur" : ""}"></i>`).join("")}</div>`;
    }
    function show() {
      current = nextItem();
      if (!current) return finish();
      tick(true);
      const q = current;
      const en = isEN(q.ch);
      const choices = shuffle([{ t: q.good, ok: true }, ...q.bad.map(([t, err]) => ({ t, ok: false, err }))]);
      const count = opts.items ? `${i + 1}/${opts.items.length}` : `${results.filter((r) => r.ok).length} ✓`;
      app.innerHTML = `<div class="shell">
        <div class="quiz-top">
          <button class="close" data-quit aria-label="Quitter">${I.x}</button>
          ${segs()}
          <span class="count">${count}</span>
        </div>
        <div class="qmeta"><span>${esc(CH[q.ch].titre)}</span><span class="stars" aria-label="difficulté ${q.lvl} sur 3">${starStr(q.lvl)}</span></div>
        <h1 class="question">${q.q}</h1>
        ${q.fig ? plot(q.fig) : ""}
        <div class="choices" role="group" aria-label="${en ? "Answers" : "Réponses"}">
          ${choices.map((c, k) => `<button class="choice" data-k="${k}"><span class="key">${"ABCD"[k]}</span><span>${c.t}</span></button>`).join("")}
        </div>
        ${!opts.items ? `<div class="actions"><button class="btn ghost small" data-stop>Terminer la série</button></div>` : ""}
        <div class="quiz-spacer"></div>
      </div>`;
      math();
      window.scrollTo(0, 0);
      app.querySelector("[data-quit]").onclick = () => { cleanup(); go("#/"); };
      app.querySelector("[data-stop]")?.addEventListener("click", finish);
      const btns = [...app.querySelectorAll(".choice")];
      btns.forEach((b) => (b.onclick = () => answer(choices[+b.dataset.k], btns, choices)));
      setKeys((e) => {
        const k = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
        if (k >= 0 && btns[k] && !btns[k].disabled) btns[k].click();
      });
    }

    function answer(choice, btns, choices) {
      btns.forEach((b, k) => {
        b.disabled = true;
        if (choices[k].ok) b.classList.add("good");
        else if (choices[k] === choice) b.classList.add("bad");
        else b.classList.add("dim");
      });
      const q = current;
      const ok = choice.ok;
      tick();
      results.push({ q, ok, chosen: choice.t, err: choice.err });
      if (!q.id.startsWith("gen:")) {
        const a = S.ans[q.id] || { n: 0, ok: 0 };
        a.n++; if (ok) a.ok++; a.last = ok; a.t = Date.now();
        S.ans[q.id] = a;
        if (ok) delete S.missed[q.id]; else S.missed[q.id] = true;
      }
      if (ok) { xp += 10; addXP(10); }
      markDay(); save();
      track({ kind: "answer", dt: takeDt(), mode: opts.mode, ch: q.ch, qid: q.id, q: q.q, ok, err: choice.err || null, chosen: choice.t, good: q.good, mission: opts.missionId || null });
      ok ? sheetOk(q) : sheetKo(q, choice);
    }

    function sheetOk(q) {
      const en = isEN(q.ch);
      const el = document.createElement("div");
      el.className = "sheet ok";
      el.setAttribute("role", "status");
      el.innerHTML = `<div class="sheet-inner">
        <h3>${I.check.replace("<svg", '<svg width="22" height="22"')} ${pick(en ? ["Nice!", "Spot on!", "Exactly."] : ["Bien joué !", "Exactement.", "C'est ça !"])} <span class="muted" style="font-size:.95rem;font-weight:600">+10 XP</span></h3>
        <p class="expl">${q.e}</p>
        <div class="next"><span class="hint">Entrée pour continuer</span><button class="btn primary" data-next>${en ? "Next" : "Continuer"}</button></div>
      </div>`;
      document.body.appendChild(el); math(el);
      const nb = el.querySelector("[data-next]"); nb.focus();
      const goNext = () => { tick(); el.remove(); i++; show(); };
      nb.onclick = goNext;
      setKeys((e) => { if (e.key === "Enter") { e.preventDefault(); goNext(); } });
    }

    function sheetKo(q, choice) {
      const en = isEN(q.ch);
      const E = D.errors[choice.err] || { titre: "", diag: "", methode: "" };
      const el = document.createElement("div");
      el.className = "sheet ko";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Correction");
      el.innerHTML = `<div class="sheet-inner">
        <h3>${en ? "Not quite" : "Pas tout à fait"}</h3>
        <p class="expl">${en ? "Answer" : "Bonne réponse"} : <b>${q.good}</b>. ${q.e}</p>
        <div class="diag">
          <div class="label">${en ? "What went wrong" : "Ce qui s'est passé"} · ${E.titre}</div>
          <p>${E.diag}</p>
          <p class="method">${E.methode}</p>
        </div>
        <div class="journal">
          <div class="label">Note ton erreur pour Ethan : pourquoi tu t'es trompée ?</div>
          <div class="feel">${FEEL.map(([k, l]) => `<button type="button" data-feel="${k}" aria-pressed="false">${l}</button>`).join("")}</div>
          <textarea placeholder="En une phrase, avec tes mots (facultatif)" aria-label="Ta note"></textarea>
        </div>
        <div class="next"><span class="hint">Choisis une raison pour continuer</span><button class="btn primary" data-next disabled>Noter et continuer</button></div>
      </div>`;
      document.body.appendChild(el); math(el);
      let feel = null;
      const nb = el.querySelector("[data-next]");
      el.querySelectorAll("[data-feel]").forEach((b) => (b.onclick = () => {
        feel = b.dataset.feel;
        el.querySelectorAll("[data-feel]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        nb.disabled = false;
      }));
      el.querySelector("[data-feel]").focus();
      const goNext = () => {
        if (!feel) return;
        const note = el.querySelector("textarea").value.trim().slice(0, 500);
        const entry = { t: Date.now(), qid: q.id, ch: q.ch, q: q.q, chosen: choice.t, good: q.good, err: choice.err, feel, note };
        S.journal.push(entry); if (S.journal.length > 400) S.journal = S.journal.slice(-400);
        addXP(2); xp += 2; tick(); save();
        track({ kind: "journal", ...entry, mode: opts.mode });
        el.remove(); i++; show();
      };
      nb.onclick = goNext;
      setKeys((e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && feel) { e.preventDefault(); goNext(); } });
    }

    function finish() {
      cleanup();
      document.querySelectorAll(".sheet").forEach((s) => s.remove());
      const score = results.filter((r) => r.ok).length, total = results.length;
      const exam = Boolean(opts.exam);
      const note = exam && total ? noteSur20(score, total) : null;
      if (opts.missionId && total && (!opts.items || total === opts.items.length)) {
        const prev = S.missions[opts.missionId];
        S.missions[opts.missionId] = { done: true, score, total, note, best: exam ? Math.max(note, prev?.best ?? prev?.note ?? 0) : null, t: Date.now(), day: prev?.day || dayStr() };
        save();
      }
      if (total) track({ kind: "session", mode: opts.mode, ch: opts.ch || null, mission: opts.missionId || null, score, total, note, dur: Math.round((Date.now() - start) / 1000) });
      flush();
      const wrong = results.filter((r) => !r.ok);
      const ratio = total ? score / total : 0;
      const msg = !total ? "Série terminée" : exam ? (note === 20 ? "20/20 : objectif atteint !" : note >= 16 ? "Très beau contrôle" : note >= 12 ? "Pas mal, on vise plus haut" : "On rejoue les erreurs et on recommence") : ratio === 1 ? "Sans faute, bravo !" : ratio >= 0.75 ? "Très bonne série" : ratio >= 0.5 ? "Pas mal, on continue" : "Ça va venir, on rejoue les erreurs";
      render(`<div class="shell">
        <div class="result">
          <div class="big">${exam ? note : score}<small>/${exam ? 20 : total}</small></div>
          ${exam ? `<p class="muted" style="margin:6px 0 0">${score} bonne${score > 1 ? "s" : ""} réponse${score > 1 ? "s" : ""} sur ${total}</p>` : ""}
          <h1>${msg}</h1>
          <p class="muted">${esc(opts.label)}</p>
          <span class="xpgain">${I.bolt.replace("<svg", '<svg width="16" height="16" style="color:var(--sun)"')} +${xp} XP</span>
        </div>
        <div class="actions" style="justify-content:center">
          ${missedIds().length ? `<a class="btn ink" href="#/quiz/rejeu">Rejouer mes erreurs</a>` : ""}
          <a class="btn ghost" href="#/">Retour à l'accueil</a>
        </div>
        ${wrong.length ? `<div class="recap">${wrong.map((r) => `<div class="recap-item"><div class="q">${r.q.q}</div><div class="a">Tu as répondu ${r.chosen} · bonne réponse <b>${r.q.good}</b></div></div>`).join("")}</div>` : ""}
      </div>`);
    }

    function setKeys(fn) { if (onKey) document.removeEventListener("keydown", onKey); onKey = fn; document.addEventListener("keydown", onKey); }
    function cleanup() { if (onKey) document.removeEventListener("keydown", onKey); onKey = null; document.querySelectorAll(".sheet").forEach((s) => s.remove()); }
    activeCleanup = cleanup;
    show();
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------------------------------------------------------------- jeu : 60 secondes
  function gameChrono() {
    let score = 0, timeLeft = 60, timer = null, q = null, locked = false;
    const wrong = [];
    const start = Date.now();
    function frame() {
      q = window.genAny();
      const choices = shuffle([{ t: q.good, ok: true }, ...q.bad.map(([t, err]) => ({ t, ok: false, err }))]);
      app.innerHTML = `<div class="shell">
        <div class="quiz-top">
          <button class="close" data-quit aria-label="Quitter">${I.x}</button>
          <div style="flex:1"><div class="meter"><i style="width:${(100 * timeLeft) / 60}%;background:var(--iris)" data-bar></i></div></div>
          <span class="timer ${timeLeft <= 10 ? "low" : ""}" data-time>${timeLeft}</span>
        </div>
        <div class="qmeta"><span>${esc(CH[q.ch].titre)}</span><span>Score : <b>${score}</b></span></div>
        <h1 class="question">${q.q}</h1>
        <div class="choices">${choices.map((c, k) => `<button class="choice" data-k="${k}"><span class="key">${"ABCD"[k]}</span><span>${c.t}</span></button>`).join("")}</div>
      </div>`;
      math();
      app.querySelector("[data-quit]").onclick = () => { stop(); go("#/jeux"); };
      const btns = [...app.querySelectorAll(".choice")];
      locked = false;
      btns.forEach((b) => (b.onclick = () => {
        if (locked) return; locked = true;
        const c = choices[+b.dataset.k];
        btns.forEach((x, k) => { x.disabled = true; if (choices[k].ok) x.classList.add("good"); else if (x === b) x.classList.add("bad"); });
        tick();
        if (c.ok) { score++; addXP(3); } else wrong.push({ q, chosen: c.t, err: c.err });
        track({ kind: "answer", dt: takeDt(), mode: "chrono", ch: q.ch, qid: q.id, q: q.q, ok: c.ok, err: c.err || null, chosen: c.t, good: q.good });
        setTimeout(() => { if (timeLeft > 0) frame(); }, c.ok ? 350 : 1100);
      }));
      keys = (e) => { const k = "1234".indexOf(e.key); if (k >= 0 && btns[k]) btns[k].click(); };
    }
    let keys = null;
    const onKey = (e) => keys && keys(e);
    document.addEventListener("keydown", onKey);
    function stop() { clearInterval(timer); document.removeEventListener("keydown", onKey); }
    activeCleanup = stop;
    timer = setInterval(() => {
      timeLeft--;
      const t = app.querySelector("[data-time]"), b = app.querySelector("[data-bar]");
      if (t) { t.textContent = timeLeft; t.classList.toggle("low", timeLeft <= 10); }
      if (b) b.style.width = `${(100 * timeLeft) / 60}%`;
      if (timeLeft <= 0) end();
    }, 1000);
    function end() {
      stop();
      const record = score > (S.best.chrono || 0);
      if (record) { S.best.chrono = score; save(); }
      markDay();
      track({ kind: "session", mode: "chrono", score, total: score + wrong.length, dur: Math.round((Date.now() - start) / 1000) });
      flush();
      render(`<div class="shell">
        <div class="result"><div class="big">${score}</div><h1>${record ? "Nouveau record !" : "bonnes réponses en 60 secondes"}</h1>
        <p class="muted">${record ? "bonnes réponses en 60 secondes" : `Ton record : ${S.best.chrono}`}</p>
        <span class="xpgain">${I.bolt.replace("<svg", '<svg width="16" height="16" style="color:var(--sun)"')} +${score * 3} XP</span></div>
        <div class="actions" style="justify-content:center"><a class="btn primary" href="#/jeu/chrono" data-again>Rejouer</a><a class="btn ghost" href="#/jeux">Autres jeux</a></div>
        ${wrong.length ? `<div class="recap">${wrong.map((w) => `<div class="recap-item"><div class="q">${w.q.q}</div><div class="a">Tu as répondu ${w.chosen} · bonne réponse <b>${w.q.good}</b>${w.err ? ` · ${D.errors[w.err].titre}` : ""}</div></div>`).join("")}</div>` : ""}
      </div>`);
      app.querySelector("[data-again]").onclick = (e) => { e.preventDefault(); gameChrono(); };
    }
    tick(true);
    frame();
  }

  // ---------------------------------------------------------------- jeu : vrai ou faux
  function gameVF() {
    const items = shuffle(D.vf).slice(0, 10);
    let i = 0, score = 0;
    tick(true);
    const start = Date.now();
    function frame() {
      if (i >= items.length) return end();
      const it = items[i];
      app.innerHTML = `<div class="shell">
        <div class="quiz-top"><button class="close" data-quit aria-label="Quitter">${I.x}</button>
          <div class="segments">${items.map((_, k) => `<i class="${k < i ? "ok" : k === i ? "cur" : ""}"></i>`).join("")}</div><span class="count">${i + 1}/10</span></div>
        <div class="vf-card">${it.s}</div>
        <div class="vf-buttons" data-btns><button class="faux" data-v="0">Faux</button><button class="vrai" data-v="1">Vrai</button></div>
        <div data-fb></div>
      </div>`;
      math();
      app.querySelector("[data-quit]").onclick = () => go("#/jeux");
      app.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
        tick();
        const said = b.dataset.v === "1";
        const ok = said === it.v;
        if (ok) { score++; addXP(5); }
        track({ kind: "answer", dt: takeDt(), mode: "vf", ch: null, qid: "vf:" + D.vf.indexOf(it), q: it.s, ok, err: ok ? null : it.err, chosen: said ? "Vrai" : "Faux", good: it.v ? "Vrai" : "Faux" });
        app.querySelector("[data-btns]").remove();
        const fb = app.querySelector("[data-fb]");
        fb.innerHTML = `<div class="diag" style="margin-top:16px;border-left:4px solid ${ok ? "var(--mint)" : "var(--coral)"}">
          <div class="label" style="color:${ok ? "var(--mint)" : "var(--coral)"}">${ok ? "Oui !" : "Raté"} · c'est ${it.v ? "vrai" : "faux"}</div>
          <p>${it.e}</p>${ok ? "" : `<p class="method">${D.errors[it.err].methode}</p>`}</div>
          <div class="actions" style="justify-content:flex-end"><button class="btn primary" data-next>Suivant</button></div>`;
        math(fb);
        const n = fb.querySelector("[data-next]"); n.focus(); n.onclick = () => { tick(); i++; frame(); };
      }));
    }
    function end() {
      if (score > (S.best.vf ?? -1)) S.best.vf = score;
      markDay(); save();
      track({ kind: "session", mode: "vf", score, total: items.length, dur: Math.round((Date.now() - start) / 1000) });
      flush();
      render(`<div class="shell"><div class="result"><div class="big">${score}<small>/10</small></div><h1>${score >= 8 ? "Aucun piège ne te résiste" : "Les pièges, ça s'apprend"}</h1>
        <span class="xpgain">${I.bolt.replace("<svg", '<svg width="16" height="16" style="color:var(--sun)"')} +${score * 5} XP</span></div>
        <div class="actions" style="justify-content:center"><a class="btn primary" href="#/jeu/vf" data-again>Rejouer</a><a class="btn ghost" href="#/jeux">Autres jeux</a></div></div>`);
      app.querySelector("[data-again]").onclick = (e) => { e.preventDefault(); gameVF(); };
    }
    frame();
  }

  // ---------------------------------------------------------------- jeu : trouve l'erreur
  function gameTrouve() {
    const items = shuffle(D.trouve).slice(0, 5);
    let i = 0, score = 0;
    tick(true);
    const start = Date.now();
    function frame() {
      if (i >= items.length) return end();
      const it = items[i];
      app.innerHTML = `<div class="shell">
        <div class="quiz-top"><button class="close" data-quit aria-label="Quitter">${I.x}</button>
          <div class="segments">${items.map((_, k) => `<i class="${k < i ? "ok" : k === i ? "cur" : ""}"></i>`).join("")}</div><span class="count">${i + 1}/5</span></div>
        <div class="qmeta">Une ligne est fausse. Laquelle ?</div>
        <h1 class="question">${it.titre}</h1>
        <div class="steps">${it.lignes.map((l, k) => `<button class="step" data-k="${k}"><span class="n">${k + 1}</span><span>${l}</span></button>`).join("")}</div>
        <div data-fb></div>
      </div>`;
      math();
      app.querySelector("[data-quit]").onclick = () => go("#/jeux");
      const steps = [...app.querySelectorAll(".step")];
      steps.forEach((b) => (b.onclick = () => {
        tick();
        const k = +b.dataset.k, ok = k === it.faute;
        steps.forEach((s) => (s.disabled = true));
        steps[it.faute].classList.add(ok ? "good" : "bad");
        if (!ok) b.classList.add("bad");
        if (ok) { score++; addXP(8); }
        track({ kind: "answer", dt: takeDt(), mode: "trouve", ch: null, qid: "trouve:" + D.trouve.indexOf(it), q: it.titre, ok, err: ok ? null : it.err, chosen: "ligne " + (k + 1), good: "ligne " + (it.faute + 1) });
        const E = D.errors[it.err];
        const fb = app.querySelector("[data-fb]");
        fb.innerHTML = `<div class="diag" style="margin-top:16px;border-left:4px solid ${ok ? "var(--mint)" : "var(--coral)"}">
          <div class="label" style="color:${ok ? "var(--mint)" : "var(--coral)"}">${ok ? "Bien vu !" : `C'était la ligne ${it.faute + 1}`} · ${E.titre}</div>
          <p>${it.corr}</p><p class="method">${E.methode}</p></div>
          <div class="actions" style="justify-content:flex-end"><button class="btn primary" data-next>Suivant</button></div>`;
        math(fb);
        const n = fb.querySelector("[data-next]"); n.focus(); n.onclick = () => { tick(); i++; frame(); };
      }));
    }
    function end() {
      if (score > (S.best.trouve ?? -1)) S.best.trouve = score;
      markDay(); save();
      track({ kind: "session", mode: "trouve", score, total: items.length, dur: Math.round((Date.now() - start) / 1000) });
      flush();
      render(`<div class="shell"><div class="result"><div class="big">${score}<small>/5</small></div><h1>${score >= 4 ? "Œil de lynx" : "L'œil s'entraîne aussi"}</h1>
        <span class="xpgain">${I.bolt.replace("<svg", '<svg width="16" height="16" style="color:var(--sun)"')} +${score * 8} XP</span></div>
        <div class="actions" style="justify-content:center"><a class="btn primary" href="#/jeu/trouve" data-again>Rejouer</a><a class="btn ghost" href="#/jeux">Autres jeux</a></div></div>`);
      app.querySelector("[data-again]").onclick = (e) => { e.preventDefault(); gameTrouve(); };
    }
    frame();
  }

  // ---------------------------------------------------------------- carnet d'erreurs
  function viewCarnet() {
    const nMiss = missedIds().length;
    const groups = {};
    for (const j of S.journal) (groups[j.err] ||= []).push(j);
    const sorted = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
    const feelLabel = Object.fromEntries(FEEL);
    render(chrome("carnet", `
      <div class="section-head"><h2>Mon carnet d'erreurs</h2><p>Ethan le lit avant le prochain cours</p></div>
      ${nMiss ? `<div class="goal" style="margin:0 0 18px"><div class="bar"><strong>${nMiss} question${nMiss > 1 ? "s" : ""} à rejouer</strong><div class="muted" style="font-size:.9rem">Une question sort de la liste dès que tu la réussis.</div></div><a class="btn ink small" href="#/quiz/rejeu">Rejouer</a></div>` : ""}
      ${sorted.length ? sorted.map(([code, list]) => {
        const E = D.errors[code] || { titre: code, diag: "", methode: "" };
        return `<div class="err-group">
          <h3><span class="et">${E.titre}</span><span class="cnt">${list.length} fois</span></h3>
          <p>${E.diag}</p>
          <p>${E.methode}</p>
          <details><summary>Voir mes notes</summary>${list.slice().reverse().map((j) => `<div class="note"><b>${feelLabel[j.feel] || ""}</b>${j.note ? ` · ${esc(j.note)}` : ""}<div class="muted">${j.q}</div></div>`).join("")}</details>
        </div>`;
      }).join("") : `<div class="empty"><h3>Rien pour l'instant</h3><p>Quand tu te trompes, tu notes ici pourquoi. Lance ta séance du jour pour commencer.</p><a class="btn primary" href="#/">Voir la séance</a></div>`}
    `));
  }

  // ---------------------------------------------------------------- routeur
  let activeCleanup = null;
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    document.querySelectorAll(".sheet").forEach((s) => s.remove());
    const [, a, b, c] = (location.hash || "#/").split("/");
    if (!a) return viewHome();
    if (a === "ch") return viewChapter(b);
    if (a === "jeux") return viewGames();
    if (a === "carnet") return viewCarnet();
    if (a === "jeu" && b === "chrono") return gameChrono();
    if (a === "jeu" && b === "vf") return gameVF();
    if (a === "jeu" && b === "trouve") return gameTrouve();
    if (a === "quiz") {
      if (b === "mission") {
        const m = SEANCES.find((x) => x.id === c); if (!m) return go("#/");
        const k = SEANCES.indexOf(m);
        if (k > 0 && !S.missions[SEANCES[k - 1].id]) return go("#/"); // dans l'ordre
        return runQuiz({ mode: m.exam ? "controle" : "seance", exam: m.exam, missionId: m.id, label: `Jour ${k + 1} · ${m.titre}`, items: missionQuestions(m) });
      }
      if (b === "libre") return runQuiz({ mode: "infini", label: "Entraînement libre", gen: () => window.genAny() });
      if (b === "chap" && CH[c]) return runQuiz({ mode: "quiz", ch: c, label: `Quiz · ${CH[c].titre}`, items: pickFromChapter(c, 10) });
      if (b === "inf" && CH[c] && window.GEN[c]) return runQuiz({ mode: "infini", ch: c, label: `Entraînement sans fin · ${CH[c].titre}`, gen: () => window.genFor(c) });
      if (b === "rejeu") {
        const ids = shuffle(missedIds()).slice(0, 12);
        if (!ids.length) return go("#/carnet");
        return runQuiz({ mode: "rejeu", label: "Rejeu de tes erreurs", items: ids.map((id) => QB[id]).sort((x, y) => x.lvl - y.lvl) });
      }
    }
    go("#/");
  }
  window.addEventListener("hashchange", route);
  route();
  flush();
})();
