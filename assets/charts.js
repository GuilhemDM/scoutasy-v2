// Graphiques Plotly : mise en page commune, couleurs tirées du thème courant.
import { v } from './theme.js';

const CONFIG = { displayModeBar: false, responsive: true, scrollZoom: false };

export function couleurs() {
  return {
    ink: v('--ink'),
    inkSoft: v('--ink-soft'),
    line: v('--line'),
    grid: v('--grid'),
    surface: v('--surface'),
    surface2: v('--surface-2'),
    mark: v('--mark'),
    mark2: v('--mark-2'),
    accent: v('--accent'),
    gain: v('--gain'),
    perte: v('--perte'),
    neutre: v('--neutre'),
    muted: v('--muted-line'),
    s: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => v(`--s${i}`)),
    sans: v('--sans'),
  };
}

function axe(c, extra = {}) {
  return {
    gridcolor: c.grid,
    zerolinecolor: c.line,
    linecolor: c.line,
    tickcolor: c.line,
    tickfont: { color: c.inkSoft, size: 11.5 },
    title: { font: { color: c.inkSoft, size: 12 } },
    automargin: true,
    fixedrange: true,
    ...extra,
  };
}

function fusion(base, plus) {
  const out = { ...base };
  for (const [k, val] of Object.entries(plus || {})) {
    out[k] = val && typeof val === 'object' && !Array.isArray(val) && base[k] && typeof base[k] === 'object' ? fusion(base[k], val) : val;
  }
  return out;
}

export function dessiner(noeud, traces, layout = {}) {
  const c = couleurs();
  const base = {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: c.sans, color: c.inkSoft, size: 12 },
    separators: ', ',
    margin: { l: 10, r: 14, t: 10, b: 10 },
    hoverlabel: { bgcolor: c.surface, bordercolor: c.line, font: { color: c.ink, family: c.sans, size: 12.5 }, align: 'left' },
    legend: { orientation: 'h', x: 0, y: 1.08, font: { color: c.ink, size: 12 }, bgcolor: 'rgba(0,0,0,0)' },
    xaxis: axe(c),
    yaxis: axe(c),
    bargap: 0.28,
    hovermode: 'closest',
    dragmode: false,
  };
  const L = fusion(base, layout);
  if (layout.xaxis) L.xaxis = fusion(axe(c), layout.xaxis);
  if (layout.yaxis) L.yaxis = fusion(axe(c), layout.yaxis);
  window.Plotly.react(noeud, traces, L, CONFIG);
}

// Échelle divergente rouge → neutre → vert, centrée sur 0.
export function echelleDivergente(c) {
  return [
    [0, c.perte],
    [0.5, c.neutre],
    [1, c.gain],
  ];
}

// Échelle séquentielle à une teinte (clair → --mark).
export function echelleSequentielle(c) {
  return [
    [0, c.neutre],
    [1, c.mark],
  ];
}

export function pret() {
  return new Promise((res) => {
    if (window.Plotly) return res();
    const t = setInterval(() => {
      if (window.Plotly) {
        clearInterval(t);
        res();
      }
    }, 30);
  });
}
