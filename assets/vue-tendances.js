import { el, esc, panneau, comment, segment } from './ui.js';
import { fmt } from './compute.js';
import { dessiner, couleurs, echelleDivergente, echelleSequentielle } from './charts.js';

// vedettes : nom → case de couleur (0 à 11). La couleur suit le joueur : retirer
// quelqu'un ne repeint pas les autres. Cases 0-7 = 8 teintes ; 8-11 = mêmes teintes en pointillé.
const etat = { vedettes: null, courbe: 'rang', carte: 'ecart' };
const TEINTES = 8;
const estVedette = (nom) => etat.vedettes.has(nom);
const caseDe = (nom) => etat.vedettes.get(nom);
const couleurDe = (c, nom) => c.s[caseDe(nom) % TEINTES];
const pointille = (nom) => caseDe(nom) >= TEINTES;

export function rendre(hote, m) {
  hote.appendChild(
    el(`<div class="page-head"><div><h2>Tendances</h2>
      <p>L'évolution semaine par semaine. Choisis les joueurs à mettre en vedette (de un à tous les 12) : les autres restent en gris pour le contexte.</p></div></div>`)
  );
  if (!m.numeros.length) return;
  if (!etat.vedettes) etat.vedettes = new Map(m.classement.slice(0, 3).map((j, i) => [j.nom, i]));
  const st = el(`<div class="stack"></div>`);
  const nuage = puissance(m);
  const evo = evolution(m, nuage.trace);
  st.appendChild(evo.panneau);
  st.appendChild(nuage.panneau);
  st.appendChild(carteChaleur(m));
  hote.appendChild(st);
}

// ------------------------------------------------------------------ sélection des vedettes
function selecteur(m, surChange) {
  const n = el(`<div class="pills"></div>`);
  function dessinerPills() {
    const c = couleurs();
    n.innerHTML = m.classement
      .map((j) => {
        const on = estVedette(j.nom);
        const col = on ? couleurDe(c, j.nom) : '';
        const dash = on && pointille(j.nom);
        const style = !on ? '' : dash ? `style="border-color:${col};color:${col}"` : `style="background:${col};border-color:${col};color:#fff"`;
        return `<button type="button" class="pill${on ? ' on' : ''}${dash ? ' dash' : ''}" data-nom="${esc(j.nom)}" ${style}>${esc(j.nom)}</button>`;
      })
      .join('');
  }
  n.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nom]');
    if (!b) return;
    basculer(b.dataset.nom);
    dessinerPills();
    surChange();
  });
  dessinerPills();
  n.rafraichir = dessinerPills;
  return n;
}

function basculer(nom) {
  if (etat.vedettes.has(nom)) return etat.vedettes.delete(nom);
  const prises = new Set(etat.vedettes.values());
  let k = 0;
  while (prises.has(k)) k++;
  etat.vedettes.set(nom, k);
}

function toutSelectionner(m, tous) {
  etat.vedettes.clear();
  if (tous) m.classement.forEach((j, i) => etat.vedettes.set(j.nom, i));
}

// ------------------------------------------------------------------ courbes d'évolution
const COURBES = [
  { id: 'rang', nom: 'Rang de la semaine' },
  { id: 'chance', nom: 'Victoires de chance cumulées' },
  { id: 'points', nom: 'Points réels' },
];

