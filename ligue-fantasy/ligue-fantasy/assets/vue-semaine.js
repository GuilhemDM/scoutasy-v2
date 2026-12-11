import { el, esc, lienJoueur, panneau, teinte, tableTriable, comment } from './ui.js';
import { fmt, bilan } from './compute.js';
import { dessiner, couleurs } from './charts.js';

export function rendre(hote, m, param) {
  if (!m.numeros.length) {
    hote.appendChild(el(`<section class="panel"><div class="empty"><strong>Aucune semaine saisie</strong></div></section>`));
    return;
  }
  const s = m.numeros.includes(+param) ? +param : m.derniere;
  const b = bilan(m, s);
  const i = m.numeros.indexOf(s);

  const head = el(`<div class="page-head">
      <div><h2>Bilan de la semaine ${s}</h2>
      <p>Les résultats marquants, un message prêt à coller dans votre conversation de groupe, et le détail des matchs.</p></div>
      <div class="spacer weekbar">
        <a class="btn ghost sm" ${i > 0 ? `href="#/semaine/${m.numeros[i - 1]}"` : 'aria-disabled="true" style="opacity:.4;pointer-events:none"'}>◀ Préc.</a>
        <div class="pills">${m.numeros
          .map((w) => `<a class="pill${w === s ? ' on' : ''}" href="#/semaine/${w}" style="text-decoration:none">S${w}</a>`)
          .join('')}</div>
        <a class="btn ghost sm" ${i < m.numeros.length - 1 ? `href="#/semaine/${m.numeros[i + 1]}"` : 'aria-disabled="true" style="opacity:.4;pointer-events:none"'}>Suiv. ▶</a>
      </div></div>`);
  hote.appendChild(head);

  const g = el(`<div class="grid side"></div>`);
  g.appendChild(messagePanel(b));
  g.appendChild(scoresPanel(m, b));
  hote.appendChild(g);

  const g2 = el(`<div class="stack" style="margin-top:20px"></div>`);
  g2.appendChild(matchsPanel(m, s));
  g2.appendChild(tablePanel(m, b));
  hote.appendChild(g2);
}

function messagePanel(b) {
  const p = panneau('Message à partager', 'copie-colle tel quel');
  const body = el(`<div class="body">
      <pre class="message"></pre>
      <div class="copy-row"><button class="btn accent" type="button">Copier le message</button><span class="ok" aria-live="polite">Copié !</span></div>
    </div>`);
  body.querySelector('pre').textContent = b.message;
  const ok = body.querySelector('.ok');
  body.querySelector('button').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.message);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(body.querySelector('pre'));
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      document.execCommand('copy');
    }
    ok.classList.add('show');
    setTimeout(() => ok.classList.remove('show'), 1800);
  });
  p.appendChild(body);
  return p;
}

function scoresPanel(m, b) {
  const p = panneau('Scores de la semaine', 'barre = points réels · losange = projection');
  const box = el(`<div class="body"><div class="chart tall"></div></div>`);
  p.appendChild(box);
  requestAnimationFrame(() => {
    const c = couleurs();
    const rows = [...b.classement].reverse(); // meilleur en haut
    const y = rows.map((r) => r.joueur);
    const custom = rows.map((r) => [r.adv, r.advReel, r.ecart, r.res === 1 ? 'Victoire' : r.res === 0 ? 'Défaite' : 'Nul', r.prevu]);
    dessiner(
      box.querySelector('.chart'),
      [
        {
          type: 'bar',
          orientation: 'h',
          y,
          x: rows.map((r) => r.reel),
          marker: { color: rows.map((r) => (r.res === 1 ? c.mark : c.mark2)), cornerradius: 4 },
          customdata: custom,
          text: rows.map((r) => fmt.n2(r.reel)),
          textposition: 'inside',
          insidetextanchor: 'start',
          textfont: { color: rows.map((r) => (r.res === 1 ? '#fff' : c.ink)), size: 11.5 },
          hovertemplate:
            '<b>%{y}</b> · %{customdata[3]}<br>Réel : %{x:.2f} pts<br>Projection : %{customdata[4]:.2f} (écart %{customdata[2]:+.2f})<br>Adversaire : %{customdata[0]} (%{customdata[1]:.2f})<extra></extra>',
          name: 'Points réels',
          showlegend: false,
        },
        {
          type: 'scatter',
          mode: 'markers',
          y,
          x: rows.map((r) => r.prevu),
          marker: { symbol: 'diamond', size: 10, color: c.accent, line: { color: c.surface, width: 1.5 } },
          hovertemplate: '<b>%{y}</b><br>Projection : %{x:.2f}<extra></extra>',
          name: 'Projection',
          showlegend: false,
        },
      ],
      {
        margin: { l: 8, r: 14, t: 4, b: 30 },
        xaxis: { title: { text: 'Points' }, rangemode: 'tozero', showgrid: true },
        yaxis: { showgrid: false, tickfont: { color: c.ink, size: 12.5 } },
        bargap: 0.25,
      }
    );
  });
  const leg = el(`<div class="note" style="padding:0 18px 14px">Barre foncée = victoire, barre pâle = défaite.</div>`);
  p.appendChild(leg);
  return p;
}

