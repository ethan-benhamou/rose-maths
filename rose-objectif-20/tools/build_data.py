"""Génère public/js/data.js à partir de données écrites en Python (chaînes r'' pour le LaTeX).
Chaque question : (id, chapitre, niveau 1-3, énoncé, bonne réponse, [(mauvaise, code_erreur), ...], explication)
"""
import json, sys, pathlib
from fractions import Fraction as F
from math import isqrt

CHAPTERS = [
    # id, titre, petite formule affichée sous le titre
    ("p10",      "Puissances de 10",                 r"$10^{3}=1\,000$ et $10^{-3}=0{,}001$"),
    ("regles",   "Les trois règles de calcul",       r"$10^{n}\times10^{p}=10^{n+p}$"),
    ("prefixes", "Les préfixes",                     r"kilo $=10^{3}$, micro $=10^{-6}$"),
    ("sci",      "Notation scientifique",            r"$45\,000=4{,}5\times10^{4}$"),
    ("scicalc",  "Calculer en notation scientifique", r"$(3\times10^{5})\times(4\times10^{-2})$"),
    ("pb",       "Problèmes de la vraie vie",        r"lumière, octets, cellules…"),
    ("rel",      "Puissances d'un nombre relatif",   r"$(-3)^2=9$ mais $-3^2=-9$"),
    ("racine",   "Racines carrées",                  r"$\left(\sqrt{a}\right)^2=a$"),
]

ESSENTIALS = {
"p10": [
 r"$10^n$ (avec $n$ positif) : un $1$ suivi de $n$ zéros. $10^5=100\,000$.",
 r"$10^{-n}=\dfrac{1}{10^n}$ : un $1$ placé au $n$<sup>e</sup> rang après la virgule. $10^{-3}=0{,}001$.",
 r"Astuce : pour $10^{-n}$, l'exposant compte les <b>chiffres après la virgule</b>. $0{,}0001$ : 4 chiffres, donc $10^{-4}$.",
 r"$10^0=1$ et $10^1=10$.",
 r"$10^{-2}$ n'est <b>pas</b> négatif : $10^{-2}=0{,}01$. Le « $-$ » dans l'exposant veut dire « petit », pas « négatif ».",
 r"Mille $=10^3$, un million $=10^6$, un milliard $=10^9$. Un millième $=10^{-3}$, un millionième $=10^{-6}$.",
],
"regles": [
 r"<b>Produit</b> : on additionne les exposants. $10^{3}\times10^{-5}=10^{3+(-5)}=10^{-2}$.",
 r"<b>Quotient</b> : on soustrait, exposant du haut $-$ exposant du bas. $\dfrac{10^{2}}{10^{-4}}=10^{2-(-4)}=10^{6}$.",
 r"<b>Puissance de puissance</b> : on multiplie. $\left(10^{-3}\right)^2=10^{-3\times2}=10^{-6}$.",
 r"La base reste $10$ : $10^3\times10^4=10^7$, pas $100^7$.",
 r"Avec un exposant négatif, on met des <b>parenthèses</b> : $10^{4-(-2)}=10^{4+2}$.",
 r"<b>Il n'y a pas de règle pour l'addition</b> : $10^3+10^2=1\,000+100=1\,100$.",
],
"prefixes": [
 r"Grands : déca $10^1$, hecto $10^2$, <b>kilo $10^3$</b>, <b>méga $10^6$</b>, <b>giga $10^9$</b>, <b>téra $10^{12}$</b>, péta $10^{15}$, exa $10^{18}$.",
 r"Petits : déci $10^{-1}$, centi $10^{-2}$, <b>milli $10^{-3}$</b>, <b>micro $10^{-6}$</b>, <b>nano $10^{-9}$</b>, pico $10^{-12}$, femto $10^{-15}$, atto $10^{-18}$.",
 r"Après kilo et avant milli, on avance <b>de 3 en 3</b> : k, M, G, T, P, E et m, µ, n, p, f, a.",
 r"Attention : <b>M</b> (méga, $10^6$) et <b>m</b> (milli, $10^{-3}$) ne sont pas la même chose !",
 r"Convertir : on remplace le préfixe par sa puissance. $4$ km $=4\times10^{3}$ m ; $250$ nm $=250\times10^{-9}$ m.",
],
"sci": [
 r"Notation scientifique : $a\times10^n$ avec <b>$1\leqslant a<10$</b> (un seul chiffre, non nul, avant la virgule).",
 r"Méthode : 1) virgule après le premier chiffre non nul ; 2) on compte les rangs ; 3) grand nombre → exposant <b>positif</b>, nombre plus petit que 1 → exposant <b>négatif</b>.",
 r"$38\,500=3{,}85\times10^{4}$ et $0{,}000\,72=7{,}2\times10^{-4}$.",
 r"$52\times10^3$ n'est pas en notation scientifique : $52=5{,}2\times10^1$, donc $52\times10^3=5{,}2\times10^{4}$.",
 r"Comparer : d'abord les <b>exposants</b> ($10^{-2}>10^{-3}$ car $-2>-3$), puis les nombres devant si les exposants sont égaux.",
],
"scicalc": [
 r"On <b>regroupe</b> : les nombres d'un côté, les puissances de 10 de l'autre.",
 r"$(3\times10^{5})\times(4\times10^{-2})=(3\times4)\times10^{5+(-2)}=12\times10^{3}$.",
 r"Puis on remet en notation scientifique : $12\times10^3=1{,}2\times10^{4}$.",
 r"Quotient : $\dfrac{6\times10^{8}}{2\times10^{3}}=\dfrac62\times10^{8-3}=3\times10^{5}$.",
 r"Si le nombre devant est plus petit que $1$ : $0{,}5\times10^{4}=5\times10^{3}$ (l'exposant baisse de 1).",
],
"pb": [
 r"1) On convertit tout dans la <b>même unité</b> (octets, mètres, secondes…).",
 r"2) On écrit les nombres en notation scientifique.",
 r"3) On choisit l'opération : « combien de fois ça rentre ? » → division ; « en tout » → multiplication.",
 r"4) On conclut par une phrase, avec l'unité.",
 r"Exemple : $2$ To de photos de $4$ Mo : $\dfrac{2\times10^{12}}{4\times10^{6}}=0{,}5\times10^{6}=500\,000$ photos.",
],
"rel": [
 r"$a^n=a\times a\times\cdots\times a$ ($n$ facteurs). $2^3=2\times2\times2=8$, pas $6$.",
 r"$a^1=a$ et $a^0=1$ (si $a\neq0$).",
 r"$a^{-n}=\dfrac{1}{a^n}$ : un exposant négatif donne un <b>inverse</b>, pas un nombre négatif. $2^{-3}=\dfrac18$.",
 r"Base négative : exposant <b>pair</b> → positif ; exposant <b>impair</b> → négatif.",
 r"$(-3)^2=9$ mais $-3^2=-9$ : sans parenthèses, l'exposant ne porte que sur le $3$.",
 r"Priorités : parenthèses, puis <b>puissances</b>, puis $\times$ et $\div$, puis $+$ et $-$.",
],
"racine": [
 r"Pour $a\geqslant0$, $\sqrt{a}$ est le nombre <b>positif</b> dont le carré vaut $a$. $\sqrt{49}=7$.",
 r"$\left(\sqrt{a}\right)^2=a$ : $\left(\sqrt{11}\right)^2=11$.",
 r"$\sqrt{\ }$ s'appelle le <b>radical</b>, le nombre en dessous le <b>radicande</b>.",
 r"$\sqrt{-4}$ n'existe pas : un carré n'est jamais négatif.",
 r"Encadrer : $25<30<36$ donc $5<\sqrt{30}<6$.",
 r"Pièges : $\sqrt{16}=4$ (pas $8$) ; $\sqrt{16+9}=\sqrt{25}=5$, pas $4+3$ ; $\sqrt{0{,}09}=0{,}3$.",
 r"Carrés à connaître : 1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225.",
],
}

