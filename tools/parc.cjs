#!/usr/bin/env node
/* =============================================================================
   La cour de l'Atelier (écran 8) : vérifier et recalculer.
     node tools/parc.cjs                             relit les deux après-midi : le compte, et aucune voiture qui en touche une autre
     node tools/parc.cjs placement [pas] [départs]   cherche où garer chaque voiture (recuit simulé, une fois depuis le placement inscrit, puis au hasard)
     node tools/parc.cjs ballet [secondes] [fil:8]   cherche les trajets de chaque passage, tant de secondes chacun, ou d'un seul (l'après-midi, puis son rang depuis 0)
   --ecrire inscrit le résultat (PLAN ou BALLETS) dans src/js/atelier.parc-1-calcul.js. Après une donnée changée : placement, puis ballet.
   ============================================================================= */
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const SRC = path.join(__dirname, '../src/js/'), CALCUL = SRC + 'atelier.parc-1-calcul.js';
require(CALCUL); require(SRC + 'atelier.parc-2-ballet.js');
const { J, V, ORDRE, FILES, PLAN, BALLETS, derouler, prochain, M, ROUTES, trajets } = globalThis.PARC;

/* ---------- deux voitures : un octogone à la forme des dessins, 0,91 de large et 2,06 de long, coins coupés ; elles se touchent si aucun de leurs axes ne les sépare ---------- */
const RAD = Math.PI / 180, JEU = .015;
const OCTO = [[1.03, .3], [.9, .455], [-.9, .455], [-1.03, .33], [-1.03, -.33], [-.9, -.455], [.9, -.455], [1.03, -.3]], AXES = [[1, 0], [0, 1], [.766, .643], [.766, -.643], [.693, .721], [.693, -.721]];
/* ce que l'octogone occupe sur chacun de ses axes ; ses axes et ses coins une fois posé, gardés avec le point du trajet */
const LARGES = AXES.map(([x, y]) => { const d = OCTO.map(([a, b]) => a * x + b * y); return [Math.min(...d), Math.max(...d)]; });
const pose = (p) => p.k || (p.k = ((C, S) => ({ n: AXES.map(([x, y]) => [x * C - y * S, x * S + y * C]), v: OCTO.map(([x, y]) => [p[0] + x * C - y * S, p[1] + x * S + y * C]) }))(Math.cos(p[2] * RAD), Math.sin(p[2] * RAD)));
function ecart(p, q) { // la distance qui les sépare sur leur meilleur axe ; négative : elles se recouvrent d'autant
  const dx = q[0] - p[0], dy = q[1] - p[1]; if (dx * dx + dy * dy > 5.1) return 9;
  const A = pose(p), B = pose(q); let sep = -9;
  for (let k = 0; k < 2; k++) {
    const o = k ? q : p, a = k ? B : A, b = k ? A : B;
    for (let i = 0; i < 6; i++) {
      const nx = a.n[i][0], ny = a.n[i][1], c = o[0] * nx + o[1] * ny; let lo = 9e9, hi = -9e9;
      for (let z = 0; z < 8; z++) { const d = b.v[z][0] * nx + b.v[z][1] * ny - c; if (d < lo) lo = d; if (d > hi) hi = d; }
      sep = Math.max(sep, lo - LARGES[i][1], LARGES[i][0] - hi); if (sep > JEU) return sep;
    }
  }
  return sep;
}
const touche = (p, q) => { const e = ecart(p, q); return e > JEU ? 0 : Math.max(1e-3, JEU - e); };
/* deux voitures rapides peuvent se croiser entre deux pas : on regarde aussi le milieu du pas (p2 et q2, un pas plus tard) */
const milieu = (a, b) => { if (a === b) return a; if (a.s === b) return a.m; a.s = b; let d = b[2] - a[2]; while (d > 180) d -= 360; while (d < -180) d += 360; return (a.m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] + d / 2]); };
const croise = (p, q, p2, q2) => Math.max(touche(p, q), p2 && q2 ? touche(milieu(p, p2), milieu(q, q2)) : 0);
const postes = (avant) => { const o = {}; avant.files.forEach((f, i) => f.forEach((id, k) => { o[id] = [M.place(k), M.file(i), 0]; })); avant.poles.forEach((id, i) => { if (id) o[id] = [M.aPole, M.pole(i), 0]; }); return o; };

