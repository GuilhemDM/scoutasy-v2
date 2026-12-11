import { el, esc, lienJoueur, panneau, teinte, tableTriable, classeSigne } from './ui.js';
import { fmt } from './compute.js';
import { dessiner, couleurs } from './charts.js';
import { resultat } from './vue-semaine.js';

export function rendre(hote, m, param) {
  const nom = m.parNom[param] ? param : m.classement[0]?.nom;
  hote.appendChild(
    el(`<div class="page-head"><div><h2>Fiches des joueurs</h2>
      <p>Toutes les statistiques d'un joueur, son parcours semaine par semaine et le journal de ses matchs.</p></div></div>`)
  );
  hote.appendChild(
    el(`<div class="pills" style="margin-bottom:18px">${m.classement
      .map((j) => `<a class="pill${j.nom === nom ? ' on' : ''}" href="${lienJoueur(j.nom)}" style="text-decoration:none">${esc(j.nom)}</a>`)
      .join('')}</div>`)
  );
  if (!nom) return;
  const j = m.parNom[nom];
  const st = el(`<div class="stack"></div>`);
  st.appendChild(entete(m, j));
  const g = el(`<div class="grid two"></div>`);
  g.appendChild(scores(m, j));
  g.appendChild(cumul(m, j));
  st.appendChild(g);
  st.appendChild(journal(m, j));
  hote.appendChild(st);
}

function kpi(v, k, cls = '') {
  return `<div class="kpi"><div class="v ${cls}">${v}</div><div class="k">${k}</div></div>`;
}

function entete(m, j) {
  const p = el(`<section class="panel fade-in"></section>`);
  p.appendChild(
    el(`<div class="player-head">
      <div><div class="big">${esc(j.nom)}</div><div class="team">${esc(j.equipe)}</div></div>
      <div class="badge"><b>${fmt.fiche(j)}</b><span>${fmt.ordinal(j.position)} au classement</span></div>
    </div>`)
  );
  const ms = j.meilleureSemaine;
  const ps = j.pireSemaine;
  p.appendChild(
    el(`<div class="kpis">
      ${kpi(fmt.n1(j.totalReel), 'points pour')}
      ${kpi(fmt.n1(j.ptsMoyens), 'points par semaine')}
      ${kpi(fmt.n1(j.ptsContre), 'points contre')}
      ${kpi(fmt.s1(j.ecartTotal), 'écart total vs projections', classeSigne(j.ecartTotal))}
      ${kpi(fmt.pct(j.pctTCT), 'fiche tous contre tous')}
      ${kpi(fmt.n1(j.attendues), 'victoires attendues')}
      ${kpi(fmt.s1(j.chanceV), 'victoires de chance', classeSigne(j.chanceV))}
      ${kpi(fmt.s2(j.indiceAdv), 'effet des adversaires / sem', classeSigne(j.indiceAdv))}
      ${kpi(fmt.s2(j.chanceTotale), 'chance totale / sem', classeSigne(j.chanceTotale))}
      ${kpi(`${fmt.n1(j.ecartType)} <small style="font-size:13px;font-weight:500">pts</small>`, `écart-type · ${fmt.ordinal(j.rangConstance)} plus constant`)}
      ${kpi(`${j.volees} / ${j.cruelles}`, 'victoires volées / défaites cruelles')}
      ${kpi(ms ? `${fmt.s1(ms.ecart)} <small style="font-size:13px;font-weight:500">S${ms.semaine}</small>` : '—', 'meilleure semaine vs projection', 'pos-t')}
      ${kpi(ps ? `${fmt.s1(ps.ecart)} <small style="font-size:13px;font-weight:500">S${ps.semaine}</small>` : '—', 'pire semaine vs projection', 'neg-t')}
    </div>`)
  );
  return p;
}

function scores(m, j) {
  const p = panneau('Scores semaine par semaine', 'barre = son score · losange = sa projection · trait = adversaire');
  const box = el(`<div class="body"><div class="chart"></div></div>`);
  p.appendChild(box);
  requestAnimationFrame(() => {
    const c = couleurs();
    const x = j.parties.map((pp) => `S${pp.semaine}`);
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'bar',
          name: 'Son score',
          x,
          y: j.parties.map((pp) => pp.reel),
          marker: { color: j.parties.map((pp) => (pp.res === 1 ? c.mark : c.mark2)), cornerradius: 4 },
          customdata: j.parties.map((pp) => [pp.adv, pp.advReel, pp.res === 1 ? 'Victoire' : pp.res === 0 ? 'Défaite' : 'Nul', pp.prevu, pp.ecart]),
          hovertemplate: '<b>%{x} · %{customdata[2]}</b><br>Score : %{y:.2f} (proj. %{customdata[3]:.2f}, %{customdata[4]:+.2f})<br>Contre %{customdata[0]} : %{customdata[1]:.2f}<extra></extra>',
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Projection',
          x,
          y: j.parties.map((pp) => pp.prevu),
          marker: { symbol: 'diamond', size: 10, color: c.accent, line: { color: c.surface, width: 1.5 } },
          hoverinfo: 'skip',
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Adversaire',
          x,
          y: j.parties.map((pp) => pp.advReel),
          marker: { symbol: 'line-ew-open', size: 22, color: c.ink, line: { width: 2.5, color: c.ink } },
          hoverinfo: 'skip',
        },
      ],
      {
        margin: { l: 8, r: 8, t: 34, b: 26 },
        yaxis: { title: { text: 'Points' }, rangemode: 'tozero' },
        xaxis: { showgrid: false },
        bargap: 0.35,
      }
    );
  });
  p.appendChild(el(`<div class="note" style="padding:0 18px 14px">Barre foncée = victoire, barre pâle = défaite.</div>`));
  return p;
}