ERRORS = {
# ---------- Puissances de 10
"p10_zeros": (r"Compter les zéros", r"Tu as mis un zéro de trop ou de moins.", r"$10^n$ s'écrit avec <b>exactement $n$ zéros</b> après le $1$ : $10^4=10\,000$ (4 zéros)."),
"p10_neg_signe": (r"$10^{-n}$ n'est pas négatif", r"Tu as pensé que l'exposant négatif rendait le nombre négatif.", r"$10^{-n}=\dfrac{1}{10^n}$ : c'est un petit nombre <b>positif</b>. $10^{-2}=0{,}01$, pas $-100$."),
"p10_neg_rang": (r"Le rang après la virgule", r"Ton $1$ n'est pas au bon rang après la virgule.", r"$10^{-n}$ : il y a <b>$n$ chiffres après la virgule</b>, le dernier est le $1$. $10^{-3}=0{,}001$."),
"p10_zero": (r"$10^0=1$", r"Tu as répondu $0$ ou $10$ pour une puissance $0$.", r"Toute puissance d'exposant $0$ vaut $1$ : $10^0=1$ (et $10^1=10$)."),
"p10_mult": (r"$10^n$ n'est pas $10\times n$", r"Tu as multiplié $10$ par l'exposant.", r"$10^3=10\times10\times10=1\,000$, pas $10\times3=30$."),
"p10_mots": (r"Million, milliard…", r"Tu as confondu les noms des grands (ou petits) nombres.", r"Mille $=10^3$, million $=10^6$, milliard $=10^9$ ; millième $=10^{-3}$, millionième $=10^{-6}$."),
"p10_comp": (r"Comparer des puissances de 10", r"Tu as mal rangé des exposants négatifs.", r"Plus l'exposant est grand, plus le nombre est grand. Et $-5<-2$, donc $10^{-5}<10^{-2}$."),
# ---------- Règles
"reg_prod": (r"Produit : on additionne", r"Pour un produit, tu n'as pas additionné les exposants (tu les as multipliés ou soustraits).", r"$10^n\times10^p=10^{n+p}$ : $10^3\times10^5=10^8$, pas $10^{15}$."),
"reg_quot": (r"Quotient : on soustrait", r"Pour un quotient, tu n'as pas soustrait les exposants (tu les as additionnés ou divisés).", r"$\dfrac{10^n}{10^p}=10^{n-p}$ : $\dfrac{10^7}{10^2}=10^5$."),
"reg_quot_ordre": (r"Haut moins bas", r"Tu as fait « exposant du bas moins exposant du haut ».", r"Toujours <b>haut $-$ bas</b> : $\dfrac{10^{2}}{10^{9}}=10^{2-9}=10^{-7}$."),
"reg_pp": (r"Puissance de puissance : on multiplie", r"Tu as additionné les exposants au lieu de les multiplier.", r"$\left(10^n\right)^p=10^{n\times p}$ : $\left(10^3\right)^2=10^6$, pas $10^5$."),
"reg_signe": (r"Les exposants négatifs", r"La règle était la bonne, mais une erreur de signe s'est glissée.", r"Écris l'étape avec des parenthèses : $10^{4-(-2)}=10^{4+2}=10^6$ ; $10^{-3}\times10^{-5}=10^{-3+(-5)}=10^{-8}$."),
"reg_base": (r"La base reste 10", r"Tu as multiplié les $10$ entre eux.", r"On ne touche pas à la base : $10^3\times10^4=10^7$ (pas $100^7$)."),
"reg_add": (r"Pas de règle pour l'addition", r"Tu as appliqué une règle de produit à une addition.", r"Pour $+$, on calcule les nombres : $10^3+10^2=1\,000+100=1\,100$."),
# ---------- Préfixes
"pre_conf": (r"Préfixe confondu", r"Tu as pris la puissance d'un préfixe voisin.", r"Apprends la liste de 3 en 3 : kilo $10^3$, méga $10^6$, giga $10^9$, téra $10^{12}$ ; milli $10^{-3}$, micro $10^{-6}$, nano $10^{-9}$, pico $10^{-12}$."),
"pre_Mm": ("M ou m ?", r"Tu as confondu méga (M) et milli (m).", r"<b>M</b>ajuscule = méga = $10^6$ (grand) ; <b>m</b>inuscule = milli = $10^{-3}$ (petit)."),
"pre_signe": (r"Grand ou petit préfixe ?", r"Tu as mis un exposant positif pour un petit préfixe (ou l'inverse).", r"milli, micro, nano… sont des <b>petits</b> préfixes : exposant <b>négatif</b>. kilo, méga, giga… : exposant positif."),
# ---------- Notation scientifique
"sci_a": (r"$1\leqslant a<10$", r"Le nombre devant la puissance de 10 n'est pas entre $1$ et $10$.", r"En notation scientifique, <b>un seul chiffre non nul avant la virgule</b> : $4{,}5\times10^4$, pas $45\times10^3$ ni $0{,}45\times10^5$."),
"sci_signe": (r"Signe de l'exposant", r"Tu t'es trompée de signe pour l'exposant.", r"Nombre plus grand que $10$ → exposant <b>positif</b> ; nombre plus petit que $1$ → exposant <b>négatif</b>."),
"sci_compte": (r"Compter les rangs", r"Tu as décalé la virgule d'un rang de trop ou de moins.", r"Compte les sauts de la virgule un par un. Vérifie : $4{,}5\times10^4=45\,000$ (on décale de 4 rangs)."),
"sci_ajust": (r"Réajuster l'exposant", r"Tu as changé le nombre devant sans corriger l'exposant (ou dans le mauvais sens).", r"$52\times10^3$ : $52=5{,}2\times10^{1}$, donc $5{,}2\times10^{1+3}=5{,}2\times10^{4}$. Le nombre devant diminue → l'exposant augmente."),
"sci_comp": (r"Comparer : d'abord l'exposant", r"Tu as comparé les nombres devant au lieu des exposants.", r"$1{,}2\times10^5>9{,}8\times10^4$ car $5>4$ : l'exposant décide en premier."),
"sci_neg_comp": (r"Exposants négatifs", r"Avec des exposants négatifs, tu as inversé l'ordre.", r"$-2>-3$ donc $10^{-2}>10^{-3}$ : $3\times10^{-2}=0{,}03$ est plus grand que $8\times10^{-3}=0{,}008$."),
"sci_regroup": (r"Multiplier les nombres devant", r"Tu as additionné (ou mal combiné) les nombres devant les puissances de 10.", r"On <b>multiplie</b> (ou divise) les nombres entre eux, et on applique la règle aux puissances : $(3\times10^5)\times(2\times10^4)=6\times10^9$."),
# ---------- Problèmes
"pb_unite": (r"Même unité", r"Tu as calculé sans convertir : Go et Mo, km et µm… ne sont pas la même unité.", r"Convertis d'abord tout dans la même unité avec les préfixes : $64$ Go $=64\times10^{9}$ octets et $800$ Mo $=800\times10^{6}$ octets."),
"pb_op": (r"Multiplier ou diviser ?", r"Tu as fait la mauvaise opération.", r"« Combien de fois ça rentre ? » → on <b>divise</b>. « Combien en tout ? » → on <b>multiplie</b>."),
# ---------- Relatifs
"rel_fois": (r"$a^n$ n'est pas $a\times n$", r"Tu as multiplié la base par l'exposant.", r"$3^4=3\times3\times3\times3=81$, pas $3\times4=12$."),
"rel_ordre": (r"Base et exposant", r"Tu as inversé la base et l'exposant.", r"$3^4$ : on multiplie $3$ par lui-même $4$ fois. $3^4=81$ mais $4^3=64$."),
"rel_signe": (r"Pair ou impair ?", r"Tu t'es trompée de signe.", r"Base négative : exposant <b>pair</b> → résultat positif ; exposant <b>impair</b> → résultat négatif. $(-2)^3=-8$, $(-2)^4=16$."),
"rel_par": (r"Les parenthèses", r"Tu as fait comme s'il y avait des parenthèses autour du nombre négatif.", r"$-3^2=-(3\times3)=-9$ : sans parenthèses, l'exposant ne porte que sur le $3$. Avec : $(-3)^2=9$."),
"rel_zero": (r"$a^0=1$ et $a^1=a$", r"Tu t'es trompée sur l'exposant $0$ ou $1$.", r"$a^0=1$ (pour $a\neq0$) et $a^1=a$. Donc $5^0=1$ et $7^1=7$."),
"rel_inv": (r"Exposant négatif = inverse", r"Tu as pensé qu'un exposant négatif donnait un nombre négatif.", r"$a^{-n}=\dfrac{1}{a^n}$ : $2^{-3}=\dfrac{1}{2^3}=\dfrac18$ (positif !)."),
"rel_prio": (r"Priorités", r"Tu n'as pas calculé la puissance en premier.", r"Les puissances passent avant $\times$, $\div$, $+$, $-$ : $2\times3^2=2\times9=18$, pas $6^2$."),
"rel_frac": (r"Puissance d'une fraction", r"Tu n'as mis au carré que le haut (ou que le bas).", r"On met au carré le haut <b>et</b> le bas : $\left(\dfrac23\right)^2=\dfrac{2^2}{3^2}=\dfrac49$."),
# ---------- Racines
"rac_moitie": (r"La racine n'est pas la moitié", r"Tu as divisé par $2$.", r"$\sqrt{16}=4$ car $4^2=16$. Ce n'est pas $16\div2=8$. Vérifie toujours en mettant au carré."),
"rac_neg": (r"Une racine est positive", r"Tu as donné un résultat négatif, ou deux résultats.", r"$\sqrt{a}$ est le nombre <b>positif</b> dont le carré vaut $a$ : $\sqrt9=3$ seulement. Et $\sqrt{-4}$ n'existe pas."),
"rac_carre": (r"$\left(\sqrt{a}\right)^2=a$", r"Tu t'es trompée en mettant une racine au carré.", r"Le carré « annule » la racine : $\left(\sqrt7\right)^2=7$ (pas $49$, pas $14$)."),
"rac_vocab": (r"Radical et radicande", r"Tu as confondu les mots.", r"Le symbole $\sqrt{\ }$ est le <b>radical</b> ; le nombre dessous est le <b>radicande</b>."),
"rac_rang": (r"Racine d'un décimal", r"La virgule (ou le nombre de zéros) n'est pas au bon endroit.", r"Vérifie en mettant au carré : $0{,}3^2=0{,}09$ donc $\sqrt{0{,}09}=0{,}3$ ; $100^2=10\,000$ donc $\sqrt{10\,000}=100$."),
"rac_encadre": (r"Encadrer avec les carrés", r"Ton encadrement est décalé.", r"Cherche les deux carrés parfaits autour du radicande : $25<30<36$, donc $5<\sqrt{30}<6$."),
"rac_somme": (r"$\sqrt{a+b}\neq\sqrt a+\sqrt b$", r"Tu as « coupé » la racine d'une somme.", r"On calcule d'abord sous le radical : $\sqrt{16+9}=\sqrt{25}=5$, alors que $\sqrt{16}+\sqrt9=7$."),
"rac_carres": (r"Les carrés parfaits", r"Erreur dans un carré parfait.", r"À connaître : $11^2=121$, $12^2=144$, $13^2=169$, $14^2=196$, $15^2=225$."),
}