/* ---------- la relecture d'une partition ---------- */
function relire(avant, s, partition) {
  const L = trajets(avant, s, partition), fixe = postes(avant), ids = new Set(Object.keys(fixe).concat(L.map((m) => m.id))), fin = Math.max(...L.map((m) => m.fin)); let pire = 0, qui = '';
  const en = (id, t) => { let m = null; L.forEach((x) => { if (x.id === id && t >= x.t && (!m || x.t > m.t)) m = x; }); if (!m) return fixe[id] || null; return m.loin && t >= m.fin ? null : m.P[Math.min(m.P.length - 1, t - m.t)]; };
  const mobiles = [...new Set(L.map((m) => m.id))];
  for (let t = 0; t <= fin; t++) for (const a of mobiles) { const p = en(a, t); if (p) for (const b of ids) { if (a === b || (mobiles.includes(b) && b < a)) continue; const q = en(b, t), e = q ? croise(p, q, en(a, t + 1), en(b, t + 1)) : 0; if (e > pire) { pire = e; qui = V[a].n + ' et ' + V[b].n + ' au pas ' + t; } } }
  return { pire, qui, fin };
}
const passages = (r) => r.suite.map((s, n) => ({ s, avant: n ? r.suite[n - 1] : { files: r.debut, poles: r.debutPoles } }));

