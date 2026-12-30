#!/usr/bin/env node
/* =============================================================================
   La cour de l'Atelier (écran 8) : vérifier et recalculer.
     node tools/parc.cjs                             relit les deux après-midi : le compte, et aucune voiture qui en touche une autre
     node tools/parc.cjs placement [pas] [graine]    cherche où garer chaque voiture (recuit simulé)
     node tools/parc.cjs ballet [secondes]           cherche les trajets de chaque passage, tant de secondes chacun
   --ecrire inscrit le résultat (PLAN ou BALLETS) dans src/js/atelier.parc-1-calcul.js. Après une donnée changée : placement, puis ballet.
   ============================================================================= */
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const SRC = path.join(__dirname, '../src/js/'), CALCUL = SRC + 'atelier.parc-1-calcul.js';
require(CALCUL); require(SRC + 'atelier.parc-2-ballet.js');
const { V, ORDRE, FILES, PLAN, BALLETS, derouler, prochain, M, ROUTES, trajets } = globalThis.PARC;

/* ---------- deux voitures : l'écart entre leurs lignes de milieu, longues de 1,22 largeur ; une voiture fait 0,92 de large, coins ronds ---------- */
const MIN = .92, BRAS = .61, RAD = Math.PI / 180;
function ecart(p, q) {
  const dx = q[0] - p[0], dy = q[1] - p[1]; if (dx * dx + dy * dy > (MIN + 2 * BRAS) * (MIN + 2 * BRAS)) return 9;
  const ux = Math.cos(p[2] * RAD) * BRAS, uy = Math.sin(p[2] * RAD) * BRAS, vx = Math.cos(q[2] * RAD) * BRAS, vy = Math.sin(q[2] * RAD) * BRAS;
  const x = ux * vy - uy * vx; if (Math.abs(x) > 1e-9) { const s = (dx * vy - dy * vx) / x, t = (dx * uy - dy * ux) / x; if (Math.abs(s) <= 1 && Math.abs(t) <= 1) return 0; }
  const point = (px, py, sx, sy) => { const k = Math.max(-1, Math.min(1, (px * sx + py * sy) / (BRAS * BRAS))); return Math.hypot(px - k * sx, py - k * sy); }; // du point au segment centré en 0
  return Math.min(point(dx + vx, dy + vy, ux, uy), point(dx - vx, dy - vy, ux, uy), point(ux - dx, uy - dy, vx, vy), point(-ux - dx, -uy - dy, vx, vy));
}
const touche = (p, q) => { const e = ecart(p, q); return e < MIN - .002 ? 1 - e / MIN : 0; };
const postes = (avant) => { const o = {}; avant.files.forEach((f, i) => f.forEach((id, k) => { o[id] = [M.place(k), M.file(i), 0]; })); avant.poles.forEach((id, i) => { if (id) o[id] = [M.aPole, M.pole(i), 0]; }); return o; };

/* ---------- la relecture d'une partition ---------- */
function relire(avant, s, partition) {
  const L = trajets(avant, s, partition), fixe = postes(avant), ids = new Set(Object.keys(fixe).concat(L.map((m) => m.id))), fin = Math.max(...L.map((m) => m.fin)); let pire = 0, qui = '';
  const en = (id, t) => { let m = null; L.forEach((x) => { if (x.id === id && t >= x.t && (!m || x.t > m.t)) m = x; }); if (!m) return fixe[id] || null; return m.loin && t >= m.fin ? null : m.P[Math.min(m.P.length - 1, t - m.t)]; };
  const mobiles = [...new Set(L.map((m) => m.id))];
  for (let t = 0; t <= fin; t++) for (const a of mobiles) { const p = en(a, t); if (p) for (const b of ids) { if (a === b || (mobiles.includes(b) && b < a)) continue; const q = en(b, t), e = q ? touche(p, q) : 0; if (e > pire) { pire = e; qui = V[a].n + ' et ' + V[b].n + ' au pas ' + t; } } }
  return { pire, qui, fin };
}
const passages = (r) => r.suite.map((s, n) => ({ s, avant: n ? r.suite[n - 1] : { files: r.debut, poles: r.debutPoles } }));

