/* Modena OS · Espace Client (produit 04) : interactions locales des 7 écrans.
   Les gestes d'un écran se rejouent à chaque entrée : questions à Sarah, paiement, signature, avis.
   Le dossier de Camille Laurent suit le parcours de référence (dépôt jeudi 17 déc. à 9 h 00, teinte vue à l'atelier
   lundi 21 avant la mise en peinture, restitution mardi 22 à partir de 17 h 30).
   Ce qui passe d'un écran à l'autre est dans MO.state.client et y reste tant qu'on ne repart pas de l'accueil :
   - rdv : l'heure de venue confirmée sur l'écran 3, que reprennent l'accueil, ses notifications, Sarah, le Suivi et l'écran 4 ;
   - supplement : l'accord donné sur l'écran 4, que l'accueil et l'écran 4 reprennent (carte, notifications, documents,
     réponse de Sarah). L'écran 5, le lendemain, tient l'accord pour donné et le dit (« accepté lundi 21 ») ;
   - assureur : le dossier pour l'assureur, préparé depuis les documents ; l'option du Devis Express (MO.state.devis) vaut autant ;
   - retour : le créneau de restitution choisi sur l'écran 5, que les écrans 6 et 7 reprennent (jour, heure des clés) ;
   - reglement : le moyen confirmé sur l'écran 5 (mobile, carte, x3, place). L'écran 6 dit ce qui est réglé ou ce qui reste à
     régler là où l'on signe, la ligne « Facture » du dossier suit. L'écran 5 rejoue le paiement, donc l'oublie en s'ouvrant ;
   - pv : le procès-verbal signé sur l'écran 6, pour sa ligne du dossier ; oublié de même quand l'écran 6 se rouvre. */
