/* Devis Express · interactions des 7 écrans (src/screens/devis.html).
   Chaque écran est complet sans ce script : il rejoue les séquences à l'entrée
   (toutes terminées en moins de 3 s) et relie le créneau, les options et le
   temps avant livraison entre les écrans 6 et 7 (MO.state.devis).
   Le Cockpit lit aussi MO.state.devis pour le tiroir du dossier web : zones
   (libellés de l'écran 3), arrivee et livraison (textes en espaces ordinaires,
   la typographie est posée à l'affichage), reference (créneau de référence
   choisi). Ces champs sont à jour dès le chargement, puis à chaque choix. */
(function () {
  'use strict';
  const MO = window.MO;
  if (!MO) return;
  const $ = MO.$, $$ = MO.$$;
  const NB = ' ';
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pad = (n) => String(n).padStart(2, '0');
  const icon = (name, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '"><use href="#i-' + name + '"/></svg>';
  const screen = (n) => $('.screen[data-product="devis"][data-step="' + n + '"]');
  const press = (el, on, attr) => { el.classList.toggle('on', on); el.setAttribute(attr || 'aria-pressed', String(on)); };

  /* Suite de minuteries d'une séquence, annulable d'un bloc (rejouer, quitter, clic pendant la séquence) */
  function sequence() {
    let ids = [];
    return {
      at(fn, ms) { ids.push(MO.later(fn, ms)); },
      stop() { ids.forEach((t) => clearTimeout(t)); ids = []; },
    };
  }

  /* Créneau de référence : celui que suivent le planning de l'atelier (Cockpit) et l'Espace Client */
  const REF = { mode: 'jockey', day: '2026-12-17', slot: 0 };
  /* Choix partagés entre l'écran 6 (créneau) et l'écran 7 (récapitulatif) */
  const S = MO.state.devis = MO.state.devis || {
    mode: REF.mode, day: REF.day, slot: REF.slot, opts: { assureur: true, courtoisie: false },
  };

  /* ---------- 1 · page service ---------- */
  const s1 = screen(1);
  if (s1) {
    $('#dv-call', s1).addEventListener('click', () => MO.toast(
      icon('phone', 'i--s') + '<span class="dv-toast">01' + NB + '46' + NB + '98' + NB + '00' + NB + '00<br>Du lundi au samedi, de 9' + NB + 'h à 19' + NB + 'h</span>', 3400));
    $('#dv-menu-btn', s1).addEventListener('click', () => MO.toast('<span class="dv-toast">Menu' + NB + ': les 7 prestations Modena</span>'));
    $('#dv-callback', s1).addEventListener('click', () => MO.toast(
      icon('check', 'i--s') + '<span class="dv-toast">Demande enregistrée.<br>Un conseiller vous rappelle sous 24' + NB + 'h.</span>', 3400));
  }

  /* ---------- 2 · plaque → véhicule dans sa teinte réelle ---------- */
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
      run.at(() => { box.dataset.s = '3'; }, typed + 960);
      run.at(() => { box.removeAttribute('data-s'); }, typed + 2080);
    };
    MO.onEnter('devis', 2, play);
    MO.onLeave('devis', 2, finish);
    $('#dv-replate', s2).addEventListener('click', play);
  }

  /* ---------- 3 · zones de dégâts ---------- */
  const s3 = screen(3);
  if (s3) {
    const zones = $$('.dv-z', s3), list = $('#dv-zlist', s3), next = $('#dv-znext', s3);
    const picked = () => zones.filter((z) => z.classList.contains('on'));
    const sync = () => {
      const on = picked();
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
      if (z) toggle(z);
    });
    $('#dv-types', s3).addEventListener('click', (e) => {
      const b = e.target.closest('.dv-pick');
      if (b) press(b, !b.classList.contains('on'));
    });
    S.zones = picked().map((z) => z.dataset.zone); // zones déclarées, reprises par le Cockpit : la présélection avant tout clic
  }

  /* ---------- 4 · photos guidées ---------- */
  const s4 = screen(4);
  if (s4) {
    const cam = $('#dv-cam', s4), photos = $$('#dv-cam > .dv-photo', s4), thumbs = $$('.dv-thumb', s4);
    const info = $('#dv-phstate', s4), next = $('#dv-phnext', s4);
    const LABELS = ["Vue d'ensemble", 'Zone du choc', 'Détail de la rayure', 'Compteur'];
    const run = sequence();
    let cur = 1, playing = false;

    // Chaque vignette reçoit une copie réduite de sa photo
    thumbs.forEach((t, k) => {
      const copy = photos[k].cloneNode(true);
      copy.classList.remove('on');
      copy.removeAttribute('data-k');
      $('.dv-thumb-img', t).prepend(copy);
    });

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
      photos.forEach((p, i) => p.classList.toggle('on', i === k));
      thumbs.forEach((t, i) => t.classList.toggle('sel', i === k));
      $('#dv-cam-n', s4).textContent = (k + 1) + '/4';
      $('#dv-cam-l', s4).textContent = LABELS[k];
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
    $('#dv-redo', s4).addEventListener('click', () => {
      if (playing) finish();
      thumbs[cur].classList.remove('done');
      sync();
    });
    $('#dv-shoot', s4).addEventListener('click', () => { if (playing) finish(); else shoot(cur); });
    MO.onEnter('devis', 4, play);
    MO.onLeave('devis', 4, finish);
  }

  /* ---------- 5 · estimation + projection après réparation ---------- */
  const s5 = screen(5);
  if (s5) {
    const box = $('.dv-s5', s5), scan = $('#dv-scan', s5), title = $('#dv-scan-t', s5);
    const lo = $('#dv-lo', s5), hi = $('#dv-hi', s5), detail = $('#dv-detail', s5);
    const view = (v) => {
      scan.dataset.view = v;
      $$('#dv-seg button', s5).forEach((b) => press(b, b.dataset.v === v));
      title.textContent = v === 'apres' ? 'Après réparation' : '2 dégâts détectés';
    };
    // Montants avec une espace insécable normale : l'espace fine de Intl (U+202F) est presque invisible en Outfit
    const euro = (n) => MO.fmt(Math.round(n)).replace(/\u202F/g, NB);
    let turn = 0;
    const climb = (el, from, to, dur) => {
      const mine = turn, t0 = performance.now();
      (function step(t) {
        if (mine !== turn) return;
        const k = Math.min(1, Math.max(0, (t - t0) / dur));
        el.textContent = euro(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    };
    const done = () => {
      turn++;
      box.removeAttribute('data-s');
      view('avant');
      lo.textContent = euro(1850);
      hi.textContent = euro(2150);
    };
    MO.onEnter('devis', 5, () => {
      detail.open = false;
      done();
      if (reduced()) return;
      box.dataset.s = 'scan';
      title.textContent = 'Analyse en cours…';
      MO.later(() => {
        box.removeAttribute('data-s');
        title.textContent = '2 dégâts détectés';
        climb(lo, 1200, 1850, 850);
        climb(hi, 1500, 2150, 850);
      }, 1500);
    });
    MO.onLeave('devis', 5, done);
    $('#dv-seg', s5).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b) view(b.dataset.v);
    });
    detail.addEventListener('toggle', () => {
      if (!detail.open) return;
      const body = $('.m-body', s5);
      MO.later(() => body.scrollTo({ top: body.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' }), 40);
    });
  }

  /* ---------- 6 et 7 · créneau, temps avant livraison, récapitulatif ---------- */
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
  const dMed = (d) => dShort(d) + ' ' + MON[d.getMonth()];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* Cinq jours d'atelier à partir du dépôt (dès le lendemain si le dépôt a lieu l'après-midi) */
  function plan() {
    const p = S.day.split('-').map(Number), t = SLOTS[S.slot];
    const inAt = new Date(p[0], p[1] - 1, p[2], t[0], t[1]);
    const pm = t[0] >= 12;
    let d = new Date(p[0], p[1] - 1, p[2]);
    if (pm) d = nextOpen(d);
    const days = [d];
    while (days.length < 5) days.push(nextOpen(days[days.length - 1]));
    const last = days[4];
    const outAt = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 17, 30);
    const closed = [];
    for (let c = new Date(p[0], p[1] - 1, p[2]); c < last; c.setDate(c.getDate() + 1)) {
      if (!isOpen(c)) closed.push(WDL[c.getDay()] + ' ' + dayNum(c) + (OFF[key(c)] ? ' (férié)' : ''));
    }
    const notes = [];
    if (pm) notes.push((S.mode === 'jockey' ? 'Enlèvement' : 'Dépôt') + " l'après-midi" + NB + ': travaux dès le lendemain.');
    if (closed.length) notes.push('Atelier fermé ' + closed.join(' et ') + '.');
    return { inAt: inAt, outAt: outAt, days: days, note: notes.join(' ') };
  }

  /* Libellés repris par le Cockpit (« Jeudi 17 déc., 9 h 00, par jockey », « Mardi 22 déc., 17 h 30 ») */
  const when = (d) => cap(WDL[d.getDay()]) + ' ' + dayNum(d) + ' ' + MON[d.getMonth()] + ', ' + d.getHours() + ' h ' + pad(d.getMinutes());
  function share(P) {
    S.arrivee = when(P.inAt) + (S.mode === 'jockey' ? ', par jockey' : ", dépôt à l'atelier");
    S.livraison = when(P.outAt);
    S.reference = S.mode === REF.mode && S.day === REF.day && S.slot === REF.slot;
  }

  /* Heure de référence : l'horloge réelle le jour de l'histoire, sinon mardi 15 déc. 2026 à 8 h 10,
     l'heure où la demande part (barre d'état « 8:10 » des écrans 6 et 7) et où le Cockpit la reçoit (« il y a 2 min » à 8 h 12) */
  const T0 = Date.now();
  const STORY = new Date(2026, 11, 15, 8, 10, 0).getTime();
  const LIVE_FROM = new Date(2026, 11, 15).getTime(), LIVE_TO = new Date(2026, 11, 17).getTime();
  const now = () => { const r = Date.now(); return r >= LIVE_FROM && r < LIVE_TO ? r : STORY + (r - T0); };
  const left = (to) => {
    const s = Math.max(0, Math.floor((to.getTime() - now()) / 1000));
    return { d: Math.floor(s / 86400), h: pad(Math.floor(s % 86400 / 3600)), m: pad(Math.floor(s % 3600 / 60)), s: pad(s % 60) };
  };

  const s6 = screen(6);
  if (s6) {
    const days = $$('.dv-day', s6), slots = $$('.dv-slot', s6), digits = $$('#dv-cd b', s6);
    const out = $('#dv-eta-out', s6), switches = $$('.switch', s6);
    let P = plan();
    const tick = () => { const v = left(P.outAt); digits.forEach((b) => { b.textContent = v[b.dataset.u]; }); };
    const paint = (bump) => {
      const full = FULL[S.day] || [];
      if (full.indexOf(S.slot) >= 0) S.slot = [0, 1, 2, 3].filter((i) => full.indexOf(i) < 0)[0] || 0;
      P = plan();
      share(P);
      const jockey = S.mode === 'jockey';
      $$('#dv-mode button', s6).forEach((b) => press(b, b.dataset.m === S.mode, 'aria-checked'));
      $('#dv-place-t', s6).textContent = jockey ? 'Chez vous, à Neuilly-sur-Seine' : 'Modena Courbevoie';
      $('#dv-place-s', s6).textContent = jockey ? 'Garage' + NB + ': Modena Courbevoie' : '17 rue Pierre Curie, 92400 Courbevoie';
      days.forEach((b) => press(b, b.dataset.d === S.day, 'aria-checked'));
      slots.forEach((b, i) => {
        const taken = full.indexOf(i) >= 0;
        b.classList.toggle('full', taken);
        b.disabled = taken;
        press(b, i === S.slot, 'aria-checked');
      });
      out.textContent = dMed(P.outAt) + ' à ' + hm(17, 30);
      $$('#dv-track li', s6).forEach((li, i) => { $('b', li).textContent = dShort(P.days[i]); });
      $('#dv-eta-note', s6).textContent = P.note;
      switches.forEach((sw) => press(sw, !!S.opts[sw.dataset.opt], 'aria-checked'));
      tick();
      if (bump && !reduced()) { out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump'); }
    };
    $('#dv-mode', s6).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-m]');
      if (b) { S.mode = b.dataset.m; paint(false); }
    });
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
    MO.onEnter('devis', 6, () => { paint(false); MO.every(tick, 1000); });
    paint(false);
  }

  const s7 = screen(7);
  if (s7) {
    const cd = $('#dv-t-cd', s7);
    MO.onEnter('devis', 7, () => {
      const P = plan(), jockey = S.mode === 'jockey', t = SLOTS[S.slot];
      $('#dv-t-k', s7).textContent = jockey ? 'Jockey à domicile' : "Dépôt à l'atelier";
      $('#dv-t-in', s7).textContent = dMed(P.inAt) + ' · ' + hm(t[0], t[1]);
      $('#dv-t-out', s7).textContent = dMed(P.outAt) + ' · ' + hm(17, 30);
      $('#dv-t-opts', s7).innerHTML = '<span class="chip">' + icon('pin') + 'Modena Courbevoie</span>'
        + (S.opts.assureur ? '<span class="chip">Dossier assureur</span>' : '')
        + (S.opts.courtoisie ? '<span class="chip">Courtoisie demandée</span>' : '');
      $('#dv-n2-t', s7).textContent = jockey ? 'Notre jockey récupère votre 911' : "Vous déposez votre 911 à l'atelier";
      $('#dv-n2-s', s7).textContent = cap(WDL[P.inAt.getDay()]) + ' ' + dayNum(P.inAt) + ' à ' + hm(t[0], t[1])
        + (jockey ? ', à Neuilly-sur-Seine.' : ', 17 rue Pierre Curie à Courbevoie.');
      $('#dv-ref', s7).hidden = S.reference !== false; // autre créneau : la suite de la démonstration garde celui de référence
      const tick = () => { const v = left(P.outAt); cd.textContent = v.d + NB + 'j ' + v.h + NB + 'h ' + v.m + NB + 'min'; };
      tick();
      MO.every(tick, 1000);
    });
  }
})();
