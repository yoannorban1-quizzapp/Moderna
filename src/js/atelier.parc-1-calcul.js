/* =============================================================================
   ATELIER · écran 8, la cour · 1. les données de l'exemple et le calcul.
   La cour devant les quatre pôles : huit files de trois voitures collées aux pôles, sans allée ; chaque pôle ouvre sur deux files.
   Pour entrer dans un pôle ou en sortir, il faut une de ses deux files vide jusqu'à la rue. Place 0 : contre le pôle ; place 2 :
   côté rue. Une voiture dégagée attend dans la rue, avec quelqu'un au volant : la rue est la seule place où la mettre.
   Tout est réglable ici : FILES, PROF, POLES, les voitures (V) et l'ordre dans lequel elles ont été garées (ORDRE).
   Le placement « par ordre de sortie » (PLAN) est cherché par tools/parc.cjs, sur ce même fichier : à relancer si une donnée change.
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
    db11: { n: 'Aston Martin DB11', s: 'DB11', k: 'gt', c: '#8B9298', au: [3, H(14)], v: [[H(10, 0, 1), 3]] },

    f8: { n: 'Ferrari F8 Tributo', s: 'F8', k: 'sport', c: '#C4121F', v: [[H(13, 45), 0, 45], [H(17, 30), null]] },
    t4s: { n: 'Porsche Taycan 4S', s: 'Taycan 4S', k: 'gt', c: '#86AFC6', v: [[H(14), 2, 240]] },
    p911: { n: 'Porsche 911 Carrera S', s: '911', k: 'sport', c: '#C9C6BD', v: [[H(14), 3, 240]] },
    rr: { n: 'Range Rover', s: 'Range Rover', k: 'suv', c: '#2A2C31', v: [[H(14, 30), 0, 45], [H(17, 30), null]] },
    xc90: { n: 'Volvo XC90', s: 'XC90', k: 'suv', c: '#E6E8EA', v: [[H(15), 1, 180]] },
    mini: { n: 'Mini Cooper S', s: 'Mini', k: 'mini', c: '#22513F', v: [[H(18), null]] },
    g: { n: 'Mercedes Classe G', s: 'Classe G', k: 'g', c: '#2A2C2B', v: [[H(15, 0, 1), 1]] },

    vito: { n: 'Mercedes Classe V', s: 'Classe V', k: 'van', c: '#17181A', v: [[H(16, 45), 0, 0], [H(8, 0, 1), 0]] },
    pana: { n: 'Porsche Panamera', s: 'Panamera', k: 'berline', c: '#574A3E', v: [[H(8, 0, 1), 2]] },
    macan: { n: 'Porsche Macan', s: 'Macan', k: 'suv', c: '#A9AEB2', v: [[H(14, 0, 1), 2]] },
    evoque: { n: 'Range Rover Evoque', s: 'Evoque', k: 'suv', c: '#6E7A76', v: [[H(8, 0, 2), 1]] },
    cs: { n: 'Mercedes Classe S', s: 'Classe S', k: 'berline', c: '#3A3D44', v: [[H(9, 0, 2), 3]] },
    cgt: { n: 'Bentley Continental GT', s: 'Continental', k: 'gt', c: '#26463A', v: [[H(9, 0, 2), 2]] },
    r8: { n: 'Audi R8', s: 'R8', k: 'sport', c: '#1F56A6', v: [[H(10, 0, 2), 0]] },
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
  /* ordre dans lequel les 20 voitures ont été garées, la plus ancienne d'abord */
  const ORDRE = ('cs pana clio vito macan cul t4s art cay f8 rr xc90 p911 a6 g golf r8 mini cgt evoque').split(' ');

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
     remise ; si la file voulue est pleine, la suivante. leger : le compte seul, pour la recherche. */
  function derouler(regle, ordre, leger) {
    const files = Array.from({ length: FILES }, () => []), plan = typeof regle === 'object' ? regle : null, poles = [null, null, null, null], suite = [], vus = [];
    const libre = () => files.findIndex((f) => f.length < PROF), voulue = (f) => { for (let i = 0; i < FILES; i++) if (files[(f + i) % FILES].length < PROF) return (f + i) % FILES; return -1; };
    let ne = -1, total = 0, max = 0, fois = 0, casse = 0;
    (ordre || ORDRE).forEach((id, i) => files[plan ? voulue(plan.debut[i]) : libre()].push(id));
    Object.keys(V).forEach((id) => { if (V[id].au) poles[V[id].au[0]] = id; });
    const copie = () => (leger ? null : files.map((f) => f.slice())), debut = copie(), debutPoles = poles.slice();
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
        total += bouge.length; const gens = bouge.length; max = Math.max(max, gens); if (bouge.length > 1) fois++;
        suite.push({ t: e.t, type: e.type, ids: e.ids, bouge, remis: remettre(bouge), gens, files: copie(), poles: poles.slice() }); continue;
      }
      const Y = poles[e.pole], a = acces(files, e.id, e.pole, !!Y), gens = a.cout + 1 + (Y ? 1 : 0); total += a.cout; max = Math.max(max, gens); if (a.cout > 1) fois++;
      const dehors = new Set(a.bouge.map((b) => b[0])); files.forEach((f, i) => { files[i] = f.filter((id) => id !== e.id && !dehors.has(id)); });
      poles[e.pole] = e.id;
      const s = { t: e.t, type: e.type, pole: e.pole, id: e.id, fin: e.fin, de: [a.q, a.k], droit: a.droit, par: a.par, bouge: a.bouge, sort: Y, gens };
      s.remis = remettre(a.bouge.concat(Y ? [[Y, -1]] : [])); s.files = copie(); s.poles = poles.slice(); suite.push(s);
    }
    return { debut, debutPoles, suite, total, max, fois, casse, vus, files };
  }
  /* le placement « par ordre de sortie », trouvé par tools/parc.cjs */
  const PLAN = {"debut":[7,1,3,1,2,4,4,5,2,0,1,2,7,3,4,1,4,3,5,5],"suite":{"0:urus":[5,0],"1:cul":[1,0],"1:g":[1,3],"1:m3":[0,2],"2:cs":[7,0],"2:db11":[4,0],"3:grec":[3,4],"4:m3":[4,2],"4:f8":[3,1],"5:macan":[2,4],"5:cay":[2,2],"5:tgts":[2,5],"6:m4":[1,5],"7:rr":[1,3],"8:etron":[4,2],"9:rr":[6,1],"9:etron":[2,0],"9:m3":[3,2],"10:pana":[5,0],"10:m4":[5,5]}};
  /* les trajets de chaque passage, sans contact, dans les deux façons de se garer (voir atelier.parc-2-ballet.js) */
  const BALLETS = {"fil":[[["clio",0,1,3,0],["xc90",0,0,3,3],["pana",0,1,2,6],["rr",0,0,2,9],["cs",0,1,1,12],["f8",0,0,0,15],["urus",1,0,-9,14],["f8",2,0,0,43],["rr",3,0,2,32],["xc90",3,0,3,32],["urus",3,0,9,47],["cs",3,1,1,53],["pana",3,1,2,53],["clio",3,1,3,53]],[["g",0,0,3,0],["cay",0,1,3,3],["a6",0,1,0,8],["art",0,1,2,19],["p911",0,0,-9,16],["t4s",0,0,-9,31],["art",3,1,2,45],["cay",3,1,3,45],["m3",1,0,-9,42],["t4s",2,1,9,66],["p911",3,1,9,77],["a6",3,1,0,90],["m3",3,0,-9,84],["g",3,0,3,102]],[["g",0,1,3,0],["a6",0,0,0,3],["p911",0,0,1,6],["db11",1,0,9,0],["p911",2,0,1,31],["a6",3,0,0,32],["g",3,1,3,37],["db11",3,0,-9,33]],[["grec",5,0,0,0]],[["clio",0,1,3,0],["urus",0,0,3,3],["pana",0,1,2,6],["xc90",0,0,2,9],["cs",0,1,1,12],["rr",0,0,0,15],["f8",1,0,-9,14],["rr",2,0,0,43],["xc90",3,0,2,32],["urus",3,0,3,32],["f8",3,0,9,47],["cs",3,1,1,53],["pana",3,1,2,53],["clio",3,1,3,53]],[["f8",0,1,0,0],["urus",0,0,3,3],["xc90",0,0,2,6],["tgts",1,0,0,8],["xc90",2,0,2,31],["urus",3,0,3,32],["f8",3,1,0,37],["tgts",3,0,0,45]],[["m4",5,0,0,0]],[["clio",0,1,1,0],["m3",0,0,-9,3],["pana",0,0,2,8],["cs",0,0,1,9],["rr",1,1,-9,10],["m3",2,0,-9,28],["cs",3,0,1,37],["pana",3,0,2,38],["rr",3,0,-9,47],["clio",3,1,1,53]],[["etron",5,0,0,0]],[["clio",0,1,3,0],["pana",0,0,2,3],["etron",0,0,9,6],["cs",0,1,1,9],["m4",0,0,9,12],["m3",1,1,-9,12],["m4",2,0,-9,42],["cs",3,1,1,46],["pana",3,0,2,49],["etron",3,0,9,43],["clio",3,1,3,47],["m3",3,1,9,47]],[["cul",0,0,3,0],["macan",0,0,2,3],["vito",0,0,1,6],["m4",1,1,1,10],["vito",2,0,1,32],["macan",3,0,2,33],["cul",3,0,3,34],["m4",3,1,1,47]],[["tgts",0,1,9,0],["rr",4,0,9,0],["f8",4,0,9,16],["m3",4,0,9,42],["urus",4,0,-9,30],["tgts",3,0,-9,33]],[["mini",4,0,9,0],["m4",4,0,9,6]]],"sortie":[[["f8",0,0,1,0],["urus",1,0,-9,2],["f8",2,0,1,28],["urus",3,0,9,35]],[["g",0,1,3,0],["t4s",0,1,0,3],["cul",0,0,3,6],["m3",1,0,1,8],["t4s",2,1,0,31],["cul",3,0,3,42],["g",3,1,3,45],["m3",3,0,1,37]],[["p911",0,1,2,0],["cs",0,0,9,3],["db11",1,0,1,4],["p911",2,1,2,26],["db11",3,0,1,40],["cs",3,0,9,33]],[["grec",5,0,0,0]],[["rr",0,1,1,0],["m3",0,0,1,3],["f8",1,1,-9,4],["rr",2,1,1,22],["f8",3,0,9,39],["m3",3,0,1,31]],[["xc90",0,1,2,0],["cay",0,0,-9,3],["macan",0,0,2,6],["tgts",1,0,-9,8],["xc90",2,1,2,21],["cay",3,1,-9,33],["macan",3,0,2,48],["tgts",3,0,-9,47]],[["m4",5,0,0,0]],[["m3",0,0,1,0],["rr",1,0,-9,2],["m3",2,0,1,28],["rr",3,0,-9,35]],[["etron",5,0,0,0]],[["m4",0,1,2,0],["etron",0,0,2,3],["rr",0,0,-9,6],["m3",1,0,-9,12],["m4",2,1,2,23],["etron",3,0,2,31],["rr",3,1,-9,36],["m3",3,0,-9,45]],[["vito",0,1,1,0],["pana",0,0,2,3],["m4",1,0,-9,4],["vito",2,1,1,23],["pana",3,0,2,34],["m4",3,0,-9,39]],[["urus",4,0,9,0],["m3",4,0,9,6],["f8",4,0,9,40],["rr",4,0,-9,20]],[["mini",4,0,9,0],["m4",4,0,9,6]]]};

  const api = { J, H, FILES, PROF, POLES, V, ORDRE, FAITS, PLAN, BALLETS, derouler, prochain, acces };
  if (root.MO) root.MO.parc = api; else root.PARC = api;
})(typeof window === 'undefined' ? globalThis : window);