Q = []
def q(id, ch, lvl, text, good, bads, expl):
    Q.append({"id": id, "ch": ch, "lvl": lvl, "q": text, "good": good, "bad": [list(b) for b in bads], "e": expl})

# ---------- quelques vérifications de calcul
assert 10**3 + 10**2 == 1100
assert F(15, 10) * 10**8 / (3 * 10**5) == 500
assert 2 * 10**12 / (4 * 10**6) == 500000
assert 64 * 10**9 // (800 * 10**6) == 80
assert round(10**-2 / (7 * 10**-6)) == 1429
assert F(5) * 8 * 10**4 / (2 * 10**2) == 2000           # 5e-3 * 8e7 / 2e2
assert F(15, 10) * 4 * F(1, 10) / (3 * F(1, 100)) * 10**4 == 200000
assert 2 * 3**2 - (2 * 3)**2 == -18 and (-2)**3 + (-3)**2 == 1
assert 8 * 10**9 * 2 == 16 * 10**9 and 3 * 10**9 * F(1, 1000) == 3 * 10**6
assert F(1, 10) * F(1, 1000) * 10**4 == 1          # 0,1 mm × 10^4 = 1 m

# ===================== PUISSANCES DE 10 =====================
q("p1","p10",1,r"$10^{4}=$", r"$10\,000$", [(r"$1\,000$","p10_zeros"),(r"$40$","p10_mult"),(r"$100\,000$","p10_zeros")], r"Un $1$ suivi de $4$ zéros.")
q("p2","p10",1,r"$10^{-2}=$", r"$0{,}01$", [(r"$-100$","p10_neg_signe"),(r"$0{,}001$","p10_neg_rang"),(r"$-20$","p10_mult")], r"$10^{-2}=\frac{1}{100}=0{,}01$ : 2 chiffres après la virgule.")
q("p3","p10",1,r"$10^{0}=$", r"$1$", [(r"$0$","p10_zero"),(r"$10$","p10_zero")], r"Toute puissance d'exposant $0$ vaut $1$.")
q("p4","p10",1,r"$1\,000\,000=$", r"$10^{6}$", [(r"$10^{7}$","p10_zeros"),(r"$10^{5}$","p10_zeros"),(r"$10^{-6}$","p10_neg_signe")], r"On compte les zéros : il y en a $6$.")
q("p5","p10",1,r"$0{,}001=$", r"$10^{-3}$", [(r"$10^{3}$","p10_neg_signe"),(r"$10^{-2}$","p10_neg_rang"),(r"$10^{-4}$","p10_neg_rang")], r"3 chiffres après la virgule : $10^{-3}$.")
q("p6","p10",2,r"Un milliard s'écrit :", r"$10^{9}$", [(r"$10^{6}$","p10_mots"),(r"$10^{12}$","p10_mots"),(r"$10^{8}$","p10_zeros")], r"Un milliard $=1\,000\,000\,000$ : 9 zéros.")
q("p7","p10",2,r"Un millième s'écrit :", r"$10^{-3}$", [(r"$10^{3}$","p10_neg_signe"),(r"$10^{-6}$","p10_mots"),(r"$10^{-4}$","p10_neg_rang")], r"Un millième $=\frac{1}{1\,000}=0{,}001=10^{-3}$.")
q("p8","p10",2,r"$\dfrac{1}{10^{5}}=$", r"$0{,}000\,01$", [(r"$-100\,000$","p10_neg_signe"),(r"$0{,}000\,001$","p10_neg_rang"),(r"$0{,}0001$","p10_neg_rang")], r"$\frac{1}{10^5}=10^{-5}$ : 5 chiffres après la virgule.")
q("p9","p10",2,r"$0{,}000\,000\,1=$", r"$10^{-7}$", [(r"$10^{-6}$","p10_neg_rang"),(r"$10^{-8}$","p10_neg_rang"),(r"$10^{7}$","p10_neg_signe")], r"7 chiffres après la virgule : $10^{-7}$.")
q("p10","p10",2,r"Le nombre $10^{-4}$ est :", r"positif et plus petit que $1$", [(r"négatif","p10_neg_signe"),(r"plus grand que $1$","p10_neg_signe")], r"$10^{-4}=0{,}0001$ : positif, mais très petit.")
q("p11","p10",3,r"Range dans l'ordre croissant : $10^{-2}$ ; $10^{-5}$ ; $10^{3}$ ; $10^{0}$", r"$10^{-5}<10^{-2}<10^{0}<10^{3}$", [(r"$10^{-2}<10^{-5}<10^{0}<10^{3}$","p10_comp"),(r"$10^{0}<10^{-2}<10^{-5}<10^{3}$","p10_neg_signe"),(r"$10^{-5}<10^{-2}<10^{3}<10^{0}$","p10_zero")], r"$10^{-5}=0{,}00001$, $10^{-2}=0{,}01$, $10^0=1$, $10^3=1\,000$.")
q("p12","p10",3,r"$10^{-1}=$", r"$0{,}1$", [(r"$-10$","p10_neg_signe"),(r"$0{,}01$","p10_neg_rang"),(r"$-1$","p10_neg_signe")], r"$10^{-1}=\frac{1}{10}=0{,}1$.")