/* ---------- la recherche d'un ballet : on dégage, on fait entrer, on remet ; des places et des ordres tirés au sort, puis de petites retouches du meilleur essai ; on garde le plus bref sans contact ---------- */
function chercheBallet({ s, avant }, secondes, graine) {
  let g = graine || 11; const hasard = () => (g = (g * 48271) % 2147483647) / 2147483647, cache = {}, fixe = postes(avant); let best = null, n = 0; // le meilleur essai : le plus bref s'il va au bout, sinon celui qui a posé le plus de trajets
  const memo = (k, f) => cache[k] || (cache[k] = f()), ou = (id) => { const i = avant.files.findIndex((f) => f.includes(id)); return [i, avant.files[i].indexOf(id)]; };
  const bougent = new Set((s.ids || [s.id]).concat(s.bouge.map((b) => b[0]), s.sort || [])), murs = Object.keys(fixe).filter((id) => !bougent.has(id)).map((id) => fixe[id]);
  const chemin = (k, f) => memo(k, () => { const P = f(); return { P, mur: P.some((p, i) => murs.some((q) => croise(p, q, P[i + 1], q) > 0)) }; });
  const places = []; for (let r = 0; r < 2; r++) for (const j of [0, 1, 2, 3, 9, -9]) places.push([r, j]);
  function essai(x, garde) { // garde : la voiture attendue ne quitte pas l'image
    const G = best && x % 5 ? best.G.slice() : []; if (G.length) for (let k = 1 + Math.floor(hasard() * 3); k--;) G[Math.floor(hasard() * G.length)] = hasard();
    let rang = 0; const tirage = () => { if (rang === G.length) G.push(x ? hasard() : 0); return G[rang++]; }, force = [1, .4, 2.5][Math.floor(tirage() * 3)], al = (v) => tirage() * v * force, vite = tirage() > .5;
    const l = {}, out = [], pris = new Set(), dehors = {}, e = { G, out, garde }; let fin = 0; bougent.forEach((id) => { l[id] = []; });
    const en = (id, t) => { const m = l[id]; for (let i = m.length - 1; i >= 0; i--) if (t >= m[i].t) return m[i].loin && t >= m[i].fin ? null : m[i].P[Math.min(m[i].P.length - 1, t - m[i].t)]; return fixe[id] || null; };
    const gene = (id, P, t, loin) => { const N = loin ? t + P.length : Math.max(t + P.length, fin + 1); for (const o of bougent) { if (o === id) continue; for (let i = t; i < N; i++) { const q = en(o, i); if (q && croise(P[Math.min(P.length - 1, i - t)], q, P[Math.min(P.length - 1, i + 1 - t)], en(o, i + 1)) > 0) return true; } } return false; };
    const depart = (id, c, t, loin) => { if (c.mur) return -1; for (; t <= fin + 2; t += 2) if (!gene(id, c.P, t, loin)) return t; return -1; };
    const pose = (id, genre, w, t, P, loin) => { const m = { t, P, fin: t + P.length, loin }; l[id].push(m); fin = Math.max(fin, m.fin); out.push([id, genre, w[0], w[1], t]); };
    const libre = (id) => (l[id].length ? l[id][l[id].length - 1].fin : 0);
    /* sortir dans la rue : la place la plus vite atteinte, plus loin quand d'autres suivent */
    function sortir(id, genre, c, route, t, suivent) {
      let b = null; places.forEach(([r, j]) => {
        const loin = Math.abs(j) === 9, y = M.long(j); if (loin ? garde && id === s.id : pris.has(r + ':' + j) || Math.abs(y - c) < M.VIR * .98) return;
        const w = { r, j, s: y > c ? 1 : -1 }, q = chemin(id + genre + r + j, () => route(w)), d = depart(id, q, t, loin); if (d < 0) return;
        const cout = d + q.P.length + (loin ? 45 : -suivent * Math.abs(y - c) / M.KL * 9) + al(60); if (!b || cout < b.cout) b = { cout, w, d, P: q.P, loin };
      });
      if (!b) return false; if (!b.loin) pris.add(b.w.r + ':' + b.w.j); dehors[id] = b.w; pose(id, genre, [b.w.r, b.w.j], b.d, b.P, b.loin); return true;
    }
    /* revenir de la rue : de sa place, ou de loin par le bout où elle est partie */
    const retours = (w) => (Math.abs(w.j) === 9 ? [0, 1].map((r) => ({ r, j: w.j, s: Math.sign(w.j) })) : [w]);
    function revenir(id, cle, route) { let b = null; retours(dehors[id]).forEach((w) => { const q = chemin(id + cle + w.r + w.j + w.s, () => route(w)), d = depart(id, q, libre(id)); if (d >= 0 && (!b || d + q.P.length < b.d + b.P.length)) b = { w, d, P: q.P }; }); return b; }

    /* remettre : la plus au fond de sa file d'abord, et parmi celles qui peuvent partir, la première arrivée */
    const reste = s.type === 'arrivee' ? [] : s.remis.map((r) => r.slice());
    function rendre(veut) {
      for (;;) {
        const l = reste.filter((r) => veut(r) && !reste.some((o) => o[1] === r[1] && o[2] < r[2])); if (!l.length) return true;
        let b = null; l.forEach((r) => { const e = revenir(r[0], 'r', (w) => ROUTES.ranger(w, r[1], r[2])); if (e) { const c = e.d + e.P.length + al(30); if (!b || c < b.c) b = Object.assign(e, { r, c }); } });
        if (!b) return false; pose(b.r[0], 3, [b.w.r, b.w.j], b.d, b.P); if (dehors[b.r[0]]) pris.delete(dehors[b.r[0]].r + ':' + dehors[b.r[0]].j); reste.splice(reste.indexOf(b.r), 1);
      }
    }

    if (s.type === 'arrivee') { const P = ROUTES.arriver(s.remis[0][1], s.remis[0][2]); pose(s.id, 5, [0, 0], 0, P); e.fin = fin; return e; }
    const sort = s.bouge.map((b) => b[0]).concat(s.type === 'pole' && !s.droit ? [s.id] : []).map((id) => [id].concat(ou(id))).sort((a, b) => b[2] - a[2] || (a[0] === s.id) - (b[0] === s.id) || a[1] - b[1] + al(6) - al(6));
    for (let i = 0; i < sort.length; i++) { const [id, f, k] = sort[i]; if (!sortir(id, 0, M.file(f), (w) => ROUTES.sortir(f, k, w), i * 3, sort.length - 1 - i + (s.sort ? 1 : 0))) return e; }
    if (s.type === 'rendues') {
      const partent = s.ids.map((id) => [id].concat(ou(id))).sort((a, b) => b[2] - a[2] || al(2) - al(2));
      for (let i = 0; i < partent.length; i++) { const [id, f, k] = partent[i]; let b = null; for (const j of [9, -9]) { const q = chemin(id + 'p' + j, () => ROUTES.partir(f, k, j)), d = q.P.length ? depart(id, q, i * 6, true) : -1; if (d >= 0 && (!b || d + (j < 0 ? 6 : 0) < b.d)) b = { d, j, P: q.P }; } if (!b) return e; pose(id, 4, [0, b.j], b.d, b.P, true); }
    } else {
      /* la file d'où sort la voiture attendue n'est pas celle qui se vide pour le pôle : on peut la refermer tout de suite */
      if (!s.droit && s.de[0] !== s.par && vite && !rendre((r) => r[1] === s.de[0] && r[0] !== s.sort)) return e;
      if (s.sort && !sortir(s.sort, 1, M.file(s.par), (w) => ROUTES.quitter(s.pole, s.par, w), 0, 0)) return e;
      let b; if (s.droit) { const q = chemin('droit', () => ROUTES.toutDroit(s.de[0], s.de[1], s.pole)); b = { w: { r: 0, j: 0 }, d: depart(s.id, q, 0), P: q.P }; if (b.d < 0) return e; } else b = revenir(s.id, 'e', (w) => ROUTES.entrer(w, s.par, s.pole));
      if (!b) return e; pose(s.id, 2, [b.w.r, b.w.j], b.d, b.P); if (dehors[s.id]) pris.delete(dehors[s.id].r + ':' + dehors[s.id].j);
    }
    if (rendre(() => true)) e.fin = fin; return e;
  }
  for (const garde of [true, false]) { // d'abord en gardant à l'image la voiture attendue ; sans solution, on l'autorise à s'éloigner
    const t0 = Date.now(); do { const e = essai(n++, garde); if (!best || (e.fin ? !best.fin || e.fin <= best.fin : !best.fin && e.out.length >= best.out.length)) best = e; if (s.type === 'arrivee') break; } while (Date.now() - t0 < (best.fin ? secondes : secondes * (garde ? 5 : 15)) * 1000);
    if (best.fin) break;
  }
  return best.fin ? Object.assign(best, { n }) : null;
}

