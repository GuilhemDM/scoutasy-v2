import { el, esc, lienJoueur, panneau, teinte, tableTriable, comment, segment } from './ui.js';
import { fmt } from './compute.js';
import { dessiner, couleurs } from './charts.js';
import { maxAbs } from './vue-accueil.js';

const etat = { tri: 'chance' };

export function rendre(hote, m) {
  hote.appendChild(
    el(`<div class="page-head"><div><h2>Chance</h2>
      <p>Qui gagne plus (ou moins) que ses scores le méritent, et pourquoi : sa propre performance face aux projections, ou celle de ses adversaires.</p></div></div>`)
  );
  if (!m.numeros.length) return;
  const st = el(`<div class="stack"></div>`);
  st.appendChild(victoires(m));
  st.appendChild(origine(m));
  st.appendChild(tableau(m));
  hote.appendChild(st);
}

function victoires(m) {
  const sel = segment(
    [
      { id: 'chance', nom: 'Trier par chance' },
      { id: 'victoires', nom: 'Trier par victoires' },
    ],
    etat.tri,
    (id) => {
      etat.tri = id;
      trace();
    }
  );
  const p = panneau('Victoires réelles vs victoires attendues', '', sel);
  const box = el(`<div class="body"><div class="chart"></div></div>`);
  p.appendChild(box);
  p.appendChild(
    comment(`<p><b>Victoires attendues</b> : chaque semaine, on compte combien des 11 autres équipes ton score aurait battues (tous contre tous), divisé par 11. On additionne sur la saison.</p>
      <p><b>Victoires de chance</b> = victoires réelles − victoires attendues. Une barre foncée plus haute que la pâle : tu as gagné plus que tes scores le méritaient.</p>`)
  );
  function trace() {
    const c = couleurs();
    const js = [...m.joueurs].sort((a, b) =>
      etat.tri === 'chance' ? b.chanceV - a.chanceV : b.V - a.V || b.attendues - a.attendues
    );
    const x = js.map((j) => j.nom);
    const cd = js.map((j) => [fmt.s1(j.chanceV), fmt.fiche(j)]);
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'bar',
          name: 'Victoires réelles',
          x,
          y: js.map((j) => j.V + j.N / 2),
          customdata: cd,
          marker: { color: c.mark, cornerradius: 4 },
          hovertemplate: '<b>%{x}</b> (%{customdata[1]})<br>Victoires réelles : %{y}<br>Chance : %{customdata[0]} V<extra></extra>',
        },
        {
          type: 'bar',
          name: 'Victoires attendues',
          x,
          y: js.map((j) => j.attendues),
          customdata: cd,
          marker: { color: c.mark2, cornerradius: 4 },
          hovertemplate: '<b>%{x}</b><br>Victoires attendues : %{y:.2f}<br>Chance : %{customdata[0]} V<extra></extra>',
        },
      ],
      {
        barmode: 'group',
        bargap: 0.3,
        bargroupgap: 0.08,
        margin: { l: 8, r: 8, t: 34, b: 8 },
        yaxis: { title: { text: 'Victoires' }, dtick: 1, rangemode: 'tozero' },
        xaxis: { showgrid: false, tickfont: { color: c.ink, size: 12 } },
        transition: { duration: 350, easing: 'cubic-in-out' },
      }
    );
  }
  requestAnimationFrame(trace);
  return p;
}