function matchsPanel(m, s) {
  const p = panneau('Matchs', 'point de couleur = gagnant');
  const t = m.lignes[s];
  const vus = new Set();
  const cartes = [];
  for (const nom of m.noms) {
    const a = t[nom];
    if (!a || vus.has(nom)) continue;
    vus.add(nom);
    vus.add(a.adv);
    const bb = t[a.adv];
    const cote = (x, cls) => `<div class="side ${cls}${x.res === 1 ? ' win' : ''}">
        <div class="nm"><a href="${lienJoueur(x.joueur)}" style="text-decoration:none">${esc(x.joueur)}</a></div>
        <div class="tm">${esc(m.equipe[x.joueur])}</div>
        <div class="sc">${fmt.n2(x.reel)}</div>
        <div class="pj">proj. ${fmt.n2(x.prevu)} · <span class="${x.ecart >= 0 ? 'pos-t' : 'neg-t'}">${fmt.s2(x.ecart)}</span></div>
      </div>`;
    cartes.push(`<div class="match">${cote(a, 'a')}<div class="vs">vs<b>${fmt.n2(Math.abs(a.marge))}</b>d'écart</div>${cote(bb, 'b')}</div>`);
  }
  p.appendChild(el(`<div class="body"><div class="matchups">${cartes.join('')}</div></div>`));
  return p;
}

function tablePanel(m, b) {
  const p = panneau('Classement de la semaine', 'trié par score réel');
  const mx = Math.max(...b.rows.map((r) => Math.abs(r.ecart)), 1e-9);
  const cols = [
    { cle: 'rang', libelle: '#', classe: 'rank', rendu: (r) => r.rang },
    { cle: 'joueur', libelle: 'Joueur', classe: 'name', rendu: (r) => `${esc(r.joueur)}<small>${esc(m.equipe[r.joueur])}</small>` },
    { cle: 'reel', libelle: 'Pts réels', num: true, rendu: (r) => `<b>${fmt.n2(r.reel)}</b>` },
    { cle: 'prevu', libelle: 'Projection', num: true, rendu: (r) => fmt.n2(r.prevu) },
    { cle: 'ecart', libelle: 'Écart', num: true, rendu: (r) => `<span class="delta" style="${teinte(r.ecart, mx)}">${fmt.s2(r.ecart)}</span>` },
    { cle: 'adv', libelle: 'Adversaire', rendu: (r) => `${esc(r.adv)} <span class="note">(${fmt.n2(r.advReel)})</span>` },
    { cle: 'res', libelle: 'Résultat', ctr: true, rendu: (r) => resultat(r.res) },
    { cle: 'battus', libelle: 'Équipes battues', num: true, titre: 'Sur 11, si tu affrontais tout le monde', rendu: (r) => `${fmt.n1(r.battus).replace(',0', '')} / 11` },
  ];
  p.appendChild(
    tableTriable(b.rows, cols, { triInitial: 'reel', sensInitial: -1, surClic: (r) => (location.hash = lienJoueur(r.joueur)) })
  );
  p.appendChild(
    comment(`<p><b>Écart</b> = points réels − projection de Yahoo. <b>Équipes battues</b> : combien des 11 autres équipes ce score aurait battues cette semaine (tous contre tous).</p>
      <p><b>Victoire la plus chanceuse</b> : le gagnant avec le plus petit score. <b>Défaite la plus cruelle</b> : le perdant avec le plus gros score. <b>Surprise</b> : victoire d'une équipe dont la projection était plus basse que celle de son adversaire.</p>`)
  );
  return p;
}

export function resultat(res) {
  const k = res === 1 ? 'V' : res === 0 ? 'D' : 'N';
  return `<span class="res ${k}" title="${k === 'V' ? 'Victoire' : k === 'D' ? 'Défaite' : 'Nul'}">${k}</span>`;
}
