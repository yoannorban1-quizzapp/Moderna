/* =============================================================================
   ATELIER · écran 8, la cour · 3. l'écran.
   Une seule horloge : (mode, n, tau), n le passage en cours, tau les millisecondes écoulées dans ce passage. image() dessine cet instant,
   quel qu'il soit : lire, arrêter, revenir en arrière ou tourner l'appareil ne sont que des changements de ces trois nombres.
   Un passage a quatre temps : on voit qui est attendu, l'équipe est appelée, les voitures bougent, chacun retourne à son poste.
   Rien ne part tout seul : « Dérouler l'après-midi » lance, la frise du bas va droit à un passage.
   ============================================================================= */
(function () {
  'use strict';
  const MO = window.MO; if (!MO || !MO.parc) return;
  const PARC = MO.parc, { V, POLES, FILES, J, M, BALLETS, PLAN, derouler, prochain, trajets } = PARC, P = 'atelier', ECRAN = 8;
  const scr = MO.$('.screen[data-product="atelier"][data-step="' + ECRAN + '"]'); if (!scr) return;
  const $ = (s) => scr.querySelector(s), $$ = (s) => Array.from(scr.querySelectorAll(s));
  const NB = '\u00A0', FI = '\u202F', JOURS = ['', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const heure = (t, e) => Math.floor(t / 60) + (e || NB) + 'h' + (t % 60 ? (e || NB) + String(t % 60).padStart(2, '0') : '');
  const pendule = (t) => Math.floor(t / 60) + NB + 'h' + NB + String(t % 60).padStart(2, '0');
  const pl = (n, s) => n + NB + s + (n > 1 ? 's' : ''), nom = (id) => V[id].n.replace(/ /g, NB);
  const calme = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const D0 = 13 * 60 + 30, D1 = 18 * 60; // l'après-midi affiché

  /* L'équipe : prénom, son travail, son pôle (null : pas attaché à un pôle) ; les mêmes neuf personnes qu'au Planning du Cockpit */
  const EQUIPE = [['Yanis', 'lavage', 0], ['Inès', 'films', 1], ['Thomas', 'remontage', 2], ['Lucas', 'tôlerie', 2], ['Mehdi', 'préparation', 3], ['Sofiane', 'peinture', 3], ['Julien', 'peinture', 3], ['Karim', 'contrôles', null], ['Sarah', 'accueil', null]];
  const KARIM = 7, SARAH = 8, RELAIS = [6, 3, 4, 2, 1, 5, 0]; // dans quel ordre on vient en renfort

  /* ---------- les deux après-midi : qui prend quel volant, qui guide, quels pôles s'arrêtent ----------
     Ceux du pôle prennent la voiture qui entre et celle qui sort. À partir de trois voitures à dégager, Karim guide et Sarah tient la
     rue ; en dessous, ils prennent le volant les premiers. */
  const R = { fil: derouler('fil'), sortie: derouler(PLAN) };
  Object.keys(R).forEach((mode) => {
    const r = R[mode]; r.arrets = 0;
    r.suite.forEach((s, n) => {
      s.avant = n ? r.suite[n - 1] : { t: D0, files: r.debut, poles: r.debutPoles }; s.partition = BALLETS[mode][n];
      const nb = s.bouge.length, chez = EQUIPE.map((e, i) => i).filter((i) => s.type === 'pole' && EQUIPE[i][2] === s.pole), foule = nb >= 3;
      const ordre = chez.concat(foule ? [] : s.type === 'arrivee' ? [SARAH] : [KARIM, SARAH], RELAIS.filter((i) => !chez.includes(i)));
      const cars = (s.type === 'rendues' ? [] : [s.id]).concat(s.sort || [], s.bouge.map((b) => b[0]));
      s.volant = {}; cars.forEach((id, i) => { s.volant[id] = ordre[i]; }); s.guide = foule ? [KARIM, SARAH] : []; s.gens = Object.values(s.volant).concat(s.guide);
      s.stop = [0, 1, 2, 3].filter((p) => p !== s.pole && EQUIPE.every((e, i) => e[2] !== p || s.gens.includes(i)));
      if (s.gens.length === EQUIPE.length) r.arrets++;
      s.fait = r.suite.slice(0, n).filter((x) => x.type === 'pole'); // les passages au pôle déjà faits, pour l'heure de fin de chacun
    });
  });
  /* les trajets d'un passage et sa durée, calculés au premier besoin */
  function prepare(s) {
    if (s.L) return s;
    s.L = trajets(s.avant, s, s.partition); s.par2 = {}; s.L.forEach((m) => { (s.par2[m.id] = s.par2[m.id] || []).push(m); });
    const fin = Math.max.apply(null, s.L.map((m) => m.fin)) * M.DT, seul = s.type === 'arrivee' || (s.type === 'rendues' && !s.bouge.length);
    s.T = [s.bouge.length ? 800 : 500, seul ? 0 : 560, fin, 380]; s.duree = s.T[0] + s.T[1] + s.T[2] + s.T[3];
    /* l'instant où le plus de voitures sont dehors : l'image montrée à la place du mouvement quand on a demandé moins d'animations */
    let pic = 0, max = -1; for (let x = 0; x < fin / M.DT; x += 2) { const d = Object.values(s.par2).filter((l) => l[0].t < x && x < l[l.length - 1].fin).length; if (d >= max && x < fin / M.DT * .6) { max = d; pic = x; } } s.pic = pic;
    return s;
  }

  /* ---------- les pièces ---------- */
  const plan = $('#at-pc-plan'), sol = $('#at-pc-sol'), frise = $('#at-pc-temps'), go = $('#at-pc-go');
  const ids = Object.keys(V), car = {}, tag = {}, mot = {};
  $('#at-pc-cars').innerHTML = '<div class="at-pc-cible" hidden></div>' + ids.map((id) => '<div class="at-pc-car" style="--paint:' + V[id].c + '"><svg viewBox="0 0 100 214" aria-hidden="true"><use href="#v-' + V[id].k + '"/></svg></div>').join('') + ids.map(() => '<div class="at-pc-tag"><i></i></div>').join('');
  $$('.at-pc-car').forEach((e, i) => { car[ids[i]] = e; }); $$('.at-pc-tag').forEach((e, i) => { tag[ids[i]] = e; mot[ids[i]] = e.firstChild; });
  const cible = $('.at-pc-cible');
  $('#at-pc-poles').innerHTML = POLES.map((p, i) => '<div class="at-pc-pole"></div><div class="at-pc-nom"><b><i>' + (i + 1) + FI + '·' + FI + '</i>' + p + '</b><span></span></div>').join('');
  $('#at-pc-gens').innerHTML = EQUIPE.map(() => '<i class="at-pc-qui"></i>').join('');
  $('#at-pc-equipe').innerHTML = EQUIPE.map((e) => '<li><b>' + e[0] + '</b><span></span></li>').join('');
  const poles = $$('.at-pc-pole'), noms = $$('.at-pc-nom'), points = $$('.at-pc-qui'), lignes = $$('#at-pc-equipe li');
  const met = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; if (k === 'cls') e.className = v; else if (k === 'txt') e.textContent = v; else if (k === 'html') e.innerHTML = v; else e.style[k] = v; } }; // n'écrit que ce qui change

  /* ---------- le plan à l'écran : couché ou debout, selon ce qui donne les plus grandes voitures ---------- */
  let G = null, rue = null;
  function mesure() {
    const W = plan.clientWidth, H = plan.clientHeight; if (!W || !H) return false; if (G && G.W === W && G.H === H) return true;
    const m = 7, bande = 38, h = Math.min((W - m) / M.LONG, (H - 2 * m) / M.T), v = Math.min((H - bande) / M.LONG, (W - 2 * m) / M.T);
    const o = h >= v ? 'h' : 'v', u = Math.max(h, v), L = o === 'h' ? W - m : H - bande, T = o === 'h' ? H : W, jeu = Math.max(0, L - u * M.LONG), a0 = jeu * .5;
    G = { W, H, o, u, a0, c0: (T - u * M.T) / 2, T, fond: M.LONG + (jeu - a0) / u, bande };
    plan.dataset.o = o; plan.toggleAttribute('data-serre', u < (o === 'v' ? 42 : 34)); plan.style.setProperty('--cw', u + 'px'); plan.style.setProperty('--cl', u * M.KL + 'px'); dessineSol(); return true;
  }
  const xy = (a, c) => (G.o === 'h' ? [G.a0 + a * G.u, G.c0 + c * G.u] : [G.c0 + c * G.u, G.H - G.a0 - a * G.u]);
  const tourne = (cap) => cap + (G.o === 'h' ? 90 : 0), en = (p) => 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)';
  function dessineSol() {
    const l = [], bord = [-G.c0 / G.u - .1, (G.T - G.c0) / G.u + .1], g = -G.a0 / G.u - .1;
    const seg = (a, b, c, d, k) => l.push('<path class="' + k + '" d="M' + xy(a, b).map(Math.round) + 'L' + xy(c, d).map(Math.round) + '"/>');
    l.push('<path class="at-pc-rue" d="M' + [xy(g, bord[0]), xy(M.RUE, bord[0]), xy(M.RUE, bord[1]), xy(g, bord[1])].join('L') + 'Z"/>');
    if (G.a0 > 8) { l.push('<path class="at-pc-trottoir" d="M' + [xy(g, bord[0]), xy(-.1, bord[0]), xy(-.1, bord[1]), xy(g, bord[1])].join('L') + 'Z"/>'); seg(-.1, bord[0], -.1, bord[1], 'at-pc-bord'); } // le trottoir d'en face, quand le plan est plus long que la cour
    seg(M.RUE, bord[0], M.RUE, bord[1], 'at-pc-bord'); seg(M.RUE / 2, bord[0], M.RUE / 2, bord[1], 'at-pc-tirets');
    for (let i = 0; i <= FILES; i++) seg(M.F0 + .05, i * M.LARG, M.A0 - .05, i * M.LARG, i % 2 ? 'at-pc-l2' : 'at-pc-l');
    const p = xy(M.RUE / 2, M.T / 2); l.push('<text class="at-pc-tx" transform="translate(' + p + ')' + (G.o === 'h' ? ' rotate(-90)' : '') + '" text-anchor="middle" dominant-baseline="central">Rue Pierre Curie</text>');
    sol.setAttribute('viewBox', '0 0 ' + G.W + ' ' + G.H); sol.innerHTML = l.join(''); rue = sol.querySelector('.at-pc-tx');
    const h = G.o === 'h', e = 3, tp = 2 * M.LARG * G.u, prof = (G.fond - M.P0) * G.u;
    poles.forEach((b, i) => {
      const z = xy(h ? M.P0 : G.fond, 2 * i * M.LARG), w = h ? prof : tp - 2 * e, y = h ? tp - 2 * e : prof, x0 = z[0] + (h ? 0 : e), y0 = z[1] + (h ? e : 0);
      const pose = (n, a, t, c, d) => Object.assign(n.style, { left: a + 'px', top: t + 'px', width: c + 'px', height: d + 'px' });
      pose(b, x0, y0, w, y); if (h) pose(noms[i], x0 + (G.u < 34 ? 5 : 9), y0 + (G.u < 34 ? 5 : 7), w - (G.u < 34 ? 6 : 18), y - (G.u < 34 ? 8 : 13)); else pose(noms[i], x0 - 4, 0, w + 8, G.bande);
    });
  }

  /* ---------- l'instant ---------- */
  let mode = 'fil', n = 0, tau = 0, joue = false, image0 = 0, prev = 0, clic = 0;
  const suite = () => R[mode].suite, fini = () => n >= suite().length;
  /* où en est-on dans le passage : temps 0 à 3, et x le pas du ballet */
  function phase(s) { const T = s.T; if (tau < T[0]) return [0, -1]; if (tau < T[0] + T[1]) return [1, -1]; const x = (tau - T[0] - T[1]) / M.DT; if (tau < T[0] + T[1] + T[2]) return [2, calme() ? (tau < T[0] + T[1] + T[2] * .8 ? s.pic : 1e6) : x]; return [3, 1e6]; }
  /* la place d'une voiture : [a, c, cap], null si elle est hors du plan */
  function place(id, e, s, x) {
    const l = s && x >= 0 && s.par2[id]; let m = null; if (l) for (let i = 0; i < l.length; i++) if (x >= l[i].t) m = l[i];
    if (m) { const k = x - m.t, i = Math.floor(k), a = m.P[i], b = m.P[i + 1]; if (!b) return m.loin ? null : m.P[m.P.length - 1]; const f = k - i; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    const p = e.poles.indexOf(id); if (p >= 0) return [M.aPole, M.pole(p), 0];
    for (let i = 0; i < FILES; i++) { const k = e.files[i].indexOf(id); if (k >= 0) return [M.place(k), M.file(i), 0]; }
    return null;
  }
  const posteDe = (i) => { // où l'on voit chacun travailler : au fond de son pôle
    const p = EQUIPE[i][2]; if (p === null) return xy(G.fond + .4, M.T / 2); const tous = EQUIPE.map((e, k) => k).filter((k) => EQUIPE[k][2] === p), r = tous.indexOf(i), z = xy(G.fond, M.pole(p));
    return G.o === 'h' ? [z[0] - 9, z[1] + (r - (tous.length - 1) / 2) * 13] : [z[0] + (r - (tous.length - 1) / 2) * 13, z[1] + 9];
  };

  let cle = '';
  function image() {
    if (!mesure()) return;
    const S = suite(), s = S[n] && prepare(S[n]), e = s ? s.avant : S[S.length - 1], [f, x] = s ? phase(s) : [0, -1], hh = !s ? D1 : f || joue || tau ? Math.round(e.t + (s.t - e.t) * (f ? 1 : Math.min(1, tau / 420))) : e.t;
    const h5 = s && !f && hh < s.t ? Math.round(hh / 5) * 5 : hh, gene = s ? s.bouge.map((b) => b[0]) : [], attendues = s ? s.ids || [s.id] : []; let dehors = false;

    /* les voitures et leur étiquette */
    ids.forEach((id) => {
      const p = place(id, e, s, x), l = s && s.par2[id], enPole = !!p && p[0] > M.A0 + .5, roule = !!l && l.some((m) => x >= m.t && x < m.fin), tr = p && en(xy(p[0], p[1])), prise = s && f && s.volant[id] !== undefined;
      const mienne = prise && (f === 1 || (f === 2 && x < l[l.length - 1].fin)), t = prochain(id, (f === 3 || (l && x >= l[l.length - 1].fin) ? s.t : e.t) - (l && f === 0 ? 1 : f < 2 ? 1 : 0)), g = gene.includes(id);
      if (p && p[0] < M.RUE && p[1] > -1 && p[1] < M.T + 1) dehors = true;
      met(car[id], 'opacity', p ? '1' : '0'); met(tag[id], 'opacity', p ? '1' : '0');
      if (p) { met(car[id], 'transform', tr + ' rotate(' + tourne(p[2]).toFixed(1) + 'deg)'); met(tag[id], 'transform', tr); }
      met(car[id], 'cls', 'at-pc-car' + (roule ? ' is-roule' : '') + (!enPole && t >= J && !g && !mienne ? ' is-plus' : '') + (attendues.includes(id) && s.type !== 'arrivee' && f < 3 ? ' is-vise' : ''));
      met(mot[id], 'top', G.o === 'v' && G.u < 42 && p && !p[2] && !roule && !enPole ? (Math.round(p[1] / M.LARG - .5) % 2 ? 11 : -11) + 'px' : '0px'); // debout et serré : une étiquette sur deux plus haut, elles ne se touchent plus
      met(mot[id], 'txt', mienne ? EQUIPE[s.volant[id]][0] : t >= J ? (t < Infinity ? JOURS[Math.floor(t / J)] : '') : heure(t, FI));
      met(tag[id], 'cls', 'at-pc-tag' + (mienne ? ' is-conduit' : t < J ? ' is-jour' : '') + (g && f < 3 && !(l && x >= l[l.length - 1].fin) ? ' is-gene' : '') + ((enPole && !mienne) || (!mienne && t === Infinity) ? ' is-pole' : ''));
    });

    met(rue, 'opacity', dehors ? '0' : '1'); // le nom de la rue s'efface devant les voitures

    /* ce qui ne change qu'aux temps du passage */
    const libres = s && f === 2 ? Object.keys(s.volant).filter((id) => x >= s.par2[id][s.par2[id].length - 1].fin).length : 0, entree = s && s.type === 'pole' && (f === 3 || (f === 2 && x >= s.par2[s.id][s.par2[s.id].length - 1].fin));
    const partie = s && s.sort && f === 2 && x >= s.par2[s.sort][0].t, partants = s && f === 2 ? Object.keys(s.volant).filter((id) => x >= s.par2[id][0].t).length : 0, k = [mode, n, f, joue, h5, libres, partants, entree, partie, G.W, G.H].join();
    if (k === cle) return; const neuf = k.split(',').slice(0, 4).join() !== cle.split(',').slice(0, 4).join(); cle = k;
    $$('[data-at-clock]').forEach((c) => met(c, 'txt', pendule(h5)));
    const enCours = s && (f === 1 || f === 2), gens = enCours ? s.gens : [];
    POLES.forEach((nn, i) => {
      const ici = s && s.type === 'pole' && s.pole === i, dedans = ici && entree ? s.id : ici && partie ? null : e.poles[i], d = s ? s.fait.filter((q) => q.pole === i).pop() : S.filter((q) => q.type === 'pole' && q.pole === i).pop();
      const fin = ici && entree ? s.fin : d ? d.fin : V[R[mode].debutPoles[i]].au[1], stop = enCours && s.stop.includes(i), t = dedans && prochain(dedans, hh);
      met(noms[i].lastChild, 'html', stop ? 'à l’arrêt' : !dedans ? 'libre' : fin > hh ? '<i>jusqu’à</i><i class="at-pc-fin">fin</i> ' + heure(fin) : V[dedans].v.length > 1 && t >= J ? 'pour demain' : 'prête');
      met(noms[i], 'cls', 'at-pc-nom' + (stop ? ' is-stop' : '')); met(poles[i], 'cls', 'at-pc-pole' + (stop ? ' is-stop' : '') + (ici && f < 3 ? ' is-vise' : ''));
    });
    EQUIPE.forEach((q, i) => { // chacun : à son poste, il court, il conduit, il guide, il revient
      const id = enCours && Object.keys(s.volant).find((c) => s.volant[c] === i), l = id && s.par2[id], pris = gens.includes(i), g = pris && s.guide.indexOf(i); let c = q[2] === null ? ' is-parti' : '', p = posteDe(i);
      if (id && s.type !== 'arrivee' && !(f === 2 && x >= l[l.length - 1].fin)) { const z = place(id, e, s, f === 2 ? x : -1) || [M.RUE / 2, -1]; p = xy(z[0], z[1]); c = f === 2 && x >= l[0].t ? ' is-parti' : ' is-court'; }
      else if (pris && g >= 0) { p = xy(M.F0 + (g ? -.1 : .3), g ? .1 : (s.par === undefined ? M.T / 2 : M.file(s.par) + M.LARG / 2)); c = ' is-guide'; }
      met(points[i], 'transform', en(p)); met(points[i], 'cls', 'at-pc-qui' + c);
      met(lignes[i], 'cls', pris ? 'is-pris' : ''); met(lignes[i].lastChild, 'txt', !pris ? q[1] : g >= 0 && !id ? (i === KARIM ? 'guide' : 'tient la rue') : V[id].s);
    });
    const co = $('#at-pc-combien'); met(co, 'txt', gens.length ? gens.length + NB + 'sur' + NB + '9 ' + (gens.length > 1 ? 'arrêtés' : 'arrêté') : s ? 'au travail' : ''); met(co, 'cls', gens.length === 9 ? 'is-tous' : gens.length ? 'is-qq' : '');
    /* la place à prendre, montrée quand la cour est rangée par ordre de sortie */
    const but = s && mode === 'sortie' && enCours ? s.type === 'arrivee' ? s.remis[0] : s.sort ? s.remis.find((q) => q[0] === s.sort) : null : null; cible.hidden = !but;
    if (but) cible.style.transform = en(xy(M.place(but[2]), M.file(but[1]))) + ' rotate(' + tourne(0) + 'deg)';
    if (neuf) { dire(s, f); barres(); }
  }

  /* ---------- les mots ---------- */
  function dire(s, f) {
    const e = $('#at-pc-now'), nb = s ? s.bouge.length : 0, r = R[mode]; let a, b, c, d, cl = '';
    if (!s) { a = heure(D1); b = 'La journée est finie'; c = pl(r.total, 'voiture') + ' sorties dans la rue'; d = r.arrets ? 'Toute l’équipe arrêtée ' + r.arrets + NB + 'fois' : 'Jamais plus de ' + r.max + NB + 'personnes'; cl = r.arrets ? '' : 'is-bien'; } else {
      a = heure(s.t); b = s.type === 'rendues' ? pl(s.ids.length, 'client') + ' au comptoir' : nom(s.id);
      c = s.type === 'arrivee' ? V[s.id].dit : s.type === 'rendues' ? 'repartent avec leur voiture' : 'entre au pôle' + NB + (s.pole + 1) + ', ' + POLES[s.pole];
      if (s.type === 'arrivee') { d = mode === 'sortie' ? 'sa place est montrée' : 'à la première place libre'; cl = 'is-rien'; } else if (!nb) { d = 'rien d’autre à bouger'; cl = 'is-bien'; } else d = f === 1 || f === 2 ? (s.stop.length ? nb + '<i>' + NB + 'voitures</i>' : pl(nb, 'voiture')) + NB + 'dans la rue' + (s.stop.length ? ', ' + pl(s.stop.length, 'pôle') + ' à l’arrêt' : '') : pl(nb, 'voiture') + ' à sortir d’abord';
    }
    const h = '<time>' + a + '</time><b>' + b + '</b><span>' + c + '</span><em class="' + cl + '">' + d + '</em>'; if (e._h !== h) { e._h = h; e.innerHTML = h; }
    go.innerHTML = joue ? '<span>Pause</span>' : !s ? '<span>' + (mode === 'fil' ? '<i>Même après-midi, </i>bien garées' : 'Recommencer') + '</span>' : '<span>' + (n || tau ? 'Continuer' : 'Dérouler<i> l’après-midi</i>') + '</span>';
    frise.setAttribute('aria-valuenow', n); frise.setAttribute('aria-valuetext', (s ? a + ', ' + b + ' ' + c + ', ' + d : a + ', ' + b).replace(/<[^>]*>/g, ''));
  }

  /* ---------- la frise : à chaque passage, un carré par voiture à sortir ---------- */
  const pc = (t) => (t - D0) / (D1 - D0) * 100; let cols = [];
  function fabrique() {
    const S = suite(), vus = {};
    $('#at-pc-cols').innerHTML = S.map((s) => { if (s.type === 'arrivee') return '<i class="is-arr" style="left:' + pc(s.t) + '%"></i>'; const d = vus[s.t] = (vus[s.t] || 0) + 1, m = S.filter((x) => x.t === s.t && x.type !== 'arrivee').length; return '<i style="left:calc(' + pc(s.t) + '% + var(--pas,19px)*' + (d - 1 - (m - 1) / 2) + ')">' + (s.bouge.map(() => '<u></u>').join('') || '<s></s>') + '</i>'; }).join('');
    cols = Array.from($('#at-pc-cols').children); frise.setAttribute('aria-valuemax', S.length);
  }
  function barres() { cols.forEach((c, i) => met(c, 'cls', (suite()[i].type === 'arrivee' ? 'is-arr ' : '') + (i < n ? 'is-fait' : i === n ? 'is-ici' : ''))); const s = suite()[n], t = s ? (n || tau || joue ? s.t : D0) : D1; $('#at-pc-av').style.width = pc(t) + '%'; }
  function sous(ev) { // le passage le plus proche du doigt
    const r = $('#at-pc-cols').getBoundingClientRect(); let k = 0, d = 1e9; if (ev.clientX > r.right + 4) return suite().length;
    cols.forEach((c, i) => { const q = c.getBoundingClientRect(), w = Math.abs(ev.clientX - q.left - q.width / 2) + (suite()[i].type === 'arrivee' ? 3 : 0); if (w < d) { d = w; k = i; } }); return k;
  }

  /* ---------- lire, arrêter, aller à un passage ---------- */
  function tic(ts) {
    if (!joue) { image0 = 0; return; } const s = suite()[n]; if (!s) { arret(); return; }
    /* les trois premiers passages au pas ; la suite un peu plus vite, on a compris le mouvement */
    prepare(s); tau += Math.min(50, ts - prev) * (n < 3 ? 1 : 1.5) * (calme() ? .8 : 1); prev = ts;
    if (tau >= s.duree) { n++; tau = 0; if (fini()) { joue = false; image(); image0 = 0; return; } }
    image(); image0 = requestAnimationFrame(tic);
  }
  function arret() { joue = false; if (image0) cancelAnimationFrame(image0); image0 = 0; image(); }
  function lire() { joue = true; prev = performance.now(); image(); if (!image0) image0 = requestAnimationFrame((t) => { prev = t; tic(t); }); }
  /* changer de passage ou de placement : les voitures glissent à leur nouvelle place */
  let glisse = 0;
  function aller(m, k, doux) {
    const avant = mode; mode = m; n = Math.max(0, Math.min(k, suite().length)); tau = 0; clearTimeout(glisse); plan.classList.toggle('is-glisse', !!doux); if (doux) glisse = setTimeout(() => plan.classList.remove('is-glisse'), 800);
    if (avant !== m || !cols.length) fabrique();
    $$('#at-pc-mode button').forEach((b) => { const on = b.dataset.m === m; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); arret();
  }

  $$('#at-pc-mode button').forEach((b) => { const r = R[b.dataset.m]; b.querySelector('b').textContent = r.total; b.querySelector('em').textContent = r.arrets ? 'toute l’équipe arrêtée ' + r.arrets + NB + 'fois' : 'jamais plus de ' + r.max + NB + 'personnes'; b.addEventListener('click', () => { if (b.dataset.m !== mode || n || tau) aller(b.dataset.m, 0, true); }); });
  go.addEventListener('click', () => {
    if (performance.now() - clic < 350) return; clic = performance.now(); // un double appui ne lance pas pour arrêter aussitôt
    if (joue) { arret(); return; } if (fini()) { aller(mode === 'fil' ? 'sortie' : 'fil', 0, true); glisse = setTimeout(() => { plan.classList.remove('is-glisse'); lire(); }, 1100); return; } lire();
  });
  let tient = false; const suivre = (e) => { const k = sous(e); if (k !== n || tau) aller(mode, k, true); };
  frise.addEventListener('pointerdown', (e) => { tient = true; try { frise.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà levé */ } suivre(e); });
  frise.addEventListener('pointermove', (e) => { if (tient) suivre(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((k) => frise.addEventListener(k, () => { tient = false; }));
  frise.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key], k = e.key === 'Home' ? 0 : e.key === 'End' ? suite().length : d ? n + d : null; if (k === null) return; e.preventDefault(); aller(mode, k, true); });
  $('#at-pc-heures').innerHTML = [14, 15, 16, 17, 18].map((h) => '<em style="left:' + pc(h * 60) + '%">' + h + NB + 'h</em>').join('');

  /* deux passages à la même heure se rangent côte à côte, et le quart d'heure d'avant garde sa place : la pile s'amincit avec la frise */
  const piles = () => { const q = ($('#at-pc-cols').clientWidth || 0) * 15 / (D1 - D0), w = Math.max(7, Math.min(16, Math.floor((q - 3.5) / 1.5))); if (q) { frise.style.setProperty('--pile', w + 'px'); frise.style.setProperty('--pas', w + 3 + 'px'); } };
  if (window.ResizeObserver) new ResizeObserver(piles).observe(frise);
  if (window.ResizeObserver) new ResizeObserver(() => { if (plan.clientWidth) requestAnimationFrame(() => { plan.classList.remove('is-glisse'); image(); }); }).observe(plan);
  MO.onEnter(P, ECRAN, () => { cle = ''; aller('fil', 0, false); });
  MO.onLeave(P, ECRAN, () => { clearTimeout(glisse); joue = false; if (image0) cancelAnimationFrame(image0); image0 = 0; });
  PARC.ecran = { aller, lire, arret, R, prepare, etat: () => ({ mode, n, tau, joue, fini: fini() }), au: (m, k, t) => { aller(m, k, false); tau = t; image(); } }; // pour les essais
})();
