import { el, esc, lienJoueur, panneau, teinte, segment } from './ui.js';
import { fmt } from './compute.js';
import { resultat } from './vue-semaine.js';

const VUES = [
  { id: 'reel', nom: 'Points réels' },
  { id: 'prevu', nom: 'Projections' },
  { id: 'ecart', nom: 'Écart' },
  { id: 'adv', nom: 'Adversaires' },
  { id: 'res', nom: 'Résultats' },
  { id: 'battus', nom: 'Équipes battues' },
  { id: 'effet', nom: 'Effet adversaire' },
];
const etat = { vue: 'reel' };

export function rendre(hote, m) {
  hote.appendChild(
    el(`<div class="page-head"><div><h2>Données</h2>
      <p>Toutes les données brutes, joueur par joueur et semaine par semaine (l'équivalent des onglets Ligue, Adversaires, Écarts hebdo et Tous contre tous du fichier Excel).</p></div></div>`)
  );
  if (!m.numeros.length) return;
  const p = panneau('Tableau joueur × semaine');
  const ctrl = el(`<div class="controls"></div>`);
  const dl = el(`<button class="btn ghost sm" type="button">Télécharger en CSV</button>`);
  ctrl.appendChild(segment(VUES, etat.vue, (id) => {
    etat.vue = id;
    dessiner();
  }));
  ctrl.appendChild(dl);
  p.appendChild(ctrl);
  const corps = el(`<div class="body flush"></div>`);
  p.appendChild(corps);
  hote.appendChild(p);

  let csv = [];
  function dessiner() {
    const v = etat.vue;
    const ws = m.numeros;
    const cell = (j, w) => m.lignes[w][j];
    const amp = (f) => Math.max(...ws.flatMap((w) => m.noms.map((n) => (cell(n, w) ? Math.abs(f(cell(n, w))) : 0))), 1e-9);
    const ampE = amp((x) => x.ecart);
    const ampA = amp((x) => x.effetAdv);
    const extra = {
      reel: [['Total', (j) => fmt.n2(j.totalReel), (j) => j.totalReel]],
      prevu: [['Total', (j) => fmt.n2(j.totalPrevu), (j) => j.totalPrevu]],
      ecart: [
        ['Total', (j) => fmt.s2(j.ecartTotal), (j) => j.ecartTotal],
        ['Meilleure', (j) => `${fmt.s2(j.meilleureSemaine?.ecart)} <span class="note">S${j.meilleureSemaine?.semaine}</span>`, (j) => j.meilleureSemaine?.ecart],
        ['Pire', (j) => `${fmt.s2(j.pireSemaine?.ecart)} <span class="note">S${j.pireSemaine?.semaine}</span>`, (j) => j.pireSemaine?.ecart],
      ],
      adv: [],
      res: [['Fiche', (j) => fmt.fiche(j), (j) => fmt.fiche(j)]],
      battus: [
        ['Total', (j) => fmt.n1(j.attendues * 11), (j) => j.attendues * 11],
        ['%', (j) => fmt.pct(j.pctTCT), (j) => j.pctTCT],
      ],
      effet: [['Moyenne', (j) => fmt.s2(j.indiceAdv), (j) => j.indiceAdv]],
    }[v];
    const rendu = (x) => {
      if (!x) return '<td class="cell future">—</td>';
      if (v === 'reel') return `<td class="cell">${fmt.n2(x.reel)}</td>`;
      if (v === 'prevu') return `<td class="cell">${fmt.n2(x.prevu)}</td>`;
      if (v === 'ecart') return `<td class="cell" style="${teinte(x.ecart, ampE)}">${fmt.s1(x.ecart)}</td>`;
      if (v === 'effet') return `<td class="cell" style="${teinte(x.effetAdv, ampA)}">${fmt.s1(x.effetAdv)}</td>`;
      if (v === 'adv') return `<td class="cell">${esc(x.adv)}</td>`;
      if (v === 'res') return `<td class="cell">${resultat(x.res)}</td>`;
      if (v === 'battus') return `<td class="cell" style="background:color-mix(in srgb, var(--mark) ${Math.round((x.battus / 11) * 55)}%, var(--surface));${x.battus >= 7 ? 'color:#fff' : ''}">${fmt.n1(x.battus).replace(',0', '')}</td>`;
      return '<td></td>';
    };
    const brut = (x) =>
      !x ? '' : { reel: x.reel, prevu: x.prevu, ecart: x.ecart, effet: x.effetAdv, adv: x.adv, res: x.res === 1 ? 'V' : x.res === 0 ? 'D' : 'N', battus: x.battus }[v];
    corps.innerHTML = `<div class="table-wrap"><table class="grid-table">
      <thead><tr><th class="name">Joueur</th>${ws.map((w) => `<th><a href="#/semaine/${w}" style="text-decoration:none">S${w}</a></th>`).join('')}${extra
        .map(([t]) => `<th class="num">${t}</th>`)
        .join('')}</tr></thead>
      <tbody>${m.joueurs
        .map(
          (j) => `<tr><td class="name"><a href="${lienJoueur(j.nom)}" style="text-decoration:none">${esc(j.nom)}</a></td>${ws
            .map((w) => rendu(cell(j.nom, w)))
            .join('')}${extra.map(([, f]) => `<td class="tot num">${f(j)}</td>`).join('')}</tr>`
        )
        .join('')}</tbody></table></div>`;
    csv = [
      ['Joueur', ...ws.map((w) => `S${w}`), ...extra.map(([t]) => t)],
      ...m.joueurs.map((j) => [j.nom, ...ws.map((w) => brut(cell(j.nom, w))), ...extra.map(([, , f]) => f(j))]),
    ];
  }
  dl.addEventListener('click', () => {
    const txt = csv
      .map((r) => r.map((x) => (typeof x === 'number' ? String(Math.round(x * 100) / 100).replace('.', ',') : `"${String(x ?? '').replace(/"/g, '""')}"`)).join(';'))
      .join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }));
    a.download = `ligue-${etat.vue}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  dessiner();
  hote.appendChild(
    el(`<p class="note" style="margin-top:14px">Les données viennent du fichier <code>data/ligue.json</code> du dépôt. Chaque semaine contient les 6 matchs avec les points réels et les projections des deux équipes.</p>`)
  );
}
