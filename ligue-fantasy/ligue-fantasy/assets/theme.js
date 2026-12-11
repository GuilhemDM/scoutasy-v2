// Thème de couleur, propre à chaque visiteur (mémorisé dans son navigateur).
// « Glace » est le défaut : il n'ajoute aucun attribut sur <html>.
import { el } from './ui.js';

const CLE = 'lf:theme';
const DEFAUT = 'glace';

// apercu = [surface foncée, accent] — sert uniquement à peindre la pastille.
export const THEMES = [
  { id: 'glace', nom: 'Glace', apercu: ['#13396e', '#e63946'] },
  { id: 'soleil', nom: 'Coucher de soleil', apercu: ['#8c1d5e', '#ff8a3d'] },
  { id: 'lime', nom: 'Lime', apercu: ['#0f5a44', '#c6f135'] },
  { id: 'aurore', nom: 'Aurore (sombre)', apercu: ['#1b3a6b', '#5eead4'] },
  { id: 'neon', nom: 'Néon (sombre)', apercu: ['#3b0f5c', '#ff2e88'] },
];

const listeners = new Set();

export function courant() {
  try {
    const t = localStorage.getItem(CLE);
    return THEMES.some((x) => x.id === t) ? t : DEFAUT;
  } catch {
    return DEFAUT;
  }
}

export function appliquer(id) {
  const valide = THEMES.some((t) => t.id === id) ? id : DEFAUT;
  if (valide === DEFAUT) document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = valide;
  try {
    localStorage.setItem(CLE, valide);
  } catch {
    /* navigation privée : le thème reste appliqué pour la session */
  }
  listeners.forEach((fn) => fn(valide));
}

export function surChangement(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Lit une variable CSS du thème courant (pour les couleurs des graphiques).
export function v(nom) {
  return getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
}

export function palette() {
  const actuel = courant();
  const n = el(`<div class="theme-picker" role="group" aria-label="Thème de couleur"></div>`);
  for (const t of THEMES) {
    n.appendChild(
      el(`<button type="button" class="swatch${t.id === actuel ? ' on' : ''}" data-theme="${t.id}"
          title="Thème ${t.nom}" aria-label="Thème ${t.nom}" aria-pressed="${t.id === actuel}">
          <span style="background:${t.apercu[0]}"></span><span style="background:${t.apercu[1]}"></span></button>`)
    );
  }
  n.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    n.querySelectorAll('.swatch').forEach((s) => {
      s.classList.toggle('on', s === b);
      s.setAttribute('aria-pressed', String(s === b));
    });
    appliquer(b.dataset.theme);
  });
  return n;
}