function evolution(m, apresChange = () => {}) {
  const p = panneau('Évolution semaine par semaine');
  const ctrl = el(`<div class="controls"></div>`);
  const sel = selecteur(m, () => {
    trace();
    apresChange();
  });
  ctrl.appendChild(segment(COURBES, etat.courbe, (id) => {
    etat.courbe = id;
    trace();
  }));
  const lbl = el(`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="lbl">En vedette :</span></div>`);
  lbl.appendChild(sel);
  const raccourcis = el(`<div class="pills"><button type="button" class="pill" data-tous="1">Tous</button><button type="button" class="pill" data-tous="0">Aucun</button></div>`);
  raccourcis.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tous]');
    if (!b) return;
    toutSelectionner(m, b.dataset.tous === '1');
    sel.rafraichir();
    trace();
    apresChange();
  });
  lbl.appendChild(raccourcis);
  ctrl.appendChild(lbl);
  p.appendChild(ctrl);
  const box = el(`<div class="body"><div class="chart tall"></div></div>`);
  p.appendChild(box);
  p.appendChild(
    comment(`<p><b>Rang de la semaine</b> : chaque semaine, les 12 scores réels sont classés de 1 (meilleur) à 12.</p>
      <p><b>Victoires de chance cumulées</b> : victoires réelles − victoires attendues, additionnées semaine après semaine. Au-dessus de 0, le joueur a gagné plus que ses scores le méritaient.</p>
      <p>Survole une ligne grise pour voir de qui il s'agit ; clique dessus pour la mettre en vedette.</p>`)
  );
  const noeud = box.querySelector('.chart');

  function valeurs(j) {
    if (etat.courbe === 'rang') return j.parties.map((x) => x.rang);
    if (etat.courbe === 'points') return j.parties.map((x) => x.reel);
    return j.evolution.map((x) => x.chance);
  }

  function trace() {
    const c = couleurs();
    const x = m.numeros.map((w) => `S${w}`);
    const fond = [];
    const devant = [];
    for (const j of m.classement) {
      const vedette = estVedette(j.nom);
      const y = valeurs(j);
      const xs = j.parties.map((pp) => `S${pp.semaine}`);
      const hover =
        etat.courbe === 'rang'
          ? '<b>%{fullData.name}</b> · %{x}<br>Rang %{y} sur 12<extra></extra>'
          : etat.courbe === 'points'
          ? '<b>%{fullData.name}</b> · %{x}<br>%{y:.2f} pts<extra></extra>'
          : '<b>%{fullData.name}</b> · %{x}<br>Chance cumulée : %{y:+.2f} V<extra></extra>';
      if (!vedette) {
        fond.push({ type: 'scatter', mode: 'lines', name: j.nom, x: xs, y, line: { color: c.muted, width: 1.5, shape: 'linear' }, hovertemplate: hover, showlegend: false });
      } else {
        const col = couleurDe(c, j.nom);
        const beaucoup = etat.vedettes.size > 6;
        devant.push({
          type: 'scatter',
          mode: beaucoup ? 'lines+markers' : 'lines+markers+text',
          name: j.nom,
          x: xs,
          y,
          line: { color: col, width: beaucoup ? 2.5 : 3.5, dash: pointille(j.nom) ? 'dash' : 'solid' },
          marker: { size: beaucoup ? 7 : 9, color: col, symbol: pointille(j.nom) ? 'diamond' : 'circle', line: { color: c.surface, width: 2 } },
          text: y.map((_, i) => (i === y.length - 1 ? `  ${j.nom}` : '')),
          textposition: 'middle right',
          textfont: { color: col, size: 13, family: c.sans },
          cliponaxis: false,
          hovertemplate: hover,
          showlegend: beaucoup,
        });
      }
    }
    const legende = etat.vedettes.size > 6;
    const rang = etat.courbe === 'rang';
    // Ordre de légende = ordre du classement ; vedettes tracées dans l'ordre des cases.
    devant.sort((a, b) => caseDe(a.name) - caseDe(b.name));
    dessiner(noeud, [...fond, ...devant], {
      margin: { l: 8, r: legende ? 8 : 90, t: 10, b: 30 },
      showlegend: legende,
      legend: { orientation: 'v', x: 1.01, y: 1, xanchor: 'left', font: { color: c.ink, size: 12 } },
      xaxis: { categoryorder: 'array', categoryarray: x, showgrid: false, range: [-0.3, x.length - 0.7] },
      yaxis: rang
        ? { autorange: 'reversed', dtick: 1, range: [12.5, 0.5], title: { text: 'Rang (1 = meilleur score)' } }
        : etat.courbe === 'points'
        ? { title: { text: 'Points réels' } }
        : { title: { text: 'Victoires de chance cumulées' }, zeroline: true, zerolinewidth: 2, zerolinecolor: c.inkSoft },
      hovermode: 'closest',
    });
    // Survol : la ligne grise survolée s'assombrit le temps du survol.
    noeud.removeAllListeners?.('plotly_hover');
    noeud.removeAllListeners?.('plotly_unhover');
    noeud.removeAllListeners?.('plotly_click');
    const nFond = fond.length;
    noeud.on('plotly_hover', (ev) => {
      const i = ev.points[0].curveNumber;
      if (i < nFond) window.Plotly.restyle(noeud, { 'line.color': c.ink, 'line.width': 2.5 }, [i]);
    });
    noeud.on('plotly_unhover', (ev) => {
      const i = ev.points[0].curveNumber;
      if (i < nFond) window.Plotly.restyle(noeud, { 'line.color': c.muted, 'line.width': 1.5 }, [i]);
    });
    noeud.on('plotly_click', (ev) => {
      const nom = ev.points[0].data.name;
      basculer(nom);
      sel.rafraichir();
      trace();
      apresChange();
    });
  }
  requestAnimationFrame(trace);
  return { panneau: p };
}

