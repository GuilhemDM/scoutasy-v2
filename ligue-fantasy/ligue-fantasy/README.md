# Ligue de hockey fantasy

Statistiques de la ligue : classement, chance, tendances, fiches des joueurs et
bilan hebdomadaire. Site entièrement statique (HTML, CSS et JavaScript natif en
modules ES), sans build et sans serveur. Il se dépose tel quel sur GitHub Pages.

## Mettre le site en ligne

1. Crée un dépôt GitHub public, par exemple `ligue-fantasy`.
2. Dépose le contenu de ce dossier à la racine du dépôt (`index.html`, `assets/`, `data/`, `.nojekyll`).
3. Dans le dépôt : **Settings → Pages → Source : Deploy from a branch**, branche `main`, dossier `/ (root)`.
4. Une minute plus tard, le site répond sur `https://<ton-compte>.github.io/ligue-fantasy/`.

## Mise à jour hebdomadaire

Tout vient d'un seul fichier : `data/ligue.json`. Pour ajouter une semaine :

1. Remplace `data/ligue.json` par la nouvelle version.
2. Mets à jour `"misAJour"` (date affichée en bas de page).
3. `git commit` + `git push` : GitHub Pages redéploie tout seul.

```bash
git add data/ligue.json
git commit -m "Semaine 11"
git push
```

Format d'une semaine (les 6 matchs, points réels et projections des deux équipes,
dans le même ordre que `"equipes"`) :

```json
{ "semaine": 11, "matchs": [
  { "equipes": ["Guilhem", "Simone"], "reel": [133.60, 140.80], "prevu": [141.51, 130.32] },
  ...
] }
```

Les noms doivent être exactement ceux de la liste `"joueurs"`. Si le fichier
contient une erreur (joueur inconnu, joueur absent ou présent deux fois dans une
semaine, nombre manquant), le site affiche la liste des problèmes au lieu des
statistiques, donc rien de faux n'est publié.

## Les statistiques

- **Écart** = points réels − projection Yahoo. « Plus chanceux de la saison » = plus gros écart total.
- **Tous contre tous** : chaque semaine, combien des 11 autres équipes ton score aurait battues.
  **Victoires attendues** = somme de (équipes battues ÷ 11). **Victoires de chance** = victoires réelles − attendues.
- **Victoire volée** : victoire avec un score dans la moitié inférieure de la semaine (7e à 12e).
  **Défaite cruelle** : défaite avec un score dans le top 4.
- **Effet des adversaires** : moyenne de « −(réel − projection) » de tes adversaires. Positif = ils ont joué sous leur projection contre toi.
  **Chance totale** = ta performance moyenne vs projection + effet des adversaires.
- **Constance** : écart-type de tes points réels (rang 1 = le plus régulier).
- **Classement** : victoires, puis points pour.

## Organisation des fichiers

```
index.html                 page unique, routage par ancre (#/semaine, #/chance…)
data/ligue.json            joueurs et résultats (le seul fichier à mettre à jour)
assets/app.css             thèmes, typographie, composants
assets/app.js              chargement des données, routeur, bandeau
assets/compute.js          moteur de statistiques (aucune dépendance au DOM)
assets/charts.js           mise en page commune des graphiques Plotly
assets/theme.js            thèmes de couleur (mémorisés dans le navigateur)
assets/ui.js               petits utilitaires (tableaux triables, panneaux…)
assets/vue-*.js            une vue par onglet
assets/vendor/             Plotly.js (version « cartesian », licence MIT), inclus pour ne dépendre d'aucun CDN
```

## Travailler en local

Les modules ES et `fetch` ne fonctionnent pas depuis `file://`, il faut un petit serveur :

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```