# ===================== RÈGLES =====================
q("r1","regles",1,r"$10^{3}\times10^{5}=$", r"$10^{8}$", [(r"$10^{15}$","reg_prod"),(r"$100^{8}$","reg_base"),(r"$20^{8}$","reg_base")], r"Produit : $10^{3+5}=10^{8}$.")
q("r2","regles",1,r"$\dfrac{10^{7}}{10^{2}}=$", r"$10^{5}$", [(r"$10^{9}$","reg_quot"),(r"$10^{3{,}5}$","reg_quot"),(r"$10^{-5}$","reg_quot_ordre")], r"Quotient : $10^{7-2}=10^{5}$.")
q("r3","regles",1,r"$\left(10^{3}\right)^{2}=$", r"$10^{6}$", [(r"$10^{5}$","reg_pp"),(r"$10^{9}$","reg_pp"),(r"$100^{3}$","reg_base")], r"Puissance de puissance : $10^{3\times2}=10^{6}$.")
q("r4","regles",1,r"Pour calculer $10^{n}\times10^{p}$, on :", r"additionne les exposants", [(r"multiplie les exposants","reg_prod"),(r"soustrait les exposants","reg_prod"),(r"multiplie les $10$ entre eux","reg_base")], r"$10^n\times10^p=10^{n+p}$.")
q("r5","regles",2,r"$10^{-4}\times10^{7}=$", r"$10^{3}$", [(r"$10^{-28}$","reg_prod"),(r"$10^{-11}$","reg_signe"),(r"$10^{11}$","reg_signe")], r"$10^{-4+7}=10^{3}$.")
q("r6","regles",2,r"$\dfrac{10^{4}}{10^{-2}}=$", r"$10^{6}$", [(r"$10^{2}$","reg_signe"),(r"$10^{-2}$","reg_quot"),(r"$10^{-6}$","reg_quot_ordre")], r"$10^{4-(-2)}=10^{4+2}=10^{6}$.")
q("r7","regles",2,r"$\left(10^{-2}\right)^{3}=$", r"$10^{-6}$", [(r"$10^{1}$","reg_pp"),(r"$10^{-5}$","reg_pp"),(r"$10^{6}$","reg_signe")], r"$10^{-2\times3}=10^{-6}$.")
q("r8","regles",2,r"$10^{-3}\times10^{-5}=$", r"$10^{-8}$", [(r"$10^{15}$","reg_prod"),(r"$10^{2}$","reg_signe"),(r"$10^{-2}$","reg_signe")], r"$10^{-3+(-5)}=10^{-8}$.")
q("r9","regles",2,r"$\dfrac{10^{2}}{10^{9}}=$", r"$10^{-7}$", [(r"$10^{7}$","reg_quot_ordre"),(r"$10^{11}$","reg_quot"),(r"$10^{-11}$","reg_signe")], r"Haut moins bas : $10^{2-9}=10^{-7}$.")
q("r10","regles",2,r"$10^{3}+10^{2}=$", r"$1\,100$", [(r"$10^{5}$","reg_add"),(r"$10^{6}$","reg_add"),(r"$20^{5}$","reg_add")], r"Pas de règle pour l'addition : $1\,000+100=1\,100$.")
q("r11","regles",3,r"$\dfrac{10^{5}\times10^{-8}}{10^{-2}}=$", r"$10^{-1}$", [(r"$10^{-5}$","reg_signe"),(r"$10^{-38}$","reg_prod"),(r"$10^{1}$","reg_quot_ordre")], r"$10^{5+(-8)}=10^{-3}$, puis $10^{-3-(-2)}=10^{-1}$.")
q("r12","regles",3,r"$\dfrac{\left(10^{3}\times10^{-5}\right)^{2}}{\left(10^{-4}\right)^{3}}=$", r"$10^{8}$", [(r"$10^{-16}$","reg_signe"),(r"$10^{1}$","reg_pp"),(r"$10^{-8}$","reg_quot_ordre")], r"Haut : $(10^{-2})^2=10^{-4}$. Bas : $10^{-12}$. $10^{-4-(-12)}=10^{8}$.")
q("r13","regles",3,r"$\dfrac{10^{-3}}{10^{-7}}=$", r"$10^{4}$", [(r"$10^{-10}$","reg_signe"),(r"$10^{-4}$","reg_quot_ordre"),(r"$10^{21}$","reg_quot")], r"$10^{-3-(-7)}=10^{-3+7}=10^{4}$.")
q("r14","regles",3,r"$10^{2}\times10^{2}\times10^{2}=$", r"$10^{6}$", [(r"$10^{8}$","reg_prod"),(r"$1\,000^{6}$","reg_base"),(r"$30^{6}$","reg_base")], r"$10^{2+2+2}=10^{6}$.")

# ===================== PRÉFIXES =====================
q("x1","prefixes",1,r"Le préfixe kilo correspond à :", r"$10^{3}$", [(r"$10^{-3}$","pre_signe"),(r"$10^{6}$","pre_conf"),(r"$10^{2}$","pre_conf")], r"$1$ km $=1\,000$ m $=10^3$ m.")
q("x2","prefixes",1,r"$1$ mm $=$", r"$10^{-3}$ m", [(r"$10^{3}$ m","pre_signe"),(r"$10^{-2}$ m","pre_conf"),(r"$10^{-6}$ m","pre_conf")], r"milli $=10^{-3}$.")
q("x3","prefixes",1,r"Le préfixe giga (G) vaut :", r"$10^{9}$", [(r"$10^{6}$","pre_conf"),(r"$10^{12}$","pre_conf"),(r"$10^{-9}$","pre_signe")], r"kilo $10^3$, méga $10^6$, <b>giga $10^9$</b>, téra $10^{12}$.")
q("x4","prefixes",1,r"$1$ µs (microseconde) $=$", r"$10^{-6}$ s", [(r"$10^{-3}$ s","pre_conf"),(r"$10^{-9}$ s","pre_conf"),(r"$10^{6}$ s","pre_signe")], r"micro $=10^{-6}$.")
q("x5","prefixes",2,r"$1$ Mo (mégaoctet), c'est :", r"$10^{6}$ octets", [(r"$10^{-3}$ octets","pre_Mm"),(r"$10^{9}$ octets","pre_conf"),(r"$10^{3}$ octets","pre_conf")], r"M majuscule = méga = $10^6$.")
q("x6","prefixes",2,r"Quel préfixe vaut $10^{-9}$ ?", r"nano", [(r"micro","pre_conf"),(r"pico","pre_conf"),(r"giga","pre_signe")], r"milli $10^{-3}$, micro $10^{-6}$, <b>nano $10^{-9}$</b>.")
q("x7","prefixes",2,r"Quel préfixe vaut $10^{12}$ ?", r"téra", [(r"giga","pre_conf"),(r"péta","pre_conf"),(r"pico","pre_signe")], r"giga $10^9$, <b>téra $10^{12}$</b>, péta $10^{15}$.")
q("x8","prefixes",2,r"$5$ cL $=$", r"$5\times10^{-2}$ L", [(r"$5\times10^{2}$ L","pre_signe"),(r"$5\times10^{-3}$ L","pre_conf"),(r"$5\times10^{-1}$ L","pre_conf")], r"centi $=10^{-2}$.")
q("x9","prefixes",3,r"$250$ nm en notation scientifique :", r"$2{,}5\times10^{-7}$ m", [(r"$2{,}5\times10^{-9}$ m","sci_ajust"),(r"$2{,}5\times10^{-11}$ m","sci_ajust"),(r"$2{,}5\times10^{11}$ m","pre_signe")], r"$250\times10^{-9}=2{,}5\times10^{2}\times10^{-9}=2{,}5\times10^{-7}$.")
q("x10","prefixes",3,r"$1$ Go, c'est combien de Mo ?", r"$1\,000$", [(r"$0{,}001$","pre_signe"),(r"$1\,000\,000$","pre_conf"),(r"$100$","pre_conf")], r"$\frac{10^9}{10^6}=10^3=1\,000$.")
q("x11","prefixes",3,r"$1$ mm, c'est combien de µm ?", r"$1\,000$", [(r"$0{,}001$","pre_signe"),(r"$100$","pre_conf"),(r"$1\,000\,000$","pre_conf")], r"$\frac{10^{-3}}{10^{-6}}=10^{-3-(-6)}=10^3$.")
q("x12","prefixes",2,r"Le symbole de méga est :", r"M", [(r"m","pre_Mm"),(r"µ","pre_conf"),(r"G","pre_conf")], r"M majuscule ; m minuscule, c'est milli.")
q("x13","prefixes",3,r"Un atome mesure environ $10^{-10}$ m. Cela fait :", r"$0{,}1$ nm", [(r"$10$ nm","reg_quot_ordre"),(r"$1$ nm","pre_conf"),(r"$0{,}01$ nm","pre_conf")], r"$1$ nm $=10^{-9}$ m. $\frac{10^{-10}}{10^{-9}}=10^{-1}=0{,}1$.")

