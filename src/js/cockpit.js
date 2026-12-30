/* Modena OS · Cockpit (produit 02, côté direction) : 7 écrans grand format.
   Le contenu est rendu au chargement (ce fichier s'exécute avant MO.boot), puis chaque écran
   remet son état de départ à l'entrée via MO.onEnter. Minuteries : MO.later / MO.every uniquement.
   Données fictives, cohérentes avec les trois autres produits (dossier fil rouge MP-26-1248). */
(function () {
  'use strict';

  /* Prénom du dirigeant : la seule constante à changer ; dans les écrans, <span data-ck-boss> la reprend. */
  const BOSS = 'Mathieu';

  const MO = window.MO;
  if (!MO) return;
  const $ = MO.$, $$ = MO.$$;
  const fmt = MO.fmt;
  const N = '\u00a0';
  const DELAI = 7.2;     // délai moyen mesuré sur 90 jours, en jours (« Goulots »)

  const screen = (n) => $('.screen[data-product="cockpit"][data-step="' + n + '"]');
  const ico = (id, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Espaces insécables à la française dans un texte brut (jamais sur du HTML). */
  const fr = (s) => String(s)
    .replace(/ ([:;?!%€])/g, N + '$1')
    .replace(/(\d) (?=\d{3}(\D|$))/g, '$1' + N)
    .replace(/(\d) (h|j|min|jours?|fois)(?![a-zà-ÿ])/g, '$1' + N + '$2')
    .replace(/(\d\u00a0h) (\d\d)(?!\d)/g, '$1' + N + '$2')
    .replace(/(M\.|Mme) /g, '$1' + N)
    .replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|(?:lun|mar|mer|jeu|ven|sam|dim)\.) (?=\d)/g, '$1' + N)   // « mercredi 23 »
    .replace(/([a-zà-ÿ])-(?=[a-zà-ÿ])/gi, '$1-\u2060')   // un mot composé reste entier : « demi-journée »
    .replace(/ · /g, N + '· ');   // une ligne ne commence jamais par « · »
  const t = (s) => esc(fr(s));
  const dec = (n) => fmt(n, 1);
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[cockpit] ' + name, e); } };

  /* =====================================================================
     L'état du Cockpit : tout ce qu'on y décide, à un seul endroit (MO.state.cockpit).
     Chaque écran se dessine d'après lui et s'abonne par watch() : une décision prise ou annulée sur un écran se lit aussitôt
     sur les sept, à la même heure d'écran. Naviguer entre les écrans ou les produits n'efface rien. Entrer dans le Cockpit
     depuis l'accueil, ou lancer la démonstration (Devis Express, premier écran), le remet à neuf, comme Devis Express le fait
     pour lui-même (src/js/devis.js).
     ===================================================================== */
  const fresh = () => ({
    role: 'direction',    // qui regarde : 'direction' ou 'garage'
    jeudi: '',            // cabines saturées : '' à prendre, 'soir' passage du soir proposé aux peintres, 'report' restitutions reportées
    ppf: '',              // devis de M. Delacroix : '' à prendre, 'invite' invitation envoyée, 'call' appel confié à Sarah D.
    transmis: false,      // contrat LuxDrive : transmis à la direction par Sarah D., …
    signe: false,         // … puis signé par la direction
    fourchette: false,    // dossier de la 911 : fourchette confirmée
    arrive: false,        // le nouveau devis web est déjà entré dans le fil « En direct »
    leviers: null,        // Goulots : interrupteurs allumés ; null, ceux des quatre accès client
    faits: {},            // gestes ligne par ligne (devis relancé, client prévenu, marche d'un compte, facture) : 'écran|ligne' → 1
    invites: [],          // comptes invités pendant la démonstration, le dernier en tête : { key, row }
    site: 'one', flux: 'car', filtre: 'all', comptes: 'pros',   // ce qu'on regardait : site du point du jour, onglet et filtre de l'Atelier, segment de Comptes
  });
  MO.state.cockpit = Object.assign(fresh(), MO.state.cockpit);
  const ck = () => MO.state.cockpit;
  const watchers = [];
  const watch = (fn) => watchers.push(fn);
  function set(patch) { Object.assign(ck(), patch); watchers.forEach((fn) => safe('état', fn)); }
  const done = (k) => !!ck().faits[k];
  const mark = (k) => set({ faits: Object.assign({}, ck().faits, { [k]: 1 }) });
  let fromHome = true;   // au chargement, la maquette s'ouvre sur l'accueil
  const app = $('#app');
  if (app && window.MutationObserver) new MutationObserver(() => { fromHome = app.dataset.view === 'home'; }).observe(app, { attributes: true, attributeFilter: ['data-view'] });
  const renew = () => { if (fromHome) set(fresh()); };
  MO.onEnter('cockpit', '*', renew);   // le premier crochet enregistré : l'écran qui s'ouvre se dessine sur un état neuf
  MO.onEnter('devis', 1, renew);

  /* Redessiner sans rejouer l'entrée des lignes ni perdre le focus, qui revient au bouton de même rang. Un écran masqué se
     redessine tel quel : l'entrée de ses lignes se jouera quand il s'affichera. */
  function still(host, draw) {
    const i = $$('button', host).indexOf(document.activeElement);
    host.classList.toggle('ck-still', host.getClientRects().length > 0);
    draw();
    const b = i < 0 ? null : $$('button', host)[i];
    if (b) b.focus({ preventScroll: true });
  }
  /* Écrire un contenu seulement s'il change : une région annoncée ne se répète pas, et le focus qui s'y trouve reste */
  const put = (el, html) => { if (el.ckHtml !== html) { el.ckHtml = html; el.innerHTML = html; } };
  /* Un message ne survit pas à la décision qu'on annule */
  const unsay = () => $$('.device.is-on .toast').forEach((n) => n.remove());
  /* Double appui : un second appui dans la demi-seconde ne compte pas. L'heure est celle du geste (timeStamp), pas celle de son
     traitement, qu'un téléphone lent retarde ; le clavier (detail à 0) n'est pas concerné.
     once : le bouton vient de changer de sens sous le doigt (« Annuler » a pris la place de « Proposer »).
     twice : e est-il le second appui, au même endroit, d'un double clic dont a est le premier ? Pour les panneaux (overlay), où l'appui
     tombe sur ce que le premier vient de découvrir. Même garde qu'à l'Atelier. */
  function once(root, sel, group) {
    let at = 0, last = null;
    root.addEventListener('click', (e) => {
      const b = e.target.closest(sel);
      if (!b || !e.detail) return;
      const g = group ? b.closest(group) : b;
      if (g === last && e.timeStamp - at < 500) { e.preventDefault(); e.stopPropagation(); return; }
      at = e.timeStamp; last = g;
    }, true);
  }
  const twice = (e, a) => !!a && e.detail !== 0 && e.timeStamp - a.at < 500 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 40;

  /* Compteur animé, calqué sur MO.count (même format, même courbe, même durée), avec deux choses de plus : il s'arrête net sous 20 ms,
     et o.each(v) reçoit à chaque image la valeur affichée (arrondie), pour qu'un libellé suive le nombre. */
  function count(el, to, o) {
    o = o || {};
    const from = o.from || 0, dur = o.dur || 900, d = o.decimals || 0, pre = o.prefix || '';
    const set = (v) => { el.textContent = pre + fmt(v, d); if (o.each) o.each(+v.toFixed(d)); };
    if (dur < 20 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { set(to); return; }
    const t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      set(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  /* Nom accessible d'une marque de graphique : ce que montre l'infobulle, valeurs simulées comprises.
     Posé à l'entrée et après chaque recalcul, pas seulement au focus : la lecture continue d'un
     lecteur d'écran ne doit jamais tomber sur une valeur périmée. */
  const name = (el) => { el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.dataset.tv + (el.dataset.tl ? ', ' + el.dataset.tl : '')); };
  const names = (root) => $$('[data-tv]', root).forEach(name);
  MO.onEnter('cockpit', '*', (el) => {
    $$('[data-ck-count]', el).forEach((n) => count(n, parseFloat(n.dataset.ckCount), { decimals: +(n.dataset.decimals || 0) }));
    names(el);
  });

  /* L'heure de la scène : mardi 15 décembre, 8 h 12. Les délais se comptent d'elle, jamais de l'horloge de la démonstration :
     ils ne bougent pas tant que la scène ne bouge pas. « 16 h 30 » donne « dans 8 h 18 ». */
  const SCENE = 8 * 60 + 12;
  const inTime = (at) => {
    const p = /(\d{1,2})\D+(\d{2})/.exec(at), left = +p[1] * 60 + +p[2] - SCENE, h = Math.floor(left / 60);
    return 'dans ' + (h ? h + ' h ' + String(left % 60).padStart(2, '0') : left + ' min');
  };

  /* ---------- États : toujours une icône et un libellé ---------- */
  const ETA = { ok: ['check-circle', "À l'heure"], warn: ['clock', 'À risque'], bad: ['alert', 'En retard'], n: ['clock', ''] };
  const pill = (st, label, big) => '<span class="ck-eta ck-eta--' + st + (big ? ' ck-eta--l' : '') + '"' + (ETA[st][1] ? ' title="' + ETA[st][1] + '"' : '') + '>' +
    ico(ETA[st][0]) + '<span>' + t(label) + '</span>' + (ETA[st][1] ? '<span class="ck-sr"> · ' + ETA[st][1] + '</span>' : '') + '</span>';
  const state = (st, label, icon) => '<span class="ck-st ck-st--' + st + '">' + ico(icon || ETA[st][0]) + t(label) + '</span>';

  /* ---------- Mode lecture (core.js : #player.is-read) ----------
     L'écran y coule dans la largeur de la zone au lieu d'être réduit. Ce qui se calcule en pixels (libellés de la barre
     des goulots, histogramme des comptes, fenêtre de jours du planning) part alors de la largeur réelle, et se refait
     quand elle change : onWidth(écran, fn). Aux tailles figées rien de ceci ne s'exécute : reading() est faux et la clé
     de largeur reste à 0. */
  const reading = () => { const p = document.getElementById('player'); return !!p && p.classList.contains('is-read'); };
  const wide = [];
  const onWidth = (step, fn) => wide.push([step, fn]);

  /* ---------- Infobulle : une par écran, texte posé en textContent ---------- */
  function tipper(root) {
    const tip = document.createElement('div');
    tip.className = 'ck-tip';
    tip.setAttribute('role', 'tooltip');
    const b = document.createElement('b'), s = document.createElement('span');
    tip.appendChild(b); tip.appendChild(s);
    root.appendChild(tip);
    const scale = () => (root.getBoundingClientRect().width / root.offsetWidth) || 1;
    const fromClient = (cx, cy) => { const r = root.getBoundingClientRect(), k = scale(); return [(cx - r.left) / k, (cy - r.top) / k]; };
    /* yb : le bas de la marque (au focus). Mode lecture : l'écran défile dans la zone ; sans place au-dessus de la marque
       dans la partie visible, l'infobulle passe dessous plutôt que de sortir par le haut. */
    function show(v, l, x, y, yb) {
      b.textContent = v; s.textContent = l || ''; s.hidden = !l;
      const w = tip.offsetWidth, h = tip.offsetHeight, W = root.offsetWidth;
      tip.style.left = Math.round(Math.max(8, Math.min(W - w - 8, x - w / 2))) + 'px';
      let top = Math.max(8, y - h - 12);
      if (reading()) {
        const vp = document.getElementById('viewport');
        const edge = vp ? fromClient(0, vp.getBoundingClientRect().top)[1] + 8 : 8;
        if (y - h - 12 < edge) top = (yb === undefined ? y : yb) + 14;
      }
      tip.style.top = Math.round(top) + 'px';
      tip.classList.add('on');
    }
    const hide = () => tip.classList.remove('on');
    root.addEventListener('pointermove', (e) => {
      const el = e.target.closest('[data-tv]');
      if (!el) { hide(); return; }
      const p = fromClient(e.clientX, e.clientY);
      show(el.dataset.tv, el.dataset.tl, p[0], p[1]);
    });
    root.addEventListener('pointerleave', hide);
    root.addEventListener('focusin', (e) => {
      const el = e.target.closest && e.target.closest('[data-tv]');
      if (!el) return;
      if (el === e.target) name(el);
      const q = el.getBoundingClientRect(), p = fromClient(q.left + q.width / 2, q.top);
      show(el.dataset.tv, el.dataset.tl, p[0], p[1], fromClient(0, q.bottom)[1]);
    });
    root.addEventListener('focusout', hide);
    /* au doigt : un second toucher referme l'infobulle, le suivant la rouvre ; tourner l'appareil la referme */
    const away = () => { const m = document.activeElement; hide(); if (m && root.contains(m) && m.matches('[data-tv]')) m.blur(); };
    root.addEventListener('click', (e) => { if (e.target.closest('[data-tv]') && !tip.classList.contains('on')) away(); });
    return { away: away, scale: scale };
  }
  const TIPS = {};
  for (let n = 1; n <= 7; n++) safe('tip ' + n, () => { TIPS[n] = tipper(screen(n)); });

  /* ---------- Voiles, tiroirs, fenêtres : Échap ferme le panneau avant de quitter l'écran ---------- */
  const overlays = [];
  const here = (step) => MO.current.product === 'cockpit' && MO.current.step === step;
  /* La largeur du Cockpit, observée sur son appareil : en mode lecture, l'écran affiché refait ses calculs quand elle change
     (rotation d'un pliable, fenêtre redimensionnée), et une dernière fois quand le mode lecture s'arrête. */
  safe('largeur', () => {
    const dev = screen(1).closest('.device');
    if (!dev || !window.ResizeObserver) return;
    let key = 0;
    new ResizeObserver(() => {
      const k = reading() ? dev.clientWidth : 0;
      if (k === key) return;
      key = k;
      Object.values(TIPS).forEach((t) => t.away());
      wide.forEach((h) => { if (here(h[0])) safe('largeur ' + h[0], h[1]); });
    }).observe(dev);
  });
  function overlay(step, veil, panel) {
    let opener = null;   // le bouton qui a ouvert le panneau, ou une fonction qui le retrouve si l'écran l'a redessiné entre-temps
    let now = null, last = null;   // l'appui en cours ; celui qui a ouvert, réécrit ou fermé le panneau
    /* Cockpit compact : l'écran défile dans #viewport et le panneau tient dans la partie visible. Le tiroir en prend
       la hauteur, moins 8 px en haut et en bas : son corps défile à l'intérieur, son pied reste en bas (cockpit.css).
       La fenêtre se centre dans cette partie. */
    const fit = () => {
      ['top', 'bottom', 'max-height'].forEach((p) => panel.style.removeProperty(p));
      const vp = document.getElementById('viewport'), box = panel.offsetParent;
      if (panel.hidden || !box || !vp || !vp.closest('.player.is-compact')) return;
      const br = box.getBoundingClientRect(), k = br.height / box.offsetHeight || 1, v0 = vp.getBoundingClientRect().top + vp.clientTop;
      const top = Math.max(0, (v0 - br.top) / k), bot = Math.min(box.clientHeight, (v0 + vp.clientHeight - br.top) / k);
      if (panel.classList.contains('ck-modal')) {
        panel.style.top = Math.round((top + bot) / 2) + 'px';
        panel.style.maxHeight = Math.floor(bot - top - 16) + 'px';
      } else {
        panel.style.top = Math.round(top + 8) + 'px';
        panel.style.bottom = Math.round(box.clientHeight - bot + 8) + 'px';
      }
    };
    const byBack = () => o.close();   // le geste « retour » referme le panneau
    const o = {
      step: step,
      fit: fit,
      isOpen: () => !panel.hidden,
      /* Ouvre le panneau ou, s'il est déjà ouvert, en remplace le contenu */
      open: (html, from) => {
        opener = from || null; last = now;
        /* mode lecture : un message encore affiché couvrirait le pied du panneau qui s'ouvre */
        if (panel.hidden && reading()) unsay();
        panel.innerHTML = html;
        veil.hidden = false; panel.hidden = false;
        fit();
        MO.cover(byBack);
        const x = $('[data-close]', panel);
        if (x) x.focus({ preventScroll: true });
      },
      close: (quiet) => {
        if (panel.hidden) return;
        last = now;
        MO.uncover(byBack);
        veil.hidden = true; panel.hidden = true; panel.innerHTML = '';
        const back = quiet === true ? null : typeof opener === 'function' ? opener() : opener;
        if (back && back.isConnected) back.focus({ preventScroll: true });
        opener = null;
      },
    };
    /* Un double clic ouvre le panneau, ou le ferme, et rien de plus : son second appui tombe sur ce que le premier vient de découvrir
       (le voile, « Fermer » ; à la fermeture, la voiture ou le « Relancer » du dessous). Il s'arrête à l'entrée de l'écran, sans prendre
       le focus ni surligner un mot. */
    const root = screen(step);
    root.addEventListener('mousedown', (e) => { if (twice(e, last)) e.preventDefault(); }, true);
    root.addEventListener('click', (e) => {
      if (twice(e, last)) { e.preventDefault(); e.stopPropagation(); return; }
      now = e.detail ? { at: e.timeStamp, x: e.clientX, y: e.clientY } : null;
    }, true);
    veil.addEventListener('click', o.close);
    panel.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) o.close(); });
    /* Tab boucle dans le panneau ouvert, d'où que parte le focus (un clic sur un texte du panneau le pose
       sur le document) : il ne passe jamais sous le voile. */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || panel.hidden || !here(step)) return;
      const f = $$('button,input,textarea,select,a[href],[tabindex="0"]', panel).filter((n) => !n.disabled && n.offsetParent);
      if (!f.length) { e.preventDefault(); return; }
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : (i === -1 || i === f.length - 1)) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
    });
    /* En quittant l'écran (par « Voir le planning », par exemple), le panneau se referme sans rendre le focus. */
    MO.onLeave('cockpit', step, () => o.close(true));
    overlays.push(o);
    return o;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    /* fiche de notes du lecteur ouverte (téléphone) : elle se ferme d'abord (core.js) ; le panneau attend l'Échap suivant, comme dans l'Espace Client */
    const notes = document.getElementById('sheet');
    if (notes && !notes.hidden) return;
    const cur = MO.current;
    if (cur.product !== 'cockpit') return;
    const o = overlays.find((x) => x.step === cur.step && x.isOpen());
    if (o) { e.stopPropagation(); e.preventDefault(); o.close(); }
  }, true);
  /* Le panneau ouvert reste dans la partie visible quand l'écran défile derrière le voile, ou quand la fenêtre change de taille */
  const refit = () => overlays.forEach((o) => { if (o.isOpen()) o.fit(); });
  document.addEventListener('scroll', (e) => { if (e.target.id === 'viewport') refit(); }, true);
  window.addEventListener('resize', () => requestAnimationFrame(refit));

  /* ---------- Histogramme (colonnes fines, ligne d'objectif en tirets) ---------- */
  function colChart(host, o) {
    const W = o.w, H = o.h, L = 22, R = 6, T = 20, B = 20;
    const iw = W - L - R, ih = H - T - B, n = o.vals.length, slot = iw / n, bw = Math.min(24, Math.max(6, slot - 9));
    const Y = (v) => T + ih * (1 - v / o.max);
    const f = (v) => v.toFixed(1);
    let s = '<svg class="ck-chart" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="' + esc(o.label) + '">';
    o.ticks.forEach((v) => {
      s += '<line class="ck-gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(Y(v)) + '" y2="' + f(Y(v)) + '"/>' +
        '<text x="' + (L - 8) + '" y="' + f(Y(v) + 3.5) + '" text-anchor="end">' + v + '</text>';
    });
    o.vals.forEach((v, i) => {
      const x = L + slot * i + (slot - bw) / 2, y = Y(v), tp = o.tip(i), r = Math.min(4, bw / 2);
      s += '<rect class="ck-colhit" x="' + f(L + slot * i) + '" y="' + T + '" width="' + f(slot) + '" height="' + ih + '" tabindex="0" data-tv="' + esc(tp[0]) + '" data-tl="' + esc(tp[1]) + '"/>';
      s += v > 0
        ? '<path class="ck-colr' + (v >= o.goal[0] ? ' is-on' : '') + '" style="--i:' + i + '" d="M' + f(x) + ' ' + f(T + ih) + 'V' + f(y + r) + 'Q' + f(x) + ' ' + f(y) + ' ' + f(x + r) + ' ' + f(y) + 'H' + f(x + bw - r) + 'Q' + f(x + bw) + ' ' + f(y) + ' ' + f(x + bw) + ' ' + f(y + r) + 'V' + f(T + ih) + 'Z"/>'
        : '<path class="ck-colr" d="M' + f(x) + ' ' + f(T + ih - 1.5) + 'H' + f(x + bw) + 'V' + f(T + ih) + 'H' + f(x) + 'Z"/>';
      if (o.xs[i]) s += '<text x="' + f(L + slot * i + slot / 2) + '" y="' + (H - 5) + '" text-anchor="middle">' + esc(o.xs[i]) + '</text>';
    });
    /* Le libellé de l'objectif est calé à droite, avant les colonnes qui dépassent la ligne : il ne passe jamais sous l'une d'elles */
    let e = n;
    while (e > 6 && o.vals[e - 1] > o.goal[0]) e--;
    s += '<line class="ck-ref" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(Y(o.goal[0])) + '" y2="' + f(Y(o.goal[0])) + '"/>' +
      '<text class="ck-ref-t" x="' + (e === n ? W - R : f(L + slot * e)) + '" y="' + f(Y(o.goal[0]) - 6) + '" text-anchor="end">' + esc(o.goal[1]) + '</text></svg>' +
      '<table class="ck-sr"><caption>' + esc(o.label) + '</caption><tbody>' +
      o.vals.map((v, i) => '<tr><th scope="row">' + esc(o.tip(i)[1]) + '</th><td>' + v + '</td></tr>').join('') + '</tbody></table>';
    host.innerHTML = s;
  }

  /* =====================================================================
     Qui regarde : la direction voit tout ; la responsable du garage voit les arrivées, les attentes,
     les véhicules en cours, les tâches et le prix d'un devis, qu'elle annonce au client. Les totaux, les
     encaissements et les marges restent à la direction (fin). Le choix vit dans l'état partagé (role).
     ===================================================================== */
  const ROLES = {
    direction: { who: BOSS, what: 'Direction', av: BOSS.charAt(0), seg: 'Direction' },
    garage: { who: 'Sarah D.', what: 'Responsable du garage', av: 'S', seg: 'Responsable du garage' },
  };
  const roleOf = () => (ck().role === 'garage' ? 'garage' : 'direction');
  /* Notification « Nouveau devis web » de l'écran 1, posée par le bloc « Aujourd'hui » :
     un seul message à la fois, celui qui arrive la remplace. */
  let dropNotif = () => {};
  function applyRole() {
    const r = roleOf();
    $$('.screen[data-product="cockpit"]').forEach((sc) => { sc.dataset.ckRole = r; });
    $$('[data-ck-role-pick]').forEach((b) => {
      const on = b.dataset.ckRolePick === r;
      b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on);
    });
  }
  watch(applyRole);
  function setRole(r) {
    if (r === roleOf()) return;
    set({ role: r });
    dropNotif();
    MO.toast(ico(r === 'garage' ? 'lock' : 'eye') + '<span>' + t(r === 'garage'
      ? 'Vue de Sarah D. : arrivées, attentes, véhicules, tâches et prix des devis. Totaux, encaissements et marges restent à la direction.'
      : 'Vue direction : tout le Cockpit, finances comprises.') + '</span>', 3600);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ck-role-pick]');
    if (b) setRole(b.dataset.ckRolePick);
  });
  /* Montant réservé à la direction : la valeur, ou un cadenas dans la vue garage */
  const fin = (html, label) => '<span class="ck-fin-v" data-only="direction">' + html + '</span><span class="ck-fin-m" data-only="garage">' + ico('lock') + t(label || 'Vue direction') + '</span>';

  /* =====================================================================
     Les trois décisions du jour.
     1. Jeudi, cabines saturées : '' (à prendre), 'soir' (un passage du soir proposé aux peintres pour la G63, accord à
        recueillir ; la MC20, qui attend l'accord de M. Darmon, est reportée) ou 'report' (G63 et MC20 reportées, clients prévenus).
     2. Le PPF de M. Delacroix : l'inviter à venir voir les films, ou l'appeler.
     3. Le contrat LuxDrive : la signature revient à la direction. Transmis par Sarah D., il est fait pour elle et reste à
        signer pour Mathieu.
     ===================================================================== */
  const thuOf = () => { const v = ck().jeudi; return v === 'soir' || v === 'report' ? v : ''; };
  /* Ce qui a été décidé sur chaque ligne de l'écran 1, pour celui qui regarde ('' : à prendre) */
  const TAKEN = {
    a: () => ({ soir: 'slot', report: 'shift' }[thuOf()] || ''),
    b: () => ck().ppf,
    c: () => ck().signe ? 'sign' : ck().transmis && roleOf() === 'garage' ? 'relay' : '',
  };
  /* Les décisions encore à prendre : le compteur de l'écran 1 et la pastille « Aujourd'hui » des sept barres latérales */
  const toTake = () => Object.keys(TAKEN).filter((k) => !TAKEN[k]()).length;
  /* Ce qui s'affiche une fois le créneau du soir proposé : une proposition, jamais un ordre donné aux peintres */
  const THU_ASK = 'Proposé à Sofiane A. et Julien P. : réponse attendue avant midi';
  const THU_SENT = 'Créneau du soir proposé à Sofiane A. et Julien P. Réponse attendue avant midi.';

  /* Le contrat LuxDrive se lit avant de se signer, ici ou dans les Comptes : ses quatre conditions, données en exemple, puis « Signer ». */
  const TERMS = [['Volume', 'Environ 6 véhicules par mois', 'sans minimum'], ['Tarifs', 'Grille pro jointe', '10 % sous le prix public'],
    ['Règlement', 'À 30 jours', 'une facture par mois'], ['Durée', 'Un an', "préavis d'un mois"]];
  const contract = () => '<div class="ck-dr-h"><div><p class="eyebrow">' + t('Contrat à signer · exemple') + '</p><h2 class="ck-dr-t">LuxDrive Location, compte pro loueur</h2></div>' +
    '<button type="button" class="ck-x" data-close aria-label="Fermer">' + ico('x') + '</button></div>' +
    '<dl class="ck-terms">' + TERMS.map((r) => '<div><dt>' + t(r[0]) + '</dt><dd><b>' + t(r[1]) + '</b><span>' + t(r[2]) + '</span></dd></div>').join('') + '</dl>' +
    '<p class="ck-terms-n">' + ico('file') + '<span>' + t("Conditions d'exemple. Le texte entier du contrat se lit ici, avant de signer.") + '</span></p>' +
    '<div class="ck-dr-f"><button type="button" class="btn ck-btn btn--ghost" data-close>Plus tard</button>' +
    '<button type="button" class="btn ck-btn btn--primary" data-signer>' + ico('pen') + 'Signer</button></div>';
  let showAccount = () => {};   // « Voir le compte » amène sa ligne sous les yeux : posé par l'écran 6

  /* La cliente du dossier web, telle qu'elle s'est présentée dans Devis Express (écran 6, MO.state.devis.contact) ; sans ce passage,
     celle du fil rouge. La demande ne part pas sans nom : un nom effacé rend donc aussi le fil rouge. Un numéro ou une adresse
     incomplets ne s'affichent pas. */
  const WHO = { civilite: 'Madame', prenom: 'Camille', nom: 'Laurent', mobile: '06 39 98 00 38', email: 'camille.laurent@example.com' };
  function caller() {
    const S = (MO.state.devis || {}).contact || {}, c = String(S.nom || '').trim() ? S : WHO, v = (k) => String(c[k] || '').trim();
    return {
      name: (v('prenom') || v('civilite')) + ' ' + v('nom'),
      she: v('civilite') !== 'Monsieur',
      reach: [v('mobile').replace(/\D/g, '').length >= 10 ? v('mobile') : '', /^\S+@\S+\.\S+$/.test(v('email')) ? v('email') : ''].filter(Boolean),
    };
  }

  /* Dépôt et restitution du fil rouge, lus dans Devis Express (MO.state.devis), avec des valeurs de repli.
     La restitution s'annonce « à partir de » 17 h 30, jamais à heure ferme. */
  const devisArr = () => ((MO.state.devis || {}).arrivee || "Jeudi 17 déc., 9 h 00, dépôt à l'atelier");
  const devisRes = () => ((MO.state.devis || {}).livraison || 'Mardi 22 déc., 17 h 30').replace(/,\s*(?:à partir de\s*)?(\d{1,2}\s*h\s*\d{2})\s*$/, ', à\u00a0partir de $1');

  /* =====================================================================
     Barre latérale (injectée dans chaque écran), choix de la vue et prénom du dirigeant
     ===================================================================== */
  const NAV = [["Aujourd'hui", 'gauge', '3', 1], ['Atelier', 'wrench', '31'], ['Goulots', 'funnel'], ['Ventes', 'trend', '38'], ['Planning', 'calendar'], ['Comptes', 'building'], ['Rentabilité', 'euro', '', 0, 1]];
  const picks = (cls) => Object.keys(ROLES).map((k) => {
    const R = ROLES[k];
    return cls === 'side'
      ? '<button type="button" role="radio" class="ck-role" data-ck-role-pick="' + k + '" aria-checked="false" tabindex="-1" aria-label="' + esc(R.who + ', ' + R.what.toLowerCase()) + '">' +
        '<span class="avatar">' + esc(R.av) + '</span><span class="ck-role-t"><b>' + esc(R.who) + '</b><small>' + esc(R.what) + '</small></span>' + ico('check-circle', 'ck-role-ok') + '</button>'
      : '<button type="button" role="radio" data-ck-role-pick="' + k + '" aria-checked="false" tabindex="-1">' + esc(R.seg) + '</button>';
  }).join('');
  safe('sidebar', () => {
    $$('.screen[data-product="cockpit"]').forEach((sc) => {
      const step = +sc.dataset.step, el = $('[data-ck-side]', sc);
      if (!el) return;
      el.innerHTML =
        '<div class="ck-brand"><svg class="logo-emblem" aria-hidden="true"><use href="#logo-emblem"/></svg>' +
        '<div class="ck-brand-t"><svg class="logo-word" role="img" aria-label="Modena"><use href="#logo-word"/></svg><span class="wm-os">COCKPIT</span></div></div>' +
        '<div class="ck-site"><i class="live"></i>Courbevoie · en direct</div>' +
        '<nav aria-label="Cockpit">' + NAV.map((v, k) =>
          '<button type="button" class="d-nav' + (k + 1 === step ? ' on' : '') + '" data-go="cockpit-' + (k + 1) + '"' + (k + 1 === step ? ' aria-current="page"' : '') + '>' +
          ico(v[1]) + v[0] + (v[2] ? '<span class="ck-nav-n' + (v[3] ? ' ck-nav-n--hot' : '') + '">' + v[2] + '</span>' : '') +
          (v[4] ? '<span class="ck-nav-lock" data-only="garage">' + ico('lock') + '<span class="ck-sr">, réservé à la direction</span></span>' : '') + '</button>').join('') + '</nav>' +
        '<div class="ck-side-foot"><div class="ck-layer">' + ico('layers') + "<span><b>Au-dessus de votre outil</b>Planning, atelier, réservations, catalogue, fiches d'étapes</span></div>" +
        '<div class="ck-who"><p class="ck-who-l" id="ck-who-' + step + '">Vue du Cockpit</p>' +
        '<div class="ck-roles" role="radiogroup" aria-labelledby="ck-who-' + step + '">' + picks('side') + '</div></div></div>';
      /* Mode compact (barre latérale masquée) : le même choix, en haut à droite de l'écran, et en tête au clavier */
      const main = $('.d-main', sc), c = document.createElement('div');
      c.className = 'ck-roles-c';
      c.innerHTML = '<span aria-hidden="true">Vue</span><div class="seg" role="radiogroup" aria-label="Vue du Cockpit">' + picks('seg') + '</div>';
      main.prepend(c);
    });
    $$('[data-ck-boss]').forEach((n) => { n.textContent = BOSS; });
    applyRole();
    const hot = () => { const n = toTake(); $$('.ck-nav-n--hot').forEach((b) => { b.textContent = n; b.style.visibility = n ? '' : 'hidden'; }); };
    watch(hot);
    hot();
  });
  MO.onEnter('cockpit', '*', applyRole);

  /* =====================================================================
     1 · Aujourd'hui : le point du jour, par site, puis trois décisions
     ===================================================================== */
  safe('aujourd\'hui', () => {
    const root = screen(1), notifHost = $('#ck-notif-host'), decCount = $('#ck-dec-count'), lead = $('#ck-lead'), oldest = lead.parentElement.lastElementChild;
    const pdj = $('#ck-pdj'), pdjSub = $('#ck-pdj-s'), pdjChip = $('#ck-pdj-chip');
    /* Hier, lundi 14, à Courbevoie : d'où viennent les 14 demandes */
    const CANAL = [['Téléphone', 5], ['Site web', 3], ['WhatsApp', 3], ['E-mail', 1], ['Recommandation', 1], ['Comptes pros', 1]];
    /* Projection : cinq sites pour montrer la comparaison. Tous les chiffres sont fictifs, ceux de Courbevoie compris ;
       la première ligne est le site qui existe, les quatre autres sont une hypothèse (tirets).
       [site, demandes, dont curieux, clients venus, panier moyen, prestations faites, encaissées, canal principal] */
    const SITES = [
      ['Courbevoie', 14, 4, 9, 1386, 11, 9, 'Téléphone'],
      ['Site 2', 11, 3, 7, 1120, 9, 8, 'Site web'],
      ['Site 3', 9, 2, 6, 980, 7, 7, 'WhatsApp'],
      ['Site 4', 16, 6, 10, 1510, 12, 10, 'Téléphone'],
      ['Site 5', 6, 1, 4, 860, 5, 4, 'Recommandation'],
    ];
    function renderPdj() {
      const all = ck().site === 'all';
      pdjChip.hidden = !all;
      pdjSub.textContent = fr(all ? 'Hier, lundi 14 décembre · Tous les chiffres sont fictifs, Courbevoie compris' : 'Hier, lundi 14 décembre, et ce matin à 8 h 12');
      $$('#ck-sites [role="radio"]', root).forEach((b) => {
        const on = b.dataset.site === ck().site;
        b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      });
      if (all) { // rôles écrits en toutes lettres : au téléphone le tableau devient des fiches (display:grid), et les perdrait
        pdj.innerHTML = '<table class="ck-proj" role="table"><caption class="ck-sr">Point du jour d\'hier, par site. Tous les chiffres sont fictifs, Courbevoie compris.</caption><thead role="rowgroup"><tr role="row">' +
          '<th role="columnheader" scope="col">Site</th><th role="columnheader" scope="col">Demandes</th><th role="columnheader" scope="col">dont curieux</th><th role="columnheader" scope="col">Clients venus</th>' +
          '<th role="columnheader" scope="col" data-only="direction">Panier moyen</th><th role="columnheader" scope="col">Prestations faites</th><th role="columnheader" scope="col">encaissées</th><th role="columnheader" scope="col">Canal principal</th></tr></thead><tbody role="rowgroup">' +
          SITES.map((g, i) => '<tr role="row" class="' + (i ? 'is-more' : 'is-first') + ' ck-in" style="--i:' + i + '"><th role="rowheader" scope="row">' + (i ? '' : ico('pin')) + esc(g[0]) + '</th>' +
            '<td role="cell">' + g[1] + '</td><td role="cell">' + g[2] + '</td><td role="cell">' + g[3] + '</td><td role="cell" data-only="direction">' + fmt(g[4]) + N + '€</td><td role="cell">' + g[5] + '</td><td role="cell">' + g[6] + '</td><td role="cell">' + esc(g[7]) + '</td></tr>').join('') +
          '</tbody></table>';
        return;
      }
      const max = CANAL[0][1];
      /* data-k nomme chaque case (l : libellé, v : hier, t : aujourd'hui, 1 à 4 : la grandeur, lc : libellé du canal) :
         le mode lecture les range en tuiles sans compter les enfants (cockpit.lecture-1.css) */
      pdj.innerHTML = '<div class="ck-pdj-g">' +
        '<span></span><span class="ck-pdj-l" data-k="l1">Demandes</span><span class="ck-pdj-l" data-k="l2">Clients venus</span><span class="ck-pdj-l" data-k="l3">Panier moyen</span><span class="ck-pdj-l" data-k="l4">Prestations faites</span>' +
        '<span class="ck-pdj-l" data-k="lc">' + t("Canal des 14 demandes d'hier") + '</span>' +
        '<span class="ck-pdj-k">Hier</span>' +
        '<div class="ck-pdj-v" data-k="v1"><b data-pdj-n="14">14</b><span>dont 4 curieux</span></div>' +
        '<div class="ck-pdj-v" data-k="v2"><b data-pdj-n="9">9</b><span>6 sur rendez-vous</span></div>' +
        '<div class="ck-pdj-v" data-k="v3"><b>' + fin('<span data-pdj-n="1386">' + fmt(1386) + '</span>' + N + '€') + '</b><span>sur 9 encaissements</span></div>' +
        '<div class="ck-pdj-v" data-k="v4"><b data-pdj-n="11">11</b><span>dont 5 en esthétique</span><span>9 encaissées</span></div>' +
        '<ul class="ck-canal" aria-label="' + esc(CANAL.map((c) => c[0] + ' ' + c[1]).join(', ')) + '">' + CANAL.map((c, i) =>
          '<li><span>' + esc(c[0]) + '</span><i style="--k:' + (c[1] / max).toFixed(3) + ';--i:' + i + '"></i><b>' + c[1] + '</b></li>').join('') + '</ul>' +
        '<span class="ck-pdj-k ck-pdj-k--t">' + t("Aujourd'hui") + '</span>' +
        '<span class="ck-pdj-t" data-k="t1">3 depuis minuit</span><span class="ck-pdj-t" data-k="t2">7 attendus</span>' +
        '<span class="ck-pdj-t" data-k="t3">' + fin(t('3 180 €, 1' + N + 'paiement')) + '</span><span class="ck-pdj-t" data-k="t4">4 restitutions prévues</span>' +
        '</div>';
      $$('[data-pdj-n]', pdj).forEach((n) => count(n, parseFloat(n.dataset.pdjN), {}));
    }
    root.addEventListener('click', (e) => {
      const s = e.target.closest('[data-site]');
      if (s && s.dataset.site !== ck().site) { ck().site = s.dataset.site; renderPdj(); }
    });

    /* Décision : [état, détail, message, puis pour une décision encore en attente de réponse : 'n' (état neutre) et l'icône du message] */
    const DONE = {
      slot: ['Accord à recueillir', THU_ASK + '. M. Darmon reçoit une nouvelle date pour la MC20, jeudi 24.', THU_SENT, 'n', 'send'],
      shift: ['Clients prévenus', 'G63 rendue mercredi 23, MC20 jeudi 24. M. Ruiz et M. Darmon ont leur nouvelle date.', 'G63 reportée à mercredi 23, MC20 à jeudi 24. M. Ruiz et M. Darmon sont prévenus par SMS.'],
      invite: ['Invitation envoyée', "M. Delacroix reçoit trois créneaux pour venir voir et toucher les films à l'atelier.", 'Invitation envoyée à M. Delacroix : trois créneaux pour venir voir les films.'],
      call: ['Appel confié', 'Sarah D. appelle M. Delacroix à 10 h, fiche du devis ouverte.', 'Appel planifié à 10 h pour Sarah D.'],
      sign: ['Contrat signé', 'LuxDrive Location reçoit ses accès au portail et sa grille de tarifs.', 'Contrat signé. LuxDrive Location reçoit ses accès.'],
      relay: ['Transmis à la direction', BOSS + ' reçoit le contrat LuxDrive à signer, avec la grille de tarifs.', 'Contrat transmis à ' + BOSS + ' pour signature.'],
    };
    /* Ce que chaque bouton écrit dans l'état partagé, et ce que « Annuler » y remet */
    const WRITE = { slot: { jeudi: 'soir' }, shift: { jeudi: 'report' }, invite: { ppf: 'invite' }, call: { ppf: 'call' }, sign: { signe: true }, relay: { transmis: true } };
    const ERASE = { slot: { jeudi: '' }, shift: { jeudi: '' }, invite: { ppf: '' }, call: { ppf: '' }, sign: { signe: false }, relay: { transmis: false } };
    const rowOf = (k) => $('[data-dec="' + k + '"]', root), chipA = $('#ck-thu-chip'), chipB = $('.chip--warn', rowOf('b')), chipC = $('.chip--ok', rowOf('c'));
    const luxT = $('.ck-dec-t', rowOf('c')), luxP = $('#ck-lux-p'), LUX = [luxT.innerHTML, luxP.innerHTML];
    /* L'écran suit l'état : une décision s'affiche de la même façon, qu'elle vienne d'ici, des Ventes, du Planning ou des Comptes */
    function draw() {
      const n = toTake(), v = roleOf(), ok = ck().fourchette;
      decCount.className = 'chip ' + (n ? 'chip--solid' : 'chip--ok');
      put(decCount, n ? n + ' à prendre' : ico('check-circle') + 'Décisions prises');
      Object.keys(TAKEN).forEach((k) => {
        const act = TAKEN[k](), d = DONE[act], row = rowOf(k);
        row.classList.toggle('is-done', !!act);
        /* La responsable du garage lit la signature de la direction, elle ne l'annule pas */
        put($('.ck-dec-done', row), !act ? '' : state(d[3] || 'ok', d[0]) + '<span>' + t(d[1]) + '</span>' +
          (act === 'sign' && v === 'garage' ? '' : '<button type="button" class="ck-link" data-undo>Annuler</button>'));
      });
      /* Une alerte réglée redevient neutre : « 6 véhicules pour 4 créneaux » quitte le rouge, « Sans réponse depuis 3 jours » l'ambre.
         Le contrat signé se lit dans le titre, la phrase et la pastille de sa ligne. */
      chipA.classList.toggle('chip--bad', !thuOf());
      chipB.classList.toggle('chip--warn', !ck().ppf);
      put(luxT, ck().signe ? t('LuxDrive Location, contrat signé') : LUX[0]);
      put(luxP, ck().signe ? t("Le contrat est signé ; ses tarifs et ses accès au portail partent aujourd'hui.") : LUX[1]);
      put(chipC, ico('doc-check') + t(ck().signe ? 'Contrat signé' : ck().transmis && v !== 'garage' ? 'Transmis par Sarah D.' : 'Contrat prêt'));
      /* Fourchette confirmée dans les Ventes : la ligne du devis le dit à son tour */
      put($('.ck-fi', lead), ico(ok ? 'check' : 'zap'));
      put($('b', lead), ok ? 'Fourchette confirmée' : 'Nouveau devis web');
      put($('time', lead), t(ok ? "à l'instant" : 'il y a 2 min'));
    }
    watch(draw);
    const ov = overlay(1, $('#ck-veil-1'), $('#ck-modal-1'));
    once(root, '[data-act],[data-undo]', '.ck-dec-row');
    /* premier bouton visible : dans la vue garage, « Lire et signer » (data-only="direction") est caché et « Transmettre » le remplace */
    const firstAct = (row) => $$('.ck-dec-act .btn', row).find((n) => n.getClientRects().length);
    const decide = (act, row, had) => {
      const d = DONE[act];
      set(WRITE[act]);
      MO.toast(ico(d[4] || 'check-circle') + '<span>' + t(d[2]) + '</span>');
      const u = $('[data-undo]', row);
      if (u && had) u.focus({ preventScroll: true });   // le bouton disparaît : le focus passe à « Annuler »
    };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b) {
        const act = b.dataset.act, row = b.closest('.ck-dec-row');
        dropNotif();   // un seul message à la fois : le retour de la décision remplace la notification
        if (act === 'account') { set({ comptes: 'pros' }); MO.go('cockpit-6'); showAccount('LuxDrive Location'); return; }
        if (act === 'sign') { ov.open(contract(), b); return; }
        decide(act, row, document.activeElement === b);
        return;
      }
      if (e.target.closest('[data-signer]')) { ov.close(true); decide('sign', rowOf('c'), true); return; }
      const u = e.target.closest('[data-undo]');
      if (u) {
        const row = u.closest('.ck-dec-row');
        set(ERASE[TAKEN[row.dataset.dec]()]); unsay();
        const first = firstAct(row);
        if (first) first.focus({ preventScroll: true });
      }
    });

    $$('[data-ck-cd]', root).forEach((n) => { n.textContent = fr(inTime(n.dataset.ckCd)); });

    /* La notification se pose dans une région role="status", présente et vide dès l'entrée : elle est annoncée.
       Retirée alors qu'elle a le focus, elle le rend à la même ligne du fil « En direct ». */
    let notif = null;
    dropNotif = () => {
      if (!notif) return;
      if (notif.contains(document.activeElement)) {
        lead.focus({ preventScroll: true });
        /* lecteur compact : la ligne qui reprend le focus remonte au-dessus du bas fondu */
        const vp = document.getElementById('viewport');
        if (vp && vp.closest('.player.is-compact') && lead.matches(':focus-visible')) {
          const p = lead.getBoundingClientRect(), v = vp.getBoundingClientRect(), d = Math.max(0, p.bottom - v.bottom + 52);
          if (d) vp.scrollBy({ top: d });
        }
      }
      notif.remove(); notif = null;
    };
    /* Un message est déjà affiché (décision, changement de vue), ou le contrat est ouvert : la notification attend qu'il soit parti */
    function arrive() {
      if (ov.isOpen() || $('.device.is-on .toast')) { MO.later(arrive, 300); return; }
      notif = document.createElement('button');
      notif.type = 'button'; notif.className = 'ck-notif'; notif.dataset.go = 'cockpit-4';
      notif.innerHTML = '<span class="ck-fi">' + ico('zap') + '</span><b>Nouveau devis web</b><span>Porsche 911 Carrera S</span><span class="ck-notif-x">' + t('· 1 850 – 2 150 €') + '</span><time>' + t('il y a 2 min') + '</time>';
      notifHost.appendChild(notif);
      MO.later(() => { if (notif) notif.classList.add('out'); }, 5200);
      MO.later(dropNotif, 5600);
    }
    /* Mode lecture : les commandes de la tête (la pastille de l'atelier, « Voir l'atelier ») repoussaient les chiffres : elles ferment
       la page, sous l'atelier du jour (restitutions, fil en direct). Ce sont les mêmes éléments, déplacés, quels qu'ils soient :
       l'ordre du clavier et de la lecture à voix haute reste celui de l'écran. Hors du mode lecture ils sont à leur place. */
    const tete = $('.ck-head-r', root), prises = Array.from(tete.children);
    let pied = null;
    function seat() {
      if (reading() === !!pied) return;
      const f = document.activeElement;
      if (pied) {
        tete.append(...prises);
        pied.remove(); pied = null;
      } else {
        pied = document.createElement('div');
        pied.className = 'ck-atl';
        pied.append(...prises);
        $('.ck-today', root).appendChild(pied);
      }
      if (prises.includes(f)) f.focus({ preventScroll: true });
    }
    onWidth(1, seat);
    MO.onEnter('cockpit', 1, seat);
    MO.onEnter('cockpit', 1, () => {
      dropNotif();
      renderPdj();
      /* Le nouveau devis entre en haut du fil, le plus ancien en sort : le fil garde trois lignes et ne déborde jamais de sa carte.
         Il n'arrive qu'une fois : en revenant sur l'écran, on le trouve à sa place, sans nouvelle notification. */
      const soon = !ck().arrive && !ck().fourchette;
      lead.classList.toggle('is-wait', soon); lead.classList.remove('is-in'); oldest.classList.toggle('is-out', !soon);
      if (soon) MO.later(() => {
        ck().arrive = true;
        lead.classList.remove('is-wait'); lead.classList.add('is-in'); oldest.classList.add('is-out');
        arrive();
      }, 2000);
    });
    MO.onLeave('cockpit', 1, dropNotif);
    renderPdj();
    draw();
  });

  /* =====================================================================
     2 · Atelier : vos états, et le flux par prestation
     ===================================================================== */
  /* Personne n'est attaché à une cabine : on tourne. Les initiales disent qui s'occupe du véhicule à cette étape, d'après sa case
     au Planning ; la fiche dit s'il l'a en main ou si c'est à suivre (doing). */
  const TEAM = { KB: 'Karim B.', TR: 'Thomas R.', LM: 'Lucas M.', SA: 'Sofiane A.', JP: 'Julien P.', MK: 'Mehdi K.', YT: 'Yanis T.', IB: 'Inès B.', SD: 'Sarah D.' };
  /* Blocage : [étiquette, titre, détail, action, message] */
  const BLOCK = {
    devis: ['Attente devis', "Devis à établir après examen à l'atelier", 'Véhicule examiné ce matin, dès 8 h. Le chiffrage part avant midi.', 'Prévenir M. Lefèvre : devis avant midi', 'M. Lefèvre est prévenu : son devis part avant midi.'],
    pieces: ['Attente pièces', 'Aile avant gauche en commande', 'Livraison du fournisseur annoncée jeudi matin.', 'Relancer le fournisseur', 'Fournisseur relancé. Réponse attendue avant midi.'],
    accord: ['Attente client', 'Supplément de 380 € à valider', "Ancienne réparation trouvée au ponçage, à reprendre avant l'apprêt. Lien d'accord envoyé hier à 16 h 10.", "Renvoyer le lien d'accord", "Lien d'accord renvoyé par SMS."],
  };
  /* Véhicule : [étape, marque, modèle, plaque, client, par qui, temps avant restitution, état, échéance, blocage, dossier, h vendues, h passées, commentaire]
     Rendu aujourd'hui : le temps restant se calcule de l'heure promise (live), il reste vide ici.
     Pas de marge par dossier : la rentabilité approchée se lit par prestation, avec sa méthode, à l'écran 7.
     La dernière étape, « Restitution », réunit les véhicules terminés, prêts à rendre. */
  const FLOWS = [
    { id: 'car', tab: 'Carrosserie-peinture', full: 'Carrosserie-peinture',
      stages: [['Réception', 4], ['Démontage', 3], ['Tôlerie', 4], ['Préparation', 3], ['Peinture', 4], ['Remontage', 3], ['Finition et contrôle', 3], ['Restitution', 4]],
      cars: [
        [0, 'Porsche', 'Taycan 4S', 'GK-207-RM', 'Mme Aubry', 'TR', 'J-7', 'ok', 'mar. 22', '', 1247],
        [0, 'Aston Martin', 'DB11', 'FT-914-QA', 'M. Lefèvre', 'KB', 'J-8', 'ok', 'mer. 23', 'devis', 1246],
        [1, 'BMW', 'BMW M3', 'GA-655-LD', 'M. Benali', 'TR', 'J-6', 'ok', 'lun. 21', '', 1244, 26, 2, "À l'heure, sans la demi-journée d'avance : peinture samedi matin, remontage lundi."],
        [1, 'Lamborghini', 'Urus', 'GD-038-XP', 'Mme Vidal', 'LM', 'J-6', 'ok', 'lun. 21', '', 1243],
        [2, 'Mercedes-AMG', 'AMG G63', 'FZ-771-BN', 'M. Ruiz', 'TR', 'J-3', 'warn', 'ven. 18', '', 1235, 24, 14, 'À risque : les cabines de peinture sont saturées jeudi.'],
        [2, 'Ferrari', 'F8 Tributo', 'GB-420-SV', 'M. Santoni', 'LM', 'J-6', 'ok', 'lun. 21', 'pieces', 1240],
        [2, 'Audi', 'RS Q8', 'GH-116-TC', 'Flotte Altéa', 'LM', 'J-3', 'ok', 'ven. 18', '', 1239],
        [2, 'Land Rover', 'Range Rover', 'GC-892-HF', 'Mme Castel', 'LM', 'J-6', 'ok', 'lun. 21', '', 1242],
        [3, 'Porsche', '911 Turbo S', 'GE-303-ZK', 'M. Marchetti', 'MK', 'J-2', 'ok', 'jeu. 17', '', 1236],
        [3, 'Maserati', 'MC20', 'GF-518-WY', 'M. Darmon', 'MK', 'J-3', 'warn', 'ven. 18', 'accord', 1238, 36.5, 12.5, 'À risque : accord client en attente, puis cabines saturées jeudi.'],
        [3, 'Tesla', 'Model S', 'GJ-044-NE', 'Mme Perrin', 'MK', 'J-3', 'ok', 'ven. 18', '', 1241],
        [4, 'Ferrari', 'Roma', 'GD-750-PL', 'M. Lemaire', 'SA', 'J-1', 'warn', 'mer. 16', '', 1231, 31, 28.5, 'À risque : vernis ce matin, remontage et contrôle demain.'],
        [4, 'Bentley', 'Bentayga', 'FY-282-GM', 'M. Okafor', 'SA', 'J-2', 'ok', 'jeu. 17', '', 1233],
        [4, 'Porsche', 'Cayenne GTS', 'GG-609-DA', 'Groupe Étoile', 'JP', 'J-2', 'ok', 'jeu. 17', '', 1234],
        [4, 'BMW', 'X5 M', 'GH-375-RB', 'VTC Prestige', 'JP', 'J-3', 'ok', 'ven. 18', '', 1237],
        [4, 'Aston Martin', 'Vantage', 'GA-198-JS', 'M. Koenig', 'JP', 'J-2', 'warn', 'jeu. 17', '', 1224, null, null, "À risque : en file d'attente pour une cabine."],
        [4, 'Maserati', 'Levante', 'FX-830-CV', 'Mme Tran', 'SA', 'J-3', 'ok', 'ven. 18', '', 1225],
        [5, 'Lamborghini', 'Huracán EVO', 'GB-961-MT', 'M. Elbaz', 'TR', 'J-1', 'ok', 'mer. 16', '', 1230],
        [5, 'Alpine', 'A110 S', 'GK-052-FH', 'Mme Girard', 'LM', 'J-1', 'ok', 'mer. 16', '', 1232],
        [6, 'Mercedes-AMG', 'AMG GT', 'FW-447-KX', 'M. Vasseur', 'KB', 'Retard 1 j', 'bad', 'hier', '', 1227, 19.5, 31, "En retard : reprise peinture. Restitution reportée à aujourd'hui, 17 h 30."],
        [6, 'Jaguar', 'F-Type R', 'GC-215-YN', 'M. Garnier', 'KB', '', 'warn', '16 h 30', '', 1228, null, null, 'À risque : contrôle final à faire avant 16 h 30.'],
        [7, 'Maserati', 'Ghibli', 'GE-674-BP', 'Mme Royer', 'SD', '', 'ok', '10 h 30', '', 1226],
        [7, 'Audi', 'RS6 Avant', 'FV-139-HL', 'M. Haddad', 'SD', '', 'ok', '14 h 00', '', 1229, 11, 10],
      ] },
    { id: 'ppf', tab: 'PPF, covering', full: 'PPF et covering',
      stages: [['Réception', 2], ['Décontamination', 2], ['Découpe des films', 2], ['Pose', 2], ['Séchage et finitions', 2], ['Restitution', 3]],
      cars: [
        [0, 'Land Rover', 'Range Rover Sport', 'GM-045-TZ', 'Prestige Rent Étoile', 'IB', 'J-4', 'ok', 'sam. 19', '', 1222],
        [2, 'Porsche', '911 GT3', 'GK-733-VD', 'M. Castelli', 'IB', 'J-3', 'ok', 'ven. 18', '', 1221],
        [3, 'Rolls-Royce', 'Ghost', 'GL-501-AR', 'M. Brunel', 'IB', 'J-2', 'ok', 'jeu. 17', '', 1218, 32, 19],
        [5, 'Mercedes-AMG', 'AMG SL 63', 'GH-290-QE', 'Mme Weber', 'SD', 'J-1', 'ok', 'mer. 16', '', 1216],
      ] },
    { id: 'cer', tab: 'Céramique', full: 'Céramique',
      stages: [['Réception', 2], ['Décontamination', 2], ['Polissage', 2], ['Application', 1], ['Séchage', 2], ['Restitution', 3]],
      cars: [
        [2, 'BMW', 'BMW M5', 'GJ-642-SB', 'M. Petit', 'YT', 'J-2', 'ok', 'jeu. 17', '', 1217],
        [2, 'Aston Martin', 'DBX', 'GK-377-LN', 'Mme Morel', 'YT', 'J-1', 'ok', 'mer. 16', '', 1215],
        [3, 'Ferrari', 'Purosangue', 'GL-118-CM', 'M. Almeida', 'YT', 'J-1', 'ok', 'mer. 16', '', 1220],
      ] },
    { id: 'jan', tab: 'Jantes', full: 'Rénovation des jantes',
      stages: [['Réception', 2], ['Dépose', 2], ['Chez le partenaire', 2], ['Remontage', 2], ['Restitution', 3]],
      cars: [[2, 'Porsche', 'Macan GTS', 'GJ-905-HK', 'M. Roche', 'KB', 'J-3', 'ok', 'ven. 18', '', 1214]] },
  ];
  /* Vos états (un exemple : les vôtres seront repris de votre outil), tenus à jour par les tablettes de l'Atelier :
     sur place sans être commencé, hors du garage. Sur place : [état, étiquette, depuis quand, ce qui suit] ; la bande des états
     en tire l'attente la plus longue. Chacune de ces trois voitures a sa case aujourd'hui au Planning. */
  const SITU = {
    1247: ['wait', 'Pas commencé', 'depuis hier, 17 h 40', 'Démontage à 14 h.'],
    1246: ['wait', 'Pas commencé', 'depuis hier, 9 h 00', 'Devis à établir.'],
    1222: ['wait', 'Pas commencé', 'depuis 8 h 05', "Remis à l'équipe, décontamination à 14 h."],
    1214: ['out', 'Hors du garage', 'Jantes chez le partenaire, retour jeudi matin.'],
  };
  const DUE = { 'mer. 16': 'Mercredi 16 décembre', 'jeu. 17': 'Jeudi 17 décembre', 'ven. 18': 'Vendredi 18 décembre', 'sam. 19': 'Samedi 19 décembre', 'lun. 21': 'Lundi 21 décembre', 'mar. 22': 'Mardi 22 décembre', 'mer. 23': 'Mercredi 23 décembre', 'jeu. 24': 'Jeudi 24 décembre' };
  const TODAY = 'mar. 15';
  const fullName = (c) => c[1] + ' ' + c[2].replace(/^(AMG|BMW) /, '');
  const short = (c) => c[2].replace(/^(AMG|BMW) (?=[A-Z]\d)/, '');   // « G63 », « M5 »
  /* Ce que la décision du jeudi change à la G63 et à la MC20, partout où on les lit : cartes, fiches et compteurs de l'Atelier,
     restitutions du Planning. Reportées, elles attendent leur cabine dans la cour (Atelier, lundi 21, écrans 1 et 8 : REPORTEES dans
     atelier.parc-1-calcul.js) : la G63 y passe mardi à 14 h, la MC20 mercredi à 9 h. [temps avant restitution, état, échéance, commentaire] */
  const MOVED = {
    1235: {
      soir: ['J-3', 'warn', 'ven. 18', "À risque tant qu'aucun peintre n'a répondu : passage du soir proposé jeudi, de 18 h à 21 h 30."],
      report: ['J-8', 'ok', 'mer. 23', 'Restitution reportée à mercredi 23 : M. Ruiz a sa nouvelle date. Cabine mardi après-midi, remontage mercredi matin.'],
    },
    1238: {
      soir: ['J-9', 'ok', 'jeu. 24', 'Restitution reportée à jeudi 24 : M. Darmon a sa nouvelle date. Son accord sur le supplément reste attendu.'],
      report: ['J-9', 'ok', 'jeu. 24', 'Restitution reportée à jeudi 24 : M. Darmon a sa nouvelle date. Son accord sur le supplément reste attendu.'],
    },
  };
  const live = (c) => {
    const m = (MOVED[c[10]] || {})[thuOf()], d = c.slice();
    if (m) { d[6] = m[0]; d[7] = m[1]; d[8] = m[2]; d[13] = m[3]; }
    else if (!c[6]) d[6] = inTime(c[8]);   // rendu aujourd'hui : « dans 2 h 18 », comme sur « Aujourd'hui »
    return d;
  };
  const carsOf = (f) => f.cars.map(live);
  /* Ce que le Planning sait d'une voiture : sa prochaine demi-journée, et celle où elle sera prête. Posé avec les cases (section 5) :
     une fiche de l'Atelier et le Planning ne peuvent pas dire deux choses différentes. */
  let planOf = () => ({ next: null, ready: null });
  const START = ['35 min', '1 h 10', '50 min', '2 h 20', '25 min', '1 h 45', '40 min', '3 h 05', '1 h 20'];

  safe('atelier', () => {
    const root = screen(2), board = $('#ck-board'), tabs = $('#ck-flows'), filterEl = $('#ck-filter'), legend = $('#ck-legend'), band = $('#ck-states');
    const ov = overlay(2, $('#ck-veil-2'), $('#ck-drawer-2'));
    const flowOf = () => FLOWS.find((f) => f.id === ck().flux) || FLOWS[0];
    let flow = flowOf(), cars = carsOf(flow), open = null;   // l'onglet affiché, ses voitures, celle dont la fiche est ouverte
    /* La légende de l'en-tête et la bande des états comptent tout le garage ; le filtre compte l'onglet affiché. */
    function totals() {
      const all = { ok: 0, warn: 0, bad: 0 }, st = { wait: 0, out: 0, done: 0, run: 0 }, here = [];
      FLOWS.forEach((f) => carsOf(f).forEach((c) => {
        all[c[7]]++;
        const S = SITU[c[10]];
        st[S ? S[0] : c[0] === f.stages.length - 1 ? 'done' : 'run']++;
        if (S && S[0] === 'wait') {
          const p = /(\d+) h (\d+)/.exec(S[2]);
          here.push([+p[1] * 60 + +p[2] - (/hier/.test(S[2]) ? 1440 : 0), short(c), S[2]]);
        }
      }));
      here.sort((a, b) => a[0] - b[0]);   // le plus ancien d'abord
      legend.innerHTML = '<span class="ck-hs">Temps avant restitution</span>' +
        '<span class="chip">' + ico('check-circle', 'ck-ic-ok') + all.ok + " à l'heure</span>" +
        '<span class="chip chip--warn">' + ico('clock') + all.warn + ' à risque</span>' +
        '<span class="chip chip--bad">' + ico('alert') + all.bad + ' en retard</span>';
      band.innerHTML = [
        ['calendar', "Attendus aujourd'hui", 3, '9 h 30, 11 h 00, 14 h 00', 'Range Rover Velar, céramique, à 9 h 30 ; Porsche Cayenne Coupé, rénovation des jantes, à 11 h 00 ; BMW M4, lavage essentiel, à 14 h 00'],
        ['clock', 'Sur place, pas commencés', st.wait, 'le 1er ' + here[0][2], 'le plus ancien : ' + here.map((x) => x[1] + ', ' + x[2]).join(' ; ')],
        ['wrench', 'En cours', st.run, (all.warn + all.bad) + ' à surveiller', all.warn + ' à risque, ' + all.bad + ' en retard'],
        ['truck', 'Hors du garage', st.out, 'retour jeudi', 'jantes du Macan GTS chez le partenaire, retour jeudi'],
        ['check-circle', 'Terminés', st.done, 'prêts à rendre', 'prêts à rendre'],
        ['key', 'Rendus', 0, '4 prévus', 'aucun pour l\'instant, 4 restitutions prévues aujourd\'hui'],
      ].map((s, i) => '<div class="ck-state ck-in" style="--i:' + i + '" title="' + esc(fr(s[4])) + '"><span class="ck-state-l">' + ico(s[0]) + t(s[1]) + '</span>' +
        '<span class="ck-state-v"><b>' + s[2] + '</b><span aria-hidden="true">' + t(s[3]) + '</span><span class="ck-sr">' + t(', ' + s[4]) + '</span></span></div>').join('');
    }

    function card(c, k) {
      const S = SITU[c[10]];
      return '<button type="button" class="ck-car ck-in' + (c[7] !== 'ok' ? ' ck-car--' + c[7] : '') + '" style="--i:' + k + '" data-car="' + cars.indexOf(c) + '" aria-label="' +
        esc(fullName(c) + ', ' + c[4] + ', ' + c[6] + ', ' + ETA[c[7]][1] + (S ? ', ' + S[1].toLowerCase() : '')) + '">' +
        '<span class="ck-car-m">' + esc(c[2]) + '</span>' +
        /* Client et personne qui a le véhicule en main ; la plaque est dans la fiche. */
        '<span class="ck-car-c"><span>' + t(c[4]) + '</span><span class="ck-av" title="' + TEAM[c[5]] + '">' + c[5] + '</span></span>' +
        /* L'échéance complète le compte à rebours en jours ; le jour même, la pastille suffit (l'heure est dans la fiche). */
        '<span class="ck-car-e">' + pill(c[7], c[6]) + (/^J-/.test(c[6]) ? '<span class="ck-due">' + t(c[8]) + '</span>' : '') + '</span>' +
        (c[9] ? '<span class="ck-lock">' + ico('lock') + BLOCK[c[9]][0] + '</span>'
          : S ? '<span class="ck-lock ck-lock--' + S[0] + '">' + ico(S[0] === 'out' ? 'truck' : 'clock') + S[1] + '</span>' : '') + '</button>';
    }
    function render() {
      flow = flowOf(); cars = carsOf(flow);
      const n = { ok: 0, warn: 0, bad: 0 }, filter = ck().filtre;
      cars.forEach((c) => { n[c[7]]++; });
      const blocked = cars.filter((c) => c[9]).length;
      tabs.innerHTML = FLOWS.map((f) => '<button type="button" role="tab" class="ck-tab' + (f === flow ? ' on' : '') + '" aria-selected="' + (f === flow) + '" tabindex="' + (f === flow ? 0 : -1) + '" data-flow="' + f.id + '" aria-label="' + esc(f.tab) + ', ' + f.cars.length + ' véhicule' + (f.cars.length > 1 ? 's' : '') + '">' + esc(f.tab) + '<b>' + f.cars.length + '</b></button>').join('');
      filterEl.innerHTML = [['all', 'Tous', cars.length], ['watch', 'À surveiller', n.warn + n.bad], ['block', 'Bloqués', blocked]].map((f) =>
        '<button type="button" data-f="' + f[0] + '" class="' + (filter === f[0] ? 'on' : '') + '" aria-pressed="' + (filter === f[0]) + '" aria-label="' + f[1] + ', ' + f[2] + '">' + f[1] + '<b>' + f[2] + '</b></button>').join('');
      board.classList.toggle('ck-board--wide', flow.stages.length < 8);
      board.innerHTML = flow.stages.map((s, k) => {
        const mine = cars.filter((c) => c[0] === k), jam = mine.length > s[1];
        let h = '<section class="ck-colm' + (jam ? ' ck-colm--jam' : '') + '" aria-label="' + esc(s[0]) + '"><div class="ck-colm-h"><div class="ck-colm-t"><span>' + esc(s[0]) + '</span>' +
          (jam ? '<span class="ck-jam">' + ico('alert') + 'Goulot</span>' : '') + '</div><div class="ck-colm-c"><span>' + mine.length + '/' + s[1] + '</span>' +
          '<div class="meter"><i style="--v:' + Math.min(100, mine.length / s[1] * 100) + '%"></i></div></div></div>';
        mine.forEach((c, j) => {
          if (jam && j === s[1]) h += '<div class="ck-queue">' + "File d'attente" + N + '· ' + (mine.length - s[1]) + '</div>';
          h += card(c, k);
        });
        if (!mine.length) h += '<div class="ck-none">Aucun véhicule</div>';
        return h + '</section>';
      }).join('');
      places(); silhouette();
      dim();
    }
    /* Mode lecture : le mur montre aussi les places libres d'une étape, une case en pointillé chacune (« 2/4 », deux cases).
       « Aucun véhicule » est la première. Aux tailles figées, rien n'est ajouté. */
    function places() {
      $$('.ck-slot', board).forEach((n) => n.remove());
      if (!reading()) return;
      $$('.ck-colm', board).forEach((col, k) => {
        for (let i = Math.max(1, cars.filter((c) => c[0] === k).length); i < flow.stages[k][1]; i++) {
          const e = document.createElement('i');
          e.className = 'ck-slot'; e.setAttribute('aria-hidden', 'true');
          col.appendChild(e);
        }
      });
    }
    /* Mode lecture, au téléphone : une étape y fait une bande, et le goulot serait loin sous le pli. Le mur est donc d'abord montré de
       loin, un trait par véhicule, un trait éteint par place libre ; le goulot dépasse et se nomme. Un appui mène à l'étape. Sans objet
       pour les prestations de cinq ou six étapes, courtes, ni aux tailles figées. */
    function silhouette() {
      const old = $('.ck-map', root);
      if (old) old.remove();
      if (!reading() || flow.stages.length < 8) return;
      const map = document.createElement('div');
      map.className = 'seg ck-map'; map.setAttribute('role', 'group'); map.setAttribute('aria-label', 'Aller à une étape');
      map.innerHTML = flow.stages.map((s, k) => {
        const mine = cars.filter((c) => c[0] === k), n = mine.length, jam = n > s[1];
        return '<button type="button" data-stage="' + k + '"' + (jam ? ' class="is-jam"' : '') + ' aria-label="' +
          esc(s[0] + ', ' + n + '/' + s[1] + (jam ? ', goulot' : '')) + '"><b>' + n + '/' + s[1] + '</b>' +
          mine.map((c, j) => (jam && j === s[1] ? '<u></u>' : '') + '<i class="is-' + c[7] + '" data-v="' + cars.indexOf(c) + '"></i>').join('') +
          '<i></i>'.repeat(Math.max(0, s[1] - n)) +
          (jam ? '<span>' + esc(s[0]) + '<span class="ck-jam">' + ico('alert') + 'Goulot</span></span>' : '') + '</button>';
      }).join('');
      tabs.after(map);
    }
    function dim() {
      const filter = ck().filtre;
      $$('.ck-car', board).forEach((b) => {
        const c = cars[+b.dataset.car], v = $('.ck-map [data-v="' + b.dataset.car + '"]', root);
        b.classList.toggle('is-dim', filter === 'watch' ? c[7] === 'ok' : filter === 'block' ? !c[9] : false);
        if (v) v.classList.toggle('is-dim', b.classList.contains('is-dim'));
      });
      $$('.ck-map button', root).forEach((b) => { b.disabled = !$('[data-v]:not(.is-dim)', b); });   // le filtre a retiré cette étape
      $$('button', filterEl).forEach((b) => { b.classList.toggle('on', b.dataset.f === filter); b.setAttribute('aria-pressed', b.dataset.f === filter); });
    }
    function figures(c) {
      const i = cars.indexOf(c), n = flow.stages.length;
      const hv = c[11] != null ? c[11] : 12 + (i * 7) % 17 + (i % 2 ? 0.5 : 0);
      const ratio = [0.04, 0.16, 0.38, 0.55, 0.72, 0.86, 0.95, 1][Math.round(c[0] * 7 / (n - 1))];
      /* Pas encore commencé : aucune heure passée. */
      const hp = c[12] != null ? c[12] : SITU[c[10]] && SITU[c[10]][0] === 'wait' ? 0 : Math.round(hv * ratio * 0.97 * 2) / 2;
      return [hv, hp];
    }
    /* Deux durées : ce que prévoit l'atelier, et ce qui a été annoncé au client (plus large, par précaution).
       La règle de la date prudente : une demi-journée d'avance au moins sur l'heure annoncée (la 911 du fil rouge :
       prête vers 13 h, annoncée à partir de 17 h 30). La première durée se lit dans les cases du Planning (planOf) : elle ne
       précède jamais le dernier passage qu'il affiche ; la seconde ouvre à 17 h 30, ou à l'heure dite le jour même. */
    function twoDur(c) {
      if (c[0] === flow.stages.length - 1) return ['Prête', "prête avant l'heure annoncée"];
      const r = planOf(c).ready;
      if (!r) return ['À caler', 'pas de passage en cabine jeudi'];
      const p = /^(\d+) h (\d+)/.exec(c[8]);
      if (p) r[1] = Math.min(r[1], Math.floor((+p[1] * 60 + +p[2] - 30) / 60));   // rendue aujourd'hui : prête une demi-heure avant, au plus tard
      const at = (r[0] === TODAY ? "Aujourd'hui" : r[0]) + ', vers ' + r[1] + ' h';
      if (c[7] === 'bad') return [at, "promise hier : en retard sur l'annonce"];
      const left = r[0] === (p ? TODAY : c[8]) ? (p ? +p[1] * 60 + +p[2] : 1050) - r[1] * 60 : 1440;   // avance, en minutes
      return [at, left < 60 ? left + " min d'avance seulement"
        : left < 240 ? Math.floor(left / 60) + ' h ' + String(left % 60).padStart(2, '0') + " d'avance seulement"
        : (c[7] === 'warn' ? "si l'un des peintres accepte : " : '') + (left < 1440 ? "une demi-journée d'avance sur l'annonce" : "une journée d'avance au moins sur l'annonce")];
    }
    /* Qui a la voiture en main à cette heure-ci, d'après sa case du jour au Planning : une personne n'est « en cours » que sur une
       voiture à la fois, le reste est à suivre, et l'on dit quand. Quand la case dit autre chose que l'étape (le DBX est poli,
       son application est prévue cet après-midi), c'est elle qu'on écrit. Le démontage de la M3
       et de l'Urus a commencé lundi, à leur arrivée : jeudi, il « reprend ». */
    function doing(c) {
      const S = SITU[c[10]], st = flow.stages[c[0]], line = cars.filter((x) => x[0] === c[0]).indexOf(c), n = planOf(c).next;
      if (S && S[0] === 'wait') return 'pas commencé';
      const what = c[9] ? 'étape arrêtée' : S ? 'partenaire' : c[0] === flow.stages.length - 1 ? 'voiture prête'
        : line >= st[1] ? 'en attente de cabine' : !n ? 'à suivre' : n.k === 2 ? 'en cours'
        : (n.what && st[0].toLowerCase().indexOf(n.what.split(',')[0]) < 0 ? n.what : st[0] === 'Démontage' ? 'reprise' : 'à suivre') + ', ' + (n.k === 3 ? 'cet après-midi' : n.day);
      return TEAM[c[5]] + ' · ' + what;
    }
    /* Ce que la voiture attend et le geste qui le débloque ; fait, la fiche le dit au même endroit, sans message par-dessus */
    const she = (c) => /^Mme/.test(c[4]);
    const waitOf = (c, sent) => {
      const B = BLOCK[c[9]], l = B ? (sent ? ["C'est fait", B[4]] : [B[1], B[2]])
        : sent ? [she(c) ? 'Cliente prévenue' : 'Client prévenu', 'SMS envoyé : le point du jour sur son véhicule.']
        : ['Aucun accord en attente', (she(c) ? 'La cliente est informée' : 'Le client est informé') + " à chaque changement d'étape."];
      return (B && !sent ? ico('lock') : ico('check-circle', 'ck-ic-ok')) + '<div><b>' + t(l[0]) + '</b>' + t(l[1]) + '</div>';
    };
    const actOf = (c, sent) => { const B = BLOCK[c[9]]; return sent ? ico('check') + (B ? 'Fait' : she(c) ? 'Cliente prévenue' : 'Client prévenu') : B ? t(B[3]) : ico('msg') + 'Prévenir ' + (she(c) ? 'la cliente' : 'le client'); };
    function sheet(c, from) {
      const st = flow.stages, k = c[0], B = BLOCK[c[9]], fg = figures(c), S = SITU[c[10]], D2 = twoDur(c);
      const due = DUE[c[8]] ? DUE[c[8]] + ', à partir de 17 h 30' : c[8] === 'hier' ? 'Lundi 14 décembre, à partir de 17 h 30' : "Aujourd'hui, " + c[8];
      const left = st.length - 1 - k;
      const note = c[13] || ("À l'heure : " + (left > 1 ? left + ' étapes restantes' : left === 1 ? 'une étape restante' : 'véhicule prêt') + ', marge de sécurité tenue.');
      const start = !S ? START[(c[10] * 7) % START.length] + ' avant la première étape' : S[3] ? S[2].charAt(0).toUpperCase() + S[2].slice(1) + '. ' + S[3] : S[2];
      open = c;
      const sent = done('voiture|' + c[10]);
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">' + esc(c[1]) + N + '· dossier <span class="nocaps">MP-26-' + c[10] + '</span></p><h2 class="ck-dr-t">' + esc(c[2]) + '</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer la fiche">' + ico('x') + '</button></div>' +
        '<div class="ck-dr-id"><span class="plate plate--s"><span>' + c[3] + '</span></span><span>' + t(c[4]) + '</span><span>·</span><span>' + esc(flow.full) + '</span></div>' +
        '<div class="ck-dr-box"><div class="ck-dr-eta"><div><span>Annoncée au client</span><b>' + t(due) + '</b></div>' + pill(c[7], c[6], true) + '</div>' +
        '<div class="ck-dr-k ck-dr-k--top"><span>Prête côté atelier</span><b>' + t(D2[0]) + '</b></div>' +
        '<p class="ck-dr-sub">' + t(D2[1]) + '</p>' +
        '<div class="ck-dr-k"><span>' + (S && S[0] === 'out' ? 'Hors du garage' : 'Attente sur place') + '</span><span class="ck-dr-m">' + t(start) + '</span></div>' +
        '<p class="ck-dr-k ck-dr-k--note"><span>' + t(note) + '</span></p></div>' +
        '<ol class="ck-steps">' + st.map((s, j) => '<li class="' + (j < k ? 'done' : j === k ? 'now' : '') + '">' + esc(s[0]) +
          '<span>' + (j < k ? 'terminé' : j === k ? t(doing(c)) : j === st.length - 1 ? t(c[8] === 'hier' ? '17 h 30' : c[8]) : '') + '</span></li>').join('') + '</ol>' +
        '<div class="ck-dr-box" data-only="direction">' + (c[9] === 'devis'
          ? '<div class="ck-dr-k"><span>Heures vendues</span><b>À chiffrer</b></div>'
          : '<div class="ck-dr-k"><span>Heures passées / vendues</span><b>' + dec(fg[1]) + N + 'h / ' + dec(fg[0]) + N + 'h</b></div>' +
            '<div class="ck-hours' + (fg[1] > fg[0] ? ' is-over' : '') + '"><i style="--v:' + (Math.min(fg[0], fg[1]) / Math.max(fg[0], fg[1]) * 100).toFixed(1) + '%"></i></div>' +
            (fg[1] > fg[0] ? '<div class="ck-dr-k"><span>Temps vendu dépassé</span>' + state('bad', dec(fg[1] - fg[0]) + ' h de plus') + '</div>' : '')) + '</div>' +
        '<p class="ck-dr-lock" data-only="garage">' + ico('lock') + '<span>' + t('Heures vendues du dossier : vue direction.') + '</span></p>' +
        '<div class="ck-dr-wait" id="ck-dr-wait" aria-live="polite">' + waitOf(c, sent) + '</div>' +
        '<div class="ck-dr-f"><button type="button" class="btn ck-btn' + (B ? ' btn--primary' : '') + '" data-tell' + (sent ? ' aria-disabled="true"' : '') + '>' + actOf(c, sent) + '</button>' +
        (B ? '' : '<button type="button" class="btn ck-btn btn--ghost" data-go="cockpit-5">' + ico('calendar') + 'Voir le planning</button>') + '</div>', from);
    }
    root.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-flow]');
      if (tab) {
        const next = FLOWS.find((f) => f.id === tab.dataset.flow) || FLOWS[0];
        /* onglet déjà choisi : rien ne change (filtre, cartes, focus) */
        if (next !== flow) {
          const had = tabs.contains(document.activeElement);
          ck().flux = next.id; ck().filtre = 'all'; render();
          if (had) $('[aria-selected="true"]', tabs).focus({ preventScroll: true });   // les onglets sont refaits : le focus reste sur l'onglet choisi
        }
        return;
      }
      const f = e.target.closest('[data-f]');
      if (f) { ck().filtre = f.dataset.f; dim(); return; }
      const car = e.target.closest('[data-car]');
      if (car) { sheet(cars[+car.dataset.car], car); return; }
      const step = e.target.closest('[data-stage]');
      if (step) {
        const col = board.children[+step.dataset.stage], vp = document.getElementById('viewport');
        vp.scrollTo({ top: vp.scrollTop + col.getBoundingClientRect().top - vp.getBoundingClientRect().top - 12,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        col.tabIndex = -1; col.focus({ preventScroll: true });   // la tabulation repart de cette étape
        return;
      }
      const tell = e.target.closest('[data-tell]');
      /* aria-disabled, pas disabled : le bouton garde le focus, qui ne tombe pas hors du tiroir */
      if (tell && open && tell.getAttribute('aria-disabled') !== 'true') {
        mark('voiture|' + open[10]);
        $('#ck-dr-wait').innerHTML = waitOf(open, true);
        tell.innerHTML = actOf(open, true);
        tell.setAttribute('aria-disabled', 'true');
      }
    });
    totals();
    render();
    onWidth(2, () => { places(); silhouette(); dim(); });   // la fenêtre passe au mode lecture, ou le quitte, écran ouvert
    /* À l'écran, rien d'autre que la fiche ouverte ne change (elle s'écrit sur place) ; masqué, il se redessine d'après l'état */
    watch(() => { if (!here(2)) { totals(); render(); } });
    MO.onEnter('cockpit', 2, () => { ov.close(); open = null; totals(); render(); });
  });

  /* =====================================================================
     3 · Goulots : mesure puis simulation
     ===================================================================== */
  safe('goulots', () => {
    const root = screen(3), rowsEl = $('#ck-levers'), seg = $('#ck-seg'), gauge = $('#ck-gauge'), durEl = $('#ck-dur tbody');
    const WORK = 2.6, SEG_W = 442;   // largeur utile de la barre, en pixels (tailles figées)
    /* Mode lecture : la barre prend la largeur de sa carte, les libellés se choisissent d'après elle */
    const segNow = () => (reading() && seg.clientWidth) || SEG_W;
    let segW = SEG_W;
    const hm = (m) => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '');
    /* Durée réelle face à la durée atelier de référence, et attente sur place avant le démarrage, en minutes.
       Réel et attente : démarrages et fins d'étapes saisis sur les tablettes de l'Atelier. */
    const DUR = [
      ['Lavage essentiel', 120, 134, 35],
      ['Céramique', 600, 680, 100],
      ['PPF face avant', 420, 450, 130],
      ['Déchromage', 270, 310, 65],
      ["Peinture d'un élément", 270, 290, 190],
    ];
    /* rôles écrits en toutes lettres : au téléphone la table devient des fiches (display:grid), et les perdrait. data-pct : l'écart en
       pour cent, qui fait la couleur ; en mode lecture il s'écrit à côté (cockpit.lecture-3.css), sinon il est dans l'infobulle */
    durEl.innerHTML = DUR.map((d) => {
      const gap = d[2] - d[1], pct = Math.round(gap / d[1] * 100), warn = pct >= 10;
      return '<tr role="row"><th role="rowheader" scope="row">' + t(d[0]) + '</th><td role="cell">' + t(hm(d[1])) + '</td><td role="cell"><b>' + t(hm(d[2])) + '</b></td>' +
        '<td role="cell" class="' + (warn ? 'is-warn' : '') + '" title="' + esc(fr('+' + pct + ' % sur la référence')) + '" data-pct="' + pct + N + '%">' + (warn ? ico('clock') : '') + t('+' + hm(gap)) + '</td>' +
        '<td role="cell">' + t(hm(d[3])) + '</td></tr>';
    }).join('');

    /* gain : jours d'attente en moins par véhicule. veh : véhicules par mois que le levier libère vraiment, en temps d'atelier
       (un poste ou des mains qui n'attendent plus). Zéro quand l'attente raccourcie est hors de l'atelier : avant l'arrivée,
       ou sur le parc. Le total reste un plafond, borné par la cabine : la carte du résultat renvoie au Planning.
       Deux natures de chiffres, et deux seulement, chacune étiquetée à l'écran. « mesure » : l'attente relevée sur les 90 derniers
       jours, 204 dossiers, tous canaux ; elle ne bouge jamais. « gain » : ce que le levier retirerait s'il servait à tous les
       dossiers. Un interrupteur est une hypothèse qu'on allume, pas une chose en service : à 90 jours d'usage, Devis Express ne
       porte que 13 % des devis (« Ventes », transformation par canal). Il y répond en 1 h 52 (« simule »), les autres canaux en
       1,4 j : la moyenne de tous les canaux est la mesure, 1,2 j. Les quatre accès client retireraient ensemble 1,6 jour, les six
       leviers 2,6. */
    const WAITS = [
      { k: 'Devis', name: 'Attente du devis', why: 'Photo sur WhatsApp, prix plus tard', mesure: 1.2, lever: 'Estimation sur photos', tag: 'Côté client · Devis Express', client: 1, gain: 1.1, veh: 0, simule: '1 h 52' },
      { k: 'Arrivée', name: "Attente à l'arrivée", why: 'Dépôt sans créneau planifié', mesure: 0.4, lever: 'Dépôt sur créneau libre', tag: 'Côté client · Devis Express', client: 1, gain: 0.2, veh: 0 },
      { k: 'Cabine', name: 'Attente de cabine', why: "Les passages s'entassent le jeudi", mesure: 1.1, lever: 'Passages mieux répartis', tag: 'Interne · Planning', client: 0, gain: 0.5, veh: 2 },
      { k: 'Pièces', name: 'Attente des pièces', why: 'Commandées après le démontage', mesure: 1.0, lever: "Commande dès l'accord", tag: 'Interne · Achats', client: 0, gain: 0.5, veh: 2 },
      { k: 'Accord', name: 'Accord sur supplément', why: 'Appels, messages vocaux, rappels', mesure: 0.5, lever: 'Accord client en ligne', tag: 'Côté client · Espace Client', client: 1, gain: 0.2, veh: 1 },
      { k: 'Restitution', name: 'Restitution à caler', why: 'Prête, rendez-vous à prendre', mesure: 0.4, lever: 'Rendez-vous de restitution', tag: 'Côté client · Espace Client', client: 1, gain: 0.1, veh: 0 },
    ];
    const PRESET = { none: () => 0, client: (w) => w.client, all: () => 1 };
    const pos = (v) => ((v - 4) / 3.6 * 100).toFixed(1) + '%';
    const jours = (v) => dec(v) + N + (v < 2 ? 'jour' : 'jours');   // « 1,6 jour », « 2,6 jours »
    const start = () => WAITS.map((w) => !!w.client);   // à l'ouverture : les quatre accès client
    let on = ck().leviers || start(), last = { d: DELAI, v: 0 };

    rowsEl.innerHTML = WAITS.map((w, i) =>
      '<div class="ck-lev-row" data-row="' + i + '" style="--m:' + w.mesure + ';--g:' + w.gain + '"><div class="ck-lev-n"><b>' + t(w.name) + '</b><span>' + t(w.why) + '</span></div>' +
      '<div class="ck-ba-v" data-bav></div>' +
      '<button type="button" class="ck-lever" role="switch" aria-checked="false" data-lever="' + i + '"><span class="switch"></span>' +
      '<span class="ck-lever-t"><b>' + t(w.lever) + '</b><span>' + ico(w.client ? 'user' : 'wrench') + t(w.tag) + '</span></span></button>' +
      '<div class="ck-lev-g" title="' + esc(fr(w.veh
        ? "Libérerait du temps d'atelier : " + w.veh + ' véhicule' + (w.veh > 1 ? 's' : '') + ' de plus par mois au plus, si la cabine suit'
        : "Raccourcirait l'attente du client, sans libérer de temps d'atelier")) + '"><b>−' + dec(w.gain) + N + 'j</b></div></div>').join('');
    seg.innerHTML = '<span class="w" tabindex="0" data-tv="' + dec(WORK) + N + 'j" data-tl="Travail effectif' + N + ': mains et cabine" style="--f:' + WORK + '">' + t('Travail effectif ' + dec(WORK) + ' j') + '</span>' +
      WAITS.map((w, i) => '<span class="a" tabindex="0" style="--f:' + w.mesure + '" data-seg="' + i + '"><i></i><b></b></span>').join('');

    /* La barre reste celle de la mesure, quels que soient les leviers : dans chaque attente, la part verte est ce que
       son levier retirerait. Seuls le vert, la colonne « simulé » et la carte du résultat suivent les interrupteurs. */
    function sim(animate) {
      let gain = 0, veh = 0;
      segW = segNow();
      /* Mode lecture : la barre est haute (cockpit.lecture-3.css), toutes les attentes y portent leur nom ; une attente trop
         étroite le porte debout, avec sa durée si la hauteur le permet. */
      const px1 = (segW - 2 * WAITS.length) / DELAI, two = reading(), tall = seg.clientHeight >= 82;
      /* Le travail effectif : son libellé entier s'il tient, sinon sa durée seule (barre étroite) */
      $('.w', seg).textContent = WORK * px1 >= (two ? 80 : 128) ? fr('Travail effectif ' + dec(WORK) + ' j') : WORK * px1 >= 34 ? dec(WORK) + N + 'j' : '';
      WAITS.forEach((w, i) => {
        const lu = dec(w.mesure) + N + 'j', vu = w.simule ? fr(w.simule) : dec(w.mesure - w.gain) + N + 'j';
        if (on[i]) { gain += w.gain; veh += w.veh; }
        const row = $('[data-row="' + i + '"]', rowsEl);
        row.classList.toggle('is-on', on[i]);
        const sw = $('.ck-lever', row);
        sw.setAttribute('aria-checked', on[i]);
        $('.switch', sw).classList.toggle('on', on[i]);
        $('[data-bav]', row).innerHTML = '<b>' + lu + '</b>' + (on[i] ? '<span>simulé' + N + ': ' + vu + '</span>' : '');
        const s = $('[data-seg="' + i + '"]', seg), px = w.mesure * px1;
        const wide = px >= (two ? w.k.length * 6 + 8 : 62);
        $('b', s).textContent = wide || (two && tall) ? w.k + ' ' + lu : two ? w.k : px >= 28 ? lu : '';
        s.classList.toggle('is-up', two && !wide);
        $('i', s).style.width = on[i] ? (w.gain / w.mesure * 100).toFixed(1) + '%' : 0;
        s.dataset.tv = lu + ' · mesuré'; s.dataset.tl = w.name + (on[i] ? ' ; simulé : ' + vu : '').replace(/ ([;:])/g, N + '$1');
      });
      gain = +gain.toFixed(1);
      const d = +(DELAI - gain).toFixed(1), n = on.filter(Boolean).length;
      $('#ck-seg-g span').textContent = fr(gain ? 'Simulé : ' + dec(gain) + ' j de moins avec ' + (n > 1 ? 'ces leviers' : 'ce levier') : 'Simulé : aucun levier activé');
      gauge.style.setProperty('--a', pos(d));
      gauge.setAttribute('aria-label', fr('Délai simulé ' + dec(d) + ' jours, mesuré ' + dec(DELAI) + ' jours, objectif 5,5 jours'));
      /* L'hypothèse se dit en toutes lettres au-dessus de son résultat */
      $('#ck-sim-l').textContent = fr(!n ? "Aucun levier activé : c'est le délai mesuré."
        : n === WAITS.length ? 'Et si les six leviers servaient à tous les dossiers ?'
        : WAITS.every((w, i) => !!w.client === on[i]) ? 'Et si ces quatre leviers servaient à tous les dossiers ?'
        : n > 1 ? 'Et si ces ' + n + ' leviers servaient à tous les dossiers ?' : 'Et si ce levier servait à tous les dossiers ?');
      const dur = animate ? 650 : 1;
      count($('#ck-sim-d'), d, { from: last.d, dur: dur, decimals: 1 });
      /* Le résultat se dit d'abord en délai. Les véhicules en plus ne comptent que ce que les leviers activés libèrent
         en temps d'atelier, et restent un plafond (« au plus ») : la ligne du dessous renvoie à la charge des cabines.
         L'accord suit le nombre affiché pendant l'animation : jamais « +5 véhicule » ni « +1 véhicules ».
         Le « + » reste tant que le nombre affiché n'est pas nul, aussi pendant la descente vers zéro ; jamais « +0 ». */
      const vEl = $('#ck-sim-v'), lbl = vEl.nextElementSibling;
      count(vEl, veh, { from: last.v, dur: dur, prefix: '+', each: (v) => {
        lbl.textContent = v ? 'véhicule' + (v >= 2 ? 's' : '') + ' par mois, au plus' : 'véhicule de plus par mois';
        if (!v) vEl.textContent = '0';
      } });
      total(d, gain, dur);
      last = { d: d, v: veh };
      const free = WAITS.filter((w, i) => on[i] && w.veh).map((w) => w.lever.charAt(0).toLowerCase() + w.lever.slice(1));
      $('#ck-sim-vs').textContent = fr(!n ? 'Aucun levier activé.'
        : free.length ? "Ce qui libère l'atelier : " + free.join(', ') + '.'
        : (n > 1 ? 'Ces leviers raccourciraient' : 'Ce levier raccourcirait') + " l'attente du client, pas le temps d'atelier.");
      const chip = $('#ck-sim-dd');
      chip.previousElementSibling.textContent = fr(gain ? 'au lieu de ' + dec(DELAI) + ' j mesurés' : 'mesuré sur 90 jours');
      chip.className = 'chip ' + (gain ? 'chip--ok' : '');
      chip.innerHTML = gain ? ico('arrow-down') + '<span>' + jours(gain) + ' de moins par véhicule</span>' : '<span>rien de simulé</span>';
      $('#ck-sim-n').textContent = n + ' levier' + (n > 1 ? 's activés' : ' activé') + ' sur ' + WAITS.length;
      $$('#ck-presets button', root).forEach((b) => {
        const hit = WAITS.every((w, i) => !!PRESET[b.dataset.preset](w) === on[i]);
        b.classList.toggle('on', hit); b.setAttribute('aria-pressed', hit);
      });
      names(root);
    }
    /* Mode lecture : les leviers sont plus bas que la carte du résultat. Une rangée de total ferme leur liste, sous les mêmes
       colonnes, et garde le délai simulé au bas de la vue pendant qu'ils défilent (cockpit.lecture-3.css) ; sur téléphone elle
       est masquée, l'afficheur du délai reste en haut. Aux tailles figées rien de cela n'existe. */
    let tot = null;
    function total(d, gain, dur) {
      if (tot && !reading()) { tot.remove(); tot = null; }
      if (!reading()) return;
      if (!tot) {
        tot = document.createElement('div');
        tot.className = 'ck-lev-tot';
        tot.innerHTML = '<div class="ck-lev-n"><b>Total des attentes</b></div><div class="ck-ba-v"><b>' + dec(WAITS.reduce((s, w) => s + w.mesure, 0)) + N + 'j</b><span></span></div>' +
          '<div class="ck-tot-d"><b><span></span>' + N + 'j</b><span></span></div><div class="ck-lev-g"><b></b></div>';
        rowsEl.appendChild(tot);
      }
      tot.classList.toggle('is-on', !!gain);
      count($('.ck-tot-d b span', tot), d, { from: last.d, dur: dur, decimals: 1 });
      $('.ck-tot-d>span', tot).innerHTML = gain ? 'Délai simulé, <span class="ck-nb">' + t('au lieu de ' + dec(DELAI) + ' j mesurés') + '</span>' : 'Délai mesuré, <span class="ck-nb">aucun levier activé</span>';
      $('.ck-ba-v span', tot).textContent = gain ? fr('simulé : ' + dec(DELAI - WORK - gain) + ' j') : '';
      $('.ck-lev-g b', tot).textContent = (gain ? '−' + dec(gain) : '0') + N + 'j';
    }
    /* Le lecteur d'écran n'entend que le résultat, une fois par geste, pas la descente du compteur */
    const tell = () => { const g = DELAI - last.d; $('#ck-sim-say').textContent = fr('Délai simulé : ' + jours(last.d) + (g > .04 ? ', ' + jours(g) + ' de moins par véhicule' : '')); };
    /* Ni l'afficheur ni le total en vue quand un levier bascule, surtout au téléphone couché, où rien ne colle : un message
       rappelle le délai simulé. Le précédent s'en va d'abord, son chiffre est dépassé. */
    let told = null;
    const recall = () => {
      const vp = document.getElementById('viewport');
      if (told) told.remove();
      if (!reading() || !vp) return;
      /* vu : son milieu est dans la partie visible, au-dessus du fondu du bas */
      const v = vp.getBoundingClientRect(), seen = (n) => { const c = n.getBoundingClientRect(), y = (c.top + c.bottom) / 2; return c.height && y > v.top && y < v.bottom - 44; };
      if (seen($('#ck-sim-d')) || seen(tot)) return;
      MO.toast(ico('chart') + '<span>' + t('Résultat simulé : ' + jours(last.d) + ' par véhicule') + '</span>');
      told = $('.device.is-on .toast');
    };
    root.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lever]');
      if (l) { ck().leviers = on = on.map((v, i) => i === +l.dataset.lever ? !v : v); sim(true); tell(); recall(); return; }
      const p = e.target.closest('[data-preset]');
      if (p) { ck().leviers = on = WAITS.map((w) => !!PRESET[p.dataset.preset](w)); sim(true); tell(); recall(); }
    });
    onWidth(3, () => { if (segNow() !== segW || reading() !== !!tot) sim(false); });
    /* Le plafond suit la décision du jeudi : les deux cabines à 110 % (23 demi-journées prises sur 21) tant qu'elle reste à prendre, à
       100 % ensuite (créneau du soir proposé, ou restitutions reportées). Pleines dans les deux cas : le gain se voit d'abord sur le
       délai. Réglée, l'alerte redevient neutre. */
    const capThu = () => {
      const v = thuOf();
      $('#ck-sim-capt').textContent = fr('Cabines à ' + (v ? '100' : '110') + ' % cette semaine :');
      $('#ck-sim-cap').classList.toggle('is-full', !!v);
      $('#ck-sim-cap use').setAttribute('href', v ? '#i-info' : '#i-alert');
    };
    watch(capThu);
    capThu();
    sim(false);
    /* Les leviers restent comme on les a laissés ; le résultat se recompte depuis la mesure à chaque entrée */
    MO.onEnter('cockpit', 3, () => { on = ck().leviers || start(); last = { d: DELAI, v: 0 }; sim(true); });
  });

  /* =====================================================================
     4 · Ventes : devis ouverts, relances et invitations
     ===================================================================== */
  safe('ventes', () => {
    const root = screen(4), list = $('#ck-quotes');
    const ov = overlay(4, $('#ck-veil-4'), $('#ck-drawer-4'));
    /* [véhicule, client, prestation, montant, âge, canal, relances faites (sur 3), suite prévue, marqueur, mode de vente]
       Le client du dossier web est celui de Devis Express (caller).
       Mode : « ligne » (prix en ligne) et « photos » (estimation sur photos) sont relancés seuls ;
       « rdv » (sur rendez-vous, le PPF) ne l'est jamais : on invite le client à venir voir et toucher les films. */
    const QUOTES = [
      ['Porsche 911 Carrera S', '', 'Carrosserie-peinture', '1 850 – 2 150 €', 'il y a 2 min', 'Site web', 0, 'dossier complet', 'lead', 'photos'],
      ['Bentley Continental GT', 'M. Delacroix', 'PPF intégral', '6 920 €', '3 jours', 'Téléphone', 0, 'rouvert hier soir', 'hot', 'rdv'],
      ['Ferrari 296 GTB', 'Mme Fontaine', 'Céramique', '2 340 €', '1 jour', 'Site web', 1, 'relance jeudi', '', 'ligne'],
      ['Porsche Cayenne Turbo', 'M. Roussel', 'Déchromage', '1 180 €', '2 jours', 'WhatsApp', 1, 'relance demain', '', 'photos'],
      ['Mercedes Classe V', 'Cap Chauffeurs', 'Rénovation des jantes', '640 €', '4 jours', 'Compte pro', 2, 'appel jeudi', '', 'photos'],
      ['Audi e-tron GT', 'M. Bernard', 'PPF face avant', '1 920 €', '5 jours', 'Recommandation', 0, 'à inviter', '', 'rdv'],
      ["Maserati Grecale", 'Mme Lopez', 'Polissage et lustrage', '890 €', '6 jours', 'E-mail', 3, 'relancé 3 fois', '', 'photos'],
    ];
    const dots = (n) => [0, 1, 2].map((k) => '<i' + (k < n ? ' class="on"' : '') + '></i>').join('');
    const leadNote = () => t('4 photos guidées, immatriculation lue, créneau de dépôt choisi par ' + (caller().she ? 'la cliente' : 'le client') + ". Sarah D. l'accueille : état des lieux, puis devis ferme. ") +
      (ck().fourchette ? t('Confirmation et lien de suivi envoyés.') + ' <button type="button" class="ck-link" data-unok>Annuler</button>' : t('Il reste à confirmer la fourchette.'));
    const ZONES = ['Aile arrière droite', 'Pare-chocs arrière'], TYPES = ['Rayure', 'Choc ou bosse'];   // les zones et les dégâts du scénario, ceux de l'estimation
    const OPT = { courtoisie: 'Véhicule de courtoisie', assureur: 'Dossier pour son assureur' };
    /* Chaque ligne se dessine d'après l'état partagé : le PPF de M. Delacroix est la décision n° 2 de l'écran 1 (invité, ou appelé
       par Sarah D.), la fourchette de la 911 se confirme dans son dossier, les autres gestes sont dans « faits ». */
    function render() {
      list.innerHTML = QUOTES.map((q, i) => {
        const rdv = q[9] === 'rdv', lead = q[8] === 'lead', hot = q[8] === 'hot';
        const sent = hot ? ck().ppf === 'invite' : done('devis|' + q[0]), call = hot && ck().ppf === 'call';
        const btn = (attr, icon, label, after) => '<button type="button" class="btn ck-btn" ' + attr + (sent ? ' aria-disabled="true">' + ico('check') + after : '>' + ico(icon) + label) + '</button>';
        return '<div class="ck-q ck-in' + (lead ? ' is-lead' : '') + (sent ? ' is-sent' : '') + '" style="--i:' + i + '" data-q="' + i + '">' +
          '<div class="ck-q-v"><b>' + esc(q[0]) + (lead ? (ck().fourchette ? '<span class="chip chip--ok">Confirmée</span>' : '<span class="chip chip--solid">Nouveau</span>')
            : hot ? '<span class="chip chip--warn" title="' + esc(fr('Devis ' + q[7])) + '">' + ico('zap') + 'À suivre</span>' : '') + '</b>' +
          '<span>' + t((lead ? caller().name : q[1]) + ' · ' + q[2]) + (hot ? '<i class="ck-q-why"> · ' + t(q[7]) + '</i>' : '') + '</span></div>' +
          '<div class="ck-q-a"><b>' + t(q[3]) + '</b><span>' + esc(q[5]) + '</span></div>' +
          '<div class="ck-q-s"><b>' + t(q[4]) + '</b>' + (rdv
            ? '<div class="ck-seq ck-seq--rdv" title="' + esc(call ? fr('Sarah D. appelle ' + q[1] + ' à 10 h') : fr('Sur rendez-vous : pas de relance automatique')) + '">' + ico(call ? 'phone' : 'calendar') + '<span>' + t(sent ? 'invitation envoyée' : call ? 'appel à 10 h' : 'sur rendez-vous') + '</span></div>'
            : '<div class="ck-seq" title="Relances J+1, J+3, J+6">' + dots(q[6] + (sent ? 1 : 0)) + '<span>' + t(sent ? "à l'instant" : q[7]) + '</span></div>') + '</div>' +
          (lead ? '<button type="button" class="btn ck-btn btn--primary" data-lead>Ouvrir' + ico('arrow-r') + '</button>'
            : rdv ? btn('data-invite', 'calendar', 'Inviter', 'Invité') : btn('data-nudge', 'send', 'Relancer', 'Relancé')) + '</div>';
      }).join('');
    }
    function lead() {
      /* Le dossier reprend ce que la cliente a fait dans Devis Express (MO.state.devis) : ses coordonnées, les zones touchées, les
         options demandées (aucune n'est cochée d'avance), le créneau. Sans ce passage, le dossier de référence.
         L'estimation, elle, est toujours celle des zones et des dégâts du scénario : si d'autres ont été choisis, la même phrase le
         dit qu'à l'écran 5 de Devis Express, et des dégâts d'un autre type s'écrivent après les zones. */
      const D = MO.state.devis || {}, C = caller(), Z = Array.isArray(D.zones) ? D.zones : ZONES;
      const T = Array.isArray(D.types) && D.types.length ? D.types : TYPES, as = (a, b) => a.length === b.length && b.every((z) => a.indexOf(z) > -1);
      const kinds = as(T, TYPES) ? '' : ' · ' + T.join(', ').toLowerCase(), same = !kinds && as(Z, ZONES);
      const line = (a) => a.map((z, i) => (i ? z.charAt(0).toLowerCase() + z.slice(1) : z)).join(', ');
      const opts = Object.keys(OPT).filter((k) => (D.opts || {})[k]).map((k) => OPT[k]);
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">' + t('Reçu par le site web · il' + N + 'y' + N + 'a') + N + '<span class="nocaps">' + t('2 min') + '</span></p><h2 class="ck-dr-t">Porsche 911 Carrera S</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer le dossier">' + ico('x') + '</button></div>' +
        '<div class="ck-dr-id ck-dr-id--wrap"><span class="plate plate--s"><span>GH-482-KD</span></span>' +
        '<span><span>' + t(C.name) + '</span><span><i> · </i>' + t('2022 · Craie M9A') + '</span></span></div>' +
        (C.reach.length ? '<p class="ck-dr-tel">' + ico('phone') + C.reach.map((x) => '<span>' + t(x) + '</span>').join('') + '</p>' : '') +
        /* Silhouette au trait, sans teinte : la teinte se juge à l'atelier, sur plaquette */
        '<svg class="car" viewBox="0 0 400 128" style="margin:2px 0 -4px" aria-hidden="true"><use href="#car-side"/></svg>' +
        '<div class="ck-dr-box"><div class="ck-dr-k"><span>Estimation envoyée ' + (C.she ? 'à la cliente' : 'au client') + '</span><b>' + t('1 850 – 2 150 € TTC') + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Dégâts déclarés</span><b>' + t(line(Z.length ? Z : ZONES) + kinds) + '</b></div>' +
        (same ? '' : '<p class="ck-dr-sub">' + t("Pour la démonstration, l'estimation reprend les zones et les dégâts du scénario.") + '</p>') +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Options demandées</span><b>' + t(opts.length ? line(opts) : 'Aucune') + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Arrivée</span><b>' + t(devisArr()) + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Restitution prévue</span><b>' + t(devisRes()) + '</b></div>' +
        '<div class="ck-dr-k"><span>Dossier</span><b>MP-26-1248</b></div></div>' +
        '<div class="ck-dr-wait">' + ico('check-circle', 'ck-ic-ok') + '<div><b>Dossier complet dès la demande</b><span data-lead-note aria-live="polite">' + leadNote() + '</span></div></div>' +
        '<div class="ck-dr-f"><button type="button" class="btn ck-btn btn--primary" data-ok></button>' +
        '<button type="button" class="btn ck-btn btn--ghost" data-go="cockpit-5">' + ico('calendar') + 'Voir le planning</button></div>',
        () => $('[data-lead]', root));   // la fourchette confirmée redessine la liste : « Ouvrir » est à retrouver à la fermeture
      okState();
    }
    /* Le dossier ouvert suit la fourchette : son bouton, et la phrase qui dit ce qu'il reste à faire (avec « Annuler ») */
    function okState() {
      const ok = $('[data-ok]', root), yes = ck().fourchette;
      if (!ok) return;
      ok.disabled = yes;
      ok.innerHTML = ico('check') + (yes ? 'Fourchette confirmée' : 'Confirmer la fourchette');
      put($('[data-lead-note]', root), leadNote());
    }
    root.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lead]');
      if (l) { lead(); return; }
      const ok = e.target.closest('[data-ok]');
      if (ok) {
        set({ fourchette: true });
        $('[data-unok]', root).focus();   // le bouton devient inactif : le focus reste dans le tiroir, sur « Annuler », ramené en vue au téléphone
        return;
      }
      if (e.target.closest('[data-unok]')) {
        set({ fourchette: false });
        $('[data-ok]', root).focus({ preventScroll: true });
        return;
      }
      const inv = e.target.closest('[data-invite]');
      if (inv) {
        const row = inv.closest('.ck-q'), q = QUOTES[+row.dataset.q];
        if (row.classList.contains('is-sent')) return;
        if (q[8] === 'hot') set({ ppf: 'invite' }); else mark('devis|' + q[0]);
        MO.toast(ico('calendar') + '<span>' + t('Invitation envoyée à ' + q[1] + ' : trois créneaux pour venir voir les films.') + '</span>');
        return;
      }
      const b = e.target.closest('[data-nudge]');
      if (!b) return;
      const row = b.closest('.ck-q'), q = QUOTES[+row.dataset.q];
      if (row.classList.contains('is-sent')) return;
      mark('devis|' + q[0]);
      /* Ce qui suit : l'e-mail de J+3 part seul ; à J+6, c'est Sarah D. qui appelle */
      const then = q[6] >= 3 ? ', en plus des trois déjà faites.' : q[6] === 2 ? '. Sarah D. appelle ' + q[7].split(' ')[1] + ', si le devis a été rouvert.' : '. La suivante partira seule, à sa date.';
      MO.toast(ico('send') + '<span>' + t('Relance envoyée à ' + q[1] + then) + '</span>');
    });
    render();
    watch(() => { still(list, render); okState(); });
    MO.onEnter('cockpit', 4, () => { ov.close(); list.classList.remove('ck-still'); render(); });
  });

  /* =====================================================================
     5 · Planning : la charge par poste, du lundi au samedi
     ===================================================================== */
  safe('planning', () => {
    const root = screen(5), plan = $('#ck-plan'), sug = $('#ck-sug'), chip = $('#ck-plan-chip');
    const DAYS = [['lun. 14', 'hier', 'past'], ['mar. 15', "aujourd'hui", 'today'], ['mer. 16', 'demain', ''], ['jeu. 17', 'J+2', ''], ['ven. 18', 'J+3', ''], ['sam. 19', 'J+4', '']];
    /* Ligne : [poste, rôle, 6 cellules, marque].
       Marque : le véhicule sans passage le jeudi (cabines) ; 'soir' (peintres à qui le passage du soir est proposé) ;
       'rem' (remontage de la G63 le vendredi matin, si le passage du soir est accepté) ; 'rend' (restitutions du vendredi) ;
       'fine' (le marbre se réserve à la journée : une ligne de texte lui suffit).
       Cellule : 'matin/après-midi', ou '=journée'. Préfixes : * dossier fil rouge, ~ en attente, - repos ou libre. '|' sépare le détail ;
       '@' ouvre une précision, les voitures d'un contrôle ou un travail court : en infobulle, écrite dans la case en mode lecture.
       planOf la lit comme le reste : un nom seul entre deux virgules y est un passage de cette voiture.
       Deux voitures dans une journée entière : la première le matin, la seconde l'après-midi.
       Personne n'est attaché à une cabine : les peintres tournent d'un jour à l'autre, et le planning dit qui est où ce jour-là
       (aujourd'hui, Sofiane A. en cabine 1 avec la Roma et la Bentayga, Julien P. en cabine 2, comme dans « Vos états »).
       Thomas R. et Mehdi K. reçoivent la 911 selon le créneau choisi dans Devis Express : leurs cellules sont calculées (voir fil()).
       Un rôle par personne, le même que dans l'Atelier : Inès B. découpe et pose les films, Yanis T. polit, applique la céramique
       et lave. Le chef d'atelier (devis après examen, remontages, contrôles signés) et l'accueil (dépôts, restitutions, rendez-vous
       des comptes) ont leur ligne et leur charge : les dépôts, les restitutions, la visite et le bilan sont ceux que citent « Vos
       états », les restitutions du bas et « Comptes ». Une voiture à l'heure est contrôlée au plus tard le matin du jour promis :
       c'est la demi-journée d'avance que lit sa fiche.
       Charge : elle se compte sur les cases (load), demi-journées prises sur demi-journées travaillées ; un repos, une cabine fermée
       n'en font pas partie. Jeudi, un véhicule sans passage compte en plus : 12 passages pour 11 demi-journées en cabine 1, 11 pour
       10 en cabine 2. Le passage du soir ouvre une demi-journée de plus en cabine 1 ; un véhicule reporté sort du compte.
       Marbre : deux jours pris sur six, pour le Range Rover. La F8 n'y passe pas : son aile se remplace au poste de tôlerie. */
    const ROWS = [
      ['Cabine 1', 'Peinture', ['Huracán EVO/AMG GT|reprise', 'Roma/Bentayga', 'Vantage/911 Turbo S', 'Model S/RS Q8', 'F8 Tributo/Range Rover', 'BMW M3/-Fermée'], 'G63'],
      ['Cabine 2', 'Peinture', ['F-Type R/A110 S', 'Cayenne GTS/X5 M', 'Levante/Cayenne GTS', 'Vantage|vernis/Levante|vernis', 'Urus/Taycan 4S', '=-Fermée'], 'MC20'],
      ['Marbre', 'Redressage', ['=-Libre', '=Range Rover', '=Range Rover', '=-Libre', '=-Libre', '=-Libre'], 'fine'],
      ['Thomas R.', 'Carrossier', 'TR'],
      ['Lucas M.', 'Carrossier', ['AMG GT|remontage/Urus|démontage', 'RS Q8/Range Rover', 'A110 S|remontage/Range Rover', 'Urus|démontage/F8 Tributo|pièces reçues', '-Libre/DB11|démontage', '=-Repos'], 'rem'],
      ['Mehdi K.', 'Préparateur peinture', 'MK'],
      ['Sofiane A.', 'Peintre, cabine du jour', ['=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', 'Cabine 1|1 passage/-Repos'], 'soir'],
      ['Julien P.', 'Peintre, cabine du jour', ['=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=-Repos'], 'soir'],
      ['Karim B.', "Chef d'atelier", ['AMG GT|contrôle/2 contrôles@Ghibli, RS6 Avant', 'DB11, AMG GT@DB11, examen pour son devis ; AMG GT, contrôle/F-Type R|contrôle', '=Roma|remontage, contrôle@en fin de matinée, contrôles de la Huracán EVO et de l\'A110 S', '4 contrôles@911 Turbo S, Bentayga, Cayenne GTS, X5 M/Macan GTS, Vantage|remontage@Vantage, contrôle avant 17 h', '5 contrôles@RS Q8, Levante, Model S, Macan GTS, 911 GT3/-Libre', '3 contrôles@F8 Tributo, Urus, Range Rover/-Repos']],
      ['Yanis T.', 'Préparateur esthétique', ['Purosangue|polissage/DBX|polissage', '=Purosangue, DBX|application@une demi-journée chacune ; BMW M4, lavage essentiel', 'BMW M5|polissage/BMW M5|application', '=Velar|polissage', 'Velar|application/-Libre', '2 lavages|essentiels/-Repos']],
      ['Inès B.', 'Poseuse de films (PPF)', ['AMG SL 63|pose/Ghost|pose', 'Ghost|pose/Range Rover Sport@décontamination', 'Ghost|finitions/911 GT3|découpe', '=911 GT3|pose', '=Range Rover Sport|découpe, pose', 'Range Rover Sport@finitions/-Repos']],
      ['Sarah D.', 'Responsable du garage', ['=4 dépôts|2 restitutions@dépôts : DB11 et BMW M3 à 9 h 00, Urus à 10 h 00, Taycan 4S à 17 h 40', '=3 dépôts|4 restitutions@dépôts : Velar à 9 h 30, Cayenne Coupé à 11 h 00, BMW M4 à 14 h 00', '-Repos/6 restitutions', 'Rive Gauche Leasing|à 10 h/6 restitutions|visite à 15 h', 'Bilan VTC Prestige/8 restitutions', '=Accueil|1 restitution'], 'rend'],
    ];
    /* Demi-journées de Thomas R. et de Mehdi K. sans la 911. La 911 ne prend que des demi-journées « Libre » :
       jamais une tâche déjà planifiée (le remontage de l'Urus samedi), jamais un repos. */
    const BASE = {
      TR: [['BMW M3|démontage', 'F-Type R|remontage'], ['G63|tôlerie', 'Taycan 4S|démontage'], ['Huracán EVO|finitions', 'G63|tôlerie'], ['-Libre', 'BMW M3|démontage, tôlerie'], ['-Libre', '-Libre'], ['Urus|remontage', '-Repos']],
      MK: [['Roma', 'Bentayga'], ['911 Turbo S', 'Model S'], ['~MC20|accord client', 'RS Q8'], ['G63', 'MC20'], ['Range Rover', 'BMW M3'], ['-Libre', '-Repos']],
    };

    /* Fil rouge : la 911 suit le créneau choisi dans Devis Express (MO.state.devis), sinon jeudi 17 déc., 9 h 00.
       Mêmes règles que Devis : un dépôt l'après-midi démarre le lendemain, l'atelier ferme le dimanche et le 25.
       Démontage, une journée de tôlerie (Thomas R.), puis l'apprêt (Mehdi K.) : chaque étape prend la demi-journée libre
       suivante de la personne ; ce qui ne tient pas dans la semaine passe à la semaine suivante. */
    const WD = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    const dow = (d) => new Date(2026, 11, d).getDay();
    const open = (d) => dow(d) !== 0 && d !== 25;
    const next = (d) => { let n = d + 1; while (!open(n)) n++; return n; };
    const day = (d) => WD[dow(d)] + ' ' + (d === 1 ? '1er' : d);
    function fil() {
      const S = MO.state.devis || {};
      const a = String(S.arrivee || '').match(/(\d{1,2})(?:er)?\s+déc\.?,?\s+(\d{1,2})\s*h\s*(\d{2})/);
      const d = a ? +a[1] : 17, h = a ? +a[2] : 9, m = a ? a[3] : '00';
      const pm = h >= 12, start = pm ? next(d) : d;
      let out = start;
      for (let i = 0; i < 4; i++) out = next(out);
      const l = String(S.livraison || '').match(/(\d{1,2})(?:er)?\s+déc/);
      if (l) out = +l[1];
      const cells = { TR: {}, MK: {} };
      /* Demi-journées de la semaine affichée : 0 = lundi matin, 11 = samedi après-midi */
      const slot = (who, k) => { while (k < 12 && BASE[who][k >> 1][k & 1] !== '-Libre') k++; return k; };
      /* Hors du jeudi, plus étroit, « démontage » ne tient qu'avec le nom court */
      const put = (who, k, step) => {
        if (k < 12) cells[who][(k >> 1) + ':' + (k & 1)] = '*' + (step === 'démontage' && k >> 1 !== 3 ? '911' : '911 Carrera S') + '|' + step;
        return k;
      };
      let k = put('TR', slot('TR', (start - 14) * 2 + (!pm && h >= 11 ? 1 : 0)), 'démontage');
      k = put('TR', slot('TR', k + 1), 'tôlerie');
      k = put('TR', slot('TR', k + 1), 'tôlerie');
      put('MK', slot('MK', k + 1), 'apprêt');
      return { d: d, col: d >= 14 && d <= 19 ? d - 14 : -1, at: h + N + 'h' + N + m, out: out, cells: cells };
    }
    const cellsOf = (who, F) => BASE[who].map((pair, i) => {
      const a = F.cells[who][i + ':0'] || pair[0], b = F.cells[who][i + ':1'] || pair[1];
      return a === b ? '=' + a : a + '/' + b;
    });
    const weekOf = (F) => ROWS.map((r) => typeof r[2] === 'string' ? cellsOf(r[2], F) : r[2]);
    const halves = (cell) => cell[0] === '=' ? [cell.slice(1), cell.slice(1)] : cell.split('/');
    /* Charge d'une ligne : [demi-journées prises, demi-journées travaillées], comptées sur ses cases : quand la 911 change de semaine,
       elle suit. La décision du jeudi y ajoute ce qu'elle change : le véhicule de trop, la demi-journée du soir, le remontage de la G63. */
    function load(r, cells) {
      const v = thuOf(), eve = r[3] === 'G63' || r[3] === 'MC20', soir = v === 'soir' && (r[3] === 'G63' || r[3] === 'rem');
      const h = [].concat.apply([], cells.map(halves)).filter((x) => !/^-(Repos|Fermée)/.test(x));
      return [h.filter((x) => x[0] !== '-').length + (soir || (eve && !v) ? 1 : 0), h.length + (soir && eve ? 1 : 0)];
    }

    /* Une voiture au Planning, pour sa fiche de l'Atelier. Demi-journées comptées de 0 (lundi matin) à 11 (samedi après-midi).
       next : la première à partir de ce matin, chez une personne ou en cabine (le marbre porte la voiture, pas la personne).
       ready : la fin de la dernière où elle figure, 13 h ou 17 h ; après la cabine, la céramique ou la pose, une demi-journée de plus
       (séchage, finitions). Rien tant que la G63 et la MC20 n'ont pas de passage en cabine.
       Semaine 52, que cette semaine-ci ne montre pas : la M3 est peinte samedi matin et remontée lundi, elle n'a que 1 h 30 d'avance
       (sa fiche le dit) ; la Taycan 4S passe après elle, finie et contrôlée mardi matin (Atelier, lundi 21) ; la DB11 est démontée
       vendredi ; la G63 et la MC20, une fois reportées. */
    const SUITE = { 1244: ['lun. 21', 16], 1247: ['mar. 22', 13], 1246: ['mer. 23', 13], 1235: ['mer. 23', 13], 1238: ['mer. 23', 17] };
    planOf = (c) => {
      const v = thuOf(), late = MOVED[c[10]];
      let next = null, last = v === 'soir' && c[10] === 1235 ? 8 : -1;   // G63 : remontée vendredi matin
      weekOf(fil()).forEach((cells, i) => cells.forEach((cell, d) => halves(cell).forEach((h, j) => {
        const p = h.replace(/^[*~-]/, '').split('@'), q = p[0].split('|'), k = d * 2 + j;
        let names = q[0].split(', ');
        if (cell[0] === '=' && names[1]) names = [names[j]];
        if (!names.concat((p[1] || '').split(', ')).some((x) => x === c[2] || x === short(c))) return;
        if (k > 1 && ROWS[i][1] !== 'Redressage' && (!next || k < next.k)) next = { k: k, day: DAYS[d][0], what: q[1] || '' };
        last = Math.max(last, k + (ROWS[i][1] === 'Peinture' || /\b(application|pose)\b/.test(q[1] || '') ? 1 : 0));
      })));
      const far = SUITE[c[10]] && !(late && v === 'soir' && c[10] === 1235);
      return { next: next, ready: late && !v ? null : far ? SUITE[c[10]].slice() : last < 0 ? null : [DAYS[last >> 1][0], last & 1 ? 17 : 13] };
    };

    /* Restitutions : [nombre, [état, texte]…]. Hier et aujourd'hui sont écrits ; la suite se compte sur les voitures de l'Atelier
       (carsOf), et suit donc la décision du jeudi. Une restitution reportée sort du compte du jour où elle était promise et y
       reste écrite, « reportée », comme l'AMG GT du lundi. Hier, neuf clients sont venus (écran 1) : quatre dépôts et deux
       restitutions sur rendez-vous, plus trois voitures lavées et rendues dans la journée, sans date promise. Les onze prestations du
       point du jour ne sont pas onze voitures : plusieurs se font sur une voiture qui reste. */
    const MON_TUE = [
      [2, [['ok', "2 à l'heure"], ['bad', 'AMG GT reportée'], ['day', '3 dans la journée']]],
      [4, [['ok', '10 h 30 · Ghibli'], ['ok', '14 h 00 · RS6 Avant'], ['warn', '16 h 30 · F-Type R'], ['bad', '17 h 30 · AMG GT']]],
    ];
    function lanes(i) {
      if (MON_TUE[i]) return MON_TUE[i];
      const day = DAYS[i][0], all = [].concat.apply([], FLOWS.map((f) => f.cars)), out = [];
      let n = 0, ok = 0, one = '';
      all.forEach((c) => {
        const now = live(c);
        if (c[8] !== day) return;
        if (now[8] !== day) { out.push(['gone', short(c) + ' · reportée']); return; }
        n++;
        if (now[7] === 'ok') { ok++; one = c[2]; }
        else out.push(now[10] === 1235 && thuOf() ? ['wait', 'G63 · soir proposé'] : ['warn', short(c) + ' · à risque']);
      });
      if (ok) out.push(['ok', n === 1 ? one : ok + (out.length > 1 ? ' autres' : '') + " à l'heure"]);
      return [n, out];
    }
    const many = (n) => n + ' restitution' + (n > 1 ? 's' : '');
    /* wait : en attente d'une réponse ; gone : reportée, client prévenu. Ni l'un ni l'autre n'est une alerte : encre neutre. */
    const LI = { ok: 'check-circle', warn: 'clock', bad: 'alert', wait: 'clock', gone: 'arrow-r', day: 'plus' };
    let F = fil(), week = weekOf(F);
    const lane = (i) => {
      const l = lanes(i);
      const items = l[1].map((x) => '<li class="' + x[0] + '">' + ico(LI[x[0]]) + '<span>' + tight(x[1]) + '</span></li>');
      /* Le dépôt de la 911, le jour choisi dans Devis Express */
      if (F.col === i) items.unshift('<li class="hot" title="' + t('911 Carrera S, ' + caller().name + ' : dépôt à l\'atelier à ' + F.at) + '"><span>' + t('911 · dépôt ' + F.at) + '</span></li>');
      return '<b>' + t(many(l[0])) + '</b><ul' + (F.col === i && items.length > 3 ? ' class="is-plein"' : '') + '>' + items.join('') + '</ul>';
    };

    /* En mode lecture, les cases et la proposition passent à la ligne : « cabine 1 », « à 11 h 00 », « X5 M », « Range Rover » et
       « 6 restitutions » restent entiers. Ailleurs, rien ne change : l'espace insécable n'a pas tout à fait la chasse de l'espace */
    const tight = (s) => !reading() ? t(s) : t(s).replace(/([^,;:·]) (?=[A-Z\d]+(?![a-zà-ÿ]))/g, '$1' + N).replace(/\b(Range|RS6|F8|\d) (?=[A-Z]|restitution)/g, '$1' + N);
    function block(str, full) {
      let cls = full ? ' ck-b--full' : '', s = str;
      if (s[0] === '*') { cls += ' ck-b--hot'; s = s.slice(1); }
      else if (s[0] === '~') { cls += ' ck-b--wait'; s = s.slice(1); }
      else if (s[0] === '-') { cls += ' ck-b--off'; s = s.slice(1); }
      const x = s.split('@'), p = x[0].split('|');
      return '<span class="ck-b' + cls + '"' + (x[1] ? ' data-tv="' + t(p.join(' · ')) + '" data-tl="' + t(x[1]) + '"' : '') + '>' + (cls.indexOf('wait') > 0 ? ico('lock') : '') + '<span>' + tight(p[0]) + '</span>' +
        (p[1] ? '<small>' + t(p[1]) + '</small>' : '') + (x[1] ? '<small class="ck-b-d">' + tight(x[1]) + '</small>' : '') + '</span>';
    }
    let eves = [];
    /* Mode lecture : le planning montre les postes et une fenêtre de jours qui se suivent (un seul sur téléphone, trois ou
       quatre au-delà, toute la semaine dès 816 px). data-de, sur #ck-plan, est le premier jour de la fenêtre (1 lundi …
       6 samedi) : cockpit.lecture-5.css replie les autres colonnes, et décide de la taille de la fenêtre, lue ici dans la
       page (têtes de jour visibles).
       La bande des jours (.ck-days) n'existe qu'en mode lecture : six boutons, ceux de la fenêtre allumés ; un appui
       amène le jour dans la fenêtre. Le dernier jour demandé (« vu ») y reste quand la fenêtre change de taille : à la
       rotation, on ne perd pas le jour qu'on regardait. Aux tailles figées data-de ne sert à rien, et la bande n'est
       jamais créée. */
    let de = 2, vu = 4, strip = null;
    const span = () => $$('.ck-day', plan).filter((d) => d.offsetWidth).length || 1;
    function win(want) {
      plan.dataset.de = de;
      /* La précision d'une case s'ouvre à la souris, au doigt ou au clavier ; en mode lecture elle est déjà écrite : rien à ouvrir */
      $$('.ck-b[data-tv]', plan).forEach((b) => { b.tabIndex = reading() ? -1 : 0; });
      if (!reading() || !here(5)) {
        if (strip && !reading()) { strip.remove(); strip = null; }
        return;
      }
      const n = span();
      if (want) vu = want;
      de = vu < de ? vu : vu > de + n - 1 ? vu - n + 1 : de;
      de = Math.max(1, Math.min(de, 7 - n));
      plan.dataset.de = de;
      if (!strip) {
        strip = document.createElement('div');
        strip.className = 'seg ck-days';
        strip.setAttribute('role', 'group');
        strip.setAttribute('aria-label', 'Jours affichés');
        strip.innerHTML = DAYS.map((d, i) => {
          const p = d[0].split(' ');
          return '<button type="button" data-jour="' + (i + 1) + '"' + (d[2] === 'today' ? ' class="is-today" aria-current="date"' : '') + '><span>' + esc(p[0]) + '</span> <b>' + esc(p[1]) + '</b></button>';
        }).join('');
        plan.parentNode.insertBefore(strip, plan);
      }
      $$('button', strip).forEach((b, i) => {
        const on = i + 1 >= de && i + 1 < de + n;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
        /* jeudi, tant que la décision reste à prendre : un point d'alerte */
        if (i === 3) b.classList.toggle('is-alert', !thuOf());
      });
    }
    /* À l'entrée : d'aujourd'hui à jeudi si la fenêtre les contient, sinon jeudi, le jour de l'alerte */
    function seat() {
      de = 2; vu = 4;
      plan.dataset.de = de;
      if (reading() && here(5)) { const n = span(); de = n >= 3 ? 2 : 5 - n; }
      win();
    }
    /* Le planning est reconstruit à chaque entrée : la 911 peut avoir changé de créneau dans Devis Express. Et quand la fenêtre
       entre dans le mode lecture ou en sort (« lu ») : les espaces insécables de tight() n'y sont pas les mêmes. */
    let lu = false;
    function build() {
      lu = reading();
      F = fil(); week = weekOf(F);
      let h = '<div class="ck-res"><small>Poste</small><small>charge de la semaine</small></div>' +
        DAYS.map((d, i) => '<div class="ck-day' + (d[2] === 'today' ? ' is-today' : '') + '"' + (i === 3 ? ' id="ck-thu"' : '') + '><span>' + d[0] + ' <small>' + d[1] + '</small></span>' +
          (i === 3 ? '<span data-thu></span>' : '') + '</div>').join('');
      ROWS.forEach((r, k) => {
        h += '<div class="ck-res' + (r[3] === 'fine' ? ' ck-res--fine' : '') + '"><div class="ck-res-t">' + esc(r[0]) + '<span data-load="' + k + '"></span></div><small>' + t(r[1]) + '</small><div class="meter" data-meter="' + k + '"><i></i></div></div>';
        week[k].forEach((c, i) => {
          const eve = i === 3 && (r[3] === 'G63' || r[3] === 'MC20'), full = c[0] === '=';
          const parts = full ? [c.slice(1)] : c.split('/');
          h += '<div class="ck-cell' + (DAYS[i][2] ? ' is-' + DAYS[i][2] : '') + (eve ? ' ck-cell--eve' : '') + '"' + (eve ? ' data-eve="' + r[3] + '"' : '') + '>' +
            parts.map((p) => block(p, full)).join('') + '</div>';
        });
      });
      /* Au pied de la colonne des postes : les rôles affichés sont une hypothèse, à caler avec le garage. Et beaucoup de voitures vont de la
         cabine au contrôle sans case de remontage, ou y entrent sans case de préparation : les travaux courts, une heure ou deux, se
         glissent entre deux cases */
      h += '<div class="ck-lane-l">Restitutions<small>dates promises aux clients</small>' +
        '<span class="ck-plan-n">' + ico('info') + '<span>' + t('Rôles à caler avec vous. Seuls les travaux longs ont une case.') + '</span></span></div>' +
        DAYS.map((d, i) => '<div class="ck-lane' + (d[2] ? ' is-' + d[2] : '') + '"' + (i === 4 ? ' id="ck-fri"' : '') + '>' + lane(i) + '</div>').join('');
      plan.innerHTML = h;
      names(plan);

      eves = $$('[data-eve]', plan).map((cell) => {
        const slot = document.createElement('div'), over = document.createElement('span');
        slot.className = 'ck-eve';
        cell.appendChild(slot); cell.appendChild(over);
        return { cell: cell, slot: slot, over: over, name: cell.dataset.eve };
      });
      /* Peintres : le passage du soir leur est proposé à tous les deux, quelle que soit leur cabine ce jour-là.
         Un second bloc, au contour, dit l'horaire et « proposé » ; leur charge ne bouge pas tant qu'aucun n'a répondu. */
      ROWS.forEach((r, k) => {
        if (r[3] !== 'soir') return;
        const cell = $$('.ck-cell', plan)[k * 6 + 3], x = document.createElement('span');
        cell.classList.add('ck-cell--ask');
        x.className = 'ck-b ck-b--if ck-b--ask';
        x.innerHTML = '<span>' + t('18 h–21 h 30') + '</span><small>proposé</small>';
        cell.appendChild(x);
      });

      /* Les deux durées de la 911 : la fin prévue par l'atelier, et la date annoncée à la cliente, plus prudente */
      $('#ck-fil').setAttribute('aria-label', fr('Fil rouge : la 911 Carrera S, ' + caller().name));
      $('[data-fil="in"]', root).textContent = fr('dépôt ' + day(F.d) + ', ' + F.at + (F.d > 19 ? ' · semaine 52' : ''));
      $('[data-fil="ready"]', root).textContent = fr(day(F.out) + ', vers 13 h');
      $('[data-fil="out"]', root).textContent = fr(day(F.out) + ', à partir de 17 h 30');
    }

    /* v : la décision du jeudi ('' à prendre, 'soir' créneau du soir proposé, 'report' restitutions reportées).
       Le soir n'accueille qu'une voiture, la G63, qui a déjà l'accord de son client ; la MC20 est reportée dans les deux cas. */
    const THU5 = {
      '': ['bad', 'Cabines 150 %', 'alert', 'Jeudi : cabines à 150 %', 'sparkle'],
      soir: ['n', 'Soir proposé', 'clock', 'Jeudi : créneau du soir proposé', 'clock'],
      report: ['n', 'Cabines 100 %', 'check', 'Jeudi : cabines à 100 %', 'check-circle'],
    };
    function apply(v, animate) {
      const T = THU5[v];
      shown = v;
      plan.classList.toggle('is-eve', v === 'soir');
      const k = TIPS[5] ? TIPS[5].scale() : 1;
      eves.forEach((e) => {
        const first = e.over.getBoundingClientRect(), moved = v === 'soir' && e.name === 'G63';
        e.cell.classList.toggle('is-moved', moved);
        if (moved) {
          /* La G63 passe dans la case du soir : proposée, pas encore confirmée */
          e.slot.textContent = ''; e.slot.classList.add('is-open');
          e.over.className = 'ck-b ck-b--moved'; e.over.textContent = e.name;
          e.slot.appendChild(e.over);
          const cap = document.createElement('span');
          cap.textContent = 'proposé';
          e.slot.appendChild(cap);
          if (animate && first.width) {
            const lastR = e.over.getBoundingClientRect();
            e.over.style.transition = 'none';
            e.over.style.transform = 'translate(' + ((first.left - lastR.left) / k).toFixed(1) + 'px,' + ((first.top - lastR.top) / k).toFixed(1) + 'px)';
            void e.over.offsetWidth;
            e.over.style.transition = ''; e.over.style.transform = '';
          }
        } else {
          e.slot.classList.remove('is-open');
          e.slot.innerHTML = reading() ? 'Soir <br class="ck-br">fermé' : 'Soir<br>fermé';   // .ck-br : au téléphone, une seule ligne
          e.over.style.transform = '';
          /* Sans décision : le véhicule n'a pas de passage, en rouge. Décision prise : il est reporté, l'alerte redevient neutre. */
          e.over.className = 'ck-b ' + (v ? 'ck-b--gone' : 'ck-b--over');
          e.over.innerHTML = v ? '<span>' + esc(e.name) + '</span><small>reportée</small>' : ico('alert') + '<span>' + esc(e.name) + '</span><small>sans créneau</small>';
          e.cell.appendChild(e.over);
        }
      });
      ROWS.forEach((r, i) => {
        const L = load(r, week[i]), pct = Math.round(L[0] / L[1] * 100);
        const el = $('[data-load="' + i + '"]', plan), m = $('[data-meter="' + i + '"]', plan);
        el.textContent = pct + N + '%'; el.classList.toggle('is-over', pct > 100);
        el.title = fr(L[0] + ' demi-journées prises sur ' + L[1]);
        m.classList.toggle('is-over', pct > 100);
        m.firstElementChild.style.width = Math.min(100, pct) + '%';
        /* Le remontage de la G63, vendredi matin : il n'apparaît que si le passage du soir est proposé */
        if (r[3] === 'rem') {
          const b = $('.ck-b', $$('.ck-cell', plan)[i * 6 + 4]);
          b.className = 'ck-b ' + (v === 'soir' ? 'ck-b--if' : 'ck-b--off');
          b.innerHTML = v === 'soir' ? '<span>G63</span><small>remontage</small>' : '<span>Libre</span>';
        }
        /* L'accueil rend, vendredi après-midi, ce qui n'a pas été reporté */
        if (r[3] === 'rend') $$('.ck-b', $$('.ck-cell', plan)[i * 6 + 4])[1].firstElementChild.textContent = many(lanes(4)[0]);
      });
      $('[data-thu]', plan).innerHTML = state(T[0], T[1], T[2]);
      chip.className = 'chip' + (v ? '' : ' chip--bad');
      chip.innerHTML = ico(T[2]) + '<span>' + fr(T[3]) + '</span>';
      $('#ck-fri').innerHTML = lane(4);
      sug.classList.toggle('is-done', !!v);
      $('use', sug).setAttribute('href', '#i-' + T[4]);
      $('#ck-sug-t').innerHTML = v === 'soir'
        ? '<b>' + tight(THU_ASK + '.') + '</b> ' + tight("Si l'un d'eux accepte, la G63 passe en cabine 1 jeudi de 18 h à 21 h 30, est remontée vendredi matin et sort comme promis. M. Darmon reçoit une nouvelle date pour la MC20, jeudi 24.")
        : v ? '<b>' + tight('G63 reportée à mercredi 23, MC20 à jeudi 24.') + '</b> ' + tight('M. Ruiz et M. Darmon ont reçu leur nouvelle date. Jeudi, il reste quatre véhicules pour quatre passages.')
        : '<b>' + tight('Créneau possible : jeudi de 18 h à 21 h 30, en cabine 1, pour la G63.') + '</b> ' + tight("M. Ruiz a donné son accord : elle sortirait vendredi, comme promis. La MC20 attend l'accord de M. Darmon sur un supplément : elle passe à jeudi 24.");
      const btn = $('#ck-sug-go');
      btn.className = 'btn ck-btn ' + (v ? 'btn--ghost' : 'btn--primary');
      btn.textContent = v ? 'Annuler' : 'Proposer aux peintres';
    }
    /* Le bouton écrit l'état partagé ; l'écran se redessine par son abonnement, comme quand la décision vient d'« Aujourd'hui » */
    once(root, '#ck-sug-go');
    $('#ck-sug-go').addEventListener('click', () => {
      set({ jeudi: thuOf() ? '' : 'soir' });
      if (thuOf()) MO.toast(ico('send') + '<span>' + t(THU_SENT) + '</span>'); else unsay();
    });
    /* (mode lecture : le jeudi revient d'abord dans la fenêtre, pour que la G63 se déplace sous les yeux) */
    let shown = '';
    watch(() => {
      if (shown === thuOf()) return;
      if (here(5)) win(4);
      apply(thuOf(), here(5));
    });
    root.addEventListener('click', (e) => {
      const j = e.target.closest('[data-jour]');
      if (j) win(+j.dataset.jour);
    });
    onWidth(5, () => { if (lu !== reading()) { build(); apply(thuOf(), false); } win(); });
    build();
    apply(thuOf(), false);
    plan.dataset.de = de;
    MO.onEnter('cockpit', 5, () => { build(); apply(thuOf(), false); seat(); });
  });

  /* =====================================================================
     6 · Comptes : les ouvertures, marche par marche
     ===================================================================== */
  safe('comptes', () => {
    const root = screen(6), ov = overlay(6, $('#ck-veil-6'), $('#ck-modal-6'));
    const WEEKS = ['31 août', '7 sept.', '14 sept.', '21 sept.', '28 sept.', '5 oct.', '12 oct.', '19 oct.', '26 oct.', '2 nov.', '9 nov.', '16 nov.', '23 nov.', '30 nov.', '7 déc.', '14 déc.'];
    const WX = { 0: 'sept.', 5: 'oct.', 9: 'nov.', 14: 'déc.' };
    /* Ligne : [nom, lieu ou type, marche, jours sur la marche, état, prochaine action, responsable, bouton, message].
       Une ligne « Bloqué » nomme la marche et le remède, jamais le dirigeant : le responsable y est un rôle (« Direction »).
       Son prénom ne figure que là où une décision l'attend : la signature d'un contrat. */
    const SETS = {
      garages: {
        eye: 'Comptes' + N + '· garages partenaires : exemple, à brancher sur votre outil',
        /* le sous-titre du premier indicateur et tout le deuxième se calculent de l'entonnoir (render) ; stop : ce qui manque à ceux qui s'arrêtent */
        kpis: [['Garages partenaires actifs', '9', 'ok', '', 'building', 'arrow-up'], ['Ouvertures en cours', '', 'bad', '', 'refresh'], ["Délai d'ouverture moyen", '43 j', 'warn', 'objectif : 21 jours', 'clock'], ['Réservations en ligne', '186', '', 'ce mois-ci, via la plateforme', 'calendar']],
        stepsT: 'De la demande au compte actif', stepsS: 'demandes reçues depuis septembre',
        steps: [['Demande', 46, 0], ['Démo', 31, 4], ['Compte ouvert', 22, 6], ['Agenda en ligne', 13, 19], ['Première réservation', 11, 5], ['Actif', 9, 9]],
        jam: 3, stop: 'agenda en ligne', jamT: 'La marche qui bloque :', jamS: (n) => n + ' comptes ouverts, sans agenda en ligne.',
        chartT: 'Comptes ouverts par semaine', unit: ['compte ouvert', 'comptes ouverts'],
        weeks: [1, 1, 1, 0, 2, 1, 2, 1, 2, 1, 1, 2, 2, 1, 2, 2], goal: [2, 'Objectif : 2 par semaine'],
        listT: "Comptes en cours d'ouverture", listS: "les plus urgentes d'abord",
        rows: [
          ['Atelier Lumière', 'Lyon', 'Agenda en ligne', 21, 'bad', 'Prestations et créneaux à saisir', 'Direction', 'Aider', "Guide envoyé à Atelier Lumière : l'agenda se règle en 15 minutes, sans vous."],
          ['Detail Factory', 'Nantes', 'Agenda en ligne', 17, 'bad', 'Grille de tarifs à saisir', 'Direction', 'Aider', 'Guide envoyé à Detail Factory : la grille de tarifs se remplit en ligne.'],
          ['PPF Studio', 'Lille', 'Agenda en ligne', 12, 'warn', "Former l'équipe à l'agenda", 'Sarah D.', 'Planifier', 'Formation proposée à PPF Studio : trois créneaux envoyés.'],
          ['Atelier Riviera', 'Nice', 'Actif', 8, 'warn', 'Point à 30 jours', 'Direction', 'Planifier', 'Point à 30 jours proposé à Atelier Riviera.'],
          ['Carré Film', 'Bordeaux', 'Compte ouvert', 6, 'n', 'Envoyer le contrat', 'Sarah D.', 'Envoyer', 'Contrat envoyé à Carré Film, signature en ligne.'],
          ['Reflet Auto', 'Toulouse', 'Première réservation', 4, 'n', 'Partager la page de réservation', 'Sarah D.', 'Partager', 'Lien de réservation envoyé à Reflet Auto, prêt à publier.'],
          ['Garage du Parc', 'Strasbourg', 'Démo', 2, 'n', 'Date de démo à confirmer', 'Sarah D.', 'Relancer', 'Relance envoyée à Garage du Parc : date de démo à confirmer.'],
          ['Nord Covering', 'Rouen', 'Démo', 1, 'n', 'Proposer une date de démo', 'Sarah D.', 'Proposer', 'Trois dates de démo proposées à Nord Covering.'],
        ],
        inv: { t: 'Inviter un garage partenaire', l: 'Nom du garage partenaire', name: 'Studio Carat', city: 'Rennes', mail: 'contact@studio-carat.example',
          incl: ["Un guide pour régler l'agenda en 15 minutes", 'Grille de prestations PPF préremplie', 'Page de réservation prête à partager'],
          ok: "Le garage partenaire ouvre son compte et règle son agenda seul. Vous suivez chaque marche ici, sans rien ressaisir.", step: 'Demande' },
      },
      pros: {
        eye: 'Comptes' + N + '· clients pros : concessions, loueurs, flottes',
        /* [libellé, valeur, état, sous-titre, icône, icône d'état, finances : masquées en vue responsable] */
        kpis: [['Comptes pros actifs', '14', 'ok', '', 'building', 'arrow-up'], ['Ouvertures en cours', '', 'warn', '', 'refresh'], ["Part du chiffre d'affaires", '38 %', '', 'des comptes pros, en décembre', 'chart', '', 1], ['Délai de paiement moyen', '31 j', '', 'pour 30 jours convenus', 'clock', '', 1]],
        stepsT: 'De la demande au compte actif', stepsS: 'demandes reçues depuis septembre',
        steps: [['Demande', 28, 0], ['Rendez-vous', 19, 3], ['Essai, 1er véhicule', 12, 8], ['Contrat signé', 7, 12], ['Portail et tarifs', 5, 21], ['Actif', 3, 6]],
        jam: 4, stop: 'portail ni tarifs', jamT: 'La marche qui bloque :', jamS: () => 'tarifs et accès saisis à la main.',
        chartT: 'Contrats signés par semaine', unit: ['contrat signé', 'contrats signés'],
        weeks: [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1], goal: [1, 'Objectif : 1 par semaine'],
        listT: "Comptes en cours d'ouverture", listS: "les plus urgentes d'abord",
        rows: [
          ['Atelier Mécanique Passy', 'Mécanicien', 'Portail et tarifs', 19, 'bad', 'Grille de tarifs à valider', 'Direction', 'Valider', 'Grille de tarifs validée pour Atelier Mécanique Passy.'],
          ['Chauffeurs & Co', 'Flotte VTC', 'Essai, 1er véhicule', 12, 'warn', 'Relancer le gérant', 'Sarah D.', 'Relancer', 'Relance envoyée au gérant de Chauffeurs & Co.'],
          ['Monceau Conciergerie', 'Conciergerie', 'Portail et tarifs', 6, 'warn', 'Accès au portail à créer', 'Sarah D.', 'Créer', 'Accès au portail créés pour Monceau Conciergerie.'],
          ['LuxDrive Location', 'Loueur', 'Contrat signé', 1, 'n', 'Signer le contrat, prêt depuis lundi', BOSS, 'Signer'],
          ['VTC Prestige', 'Flotte VTC', 'Contrat signé', 5, 'n', "Bilan d'essai vendredi (X5 M)", 'Sarah D.', 'Planifier', "Bilan d'essai planifié vendredi avec VTC Prestige."],
          ['Rive Gauche Leasing', 'Loueur', 'Contrat signé', 3, 'n', 'Tarifs à proposer, jeudi à 10 h', 'Sarah D.', 'Confirmer', 'Rendez-vous de jeudi confirmé à Rive Gauche Leasing.'],
          ["Automobiles de l'Arche", 'Concession', 'Essai, 1er véhicule', 4, 'n', "Visite de l'atelier jeudi à 15 h", 'Sarah D.', 'Confirmer', "Visite de jeudi confirmée à Automobiles de l'Arche."],
          ['Seine Ouest Mobilité', 'Flotte', 'Rendez-vous', 1, 'n', 'Proposer un premier rendez-vous', 'Sarah D.', 'Proposer', 'Trois dates de rendez-vous proposées à Seine Ouest Mobilité.'],
        ],
        inv: { t: 'Inviter un client pro', l: 'Société', name: 'Étoile Chauffeurs Privés', city: 'Neuilly-sur-Seine', mail: 'direction@etoile-chauffeurs.example',
          incl: ['Contrat et grille de tarifs signés en ligne', 'Portail de dépôt et de suivi des véhicules', 'Facturation mensuelle regroupée'],
          ok: 'Le client signe, choisit sa grille et ouvre son portail seul. Vous suivez chaque marche ici.', step: 'Demande' },
      },
    };
    const SI = { ok: 'check-circle', warn: 'clock', bad: 'alert' };
    /* La marche à franchir, dite sur la ligne d'un compte comme une chose à faire : « Contrat signé » s'y lirait comme un état */
    const TODO = { 'Rendez-vous': 'Rendez-vous à caler', 'Essai, 1er véhicule': 'Essai à faire', 'Contrat signé': 'Contrat à signer', 'Portail et tarifs': 'Portail à ouvrir', Actif: 'Compte à activer',
      'Démo': 'Démo à faire', 'Compte ouvert': 'Compte à ouvrir', 'Agenda en ligne': 'Agenda à régler', 'Première réservation': 'Réservation à venir' };
    /* L'écran s'ouvre sur les clients pros ; l'onglet des garages partenaires reste une lecture à valider.
       Ce qui a été fait pendant la démonstration s'y ajoute : un compte invité est une demande de plus, en tête de liste ; le
       contrat LuxDrive signé (ici ou sur « Aujourd'hui ») passe deux marches, le contrat et le portail qui le suit, et compte
       dans la dernière semaine. */
    const keyOf = () => (ck().comptes === 'garages' ? 'garages' : 'pros');
    const guests = () => ck().invites.filter((g) => g.key === keyOf());
    const signed = () => keyOf() === 'pros' && ck().signe;
    const stepsOf = () => SETS[keyOf()].steps.map((s, i) => [s[0], s[1] + (i ? 0 : guests().length) + (signed() && (i === 3 || i === 4) ? 1 : 0), s[2]]);
    const weeksOf = () => SETS[keyOf()].weeks.map((v, i, a) => v + (signed() && i === a.length - 1 ? 1 : 0));
    const rowsOf = () => guests().map((g) => g.row).concat(SETS[keyOf()].rows).slice(0, 8);
    /* Mode lecture : l'histogramme est tracé à la largeur réelle de sa carte (un pixel du tracé pour un pixel d'écran,
       les libellés gardent leur taille) et à la hauteur que donne --ck-chart-h sur #ck-acc-cols (cockpit.lecture-6.css ;
       132 sans elle) ; aux tailles figées, 412 × 132. */
    const CHART_W = 412, CHART_H = 132;
    const chartNow = () => {
      const h = $('#ck-acc-cols');
      if (!reading() || !h || !h.clientWidth) return [CHART_W, CHART_H];
      return [h.clientWidth, parseInt(getComputedStyle(h).getPropertyValue('--ck-chart-h'), 10) || CHART_H];
    };
    let chartW = CHART_W, chartH = CHART_H;
    const chartMoved = () => { const n = chartNow(); return n[0] !== chartW || n[1] !== chartH; };
    function chart() {
      const d = SETS[keyOf()], w = weeksOf(), n = chartNow();
      chartW = n[0]; chartH = n[1];
      colChart($('#ck-acc-cols'), {
        w: chartW, h: chartH, vals: w, max: 3, ticks: [0, 1, 2, 3], goal: d.goal, label: d.chartT + ', seize dernières semaines',
        xs: WEEKS.map((x, i) => WX[i] || ''), tip: (i) => [w[i] + ' ' + d.unit[w[i] > 1 ? 1 : 0], 'Semaine du ' + WEEKS[i]],
      });
    }
    /* Gestes faits ligne par ligne, dans l'état partagé : compte|segment|nom, ou compte|segment|+nom pour la ligne d'invitation, qui ne
       touche jamais un compte listé du même nom ; |transmis après la clé : passé à la direction. Le contrat à signer, lui, est la
       décision n° 3 de l'écran 1 (transmis, signé). */
    const rowKey = (r, isGuest) => 'compte|' + keyOf() + '|' + (isGuest ? '+' : '') + r[0];
    const initials = (who) => who.split(' ').map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase();
    /* Ce qui revient à la direction (un contrat, une grille de tarifs), la responsable du garage le transmet. */
    const opBtn = (lbl, more, done) => '<button type="button" class="btn ck-btn" data-op-go' + (more || '') + (done ? ' aria-disabled="true">' + ico('check') + esc(done) : '>' + esc(lbl)) + '</button>';
    function row(r, i, fresh) {
      const lux = r[7] === 'Signer', dir = lux || r[6] === 'Direction', key = rowKey(r, fresh);
      const sent = lux ? ck().signe : done(key), relayed = dir && !sent && (lux ? ck().transmis : done(key + '|transmis')), blocked = r[4] !== 'n' && !sent;
      /* Signé, le contrat envoie les accès et les tarifs : il reste à rendre le compte actif, et plus aucune décision n'attend Mathieu */
      const step = lux && sent ? 'Actif' : r[2], who = lux && sent ? 'Direction' : r[6], next = !lux ? r[5] : sent ? 'Contrat signé, accès et tarifs envoyés' : relayed ? 'Signer le contrat, transmis par Sarah D.' : r[5];
      return '<div class="ck-op ck-in' + (fresh ? ' is-new' : '') + (sent ? ' is-sent' : relayed ? ' is-relayed' : '') + '" style="--i:' + i + '" data-op="' + i + '"><div class="ck-op-n"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>' +
        (fresh ? '<span class="chip chip--solid">Nouveau</span>' : pill(blocked ? r[4] : 'n', (blocked ? 'Bloqué depuis ' : 'Depuis ') + r[3] + ' j')) +
        (dir ? opBtn(lux ? 'Lire et signer' : r[7], ' data-only="direction"', sent && 'Fait') + opBtn('Transmettre', ' data-only="garage" data-relay', sent ? (lux ? 'Signé' : 'Fait') : relayed && 'Transmis') : opBtn(r[7], '', sent && 'Fait')) +
        '<div class="ck-op-a"><span class="chip">' + esc(TODO[step] || step) + '</span><b>' + t(next) + '</b><span class="ck-av">' + initials(who) + '</span><span>' + t(who) + '</span></div></div>';
    }
    function render() {
      const key = keyOf(), d = SETS[key], steps = stepsOf(), weeks = weeksOf(), max = steps[0][1], tmax = Math.max.apply(null, steps.map((s) => s[2]));
      /* Les deux onglets, la même règle : une ouverture est en cours dès la deuxième marche et jusqu'au compte actif ; celles qui
         sont arrêtées sont arrivées à la marche d'avant celle qui bloque, sans la franchir. Tout se lit dans l'entonnoir voisin. */
      const active = steps[5][1], opening = steps[1][1] - active, stuck = steps[d.jam - 1][1] - steps[d.jam][1];
      const kpis = d.kpis.map((k, i) => i === 0 ? [k[0], k[1], k[2], '+' + active + ' depuis septembre', k[4], k[5]]
        : i === 1 ? [k[0], String(opening), k[2], stuck + ' sans ' + d.stop, k[4]] : k);
      $('#ck-acc-eye').textContent = d.eye;
      $$('#ck-acc-seg button', root).forEach((b) => { b.classList.toggle('on', b.dataset.set === key); b.setAttribute('aria-pressed', b.dataset.set === key); });
      $('#ck-acc-kpis').innerHTML = kpis.map((k, i) =>
        '<article class="ck-kpi ck-in" style="--i:' + i + '"><span class="ck-kpi-l">' + t(k[0]) + ico(k[4]) + '</span><b class="ck-kpi-v"">' + (k[6] ? fin(t(k[1])) : t(k[1])) + '</b>' +
        (k[2] ? state(k[2], k[3], k[5] || SI[k[2]]) : '<span class="ck-kpi-s">' + t(k[3]) + '</span>') + '</article>').join('');
      $('#ck-acc-steps').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.stepsT) + '</h2><span class="ck-hs">' + t(d.stepsS) + '</span></div>' +
        '<div class="ck-steps-h"><span>Marche</span><span>Comptes</span><span>Passage</span><span>Temps moyen</span></div><div class="ck-stp-list">' +
        steps.map((s, i) => {
          const pass = i ? Math.round(s[1] / steps[i - 1][1] * 100) : 0, jam = i === d.jam;
          return '<div class="ck-stp' + (jam ? ' is-jam' : '') + '"><b>' + t(s[0]) + '</b>' +
            '<div class="ck-hbar' + (jam ? ' is-on' : '') + '" tabindex="0" data-tv="' + s[1] + ' comptes" data-tl="' + esc(fr(s[0] + (i ? ' · ' + pass + ' % de la marche précédente, ' + s[2] + ' j pour la franchir' : ' · point de départ'))) + '">' +
            '<i style="--k:' + (s[1] / max).toFixed(3) + ';--i:' + i + '"></i><b>' + s[1] + '</b></div>' +
            '<span class="ck-stp-p">' + (i ? pass + N + '%' : '') + '</span>' +
            '<span class="ck-stp-t">' + (i ? '<i style="--k:' + (s[2] / tmax).toFixed(3) + '"></i>' + s[2] + N + 'j' : '') + '</span></div>';
        }).join('') + '</div><p class="ck-stp-note">' + ico('alert') + '<b>' + t(d.jamT) + '</b><span>' + t(d.jamS(stuck)) + '</span></p>';
      $('#ck-acc-chart').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.chartT) + '</h2><span class="ck-hs">' + t(dec(weeks.reduce((a, b) => a + b, 0) / weeks.length) + ' par semaine en moyenne') + '</span></div><div id="ck-acc-cols"></div>';
      chart();
      $('#ck-acc-open').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.listT) + '</h2><span class="ck-hs">' + t(rowsOf().length + ' affichées, ' + (guests().length ? 'les nouvelles en tête' : d.listS)) + '</span></div><div class="ck-op-list">' +
        rowsOf().map((r, i) => row(r, i, i < guests().length)).join('') + '</div>';
      $('#ck-invite').lastChild.textContent = key === 'garages' ? 'Inviter un partenaire' : 'Inviter un client pro';
      names(root);
    }
    /* Changer de segment rejoue l'entrée des lignes ; une décision, une invitation les redessinent sur place */
    const main = $('.d-main', root), redraw = () => { main.classList.remove('ck-still'); render(); };
    const modal = $('#ck-modal-6');
    function invite(from) {
      const v = SETS[keyOf()].inv;
      modal.setAttribute('aria-label', 'Inviter un compte');
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">' + t('Ouverture par le ' + (keyOf() === 'garages' ? 'garage' : 'client') + ' lui-même') + '</p><h2 class="ck-dr-t">' + t(v.t) + '</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer">' + ico('x') + '</button></div>' +
        '<label class="ck-field">' + t(v.l) + '<input id="ck-inv-name" type="text" autocomplete="off" value="' + esc(v.name) + '"></label>' +
        '<div class="ck-fields"><label class="ck-field">Ville<input id="ck-inv-city" type="text" autocomplete="off" value="' + esc(v.city) + '"></label>' +
        '<label class="ck-field">E-mail du gérant<input id="ck-inv-mail" type="email" autocomplete="off" enterkeyhint="send" value="' + esc(v.mail) + '"></label></div>' +
        '<p class="ck-field-e" id="ck-inv-err" role="alert" hidden></p>' +
        '<ul class="ck-incl">' + v.incl.map((x) => '<li>' + ico('check') + t(x) + '</li>').join('') + '</ul>' +
        '<div class="ck-dr-f"><button type="button" class="btn ck-btn btn--ghost" data-close>Annuler</button>' +
        '<button type="button" class="btn ck-btn btn--primary" data-send>' + ico('send') + "Envoyer l'invitation</button></div>", from);
    }
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !e.target.matches('.ck-field input')) return;
      e.preventDefault(); $('[data-send]', modal).click();
    });
    root.addEventListener('click', (e) => {
      const s = e.target.closest('[data-set]');
      if (s) { if (s.dataset.set !== keyOf()) { ck().comptes = s.dataset.set; redraw(); } return; }   // segment déjà choisi : rien à refaire
      const inv = e.target.closest('#ck-invite');
      if (inv) { invite(inv); return; }
      if (e.target.closest('[data-signer]')) {
        set({ signe: true });
        ov.close();
        MO.toast(ico('send') + '<span>' + t('Contrat signé. LuxDrive Location reçoit ses accès au portail.') + '</span>');
        return;
      }
      if (e.target.closest('[data-send]')) {
        const mail = $('#ck-inv-mail'), err = $('#ck-inv-err');
        if (!/^\S+@\S+\.\S+$/.test(mail.value.trim())) {
          mail.setAttribute('aria-invalid', 'true');
          err.hidden = false; err.textContent = fr("Indiquez l'e-mail du gérant : l'invitation part à cette adresse.");
          mail.focus();
          return;
        }
        const key = keyOf(), v = SETS[key].inv, name = $('#ck-inv-name').value.trim() || v.name, city = $('#ck-inv-city').value.trim() || v.city;
        const row = [name, city, v.step, 0, 'n', 'Invitation envoyée, suivi automatique', 'Modena OS', 'Suivre', 'Invitation suivie : rappel automatique dans 3 jours.'];
        const faits = Object.assign({}, ck().faits);
        delete faits['compte|' + key + '|+' + name];   // nouvelle invitation : sa ligne repart à neuf, même sous le nom de la précédente ; un compte listé du même nom garde son geste
        set({ invites: [{ key: key, row: row }].concat(ck().invites.filter((g) => g.key !== key || g.row[0] !== name)).slice(0, 4), faits: faits });   // quatre au plus : LuxDrive, quatrième de la liste, reste en vue
        ov.open('<div class="ck-modal-ok">' + state('ok', 'Invitation envoyée') + '<h2 class="ck-dr-t">' + esc(name) + '</h2><p>' + t(v.ok) + '</p>' +
          '<button type="button" class="btn ck-btn btn--primary" data-close>Fermer</button></div>', () => { showAccount(name); return $('[data-op-go]', lineOf(name)); });
        return;
      }
      const go = e.target.closest('[data-op-go]');
      if (go) {
        const i = +go.closest('.ck-op').dataset.op, d = rowsOf()[i];
        /* déjà fait : le bouton garde le focus (aria-disabled), un second appui au clavier ne renvoie rien */
        if (go.getAttribute('aria-disabled') === 'true') return;
        const relay = go.hasAttribute('data-relay');
        /* La responsable transmet : « Transmis » chez elle, à faire chez Mathieu. Il signe le contrat : « Fait » chez lui, « Signé » chez elle. */
        if (!relay && d[7] === 'Signer') {   // la direction lit le contrat, puis le signe ; à la fermeture, le bouton de la ligne reprend le focus, même redessiné
          modal.setAttribute('aria-label', 'Contrat de ' + d[0]);
          ov.open(contract(), () => $('[data-op-go]', lineOf(d[0])));
          return;
        }
        const lux = d[7] === 'Signer', key = rowKey(d, i < guests().length);
        if (relay && lux) set({ transmis: true }); else mark(relay ? key + '|transmis' : key);
        MO.toast(ico('send') + '<span>' + t(!relay ? d[8] : lux ? 'Contrat de ' + d[0] + ' transmis à ' + BOSS + ' pour signature.' : d[0] + ' : transmis à ' + BOSS + '.') + '</span>');
      }
    });
    /* Mode lecture : deux retouches du document que la feuille ne peut pas faire (cockpit.lecture-6.css), défaites aux tailles figées.
       L'histogramme se lit après les comptes : il les suit, pour que le clavier et le lecteur d'écran gardent l'ordre de l'œil.
       Au téléphone le bouton dit « Inviter », à côté du titre : son libellé entier, que render() tient à jour, reste son nom. */
    const reflow = () => {
      const c = $('#ck-acc-chart'), list = $('#ck-acc-open'), col = $('.ck-acc>.ck-col', root), lbl = $('#ck-invite').lastChild;
      if (reading() && c.previousElementSibling !== list) list.after(c);
      if (!reading() && c.parentNode !== col) col.appendChild(c);
      const phone = reading() && document.getElementById('player').dataset.read === 's';
      if (phone && lbl.nodeType === 3) lbl.replaceWith(Object.assign(document.createElement('span'), { className: 'ck-sr', textContent: lbl.textContent }));
      if (!phone && lbl.nodeType === 1) lbl.replaceWith(lbl.textContent);
    };
    onWidth(6, reflow);
    MO.onEnter('cockpit', 6, reflow);
    onWidth(6, () => { if (chartMoved()) { chart(); names(root); } });
    render();
    watch(() => still(main, render));
    MO.onEnter('cockpit', 6, () => { ov.close(); redraw(); });
    /* Arrivé de « Voir le compte », ou d'une invitation : la ligne du compte s'allume, au milieu de l'écran quand la page défile */
    const lineOf = (name) => $$('.ck-op', root).find((n) => $('.ck-op-n b', n).textContent === name);
    showAccount = (name) => {
      const l = lineOf(name), vp = document.getElementById('viewport');
      if (!l) return;
      l.classList.remove('is-new'); void l.offsetWidth; l.classList.add('is-new');
      if (!vp || vp.scrollHeight <= vp.clientHeight) return;
      const a = l.getBoundingClientRect(), b = vp.getBoundingClientRect();
      vp.scrollTop += a.top + a.height / 2 - b.top - b.height / 2;
    };
  });

  /* =====================================================================
     7 · Rentabilité approchée, par prestation (réservée à la direction)
     ===================================================================== */
  safe('rentabilité', () => {
    const root = screen(7);
    /* Une estimation au jour le jour, à côté du suivi mensuel que les cabinets du dirigeant lui fournissent.
       [prestation, prix moyen TTC, temps réel (min, tablettes), référence (min), produits € (fiche d'étapes ; null : pas encore saisis)]
       Temps réels et références repris de « Goulots » (cockpit-3) ; seule la fiche du Lavage essentiel est remplie, produits compris.
       Les pourcentages cités en réunion (80, 20, 60 %) restent à faire préciser : aucune marge affichée ne les reprend. */
    const RT = [
      ['Lavage essentiel', 115, 134, 120, 6.4],
      ['Lavage intégral', 240, 250, 240, null],
      ['Céramique', 1690, 680, 600, null],
      ['PPF face avant', 1920, 450, 420, null],
      ['Déchromage', 980, 310, 270, null],
      ['Polissage et lustrage', 890, 390, 360, null],
      ["Peinture d'un élément", 620, 290, 270, null],
    ];
    const RATE = 30;   // € de l'heure chargée : hypothèse affichée, à remplacer par celle du dirigeant
    const hm = (m) => Math.floor(m / 60) + N + 'h' + N + String(m % 60).padStart(2, '0');
    const eur = (v) => fmt(v, 2) + N + '€';
    $('#ck-rt tbody').innerHTML = RT.map((r) => {
      const full = r[4] !== null, ht = Math.round(r[1] / 1.2 * 100) / 100, work = r[2] * RATE / 60, left = ht - work - (r[4] || 0);
      const pct = Math.round(left / ht * 100);
      const tv = (full ? pct + ' % · ' + eur(left) : '≤' + N + pct + ' % · au plus ' + eur(left)) + ' par prestation';
      const tl = eur(ht) + ' HT − ' + eur(work) + ' de temps' + (full ? ' − ' + eur(r[4]) + ' de produits' : ', produits non saisis');
      /* mode lecture (cockpit.lecture-7.css) : ce que devient le prix HT de la fiche complète, en une barre ; masquée ailleurs */
      const part = (v) => (v / ht * 100).toFixed(1) + '%';
      const cut = full ? '<span class="ck-rt-cut" aria-hidden="true" style="--t:' + part(work) + ';--p:' + part(r[4]) + '" hidden><i>' + eur(work) + ' de temps</i><i></i><i>' + eur(left) + '</i>' +
        '<span>' + eur(ht) + ' HT</span><span>' + eur(r[4]) + ' de produits</span></span>' : '';
      return '<tr' + (full ? ' class="is-full"' : '') + '><th scope="row"><b>' + esc(r[0]) + '</b><small>' + t(full ? 'fiche de 12 étapes' : 'durée du catalogue') + '</small></th>' +
        '<td><b>' + t(fmt(r[1]) + ' €') + '</b></td>' +
        '<td><span class="ck-rt-tm"><b>' + hm(r[2]) + '</b> / ' + hm(r[3]) + '</span>' +
        '<span class="ck-hours is-over" aria-hidden="true"><i style="--v:' + (r[3] / r[2] * 100).toFixed(1) + '%"></i></span></td>' +
        '<td>' + (full ? '<b>' + eur(r[4]) + '</b>' : '<span class="ck-rt-todo">' + ico('pen') + 'à compléter</span>') + '</td>' +
        '<td><span class="ck-rt-m' + (full ? '' : ' is-cap') + '" tabindex="0" data-tv="' + esc(fr(tv)) + '" data-tl="' + esc(fr(tl)) + '">' +
        '<b>' + (full ? '' : '≤' + N) + pct + N + '%</b><small>' + (full ? 'produits compris' : 'hors produits') + '</small></span>' + cut + '</td></tr>';
    }).join('');

    /* Comptes pros à plus de 45 jours, comptés depuis la date de facture (aujourd'hui : mardi 15 décembre).
       Seules les factures en retard sont montrées : 31 200 € sur 3 comptes, comme la tuile du haut.
       [payeur, type, factures : [date de facture, jours depuis, montant €]] */
    const PAY = [
      ['Groupe Étoile', 'Concession', [['2 oct.', 74, 8200], ['16 oct.', 60, 6900], ['28 oct.', 48, 4300]]],
      ['Prestige Rent Étoile', 'Loueur', [['23 oct.', 53, 4800]]],
      ['Flotte Altéa', 'Flotte', [['9 oct.', 67, 3400], ['27 oct.', 49, 3600]]],
    ];
    const due = (p) => p[2].reduce((a, f) => a + f[2], 0);
    const bills = (n) => n > 1 ? n + ' factures' : '1 facture', dueSt = $('#ck-pay-st');
    function payers() {
      const sent = (p) => done('facture|' + p[0]);
      $('#ck-pay').innerHTML = PAY.map((p, i) =>
        '<div class="ck-pay-r' + (sent(p) ? ' is-sent' : '') + '" data-pay="' + i + '"><div class="ck-pay-n"><b>' + esc(p[0]) + '</b><span>' + t(p[1] + ' · ' + bills(p[2].length)) + '</span></div>' +
        '<b class="ck-pay-v">' + t(fmt(due(p)) + ' €') + '</b>' +
        '<button type="button" class="btn ck-btn" data-dun' + (sent(p) ? ' aria-disabled="true">' + ico('check') + 'Relancé' : '>' + ico('send') + 'Relancer') + '</button>' +
        '<ul class="ck-pay-f" aria-label="' + esc(fr(bills(p[2].length) + ' à plus de 45 jours')) + '">' +
        p[2].map((f) => '<li><span>' + t('Facture du ' + f[0]) + '</span><span>' + t(f[1] + ' jours') + '</span><b>' + t(fmt(f[2]) + ' €') + '</b></li>').join('') +
        '</ul></div>').join('');
      const n = PAY.filter((p) => !sent(p)).length;
      dueSt.className = 'ck-st ck-st--' + (n ? 'bad' : 'ok');
      put(dueSt, ico(n ? 'alert' : 'check-circle') + t(n > 1 ? n + ' comptes pros à relancer' : n ? '1 compte pro à relancer' : PAY.length + ' relances envoyées'));
      names(root);
    }
    root.addEventListener('click', (e) => {
      /* Vue garage : « Démonstration : vue direction » rend les chiffres, et le focus passe au titre de l'écran */
      if (e.target.closest('[data-ck-role-to]')) {
        setRole('direction');
        const h = $('.d-title', root);
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
        return;
      }
      const b = e.target.closest('[data-dun]');
      if (!b) return;
      const r = b.closest('.ck-pay-r'), p = PAY[+r.dataset.pay];
      /* déjà relancé : le bouton garde le focus (aria-disabled), un second appui au clavier ne renvoie rien */
      if (r.classList.contains('is-sent')) return;
      mark('facture|' + p[0]);
      MO.toast(ico('send') + '<span>' + t('Relance envoyée à ' + p[0] + ', avec ' + (p[2].length > 1 ? 'les ' + p[2].length + ' factures' : 'la facture') + ' et le lien de paiement.') + '</span>');
    });
    payers();
    watch(() => still($('#ck-pay'), payers));
    MO.onEnter('cockpit', 7, payers);
  });
})();
