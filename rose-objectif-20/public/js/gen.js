// Générateurs de questions aléatoires (séances, entraînement sans fin et jeu « 60 secondes »).
// Chaque générateur renvoie une question au même format que la banque :
// { id, ch, lvl, q, good, bad: [[texte, codeErreur], ...], e }
// Les nombres décimaux sont calculés exactement : une valeur est { m, p } = m × 10^p (m entier).
(function () {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const nz = (a, b) => { let x; do { x = R(a, b); } while (x === 0); return x; };
  const par = (n) => (n < 0 ? `(${n})` : `${n}`);
  const M = (s) => "$" + s + "$";
  const P = (n) => `10^{${n}}`;

  // ---------- nombres décimaux exacts
  const V = (m, p) => { m = Math.round(m); if (m === 0) return { m: 0, p: 0 }; while (m % 10 === 0) { m /= 10; p++; } return { m, p }; };
  const mul = (x, y) => V(x.m * y.m, x.p + y.p);
  const expo = (x) => x.p + String(x.m).length - 1; // exposant en notation scientifique
  const mant = (x) => { const s = String(x.m); return s[0] + (s.length > 1 ? "{,}" + s.slice(1) : ""); };
  const val = (x) => x.m * Math.pow(10, x.p);
  const grpInt = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, "\\,");
  const grpDec = (s) => s.replace(/(\d{3})(?=\d)/g, "$1\\,");
  function dec(x) { // écriture décimale à la française (sans les $)
    const s = String(x.m), p = x.p;
    let ip, dp = "";
    if (p >= 0) ip = s + "0".repeat(p);
    else {
      const k = -p;
      if (s.length <= k) { ip = "0"; dp = "0".repeat(k - s.length) + s; }
      else { ip = s.slice(0, s.length - k); dp = s.slice(s.length - k); }
    }
    return grpInt(ip) + (dp ? "{,}" + grpDec(dp) : "");
  }
  const sci = (x) => `${mant(x)}\\times10^{${expo(x)}}`;
  const sciE = (x, n) => `${mant(x)}\\times10^{${n}}`; // même mantisse, autre exposant
  const nice = (x) => (Math.abs(expo(x)) <= 6 ? dec(x) : sci(x)); // écriture lisible d'un résultat
  const NS = ' <span class="muted">(notation scientifique)</span>';

  // Ne garde que des distracteurs distincts entre eux et de la bonne réponse
  function make(base, good, bads) {
    const seen = new Set([good]);
    const bad = [];
    for (const [t, e] of bads) {
      if (t && !seen.has(t)) { seen.add(t); bad.push([t, e]); }
    }
    return { ...base, good, bad: bad.slice(0, 3) };
  }

  // ---------- préfixes
  const PRE = [["exa", "E", 18], ["péta", "P", 15], ["téra", "T", 12], ["giga", "G", 9], ["méga", "M", 6], ["kilo", "k", 3], ["hecto", "h", 2], ["déca", "da", 1],
    ["déci", "d", -1], ["centi", "c", -2], ["milli", "m", -3], ["micro", "µ", -6], ["nano", "n", -9], ["pico", "p", -12], ["femto", "f", -15], ["atto", "a", -18]];
  const preBySym = Object.fromEntries(PRE.map((x) => [x[1], x]));
  const preByExp = Object.fromEntries(PRE.map((x) => [x[2], x]));
  const UNITS = [["k", "m", "mètre"], ["M", "o", "octet"], ["G", "o", "octet"], ["T", "o", "octet"], ["m", "s", "seconde"], ["µ", "s", "seconde"], ["n", "s", "seconde"],
    ["n", "m", "mètre"], ["µ", "m", "mètre"], ["m", "m", "mètre"], ["c", "m", "mètre"], ["m", "g", "gramme"], ["k", "g", "gramme"], ["G", "W", "watt"], ["M", "W", "watt"],
    ["k", "Hz", "hertz"], ["G", "Hz", "hertz"], ["c", "L", "litre"], ["m", "L", "litre"], ["d", "L", "litre"], ["h", "Pa", "pascal"]];
  const neighbours = (i) => [PRE[i - 1], PRE[i + 1]].filter(Boolean);

  const G = {
    // ---------------------------------------------------------- puissances de 10
    p10() {
      const t = pick(["dec", "dec", "pow", "pow", "word"]);
      if (t === "dec") {
        const n = pick([-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const code = n < 0 ? "p10_neg_rang" : "p10_zeros";
        const bads = [];
        if (n < 0) bads.push([M("-" + dec(V(1, -n))), "p10_neg_signe"]);
        if (n === 0) bads.push([M("0"), "p10_zero"]);
        if (n >= 2) bads.push([M(String(10 * n)), "p10_mult"]);
        bads.push([M(dec(V(1, n + 1))), code], [M(dec(V(1, n - 1))), code]);
        return make({ id: `gen:p10:d:${n}`, ch: "p10", lvl: n < 0 ? 2 : 1, q: `$10^{${n}}=$`,
          e: n > 0 ? `Un $1$ suivi de $${n}$ zéro${n > 1 ? "s" : ""}.` : n === 0 ? "$10^0=1$." : `$10^{${n}}=\\frac{1}{10^{${-n}}}$ : $${-n}$ chiffre${n < -1 ? "s" : ""} après la virgule.` },
          M(dec(V(1, n))), bads);
      }
      if (t === "pow") {
        const n = pick([-7, -6, -5, -4, -3, -2, -1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const code = n < 0 ? "p10_neg_rang" : "p10_zeros";
        return make({ id: `gen:p10:p:${n}`, ch: "p10", lvl: n < 0 ? 2 : 1, q: `$${dec(V(1, n))}=$`,
          e: n > 0 ? `On compte les zéros : il y en a $${n}$.` : `On compte les chiffres après la virgule : il y en a $${-n}$.` },
          M(P(n)), [[M(P(-n)), "p10_neg_signe"], [M(P(n + 1)), code], [M(P(n - 1)), code]]);
      }
      const W = [["mille", 3], ["un million", 6], ["un milliard", 9], ["cent", 2], ["un dixième", -1], ["un centième", -2], ["un millième", -3], ["un millionième", -6]];
      const [w, n] = pick(W);
      return make({ id: `gen:p10:w:${n}`, ch: "p10", lvl: 2, q: `${w[0].toUpperCase() + w.slice(1)} s'écrit :`, e: `${w[0].toUpperCase() + w.slice(1)} $=${dec(V(1, n))}=10^{${n}}$.` },
        M(P(n)), [[M(P(-n)), "p10_neg_signe"], [M(P(n > 0 ? n + 3 : n - 3)), "p10_mots"], [M(P(n + 1)), n < 0 ? "p10_neg_rang" : "p10_zeros"]]);
    },

    // ---------------------------------------------------------- règles de calcul
    regles() {
      const t = pick(["prod", "prod", "quot", "quot", "pp", "mix", "add"]);
      if (t === "prod") {
        const a = nz(-8, 9), b = nz(-8, 9);
        return make({ id: `gen:reg:p:${a}:${b}`, ch: "regles", lvl: a < 0 || b < 0 ? 2 : 1, q: `$10^{${a}}\\times10^{${b}}=$`, e: `Produit : on additionne. $10^{${a}+${par(b)}}=10^{${a + b}}$.` },
          M(P(a + b)), [[M(P(a * b)), "reg_prod"], [M(P(a - b)), b < 0 ? "reg_signe" : "reg_prod"], [M(`100^{${a + b}}`), "reg_base"]]);
      }
      if (t === "quot") {
        let a, b; do { a = nz(-7, 9); b = nz(-7, 9); } while (a === b);
        const bads = [[M(P(b - a)), "reg_quot_ordre"], [M(P(a + b)), b < 0 ? "reg_signe" : "reg_quot"]];
        if (b < 0) bads.unshift([M(P(a + b)), "reg_signe"]);
        if (a % b === 0 && a / b !== a - b) bads.push([M(P(a / b)), "reg_quot"]);
        if (b < 0) bads.push([M(P(-(a - b))), "reg_signe"]);
        return make({ id: `gen:reg:q:${a}:${b}`, ch: "regles", lvl: a < 0 || b < 0 ? 2 : 1, q: `$\\dfrac{10^{${a}}}{10^{${b}}}=$`, e: `Quotient : haut $-$ bas. $10^{${a}-${par(b)}}=10^{${a - b}}$.` },
          M(P(a - b)), bads);
      }
      if (t === "pp") {
        const a = nz(-6, 6), b = R(2, 4);
        return make({ id: `gen:reg:pp:${a}:${b}`, ch: "regles", lvl: a < 0 ? 2 : 1, q: `$\\left(10^{${a}}\\right)^{${b}}=$`, e: `Puissance de puissance : on multiplie. $10^{${a}\\times${b}}=10^{${a * b}}$.` },
          M(P(a * b)), [[M(P(a + b)), "reg_pp"], [M(P(-a * b)), "reg_signe"], [M(P(a - b)), "reg_pp"], [M(`100^{${a}}`), "reg_base"]]);
      }
      if (t === "mix") {
        let a, b, c; do { a = nz(-6, 8); b = nz(-6, 8); c = nz(-6, 8); } while (a + b === 0 || a + b === c);
        return make({ id: `gen:reg:m:${a}:${b}:${c}`, ch: "regles", lvl: 3, q: `$\\dfrac{10^{${a}}\\times10^{${b}}}{10^{${c}}}=$`, e: `Haut : $10^{${a}+${par(b)}}=10^{${a + b}}$. Puis $10^{${a + b}-${par(c)}}=10^{${a + b - c}}$.` },
          M(P(a + b - c)), [[M(P(a + b + c)), c < 0 ? "reg_signe" : "reg_quot"], [M(P(a * b - c)), "reg_prod"], [M(P(c - a - b)), "reg_quot_ordre"], [M(P(a - b - c)), "reg_signe"]]);
      }
      let a, b; do { a = R(1, 4); b = R(1, 4); } while (a === b);
      return make({ id: `gen:reg:a:${a}:${b}`, ch: "regles", lvl: 2, q: `$10^{${a}}+10^{${b}}=$`, e: `Pas de règle pour l'addition : $${dec(V(1, a))}+${dec(V(1, b))}=${dec(V(10 ** a + 10 ** b, 0))}$.` },
        M(dec(V(10 ** a + 10 ** b, 0))), [[M(P(a + b)), "reg_add"], [M(P(a * b)), "reg_add"], [M(`20^{${a + b}}`), "reg_add"]]);
    },

    // ---------------------------------------------------------- préfixes
    prefixes() {
      const t = pick(["unit", "unit", "name", "conv"]);
      if (t === "name") {
        const i = R(0, PRE.length - 1), [nom, , e] = PRE[i];
        const bads = neighbours(i).map((x) => [x[0], "pre_conf"]);
        if (preByExp[-e]) bads.unshift([preByExp[-e][0], "pre_signe"]);
        return make({ id: `gen:pre:n:${e}`, ch: "prefixes", lvl: Math.abs(e) <= 3 ? 1 : 2, q: `Quel préfixe vaut $10^{${e}}$ ?`, e: `${nom} $=10^{${e}}$.` }, nom, bads);
      }
      const [sym, u, unom] = pick(UNITS);
      const i = PRE.findIndex((x) => x[1] === sym), [nom, , e] = PRE[i];
      if (t === "unit") {
        const U = (k) => `$10^{${k}}$ ${u}`;
        const bads = [];
        if (sym === "M") bads.push([U(-3), "pre_Mm"]);
        if (sym === "m") bads.push([U(6), "pre_Mm"]);
        bads.push([U(-e), "pre_signe"]);
        for (const x of neighbours(i)) bads.push([U(x[2]), "pre_conf"]);
        return make({ id: `gen:pre:u:${sym}${u}`, ch: "prefixes", lvl: 1, q: `$1$ ${sym}${u} (${nom}${unom}) $=$`, e: `${nom} $=10^{${e}}$.` },
          U(e), bads);
      }
      const k = pick([2, 3, 4, 5, 7, 8, 15, 25, 45, 250, 12]);
      const x = mul(V(k, 0), V(1, e));
      const others = neighbours(i);
      return make({ id: `gen:pre:c:${k}${sym}${u}`, ch: "prefixes", lvl: k >= 10 ? 3 : 2, q: `$${k}$ ${sym}${u} $=$ ${NS}`, e: `${nom} $=10^{${e}}$ : $${k}\\times10^{${e}}${k >= 10 ? "=" + sci(x) : ""}$ ${u}.` },
        `$${sci(x)}$ ${u}`, [[`$${sci(mul(V(k, 0), V(1, -e)))}$ ${u}`, "pre_signe"], ...others.map((o) => [`$${sci(mul(V(k, 0), V(1, o[2])))}$ ${u}`, "pre_conf"]), [`$${sciE(x, e)}$ ${u}`, "sci_ajust"]]);
    },

    // ---------------------------------------------------------- notation scientifique (écrire, comparer)
    sci() {
      const t = pick(["ecrire", "ecrire", "ajuster", "comparer", "laquelle"]);
      const MS = [2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 25, 36, 45, 72, 38, 52, 84, 125, 321, 604, 385];
      if (t === "ecrire") {
        const m = pick(MS), n = pick([-6, -5, -4, -3, -2, -1, 2, 3, 4, 5, 6, 7, 8]);
        const L = String(m).length, x = V(m, n - (L - 1));
        const s = String(m);
        const notNorm = L >= 2 ? `${s.slice(0, 2)}${s.length > 2 ? "{,}" + s.slice(2) : ""}\\times10^{${n - 1}}` : `0{,}${s}\\times10^{${n + 1}}`;
        return make({ id: `gen:sci:e:${m}:${n}`, ch: "sci", lvl: n < 0 ? 2 : 1, q: `$${dec(x)}$ en notation scientifique :`, e: `La virgule se déplace de $${Math.abs(n)}$ rang${Math.abs(n) > 1 ? "s" : ""}, ${n > 0 ? "grand nombre : exposant positif" : "nombre plus petit que 1 : exposant négatif"}.` },
          M(sci(x)), [[M(sciE(x, -n)), "sci_signe"], [M(notNorm), "sci_a"], [M(sciE(x, n + 1)), "sci_compte"], [M(sciE(x, n - 1)), "sci_compte"]]);
      }
      if (t === "ajuster") {
        const m = pick([2, 3, 5, 7, 12, 15, 25, 45, 52, 123]), n = pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
        const x = V(m, n - (String(m).length - 1));
        const s = pick([1, 2, -1]);
        const a = V(x.m, x.p - expo(x)); // valeur entre 1 et 10
        const k = V(a.m, a.p + s), e2 = n - s;
        return make({ id: `gen:sci:a:${m}:${n}:${s}`, ch: "sci", lvl: 2, q: `$${dec(k)}\\times10^{${e2}}$ en notation scientifique :`, e: `$${dec(k)}=${mant(x)}\\times10^{${s}}$, donc $${mant(x)}\\times10^{${s}+${par(e2)}}=${sci(x)}$.` },
          M(sci(x)), [[M(sciE(x, e2)), "sci_ajust"], [M(sciE(x, e2 - s)), "sci_ajust"], ["c'est déjà en notation scientifique", "sci_a"]]);
      }
      if (t === "comparer") {
        const neg = Math.random() < 0.5;
        const n = neg ? R(-6, -2) : R(2, 7);
        const big = V(R(11, 39), n - 1), small = V(R(61, 99), n - 2); // big ≈ (1,1…3,9)×10^n ; small ≈ (6,1…9,9)×10^(n-1)
        const askMax = Math.random() < 0.5;
        return make({ id: `gen:sci:c:${big.m}:${small.m}:${n}:${askMax}`, ch: "sci", lvl: neg ? 3 : 2, q: `Le plus ${askMax ? "grand" : "petit"} est :`, e: `On compare d'abord les exposants : $${expo(big)}>${expo(small)}$.` },
          M(sci(askMax ? big : small)), [[M(sci(askMax ? small : big)), neg ? "sci_neg_comp" : "sci_comp"], ["ils sont égaux", "sci_comp"]]);
      }
      const m = pick([12, 25, 36, 72, 45, 84]), n = pick([-5, -4, -3, 3, 4, 5, 6]);
      const x = V(m, n - 1), s = String(m);
      return make({ id: `gen:sci:l:${m}:${n}`, ch: "sci", lvl: 1, q: "Lequel est écrit en notation scientifique ?", e: `Un seul chiffre non nul avant la virgule : $${mant(x)}$.` },
        M(sci(x)), [[M(`${s}\\times10^{${n - 1}}`), "sci_a"], [M(`0{,}${s}\\times10^{${n + 1}}`), "sci_a"]]);
    },

    // ---------------------------------------------------------- calculs en notation scientifique
    scicalc() {
      const A = [10, 15, 20, 25, 30, 40, 50, 60, 80, 12];
      if (Math.random() < 0.55) {
        const am = pick(A), bm = pick(A), na = nz(-6, 8);
        let nb; do { nb = nz(-6, 8); } while (Math.abs(nb) === 1 || na + nb === 0);
        const a = V(am, na - 1), b = V(bm, nb - 1);
        const raw = V(am * bm, -2), res = mul(a, b);
        const n = na + nb;
        const bads = [];
        if (val(raw) >= 10) bads.push([M(`${dec(raw)}\\times10^{${n}}`), "sci_a"], [M(sciE(res, n)), "sci_ajust"]);
        bads.push([M(sciE(res, na * nb + expo(res) - n)), "reg_prod"]);
        const sum = V(am + bm, -1);
        bads.push([M(sciE(sum, expo(sum) + n)), "sci_regroup"]);
        bads.push([M(sciE(res, expo(res) - 2 * nb)), nb < 0 ? "reg_signe" : "reg_prod"]);
        bads.push([M(sciE(res, -expo(res))), "sci_signe"]);
        return make({ id: `gen:calc:p:${am}:${na}:${bm}:${nb}`, ch: "scicalc", lvl: val(raw) >= 10 ? 2 : 1, q: `$(${sci(a)})\\times(${sci(b)})=$${NS}`,
          e: `$(${mant(a)}\\times${mant(b)})\\times10^{${na}+${par(nb)}}=${dec(raw)}\\times10^{${n}}$${val(raw) >= 10 ? ` $=${sci(res)}$` : ""}.` },
          M(sci(res)), bads);
      }
      let am, bm; do { am = pick(A); bm = pick(A); } while ((am * 1000) % bm !== 0 || am === bm || bm === 10);
      const na = nz(-6, 8);
      let nb; do { nb = nz(-6, 8); } while (nb === na || nb === -na);
      const a = V(am, na - 1), b = V(bm, nb - 1);
      const q = V((am * 1000) / bm, -3); // a/b sans les puissances
      const n = na - nb;
      const res = V(q.m, q.p + n);
      const bads = [];
      if (val(q) < 1) bads.push([M(`${dec(q)}\\times10^{${n}}`), "sci_a"], [M(sciE(res, n)), "sci_ajust"]);
      bads.push([M(sciE(res, expo(res) + 2 * nb)), nb < 0 ? "reg_signe" : "reg_quot"]);
      bads.push([M(sciE(res, expo(res) - 2 * n)), "reg_quot_ordre"]);
      const inv = V((bm * 1000) / am, -3);
      if ((bm * 1000) % am === 0) bads.push([M(sciE(inv, expo(inv) + n)), "reg_quot_ordre"]);
      const diff = V(Math.abs(am - bm), -1);
      bads.push([M(sciE(diff, expo(diff) + n)), "sci_regroup"]);
      return make({ id: `gen:calc:q:${am}:${na}:${bm}:${nb}`, ch: "scicalc", lvl: val(q) < 1 ? 3 : 2, q: `$\\dfrac{${sci(a)}}{${sci(b)}}=$${NS}`,
        e: `$\\frac{${mant(a)}}{${mant(b)}}\\times10^{${na}-${par(nb)}}=${dec(q)}\\times10^{${n}}$${val(q) < 1 ? ` $=${sci(res)}$` : ""}.` },
        M(sci(res)), bads);
    },

    // ---------------------------------------------------------- problèmes
    pb() {
      const t = pick(["stock", "stock", "conv", "lumiere"]);
      if (t === "stock") {
        const [U, eU] = pick([["Go", 9], ["To", 12]]), [u, eu, what] = pick([["Mo", 6, "vidéos"], ["Mo", 6, "photos"], ["ko", 3, "fichiers texte"]]);
        const N = pick([2, 4, 8, 16, 32, 64, 128, 256]), f = pick([2, 4, 5, 8, 20, 25, 40, 50, 250, 500].filter((x) => x <= N * 1000 && (N * 10 ** (eU - eu)) % x === 0));
        const count = V((N * 10 ** Math.min(6, eU - eu)) / f, Math.max(0, eU - eu - 6));
        return make({ id: `gen:pb:s:${N}${U}:${f}${u}`, ch: "pb", lvl: 2, q: `Une mémoire de $${N}$ ${U}. Des ${what} de $${f}$ ${u} chacun${what === "photos" || what === "vidéos" ? "e" : ""}. Combien peut-on en stocker ?`,
          e: `$${N}$ ${U} $=${N}\\times10^{${eU}}$ octets et $${f}$ ${u} $=${f}\\times10^{${eu}}$ octets. $\\frac{${N}\\times10^{${eU}}}{${f}\\times10^{${eu}}}=${nice(count)}$.` },
          M(nice(count)), [[M(dec(V((N * 1000) / f, -3))), "pb_unite"], [M(nice(V(count.m, count.p + 3))), "pre_conf"], [M(nice(V(count.m, count.p - 3))), "pre_conf"], [M(sci(V(N * f, eU + eu))), "pb_op"]]);
      }
      if (t === "conv") {
        const C = [["mm", "µm", 3], ["m", "mm", 3], ["km", "m", 3], ["m", "nm", 9], ["s", "ms", 3], ["ms", "µs", 3], ["Go", "Mo", 3], ["To", "Go", 3], ["g", "mg", 3], ["L", "mL", 3], ["kg", "mg", 6]];
        const [big, small, d] = pick(C), k = pick([2, 3, 4, 5, 7, 12, 25]);
        const r = V(k, d);
        return make({ id: `gen:pb:c:${k}${big}${small}`, ch: "pb", lvl: d > 3 ? 2 : 1, q: `Combien de ${small} dans $${k}$ ${big} ?`, e: `$1$ ${big} $=10^{${d}}$ ${small}, donc $${k}\\times10^{${d}}=${nice(r)}$ ${small}.` },
          M(nice(r)), [[M(nice(V(k, -d))), "pre_signe"], [M(nice(V(k, d - 3 || 1))), "pre_conf"], [M(nice(V(k, d + 3))), "pre_conf"]]);
      }
      const D = [[15, 8, "le Soleil"], [45, 8, "Mars (au plus loin)"], [6, 8, "Jupiter (au plus près)"], [12, 9, "Saturne"], [30, 9, "Uranus"], [36, 5, "la Lune"]];
      const [dm, dn, astre] = pick(D);
      const d = V(dm, dn - String(dm).length + 1);
      const tps = V((d.m * 100) / 3, d.p - 5 - 2);
      return make({ id: `gen:pb:l:${dm}:${dn}`, ch: "pb", lvl: 3, q: `La lumière parcourt $3\\times10^{5}$ km par seconde. ${astre[0].toUpperCase() + astre.slice(1)} est à environ $${sci(d)}$ km de la Terre. Combien de secondes met sa lumière pour nous parvenir ?`,
        e: `$\\frac{${sci(d)}}{3\\times10^{5}}=${nice(tps)}$ s.` },
        `$${nice(tps)}$ s`, [[`$${nice(V(tps.m, tps.p + 1))}$ s`, "sci_ajust"], [`$${sci(V(tps.m, tps.p + 10))}$ s`, "reg_quot"], [`$${sci(mul(d, V(3, 5)))}$ s`, "pb_op"]]);
    },

    // ---------------------------------------------------------- puissances d'un relatif
    rel() {
      const t = pick(["negpar", "negpar", "negsans", "inv", "zero", "signe", "prio"]);
      if (t === "negpar") {
        let a, n; do { a = R(2, 5); n = R(2, a <= 3 ? 5 : 4); } while (a === 2 && n === 2);
        const v = (-a) ** n;
        return make({ id: `gen:rel:p:${a}:${n}`, ch: "rel", lvl: 1, q: `$(-${a})^{${n}}=$`, e: `${n} facteurs $(-${a})$ : exposant ${n % 2 ? "impair, résultat négatif" : "pair, résultat positif"}. $${v}$.` },
          M(String(v)), [[M(String(-v)), "rel_signe"], [M(String(-a * n)), "rel_fois"], [M(String(a * n)), "rel_fois"], [M(String(n ** a * (v < 0 ? -1 : 1))), "rel_ordre"]]);
      }
      if (t === "negsans") {
        let a, n; do { a = R(2, 6); n = R(2, 4); } while (a === 2 && n === 2);
        const v = a ** n;
        return make({ id: `gen:rel:s:${a}:${n}`, ch: "rel", lvl: 2, q: `$-${a}^{${n}}=$`, e: `Sans parenthèses, l'exposant porte seulement sur le $${a}$ : $-${a}^{${n}}=-${v}$.` },
          M(String(-v)), [[M(String(v)), "rel_par"], [M(String(-a * n)), "rel_fois"], [M(String((-a) ** n === -v ? a * n : (-a) ** n)), "rel_par"]]);
      }
      if (t === "inv") {
        const a = pick([2, 3, 4, 5, 10]), n = R(1, a === 10 ? 3 : a <= 3 ? 3 : 2), v = a ** n;
        return make({ id: `gen:rel:i:${a}:${n}`, ch: "rel", lvl: 2, q: `$${a}^{-${n}}=$`, e: `$${a}^{-${n}}=\\frac{1}{${a}^{${n}}}=\\frac{1}{${v}}$.` },
          M(`\\dfrac{1}{${v}}`), [[M(String(-v)), "rel_inv"], [M(`-\\dfrac{1}{${v}}`), "rel_inv"], [M(String(-a * n)), "rel_fois"], [M(`\\dfrac{1}{${a * n}}`), "rel_fois"]]);
      }
      if (t === "zero") {
        const a = nz(-9, 12), e = pick([0, 1]);
        const base = a < 0 ? `(${a})` : a;
        return make({ id: `gen:rel:z:${a}:${e}`, ch: "rel", lvl: 1, q: `$${base}^{${e}}=$`, e: e ? `$a^1=a$.` : `$a^0=1$.` },
          M(String(e ? a : 1)), [[M("0"), "rel_zero"], [M(String(e ? 1 : a)), "rel_zero"], [M(String(-a)), "rel_signe"]]);
      }
      if (t === "signe") {
        const k = R(2, 9), n = R(7, 31);
        return make({ id: `gen:rel:g:${k}:${n}`, ch: "rel", lvl: 2, q: `Sans calculer, le signe de $(-${k})^{${n}}$ est :`, e: `$${n}$ est ${n % 2 ? "impair" : "pair"} : ${n % 2 ? "négatif" : "positif"}.` },
          n % 2 ? "négatif" : "positif", [[n % 2 ? "positif" : "négatif", "rel_signe"], ["impossible à savoir sans calculer", "rel_signe"]]);
      }
      const a = R(3, 5), b = R(2, 4), c = R(1, 9);
      return make({ id: `gen:rel:o:${a}:${b}:${c}`, ch: "rel", lvl: 3, q: `$${c}+${b}\\times${a}^{2}=$`, e: `Puissance d'abord : $${a}^2=${a * a}$, puis $${b}\\times${a * a}=${b * a * a}$, puis $${c}+${b * a * a}=${c + b * a * a}$.` },
        M(String(c + b * a * a)), [[M(String(c + (b * a) ** 2)), "rel_prio"], [M(String(c + b * a * 2)), "rel_fois"], [M(String((c + b) * a * a)), "rel_prio"]]);
    },

    // ---------------------------------------------------------- racines carrées
    racine() {
      const t = pick(["carre", "carre", "dec", "rac2", "enc", "enc", "som"]);
      if (t === "carre") {
        const k = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 30, 50, 100]), n = k * k;
        const half = n % 2 ? dec(V(n * 5, -1)) : String(n / 2);
        return make({ id: `gen:rac:c:${k}`, ch: "racine", lvl: k > 10 ? 2 : 1, q: `$\\sqrt{${dec(V(n, 0))}}=$`, e: `$${k}^2=${dec(V(n, 0))}$ et $${k}\\geqslant0$.` },
          M(String(k)), [[M(half), "rac_moitie"], [`$${k}$ et $-${k}$`, "rac_neg"], [M(String(k + 1)), "rac_carres"], [M(String(k - 1)), "rac_carres"]]);
      }
      if (t === "dec") {
        const k = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15]);
        const r = V(k, -1), n = V(k * k, -2);
        return make({ id: `gen:rac:d:${k}`, ch: "racine", lvl: 2, q: `$\\sqrt{${dec(n)}}=$`, e: `$${dec(r)}^2=${dec(n)}$.` },
          M(dec(r)), [[M(dec(V(k, -2))), "rac_rang"], [M(dec(V(k * k * 5, -3))), "rac_moitie"], [M(String(k)), "rac_rang"]]);
      }
      if (t === "rac2") {
        let a; do { a = R(2, 40); } while (Number.isInteger(Math.sqrt(a)));
        return make({ id: `gen:rac:r:${a}`, ch: "racine", lvl: 1, q: `$\\left(\\sqrt{${a}}\\right)^{2}=$`, e: `$\\left(\\sqrt a\\right)^2=a$.` },
          M(String(a)), [[M(String(a * a)), "rac_carre"], [M(String(2 * a)), "rac_carre"], [M(`\\sqrt{${a}}`), "rac_carre"]]);
      }
      if (t === "enc") {
        let n; do { n = R(3, 220); } while (Number.isInteger(Math.sqrt(n)));
        const k = Math.floor(Math.sqrt(n));
        const E = (lo) => M(`${lo}<\\sqrt{${n}}<${lo + 1}`);
        const bads = [[E(k - 1), "rac_encadre"], [E(k + 1), "rac_encadre"]];
        if (Math.floor(n / 2) > k + 2) bads.unshift([E(Math.floor(n / 2)), "rac_moitie"]);
        return make({ id: `gen:rac:e:${n}`, ch: "racine", lvl: 2, q: `Encadre $\\sqrt{${n}}$ entre deux entiers consécutifs :`, e: `$${k * k}<${n}<${(k + 1) * (k + 1)}$, donc $${k}<\\sqrt{${n}}<${k + 1}$.` },
          E(k), bads);
      }
      const [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20]]);
      return make({ id: `gen:rac:s:${a}:${b}`, ch: "racine", lvl: 3, q: `$\\sqrt{${a * a}+${b * b}}=$`, e: `On calcule d'abord sous le radical : $\\sqrt{${c * c}}=${c}$.` },
        M(String(c)), [[M(String(a + b)), "rac_somme"], [M(dec(V((c * c) * 5, -1))), "rac_moitie"], [M(String(c * c)), "rac_carre"]]);
    },
  };

  window.GEN = G;
  window.genFor = (ch) => (G[ch] ? G[ch]() : null);
  window.genAny = () => G[pick(Object.keys(G))]();
})();