/* ---------- la recherche d'un placement ---------- */
const D0 = 13 * 60 + 30, jour = (id, t) => { const x = prochain(id, t); return x === Infinity ? 1e9 : x < J ? x : Math.floor(x / J) * J; }; // ce qui s'écrit sur le toit : une heure aujourd'hui, un jour ensuite
const inversions = (files, t) => { let n = 0; files.forEach((f) => { for (let i = 0; i < f.length; i++) for (let k = i + 1; k < f.length; k++) if (jour(f[k], t) > jour(f[i], t)) n++; }); return n; };
function cherchePlacement(pas, graine, depart) {
  let g = graine; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, R = (n) => Math.floor(al() * n);
  /* le moins de voitures à sortir, l'après-midi et le lendemain matin, jamais beaucoup de monde à la fois, le moins de passages dérangés, et à aucun moment une voiture devant une autre qui ressort plus tôt : cela se verrait sur les toits */
  const cout = (p) => {
    const r = derouler(p, ORDRE); let inv = inversions(r.debut, D0 - 1) * 2; r.suite.forEach((s) => { inv += inversions(s.files, s.t); });
    p.vus = r.vus; return r.total + r.matin.total * .95 + r.casse * 40 + Math.max(0, r.max - 3) * 1.2 + r.suite.filter((s) => s.bouge.length).length * .4 + inv * 1.5 + r.suite[0].bouge.length * 2;
  };
  const chaud = depart ? .6 : 2.5; let p = depart ? { debut: depart.debut, suite: depart.suite } : { debut: ORDRE.map(() => R(FILES)), suite: {} }, c = cout(p), T = chaud, best = c, bx = p; const f = Math.pow(.04 / chaud, 1 / pas), n = ORDRE.length;
  for (let s = 0; s < pas; s++) {
    T *= f; const q = { debut: p.debut.slice(), suite: Object.assign({}, p.suite) }, u = al();
    if (al() < .07) { const a = R(FILES), b = R(FILES), z = (f) => (f === a ? b : f === b ? a : f); q.debut = q.debut.map(z); Object.keys(q.suite).forEach((k) => { q.suite[k] = [z(q.suite[k][0]), q.suite[k][1]]; }); } // deux files échangées
    else if (u < .25) { const i = R(n), j = R(n); [q.debut[i], q.debut[j]] = [q.debut[j], q.debut[i]]; } else if (u < .4) q.debut[R(n)] = R(FILES); else if (p.vus.length) q.suite[p.vus[R(p.vus.length)]] = [R(FILES), R(6)];
    const d = cout(q); if (d <= c || al() < Math.exp((c - d) / T)) { p = q; c = d; if (c < best) { best = c; bx = { debut: p.debut.slice(), suite: Object.assign({}, p.suite), vus: p.vus }; } }
  }
  const S = {}; bx.vus.forEach((k) => { if (bx.suite[k]) S[k] = bx.suite[k]; }); return { plan: { debut: bx.debut, suite: S }, cout: best };
}
const ecrire = (nom, val) => { const t = fs.readFileSync(CALCUL, 'utf8'), re = new RegExp('(const ' + nom + ' = ).*;\\n'); if (!re.test(t)) throw new Error(nom + ' introuvable'); fs.writeFileSync(CALCUL, t.replace(re, () => 'const ' + nom + ' = ' + JSON.stringify(val) + ';\n')); console.log(nom + ' écrit dans ' + path.relative(process.cwd(), CALCUL)); };
const nom = (s) => (s.id ? V[s.id].n : s.ids.length + ' clients'), h = (t) => Math.floor(t / 60) + ' h ' + String(t % 60).padStart(2, '0');

