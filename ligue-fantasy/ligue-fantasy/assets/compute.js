// Moteur de statistiques de la ligue. Aucune dépendance au DOM : reçoit le
// contenu de data/ligue.json et renvoie un modèle prêt à afficher.
// Toutes les définitions reprennent celles du fichier Excel d'origine.

const somme = (t) => t.reduce((a, b) => a + b, 0);
const moyenne = (t) => (t.length ? somme(t) / t.length : null);
function ecartType(t) {
  if (t.length < 2) return null;
  const m = moyenne(t);
  return Math.sqrt(somme(t.map((x) => (x - m) ** 2)) / (t.length - 1));
}
// Rang « Excel » : 1 + nombre de valeurs strictement meilleures.
const rangDesc = (v, t) => 1 + t.filter((x) => x > v).length;
const rangAsc = (v, t) => 1 + t.filter((x) => x < v).length;

// Premier élément (dans l'ordre des joueurs) qui maximise / minimise f.
// Même règle qu'Excel (MATCH renvoie la première occurrence).
function premier(liste, f, sens = 1) {
  let best = null;
  let bv = null;
  for (const x of liste) {
    const v = f(x);
    if (v === null || v === undefined || Number.isNaN(v)) continue;
    if (best === null || (sens > 0 ? v > bv : v < bv)) {
      best = x;
      bv = v;
    }
  }
  return best ? { item: best, valeur: bv } : null;
}

export function valider(db) {
  const erreurs = [];
  const noms = new Set((db.joueurs || []).map((j) => j.nom));
  if (noms.size !== (db.joueurs || []).length) erreurs.push('Deux joueurs portent le même nom.');
  const vues = new Set();
  for (const s of db.semaines || []) {
    if (vues.has(s.semaine)) erreurs.push(`La semaine ${s.semaine} apparaît deux fois.`);
    vues.add(s.semaine);
    const presents = [];
    for (const m of s.matchs || []) {
      for (const n of m.equipes || []) {
        if (!noms.has(n)) erreurs.push(`Semaine ${s.semaine} : joueur inconnu « ${n} ».`);
        presents.push(n);
      }
      for (const cle of ['reel', 'prevu']) {
        if (!Array.isArray(m[cle]) || m[cle].length !== 2 || m[cle].some((x) => typeof x !== 'number'))
          erreurs.push(`Semaine ${s.semaine} : « ${cle} » doit contenir deux nombres (${(m.equipes || []).join(' vs ')}).`);
      }
    }
    const doublons = presents.filter((n, i) => presents.indexOf(n) !== i);
    if (doublons.length) erreurs.push(`Semaine ${s.semaine} : ${[...new Set(doublons)].join(', ')} joue deux fois.`);
    const absents = [...noms].filter((n) => !presents.includes(n));
    if (absents.length) erreurs.push(`Semaine ${s.semaine} : il manque ${absents.join(', ')}.`);
  }
  return erreurs;
}

