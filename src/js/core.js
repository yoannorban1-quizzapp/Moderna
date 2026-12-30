/* Modena OS · lecteur de maquette : navigation, mise à l'échelle, utilitaires partagés.

   API (window.MO)
     MO.go('next' | 'prev' | 'home' | 'devis-3')   navigation (ou attribut HTML data-go="…")
     MO.onEnter(produit, étape | '*', fn(el, étape))   appelé à chaque affichage de l'écran
     MO.onLeave(produit, étape | '*', fn(el, étape))
     MO.later(fn, ms) / MO.every(fn, ms)            minuteries annulées d'office en quittant l'écran
     MO.count(el, valeur, {from, dur, decimals, prefix, suffix, each})   compteur animé au format fr-FR ; each(v) reçoit à chaque image la
                                                     valeur affichée, pour qu'un libellé suive le nombre ; dur sous 20 ms : d'un coup
     MO.fmt(n, décimales)                            nombre au format fr-FR
     MO.toast(html, ms)                              message éphémère en bas de l'écran actif, au-dessus de sa barre, le temps de le lire
                                                     (ms au moins). Il ne bouge pas quand la page défile, ne prend pas les appuis et
                                                     s'efface au geste suivant ou si l'on change d'écran
     MO.cover(fermer) / MO.uncover(fermer)           ce qui vient de s'ouvrir sur l'écran, ou de se fermer : le geste « retour » appelle
                                                     fermer() au lieu de changer d'écran
     MO.hush()                                       une demi-seconde sans appui dans l'appareil : à appeler quand une carte vient se
                                                     placer sous le doigt sans changer d'écran (la navigation le fait d'elle-même)
     MO.tap(e) / MO.twice(e, appui)                  note un appui ; dit si e est le second d'un double appui commencé par celui-là
     MO.digit(e)                                     le chiffre tapé au clavier, français ou non
     MO.$ / MO.$$                                    sélecteurs

   Attributs déclaratifs dans un écran
     data-count="1965" [data-decimals="2"] [data-prefix] [data-suffix=" €"]   compteur animé à l'entrée

   Attributs de la section d'un écran, lus par le lecteur (notes et fiche du dock)
     data-title, data-goulot, data-effet        titre, hypothèse de goulot, « Ce que ça change »
     data-verdict="confirmee|revue|a-valider"   statut de l'hypothèse après le rendez-vous : pastille
                                                « Confirmée en rendez-vous », « Revue après le rendez-vous », « À valider avec vous »
     data-verdict-note="…"                      ce que le rendez-vous a appris, 160 caractères au plus, sous l'hypothèse
     data-clock="9:42"                          heure affichée par le téléphone sur cet écran
     data-day="Mardi 22 décembre"               jour de la scène, si ce n'est pas celui du produit (voir dayOf)
     data-nom="Goulots"                         nom court de l'écran, dans la rangée de la fiche des notes (Cockpit et Atelier sur le pliable)
     data-souple="440"                          tablette de l'Atelier, fenêtre d'ordinateur basse : l'écran ne défile pas, l'appareil prend la
                                                hauteur que l'on voit (440 px au moins) et la feuille de l'écran le recompose (voir place)

   Clavier
     flèches gauche et droite, PageUp et PageDown   écran précédent, suivant ; 1 à 4 : produit ; Échap : fiche, puis accueil
     flèches haut et bas, Espace et Maj+Espace      la page défile quand elle dépasse sa zone (Cockpit et Atelier compacts ou en
                                                    mode lecture) ; #viewport n'est un arrêt de Tab que dans ce cas
     curseur, groupe de choix, champ, fenêtre       gardent leurs touches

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

  /* short : le nom dans le libellé du dock, où la pastille de statut prend sa place à côté de lui */
  const PRODUCTS = {
    devis: { name: 'Devis Express', short: 'Devis', side: 'côté client', kind: 'phone' },
    cockpit: { name: 'Cockpit', short: 'Cockpit', side: 'côté direction', kind: 'desk' },
    atelier: { name: 'Atelier', short: 'Atelier', side: 'côté équipe', kind: 'desk' }, // tablette : même mise en page que le Cockpit, cadre .device--tablet
    client: { name: 'Espace Client', short: 'Client', side: 'côté client', kind: 'phone' },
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
    const set = (v) => { el.textContent = pre + fmt(v, dec) + suf; if (o.each) o.each(+v.toFixed(dec)); };
    if (dur < 20 || reduced()) return set(to);
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
      set(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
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
     précédent au lieu de quitter la maquette en pleine démonstration.
     Ce qui s'ouvre par-dessus l'écran (fiche des notes, tiroir, feuille, photo) en pose une aussi, à la même adresse : le retour
     referme d'abord le dernier ouvert (covers, du dessous au dessus). Fermé autrement, il laisse son entrée, que l'écran suivant
     remplace, que la prochaine ouverture reprend, et qu'un retour enjambe. depth : combien d'entrées au-dessus de celle de l'écran */
  const here = () => (cur.view === 'home' ? 'accueil' : cur.product + '-' + cur.step);
  const hash = () => (location.hash || '').replace(/^#/, '');
  /* une adresse au numéro hors bornes (« cockpit-9 ») désigne le dernier écran, ou le premier : elle est corrigée sur place, sinon le
     geste « retour » y revient, et en repart, sans fin */
  function wanted() {
    const h = hash(), m = /^([a-z]+)-(\d+)$/.exec(h), n = m && PRODUCTS[m[1]] ? screens(m[1]).length : 0;
    const ok = n ? m[1] + '-' + Math.max(1, Math.min(n, +m[2])) : h;
    if (ok !== h) { try { history.replaceState(history.state, '', '#' + ok); } catch (e) { /* cadre sans historique */ } }
    return ok;
  }
  const covers = [];
  let depth = (history.state && history.state.dessus) || 0;
  function setHash(name) {
    const now = hash();
    if (now === name) return;
    try { if (now && !depth) history.pushState(null, '', '#' + name); else history.replaceState(null, '', '#' + name); }
    catch (e) { try { location.hash = name; } catch (_) { /* cadre sans historique */ } }
    depth = 0;
  }
  function cover(close) {
    if (covers.indexOf(close) < 0) covers.push(close);
    if (depth >= covers.length) return;
    try { history.pushState({ dessus: covers.length }, ''); depth = covers.length; } catch (e) { /* cadre sans historique */ }
  }
  function uncover(close) {
    const i = covers.indexOf(close);
    if (i >= 0) covers.splice(i, 1);
  }
  window.addEventListener('popstate', (e) => {
    const from = depth;
    depth = (e.state && e.state.dessus) || 0;
    if (depth >= from || hash() !== here()) return;                 // un autre écran, ou un pas en avant : sync s'en charge
    if (covers.length <= depth) { history.back(); return; }         // l'entrée de ce qui est déjà fermé : on l'enjambe
    covers.pop()();
  });

  function leave() {
    if (cur.view === 'player') {
      const el = screens(cur.product)[cur.step - 1];
      if (el) run('leave', el);
    }
    clearTimers();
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

  /* double appui : le second tombe sur l'écran suivant, où un bouton occupe souvent la même place, et ferait sauter un écran que
     personne n'a vu. Dans l'appareil et sur l'accueil, un appui au doigt ou à la souris reçu dans la demi-seconde qui suit l'arrivée ne
     compte pas (à l'heure de l'appui, pas à celle de son traitement, qu'un téléphone lent retarde). Restent libres le clavier, la flèche
     « retour » d'un écran et le dock : là, deux appuis font bien deux écrans. MO.hush() : même garde après un changement sans
     navigation, quand une carte vient se placer sous le doigt */
  let calm = -1;
  const hush = () => { calm = performance.now() + 500; };
  const early = (e) => e.isTrusted && e.timeStamp <= calm && !!e.target.closest && !!e.target.closest('.device,#home') && !e.target.closest('.back');
  document.addEventListener('click', (e) => {
    if (!e.detail || !early(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  // les curseurs et la frise de la cour répondent dès le contact : lui non plus ne compte pas
  ['pointerdown', 'mousedown', 'touchstart'].forEach((type) => document.addEventListener(type, (e) => { if (early(e)) e.stopImmediatePropagation(); }, { capture: true, passive: true }));
  // le second clic d'un double clic ne surligne pas un mot de l'écran qui arrive (window : avant la garde, qui arrête l'évènement)
  window.addEventListener('mousedown', (e) => { if (e.detail > 1 && e.timeStamp <= calm) e.preventDefault(); }, true);
  /* un appui se note par son heure (celle du geste, pas celle de son traitement) et sa place. twice : e est-il le second appui, au même
     endroit, d'un double appui dont a est le premier ? Pour ce qui s'ouvre et se ferme sous le doigt. Au clavier, detail vaut 0 */
  const tap = (e) => ({ at: e.timeStamp, x: e.clientX, y: e.clientY });
  const twice = (e, a) => !!a && e.detail !== 0 && e.timeStamp - a.at < 500 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 40;
  /* barre du bas : d'un produit à l'autre, « Précédent » n'est pas à la même place. Un second appui au même endroit, dans la seconde,
     lui revient encore : il tombait sur le libellé, qui ouvrait la fiche, ou dans le vide de la barre */
  let prior = null; // dernier appui sur « Précédent » : où et quand
  $('.dock').addEventListener('click', (e) => {
    if (!e.isTrusted || !e.detail) return;
    const on = e.target.closest('[data-go="prev"]');
    const again = prior && e.timeStamp - prior.t < 900 && Math.hypot(e.clientX - prior.x, e.clientY - prior.y) < 24;
    prior = on || again ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    if (on || !again) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    go('prev');
  }, true);

  function show(product, step) {
    const was = document.activeElement;
    // lu avant leave() : un crochet de départ peut retirer ce bouton du document (notification, tiroir refermé)
    const wasIn = !!(was && was.closest && was.closest('.screen, .home'));
    const eve = cur.view === 'player' ? dayOf(cur.product, cur.step) : ''; // le jour de l'écran que l'on quitte
    leave();
    $$('.toast').forEach((n) => n.remove()); // un message parle de l'écran d'où il part : il ne suit pas sur le suivant
    closeSheet();
    covers.length = 0; // rien de ce qui s'est ouvert sur l'écran que l'on quitte ne compte plus pour le geste « retour »
    if (product === 'home') {
      cur = { view: 'home', product: null, step: 0 };
      hush();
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
    hush();
    $$('.m-body', el).forEach((n) => { n.scrollTop = 0; });
    paint(el, eve);
    // l'heure du téléphone suit l'écran (data-clock), sinon celle écrite dans le cadre
    $$('.device.is-on .phone-status > span:first-child').forEach((n) => { n.dataset.base = n.dataset.base || n.textContent; n.textContent = el.dataset.clock || n.dataset.base; });
    fit();
    viewport.scrollTop = 0; viewport.scrollLeft = 0; // Cockpit compact : chaque écran repart du haut
    cutAll();
    setTimeout(cutAll, 700);
    setHash(product + '-' + step);
    typo(player);
    setTimeout(() => typo(el), 60);
    setTimeout(() => typo(el), 1300);
    $$('[data-count]', el).forEach((n) => count(n, parseFloat(n.dataset.count), {
      decimals: +(n.dataset.decimals || 0), prefix: n.dataset.prefix || '', suffix: n.dataset.suffix || '',
    }));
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
  /* statut de l'hypothèse après le rendez-vous : data-verdict sur la section de l'écran, data-verdict-note pour ce qui a été vu ou entendu.
     En deux morceaux : le mot qui dit le statut, et la suite, que la pastille du dock laisse aux lecteurs d'écran quand la place manque */
  const VERDICTS = { confirmee: ['Confirmée', ' en rendez-vous'], revue: ['Revue', ' après le rendez-vous'], 'a-valider': ['À valider', ' avec vous'] };
  const status = (d) => (Object.prototype.hasOwnProperty.call(VERDICTS, d.verdict) ? d.verdict : '');
  function pill(sel, v, html) {
    const n = $(sel);
    n.hidden = !v;
    n.dataset.v = v;
    n.innerHTML = v ? html || VERDICTS[v].join('') : '';
  }
  function verdict(d, where) {
    const v = status(d), note = $('#' + where + '-verdict-note');
    pill('#' + where + '-verdict', v);
    note.hidden = !(v && d.verdictNote);
    note.dataset.v = v;
    note.textContent = v ? tie(d.verdictNote) : '';
    $('#' + where + '-goulot-row').hidden = !(d.goulot || v);
  }

  /* pas de mot seul au bout d'une note : ses derniers mots restent ensemble, treize lettres au moins ; ni coupe à un trait d'union
     (« vous-même », « rendez-vous »). text-wrap:pretty y veille déjà, mais lâche dans une colonne étroite */
  function tie(s) {
    const w = (s || '').replace(/([a-zà-ÿ])-(?=[a-zà-ÿ])/g, '$1\u2060-\u2060').split(' ');
    let end = w.pop();
    while (w.length && end.length < 13 && end.length + w[w.length - 1].length < 24) end = w.pop() + '\u00A0' + end;
    return w.concat(end).join(' ');
  }

  /* jour de la scène : une étiquette dans les notes et dans la fiche. Devis Express et le Cockpit se jouent le mardi 15, l'Atelier et
     l'Espace Client le lundi 21, la restitution le lendemain (client-5 à client-7) ; data-day, sur la section d'un écran, passe avant */
  function dayOf(product, step) {
    const s = screens(product)[step - 1];
    if (!s) return '';
    const d = s.dataset.day || (product === 'devis' || product === 'cockpit' ? 'Mardi 15 décembre' : product === 'client' && step > 4 ? 'Mardi 22 décembre' : 'Lundi 21 décembre');
    return d.replace(/ (?=\S+$)/, '\u00A0'); // « 15 décembre » ne se coupe pas
  }

  function paint(el, eve) {
    const P = PRODUCTS[cur.product], list = screens(cur.product), n = list.length, idx = ORDER.indexOf(cur.product);
    const d = el.dataset;
    // le jour ressort quand il n'est plus celui de l'écran que l'on vient de quitter, d'où que l'on vienne : le saut se lit
    const day = dayOf(cur.product, cur.step);
    $$('.note-day').forEach((e) => {
      if (e.textContent !== day) e.textContent = day; // le même jour n'est pas annoncé deux fois
      e.classList.toggle('is-new', !!eve && day !== eve);
    });
    const label = '0' + (idx + 1) + ' · ' + P.name + ' · ' + P.side;
    text('#note-n', pad(cur.step));
    text('#note-of', '/ ' + pad(n));
    text('#note-product', label);
    text('#note-title', d.title || '');
    text('#player-live', P.name + ', écran ' + cur.step + ' sur ' + n + ' : ' + (d.title || ''));
    text('#note-goulot', tie(d.goulot));
    text('#note-effet', tie(d.effet));
    $('#note-b').style.visibility = d.effet ? 'visible' : 'hidden';
    text('#sheet-title', pad(cur.step) + '/' + pad(n) + ' · ' + label + ' : ' + (d.title || ''));
    text('#sheet-goulot', tie(d.goulot));
    text('#sheet-effet', tie(d.effet));
    verdict(d, 'note');
    verdict(d, 'sheet');
    $('#notes').scrollTop = 0;
    // onglets du produit affiché, dans la barre, le dock et la fiche
    $$('.tab, .sheet-tabs [data-go]').forEach((t) => {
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
    $$('li', dl).forEach((li, k) => {
      const on = k + 1 === cur.step;
      li.classList.toggle('on', on);
      if (on) li.firstChild.setAttribute('aria-current', 'true'); else li.firstChild.removeAttribute('aria-current');
    });
    // les mêmes, nommés, dans la fiche des notes du mode lecture : le dock n'y a plus la place des points
    const sl = $('#sheet-steps');
    if (sl.dataset.p !== cur.product) {
      sl.innerHTML = list.map((s, k) =>
        '<li><button data-go="' + cur.product + '-' + (k + 1) + '" aria-label="Écran ' + (k + 1) + ' : ' + esc(s.dataset.title || '') + '"><b>' + (k + 1) + '</b>' + esc(s.dataset.nom || '') + '</button></li>'
      ).join('');
      sl.dataset.p = cur.product;
    }
    $$('button', sl).forEach((b, k) => { if (k + 1 === cur.step) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    text('#dock-product', P.short);
    text('#dock-count', cur.step + '/' + n);
    const v = status(d); // le statut se voit sans ouvrir la fiche
    pill('#dock-verdict', v, v && '<span>' + VERDICTS[v][0] + '<span class="verdict-more">' + VERDICTS[v][1] + '</span></span>');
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
  const PHONE = { w: 414, h: 804 }, DESK = { w: 1240, h: 744 }, DESK_COMPACT = { w: 1028, h: 744 };
  const TABLET = { w: 1172, h: 812 }, TABLET_COMPACT = { w: 1144, h: 784 }; // tablette de l'atelier : écran 1144 × 784 dans un cadre de 14 px
  const ARTBOARD_H = 716; // hauteur utile d'un écran mobile dans son cadre
  function sizeOf() {
    // largeur de mise en page, pas window.innerWidth : sur mobile celle-ci grandit si le navigateur dézoome
    const r = document.documentElement, w = r.clientWidth || window.innerWidth, h = r.clientHeight || window.innerHeight;
    return w < 600 ? 'n' : (w < 944 || h < 700) ? 'm' : 'w'; // sous 944 px, le Cockpit passe en mode lecture ; dès 944 px il est montré entier, réduit (0,88 à 944, 0,9 à 968)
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
    seatSheet(); // fiche ouverte, message affiché : ils suivent la nouvelle zone
    seatToast();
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
    // le cadre reprend un instant sa taille pleine : l'écran du téléphone, s'il a défilé, retrouvera sa place
    const body = phone ? $('.screen.is-active .m-body', dev) : null, at = body ? body.scrollTop : 0;
    $$('.device').forEach((d) => { d.style.transform = ''; d.style.zoom = ''; d.style.removeProperty('--souple'); });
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
        if (z < 1) { dev.style.zoom = z.toFixed(4); if (body) body.scrollTop = at; }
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
      return;
    }
    const sw = Math.min(1, (W - 2) / SMALL.w), sh = (H - 2) / SMALL.h;
    // un écran qui se lit d'un seul regard (data-souple : la hauteur la plus basse qu'il sache prendre) ne défile pas : l'appareil
    // prend la hauteur que l'on voit, à pleine largeur, et la feuille de l'écran le recompose (la cour, atelier-8)
    const bas = +(($('.screen.is-active', dev) || dev).dataset.souple || 0), vu = Math.floor((H - 2) / sw);
    if (bas && vu < SMALL.h) { dev.style.setProperty('--souple', Math.max(bas, vu) + 'px'); dev.style.zoom = sw.toFixed(4); return; }
    // tout l'écran d'un coup si on y perd moins de 10 % de taille, sinon pleine largeur et défilement vertical
    dev.style.zoom = Math.max(0.2, sh >= sw * 0.9 ? Math.min(sw, sh) : sw).toFixed(4);
  }

  /* ---------- typographie française : espaces insécables posées à l'affichage ----------
     (devant : ; ! ? », après «, entre un nombre et son unité, dans les milliers) pour qu'aucune
     ponctuation ni unité ne se retrouve seule en début de ligne, y compris dans le contenu créé par script.
     Un mot composé (« pare-chocs », « rendez-vous », « e-mail ») ne se coupe pas à son trait d'union (U+2060, un joint sans largeur). */
  function typo(root) {
    if (!root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue;
      if (t.length < 3 || !/ [:;!?»]|« |\d [\d€%hjkmc]|\u202F|[a-zà-ÿ]-[a-zà-ÿ]/i.test(t)) continue;
      const p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') continue;
      const r = t
        .replace(/\u202F/g, '\u00A0')
        .replace(/ ([:;!?»])/g, '\u00A0$1')
        .replace(/« /g, '«\u00A0')
        .replace(/(\d) (\d{3})(?!\d)/g, '$1\u00A0$2')
        .replace(/(\d) (€|%|h|min|j|km|ch)(?![A-Za-zÀ-ÿ])/g, '$1\u00A0$2')
        .replace(/(\d\u00A0h) (\d)/g, '$1\u00A0$2')
        .replace(/([a-zà-ÿ])-(?=[a-zà-ÿ])/gi, '$1-\u2060');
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
    reach();
  }
  /* Cockpit et Atelier compacts ou en mode lecture : la zone qui défile est un arrêt de Tab, nommé par le titre de l'écran,
     seulement tant qu'elle déborde. Aux tailles où tout tient, elle n'existe pas pour le clavier */
  const REACH = { tabindex: '0', role: 'region', 'aria-labelledby': 'note-title' };
  function reach() {
    const on = cur.view === 'player' && player.classList.contains('is-compact') && long(viewport);
    if (on !== viewport.hasAttribute('tabindex')) Object.keys(REACH).forEach((k) => { if (on) viewport.setAttribute(k, REACH[k]); else viewport.removeAttribute(k); });
    return on;
  }
  const CUT = ['home', 'notes', 'sheet-body'];
  document.addEventListener('scroll', (e) => {
    const n = e.target;
    if (!n || !n.matches) return;
    if (n.matches('.artboard,.phone-screen')) { n.scrollTop = n.scrollLeft = 0; return; } // le cadre du téléphone ne défile pas, même vers un bouton encore hors champ
    const page = n === viewport || n.id === 'home' || n.classList.contains('m-body');
    if (page || CUT.indexOf(n.id) >= 0) cut(n);
    if (page) hold(n);
  }, true);

  /* ---------- plier, déplier, tourner l'appareil : la ligne que l'on lisait reste sous les yeux ----------
     Quand le défilement s'arrête, on retient ce qui passe au milieu de la zone : le plus petit bloc touché et ceux qui le portent,
     chacun avec la fraction de sa hauteur à cet endroit. Quand la zone change de largeur, la page se recompose, puis défile pour
     ramener ce bloc au même endroit ; disparu de la nouvelle mise en page, c'est celui qui le portait. L'ancrage du navigateur,
     qui vise parfois la mauvaise ligne, est suspendu le temps du calcul. Tout en haut, il n'y a rien à retenir : on y reste. */
  let spot = null, rest = 0, moving = false;
  function hold(zone) {
    clearTimeout(rest);
    rest = setTimeout(() => {
      if (moving || $$('[aria-modal="true"]').some(seen)) return;
      spot = null;
      if (zone.scrollTop < 3) return;
      const z = zone.getBoundingClientRect();
      // la colonne de gauche d'abord : c'est elle qui vient en tête quand les colonnes s'empilent
      [.3, .7].some((x) => {
        [.5, .46, .54].forEach((f) => {
          const y = z.top + f * z.height, line = [];
          let e = document.elementFromPoint(z.left + x * z.width, y);
          for (; e && zone.contains(e) && !e.matches('.screen,#home'); e = e.parentElement) {
            const r = e.getBoundingClientRect();
            if (r.height) line.push([e, (y - r.top) / r.height]);
          }
          const h = line.length ? line[0][0].getBoundingClientRect().height : Infinity;
          if (h < (spot ? spot.h : Infinity)) spot = { zone: zone, w: zone.clientWidth, y: f, h: h, line: line };
        });
        return spot && spot.h < z.height / 4;
      });
    }, 150);
  }
  function regain() {
    const s = spot;
    if (moving || !s || !seen(s.zone) || s.zone.clientWidth === s.w) return;
    moving = true;
    s.zone.style.overflowAnchor = 'none';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const hit = s.line.find((l) => l[0].isConnected && seen(l[0]));
      if (hit) {
        const z = s.zone.getBoundingClientRect(), r = hit[0].getBoundingClientRect();
        s.zone.scrollTop += (r.top + hit[1] * r.height - z.top - s.y * z.height) * s.zone.clientHeight / (z.height || 1);
      }
      s.zone.style.overflowAnchor = '';
      moving = false;
    }));
  }

  /* ---------- fiche de l'écran : les notes, quand elles n'ont pas leur place à côté de lui ----------
     Elle se tient en bas, contre le dock, ou contre la barre du bas de l'écran quand il en a une ; jamais au milieu de ce qu'elle
     commente. Elle prend la hauteur de son texte, six dixièmes de la zone au plus : il se lit d'un regard, et ne défile que sur un
     très petit téléphone. L'action principale de l'écran reste visible : si la fiche la couvre, c'est la page qui monte, juste assez
     (give), comme au-dessus d'un clavier ; elle redescend quand la fiche se ferme (takeBack). */
  const GAP = 8;
  const seen = (n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
  const long = (n) => n.scrollHeight - n.clientHeight > 2;
  /* barre du bas : celle d'un téléphone, ou ce qu'un écran de l'Atelier garde collé au bas de la zone (les états d'atelier-2, l'étape
     en cours d'atelier-4, le pied d'atelier-8, un bouton plein même avant qu'il réponde). Un panneau collé à côté de la page, moins
     large que la moitié de la zone, n'en est pas une */
  const BARS = '.m-cta,.tabbar,.at-flow,.at-now,.at-pc-lect,.btn--primary';
  const isBar = (n, z) => seen(n) && (n.matches('.m-cta,.tabbar') || (getComputedStyle(n).position === 'sticky' && n.offsetWidth > z.width / 2 && Math.abs(n.getBoundingClientRect().bottom - z.bottom) < 90));
  const box = (n, first) => { const r = n.getBoundingClientRect(); return { n: n, left: r.left, right: r.right, top: (first || n).getBoundingClientRect().top, bottom: r.bottom }; };
  /* ce que l'on doit continuer de voir quand un élément se pose sur l'écran. bars : ces barres ; full : les boutons pleins (et « Voir
     ce que reçoit la cliente », qui prend leur place une fois la photo envoyée), ou tous ceux du panneau ouvert, à condition que l'on
     en voie au moins la part « share » */
  function actions(z, share, panel) {
    const s = panel || $('.screen.is-active');
    if (!s) return { bars: [], full: [] };
    return {
      bars: $$(BARS, s).filter((n) => isBar(n, z)).map((n) => box(n, n.matches('.m-cta') && $$('*', n).find(seen))),
      full: $$(panel ? '.btn' : ':is(.btn--primary,.at-see):not(:disabled):not([aria-disabled="true"])', s).filter(seen).map((n) => box(n))
        .filter((r) => Math.min(r.bottom, z.bottom) - Math.max(r.top, z.top) > (r.bottom - r.top) * share),
    };
  }
  /* le bloc collé qui tient un élément (barre du bas, panneau à côté de la page) : lui ne suit pas la page qui défile */
  const holder = (n) => { while (n && !n.matches('.screen')) { if (/sticky|fixed/.test(getComputedStyle(n).position)) return n; n = n.parentElement; } return null; };
  /* défilement de la page, en douceur ou d'un coup. Il est fait ici : celui du navigateur ne s'interrompt pas partout proprement quand on
     rouvre la fiche avant qu'il soit au bout. Le doigt et la molette reprennent la main aussitôt */
  let ride = 0;
  function slide(to, soft) {
    const from = viewport.scrollTop, t0 = performance.now();
    cancelAnimationFrame(ride);
    ride = 0;
    if (!soft) { viewport.scrollTop = to; return; }
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 320);
      viewport.scrollTop = from + (to - from) * (1 - Math.pow(1 - p, 3));
      ride = p < 1 ? requestAnimationFrame(step) : 0;
    };
    ride = requestAnimationFrame(step);
  }
  ['touchmove', 'wheel'].forEach((type) => viewport.addEventListener(type, () => { cancelAnimationFrame(ride); ride = 0; }, { passive: true }));
  /* la page cède px à la fiche pour que n reste au-dessus d'elle. Elle défile ; le bloc collé, que cela ne bouge pas, est relevé de ce
     qui manque, ou l'écran entier s'il est déjà au bout de sa course. Une barre collée au bas monte seule : le haut de la page ne bouge pas */
  let given = null; // d'où part la page (y0), où elle s'arrête (y1), le bloc relevé (lift) ; back : elle est en train de revenir
  function give(n, px, soft) {
    const held = holder(n), y0 = viewport.scrollTop, top = n.getBoundingClientRect().top;
    if (!held || getComputedStyle(held).bottom === 'auto') viewport.scrollTop = y0 + px;
    const y1 = viewport.scrollTop, rest = px - (top - n.getBoundingClientRect().top), el = held || n.closest('.screen');
    given = { y0: y0, y1: y1, lift: null };
    if (rest > 1 && el.animate) {
      const k = el.getBoundingClientRect().height / el.offsetHeight || 1;
      given.lift = el.animate([{ translate: '0 0' }, { translate: '0 ' + (-rest / k).toFixed(1) + 'px' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
      if (!soft) given.lift.finish();
    }
    if (soft && y1 !== y0) { viewport.scrollTop = y0; slide(y1, true); }
  }
  function takeBack(soft) {
    const g = given, y = viewport.scrollTop;
    given = null;
    if (!g) return;
    if (g.lift) { if (soft) { g.lift.onfinish = () => g.lift.cancel(); g.lift.reverse(); } else g.lift.cancel(); }
    // revenue, ou menée ailleurs par le doigt entre-temps : la page reste où elle est
    if (g.back ? !ride : y < Math.min(g.y0, g.y1) - 3 || y > Math.max(g.y0, g.y1) + 3) return;
    slide(g.y0, soft);
    if (soft) given = { y0: g.y0, lift: g.lift, back: true }; // rouverte en chemin, la fiche se place comme si la page était arrivée
  }
  function seatSheet(soft) {
    if (sheet.hidden) return;
    takeBack(); // rotation, polices arrivées : la place se recalcule depuis l'écran tel qu'il était
    const z = viewport.getBoundingClientRect(), scr = $('.screen.is-active'), act = actions(z, 0.6);
    const hi = z.top + GAP, lo = Math.min(z.bottom - 6, $('.dock').getBoundingClientRect().top - GAP);
    /* ce qui forme la barre du bas, de proche en proche : au ras du dock, 140 px au plus (plus haute, elle passe au-dessus de la fiche).
       Le premier bouton plein en est, même dans le fil de la page, quand elle est au bout de sa course */
    const end = viewport.scrollTop + viewport.clientHeight > viewport.scrollHeight - 2;
    let edge = z.bottom;
    act.bars.concat(act.full.map((a) => { const h = holder(a.n); return h && box(h); }), end ? act.full[0] : []).filter(Boolean).sort((a, b) => b.bottom - a.bottom).forEach((a) => {
      if (a.top < edge && (a.n.matches('.m-cta,.tabbar') || (edge - a.bottom < 24 && z.bottom - a.top < 140))) edge = a.top;
    });
    const foot = Math.min(lo, edge < z.bottom ? edge - GAP : lo);
    sheet.style.maxHeight = Math.floor(Math.min(foot - hi, (lo - hi) * 0.62)) + 'px';
    sheet.style.bottom = Math.round(player.getBoundingClientRect().bottom - foot) + 'px';
    cut($('#sheet-body'));
    if (!player.classList.contains('is-compact') || $$('[aria-modal="true"]', scr).some(seen)) return; // téléphone, panneau ouvert : la page ne bouge pas
    const top = foot - sheet.offsetHeight - GAP, over = (a) => a && a.top < foot && a.bottom > top;
    const h1 = $$('h1', scr).filter(seen).map((n) => box(n))[0], main = act.full[0];
    if (over(main)) give(main.n, main.bottom - top, soft);
    else if (over(h1) && h1.bottom - top < h1.top - z.top) give(h1.n, h1.bottom - top, soft); // le titre n'est pas coupé non plus, s'il suffit de monter un peu
  }
  let leaving = null; // la fiche tirée vers le bas finit sa course
  function closeSheet(soft) {
    if (soft) hush(); // refermée par un appui : le second d'un double appui ne touche pas ce qu'elle découvre
    if (leaving) { leaving.onfinish = null; leaving.cancel(); leaving = null; }
    takeBack(soft && !reduced());
    uncover(dismissSheet);
    sheet.hidden = true;
    sheet.style.transform = '';
    $('#dock-label').setAttribute('aria-expanded', 'false');
    seatToast();
  }
  function openSheet() {
    cover(dismissSheet);
    sheet.hidden = false;
    $('#dock-label').setAttribute('aria-expanded', 'true');
    $('#sheet-body').scrollTop = 0;
    seatSheet(!reduced());
    seatToast();
  }
  /* fermée depuis elle-même (poignée, Échap) : le focus revient au libellé qui l'a ouverte, s'il était dedans */
  function dismissSheet() {
    const back = sheet.contains(document.activeElement);
    closeSheet(true);
    if (back) $('#dock-label').focus({ preventScroll: true });
  }

  /* la poignée se tire vers le bas pour fermer. Elle prend tout le haut de la fiche ; quand le texte ne défile pas, on peut aussi
     tirer la fiche par lui, au doigt. La fiche suit le doigt : lâchée au quart de sa hauteur, ou d'un geste vif, elle part ; sinon elle revient */
  let pull = null, pulled = false;
  sheet.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.sheet-grip');
    pulled = false;
    if (e.button || (!grip && (e.pointerType === 'mouse' || e.target.closest('button') || (e.target.closest('#sheet-body') && long($('#sheet-body')))))) return;
    pull = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, d: 0, v: 0 };
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!pull || e.pointerId !== pull.id) return;
    const d = e.clientY - pull.y0;
    if (!pulled) {
      if (Math.abs(d) < 6) return;
      pulled = true;
      try { sheet.setPointerCapture(e.pointerId); } catch (err) { /* doigt déjà levé */ }
    }
    if (e.timeStamp > pull.t) pull.v = (e.clientY - pull.y) / (e.timeStamp - pull.t);
    pull.y = e.clientY;
    pull.t = e.timeStamp;
    pull.d = Math.max(0, d); // vers le haut, elle ne bouge pas
    sheet.style.transform = 'translateY(' + pull.d + 'px)';
  });
  function release(e) {
    if (!pull || e.pointerId !== pull.id) return;
    const p = pull, was = pulled, from = 'translateY(' + p.d + 'px)', still = reduced() || !sheet.animate;
    const quick = p.v > 0.3 && e.timeStamp - p.t < 120; // un doigt qui s'arrête avant de se lever n'a plus d'élan
    pull = null;
    setTimeout(() => { pulled = false; }, 60); // le clic qui suit un glissé à la souris n'est pas un appui sur la poignée
    if (!was) return;
    sheet.style.transform = '';
    if (e.type === 'pointerup' && (p.d > Math.min(90, sheet.offsetHeight / 4) || (quick && p.d > 20))) {
      if (still) { dismissSheet(); return; }
      leaving = sheet.animate([{ transform: from, opacity: 1 }, { transform: 'translateY(' + (p.d + 70) + 'px)', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
      leaving.onfinish = dismissSheet;
    } else if (!still) {
      sheet.animate([{ transform: from }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }
  sheet.addEventListener('pointerup', release);
  sheet.addEventListener('pointercancel', release);
  $('#sheet-grip').addEventListener('click', () => { if (!pulled) dismissSheet(); });

  /* ---------- message éphémère ----------
     Une capsule de verre fumé en bas de ce que l'on voit de l'écran, page défilée ou non : ni le titre ni la navigation ne sont couverts.
     Sa place est arrêtée avant qu'elle ne paraisse, et elle n'en bouge plus : la page défile dessous. Elle se pose sur ce qui tient au
     bas de l'écran : la barre d'un téléphone, une feuille ouverte, la fiche des notes. Pour laisser voir un bouton plein, elle monte
     d'une hauteur de bouton, pas plus : au-delà, elle tomberait sur le résultat qu'elle annonce.
     Elle ne reçoit aucun appui : ce qui est dessous répond toujours (base.css, .toast) */
  /* une feuille qui se referme se voit encore le temps de glisser : sa transition de visibilité le dit */
  const leaves = (n) => !!n.getAnimations && n.getAnimations().some((a) => a.transitionProperty === 'visibility');
  function seatToast() {
    const t = $('.device.is-on .toast');
    if (!t) return;
    const z = viewport.getBoundingClientRect(), host = t.parentNode, a = host.getBoundingClientRect(), k = a.height / host.offsetHeight || 1;
    const r = t.getBoundingClientRect(), h = t.offsetHeight * k, hi = Math.max(z.top, a.top), lo = Math.min(z.bottom, a.bottom);
    const panel = $$('.screen.is-active [aria-modal="true"]').find((n) => seen(n) && !leaves(n)), act = actions(z, 0.5, panel), pinned = act.bars;
    if (panel) { // feuille ouverte au bas du téléphone : le message reste au-dessus d'elle, sur le voile
      const p = box(panel);
      if (p.top > hi + (lo - hi) * 0.2 && p.bottom > lo - 24) pinned.push(p);
    }
    if (!sheet.hidden) pinned.push(Object.assign(box(sheet), { top: player.getBoundingClientRect().top + sheet.offsetTop })); // sa place d'arrivée : elle monte peut-être encore
    const low = lo - 12 * k, air = Math.max(10 * k, GAP + 1);
    const hit = (o, foot) => o.top < foot + GAP && o.bottom > foot - h - GAP && o.left < r.right && o.right > r.left;
    // une seule passe, du plus bas au plus haut : chaque obstacle le fait monter, aucun redescendre (un aller et retour figeait la page)
    let foot = pinned.sort((p, q) => q.bottom - p.bottom).reduce((y, o) => (hit(o, y) ? o.top - air : y), low);
    if (foot - h < hi + GAP) foot = low; // aucune place au-dessus : il passe devant
    const up = act.full.filter((o) => hit(o, foot)).reduce((y, o) => Math.min(y, o.top - air), foot);
    if (foot - up <= (panel ? 150 : 80) * k && !act.full.some((o) => hit(o, up))) foot = up;
    // fixé dans la fenêtre là où la page défile dessous, posé sur la planche ailleurs ; toujours dans les unités de l'appareil
    t.style.bottom = (((getComputedStyle(t).position === 'fixed' ? document.documentElement.clientHeight : a.bottom) - foot) / k).toFixed(1) + 'px';
  }
  function toast(html, ms) {
    const host = $('.device.is-on .artboard');
    if (!host) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.born = performance.now();
    t.setAttribute('role', 'status');
    t.innerHTML = html;
    ms = Math.max(ms || 2600, 900 + 45 * t.textContent.length); // le temps de le lire : une vingtaine de signes à la seconde
    // l'icône, puis une phrase d'un seul tenant : une date insécable au milieu du texte y ferait sinon sa propre colonne
    const words = Array.from(t.childNodes).filter((n) => n.nodeName !== 'svg');
    let say = words[0];
    if (words.length !== 1 || say.nodeType !== 1) { say = document.createElement('span'); say.append(...words); t.append(say); }
    $$('.toast').forEach((o) => o.remove()); // un seul message à la fois : le nouveau remplace le précédent
    host.appendChild(t);
    // un long message se partage entre ses lignes (base.css) et la capsule se resserre sur la plus longue ; une fois resserrée, le
    // partage peut encore s'améliorer : deux passes
    const run = document.createRange(), k = say.getBoundingClientRect().width / say.offsetWidth || 1;
    run.selectNodeContents(say);
    for (let i = 0; i < 2; i++) {
      const lines = Array.from(run.getClientRects());
      if (lines.length) say.style.width = Math.ceil((Math.max(...lines.map((o) => o.right)) - Math.min(...lines.map((o) => o.left))) / k) + 1 + 'px';
    }
    seatToast();
    // il paraît (.on) une fois sa place arrêtée : le bouton ou le panneau d'où il part vient souvent de changer
    setTimeout(() => { seatToast(); void t.offsetWidth; t.classList.add('on'); }, 60);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 350);
  }

  /* le chiffre tapé, ou rien. Clavier français : sans Maj, la rangée du haut donne & é " ' ( ; on lit alors la touche (code), pas le signe */
  const digit = (e) => (/^[0-9]$/.test(e.key) ? e.key : (!e.shiftKey && (/^Digit([0-9])$/.exec(e.code || '') || [])[1]) || '');

  /* ---------- événements ---------- */
  /* un appui dans l'appareil efface le message du geste précédent ; celui que cet appui pose lui-même arrive après, et le second
     appui d'un double appui ne l'emporte pas */
  document.addEventListener('click', (e) => {
    if (e.isTrusted && e.target.closest && e.target.closest('.device')) $$('.toast').filter((o) => e.timeStamp - o.born > 500).forEach((o) => { o.classList.add('out'); setTimeout(() => o.remove(), 300); });
  }, true);
  let label = null; // le dernier appui sur le libellé du dock
  document.addEventListener('click', (e) => {
    if (e.target.closest('#dock-label')) {
      if (twice(e, label)) return;
      label = tap(e);
      if (sheet.hidden) openSheet(); else closeSheet(true);
      return;
    }
    if (!sheet.hidden && e.target.closest('.dock') && !e.target.closest('.js-fs')) closeSheet(!e.target.closest('[data-go]')); // le dock navigue, et referme la fiche
    const t = e.target.closest('[data-go]');
    if (!t || t.hasAttribute('disabled')) return;
    e.preventDefault();
    go(t.dataset.go);
  });
  document.addEventListener('click', () => { setTimeout(() => { cutAll(); typo($('.screen.is-active')); }, 80); setTimeout(cutAll, 600); });

  /* dernier geste (viaPointer est déclaré avec refocus) */
  document.addEventListener('pointerdown', () => { viaPointer = true; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') viaPointer = false; }, true);
  /* fiche ouverte : un appui hors d'elle la referme, et rien d'autre. L'écran qu'elle commente ne reçoit ni le clic ni le contact
     du doigt (les curseurs et la signature répondent dès qu'il se pose) ; un glissé, lui, fait toujours défiler cet écran.
     Le dock reste actif : on passe à l'écran suivant sans refermer d'abord */
  const beside = (e) => !sheet.hidden && !!e.target.closest && !e.target.closest('#sheet,.dock');
  let away = null; // contact posé à côté de la fiche : où. Un glissé de côté (curseur, comparateur) n'atteint pas l'écran : il referme la fiche
  const PASS = { capture: true, passive: true };
  document.addEventListener('touchstart', (e) => { away = beside(e) ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, PASS);
  document.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = away ? Math.abs(t.clientX - away[0]) : 0;
    if (dx > 12 && dx > Math.abs(t.clientY - away[1])) setTimeout(() => { if (!sheet.hidden) closeSheet(true); }, 60); // après le clic éventuel, arrêté lui aussi
    away = null;
  }, PASS);
  ['pointerdown', 'mousedown', 'touchstart'].forEach((type) => {
    document.addEventListener(type, (e) => { if (beside(e)) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  });
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || !beside(e)) return; // un clic lancé par le script d'un écran n'est pas un appui à côté
    e.preventDefault();
    e.stopImmediatePropagation();
    closeSheet(true);
  }, true);
  /* fiche ouverte : elle passe au-dessus de l'appareil et garde Tab et Maj+Tab, qui bouclent sur la fiche puis le dock,
     d'où que parte le focus. Il ne passe ni sous la fiche ni derrière le voile d'un écran, et les pièges des panneaux
     (tiroirs, fenêtres) ne le tirent pas dessous. Le texte de la fiche en fait partie quand il défile, pour se lire au clavier */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || sheet.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const sel = 'button:not([disabled]),a[href],[tabindex="0"]';
    const ring = $$(sel + (long($('#sheet-body')) ? ',#sheet-body' : ''), sheet).concat($$(sel, $('.dock'))).filter(seen);
    if (!ring.length) return;
    e.preventDefault();
    e.stopPropagation();
    const n = ring.length, d = e.shiftKey ? n - 1 : 1, i = ring.indexOf(document.activeElement);
    for (let k = 0, j = i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + d) % n; k < n; k++, j = (j + d) % n) {
      ring[j].focus();
      if (document.activeElement === ring[j]) break; // texte de la fiche non focalisable (navigateur sans défilement au clavier) : élément suivant
    }
  }, true);

  /* la page défile sous le lecteur : flèches haut et bas, Espace et Maj+Espace la font avancer d'où que parte le focus, sauf d'un
     contrôle qui s'en sert, d'une fenêtre ouverte ou d'une liste qui défile d'elle-même. Les pages et les côtés changent d'écran */
  function glide(e) {
    const space = e.key === ' ', el = e.target;
    if (e.defaultPrevented || !(space || e.key === 'ArrowDown' || e.key === 'ArrowUp') || !el || !el.closest || !reach()) return false;
    if (space && el.closest('button,a,summary,[role="button"],[role="radio"],[role="tab"],[role="switch"],[role="checkbox"]')) return false;
    if ($$('.screen.is-active [aria-modal="true"]').some(seen)) return false;
    for (let n = el; n && n !== viewport; n = n.parentElement) if (long(n) && /auto|scroll/.test(getComputedStyle(n).overflowY)) return false;
    e.preventDefault();
    const up = e.key === 'ArrowUp' || (space && e.shiftKey);
    viewport.scrollBy({ top: (space ? viewport.clientHeight - 80 : 56) * (up ? -1 : 1), behavior: e.repeat || reduced() ? 'auto' : 'smooth' });
    return true;
  }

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
    if (glide(e)) return;
    // fenêtre ouverte : Début ne quitte pas la démonstration
    if (e.key === 'Home' && el && el.closest && el.closest('[aria-modal="true"]')) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': e.preventDefault(); go('next'); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); go('prev'); break;
      case 'Escape':
        if (!sheet.hidden) { dismissSheet(); break; } // la fiche ouverte se ferme d'abord
        go('home'); break;
      case 'Home': go('home'); break;
      default:
        // 1, 2, 3, 4 : premier écran de chaque produit, dans l'ordre des onglets
        if (ORDER[digit(e) - 1]) go(ORDER[digit(e) - 1] + '-1');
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
      if (e.gamma == null || e.beta == null || reduced()) return;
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
    const h = wanted();
    fit();
    typo($('#home'));
    if (/^(devis|cockpit|atelier|client)-\d+$/.test(h)) go(h); else show('home');
    const sync = () => {
      const next = wanted();
      if (!next || next === here()) return;
      if (next === 'accueil') show('home'); else go(next);
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    const settle = () => { fit(); cutAll(); };
    window.addEventListener('resize', () => { settle(); regain(); });
    window.addEventListener('orientationchange', () => setTimeout(fit, 200));
    // les polices arrivent parfois après l'écran : le texte change de hauteur, l'échelle et le fondu du bas se recalculent
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(settle);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', settle);
    }
    // mode lecture : si la zone d'affichage change de boîte sans que la fenêtre change de taille, ses mesures suivent
    if (window.ResizeObserver) {
      new ResizeObserver(() => { if (player.classList.contains('is-read')) measure(); }).observe(viewport);
      // appareil tourné, barre du navigateur repliée : le fondu du bas se recalcule quand le téléphone a pris sa nouvelle taille
      const bodies = new ResizeObserver((l) => l.forEach((e) => cut(e.target)));
      $$('.screen .m-body').forEach((n) => bodies.observe(n));
    }
  }

  window.MO = {
    go: go, onEnter: onEnter, onLeave: onLeave, later: later, every: every,
    count: count, fmt: fmt, toast: toast, hush: hush, tap: tap, twice: twice, digit: digit, cover: cover, uncover: uncover, $: $, $$: $$, boot: boot, state: {},
    get current() { return { view: cur.view, product: cur.product, step: cur.step }; },
  };
})();
