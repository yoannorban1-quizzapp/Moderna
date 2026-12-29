/* Modena OS · lecteur de maquette : navigation, mise à l'échelle, utilitaires partagés.

   API (window.MO)
     MO.go('next' | 'prev' | 'home' | 'devis-3')   navigation (ou attribut HTML data-go="…")
     MO.onEnter(produit, étape | '*', fn(el, étape))   appelé à chaque affichage de l'écran
     MO.onLeave(produit, étape | '*', fn(el, étape))
     MO.later(fn, ms) / MO.every(fn, ms)            minuteries annulées d'office en quittant l'écran
     MO.count(el, valeur, {from, dur, decimals, prefix, suffix})   compteur animé au format fr-FR
     MO.fmt(n, décimales)                            nombre au format fr-FR
     MO.toast(html, ms)                              message éphémère dans l'écran actif
     MO.$ / MO.$$                                    sélecteurs

   Attributs déclaratifs dans un écran
     data-count="1965" [data-decimals="2"] [data-prefix] [data-suffix=" €"]   compteur animé à l'entrée
     data-countdown="114480"   compte à rebours vivant (secondes restantes à l'entrée) ;
                               enfants optionnels [data-cd="d|h|m|s"], sinon texte « 1 j 07 h 48 min 12 s »

   Attributs de la section d'un écran, lus par le lecteur (notes et fiche du dock)
     data-title, data-goulot, data-effet        titre, hypothèse de goulot, « Ce que ça change »
     data-verdict="confirmee|revue|a-valider"   statut de l'hypothèse après le rendez-vous : pastille
                                                « Confirmée en rendez-vous », « Revue après le rendez-vous », « À valider avec vous »
     data-verdict-note="…"                      ce que le rendez-vous a appris, 160 caractères au plus, sous l'hypothèse
     data-clock="9:42"                          heure affichée par le téléphone sur cet écran

   Mode lecture : le Cockpit et l'Atelier à taille réelle sur un écran étroit (contrat entre fit() et les feuilles des produits)
     Quand        l'appareil actif est celui du Cockpit ou de l'Atelier, le lecteur est en taille n ou m (jamais w), le compact
                  réduirait l'écran sous 0,9, soit (largeur de #viewport − 2) / largeur compacte < 0,9 (Cockpit 1028 px :
                  fenêtre de 943 px au plus en taille m ; Atelier 1144 px : 1047 px au plus), et le produit s'y est déclaré prêt.
                  Décidé sur la largeur seule.
     Déclaration  dans la feuille du produit, sans condition : .device--desk{--lecture:1} pour le Cockpit,
                  .device--tablet{--lecture:1} pour l'Atelier. Sans elle, fit() garde le compact réduit.
     Classe       #player.is-read, toujours avec .is-compact : les règles et les branches « compact » des produits valent encore.
     Largeur      #player[data-read="s"] zone de moins de 600 px, "m" de 600 à 719 px, "l" à partir de 720 px.
                  La zone est #viewport (bord compris, offsetWidth).
     Mesures      sur #viewport, en px, posées par fit() et retirées hors du mode lecture :
                  --view-w, --view-h   sa boîte intérieure, ce que l'on voit de l'écran (hauteur minimale d'un gabarit)
                  --view-x, --view-y   son coin haut gauche dans la fenêtre (pour caler un panneau en position:fixed)
     Rendu        ni zoom ni transform sur l'appareil, qui prend la largeur de la zone et la hauteur de son contenu (au moins
                  celle de la zone) ; la planche et l'écran actif coulent ; un seul défilement, vertical, dans #viewport, remis
                  en haut à chaque écran et quand le mode change ; jamais de défilement horizontal de la zone.
                  Les règles sont dans src/css/base.css, « Mode lecture ».
*/
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const PRODUCTS = {
    devis: { name: 'Devis Express', side: 'côté client', kind: 'phone' },
    cockpit: { name: 'Cockpit', side: 'côté direction', kind: 'desk' },
    atelier: { name: 'Atelier', side: 'côté équipe', kind: 'desk' }, // tablette : même mise en page que le Cockpit, cadre .device--tablet
    client: { name: 'Espace Client', side: 'côté client', kind: 'phone' },
  };
  const ORDER = Object.keys(PRODUCTS);

  const app = $('#app');
  const player = $('#player');
  const viewport = $('#viewport');
  const sheet = $('#sheet');
  const hooks = { enter: {}, leave: {} };
  let cur = { view: 'home', product: null, step: 0 };
  let timers = [];

  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const text = (sel, v) => { const n = $(sel); if (n) n.textContent = v; };
  const pad = (n) => String(n).padStart(2, '0');

  function fmt(n, d) {
    d = d || 0;
    /* l'espace fine du format fr-FR est presque invisible dans Outfit : espace insécable normale */
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n).replace(/[\u202F\u2009]/g, '\u00A0');
  }

  /* ---------- minuteries liées à l'écran ---------- */
  function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
  function every(fn, ms) { const t = setInterval(fn, ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; }

  /* ---------- compteur animé ---------- */
  function count(el, to, o) {
    o = o || {};
    const from = o.from || 0, dur = o.dur || 900, dec = o.decimals || 0;
    const pre = o.prefix || '', suf = o.suffix || '';
    const set = (v) => { el.textContent = pre + fmt(v, dec) + suf; };
    if (reduced()) return set(to);
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
      set(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- compte à rebours vivant ---------- */
  function countdown(el, total) {
    const t0 = Date.now();
    const slots = $$('[data-cd]', el);
    const render = () => {
      const left = Math.max(0, total - Math.floor((Date.now() - t0) / 1000));
      const v = { d: Math.floor(left / 86400), h: pad(Math.floor(left % 86400 / 3600)), m: pad(Math.floor(left % 3600 / 60)), s: pad(left % 60) };
      if (slots.length) slots.forEach((n) => { n.textContent = v[n.dataset.cd]; });
      else el.textContent = (v.d ? v.d + ' j ' : '') + v.h + ' h ' + v.m + ' min ' + v.s + ' s';
    };
    render();
    every(render, 1000);
  }

  /* ---------- navigation ---------- */
  const screens = (p) => $$('.screen[data-product="' + p + '"]');

  function onEnter(product, step, fn) { (hooks.enter[product + '-' + step] = hooks.enter[product + '-' + step] || []).push(fn); }
  function onLeave(product, step, fn) { (hooks.leave[product + '-' + step] = hooks.leave[product + '-' + step] || []).push(fn); }
  function run(kind, el) {
    const list = (hooks[kind][cur.product + '-*'] || []).concat(hooks[kind][cur.product + '-' + cur.step] || []);
    list.forEach((f) => { try { f(el, cur.step); } catch (e) { console.error(e); } });
  }

  /* Chaque écran laisse une entrée d'historique : le geste « retour » du téléphone revient à l'écran
     précédent au lieu de quitter la maquette en pleine démonstration. */
  function setHash(name) {
    const now = (location.hash || '').replace(/^#/, '');
    if (now === name) return;
    try { if (now) history.pushState(null, '', '#' + name); else history.replaceState(null, '', '#' + name); }
    catch (e) { try { location.hash = name; } catch (_) { /* cadre sans historique */ } }
  }

  function leave() {
    if (cur.view === 'player') {
      const el = screens(cur.product)[cur.step - 1];
      if (el) run('leave', el);
    }
    clearTimers();
  }

  /* la voiture de l'accueil garde sa teinte d'usine, Craie : aucune teinte ne défile à l'écran
     (la teinte se juge à l'atelier, à la lumière). Chaque affichage de l'accueil la remet en Craie */
  function heroCraie() {
    const hp = $('.hero-paint');
    if (hp) hp.style.removeProperty('--paint');
  }

  /* dernier geste : après un appui au doigt ou à la souris, les flèches restent celles du présentateur ; Tab rend la main au clavier
     (déclaré ici : refocus() le lit dès le premier affichage) */
  let viaPointer = false;

  /* l'élément qui avait le focus au clavier vient d'être masqué (écran quitté, passage accueil / lecteur) :
     un bouton de l'écran ou de l'accueil (wasIn) donne le focus au nouvel écran, et le Tab suivant y entre ;
     un élément de l'habillage le donne au bouton suivant, ou à la voiture sur l'accueil.
     Après un clic ou un appui, rien ne bouge : Espace et Entrée ne font pas sauter un écran */
  function refocus(was, wasIn) {
    if (!was || was === document.body || (was.isConnected && was.getClientRects().length)) return;
    if (viaPointer) return;
    const scr = cur.view === 'player' && wasIn && $('.screen.is-active');
    if (scr) {
      scr.tabIndex = -1;
      scr.setAttribute('aria-label', scr.dataset.title || '');
      scr.focus({ preventScroll: true });
      return;
    }
    const f = $(cur.view === 'home' ? '.hero-car' : '.dock-btn--next');
    if (f) f.focus({ preventScroll: true });
  }

  function show(product, step) {
    const was = document.activeElement;
    // lu avant leave() : un crochet de départ peut retirer ce bouton du document (notification, tiroir refermé)
    const wasIn = !!(was && was.closest && was.closest('.screen, .home'));
    leave();
    closeSheet();
    if (product === 'home') {
      cur = { view: 'home', product: null, step: 0 };
      heroCraie();
      app.dataset.view = 'home';
      fit(); // le lecteur est quitté : le mode lecture et ses mesures ne restent pas derrière lui
      cutAll();
      setTimeout(cutAll, 700);
      setHash('accueil');
      refocus(was, wasIn);
      return;
    }
    const list = screens(product);
    if (!list.length) return;
    step = Math.max(1, Math.min(list.length, parseInt(step, 10) || 1));
    cur = { view: 'player', product: product, step: step };
    app.dataset.view = 'player';
    player.dataset.kind = PRODUCTS[product].kind;
    player.dataset.product = product;
    $$('.device').forEach((d) => d.classList.toggle('is-on', d.dataset.product === product));
    $$('.screen.is-active').forEach((s) => s.classList.remove('is-active'));
    const el = list[step - 1];
    void el.offsetWidth; // relance les animations d'entrée
    el.classList.add('is-active');
    $$('.m-body,[data-scroll]', el).forEach((n) => { n.scrollTop = 0; });
    paint(el);
    // l'heure du téléphone suit l'écran (data-clock), sinon celle écrite dans le cadre
    $$('.device.is-on .phone-status > span:first-child').forEach((n) => { n.dataset.base = n.dataset.base || n.textContent; n.textContent = el.dataset.clock || n.dataset.base; });
    fit();
    viewport.scrollTop = 0; viewport.scrollLeft = 0; // Cockpit compact : chaque écran repart du haut
    $$('.toast').forEach((o) => o.style.removeProperty('top')); // et un message encore affiché reprend sa place, en haut
    cutAll();
    setTimeout(cutAll, 700);
    setHash(product + '-' + step);
    typo(player);
    setTimeout(() => typo(el), 60);
    setTimeout(() => typo(el), 1300);
    $$('[data-count]', el).forEach((n) => count(n, parseFloat(n.dataset.count), {
      decimals: +(n.dataset.decimals || 0), prefix: n.dataset.prefix || '', suffix: n.dataset.suffix || '',
    }));
    $$('[data-countdown]', el).forEach((n) => countdown(n, +n.dataset.countdown));
    run('enter', el);
    refocus(was, wasIn);
  }

  function go(target) {
    if (!target) return;
    if (target === 'home') return show('home');
    const i = ORDER.indexOf(cur.product);
    if (target === 'next') {
      if (cur.view === 'home') return show(ORDER[0], 1);
      if (cur.step < screens(cur.product).length) return show(cur.product, cur.step + 1);
      return i < ORDER.length - 1 ? show(ORDER[i + 1], 1) : show('home');
    }
    if (target === 'prev') {
      if (cur.view === 'home') return;
      if (cur.step > 1) return show(cur.product, cur.step - 1);
      return i > 0 ? show(ORDER[i - 1], screens(ORDER[i - 1]).length) : show('home');
    }
    const m = /^([a-z]+)-(\d+)$/.exec(target);
    if (m && PRODUCTS[m[1]]) return show(m[1], +m[2]);
  }

  /* ---------- habillage du lecteur ---------- */
  /* statut de l'hypothèse après le rendez-vous : data-verdict sur la section de l'écran, data-verdict-note pour ce qui a été vu ou entendu */
  const VERDICTS = { confirmee: 'Confirmée en rendez-vous', revue: 'Revue après le rendez-vous', 'a-valider': 'À valider avec vous' };
  function verdict(d, where) {
    const v = Object.prototype.hasOwnProperty.call(VERDICTS, d.verdict) ? d.verdict : '';
    const pill = $('#' + where + '-verdict'), note = $('#' + where + '-verdict-note');
    pill.hidden = !v;
    pill.dataset.v = v;
    pill.textContent = v ? VERDICTS[v] : '';
    note.hidden = !(v && d.verdictNote);
    note.dataset.v = v;
    note.textContent = v ? (d.verdictNote || '') : '';
    $('#' + where + '-goulot-row').hidden = !(d.goulot || v);
  }

  function paint(el) {
    const P = PRODUCTS[cur.product], list = screens(cur.product), n = list.length, idx = ORDER.indexOf(cur.product);
    const d = el.dataset;
    const label = '0' + (idx + 1) + ' · ' + P.name + ' · ' + P.side;
    text('#note-n', pad(cur.step));
    text('#note-of', '/ ' + pad(n));
    text('#note-product', label);
    text('#note-title', d.title || '');
    text('#note-goulot', d.goulot || '');
    text('#note-effet', d.effet || '');
    $('#note-b').style.visibility = d.effet ? 'visible' : 'hidden';
    text('#sheet-product', label);
    text('#sheet-title', d.title || '');
    text('#sheet-goulot', d.goulot || '');
    text('#sheet-effet', d.effet || '');
    verdict(d, 'note');
    verdict(d, 'sheet');
    $('#notes').scrollTop = 0;
    // onglets du produit affiché, dans la barre, le dock et la fiche
    $$('.tab, .sheet-tabs .btn').forEach((t) => {
      const on = t.dataset.go.indexOf(cur.product + '-') === 0;
      t.classList.toggle('on', on);
      if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });
    // les points ne sont refaits qu'au changement de produit : le point activé au clavier garde le focus
    const dl = $('#dots');
    if (dl.dataset.p !== cur.product) {
      dl.innerHTML = list.map((s, k) =>
        '<li><button data-go="' + cur.product + '-' + (k + 1) +
        '" title="' + esc(s.dataset.title || '') + '" aria-label="Écran ' + (k + 1) + ' : ' + esc(s.dataset.title || '') + '"></button></li>'
      ).join('');
      dl.dataset.p = cur.product;
    }
    $$('li', dl).forEach((li, k) => li.classList.toggle('on', k + 1 === cur.step));
    text('#dock-product', P.name);
    text('#dock-count', cur.step + '/' + n);
    text('#rotate-txt', "Tournez l'écran pour voir " + (cur.product === 'atelier' ? "l'Atelier" : 'le ' + P.name) + ' en grand');
    text('#dock-title', d.title || '');
    const last = cur.step === n;
    text('#dock-next', last ? (idx === ORDER.length - 1 ? 'Terminer' : PRODUCTS[ORDER[idx + 1]].name) : 'Suivant');
    // le nom annoncé reprend le libellé affiché et dit où mène le bouton
    $('.dock-btn--next').setAttribute('aria-label', last ? (idx === ORDER.length - 1 ? "Terminer et revenir à l'accueil" : 'Produit suivant : ' + PRODUCTS[ORDER[idx + 1]].name) : 'Écran suivant');
    $('.dock-btn[data-go="prev"]').setAttribute('aria-label', cur.step === 1 ? (idx === 0 ? "Retour à l'accueil" : 'Produit précédent : ' + PRODUCTS[ORDER[idx - 1]].name) : 'Écran précédent');
  }

  /* ---------- mise à l'échelle de l'appareil ----------
     Trois tailles de lecteur, posées sur #app[data-size] :
       n  téléphone (moins de 600 px de large) : la maquette occupe tout l'écran
       m  tablette, pliable déplié ou fenêtre basse : écran et notes côte à côte
       w  grand écran : appareil encadré, notes autour du téléphone, en bandeau sous le Cockpit et l'Atelier
     Quand le cadre complet serait trop réduit pour être lu, le téléphone passe à taille réelle
     sans cadre (.is-fluid) ; le Cockpit perd sa barre latérale et la tablette de l'Atelier son cadre,
     pour prendre la largeur (.is-compact). Si le compact les réduisait encore sous 0,9, ils passent en mode lecture
     (.is-read, contrat en tête de fichier) : taille réelle, mise en page étroite du produit, défilement vertical. */
  const PHONE = { w: 414, h: 804 }, DESK = { w: 1240, h: 780 }, DESK_COMPACT = { w: 1028, h: 744 };
  const TABLET = { w: 1172, h: 812 }, TABLET_COMPACT = { w: 1144, h: 784 }; // tablette de l'atelier : écran 1144 × 784 dans un cadre de 14 px
  const ARTBOARD_H = 716; // hauteur utile d'un écran mobile dans son cadre
  function sizeOf() {
    // largeur de mise en page, pas window.innerWidth : sur mobile celle-ci grandit si le navigateur dézoome
    const r = document.documentElement, w = r.clientWidth || window.innerWidth, h = r.clientHeight || window.innerHeight;
    return w < 600 ? 'n' : (w < 900 || h < 700) ? 'm' : 'w';
  }
  /* la boîte de la zone d'affichage, donnée aux feuilles des produits en mode lecture (contrat en tête de fichier) */
  const VIEW = ['--view-w', '--view-h', '--view-x', '--view-y'];
  function measure() {
    const r = viewport.getBoundingClientRect();
    const v = [viewport.clientWidth, viewport.clientHeight, r.left + viewport.clientLeft, r.top + viewport.clientTop];
    VIEW.forEach((p, i) => { const s = v[i] + 'px'; if (viewport.style.getPropertyValue(p) !== s) viewport.style.setProperty(p, s); });
  }
  function fit() {
    const was = player.classList.contains('is-read');
    place();
    // entrée ou sortie du mode lecture : la page n'a plus la même hauteur, la zone repart du haut
    // (le navigateur lui rendrait sinon le défilement d'avant, qui ne désigne plus rien)
    if (was !== player.classList.contains('is-read')) viewport.scrollTop = 0;
  }
  function place() {
    const size = sizeOf();
    if (app.dataset.size !== size) app.dataset.size = size;
    const dev = cur.view === 'player' ? $('.device.is-on') : null;
    const phone = !!dev && dev.dataset.kind === 'phone';
    const tab = !!dev && dev.classList.contains('device--tablet'), BIG = tab ? TABLET : DESK, SMALL = tab ? TABLET_COMPACT : DESK_COMPACT;
    // Mode lecture : décidé d'abord, sur la seule largeur de la zone d'affichage. Cette largeur ne dépend ni du mode, ni du
    // contenu, ni d'une barre de défilement (offsetWidth) : la décision ne peut pas osciller. La hauteur n'y entre pas, elle
    // dépend de la place des notes, donc du mode. Le produit s'y déclare prêt dans sa feuille (--lecture:1 sur son appareil)
    const zone = dev && !phone && size !== 'w' ? viewport.offsetWidth : 0;
    const read = zone > 0 && (zone - 2) / SMALL.w < 0.9 && getComputedStyle(dev).getPropertyValue('--lecture').trim() === '1';
    player.classList.toggle('is-read', read);
    if (read) player.dataset.read = zone < 600 ? 's' : zone < 720 ? 'm' : 'l';
    else { delete player.dataset.read; VIEW.forEach((p) => viewport.style.removeProperty(p)); }
    // fiche ouverte dont le bouton a disparu (rotation, dépliage, fenêtre agrandie) : elle se referme.
    // Après la décision de mode : en mode lecture le libellé du dock reste affiché à toutes les hauteurs
    if (!sheet.hidden && getComputedStyle($('#dock-label')).display === 'none') closeSheet();
    if (!dev) return;
    $$('.device').forEach((d) => { d.style.transform = ''; d.style.zoom = ''; });
    // tailles n et m : jamais de cadre réduit. La décision ne dépend pas d'une mesure (la colonne s'ajuste à l'écran).
    player.classList.toggle('is-fluid', phone && size !== 'w');
    player.classList.toggle('is-compact', !phone && size !== 'w');
    let W = viewport.clientWidth, H = viewport.clientHeight;
    if (phone) {
      if (size === 'w') {
        const s = Math.min(W / PHONE.w, H / PHONE.h, 1.12);
        if (W && H && s >= 0.8) { dev.style.transform = 'scale(' + s.toFixed(4) + ')'; return; }
        player.classList.toggle('is-fluid', true);
        H = viewport.clientHeight;
      }
      if (size === 'w' && H) {
        // fenêtre d'ordinateur trop basse pour le cadre : un peu réduit plutôt que tronqué, l'écran dessiné pour 716 px de haut
        // tient en entier si on y perd 15 % au plus. Sur téléphone et pliable (n, m), jamais : taille réelle, l'écran est
        // simplement moins haut, et les feuilles des produits resserrent leur rythme (requêtes de hauteur)
        const z = Math.max(0.85, Math.min(1, H / ARTBOARD_H));
        if (z < 1) dev.style.zoom = z.toFixed(4);
      }
      return;
    }
    if (size === 'w') {
      const s = Math.min(W / BIG.w, H / BIG.h, 1.3);
      if (W && H && s >= 0.8) { dev.style.transform = 'scale(' + s.toFixed(4) + ')'; return; }
      player.classList.toggle('is-compact', true);
    }
    W = viewport.clientWidth; H = viewport.clientHeight;
    if (!W || !H) return;
    if (read) { // taille réelle : ni zoom ni transform, la feuille de style fait le reste
      measure();
      $$('.toast').forEach((o) => o.style.removeProperty('top')); // un message posé en compact passe sous la règle du mode lecture
      return;
    }
    const sw = Math.min(1, (W - 2) / SMALL.w), sh = (H - 2) / SMALL.h;
    // tout l'écran d'un coup si on y perd moins de 10 % de taille, sinon pleine largeur et défilement vertical
    dev.style.zoom = Math.max(0.2, sh >= sw * 0.9 ? Math.min(sw, sh) : sw).toFixed(4);
  }

  /* ---------- typographie française : espaces insécables posées à l'affichage ----------
     (devant : ; ! ? », après «, entre un nombre et son unité, dans les milliers) pour qu'aucune
     ponctuation ni unité ne se retrouve seule en début de ligne, y compris dans le contenu créé par script. */
  function typo(root) {
    if (!root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue;
      if (t.length < 3 || !/ [:;!?»]|« |\d [\d€%hjkmc]|\u202F/.test(t)) continue;
      const p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') continue;
      const r = t
        .replace(/\u202F/g, '\u00A0')
        .replace(/ ([:;!?»])/g, '\u00A0$1')
        .replace(/« /g, '«\u00A0')
        .replace(/(\d) (\d{3})(?!\d)/g, '$1\u00A0$2')
        .replace(/(\d) (€|%|h|min|j|km|ch)(?![A-Za-zÀ-ÿ])/g, '$1\u00A0$2')
        .replace(/(\d\u00A0h) (\d)/g, '$1\u00A0$2');
      if (r !== t) n.nodeValue = r;
    }
  }

  /* ---------- bords fondus du contenu qui défile (gabarit mobile) ---------- */
  function cut(n) {
    const rest = n.scrollHeight - n.clientHeight - n.scrollTop;
    n.classList.toggle('is-cut-top', n.scrollTop > 2);
    n.classList.toggle('is-cut-bot', rest > 2);
  }
  function cutAll() {
    $$('.screen.is-active .m-body').forEach(cut);
    // Cockpit compact : le bas se fond tant qu'il reste de quoi défiler
    if (player.classList.contains('is-compact')) cut(viewport); else viewport.classList.remove('is-cut-top', 'is-cut-bot');
    cut($('#home')); // accueil sur une fenêtre basse : même indice
    cut($('#notes')); // notes d'un téléphone tenu en paysage, quand elles dépassent
    if (!sheet.hidden) cut($('#sheet-body'));
  }
  const CUT = ['home', 'notes', 'sheet-body'];
  document.addEventListener('scroll', (e) => { const n = e.target; if (n === viewport || CUT.indexOf(n.id) >= 0 || (n && n.classList && n.classList.contains('m-body'))) cut(n); }, true);

  /* ---------- fiche de l'écran (petits écrans) ---------- */
  function closeSheet() { if (sheet) { sheet.hidden = true; const b = $('#dock-label'); if (b) b.setAttribute('aria-expanded', 'false'); } }
  function toggleSheet() {
    sheet.hidden = !sheet.hidden;
    $('#dock-label').setAttribute('aria-expanded', String(!sheet.hidden));
    if (!sheet.hidden) { $('#sheet-body').scrollTop = 0; cut($('#sheet-body')); }
  }

  /* ---------- message éphémère ---------- */
  function toast(html, ms) {
    const host = $('.device.is-on .artboard');
    if (!host) return;
    ms = ms || 2600;
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = html;
    $$('.toast').forEach((o) => o.remove()); // un seul message à la fois : le nouveau remplace le précédent
    // Cockpit compact défilé : le message se pose en haut de la partie visible, pas en haut de l'écran.
    // En mode lecture la feuille de style le fixe en haut de la zone d'affichage : il y reste si la page défile sous lui
    const hr = host.getBoundingClientRect(), k = hr.height / host.offsetHeight || 1, hid = (viewport.getBoundingClientRect().top - hr.top) / k;
    if (hid > 0 && !player.classList.contains('is-read')) t.style.top = Math.round(hid + 12) + 'px';
    host.appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 350);
  }

  /* ---------- événements ---------- */
  document.addEventListener('click', (e) => {
    const label = e.target.closest('#dock-label');
    if (label) { toggleSheet(); return; }
    if (!sheet.hidden && !e.target.closest('#sheet')) closeSheet(); // un appui à côté referme la fiche
    const t = e.target.closest('[data-go]');
    if (!t || t.hasAttribute('disabled')) return;
    e.preventDefault();
    go(t.dataset.go);
  });
  document.addEventListener('click', () => { setTimeout(() => { cutAll(); typo($('.screen.is-active')); }, 80); setTimeout(cutAll, 600); });

  /* dernier geste (viaPointer est déclaré avec refocus) */
  document.addEventListener('pointerdown', () => { viaPointer = true; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') viaPointer = false; }, true);
  /* fiche ouverte : elle passe au-dessus de l'appareil et garde Tab et Maj+Tab, qui bouclent sur la fiche puis le dock,
     d'où que parte le focus. Il ne passe ni sous la fiche ni derrière le voile d'un écran, et les pièges des panneaux
     (tiroirs, fenêtres) ne le tirent pas dessous. Le texte de la fiche en fait partie quand il défile, pour se lire au clavier */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || sheet.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const sel = 'button:not([disabled]),a[href],[tabindex="0"]', body = $('#sheet-body');
    const ring = $$(sel, sheet).concat($$(sel, $('.dock'))).filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
    if (body.scrollHeight - body.clientHeight > 2) ring.unshift(body);
    if (!ring.length) return;
    e.preventDefault();
    e.stopPropagation();
    const n = ring.length, d = e.shiftKey ? n - 1 : 1, i = ring.indexOf(document.activeElement);
    for (let k = 0, j = i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + d) % n; k < n; k++, j = (j + d) % n) {
      ring[j].focus();
      if (document.activeElement === ring[j]) break; // texte de la fiche non focalisable (navigateur sans défilement au clavier) : élément suivant
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
    const activate = e.key === 'Enter' || e.key === ' ';
    if (activate && el && el.matches && el.matches('[data-go]:not(button):not(a)')) { e.preventDefault(); go(el.dataset.go); return; }
    // curseur focalisé : il garde ses touches de déplacement ; Échap et les chiffres restent au lecteur
    if (el && el.closest && el.closest('[role="slider"]') && /^(Arrow|Page|Home$|End$)/.test(e.key)) return;
    // groupe de choix atteint au clavier : les flèches déplacent la sélection au lieu de changer d'écran ;
    // Début et Fin la portent sur le premier ou le dernier choix, et ne quittent jamais la démonstration
    const edge = e.key === 'Home' || e.key === 'End';
    const grp = !viaPointer && (edge || /^Arrow/.test(e.key)) && el && el.closest && el.closest('[role="radiogroup"],[role="tablist"]');
    if (grp) {
      const items = () => $$('[role="radio"],[role="tab"]', grp).filter((n) => !n.disabled && n.getClientRects().length);
      const it = items(), now = el.closest('[role="radio"],[role="tab"]'), i = it.indexOf(now);
      if (i >= 0 || edge) {
        const j = e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length;
        e.preventDefault();
        if (!it[j]) return;
        const on = (n) => n.getAttribute('aria-checked') === 'true' || n.getAttribute('aria-selected') === 'true';
        if (it[j] !== now || !on(now)) it[j].click(); // Début sur le premier choix, déjà coché : rien à refaire
        (items()[j] || it[j]).focus(); // relu : les onglets de cockpit-2 sont refaits au clic
        return;
      }
    }
    // fenêtre ouverte : Début ne quitte pas la démonstration
    if (e.key === 'Home' && el && el.closest && el.closest('[aria-modal="true"]')) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': e.preventDefault(); go('next'); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); go('prev'); break;
      case 'Escape':
        // la fiche ouverte se ferme d'abord, et rend le focus à son bouton s'il était dedans
        if (!sheet.hidden) { const back = sheet.contains(document.activeElement); closeSheet(); if (back) $('#dock-label').focus(); break; }
        go('home'); break;
      case 'Home': go('home'); break;
      default:
        // 1, 2, 3, 4 : premier écran de chaque produit, dans l'ordre des onglets
        if (/^[1-9]$/.test(e.key) && ORDER[+e.key - 1]) go(ORDER[+e.key - 1] + '-1');
    }
  });

  /* plein écran : barre du lecteur et accueil (sur téléphone, la maquette occupe alors tout l'écran) */
  $$('#fs, .js-fs').forEach((fs) => {
    if (!document.documentElement.requestFullscreen || document.fullscreenEnabled === false) { fs.hidden = true; return; }
    fs.addEventListener('click', () => {
      try {
        const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* plein écran refusé par le cadre */ }
    });
  });
  // le bouton dit ce qu'il fera : entrer dans le plein écran ou en sortir
  const syncFs = () => {
    const on = !!document.fullscreenElement, l = on ? 'Quitter le plein écran' : 'Plein écran';
    $$('#fs, .js-fs').forEach((b) => { b.setAttribute('aria-label', l); b.title = l; b.querySelector('use').setAttribute('href', on ? '#i-shrink' : '#i-expand'); });
  };
  document.addEventListener('fullscreenchange', syncFs);
  syncFs();

  /* ---------- la lumière glisse derrière le verre quand on incline l'appareil ---------- */
  (function () {
    const layers = $$('.amb');
    let rx = null, ry = null, sx = 0, sy = 0, px = 0, py = 0, raf = 0;
    function draw() {
      raf = 0;
      layers.forEach((l) => { l.style.translate = px.toFixed(1) + 'px ' + py.toFixed(1) + 'px'; });
    }
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      if (rx === null) { rx = e.gamma; ry = e.beta; }
      // le repos suit lentement la façon dont l'appareil est tenu ; le signal est lissé pour ne pas trembler
      rx += (e.gamma - rx) * 0.015; ry += (e.beta - ry) * 0.015;
      sx += ((e.gamma - rx) - sx) * 0.18; sy += ((e.beta - ry) - sy) * 0.18;
      const nx = Math.max(-12, Math.min(12, sx * 0.9)), ny = Math.max(-12, Math.min(12, sy * 0.9));
      if (Math.abs(nx - px) < 0.5 && Math.abs(ny - py) < 0.5) return;
      px = nx; py = ny;
      if (!raf) raf = requestAnimationFrame(draw);
    });
  })();

  function boot() {
    const read = () => (location.hash || '').replace(/^#/, '');
    const h = read();
    fit();
    typo($('#home'));
    if (/^(devis|cockpit|atelier|client)-\d+$/.test(h)) go(h); else show('home');
    const sync = () => {
      const now = cur.view === 'home' ? 'accueil' : cur.product + '-' + cur.step;
      const next = read();
      if (!next || next === now) return;
      if (next === 'accueil') show('home'); else go(next);
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    window.addEventListener('resize', () => { fit(); cutAll(); });
    window.addEventListener('orientationchange', () => setTimeout(fit, 200));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    // mode lecture : si la zone d'affichage change de boîte sans que la fenêtre change de taille, ses mesures suivent
    if (window.ResizeObserver) new ResizeObserver(() => { if (player.classList.contains('is-read')) measure(); }).observe(viewport);
  }

  window.MO = {
    go: go, onEnter: onEnter, onLeave: onLeave, later: later, every: every,
    count: count, fmt: fmt, toast: toast, $: $, $$: $$, boot: boot, state: {},
    get current() { return { view: cur.view, product: cur.product, step: cur.step }; },
  };
})();
