/* Modena OS · Cockpit (produit 02, côté direction) : 7 écrans grand format.
   Le contenu est rendu au chargement (ce fichier s'exécute avant MO.boot), puis chaque écran
   remet son état de départ à l'entrée via MO.onEnter. Minuteries : MO.later / MO.every uniquement.
   Données fictives, cohérentes avec les deux autres produits (dossier fil rouge MP-26-1248). */
(function () {
  'use strict';

  /* Prénom du dirigeant : la seule constante à changer pour personnaliser l'accueil. */
  const BOSS = 'Mathieu';

  const MO = window.MO;
  if (!MO) return;
  const $ = MO.$, $$ = MO.$$;
  /* Même format que MO.fmt, avec une espace insécable pleine : l'espace fine (U+202F) est presque invisible en Outfit. */
  const fmt = (n, d) => MO.fmt(n, d).replace(/\u202f/g, '\u00a0');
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
    .replace(/ · /g, N + '· ');   // une ligne ne commence jamais par « · »
  const t = (s) => esc(fr(s));
  const dec = (n) => fmt(n, 1);
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[cockpit] ' + name, e); } };
  /* Compteur animé, calqué sur MO.count (même courbe, même durée) mais avec le format ci-dessus.
     o.each(v) : appelé à chaque image avec la valeur affichée (arrondie), pour qu'un libellé suive le nombre. */
  function count(el, to, o) {
    o = o || {};
    const from = o.from || 0, dur = o.dur || 900, d = o.decimals || 0, pre = o.prefix || '', suf = o.suffix || '';
    const set = (v) => { el.textContent = pre + fmt(v, d) + suf; if (o.each) o.each(+v.toFixed(d)); };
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
    return { show: show, hide: hide, fromClient: fromClient, scale: scale };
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
      wide.forEach((h) => { if (here(h[0])) safe('largeur ' + h[0], h[1]); });
    }).observe(dev);
  });
  function overlay(step, veil, panel) {
    let opener = null;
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
    const o = {
      step: step,
      fit: fit,
      isOpen: () => !panel.hidden,
      open: (html, from) => {
        opener = from || null;
        panel.innerHTML = html;
        veil.hidden = false; panel.hidden = false;
        fit();
        const x = $('[data-close]', panel);
        if (x) x.focus({ preventScroll: true });
      },
      close: (quiet) => {
        if (panel.hidden) return;
        veil.hidden = true; panel.hidden = true; panel.innerHTML = '';
        if (quiet !== true && opener && opener.isConnected) opener.focus({ preventScroll: true });
        opener = null;
      },
    };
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
    s += '<line class="ck-ref" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(Y(o.goal[0])) + '" y2="' + f(Y(o.goal[0])) + '"/>' +
      '<text class="ck-ref-t" x="' + (W - R) + '" y="' + f(Y(o.goal[0]) - 6) + '" text-anchor="end">' + esc(o.goal[1]) + '</text></svg>' +
      '<table class="ck-sr"><caption>' + esc(o.label) + '</caption><tbody>' +
      o.vals.map((v, i) => '<tr><th scope="row">' + esc(o.tip(i)[1]) + '</th><td>' + v + '</td></tr>').join('') + '</tbody></table>';
    host.innerHTML = s;
  }

  /* =====================================================================
     Qui regarde : la direction voit tout ; la responsable du garage voit les arrivées, les attentes,
     les véhicules en cours et les tâches, sans les finances. Le choix vit dans MO.state.cockpit.role.
     ===================================================================== */
  const ROLES = {
    direction: { who: BOSS, what: 'Direction', av: BOSS.charAt(0), seg: 'Direction' },
    garage: { who: 'Sarah D.', what: 'Responsable du garage', av: 'S', seg: 'Responsable du garage' },
  };
  MO.state.cockpit = MO.state.cockpit || { role: 'direction' };
  const roleOf = () => (MO.state.cockpit && MO.state.cockpit.role === 'garage' ? 'garage' : 'direction');
  const roleHooks = [];
  /* Notification « Nouveau devis web » de l'écran 1, posée par le bloc « Aujourd'hui » :
     un seul message en haut de l'écran, le message qui arrive la remplace. */
  let dropNotif = () => {};
  function applyRole() {
    const r = roleOf();
    $$('.screen[data-product="cockpit"]').forEach((sc) => { sc.dataset.ckRole = r; });
    $$('[data-ck-role-pick]').forEach((b) => {
      const on = b.dataset.ckRolePick === r;
      b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on);
    });
    roleHooks.forEach((fn) => safe('rôle', () => fn(r)));
  }
  function setRole(r) {
    if (r === roleOf()) return;
    MO.state.cockpit = MO.state.cockpit || {};
    MO.state.cockpit.role = r;
    applyRole();
    dropNotif();
    MO.toast(ico(r === 'garage' ? 'lock' : 'eye') + '<span>' + t(r === 'garage'
      ? 'Vue de Sarah D., responsable du garage : arrivées, attentes, véhicules et tâches. Les finances restent à la direction.'
      : 'Vue direction : tout le Cockpit, finances comprises.') + '</span>', 3600);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ck-role-pick]');
    if (b) setRole(b.dataset.ckRolePick);
  });
  /* Montant réservé à la direction : la valeur, ou un cadenas dans la vue garage */
  const fin = (html, label) => '<span class="ck-fin-v" data-only="direction">' + html + '</span><span class="ck-fin-m" data-only="garage">' + ico('lock') + t(label || 'Vue direction') + '</span>';

  /* =====================================================================
     Jeudi, cabines saturées : une seule décision, lue par « Aujourd'hui », « Goulots » et « Planning ».
     Elle vit dans MO.state.cockpit.jeudi : '' (à prendre), 'soir' (un passage du soir proposé aux peintres pour la G63,
     accord à recueillir ; la MC20, qui attend l'accord de son client, est reportée) ou 'report' (G63 et MC20 reportées,
     clients prévenus). Prise ou annulée sur un écran, elle se lit sur les autres : chacun s'abonne par thuHooks.
     ===================================================================== */
  const thuOf = () => { const v = (MO.state.cockpit || {}).jeudi; return v === 'soir' || v === 'report' ? v : ''; };
  const thuHooks = [];
  function setThu(v) {
    MO.state.cockpit = MO.state.cockpit || {};
    MO.state.cockpit.jeudi = v === 'soir' || v === 'report' ? v : '';
    thuHooks.forEach((fn) => safe('jeudi', () => fn(thuOf())));
  }
  /* Ce qui s'affiche une fois le créneau du soir proposé : une proposition, jamais un ordre donné aux peintres */
  const THU_ASK = 'Proposé à Sofiane A. et Julien P.' + N + '· réponse attendue avant midi';
  const THU_SENT = 'Créneau du soir proposé à Sofiane A. et Julien P. Réponse attendue avant midi.';

  /* Dépôt et restitution du fil rouge, lus dans Devis Express (MO.state.devis), avec des valeurs de repli.
     Le parcours n'a plus de jockey : un ancien libellé « par jockey » se lit comme un dépôt à l'atelier.
     La restitution s'annonce « à partir de » 17 h 30, jamais à heure ferme. */
  const devisArr = () => ((MO.state.devis || {}).arrivee || "Jeudi 17 déc., 9 h 00, dépôt à l'atelier").replace(/,\s*par jockey\s*$/, ", dépôt à l'atelier");
  const devisRes = () => ((MO.state.devis || {}).livraison || 'Mardi 22 déc., 17 h 30').replace(/,\s*(?:à partir de\s*)?(\d{1,2}\s*h\s*\d{2})\s*$/, ', à partir de $1');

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
      /* Mode compact (barre latérale masquée) : le même choix, en haut à droite de l'écran */
      const main = $('.d-main', sc), c = document.createElement('div');
      c.className = 'ck-roles-c';
      c.innerHTML = '<span aria-hidden="true">Vue</span><div class="seg" role="radiogroup" aria-label="Vue du Cockpit">' + picks('seg') + '</div>';
      main.appendChild(c);
    });
    $$('[data-ck-boss]').forEach((n) => { n.textContent = BOSS; });
    applyRole();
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
    let site = 'one';
    function renderPdj() {
      const all = site === 'all';
      pdjChip.hidden = !all;
      pdjSub.textContent = fr(all ? 'Hier, lundi 14 décembre · Tous les chiffres sont fictifs, Courbevoie compris' : 'Hier, lundi 14 décembre, et ce matin à 8 h 12');
      $$('#ck-sites [role="radio"]', root).forEach((b) => {
        const on = b.dataset.site === site;
        b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      });
      if (all) {
        pdj.innerHTML = '<table class="ck-proj"><caption class="ck-sr">Point du jour d\'hier, par site. Tous les chiffres sont fictifs, Courbevoie compris.</caption><thead><tr>' +
          '<th scope="col">Site</th><th scope="col">Demandes</th><th scope="col">dont curieux</th><th scope="col">Clients venus</th>' +
          '<th scope="col" data-only="direction">Panier moyen</th><th scope="col">Prestations faites</th><th scope="col">encaissées</th><th scope="col">Canal principal</th></tr></thead><tbody>' +
          SITES.map((g, i) => '<tr class="' + (i ? 'is-more' : 'is-first') + ' ck-in" style="--i:' + i + '"><th scope="row">' + (i ? '' : ico('pin')) + esc(g[0]) + '</th>' +
            '<td>' + g[1] + '</td><td>' + g[2] + '</td><td>' + g[3] + '</td><td data-only="direction">' + fmt(g[4]) + N + '€</td><td>' + g[5] + '</td><td>' + g[6] + '</td><td>' + esc(g[7]) + '</td></tr>').join('') +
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
      if (s && s.dataset.site !== site) { site = s.dataset.site; renderPdj(); }
    });

    /* Décision : [état, détail, message, puis pour une décision encore en attente de réponse : 'n' (état neutre) et l'icône du message] */
    const DONE = {
      slot: ['Accord à recueillir', THU_ASK + '. M. Darmon reçoit une nouvelle date pour la MC20.', THU_SENT, 'n', 'send'],
      shift: ['Clients prévenus', 'G63 et MC20 rendues la semaine suivante. M. Ruiz et M. Darmon reçoivent leur nouvelle date.', 'G63 et MC20 reportées à la semaine suivante. M. Ruiz et M. Darmon sont prévenus par SMS.'],
      invite: ['Invitation envoyée', "M. Delacroix reçoit trois créneaux pour venir voir et toucher les films à l'atelier.", 'Invitation envoyée à M. Delacroix : trois créneaux pour venir voir les films.'],
      call: ['Appel confié', 'Sarah D. appelle M. Delacroix à 9 h 30, fiche du devis ouverte.', 'Appel planifié à 9 h 30 pour Sarah D.'],
      sign: ['Contrat signé', 'LuxDrive Location reçoit ses accès au portail et sa grille de tarifs.', 'Contrat signé. LuxDrive Location reçoit ses accès.'],
      relay: ['Transmis à la direction', 'Mathieu reçoit le contrat LuxDrive à signer, avec la grille de tarifs.', 'Contrat transmis à Mathieu pour signature.'],
    };
    const rowA = $('[data-dec="a"]', root), chipA = $('#ck-thu-chip');
    /* Le compteur « à prendre », et la pastille « Aujourd'hui » de chaque barre latérale : sur cet écran, les décisions
       encore ouvertes ; sur les autres, trois moins celle du jeudi si elle est prise (les deux autres se reprennent ici). */
    function refresh() {
      const left = $$('.ck-dec-row:not(.is-done)', root).length, rest = 3 - (thuOf() ? 1 : 0);
      decCount.className = 'chip ' + (left ? 'chip--solid' : 'chip--ok');
      decCount.innerHTML = left ? left + ' à prendre' : ico('check-circle') + 'Journée cadrée';
      $$('.screen[data-product="cockpit"]').forEach((sc) => {
        const n = sc === root ? left : rest;
        $$('.ck-nav-n--hot', sc).forEach((b) => { b.textContent = n; b.style.visibility = n ? '' : 'hidden'; });
      });
    }
    const fill = (row, act) => {
      const d = DONE[act];
      $('.ck-dec-done', row).innerHTML = state(d[3] || 'ok', d[0]) + '<span>' + t(d[1]) + '</span><button type="button" class="ck-link" data-undo>Annuler</button>';
      row.classList.add('is-done');
    };
    /* La décision n° 1 suit le drapeau partagé : prise ici ou au Planning, elle s'affiche de la même façon.
       Une alerte réglée redevient neutre : la pastille « 6 véhicules pour 4 créneaux » quitte le rouge. */
    function syncThu() {
      const v = thuOf();
      if (v) fill(rowA, v === 'soir' ? 'slot' : 'shift'); else rowA.classList.remove('is-done');
      chipA.classList.toggle('chip--bad', !v);
      refresh();
    }
    thuHooks.push(syncThu);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b) {
        const act = b.dataset.act, row = b.closest('.ck-dec-row');
        dropNotif();   // un seul message en haut de l'écran : le retour de la décision remplace la notification
        if (act === 'account') { MO.state.ckAccounts = 'pros'; MO.go('cockpit-6'); return; }
        const d = DONE[act], had = document.activeElement === b;
        if (row === rowA) setThu(act === 'slot' ? 'soir' : 'report');
        else { fill(row, act); refresh(); }
        MO.toast(ico(d[4] || 'check-circle') + '<span>' + t(d[2]) + '</span>');
        const u = $('[data-undo]', row);
        if (u && had) u.focus({ preventScroll: true });   // le bouton disparaît : le focus passe à « Annuler »
        return;
      }
      const u = e.target.closest('[data-undo]');
      if (u) {
        const row = u.closest('.ck-dec-row');
        if (row === rowA) setThu('');
        else { row.classList.remove('is-done'); refresh(); }
        /* premier bouton visible : dans la vue garage, « Signer » (data-only="direction") est caché et « Transmettre » le remplace */
        const first = $$('.ck-dec-act .btn', row).find((n) => n.getClientRects().length);
        if (first) first.focus({ preventScroll: true });
      }
    });

    function countdowns() {
      const t0 = Date.now(), nodes = $$('[data-ck-cd]', root);
      const render = () => nodes.forEach((n) => {
        const left = Math.max(0, +n.dataset.ckCd - Math.floor((Date.now() - t0) / 1000));
        const h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60);
        n.textContent = 'dans ' + (h ? h + N + 'h' + N + String(m).padStart(2, '0') : m + N + 'min');
      });
      render();
      MO.every(render, 1000);
    }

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
    /* Un message est déjà affiché (décision, changement de vue) : la notification attend qu'il soit parti */
    function arrive() {
      if ($('.device.is-on .toast')) { MO.later(arrive, 300); return; }
      notif = document.createElement('button');
      notif.type = 'button'; notif.className = 'ck-notif'; notif.dataset.go = 'cockpit-4';
      notif.innerHTML = '<span class="ck-fi">' + ico('zap') + '</span><b>Nouveau devis web</b><span>Porsche 911 Carrera S</span><span class="ck-notif-x">' + t('· 1 850 – 2 150 €') + '</span><time>' + t('il y a 2 min') + '</time>';
      notifHost.appendChild(notif);
      MO.later(() => { if (notif) notif.classList.add('out'); }, 5200);
      MO.later(dropNotif, 5600);
    }
    MO.onEnter('cockpit', 1, () => {
      /* Les décisions 2 et 3 repartent à neuf ; la première garde ce qui a été décidé, ici ou au Planning */
      $$('.ck-dec-row', root).forEach((r) => { if (r !== rowA) r.classList.remove('is-done'); });
      syncThu();
      dropNotif();
      site = 'one';
      renderPdj();
      lead.classList.add('is-wait'); lead.classList.remove('is-in'); oldest.classList.remove('is-out');
      MO.later(() => {
        /* Le nouveau devis entre en haut du fil, le plus ancien en sort : le fil garde trois lignes et ne déborde jamais de sa carte */
        lead.classList.remove('is-wait'); lead.classList.add('is-in'); oldest.classList.add('is-out');
        arrive();
      }, 2000);
      countdowns();
    });
    MO.onLeave('cockpit', 1, dropNotif);
    renderPdj();
    syncThu();
  });

  /* =====================================================================
     2 · Atelier : vos états, et le flux par prestation
     ===================================================================== */
  /* Personne n'est attaché à une cabine : on tourne. Les initiales disent qui a le véhicule en main aujourd'hui. */
  const TEAM = { KB: 'Karim B.', TR: 'Thomas R.', LM: 'Lucas M.', SA: 'Sofiane A.', JP: 'Julien P.', MK: 'Mehdi K.', YT: 'Yanis T.', SD: 'Sarah D.' };
  /* Blocage : [étiquette, titre, détail, action, message] */
  const BLOCK = {
    devis: ['Attente devis', "Devis à établir après examen à l'atelier", 'Véhicule examiné ce matin, dès 8 h. Le chiffrage part avant midi.', 'Envoyer le devis pour accord en ligne', 'Devis envoyé. Le client le valide depuis son espace.'],
    pieces: ['Attente pièces', 'Aile avant gauche en commande', 'Livraison du fournisseur annoncée jeudi matin.', 'Relancer le fournisseur', 'Fournisseur relancé. Réponse attendue avant midi.'],
    accord: ['Attente client', 'Supplément de 380 € à valider', "Ancienne réparation trouvée au ponçage, à reprendre avant l'apprêt. Lien d'accord envoyé hier à 16 h 10.", "Renvoyer le lien d'accord", "Lien d'accord renvoyé par SMS."],
  };
  /* Véhicule : [étape, marque, modèle, plaque, client, en main, temps avant restitution, état, échéance, blocage, dossier, h vendues, h passées, commentaire]
     Pas de marge par dossier : la rentabilité approchée se lit par prestation, avec sa méthode, à l'écran 7.
     La dernière étape, « Restitution », réunit les véhicules terminés, prêts à rendre. */
  const FLOWS = [
    { id: 'car', tab: 'Carrosserie-peinture', full: 'Carrosserie-peinture',
      stages: [['Réception', 4], ['Démontage', 3], ['Tôlerie', 4], ['Préparation', 3], ['Peinture', 4], ['Remontage', 3], ['Finition et contrôle', 3], ['Restitution', 4]],
      cars: [
        [0, 'Porsche', 'Taycan 4S', 'GK-207-RM', 'Mme Aubry', 'TR', 'J-7', 'ok', 'mar. 22', '', 1247],
        [0, 'Aston Martin', 'DB11', 'FT-914-QA', 'M. Lefèvre', 'KB', 'J-8', 'ok', 'mer. 23', 'devis', 1246],
        [1, 'BMW', 'BMW M3', 'GA-655-LD', 'M. Benali', 'TR', 'J-6', 'ok', 'lun. 21', '', 1244, null, null, "À l'heure, sans la demi-journée d'avance : peinture samedi matin, remontage lundi."],
        [1, 'Lamborghini', 'Urus', 'GD-038-XP', 'Mme Vidal', 'TR', 'J-6', 'ok', 'lun. 21', '', 1243],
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
        [4, 'Aston Martin', 'Vantage', 'GA-198-JS', 'M. Koenig', 'SA', 'J-2', 'warn', 'jeu. 17', '', 1224, null, null, "À risque : en file d'attente pour une cabine."],
        [4, 'Maserati', 'Levante', 'FX-830-CV', 'Mme Tran', 'JP', 'J-3', 'ok', 'ven. 18', '', 1225],
        [5, 'Lamborghini', 'Huracán EVO', 'GB-961-MT', 'M. Elbaz', 'TR', 'J-1', 'ok', 'mer. 16', '', 1230],
        [5, 'Alpine', 'A110 S', 'GK-052-FH', 'Mme Girard', 'LM', 'J-1', 'ok', 'mer. 16', '', 1232],
        [6, 'Mercedes-AMG', 'AMG GT', 'FW-447-KX', 'M. Vasseur', 'KB', 'Retard 1 j', 'bad', 'hier', '', 1227, 19.5, 31, "En retard : reprise peinture. Restitution reportée à aujourd'hui, 17 h 30."],
        [6, 'Jaguar', 'F-Type R', 'GC-215-YN', 'M. Garnier', 'KB', 'dans 8 h', 'warn', '16 h 30', '', 1228, null, null, 'À risque : contrôle final à faire avant 16 h 30.'],
        [7, 'Maserati', 'Ghibli', 'GE-674-BP', 'Mme Royer', 'SD', 'dans 2 h', 'ok', '10 h 30', '', 1226],
        [7, 'Audi', 'RS6 Avant', 'FV-139-HL', 'M. Haddad', 'SD', 'dans 6 h', 'ok', '14 h 00', '', 1229, 11, 10],
      ] },
    { id: 'ppf', tab: 'PPF et films', full: 'PPF et films',
      stages: [['Réception', 2], ['Décontamination', 2], ['Découpe des films', 2], ['Pose', 2], ['Séchage et finitions', 2], ['Restitution', 3]],
      cars: [
        [0, 'Land Rover', 'Range Rover Sport', 'GM-045-TZ', 'Prestige Rent Étoile', 'SD', 'J-4', 'ok', 'sam. 19', '', 1222],
        [2, 'Porsche', '911 GT3', 'GK-733-VD', 'M. Castelli', 'YT', 'J-3', 'ok', 'ven. 18', '', 1221],
        [3, 'Rolls-Royce', 'Ghost', 'GL-501-AR', 'M. Brunel', 'YT', 'J-2', 'ok', 'jeu. 17', '', 1218, 32, 19],
        [5, 'Mercedes-AMG', 'AMG SL 63', 'GH-290-QE', 'Mme Weber', 'YT', 'J-1', 'ok', 'mer. 16', '', 1216],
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
     sur place sans être commencé, hors du garage */
  const SITU = {
    1247: ['wait', 'Pas commencé', 'Sur place depuis hier, 17 h 40. Démontage à 10 h.'],
    1246: ['wait', 'Pas commencé', 'Sur place depuis hier, 9 h 00. Devis à établir.'],
    1222: ['wait', 'Pas commencé', "Sur place depuis 8 h 05, remis à l'équipe. Décontamination à 9 h 00."],
    1214: ['out', 'Hors du garage', 'Jantes chez le partenaire, retour jeudi matin.'],
  };
  const DUE = { 'mer. 16': 'Mercredi 16 décembre', 'jeu. 17': 'Jeudi 17 décembre', 'ven. 18': 'Vendredi 18 décembre', 'sam. 19': 'Samedi 19 décembre', 'lun. 21': 'Lundi 21 décembre', 'mar. 22': 'Mardi 22 décembre', 'mer. 23': 'Mercredi 23 décembre' };
  const OPEN = ['mar. 15', 'mer. 16', 'jeu. 17', 'ven. 18', 'sam. 19', 'lun. 21', 'mar. 22', 'mer. 23'];
  const fullName = (c) => c[1] + ' ' + c[2].replace(/^(AMG|BMW) /, '');
  const START = ['35 min', '1 h 10', '50 min', '2 h 20', '25 min', '1 h 45', '40 min', '3 h 05', '1 h 20'];

  safe('atelier', () => {
    const root = screen(2), board = $('#ck-board'), tabs = $('#ck-flows'), filterEl = $('#ck-filter'), legend = $('#ck-legend'), band = $('#ck-states');
    const ov = overlay(2, $('#ck-veil-2'), $('#ck-drawer-2'));
    let flow = FLOWS[0], filter = 'all', open = null;
    const sent2 = new Set();   // dossiers prévenus ou relancés pendant cette visite : le tiroir rouvert garde l'action faite
    /* La légende de l'en-tête et la bande des états comptent tout le garage ; le filtre compte l'onglet affiché. */
    const all = { ok: 0, warn: 0, bad: 0 }, st = { wait: 0, out: 0, done: 0, run: 0 };
    FLOWS.forEach((f) => f.cars.forEach((c) => {
      all[c[7]]++;
      const S = SITU[c[10]];
      st[S ? S[0] : c[0] === f.stages.length - 1 ? 'done' : 'run']++;
    }));
    band.innerHTML = [
      ['calendar', "Attendus aujourd'hui", 3, '9 h 30, 11 h 00, 14 h 00', 'Range Rover Velar, céramique, à 9 h 30 ; Porsche Cayenne Coupé, PPF face avant, à 11 h 00 ; BMW M4, lavage essentiel, à 14 h 00'],
      ['clock', 'Sur place, pas commencés', st.wait, 'attente 1 h 50', 'attente moyenne avant démarrage : 1 h 50'],
      ['wrench', 'En cours', st.run, (all.warn + all.bad) + ' à surveiller', all.warn + ' à risque, ' + all.bad + ' en retard'],
      ['truck', 'Hors du garage', st.out, 'retour jeudi', 'jantes du Macan GTS chez le partenaire, retour jeudi'],
      ['check-circle', 'Terminés', st.done, 'prêts à rendre', 'prêts à rendre'],
      ['key', 'Rendus', 0, '4 prévus', 'aucun pour l\'instant, 4 restitutions prévues aujourd\'hui'],
    ].map((s, i) => '<div class="ck-state ck-in" style="--i:' + i + '" title="' + esc(fr(s[4])) + '"><span class="ck-state-l">' + ico(s[0]) + t(s[1]) + '</span>' +
      '<span class="ck-state-v"><b>' + s[2] + '</b><span aria-hidden="true">' + t(s[3]) + '</span><span class="ck-sr">' + t(', ' + s[4]) + '</span></span></div>').join('');

    function card(c, k) {
      const S = SITU[c[10]];
      return '<button type="button" class="ck-car ck-in' + (c[7] !== 'ok' ? ' ck-car--' + c[7] : '') + '" style="--i:' + k + '" data-car="' + flow.cars.indexOf(c) + '" aria-label="' +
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
      const n = { ok: 0, warn: 0, bad: 0 };
      flow.cars.forEach((c) => { n[c[7]]++; });
      const blocked = flow.cars.filter((c) => c[9]).length;
      tabs.innerHTML = FLOWS.map((f) => '<button type="button" role="tab" class="ck-tab' + (f === flow ? ' on' : '') + '" aria-selected="' + (f === flow) + '" tabindex="' + (f === flow ? 0 : -1) + '" data-flow="' + f.id + '" aria-label="' + esc(f.tab) + ', ' + f.cars.length + ' véhicule' + (f.cars.length > 1 ? 's' : '') + '">' + esc(f.tab) + '<b>' + f.cars.length + '</b></button>').join('');
      legend.innerHTML = '<span class="ck-hs">Temps avant restitution</span>' +
        '<span class="chip">' + ico('check-circle', 'ck-ic-ok') + all.ok + " à l'heure</span>" +
        '<span class="chip chip--warn">' + ico('clock') + all.warn + ' à risque</span>' +
        '<span class="chip chip--bad">' + ico('alert') + all.bad + ' en retard</span>';
      filterEl.innerHTML = [['all', 'Tous', flow.cars.length], ['watch', 'À surveiller', n.warn + n.bad], ['block', 'Bloqués', blocked]].map((f) =>
        '<button type="button" data-f="' + f[0] + '" class="' + (filter === f[0] ? 'on' : '') + '" aria-pressed="' + (filter === f[0]) + '" aria-label="' + f[1] + ', ' + f[2] + '">' + f[1] + '<b>' + f[2] + '</b></button>').join('');
      board.classList.toggle('ck-board--wide', flow.stages.length < 8);
      board.innerHTML = flow.stages.map((s, k) => {
        const cars = flow.cars.filter((c) => c[0] === k), jam = cars.length > s[1];
        let h = '<section class="ck-colm' + (jam ? ' ck-colm--jam' : '') + '" aria-label="' + esc(s[0]) + '"><div class="ck-colm-h"><div class="ck-colm-t"><span>' + esc(s[0]) + '</span>' +
          (jam ? '<span class="ck-jam">' + ico('alert') + 'Goulot</span>' : '') + '</div><div class="ck-colm-c"><span>' + cars.length + '/' + s[1] + '</span>' +
          '<div class="meter"><i style="--v:' + Math.min(100, cars.length / s[1] * 100) + '%"></i></div></div></div>';
        cars.forEach((c, j) => {
          if (jam && j === s[1]) h += '<div class="ck-queue">' + "File d'attente" + N + '· ' + (cars.length - s[1]) + '</div>';
          h += card(c, k);
        });
        if (!cars.length) h += '<div class="ck-none">Aucun véhicule</div>';
        return h + '</section>';
      }).join('');
      dim();
    }
    function dim() {
      $$('.ck-car', board).forEach((b) => {
        const c = flow.cars[+b.dataset.car];
        b.classList.toggle('is-dim', filter === 'watch' ? c[7] === 'ok' : filter === 'block' ? !c[9] : false);
      });
      $$('button', filterEl).forEach((b) => { b.classList.toggle('on', b.dataset.f === filter); b.setAttribute('aria-pressed', b.dataset.f === filter); });
    }
    function figures(c) {
      const i = flow.cars.indexOf(c), n = flow.stages.length;
      const hv = c[11] != null ? c[11] : 12 + (i * 7) % 17 + (i % 2 ? 0.5 : 0);
      const ratio = [0.04, 0.16, 0.38, 0.55, 0.72, 0.86, 0.95, 1][Math.round(c[0] * 7 / (n - 1))];
      /* Pas encore commencé : aucune heure passée. */
      const hp = c[12] != null ? c[12] : SITU[c[10]] && SITU[c[10]][0] === 'wait' ? 0 : Math.round(hv * ratio * 0.97 * 2) / 2;
      return [hv, hp];
    }
    /* Deux durées : ce que prévoit l'atelier, et ce qui a été annoncé au client (plus large, par précaution).
       La règle de la date prudente : une demi-journée d'avance au moins sur l'heure annoncée (la 911 du fil rouge :
       prête vers 13 h, annoncée à partir de 17 h 30). Une fin prévue la veille vers 16 h la tient largement. */
    /* Fin réelle quand la veille ne tient pas : la M3 est peinte samedi matin, puis remontée lundi, et n'a que 1 h 30
       d'avance (sa fiche le dit) ; la Taycan 4S est remontée lundi après la M3, finie et contrôlée mardi matin (Atelier, lundi 21) */
    const READY = { 1244: ['lun. 21, vers 16 h', "1 h 30 d'avance seulement"], 1247: ['mar. 22, vers 12 h', "5 h 30 d'avance sur l'annonce"] };
    function twoDur(c) {
      if (READY[c[10]]) return READY[c[10]];
      const last = c[0] === flow.stages.length - 1;
      if (last) return ['Prête', "prête avant l'heure annoncée"];
      if (c[7] === 'bad') return ["Aujourd'hui, vers 16 h 30", "promise hier : en retard sur l'annonce"];
      if (!/^J-/.test(c[6])) return ["Aujourd'hui, vers 16 h", c[7] === 'warn' ? "30 min d'avance seulement" : "en avance sur l'heure annoncée"];
      const i = OPEN.indexOf(c[8]);
      if (c[7] === 'warn') return [c[8] + ', vers 17 h', "30 min d'avance seulement"];
      return [(i > 1 ? OPEN[i - 1] : "Aujourd'hui") + ', vers 16 h', "une demi-journée d'avance au moins sur l'annonce"];
    }
    function sheet(c, from) {
      const st = flow.stages, k = c[0], B = c[9] ? BLOCK[c[9]] : null, fg = figures(c), S = SITU[c[10]], D2 = twoDur(c);
      const due = DUE[c[8]] ? DUE[c[8]] + ', à partir de 17 h 30' : c[8] === 'hier' ? 'Lundi 14 décembre, à partir de 17 h 30' : "Aujourd'hui, " + c[8];
      const left = st.length - 1 - k;
      const note = c[13] || ("À l'heure : " + (left > 1 ? left + ' étapes restantes' : left === 1 ? 'une étape restante' : 'véhicule prêt') + ', marge de sécurité tenue.');
      const start = S ? S[2] : START[(c[10] * 7) % START.length] + ' sur place avant la première étape';
      open = c;
      const done = sent2.has(c[10]);
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">' + esc(c[1]) + N + '· dossier <span class="nocaps">MP-26-' + c[10] + '</span></p><h2 class="ck-dr-t">' + esc(c[2]) + '</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer la fiche">' + ico('x') + '</button></div>' +
        '<div class="ck-dr-id"><span class="plate plate--s"><span>' + c[3] + '</span></span><span>' + t(c[4]) + '</span><span>·</span><span>' + esc(flow.full) + '</span></div>' +
        '<div class="ck-dr-box"><div class="ck-dr-eta"><div><span>Annoncée au client</span><b>' + t(due) + '</b></div>' + pill(c[7], c[6], true) + '</div>' +
        '<div class="ck-dr-k ck-dr-k--top"><span>Prête côté atelier</span><b>' + t(D2[0]) + '</b></div>' +
        '<p class="ck-dr-sub">' + t(D2[1]) + '</p>' +
        '<div class="ck-dr-k"><span>' + (S && S[0] === 'out' ? 'Hors du garage' : 'Attente avant démarrage') + '</span><span class="ck-dr-m">' + t(start) + '</span></div>' +
        '<p class="ck-dr-k ck-dr-k--note"><span>' + t(note) + '</span></p></div>' +
        '<ol class="ck-steps">' + st.map((s, j) => '<li class="' + (j < k ? 'done' : j === k ? 'now' : '') + '">' + esc(s[0]) +
          '<span>' + (j < k ? 'terminé' : j === k ? (S && S[0] === 'wait' ? 'pas commencé' : TEAM[c[5]] + N + (B ? '· bloqué' : S && S[0] === 'out' ? '· partenaire' : '· en cours')) : j === st.length - 1 ? t(c[8] === 'hier' ? '17 h 30' : c[8]) : '') + '</span></li>').join('') + '</ol>' +
        '<div class="ck-dr-box" data-only="direction">' + (c[9] === 'devis'
          ? '<div class="ck-dr-k"><span>Heures vendues</span><b>À chiffrer</b></div>'
          : '<div class="ck-dr-k"><span>Heures passées / vendues</span><b>' + dec(fg[1]) + N + 'h / ' + dec(fg[0]) + N + 'h</b></div>' +
            '<div class="ck-hours' + (fg[1] > fg[0] ? ' is-over' : '') + '"><i style="--v:' + (Math.min(fg[0], fg[1]) / Math.max(fg[0], fg[1]) * 100).toFixed(1) + '%"></i></div>' +
            (fg[1] > fg[0] ? '<div class="ck-dr-k"><span>Temps vendu dépassé</span>' + state('bad', dec(fg[1] - fg[0]) + ' h de plus') + '</div>' : '')) + '</div>' +
        '<p class="ck-dr-lock" data-only="garage">' + ico('lock') + '<span>' + t('Heures vendues du dossier : vue direction.') + '</span></p>' +
        '<div class="ck-dr-wait" id="ck-dr-wait">' + (B
          ? (done ? ico('check-circle', 'ck-ic-ok') + '<div><b>Action envoyée</b>' + t(B[4]) + '</div>' : ico('lock') + '<div><b>' + t(B[1]) + '</b>' + t(B[2]) + '</div>')
          : ico('check-circle', 'ck-ic-ok') + "<div><b>Aucun accord en attente</b>Le client est informé à chaque changement d'étape.</div>") + '</div>' +
        '<div class="ck-dr-f">' + (B
          ? '<button type="button" class="btn ck-btn btn--primary" data-unblock' + (done ? ' aria-disabled="true"' : '') + '>' + t(B[3]) + '</button>'
          : '<button type="button" class="btn ck-btn" data-tell' + (done ? ' aria-disabled="true"' : '') + '>' + ico('msg') + 'Prévenir le client</button>' +
            '<button type="button" class="btn ck-btn btn--ghost" data-go="cockpit-5">' + ico('calendar') + 'Voir le planning</button>') + '</div>', from);
    }
    root.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-flow]');
      if (tab) {
        const next = FLOWS.find((f) => f.id === tab.dataset.flow) || FLOWS[0];
        /* onglet déjà choisi : rien ne change (filtre, cartes, focus) */
        if (next !== flow) { flow = next; filter = 'all'; render(); }
        return;
      }
      const f = e.target.closest('[data-f]');
      if (f) { filter = f.dataset.f; dim(); return; }
      const car = e.target.closest('[data-car]');
      if (car) { sheet(flow.cars[+car.dataset.car], car); return; }
      if (e.target.closest('[data-unblock]') && open) {
        /* aria-disabled, pas disabled : le bouton garde le focus, qui ne tombe pas hors du tiroir */
        if (e.target.closest('[data-unblock]').getAttribute('aria-disabled') === 'true') return;
        const B = BLOCK[open[9]];
        $('#ck-dr-wait').innerHTML = ico('check-circle', 'ck-ic-ok') + '<div><b>Action envoyée</b>' + t(B[4]) + '</div>';
        e.target.closest('[data-unblock]').setAttribute('aria-disabled', 'true');
        sent2.add(open[10]);
        MO.toast(ico('send') + '<span>' + t(B[4]) + '</span>');
        return;
      }
      if (e.target.closest('[data-tell]') && open) {
        if (e.target.closest('[data-tell]').getAttribute('aria-disabled') === 'true') return;
        e.target.closest('[data-tell]').setAttribute('aria-disabled', 'true');
        sent2.add(open[10]);
        MO.toast(ico('msg') + '<span>' + t('SMS envoyé à ' + open[4] + ' : le point du jour sur son véhicule.') + '</span>');
      }
    });
    render();
    MO.onEnter('cockpit', 2, () => { ov.close(); open = null; sent2.clear(); flow = FLOWS[0]; filter = 'all'; render(); });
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
    durEl.innerHTML = DUR.map((d) => {
      const gap = d[2] - d[1], pct = Math.round(gap / d[1] * 100), warn = pct >= 10;
      return '<tr><th scope="row">' + t(d[0]) + '</th><td>' + t(hm(d[1])) + '</td><td><b>' + t(hm(d[2])) + '</b></td>' +
        '<td class="' + (warn ? 'is-warn' : '') + '" title="' + esc(fr('+' + pct + ' % sur la référence')) + '">' + (warn ? ico('clock') : '') + t('+' + hm(gap)) + '</td>' +
        '<td>' + t(hm(d[3])) + '</td></tr>';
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
      { k: 'Devis', name: 'Attente du devis', why: 'Photo sur WhatsApp, prix plus tard', mesure: 1.2, lever: 'Estimation sur photos', tag: 'Accès client · Devis Express', client: 1, gain: 1.1, veh: 0, simule: '1 h 52' },
      { k: 'Sur place', name: 'Attente sur place', why: 'Arrivée sans créneau planifié', mesure: 0.4, lever: 'Dépôt sur créneau libre', tag: 'Accès client · Devis Express', client: 1, gain: 0.2, veh: 0 },
      { k: 'Cabine', name: 'Attente de cabine', why: "Les passages s'entassent le jeudi", mesure: 1.1, lever: 'Lissage du planning', tag: 'Interne · Planning', client: 0, gain: 0.5, veh: 2 },
      { k: 'Pièces', name: 'Attente des pièces', why: 'Commandées après le démontage', mesure: 1.0, lever: "Commande dès l'accord", tag: 'Interne · Achats', client: 0, gain: 0.5, veh: 2 },
      { k: 'Accord', name: 'Accord sur supplément', why: 'Appels, messages vocaux, rappels', mesure: 0.5, lever: 'Accord client en ligne', tag: 'Accès client · Espace Client', client: 1, gain: 0.2, veh: 1 },
      { k: 'Restitution', name: 'Restitution à caler', why: 'Prête, rendez-vous à prendre', mesure: 0.4, lever: 'Rendez-vous de restitution', tag: 'Accès client · Espace Client', client: 1, gain: 0.1, veh: 0 },
    ];
    const PRESET = { none: () => 0, client: (w) => w.client, all: () => 1 };
    const pos = (v) => ((v - 4) / 3.6 * 100).toFixed(1) + '%';
    const jours = (v) => dec(v) + N + (v < 2 ? 'jour' : 'jours');   // « 1,6 jour », « 2,6 jours »
    let on = WAITS.map((w) => !!w.client), last = { d: DELAI, v: 0 };

    rowsEl.innerHTML = WAITS.map((w, i) =>
      '<div class="ck-lev-row" data-row="' + i + '"><div class="ck-lev-n"><b>' + t(w.name) + '</b><span>' + t(w.why) + '</span></div>' +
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
      const px1 = (segW - 2 * WAITS.length) / DELAI;
      /* Le travail effectif : son libellé entier s'il tient, sinon sa durée seule (barre étroite) */
      $('.w', seg).textContent = WORK * px1 >= 128 ? fr('Travail effectif ' + dec(WORK) + ' j') : WORK * px1 >= 34 ? dec(WORK) + N + 'j' : '';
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
        $('b', s).textContent = px >= 62 ? w.k + ' ' + lu : px >= 28 ? lu : '';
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
        : WAITS.every((w, i) => !!w.client === on[i]) ? 'Et si les quatre accès client servaient à tous les dossiers ?'
        : n > 1 ? 'Et si ces ' + n + ' leviers servaient à tous les dossiers ?' : 'Et si ce levier servait à tous les dossiers ?');
      const dur = animate ? 650 : 1;
      count($('#ck-sim-d'), d, { from: last.d, dur: dur, decimals: 1 });
      /* Le résultat se dit d'abord en délai. Les véhicules en plus ne comptent que ce que les leviers actifs libèrent
         en temps d'atelier, et restent un plafond (« au plus ») : la ligne du dessous renvoie à la charge des cabines.
         L'accord suit le nombre affiché pendant l'animation : jamais « +5 véhicule » ni « +1 véhicules ».
         Le « + » reste tant que le nombre affiché n'est pas nul, aussi pendant la descente vers zéro ; jamais « +0 ». */
      const vEl = $('#ck-sim-v'), lbl = vEl.nextElementSibling;
      count(vEl, veh, { from: last.v, dur: dur, prefix: '+', each: (v) => {
        lbl.textContent = v ? 'véhicule' + (v >= 2 ? 's' : '') + ' par mois, au plus' : 'véhicule de plus par mois';
        if (!v) vEl.textContent = '0';
      } });
      last = { d: d, v: veh };
      const free = WAITS.filter((w, i) => on[i] && w.veh).map((w) => w.lever.charAt(0).toLowerCase() + w.lever.slice(1));
      $('#ck-sim-vs').textContent = fr(!n ? 'Aucun levier activé.'
        : free.length ? "Temps d'atelier libéré par : " + free.join(', ') + '.'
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
    /* Mode lecture : les leviers sont plus bas que la carte du résultat. Si le délai simulé n'est pas dans la partie
       visible quand un levier bascule, un message le rappelle. */
    const recall = () => {
      const vp = document.getElementById('viewport');
      if (!reading() || !vp) return;
      const v = vp.getBoundingClientRect(), c = $('#ck-sim-d').getBoundingClientRect();
      if (c.bottom > v.top && c.top < v.bottom - 52) return;
      MO.toast(ico('chart') + '<span>' + t('Résultat simulé : ' + jours(last.d) + ' par véhicule') + '</span>');
    };
    root.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lever]');
      if (l) { on[+l.dataset.lever] = !on[+l.dataset.lever]; sim(true); recall(); return; }
      const p = e.target.closest('[data-preset]');
      if (p) { on = WAITS.map((w) => !!PRESET[p.dataset.preset](w)); sim(true); recall(); }
    });
    onWidth(3, () => { if (segNow() !== segW) sim(false); });
    /* Le plafond suit la décision du jeudi : cabines à 109 % tant qu'elle reste à prendre, à 100 % ensuite (créneau du soir
       proposé, ou restitutions reportées). Pleines dans les deux cas : le gain se prend d'abord en délai. Réglée, l'alerte redevient neutre. */
    const capThu = (v) => {
      $('#ck-sim-capt').textContent = fr('Cabines à ' + (v ? '100' : '109') + ' % cette semaine :');
      $('#ck-sim-cap').classList.toggle('is-full', !!v);
      $('#ck-sim-cap use').setAttribute('href', v ? '#i-info' : '#i-alert');
    };
    thuHooks.push(capThu);
    capThu(thuOf());
    sim(false);
    MO.onEnter('cockpit', 3, () => {
      on = WAITS.map((w) => !!w.client);
      last = { d: DELAI, v: 0 };
      capThu(thuOf());
      sim(true);
    });
  });

  /* =====================================================================
     4 · Ventes : devis ouverts, relances et invitations
     ===================================================================== */
  safe('ventes', () => {
    const root = screen(4), list = $('#ck-quotes');
    const ov = overlay(4, $('#ck-veil-4'), $('#ck-drawer-4'));
    /* [véhicule, client, prestation, montant, âge, canal, relances faites (sur 3), suite prévue, marqueur, mode de vente]
       Mode : « ligne » (prix en ligne) et « photos » (estimation sur photos) sont relancés seuls ;
       « rdv » (sur rendez-vous, le PPF) ne l'est jamais : on invite le client à venir voir et toucher les films. */
    const QUOTES = [
      ['Porsche 911 Carrera S', 'Camille Laurent', 'Carrosserie-peinture', '1 850 – 2 150 €', 'il y a 2 min', 'Site web', 0, 'dossier complet', 'lead', 'photos'],
      ['Bentley Continental GT', 'M. Delacroix', 'PPF intégral', '6 920 €', '3 jours', 'Téléphone', 0, 'rouvert hier soir', 'hot', 'rdv'],
      ['Ferrari 296 GTB', 'Mme Fontaine', 'Céramique', '2 340 €', '1 jour', 'Site web', 1, 'J+3 jeudi', '', 'ligne'],
      ['Porsche Cayenne Turbo', 'M. Roussel', 'Déchromage', '1 180 €', '2 jours', 'WhatsApp', 1, 'J+3 demain', '', 'photos'],
      ['Mercedes Classe V', 'Flotte Altéa', 'Lavage intégral', '240 €', '4 jours', 'Compte pro', 2, 'J+6 jeudi', '', 'ligne'],
      ['Audi e-tron GT', 'M. Bernard', 'PPF face avant', '1 920 €', '5 jours', 'Recommandation', 0, 'à inviter', '', 'rdv'],
      ["Maserati Grecale", 'Mme Lopez', "Éclairage d'ambiance", '890 €', '6 jours', 'E-mail', 3, 'relances finies', '', 'ligne'],
    ];
    const dots = (n) => [0, 1, 2].map((k) => '<i' + (k < n ? ' class="on"' : '') + '></i>').join('');
    let validated = false;   // devis du fil rouge validé pendant cette visite de l'écran
    const leadNote = () => t('4 photos guidées, immatriculation lue, créneau de dépôt choisi par la cliente. Sarah D. l\'accueille à l\'atelier et fait l\'état des lieux. ' + (validated ? 'Devis validé, confirmation et lien de suivi envoyés.' : 'Il reste à valider le devis.'));
    function render() {
      list.innerHTML = QUOTES.map((q, i) => {
        const rdv = q[9] === 'rdv';
        return '<div class="ck-q ck-in' + (q[8] === 'lead' ? ' is-lead' : '') + '" style="--i:' + i + '" data-q="' + i + '">' +
          '<div class="ck-q-v"><b>' + esc(q[0]) + (q[8] === 'lead' ? '<span class="chip chip--solid">Nouveau</span>' : q[8] === 'hot' ? '<span class="chip chip--warn" title="' + esc(fr('Devis ' + q[7])) + '">' + ico('zap') + 'Chaud</span>' : '') + '</b>' +
          '<span>' + t(q[1] + ' · ' + q[2]) + '</span></div>' +
          '<div class="ck-q-a"><b>' + t(q[3]) + '</b><span>' + esc(q[5]) + '</span></div>' +
          '<div class="ck-q-s"><b>' + t(q[4]) + '</b>' + (rdv
            ? '<div class="ck-seq ck-seq--rdv" title="Sur rendez-vous : pas de relance automatique">' + ico('calendar') + '<span>sur rendez-vous</span></div>'
            : '<div class="ck-seq" title="Relances J+1, J+3, J+6">' + dots(q[6]) + '<span>' + t(q[7]) + '</span></div>') + '</div>' +
          (q[8] === 'lead'
            ? '<button type="button" class="btn ck-btn btn--primary" data-lead>Ouvrir' + ico('arrow-r') + '</button>'
            : rdv ? '<button type="button" class="btn ck-btn" data-invite>' + ico('calendar') + 'Inviter</button>'
            : '<button type="button" class="btn ck-btn" data-nudge>' + ico('send') + 'Relancer</button>') + '</div>';
      }).join('');
    }
    function lead(from) {
      /* Le dossier reprend ce que la cliente a fait dans Devis Express (MO.state.devis), sinon le dossier de référence */
      const D = MO.state.devis || {};
      const zones = Array.isArray(D.zones) && D.zones.length ? D.zones.map((z, i) => (i ? z.charAt(0).toLowerCase() + z.slice(1) : z)).join(', ') : 'Aile arrière droite, pare-chocs';
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">' + t('Reçu par le site web · il' + N + 'y' + N + 'a') + N + '<span class="nocaps">' + t('2 min') + '</span></p><h2 class="ck-dr-t">Porsche 911 Carrera S</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer le dossier">' + ico('x') + '</button></div>' +
        '<div class="ck-dr-id"><span class="plate plate--s"><span>GH-482-KD</span></span><span>Camille Laurent</span><span>·</span><span>' + t('2021 · Craie M9A') + '</span></div>' +
        /* Silhouette au trait, sans teinte : la teinte se juge à l'atelier, sur plaquette */
        '<svg class="car" viewBox="0 0 400 128" style="margin:2px 0 -4px" aria-hidden="true"><use href="#car-side"/></svg>' +
        '<div class="ck-dr-box"><div class="ck-dr-k"><span>Estimation envoyée au client</span><b>' + t('1 850 – 2 150 € TTC') + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Dégâts déclarés</span><b>' + t(zones) + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Arrivée</span><b>' + t(devisArr()) + '</b></div>' +
        '<div class="ck-dr-k ck-dr-k--wrap"><span>Restitution prévue</span><b>' + t(devisRes()) + '</b></div>' +
        '<div class="ck-dr-k"><span>Dossier</span><b>MP-26-1248</b></div></div>' +
        '<div class="ck-dr-wait">' + ico('check-circle', 'ck-ic-ok') + '<div><b>Dossier complet dès la demande</b><span data-lead-note>' + leadNote() + '</span></div></div>' +
        '<div class="ck-dr-f">' + (validated
          ? '<button type="button" class="btn ck-btn btn--primary" disabled>' + ico('check') + 'Devis validé</button>'
          : '<button type="button" class="btn ck-btn btn--primary" data-ok>' + ico('check') + 'Valider le devis</button>') +
        '<button type="button" class="btn ck-btn btn--ghost" data-go="cockpit-5">' + ico('calendar') + 'Voir le planning</button></div>', from);
    }
    root.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lead]');
      if (l) { lead(l); return; }
      const ok = e.target.closest('[data-ok]');
      if (ok) {
        validated = true;
        ok.setAttribute('disabled', '');
        ok.innerHTML = ico('check') + 'Devis validé';
        ok.nextElementSibling.focus({ preventScroll: true });   // le bouton devient inactif : le focus reste dans le tiroir
        const note = $('[data-lead-note]', root), c = $('.ck-q.is-lead .chip', list);
        if (note) note.innerHTML = leadNote();
        if (c) { c.className = 'chip chip--ok'; c.textContent = 'Validé'; }
        MO.toast(ico('check-circle') + '<span>' + t('Devis validé. Camille Laurent reçoit sa confirmation et son lien de suivi.') + '</span>');
        return;
      }
      const inv = e.target.closest('[data-invite]');
      if (inv) {
        const row = inv.closest('.ck-q'), q = QUOTES[+row.dataset.q];
        if (row.classList.contains('is-sent')) return;
        row.classList.add('is-sent');
        inv.setAttribute('aria-disabled', 'true');
        inv.innerHTML = ico('check') + 'Invité';
        $('.ck-seq span', row).textContent = fr('invitation envoyée');
        MO.toast(ico('calendar') + '<span>' + t('Invitation envoyée à ' + q[1] + ' : trois créneaux pour venir voir les films.') + '</span>');
        return;
      }
      const b = e.target.closest('[data-nudge]');
      if (!b) return;
      const row = b.closest('.ck-q'), q = QUOTES[+row.dataset.q], last = q[6] >= 3;
      if (row.classList.contains('is-sent')) return;
      row.classList.add('is-sent');
      b.setAttribute('aria-disabled', 'true');
      b.innerHTML = ico('check') + 'Envoyée';
      const next = $('.ck-seq i:not(.on)', row); if (next) next.classList.add('on');
      $('.ck-seq span', row).textContent = fr("à l'instant");
      MO.toast(ico('send') + '<span>' + t(last ? 'Relance manuelle envoyée à ' + q[1] + '. La séquence automatique était terminée.' : 'Relance envoyée à ' + q[1] + '. La séquence continue seule.') + '</span>');
    });
    render();
    MO.onEnter('cockpit', 4, () => { ov.close(); validated = false; render(); });
  });

  /* =====================================================================
     5 · Planning : la charge par poste, du lundi au samedi
     ===================================================================== */
  safe('planning', () => {
    const root = screen(5), plan = $('#ck-plan'), sug = $('#ck-sug'), chip = $('#ck-plan-chip');
    const DAYS = [['lun. 14', 'hier', 'past'], ['mar. 15', "aujourd'hui", 'today'], ['mer. 16', 'demain', ''], ['jeu. 17', 'J+2', ''], ['ven. 18', 'J+3', ''], ['sam. 19', 'J+4', '']];
    /* Ligne : [poste, rôle, charge de la semaine, 6 cellules, marque].
       Charge : une valeur, ou trois quand la décision du jeudi la change : [à prendre, créneau du soir proposé, restitutions reportées].
       Marque : le véhicule sans passage le jeudi (cabines) ; 'soir' (peintres à qui le passage du soir est proposé) ;
       'rem' (remontage de la G63 le vendredi matin, si le passage du soir est accepté).
       Cellule : 'matin/après-midi', ou '=journée'. Préfixes : * dossier fil rouge, ~ en attente, - repos ou libre. '|' sépare le détail.
       Personne n'est attaché à une cabine : les peintres tournent d'un jour à l'autre, et le planning dit qui est où ce jour-là
       (aujourd'hui, Sofiane A. en cabine 1 avec la Roma et la Bentayga, Julien P. en cabine 2, comme dans « Vos états »).
       Thomas R. et Mehdi K. reçoivent la 911 selon le créneau choisi dans Devis Express : leurs cellules sont calculées (voir fil()).
       Un rôle par personne, le même que dans l'Atelier. Le chef d'atelier (devis après examen, remontages, contrôles signés)
       et l'accueil (dépôts, restitutions, rendez-vous des comptes) ont leur ligne et leur charge : les dépôts, les restitutions,
       la démo, la visite et le bilan sont ceux que citent « Vos états », les restitutions du bas et « Comptes ».
       Cabines : 12 passages pour 11 demi-journées (cabine 1), 11 pour 10 (cabine 2). Le passage du soir ajoute une demi-journée
       à la cabine 1 ; un véhicule reporté sort du compte. Karim B. : 10 demi-journées prises sur 11, 11 avec le remontage de la G63.
       Marbre : deux jours pris sur six, pour le Range Rover. La F8 n'y passe pas : son aile se remplace au poste de tôlerie. */
    const ROWS = [
      ['Cabine 1', 'Peinture', ['109 %', '100 %', '100 %'], ['Huracán EVO/AMG GT|reprise', 'Roma/Bentayga', 'Vantage/911 Turbo S', 'Model S/RS Q8', 'F8 Tributo/Range Rover', 'BMW M3/-Fermée'], 'G63'],
      ['Cabine 2', 'Peinture', ['110 %', '100 %', '100 %'], ['F-Type R/A110 S', 'Cayenne GTS/X5 M', 'Levante/Cayenne GTS', 'Vantage|vernis/Levante|vernis', 'Urus/Taycan 4S', '=-Fermée'], 'MC20'],
      ['Marbre', 'Redressage', '33 %', ['=-Libre', '=Range Rover', '=Range Rover', '=-Libre', '=-Libre', '=-Libre']],
      ['Thomas R.', 'Carrossier', '96 %', 'TR'],
      ['Lucas M.', 'Carrossier', '88 %', ['AMG GT|remontage/RS Q8', 'RS Q8/Range Rover', 'Range Rover/A110 S', '=F8 Tributo|pièces reçues', '=DB11|démontage', '=-Repos']],
      ['Mehdi K.', 'Préparateur peinture', '92 %', 'MK'],
      ['Sofiane A.', 'Peintre, cabine du jour', '100 %', ['=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', 'Cabine 1|1 passage/-Repos'], 'soir'],
      ['Julien P.', 'Peintre, cabine du jour', '100 %', ['=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=Cabine 2|2 passages', '=Cabine 1|2 passages', '=-Repos'], 'soir'],
      ['Karim B.', "Chef d'atelier", ['91 %', '100 %', '91 %'], ['AMG GT|contrôle/2 contrôles', 'DB11, AMG GT/F-Type R|contrôle', '=Roma|remontage, contrôle', 'Macan GTS|remontage/4 contrôles', '-Libre/5 contrôles', '3 contrôles/-Repos'], 'rem'],
      ['Yanis T.', 'Préparateur esthétique', '94 %', ['AMG SL 63|pose/Purosangue|polissage', 'Range Rover Sport/911 GT3|découpe', '911 GT3|pose/BMW M5|application', '=Range Rover Sport|découpe, pose', '=Range Rover Sport|pose', '2 lavages|essentiels/-Repos']],
      ['Sarah D.', 'Responsable du garage', '98 %', ['2 dépôts/3 restitutions', '3 dépôts/4 restitutions', '-Repos/6 restitutions', 'Démo à 11 h|Garage du Parc/6 restitutions|visite à 15 h', 'Bilan VTC Prestige/8 restitutions', '=Accueil|1 restitution']],
    ];
    /* Demi-journées de Thomas R. et de Mehdi K. sans la 911. La 911 ne prend que des demi-journées « Libre » :
       jamais une tâche déjà planifiée (le remontage de l'Urus samedi), jamais un repos. */
    const BASE = {
      TR: [['G63|tôlerie', 'F-Type R|remontage'], ['Taycan 4S|démontage', 'G63|tôlerie'], ['G63|tôlerie', 'Huracán EVO|finitions'], ['-Libre', 'BMW M3|tôlerie'], ['-Libre', '-Libre'], ['Urus|remontage', '-Repos']],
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

    /* Restitutions : [titre, [état, texte]…], comptées comme dans « Vos états » ; le vendredi suit la décision du jeudi.
       Une restitution reportée reste comptée le jour où elle était promise, comme l'AMG GT du lundi. */
    const LANES = [
      ['3 restitutions', [['ok', "2 à l'heure"], ['bad', 'AMG GT reportée']]],
      ['4 restitutions', [['ok', '10 h 30 · Ghibli'], ['ok', '14 h 00 · RS6 Avant'], ['warn', '16 h 30 · F-Type R'], ['bad', '17 h 30 · AMG GT']]],
      ['6 restitutions', [['warn', 'Roma · à risque'], ['ok', "5 à l'heure"]]],
      ['6 restitutions', [['warn', 'Vantage · à risque'], ['ok', "5 à l'heure"]]],
      null,
      ['1 restitution', [['ok', 'Range Rover Sport']]],
    ];
    const friday = (v) => ['8 restitutions', [
      v === 'soir' ? ['wait', 'G63 · soir proposé'] : v ? ['gone', 'G63 · reportée'] : ['warn', 'G63 · à risque'],
      v ? ['gone', 'MC20 · reportée'] : ['warn', 'MC20 · à risque'],
      ['ok', "6 autres à l'heure"]]];
    /* wait : en attente d'une réponse ; gone : reportée, client prévenu. Ni l'un ni l'autre n'est une alerte : encre neutre. */
    const LI = { ok: 'check-circle', warn: 'clock', bad: 'alert', wait: 'clock', gone: 'arrow-r' };
    let F = fil();
    const lane = (i, v) => {
      const l = i === 4 ? friday(v) : LANES[i];
      const items = l[1].map((x) => '<li class="' + x[0] + '">' + ico(LI[x[0]]) + '<span>' + t(x[1]) + '</span></li>');
      /* Le dépôt de la 911, le jour choisi dans Devis Express */
      if (F.col === i) items.unshift('<li class="hot" title="' + t('911 Carrera S de Camille Laurent, déposée à l\'atelier à ' + F.at) + '"><span>' + t('911 · dépôt ' + F.at) + '</span></li>');
      return '<b>' + t(l[0]) + '</b><ul>' + items.join('') + '</ul>';
    };

    function block(str, full) {
      let cls = full ? ' ck-b--full' : '', s = str;
      if (s[0] === '*') { cls += ' ck-b--hot'; s = s.slice(1); }
      else if (s[0] === '~') { cls += ' ck-b--wait'; s = s.slice(1); }
      else if (s[0] === '-') { cls += ' ck-b--off'; s = s.slice(1); }
      const p = s.split('|');
      return '<span class="ck-b' + cls + '">' + (cls.indexOf('wait') > 0 ? ico('lock') : '') + '<span>' + esc(p[0]) + '</span>' + (p[1] ? '<small>' + t(p[1]) + '</small>' : '') + '</span>';
    }
    let eves = [];
    /* Mode lecture : le planning montre les postes et une fenêtre de jours qui se suivent (un seul sur téléphone, trois ou
       quatre au-delà). data-de, sur #ck-plan, est le premier jour de la fenêtre (1 lundi … 6 samedi) : cockpit.lecture-5.css
       masque les autres colonnes, et décide de la taille de la fenêtre, lue ici dans la page (têtes de jour visibles).
       La bande des jours (.ck-days) n'existe qu'en mode lecture : six boutons, ceux de la fenêtre allumés ; un appui
       amène le jour dans la fenêtre. Le dernier jour demandé (« vu ») y reste quand la fenêtre change de taille : à la
       rotation, on ne perd pas le jour qu'on regardait. Aux tailles figées data-de ne sert à rien, et la bande n'est
       jamais créée. */
    let de = 2, vu = 4, strip = null;
    const span = () => $$('.ck-day', plan).filter((d) => d.offsetWidth).length || 1;
    function win(want) {
      plan.dataset.de = de;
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
    /* Le planning est reconstruit à chaque entrée : la 911 peut avoir changé de créneau dans Devis Express. */
    function build() {
      F = fil();
      let h = '<div class="ck-res"><small>Poste</small><small>charge de la semaine</small></div>' +
        DAYS.map((d, i) => '<div class="ck-day' + (d[2] === 'today' ? ' is-today' : '') + '"' + (i === 3 ? ' id="ck-thu"' : '') + '><span>' + d[0] + ' <small>' + d[1] + '</small></span>' +
          (i === 3 ? '<span data-thu></span>' : '') + '</div>').join('');
      ROWS.forEach((r, k) => {
        const cells = typeof r[3] === 'string' ? cellsOf(r[3], F) : r[3];
        h += '<div class="ck-res"><div class="ck-res-t">' + esc(r[0]) + '<span data-load="' + k + '"></span></div><small>' + t(r[1]) + '</small><div class="meter" data-meter="' + k + '"><i></i></div></div>';
        cells.forEach((c, i) => {
          const eve = i === 3 && (r[4] === 'G63' || r[4] === 'MC20'), full = c[0] === '=';
          const parts = full ? [c.slice(1)] : c.split('/');
          h += '<div class="ck-cell' + (DAYS[i][2] ? ' is-' + DAYS[i][2] : '') + (eve ? ' ck-cell--eve' : '') + '"' + (eve ? ' data-eve="' + r[4] + '"' : '') + '>' +
            parts.map((p) => block(p, full)).join('') + '</div>';
        });
      });
      /* Au pied de la colonne des postes : les rôles affichés sont une hypothèse, à caler sur l'organisation du garage */
      h += '<div class="ck-lane-l">Restitutions<small>dates promises aux clients</small>' +
        '<span class="ck-plan-n">' + ico('info') + '<span>' + t('Rôles à caler sur votre organisation') + '</span></span></div>' +
        DAYS.map((d, i) => '<div class="ck-lane' + (d[2] ? ' is-' + d[2] : '') + '"' + (i === 4 ? ' id="ck-fri"' : '') + '>' + lane(i, '') + '</div>').join('');
      plan.innerHTML = h;

      eves = $$('[data-eve]', plan).map((cell) => {
        const slot = document.createElement('div'), over = document.createElement('span');
        slot.className = 'ck-eve';
        cell.appendChild(slot); cell.appendChild(over);
        return { cell: cell, slot: slot, over: over, name: cell.dataset.eve };
      });
      /* Peintres : le passage du soir leur est proposé à tous les deux, quelle que soit leur cabine ce jour-là.
         Un second bloc, au contour, dit l'horaire et « proposé » ; leur charge ne bouge pas tant qu'aucun n'a répondu. */
      ROWS.forEach((r, k) => {
        if (r[4] !== 'soir') return;
        const cell = $$('.ck-cell', plan)[k * 6 + 3], x = document.createElement('span');
        cell.classList.add('ck-cell--ask');
        x.className = 'ck-b ck-b--if ck-b--ask';
        x.innerHTML = '<span>' + t('18 h–21 h 30') + '</span><small>proposé</small>';
        cell.appendChild(x);
      });

      /* Les deux durées de la 911 : la fin prévue par l'atelier, et la date annoncée à la cliente, plus prudente */
      $('[data-fil="in"]', root).textContent = fr('dépôt ' + day(F.d) + ', ' + F.at + (F.d > 19 ? ' · semaine 52' : ''));
      $('[data-fil="ready"]', root).textContent = fr('prête ' + day(F.out) + ' vers 13 h');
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
      const T = THU5[v], li = v === 'soir' ? 1 : v ? 2 : 0;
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
          e.slot.innerHTML = 'Soir<br>fermé';
          e.over.style.transform = '';
          /* Sans décision : le véhicule n'a pas de passage, en rouge. Décision prise : il est reporté, l'alerte redevient neutre. */
          e.over.className = 'ck-b ' + (v ? 'ck-b--gone' : 'ck-b--over');
          e.over.innerHTML = v ? '<span>' + esc(e.name) + '</span><small>reportée</small>' : ico('alert') + '<span>' + esc(e.name) + '</span><small>sans créneau</small>';
          e.cell.appendChild(e.over);
        }
      });
      ROWS.forEach((r, i) => {
        const txt = Array.isArray(r[2]) ? r[2][li] : r[2], over = parseInt(txt, 10) > 100;
        const el = $('[data-load="' + i + '"]', plan), m = $('[data-meter="' + i + '"]', plan);
        el.textContent = fr(txt); el.classList.toggle('is-over', over);
        m.classList.toggle('is-over', over);
        m.firstElementChild.style.width = Math.min(100, parseInt(txt, 10)) + '%';
        /* Le remontage de la G63, vendredi matin : il n'apparaît que si le passage du soir est proposé */
        if (r[4] === 'rem') {
          const b = $('.ck-b', $$('.ck-cell', plan)[i * 6 + 4]);
          b.className = 'ck-b ' + (v === 'soir' ? 'ck-b--if' : 'ck-b--off');
          b.innerHTML = v === 'soir' ? '<span>G63</span><small>remontage</small>' : '<span>Libre</span>';
        }
      });
      $('[data-thu]', plan).innerHTML = state(T[0], T[1], T[2]);
      chip.className = 'chip' + (v ? '' : ' chip--bad');
      chip.innerHTML = ico(T[2]) + '<span>' + fr(T[3]) + '</span>';
      $('#ck-fri').innerHTML = lane(4, v);
      sug.classList.toggle('is-done', !!v);
      $('use', sug).setAttribute('href', '#i-' + T[4]);
      $('#ck-sug-t').innerHTML = v === 'soir'
        ? '<b>' + t(THU_ASK + '.') + '</b> ' + t("Si l'un d'eux accepte, la G63 passe en cabine 1 jeudi de 18 h à 21 h 30, est remontée vendredi matin et sort comme promis. M. Darmon reçoit une nouvelle date pour la MC20.")
        : v ? '<b>' + t('G63 et MC20 reportées à la semaine suivante.') + '</b> ' + t('M. Ruiz et M. Darmon ont reçu leur nouvelle date. Jeudi, il reste quatre véhicules pour quatre passages.')
        : '<b>' + t('Créneau possible : jeudi de 18 h à 21 h 30, en cabine 1, pour la G63.') + '</b> ' + t("Elle a l'accord de son client et sortirait vendredi, comme promis. La MC20 attend encore l'accord du sien : elle passe à la semaine suivante.");
      const btn = $('#ck-sug-go');
      btn.className = 'btn ck-btn ' + (v ? 'btn--ghost' : 'btn--primary');
      btn.textContent = v ? 'Annuler' : 'Proposer aux peintres';
    }
    /* Le bouton écrit le drapeau partagé ; l'écran se redessine par son abonnement, comme quand la décision vient d'« Aujourd'hui » */
    $('#ck-sug-go').addEventListener('click', () => {
      setThu(thuOf() ? '' : 'soir');
      if (thuOf()) MO.toast(ico('send') + '<span>' + t(THU_SENT) + '</span>');
    });
    /* (mode lecture : le jeudi revient d'abord dans la fenêtre, pour que la G63 se déplace sous les yeux) */
    thuHooks.push((v) => { if (here(5)) { win(4); apply(v, true); } });
    root.addEventListener('click', (e) => {
      const j = e.target.closest('[data-jour]');
      if (j) win(+j.dataset.jour);
    });
    onWidth(5, () => win());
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
        kpis: [['Garages partenaires actifs', '9', 'ok', '+4 ce trimestre', 'building', 'arrow-up'], ['Ouvertures en cours', '24', 'bad', "dont 9 arrêtées avant l'agenda", 'refresh'], ["Délai d'ouverture médian", '43 j', 'warn', 'objectif : 21 jours', 'clock'], ['Réservations en ligne', '186', '', 'ce mois-ci, via la plateforme', 'calendar']],
        stepsT: 'De la demande au compte actif', stepsS: 'demandes reçues depuis septembre',
        steps: [['Demande', 46, 0], ['Démo', 31, 4], ['Compte ouvert', 22, 6], ['Agenda en ligne', 13, 19], ['Première réservation', 11, 5], ['Actif', 9, 9]],
        jam: 3, jamT: 'La marche qui bloque :', jamS: '9 comptes ouverts, sans agenda en ligne.',
        chartT: 'Comptes ouverts par semaine', chartS: '1,4 par semaine en moyenne', unit: ['compte ouvert', 'comptes ouverts'],
        weeks: [1, 1, 1, 0, 2, 1, 2, 1, 2, 1, 1, 2, 2, 1, 2, 2], goal: [2, 'Objectif : 2 par semaine'],
        listT: "Comptes en cours d'ouverture", listS: 'marche à franchir, prochaine action, responsable',
        rows: [
          ['Atelier Lumière', 'Lyon', 'Agenda en ligne', 21, 'bad', 'Prestations et créneaux à paramétrer', 'Direction', 'Paramétrer', "Assistant de paramétrage envoyé à Atelier Lumière. L'agenda se règle sans vous."],
          ['Detail Factory', 'Nantes', 'Agenda en ligne', 17, 'bad', 'Grille tarifaire à importer', 'Direction', 'Paramétrer', 'Assistant de paramétrage envoyé à Detail Factory.'],
          ['PPF Studio', 'Lille', 'Agenda en ligne', 12, 'warn', "Former l'équipe à l'agenda", 'Sarah D.', 'Planifier', 'Formation proposée à PPF Studio : trois créneaux envoyés.'],
          ['Atelier Riviera', 'Nice', 'Actif', 8, 'warn', 'Point à 30 jours', 'Direction', 'Planifier', 'Point à 30 jours proposé à Atelier Riviera.'],
          ['Carré Film', 'Bordeaux', 'Compte ouvert', 6, 'n', 'Envoyer le contrat', 'Sarah D.', 'Envoyer', 'Contrat envoyé à Carré Film, signature en ligne.'],
          ['Reflet Auto', 'Toulouse', 'Première réservation', 4, 'n', 'Partager la page de réservation', 'Sarah D.', 'Partager', 'Lien de réservation envoyé à Reflet Auto, prêt à publier.'],
          ['Garage du Parc', 'Strasbourg', 'Démo', 2, 'n', 'Démo jeudi à 11 h', 'Sarah D.', 'Rappeler', 'Rappel de démo envoyé à Garage du Parc.'],
          ['Nord Covering', 'Rouen', 'Démo', 1, 'n', 'Qualifier, proposer une démo', 'Sarah D.', 'Qualifier', 'Questionnaire de qualification envoyé à Nord Covering.'],
        ],
        inv: { t: 'Inviter un garage partenaire', l: 'Nom du garage partenaire', name: 'Studio Carat', city: 'Rennes', mail: 'contact@studio-carat.example',
          incl: ["Assistant de paramétrage de l'agenda, 15 minutes", 'Grille de prestations PPF pré-remplie', 'Page de réservation prête à partager'],
          ok: "Le garage partenaire ouvre son compte et règle son agenda seul. Vous suivez chaque marche ici, sans rien ressaisir.", step: 'Demande' },
      },
      pros: {
        eye: 'Comptes' + N + '· clients pros : concessions, loueurs, flottes',
        /* [libellé, valeur, état, sous-titre, icône, icône d'état, finances : masquées en vue responsable] */
        kpis: [['Comptes pros actifs', '14', 'ok', '+3 ce trimestre', 'building', 'arrow-up'], ['Ouvertures en cours', '16', 'warn', 'dont 2 arrêtées avant le portail', 'refresh'], ["Part du chiffre d'affaires", '38 %', '', 'des comptes pros, en décembre', 'chart', '', 1], ['Délai de paiement moyen', '31 j', '', 'pour 30 jours convenus', 'clock', '', 1]],
        stepsT: 'De la demande au compte actif', stepsS: 'demandes reçues depuis septembre',
        steps: [['Demande', 28, 0], ['Rendez-vous', 19, 3], ['Essai, 1er véhicule', 12, 8], ['Contrat signé', 7, 12], ['Portail et tarifs', 5, 21], ['Actif', 3, 6]],
        jam: 4, jamT: 'La marche qui bloque :', jamS: 'tarifs et accès saisis à la main.',
        chartT: 'Contrats signés par semaine', chartS: '0,4 par semaine en moyenne', unit: ['contrat signé', 'contrats signés'],
        weeks: [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1], goal: [1, 'Objectif : 1 par semaine'],
        listT: "Comptes en cours d'ouverture", listS: 'marche à franchir, prochaine action, responsable',
        rows: [
          ['Atelier Mécanique Passy', 'Mécanicien', 'Portail et tarifs', 19, 'bad', 'Grille tarifaire à valider', 'Direction', 'Appliquer', 'Grille tarifaire type appliquée à Atelier Mécanique Passy.'],
          ['Chauffeurs & Co', 'Flotte VTC', 'Essai, 1er véhicule', 12, 'warn', 'Relancer le gérant', 'Sarah D.', 'Relancer', 'Relance envoyée au gérant de Chauffeurs & Co.'],
          ['LuxDrive Location', 'Loueur', 'Contrat signé', 1, 'n', 'Signer le contrat, prêt depuis lundi', BOSS, 'Signer', 'Contrat signé. LuxDrive Location reçoit ses accès au portail.'],
          ['VTC Prestige Paris', 'Flotte VTC', 'Contrat signé', 5, 'n', "Bilan d'essai vendredi (X5 M)", 'Sarah D.', 'Planifier', "Bilan d'essai planifié vendredi avec VTC Prestige Paris."],
          ['Rive Gauche Leasing', 'Loueur', 'Contrat signé', 3, 'n', 'Proposer la grille loueur', 'Sarah D.', 'Envoyer', 'Grille loueur envoyée à Rive Gauche Leasing.'],
          ["Automobiles de l'Arche", 'Concession', 'Essai, 1er véhicule', 4, 'n', "Visite de l'atelier jeudi à 15 h", 'Sarah D.', 'Rappeler', "Rappel de visite envoyé à Automobiles de l'Arche."],
          ['Monceau Conciergerie', 'Conciergerie', 'Rendez-vous', 3, 'n', 'Premier appel', 'Sarah D.', 'Appeler', 'Appel planifié avec Monceau Conciergerie.'],
          ['Seine Ouest Mobilité', 'Flotte', 'Rendez-vous', 1, 'n', 'Qualifier la demande', 'Sarah D.', 'Qualifier', 'Questionnaire de qualification envoyé à Seine Ouest Mobilité.'],
        ],
        inv: { t: 'Inviter un client pro', l: 'Société', name: 'Étoile Chauffeurs Privés', city: 'Neuilly-sur-Seine', mail: 'direction@etoile-chauffeurs.example',
          incl: ['Contrat et grille tarifaire signés en ligne', 'Portail de dépôt et de suivi des véhicules', 'Facturation mensuelle regroupée'],
          ok: 'Le client signe, choisit sa grille et ouvre son portail seul. Vous suivez chaque marche ici.', step: 'Demande' },
      },
    };
    const SI = { ok: 'check-circle', warn: 'clock', bad: 'alert' };
    /* L'écran s'ouvre sur les clients pros ; l'onglet des garages partenaires reste une lecture à valider */
    let key = 'pros', extra = null;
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
      const d = SETS[key], n = chartNow();
      chartW = n[0]; chartH = n[1];
      colChart($('#ck-acc-cols'), {
        w: chartW, h: chartH, vals: d.weeks, max: 3, ticks: [0, 1, 2, 3], goal: d.goal, label: d.chartT + ', seize dernières semaines',
        xs: WEEKS.map((w, i) => WX[i] || ''), tip: (i) => [d.weeks[i] + ' ' + d.unit[d.weeks[i] > 1 ? 1 : 0], 'Semaine du ' + WEEKS[i]],
      });
    }
    /* gestes faits pendant la visite, par ligne (segment|nom ; segment|+nom pour la ligne d'invitation, qui ne touche jamais un compte listé du même nom) :
       'relayed' (contrat transmis à la direction) ou 'sent' (fait, ou signé).
       Un nouveau rendu (segment, invitation) les garde ; une sortie de l'écran remet les lignes à neuf. */
    const done6 = new Map();
    const initials = (who) => who.split(' ').map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase();
    /* La signature d'un contrat revient à la direction : la responsable du garage le transmet. */
    const opBtn = (lbl, more, done) => '<button type="button" class="btn ck-btn" data-op-go' + (more || '') + (done ? ' aria-disabled="true">' + ico('check') + esc(done) : '>' + esc(lbl)) + '</button>';
    function row(r, i, fresh) {
      const blocked = r[4] !== 'n', g = done6.get(key + '|' + (fresh ? '+' : '') + r[0]), sent = g === 'sent';
      return '<div class="ck-op ck-in' + (fresh ? ' is-new' : '') + (sent ? ' is-sent' : g === 'relayed' ? ' is-relayed' : '') + '" style="--i:' + i + '" data-op="' + i + '"><div class="ck-op-n"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>' +
        (fresh ? '<span class="chip chip--solid">Nouveau</span>' : pill(r[4], (blocked ? 'Bloqué depuis ' : 'Depuis ') + r[3] + ' j')) +
        (r[7] === 'Signer' ? opBtn('Signer', ' data-only="direction"', sent && 'Fait') + opBtn('Transmettre', ' data-only="garage" data-relay', sent ? 'Signé' : g === 'relayed' && 'Transmis') : opBtn(r[7], '', sent && 'Fait')) +
        '<div class="ck-op-a"><span class="chip">' + esc(r[2]) + '</span><b>' + t(r[5]) + '</b><span class="ck-av">' + initials(r[6]) + '</span><span>' + t(r[6]) + '</span></div></div>';
    }
    function render() {
      const d = SETS[key], max = d.steps[0][1], tmax = Math.max.apply(null, d.steps.map((s) => s[2]));
      const bump = extra && extra.key === key;   // invitation envoyée : une ouverture de plus
      $('#ck-acc-eye').textContent = d.eye;
      $$('#ck-acc-seg button', root).forEach((b) => { b.classList.toggle('on', b.dataset.set === key); b.setAttribute('aria-pressed', b.dataset.set === key); });
      $('#ck-acc-kpis').innerHTML = d.kpis.map((k, i) =>
        '<article class="ck-kpi ck-in" style="--i:' + i + '"><span class="ck-kpi-l">' + t(k[0]) + ico(k[4]) + '</span><b class="ck-kpi-v" data-kpi="' + i + '">' + (k[6] ? fin(t(k[1])) : t(i === 1 && bump ? String(parseInt(k[1], 10) + 1) : k[1])) + '</b>' +
        (k[2] ? state(k[2], k[3], k[5] || SI[k[2]]) : '<span class="ck-kpi-s">' + t(k[3]) + '</span>') + '</article>').join('');
      $('#ck-acc-steps').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.stepsT) + '</h2><span class="ck-hs">' + t(d.stepsS) + '</span></div>' +
        '<div class="ck-steps-h"><span>Marche</span><span>Comptes arrivés</span><span>Passage</span><span>Temps médian</span></div><div class="ck-stp-list">' +
        d.steps.map((s, i) => {
          const pass = i ? Math.round(s[1] / d.steps[i - 1][1] * 100) : 0, jam = i === d.jam;
          return '<div class="ck-stp' + (jam ? ' is-jam' : '') + '"><b>' + t(s[0]) + '</b>' +
            '<div class="ck-hbar' + (jam ? ' is-on' : '') + '" tabindex="0" data-tv="' + s[1] + ' comptes" data-tl="' + esc(fr(s[0] + (i ? ' · ' + pass + ' % de la marche précédente, ' + s[2] + ' j pour la franchir' : ' · point de départ'))) + '">' +
            '<i style="--k:' + (s[1] / max).toFixed(3) + ';--i:' + i + '"></i><b>' + s[1] + '</b></div>' +
            '<span class="ck-stp-p">' + (i ? pass + N + '%' : '') + '</span>' +
            '<span class="ck-stp-t">' + (i ? '<i style="--k:' + (s[2] / tmax).toFixed(3) + '"></i>' + s[2] + N + 'j' : '') + '</span></div>';
        }).join('') + '</div><p class="ck-stp-note">' + ico('alert') + '<b>' + t(d.jamT) + '</b><span>' + t(d.jamS) + '</span></p>';
      $('#ck-acc-chart').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.chartT) + '</h2><span class="ck-hs">' + t(d.chartS) + '</span></div><div id="ck-acc-cols"></div>';
      chart();
      const rows = (extra && extra.key === key ? [extra.row] : []).concat(d.rows).slice(0, 8);
      $('#ck-acc-open').innerHTML = '<div class="ck-card-h"><h2 class="ck-h">' + t(d.listT) + '</h2><span class="ck-hs">' + t(d.listS) + '</span></div><div class="ck-op-list">' +
        rows.map((r, i) => row(r, i, extra && extra.key === key && i === 0)).join('') + '</div>';
      $('#ck-invite').lastChild.textContent = key === 'garages' ? 'Inviter un partenaire' : 'Inviter un client pro';
      names(root);
    }
    function invite(from) {
      const v = SETS[key].inv;
      ov.open(
        '<div class="ck-dr-h"><div><p class="eyebrow">Ouverture en libre-service</p><h2 class="ck-dr-t">' + t(v.t) + '</h2></div>' +
        '<button type="button" class="ck-x" data-close aria-label="Fermer">' + ico('x') + '</button></div>' +
        '<label class="ck-field">' + t(v.l) + '<input id="ck-inv-name" type="text" autocomplete="off" value="' + esc(v.name) + '"></label>' +
        '<div class="ck-fields"><label class="ck-field">Ville<input id="ck-inv-city" type="text" autocomplete="off" value="' + esc(v.city) + '"></label>' +
        '<label class="ck-field">E-mail du gérant<input id="ck-inv-mail" type="email" autocomplete="off" value="' + esc(v.mail) + '"></label></div>' +
        '<ul class="ck-incl">' + v.incl.map((x) => '<li>' + ico('check') + t(x) + '</li>').join('') + '</ul>' +
        '<div class="ck-dr-f"><button type="button" class="btn ck-btn btn--ghost" data-close>Annuler</button>' +
        '<button type="button" class="btn ck-btn btn--primary" data-send>' + ico('send') + "Envoyer l'invitation</button></div>", from);
    }
    root.addEventListener('click', (e) => {
      const s = e.target.closest('[data-set]');
      if (s) { if (s.dataset.set !== key) { key = s.dataset.set; render(); } return; }   // segment déjà choisi : rien à refaire
      const inv = e.target.closest('#ck-invite');
      if (inv) { invite(inv); return; }
      if (e.target.closest('[data-send]')) {
        const v = SETS[key].inv, name = $('#ck-inv-name').value.trim() || v.name, city = $('#ck-inv-city').value.trim() || v.city;
        extra = { key: key, row: [name, city, v.step, 0, 'n', 'Invitation envoyée, suivi automatique', 'Modena OS', 'Suivre', 'Invitation suivie : rappel automatique dans 3 jours.'] };
        done6.delete(key + '|+' + name);   // nouvelle invitation : sa ligne repart à neuf, même sous le nom de la précédente ; un compte listé du même nom garde son geste
        render();
        $('#ck-modal-6').innerHTML = '<div class="ck-modal-ok">' + state('ok', 'Invitation envoyée') + '<h2 class="ck-dr-t">' + esc(name) + '</h2><p>' + t(v.ok) + '</p>' +
          '<button type="button" class="btn ck-btn btn--primary" data-close>Fermer</button></div>';
        const x = $('[data-close]', $('#ck-modal-6'));
        if (x) x.focus({ preventScroll: true });
        return;
      }
      const go = e.target.closest('[data-op-go]');
      if (go) {
        const r = go.closest('.ck-op'), list = (extra && extra.key === key ? [extra.row] : []).concat(SETS[key].rows), d = list[+r.dataset.op];
        const k6 = key + '|' + (extra && extra.key === key && +r.dataset.op === 0 ? '+' : '') + d[0];   // ligne d'invitation : sa propre clé
        /* déjà fait : le bouton garde le focus (aria-disabled), un second appui au clavier ne renvoie rien */
        if (r.classList.contains('is-sent') || go.getAttribute('aria-disabled') === 'true') return;
        const relay = go.hasAttribute('data-relay');
        if (relay) {
          /* la responsable transmet : seul son bouton passe à « Transmis », la signature reste à faire dans la vue direction */
          done6.set(k6, 'relayed');
          r.classList.add('is-relayed');
          go.innerHTML = ico('check') + 'Transmis';
          go.setAttribute('aria-disabled', 'true');
        } else {
          /* fait, ou signé par la direction : « Fait » chez Mathieu, « Signé » chez la responsable */
          done6.set(k6, 'sent');
          r.classList.add('is-sent');
          $$('[data-op-go]', r).forEach((b) => { b.innerHTML = ico('check') + (b.hasAttribute('data-relay') ? 'Signé' : 'Fait'); b.setAttribute('aria-disabled', 'true'); });
        }
        MO.toast(ico('send') + '<span>' + t(relay ? 'Contrat de ' + d[0] + ' transmis à ' + BOSS + ' pour signature.' : d[8]) + '</span>');
      }
    });
    onWidth(6, () => { if (chartMoved()) { chart(); names(root); } });
    render();
    MO.onEnter('cockpit', 6, () => {
      ov.close();
      extra = null;
      done6.clear();
      key = MO.state.ckAccounts === 'garages' ? 'garages' : 'pros';
      MO.state.ckAccounts = null;
      render();
    });
  });

  /* =====================================================================
     7 · Rentabilité approchée, par prestation (réservée à la direction)
     ===================================================================== */
  safe('rentabilité', () => {
    const root = screen(7);
    /* Une estimation au jour, à côté du suivi mensuel que les cabinets du dirigeant lui fournissent.
       [prestation, prix moyen TTC, temps réel (min, tablettes), référence (min), produits € (fiche d'étapes ; null : pas encore saisis)]
       Temps réels et références repris de « Goulots » (cockpit-3) ; seule la fiche du Lavage essentiel est remplie, produits compris.
       Les pourcentages cités en réunion (80, 20, 60 %) restent à faire préciser : aucune marge affichée ne les reprend. */
    const RT = [
      ['Lavage essentiel', 115, 134, 120, 6.4],
      ['Lavage intégral', 240, 250, 240, null],
      ['Céramique', 1690, 680, 600, null],
      ['PPF face avant', 1920, 450, 420, null],
      ['Déchromage', 980, 310, 270, null],
      ["Éclairage d'ambiance", 890, 390, 360, null],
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
      return '<tr' + (full ? ' class="is-full"' : '') + '><th scope="row"><b>' + esc(r[0]) + '</b><small>' + t(full ? 'fiche de 12 étapes' : 'durée du catalogue') + '</small></th>' +
        '<td><b>' + t(fmt(r[1]) + ' €') + '</b></td>' +
        '<td><span class="ck-rt-tm"><b>' + hm(r[2]) + '</b> / ' + hm(r[3]) + '</span>' +
        '<span class="ck-hours is-over" aria-hidden="true"><i style="--v:' + (r[3] / r[2] * 100).toFixed(1) + '%"></i></span></td>' +
        '<td>' + (full ? '<b>' + eur(r[4]) + '</b>' : '<span class="ck-rt-todo">' + ico('pen') + 'à compléter</span>') + '</td>' +
        '<td><span class="ck-rt-m' + (full ? '' : ' is-cap') + '" tabindex="0" data-tv="' + esc(fr(tv)) + '" data-tl="' + esc(fr(tl)) + '">' +
        '<b>' + (full ? '' : '≤' + N) + pct + N + '%</b><small>' + (full ? 'produits compris' : 'hors produits') + '</small></span></td></tr>';
    }).join('');

    /* Comptes pros à plus de 45 jours, comptés depuis la date de facture (aujourd'hui : mardi 15 décembre).
       Seules les factures en retard sont montrées : 31 200 € sur 3 comptes, comme la tuile du haut.
       [payeur, type, factures : [date de facture, jours depuis, montant €]] */
    const PAY = [
      ['Groupe Étoile Rive Gauche', 'Concession', [['2 oct.', 74, 8200], ['16 oct.', 60, 6900], ['28 oct.', 48, 4300]]],
      ['Prestige Rent Étoile', 'Loueur', [['23 oct.', 53, 4800]]],
      ['Flotte Altéa Conseil', 'Flotte', [['9 oct.', 67, 3400], ['27 oct.', 49, 3600]]],
    ];
    const due = (p) => p[2].reduce((a, f) => a + f[2], 0);
    const bills = (n) => n > 1 ? n + ' factures' : '1 facture';
    function payers() {
      $('#ck-pay').innerHTML = PAY.map((p, i) =>
        '<div class="ck-pay-r" data-pay="' + i + '"><div class="ck-pay-n"><b>' + esc(p[0]) + '</b><span>' + t(p[1] + ' · ' + bills(p[2].length)) + '</span></div>' +
        '<b class="ck-pay-v">' + t(fmt(due(p)) + ' €') + '</b>' +
        '<button type="button" class="btn ck-btn" data-dun>' + ico('send') + 'Relancer</button>' +
        '<ul class="ck-pay-f" aria-label="' + esc(fr(bills(p[2].length) + ' à plus de 45 jours')) + '">' +
        p[2].map((f) => '<li><span>' + t('Facture du ' + f[0]) + '</span><span>' + t(f[1] + ' jours') + '</span><b>' + t(fmt(f[2]) + ' €') + '</b></li>').join('') +
        '</ul></div>').join('');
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
      r.classList.add('is-sent');
      b.setAttribute('aria-disabled', 'true');
      b.innerHTML = ico('check') + 'Envoyée';
      MO.toast(ico('send') + '<span>' + t('Relance envoyée à ' + p[0] + ' : ' + (p[2].length > 1 ? 'les ' + p[2].length + ' factures' : 'la facture') + ' et le lien de paiement joints.') + '</span>');
    });
    payers();
    MO.onEnter('cockpit', 7, payers);
  });
})();