/* ---------- la recherche d'un ballet : on dégage, on fait entrer, on remet ; des places et des ordres tirés au sort, on garde le plus bref sans contact ---------- */
function chercheBallet({ s, avant }, secondes, graine) {
  let g = graine || 11; const hasard = () => (g = (g * 48271) % 2147483647) / 2147483647, cache = {}, fixe = postes(avant), t0 = Date.now(); let best = null, n = 0;
  const memo = (k, f) => cache[k] || (cache[k] = f()), ou = (id) => { const i = avant.files.findIndex((f) => f.includes(id)); return [i, avant.files[i].indexOf(id)]; };
  const bougent = new Set((s.ids || [s.id]).concat(s.bouge.map((b) => b[0]), s.sort || [])), murs = Object.keys(fixe).filter((id) => !bougent.has(id)).map((id) => fixe[id]);
  const chemin = (k, f) => memo(k, () => { const P = f(); return { P, mur: P.some((p) => murs.some((q) => touche(p, q) > 0)) }; });
  const places = []; for (let r = 0; r < 2; r++) for (const j of [0, 1, 2, 3, 9, -9]) places.push([r, j]);
  function essai(x) {
    const l = {}, out = [], pris = new Set(), dehors = {}, force = [1, .4, 2.5][x % 3], al = (v) => (x ? hasard() * v * force : 0); let fin = 0; bougent.forEach((id) => { l[id] = []; });
    const en = (id, t) => { const m = l[id]; for (let i = m.length - 1; i >= 0; i--) if (t >= m[i].t) return m[i].loin && t >= m[i].fin ? null : m[i].P[Math.min(m[i].P.length - 1, t - m[i].t)]; return fixe[id] || null; };
    const gene = (id, P, t, loin) => { const N = loin ? t + P.length : Math.max(t + P.length, fin + 1); for (const o of bougent) { if (o === id) continue; for (let i = t; i < N; i++) { const q = en(o, i); if (q && touche(P[Math.min(P.length - 1, i - t)], q) > 0) return true; } } return false; };
    const depart = (id, c, t, loin) => { if (c.mur) return -1; for (; t <= fin + 2; t += 2) if (!gene(id, c.P, t, loin)) return t; return -1; };
    const pose = (id, genre, w, t, P, loin) => { const m = { t, P, fin: t + P.length, loin }; l[id].push(m); fin = Math.max(fin, m.fin); out.push([id, genre, w[0], w[1], t]); };
    const libre = (id) => (l[id].length ? l[id][l[id].length - 1].fin : 0);
    /* sortir dans la rue : la place la plus vite atteinte, plus loin quand d'autres suivent */
    function sortir(id, genre, c, route, t, suivent) {
      let b = null; places.forEach(([r, j]) => {
        const loin = Math.abs(j) === 9, y = M.long(j); if (!loin && (pris.has(r + ':' + j) || Math.abs(y - c) < M.VIR * .98)) return;
        const w = { r, j, s: y > c ? 1 : -1 }, q = chemin(id + genre + r + j, () => route(w)), d = depart(id, q, t, loin); if (d < 0) return;
        const cout = d + q.P.length + (loin ? 45 : -suivent * Math.abs(y - c) / M.KL * 9) + al(60); if (!b || cout < b.cout) b = { cout, w, d, P: q.P, loin };
      });
      if (!b) return false; if (!b.loin) pris.add(b.w.r + ':' + b.w.j); dehors[id] = b.w; pose(id, genre, [b.w.r, b.w.j], b.d, b.P, b.loin); return true;
    }
    /* revenir de la rue : de sa place, ou de loin par l'un ou l'autre bout */
    const retours = (w) => (Math.abs(w.j) === 9 ? [[0, 9], [0, -9], [1, 9], [1, -9]].map(([r, j]) => ({ r, j, s: Math.sign(j) })) : [w]);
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

    if (s.type === 'arrivee') { const P = ROUTES.arriver(s.remis[0][1], s.remis[0][2]); pose(s.id, 5, [0, 0], 0, P); return { out, fin }; }
    const sort = s.bouge.map((b) => b[0]).concat(s.type === 'pole' && !s.droit ? [s.id] : []).map((id) => [id].concat(ou(id))).sort((a, b) => b[2] - a[2] || (a[0] === s.id) - (b[0] === s.id) || a[1] - b[1] + al(6) - al(6));
    for (let i = 0; i < sort.length; i++) { const [id, f, k] = sort[i]; if (!sortir(id, 0, M.file(f), (w) => ROUTES.sortir(f, k, w), i * 3, sort.length - 1 - i + (s.sort ? 1 : 0))) return null; }
    if (s.type === 'rendues') {
      const partent = s.ids.map((id) => [id].concat(ou(id))).sort((a, b) => b[2] - a[2] || al(2) - al(2));
      for (let i = 0; i < partent.length; i++) { const [id, f, k] = partent[i]; let b = null; for (const j of [9, -9]) { const q = chemin(id + 'p' + j, () => ROUTES.partir(f, k, j)), d = q.P.length ? depart(id, q, i * 6, true) : -1; if (d >= 0 && (!b || d + (j < 0 ? 6 : 0) < b.d)) b = { d, j, P: q.P }; } if (!b) return null; pose(id, 4, [0, b.j], b.d, b.P, true); }
    } else {
      /* la file d'où sort la voiture attendue n'est pas celle qui se vide pour le pôle : on peut la refermer tout de suite */
      if (!s.droit && s.de[0] !== s.par && x % 2 && !rendre((r) => r[1] === s.de[0] && r[0] !== s.sort)) return null;
      if (s.sort && !sortir(s.sort, 1, M.file(s.par), (w) => ROUTES.quitter(s.pole, s.par, w), 0, 0)) return null;
      let b; if (s.droit) { const q = chemin('droit', () => ROUTES.toutDroit(s.de[0], s.de[1], s.pole)); b = { w: { r: 0, j: 0 }, d: depart(s.id, q, 0), P: q.P }; if (b.d < 0) return null; } else b = revenir(s.id, 'e', (w) => ROUTES.entrer(w, s.par, s.pole));
      if (!b) return null; pose(s.id, 2, [b.w.r, b.w.j], b.d, b.P); if (dehors[s.id]) pris.delete(dehors[s.id].r + ':' + dehors[s.id].j);
    }
    return rendre(() => true) ? { out, fin } : null;
  }
  do { const e = essai(n++); if (e && (!best || e.fin < best.fin)) best = e; if (s.type === 'arrivee') break; } while (Date.now() - t0 < (best ? secondes : secondes * 15) * 1000);
  return best && Object.assign(best, { n });
}

