/* Devis Express · interactions des 7 écrans (src/screens/devis.html).
   Chaque écran est complet sans ce script : il rejoue les séquences à l'entrée
   (toutes terminées en moins de 3 s) et relie le créneau de dépôt, les options et
   la date de restitution annoncée entre les écrans 6 et 7 (MO.state.devis).
   Le Cockpit lit aussi MO.state.devis pour le tiroir du dossier web : zones et
   types (libellés de l'écran 3, dans son ordre) ; arrivee (« Jeudi 17 déc.,
   9 h 00, dépôt à l'atelier ») et livraison (« Mardi 22 déc., 17 h 30 »,
   l'heure à partir de laquelle la voiture est rendue), en espaces ordinaires,
   la typographie étant posée à l'affichage ; reference (créneau de référence
   choisi) ; mode, toujours 'depot' ;
   opts (assureur, courtoisie), aucune cochée d'avance ;
   contact (civilite, prenom, nom, mobile, email), tel que saisi à l'écran 6.
   Ces champs sont à jour dès le chargement, puis à chaque choix. */
(function () {
  'use strict';
  const MO = window.MO;
  if (!MO) return;
  const $ = MO.$, $$ = MO.$$;
  const NB = ' ';
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pad = (n) => String(n).padStart(2, '0');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const icon = (name, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '"><use href="#i-' + name + '"/></svg>';
  const screen = (n) => $('.screen[data-product="devis"][data-step="' + n + '"]');
  const press = (el, on, attr) => { el.classList.toggle('on', on); el.setAttribute(attr || 'aria-pressed', String(on)); };
  // bouton radio : un seul arrêt de tabulation par groupe, sur le choix en cours ; les flèches font le reste (core.js)
  const radio = (el, on) => { press(el, on, 'aria-checked'); el.tabIndex = on ? 0 : -1; };

  /* Suite de minuteries d'une séquence, annulable d'un bloc (rejouer, quitter, clic pendant la séquence) */
  function sequence() {
    let ids = [];
    return {
      at(fn, ms) { ids.push(MO.later(fn, ms)); },
      stop() { ids.forEach((t) => clearTimeout(t)); ids = []; },
    };
  }

  /* Créneau de référence : celui que gardent l'Atelier et l'Espace Client ; le Cockpit, lui, suit le créneau choisi.
     Un seul mode : la cliente dépose sa voiture à l'atelier (pas de jockey pour l'instant). */
  const REF = { mode: 'depot', day: '2026-12-17', slot: 0 };
  /* Coordonnées de la démonstration : celles de la cliente du fil rouge. Le numéro est pris dans la tranche 06 39 98
     que l'Arcep réserve aux œuvres audiovisuelles, l'adresse dans un domaine réservé aux exemples : ni l'un ni l'autre n'existe. */
  const WHO = { civilite: 'Madame', prenom: 'Camille', nom: 'Laurent', mobile: '06 39 98 00 38', email: 'camille.laurent@example.com' };
  /* Zones et dégâts du scénario, ceux que l'écran 3 présélectionne et que l'estimation décrit (écran 5) : si la personne en montre
     d'autres, les photos de l'écran 4 la suivent, et une note dit ce qui reste au scénario */
  const CASE = { zones: ['Aile arrière droite', 'Pare-chocs arrière'], types: ['Rayure', 'Choc ou bosse'] };
  const strayed = () => ['zones', 'types'].some((k) => !!S[k] && S[k].join() !== CASE[k].join());
  /* Choix partagés entre l'écran 6 (créneau, coordonnées) et l'écran 7 (récapitulatif) */
  const S = MO.state.devis = MO.state.devis || {
    mode: REF.mode, day: REF.day, slot: REF.slot, opts: { assureur: false, courtoisie: false }, // options proposées, aucune cochée d'avance
  };
  S.mode = 'depot';
  S.contact = S.contact || Object.assign({}, WHO);
  /* De l'accueil à l'écran 1, la démonstration repart de zéro : chaque écran inscrit ici ce qu'il remet en place
     (zones, créneau, options, coordonnées). D'un autre produit ou par « retour », rien ne bouge : le Cockpit et
     l'écran 7 gardent les choix faits. core.js pose data-view sur #app avant d'appeler les crochets d'entrée ;
     l'observateur n'est servi qu'après eux : pendant le crochet de l'écran 1, fromHome dit encore d'où l'on vient. */
  const resets = [];
  const app = $('#app');
  let fromHome = true; // au chargement, la maquette s'ouvre sur l'accueil
  if (app && window.MutationObserver) {
    new MutationObserver(() => { fromHome = app.dataset.view === 'home'; }).observe(app, { attributes: true, attributeFilter: ['data-view'] });
  }
  const digits = (v) => v.replace(/\D/g, '').length;
  /* amène un élément au-dessus du fondu bas de son écran : seul le corps défile, le bouton principal ne bouge pas.
     Dans le lecteur le téléphone est réduit : les mesures sont à l'échelle k, le défilement ne l'est pas */
  const above = (el, gap) => {
    const body = el.closest('.m-body');
    if (!body) return;
    const r = body.getBoundingClientRect(), k = r.height / body.offsetHeight || 1;
    const over = (el.getBoundingClientRect().bottom - r.bottom) / k + (gap || 30);
    if (over > 0) body.scrollBy({ top: over, behavior: reduced() ? 'auto' : 'smooth' });
  };
  /* champ à compléter : le message s'affiche sous les champs, le champ est désigné et reçoit le focus */
  const refuse = (err, field, msg) => {
    field.setAttribute('aria-invalid', 'true');
    err.innerHTML = icon('alert', 'i--s') + '<span>' + msg + '</span>';
    err.hidden = false;
    field.focus();
    above(err);
  };
  const accept = (err, fields) => { fields.forEach((f) => f.removeAttribute('aria-invalid')); err.hidden = true; };
  /* la touche Entrée du clavier du téléphone fait ce qu'elle annonce (enterkeyhint dans devis.html) : « suivant » mène au champ
     suivant, le dernier champ envoie la demande (écran 1) ou referme le clavier (écran 6) */
  const enter = (fields, last) => fields.forEach((f, i) => f.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (fields[i + 1]) fields[i + 1].focus(); else last(f);
  }));

  /* ---------- 1 · le site : prix en ligne, rendez-vous PPF, estimation sur photos ---------- */
  const s1 = screen(1);
  if (s1) {
    const ppf = $('#dv-ppf', s1), box = $('#dv-ppf-box', s1), ask = $('#dv-ppf-ask', s1), ok = $('#dv-ppf-ok', s1);
    const slots = $$('.dv-ppf-slot', s1);
    const nom = $('#dv-ppf-nom', s1), tel = $('#dv-ppf-tel', s1), err = $('#dv-ppf-err', s1), go = $('#dv-ppf-go', s1);
    const pick = (b) => slots.forEach((x) => radio(x, x === b));
    // l'encart ouvert remonte au-dessus du fondu bas de la page, bouton « Demander » compris
    const reveal = () => {
      const body = $('.m-body', s1), cta = $('.m-cta', s1);
      const bottom = Math.min(body.getBoundingClientRect().bottom, cta ? cta.getBoundingClientRect().top : Infinity);
      const over = box.getBoundingClientRect().bottom + 30 - bottom;
      if (over > 0) body.scrollBy({ top: over, behavior: reduced() ? 'auto' : 'smooth' });
    };
    const open = (on) => {
      ppf.setAttribute('aria-expanded', String(on));
      box.hidden = !on;
      if (on) MO.later(reveal, 40);
    };
    /* demande partie : le créneau et les champs restent où ils sont, inertes, et la confirmation prend la place du bouton.
       Rien ne remonte sous le doigt : un appui de plus au même endroit tombe sur un texte */
    const sent = (on) => { ask.toggleAttribute('inert', on); go.hidden = on; ok.hidden = !on; };
    const reset = () => { open(false); sent(false); pick(slots[0]); accept(err, [nom, tel]); };
    $('#dv-call', s1).addEventListener('click', () => MO.toast(
      icon('phone', 'i--s') + '<span class="dv-toast">01' + NB + '46' + NB + '98' + NB + '00' + NB + '00<br>Du lundi au samedi, de 9' + NB + 'h à 19' + NB + 'h</span>', 3400));
    $('#dv-menu-btn', s1).addEventListener('click', () => MO.toast('<span class="dv-toast">Menu' + NB + ': les 7 prestations Modena</span>'));
    // prix en ligne : la réservation que l'atelier utilise déjà prend le relais
    $('#dv-book', s1).addEventListener('click', () => MO.toast(
      icon('calendar', 'i--s') + '<span class="dv-toast">Réservation en ligne' + NB + ': formule, gabarit de votre voiture et créneau.</span>', 3000));
    // PPF : l'encart s'ouvre sous la carte, la demande part sans quitter la page
    ppf.addEventListener('click', () => open(box.hidden));
    $('#dv-ppf-slots', s1).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-ppf-slot');
      if (b) pick(b);
    });
    /* la demande ne part pas sans un nom et un mobile : c'est par SMS que l'atelier confirme */
    const no = (field, msg) => { refuse(err, field, msg); MO.later(reveal, 40); }; // l'encart a grandi d'un message : le bouton reste au-dessus du fondu
    const send = () => {
      accept(err, [nom, tel]);
      if (!nom.value.trim()) return no(nom, 'Indiquez votre nom, pour que l\'atelier sache qui attendre.');
      if (digits(tel.value) < 10) return no(tel, 'Indiquez un numéro de mobile complet' + NB + ': l\'atelier vous confirme le rendez-vous par SMS.');
      MO.hush(); // sur l'ordinateur l'encart se réduit à la confirmation et la carte « Estimation sur photos » remonte sous le pointeur
      const b = slots.find((x) => x.classList.contains('on')) || slots[0];
      $('#dv-ppf-when', s1).textContent = b.dataset.when;
      $('#dv-ppf-num', s1).textContent = tel.value.trim().replace(/ /g, NB);
      sent(true);
      ok.focus({ preventScroll: true });
      above(ok, 22); // un peu plus haute que le bouton : on ne défile que si le fondu la touche
    };
    go.addEventListener('click', send);
    [nom, tel].forEach((f) => f.addEventListener('input', () => accept(err, [f])));
    enter([nom, tel], send);
    MO.onEnter('devis', 1, reset);
    resets.push(() => { nom.value = nom.defaultValue; tel.value = tel.defaultValue; });
  }

  /* ---------- 2 · plaque → véhicule reconnu : modèle, génération, date de première mise en circulation ; le code teinte n'est que proposé ---------- */
  const s2 = screen(2);
  if (s2) {
    const box = $('.dv-s2', s2), txt = $('#dv-plate-txt', s2), st = $('#dv-plate-state', s2);
    const PLATE = 'GH-482-KD';
    const run = sequence();
    const state = (k) => {
      st.classList.toggle('is-ok', k === 'ok');
      st.innerHTML = k === 'ok' ? icon('check-circle', 'i--s') + '<span>Véhicule reconnu</span>'
        : k === 'search' ? '<span class="dv-spin"></span><span>Recherche du véhicule…</span>'
        : '<span>Format AA-123-AA</span>';
    };
    const finish = () => { run.stop(); box.removeAttribute('data-s'); txt.textContent = PLATE; state('ok'); };
    const play = () => {
      run.stop();
      if (reduced()) return finish();
      box.dataset.s = '0';
      txt.textContent = '';
      state('type');
      PLATE.split('').forEach((c, i) => run.at(() => { txt.textContent = PLATE.slice(0, i + 1); }, 240 + i * 68));
      const typed = 240 + PLATE.length * 68;
      run.at(() => { box.dataset.s = '1'; state('search'); }, typed);
      run.at(() => { box.dataset.s = '2'; state('ok'); }, typed + 440);
      run.at(() => { box.dataset.s = '3'; }, typed + 1040);
      run.at(() => { box.removeAttribute('data-s'); }, typed + 1900);
    };
    MO.onEnter('devis', 2, play);
    MO.onLeave('devis', 2, finish);
    $('#dv-replate', s2).addEventListener('click', play);
  }

  /* ---------- 3 · zones de dégâts ---------- */
  const s3 = screen(3);
  if (s3) {
    const zones = $$('.dv-z', s3), types = $$('#dv-types .dv-pick', s3), list = $('#dv-zlist', s3), next = $('#dv-znext', s3);
    const picked = (a) => a.filter((x) => x.classList.contains('on'));
    const typed = () => { S.types = picked(types).map((b) => b.textContent.trim()); };
    const sync = () => {
      const on = picked(zones);
      const n = on.length;
      S.zones = on.map((z) => z.dataset.zone);
      $('#dv-zn', s3).textContent = n;
      $('#dv-zlabel', s3).textContent = n > 1 ? 'zones sélectionnées' : 'zone sélectionnée';
      list.innerHTML = n ? on.map((z) => {
        const name = z.dataset.zone;
        return '<li><span>' + name + '</span><button type="button" data-rm="' + name + '" aria-label="Retirer ' + name + '">' + icon('x', 'i--s') + '</button></li>';
      }).join('') : '<li class="dv-zempty">Touchez le schéma pour indiquer la zone.</li>';
      next.disabled = !n;
      $('#dv-znext-l', s3).textContent = n ? 'Continuer avec ' + n + ' zone' + (n > 1 ? 's' : '') : 'Sélectionnez une zone';
    };
    const toggle = (z) => { press(z, !z.classList.contains('on')); sync(); };
    zones.forEach((z) => {
      z.addEventListener('click', () => toggle(z));
      z.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(z); }
      });
    });
    /* zones élargies au toucher, autour de la silhouette */
    $('.dv-top', s3).addEventListener('click', (e) => {
      const h = e.target.closest('.dv-zhit');
      const z = h && zones.find((x) => x.dataset.zone === h.dataset.for);
      if (z) toggle(z);
    });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rm]');
      const z = b && zones.find((x) => x.dataset.zone === b.dataset.rm);
      if (!z) return;
      const k = $$('[data-rm]', list).indexOf(b);
      toggle(z);
      /* la ligne retirée disparaît : au clavier, le focus passe au « Retirer » suivant, sinon au précédent, sinon à la zone du schéma,
         qui défile au besoin jusqu'à la partie visible (téléphone en paysage, liste sous le schéma) */
      if (e.detail === 0) { const rm = $$('[data-rm]', list), to = rm[k] || rm[k - 1]; if (to) to.focus({ preventScroll: true }); else z.focus(); }
    });
    $('#dv-types', s3).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-pick');
      if (b) { press(b, !b.classList.contains('on')); typed(); }
    });
    // zones et types déclarés, repris par l'écran 4 et par le Cockpit : la présélection avant tout clic
    S.zones = picked(zones).map((z) => z.dataset.zone);
    typed();
    // remise à zéro : les deux zones et les deux types du scénario, tels que la page les présélectionne
    const zones0 = picked(zones), types0 = picked(types);
    resets.push(() => {
      zones.forEach((z) => press(z, zones0.indexOf(z) > -1));
      types.forEach((b) => press(b, types0.indexOf(b) > -1));
      sync();
      typed();
    });
  }

  /* ---------- 4 · photos guidées ---------- */
  const s4 = screen(4);
  if (s4) {
    const cam = $('#dv-cam', s4), thumbs = $$('.dv-thumb', s4);
    const info = $('#dv-phstate', s4), next = $('#dv-phnext', s4), lead = $('.m-lead', s4), LEAD = lead.textContent;
    /* Ni flux d'appareil ni photo fabriquée : le viseur et les vignettes sont des emplacements vides, la légende du viseur dit ce que
       la photo montrera. Toujours quatre photos, et elles suivent l'écran 3 : la voiture entière, vue du côté touché ; la première
       zone, de près ; le dégât, en gros plan ; l'autre zone, de près. Une seule zone : la même, de biais, pour que la lumière y montre
       la déformation. Trois zones : la dernière photo réunit les deux autres, si elles se voient ensemble. Ce qui n'y tient pas,
       l'atelier le verra sur la voiture, et la phrase du haut le dit.
       Une zone : son article, et les coins de la voiture d'où on la voit (1 avant gauche, 2 avant droit, 4 arrière gauche, 8 arrière
       droit) ; deux zones qui partagent un coin tiennent dans la même photo. */
    const ZONE = {
      'Pare-chocs avant': ['le ', 3], 'Capot avant': ['le ', 3], 'Aile avant gauche': ["l'", 1], 'Aile avant droite': ["l'", 2],
      'Porte gauche': ['la ', 5], 'Porte droite': ['la ', 10], 'Toit': ['le ', 15], 'Aile arrière gauche': ["l'", 4],
      'Aile arrière droite': ["l'", 8], 'Capot moteur': ['le ', 12], 'Pare-chocs arrière': ['le ', 12],
    };
    const the = (z) => ZONE[z][0] + low(z);
    const VIEW = { droit: 'côté droit', gauche: 'côté gauche', avant: "vue de l'avant", arriere: "vue de l'arrière", profil: 'de profil' };
    /* une photo : le nom sous la vignette, l'étiquette et la légende du viseur */
    const TYPE = {
      'Rayure': ['Rayure', 'Détail de la rayure', 'La rayure, en gros plan'],
      'Choc ou bosse': ['Choc ou bosse', 'Détail du choc', 'Le choc ou la bosse, en gros plan'],
      'Impact de gravillon': ['Impact', "Détail de l'impact", "L'impact de gravillon, en gros plan"],
      'Vernis écaillé': ['Vernis écaillé', 'Détail du vernis', 'Le vernis écaillé, en gros plan'],
    };
    const run = sequence();
    let cur = 1, playing = false, shots = [];

    /* aucune zone (le bouton de l'écran 3 l'interdit, la barre du lecteur non) : celles du scénario, comme dans le Cockpit */
    const brief = () => {
      const same = !strayed(), Z = S.zones && S.zones.length ? S.zones : CASE.zones, T = S.types || CASE.types;
      const has = (re) => Z.some((z) => re.test(z)), g = has(/gauche/), d = has(/droite/), av = has(/avant/), ar = has(/arrière|moteur/), p = has(/Porte/);
      const view = d && !g ? 'droit' : g && !d ? 'gauche' : av && !ar && !p ? 'avant' : ar && !av && !p ? 'arriere' : 'profil';
      const near = [], left = [];
      let seen = 15;
      Z.slice(1).forEach((z) => { const k = seen & ZONE[z][1]; if (k && near.length < 2) { near.push(z); seen = k; } else left.push(z); });
      const close = (z) => [z, z, cap(the(z)) + ', de près'];
      const both = near.length > 1 && near[0].split(' ')[0] + ' et ' + low(near[1].split(' ')[0]);
      shots = [
        ['Ensemble', "Vue d'ensemble", 'La voiture entière, ' + VIEW[view]],
        close(Z[0]),
        // plusieurs types : celui que la personne a ajouté passe avant ceux que la page présélectionne
        TYPE[T.find((t) => CASE.types.indexOf(t) < 0) || T[0]] || ['Détail', 'Détail du dégât', 'Le dégât, en gros plan'],
        both ? [both, both, cap(the(near[0])) + '\net ' + the(near[1])]
          : near.length ? close(near[0])
          : ['De biais', 'Vue de biais', cap(the(Z[0])) + ',\nde biais, à la lumière'],
      ];
      if (same) { shots[1][0] = shots[1][1] = 'Zone du choc'; shots[3][0] = 'Pare-chocs'; } // le scénario garde ses mots
      thumbs.forEach((t, k) => {
        $('.dv-thumb-l', t).textContent = shots[k][0];
        t.setAttribute('aria-label', 'Photo ' + (k + 1) + NB + ': ' + low(shots[k][1]));
      });
      cam.dataset.vue = view;
      lead.textContent = left.length ? "Suivez le gabarit. L'atelier verra " + (left.length > 1 ? 'les ' + left.length + ' autres zones' : the(left[0])) + '.' : LEAD;
    };

    const sync = () => {
      const n = thumbs.filter((t) => t.classList.contains('done')).length;
      const ok = n === thumbs.length;
      info.classList.toggle('is-ok', ok);
      info.innerHTML = ok ? icon('check-circle', 'i--s') + '<span>4 photos sur 4 · netteté validée</span>'
        : icon('camera', 'i--s') + '<span>' + n + ' photo' + (n > 1 ? 's' : '') + ' sur 4</span>';
      next.disabled = !ok;
      cam.classList.toggle('is-done', thumbs[cur].classList.contains('done'));
    };
    const select = (k) => {
      cur = k;
      cam.dataset.k = k;
      thumbs.forEach((t, i) => t.classList.toggle('sel', i === k));
      $('#dv-cam-n', s4).textContent = (k + 1) + '/4';
      $('#dv-cam-l', s4).textContent = shots[k][1];
      $('#dv-cam-what', s4).textContent = shots[k][2];
      cam.classList.toggle('is-two', shots[k][2].indexOf('\n') > 0); // légende sur deux lignes
      sync();
    };
    const shoot = (k) => {
      thumbs[k].classList.add('done');
      cam.classList.remove('flash');
      void cam.offsetWidth;
      cam.classList.add('flash');
      sync();
    };
    const finish = () => {
      run.stop();
      playing = false;
      thumbs.forEach((t) => t.classList.add('done'));
      cam.classList.remove('flash');
      select(1);
    };
    const play = () => {
      run.stop();
      if (reduced()) return finish();
      playing = true;
      thumbs.forEach((t) => t.classList.remove('done'));
      select(0);
      thumbs.forEach((t, k) => {
        if (k) run.at(() => select(k), 120 + k * 560);
        run.at(() => shoot(k), 420 + k * 560);
      });
      run.at(() => { playing = false; select(1); }, 2650);
    };

    thumbs.forEach((t, k) => t.addEventListener('click', () => { if (playing) finish(); select(k); }));
    $('#dv-redo', s4).addEventListener('click', (e) => {
      if (playing) finish();
      thumbs[cur].classList.remove('done');
      sync();
      /* « Reprendre » disparaît et le déclencheur revient : au clavier, le focus le suit ; sur un téléphone tenu couché,
         il revient sous le fondu : on le remonte, sans lui l'estimation ne part pas. Partout ailleurs il est déjà en vue */
      if (e.detail === 0) $('#dv-shoot', s4).focus({ preventScroll: true });
      above($('#dv-shoot', s4), 22);
    });
    $('#dv-shoot', s4).addEventListener('click', (e) => {
      if (playing) finish(); else shoot(cur);
      /* photo prise, le déclencheur disparaît : au clavier, le focus passe à « Reprendre » */
      if (e.detail === 0 && cam.classList.contains('is-done')) $('#dv-redo', s4).focus({ preventScroll: true });
    });
    MO.onEnter('devis', 4, () => { brief(); play(); });
    MO.onLeave('devis', 4, finish);
  }

  /* ---------- 5 · estimation : la fourchette sur photos, le résumé des zones à reprendre ---------- */
  const s5 = screen(5);
  if (s5) {
    const box = $('.dv-s5', s5), detail = $('#dv-detail', s5), zref = $('#dv-zref', s5);
    /* La fourchette est écrite dans la page à sa valeur finale et n'en bouge pas : un prix qui grimpe
       sous les yeux du client inquiète. L'analyse la voile un instant, puis la découvre telle quelle. */
    const done = () => box.removeAttribute('data-s');
    MO.onEnter('devis', 5, () => {
      detail.open = false;
      // zones ou types changés à l'écran 3 : l'estimation reste celle du scénario, et le dit
      zref.hidden = !strayed();
      done();
      if (reduced()) return;
      box.dataset.s = 'scan';
      MO.later(done, 1500);
    });
    MO.onLeave('devis', 5, done);
    // « Prenez rendez-vous à l'atelier » répond : le téléphone et les horaires, ceux du site public
    $('#dv-visit', s5).addEventListener('click', () => MO.toast(
      icon('phone', 'i--s') + '<span class="dv-toast">Par téléphone' + NB + ': 01' + NB + '46' + NB + '98' + NB + '00' + NB + '00<br>Du lundi au samedi, de 9' + NB + 'h à 19' + NB + 'h</span>', 3400));
    /* ouvert, le détail remonte en haut de l'écran, au plus loin que la page le permet : il se lit en entier là où il tient, et
       s'ouvre sur son titre là où il est plus haut que l'écran (téléphone couché) */
    detail.addEventListener('toggle', () => {
      if (!detail.open) return;
      const body = $('.m-body', s5);
      MO.later(() => {
        const r = body.getBoundingClientRect(), k = r.height / body.offsetHeight || 1;
        body.scrollBy({ top: (detail.getBoundingClientRect().top - r.top) / k - 8, behavior: reduced() ? 'auto' : 'smooth' });
      }, 40);
    });
  }

  /* ---------- 6 et 7 · créneau de dépôt, date de restitution, récapitulatif ---------- */
  const WD = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const WDL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MON = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const SLOTS = [[9, 0], [11, 0], [14, 0], [16, 30]];
  // Créneaux déjà pris (planning fictif) et jours fériés : l'atelier travaille du lundi au samedi
  const FULL = { '2026-12-17': [1], '2026-12-18': [0], '2026-12-19': [2, 3], '2026-12-21': [], '2026-12-22': [1, 2] };
  const OFF = { '2026-12-25': 1, '2027-01-01': 1 };
  const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const isOpen = (d) => d.getDay() !== 0 && !OFF[key(d)];
  const nextOpen = (d) => {
    const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    while (!isOpen(n)) n.setDate(n.getDate() + 1);
    return n;
  };
  const hm = (h, m) => h + NB + 'h' + NB + pad(m);
  const dayNum = (d) => (d.getDate() === 1 ? '1er' : String(d.getDate()));
  const dShort = (d) => WD[d.getDay()] + ' ' + dayNum(d);
  /* à l'affichage, le mois ne quitte pas son jour en fin de ligne (« Mercredi 23 / déc. ») */
  const dMed = (d) => dShort(d) + NB + MON[d.getMonth()];
  const dLong = (d) => cap(WDL[d.getDay()]) + ' ' + dayNum(d) + NB + MON[d.getMonth()];

  /* Date de restitution annoncée : le soir du cinquième jour ouvré à compter du dépôt (du lendemain si le
     dépôt a lieu l'après-midi), « à partir de 17 h 30 ». Elle est volontairement large : le client ne voit
     ni la durée d'atelier ni le planning jour par jour, qui restent à l'équipe et à la direction. */
  function plan() {
    const p = S.day.split('-').map(Number), t = SLOTS[S.slot];
    const inAt = new Date(p[0], p[1] - 1, p[2], t[0], t[1]);
    let d = new Date(p[0], p[1] - 1, p[2]);
    if (t[0] >= 12) d = nextOpen(d);
    for (let n = 1; n < 5; n++) d = nextOpen(d);
    return { inAt: inAt, outAt: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 17, 30) };
  }

  /* Libellés repris par le Cockpit (« Jeudi 17 déc., 9 h 00, dépôt à l'atelier », « Mardi 22 déc., 17 h 30 ») */
  const when = (d) => cap(WDL[d.getDay()]) + ' ' + dayNum(d) + ' ' + MON[d.getMonth()] + ', ' + d.getHours() + ' h ' + pad(d.getMinutes());
  function share(P) {
    S.mode = 'depot';
    S.arrivee = when(P.inAt) + ", dépôt à l'atelier";
    S.livraison = when(P.outAt);
    S.reference = S.day === REF.day && S.slot === REF.slot;
  }

  /* Heure de la scène : mardi 15 décembre 2026, à l'heure que porte l'écran (data-clock, « 8:10 » sur les écrans 6 et 7).
     Un délai affiché se compte de là, jamais de l'horloge réelle : sous une heure figée, il ne bouge pas. */
  const scene = (s) => { const t = s.dataset.clock.split(':'); return new Date(2026, 11, 15, +t[0], +t[1]); };
  /* Temps avant restitution, à l'heure près : la date annoncée est large, une précision à la minute n'aurait pas de sens */
  const left = (s, to) => {
    const h = Math.floor((to - scene(s)) / 3600000);
    return Math.floor(h / 24) + NB + 'j ' + (h % 24) + NB + 'h';
  };

  const s6 = screen(6);
  if (s6) {
    const days = $$('.dv-day', s6), slots = $$('.dv-slot', s6), cd = $('#dv-cd', s6);
    const out = $('#dv-eta-out', s6), switches = $$('.switch', s6);
    let P = plan();
    const paint = (bump) => {
      const full = FULL[S.day] || [];
      if (full.indexOf(S.slot) >= 0) S.slot = [0, 1, 2, 3].filter((i) => full.indexOf(i) < 0)[0] || 0;
      P = plan();
      share(P);
      days.forEach((b) => radio(b, b.dataset.d === S.day));
      slots.forEach((b, i) => {
        const taken = full.indexOf(i) >= 0;
        b.classList.toggle('full', taken);
        b.disabled = taken;
        radio(b, i === S.slot);
      });
      out.textContent = dLong(P.outAt);
      cd.textContent = left(s6, P.outAt);
      switches.forEach((sw) => press(sw, !!S.opts[sw.dataset.opt], 'aria-checked'));
      if (bump && !reduced()) { out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump'); }
    };
    $('#dv-days', s6).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-day');
      if (b) { S.day = b.dataset.d; paint(true); }
    });
    $('#dv-slots', s6).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-slot');
      if (b && !b.disabled) { S.slot = +b.dataset.i; paint(true); }
    });
    switches.forEach((sw) => sw.addEventListener('click', () => {
      S.opts[sw.dataset.opt] = !S.opts[sw.dataset.opt];
      paint(false);
    }));

    /* coordonnées : les champs écrivent dans S.contact, que l'écran 7 relit */
    const form = $('#dv-id', s6), err = $('#dv-id-err', s6), civ = $$('.dv-civ-b', s6);
    const F = { prenom: $('#dv-f-prenom', s6), nom: $('#dv-f-nom', s6), mobile: $('#dv-f-mobile', s6), email: $('#dv-f-email', s6) };
    const keys = Object.keys(F), fields = keys.map((k) => F[k]);
    const fill = () => {
      civ.forEach((b) => radio(b, b.textContent === S.contact.civilite));
      keys.forEach((k) => { F[k].value = S.contact[k]; });
      accept(err, fields);
    };
    keys.forEach((k) => F[k].addEventListener('input', () => { S.contact[k] = F[k].value.trim(); accept(err, [F[k]]); }));
    $('.dv-civ', s6).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-civ-b');
      if (b) { S.contact.civilite = b.textContent; civ.forEach((x) => radio(x, x === b)); }
    });
    enter(fields, (f) => f.blur());
    form.addEventListener('submit', (e) => e.preventDefault()); // aucun envoi : la maquette ne sort pas de la page
    $('#dv-known', s6).addEventListener('click', () => MO.toast(
      icon('user', 'i--s') + '<span class="dv-toast">Déjà client' + NB + ': connectez-vous,<br>vos coordonnées se remplissent seules.</span>', 3200));
    /* la demande ne part pas sans nom, mobile ni e-mail : le clic s'arrête ici, core.js ne change pas d'écran */
    $('#dv-confirm', s6).addEventListener('click', (e) => {
      const c = S.contact;
      const bad = !c.nom ? [F.nom, 'Indiquez votre nom, pour que l\'atelier ouvre votre dossier.']
        : digits(c.mobile) < 10 ? [F.mobile, 'Indiquez un numéro de mobile complet' + NB + ': l\'atelier vous confirme le créneau par SMS.']
        : !/^\S+@\S+\.\S+$/.test(c.email) ? [F.email, 'Indiquez une adresse e-mail valide' + NB + ': votre estimation vous y est envoyée.']
        : null;
      accept(err, fields);
      if (!bad) return;
      e.preventDefault();
      e.stopPropagation();
      refuse(err, bad[0], bad[1]);
    });

    MO.onEnter('devis', 6, () => { paint(false); fill(); });
    paint(false);
    fill();
    // remise à zéro : créneau de référence, aucune option, coordonnées de la démonstration (mêmes objets : le Cockpit les lit)
    resets.push(() => {
      S.day = REF.day;
      S.slot = REF.slot;
      Object.keys(S.opts).forEach((k) => { S.opts[k] = false; });
      Object.assign(S.contact, WHO);
      paint(false);
      fill();
    });
  }

  const s7 = screen(7);
  if (s7) {
    MO.onEnter('devis', 7, () => {
      const P = plan(), t = SLOTS[S.slot];
      $('#dv-t-in', s7).textContent = dMed(P.inAt) + ' · ' + hm(t[0], t[1]);
      $('#dv-t-out', s7).textContent = dMed(P.outAt) + ' · à partir de ' + hm(17, 30);
      $('#dv-t-cd', s7).textContent = left(s7, P.outAt);
      $('#dv-t-opts', s7).innerHTML = '<span class="chip">' + icon('pin') + 'Modena Courbevoie</span>'
        + (S.opts.assureur ? '<span class="chip">Dossier assureur</span>' : '')
        + (S.opts.courtoisie ? '<span class="chip">Courtoisie demandée</span>' : '');
      /* le mobile saisi à l'écran 6 : c'est là que la confirmation arrive. Le lecteur peut passer à l'écran 7 sans le bouton
         « Confirmer » (flèches, barre du bas) : un numéro laissé incomplet ne s'affiche pas, la phrase reste entière */
      $('#dv-n1-tel', s7).textContent = S.contact.mobile.replace(/ /g, NB);
      $('#dv-n1-au', s7).hidden = digits(S.contact.mobile) < 10;
      $('#dv-n2-s', s7).textContent = dLong(P.inAt) + ' à ' + hm(t[0], t[1]) + ', 17' + NB + 'rue Pierre' + NB + 'Curie.';
      // on s'adresse à la cliente par sa civilité et son nom, tels que saisis
      const c = S.contact;
      $('#dv-thanks', s7).textContent = c.nom ? 'Merci, ' + c.civilite + ' ' + c.nom : 'Merci';
      /* autres zones ou autres dégâts, autre créneau, autre nom que ceux du fil rouge : l'Atelier et l'Espace Client gardent la référence,
         le Cockpit suit la saisie, et une seule note le dit ; sans nom saisi, rien à dire du nom */
      const other = strayed(), moved = S.reference === false, renamed = !!c.nom && ['civilite', 'prenom', 'nom'].some((k) => c[k] !== WHO[k]);
      $('#dv-ref', s7).hidden = !other && !moved && !renamed;
      $('#dv-ref-what', s7).hidden = !other;
      $('#dv-ref-sep', s7).hidden = !(other && (moved || renamed));
      $('#dv-ref-sep', s7).textContent = moved && renamed ? ', ' : ', et ';
      $('#dv-ref-when', s7).hidden = !moved;
      $('#dv-ref-who', s7).hidden = !renamed;
      $('#dv-ref-and', s7).hidden = !(moved && renamed);
      $('#dv-ref-ck', s7).textContent = (other || (moved && renamed) ? 'suit vos choix' : moved ? 'suit votre choix' : 'reprend le vôtre').replace(/ /g, NB);
    });
  }

  /* De l'accueil à l'écran 1 : tout ce que les écrans ont inscrit plus haut reprend sa valeur de départ */
  MO.onEnter('devis', 1, () => { if (fromHome) resets.forEach((f) => f()); });
})();
