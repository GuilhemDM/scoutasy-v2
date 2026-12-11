import { el, esc, lienJoueur, tableTriable, panneau, teinte, classeSigne } from './ui.js';
import { fmt, bilan } from './compute.js';

export function rendre(hote, m) {
  const L = m.ligue;
  const total = L.semaines || 24;
  hote.appendChild(hero(m, total));
  if (!m.numeros.length) {
    hote.appendChild(el(`<section class="panel"><div class="empty"><strong>Aucune semaine saisie</strong>Les statistiques apparaîtront avec la première semaine.</div></section>`));
    return;
  }
  const st = el(`<div class="stack"></div>`);
  st.appendChild(faits(m));
  st.appendChild(classement(m));
  st.appendChild(derniere(m));
  hote.appendChild(st);
}

function hero(m, total) {
  const n = m.numeros.length;
  const top = m.classement.slice(0, 3);
  const maj = m.ligue.misAJour ? new Date(m.ligue.misAJour + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }) : '';
  return el(`<section class="hero fade-in">
    <div>
      <div class="eyebrow">Saison ${esc(m.ligue.saison || '')}</div>
      <h2>Tableau de bord</h2>
      <div class="week"><b>${m.derniere ?? 0}</b> / ${total} semaines jouées</div>
      <div class="progress" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${total}"><i style="width:${(n / total) * 100}%"></i></div>
      <div class="maj">${maj ? `Mis à jour le ${esc(maj)}` : ''}</div>
    </div>
    <div class="podium">${top
      .map(
        (j, i) => `<a class="seat${i === 0 ? ' first' : ''}" href="${lienJoueur(j.nom)}">
          <div class="rank">${i + 1}${i === 0 ? 'er' : 'e'}</div>
          <div class="name">${esc(j.nom)}</div>
          <div class="team">${esc(j.equipe)}</div>
          <div class="rec">${fmt.fiche(j)}</div>
          <div class="sub">${fmt.n1(j.totalReel)} pts pour · chance ${fmt.s1(j.chanceV)} V</div>
        </a>`
      )
      .join('')}</div>
  </section>`);
}

function carte(titre, r, unite, detail, lien = true) {
  if (!r) return '';
  const cls = r.valeur > 0 ? 'pos' : r.valeur < 0 ? 'neg' : '';
  const tag = lien ? 'a' : 'div';
  return `<${tag} class="fact ${cls}" ${lien ? `href="${lienJoueur(r.joueur)}"` : ''}>
    <div class="k">${titre}</div>
    <div class="who">${esc(r.joueur)}</div>
    <div class="v ${classeSigne(r.valeur)}">${fmt.s1(r.valeur)}<small>${unite}</small></div>
    <div class="d">${detail}</div>
  </${tag}>`;
}

function faits(m) {
  const r = m.resume;
  const p = panneau('Faits saillants de la saison', 'chance = écart entre les points réels et les projections de Yahoo');
  p.appendChild(
    el(`<div class="body"><div class="facts">
      ${carte('Plus chanceux de la saison', r.plusChanceux, 'pts', 'au-dessus de ses projections, au total')}
      ${carte('Moins chanceux de la saison', r.moinsChanceux, 'pts', 'sous ses projections, au total')}
      ${carte('Plus de victoires de chance', r.plusVictoiresChance, 'V', 'victoires de plus que ses scores le méritent')}
      ${carte('Moins de victoires de chance', r.moinsVictoiresChance, 'V', 'victoires de moins que ses scores le méritent')}
      ${carte('Plus chanceux face aux adversaires', r.plusChanceuxAdv, 'pts / sem', 'ses adversaires jouent sous leur projection contre lui')}
      ${carte('Moins chanceux face aux adversaires', r.moinsChanceuxAdv, 'pts / sem', 'ses adversaires se surpassent contre lui')}
      ${carte('Meilleure semaine vs projection', r.meilleureSemaine, 'pts', `semaine ${r.meilleureSemaine.semaine}`)}
      ${carte('Pire semaine vs projection', r.pireSemaine, 'pts', `semaine ${r.pireSemaine.semaine}`)}
    </div></div>`)
  );
  return p;
}

function classement(m) {
  const p = panneau('Classement', 'clique sur un joueur pour sa fiche · clique un en-tête pour trier');
  const cols = [
    { cle: 'position', libelle: '#', num: false, classe: 'rank', rendu: (j) => j.position },
    {
      cle: 'nom',
      libelle: 'Joueur',
      classe: 'name',
      rendu: (j) => `${esc(j.nom)}<small>${esc(j.equipe)}</small>`,
    },
    { cle: 'fiche', libelle: 'Fiche', ctr: true, valeur: (j) => j.V + j.N / 2 + j.totalReel / 1e6, rendu: (j) => `<b>${fmt.fiche(j)}</b>` },
    { cle: 'totalReel', libelle: 'Pts pour', num: true, rendu: (j) => fmt.n1(j.totalReel), titre: 'Total des points réels' },
    { cle: 'ptsContre', libelle: 'Pts contre', num: true, rendu: (j) => fmt.n1(j.ptsContre), titre: 'Total des points marqués par ses adversaires' },
    {
      cle: 'ecartTotal',
      libelle: 'Écart vs proj.',
      num: true,
      titre: 'Total réel − total prévu',
      rendu: (j) => `<span class="delta" style="${teinte(j.ecartTotal, maxAbs(m, 'ecartTotal'))}">${fmt.s1(j.ecartTotal)}</span>`,
    },
    { cle: 'pctTCT', libelle: '% tous c. tous', num: true, rendu: (j) => fmt.pct(j.pctTCT), titre: 'Part des autres équipes battues chaque semaine' },
    {
      cle: 'chanceV',
      libelle: 'V. de chance',
      num: true,
      titre: 'Victoires réelles − victoires attendues',
      rendu: (j) => `<span class="delta" style="${teinte(j.chanceV, maxAbs(m, 'chanceV'))}">${fmt.s1(j.chanceV)}</span>`,
    },
  ];
  p.appendChild(
    tableTriable(m.classement, cols, {
      triInitial: 'position',
      sensInitial: 1,
      surClic: (j) => (location.hash = lienJoueur(j.nom)),
      classeLigne: (j) => (j.position <= 3 ? 'top' : ''),
    })
  );
  return p;
}

export function maxAbs(m, cle) {
  return Math.max(...m.joueurs.map((j) => Math.abs(j[cle] ?? 0)), 1e-9);
}

function derniere(m) {
  const b = bilan(m, m.derniere);
  const p = panneau(`Semaine ${m.derniere}`, 'les faits marquants');
  const lignes = b.message.split('\n').slice(1);
  const body = el(`<div class="body">
    <ul class="faits-liste">${lignes.map((l) => `<li>${surligner(l)}</li>`).join('')}</ul>
    <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
      <a class="btn accent" href="#/semaine/${m.derniere}">Bilan complet et message à partager</a>
    </div></div>`);
  p.appendChild(body);
  return p;
}

// Met en gras le libellé « Xxx : » au début de chaque ligne.
function surligner(l) {
  const i = l.indexOf(' : ');
  return i > 0 ? `<b>${esc(l.slice(0, i))}</b> : ${esc(l.slice(i + 3))}` : esc(l);
}