/* ---------- la recherche d'un placement ---------- */
function cherchePlacement(pas, graine) {
  let g = graine; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, R = (n) => Math.floor(al() * n);
  const cout = (p) => { // le moins de voitures à sortir, jamais beaucoup de monde à la fois, et une cour déjà dans l'ordre pour demain
    const r = derouler(p, ORDRE, true); let inv = 0; r.files.forEach((l) => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (prochain(l[j], 1080) > prochain(l[i], 1080)) inv++; });
    p.vus = r.vus; return r.total + r.casse * 40 + Math.max(0, r.max - 3) * 1.2 + r.fois * .3 + inv * .02;
  };
  let p = { debut: ORDRE.map(() => R(FILES)), suite: {} }, c = cout(p), T = 2.5, best = c, bx = p; const f = Math.pow(.04 / 2.5, 1 / pas), n = ORDRE.length;
  for (let s = 0; s < pas; s++) {
    T *= f; const q = { debut: p.debut.slice(), suite: Object.assign({}, p.suite) }, u = al();
    if (u < .25) { const i = R(n), j = R(n); [q.debut[i], q.debut[j]] = [q.debut[j], q.debut[i]]; } else if (u < .4) q.debut[R(n)] = R(FILES); else if (p.vus.length) q.suite[p.vus[R(p.vus.length)]] = [R(FILES), R(6)];
    const d = cout(q); if (d <= c || al() < Math.exp((c - d) / T)) { p = q; c = d; if (c < best) { best = c; bx = { debut: p.debut.slice(), suite: Object.assign({}, p.suite), vus: p.vus }; } }
  }
  const S = {}; bx.vus.forEach((k) => { if (bx.suite[k]) S[k] = bx.suite[k]; }); return { plan: { debut: bx.debut, suite: S }, cout: best };
}
const ecrire = (nom, val) => { const t = fs.readFileSync(CALCUL, 'utf8'), re = new RegExp('(const ' + nom + ' = ).*;\\n'); if (!re.test(t)) throw new Error(nom + ' introuvable'); fs.writeFileSync(CALCUL, t.replace(re, () => 'const ' + nom + ' = ' + JSON.stringify(val) + ';\n')); console.log(nom + ' écrit dans ' + path.relative(process.cwd(), CALCUL)); };
const nom = (s) => (s.id ? V[s.id].n : s.ids.length + ' clients'), h = (t) => Math.floor(t / 60) + ' h ' + String(t % 60).padStart(2, '0');