// ------------------------------------------------------------------ puissance vs constance
function puissance(m) {
  const p = panneau('Puissance vs constance', 'chaque point est une équipe');
  const box = el(`<div class="body"><div class="chart tall"></div></div>`);
  p.appendChild(box);
  p.appendChild(
    comment(`<p>Horizontal : moyenne des points réels par semaine (à droite = plus fort). Vertical : écart-type des points d'une semaine à l'autre (en haut = plus imprévisible). Les lignes pointillées sont les moyennes de la ligue.</p>`)
  );
  function trace() {
    const c = couleurs();
    const js = m.joueurs.filter((j) => j.ecartType !== null);
    const mx = js.reduce((a, j) => a + j.ptsMoyens, 0) / js.length;
    const my = js.reduce((a, j) => a + j.ecartType, 0) / js.length;
    const xs = js.map((j) => j.ptsMoyens);
    const ys = js.map((j) => j.ecartType);
    const pad = (t, f) => [Math.min(...t) - f, Math.max(...t) + f];
    const [x0, x1] = pad(xs, 3);
    const [y0, y1] = pad(ys, 2);
    const coin = (x, y, t, ax, ay) => ({
      x, y, text: t, showarrow: false, xanchor: ax, yanchor: ay,
      font: { size: 11.5, color: c.inkSoft }, opacity: 0.85,
    });
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'scatter',
          mode: 'markers+text',
          x: xs,
          y: ys,
          text: js.map((j) => j.nom),
          textposition: positions(xs, ys),
          textfont: { color: c.ink, size: 12.5 },
          customdata: js.map((j) => [fmt.fiche(j), j.rangConstance]),
          marker: {
            color: js.map((j) => (estVedette(j.nom) ? couleurDe(c, j.nom) : c.inkSoft)),
            size: js.map((j) => (estVedette(j.nom) ? 17 : 12)),
            symbol: js.map((j) => (estVedette(j.nom) && pointille(j.nom) ? 'diamond' : 'circle')),
            line: { color: c.surface, width: 2 },
          },
          hovertemplate: '<b>%{text}</b> (%{customdata[0]})<br>Moyenne : %{x:.1f} pts/sem<br>Écart-type : %{y:.1f} pts · constance %{customdata[1]}e<extra></extra>',
          cliponaxis: false,
        },
      ],
      {
        margin: { l: 8, r: 14, t: 16, b: 30 },
        xaxis: { title: { text: 'Points réels moyens par semaine  →  plus fort' }, range: [x0, x1], zeroline: false },
        yaxis: { title: { text: 'Écart-type  ↑  plus imprévisible' }, range: [y0, y1], zeroline: false },
        shapes: [
          { type: 'line', x0: mx, x1: mx, y0, y1, line: { color: c.inkSoft, width: 1, dash: 'dot' } },
          { type: 'line', x0, x1, y0: my, y1: my, line: { color: c.inkSoft, width: 1, dash: 'dot' } },
        ],
        annotations: [
          coin(x1, y0, 'Fort et régulier', 'right', 'bottom'),
          coin(x1, y1, 'Fort mais imprévisible', 'right', 'top'),
          coin(x0, y0, 'Faible mais régulier', 'left', 'bottom'),
          coin(x0, y1, 'Faible et imprévisible', 'left', 'top'),
        ],
      }
    );
  }
  requestAnimationFrame(trace);
  return { panneau: p, trace };
}

