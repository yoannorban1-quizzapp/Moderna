/* =============================================================================
   ATELIER · produit 03, côté équipe, sur tablette (ink). Sélecteurs préfixés at-.
   Lundi 21 décembre 2026, de 8 h 30 à 9 h 41, chez Modena Courbevoie. L'écran 8, la cour, a ses propres fichiers (atelier.parc-*.js).
   Chaque écran repart de son état de départ à l'entrée (MO.onEnter). Minuteries :
   MO.later et MO.every seulement, annulées par le lecteur quand on change d'écran.
   L'équipe ne voit ni coût ni marge ; le seul prix affiché est le prix public d'une réservation.
   ============================================================================= */
(function () {
  'use strict';
  const MO = window.MO;
  if (!MO) return;
  const $ = MO.$, $$ = MO.$$;
  const P = 'atelier';
  const NB = '\u00A0';
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* typographie française dans le contenu fabriqué ici : insécables devant : ; ! ? », après «,
     entre un nombre et son unité, et dans « 9 h 04 » */
  const fr = (s) => String(s)
    .replace(/ ([:;!?»])/g, NB + '$1')
    .replace(/« /g, '«' + NB)
    .replace(/(\d) (h|min|s|ml|L|€|%)(?![A-Za-zÀ-ÿ])/g, '$1' + NB + '$2')
    .replace(/(\d\u00A0h) (\d)/g, '$1' + NB + '$2')
    .replace(/(\d) (sur) (\d)/g, '$1' + NB + '$2' + NB + '$3')
    .replace(/([a-zà-ÿ])-(?=[a-zà-ÿ])/gi, '$1-\u2060')
    // « 3 phases », « 17 lavages » : le nombre reste avec son nom (pas avec « à », « et », « de », « par »…)
    .replace(/(\d) (?!(?:à|au|aux|de|des|du|en|et|ou|par|pour)(?:[\s\u00A0]|$))(?=[a-zà-ÿ])/g, '$1' + NB)
    // « mar. 22 », « cabine 2 », « étape 12 », « M. Mercier », « Yanis T. » ne se coupent pas ; une ligne ne commence jamais par « · »
    .replace(/\b(lun|mar|mer|jeu|ven|sam|dim)\. (?=\d)/g, '$1.' + NB)
    .replace(/(cabine|[Éé]tape) (?=\d)/g, '$1' + NB)
    .replace(/(^|[\s(«\u00A0])(M\.|Mme) (?=[A-ZÉ])/g, '$1$2' + NB)
    .replace(/\b([A-ZÉ][a-zéèëï]+) ([A-Z]\.)/g, '$1' + NB + '$2')
    .replace(/\b(Cooper|Carrera|Classe|Taycan) (S|G|GTS|4S)\b/g, '$1' + NB + '$2')
    .replace(/ ·/g, NB + '·');
  const t = (s) => esc(fr(s));
  const ico = (id, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const scr = (n) => $('.screen[data-product="atelier"][data-step="' + n + '"]');
  const plate = (p, big) => '<span class="at-plate' + (big ? ' at-plate--l' : '') + '" aria-label="Plaque ' + esc(p) + '"><span>' + esc(p) + '</span></span>';
  function safe(name, fn) { try { fn(); } catch (e) { console.error('[atelier] ' + name, e); } }
  const here = (step) => { const c = MO.current; return c.view === 'player' && c.product === P && c.step === step; };

  /* ---------- heure de l'écran ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (m) => { m = Math.floor(m); return Math.floor(m / 60) + NB + 'h' + NB + pad(m % 60); };
  const dur = (m) => {
    m = Math.max(0, Math.floor(m));
    if (m < 60) return m + NB + 'min';
    const h = Math.floor(m / 60), r = m % 60;
    return h + NB + 'h' + (r ? NB + pad(r) : '');
  };
  const toMin = (s) => { const m = /^(\d+):(\d+)$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 0; };
  /* L'heure est celle de la scène : chaque écran a la sienne (data-at-time) et elle ne tourne pas pendant que l'on parle.
     Aucune heure, aucune attente écrite ne dépend donc du temps passé devant l'écran. Un seul geste fait avancer l'histoire :
     sur l'écran 4, une étape terminée prend l'heure de la fiche. */
  let scene = 0; // minutes depuis minuit
  const now = () => scene;
  function setTime(el, m) {
    scene = m;
    $$('[data-at-clock]', el).forEach((n) => { n.textContent = hm(m); });
    $$('[data-at-wait]', el).forEach((n) => { n.textContent = dur(m - +n.dataset.atWait); });
  }
  /* La Mini, une seule histoire pour les écrans 2, 4, 5 et 6 : arrivée à 8 h 52, démarrée à 9 h 04, soit 12 min d'attente.
     L'étape 1 a pris 32 min pour 30 min de fiche (faite à 9 h 36) ; les suivantes prennent la durée de la fiche, jusqu'à 11 h 06.
     miniEnd(k) : l'heure de fin de l'étape de rang k dans SHEET (0 pour la première). */
  const MINI_ARR = toMin('8:52'), MINI_GO = toMin('9:04'), MINI_REAL1 = 32;
  const miniEnd = (k) => SHEET.slice(1, k + 1).reduce((a, s) => a + s[2], MINI_GO + MINI_REAL1);
  const said = (m) => hm(m).replace(/\u00A0/g, ' '); // une heure dans une phrase, que fr() mettra en forme

  /* ---------- barre de l'application ---------- */
  const BARS = {
    entree: { dev: "Écran de l'entrée", ic: 'layers', who: 'team' },
    accueil: { dev: "Tablette de l'accueil", ic: 'building', who: ['SD', 'Sarah D.', 'Responsable du garage'] },
    lavage: { dev: 'Tablette du poste lavage', ic: 'sparkle', lock: true },
    yanis: { dev: 'Tablette du poste lavage', ic: 'sparkle', who: ['YT', 'Yanis T.', 'Préparateur esthétique'] },
    ines: { dev: 'Tablette du poste lavage', ic: 'sparkle', who: ['IB', 'Inès B.', 'Poseuse de films'] },
    /* pas de tablette dans une cabine de peinture : celle-ci est au poste préparation, le peintre s'y connecte par son code */
    prepa: { dev: 'Tablette de préparation', ic: 'spray', who: ['SA', 'Sofiane A.', 'Peintre · connecté par son code'] },
  };
  const whoHtml = (w) => w === 'team'
    ? '<span class="at-who at-who--lock">' + ico('users') + '<span><b>Toute l\'équipe</b><small>affichage sans code</small></span></span>'
    : w
      ? '<span class="at-who"><span class="at-av" aria-hidden="true">' + esc(w[0]) + '</span><span><b>' + esc(w[1]) + '</b><small>' + t(w[2]).replace(/(\s·\s.*)$/, '<span class="at-who-c">$1</span>') + '</small></span></span>'
      : '<span class="at-who at-who--lock">' + ico('lock') + '<span><b>Verrouillée</b><small>code personnel</small></span></span>';
  function bar(host) {
    const b = BARS[host.dataset.atBar] || BARS.entree;
    host.innerHTML =
      '<div class="at-brand"><svg class="logo-emblem" aria-hidden="true"><use href="#logo-emblem"/></svg>' +
      '<span class="at-brand-t"><svg class="logo-word" role="img" aria-label="Modena"><use href="#logo-word"/></svg><span class="wm-os">ATELIER</span></span>' +
      '<span class="at-site">' + ico('pin') + 'Courbevoie</span></div>' +
      '<nav class="at-nav" aria-label="Ce que voit l\'équipe">' +
        '<span class="on" aria-current="page">' + ico('wrench') + 'Atelier</span>' +
        '<button type="button" data-at-nav="Agenda">' + ico('calendar') + 'Agenda</button>' +
        '<button type="button" data-at-nav="Réservations">' + ico('doc-check') + 'Réservations</button>' +
      '</nav>' +
      '<div class="at-ctx"><span class="at-dev">' + ico(b.ic) + esc(b.dev) + '</span>' +
        '<span class="at-who-h" data-at-who>' + whoHtml(b.lock ? null : b.who) + '</span>' +
        '<span class="at-clock"><span class="at-sr">Il est </span><b data-at-clock>' + hm(now()) + '</b></span></div>';
  }
  function setWho(el, w) {
    const h = $('[data-at-who]', el);
    if (!h) return;
    h.innerHTML = whoHtml(w);
    h.classList.remove('is-new'); void h.offsetWidth; if (w) h.classList.add('is-new');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.screen[data-product="atelier"] [data-at-nav]');
    if (!b) return;
    /* le nom de l'onglet, puis « écran … » : l'accord ne dépend pas de l'onglet. L'écran reste celui de son outil : rien n'en est montré ici */
    MO.toast(t(b.dataset.atNav + ' : écran de votre outil, non montré dans cette démonstration. L\'équipe ne voit que l\'Atelier, l\'Agenda et les Réservations.'), 3600);
  });

  /* ---------- lecteur compact : la vue défile ----------
     reveal amène node en entier dans la partie visible, entre top px sous le haut de la vue et le bas fondu (44 px) ;
     s'il n'y tient pas, son haut passe avant : il s'aligne à top px. Sans effet hors du mode compact. */
  const compactVp = () => { const vp = document.getElementById('viewport'); return vp && vp.closest('.player.is-compact') ? vp : null; };
  /* mode lecture du lecteur (.is-read, toujours avec .is-compact) : la page coule à taille réelle, les panneaux sont fixés dans la zone */
  const readVp = () => { const vp = document.getElementById('viewport'); return vp && vp.closest('.player.is-read') ? vp : null; };
  function reveal(node, top) {
    const vp = compactVp();
    if (!vp) return;
    const p = node.getBoundingClientRect(), v = vp.getBoundingClientRect();
    let d = Math.max(0, p.bottom - v.bottom + 52);
    if (p.top - d < v.top + top) d = p.top - v.top - top;
    if (d) vp.scrollBy({ top: d });
  }

  /* ---------- mode lecture : une plaque, un numéro de dossier ne se coupent pas à leurs traits d'union ----------
     « GH-482-KD », « MP-26-1248 » : dans une colonne étroite, la ligne passerait à la ligne après un trait d'union.
     Rien n'est posé hors du mode lecture : aux tailles figées les textes restent tels quels, sans élément de plus.
     whole : dans un texte fabriqué ici, déjà échappé. plates : dans les surtitres écrits dans le HTML, à l'entrée de
     l'écran et quand la fenêtre change de taille (le lecteur entre en mode lecture ou en sort sans changer d'écran). */
  const WHOLE = /[A-Z]{2}-\d{2,3}-[A-Z0-9]{2,4}/g;
  const whole = (html) => readVp() ? html.replace(WHOLE, '<span class="at-nw">$&</span>') : html;
  function plates(el) {
    const read = !!readVp();
    $$('.at-head .eyebrow', el).forEach((p) => {
      const done = $$('.at-nw', p);
      if (read && !done.length && p.textContent.search(WHOLE) >= 0) p.innerHTML = p.innerHTML.replace(WHOLE, '<span class="at-nw">$&</span>');
      else if (!read && done.length) { done.forEach((x) => x.replaceWith(x.textContent)); p.normalize(); }
    });
  }

  /* un appui se note par son heure (timeStamp : celle du geste, pas celle de son traitement, qu'un téléphone lent retarde) et sa place */
  const tap = (e) => ({ at: e.timeStamp, x: e.clientX, y: e.clientY });
  /* e est-il le second appui d'un double toucher (ou d'un double clic) dont a est le premier ? Moins de 500 ms après, la durée des autres
     produits, et au même endroit. Au clavier, detail vaut 0 */
  const twice = (e, a) => !!a && e.detail !== 0 && e.timeStamp - a.at < 500 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 40;
  /* Double clic sur une commande (un bouton, le voile, ce qui montre la main) : le second appui tombe souvent sur ce que le premier vient de
     découvrir. Il ne surligne pas un mot et ne déplace pas le focus que l'écran vient de poser. Un double clic sur un simple texte le
     surligne toujours. detail à 0, au clavier ou par le script : ce n'est pas un appui */
  const dev = $('.device[data-product="' + P + '"]');
  if (dev) {
    let cmd = null; // le dernier appui sur une commande
    const isCmd = (n) => n.closest('button,.at-veil') || getComputedStyle(n).cursor === 'pointer';
    dev.addEventListener('click', (e) => { if (e.detail) cmd = twice(e, cmd) || isCmd(e.target) ? tap(e) : null; }, true);
    dev.addEventListener('mousedown', (e) => { if (twice(e, cmd)) e.preventDefault(); }, true);
  }

  /* ---------- panneaux superposés : tiroir (écran 1) et fenêtre du motif (écran 5) ---------- */
  const overlays = [];
  function overlay(step, veil, panel, first) {
    /* back : le défilement de la vue avant l'ouverture, rétabli à la fermeture ; last : l'appui qui a ouvert ou fermé le panneau */
    let opener = null, back = null, moved = false, last = null;
    const focusables = () => $$('button,input,textarea,select,[tabindex="0"]', panel).filter((n) => !n.disabled && n.getClientRects().length);
    const byBack = () => o.close();   // le geste « retour » referme le panneau
    const o = {
      step: step,
      isOpen: () => !panel.hidden,
      open: (html, from, e) => {
        opener = from || null; moved = false; last = tap(e);
        panel.innerHTML = html;
        veil.hidden = false; panel.hidden = false;
        /* lecteur compact, défilé : le panneau entre en entier dans la partie visible, au-dessus du bas fondu,
           bouton d'action compris ; plus haut que la vue (tiroir), il s'aligne en haut, bouton Fermer visible */
        /* mode lecture : le panneau est fixé dans la zone (atelier.lecture-0.css), la page figée dessous ne bouge pas */
        const vp = compactVp();
        if (vp) { back = vp.scrollTop; if (!readVp()) reveal(panel, 8); }
        MO.cover(byBack);
        const f = (first && $(first, panel)) || $('[data-close]', panel) || focusables()[0];
        if (f) f.focus({ preventScroll: true });
      },
      close: (e) => {
        if (panel.hidden) return;
        last = e ? tap(e) : null;
        MO.uncover(byBack);
        veil.hidden = true; panel.hidden = true; panel.innerHTML = '';
        if (o.onClose) o.onClose();
        /* la vue revient où elle était. Au clavier (anneau visible) ou après un changement de taille (téléphone tourné), l'élément
           qui reprend le focus revient en entier dans la partie visible ; à la souris ou au doigt, sans rotation, la vue ne bouge pas */
        const vp = document.getElementById('viewport');
        if (vp && back !== null) vp.scrollTop = back;
        back = null;
        if (opener && opener.isConnected) { opener.focus({ preventScroll: true }); if (moved || opener.matches(':focus-visible')) reveal(opener, 8); }
        opener = null; moved = false;
      },
      reset: () => { MO.uncover(byBack); veil.hidden = true; panel.hidden = true; panel.innerHTML = ''; opener = null; back = null; },
      fit: () => { if (!panel.hidden) { moved = true; if (!readVp()) reveal(panel, 8); } },
    };
    /* un double appui ouvre le panneau, ou le ferme, et rien de plus : son second appui tombe sur ce que le premier vient de découvrir
       (le voile, « Fermer », un motif ; à la fermeture, la voiture ou le filtre qui était dessous) et s'arrête à l'entrée de l'écran */
    panel.closest('.screen').addEventListener('click', (e) => { if (twice(e, last)) e.stopPropagation(); }, true);
    /* le voile ne retire pas le focus au panneau */
    veil.addEventListener('mousedown', (e) => e.preventDefault());
    veil.addEventListener('click', (e) => o.close(e));
    panel.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) o.close(e); });
    /* Tab boucle dans le panneau ouvert : le focus ne passe pas sous le voile */
    panel.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    /* Un clic sur un texte du panneau laisse le focus sur la section, ou sur ce qui la contient (la zone qui défile, le document) : Tab le
       ramène dans le panneau. Un focus resté dans le lecteur (dock, barre, fiche de notes) n'est pas tiré, comme dans l'Espace Client */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || panel.hidden || !here(step)) return;
      /* fiche de notes du lecteur ouverte (téléphone) : elle garde Tab, même focus sur le document (test notesOn de client.js) */
      const notes = document.getElementById('sheet');
      if (notes && !notes.hidden) return;
      const a = document.activeElement, scr = panel.closest('.screen');
      if (!a || panel.contains(a) || !(a.contains(scr) || scr.contains(a))) return;
      const f = focusables();
      if (!f.length) return;
      e.preventDefault();
      (e.shiftKey ? f[f.length - 1] : f[0]).focus();
    });
    overlays.push(o);
    return o;
  }
  /* panneau ouvert, fenêtre redimensionnée (téléphone tourné) : il revient dans la partie visible, comme dans le Cockpit */
  window.addEventListener('resize', () => requestAnimationFrame(() => overlays.forEach((o) => { if (o.isOpen() && here(o.step)) o.fit(); })));
  /* Échap ferme le panneau ouvert de l'écran courant au lieu de revenir à l'accueil */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    /* fiche de notes du lecteur ouverte (téléphone) : elle se ferme d'abord (core.js) ; le panneau attend l'Échap suivant, comme dans l'Espace Client */
    const notes = document.getElementById('sheet');
    if (notes && !notes.hidden) return;
    const c = MO.current;
    if (c.view !== 'player' || c.product !== P) return;
    const o = overlays.find((x) => x.step === c.step && x.isOpen());
    if (o) { e.stopPropagation(); e.preventDefault(); o.close(); }
  }, true);

  /* =====================================================================
     Les véhicules du lundi 21 décembre, à 8 h 30 : un exemple, les états seront ceux de son outil.
     L'équipe est à l'atelier dès 8 h, l'accueil du public ouvre à 9 h : aucune heure avant 8 h.
     ===================================================================== */
  const STATES = [
    ['att', "Attendus aujourd'hui", 'calendar', 'Attendu'],
    ['sur', 'Sur place, pas commencés', 'pin', 'Sur place, pas commencé'],
    ['enc', 'En cours', 'wrench', 'En cours'],
    ['hors', 'Hors du garage', 'truck', 'Hors du garage'],
    ['ter', 'Terminés', 'check-circle', 'Terminé'],
    ['ren', 'Rendus', 'key', 'Rendu'],
  ];
  const ST = {};
  STATES.forEach((s) => { ST[s[0]] = s; });
  const stChip = (st, label) => '<span class="at-st at-st--' + st + '">' + ico(ST[st][2]) + t(label || ST[st][3]) + '</span>';

  /* fam : est (esthétique) ou car (carrosserie-peinture) ; k : [étapes faites, total, numéro de l'étape en cours].
     Étapes : la fiche du Lavage essentiel (12), et pour le reste les étapes de vos états : 8 en carrosserie-peinture,
     6 pour le PPF et la céramique, 5 pour les jantes. Le déchromage n'a pas d'étapes : k sans total.
     Les voitures du Cockpit gardent ses plaques, ses échéances et ses heures ; le planning de la semaine 51 dit
     qui a peint quoi : la M3 en cabine 1 samedi matin, l'Urus et la Taycan 4S en cabine 2 vendredi, la F8 et le Range Rover en cabine 1 vendredi. */
  /* Le poste films, du lundi 21 au mercredi 23, aux durées du catalogue (celles du Cockpit), équipe de 8 h à 18 h :
     Taycan GTS, PPF face avant, 7 h : lundi de 8 h 08 à 15 h, avec Inès B., poseuse de films. Annoncée mardi à 12 h.
     Volvo XC90, céramique, 10 h : lundi de 15 h à 18 h, la décontamination, avec Inès B. ; puis mardi de 8 h à 15 h, le polissage et
     l'application, avec Yanis T., au lavage jusque-là (sa rotation, à l'écran 3). Annoncée mercredi à 12 h.
     Classe G, déchromage, 4 h 30 : mardi de 15 h à 18 h, puis mercredi de 8 h à 9 h 30. Annoncée mercredi à 18 h.
     Ces trois dates promises gardent une demi-journée d'avance au moins, même en ajoutant la pause de midi. La BMW M4 fait exception :
     ses jantes reviennent de chez le partenaire vers 15 h, elle passe au lavage à 16 h et se rend le jour même, à 18 h. */
  const CARS = [
    { id: 'mini', st: 'att', fam: 'est', mk: 'Mini', md: 'Cooper\u00A0S', pl: 'GF-736-NP', pr: 'Lavage essentiel',
      w: 'Poste lavage', i: ['clock', 'attendue à 9 h 00'], due: 'prête à 18 h', k: [0, 12],
      cl: 'Client : M. Mercier', sale: 'réservation en ligne, prix public', atelier: '2 h', annonce: "aujourd'hui à 18 h",
      arr: [['Arrivée', 'attendue à 9 h 00, créneau réservé en ligne'], ['Attente', "se compte dès la saisie de la plaque"]],
      now: 'Première étape : prélavage en 3 phases', next: 'Fiche Lavage essentiel, 12 étapes, au poste lavage' },
    { id: 'g', st: 'att', fam: 'est', mk: 'Mercedes', md: 'Classe\u00A0G', pl: 'GJ-318-WP', pr: 'Déchromage',
      w: 'Poste films', i: ['clock', 'attendue à 10 h 30'], due: 'prête mer. 23, 18 h', k: [0],
      cl: 'Cliente : Mme Leroy', sale: 'estimation sur photos, acceptée', atelier: '4 h 30', annonce: 'mercredi 23 déc. à 18 h',
      arr: [['Arrivée', 'attendue à 10 h 30'], ['Attente', "se compte dès la saisie de la plaque"]],
      now: 'À faire : dépose des monogrammes et des baguettes chromées', next: 'Au poste films mardi vers 15 h, après la céramique de la Volvo XC90 : plus d\'un jour sur place avant de commencer' },
    /* la céramique déposée à 8 h 05 pour un poste pris jusqu'à 15 h : ce n'est pas un raté de l'écran, c'est l'attente qu'il met au jour
       (au Cockpit : « Attente à l'arrivée », dépôt sans créneau planifié) */
    { id: 'xc90', st: 'sur', fam: 'est', mk: 'Volvo', md: 'XC90', pl: 'GL-472-SX', pr: 'Céramique',
      w: 'Poste films · occupé', since: 485, due: 'prête mer. 23, 12 h', k: [0, 6],
      cl: 'Cliente : Mme Fabre', sale: 'réservation en ligne, prix « à partir de » pour un SUV', atelier: '10 h, sur deux jours', annonce: 'mercredi 23 déc. à 12 h, la céramique sèche une nuit',
      arr: [['Arrivée', '8 h 05, déposée par la cliente, sans heure de dépôt convenue'], ['Attente', 'wait'], ['Démarrage prévu', 'vers 15 h, quand le poste films se libère']],
      now: 'À faire : décontamination avec Inès B., puis polissage et application demain avec Yanis T.', next: 'Près de 7 h sur place avant de commencer, comptées dès la saisie de la plaque' },
    { id: '911', st: 'enc', fam: 'car', mk: 'Porsche', md: '911 Carrera\u00A0S', pl: 'GH-482-KD', pr: 'Carrosserie-peinture',
      w: 'Préparation · Mehdi K.', due: 'prête mar. 22, 17 h 30', k: [3, 8, 4],
      cl: 'Cliente : Mme Laurent · dossier MP-26-1248', sale: 'devis ferme signé à l\'état des lieux, jeudi 17 déc.', atelier: '13,5 h de main-d\'œuvre', annonce: 'mardi 22 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'jeudi 17 déc. à 9 h 00, déposée par la cliente'], ['Faites', 'réception, démontage, tôlerie']],
      now: 'En cours : préparation avec Mehdi K., montage à blanc du pare-chocs puis masquage', next: 'Ensuite : peinture, en cabine 1 à 14 h, une fois la teinte vue par la cliente' },
    { id: 'db11', st: 'enc', fam: 'car', mk: 'Aston Martin', md: 'DB11', pl: 'FT-914-QA', pr: 'Carrosserie-peinture',
      w: 'Tôlerie · Lucas M.', due: 'prête mer. 23, 17 h 30', k: [2, 8, 3],
      cl: 'Client : M. Lefèvre · dossier MP-26-1246', sale: "devis établi après examen à l'atelier, accepté", atelier: '16 h de main-d\'œuvre', annonce: 'mercredi 23 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'lundi 14 déc. à 9 h 00, examinée le lendemain matin'], ['Faites', 'réception, démontage']],
      now: 'En cours : tôlerie, avec Lucas M.', next: 'Ensuite : préparation' },
    { id: 'm3', st: 'enc', fam: 'car', mk: 'BMW', md: 'M3', pl: 'GA-655-LD', pr: 'Carrosserie-peinture',
      w: 'Remontage · Thomas R.', due: 'prête à 17 h 30', k: [5, 8, 6],
      cl: 'Client : M. Benali · dossier MP-26-1244', sale: 'devis accepté', atelier: '26 h de main-d\'œuvre', annonce: 'lundi 21 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'lundi 14 déc.'], ['Faites', 'réception, démontage, tôlerie, préparation'], ['Peinture', 'samedi 19 déc. au matin, en cabine 1']],
      now: 'En cours : remontage, avec Thomas R.', next: 'Ensuite : finition, puis contrôle par Karim B., avant la restitution de 17 h 30' },
    { id: 'taycan4s', st: 'enc', fam: 'car', mk: 'Porsche', md: 'Taycan\u00A04S', pl: 'GK-207-RM', pr: 'Carrosserie-peinture',
      w: 'Remontage · vers 14 h', due: 'prête mar. 22, 17 h 30', k: [5, 8, 6],
      cl: 'Cliente : Mme Aubry · dossier MP-26-1247', sale: 'devis accepté', atelier: '12 h de main-d\'œuvre', annonce: 'mardi 22 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'lundi 14 déc. à 17 h 40'], ['Faites', 'réception, démontage, tôlerie, préparation'], ['Peinture', 'vendredi 18 déc. après-midi, en cabine 2']],
      now: 'À faire : remontage, avec Thomas R., vers 14 h, après la M3', next: 'Ensuite : finition et contrôle, demain matin' },
    { id: 'taycan', st: 'enc', fam: 'est', mk: 'Porsche', md: 'Taycan\u00A0GTS', pl: 'GK-596-RF', pr: 'PPF face avant',
      w: 'Poste films · Inès B.', due: 'prête mar. 22, 12 h', k: [1, 6, 2],
      cl: 'Client : M. Rossi', sale: 'vente sur rendez-vous, film vu et touché sur place', atelier: '7 h', annonce: 'mardi 22 déc. à 12 h, le film repose une nuit',
      arr: [['Arrivée', '8 h 00'], ['Démarrage', '8 h 08, après 8 min d\'attente']],
      now: 'En cours : décontamination, avec Inès B., poseuse de films (PPF)', next: 'Ensuite : découpe des films' },
    { id: 'giulia', st: 'enc', fam: 'est', mk: 'Alfa Romeo', md: 'Giulia', pl: 'GE-829-HM', pr: 'Lavage essentiel',
      w: 'Poste lavage', i: ['alert', 'en cours depuis samedi', 'warn'], due: 'prête à 12 h', k: [11, 12, 12],
      cl: 'Client : M. Carvalho', sale: 'réservation en ligne, prix public', atelier: '2 h', annonce: "aujourd'hui à 12 h",
      arr: [['Arrivée', 'samedi 19 déc. à 9 h 10'], ['Démarrage', '9 h 22, après 12 min d\'attente']],
      now: 'Reste à valider : étape 12, contrôle final', next: 'Étape 11 validée samedi à 11 h 27, par Yanis T.' },
    { id: 'm4', st: 'hors', fam: 'car', mk: 'BMW', md: 'M4', pl: 'GG-153-DZ', pr: 'Rénovation des jantes',
      w: 'Chez le partenaire', i: ['truck', 'retour vers 15 h'], due: 'prête à 18 h', k: [2, 5],
      cl: 'Client : M. Lambert', sale: 'estimation sur photos, acceptée', atelier: '1 h 30 chez nous, deux jours chez le partenaire', annonce: "aujourd'hui à 18 h",
      arr: [['Arrivée', 'vendredi 18 déc. à 8 h 02'], ['Partie chez le partenaire', 'vendredi à 8 h 22, retour aujourd\'hui vers 15 h']],
      now: 'Chez le partenaire : réparation et peinture des jantes', next: 'Ensuite : contrôle, puis lavage avant restitution avec Yanis T.' },
    { id: 'urus', st: 'ter', fam: 'car', mk: 'Lamborghini', md: 'Urus', pl: 'GD-038-XP', pr: 'Carrosserie-peinture',
      w: 'Contrôle : Karim B.', i: ['check', 'terminée samedi'], due: 'restitution à 17 h 30', k: [7, 8],
      cl: 'Cliente : Mme Vidal · dossier MP-26-1243', sale: 'devis accepté', atelier: '16,5 h de main-d\'œuvre', annonce: 'lundi 21 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'lundi 14 déc.'], ['Terminée', 'samedi 19 déc. à 11 h 50, remontée par Thomas R., contrôle qualité signé Karim B.']],
      now: 'Reste : le lavage avant restitution, cet après-midi', next: 'Restitution à partir de 17 h 30, clés à l\'accueil avec Sarah D.' },
    { id: 'f8', st: 'ter', fam: 'car', mk: 'Ferrari', md: 'F8\u00A0Tributo', pl: 'GB-420-SV', pr: 'Carrosserie-peinture',
      w: 'Contrôle : Karim B.', i: ['check', 'terminée samedi'], due: 'restitution à 17 h 30', k: [7, 8],
      cl: 'Client : M. Santoni · dossier MP-26-1240', sale: 'devis accepté', atelier: '13,5 h de main-d\'œuvre', annonce: 'lundi 21 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'jeudi 10 déc.'], ['Terminée', 'samedi 19 déc. à 10 h 15, contrôle qualité signé Karim B.']],
      now: 'Reste : le lavage avant restitution, cet après-midi', next: 'Restitution à partir de 17 h 30, clés à l\'accueil avec Sarah D.' },
    { id: 'rr', st: 'ter', fam: 'car', mk: 'Range Rover', md: '', pl: 'GC-892-HF', pr: 'Carrosserie-peinture',
      w: 'Contrôle : Karim B.', i: ['check', 'terminée samedi'], due: 'restitution à 17 h 30', k: [7, 8],
      cl: 'Cliente : Mme Castel · dossier MP-26-1242', sale: 'devis accepté', atelier: '27,5 h de main-d\'œuvre', annonce: 'lundi 21 déc., à partir de 17 h 30',
      arr: [['Arrivée', 'vendredi 11 déc.'], ['Terminée', 'samedi 19 déc. à 12 h 30, contrôle qualité signé Karim B.']],
      now: 'Reste : le lavage avant restitution, cet après-midi', next: 'Restitution à partir de 17 h 30, clés à l\'accueil avec Sarah D.' },
    { id: 'c63', st: 'ren', fam: 'est', mk: 'Mercedes-AMG', md: 'C\u00A063', pl: 'GA-731-PE', pr: 'Lavage essentiel',
      w: 'Remise par Sarah D.', i: ['key', 'rendue à 8 h 15'], due: '', k: [12, 12],
      cl: 'Client : M. Blanchard', sale: 'réservation en ligne, prix public', atelier: '2 h, réalisé en 2 h 09', annonce: 'samedi 19 déc. à 18 h',
      arr: [['Arrivée', 'samedi 19 déc. à 9 h 00'], ['Rendue', "aujourd'hui à 8 h 15"]],
      now: 'Les 12 étapes de la fiche sont faites', next: 'Le client est reparti avec sa voiture' },
  ];
  const carName = (c) => c.md ? c.mk + ' ' + c.md : c.mk;

  /* =====================================================================
     1 · L'écran de l'entrée : chaque voiture, son état
     ===================================================================== */
  let drawer1 = null, fam1 = 'all';
  /* départs du jour, à l'heure annoncée au client */
  const DEPARTS = [
    ['12 h', 'giulia', 'étape 12 à valider', 'warn'],
    ['17 h 30', 'm3', 'remontage en cours'],
    ['17 h 30', 'urus', "terminée · clés à l'accueil"],
    ['17 h 30', 'f8', "terminée · clés à l'accueil"],
    ['17 h 30', 'rr', "terminée · clés à l'accueil"],
    ['18 h', 'm4', 'de retour vers 15 h'],
    ['18 h', 'mini', 'attendue à 9 h 00'],
  ];
  const carById = (id) => CARS.find((x) => x.id === id);
  function cardHtml(c, n) {
    const enc = c.st === 'enc';
    /* terminés et rendus : carte courte, la plaque, le nom et l'heure de restitution (le reste est dans le détail) */
    const mini = c.st === 'ter' || c.st === 'ren';
    const info = c.st === 'sur'
      ? '<span class="at-card-i">' + ico('clock') + '<span>attend depuis <b data-at-wait="' + c.since + '">' + dur(now() - c.since) + '</b></span></span>'
      : (c.i ? '<span class="at-card-i' + (c.i[2] ? ' at-card-i--' + c.i[2] : '') + '">' + ico(c.i[0]) + '<span>' + t(c.i[1]) + '</span></span>' : '');
    const due = c.due ? '<span class="at-card-d">' + ico('flag') + '<span>' + t(c.due) + '</span></span>' : '';
    /* en cours : l'étape en cours sur le total, à la place de l'icône de famille */
    const top = enc ? '<span class="at-card-k">' + t('Étape ' + c.k[2] + ' sur ' + c.k[1]) + '</span>' : ico(mini ? ST[c.st][2] : c.fam === 'car' ? 'spray' : 'sparkle');
    let barHtml = '';
    if (enc) {
      barHtml = '<span class="at-card-bar" aria-hidden="true">';
      for (let j = 0; j < c.k[1]; j++) barHtml += '<i' + (j < c.k[0] ? ' class="on"' : (j === c.k[2] - 1 ? ' class="now"' : '')) + '></i>';
      barHtml += '</span>';
    }
    const label = [carName(c).replace(/\u00A0/g, ' '), 'plaque ' + c.pl, c.pr, ST[c.st][3].toLowerCase()]
      .concat(enc ? ['étape ' + c.k[2] + ' sur ' + c.k[1] + ', ' + c.k[0] + (c.k[0] > 1 ? ' étapes faites' : ' étape faite')] : [])
      .concat([c.w, c.st === 'sur' ? 'attend depuis ' + dur(now() - c.since).replace(/\u00A0/g, ' ') : (c.i ? c.i[1] : ''), c.due])
      .filter(Boolean).join(', ') + '. Ouvrir le détail';
    return '<button type="button" class="at-card at-card--' + c.st + ' at-in" style="--i:' + n + '" data-car="' + c.id + '" data-fam="' + c.fam + '" aria-haspopup="dialog" aria-label="' + esc(label) + '">' +
      '<span class="at-card-top">' + plate(c.pl) + top + '</span>' +
      '<b class="at-card-m"><span class="at-mk">' + esc(c.mk) + '</span>' + (c.md ? ' <span class="at-md">' + esc(c.md) + '</span>' : '') + '</b>' +
      (mini ? due || info
        : '<span class="at-card-p"><span>' + t(c.pr) + '</span></span>' +
          '<span class="at-card-w"><span>' + t(c.w) + '</span></span>' + info + due) +
      barHtml + '</button>';
  }
  function depHtml(n0) {
    return '<section class="at-dep at-in" style="--i:' + n0 + '" aria-labelledby="at-dep-t">' +
      '<header class="at-dep-hd">' + ico('flag') + '<div><h2 id="at-dep-t">Départs prévus aujourd\'hui</h2><span class="at-dep-sub">' + t('heure annoncée au client') + '</span></div><b class="at-col-n" id="at-dep-n">' + DEPARTS.length + '</b></header>' +
      '<ul class="at-dep-l">' + DEPARTS.map((d) => {
        const c = carById(d[1]);
        return '<li><button type="button" class="at-dep-r" data-car="' + c.id + '" data-fam="' + c.fam + '" style="--c:var(--at-' + c.st + ')" aria-haspopup="dialog" aria-label="' + esc(d[0] + ', ' + carName(c).replace(/\u00A0/g, ' ') + ', ' + d[2] + '. Ouvrir le détail') + '">' +
          '<b class="at-dep-h">' + t(d[0]) + '</b><span class="at-dep-m"><i class="at-dot" aria-hidden="true"></i>' + esc(carName(c)) + '</span>' +
          '<span class="at-dep-s' + (d[3] ? ' at-dep-s--' + d[3] : '') + '">' + t(d[2]) + '</span></button></li>';
      }).join('') + '</ul><p class="at-col-none at-dep-none" hidden>Aucun départ pour ces prestations</p></section>';
  }
  /* quatre colonnes : les arrivées (attendus, sur place), les voitures en cours sur deux files,
     hors du garage et terminés, puis les départs du jour et les rendus */
  const TRACKS = [['att', 'sur'], ['enc', 'cour'], ['hors', 'ter'], ['dep', 'ren']];
  /* mode lecture : trois colonnes, le trajet d'une voiture dans le garage. Ce qui entre, l'atelier, ce qui sort ; en tête de la
     première, celle qui attend déjà. Sur téléphone les colonnes se suivent : l'ordre du HTML, de l'affichage et du clavier est le même */
  const TRACKS_READ = [['sur', 'att', 'hors', 'cour'], ['enc'], ['dep', 'ter', 'ren']];
  /* zone large : la cour passe sous l'atelier, dans la colonne qui a de la place */
  const TRACKS_READ_L = [['sur', 'att', 'hors'], ['enc', 'cour'], ['dep', 'ter', 'ren']];
  const tracks = () => !readVp() ? TRACKS : $('#player').dataset.read === 'l' ? TRACKS_READ_L : TRACKS_READ;
  const group1 = (el, id) => $(id === 'dep' ? '.at-dep' : '.at-col--' + id, el);
  /* La cour, rappelée à l'entrée : les voitures garées pour un autre jour, qu'aucun groupe ne montre (dont celles que le Cockpit a reportées
     jeudi), et la première manœuvre de l'après-midi.
     Tout vient du calcul de l'écran 8 (atelier.parc-1-calcul.js), chargé après ce fichier : il est lu au moment d'afficher.
     Le plan : huit files de trois places, la rue à gauche, les quatre pôles à droite ; en blanc la voiture attendue, en orange celles à sortir */
  function yardHtml(n) {
    const Y = MO.parc;
    if (!Y) return '';
    const late = Y.reportees(), names = CARS.map((c) => carName(c).replace(/\u00A0/g, ' '));
    const others = Object.values(Y.V).filter((v) => !v.arr && !names.includes(v.n)).length;
    const day = Y.derouler('fil'), s = day.suite[0], out = s.bouge.map((b) => b[0]), nb = out.length;
    const box = (x, y, w, h, c) => '<rect class="' + c + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (h > 12 ? 4 : 3) + '"/>';
    const plan = '<svg class="at-cour-p" viewBox="0 0 112 104" aria-hidden="true">' +
      day.debut.map((f, i) => f.map((id, k) => box(3 + (2 - k) * 26, 13 * i + 2, 23, 9, id === s.id ? 'is-la' : out.includes(id) ? 'is-out' : '')).join('')).join('') +
      Y.POLES.map((p, i) => box(84, 26 * i + 1, 27, 24, 'at-cour-b' + (i === s.pole ? ' is-la' : ''))).join('') + '</svg>';
    const who = Y.V[s.id].n, when = said(s.t), what = nb + (nb > 1 ? ' voitures' : ' voiture') + ' à sortir d\'abord', post = Y.POLES[s.pole].toLowerCase();
    return '<section class="at-col at-col--cour" aria-labelledby="at-col-cour">' +
      '<header class="at-col-h">' + ico('car') + '<h2 id="at-col-cour">' + t('Dans la cour, pour un\u00A0autre\u00A0jour') + ' <small>' + t('dont ' + late.join(' et ') + (late.length > 1 ? ', reportées' : ', reportée')) + '</small></h2><b class="at-col-n">' + others + '</b></header>' +
      '<div class="at-col-b"><button type="button" class="at-cour at-in" style="--i:' + n + '" data-go="atelier-8" aria-label="' + esc('Prochaine manœuvre : ' + who + ', attendue au pôle ' + post + ' à ' + when.replace(/\u00A0/g, ' ') + ', ' + what + '. Voir la cour') + '">' + plan +
      '<span class="at-cour-t"><span>' + t('À ' + when + ', au' + NB + post) + '</span><b>' + t(who) + '</b><strong>' + t(what) + '</strong></span>' +
      '<span class="at-cour-v">Voir la cour' + ico('arrow-r') + '</span></button></div></section>';
  }
  function board(el) {
    const host = $('#at-board', el);
    let n = 0;
    const col = (s) => {
      const list = CARS.filter((c) => c.st === s[0]);
      return '<section class="at-col at-col--' + s[0] + '" aria-labelledby="at-col-' + s[0] + '">' +
        '<header class="at-col-h">' + ico(s[2]) + '<h2 id="at-col-' + s[0] + '">' + t(s[1].replace(', pas ', ', pas\u00A0')) + '</h2><b class="at-col-n" data-n="' + s[0] + '">' + list.length + '</b></header>' +
        '<div class="at-col-b">' + list.map((c) => cardHtml(c, n++)).join('') + '<p class="at-col-none" hidden>Aucun véhicule</p></div></section>';
    };
    host.dataset.rang = tracks().join('|'); // quels groupes dans quelles colonnes : voir place1
    host.innerHTML = tracks().map((tr) => '<div class="at-trk">' + tr.map((id) => id === 'dep' ? depHtml(n++) : id === 'cour' ? yardHtml(n++) : col(ST[id])).join('') + '</div>').join('');
    const total = $('#at-board-n', el);
    if (total) total.textContent = CARS.length;
  }
  /* mode lecture : le sommaire, un nombre par état et pour les départs, chacun mène à son groupe. La feuille ne le montre que
     sur téléphone, où les groupes se suivent sur plusieurs hauteurs d'écran ; au-delà, les trois colonnes se lisent d'un regard.
     Ses nombres sont ceux des groupes, filtre compris */
  const SHORT = { att: 'Attendus', sur: 'Sur place', hors: 'Hors garage', enc: 'En cours', dep: 'Départs prévus', ter: 'Terminés', ren: 'Rendus' };
  function summary1(el) {
    let nav = $('.at-som', el);
    if (!readVp()) { if (nav) nav.remove(); return; }
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'at-som';
      nav.setAttribute('aria-label', 'Aller à un groupe de voitures');
      nav.innerHTML = [].concat(...TRACKS_READ).filter((id) => id !== 'cour').map((id) => '<button type="button" data-go="' + id + '"' + (id === 'dep' ? '' : ' style="--c:var(--at-' + id + ')"') + '><b></b> <span>' + SHORT[id] + '</span>' + ico(id === 'dep' ? 'flag' : ST[id][2]) + '</button>').join('');
      $('.at-head-r', el).before(nav); // sous le titre, avant le filtre : à l'écran comme au clavier
    }
    /* un groupe vidé par le filtre n'a rien à montrer : son bouton reste, éteint, avec son zéro */
    $$('[data-go]', nav).forEach((b) => { b.firstChild.textContent = b.dataset.nb = $('.at-col-n', group1(el, b.dataset.go)).textContent; b.disabled = b.dataset.nb === '0'; });
  }
  /* le lecteur entre en mode lecture, en sort ou change de largeur, sans changer d'écran : des groupes changent de colonne ; le filtre et le focus restent */
  function place1(el) {
    const host = $('#at-board', el), want = tracks(), had = document.activeElement;
    if (host.children.length && host.dataset.rang !== want.join('|')) {
      host.dataset.rang = want.join('|');
      const groups = want.map((tr) => tr.map((id) => group1(el, id)));
      host.replaceChildren(...groups.map((g) => { const d = document.createElement('div'); d.className = 'at-trk'; d.append(...g); return d; }));
      if (host.contains(had)) had.focus({ preventScroll: true });
    }
    summary1(el);
  }
  function filter1(el, fam) {
    fam1 = fam;
    $$('#at-fam [role="radio"]', el).forEach((b) => {
      const on = b.dataset.fam === fam;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $('#at-board', el).classList.toggle('is-filtered', fam !== 'all');
    $$('.at-col:not(.at-col--cour)', el).forEach((col) => {
      const cards = $$('.at-card', col);
      let shown = 0;
      cards.forEach((c) => { const ok = fam === 'all' || c.dataset.fam === fam; c.hidden = !ok; if (ok) shown++; });
      $('.at-col-n', col).textContent = shown;
      $('.at-col-none', col).hidden = shown > 0;
    });
    /* data-suite : même heure que le départ visible au-dessus. En mode lecture, une heure ne s'écrit qu'une fois, devant ses voitures */
    let deps = 0, hour = '';
    $$('.at-dep-r', el).forEach((r) => {
      const ok = fam === 'all' || r.dataset.fam === fam, h = $('.at-dep-h', r).textContent;
      r.parentNode.hidden = !ok;
      if (ok) { deps++; r.parentNode.toggleAttribute('data-suite', h === hour); hour = h; }
    });
    const dn = $('#at-dep-n', el);
    if (dn) dn.textContent = deps;
    const dz = $('.at-dep-none', el);
    if (dz) dz.hidden = deps > 0;
    const total = $('#at-board-n', el);
    if (total) total.textContent = CARS.filter((c) => fam === 'all' || c.fam === fam).length;
    summary1(el);
  }
  /* mode lecture, colonnes étroites du tiroir : un petit mot suit le mot d'après, aucune ligne ne finit sur « à » ni sur « la »
     (« mardi 22 déc., / à partir de 17 h 30 ») ; ailleurs le texte reste tel quel */
  const SMALL = /(?:^|[ \u00A0«])(?:à|au|avec|chez|d'une?|de|des|du|en|et|la|le|les|par|partir|puis|sans|une?|vers|(?:lun|mar|mercre|jeu|vendre|same)di)$/i;
  const tied = (s) => readVp() ? t(s).split(' ').reduce((a, w) => a + (SMALL.test(a) ? NB : ' ') + w) : t(s);
  function drawerHtml(c) {
    const st = ST[c.st];
    const segs = (() => {
      let s = '';
      for (let j = 0; j < c.k[1]; j++) s += '<i class="' + (j < c.k[0] ? 'on' : (c.k[2] && j === c.k[2] - 1 ? 'now' : '')) + '"></i>';
      return s;
    })();
    const rows = c.arr.map((r) => '<div><dt>' + t(r[0]) + '</dt><dd>' + (r[1] === 'wait'
      ? 'depuis <b data-at-wait="' + c.since + '">' + dur(now() - c.since) + '</b>, sans démarrage'
      : tied(r[1])) + '</dd></div>').join('');
    /* sans total (déchromage) : l'avancement seul, sans segments */
    const done = c.k[1] ? 'Étapes : ' + c.k[0] + (c.k[0] > 1 ? ' faites' : ' faite') + ' sur ' + c.k[1] : 'Avancement : ' + (c.k[0] ? c.k[0] + ' étapes faites' : 'pas commencé');
    /* seule la fiche du Lavage essentiel donne ses étapes et ses durées ; ailleurs, l'état seul viendra de son outil.
       Tout ce qui s'affiche ici est un exemple : rien de fictif n'est dit « repris de votre outil » */
    const foot = c.pr === 'Lavage essentiel' ? 'Exemple d\'état, d\'étapes et de durées.' : 'Exemple d\'état.';
    /* la seconde phrase ne se coupe pas : sur deux lignes, le pied passe à la ligne entre les deux phrases, sans laisser deux mots seuls */
    const noEuro = ' Ni\u00A0coût\u00A0ni\u00A0marge\u00A0côté\u00A0équipe.';
    return '<div class="at-dr-h">' + stChip(c.st) + '<button type="button" class="at-x" data-close aria-label="Fermer le détail">' + ico('x') + '</button></div>' +
      '<div><h2 class="at-dr-t" id="at-dr-t">' + esc(carName(c)) + '</h2>' +
      '<p class="at-dr-id">' + plate(c.pl, true) + '<span>' + t(c.pr) + '</span></p>' +
      /* .at-dr-id est un conteneur flex : en mode lecture, où whole() pose un span sur le numéro de dossier, tout le texte
         reste dans un seul bloc (sans quoi le numéro et la suite feraient trois blocs, dont un qui commence par « · »), et ne
         passe à la ligne qu'après une virgule ou un point médian : « prix « à partir de » pour un SUV » ne se coupe pas */
      '<p class="at-dr-id" style="margin-top:6px">' + (readVp() ? '<span>' + whole(t(c.cl + ' · ' + c.sale).replace(/([^,·]) /g, '$1' + NB)) + '</span>' : t(c.cl + ' · ' + c.sale)) + '</p></div>' +
      '<section class="at-dr-s" style="--c:var(--at-' + c.st + ')"><p class="eyebrow">Deux durées</p><dl class="at-dr-r at-dr-r--two">' +
        '<div><dt>Durée atelier</dt><dd><b>' + tied(c.atelier).replace("main-d'œuvre", '<span class="at-nw">main-d\'œuvre</span>') + '</b></dd></div>' +
        '<div><dt>Annoncée au client</dt><dd><b>' + tied(c.annonce) + '</b></dd></div></dl>' +
        '<p class="at-dr-note">' + ico('info') + '<span>' + t("L'équipe voit les deux. Le client ne voit que la seconde, plus prudente.") + '</span></p></section>' +
      '<section class="at-dr-s"><p class="eyebrow">Arrivée et attente</p><dl class="at-dr-r">' + rows + '</dl></section>' +
      '<section class="at-dr-s" style="--c:var(--at-' + c.st + ')"><p class="eyebrow">' + t(done) + '</p>' +
        (c.k[1] ? '<div class="at-dr-segs" aria-hidden="true">' + segs + '</div>' : '') +
        '<p style="font-size:14.5px;font-weight:500">' + tied(c.now) + '</p><p style="font-size:14px;color:var(--text-2)">' + tied(c.next) + '</p></section>' +
      '<p class="at-dr-foot">' + ico('layers') + t(foot + noEuro) + '</p>';
  }
  safe('entree', () => {
    const el = scr(1);
    drawer1 = overlay(1, $('#at-veil-1', el), $('#at-drawer-1', el));
    drawer1.onClose = () => $$('[data-car].is-open', el).forEach((c) => c.classList.remove('is-open'));
    el.addEventListener('click', (e) => {
      const card = e.target.closest('.at-card, .at-dep-r');
      if (card) {
        const c = carById(card.dataset.car);
        if (!c) return;
        $$('[data-car].is-open', el).forEach((x) => x.classList.remove('is-open'));
        card.classList.add('is-open');
        drawer1.open(drawerHtml(c), card, e);
        return;
      }
      const f = e.target.closest('#at-fam [role="radio"]');
      if (f) { filter1(el, f.dataset.fam); return; }
      /* le sommaire : le groupe vient en haut de la zone et prend le focus ; la suite se lit et se parcourt depuis lui */
      const go = e.target.closest('.at-som [data-go]'), vp = readVp();
      if (!go || !vp) return;
      const g = group1(el, go.dataset.go), h = $('h2', g);
      vp.scrollBy({ top: g.getBoundingClientRect().top - vp.getBoundingClientRect().top - 10, behavior: reduced() ? 'auto' : 'smooth' });
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    });
    MO.onEnter(P, 1, () => {
      drawer1.reset();
      board(el);
      filter1(el, 'all');
    });
    /* après le calcul du lecteur, comme sur l'écran 4 */
    window.addEventListener('resize', () => requestAnimationFrame(() => { if (here(1)) place1(el); }));
  });

  /* =====================================================================
     2 · Une plaque, et la voiture est reconnue
     ===================================================================== */
  const MINI_PLATE = 'GF-736-NP';
  /* Les quatre photos de réception : quatre emplacements nommés, pas quatre images. La maquette n'a pas de cliché de la Mini :
     chaque cadre dit la vue attendue, puis l'heure de la prise ; l'arrière porte la rayure notée à l'état des lieux. [vue, note] */
  const SHOTS = [
    ['Avant'],
    ['Arrière', 'rayure légère notée'],
    ['Côté gauche'],
    ['Côté droit'],
  ];
  const shotHtml = (p, at) => '<span class="at-ph-e">' + ico('camera') + '<small>' + esc(p[0]) + '</small>' +
    (at ? '<small class="at-ph-t">' + ico('check') + t('prise à ' + at) + '</small>' + (p[1] ? '<small class="at-ph-x">' + t(p[1]) + '</small>' : '') : '') + '</span>';
  let run2 = [];
  function stop2() { run2.forEach((x) => clearTimeout(x)); run2 = []; }
  function later2(fn, ms) { run2.push(MO.later(fn, ms)); }
  function reset2(el) {
    stop2();
    const box = $('#at-platein', el);
    box.classList.remove('is-done', 'has-v');
    $('#at-pl-v', el).textContent = '';
    const s = $('#at-pl-state', el);
    s.classList.remove('is-ok');
    s.textContent = "La plaque se tape à l'arrivée de la voiture.";
    $('#at-veh', el).classList.add('is-off');
    $('#at-resa', el).classList.add('is-off');
    $('#at-edl', el).classList.add('is-off');
    $('#at-photos', el).innerHTML = SHOTS.map((p) => '<div class="at-ph" aria-label="' + esc('Emplacement de la photo ' + p[0].toLowerCase() + ', à prendre') + '" role="img">' + shotHtml(p, '') + '</div>').join('');
    $('#at-ph-n', el).textContent = '0 sur 4';
    $$('#at-flow li', el).forEach((li) => li.classList.toggle('is-on', li.dataset.flow === 'att'));
    $('#at-flow-sur', el).textContent = "à l'enregistrement";
    const go = $('#at-arrive', el);
    go.disabled = true;
    go.removeAttribute('aria-disabled');
    go.classList.remove('is-sent');
    go.innerHTML = ico('check') + "Enregistrer l'arrivée";
  }
  function photo2(el, k) {
    const p = SHOTS[k];
    const ph = $$('.at-ph', el)[k];
    if (!ph) return;
    const at = hm(MINI_ARR).replace(/\u00A0/g, ' ');
    ph.classList.add('is-on');
    ph.setAttribute('aria-label', 'Emplacement de la photo ' + p[0].toLowerCase() + ', prise à ' + at + (p[1] ? ' : ' + p[1] : ''));
    ph.innerHTML = shotHtml(p, at);
    $('#at-ph-n', el).textContent = (k + 1) + ' sur 4';
  }
  function play2(el) {
    reset2(el);
    const box = $('#at-platein', el), v = $('#at-pl-v', el), s = $('#at-pl-state', el);
    const recognised = () => {
      box.classList.add('is-done', 'has-v');
      v.textContent = MINI_PLATE;
      s.classList.add('is-ok');
      s.innerHTML = ico('check-circle') + t('Plaque reconnue · arrivée notée à ' + hm(MINI_ARR).replace(/\u00A0/g, ' '));
      $('#at-veh', el).classList.remove('is-off');
    };
    if (reduced()) {
      recognised();
      $('#at-resa', el).classList.remove('is-off');
      SHOTS.forEach((p, k) => photo2(el, k));
      $('#at-edl', el).classList.remove('is-off');
      $('#at-arrive', el).disabled = false;
      return;
    }
    let i = 0;
    const type = () => {
      i++;
      v.textContent = MINI_PLATE.slice(0, i);
      box.classList.add('has-v');
      if (i < MINI_PLATE.length) later2(type, 100);
      else later2(() => { s.innerHTML = t('Recherche du véhicule et de sa réservation…'); later2(recognised, 480); }, 240);
    };
    later2(type, 600);
    /* environ 4,3 s du premier caractère au bouton « Enregistrer l'arrivée » */
    const t0 = 600 + MINI_PLATE.length * 100 + 240 + 480;
    later2(() => $('#at-resa', el).classList.remove('is-off'), t0 + 350);
    SHOTS.forEach((p, k) => later2(() => photo2(el, k), t0 + 800 + k * 320));
    later2(() => { $('#at-edl', el).classList.remove('is-off'); $('#at-arrive', el).disabled = false; }, t0 + 800 + 4 * 320);
  }
  safe('plaque', () => {
    const el = scr(2);
    $('#at-pl-replay', el).addEventListener('click', () => play2(el));
    $('#at-arrive', el).addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (b.classList.contains('is-sent')) return;
      $$('#at-flow li', el).forEach((li) => li.classList.toggle('is-on', li.dataset.flow === 'sur'));
      $('#at-flow-sur', el).textContent = 'depuis ' + hm(MINI_ARR);
      /* le bouton garde le focus, là où l'on vient d'appuyer : aria-disabled plutôt que disabled,
         le second appui est ignoré (is-sent) */
      b.classList.add('is-sent');
      b.setAttribute('aria-disabled', 'true');
      b.innerHTML = ico('check') + t('Arrivée enregistrée · ' + hm(MINI_ARR).replace(/\u00A0/g, ' '));
      MO.toast(t('Mini Cooper S : « Sur place, pas commencé » depuis ' + hm(MINI_ARR).replace(/\u00A0/g, ' ') + '. L\'attente avant démarrage se compte.'), 3400);
    });
    MO.onEnter(P, 2, () => play2(el));
    MO.onLeave(P, 2, stop2);
  });

  /* =====================================================================
     3 · Un code par personne, pas par cabine
     ===================================================================== */
  let code3 = '', auto3 = [], done3 = false;
  /* Deux personnes se connectent à cette tablette, et aucun code n'est refusé : pas de message d'erreur pendant une démonstration.
     2719, le code qui se tape seul à l'arrivée, est celui de Yanis T. Un code nouveau ouvre la personne qui n'était pas connectée juste
     avant (Yanis T. si personne ne l'a été) et reste le sien. codes3 : à qui est chaque code tapé ; last3 : la dernière personne connectée.
     Tout repart de zéro à chaque arrivée sur l'écran */
  let codes3 = {}, last3 = '';
  const whose3 = (code) => codes3[code] || (last3 === 'yanis' ? 'ines' : 'yanis');
  /* La carte est la même pour les deux : le bonjour, la rotation et les tâches de l'une prennent la place de ceux de l'autre, qui attendent
     dans #at-ines (atelier.html). Le surtitre des tâches, la note et le bouton restent en place */
  let shown3 = 'yanis';
  function show3(el, id) {
    if (id === shown3) return;
    shown3 = id;
    const page = $('#at-hello-on', el), off = $('#at-ines', el).content;
    ['.at-hi-h', '.at-rot', '.at-tasks'].forEach((q) => { const was = $(q, page); was.replaceWith($(q, off)); off.append(was); });
  }
  function stop3() { auto3.forEach((x) => clearTimeout(x)); auto3 = []; }
  function dots3(el) {
    $$('#at-dots i', el).forEach((d, k) => d.classList.toggle('on', k < code3.length));
    const live = $('#at-code-live', el);
    if (live) live.textContent = code3.length ? code3.length + (code3.length > 1 ? ' chiffres tapés' : ' chiffre tapé') + ' sur 4' : '';
  }
  function lock3(el) {
    stop3();
    code3 = ''; done3 = false;
    const lock = $('.at-lock', el);
    lock.classList.remove('is-ok', 'is-bad');
    $('#at-lock-t', el).textContent = 'Tapez votre code';
    $('#at-lock-s', el).textContent = 'Quatre chiffres, personnels';
    /* is-press retiré : au retour sur l'écran, les touches de la frappe précédente ne clignotent plus ensemble */
    $$('#at-pad .at-key', el).forEach((k) => { k.disabled = false; k.classList.remove('is-press'); });
    $('#at-hello-off', el).hidden = false;
    $('#at-hello-on', el).hidden = true;
    setWho(el, null);
    dots3(el);
  }
  function login3(el, auto) {
    done3 = true;
    last3 = codes3[code3] = whose3(code3);
    const who = BARS[last3].who;
    /* focus dans le pavé (désactivé juste après) : il passe au bonjour, même quand le code s'est tapé seul */
    const inPad = $('#at-pad', el).contains(document.activeElement);
    const lock = $('.at-lock', el);
    lock.classList.add('is-ok');
    $('#at-lock-t', el).textContent = 'Code reconnu';
    $('#at-lock-s', el).textContent = fr(who[1] + ' · tablette du poste lavage');
    $$('#at-pad .at-key', el).forEach((k) => { k.disabled = true; });
    show3(el, last3);
    $('#at-hi-when', el).textContent = hm(now());
    $('#at-hello-off', el).hidden = true;
    $('#at-hello-on', el).hidden = false;
    setWho(el, who);
    const live = $('#at-code-live', el);
    if (live) live.textContent = 'Code reconnu. ' + $('#at-hi', el).textContent + '.';
    /* mode lecture : le code s'est tapé seul et la page vient de s'allonger ; le lecteur remesure son fondu du bas sans attendre un geste */
    if (readVp()) readVp().dispatchEvent(new Event('scroll'));
    /* et « Tablette verrouillée » n'est plus vrai : le message s'efface avec le verrou */
    if (readVp()) $$('.toast').forEach((o) => { if (o.textContent.includes('verrouillée')) o.classList.add('out'); });
    /* au clavier, la confirmation (« Code reconnu », le bonjour et les points) revient dans la partie visible du lecteur compact ;
       au pointeur, la vue ne bouge pas. En mode lecture elle y revient aussi au doigt : le pavé peut être plus haut que la
       zone, et la dernière touche tapée laisse alors le bonjour au-dessus de la vue */
    if (!auto || inPad) {
      const h = $('#at-hi', el), lh = $('.at-lock-h', el);
      if (h) { h.focus({ preventScroll: true }); if (h.matches(':focus-visible') || readVp()) { reveal(h, 8); if (lh) reveal(lh, 4); } }
    }
  }
  function press3(el, k, auto) {
    if (done3) return;
    /* un appui de la personne pendant la frappe de démonstration en efface aussi les chiffres : Safari ne donne pas le focus
       au bouton touché, et le pavé ne reçoit alors pas de focusin */
    if (!auto) { if (auto3.length) code3 = ''; stop3(); }
    const key = $('#at-pad [data-k="' + k + '"]', el);
    if (key && !reduced()) { key.classList.remove('is-press'); void key.offsetWidth; key.classList.add('is-press'); }
    if (k === 'clear') code3 = '';
    else if (k === 'back') code3 = code3.slice(0, -1);
    else if (/^\d$/.test(k) && code3.length < 4) code3 += k;
    dots3(el);
    if (code3.length === 4) {
      if (auto) login3(el, true);
      else MO.later(() => { if (here(3) && code3.length === 4 && !done3) login3(el, false); }, 260);
    }
  }
  safe('code', () => {
    const el = scr(3);
    const pad3 = $('#at-pad', el);
    let out3 = null; // l'appui sur « Changer de compagnon » : sur un petit téléphone le pavé revient sous le doigt, le second appui ne tape rien
    pad3.addEventListener('click', (e) => {
      const k = e.target.closest('.at-key');
      if (k && !k.disabled && !twice(e, out3)) press3(el, k.dataset.k, false);
    });
    /* la frappe de démonstration s'arrête dès que quelqu'un prend le pavé, au doigt ou au clavier ; ses chiffres déjà tapés
       s'effacent : la personne tape ses quatre chiffres, et le dernier ne part pas en raccourci de produit */
    pad3.addEventListener('focusin', () => { if (!done3 && auto3.length) { stop3(); code3 = ''; dots3(el); } });
    /* au clavier, quand le pavé a le focus : chiffres, retour arrière, Suppr. Les chiffres
       ne changent plus de produit tant que l'on tape un code. */
    document.addEventListener('keydown', (e) => {
      if (!here(3) || done3 || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!pad3.contains(document.activeElement)) return;
      let k = null;
      if (/^[0-9]$/.test(e.key)) k = e.key;
      else if (e.key === 'Backspace') k = 'back';
      else if (e.key === 'Delete') k = 'clear';
      if (k === null) return;
      e.preventDefault(); e.stopPropagation();
      press3(el, k, false);
    }, true);
    $('#at-logout', el).addEventListener('click', (e) => {
      out3 = tap(e);
      lock3(el);
      MO.hush();   // le pavé vient sous le doigt : le second appui d'un double toucher ne tape pas de chiffre
      /* mode lecture : la page raccourcit et repart du haut, barre et titre compris ; le pavé revient ensuite en entier s'il dépasse */
      if (readVp()) readVp().scrollTop = 0;
      const first = $('#at-pad [data-k="1"]', el);
      if (first) { first.focus({ preventScroll: true }); if (first.matches(':focus-visible')) reveal(first, 8); }   // au clavier, la touche revient dans la vue
      MO.toast(t('Tablette verrouillée : le compagnon suivant tape son code.'), 2600);
      /* mode lecture : le pavé est plus haut dans la page que le bouton que l'on vient de toucher ; il revient dans la vue */
      if (readVp()) reveal($('.at-lock', el), 8);
    });
    MO.onEnter(P, 3, () => {
      codes3 = { 2719: 'yanis' }; last3 = '';
      lock3(el);
      if (reduced()) { code3 = '2719'; dots3(el); login3(el, true); return; }
      const seq = '2719';
      for (let j = 0; j < 4; j++) auto3.push(MO.later(() => press3(el, seq[j], true), 1100 + j * 330));
    });
    MO.onLeave(P, 3, stop3);
  });

  /* =====================================================================
     4 · Les étapes de la fiche, une à une
     ===================================================================== */
  const PICTO = {
    foam: '<circle cx="8.5" cy="15" r="4.5"/><circle cx="15.5" cy="8.5" r="3.5"/><circle cx="17.5" cy="17" r="2.5"/><circle cx="6.5" cy="6.5" r="1.8"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 9.5V3M14.4 11.2l6.2-2M13.5 14l3.8 5.3M10.5 14l-3.8 5.3M9.6 11.2l-6.2-2"/>',
    buckets: '<path d="M3 10h7.5l-1 10H4z"/><path d="M13.5 10H21l-1 10h-5.5z"/><path d="M4 10c0-3.4 5.5-3.4 5.5 0M14.5 10c0-3.4 5.5-3.4 5.5 0"/>',
    drop: '<path d="M12 3.5C9 7.5 6.5 10.5 6.5 14a5.5 5.5 0 0 0 11 0c0-3.5-2.5-6.5-5.5-10.5z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    dry: '<path d="M3 9h10a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7"/>',
    vac: '<path d="M3 19h11v-3.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4z"/><path d="M14 15.5c4 0 6-2.5 6-6.5V4.5M17.5 4.5H22"/><circle cx="6.5" cy="21" r=".6"/><circle cx="11" cy="21" r=".6"/>',
    steer: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/><path d="M3.6 10.5h6M14.4 10.5h6M12 14.5v6"/>',
    glass: '<path d="M3.5 18 6 7.5h12L20.5 18z"/><path d="M9.5 10.5 8 14.5M12.5 10.5l-1 2.5"/>',
    door: '<path d="M5 20V8a3 3 0 0 1 3-3h6.5l4.5 5.5V20"/><path d="M5 11.5h14M3 20h18M14 14.5h2.5"/>',
    tire: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  };
  const picto = (k, cls) => '<span class="at-picto' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + PICTO[k] + '</svg></span>';
  /* exemple de fiche Lavage essentiel (la sienne sera reprise telle quelle) : 12 étapes, 120 min, produits compris ('' : étape sans produit, dit comme tel) */
  const SHEET = [
    ['foam', 'Prélavage en 3 phases', 30, 'Mousse active pH neutre'],
    ['wheel', 'Jantes et passages de roue', 10, 'Nettoyant jantes'],
    ['buckets', 'Lavage deux seaux', 20, 'Shampoing pH neutre'],
    ['drop', 'Rinçage', 5, 'Eau osmosée'],
    ['dry', 'Séchage', 10, 'Microfibres'],
    ['vac', 'Aspiration', 15, ''],
    ['steer', 'Plastiques intérieurs', 5, 'Nettoyant plastiques'],
    ['glass', 'Vitres', 5, 'Nettoyant vitres'],
    ['door', 'Joints et seuils', 5, ''],
    ['tire', 'Pneus', 5, 'Rénovateur pneus'],
    ['spark', 'Finition carrosserie', 5, 'Cire rapide'],
    ['check', 'Contrôle final', 5, ''],
  ];
  const s4 = { cur: 0, run: false, t0: 0, start: false };
  const mmss = (sec) => pad(Math.floor(sec / 60)) + ':' + pad(Math.floor(sec % 60));
  const nSteps = (n) => n + (n > 1 ? ' étapes' : ' étape') + ' sur 12';
  function steps4(el) {
    $('#at-steps', el).innerHTML = SHEET.map((s, k) =>
      '<li class="at-step" data-k="' + k + '">' +
        '<span class="at-step-n">' + (k + 1) + '</span>' + picto(s[0]) +
        '<span class="at-step-name">' + t(s[1]) + '</span>' +
        '<span class="at-step-d">' + t(s[2] + ' min') + '</span>' +
        '<span class="at-step-pr' + (s[3] ? '' : ' is-none') + '"><span>' + (s[3] ? t(s[3]) : 'Sans produit') + '</span>' +
          '<span class="at-step-done">' + ico('check') + '<span data-done-at></span></span></span>' +
      '</li>').join('');
    let segs = '';
    for (let j = 0; j < 12; j++) segs += '<i></i>';
    $('#at-segs', el).innerHTML = segs;
  }
  function paint4(el) {
    const cur = s4.cur, fin = cur >= SHEET.length;
    $$('#at-steps .at-step', el).forEach((li, k) => {
      li.classList.toggle('is-done', k < cur);
      li.classList.toggle('is-now', k === cur);
      li.classList.toggle('is-next', k === cur + 1 && !fin);
      if (k === cur) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      const d = $('[data-done-at]', li);
      if (d) d.textContent = k < cur ? fr('faite · ' + said(miniEnd(k))) : '';
    });
    $$('#at-segs i', el).forEach((i, k) => { i.className = k < cur ? 'on' : (k === cur && s4.run ? 'now' : ''); });
    $('#at-prog-t', el).textContent = fr(nSteps(cur));
    const left = SHEET.slice(cur).reduce((a, s) => a + s[2], 0);
    $('#at-prog-s', el).textContent = fin ? fr('Fiche terminée à ' + said(miniEnd(11))) : fr(cur ? 'reste ' + dur(left).replace(/\u00A0/g, ' ') + ' sur la fiche' : '2 h prévues à l\'atelier');
    const now4 = $('#at-now', el), stc = $('#at-now-st', el), go = $('#at-go', el), nx = $('#at-next', el);
    now4.classList.toggle('is-run', s4.run);
    now4.classList.toggle('is-fin', fin);
    if (fin) {
      stc.className = 'at-st at-st--ter'; stc.innerHTML = ico('check-circle') + 'Fiche terminée';
      $('#at-now-n', el).textContent = fr('12 étapes sur 12');
      $('#at-now-ic', el).innerHTML = '<svg viewBox="0 0 24 24">' + PICTO.check + '</svg>';
      $('#at-now-name', el).textContent = 'Lavage essentiel terminé';
      $('#at-now-prod', el).textContent = fr('Contrôle final fait : la Mini passe à « Terminé ».');
      $('#at-chrono', el).textContent = mmss(0);
      $('#at-chrono-r', el).textContent = fr('fiche : 2 h');
      $('#at-chrono-bar', el).style.width = '100%';
      nx.innerHTML = '<p class="eyebrow">Ensuite</p><div class="at-next-r">' + picto('key') + '<div><b>' + t('Restitution à M. Mercier') + '</b><span>' + t('annoncée au client : prête à 18 h') + '</span></div></div>';
      go.disabled = false;
      go.innerHTML = ico('refresh') + '<span>Rejouer la fiche</span>';
      return;
    }
    const n = SHEET[cur + 1];
    nx.innerHTML = '<p class="eyebrow">Ensuite</p>' + (n
      ? '<div class="at-next-r">' + picto(n[0]) + '<div><b>' + t((cur + 2) + '. ' + n[1]) + '</b><span>' + t(n[2] + ' min · ' + (n[3] ? n[3].charAt(0).toLowerCase() + n[3].slice(1) : 'sans produit')) + '</span></div></div>'
      : '<div class="at-next-r">' + picto('check') + '<div><b>Fin de la fiche</b><span>' + t('La Mini passe à « Terminé ».') + '</span></div></div>');
    const s = SHEET[cur];
    stc.className = 'at-st ' + (s4.run ? 'at-st--enc' : 'at-st--sur');
    stc.innerHTML = s4.run ? ico('wrench') + 'En cours' : ico('play') + 'À démarrer';
    $('#at-now-n', el).textContent = fr('Étape ' + (cur + 1) + ' sur 12');
    $('#at-now-ic', el).innerHTML = '<svg viewBox="0 0 24 24">' + PICTO[s[0]] + '</svg>';
    $('#at-now-name', el).textContent = fr(s[1]);
    $('#at-now-prod', el).textContent = s[3] ? fr('Produit : ' + s[3].charAt(0).toLowerCase() + s[3].slice(1)) : 'Sans produit pour cette étape';
    $('#at-chrono-r', el).textContent = fr('fiche : ' + s[2] + ' min');
    go.disabled = false;
    go.innerHTML = s4.run ? ico('check') + '<span>' + esc('Terminer l\'étape ' + (cur + 1)) + '</span>' : ico('play') + '<span>' + esc('Démarrer l\'étape ' + (cur + 1)) + '</span>';
    chrono4(el);
  }
  function chrono4(el) {
    const sec = s4.run ? (Date.now() - s4.t0) / 1000 : 0;
    $('#at-chrono', el).textContent = mmss(sec);
    const s = SHEET[s4.cur];
    $('#at-chrono-bar', el).style.width = s ? Math.min(100, sec / (s[2] * 60) * 100).toFixed(2) + '%' : '100%';
  }
  function wait4(el) {
    const dd = $('#at-now-wait', el);
    if (!dd) return;
    dd.classList.toggle('is-ok', s4.start);
    dd.innerHTML = '<b>' + dur(MINI_GO - MINI_ARR) + '</b><span class="at-wait-s">' +
      t(s4.start ? 'de ' + hm(MINI_ARR) + ' à ' + hm(MINI_GO) : 'depuis l\'arrivée, à ' + hm(MINI_ARR)) + '</span>';
  }
  safe('fiche', () => {
    const el = scr(4);
    let mark = null; // l'appui qui a démarré la fiche, qui l'a finie ou qui la rejoue
    $('#at-go', el).addEventListener('click', (e) => {
      /* un double appui démarre la fiche sans terminer aussitôt l'étape 1 (l'histoire sauterait à 9 h 36) ; sur la dernière étape, il ne la rejoue pas ;
         sur « Rejouer la fiche », il ne la redémarre pas */
      if (twice(e, mark)) return;
      if (s4.cur >= SHEET.length) { mark = tap(e); start4(el); return; } // « Rejouer la fiche »
      if (!s4.run) {
        s4.run = true; s4.t0 = Date.now(); // le chronomètre tourne pour l'œil : aucune heure écrite n'en dépend
        if (!s4.start) {
          s4.start = true; mark = tap(e);
          wait4(el);
          MO.toast(t('Mini Cooper S : en cours depuis ' + said(MINI_GO) + '. Attente avant démarrage : ' + dur(MINI_GO - MINI_ARR).replace(/\u00A0/g, ' ') + '.'), 3400);
        }
      } else {
        /* l'histoire passe à l'heure de l'étape terminée, barre comprise ; le message de la première dit la durée réelle, celle des écrans 5 et 6 */
        setTime(el, miniEnd(s4.cur));
        s4.run = false;
        s4.cur++;
        if (s4.cur === 1) MO.toast(t('Étape 1 faite à ' + said(now()) + ' : ' + MINI_REAL1 + ' min pour ' + SHEET[0][2] + ' min de fiche.'), 3400);
        else if (s4.cur >= SHEET.length) { mark = tap(e); if (!readVp()) MO.toast(t('Lavage essentiel : 12 étapes sur 12, fiche terminée à ' + said(now()) + '.'), 3000); }
      }
      paint4(el);
    });
    MO.onEnter(P, 4, () => {
      start4(el);
      MO.every(() => { if (s4.run) chrono4(el); }, 250);
    });
  });
  function start4(el) {
    s4.cur = 0; s4.run = false; s4.t0 = 0; s4.start = false;
    setTime(el, MINI_GO); // « Rejouer la fiche » ramène aussi l'heure
    steps4(el);
    wait4(el);
    paint4(el);
  }
  /* Mode lecture (atelier.lecture-4.css) : le panneau de l'étape en cours reste en vue, la fiche défile à côté ou au-dessus.
     Il garde ce qui sert au geste ; ce qui parle de la fiche entière la rejoint : l'avancement en tête, « Ensuite » après la
     douzième étape et, quand le panneau n'a pas la hauteur de les porter (--at-pose : pied), l'attente et l'heure annoncée.
     Hors du mode lecture, chaque bloc est à sa place dans le panneau */
  safe('fiche, mode lecture', () => {
    const el = scr(4), list = $('.at-steps-p', el), now4 = $('#at-now', el), go = $('#at-go', el);
    const head = $('.at-head', el), prog = $('.at-prog-l', el), next = $('#at-next', el), facts = $('.at-now-f', el);
    /* la pose du panneau, dite par la feuille : bas ou cote (il reste en vue), carte (il défile avec la page) ;
       pied : l'attente et l'heure au pied de la fiche ; suite : « Ensuite » reste dans le panneau */
    const pose = (mot) => !!readVp() && getComputedStyle(now4).getPropertyValue('--at-pose').split(' ').includes(mot);
    let last = 0, endAt = 0, wide = 0;
    const place = () => {
      const read = !!readVp(), foot = pose('pied'), end = read && !pose('suite');
      if (read !== list.contains(prog)) { if (read) list.prepend(prog); else go.after(prog); }
      if (end !== list.contains(next)) (end ? $('#at-steps', el) : read ? go : prog).after(next);
      if (foot !== list.contains(facts)) (foot ? list : now4).append(facts);
    };
    /* la fiche suit : la ligne de l'étape en cours, et la suivante si les deux tiennent, reviennent dans la partie visible.
       Elle s'arrête sur un bloc entier (la tête, la fiche ou l'une de ses lignes), pas au milieu d'une ligne */
    const follow = () => {
      const vp = readVp();
      if (!vp || pose('carte')) return;
      const at = (x) => x.getBoundingClientRect(), v = at(vp), rows = $$('#at-steps .at-step', el), b = rows[s4.cur + 1];
      const top = v.top + prog.offsetHeight + 2, bot = pose('bas') ? at(now4).top - 8 : v.bottom - (b ? 52 : 4);
      const far = at(rows[s4.cur] || next).top - top, near = at(b || list).bottom - bot;
      if (far > -1 && near <= 0) return;
      const stops = [at(head).top - v.top - 8, at(list).top - v.top].concat(rows.map((x) => at(x).top - top)).filter((y) => y >= near);
      vp.scrollBy({ top: far < 0 ? far : Math.min(far, ...stops), behavior: reduced() ? 'auto' : 'smooth' });
    };
    go.addEventListener('click', () => {
      const vp = readVp();
      if (vp && s4.cur < last) vp.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); // « Rejouer la fiche »
      else follow();
      if (s4.cur > last && s4.cur >= SHEET.length) endAt = Date.now();
      last = s4.cur;
    });
    /* le bouton reste sous le doigt : un second appui juste après « Terminer l'étape 12 » ne rejoue pas la fiche */
    now4.addEventListener('click', (e) => { if (readVp() && e.detail && Date.now() - endAt < 700) e.stopPropagation(); }, true);
    MO.onEnter(P, 4, () => { last = 0; endAt = 0; wide = window.innerWidth; place(); });
    /* après le calcul du lecteur : la fenêtre a pu entrer en mode lecture ou en sortir. Appareil tourné, fiche entamée : on revient à l'étape en cours */
    window.addEventListener('resize', () => requestAnimationFrame(() => {
      if (!here(4)) return;
      place();
      if (wide !== window.innerWidth && (s4.cur || s4.run)) follow();
      wide = window.innerWidth;
    }));
  });

  /* =====================================================================
     5 · L'attente et la durée réelle, sans rien écrire
     ===================================================================== */
  let modal5 = null, motif5 = '';
  const MOTIFS = ['Étape faite, pas validée à temps', "Le client n'en veut pas", 'Étape sans objet sur ce véhicule', 'Autre motif, à préciser à Karim B.'];
  function cmp(label, real, ref, c) {
    const max = Math.max(real, ref);
    return '<div class="at-cmp"><span>' + t(label) + '</span><span class="at-cmp-t"><i style="width:' + (real / max * 100).toFixed(1) + '%' + (c ? ';background:' + c : '') + '"></i></span><b>' + dur(real) + '</b></div>';
  }
  function track5(el) {
    /* réel face à la référence : la fiche pour le Lavage essentiel, le catalogue pour le reste */
    const ref = (real, refm, a, b) => cmp(a, real, Math.max(real, refm)) + '<div class="at-cmp"><span>' + b + '</span><span class="at-cmp-t"><i class="is-ref" style="width:' + (refm / Math.max(real, refm) * 100).toFixed(1) + '%"></i></span><b>' + dur(refm) + '</b></div>';
    const START_GTS = toMin('8:08');
    const row = (a, b) => '<div class="at-tc-r"><dt>' + t(a) + '</dt><dd>' + b + '</dd></div>';
    $('#at-track', el).innerHTML =
      /* la Mini, au poste lavage */
      '<section class="at-panel at-tc at-in" style="--i:0" aria-label="Mini Cooper S, poste lavage">' +
        '<div class="at-tc-h"><span class="at-tc-post">' + ico('sparkle') + t('Poste lavage · Yanis T.') + '</span>' + stChip('enc', 'Étape 2 sur 12') + '</div>' +
        '<div class="at-tc-m">' + plate('GF-736-NP') + '<b>' + t('Mini Cooper S') + '</b></div>' +
        '<p class="at-tc-p">' + t('Lavage essentiel · jantes depuis ' + said(miniEnd(0))) + '</p>' +
        '<dl class="at-tc-rows">' +
          row('Attente avant démarrage', '<b class="is-warn">' + dur(MINI_GO - MINI_ARR) + '</b>' + t(' · arrivée ' + said(MINI_ARR) + ', démarrage ' + said(MINI_GO))) +
          row('Étape 1, prélavage', '<b class="is-over">' + t(MINI_REAL1 + ' min réelles') + '</b>' + t(' pour ' + SHEET[0][2] + ' min de fiche')) +
          row('Deux durées', t('atelier 2 h, fin vers ' + said(miniEnd(11)) + ' · annoncée : 18 h')) +
        '</dl>' +
        '<div class="at-tc-bars" aria-hidden="true">' + ref(MINI_REAL1, SHEET[0][2], 'réel', 'fiche') + '</div>' +
      '</section>' +
      /* la Giulia : Lavage essentiel, 11 étapes sur 12, le contrôle final ouvert depuis samedi */
      '<section class="at-panel at-tc at-in" id="at-giulia" style="--i:1" aria-label="Alfa Romeo Giulia, poste lavage">' + giulia5(false) + '</section>' +
      /* la Taycan GTS, au poste films : pas de fiche pour le PPF, la référence est la durée du catalogue.
         Inès B., poseuse de films (PPF), a sa ligne au Planning du Cockpit ; Yanis T. est au lavage ce matin */
      '<section class="at-panel at-tc at-in" style="--i:2" aria-label="Porsche Taycan GTS, poste films">' +
        '<div class="at-tc-h"><span class="at-tc-post">' + ico('layers') + t('Poste films · Inès B.') + '</span>' + stChip('enc', 'Étape 3 sur 6') + '</div>' +
        '<div class="at-tc-m">' + plate('GK-596-RF') + '<b>' + t('Porsche Taycan GTS') + '</b></div>' +
        '<p class="at-tc-p">' + t('PPF face avant · découpe des films depuis 9 h 12') + '</p>' +
        '<dl class="at-tc-rows">' +
          row('Attente avant démarrage', '<b>8' + NB + 'min</b>' + t(' · arrivée 8 h 00, démarrage 8 h 08')) +
          row('Depuis le démarrage', '<b data-at-wait="' + START_GTS + '">' + dur(now() - START_GTS) + '</b>' + t(' · catalogue : 7 h')) +
          row('Deux durées', t('atelier 7 h, poste occupé jusqu\'à 15 h environ · annoncée : mar. 22 à 12 h')) +
        '</dl>' +
        '<div class="at-tc-bars" aria-hidden="true">' + ref(now() - START_GTS, 420, 'écoulé', 'catalogue') + '</div>' +
      '</section>' +
      /* la Volvo XC90, sur place sans démarrage : l'attente que l'écran met au jour, comptée dès la plaque */
      '<section class="at-panel at-tc at-tc--sur at-in" style="--i:3" aria-label="Volvo XC90, sur place, pas commencé">' +
        '<div class="at-tc-h"><span class="at-tc-post">' + ico('pin') + t('Dans la cour') + '</span>' + stChip('sur') + '</div>' +
        '<div class="at-tc-m">' + plate('GL-472-SX') + '<b>Volvo XC90</b></div>' +
        '<p class="at-tc-p">' + t('Céramique · sur place depuis 8 h 05') + '</p>' +
        '<dl class="at-tc-rows">' +
          row('Attente avant démarrage', '<b class="is-warn" data-at-wait="485">' + dur(now() - 485) + '</b>' + t(', toujours pas commencée')) +
          row('Démarrage prévu', t('vers 15 h, quand le poste films se libère')) +
          row('Deux durées', t('atelier 10 h, sur deux jours · annoncée : mer. 23 à 12 h')) +
        '</dl>' +
        '<p class="at-tc-flag">' + ico('alert') + '<span>' + t('Près de 7 h sur place avant de commencer, comptées dès la saisie de la plaque.') + '</span></p>' +
      '</section>';
  }
  function giulia5(closed) {
    const row = (a, b) => '<div class="at-tc-r"><dt>' + t(a) + '</dt><dd>' + b + '</dd></div>';
    const head = '<div class="at-tc-h"><span class="at-tc-post">' + ico('sparkle') + 'Poste lavage</span>' +
      (closed ? stChip('ter', 'Terminé') : stChip('enc', '11 étapes sur 12')) + '</div>' +
      '<div class="at-tc-m">' + plate('GE-829-HM') + '<b>' + t('Alfa Romeo Giulia') + '</b></div>' +
      '<p class="at-tc-p">' + t('Lavage essentiel · réservé en ligne · prête à 12 h') + '</p>';
    if (closed) {
      return head + '<dl class="at-tc-rows">' +
          row('Terminée à la main', '<b>' + t(hm(closed.at).replace(/\u00A0/g, ' ')) + '</b>' + t(' · par Yanis T.')) +
          row('Motif noté', t(closed.motif)) +
          row('Durée des 11 étapes', t('2 h 05 pour 1 h 55 de fiche')) +
        '</dl>' +
        '<p class="at-tc-flag is-ok">' + ico('check-circle') + '<span>' + t('Étape 12, « contrôle final », close avec son motif. La voiture passe à « Terminé ».') + '</span></p>';
    }
    return head + '<dl class="at-tc-rows">' +
        row('Reste à valider', t('étape 12, contrôle final')) +
        row('Étape 11 validée', t('samedi à 11 h 27, par Yanis T.')) +
        row('Durée des 11 étapes', t('2 h 05 pour 1 h 55 de fiche')) +
      '</dl>' +
      '<p class="at-tc-flag">' + ico('alert') + '<span>' + t('Encore « en cours » depuis samedi : l\'étape 12 n\'a jamais été validée.') + '</span></p>' +
      '<div class="at-tc-foot"><span class="at-tc-hint">' + t('À terminer à la main, avec un motif') + '</span>' +
      '<button type="button" class="btn at-btn" id="at-force" aria-haspopup="dialog">' + ico('flag') + 'Terminer quand même</button></div>';
  }
  /* mode lecture (atelier.lecture-5.css) : le nombre mesuré se lit seul, en grand, et ce qui l'explique passe dessous. Le séparateur qui les
     tenait sur une ligne reçoit sa balise, que la feuille remplace par le passage à la ligne ; « vers 15 h » devient un nombre comme les autres.
     Hors du mode lecture le texte redevient d'un seul tenant : une balise au milieu d'une phrase en décale les lettres d'une fraction de pixel */
  function cut5(el) {
    if (!readVp()) { $$('.at-sep,.at-nb', el).forEach((n) => { const p = n.parentNode; n.replaceWith(...n.childNodes); p.normalize(); }); return; }
    const sep = '<span class="at-sep">$1</span>';
    $$('.at-tc-r dd,.at-tc-p,.eyebrow,.at-modal-s', el).forEach((n) => {
      if ($('.at-sep', n)) return; // déjà fait
      n.innerHTML = n.innerHTML.replace(/&nbsp;/g, NB).replace(/^vers [^,]+/, '<span class="at-nb">$&</span>').replace(/(\u00A0· )/g, sep).replace(/(, )(?=quand|toujours)/, sep);
    });
  }
  /* les barres des attentes (mode lecture) : à l'échelle de la durée réelle affichée à côté, 2 h 14, d'après les nombres écrits */
  function scale5(el) {
    const min = (n) => { const m = /(?:(\d+)\D*h\D*)?(\d*)/.exec(n.textContent); return (+m[1] || 0) * 60 + (+m[2] || 0); };
    const full = min($('.at-ref-v b', el));
    $$('.at-ref-list li', el).forEach((x) => x.style.setProperty('--w', (min($('b', x)) / full).toFixed(4)));
  }
  function modal5Html() {
    return '<div class="at-modal-h"><div><h2 class="at-modal-t" id="at-m5-t">Terminer quand même</h2>' +
      '<p class="at-modal-s">' + t('Alfa Romeo Giulia · Lavage essentiel · 11 étapes sur 12') + '</p></div>' +
      '<button type="button" class="at-x" data-close aria-label="Fermer sans terminer">' + ico('x') + '</button></div>' +
      '<p class="at-modal-p">' + t('L\'étape 12, « ') + '<b>' + t('contrôle final') + '</b>' + t(' », n\'a pas été validée. Choisissez le motif : il reste noté dans l\'historique du véhicule.') + '</p>' +
      '<div class="at-motifs" role="radiogroup" aria-labelledby="at-m5-t">' +
        MOTIFS.map((m, k) => '<button type="button" class="at-motif" role="radio" aria-checked="false" tabindex="' + (k ? -1 : 0) + '" data-m="' + k + '"><i aria-hidden="true"></i>' + t(m) + '</button>').join('') +
      '</div>' +
      '<div class="at-modal-f"><button type="button" class="btn at-btn at-btn--ghost" data-close>Annuler</button>' +
      '<button type="button" class="btn btn--primary at-btn" id="at-m5-ok" disabled>' + ico('check') + 'Terminer avec ce motif</button></div>';
  }
  safe('attente', () => {
    const el = scr(5);
    modal5 = overlay(5, $('#at-veil-5', el), $('#at-modal-5', el), '.at-motif');
    el.addEventListener('click', (e) => {
      if (e.target.closest('#at-force')) { motif5 = ''; modal5.open(modal5Html(), e.target.closest('#at-force'), e); cut5(el); return; }
      const m = e.target.closest('.at-motif');
      if (m) {
        motif5 = MOTIFS[+m.dataset.m];
        $$('.at-motif', el).forEach((x) => { const on = x === m; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
        const ok = $('#at-m5-ok', el);
        if (ok) ok.disabled = false;
        return;
      }
      if (e.target.closest('#at-m5-ok') && motif5) {
        const at = now();
        const motif = motif5;
        modal5.close(e);
        const card = $('#at-giulia', el);
        card.innerHTML = giulia5({ at: at, motif: motif });
        cut5(el);
        card.classList.remove('is-closed'); void card.offsetWidth; card.classList.add('is-closed');
        /* un seul point final, même quand le motif finit par une initiale (« Karim B. ») */
        const msg = 'Alfa Romeo Giulia : terminée à ' + hm(at).replace(/\u00A0/g, ' ') + '. Motif noté : ' + (motif.charAt(0).toLowerCase() + motif.slice(1)).replace(/\.$/, '') + '.';
        card.setAttribute('aria-label', readVp() ? fr(msg) : 'Alfa Romeo Giulia, terminée');
        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        /* lecteur compact et mode lecture : la carte terminée, qui a le focus, revient en haut de la partie visible et se lit
           en entier (le message, lui, se pose en bas) */
        reveal(card, 8);
        /* mode lecture : la carte montre déjà l'heure et le motif, et son étiquette les dit ; le message couvrirait les deux mesures */
        if (!readVp()) MO.toast(t(msg), 3600);
      }
    });
    MO.onEnter(P, 5, () => {
      modal5.reset();
      motif5 = '';
      track5(el);
      cut5(el); scale5(el);
    });
    window.addEventListener('resize', () => requestAnimationFrame(() => { if (here(5)) cut5(el); }));
  });

  /* =====================================================================
     6 · Les produits de chaque étape, confirmés d'un geste
     ===================================================================== */
  const STOCK0 = 4.20, SEUIL = 2;
  /* quantités de la fiche Lavage essentiel, dictées une fois par la direction : la fiche est complète, produits compris */
  const PRODS = [
    [3, 'Lavage deux seaux', 'Shampoing pH neutre', '40 ml'],
    [4, 'Rinçage', 'Eau osmosée', '20 L'],
    [5, 'Séchage', 'Microfibres', '6'],
    [6, 'Aspiration', '', ''],
    [7, 'Plastiques intérieurs', 'Nettoyant plastiques', '30 ml'],
    [8, 'Vitres', 'Nettoyant vitres', '40 ml'],
    [9, 'Joints et seuils', '', ''],
    [10, 'Pneus', 'Rénovateur pneus', '20 ml'],
    [11, 'Finition carrosserie', 'Cire rapide', '25 ml'],
    [12, 'Contrôle final', '', ''],
  ];
  /* exemple de dictée pour une fiche encore vide, celle du Lavage intégral : [phrase dite, étape, produit, quantité] */
  const DICT = [
    ['Décontamination, décontaminant ferreux, deux\u00A0cent\u00A0cinquante millilitres.', 'décontamination', 'décontaminant ferreux', '250 ml'],
    ['Lavage deux seaux, shampoing pH neutre, cinquante millilitres.', 'lavage deux seaux', 'shampoing pH neutre', '50 ml'],
    ['Cuirs, nettoyant cuir, trente millilitres.', 'cuirs', 'nettoyant cuir', '30 ml'],
    ['Protection, cire rapide, trente-cinq millilitres.', 'protection', 'cire rapide', '35 ml'],
  ];
  const s6 = { q: 120, ok: false, dict: false };
  let run6 = [];
  function stop6() { run6.forEach((x) => clearTimeout(x)); run6 = []; }
  const litres = (v) => MO.fmt(v, 2) + NB + 'L';
  function prow(p) {
    return '<li class="at-pr" data-s="' + p[0] + '"><span class="at-pr-s"><small>' + p[0] + '</small><span>' + t(p[1]) + '</span></span>' +
      (p[2] ? '<span class="at-pr-p">' + t(p[2]) + '</span>' : '<span class="at-pr-p is-none">Sans produit</span>') +
      '<span class="at-pr-q">' + t(p[3]) + '</span></li>';
  }
  /* à la borne (0 ou 400 ml), le bouton garde le focus et ignore l'appui (aria-disabled) ; une fois la saisie confirmée, il est désactivé */
  const bound6 = (atBound) => s6.ok ? ' disabled' : atBound ? ' aria-disabled="true"' : '';
  /* mode lecture : le point médian entre les deux parties d'un texte reçoit sa balise ; quand une ligne ne suffit plus, atelier.lecture-6.css le
     remplace par le passage à la ligne. Ailleurs le texte reste d'un seul tenant : découpé, il bougerait d'une fraction de pixel */
  const SEP6 = '<span class="at-sep">' + NB + '· </span>';
  function cut6(el) {
    if (!readVp()) return;
    el.querySelectorAll('.at-head .eyebrow,.at-head .at-tag,.is-wip .at-pl-h div>span,.at-dict-ex p:last-child>span').forEach((n) => {
      const tx = n.lastChild, s = document.createElement('span');
      if (!tx.data) return; // déjà fait
      s.innerHTML = esc(tx.data).replace(/\u00A0· (?=[^·]*$)/, SEP6);
      tx.replaceWith(s);
    });
  }
  function pnow6(el) {
    $('#at-pnow', el).innerHTML =
      '<div class="at-pl' + (s6.ok ? ' is-ok' : '') + '" id="at-pl1">' +
        '<div class="at-pl-h">' + picto('foam') + '<div><b>' + t('Étape 1 · Prélavage en 3 phases') + '</b><span>' + t('faite à ' + said(miniEnd(0)) + ' par Yanis T. · ' + MINI_REAL1 + ' min') + '</span></div>' +
          (s6.ok ? stChip('ter', 'Confirmé') : stChip('sur', 'À confirmer')) + '</div>' +
        '<div class="at-pl-line">' +
          '<div class="at-pl-name"><b>Mousse active pH neutre</b><span>' + t(s6.ok ? 'confirmé à ' + hm(s6.okAt).replace(/\u00A0/g, ' ') + (s6.q ? ', retiré du stock' : ', aucun produit utilisé') : 'quantité de la fiche : 120 ml') + '</span></div>' +
          '<div class="at-qty" role="group" aria-label="Quantité de mousse active">' +
            '<button type="button" data-q="-10" aria-label="Moins 10 millilitres"' + bound6(s6.q <= 0) + '>' + ico('minus') + '</button>' +
            '<output id="at-q" aria-live="polite">' + s6.q + NB + 'ml</output>' +
            '<button type="button" data-q="10" aria-label="Plus 10 millilitres"' + bound6(s6.q >= 400) + '>' + ico('plus') + '</button></div>' +
          '<button type="button" class="btn ' + (s6.ok ? 'at-btn--ghost' : 'btn--primary') + ' at-btn" id="at-conf"' + (s6.ok ? ' disabled' : '') + '>' + ico('check') + (s6.ok ? 'Confirmé' : 'Confirmer') + '</button>' +
        '</div></div>' +
      '<div class="at-pl is-wip">' +
        '<div class="at-pl-h">' + picto('wheel') + '<div><b>' + t('Étape 2 · Jantes et passages de roue') + '</b><span>' + t('en cours depuis ' + said(miniEnd(0)) + ' · nettoyant jantes, 80 ml sur la fiche') + '</span></div>' +
          '<span class="at-pl-wip">' + ico('clock') + t('à confirmer en fin d\'étape') + '</span></div></div>';
    cut6(el);
  }
  function plist6(el) {
    $('#at-plist', el).innerHTML = PRODS.map(prow).join('');
  }
  function stock6(el) {
    const after = STOCK0 - s6.q / 1000;
    $('#at-stock-a', el).textContent = litres(STOCK0);
    $('#at-stock-b', el).textContent = litres(after);
    $('#at-gauge', el).style.width = (after / 6 * 100).toFixed(1) + '%';
    const left = s6.q > 0 ? Math.floor((after - SEUIL) / (s6.q / 1000)) : null;
    $('#at-stock-left', el).textContent = left === null ? '' : fr('environ ' + left + ' lavages avant la commande');
    const box = $('#at-stock', el);
    box.classList.toggle('is-ok', s6.ok);
    $('#at-stock-st', el).textContent = s6.ok ? fr('mis à jour à ' + hm(s6.okAt).replace(/\u00A0/g, ' ')) : 'après confirmation';
    /* l'envoi vers son application de stock reste un branchement à faire : la ligne ne change pas à la confirmation */
  }
  /* mode lecture : le journal n'a plus de hauteur imposée, il grandit sous le bouton. La page suit la ligne qui s'ajoute tant que l'endroit
     où elle arrive est dans la vue : qui a défilé ailleurs pendant la dictée n'est pas ramené. Sans effet hors du mode lecture */
  function follow6(li, btn) {
    const vp = readVp();
    if (!vp) return;
    const v = vp.getBoundingClientRect(), from = (li.previousElementSibling || btn).getBoundingClientRect();
    const d = li.getBoundingClientRect().bottom - v.bottom + 52;
    if (d > 0 && from.bottom > v.top && from.top < v.bottom) vp.scrollBy({ top: d, behavior: reduced() ? 'auto' : 'smooth' });
  }
  function dict6(el) {
    const btn = $('#at-dict-go', el), log = $('#at-dict-log', el);
    if (s6.dict) return;
    s6.dict = true;
    stop6();
    /* aria-disabled plutôt que disabled : le focus reste sur le bouton pendant la dictée */
    btn.setAttribute('aria-disabled', 'true');
    btn.classList.add('is-rec');
    btn.lastElementChild.textContent = 'Dictée en cours…';
    $('#at-dict-ex', el).hidden = true;
    /* mode lecture : une seconde dictée garde la place de la première (--tenu, que lit atelier.lecture-6.css), la page ne se replie pas sous le doigt */
    if (readVp() && log.children.length) log.style.setProperty('--tenu', log.offsetHeight + 'px'); else log.removeAttribute('style');
    log.innerHTML = '';
    const step = reduced() ? 0 : 900;
    DICT.forEach((d, k) => run6.push(MO.later(() => {
      if (!here(6)) return;
      const li = document.createElement('li');
      /* mode lecture : une ligne se coupe après une virgule ou un point médian, jamais au milieu d'un nom ou d'un nombre (« trente- / cinq ») */
      const p = readVp() ? d.map((x) => x.replace(/([^,]) /g, '$1' + NB).replace(/-/g, '-\u2060')) : d;
      li.innerHTML = t('« ' + p[0] + ' »') + '<small>' + t('Lavage intégral · ' + p[1]) + (readVp() ? SEP6 : NB + '· ') + t(p[2] + ' · ' + p[3]) + '</small>';
      log.appendChild(li);
      /* les deux dernières phrases, avec ce qu'elles remplissent ; en mode lecture le journal n'a plus de hauteur imposée
         (atelier.lecture-6.css) : les quatre phrases dictées restent, la dernière ligne peut bien dire « 4 quantités » */
      while (log.children.length > (readVp() ? DICT.length : 2)) log.firstElementChild.remove();
      /* une phrase longue peut prendre une ligne de plus au zoom d'un téléphone : plutôt qu'une phrase rognée, la plus ancienne s'efface
         (hauteurs de mise en page, sans l'animation d'entrée, qui décale la ligne un instant) */
      while (log.children.length > 1 && li.offsetTop + li.offsetHeight - log.firstElementChild.offsetTop > log.clientHeight) log.firstElementChild.remove();
      follow6(li, btn);
    }, 300 + k * step)));
    run6.push(MO.later(() => {
      if (!here(6)) return;
      btn.classList.remove('is-rec');
      btn.removeAttribute('aria-disabled');
      btn.lastElementChild.textContent = 'Dicter à nouveau';
      s6.dict = false;
      const li = document.createElement('li');
      li.className = 'is-sum';
      li.textContent = fr('Fiche Lavage intégral : ' + DICT.length + ' quantités dictées, à relire avec vous.');
      log.appendChild(li);
      log.removeAttribute('style');
      follow6(li, btn);
      /* mode lecture : la dernière ligne du journal dit déjà tout, là même où le message se poserait */
      if (!readVp()) MO.toast(t('Quantités dictées pour la fiche Lavage intégral : exemple à relire avec vous.'), 3600);
    }, 300 + DICT.length * step + 200));
  }
  safe('produits', () => {
    const el = scr(6);
    el.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]');
      if (q && !s6.ok) {
        if (q.getAttribute('aria-disabled') === 'true') return;
        s6.q = Math.max(0, Math.min(400, s6.q + +q.dataset.q));
        pnow6(el); stock6(el);
        /* le bouton redessiné garde le focus, borne comprise */
        const again = $('[data-q="' + q.dataset.q + '"]', el);
        if (again) again.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('#at-conf') && !s6.ok) {
        s6.ok = true; s6.okAt = now();
        pnow6(el); stock6(el);
        const c = $('#at-conf', el);
        if (c) { c.tabIndex = -1; }
        /* mode lecture : la dictée est au bas de la page, loin du geste ; le focus reste sur la carte, où se lisent la confirmation et le stock */
        const d = $(readVp() ? '#at-pl1' : '#at-dict-go', el);
        const msg = 'Mousse active pH neutre : ' + s6.q + ' ml confirmés. Stock à ' + litres(STOCK0 - s6.q / 1000).replace(/\u00A0/g, ' ') + '.';
        /* la carte passe au vert et le stock est à côté : un message se poserait dessus pour le redire. Sa phrase nomme la carte, un lecteur d'écran la dit */
        if (d && readVp()) { d.tabIndex = -1; d.setAttribute('role', 'group'); d.setAttribute('aria-label', fr(msg)); }
        /* lecteur compact, au clavier : le bouton qui prend le focus remonte au-dessus du bas fondu ; à la souris, la vue ne bouge pas */
        if (d) { d.focus({ preventScroll: true }); if (d.matches(':focus-visible')) reveal(d, 8); }
        if (!readVp()) MO.toast(t(msg), 3600);
        return;
      }
      if (e.target.closest('#at-dict-go')) dict6(el);
    });
    MO.onEnter(P, 6, () => {
      stop6();
      s6.q = 120; s6.ok = false; s6.dict = false; s6.okAt = 0;
      pnow6(el); plist6(el); stock6(el);
      const btn = $('#at-dict-go', el);
      btn.removeAttribute('aria-disabled'); btn.classList.remove('is-rec');
      btn.lastElementChild.textContent = 'Dicter un exemple';
      $('#at-dict-log', el).innerHTML = '';
      $('#at-dict-ex', el).hidden = false;
    });
    MO.onLeave(P, 6, stop6);
    window.addEventListener('resize', () => requestAnimationFrame(() => { if (here(6)) cut6(el); }));
  });

  /* =====================================================================
     7 · La photo d'étape part au client
     ===================================================================== */
  const SENT_AT = toMin('9:41');
  const SENT_H = hm(SENT_AT).replace(/\u00A0/g, ' ');
  /* La photo d'étape : la 911 masquée, prête pour la cabine (elle n'y entre qu'à 14 h, une fois la teinte vue par la cliente).
     La maquette n'a pas ce cliché : après la prise, le cadre reste un emplacement de photo, qui dit ce que la photo montre,
     qui l'a prise et quand. Aucun dessin ne joue la photo, aucune teinte n'est montrée. */
  function taken7() {
    return '<div class="at-photo-empty at-photo-done" role="img" aria-label="' + esc('Emplacement de la photo d\'étape, prise à ' + SENT_H + ' par Sofiane A. : la 911 masquée, prête pour la cabine') + '">' +
      stChip('ter', 'Photo prise à ' + SENT_H) +
      '<span class="at-photo-ic">' + ico('camera') + '</span>' +
      '<p>' + t('La 911 masquée, prête pour la cabine') + '</p>' +
      '<small>' + t('Sofiane A. · lundi 21 déc., ' + SENT_H) + '</small>' +
      '<small class="at-photo-meta">' + t('Emplacement de photo : le cliché pris à l\'atelier s\'affichera ici.') + '</small>' +
      '</div>';
  }
  const s7 = { shot: false, sent: false };
  function reset7(el) {
    s7.shot = false; s7.sent = false;
    const ph = $('#at-photo', el);
    ph.classList.remove('is-on');
    $$('.at-photo-done', ph).forEach((n) => n.remove());
    $('#at-photo-empty', el).hidden = false;
    const th = $('#at-msg-th', el);
    th.classList.remove('is-on');
    th.innerHTML = '';
    const send = $('#at-send', el);
    send.disabled = true; send.classList.remove('is-sent');
    send.innerHTML = ico('send') + '<span>Envoyer</span>';
    $('#at-see', el).hidden = true;
    $('#at-sub-val', el).textContent = fr('La plaquette se juge à la lumière, sur place');
  }
  safe('photo', () => {
    const el = scr(7);
    let sent7 = null; // l'appui sur « Envoyer »
    $('#at-shoot', el).addEventListener('click', () => {
      if (s7.shot) return;
      s7.shot = true;
      const ph = $('#at-photo', el);
      ph.classList.add('is-on');
      $('#at-photo-empty', el).hidden = true;
      ph.insertAdjacentHTML('beforeend', taken7());
      /* la vignette du message : le même emplacement, en petit */
      const th = $('#at-msg-th', el);
      th.classList.add('is-on');
      th.innerHTML = ico('camera');
      const send = $('#at-send', el);
      send.disabled = false;
      send.focus({ preventScroll: true });
      /* lecteur compact, au clavier : le bouton qui prend le focus remonte au-dessus du bas fondu.
         À la souris ou au doigt, la vue ne bouge pas : l'emplacement de la photo reste entier, avec son heure de prise.
         En mode lecture non plus : « Envoyer » prend la place exacte de « Photo d'étape » (atelier.lecture-7.css) */
      if (!readVp() && send.matches(':focus-visible')) reveal(send, 8);
    });
    $('#at-send', el).addEventListener('click', (e) => {
      if (!s7.shot || s7.sent) return;
      s7.sent = true; sent7 = tap(e);
      const send = $('#at-send', el);
      send.classList.add('is-sent');
      send.disabled = true;
      send.innerHTML = ico('check-circle') + '<span>' + t('Envoyé à ' + SENT_H) + '</span>';
      /* les trois créneaux de l'invitation : aucun ne décale la cabine, réservée à 14 h */
      $('#at-sub-val', el).textContent = fr('Invitée pour 12 h 30, 13 h 00 ou 13 h 30');
      const see = $('#at-see', el);
      see.hidden = false;
      see.focus({ preventScroll: true });
      /* mode lecture : tout se lit sur place (le cachet « Envoyé » à côté du nom, l'invitation dans l'étape, ce bouton à la place d'« Envoyer ») :
         un message en bas de la zone le répéterait, posé sur l'étape qui vient de changer */
      if (!readVp()) MO.toast(t('Envoyé à Camille Laurent à ' + SENT_H + ' : la photo d\'étape et l\'invitation à venir voir la teinte.'), 3600);
    });
    /* « Voir ce que reçoit la cliente » apparaît sous le doigt qui vient d'envoyer : un second appui rapide (double toucher, double clic) ne l'ouvre pas */
    $('#at-see', el).addEventListener('click', (e) => { if (!twice(e, sent7)) MO.go('client-1'); });
    MO.onEnter(P, 7, () => reset7(el));
  });
  /* mode lecture : un seul bouton, collé au bas de la zone, change de rôle sous le doigt (atelier.lecture-7.css) */
  safe('photo, mode lecture', () => {
    const el = scr(7), frame = $('#at-photo', el);
    let shotAt = -Infinity;
    /* ce que le bouton change est sur la carte : si la page a défilé plus bas, elle y remonte */
    const card = () => {
      const vp = readVp(), ph = $('.at-photo-done', el);
      if (vp && ph && ph.getBoundingClientRect().top < vp.getBoundingClientRect().top) vp.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    };
    el.addEventListener('click', (e) => {
      if (!readVp()) return;
      const b = e.target.closest('#at-shoot,#at-send');
      if (!b) {
        /* le cadre vide, avec son appareil photo, appelle le doigt : le toucher prend la photo, comme le bouton */
        if (!s7.shot && frame.contains(e.target)) $('#at-shoot', el).click();
        return;
      }
      if (b.id === 'at-shoot') {
        shotAt = e.timeStamp;
        /* l'éclair : à la prise seulement, pas quand une tablette tourne et retrouve le mode lecture */
        if (!s7.shot) { frame.classList.add('is-flash'); setTimeout(() => frame.classList.remove('is-flash'), 600); }
      } else if (e.detail > 1 || (e.detail && e.pointerType !== 'mouse' && e.timeStamp - shotAt < 500)) {
        /* « Envoyer » vient de prendre la place de « Photo d'étape » : le second appui d'un double clic (detail vaut 2) ou d'un double toucher
           n'envoie rien. Au clavier, detail vaut 0 */
        e.stopPropagation();
        return;
      }
      requestAnimationFrame(card); // après les écouteurs des deux boutons
    }, true);
  });

  /* ---------- toutes les barres, puis l'heure de chaque écran (cet appel passe avant ceux des écrans : ils lisent now()) ---------- */
  safe('barres', () => { $$('.screen[data-product="atelier"] [data-at-bar]').forEach(bar); });
  MO.onEnter(P, '*', (el) => {
    const b = $('[data-at-bar]', el);
    if (b && b.dataset.atBar !== 'lavage') setWho(el, (BARS[b.dataset.atBar] || {}).who || null);
    $$('[data-at-who]', el).forEach((h) => h.classList.remove('is-new'));
    plates(el);
    setTime(el, toMin(el.dataset.atTime));
  });
  /* après le calcul du lecteur (d'où l'image suivante) : la fenêtre a pu faire entrer la tablette en mode lecture, ou l'en sortir */
  window.addEventListener('resize', () => requestAnimationFrame(() => { const c = MO.current; if (c.view === 'player' && c.product === P) plates(scr(c.step)); }));
  /* le message de confirmation d'un écran ne déborde pas sur l'écran suivant de la tablette */
  MO.onLeave(P, '*', () => { $$('.device[data-product="atelier"] .toast').forEach((n) => n.remove()); });
})();
