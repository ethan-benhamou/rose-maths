# Objectif 20/20 · Rose

Site d'entraînement de Rose (4e, EIB) pour les vacances de Noël. Il couvre le chapitre « Puissances et rappel de racine carrée » : puissances de 10, les trois règles de calcul, préfixes, notation scientifique, puissances d'un nombre relatif et racines carrées. Il est prévu pour **15 à 20 minutes par jour**.

Deux pages :

- `/` : le site de Rose (14 séances, quiz par chapitre, entraînement sans fin, jeux, carnet d'erreurs) ;
- `/prof` : ton tableau de bord, protégé par un code.

Même recette que les sites de Louise, Julia et Suzanne : des fichiers statiques dans `public/`, pas de build, et trois petites fonctions serveur dans `api/`.

---

## 1. Déployer sur Vercel (une dizaine de minutes)

⚠️ Toutes les commandes se lancent **depuis l'intérieur** du dossier `rose-objectif-20` (celui qui contient `vercel.json` et `public/`), pas depuis le dossier au-dessus.

### Option A : avec GitHub (les mises à jour sont automatiques)

1. Crée d'abord un dépôt **privé** vide `rose-objectif-20` sur github.com.
2. Puis :

```bash
cd rose-objectif-20
git init && git add . && git commit -m "Objectif 20/20 pour Rose"
git branch -M main
git remote add origin https://github.com/ethan-benhamou/rose-objectif-20.git
git push -u origin main
```

3. Sur [vercel.com/new](https://vercel.com/new), importe le dépôt, choisis le preset **Other**, laisse **Output Directory** vide (c'est `vercel.json` qui s'en charge), puis clique sur **Deploy**.

### Option B : en ligne de commande, sans GitHub

```bash
cd rose-objectif-20
npx vercel        # première fois : connexion, puis valeurs par défaut
npx vercel --prod
```

---

## 2. Brancher la base de données (pour suivre son travail)

Sans cette étape, le site marche, mais tout reste sur l'appareil de Rose.

1. Projet Vercel → **Storage** → **Create Database** → **Upstash for Redis** (offre gratuite, région Europe).
   *Tu peux aussi brancher la base déjà créée pour Louise, Julia ou Suzanne : les données de Rose sont rangées sous une autre clé (`rose:events`), elles ne se mélangent pas.*
2. **Connect to project** : tous les environnements, sans préfixe. Vercel ajoute `KV_REST_API_URL` et `KV_REST_API_TOKEN`.
3. **Settings → Environment Variables** : ajoute `PROF_CODE` = un code à toi (par exemple 6 chiffres).
4. **Deployments → ⋯ → Redeploy**.

Vérification : `https://ton-site.vercel.app/api/health` doit afficher `{"storage":true,"profCode":true}`.

---

## 3. Donner l'accès à Rose

- Envoie l'adresse de **production** (par exemple `https://rose-objectif-20.vercel.app`, à régler dans **Settings → Domains**). Une adresse de « preview » demande une connexion Vercel.
- Sur téléphone ou iPad : Safari → Partager → « Sur l'écran d'accueil ». Le site s'ouvre alors comme une appli.
- Pas de compte. Sa progression (séances, XP, série de jours, minutes du jour, questions ratées) reste dans son navigateur : elle doit **toujours utiliser le même appareil et le même navigateur**. Chaque réponse t'est envoyée.

> Le site n'est pas référencé (`noindex`), mais toute personne qui a le lien peut ouvrir la partie élève. Le suivi, lui, n'est lisible qu'avec ton code.

---

## 4. Le programme des vacances

**Une nouvelle séance par jour**, dans l'ordre. Chaque séance compte environ 12 questions, soit un quart d'heure. Une fois la séance du jour faite, la suivante l'attend le lendemain. Un bouton « Prendre de l'avance » lui permet quand même d'enchaîner si elle en a envie.

| Jour | Séance | Contenu |
|---|---|---|
| 1 | Les puissances de 10 | $10^n$, $10^{-n}$, écriture décimale |
| 2 | Les trois règles | produit, quotient, puissance de puissance |
| 3 | Règles avec exposants négatifs | les mêmes, avec des signes moins |
| 4 | Préfixes | exa → atto, conversions |
| 5 | Écrire en notation scientifique | $1\leqslant a<10$, exposant, comparer |
| 6 | Calculer en notation scientifique | regrouper, puis réajuster |
| 7 | **Contrôle blanc n°1** | 20 questions, note sur 20 |
| 8 | Puissances d'un relatif | $a^n$, $a^0$, $a^{-n}$ |
| 9 | Signes, parenthèses, priorités | $(-3)^2$ ou $-3^2$, pair ou impair |
| 10 | Racines carrées | radical, radicande, carrés parfaits |
| 11 | Encadrer une racine | encadrement, décimaux, $\sqrt{a+b}$ |
| 12 | Problèmes de la vraie vie | lumière, octets, cellules |
| 13 | Le grand mélange | tout, tiré au hasard |
| 14 | **Contrôle blanc final** | 20 questions sur tout le chapitre, note sur 20 |

Chaque séance mélange des questions de la banque (104 questions écrites à la main) et des questions **générées au hasard**. Elle ne retombe donc jamais deux fois sur la même série. Une barre « Aujourd'hui : x / 15 min » mesure son temps de travail réel (les pauses ne comptent pas).

Elle a aussi :

- un résumé de cours, un quiz et un **entraînement sans fin** pour chacun des 8 chapitres ;
- trois jeux : 60 secondes, Vrai ou faux et Trouve l'erreur ;
- un « Entraînement libre » qui tire dans tous les chapitres, une fois le programme fini.

**Chaque erreur est expliquée.** Chaque mauvaise réponse correspond à l'une des 42 erreurs typiques, par exemple « $10^{-n}$ n'est pas négatif », « Haut moins bas », « Réajuster l'exposant », « Les parenthèses » ou « La racine n'est pas la moitié ». Rose doit dire pourquoi elle s'est trompée avant de continuer. Les questions ratées reviennent dans « Rejouer mes erreurs » jusqu'à ce qu'elle les réussisse.

---

## 5. Pendant les vacances, ou avant le cours de rentrée

Ouvre `/prof` et entre ton code. Tu y trouves :

- l'encadré « À reprendre au prochain cours » : chapitres fragiles, erreurs qui reviennent, régularité et notes aux contrôles blancs ;
- les 14 séances avec leur score ;
- la **régularité** jour par jour (minutes, réponses, réussite) ;
- la réussite par chapitre et les erreurs fréquentes ;
- son journal d'erreurs avec ses notes, et les séances.

---

## Modifier les questions

Les questions, les erreurs, les vrai/faux et les « trouve l'erreur » sont dans `tools/build_data.py` (chaînes `r"..."` pour le LaTeX ; pour le signe « inférieur » devant une lettre, écris `\lt`). Après une modification :

```bash
python3 tools/build_data.py public/js/data.js
```

Les questions tirées au hasard sont dans `public/js/gen.js`, et l'ordre des séances dans `SEANCES`, en haut de `public/js/app.js`.

## Tester en local

```bash
node tools/dev-server.mjs   # puis http://localhost:3000 (code prof : 123456)
```
