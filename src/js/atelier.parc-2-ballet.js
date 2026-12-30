/* =============================================================================
   ATELIER · écran 8, la cour · 2. la géométrie et les trajets.
   Tout est en largeurs de voiture, dans un repère (a, c) : a va de la rue vers les pôles, c court le long de la rue. L'écran en fait
   un plan couché (la rue à gauche) ou debout (la rue en bas), à l'échelle de la place qu'il a : les trajets restent les mêmes.
   Un ballet est une partition, un mouvement par ligne : [voiture, genre, rang, place, départ].
     genre : 0 sort de sa file, 1 quitte son pôle, 2 entre au pôle, 3 se range, 4 part avec son client, 5 arrive.
     rang et place dans la rue : rang 0 côté cour, 1 côté trottoir ; places 0 à 3 dans le plan, 9 et -9 plus loin dans la rue.
     départ : en pas de DT millisecondes.
   Les partitions (BALLETS, dans le fichier 1) sont cherchées et vérifiées par tools/parc.cjs : aucune voiture n'en touche une autre.
   ============================================================================= */
(function (root) {
  'use strict';
  const PARC = root.MO ? root.MO.parc : root.PARC;
  const { FILES, PROF } = PARC;
  const KL = 2.14, SL = KL * 1.05, LARG = 1.18, RUE = 2.75, POLE = 2.78, DT = 40; // voiture : 1 × 2,14 ; pas des places ; largeur d'une file ; rue ; profondeur d'un pôle
  const T = FILES * LARG, F0 = RUE + .11, A0 = F0 + PROF * SL + .055, P0 = A0 + .09, LONG = P0 + POLE, VIR = KL * .8, LOIN = 3.2;
  const file = (i) => (i + .5) * LARG, pole = (p) => (p + .5) * 2 * LARG, place = (k) => A0 - .055 - (k + .5) * SL, aPole = P0 + POLE / 2;
  const rang = (r) => RUE / 2 + (r ? -.66 : .66), long = (j) => (j === 9 ? T + LOIN : j === -9 ? -LOIN : T / 2 + (j - 1.5) * SL);

  /* ---------- un trajet : des lignes et des courbes, parcourues en douceur ; chaque point est [a, c, cap], cap 0 : nez vers les pôles ---------- */
  const douceur = (x) => .22 * x + .78 * x * x * (3 - 2 * x); // départ et arrivée ralentis
  const VIRAGE = .7; // un radian de virage prend le temps de 0,7 largeur en ligne : on tourne plus lentement qu'on ne roule
  /* chemin : [[a, c], [a, c] (ligne) ou [a, c, b, d, e, f] (courbe)…] ; arriere : la voiture recule ; f : allure */
  function etape(chemin, arriere, f) {
    const P = [chemin[0]]; let d = chemin[0];
    chemin.slice(1).forEach((s) => {
      if (s.length === 2) { P.push(s); d = s; return; }
      for (let i = 1; i <= 20; i++) { const t = i / 20, q = 1 - t; P.push([0, 1].map((x) => q * q * q * d[x] + 3 * q * q * t * s[x] + 3 * q * t * t * s[2 + x] + t * t * t * s[4 + x])); }
      d = [s[4], s[5]];
    });
    const E = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-4), D = [0];
    const cap = (i) => Math.atan2(E[i][1] - E[i - 1][1], E[i][0] - E[i - 1][0]), tour = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x)));
    for (let i = 1; i < E.length; i++) D.push(D[i - 1] + Math.hypot(E[i][0] - E[i - 1][0], E[i][1] - E[i - 1][1]) + VIRAGE * ((i > 1 ? tour(cap(i) - cap(i - 1)) : 0) + (i < E.length - 1 ? tour(cap(i + 1) - cap(i)) : 0)) / 2);
    const L = D[D.length - 1]; if (E.length < 2 || L < .02) return [];
    const n = Math.max(6, Math.round((300 + L / KL * 190) * (f || 1) / DT)), out = [];
    const en = (x) => { let i = 1; while (i < D.length - 1 && D[i] < x) i++; const k = (x - D[i - 1]) / (D[i] - D[i - 1]); return [E[i - 1][0] + (E[i][0] - E[i - 1][0]) * k, E[i - 1][1] + (E[i][1] - E[i - 1][1]) * k]; };
    for (let i = 0; i <= n; i++) { const x = L * douceur(i / n), e = Math.min(L * .5, .16), p = en(Math.max(0, x - e)), q = en(Math.min(L, x + e)), o = en(x); out.push([o[0], o[1], Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI + (arriere ? 180 : 0)]); }
    return out;
  }
  function suite(etapes) { // plusieurs étapes bout à bout, le cap continu
    const out = []; etapes.forEach((e) => out.push(...(out.length ? e.slice(1) : e))); let av = 0;
    out.forEach((p, i) => { while (p[2] - av > 180) p[2] -= 360; while (p[2] - av < -180) p[2] += 360; av = p[2]; }); return out;
  }

  /* ---------- les routes ; w = { r, j, s } : une place dans la rue, s le côté vers lequel la voiture a reculé (son nez regarde l'autre) ---------- */
  const versRue = (c, w) => { const a = rang(w.r), v = VIR * w.s; return [[F0 + KL * .3, c], [a + KL * .12, c, a, c + v * .25, a, c + v], [a, long(w.j)]]; };
  const auPole = (p, c) => [[A0 - .4, c], [A0, c, A0 + .7, pole(p), aPole - .3, pole(p)], [aPole, pole(p)]]; // le décalage se fait dans le pôle : la voiture garée à côté garde tout son espace, et l'on finit droit
  function rentree(w, c, fin) { // de la rue à la file c, puis la fin du chemin ; si la file est derrière elle, elle recule d'abord
    const a = rang(w.r), v = VIR * w.s, y = long(w.j), y0 = c + v, derriere = (y - y0) * w.s < -.02, e = derriere ? [etape([[a, y], [a, y0]], true, .8)] : [];
    e.push(etape([[a, derriere ? y0 : y], [a, y0], [a, c + v * .25, a + KL * .12, c, F0 + KL * .3, c]].concat(fin), false)); return suite(e);
  }
  const ROUTES = {
    sortir: (i, k, w) => suite([etape([[place(k), file(i)]].concat(versRue(file(i), w)), true)]),
    quitter: (p, par, w) => { const c = file(par); return suite([etape([[aPole, pole(p)], [aPole - .3, pole(p)], [A0 + .7, pole(p), A0, c, A0 - .4, c]].concat(versRue(c, w)), true, .9)]); },
    entrer: (w, par, p) => rentree(w, file(par), auPole(p, file(par))),
    toutDroit: (i, k, p) => suite([etape([[place(k), file(i)]].concat(auPole(p, file(i))), false)]),
    ranger: (w, i, k) => rentree(w, file(i), [[place(k), file(i)]]),
    partir: (i, k, j) => { const c = file(i), a = rang(0), s = j > 0 ? -1 : 1, y = c + s * VIR; return suite([etape([[place(k), c], [F0 + KL * .3, c], [a + KL * .12, c, a, c + s * VIR * .25, a, y]], true), etape([[a, y], [a, long(j)]], false, .8)]); },
    arriver: (i, k) => { const c = file(i), a = rang(0); return suite([etape([[a, -LOIN], [a, Math.max(.02 - LOIN, c - VIR)], [a, c - VIR * .25, a + KL * .12, c, F0 + KL * .3, c], [place(k), c]], false)]); },
  };
  const cote = (w, c) => (w.j === 9 ? 1 : w.j === -9 ? -1 : long(w.j) > c ? 1 : -1);

  /* La partition d'un passage, dépliée : { id, genre, t, P : points, fin, loin : finit hors du plan }. avant : l'état de la cour avant le passage */
  function trajets(avant, s, partition) {
    const dehors = {}, ou = (id) => { const i = avant.files.findIndex((f) => f.includes(id)); return [i, i < 0 ? -1 : avant.files[i].indexOf(id)]; };
    return partition.map(([id, genre, r, j, t]) => {
      const [i, k] = ou(id), w = { r, j, s: 0 }; let P;
      if (genre === 0) { w.s = cote(w, file(i)); P = ROUTES.sortir(i, k, w); dehors[id] = w; }
      else if (genre === 1) { w.s = cote(w, file(s.par)); P = ROUTES.quitter(s.pole, s.par, w); dehors[id] = w; }
      else if (genre === 4) P = ROUTES.partir(i, k, j);
      else if (genre === 5) P = ROUTES.arriver(s.remis[0][1], s.remis[0][2]);
      else {
        w.s = Math.abs(j) === 9 ? Math.sign(j) : (dehors[id] || w).s; // le même côté qu'à la sortie
        if (genre === 2) P = s.droit ? ROUTES.toutDroit(i, k, s.pole) : ROUTES.entrer(w, s.par, s.pole);
        else { const d = s.remis.find((x) => x[0] === id); P = ROUTES.ranger(w, d[1], d[2]); }
      }
      return { id, genre, t, P, fin: t + P.length, loin: genre === 4 || (genre < 2 && Math.abs(j) === 9) };
    });
  }
  Object.assign(PARC, { M: { KL, SL, LARG, RUE, POLE, DT, T, F0, A0, P0, LONG, VIR, LOIN, file, pole, place, aPole, rang, long }, ROUTES, trajets });
})(typeof window === 'undefined' ? globalThis : window);