if (!isMainThread) {
  const { taches, secondes, pas, graines } = workerData;
  if (graines) graines.forEach((g) => parentPort.postMessage({ g, r: cherchePlacement(pas, g, g ? null : PLAN) }));
  else taches.forEach(({ mode, n, p }) => parentPort.postMessage({ mode, n, r: chercheBallet(p, secondes) }));
} else if (require.main === module) {
  const a = process.argv.slice(2), ecrit = a.includes('--ecrire'), [quoi, x, y] = a.filter((b) => !b.startsWith('--')), R = { fil: derouler('fil'), sortie: derouler(PLAN) };
  if (quoi === 'placement') {
    const N = +y || 9, NB = 3; let mieux = null, restent = NB; // départ 0 : le placement inscrit
    const bilan = (r) => { const S = derouler(r.plan); return S.total + ' voitures sorties au lieu de ' + R.fil.total + ', jusqu’à ' + S.max + ' au volant, ' + S.matin.total + ' le lendemain matin au lieu de ' + R.fil.matin.total + ' (coût ' + r.cout.toFixed(2) + ')'; };
    for (let i = 0; i < NB; i++) new Worker(__filename, { workerData: { pas: +x || 40000, graines: Array.from({ length: N }, (_, k) => k * 7).filter((g, k) => k % NB === i) } }).on('message', ({ g, r }) => { console.log('départ ' + g / 7 + ' : ' + bilan(r)); if (!mieux || r.cout < mieux.cout - 1e-9 || (g === 0 && r.cout <= mieux.cout + 1e-9)) mieux = r; }).on('exit', () => {
      if (--restent) return; console.log('gardé : ' + bilan(mieux) + '\n' + JSON.stringify(mieux.plan)); if (ecrit) ecrire('PLAN', mieux.plan);
    });
  } else if (quoi === 'ballet') {
    const T = Object.keys(R).flatMap((mode) => passages(R[mode]).map((p, n) => ({ mode, n, p }))).filter((t) => !y || y === t.mode + ':' + t.n), garde = (l) => (y ? l.map((o) => ({ out: o })) : []), out = { fil: garde(BALLETS.fil), sortie: garde(BALLETS.sortie) }, NB = Math.min(3, T.length); let restent = NB;
    for (let i = 0; i < NB; i++) new Worker(__filename, { workerData: { taches: T.filter((t, k) => k % NB === i), secondes: +x || 4 } }).on('message', ({ mode, n, r }) => { out[mode][n] = r; console.log((mode + '   ').slice(0, 7) + h(R[mode].suite[n].t) + '  ' + nom(R[mode].suite[n]) + ' : ' + (r ? (r.fin * M.DT / 1000).toFixed(1) + ' s, ' + r.n + ' essais' + (r.garde ? '' : ', la voiture attendue sort de l\'image') : 'AUCUN trajet sans contact')); }).on('exit', () => {
      if (--restent) return; const rate = Object.values(out).flat().filter((r) => !r).length; if (rate) { console.log(rate + ' passage(s) sans solution : rien n’est écrit'); process.exitCode = 1; return; }
      const B = { fil: out.fil.map((r) => r.out), sortie: out.sortie.map((r) => r.out) }; if (ecrit) ecrire('BALLETS', B); else console.log(JSON.stringify(B));
    });
  } else {
    let mal = 0; Object.keys(R).forEach((mode) => {
      const r = R[mode]; let tot = 0; console.log((mode === 'fil' ? 'au fil des arrivées' : 'par ordre de sortie') + ' : ' + r.total + ' voitures sorties, jusqu’à ' + r.max + ' au volant, ' + r.matin.total + ' le lendemain matin' + (r.casse ? ', ' + r.casse + ' SANS PLACE' : '')); mal += r.casse;
      passages(r).forEach(({ s, avant }, n) => { const c = relire(avant, s, BALLETS[mode][n]); tot += c.fin; if (c.pire) mal++; console.log('  ' + h(s.t) + '  ' + nom(s) + ' : ' + s.bouge.length + ' à sortir, ' + (c.fin * M.DT / 1000).toFixed(1) + ' s' + (c.pire ? ', CONTACT ' + c.pire.toFixed(2) + ' ' + c.qui : '')); }); console.log('  en tout ' + (tot * M.DT / 1000).toFixed(0) + ' s de mouvement');
    });
    console.log(mal ? mal + ' défaut(s)' : 'aucun contact'); process.exitCode = mal ? 1 : 0;
  }
}
module.exports = { ecart, touche, relire, passages, chercheBallet, cherchePlacement, inversions };