# ===================== NOTATION SCIENTIFIQUE =====================
q("s1","sci",1,r"$45\,000$ en notation scientifique :", r"$4{,}5\times10^{4}$", [(r"$45\times10^{3}$","sci_a"),(r"$4{,}5\times10^{3}$","sci_compte"),(r"$4{,}5\times10^{-4}$","sci_signe")], r"La virgule saute 4 rangs, et $45\,000$ est grand : $+4$.")
q("s2","sci",1,r"$0{,}0036$ en notation scientifique :", r"$3{,}6\times10^{-3}$", [(r"$3{,}6\times10^{3}$","sci_signe"),(r"$36\times10^{-4}$","sci_a"),(r"$3{,}6\times10^{-2}$","sci_compte")], r"3 rangs, nombre plus petit que 1 : $-3$.")
q("s3","sci",1,r"Lequel est écrit en notation scientifique ?", r"$7{,}2\times10^{-5}$", [(r"$72\times10^{-6}$","sci_a"),(r"$0{,}72\times10^{-4}$","sci_a")], r"Un seul chiffre non nul avant la virgule : $7{,}2$.")
q("s4","sci",1,r"Dans la notation scientifique $a\times10^{n}$, le nombre $a$ vérifie :", r"$1\leqslant a<10$", [(r"$0\lt a\lt 1$","sci_a"),(r"$1\leqslant a\leqslant10$","sci_a"),(r"$a$ est un nombre entier","sci_a")], r"$a$ a un seul chiffre non nul avant la virgule.")
q("s5","sci",2,r"$7\,200\,000=$", r"$7{,}2\times10^{6}$", [(r"$7{,}2\times10^{5}$","sci_compte"),(r"$72\times10^{5}$","sci_a"),(r"$7{,}2\times10^{-6}$","sci_signe")], r"La virgule saute 6 rangs.")
q("s6","sci",2,r"$0{,}000\,08=$", r"$8\times10^{-5}$", [(r"$8\times10^{-4}$","sci_compte"),(r"$8\times10^{5}$","sci_signe"),(r"$0{,}8\times10^{-4}$","sci_a")], r"Le $8$ est au 5<sup>e</sup> rang après la virgule.")
q("s7","sci",2,r"$52\times10^{3}$ en notation scientifique :", r"$5{,}2\times10^{4}$", [(r"$5{,}2\times10^{3}$","sci_ajust"),(r"$5{,}2\times10^{2}$","sci_ajust"),(r"c'est déjà en notation scientifique","sci_a")], r"$52=5{,}2\times10^1$, donc $5{,}2\times10^{1+3}$.")
q("s8","sci",2,r"$0{,}7\times10^{-4}$ en notation scientifique :", r"$7\times10^{-5}$", [(r"$7\times10^{-3}$","sci_ajust"),(r"$7\times10^{-4}$","sci_ajust"),(r"c'est déjà en notation scientifique","sci_a")], r"$0{,}7=7\times10^{-1}$, donc $7\times10^{-1+(-4)}=7\times10^{-5}$.")
q("s9","sci",2,r"$321{,}5=$", r"$3{,}215\times10^{2}$", [(r"$3{,}215\times10^{3}$","sci_compte"),(r"$32{,}15\times10^{1}$","sci_a"),(r"$3{,}215\times10^{-2}$","sci_signe")], r"La virgule saute 2 rangs vers la gauche.")
q("s10","sci",3,r"$1\,230\times10^{-6}$ en notation scientifique :", r"$1{,}23\times10^{-3}$", [(r"$1{,}23\times10^{-9}$","sci_ajust"),(r"$1{,}23\times10^{-6}$","sci_ajust"),(r"$1{,}23\times10^{3}$","sci_signe")], r"$1\,230=1{,}23\times10^{3}$, donc $10^{3+(-6)}=10^{-3}$.")
q("s11","sci",2,r"Le plus grand est :", r"$1{,}2\times10^{5}$", [(r"$9{,}8\times10^{4}$","sci_comp"),(r"ils sont égaux","sci_comp")], r"Exposant $5>4$ : $120\,000>98\,000$.")
q("s12","sci",3,r"Le plus petit est :", r"$8\times10^{-3}$", [(r"$3\times10^{-2}$","sci_neg_comp"),(r"ils sont égaux","sci_comp")], r"$-3<-2$ : $0{,}008<0{,}03$.")
q("s13","sci",3,r"Ordre croissant de $3{,}2\times10^{-2}$ ; $9\times10^{-3}$ ; $1{,}5\times10^{-2}$ :", r"$9\times10^{-3}<1{,}5\times10^{-2}<3{,}2\times10^{-2}$", [(r"$1{,}5\times10^{-2}<3{,}2\times10^{-2}<9\times10^{-3}$","sci_neg_comp"),(r"$3{,}2\times10^{-2}<1{,}5\times10^{-2}<9\times10^{-3}$","sci_neg_comp")], r"$0{,}009<0{,}015<0{,}032$.")
q("s14","sci",1,r"Un nombre plus petit que $1$ a, en notation scientifique, un exposant :", r"négatif", [(r"positif","sci_signe"),(r"égal à $0$","sci_signe")], r"$0{,}05=5\times10^{-2}$.")

# ===================== CALCULS =====================
NS = r' <span class="muted">(notation scientifique)</span>'
q("c1","scicalc",1,r"$(3\times10^{5})\times(2\times10^{4})=$"+NS, r"$6\times10^{9}$", [(r"$6\times10^{20}$","reg_prod"),(r"$5\times10^{9}$","sci_regroup"),(r"$6\times10^{1}$","reg_signe")], r"$(3\times2)\times10^{5+4}=6\times10^{9}$.")
q("c2","scicalc",2,r"$(3\times10^{5})\times(4\times10^{-2})=$"+NS, r"$1{,}2\times10^{4}$", [(r"$12\times10^{3}$","sci_a"),(r"$1{,}2\times10^{3}$","sci_ajust"),(r"$7\times10^{3}$","sci_regroup")], r"$12\times10^{3}=1{,}2\times10^{4}$.")
q("c3","scicalc",1,r"$\dfrac{6\times10^{8}}{2\times10^{3}}=$"+NS, r"$3\times10^{5}$", [(r"$3\times10^{11}$","reg_quot"),(r"$4\times10^{5}$","sci_regroup"),(r"$3\times10^{-5}$","reg_quot_ordre")], r"$\frac62\times10^{8-3}=3\times10^{5}$.")
q("c4","scicalc",2,r"$\dfrac{8\times10^{-3}}{2\times10^{4}}=$"+NS, r"$4\times10^{-7}$", [(r"$4\times10^{1}$","reg_signe"),(r"$4\times10^{7}$","reg_quot_ordre"),(r"$6\times10^{-7}$","sci_regroup")], r"$4\times10^{-3-4}=4\times10^{-7}$.")
q("c5","scicalc",3,r"$\dfrac{5\times10^{-3}\times8\times10^{7}}{2\times10^{2}}=$"+NS, r"$2\times10^{3}$", [(r"$20\times10^{2}$","sci_a"),(r"$2\times10^{2}$","sci_ajust"),(r"$2\times10^{7}$","reg_signe")], r"$\frac{40}{2}\times10^{4-2}=20\times10^{2}=2\times10^{3}$.")
q("c6","scicalc",3,r"$\dfrac{1{,}5\times10^{4}\times4\times10^{-1}}{3\times10^{-2}}=$"+NS, r"$2\times10^{5}$", [(r"$2\times10^{1}$","reg_signe"),(r"$2\times10^{-5}$","reg_quot_ordre"),(r"$6\times10^{5}$","sci_regroup")], r"$\frac{6}{3}\times10^{3-(-2)}=2\times10^{5}$.")
q("c7","scicalc",1,r"Pour calculer $(a\times10^{n})\times(b\times10^{p})$, on :", r"multiplie $a$ et $b$, et additionne $n$ et $p$", [(r"additionne $a$ et $b$, et additionne $n$ et $p$","sci_regroup"),(r"multiplie $a$ et $b$, et multiplie $n$ et $p$","reg_prod")], r"On regroupe : $(a\times b)\times10^{n+p}$.")
q("c8","scicalc",3,r"$(2\times10^{-3})\times(5\times10^{-4})=$"+NS, r"$1\times10^{-6}$", [(r"$10\times10^{-7}$","sci_a"),(r"$1\times10^{-7}$","sci_ajust"),(r"$1\times10^{12}$","reg_prod")], r"$10\times10^{-7}=1\times10^{-6}$.")
q("c9","scicalc",3,r"$\dfrac{3\times10^{2}}{6\times10^{-3}}=$"+NS, r"$5\times10^{4}$", [(r"$0{,}5\times10^{5}$","sci_a"),(r"$5\times10^{5}$","sci_ajust"),(r"$2\times10^{5}$","reg_quot_ordre")], r"$0{,}5\times10^{2-(-3)}=0{,}5\times10^{5}=5\times10^{4}$.")
q("c10","scicalc",2,r"$4\times10^{3}+2\times10^{3}=$", r"$6\times10^{3}$", [(r"$6\times10^{6}$","reg_add"),(r"$8\times10^{6}$","reg_add"),(r"$8\times10^{3}$","sci_regroup")], r"$4\,000+2\,000=6\,000=6\times10^3$.")

