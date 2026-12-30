/* =============================================================================
   ATELIER · écran 8, la cour · 1. les données de l'exemple et le calcul.
   La cour devant les quatre pôles : huit files de trois voitures collées aux pôles, sans allée ; chaque pôle ouvre sur deux files.
   Pour entrer dans un pôle ou en sortir, il faut une de ses deux files vide jusqu'à la rue. Place 0 : contre le pôle ; place 2 :
   côté rue. Une voiture dégagée attend dans la rue, avec quelqu'un au volant : la rue est la seule place où la mettre.
   Tout est réglable ici : FILES, PROF, POLES, les voitures (V) et l'ordre dans lequel elles ont été garées (ORDRE).
   Le placement « par ordre de sortie » (PLAN) est cherché par tools/parc.cjs, sur ce même fichier, pour l'après-midi et le lendemain matin : à
   relancer si une donnée change.
   Les voitures du jour sont celles de l'écran 1 ; les autres attendent un autre jour. Minutes depuis lundi 0 h ; mardi = +1440.
   ============================================================================= */
(function (root) {
  'use strict';
  const J = 1440, H = (h, m, j) => (j || 0) * J + h * 60 + (m || 0);
  const FILES = 8, PROF = 3;
  const POLES = ['Lavage', 'Esthétique', 'Carrosserie', 'Peinture'];
  /* n : nom ; s : nom court ; k : silhouette ; c : peinture ; v : passages à venir, [heure, pôle 0 à 3, durée], pôle null : son client vient la chercher ;
     au : déjà au pôle à 13 h 30, [pôle, fin] ; arr : arrive dans l'après-midi, dit : ce que l'on en dit */
  const V = {
    urus: { n: 'Lamborghini Urus', s: 'Urus', k: 'suv', c: '#E9B213', au: [0, H(13, 45)], v: [[H(17, 30), null]] },
    tgts: { n: 'Porsche Taycan GTS', s: 'Taycan GTS', k: 'gt', c: '#7C1828', au: [1, H(15)], v: [[H(12, 0, 1), null]] },
    m3: { n: 'BMW M3', s: 'M3', k: 'berline', c: '#1D5B49', au: [2, H(14)], v: [[H(15, 15), 0, 45], [H(17, 30), null]] },
    p911: { n: 'Porsche 911 Carrera S', s: '911', k: 'sport', c: '#C9C6BD', au: [3, H(18)], v: [[H(8, 0, 1), 2]] },

    f8: { n: 'Ferrari F8 Tributo', s: 'F8', k: 'sport', c: '#C4121F', v: [[H(13, 45), 0, 45], [H(17, 30), null]] },
    t4s: { n: 'Porsche Taycan 4S', s: 'Taycan 4S', k: 'gt', c: '#86AFC6', v: [[H(14), 2, 240]] },
    db11: { n: 'Aston Martin DB11', s: 'DB11', k: 'gt', c: '#8B9298', v: [[H(10, 0, 1), 3]] },
    rr: { n: 'Range Rover', s: 'Range', k: 'suv', c: '#2A2C31', v: [[H(14, 30), 0, 45], [H(17, 30), null]] },
    xc90: { n: 'Volvo XC90', s: 'XC90', k: 'suv', c: '#E6E8EA', v: [[H(15), 1, 180]] },
    mini: { n: 'Mini Cooper S', s: 'Mini', k: 'mini', c: '#22513F', v: [[H(18), null]] },
    g: { n: 'Mercedes Classe G', s: 'Classe G', k: 'g', c: '#2A2C2B', v: [[H(15, 0, 1), 1]] },

    vito: { n: 'Mercedes Classe V', s: 'Classe V', k: 'van', c: '#17181A', v: [[H(16, 45), 0, 0], [H(8, 0, 1), 0]] },
    pana: { n: 'Porsche Panamera', s: 'Panamera', k: 'berline', c: '#574A3E', v: [[H(11, 0, 1), 2]] },
    macan: { n: 'Mercedes-AMG G63', s: 'G63', k: 'g', c: '#A9AEB2', v: [[H(14, 0, 1), 3]] }, // ou un Macan : voir REPORTEES
    evoque: { n: 'Range Rover Evoque', s: 'Evoque', k: 'suv', c: '#6E7A76', v: [[H(8, 0, 2), 1]] },
    cs: { n: 'Mercedes Classe S', s: 'Classe S', k: 'berline', c: '#3A3D44', v: [[H(14, 0, 2), 3]] },
    cgt: { n: 'Bentley Continental GT', s: 'Continental', k: 'gt', c: '#26463A', v: [[H(9, 0, 2), 2]] },
    mc20: { n: 'Maserati MC20', s: 'MC20', k: 'sport', c: '#1F56A6', v: [[H(9, 0, 2), 3]] },
    cul: { n: 'Rolls-Royce Cullinan', s: 'Cullinan', k: 'suv', c: '#6C1420', v: [[H(14, 0, 2), 1]] },
    golf: { n: 'Volkswagen Golf', s: 'Golf', k: 'citadine', c: '#D9DCDD', v: [[H(15, 0, 2), 2]] },
    cay: { n: 'Porsche 718 Cayman', s: 'Cayman', k: 'sport', c: '#4B3A73', v: [[H(8, 0, 3), 1]] },
    art: { n: 'McLaren Artura', s: 'Artura', k: 'sport', c: '#C9682B', v: [[H(8, 0, 3), 3]] },
    a6: { n: 'Audi A6 Avant', s: 'A6 Avant', k: 'break', c: '#777D82', v: [[H(10, 0, 3), 1]] },
    clio: { n: 'Renault Clio', s: 'Clio', k: 'citadine', c: '#EDEDE8', v: [[H(9, 0, 5), 0]] },

    grec: { n: 'Maserati Grecale', s: 'Grecale', k: 'suv', c: '#8F2430', arr: H(14, 20), dit: 'déposée pour mardi', v: [[H(11, 0, 1), 0]] },
    m4: { n: 'BMW M4', s: 'M4', k: 'berline', c: '#2B62A8', arr: H(15, 5), dit: 'revient du partenaire', v: [[H(16), 0, 45], [H(18), null]] },
    etron: { n: 'Audi e-tron GT', s: 'e-tron GT', k: 'gt', c: '#BFC4C8', arr: H(15, 40), dit: 'arrive sans rendez-vous', v: [[H(11, 0, 2), 1]] },
  };
  /* REPORTEES. Jeudi 17, les cabines débordaient (Cockpit, écrans 1 et 5) : la MC20 et la G63 attendent la leur ici. La G63 n'y est plus si
     le passage du soir a été proposé : rendue vendredi, sa place est à un Macan qui ressort le même jour, si bien que le placement, les
     trajets et le compte restent les mêmes. À lire en entrant sur l'écran 1 ou 8 ; rend les noms à dire. */
  const G63 = V.macan, MACAN = { n: 'Porsche Macan', s: 'Macan', k: 'suv', c: '#A9AEB2', v: [[H(14, 0, 1), 2]] };
  const reportees = () => { const soir = !!root.MO && (root.MO.state.cockpit || {}).jeudi === 'soir'; V.macan = soir ? MACAN : G63; return soir ? ['MC20'] : ['G63', 'MC20']; };

  /* ordre dans lequel les 20 voitures ont été garées, la plus ancienne d'abord */
  const ORDRE = ('cs pana clio vito macan cul t4s art cay f8 rr xc90 cgt a6 g golf mc20 mini db11 evoque').split(' ');

  /* Les faits de l'après-midi : une voiture attendue à un pôle, une arrivée, des clients qui viennent chercher la leur (regroupés par heure) */
  const FAITS = [], REND = {};
  Object.keys(V).forEach((id) => {
    V[id].v.forEach((x) => { if (x[0] >= J) return; if (x[1] === null) (REND[x[0]] = REND[x[0]] || []).push(id); else FAITS.push({ t: x[0], type: 'pole', id, pole: x[1], fin: x[0] + x[2] }); });
    if (V[id].arr) FAITS.push({ t: V[id].arr, type: 'arrivee', id });
  });
  Object.keys(REND).forEach((t) => FAITS.push({ t: +t, type: 'rendues', ids: REND[t] }));
  FAITS.sort((a, b) => a.t - b.t || (a.type === 'pole' ? a.pole : 9) - (b.type === 'pole' ? b.pole : 9));
  const prochain = (id, t) => { const x = V[id].v.find((q) => q[0] > t); return x ? x[0] : Infinity; };

  /* La façon la moins coûteuse de faire entrer X au pôle p, pour des files données ; la même règle quel que soit le placement.
     occupe : une voiture est à sortir du pôle. Rend { bouge : [voiture, file] à dégager, par : file vidée, droit : X entre tout droit } */
  function acces(files, X, p, occupe) {
    const q = files.findIndex((f) => f.includes(X)), k = files[q].indexOf(X), der = files[q].slice(k + 1), paire = [2 * p, 2 * p + 1], choix = [];
    /* X est la première contre son pôle : elle entre tout droit ; l'autre sort par la file voisine, à vider */
    if (paire.includes(q) && k === 0) { const v = q ^ 1, b = occupe ? files[v].map((id) => [id, v]) : []; choix.push({ droit: true, par: occupe ? v : q, bouge: b, cout: b.length }); }
    /* sinon elle sort dans la rue et rentre par la file vidée */
    paire.forEach((a) => { const b = a === q ? files[a].filter((id) => id !== X).map((id) => [id, a]) : files[a].map((id) => [id, a]).concat(der.map((id) => [id, q])); choix.push({ droit: false, par: a, bouge: b, cout: b.length }); });
    return Object.assign(choix.sort((a, b) => a.cout - b.cout || a.droit - b.droit)[0], { q, k });
  }

  /* L'après-midi, de 13 h 30 à 18 h.
     regle 'fil' : on se gare à la première place libre et on remet chacune où elle était.
     regle { debut : [file de chacune des 20], suite : { 'n° du fait:voiture' : [file, rang] } } : où se gare chaque voiture sortie, arrivée ou
     remise ; si la file voulue est pleine, la suivante. */
  function derouler(regle, ordre) {
    const files = Array.from({ length: FILES }, () => []), plan = typeof regle === 'object' ? regle : null, poles = [null, null, null, null], suite = [], vus = [];
    const libre = () => files.findIndex((f) => f.length < PROF), voulue = (f) => { for (let i = 0; i < FILES; i++) if (files[(f + i) % FILES].length < PROF) return (f + i) % FILES; return -1; };
    let ne = -1, total = 0, max = 0, casse = 0;
    (ordre || ORDRE).forEach((id, i) => files[plan ? voulue(plan.debut[i]) : libre()].push(id));
    Object.keys(V).forEach((id) => { if (V[id].au) poles[V[id].au[0]] = id; });
    const copie = () => files.map((f) => f.slice()), debut = copie(), debutPoles = poles.slice();
    const remettre = (l) => { // des voitures [id, file d'origine ou -1]
      const r = [];
      if (!plan) { l.forEach(([id, f]) => { const i = f >= 0 && files[f].length < PROF ? f : libre(); if (i < 0) { casse++; return; } files[i].push(id); r.push([id, i, files[i].length - 1]); }); return r; }
      l.map(([id, f]) => { const c = ne + ':' + id, d = plan.suite[c] || [Math.max(0, f), 0]; vus.push(c); return { id, f: d[0], rang: d[1] }; }).sort((a, b) => a.rang - b.rang)
        .forEach((x) => { const f = voulue(x.f); if (f < 0) { casse++; return; } files[f].push(x.id); r.push([x.id, f, files[f].length - 1]); });
      return r;
    };
    for (const e of FAITS) {
      ne++;
      if (e.type === 'arrivee') { suite.push({ t: e.t, type: e.type, id: e.id, bouge: [], remis: remettre([[e.id, -1]]), gens: 1, files: copie(), poles: poles.slice() }); continue; }
      if (e.type === 'rendues') {
        const garde = new Set(e.ids), bouge = []; files.forEach((f, i) => { const k = f.findIndex((id) => garde.has(id)); if (k >= 0) f.slice(k).forEach((id) => { if (!garde.has(id)) bouge.push([id, i]); }); });
        files.forEach((f, i) => { files[i] = f.filter((id) => !garde.has(id) && !bouge.some((b) => b[0] === id)); });
        total += bouge.length; const gens = bouge.length; max = Math.max(max, gens);
        suite.push({ t: e.t, type: e.type, ids: e.ids, bouge, remis: remettre(bouge), gens, files: copie(), poles: poles.slice() }); continue;
      }
      const Y = poles[e.pole], a = acces(files, e.id, e.pole, !!Y), gens = a.cout + 1 + (Y ? 1 : 0); total += a.cout; max = Math.max(max, gens);
      const dehors = new Set(a.bouge.map((b) => b[0])); files.forEach((f, i) => { files[i] = f.filter((id) => id !== e.id && !dehors.has(id)); });
      poles[e.pole] = e.id;
      const s = { t: e.t, type: e.type, pole: e.pole, id: e.id, fin: e.fin, de: [a.q, a.k], droit: a.droit, par: a.par, bouge: a.bouge, sort: Y, gens };
      s.remis = remettre(a.bouge.concat(Y ? [[Y, -1]] : [])); s.files = copie(); s.poles = poles.slice(); suite.push(s);
    }
    return { debut, debutPoles, suite, total, max, casse, vus, files, matin: matin(files, poles) };
  }

  /* Le lendemain, de 8 h à midi, depuis la cour laissée à 18 h : combien de sorties pour rien. La même règle pour les deux façons de se garer :
     une voiture dégagée revient où elle était, une voiture qui quitte son pôle prend la première place libre. */
  const MATIN = [];
  Object.keys(V).forEach((id) => V[id].v.forEach((x) => { if (x[0] >= J && x[0] <= H(12, 0, 1)) MATIN.push({ t: x[0], id, pole: x[1] }); }));
  MATIN.sort((a, b) => a.t - b.t || (a.pole === null ? 9 : a.pole) - (b.pole === null ? 9 : b.pole));
  function matin(files18, poles18) {
    const files = files18.map((f) => f.slice()), poles = poles18.slice(), suite = []; let total = 0;
    MATIN.forEach((e) => {
      const de = poles.indexOf(e.id), q = files.findIndex((f) => f.includes(e.id)), Y = e.pole === null ? null : poles[e.pole]; let n;
      if (Y === e.id) return; // elle a passé la nuit dans son pôle
      if (e.pole === null) n = files[q].length - 1 - files[q].indexOf(e.id); // son client vient la chercher : celles qui sont derrière elle
      else if (de >= 0) { n = [e.pole, de].reduce((s, p) => s + Math.min(files[2 * p].length, files[2 * p + 1].length), 0); poles[de] = null; } // d'un pôle à l'autre : une file à vider devant chacun
      else n = acces(files, e.id, e.pole, !!Y).cout;
      if (q >= 0) files[q] = files[q].filter((id) => id !== e.id);
      if (e.pole !== null) { poles[e.pole] = e.id; if (Y) files.find((f) => f.length < PROF).push(Y); }
      total += n; suite.push({ t: e.t, id: e.id, pole: e.pole, n });
    });
    return { total, suite };
  }
  /* le placement « par ordre de sortie », trouvé par tools/parc.cjs */
  const PLAN = {"debut":[3,4,7,4,2,3,4,4,7,0,7,3,1,4,2,1,3,6,2,1],"suite":{"0:urus":[6,4],"1:pana":[2,4],"1:vito":[5,1],"1:m3":[5,4],"2:grec":[4,5],"3:m3":[6,5],"3:f8":[3,1],"4:cs":[2,0],"4:cul":[3,2],"4:tgts":[1,5],"5:m4":[5,3],"6:m4":[0,4],"6:rr":[0,3],"7:etron":[3,2],"8:rr":[5,1],"8:m3":[1,1],"9:rr":[4,4],"9:m3":[6,5],"9:m4":[7,4]}};
  /* les trajets de chaque passage, sans contact, dans les deux façons de se garer (voir atelier.parc-2-ballet.js) */
  const BALLETS = {"fil":[[["clio",0,1,3,0],["xc90",0,0,3,3],["pana",0,1,2,6],["rr",0,0,2,9],["cs",0,1,1,12],["f8",0,0,0,15],["urus",1,0,-9,14],["f8",2,0,0,45],["rr",3,0,2,34],["xc90",3,0,3,38],["cs",3,1,1,57],["pana",3,1,2,61],["urus",3,0,-9,74],["clio",3,1,3,71]],[["cay",0,0,3,0],["g",0,0,0,17],["a6",0,1,0,20],["art",0,0,2,27],["cgt",0,1,9,22],["t4s",0,1,2,31],["art",3,0,2,53],["cay",3,0,3,56],["m3",1,0,3,50],["t4s",2,1,2,64],["m3",3,0,3,84],["cgt",3,0,9,79],["a6",3,1,0,89],["g",3,0,0,104]],[["grec",5,0,0,0]],[["clio",0,1,3,0],["urus",0,0,3,3],["pana",0,1,2,6],["xc90",0,0,2,9],["cs",0,1,1,12],["rr",0,0,0,15],["f8",1,0,-9,14],["rr",2,0,0,45],["xc90",3,0,2,34],["urus",3,0,3,38],["cs",3,1,1,57],["pana",3,1,2,61],["f8",3,0,-9,74],["clio",3,1,3,71]],[["f8",0,0,3,0],["urus",0,1,3,3],["xc90",0,0,2,6],["tgts",1,1,0,12],["xc90",2,0,2,36],["urus",3,1,3,36],["f8",3,0,3,47],["tgts",3,1,0,53]],[["m4",5,0,0,0]],[["clio",0,1,2,0],["m3",0,0,2,3],["pana",0,1,1,6],["cs",0,0,-9,9],["rr",1,1,-9,12],["m3",2,0,2,26],["cs",3,0,-9,42],["rr",3,0,-9,51],["pana",3,1,1,58],["clio",3,1,2,62]],[["etron",5,0,0,0]],[["clio",0,1,3,0],["pana",0,1,2,3],["etron",0,1,9,6],["cs",0,1,1,9],["m4",0,0,0,12],["etron",3,0,9,36],["m3",1,1,-9,12],["m4",2,0,0,53],["m3",3,0,-9,67],["cs",3,1,1,74],["pana",3,1,2,78],["clio",3,1,3,81]],[["cul",0,0,2,0],["macan",0,1,1,3],["vito",0,0,1,6],["m4",1,0,-9,10],["vito",2,0,1,34],["macan",3,1,1,39],["cul",3,0,2,45],["m4",3,0,-9,51]],[["tgts",0,1,0,0],["rr",4,0,9,0],["f8",4,0,9,18],["m3",4,0,9,48],["urus",4,0,-9,34],["tgts",3,1,0,61]],[["mini",4,0,9,0],["m4",4,0,9,6]]],"sortie":[[["f8",0,1,1,0],["urus",1,0,1,2],["f8",2,1,1,33],["urus",3,0,1,37]],[["t4s",0,1,3,0],["vito",0,0,3,3],["pana",0,1,0,6],["m3",1,0,1,8],["t4s",2,1,3,27],["vito",3,0,3,28],["m3",3,0,1,40],["pana",3,1,0,42]],[["grec",5,0,0,0]],[["rr",0,0,1,0],["m3",0,1,2,3],["f8",1,0,-9,4],["rr",2,0,1,26],["m3",3,1,2,41],["f8",3,1,-9,40]],[["xc90",0,0,0,0],["cul",0,0,3,3],["cs",0,1,2,6],["tgts",1,1,0,10],["xc90",2,0,0,30],["cs",3,1,2,37],["cul",3,0,3,43],["tgts",3,1,0,49]],[["m4",5,0,0,0]],[["m3",0,0,1,0],["m4",0,1,2,3],["rr",1,0,-9,4],["m3",2,0,1,26],["rr",3,1,-9,40],["m4",3,1,2,45]],[["etron",5,0,0,0]],[["m4",0,0,1,0],["rr",0,0,-9,3],["m3",1,1,1,6],["m4",2,0,1,26],["rr",3,0,-9,36],["m3",3,1,1,43]],[["vito",0,1,0,0],["m3",0,0,-9,3],["rr",0,0,2,6],["rr",3,0,2,42],["m4",1,0,1,8],["vito",2,1,0,31],["m4",3,0,1,49],["m3",3,1,-9,51]],[["rr",4,0,9,0],["f8",4,0,9,18],["urus",4,0,9,38],["m3",4,0,-9,20]],[["mini",4,0,9,0],["m4",4,0,9,6]]]};

  const api = { J, H, FILES, PROF, POLES, V, ORDRE, FAITS, PLAN, BALLETS, derouler, prochain, acces, reportees };
  if (root.MO) root.MO.parc = api; else root.PARC = api;
})(typeof window === 'undefined' ? globalThis : window);