function origine(m) {
  const p = panneau("D'où vient la chance ?", 'en points par semaine · trié par chance totale');
  const box = el(`<div class="body"><div class="chart tall"></div></div>`);
  p.appendChild(box);
  p.appendChild(
    comment(`<p><b>Ta performance</b> (bleu) : ta moyenne de points réels − projection, par semaine.</p>
      <p><b>Effet des adversaires</b> (orange) : moyenne de « − (réel − projection) » de tes adversaires. Positif = ils ont joué sous leur projection contre toi.</p>
      <p><b>Chance totale</b> (losange) = la somme des deux : ton avantage net moyen par match par rapport aux projections des deux équipes.</p>`)
  );
  requestAnimationFrame(() => {
    const c = couleurs();
    const js = [...m.joueurs].sort((a, b) => a.chanceTotale - b.chanceTotale); // meilleur en haut
    const y = js.map((j) => j.nom);
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'bar',
          orientation: 'h',
          name: 'Ta performance vs projection',
          y,
          x: js.map((j) => j.ecartMoyen),
          marker: { color: c.s[0], cornerradius: 3 },
          hovertemplate: '<b>%{y}</b><br>Sa performance : %{x:+.2f} pts/sem<extra></extra>',
        },
        {
          type: 'bar',
          orientation: 'h',
          name: 'Effet des adversaires',
          y,
          x: js.map((j) => j.indiceAdv),
          marker: { color: c.s[1], cornerradius: 3 },
          hovertemplate: '<b>%{y}</b><br>Effet des adversaires : %{x:+.2f} pts/sem<extra></extra>',
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Chance totale',
          y,
          x: js.map((j) => j.chanceTotale),
          marker: { symbol: 'diamond', size: 12, color: c.ink, line: { color: c.surface, width: 2 } },
          hovertemplate: '<b>%{y}</b><br>Chance totale : %{x:+.2f} pts/sem<extra></extra>',
        },
      ],
      {
        barmode: 'relative',
        bargap: 0.32,
        margin: { l: 8, r: 14, t: 34, b: 30 },
        xaxis: { title: { text: 'Points par semaine (positif = chanceux)' }, zeroline: true, zerolinewidth: 2, zerolinecolor: c.inkSoft },
        yaxis: { showgrid: false, tickfont: { color: c.ink, size: 12.5 } },
        hovermode: 'y unified',
      }
    );
  });
  return p;
}

function tableau(m) {
  const p = panneau('Tableau de la chance', 'clique un en-tête pour trier');
  const t = (cle) => (j) => `<span class="delta" style="${teinte(j[cle], maxAbs(m, cle))}">${cle === 'chanceV' ? fmt.s1(j[cle]) : fmt.s2(j[cle])}</span>`;
  const cols = [
    { cle: 'nom', libelle: 'Joueur', classe: 'name', rendu: (j) => esc(j.nom) },
    { cle: 'fiche', libelle: 'Fiche', ctr: true, valeur: (j) => j.V + j.N / 2, rendu: (j) => fmt.fiche(j) },
    { cle: 'attendues', libelle: 'V. attendues', num: true, rendu: (j) => fmt.n1(j.attendues) },
    { cle: 'chanceV', libelle: 'V. de chance', num: true, rendu: t('chanceV') },
    { cle: 'pctTCT', libelle: '% tous c. tous', num: true, rendu: (j) => fmt.pct(j.pctTCT) },
    { cle: 'volees', libelle: 'V. volées', num: true, titre: 'Victoire avec un score dans la moitié inférieure de la semaine (7e à 12e)', rendu: (j) => j.volees },
    { cle: 'cruelles', libelle: 'D. cruelles', num: true, titre: 'Défaite avec un score dans le top 4 de la semaine', rendu: (j) => j.cruelles },
    { cle: 'ecartMoyen', libelle: 'Sa perf. / sem', num: true, rendu: t('ecartMoyen') },
    { cle: 'indiceAdv', libelle: 'Effet adv. / sem', num: true, rendu: t('indiceAdv') },
    { cle: 'chanceTotale', libelle: 'Chance totale', num: true, rendu: t('chanceTotale') },
  ];
  p.appendChild(tableTriable(m.joueurs, cols, { triInitial: 'chanceV', surClic: (j) => (location.hash = lienJoueur(j.nom)) }));
  p.appendChild(
    comment(`<p><b>Victoire volée</b> : victoire avec un score dans la moitié inférieure de la semaine (7e à 12e). <b>Défaite cruelle</b> : défaite avec un score dans le top 4.</p>
      <p><b>% tous contre tous</b> : part des autres équipes que ton score aurait battues chaque semaine. Un nul compte pour ½.</p>`)
  );
  return p;
}