# ===================== PROBLÈMES =====================
q("b1","pb",2,r"La lumière parcourt $3\times10^{5}$ km par seconde. Le Soleil est à $1{,}5\times10^{8}$ km. Temps mis par sa lumière pour nous arriver :", r"$500$ s", [(r"$5\,000$ s","sci_ajust"),(r"$2\times10^{-3}$ s","reg_quot_ordre"),(r"$4{,}5\times10^{13}$ s","pb_op")], r"$\frac{1{,}5\times10^8}{3\times10^5}=0{,}5\times10^3=500$ s, soit $8$ min $20$ s.")
q("b2","pb",2,r"Un disque dur de $2$ To. Une photo pèse $4$ Mo. Combien de photos ?", r"$500\,000$", [(r"$0{,}5$","pb_unite"),(r"$500$","pre_conf"),(r"$8\times10^{18}$","pb_op")], r"$\frac{2\times10^{12}}{4\times10^{6}}=0{,}5\times10^{6}=500\,000$.")
q("b3","pb",3,r"Un globule rouge mesure $7$ µm. Combien en faut-il, alignés, pour faire $1$ cm ? (environ)", r"$1\,400$", [(r"$14$","pre_conf"),(r"$140\,000$","pre_conf"),(r"$0{,}0007$","pb_op")], r"$\frac{10^{-2}}{7\times10^{-6}}=\frac{10^4}{7}\approx1\,429$.")
q("b4","pb",2,r"Une clé USB de $64$ Go. Un film pèse $800$ Mo. Combien de films ?", r"$80$", [(r"$8$","sci_ajust"),(r"$800$","sci_ajust"),(r"$0{,}08$","pb_unite")], r"$\frac{6{,}4\times10^{10}}{8\times10^{8}}=0{,}8\times10^{2}=80$.")
q("b5","pb",1,r"La distance Terre–Lune est d'environ $384\,000$ km. En notation scientifique :", r"$3{,}84\times10^{5}$ km", [(r"$3{,}84\times10^{3}$ km","sci_compte"),(r"$384\times10^{3}$ km","sci_a"),(r"$3{,}84\times10^{-5}$ km","sci_signe")], r"La virgule saute 5 rangs.")
q("b6","pb",1,r"Un virus mesure $0{,}000\,000\,1$ m. En notation scientifique :", r"$1\times10^{-7}$ m", [(r"$1\times10^{-6}$ m","sci_compte"),(r"$1\times10^{7}$ m","sci_signe"),(r"$1\times10^{-8}$ m","sci_compte")], r"7 chiffres après la virgule.")
q("b7","pb",2,r"Un cœur bat environ $10^{5}$ fois par jour. En $10^{3}$ jours, combien de battements ?", r"$10^{8}$", [(r"$10^{15}$","reg_prod"),(r"$10^{2}$","pb_op"),(r"$100^{8}$","reg_base")], r"$10^5\times10^3=10^{8}$ : cent millions !")
q("b8","pb",3,r"La Terre compte $8\times10^{9}$ habitants. Si chacun boit $2$ L d'eau par jour, cela fait par jour :", r"$1{,}6\times10^{10}$ L", [(r"$16\times10^{9}$ L","sci_a"),(r"$1{,}6\times10^{9}$ L","sci_ajust"),(r"$4\times10^{9}$ L","pb_op")], r"$16\times10^{9}=1{,}6\times10^{10}$.")
q("b9","pb",3,r"Un processeur fait $3\times10^{9}$ opérations par seconde. En $1$ ms, il en fait :", r"$3\times10^{6}$", [(r"$3\times10^{12}$","pre_signe"),(r"$3\times10^{3}$","pre_conf"),(r"$3\times10^{-27}$","reg_prod")], r"$1$ ms $=10^{-3}$ s : $3\times10^{9}\times10^{-3}=3\times10^{6}$.")
q("b10","pb",2,r"Une feuille fait $0{,}1$ mm d'épaisseur. Une pile de $10^{4}$ feuilles mesure :", r"$1$ m", [(r"$10$ m","pre_conf"),(r"$0{,}1$ m","pre_conf"),(r"$1$ km","pre_conf")], r"$0{,}1$ mm $=10^{-4}$ m ; $10^{-4}\times10^{4}=10^0=1$ m.")

# ===================== RELATIFS =====================
q("e1","rel",1,r"$3^{4}=$", r"$81$", [(r"$12$","rel_fois"),(r"$64$","rel_ordre"),(r"$7$","rel_fois")], r"$3\times3\times3\times3=81$.")
q("e2","rel",1,r"$(-2)^{3}=$", r"$-8$", [(r"$8$","rel_signe"),(r"$-6$","rel_fois"),(r"$6$","rel_fois")], r"$(-2)\times(-2)\times(-2)=-8$ (3 facteurs négatifs : impair).")
q("e3","rel",1,r"$(-3)^{2}=$", r"$9$", [(r"$-9$","rel_signe"),(r"$-6$","rel_fois"),(r"$6$","rel_fois")], r"$(-3)\times(-3)=9$.")
q("e4","rel",1,r"$-3^{2}=$", r"$-9$", [(r"$9$","rel_par"),(r"$6$","rel_fois"),(r"$-6$","rel_fois")], r"Sans parenthèses : $-(3\times3)=-9$.")
q("e5","rel",1,r"$5^{0}=$", r"$1$", [(r"$0$","rel_zero"),(r"$5$","rel_zero")], r"$a^0=1$.")
q("e6","rel",1,r"$7^{1}=$", r"$7$", [(r"$1$","rel_zero"),(r"$0$","rel_zero")], r"$a^1=a$.")
q("e7","rel",2,r"$2^{-3}=$", r"$\frac18$", [(r"$-8$","rel_inv"),(r"$-6$","rel_fois"),(r"$-\frac18$","rel_inv")], r"$2^{-3}=\frac{1}{2^3}=\frac18$.")
q("e8","rel",2,r"$5^{-2}=$", r"$\frac{1}{25}$", [(r"$-25$","rel_inv"),(r"$-10$","rel_fois"),(r"$\frac{1}{10}$","rel_fois")], r"$\frac{1}{5^2}=\frac1{25}=0{,}04$.")
q("e9","rel",2,r"Sans calculer, le signe de $(-7)^{11}$ est :", r"négatif", [(r"positif","rel_signe"),(r"impossible à savoir sans calculer","rel_signe")], r"11 facteurs négatifs : impair, donc négatif.")
q("e10","rel",2,r"Sans calculer, le signe de $(-4)^{20}$ est :", r"positif", [(r"négatif","rel_signe"),(r"impossible à savoir sans calculer","rel_signe")], r"20 est pair : positif.")
q("e11","rel",2,r"$(-1)^{2027}=$", r"$-1$", [(r"$1$","rel_signe"),(r"$-2\,027$","rel_fois")], r"2027 est impair.")
q("e12","rel",3,r"$2\times3^{2}-(2\times3)^{2}=$", r"$-18$", [(r"$0$","rel_prio"),(r"$-24$","rel_fois"),(r"$18$","rel_prio")], r"$2\times9-6^2=18-36=-18$.")
q("e13","rel",3,r"$(-2)^{3}+(-3)^{2}=$", r"$1$", [(r"$-17$","rel_signe"),(r"$17$","rel_signe"),(r"$-1$","rel_signe")], r"$-8+9=1$.")
q("e14","rel",3,r"$(-2)^{-2}=$", r"$\frac14$", [(r"$-4$","rel_inv"),(r"$-\frac14$","rel_signe"),(r"$4$","rel_inv")], r"$\frac{1}{(-2)^2}=\frac14$.")
q("e15","rel",2,r"$\left(\dfrac23\right)^{2}=$", r"$\frac49$", [(r"$\frac43$","rel_frac"),(r"$\frac29$","rel_frac"),(r"$\frac46$","rel_fois")], r"$\frac{2^2}{3^2}=\frac49$.")
q("e16","rel",3,r"$10^{0}+2^{0}+(-5)^{0}=$", r"$3$", [(r"$0$","rel_zero"),(r"$7$","rel_zero"),(r"$1$","rel_zero")], r"$1+1+1=3$.")

