import * as theme from './theme.js';
import { el, esc } from './ui.js';
import { pret } from './charts.js';
import { calculer, valider } from './compute.js';
import * as vAccueil from './vue-accueil.js';
import * as vSemaine from './vue-semaine.js';
import * as vChance from './vue-chance.js';
import * as vTendances from './vue-tendances.js';
import * as vJoueurs from './vue-joueurs.js';
import * as vDonnees from './vue-donnees.js';

const ROUTES = [
  { motif: /^#\/?$/, cle: 'accueil', titre: 'Tableau de bord', vue: vAccueil },
  { motif: /^#\/semaine(?:\/(\d+))?$/, cle: 'semaine', titre: 'Bilan de la semaine', vue: vSemaine },
  { motif: /^#\/chance$/, cle: 'chance', titre: 'Chance', vue: vChance },
  { motif: /^#\/tendances$/, cle: 'tendances', titre: 'Tendances', vue: vTendances },
  { motif: /^#\/joueurs(?:\/(.+))?$/, cle: 'joueurs', titre: 'Joueurs', vue: vJoueurs },
  { motif: /^#\/donnees$/, cle: 'donnees', titre: 'Données', vue: vDonnees },
];
const NAV = [
  ['#/', 'accueil', 'Tableau de bord'],
  ['#/semaine', 'semaine', 'Bilan de la semaine'],
  ['#/chance', 'chance', 'Chance'],
  ['#/tendances', 'tendances', 'Tendances'],
  ['#/joueurs', 'joueurs', 'Joueurs'],
  ['#/donnees', 'donnees', 'Données'],
];

const racine = document.querySelector('#app');
let modele = null;

function coquille(route) {
  const L = modele.ligue;
  racine.innerHTML = '';
  const top = el(`<header class="topbar"><div class="topbar-in">
      <a class="brand" href="#/"><span class="puck" aria-hidden="true"></span>
        <span><b>${esc(L.nom || 'Ligue fantasy')}</b><small>Saison ${esc(L.saison || '')} · statistiques et chance</small></span></a>
      <div class="tools"></div>
      <nav class="nav" aria-label="Sections">${NAV.map(
        ([h, cle, nom]) => `<a href="${h}" class="${route.cle === cle ? 'on' : ''}">${nom}</a>`
      ).join('')}</nav>
    </div></header>`);
  top.querySelector('.tools').appendChild(theme.palette());
  racine.appendChild(top);
  const main = el(`<main></main>`);
  racine.appendChild(main);
  const maj = L.misAJour ? new Date(L.misAJour + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  racine.appendChild(
    el(`<footer class="foot">Données mises à jour le ${esc(maj)} · source : Yahoo Fantasy · ${modele.numeros.length} semaine(s) sur ${L.semaines || 24}</footer>`)
  );
  return main;
}

function trouver() {
  const h = decodeURIComponent(location.hash || '#/');
  for (const r of ROUTES) {
    const m = h.match(r.motif);
    if (m) return { ...r, param: m[1] };
  }
  return { ...ROUTES[0], param: undefined };
}

let enCours = null;
function afficher({ garderDefilement = false } = {}) {
  const route = trouver();
  const y = window.scrollY;
  const main = coquille(route);
  document.title = `${route.titre} · ${modele.ligue.nom || 'Ligue fantasy'}`;
  enCours = route;
  route.vue.rendre(main, modele, route.param);
  if (garderDefilement) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
}

function erreur(titre, details = []) {
  racine.innerHTML = '';
  racine.appendChild(
    el(`<main><section class="panel erreur"><div class="body"><h3>${esc(titre)}</h3>
      ${details.length ? `<ul>${details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
      <p class="note">Corrige data/ligue.json puis recharge la page.</p></div></section></main>`)
  );
}

async function demarrer() {
  let db;
  try {
    const r = await fetch('data/ligue.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    db = await r.json();
  } catch (e) {
    return erreur('Impossible de lire data/ligue.json', [String(e.message || e)]);
  }
  const pb = valider(db);
  if (pb.length) return erreur('Le fichier de données contient des erreurs', pb);
  modele = calculer(db);
  await pret();
  window.addEventListener('hashchange', () => afficher());
  theme.surChangement(() => afficher({ garderDefilement: true }));
  afficher();
}

demarrer();