function cumul(m, j) {
  const p = panneau('Victoires réelles vs attendues', 'cumulées au fil de la saison');
  const box = el(`<div class="body"><div class="chart"></div></div>`);
  p.appendChild(box);
  requestAnimationFrame(() => {
    const c = couleurs();
    const x = j.evolution.map((e) => `S${e.semaine}`);
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Victoires attendues',
          x,
          y: j.evolution.map((e) => e.attendues),
          line: { color: c.inkSoft, width: 2, dash: 'dash', shape: 'linear' },
          hovertemplate: 'Attendues : %{y:.2f}<extra></extra>',
        },
        {
          type: 'scatter',
          mode: 'lines+markers',
          name: 'Victoires réelles',
          x,
          y: j.evolution.map((e) => e.victoires),
          line: { color: c.s[0], width: 3, shape: 'hv' },
          marker: { size: 7, color: c.s[0] },
          fill: 'tonexty',
          fillcolor: 'rgba(127,127,127,0.12)',
          hovertemplate: 'Réelles : %{y}<extra></extra>',
        },
      ],
      {
        margin: { l: 8, r: 8, t: 34, b: 26 },
        yaxis: { title: { text: 'Victoires cumulées' }, rangemode: 'tozero' },
        xaxis: { showgrid: false },
        hovermode: 'x unified',
      }
    );
  });
  const dernier = j.evolution[j.evolution.length - 1];
  p.appendChild(
    el(`<div class="note" style="padding:0 18px 14px">Écart actuel : <b class="${classeSigne(dernier?.chance)}">${fmt.s2(dernier?.chance)} victoire(s)</b> par rapport à ce que ses scores méritent.</div>`)
  );
  return p;
}

function journal(m, j) {
  const p = panneau('Journal des matchs');
  const mx = Math.max(...j.parties.map((x) => Math.abs(x.ecart)), 1e-9);
  const mx2 = Math.max(...j.parties.map((x) => Math.abs(x.effetAdv)), 1e-9);
  const cols = [
    { cle: 'semaine', libelle: 'Sem.', classe: 'rank', rendu: (x) => `<a href="#/semaine/${x.semaine}" style="text-decoration:none">S${x.semaine}</a>` },
    { cle: 'adv', libelle: 'Adversaire', classe: 'name', rendu: (x) => `<a href="${lienJoueur(x.adv)}" style="text-decoration:none">${esc(x.adv)}</a>` },
    { cle: 'res', libelle: 'Rés.', ctr: true, rendu: (x) => resultat(x.res) },
    { cle: 'reel', libelle: 'Score', num: true, rendu: (x) => `<b>${fmt.n2(x.reel)}</b> – ${fmt.n2(x.advReel)}` },
    { cle: 'prevu', libelle: 'Sa projection', num: true, rendu: (x) => fmt.n2(x.prevu) },
    { cle: 'ecart', libelle: 'Son écart', num: true, rendu: (x) => `<span class="delta" style="${teinte(x.ecart, mx)}">${fmt.s2(x.ecart)}</span>` },
    { cle: 'effetAdv', libelle: 'Effet adv.', num: true, titre: '− (réel − projection) de l’adversaire', rendu: (x) => `<span class="delta" style="${teinte(x.effetAdv, mx2)}">${fmt.s2(x.effetAdv)}</span>` },
    { cle: 'rang', libelle: 'Rang sem.', num: true, rendu: (x) => `${x.rang}<span class="note"> / 12</span>` },
    { cle: 'battus', libelle: 'Battus', num: true, titre: 'Équipes que ce score aurait battues (sur 11)', rendu: (x) => fmt.n1(x.battus).replace(',0', '') },
    {
      cle: 'tag',
      libelle: '',
      trier: false,
      rendu: (x) => (x.volee ? '<span class="pill" style="cursor:default">victoire volée</span>' : x.cruelle ? '<span class="pill" style="cursor:default">défaite cruelle</span>' : ''),
    },
  ];
  p.appendChild(tableTriable(j.parties, cols, { triInitial: 'semaine', sensInitial: -1 }));
  return p;
}