export function calculer(db) {
  const noms = db.joueurs.map((j) => j.nom);
  const equipe = Object.fromEntries(db.joueurs.map((j) => [j.nom, j.equipe || '']));
  const nAutres = noms.length - 1;
  const semaines = [...db.semaines].sort((a, b) => a.semaine - b.semaine);
  const numeros = semaines.map((s) => s.semaine);

  // ---------------------------------------------------------------- par semaine
  // lignes[semaine][joueur] = { reel, prevu, ecart, adv, advReel, advPrevu, res, marge, battus, rang, effetAdv }
  const lignes = {};
  for (const s of semaines) {
    const t = {};
    for (const m of s.matchs) {
      for (const i of [0, 1]) {
        const j = 1 - i;
        t[m.equipes[i]] = {
          semaine: s.semaine,
          joueur: m.equipes[i],
          reel: m.reel[i],
          prevu: m.prevu[i],
          adv: m.equipes[j],
          advReel: m.reel[j],
          advPrevu: m.prevu[j],
        };
      }
    }
    const scores = Object.values(t).map((x) => x.reel);
    for (const x of Object.values(t)) {
      x.ecart = x.reel - x.prevu;
      x.advEcart = x.advReel - x.advPrevu;
      x.effetAdv = -x.advEcart;
      x.res = x.reel > x.advReel ? 1 : x.reel === x.advReel ? 0.5 : 0;
      x.marge = x.reel - x.advReel;
      const moins = scores.filter((v) => v < x.reel).length;
      const egaux = scores.filter((v) => v === x.reel).length - 1;
      x.battus = moins + egaux / 2;
      x.rang = rangDesc(x.reel, scores);
      x.volee = x.res === 1 && x.battus <= 5;
      x.cruelle = x.res === 0 && x.battus >= 8;
      x.favori = x.prevu > x.advPrevu;
    }
    lignes[s.semaine] = t;
  }

  // ---------------------------------------------------------------- par joueur
  const joueurs = noms.map((nom) => {
    const parties = numeros.map((w) => lignes[w][nom]).filter(Boolean);
    const n = parties.length;
    const V = parties.filter((p) => p.res === 1).length;
    const N = parties.filter((p) => p.res === 0.5).length;
    const D = n - V - N;
    const battus = somme(parties.map((p) => p.battus));
    const attendues = battus / nAutres;
    const ecarts = parties.map((p) => p.ecart);
    const pts = parties.map((p) => p.reel);
    const meilleure = premier(parties, (p) => p.ecart, 1);
    const pire = premier(parties, (p) => p.ecart, -1);
    // cumul semaine par semaine (pour les courbes d'évolution)
    let cv = 0;
    let ca = 0;
    const evolution = parties.map((p) => {
      cv += p.res;
      ca += p.battus / nAutres;
      return { semaine: p.semaine, chance: cv - ca, victoires: cv, attendues: ca };
    });
    return {
      nom,
      equipe: equipe[nom],
      parties,
      n,
      V,
      D,
      N,
      totalReel: somme(pts),
      totalPrevu: somme(parties.map((p) => p.prevu)),
      ecartTotal: somme(ecarts),
      ecartMoyen: moyenne(ecarts),
      meilleureSemaine: meilleure && { semaine: meilleure.item.semaine, ecart: meilleure.valeur },
      pireSemaine: pire && { semaine: pire.item.semaine, ecart: pire.valeur },
      pctTCT: n ? battus / (nAutres * n) : null,
      attendues: n ? attendues : null,
      chanceV: n ? V + N / 2 - attendues : null,
      volees: parties.filter((p) => p.volee).length,
      cruelles: parties.filter((p) => p.cruelle).length,
      ptsMoyens: moyenne(pts),
      ptsContre: somme(parties.map((p) => p.advReel)),
      ecartType: ecartType(pts),
      indiceAdv: moyenne(parties.map((p) => p.effetAdv)),
      evolution,
    };
  });
  const parNom = Object.fromEntries(joueurs.map((j) => [j.nom, j]));
  const ets = joueurs.map((j) => j.ecartType).filter((x) => x !== null);
  for (const j of joueurs) {
    j.chanceTotale = j.ecartMoyen === null || j.indiceAdv === null ? null : j.ecartMoyen + j.indiceAdv;
    j.rangConstance = j.ecartType === null ? null : rangAsc(j.ecartType, ets);
  }
  // Classement : victoires, puis points pour.
  const classement = [...joueurs].sort(
    (a, b) => b.V + b.N / 2 - (a.V + a.N / 2) || b.totalReel - a.totalReel
  );
  classement.forEach((j, i) => (j.position = i + 1));

  // ---------------------------------------------------------------- résumé de saison
  const toutes = numeros.flatMap((w) => noms.map((n) => lignes[w][n]).filter(Boolean));
  const meilleureHebdo = premier(
    joueurs.filter((j) => j.meilleureSemaine),
    (j) => j.meilleureSemaine.ecart,
    1
  );
  const pireHebdo = premier(
    joueurs.filter((j) => j.pireSemaine),
    (j) => j.pireSemaine.ecart,
    -1
  );
  const pick = (f, sens) => {
    const r = premier(joueurs, f, sens);
    return r && { joueur: r.item.nom, valeur: r.valeur };
  };
  const resume = numeros.length
    ? {
        plusChanceux: pick((j) => j.ecartTotal, 1),
        moinsChanceux: pick((j) => j.ecartTotal, -1),
        meilleureSemaine: meilleureHebdo && {
          joueur: meilleureHebdo.item.nom,
          semaine: meilleureHebdo.item.meilleureSemaine.semaine,
          valeur: meilleureHebdo.valeur,
        },
        pireSemaine: pireHebdo && {
          joueur: pireHebdo.item.nom,
          semaine: pireHebdo.item.pireSemaine.semaine,
          valeur: pireHebdo.valeur,
        },
        plusChanceuxAdv: pick((j) => j.indiceAdv, 1),
        moinsChanceuxAdv: pick((j) => j.indiceAdv, -1),
        plusVictoiresChance: pick((j) => j.chanceV, 1),
        moinsVictoiresChance: pick((j) => j.chanceV, -1),
      }
    : null;

  const moyLigue = moyenne(toutes.map((p) => p.reel));

  return {
    ligue: db.ligue || {},
    noms,
    equipe,
    numeros,
    derniere: numeros.length ? numeros[numeros.length - 1] : null,
    lignes,
    joueurs,
    parNom,
    classement,
    resume,
    moyLigue,
  };
}