if (!isMainThread) {
  const { taches, secondes } = workerData; taches.forEach(({ mode, n, p }) => parentPort.postMessage({ mode, n, r: chercheBallet(p, secondes) }));
} else if (require.main === module) {
  const a = process.argv.slice(2), ecrit = a.includes('--ecrire'), [quoi, x, y] = a.filter((b) => !b.startsWith('--')), R = { fil: derouler('fil'), sortie: derouler(PLAN) };
  if (quoi === 'placement') {
    const r = cherchePlacement(+x || 60000, +y || 22), S = derouler(r.plan); console.log(S.total + ' voitures sorties au lieu de ' + R.fil.total + ', jusqu’à ' + S.max + ' au volant (coût ' + r.cout.toFixed(2) + ')\n' + JSON.stringify(r.plan)); if (ecrit) ecrire('PLAN', r.plan);
  } else if (quoi === 'ballet') {
    const T = Object.keys(R).flatMap((mode) => passages(R[mode]).map((p, n) => ({ mode, n, p }))), out = { fil: [], sortie: [] }, NB = 3; let restent = NB;
    for (let i = 0; i < NB; i++) new Worker(__filename, { workerData: { taches: T.filter((t, k) => k % NB === i), secondes: +x || 4 } }).on('message', ({ mode, n, r }) => { out[mode][n] = r; console.log((mode + '   ').slice(0, 7) + h(R[mode].suite[n].t) + '  ' + nom(R[mode].suite[n]) + ' : ' + (r ? (r.fin * M.DT / 1000).toFixed(1) + ' s, ' + r.n + ' essais' : 'AUCUN trajet sans contact')); }).on('exit', () => {
      if (--restent) return; const rate = Object.values(out).flat().filter((r) => !r).length; if (rate) { console.log(rate + ' passage(s) sans solution : rien n’est écrit'); process.exitCode = 1; return; }
      const B = { fil: out.fil.map((r) => r.out), sortie: out.sortie.map((r) => r.out) }; if (ecrit) ecrire('BALLETS', B); else console.log(JSON.stringify(B));
    });
  } else {
    let mal = 0; Object.keys(R).forEach((mode) => {
      const r = R[mode]; let tot = 0; console.log((mode === 'fil' ? 'au fil des arrivées' : 'par ordre de sortie') + ' : ' + r.total + ' voitures sorties, jusqu’à ' + r.max + ' au volant' + (r.casse ? ', ' + r.casse + ' SANS PLACE' : '')); mal += r.casse;
      passages(r).forEach(({ s, avant }, n) => { const c = relire(avant, s, BALLETS[mode][n]); tot += c.fin; if (c.pire) mal++; console.log('  ' + h(s.t) + '  ' + nom(s) + ' : ' + s.bouge.length + ' à sortir, ' + (c.fin * M.DT / 1000).toFixed(1) + ' s' + (c.pire ? ', CONTACT ' + c.pire.toFixed(2) + ' ' + c.qui : '')); }); console.log('  en tout ' + (tot * M.DT / 1000).toFixed(0) + ' s de mouvement');
    });
    console.log(mal ? mal + ' défaut(s)' : 'aucun contact'); process.exitCode = mal ? 1 : 0;
  }
}
module.exports = { ecart, touche, relire, passages, chercheBallet, MIN };