(function () {
  'use strict';
  var MO = window.MO;
  if (!MO) return;

  var P = 'client';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var scr = function (n) { return $('.screen[data-product="client"][data-step="' + n + '"]'); };
  if (!scr(1)) return;

  var on = function (el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); };
  var icon = function (id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  var reduced = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var NB = ' ', NNB = ' ';
  /* L'appareil est mis à l'échelle (transform: scale) : rapport px écran / px maquette. */
  var scaleOf = function (el) { var r = el.getBoundingClientRect(); return el.offsetWidth ? (r.width / el.offsetWidth) || 1 : 1; };
  var scrollTo = function (el, top) {
    try { el.scrollTo({ top: top, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { el.scrollTop = top; }
  };
  /* Après un geste au doigt ou à la souris, le curseur rend le focus : les flèches, Échap et les touches 1 à 4 reviennent au lecteur. */
  var unfocus = function (el) { if (document.activeElement === el) el.blur(); };

  /* Un seul bouton actif dans un groupe (segments, radios). */
  function pick(group, btn) {
    $$('button', group).forEach(function (b) {
      var is = b === btn;
      b.classList.toggle('on', is);
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(is));
      if (b.hasAttribute('aria-checked')) b.setAttribute('aria-checked', String(is));
    });
    roving(group);
  }
  /* Groupe radio : un seul arrêt de tabulation, sur le choix coché (sinon le premier) ; les flèches font le reste (core.js). */
  function roving(group) {
    if (!group || group.getAttribute('role') !== 'radiogroup') return;
    var rs = $$('[role="radio"]', group), on1 = null;
    rs.forEach(function (r) { if (!on1 && r.getAttribute('aria-checked') === 'true') on1 = r; });
    rs.forEach(function (r) { r.tabIndex = r === (on1 || rs[0]) ? 0 : -1; });
  }

  /* ce qui passe d'un écran à l'autre (voir l'en-tête) */
  var book = MO.state.client = MO.state.client || {};
  /* Repartir de l'accueil remet le dossier à zéro, comme dans le Devis Express : ni venue confirmée, ni accord, ni créneau
     choisi à l'entrée suivante sur l'écran 1, que l'on y vienne tout droit ou au bout du Devis Express (« Ouvrir mon Espace
     Client ») : une deuxième démonstration s'ouvre sur un dossier neuf. D'un écran à l'autre, ou d'un produit à l'autre sans
     passer par l'accueil, rien ne bouge ; ni quand « retour » ramène de l'accueil sur un écran du milieu. */
  var app = $('#app'), sight = null, afresh = true;   // afresh : on a quitté l'accueil depuis la dernière entrée ici
  function leftHome(l) { l.forEach(function (m) { if (m.oldValue === 'home') afresh = true; }); }
  if (app && window.MutationObserver) {
    sight = new MutationObserver(leftHome);
    sight.observe(app, { attributes: true, attributeFilter: ['data-view'], attributeOldValue: true });
  }
  MO.onEnter(P, '*', function (el, step) {
    if (sight) leftHome(sight.takeRecords());   // l'observateur n'est servi qu'après ce crochet
    if (afresh && step === 1) {
      Object.keys(book).forEach(function (k) { delete book[k]; });
      paintSlot();
    }
    afresh = false;
  });

  /* geste « retour » du téléphone : il referme la feuille, la photo ou le voile ouvert (MO.cover) au lieu de changer d'écran */
  function byBack() { dismiss(scr(MO.current.step)); }

  /* ---------- Feuilles (tiroirs bas), messages éphémères déclaratifs ----------
     Une feuille ouverte est modale : le focus y entre sur « Fermer », Tab y reste, et une fermeture voulue
     (Échap, « Fermer », voile, poignée tirée, geste retour) le rend à son ouvreur. Quitter l'écran ferme tout sans viser l'ouvreur. */
  var sheetFrom = null;
  function closeSheets(host) {
    $$('.ec-sheet.on, .ec-scrim.on, .ec-lb.on', host || document).forEach(function (n) { n.classList.remove('on'); });
  }
  /* fermeture voulue de ce qui est ouvert sur l'écran : feuille, photo ou voile « Paiement reçu ». La photo refermée rend le
     focus à sa vignette, le voile au bouton du bas, sans rien faire défiler, si le focus était dessus */
  function dismiss(host) {
    var a = document.activeElement, veil = $('.ec-lb.on, .ec-paid.on', host);
    var from = veil && (!a || a === document.body || veil.contains(a)) && (veil === paid ? payBtn : lbFrom);
    paid.classList.remove('on');
    dismissSheets(host);
    if (from) from.focus({ preventScroll: true });
    lbFrom = null;
  }
  function dismissSheets(host) {
    /* le focus revient à l'ouvreur s'il était dans l'écran de la feuille (feuille, voile, écran lui-même
       quand le lecteur l'a rendu focalisable) ou nulle part ; resté dans le lecteur (dock, fiche de notes),
       hors de l'écran, il y reste */
    var sh = $('.ec-sheet.on', host), a = document.activeElement, scrn = sh && sh.closest('.screen');
    var from = sh && (!a || a === document.body || (!!scrn && scrn.contains(a))) && sheetFrom;
    closeSheets(host);
    sheetFrom = null;
    MO.uncover(byBack);
    if (from && from.isConnected && from.getClientRects().length) from.focus({ preventScroll: true });
  }
  function openSheet(id) {
    var sh = document.getElementById(id);
    if (!sh) return;
    var host = sh.closest('.screen'), from = document.activeElement;
    closeSheets(host);
    sh.classList.add('on');
    var sc = $('.ec-scrim', host);
    if (sc) sc.classList.add('on');
    MO.cover(byBack);
    MO.hush();   /* le second appui d'un double appui ne la referme pas et n'y choisit rien ; « Fermer » répond toujours */
    /* ouverte depuis un autre écran (Dossier, au Suivi) : son ouvreur est le bouton de cet écran qui l'ouvre */
    sheetFrom = from && from !== host && host.contains(from) ? from : $('[data-ec-open="' + id + '"]', host);
    /* la feuille monte encore : le focus la suit sans faire défiler l'écran */
    $('[data-ec-close]', sh).focus({ preventScroll: true });
  }
  /* Tab et Maj+Tab bouclent sur les éléments visibles de la feuille ; un focus resté dehors y entre */
  function loopTab(e, sh) {
    var f = $$('button, [tabindex="0"]', sh).filter(function (n) { return !n.disabled && n.getClientRects().length; });
    if (!f.length) return;
    var a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (sh.contains(a) && a !== (e.shiftKey ? first : last)) return;
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
  /* La flèche « Retour » d'un écran ramène à celui que l'on vient de quitter, comme le geste du téléphone : trail retient les écrans
     traversés par les boutons de l'appareil (carte, onglet, ligne du dossier, « Continuer »). Par le dock, les touches ou un autre
     produit, on suit l'ordre de la démonstration : la piste s'efface, et la flèche rend l'écran précédent */
  var trail = [], via = 0;
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('.screen[data-product="client"] [data-go]') : null, here = MO.current.step;
    if (!t || t.hasAttribute('disabled') || t.getAttribute('aria-disabled') === 'true') return;
    var g = t.getAttribute('data-go'), to = g === 'next' ? here + 1 : /^client-\d$/.test(g) ? +g.slice(-1) : 0;
    if (to) { trail.push(here); via = to; return; }
    if (g !== 'prev' || !trail.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    via = trail.pop();
    MO.go('client-' + via);
  }, true);
  [1, 2, 3, 4, 5, 6, 7].forEach(function (n) {
    MO.onEnter(P, n, function () {
      if (n !== via) { if (trail[trail.length - 1] === n) trail.pop(); else trail = []; }
      via = 0;
    });
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-ec-open],[data-ec-close],[data-ec-toast]') : null;
    if (!t || !t.closest('.screen[data-product="client"]')) return;
    if (t.hasAttribute('data-ec-open')) openSheet(t.getAttribute('data-ec-open'));
    else if (t.hasAttribute('data-ec-close')) dismissSheets(t.closest('.screen'));
    if (t.hasAttribute('data-ec-toast')) MO.toast(icon('i-check') + t.getAttribute('data-ec-toast'));
  });
  /* La poignée et l'en-tête d'une feuille se tirent : la feuille suit le doigt vers le bas, le voile s'éclaircit, et elle se
     ferme si on la lâche assez bas (PULL px de la maquette) ou d'un coup sec ; sinon elle remonte. */
  var PULL = 72, pull = null;   // geste en cours { sh, sc, id, y0, k, d, pts : [instant, hauteur] des 120 dernières ms }
  function pullMove(y) {
    var sh = pull.sh;
    pull.d = Math.max(0, (y - pull.y0) / pull.k);
    sh.style.transition = 'none';
    sh.style.transform = 'translateY(' + pull.d.toFixed(1) + 'px)';
    if (pull.sc) { pull.sc.style.transition = 'none'; pull.sc.style.opacity = Math.max(0, 1 - pull.d / sh.offsetHeight).toFixed(3); }
  }
  function pullEnd(e, drop) {
    if (!pull || e.pointerId !== pull.id) return;
    var p = pull, f = p.pts.filter(function (q) { return e.timeStamp - q[0] <= 120; })[0];
    var fast = p.d > 16 && f && e.timeStamp > f[0] && (e.clientY - f[1]) / (e.timeStamp - f[0]) > 0.4;
    pull = null;
    [p.sh, p.sc].forEach(function (n) { if (n) n.style.transition = n.style.transform = n.style.opacity = ''; });
    if (drop && (p.d > PULL || fast)) dismiss(p.sh.closest('.screen'));
  }
  $$('.ec-sheet').forEach(function (sh) {
    on(sh, 'pointerdown', function (e) {
      if (pull || (e.pointerType === 'mouse' && e.button !== 0) || !e.target.closest('.ec-sheet-grip, .ec-sheet-head') || e.target.closest('button')) return;
      pull = { sh: sh, sc: $('.ec-scrim', sh.closest('.screen')), id: e.pointerId, y0: e.clientY, k: scaleOf(sh), d: 0, pts: [[e.timeStamp, e.clientY]] };
      try { sh.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
    });
    on(sh, 'pointermove', function (e) {
      if (!pull || e.pointerId !== pull.id) return;
      pull.pts = pull.pts.filter(function (q) { return e.timeStamp - q[0] <= 120; }).concat([[e.timeStamp, e.clientY]]);
      pullMove(e.clientY);
    });
    on(sh, 'pointerup', function (e) { pullEnd(e, true); });
    on(sh, 'pointercancel', function (e) { pullEnd(e, false); });
  });

  /* dernier geste, suivi comme dans le lecteur (core.js) : après un appui au doigt ou à la souris,
     les flèches restent au présentateur ; Tab rend la main au clavier */
  var viaPointer = false;
  document.addEventListener('pointerdown', function () { viaPointer = true; }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') viaPointer = false;
    var cur = MO.current;
    if (cur.product !== P) return;
    var el = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && el && el.matches && el.matches('[data-ec-toast]:not(button)')) {
      e.preventDefault();
      el.click();
      return;
    }
    /* note atteinte au clavier : la flèche s'arrête à la première et à la dernière étoile au lieu de reboucler
       (de 5 à 1, elle baisserait la note) */
    var star = !viaPointer && /^Arrow/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && el && el.closest && el.closest('#ec-stars [role="radio"]');
    if (star) {
      var rs = $$('[role="radio"]', stars), i = rs.indexOf(star), fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
      if (fwd ? i === rs.length - 1 : i === 0) { e.preventDefault(); e.stopPropagation(); return; }
    }
    var host = scr(cur.step);
    /* la fiche de notes du lecteur (téléphone) passe au-dessus de l'appareil : ouverte, elle garde Tab et Échap.
       Un focus resté dans le lecteur (dock, barre) n'est pas tiré vers une feuille de l'écran. */
    var notes = document.getElementById('sheet'), notesOn = !!(notes && !notes.hidden);
    var a = document.activeElement, inApp = !notesOn && (!a || a === document.body || (!!host && host.contains(a)));
    /* voile plein écran (photo agrandie, paiement reçu) : il n'a qu'un bouton, le Tab y reste */
    var veil = e.key === 'Tab' && inApp && host && $('.ec-lb.on, .ec-paid.on', host);
    if (veil) { e.preventDefault(); $('button', veil).focus(); return; }
    var sh = e.key === 'Tab' && inApp && host && $('.ec-sheet.on', host);
    if (sh) { loopTab(e, sh); return; }
    if (e.key !== 'Escape') return;
    /* fiche de notes ouverte : le lecteur la ferme d'abord (core.js) ; la feuille de l'écran attend l'Échap suivant */
    if (!host || notesOn || !$('.ec-sheet.on, .ec-lb.on, .ec-paid.on', host)) return;
    e.stopPropagation();
    e.preventDefault();
    dismiss(host);
  }, true);
  MO.onLeave(P, '*', function (el) { closeSheets(el); sheetFrom = null; pull = null; MO.uncover(byBack); });

  /* La mise en page bouge sans que personne ait touché l'écran : appareil tourné, fenêtre redimensionnée, polices arrivées. Le
     lecteur retire et repose alors l'échelle du téléphone, et le navigateur rabat ou décale les défilements au passage. Ce qui
     avait sa place (keepers : la liste du Suivi, les fils de messages) y revient aussitôt, et un défilement qui survient dans
     les deux images d'après (stirs > 0) n'est pas un geste. */
  var stirs = 0, keepers = [];
  function stir() {
    stirs++;
    requestAnimationFrame(function () { requestAnimationFrame(function () { stirs--; }); });
    keepers.forEach(function (keep) { keep(); });
  }
  on(window, 'resize', stir);
  on(window, 'orientationchange', function () { setTimeout(stir, 200); });   // core.js s'y reprend après le même délai
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(stir);
    on(document.fonts, 'loadingdone', stir);
  }
  new MutationObserver(stir).observe($('.device[data-product="' + P + '"]'), { attributes: true, attributeFilter: ['style'] });
  var sized = window.ResizeObserver ? new ResizeObserver(stir) : { observe: function () {} };

  /* Un fil de messages se lit par le bas : quand la mise en page bouge, il y reste, et sa dernière réponse se lit en entier, sauf
     si le doigt l'a remonté. Rend la fonction qui pose le fil en bas. */
  function thread(body, live) {
    var low = true;
    function down() { low = true; body.scrollTop = body.scrollHeight; }
    function keep() { if (low && live()) down(); }
    on(body, 'scroll', function () { if (stirs) keep(); else low = body.scrollHeight - body.clientHeight - body.scrollTop < 4; });
    keepers.push(keep);
    sized.observe($('.m', body.closest('.screen')));
    return down;
  }

  /* =========================================================================
     1 · Accueil : questions rapides à Sarah D., responsable du garage
     ========================================================================= */
  var chat = $('#ec-chat'), quick = $('#ec-chat-quick');
  var chatDown = thread(chat, function () { return chat.classList.contains('is-open'); });
  var CHAT0 = chat ? chat.innerHTML : '';
  var ANSWERS = {
    visite: 'Avec plaisir, et c\'est le bon moment : votre plaquette de teinte est prête. Choisissez votre heure dans l\'onglet Teinte. Nous sommes au 17 rue Pierre Curie ; l\'accueil est ouvert de <span class="ec-nb">9 h à 19 h.</span>',
    paiement: 'Rien à payer avant que votre 911 soit prête. Mardi, vous pourrez régler en ligne si vous le souhaitez, ou sur place en venant la chercher. Le montant est celui de votre devis, plus le supplément de 186' + NB + '€ si vous l\'acceptez.',
    report: 'Oui. Mardi, dès que votre 911 est prête, vous choisissez votre créneau dans l\'onglet Restitution : mardi <span class="ec-nb">à partir de 17 h 30,</span> ou mercredi matin.',
    /* « visite », une fois la venue confirmée sur l'écran 3 (HEURE : celle qui a été choisie) */
    venue: 'Avec plaisir' + NB + ': nous vous attendons aujourd\'hui à' + NB + 'HEURE, au 17 rue Pierre' + NB + 'Curie. Vous pouvez encore changer d\'heure dans l\'onglet Teinte.'
  };
  function bubble(cls, html) {
    var p = document.createElement('p');
    p.className = cls;
    p.innerHTML = html;
    chat.appendChild(p);
    chatDown();
    return p;
  }
  on(quick, 'click', function (e) {
    var b = e.target.closest('button[data-q]'), about = b && b.getAttribute('data-q');
    var a = ANSWERS[about === 'visite' && rdvAt() ? 'venue' : about];
    if (!a) return;
    /* au clavier, la question posée s'éteint : le focus passe à la question suivante, sinon à la première qui reste,
       sinon à « Appeler l'atelier ». Il reste dans la feuille au lieu de tomber sur la page. */
    var qs = $$('button[data-q]', quick).filter(function (n) { return !n.disabled; }), k = qs.indexOf(b);
    var nx = qs[k + 1] || qs.filter(function (n) { return n !== b; })[0] || $('.ec-call', quick.parentNode);
    a = a.replace('HEURE', rdvAt());
    if (book.supplement) a = a.replace('si vous l\'acceptez', 'que vous avez accepté');
    /* rien ne bouge sous le doigt : la question posée garde sa place, éteinte, et le fil prend sa hauteur une fois pour toutes */
    b.disabled = true;
    chat.classList.add('is-open');
    if (e.detail === 0 && nx) nx.focus({ preventScroll: true });
    bubble('ec-chat-b ec-chat-me', b.innerHTML);
    var wait = bubble('ec-chat-b', '<span class="ec-typing"><i></i><i></i><i></i></span>');
    MO.later(function () {
      wait.innerHTML = a;
      /* la réponse se lit depuis son début : avec sa question si les deux tiennent, sinon depuis sa première ligne
         (téléphone en paysage : le bas du fil couperait le haut de la réponse) */
      var cr = chat.getBoundingClientRect(), q = wait.previousElementSibling;
      var from = q && wait.getBoundingClientRect().bottom - q.getBoundingClientRect().top <= cr.height - 8 ? q : wait;
      var d = (from.getBoundingClientRect().top - cr.top) / scaleOf(chat);
      chat.scrollTop = Math.min(chat.scrollHeight - chat.clientHeight, chat.scrollTop + d - 4);
    }, 900);
  });
  /* « dans 1 j 7 h » se compte depuis l'heure de la scène (lundi 21, barre d'état), pas depuis la vraie montre :
     sous une heure d'écran qui ne bouge pas, le délai ne bouge pas */
  (function () {
    var c = scr(1).getAttribute('data-clock').split(':'), left = (24 + 17) * 60 + 30 - c[0] * 60 - c[1];   // en minutes, jusqu'à mardi 22 à 17 h 30
    $('.ec-cd-in [data-cd="d"]').textContent = Math.floor(left / 1440);
    $('.ec-cd-in [data-cd="h"]').textContent = Math.floor(left % 1440 / 60);
  })();

  /* le supplément, une fois accepté sur l'écran 4 : la carte, sa notification et sa ligne du dossier le disent. Sinon, le texte de la page */
  var supCard = $('.ec-alert', scr(1)), supNews = $('#ec-sheet-notifs [data-go="client-4"]'), supDoc = $('#ec-sheet-docs [data-go="client-4"] .chip');
  var ASK0 = $('.row-title', supCard).textContent, NEWS0 = $('.row-main', supNews).innerHTML, DOC0 = supDoc.textContent;
  function paintSup() {
    var yes = !!book.supplement;
    supCard.classList.toggle('is-ok', yes);
    $('use', supCard).setAttribute('href', yes ? '#i-check' : '#i-pen');
    $('.row-title', supCard).textContent = yes ? 'Supplément accepté' : ASK0;
    supNews.classList.toggle('is-new', !yes);
    $('.row-main', supNews).innerHTML = yes ? '<p class="row-title">Supplément accepté</p><p class="row-sub">Karim' + NB + 'B., chef d\'atelier · pièce commandée à 9' + NB + 'h' + NB + '42</p>' : NEWS0;
    supDoc.className = yes ? 'chip chip--ok' : 'chip chip--warn';
    supDoc.textContent = yes ? 'Accepté' : DOC0;
  }
  /* la venue, une fois confirmée sur l'écran 3 : l'invitation de l'accueil, sa notification et le Suivi disent l'heure convenue au
     lieu de proposer un créneau ; en changer reste possible. Sinon, le texte de la page */
  var venueNews = $('#ec-sheet-notifs [data-go="client-3"]'), venueAsk = [$('.ec-notif-b', scr(1)), $('.row-sub', venueNews)];
  var venueRow = $('.ec-now .row-sub', scr(2)), venueGo = $('.ec-now .btn', scr(2)).firstChild;   // le texte du bouton, sans sa flèche
  var VENUE0 = [venueAsk[0].textContent, venueRow.textContent, venueGo.nodeValue];
  function paintVenue() {
    var h = rdvAt();
    venueAsk.forEach(function (n) { n.textContent = h ? 'Nous vous attendons aujourd\'hui à' + NB + h + ' pour voir la teinte à la lumière.' : VENUE0[0]; });
    venueNews.classList.toggle('is-new', !h);
    venueRow.textContent = h ? 'Vous attend aujourd\'hui à' + NB + h : VENUE0[1];
    venueGo.nodeValue = h ? 'Changer de créneau' : VENUE0[2];
  }
  /* la cloche compte ce qui attend encore une réponse */
  var bell = $('.ec-bell', scr(1));
  function paintBell() {
    var n = $$('#ec-sheet-notifs .is-new').length;
    bell.setAttribute('aria-label', 'Notifications' + (n ? ', ' + n + ' nouvelle' + (n > 1 ? 's' : '') : ''));
    bell.lastElementChild.hidden = !n;
  }
  /* le dossier pour l'assureur n'est prêt que s'il a été demandé, dans le Devis Express ou ici ; sinon la ligne le propose,
     et l'appui le prépare */
  var ins = $('[data-ec-ins]', scr(1)), INS0 = $$('.row-title, .row-sub', ins).map(function (n) { return n.textContent; });
  function insAsked() { var d = MO.state.devis; return !!(book.assureur || (d && d.opts && d.opts.assureur)); }
  function paintIns() {
    var yes = insAsked();
    $('.row-title', ins).textContent = yes ? 'Dossier pour mon assureur' : INS0[0];
    $('.row-sub', ins).textContent = yes ? 'Devis détaillé et photos prêts à transmettre' : INS0[1];
    $('.dim use', ins).setAttribute('href', yes ? '#i-send' : '#i-plus');
  }
  on(ins, 'click', function () { if (!insAsked()) { book.assureur = true; paintIns(); } });
  /* « dans vos documents », disent les écrans 5 et 6 : la facture réglée et le PV signé s'y trouvent, sans date (cet écran se
     lit lundi 21). Sinon, le texte de la page */
  var DOCS0 = {};
  function paintDoc(id, sub, chip) {
    var li = $('[data-ec-doc="' + id + '"]', scr(1)), n = [$('.row-sub', li), $('.chip', li)];
    var was = DOCS0[id] = DOCS0[id] || n.map(function (x) { return x.textContent; });
    n[0].textContent = sub || was[0];
    n[1].textContent = chip || was[1];
    n[1].classList.toggle('chip--ok', !!chip);
  }
  MO.onEnter(P, 1, function () {
    var p = SETTLED[book.reglement] || {};
    paintSup();
    paintVenue();
    paintBell();
    paintIns();
    paintDoc('facture', p.doc, p.chip);
    paintDoc('pv', book.pv && 'Signé à la remise des clés', book.pv && 'Signé');
    chat.innerHTML = CHAT0;
    chat.classList.remove('is-open');
    $$('button', quick).forEach(function (b) { b.disabled = false; });
  });

  /* =========================================================================
     2 · Suivi : photo ou emplacement de photo agrandi, défilement jusqu'à l'étape en cours
     ========================================================================= */
  var s2 = scr(2), lb = $('#ec-lb'), lbPhoto = $('#ec-lb-photo'), lbFrom = null, lbKbd = false;
  on(s2, 'click', function (e) {
    if (e.target.closest('[data-ec-docs]')) {
      MO.go('client-1');
      MO.later(function () { openSheet('ec-sheet-docs'); }, 380);
      return;
    }
    var t = e.target.closest('[data-ec-photo]');
    if (t) {
      /* une vraie photo (data-shot = sa classe .photo-…) s'agrandit ; sinon c'est un emplacement, et il le dit en grand */
      var real = t.getAttribute('data-shot');
      lbPhoto.className = 'ec-lb-photo ' + (real || 'ec-ph');
      lbPhoto.innerHTML = real ? '' : '<span class="ec-ph-ic">' + icon('i-camera') + '</span><span class="ec-ph-t">Emplacement de la photo</span>';
      lb.setAttribute('aria-label', real ? 'Photo agrandie' : 'Emplacement de photo agrandi');
      $('#ec-lb-cap').textContent = t.getAttribute('data-cap') || '';
      $('#ec-lb-by').textContent = t.getAttribute('data-by') || '';
      lb.classList.add('on');
      MO.cover(byBack);
      MO.hush();
      /* le focus suit la photo (bouton Fermer), puis revient à sa vignette */
      lbFrom = t;
      lbKbd = e.detail === 0; /* ouverte au clavier (Entrée, Espace) */
      $('.ec-lb-x', lb).focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('#ec-lb')) {
      lb.classList.remove('on');
      MO.uncover(byBack);
      /* au clavier, le focus revient à la vignette sans faire défiler la liste ; après un appui au doigt
         ou à la souris, il est simplement rendu : la liste ne bouge pas */
      if (lbFrom && (lbKbd || e.detail === 0)) lbFrom.focus({ preventScroll: true });
      else unfocus($('.ec-lb-x', lb));
      lbFrom = null;
    }
  });
  /* venu de « Photos de réception » (Dossier) : le Suivi reste en haut, sur la Réception */
  var s2Top = false, recRow = $('#ec-sheet-docs .ec-doc-go[data-go="client-2"]');
  on(recRow, 'click', function () { s2Top = true; });
  on(recRow, 'keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.metaKey && !e.altKey) s2Top = true; });
  /* La liste s'ouvre à sa place, sur l'étape en cours, la précédente juste au-dessus : elle ne glisse plus sous le doigt
     après coup. Tant qu'on ne l'a pas fait défiler (tlAt : où elle a été posée), elle y revient quand la mise en page bouge :
     pliable tourné, polices arrivées, échelle recalculée. */
  var tlBody = $('.m-body', s2), tl = $('.ec-tl', s2), tlAt = null;
  function tlPlace() {
    if (!tlBody.clientHeight) return;
    var now = $('.is-now', tl), ref = now.previousElementSibling || now;
    /* petit téléphone : l'étape en cours ne tiendrait pas en entier sous la précédente, la liste s'ouvre donc sur elle et
       « Choisir mon créneau » se voit sans défiler (mesures de mise en page : l'entrée des lignes ne les fausse pas) */
    if (now.offsetTop - ref.offsetTop + $('.ec-now', now).offsetHeight + 6 > tlBody.clientHeight) ref = now;
    /* les lignes entrent encore en montant : leur décalage du moment est retiré de la mesure */
    var t = getComputedStyle(ref).transform, ty = t && t !== 'none' ? new DOMMatrix(t).m42 : 0;
    var d = (ref.getBoundingClientRect().top - tlBody.getBoundingClientRect().top) / scaleOf(tlBody) - ty;
    tlBody.scrollTop = Math.max(0, tlBody.scrollTop + d - 6);
    tlAt = tlBody.scrollTop;
  }
  on(tlBody, 'scroll', function () {
    if (tlAt === null || Math.abs(tlBody.scrollTop - tlAt) <= 2) return;
    if (stirs) tlPlace(); else tlAt = null;
  });
  keepers.push(function () { if (tlAt !== null) tlPlace(); });
  sized.observe(tlBody);
  sized.observe(tl);
  MO.onEnter(P, 2, function () {
    paintVenue();
    lb.classList.remove('on');
    lbFrom = null;
    tlAt = null;
    if (s2Top) { s2Top = false; return; }
    tlPlace();
  });

  /* =========================================================================
     3 · Teinte : l'heure de la venue, aujourd'hui.
     Rien ne se choisit à l'écran : le client vient constater, à la lumière, la plaquette ajustée à sa voiture.
     ========================================================================= */
  var hours = $('#ec-hours'), visit = $('#ec-visit');
  var rdv = $('#ec-rdv'), rdvWhen = $('#ec-rdv-when'), rdvWhere = $('#ec-rdv-where');
  var rdvCal = $('#ec-rdv-cal'), rdvChip = $('#ec-rdv-chip');
  var rdvCta = $('#ec-rdv-cta'), rdvCtaL = $('#ec-rdv-cta-l'), rdvCtaI = $('#ec-rdv-cta-i'), tBody = $('#ec-t-body');
  var RDV_CHIP0 = rdvChip.innerHTML;
  var hm = function (h, m) { return h + NB + 'h' + NB + m; };
  /* Trois créneaux, tous avant l'entrée en cabine : aucun ne décale la restitution (la note de l'écran le dit une fois
     pour toutes, sans donner l'horaire d'une étape de l'atelier). */
  var HOUR = { '1230': hm(12, 30), '1300': hm(13, '00'), '1330': hm(13, 30) };
  var st3 = { h: '1230', done: false };

  function apply3() {
    $$('.ec-hour', hours).forEach(function (b) {
      var is = b.getAttribute('data-h') === st3.h;
      b.classList.toggle('on', is);
      b.setAttribute('aria-checked', String(is));
    });
    roving(hours);
    rdvCtaL.textContent = 'Confirmer ma venue à ' + HOUR[st3.h];
  }
  function setCta(done, wait) {
    rdvCtaI.innerHTML = '<use href="#' + (done ? 'i-arrow-r' : 'i-calendar') + '"/>';
    rdvCta.classList.toggle('is-next', done);
    if (done) {
      rdvCtaL.textContent = 'Continuer';
      /* posé après coup : ni le clic qui confirme ni le second clic d'un double clic (ou d'un double toucher) ne changent d'écran ;
         au clavier, pas de double clic à craindre : Entrée puis Entrée avance */
      MO.later(function () { if (st3.done) rdvCta.setAttribute('data-go', 'next'); }, wait || 500);
    } else {
      rdvCta.removeAttribute('data-go');
    }
  }
  /* la confirmation se lit en entier : la liste remonte juste ce qu'il faut */
  function showRdv(glide) {
    var d = (rdv.getBoundingClientRect().bottom - tBody.getBoundingClientRect().bottom) / scaleOf(tBody);
    if (d <= -4) return;
    if (glide) scrollTo(tBody, tBody.scrollTop + d + 8); else tBody.scrollTop += d + 8;
  }
  function confirm3(wait) {
    var h = HOUR[st3.h];
    st3.done = true;
    book.rdv = st3.h;
    visit.hidden = true;
    rdv.hidden = false;
    rdvWhen.textContent = 'Lundi 21' + NB + 'déc., ' + h + ' · avec Sofiane' + NB + 'A.';
    rdvWhere.textContent = 'Modena Courbevoie, 17 rue Pierre Curie. Comptez' + NB + 'dix' + NB + 'minutes.';
    rdvChip.innerHTML = icon('i-check') + 'Confirmé, ' + h;
    setCta(true, wait);
  }
  function edit3() {
    st3.done = false;
    book.rdv = null;
    rdv.hidden = true;
    visit.hidden = false;
    rdvChip.innerHTML = RDV_CHIP0;
    setCta(false);
    apply3();
  }
  on(hours, 'click', function (e) {
    var b = e.target.closest('.ec-hour');
    if (!b) return;
    st3.h = b.getAttribute('data-h');
    apply3();
  });
  on(rdvCta, 'click', function (e) {
    if (st3.done) return;
    confirm3(e.detail === 0 ? 80 : 500);
    MO.later(function () { showRdv(true); }, 60);
  });
  on($('#ec-rdv-edit'), 'click', function (e) {
    edit3();
    /* au clavier, le focus revient sur le choix en cours */
    if (e.detail === 0) {
      var t = $('.ec-hour.on', hours);
      if (t) t.focus({ preventScroll: true });
    }
  });
  on($('#ec-not-today'), 'click', function () { MO.toast(icon('i-phone') + 'C\'est noté. Karim' + NB + 'B. vous appelle avant midi.'); });
  on(rdvCal, 'click', function () {
    MO.toast(icon('i-calendar') + 'Ajouté à votre agenda' + NB + ': <span class="nowrap">lundi 21' + NB + 'déc.,</span> ' + HOUR[st3.h] + ', Modena Courbevoie');
  });
  MO.onEnter(P, 3, function () {
    /* une venue confirmée le reste, avec « Modifier » pour en changer ; sinon, le choix de l'heure */
    var h = book.rdv;
    st3.h = h || '1230';
    edit3();
    if (h) { confirm3(); showRdv(); }
  });

  /* =========================================================================
     4 · Supplément : glisser pour accepter
     ========================================================================= */
  var slide = $('#ec-slide'), slideL = $('#ec-slide-label'), callme = $('#ec-callme'), seeit = $('#ec-seeit'), supAlt = $('#ec-sup-alt');
  var supDone = $('#ec-sup-done'), supChip = $('#ec-sup-chip'), supBody = $('#ec-sup-body'), supSigned = $('#ec-sup-signed');
  var CHIP0 = supChip.innerHTML, LABEL0 = slideL.innerHTML, SEEIT0 = seeit.textContent;
  var accepted = false, drag = null;
  var supDown = thread(supBody, function () { return accepted; });

  /* la course : toute la largeur moins le bouton et ses deux marges (le bouton rétrécit sur les écrans bas) */
  var slideKnob = $('.ec-slide-knob', slide);
  function slideMax() { return Math.max(0, slide.clientWidth - slideKnob.offsetWidth - 2 * slideKnob.offsetLeft); }
  function setX(x) {
    var m = slideMax();
    slide.style.setProperty('--x', x + 'px');
    slide.style.setProperty('--k', m ? (x / m).toFixed(3) : '0');
    slide.setAttribute('aria-valuenow', String(m ? Math.round(100 * x / m) : 0));
  }
  /* l'accord donné : la facture le porte, le pied passe à la suite */
  function settle() {
    slide.hidden = true;
    supAlt.hidden = true;
    supDone.hidden = false;
    supSigned.hidden = false;
    supChip.className = 'chip chip--ok';
    supChip.innerHTML = icon('i-check') + 'Accepté';
  }
  var THANKS = '<p class="ec-msg-meta">Karim B. <span>à l\'instant</span></p>' +
    '<p>Merci, c\'est noté. La pièce est commandée à l\'instant : elle arrive demain à l\'ouverture, avant le remontage. Votre restitution reste prévue mardi, <span class="ec-nb">à partir de 17' + NB + 'h' + NB + '30.</span></p>';
  /* la réponse de Karim, au bas du fil */
  function reply(html) {
    var r = document.createElement('div');
    r.className = 'ec-msg ec-msg-reply';
    r.innerHTML = '<span class="avatar">KB</span><div class="ec-bubble">' + html + '</div>';
    supBody.appendChild(r);
    return $('.ec-bubble', r);
  }
  function accept() {
    if (accepted) return;
    accepted = true;
    book.supplement = true;
    drag = null;
    slide.classList.remove('is-drag');
    slide.classList.add('is-done');
    setX(slideMax());
    slideL.textContent = 'Supplément accepté';
    MO.later(function () {
      var had = document.activeElement === slide;
      settle();
      /* accord donné au clavier : le curseur disparaît, le focus passe au message d'accord au lieu de tomber sur la page */
      if (had) { var msg = $('.ec-done-msg', supDone); msg.tabIndex = -1; msg.focus({ preventScroll: true }); }
      var said = reply('<p class="ec-typing"><i></i><i></i><i></i></p>');
      scrollTo(supBody, supBody.scrollHeight);
      MO.later(function () {
        said.innerHTML = THANKS;
        scrollTo(supBody, supBody.scrollHeight);
      }, 1000);
    }, 700);
  }
  on(slide, 'pointerdown', function (e) {
    if (accepted) return;
    drag = { x0: e.clientX, k: scaleOf(slide), x: 0, moved: false };
    slide.classList.add('is-drag');
    try { slide.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
  });
  on(slide, 'pointermove', function (e) {
    if (!drag) return;
    var dx = (e.clientX - drag.x0) / drag.k;
    if (Math.abs(dx) > 4) drag.moved = true;
    drag.x = Math.max(0, Math.min(slideMax(), dx));
    setX(drag.x);
  });
  /* appui sans glisser : le curseur avance d'un rien puis revient, pour montrer le geste attendu */
  function hint() {
    slide.classList.remove('is-hint');
    void slide.offsetWidth;   // relance l'animation si elle tournait encore
    slide.classList.add('is-hint');
    MO.later(function () { slide.classList.remove('is-hint'); }, 600);
  }
  on(slide, 'pointerup', function () {
    unfocus(slide);
    if (!drag) return;
    var d = drag;
    drag = null;
    slide.classList.remove('is-drag');
    /* l'accord ne se donne qu'en glissant au-delà de 60 % de la course : un appui seul, au doigt ou à la souris,
       ne vaut pas accord (un pouce qui frôle le curseur en faisant défiler la page n'engage pas 186 €) */
    if (d.x > slideMax() * 0.6) { accept(); return; }
    setX(0);
    if (!d.moved) hint();
  });
  on(slide, 'pointercancel', function () {
    unfocus(slide);
    if (!drag) return;
    drag = null;
    slide.classList.remove('is-drag');
    setX(0);
  });
  on(slide, 'keydown', function (e) {
    if (accepted) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); accept(); }
  });
  on(callme, 'click', function () { MO.toast(icon('i-phone') + 'C\'est noté. Karim' + NB + 'B. vous appelle avant 10' + NB + 'h' + NB + '30.'); });
  /* la venue confirmée sur l'écran 3 (MO.state.client.rdv) : « Le voir à 13 h 00 » ; sans venue confirmée, « Le voir à l'atelier » */
  function rdvAt() { return book.rdv && HOUR[book.rdv] ? HOUR[book.rdv] : ''; }
  on(seeit, 'click', function () {
    var h = rdvAt();
    MO.toast(icon('i-check') + 'C\'est noté. Karim' + NB + 'B. vous montre le support ' + (h ? 'pendant votre rendez-vous de ' + h + '.' : 'lors de votre venue à l\'atelier.'));
  });
  MO.onEnter(P, 4, function () {
    seeit.textContent = rdvAt() ? 'Le voir à ' + rdvAt() : SEEIT0;
    accepted = false;
    drag = null;
    slide.hidden = false;
    slide.classList.remove('is-done', 'is-drag', 'is-hint');
    setX(0);
    slideL.innerHTML = LABEL0;
    supAlt.hidden = false;
    supDone.hidden = true;
    supSigned.hidden = true;
    supChip.className = 'chip chip--warn';
    supChip.innerHTML = CHIP0;
    $$('.ec-msg-reply', supBody).forEach(function (n) { n.remove(); });
    /* accord déjà donné : on retrouve l'écran tel qu'on l'a laissé, la réponse de Karim en bas du fil */
    if (book.supplement) {
      accepted = true;
      settle();
      reply(THANKS);
      supDown();
    }
  });

  /* =========================================================================
     5 · Restitution, mardi 22 à 13 h 05 : la 911 est prête. À l'atelier, en personne (pas de jockey) ; créneau.
     Le paiement en ligne est proposé, jamais demandé : « Sur place » confirme la venue sans rien régler.
     ========================================================================= */
  var days = $('#ec-days'), slots = $('#ec-slots'), methods = $('#ec-methods');
  var sooner = $('#ec-sooner');
  var payBtn = $('#ec-paybtn'), payL = $('#ec-paybtn-l'), payI = $('#ec-paybtn-i'), payNote = $('#ec-pay-note'), paid = $('#ec-paid');
  var TOTAL = '2' + NNB + '151,00' + NB + '€';
  var DAY = { mar: 'Mardi 22' + NB + 'déc.', mer: 'Mercredi 23' + NB + 'déc.' };
  var RECU = { k: 'Paiement reçu', t: 'Reçu R-26-1248', ico: 'i-doc-check', btn: 'i-lock', busy: 'Paiement en cours…', wait: 1100 };
  function pay(o) { for (var k in RECU) if (!(k in o)) o[k] = RECU[k]; return o; }
  var PAY = {
    mobile: pay({ label: 'Payer ' + TOTAL, amount: TOTAL, sub: 'Facture dans vos documents',
      note: 'Paiement sécurisé. Votre facture arrive aussitôt dans vos documents.' }),
    carte: pay({ label: 'Payer ' + TOTAL + ' par carte', amount: TOTAL, sub: 'Facture dans vos documents',
      note: 'Carte bancaire. Votre facture arrive aussitôt dans vos documents.' }),
    /* échéances comptées à partir du mardi 22 */
    x3: pay({ label: 'Payer 717,00' + NB + '€ aujourd\'hui', amount: '717,00' + NB + '€', sub: '1re échéance sur 3',
      note: '3 échéances de 717,00' + NB + '€' + NB + ': aujourd\'hui, le 22 janvier et le 22 février.' }),
    /* rien n'est réglé en ligne : le bouton confirme la venue, le voile le dit */
    place: pay({ amount: TOTAL, k: 'À régler sur place', t: 'Rien à payer en ligne', ico: 'i-card', btn: 'i-calendar', busy: 'Confirmation…', wait: 600,
      sub: 'Vous réglez à l\'atelier, à la remise des clés',
      note: 'Rien à régler maintenant. Vous payez à l\'atelier, à la remise des clés.' })
  };
  /* Une fois le paiement reçu, ce qu'en disent la carte du paiement (due : titre, montant, phrase), le PV de l'écran 6 et la ligne
     « Facture » du dossier. « Sur place » n'y est pas : rien n'est réglé avant l'accueil */
  var FULL = { due: ['Réglé en ligne', TOTAL, 'Tout est réglé' + NB + ': votre 911 vous attend.'],
    pv: 'Réglé en ligne' + NB + ': ' + TOTAL, doc: TOTAL + ' TTC', chip: 'Réglée' };
  var SETTLED = { mobile: FULL, carte: FULL,
    x3: { due: ['Reste à payer', '1' + NNB + '434,00' + NB + '€', '1re échéance réglée' + NB + ': 717,00' + NB + '€.'],
      pv: '1re échéance sur 3 réglée' + NB + ': 717,00' + NB + '€', doc: '1re échéance réglée' + NB + ': 717,00' + NB + '€', chip: '1 sur 3' } };
  var due = $$('.ec-pay-head .ec-k, .ec-pay-total, .ec-pay-lead', scr(5)), DUE0 = due.map(function (n) { return n.textContent; });
  var st5 = { day: 'mar', slot: null, method: 'mobile', busy: false };
  /* Le créneau retenu suit le dossier (MO.state.client.retour = { day, h }). Les écrans 6 et 7 en tirent leur jour et leur heure :
     les clés deux minutes après le rendez-vous, l'avis un quart d'heure après. Sans choix, c'est le parcours de référence :
     mardi 22 à 17 h 30, clés à 17 h 32. Écrit dès le choix, et non à l'arrivée sur l'écran 6 : le lecteur lit l'heure de la
     barre d'état (data-clock) et le jour des notes (data-day) avant d'afficher l'écran. */
  var REF5 = { day: 'mar', h: '1730' };
  var DAY_S = { mar: 'mar. 22', mer: 'mer. 23' };
  var slotOf = function (r) { return $('.ec-slot[data-day="' + r.day + '"][data-h="' + r.h + '"]', slots); };
  function tail(k, txt) { $('[data-ec-at="' + k + '"]').lastChild.nodeValue = txt; }   // le texte seul : l'icône de la pastille reste
  var READY0 = $('[data-ec-at="prete"]').lastChild.nodeValue;
  function paintSlot() {
    var r = book.retour || REF5, d = DAY_S[r.day];
    var at = function (min) { var m = +r.h.slice(0, 2) * 60 + +r.h.slice(2) + min; return [Math.floor(m / 60), ('0' + m % 60).slice(-2)]; };
    var keys = at(2), opinion = at(15);
    [[6, keys], [7, opinion]].forEach(function (s) {
      var el = scr(s[0]);
      el.setAttribute('data-clock', s[1].join(':'));
      /* et le jour, que le lecteur écrit dans les notes (data-day) : sans lui, ces écrans se jouent mardi 22 */
      if (r.day === 'mer') el.setAttribute('data-day', 'Mercredi 23 décembre'); else el.removeAttribute('data-day');
    });
    tail('cles', d + ' · ' + hm(keys[0], keys[1]));
    tail('apres', NB + '· ' + d);
    tail('pv', 'Signé · ' + hm(keys[0], keys[1]));
    tail('recup', 'Récupérée ' + d);
  }
  function payLabel() {
    if (book.reglement) return 'Continuer';
    return st5.method === 'place' ? 'Confirmer ma venue à ' + st5.slot.textContent : PAY[st5.method].label;
  }

  function apply5() {
    pick(days, $('button[data-day="' + st5.day + '"]', days));
    pick(methods, $('button[data-method="' + st5.method + '"]', methods));
    $$('.ec-slot', slots).forEach(function (b) {
      b.hidden = b.getAttribute('data-day') !== st5.day;
      b.classList.toggle('on', b === st5.slot);
      b.setAttribute('aria-pressed', String(b === st5.slot));
    });
    sooner.hidden = st5.day !== 'mar';
    /* le voile refermé, l'écran dit ce qui est réglé et son bouton mène à la suite */
    due.forEach(function (n, i) { n.textContent = book.reglement in SETTLED ? SETTLED[book.reglement].due[i] : DUE0[i]; });
    payBtn.classList.toggle('is-done', !!book.reglement);
    payL.textContent = payLabel();
    payI.setAttribute('href', '#' + (book.reglement ? 'i-arrow-r' : PAY[st5.method].btn));
    payNote.textContent = PAY[st5.method].note;
    /* « À partir de 17 h 30 » ne se lit pas sous un créneau du mercredi */
    tail('prete', st5.day === 'mer' ? 'Prête comme annoncé, elle vous attend mercredi.' : READY0);
    book.retour = { day: st5.day, h: st5.slot.getAttribute('data-h') };
    paintSlot();
  }
  /* un choix changé après coup : un autre moyen est à régler, une autre heure « Sur place » à confirmer. Un paiement reçu vaut
     pour toutes les heures */
  function choose5() {
    if (st5.method !== book.reglement || st5.method === 'place') delete book.reglement;
    apply5();
  }
  /* st5.busy : le paiement est parti, le reçu redira ce qui a été confirmé ; d'ici là aucun choix ne bouge */
  on(days, 'click', function (e) {
    var b = e.target.closest('button[data-day]');
    /* jour déjà choisi : le créneau retenu reste */
    if (!b || st5.busy || b.getAttribute('data-day') === st5.day) return;
    st5.day = b.getAttribute('data-day');
    st5.slot = $('.ec-slot[data-day="' + st5.day + '"]', slots);
    choose5();
  });
  on(slots, 'click', function (e) {
    var b = e.target.closest('.ec-slot');
    if (b && !st5.busy) { st5.slot = b; choose5(); }
  });
  /* la 911 est prête à 13 h 05 : qui veut venir plus tôt le demande, une voiture finie n'attend pas dans la cour */
  on(sooner, 'click', function () { MO.toast(icon('i-send') + 'C\'est noté. Sarah' + NB + 'D. vous propose une heure.'); });
  on(methods, 'click', function (e) {
    var b = e.target.closest('button[data-method]');
    if (b && !st5.busy) { st5.method = b.getAttribute('data-method'); choose5(); }
  });
  on(payBtn, 'click', function () {
    if (st5.busy) return;
    if (book.reglement) { MO.go('next'); return; }
    st5.busy = true;
    payBtn.classList.add('is-busy');
    payL.textContent = PAY[st5.method].busy;
    MO.later(function () {
      var p = PAY[st5.method];
      $('#ec-paid-k').textContent = p.k;
      $('#ec-paid-amount').textContent = p.amount;
      $('#ec-paid-i').setAttribute('href', '#' + p.ico);
      $('#ec-paid-t').textContent = p.t;
      $('#ec-paid-sub').textContent = p.sub;
      $('#ec-paid-when').textContent = DAY[st5.day] + ' à ' + st5.slot.textContent;
      book.reglement = st5.method;
      paid.classList.add('on');
      MO.cover(byBack);
      paid.scrollTop = 0;
      /* le focus passe sur « Continuer », au-dessus du voile, sans le faire défiler : la coche et le titre restent en haut */
      $('[data-go="next"]', paid).focus({ preventScroll: true });
      payBtn.classList.remove('is-busy');
      apply5();
      st5.busy = false;
    }, PAY[st5.method].wait);
  });
  MO.onEnter(P, 5, function () {
    /* le paiement se rejoue, il est donc à faire ; le créneau choisi reste choisi */
    delete book.reglement;
    var r = book.retour || REF5;
    st5 = { day: r.day, slot: slotOf(r), method: 'mobile', busy: false };
    paid.classList.remove('on');
    payBtn.classList.remove('is-busy');
    apply5();
  });

  /* =========================================================================
     6 · Remise des clés : comparateur avant / après, signature du PV
     ========================================================================= */
  var ba = $('#ec-ba'), baHandle = $('#ec-ba-handle');
  /* Le séparateur ne bouge qu'après BA_START px de mouvement horizontal (px réels, ceux du doigt) : un appui, ou un
     défilement parti de l'image, le laisse où il est. Ensuite il vient sous le doigt et le suit. */
  var BA_START = 6;
  var baPt = null, baTok = 0, baHeld = false;   // geste en cours { id, x0, y0, on } ; baHeld : quelqu'un a déplacé le trait
  /* au repos, le trait laisse lire les deux étiquettes : au tiers du schéma, près du milieu quand il est étroit (pliable couché) */
  function baRest() {
    var z = $('.ec-zone', ba).getBoundingClientRect(), r = ba.getBoundingClientRect();
    return r.width ? 100 * (z.left + z.width / 2 - r.left) / r.width : 50;
  }

  function setP(p) {
    p = Math.max(4, Math.min(96, p));
    ba.style.setProperty('--ec-p', p.toFixed(2) + '%');
    baHandle.setAttribute('aria-valuenow', String(Math.round(p)));
    baHandle.setAttribute('aria-valuetext', Math.round(p) + ' % avant, ' + (100 - Math.round(p)) + ' % après');
  }
  function getP() { return parseFloat(ba.style.getPropertyValue('--ec-p')) || 50; }
  function baStop() { baTok++; ba.classList.remove('is-auto'); }
  function baMine() { baHeld = true; baStop(); }
  /* pliable tourné : le trait au repos suit la largeur du schéma ; celui qu'on a déplacé reste où on l'a mis */
  if (window.ResizeObserver) new ResizeObserver(function () {
    if (!ba.clientWidth) return;
    /* le schéma rapetisse avec l'écran : ses numéros, eux, gardent leur taille (12 px, dessinés pour 196 px de haut) */
    ba.style.setProperty('--ec-num', Math.max(1, 196 * scaleOf(ba) / $('svg', ba).getBoundingClientRect().height).toFixed(3));
    if (!baHeld && !ba.classList.contains('is-auto')) setP(baRest());
  }).observe(ba);
  function baFrom(e) { var r = ba.getBoundingClientRect(); if (r.width) setP(100 * (e.clientX - r.left) / r.width); }
  on(ba, 'pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    baPt = { id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false };
  });
  on(ba, 'pointermove', function (e) {
    if (!baPt || e.pointerId !== baPt.id) return;
    if (!baPt.on) {
      var dx = Math.abs(e.clientX - baPt.x0), dy = Math.abs(e.clientY - baPt.y0);
      if (dx < BA_START || dx <= dy) return;
      baPt.on = true;
      baMine();
      try { ba.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
    }
    baFrom(e);
  });
  function baEnd(e) {
    if (!baPt || e.pointerId !== baPt.id) return;
    baPt = null;
    unfocus(baHandle);
  }
  on(ba, 'pointerup', baEnd);
  on(ba, 'pointercancel', baEnd);
  on(baHandle, 'keydown', function (e) {
    var d = { ArrowLeft: -6, ArrowDown: -6, ArrowRight: 6, ArrowUp: 6 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); baMine(); setP(4); }
    else if (e.key === 'End') { e.preventDefault(); baMine(); setP(96); }
    else if (d) { e.preventDefault(); baMine(); setP(getP() + d); }
  });

  /* ---------- Signature du PV ----------
     Le PV ne se signe pas tout seul : « Signer et récupérer mes clés » reste inactif tant que la zone ne porte pas
     un vrai tracé : SIGN_MIN px de trait sur SIGN_WIDE px de large au moins (px de la maquette). Un trait droit et
     vertical ne passe donc jamais pour une signature.
     La zone garde touch-action:none, pour qu'une signature puisse partir dans n'importe quel sens. Un défilement parti
     de la zone est reconnu à son geste : un doigt qui file droit vers le haut ou le bas (SIGN_FLEE px au moins) et sort
     du cadre (de SIGN_OUT px). Son début de trait est alors retiré et la page suit le doigt, comme partout ailleurs.
     Au clavier, où l'on ne trace pas : Entrée ou Espace sur la zone y appose la signature, sous les yeux. */
  var cv = $('#ec-sign'), signBox = $('#ec-sign-box'), pv = $('#ec-pv'), pvCta = $('#ec-pv-cta'), pvCtaL = $('#ec-pv-cta-l');
  var pvBody = $('.m-body', scr(6));
  var CTA0 = pvCtaL.textContent;
  var SIGN_MIN = 80, SIGN_WIDE = 24, SIGN_START = 6, SIGN_OUT = 4, SIGN_FLEE = 64;
  var ctx = null, cvW = 0, cvH = 0, signed = false, sigTok = 0, sigBusy = false;
  var strokes = [], cur = null;   // traits posés { pts, len, on, w, h : le cadre où ils sont nés } ; trait en cours, en plus { id, touch, scroll, y0, s0, ly, lt, v }
  /* Signature type, en courbes de Bézier dans une boîte 300 × 90 : [départ, segments cubiques] */
  var SIG = [
    { m: [66, 28], c: [[58, 14, 36, 16, 32, 40], [29, 58, 44, 68, 60, 58], [70, 52, 76, 42, 82, 44], [74, 44, 72, 60, 80, 60],
      [88, 60, 88, 46, 86, 44], [86, 54, 90, 62, 96, 58], [102, 54, 102, 46, 104, 46], [106, 46, 104, 60, 108, 58],
      [112, 50, 114, 44, 118, 46], [122, 48, 118, 60, 124, 58], [130, 52, 132, 44, 136, 46], [138, 50, 136, 60, 142, 58],
      [150, 54, 158, 30, 156, 20], [154, 12, 148, 40, 152, 58], [156, 62, 166, 34, 166, 22], [166, 12, 158, 42, 164, 58],
      [170, 62, 180, 52, 184, 48], [190, 44, 182, 40, 180, 48], [178, 58, 196, 62, 214, 52], [236, 40, 256, 44, 276, 34]] },
    { m: [112, 76], c: [[150, 70, 212, 74, 270, 65]] }
  ];

  /* un vrai tracé : assez de trait, et assez large pour ne pas être une marque de passage */
  function realInk() {
    var all = cur && cur.on ? strokes.concat([cur]) : strokes, n = 0, x0 = Infinity, x1 = -Infinity;
    all.forEach(function (s) {
      n += s.len;
      s.pts.forEach(function (p) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; });
    });
    return n >= SIGN_MIN && x1 - x0 >= SIGN_WIDE;
  }
  /* le bouton suit le tracé : inactif (il ne signe rien) tant qu'il manque un vrai trait */
  function refreshSign() {
    var has = strokes.length > 0 || !!(cur && cur.on), ok = signed || realInk();
    signBox.classList.toggle('has-ink', has);
    pv.classList.toggle('has-ink', has);
    if (ok) pvCta.removeAttribute('aria-disabled'); else pvCta.setAttribute('aria-disabled', 'true');
  }
  function drawStroke(s, from) {
    var p = s.pts, i = Math.max(1, from || 1);
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0].x, p[0].y, 1.1, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath();
    ctx.moveTo(p[i - 1].x, p[i - 1].y);
    for (; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
    ctx.stroke();
  }
  function redraw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, cvW, cvH);
    /* le cadre a changé (rotation, pliage) : chaque trait y revient entier et centré, à ses proportions */
    strokes.forEach(function (s) {
      var q = Math.min(cvW / s.w, cvH / s.h);
      ctx.save();
      ctx.translate((cvW - s.w * q) / 2, (cvH - s.h * q) / 2);
      ctx.scale(q, q);
      drawStroke(s);
      ctx.restore();
    });
  }
  function sizeCanvas() {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return false;
    /* redimensionner vide le canevas : les traits posés sont redessinés à la fin */
    var k = Math.min(4, (window.devicePixelRatio || 1) * Math.max(1, scaleOf(cv)));
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    cvW = w;
    cvH = h;
    ctx = cv.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    var col = window.getComputedStyle(cv).color || '#000';
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    redraw();
    return true;
  }
  /* le cadre change de taille sous la signature : elle est redessinée aussitôt, signée ou non */
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      if (ctx && !cur && !sigBusy && (cv.clientWidth !== cvW || cv.clientHeight !== cvH)) sizeCanvas();
    }).observe(cv);
  }
  function resetSign() {
    sigTok++;
    sigBusy = false;
    signed = false;
    strokes = [];
    cur = null;
    sizeCanvas();
    pv.classList.remove('is-signed', 'is-call');
    pvCta.removeAttribute('data-go');
    pvCtaL.textContent = CTA0;
    refreshSign();
  }
  /* la signature type, en traits : [[{x, y}, …], …] à la taille du canevas */
  function sigStrokes() {
    var s = Math.min(cvW / 300, cvH / 90), ox = (cvW - 300 * s) / 2, oy = (cvH - 90 * s) / 2, out = [];
    SIG.forEach(function (st) {
      var p0 = st.m, pts = [{ x: ox + p0[0] * s, y: oy + p0[1] * s }], len = 0;
      st.c.forEach(function (c) {
        for (var i = 1; i <= 10; i++) {
          var t = i / 10, u = 1 - t;
          var x = ox + (u * u * u * p0[0] + 3 * u * u * t * c[0] + 3 * u * t * t * c[2] + t * t * t * c[4]) * s;
          var y = oy + (u * u * u * p0[1] + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5]) * s;
          var a = pts[pts.length - 1];
          len += Math.sqrt((x - a.x) * (x - a.x) + (y - a.y) * (y - a.y));
          pts.push({ x: x, y: y });
        }
        p0 = [c[4], c[5]];
      });
      out.push({ pts: pts, len: len, on: true, w: cvW, h: cvH });
    });
    return out;
  }
  /* signature apposée au clavier : elle se trace sous les yeux, dans la zone, puis le bouton devient actif */
  function autoSign() {
    if (signed || sigBusy || !sizeCanvas()) return;
    var tok = ++sigTok, all = sigStrokes(), si = 0, pi = 1;
    strokes = [];
    cur = null;
    redraw();
    sigBusy = true;
    signBox.classList.add('has-ink');
    pv.classList.add('has-ink');
    var end = function () { strokes = all; sigBusy = false; redraw(); refreshSign(); };
    if (reduced()) { end(); return; }
    var id = MO.every(function () {
      if (tok !== sigTok) { clearInterval(id); return; }
      for (var n = 0; n < 5 && si < all.length; n++) {
        var p = all[si].pts;
        ctx.beginPath();
        ctx.moveTo(p[pi - 1].x, p[pi - 1].y);
        ctx.lineTo(p[pi].x, p[pi].y);
        ctx.stroke();
        if (++pi >= p.length) { si++; pi = 1; }
      }
      if (si >= all.length) { clearInterval(id); end(); }
    }, 16);
  }
  /* la zone de signature revient en entier dans la vue (sur un petit écran, elle est sous le pli à l'arrivée) */
  function showSign() {
    var b = pvBody.getBoundingClientRect(), r = pv.getBoundingClientRect(), k = scaleOf(pvBody);
    /* down : ce qu'il faut remonter pour voir le bas de la carte du PV, fondu du bas compris ;
       room : ce que l'on peut remonter sans cacher son titre */
    var down = (r.bottom - b.bottom) / k + 34, room = (r.top - b.top) / k - 8;
    if (down > 0) scrollTo(pvBody, pvBody.scrollTop + Math.min(down, Math.max(0, room)));
    else if (room < 0) scrollTo(pvBody, pvBody.scrollTop + room);
  }
  function finalize(t0) {
    if (signed) return;
    signed = book.pv = true;
    sigBusy = false;
    pv.classList.add('is-signed');
    pvCtaL.textContent = 'Continuer';
    refreshSign();
    /* posé après coup : ni le clic en cours ni le second clic d'un double clic (ou d'un double toucher) ne changent d'écran.
       t0 : l'heure du clic au pointeur. Au clavier (t0 nul), pas de double clic à craindre : 80 ms */
    MO.later(function () { pvCta.setAttribute('data-go', 'next'); }, t0 == null ? 80 : Math.max(80, 500 - (Date.now() - t0)));
  }
  var pt = function (e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * cvW / r.width, y: (e.clientY - r.top) * cvH / r.height };
  };
  on(cv, 'pointerdown', function (e) {
    if (signed || sigBusy || cur) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!ctx || cv.clientWidth !== cvW) { if (!sizeCanvas()) return; }
    if (e.pointerType === 'mouse') e.preventDefault();   // pas de sélection de texte en traçant à la souris
    cur = { id: e.pointerId, touch: e.pointerType === 'touch', pts: [pt(e)], len: 0, on: false, w: cvW, h: cvH, scroll: false,
      y0: e.clientY, s0: pvBody.scrollTop, ly: e.clientY, lt: Date.now(), v: 0 };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
  });
  /* défilement parti de la zone : la page suit le doigt depuis le début du geste */
  function follow(e) {
    var now = Date.now(), dt = now - cur.lt;
    if (dt > 0) { cur.v = (e.clientY - cur.ly) / dt; cur.ly = e.clientY; cur.lt = now; }
    pvBody.scrollTop = cur.s0 - (e.clientY - cur.y0) / scaleOf(pvBody);
  }
  on(cv, 'pointermove', function (e) {
    if (!cur || e.pointerId !== cur.id) return;
    if (cur.scroll) { follow(e); return; }
    var p = pt(e), a = cur.pts[cur.pts.length - 1];
    var d = Math.sqrt((p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y));
    if (!d) return;
    cur.pts.push(p);
    cur.len += d;
    /* au doigt, un geste qui file droit vers le haut ou le bas et sort du cadre est un défilement, pas une signature :
       son début de trait est retiré, la page défile */
    if (cur.touch && (p.y < -SIGN_OUT || p.y > cvH + SIGN_OUT)) {
      var dx = Math.abs(p.x - cur.pts[0].x), dy = Math.abs(p.y - cur.pts[0].y);
      if (dy >= SIGN_FLEE && dx <= dy * 0.5 && cur.len <= dy * 1.25) {
        var was = cur.on;
        cur.scroll = true;
        cur.on = false;
        if (was) redraw();
        refreshSign();
        follow(e);
        return;
      }
    }
    /* le trait n'apparaît qu'une fois le geste engagé : un doigt simplement posé ne laisse rien */
    if (!cur.on) {
      if (cur.len < SIGN_START) return;
      cur.on = true;
      drawStroke(cur);
    } else {
      drawStroke(cur, cur.pts.length - 1);
    }
    refreshSign();
  });
  on(cv, 'pointerup', function (e) {
    if (!cur || e.pointerId !== cur.id) return;
    var s = cur;
    cur = null;
    if (s.scroll) {
      /* doigt levé en plein élan : la page continue un peu, comme un défilement ordinaire */
      var fl = Math.max(-320, Math.min(320, -s.v * 220 / scaleOf(pvBody)));
      if (Math.abs(fl) > 24 && Date.now() - s.lt < 80) scrollTo(pvBody, pvBody.scrollTop + fl);
      return;
    }
    if (s.on) strokes.push(s);
    else if (strokes.length) {
      /* appui bref pendant la signature : un point (sur un i, après une initiale). Sur une zone vierge, un appui ne laisse rien */
      s = { pts: [s.pts[0]], len: 0, on: true, w: cvW, h: cvH };
      strokes.push(s);
      drawStroke(s);
    }
    refreshSign();
  });
  on(cv, 'pointercancel', function (e) {
    if (!cur || e.pointerId !== cur.id) return;
    var was = cur.on;
    cur = null;
    /* geste repris par le système : son début de trait est retiré */
    if (was) redraw();
    refreshSign();
  });
  on(cv, 'keydown', function (e) {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (!strokes.length) autoSign();
  });
  on($('#ec-sign-clear'), 'click', function (e) {
    if (signed) return;
    resetSign();
    /* au clavier, le bouton disparaît avec le tracé : le focus revient sur la zone de signature */
    if (e.detail === 0) cv.focus({ preventScroll: true });
  });
  on(pvCta, 'click', function (e) {
    if (signed || sigBusy) return;
    showSign();
    if (realInk()) { finalize(e.detail === 0 ? null : Date.now()); return; }
    /* pas encore de vrai tracé : le bouton ne signe rien, il ramène à la zone de signature, dont l'invitation passe en gras */
    pv.classList.remove('is-call');
    void pv.offsetWidth;
    pv.classList.add('is-call');
    MO.later(function () { pv.classList.remove('is-call'); }, 1400);
    if (e.detail === 0) cv.focus({ preventScroll: true });
  });
  /* on signe en sachant où en est le règlement ; écran 5 sauté ou « Sur place » : tout se règle à l'accueil (texte de la page) */
  var pvPay = $('#ec-pv-pay'), PVPAY0 = pvPay.textContent;
  MO.onEnter(P, 6, function () {
    var p = SETTLED[book.reglement];
    pvPay.textContent = p ? p.pv : PVPAY0;
    pvPay.classList.toggle('is-ok', !!p);
    delete book.pv;
    baStop();
    baPt = null;
    baHeld = false;
    setP(baRest());
    resetSign();
    if (reduced()) return;
    var tok = baTok;
    ba.classList.add('is-auto');
    [[600, 12], [1400, 84], [2200, 0]].forEach(function (s) {
      MO.later(function () { if (tok === baTok) setP(s[1] || baRest()); }, s[0]);
    });
    MO.later(function () { if (tok === baTok) ba.classList.remove('is-auto'); }, 3000);
  });

  /* =========================================================================
     7 · Avis, parrainage, rappel
     ========================================================================= */
  var stars = $('#ec-stars'), starsL = $('#ec-stars-l'), review = $('#ec-review'), pub = $('#ec-publish'), recall = $('#ec-recall');
  var reviewL = $('label[for="ec-review"]'), PUB0 = pub.innerHTML, HINT0 = review.placeholder, REVIEWL0 = reviewL.textContent;
  var NOTES = ['', 'Décevant', 'Moyen', 'Correct', 'Très bien', 'Parfait'];
  var published = false, note = 0;

  /* l'écran s'ouvre sans note : étoiles vides, champ vide, « Publier » inactif. La mention suit la note choisie. */
  function setStars(n) {
    note = n;
    $$('button[data-star]', stars).forEach(function (b) {
      var k = +b.getAttribute('data-star');
      b.classList.toggle('on', k <= n);
      b.setAttribute('aria-checked', String(k === n));
    });
    starsL.textContent = NOTES[n] || '';
    if (n) pub.removeAttribute('aria-disabled'); else pub.setAttribute('aria-disabled', 'true');
    roving(stars);
  }
  on(stars, 'click', function (e) {
    var b = e.target.closest('button[data-star]');
    if (b && !published) setStars(+b.getAttribute('data-star'));
  });
  on(pub, 'click', function (e) {
    if (published) return;
    if (!note) {
      /* pas encore de note : le bouton ne publie rien, il montre les étoiles */
      stars.classList.remove('is-call');
      void stars.offsetWidth;
      stars.classList.add('is-call');
      MO.later(function () { stars.classList.remove('is-call'); }, 900);
      MO.toast(icon('i-star') + 'Choisissez d\'abord une note.');
      if (e.detail === 0) { var s1 = $('[role="radio"][tabindex="0"]', stars); if (s1) s1.focus(); }
      return;
    }
    published = true;
    review.readOnly = true;
    /* avis publié : le champ ne propose plus d'écrire */
    reviewL.textContent = 'Votre commentaire';
    review.placeholder = 'Aucun commentaire ajouté.';
    pub.classList.remove('btn--primary');
    pub.classList.add('is-done');
    pub.setAttribute('aria-disabled', 'true');   // ni effet d'appui ni main (base.css), le focus reste
    /* trois étoiles ou moins : l'avis part tel quel, et quelqu'un rappelle le jour même */
    pub.innerHTML = icon('i-check') + (note > 3 ? '<span>Avis publié. Merci, Madame Laurent.</span>' : '<span>Publié. Sarah' + NB + 'D. vous rappelle aujourd\'hui.</span>');
    MO.toast(icon('i-star') + 'Votre avis est en ligne.');
  });
  on($('#ec-code'), 'click', function () {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('CAMILLE-911').catch(function () {});
    } catch (err) { /* presse-papiers indisponible dans ce cadre */ }
    MO.toast(icon('i-check') + 'Code CAMILLE-911 copié');
  });
  on(recall, 'click', function () {
    var is = !recall.classList.contains('on');
    recall.classList.toggle('on', is);
    recall.setAttribute('aria-checked', String(is));
    MO.toast(icon(is ? 'i-bell' : 'i-x') + (is ? 'Rappel programmé pour <span class="nowrap">décembre 2027</span>' : 'Rappel désactivé'));
  });
  MO.onEnter(P, 7, function () {
    published = false;
    review.readOnly = false;
    review.value = '';
    review.placeholder = HINT0;
    reviewL.textContent = REVIEWL0;
    pub.classList.add('btn--primary');
    pub.classList.remove('is-done');
    pub.innerHTML = PUB0;
    recall.classList.add('on');
    recall.setAttribute('aria-checked', 'true');
    stars.classList.remove('is-call');
    setStars(0);
  });
})();
