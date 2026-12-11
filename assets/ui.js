// Petits utilitaires d'affichage.
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// Lien vers la fiche d'un joueur.
export const lienJoueur = (nom) => `#/joueurs/${encodeURIComponent(nom)}`;

// Couleur de fond d'un écart : mélange vers --gain / --perte selon l'intensité.
export function teinte(valeur, max) {
  if (valeur === null || valeur === undefined || !max) return '';
  const t = Math.min(1, Math.abs(valeur) / max);
  const pct = Math.round(10 + t * 55);
  const c = valeur >= 0 ? 'var(--gain)' : 'var(--perte)';
  if (Math.abs(valeur) < 1e-9) return 'background:var(--neutre)';
  return `background:color-mix(in srgb, ${c} ${pct}%, var(--surface));${t > 0.6 ? 'color:#fff;' : ''}`;
}

export const classeSigne = (v) => (v > 0 ? 'pos-t' : v < 0 ? 'neg-t' : '');

// Tableau triable. colonnes = [{ cle, libelle, num, rendu(ligne), valeur(ligne), titre }]
export function tableTriable(lignes, colonnes, { triInitial, sensInitial = -1, surClic, classeLigne } = {}) {
  const etat = { cle: triInitial, sens: sensInitial };
  const wrap = el(`<div class="table-wrap"><table></table></div>`);
  const table = wrap.querySelector('table');
  function dessiner() {
    const col = colonnes.find((c) => c.cle === etat.cle);
    const tri = col
      ? [...lignes].sort((a, b) => {
          const va = col.valeur ? col.valeur(a) : a[col.cle];
          const vb = col.valeur ? col.valeur(b) : b[col.cle];
          if (va === null || va === undefined) return 1;
          if (vb === null || vb === undefined) return -1;
          return (typeof va === 'string' ? va.localeCompare(vb, 'fr') : va - vb) * etat.sens;
        })
      : lignes;
    table.innerHTML = `<thead><tr>${colonnes
      .map(
        (c) =>
          `<th class="${c.num ? 'num ' : ''}${c.ctr ? 'ctr ' : ''}${c.trier === false ? '' : 'sortable'}" data-cle="${c.cle}"
            ${c.titre ? `title="${esc(c.titre)}"` : ''}>${c.libelle}${
            etat.cle === c.cle ? `<span class="dir">${etat.sens > 0 ? '▲' : '▼'}</span>` : ''
          }</th>`
      )
      .join('')}</tr></thead>
      <tbody>${tri
        .map(
          (l, i) =>
            `<tr class="${surClic ? 'click ' : ''}${classeLigne ? classeLigne(l, i) : ''}" data-i="${lignes.indexOf(l)}">${colonnes
              .map((c) => `<td class="${c.num ? 'num ' : ''}${c.ctr ? 'ctr ' : ''}${c.classe || ''}">${c.rendu ? c.rendu(l, i) : esc(l[c.cle])}</td>`)
              .join('')}</tr>`
        )
        .join('')}</tbody>`;
  }
  table.addEventListener('click', (e) => {
    const th = e.target.closest('th.sortable');
    if (th) {
      const cle = th.dataset.cle;
      etat.sens = etat.cle === cle ? -etat.sens : colonnes.find((c) => c.cle === cle).num ? -1 : 1;
      etat.cle = cle;
      dessiner();
      return;
    }
    const tr = e.target.closest('tbody tr');
    if (tr && surClic) surClic(lignes[+tr.dataset.i]);
  });
  dessiner();
  return wrap;
}

// Rangée de boutons à choix unique.
export function segment(options, actif, surChoix) {
  const n = el(`<div class="seg" role="group"></div>`);
  for (const o of options) {
    const b = el(`<button type="button" class="${o.id === actif ? 'on' : ''}" data-id="${esc(o.id)}">${esc(o.nom)}</button>`);
    n.appendChild(b);
  }
  n.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    n.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    surChoix(b.dataset.id);
  });
  return n;
}

export function panneau(titre, indice = '', droite = null) {
  const p = el(`<section class="panel fade-in"><header><h3>${titre}</h3>${indice ? `<span class="hint">${indice}</span>` : ''}</header></section>`);
  if (droite) {
    droite.classList.add('right');
    p.querySelector('header').appendChild(droite);
  }
  return p;
}

export function comment(html) {
  return el(`<details class="howto"><summary>Comment lire</summary>${html}</details>`);
}