# ===================== RACINES =====================
q("q1","racine",1,r"$\sqrt{49}=$", r"$7$", [(r"$24{,}5$","rac_moitie"),(r"$-7$","rac_neg"),(r"$2\,401$","rac_carre")], r"$7^2=49$ et $7\geqslant0$.")
q("q2","racine",1,r"$\sqrt{144}=$", r"$12$", [(r"$72$","rac_moitie"),(r"$14$","rac_carres"),(r"$12$ et $-12$","rac_neg")], r"$12^2=144$.")
q("q3","racine",1,r"Dans $\sqrt{17}$, le nombre $17$ s'appelle :", r"le radicande", [(r"le radical","rac_vocab"),(r"l'exposant","rac_vocab"),(r"la base","rac_vocab")], r"Le nombre sous le radical est le radicande.")
q("q4","racine",1,r"Le symbole $\sqrt{\ }$ s'appelle :", r"le radical", [(r"le radicande","rac_vocab"),(r"la racine carrée","rac_vocab")], r"$\sqrt{\ }$ : le radical.")
q("q5","racine",1,r"$\left(\sqrt{7}\right)^{2}=$", r"$7$", [(r"$49$","rac_carre"),(r"$\sqrt7$","rac_carre"),(r"$14$","rac_carre")], r"$\left(\sqrt a\right)^2=a$.")
q("q6","racine",2,r"$\sqrt{0{,}25}=$", r"$0{,}5$", [(r"$0{,}05$","rac_rang"),(r"$0{,}125$","rac_moitie"),(r"$5$","rac_rang")], r"$0{,}5^2=0{,}25$.")
q("q7","racine",2,r"$\sqrt{0{,}09}=$", r"$0{,}3$", [(r"$0{,}03$","rac_rang"),(r"$0{,}045$","rac_moitie"),(r"$3$","rac_rang")], r"$0{,}3^2=0{,}09$.")
q("q8","racine",2,r"$\sqrt{-4}$ :", r"n'existe pas", [(r"$-2$","rac_neg"),(r"$2$","rac_neg"),(r"$-16$","rac_neg")], r"Aucun carré n'est négatif.")
q("q9","racine",2,r"Encadre $\sqrt{30}$ :", r"$5<\sqrt{30}<6$", [(r"$15<\sqrt{30}<16$","rac_moitie"),(r"$4<\sqrt{30}<5$","rac_encadre"),(r"$6<\sqrt{30}<7$","rac_encadre")], r"$25<30<36$.")
q("q10","racine",2,r"$\sqrt{16+9}=$", r"$5$", [(r"$7$","rac_somme"),(r"$12{,}5$","rac_moitie"),(r"$25$","rac_carre")], r"$\sqrt{25}=5$.")
q("q11","racine",3,r"$\sqrt{36}+\sqrt{64}$ et $\sqrt{36+64}$ valent :", r"$14$ et $10$", [(r"$14$ et $14$","rac_somme"),(r"$10$ et $10$","rac_somme"),(r"$50$ et $50$","rac_moitie")], r"$6+8=14$ ; $\sqrt{100}=10$.")
q("q12","racine",3,r"Encadre $\sqrt{70}$ :", r"$8<\sqrt{70}<9$", [(r"$35<\sqrt{70}<36$","rac_moitie"),(r"$7<\sqrt{70}<8$","rac_encadre"),(r"$9<\sqrt{70}<10$","rac_encadre")], r"$64<70<81$.")
q("q13","racine",3,r"$\sqrt{10\,000}=$", r"$100$", [(r"$5\,000$","rac_moitie"),(r"$1\,000$","rac_rang"),(r"$10$","rac_rang")], r"$100^2=10\,000$.")
q("q14","racine",3,r"Quel nombre positif a pour carré $2$ ?", r"$\sqrt2$", [(r"$1$","rac_moitie"),(r"$4$","rac_carre"),(r"aucun","rac_neg")], r"Par définition, $\left(\sqrt2\right)^2=2$.")
q("q15","racine",2,r"$\sqrt{81}\times\sqrt{81}=$", r"$81$", [(r"$9$","rac_carre"),(r"$6\,561$","rac_carre"),(r"$18$","rac_carre")], r"$9\times9=81$ (c'est $\left(\sqrt{81}\right)^2$).")

VF = [
 (r"$10^{-3}$ est un nombre négatif", False, "p10_neg_signe", r"$10^{-3}=0{,}001$ : positif."),
 (r"$10^{0}=0$", False, "p10_zero", r"$10^0=1$."),
 (r"$10^{6}=1\,000\,000$", True, "p10_zeros", r"6 zéros."),
 (r"$0{,}0001=10^{-4}$", True, "p10_neg_rang", r"4 chiffres après la virgule."),
 (r"$10^{3}=30$", False, "p10_mult", r"$10^3=1\,000$."),
 (r"$10^{3}\times10^{4}=10^{12}$", False, "reg_prod", r"On additionne : $10^{7}$."),
 (r"$\dfrac{10^{5}}{10^{-2}}=10^{7}$", True, "reg_signe", r"$5-(-2)=7$."),
 (r"$\left(10^{2}\right)^{5}=10^{7}$", False, "reg_pp", r"On multiplie : $10^{10}$."),
 (r"$10^{2}+10^{3}=10^{5}$", False, "reg_add", r"$100+1\,000=1\,100$."),
 (r"$10^{-4}\times10^{4}=1$", True, "reg_signe", r"$10^{0}=1$."),
 (r"$\dfrac{10^{3}}{10^{8}}=10^{5}$", False, "reg_quot_ordre", r"Haut moins bas : $10^{-5}$."),
 (r"$1$ km $=10^{3}$ m", True, "pre_conf", r"kilo $=10^3$."),
 (r"$1$ Mo $=10^{-3}$ octet", False, "pre_Mm", r"M = méga $=10^6$."),
 (r"nano $=10^{-9}$", True, "pre_conf", r"milli, micro, nano : $-3$, $-6$, $-9$."),
 (r"$1$ µm $=10^{-3}$ m", False, "pre_conf", r"micro $=10^{-6}$."),
 (r"$45\times10^{3}$ est en notation scientifique", False, "sci_a", r"$45\geqslant10$ : on écrit $4{,}5\times10^4$."),
 (r"$0{,}005=5\times10^{-3}$", True, "sci_compte", r"3 rangs."),
 (r"$3\times10^{-2}<8\times10^{-3}$", False, "sci_neg_comp", r"$0{,}03>0{,}008$."),
 (r"$2{,}5\times10^{4}>9{,}9\times10^{3}$", True, "sci_comp", r"L'exposant $4>3$."),
 (r"$(2\times10^{3})\times(4\times10^{5})=8\times10^{8}$", True, "sci_regroup", r"$2\times4=8$ et $3+5=8$."),
 (r"$(5\times10^{2})\times(4\times10^{3})=2\times10^{5}$", False, "sci_ajust", r"$20\times10^{5}=2\times10^{6}$."),
 (r"$2^{3}=6$", False, "rel_fois", r"$2\times2\times2=8$."),
 (r"$(-5)^{2}=25$", True, "rel_signe", r"Exposant pair."),
 (r"$-5^{2}=25$", False, "rel_par", r"$-5^2=-25$."),
 (r"$(-2)^{5}$ est négatif", True, "rel_signe", r"5 est impair."),
 (r"$3^{-1}=-3$", False, "rel_inv", r"$3^{-1}=\frac13$."),
 (r"$a^{0}=1$ pour tout nombre $a$ non nul", True, "rel_zero", r"C'est la définition."),
 (r"$\sqrt{16}=8$", False, "rac_moitie", r"$\sqrt{16}=4$."),
 (r"$\sqrt{9}=3$ ou $-3$", False, "rac_neg", r"Une racine carrée est positive : $3$."),
 (r"$\left(\sqrt{5}\right)^{2}=5$", True, "rac_carre", r"$\left(\sqrt a\right)^2=a$."),
 (r"$\sqrt{9+16}=7$", False, "rac_somme", r"$\sqrt{25}=5$."),
 (r"$\sqrt{0{,}04}=0{,}2$", True, "rac_rang", r"$0{,}2^2=0{,}04$."),
 (r"$7<\sqrt{50}<8$", True, "rac_encadre", r"$49<50<64$."),
 (r"$\sqrt{-9}=-3$", False, "rac_neg", r"$\sqrt{-9}$ n'existe pas."),
]