// ---------------------------------------------------------------- bilan d'une semaine
// « Chance à date » = victoires de chance cumulées jusqu'à cette semaine incluse.
export function bilan(modele, semaine) {
  const t = modele.lignes[semaine];
  if (!t) return null;
  const rows = modele.noms.map((n) => t[n]).filter(Boolean);
  const gagnants = rows.filter((r) => r.res === 1);
  const perdants = rows.filter((r) => r.res === 0);
  const p = (liste, f, sens) => premier(liste, f, sens);
  const surprise = p(
    gagnants.filter((r) => r.advPrevu > r.prevu),
    (r) => r.advPrevu - r.prevu,
    1
  );
  const chanceADate = modele.joueurs.map((j) => {
    const e = j.evolution.filter((x) => x.semaine <= semaine);
    return { nom: j.nom, valeur: e.length ? e[e.length - 1].chance : null };
  });
  const r = {
    semaine,
    rows,
    classement: [...rows].sort((a, b) => b.reel - a.reel),
    meilleurScore: p(rows, (r) => r.reel, 1),
    pireScore: p(rows, (r) => r.reel, -1),
    surperf: p(rows, (r) => r.ecart, 1),
    deception: p(rows, (r) => r.ecart, -1),
    grosseVictoire: p(gagnants, (r) => r.marge, 1),
    serre: p(gagnants, (r) => r.marge, -1),
    victoireChanceuse: p(gagnants, (r) => r.reel, -1),
    defaiteCruelle: p(perdants, (r) => r.reel, 1),
    surprise,
    chanceux: premier(chanceADate, (x) => x.valeur, 1),
    malchanceux: premier(chanceADate, (x) => x.valeur, -1),
  };
  r.message = message(r);
  return r;
}

const nf2 = new Intl.NumberFormat('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ordinal = (n) => (n === 1 ? '1er' : `${n}e`);

export function message(b) {
  const L = [`Bilan de la semaine ${b.semaine}`];
  const it = (x) => x && x.item;
  if (b.meilleurScore) L.push(`Meilleur score : ${it(b.meilleurScore).joueur} (${nf2.format(b.meilleurScore.valeur)} pts)`);
  if (b.pireScore) L.push(`Pire score : ${it(b.pireScore).joueur} (${nf2.format(b.pireScore.valeur)} pts)`);
  if (b.surperf)
    L.push(
      `Plus grosse surperformance : ${it(b.surperf).joueur} (${b.surperf.valeur > 0 ? '+' : ''}${nf2.format(b.surperf.valeur)} pts vs sa projection)`
    );
  if (b.deception) L.push(`Plus grosse déception : ${it(b.deception).joueur} (${nf2.format(b.deception.valeur)} pts vs sa projection)`);
  if (b.grosseVictoire)
    L.push(`Plus grosse victoire : ${it(b.grosseVictoire).joueur} bat ${it(b.grosseVictoire).adv} par ${nf2.format(b.grosseVictoire.valeur)} pts`);
  if (b.serre) L.push(`Match le plus serré : ${it(b.serre).joueur} bat ${it(b.serre).adv} par ${nf2.format(b.serre.valeur)} pts`);
  if (b.victoireChanceuse)
    L.push(
      `Victoire la plus chanceuse : ${it(b.victoireChanceuse).joueur} gagne avec seulement ${nf2.format(b.victoireChanceuse.valeur)} pts (${ordinal(it(b.victoireChanceuse).rang)} score de la semaine)`
    );
  if (b.defaiteCruelle)
    L.push(
      `Défaite la plus cruelle : ${it(b.defaiteCruelle).joueur} perd avec ${nf2.format(b.defaiteCruelle.valeur)} pts (${ordinal(it(b.defaiteCruelle).rang)} score de la semaine)`
    );
  L.push(
    b.surprise
      ? `Plus grosse surprise : ${it(b.surprise).joueur} bat ${it(b.surprise).adv} malgré une projection inférieure de ${nf2.format(b.surprise.valeur)} pts`
      : 'Aucune surprise : tous les favoris des projections ont gagné.'
  );
  if (b.chanceux && b.malchanceux)
    L.push(
      `Chance à date : ${b.chanceux.item.nom} a ${nf1.format(b.chanceux.valeur)} victoire(s) de plus que mérité, ${b.malchanceux.item.nom} en a ${nf1.format(-b.malchanceux.valeur)} de moins.`
    );
  return L.join('\n');
}

// ---------------------------------------------------------------- formats
export const fmt = {
  n0: (v) => (v === null || v === undefined ? '—' : new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 }).format(v)),
  n1: (v) => (v === null || v === undefined ? '—' : nf1.format(v)),
  n2: (v) => (v === null || v === undefined ? '—' : nf2.format(v)),
  s1: (v) => (v === null || v === undefined ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + nf1.format(Math.abs(v))),
  s2: (v) => (v === null || v === undefined ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + nf2.format(Math.abs(v))),
  pct: (v) => (v === null || v === undefined ? '—' : new Intl.NumberFormat('fr-CA', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v)),
  fiche: (j) => (j.N ? `${j.V}-${j.D}-${j.N}` : `${j.V}-${j.D}`),
  ordinal,
};