// Étiquette au-dessus du point, sauf si un voisin proche est plus haut : alors en dessous.
function positions(xs, ys) {
  const ex = (Math.max(...xs) - Math.min(...xs)) / 12;
  const ey = (Math.max(...ys) - Math.min(...ys)) / 10;
  return xs.map((x, i) =>
    xs.some((x2, k) => k !== i && Math.abs(x2 - x) < ex && ys[k] > ys[i] && ys[k] - ys[i] < ey * 1.6) ? 'bottom center' : 'top center'
  );
}

// ------------------------------------------------------------------ carte de chaleur
const CARTES = [
  { id: 'ecart', nom: 'Écart vs projection', div: true, unite: 'pts', f: (x) => x.ecart, aide: 'Points réels − projection. Vert = au-dessus de sa projection.' },
  { id: 'adv', nom: 'Effet de l’adversaire', div: true, unite: 'pts', f: (x) => x.effetAdv, aide: '− (réel − projection) de l’adversaire. Vert = l’adversaire a joué sous sa projection (chanceux).' },
  { id: 'rang', nom: 'Rang de la semaine', div: false, inverse: true, unite: '', f: (x) => x.rang, aide: 'Rang du score réel parmi les 12 (1 = meilleur).' },
  { id: 'battus', nom: 'Équipes battues', div: false, unite: '/ 11', f: (x) => x.battus, aide: 'Combien des 11 autres équipes ce score aurait battues (tous contre tous).' },
  { id: 'points', nom: 'Points réels', div: false, unite: 'pts', f: (x) => x.reel, aide: 'Points réels de la semaine.' },
];

function carteChaleur(m) {
  const p = panneau('Carte de chaleur', 'joueurs × semaines');
  const ctrl = el(`<div class="controls"></div>`);
  const aide = el(`<span class="note"></span>`);
  ctrl.appendChild(segment(CARTES, etat.carte, (id) => {
    etat.carte = id;
    trace();
  }));
  ctrl.appendChild(aide);
  p.appendChild(ctrl);
  const box = el(`<div class="body"><div class="chart tall"></div></div>`);
  p.appendChild(box);
  function trace() {
    const c = couleurs();
    const def = CARTES.find((x) => x.id === etat.carte);
    aide.textContent = def.aide;
    const js = [...m.classement].reverse(); // 1er en haut
    const x = m.numeros.map((w) => `S${w}`);
    const z = js.map((j) => m.numeros.map((w) => (m.lignes[w][j.nom] ? def.f(m.lignes[w][j.nom]) : null)));
    const adv = js.map((j) => m.numeros.map((w) => (m.lignes[w][j.nom] ? m.lignes[w][j.nom].adv : '')));
    const plat = z.flat().filter((v) => v !== null);
    // Amplitude robuste (95e centile) : une semaine extrême ne délave pas toute la carte.
    const abs = plat.map(Math.abs).sort((a, b) => a - b);
    const amp = abs[Math.floor(abs.length * 0.95)] || 1;
    const trace = {
      type: 'heatmap',
      x,
      y: js.map((j) => j.nom),
      z,
      customdata: adv,
      xgap: 2,
      ygap: 2,
      colorscale: def.div ? echelleDivergente(c) : def.inverse ? [[0, c.mark], [1, c.neutre]] : echelleSequentielle(c),
      zmid: def.div ? 0 : undefined,
      zmin: def.div ? -amp : undefined,
      zmax: def.div ? amp : undefined,
      texttemplate: def.id === 'rang' || def.id === 'battus' ? '%{z}' : '%{z:.0f}',
      textfont: { size: 11 },
      hovertemplate: `<b>%{y}</b> · %{x}<br>${def.nom} : %{z:.2f} ${def.unite}<br>Adversaire : %{customdata}<extra></extra>`,
      colorbar: { thickness: 10, outlinewidth: 0, tickfont: { color: c.inkSoft, size: 11 }, len: 0.9 },
    };
    dessiner(box.querySelector('.chart'), [trace], {
      margin: { l: 8, r: 8, t: 8, b: 30 },
      xaxis: { showgrid: false, side: 'bottom', tickfont: { color: c.ink } },
      yaxis: { showgrid: false, tickfont: { color: c.ink, size: 12.5 } },
    });
  }
  requestAnimationFrame(trace);
  return p;
}
