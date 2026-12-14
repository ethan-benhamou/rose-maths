(function () {
  "use strict";
  const D = window.DATA;
  const CH = Object.fromEntries(D.chapters.map((c) => [c.id, c]));
  const app = document.getElementById("app");
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const math = (el = app) => window.renderMathInElement?.(el, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const fmt = (t) => new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const FEEL = { lu: "A mal lu", calcul: "Erreur de calcul", regle: "Avait oublié la règle", pascompris: "Ne comprend pas encore" };
  const MODE = { seance: "Séance", controle: "Contrôle blanc", mission: "Séance", quiz: "Quiz chapitre", infini: "Entraînement libre / sans fin", rejeu: "Rejeu d'erreurs", chrono: "60 secondes", vf: "Vrai ou faux", trouve: "Trouve l'erreur" };
  const MISSION = { j1: "J1 · Puissances de 10", j2: "J2 · Les trois règles", j3: "J3 · Règles avec exposants négatifs", j4: "J4 · Préfixes", j5: "J5 · Écrire en notation scientifique", j6: "J6 · Calculer en notation scientifique", j7: "J7 · Contrôle blanc n°1 (/20)", j8: "J8 · Puissances d'un relatif", j9: "J9 · Signes, parenthèses, priorités", j10: "J10 · Racines carrées", j11: "J11 · Encadrer une racine", j12: "J12 · Problèmes de la vraie vie", j13: "J13 · Le grand mélange", j14: "J14 · Contrôle blanc final (/20)" };
  const chName = (id) => CH[id]?.titre || "Jeux";

  function login(msg = "") {
    app.innerHTML = `<div class="shell wide">
      <h1 style="font-size:2.2rem">Suivi de Rose</h1>
      <p class="muted">Objectif 20/20 : ce qu'elle a fait pendant les vacances, où elle se trompe et ce qu'elle a noté.</p>
      <form class="login"><label>Code prof<input type="password" name="code" autocomplete="current-password" required></label>
      <button class="btn primary">Ouvrir le suivi</button></form>
      ${msg ? `<div class="alert">${esc(msg)}</div>` : ""}
    </div>`;
    app.querySelector("form").onsubmit = (e) => { e.preventDefault(); const c = new FormData(e.target).get("code"); set("rz_prof_code", c); load(); };
  }

  async function load() {
    const code = get("rz_prof_code");
    if (!code) return login();
    app.innerHTML = `<div class="shell wide"><p class="muted">Chargement…</p></div>`;
    let r;
    try { r = await fetch("/api/prof", { headers: { "x-prof-code": code } }); } catch { return login("Le serveur ne répond pas. Vérifie ta connexion."); }
    if (r.status === 401) { set("rz_prof_code", null); return login("Code incorrect."); }
    if (r.status === 503) return login("La base de données n'est pas encore branchée : suis l'étape 2 du README.");
    if (!r.ok) return login(`Erreur serveur (${r.status}).`);
    const { events } = await r.json();
    dashboard(events || []);
  }

  function dashboard(events) {
    events.sort((a, b) => a.t - b.t);
    const answers = events.filter((e) => e.kind === "answer");
    const journal = events.filter((e) => e.kind === "journal");
    const sessions = events.filter((e) => e.kind === "session");
    const ok = answers.filter((a) => a.ok).length;
    const dur = sessions.reduce((a, s) => a + (s.dur || 0), 0);
    const last = events.length ? events[events.length - 1].t : null;

    // par chapitre
    const byCh = {};
    for (const a of answers) { if (!a.ch) continue; const c = (byCh[a.ch] ||= { n: 0, ok: 0 }); c.n++; if (a.ok) c.ok++; }
    // erreurs
    const byErr = {};
    for (const a of answers) { if (a.ok || !a.err) continue; const e = (byErr[a.err] ||= { n: 0, chs: new Set() }); e.n++; if (a.ch) e.chs.add(a.ch); }
    const errSorted = Object.entries(byErr).sort((a, b) => b[1].n - a[1].n);
    const weak = Object.entries(byCh).filter(([, c]) => c.n >= 3).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 3);
    const notUnderstood = journal.filter((j) => j.feel === "pascompris");
    const missions = {};
    const firstDone = {};
    for (const s of sessions) if (s.mission) { missions[s.mission] = s; firstDone[s.mission] ||= s; }
    // régularité : minutes et réponses par jour
    const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const byDay = {};
    for (const s of sessions) { const d = (byDay[dayKey(s.t)] ||= { min: 0, n: 0, ok: 0, seances: [] }); if (s.mission) d.seances.push(s.mission); }
    for (const a of answers) { const d = (byDay[dayKey(a.t)] ||= { min: 0, n: 0, ok: 0, seances: [] }); d.n++; if (a.ok) d.ok++; d.min += (a.dt || 0) / 60; }
    const days = Object.keys(byDay).sort();

    const todo = [];
    if (weak.length) todo.push(`Chapitres les plus fragiles : ${weak.map(([id, c]) => `<b>${esc(chName(id))}</b> (${Math.round((100 * c.ok) / c.n)} %)`).join(", ")}.`);
    if (errSorted.length) todo.push(`Erreurs qui reviennent : ${errSorted.slice(0, 3).map(([k, v]) => `<b>${D.errors[k]?.titre || k}</b> (${v.n})`).join(", ")}.`);
    if (notUnderstood.length) todo.push(`Elle dit ne <b>pas comprendre</b> ${notUnderstood.length} question${notUnderstood.length > 1 ? "s" : ""} : à reprendre en priorité (voir le journal).`);
    const missing = Object.keys(MISSION).filter((m) => !missions[m]);
    if (missing.length && missing.length < Object.keys(MISSION).length) todo.push(`Séances pas encore faites : ${missing.length} sur 14 (prochaine : ${MISSION[missing[0]]}).`);
    const short = days.filter((d) => byDay[d].min < 10);
    if (days.length) todo.push(`Régularité : <b>${days.length}</b> jour${days.length > 1 ? "s" : ""} de travail${short.length ? `, dont ${short.length} de moins de 10 min` : ""}.`);
    for (const id of ["j7", "j14"]) if (missions[id]) todo.push(`${MISSION[id]} : <b>${missions[id].note ?? "–"}/20</b>.`);

    app.innerHTML = `<div class="shell wide">
      <div class="topbar"><span class="brand"><span class="brand-mark">20</span>Suivi de Rose</span>
        <div class="toolbar"><button class="btn ghost small" data-refresh>Actualiser</button><button class="btn ghost small" data-logout>Se déconnecter</button></div></div>
      <p class="muted" style="margin:0">${last ? `Dernière activité : ${fmt(last)}` : "Aucune activité pour l'instant."}</p>

      <div class="kpis">
        <div class="stat"><b>${answers.length}</b><span>réponses</span></div>
        <div class="stat"><b>${answers.length ? Math.round((100 * ok) / answers.length) + " %" : "–"}</b><span>de bonnes réponses</span></div>
        <div class="stat"><b>${Math.round(answers.reduce((a, x) => a + (x.dt || 0), 0) / 60)} min</b><span>de travail au total</span></div>
        <div class="stat"><b>${journal.length}</b><span>erreurs notées</span></div>
      </div>

      ${todo.length ? `<div class="todo"><h2>À reprendre au prochain cours</h2><ol>${todo.map((t) => `<li>${t}</li>`).join("")}</ol></div>` : ""}

      <section class="section"><div class="section-head"><h2>Les 14 séances</h2><p>Dernier passage ; la date est celle du premier passage</p></div>
        <table class="t"><thead><tr><th>Séance</th><th>Statut</th><th>Score</th><th>Faite le</th></tr></thead><tbody>
        ${Object.keys(MISSION).map((m) => { const s = missions[m]; return `<tr><td>${MISSION[m]}</td><td>${s ? "Faite" : "Pas encore"}</td><td class="num">${s ? (s.note != null ? `<b>${s.note}/20</b> (${s.score}/${s.total})` : `${s.score}/${s.total}`) : "–"}</td><td class="num">${s ? fmt(firstDone[m].t) : ""}</td></tr>`; }).join("")}
        </tbody></table></section>

      <section class="section"><div class="section-head"><h2>Régularité</h2><p>Objectif : 15 à 20 min par jour</p></div>
        ${days.length ? `<table class="t"><thead><tr><th>Jour</th><th>Temps</th><th>Réponses</th><th>Réussite</th><th>Séances faites</th></tr></thead><tbody>
        ${days.slice().reverse().map((d) => { const x = byDay[d]; const m = Math.round(x.min); return `<tr><td class="num">${new Date(d + "T12:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</td><td class="num"><span class="mini"><i style="width:${Math.min(100, (100 * m) / 20)}%;background:${m >= 15 ? "var(--mint)" : m >= 8 ? "var(--sun)" : "var(--coral)"}"></i></span>${m} min</td><td class="num">${x.n}</td><td class="num">${x.n ? Math.round((100 * x.ok) / x.n) + " %" : "–"}</td><td>${[...new Set(x.seances)].map((id) => MISSION[id]?.split(" · ")[0] || id).join(", ")}</td></tr>`; }).join("")}
        </tbody></table>` : `<p class="muted">Rien pour l'instant.</p>`}</section>

      <section class="section"><div class="section-head"><h2>Par chapitre</h2></div>
        <table class="t"><thead><tr><th>Chapitre</th><th>Réponses</th><th>Réussite</th></tr></thead><tbody>
        ${D.chapters.map((c) => { const s = byCh[c.id]; const p = s ? Math.round((100 * s.ok) / s.n) : null; return `<tr><td>${esc(c.titre)}</td><td class="num">${s ? s.n : 0}</td><td class="num">${p == null ? "–" : `<span class="mini"><i style="width:${p}%;background:${p >= 75 ? "var(--mint)" : p >= 50 ? "var(--sun)" : "var(--coral)"}"></i></span>${p} %`}</td></tr>`; }).join("")}
        </tbody></table></section>

      <section class="section"><div class="section-head"><h2>Erreurs les plus fréquentes</h2></div>
        ${errSorted.length ? `<table class="t"><thead><tr><th>Erreur</th><th>Fois</th><th>Chapitres</th></tr></thead><tbody>
        ${errSorted.slice(0, 15).map(([k, v]) => `<tr><td><b>${D.errors[k]?.titre || k}</b><div class="muted" style="font-size:.88rem">${D.errors[k]?.diag || ""}</div></td><td class="num">${v.n}</td><td>${[...v.chs].map(chName).map(esc).join(", ") || "Jeux"}</td></tr>`).join("")}
        </tbody></table>` : `<p class="muted">Aucune erreur enregistrée.</p>`}</section>

      <section class="section"><div class="section-head"><h2>Son journal d'erreurs</h2><p>${journal.length} entrée${journal.length > 1 ? "s" : ""}, la plus récente en haut</p></div>
        ${journal.slice().reverse().map((j) => `<div class="entry">
          <div class="top"><span>${esc(chName(j.ch))} · ${esc(MODE[j.mode] || j.mode || "")}</span><span>${fmt(j.t)}</span></div>
          <div class="q">${j.q}</div>
          <div>Elle a répondu ${j.chosen} · bonne réponse ${j.good}</div>
          <div style="margin-top:6px"><span class="tag">${D.errors[j.err]?.titre || j.err}</span><span class="tag feel">${FEEL[j.feel] || j.feel}</span></div>
          ${j.note ? `<blockquote>${esc(j.note)}</blockquote>` : ""}
        </div>`).join("") || `<p class="muted">Rien pour l'instant.</p>`}</section>

      <section class="section"><div class="section-head"><h2>Séances</h2></div>
        ${sessions.length ? `<table class="t"><thead><tr><th>Quand</th><th>Activité</th><th>Score</th><th>Durée</th></tr></thead><tbody>
        ${sessions.slice().reverse().map((s) => `<tr><td class="num">${fmt(s.t)}</td><td>${esc(s.mission ? MISSION[s.mission] : (MODE[s.mode] || s.mode) + (s.ch ? " · " + chName(s.ch) : ""))}</td><td class="num">${s.note != null ? `${s.note}/20` : `${s.score}/${s.total}`}</td><td class="num">${Math.max(1, Math.round((s.dur || 0) / 60))} min</td></tr>`).join("")}
        </tbody></table>` : `<p class="muted">Aucune séance terminée.</p>`}</section>
    </div>`;
    math();
    app.querySelector("[data-refresh]").onclick = load;
    app.querySelector("[data-logout]").onclick = () => { set("rz_prof_code", null); login(); };
  }

  load();
})();