TROUVE = [
 {"titre": r"Écrire $A=\dfrac{10^{5}\times10^{-8}}{10^{-2}}$ sous la forme $10^n$", "lignes": [r"$A=\dfrac{10^{5+(-8)}}{10^{-2}}$", r"$A=\dfrac{10^{-3}}{10^{-2}}$", r"$A=10^{-3-2}$", r"$A=10^{-5}$"], "faute": 2, "err": "reg_signe", "corr": r"$10^{-3-(-2)}=10^{-3+2}=10^{-1}$."},
 {"titre": r"Écrire $B=10^{4}\times\left(10^{3}\right)^{2}$ sous la forme $10^n$", "lignes": [r"$B=10^{4}\times10^{5}$", r"$B=10^{9}$"], "faute": 0, "err": "reg_pp", "corr": r"$\left(10^3\right)^2=10^{6}$, donc $B=10^{10}$."},
 {"titre": r"$38\,500$ en notation scientifique", "lignes": [r"La virgule se place après le $3$ : $3{,}85$", r"On a déplacé la virgule de $4$ rangs", r"Grand nombre, donc exposant négatif : $3{,}85\times10^{-4}$"], "faute": 2, "err": "sci_signe", "corr": r"Grand nombre → exposant <b>positif</b> : $3{,}85\times10^{4}$."},
 {"titre": r"Calculer $C=(4\times10^{-3})\times(5\times10^{7})$", "lignes": [r"$C=(4\times5)\times10^{-3+7}$", r"$C=20\times10^{4}$", r"$C=2\times10^{4}$"], "faute": 2, "err": "sci_ajust", "corr": r"$20=2\times10^1$ : $C=2\times10^{5}$."},
 {"titre": r"Calculer $D=\dfrac{9\times10^{6}}{3\times10^{-2}}$", "lignes": [r"$D=\dfrac93\times\dfrac{10^{6}}{10^{-2}}$", r"$D=3\times10^{6+2}$", r"$D=3\times10^{4}$"], "faute": 2, "err": "reg_signe", "corr": r"$6+2=8$ : $D=3\times10^{8}$."},
 {"titre": r"$64$ Go de vidéos de $800$ Mo : combien de vidéos ?", "lignes": [r"$64$ Go $=64\times10^{9}$ octets $=6{,}4\times10^{10}$ octets", r"$800$ Mo $=800\times10^{6}$ octets $=8\times10^{8}$ octets", r"$\dfrac{6{,}4\times10^{10}}{8\times10^{8}}=0{,}8\times10^{2}$", r"Il y a $8$ vidéos"], "faute": 3, "err": "sci_ajust", "corr": r"$0{,}8\times10^2=80$ vidéos."},
 {"titre": r"Calculer $E=(-2)^{3}+3\times2^{2}$", "lignes": [r"$E=-8+3\times4$", r"$E=-8+12$", r"$E=-20$"], "faute": 2, "err": "rel_signe", "corr": r"$-8+12=4$."},
 {"titre": r"Calculer $F=-3^{2}+(-3)^{2}$", "lignes": [r"$F=9+9$", r"$F=18$"], "faute": 0, "err": "rel_par", "corr": r"$-3^2=-9$ : $F=-9+9=0$."},
 {"titre": r"Calculer $G=2^{-2}+5^{0}$", "lignes": [r"$2^{-2}=-4$", r"$5^0=1$", r"$G=-3$"], "faute": 0, "err": "rel_inv", "corr": r"$2^{-2}=\frac14$, donc $G=\frac54=1{,}25$."},
 {"titre": r"Encadrer $\sqrt{55}$", "lignes": [r"$49<55<64$", r"donc $\sqrt{49}<\sqrt{55}<\sqrt{64}$", r"donc $7<\sqrt{55}<9$"], "faute": 2, "err": "rac_encadre", "corr": r"$\sqrt{64}=8$ : $7<\sqrt{55}<8$."},
 {"titre": r"Vrai ou faux : $\sqrt{36+64}=\sqrt{36}+\sqrt{64}$", "lignes": [r"$\sqrt{36+64}=\sqrt{100}=10$", r"$\sqrt{36}+\sqrt{64}=6+8=14$", r"donc c'est vrai"], "faute": 2, "err": "rac_somme", "corr": r"$10\neq14$ : c'est <b>faux</b>."},
 {"titre": r"Calculer $H=\sqrt{0{,}09}+\left(\sqrt{11}\right)^{2}$", "lignes": [r"$\sqrt{0{,}09}=0{,}03$", r"$\left(\sqrt{11}\right)^2=11$", r"$H=11{,}03$"], "faute": 0, "err": "rac_rang", "corr": r"$\sqrt{0{,}09}=0{,}3$, donc $H=11{,}3$."},
]

# ---------- contrôles
ids = set()
for d in Q:
    assert d["id"] not in ids, d["id"]; ids.add(d["id"])
    assert d["ch"] in {c[0] for c in CHAPTERS}
    texts = [d["good"]] + [b[0] for b in d["bad"]]
    assert len(set(texts)) == len(texts), d["id"]
    for _, e in d["bad"]:
        assert e in ERRORS, (d["id"], e)
for s in VF: assert s[2] in ERRORS, s
for t in TROUVE: assert t["err"] in ERRORS and 0 <= t["faute"] < len(t["lignes"])

data = {
  "chapters": [{"id": a, "lang": "fr", "titre": b, "formule": c, "essentiel": ESSENTIALS[a]} for a, b, c in CHAPTERS],
  "errors": {k: {"titre": v[0], "diag": v[1], "methode": v[2]} for k, v in ERRORS.items()},
  "questions": [{**d, "good": d["good"].replace(r"\frac", r"\dfrac"), "bad": [[t.replace(r"\frac", r"\dfrac"), e] for t, e in d["bad"]]} for d in Q],
  "vf": [{"s": s, "v": v, "err": e, "e": x} for s, v, e, x in VF],
  "trouve": TROUVE,
}
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "public/js/data.js")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("// Généré par tools/build_data.py — ne pas modifier à la main\nwindow.DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
from collections import Counter
print(len(Q), "questions", dict(Counter(d["ch"] for d in Q)), len(ERRORS), "erreurs", len(VF), "vrai/faux", len(TROUVE), "trouve")
