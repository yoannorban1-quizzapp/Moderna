/* Modena OS · Espace Client (produit 04) : interactions locales des 7 écrans.
   Tout est remis à l'état de départ à chaque entrée d'écran (la maquette se rejoue).
   Rien n'est lu dans MO.state : le dossier de Camille suit le parcours de référence
   (dépôt jeudi 17 déc. à 9 h 00, essais de teinte lundi 21, restitution mardi 22 à partir de 17 h 30). */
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
  /* Après un geste au doigt ou à la souris, le curseur rend le focus : les flèches, Échap et 1/2/3 reviennent au lecteur. */
  var unfocus = function (el) { if (document.activeElement === el) el.blur(); };

  /* Un seul bouton actif dans un groupe (segments, radios). */
  function pick(group, btn) {
    $$('button', group).forEach(function (b) {
      var is = b === btn;
      b.classList.toggle('on', is);
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(is));
      if (b.hasAttribute('aria-checked')) b.setAttribute('aria-checked', String(is));
    });
  }

  /* ---------- Feuilles (tiroirs bas), messages éphémères déclaratifs ---------- */
  function closeSheets(host) {
    $$('.ec-sheet.on, .ec-scrim.on, .ec-lb.on', host || document).forEach(function (n) { n.classList.remove('on'); });
  }
  function openSheet(id) {
    var sh = document.getElementById(id);
    if (!sh) return;
    var host = sh.closest('.screen');
    closeSheets(host);
    sh.classList.add('on');
    var sc = $('.ec-scrim', host);
    if (sc) sc.classList.add('on');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-ec-open],[data-ec-close],[data-ec-toast]') : null;
    if (!t || !t.closest('.screen[data-product="client"]')) return;
    if (t.hasAttribute('data-ec-open')) openSheet(t.getAttribute('data-ec-open'));
    else if (t.hasAttribute('data-ec-close')) closeSheets(t.closest('.screen'));
    if (t.hasAttribute('data-ec-toast')) MO.toast(icon('i-check') + t.getAttribute('data-ec-toast'));
  });
  document.addEventListener('keydown', function (e) {
    var cur = MO.current;
    if (cur.product !== P) return;
    var el = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && el && el.matches && el.matches('[data-ec-toast]:not(button)')) {
      e.preventDefault();
      el.click();
      return;
    }
    var host = scr(cur.step);
    /* voile plein écran (photo agrandie, paiement reçu) : il n'a qu'un bouton, le Tab y reste */
    var veil = e.key === 'Tab' && host && $('.ec-lb.on, .ec-paid.on', host);
    if (veil) { e.preventDefault(); $('button', veil).focus(); return; }
    if (e.key !== 'Escape') return;
    if (!host || !$('.ec-sheet.on, .ec-lb.on', host)) return;
    e.stopPropagation();
    e.preventDefault();
    closeSheets(host);
    /* la photo refermée rend le focus à sa vignette, sans faire défiler la liste */
    if (host === s2 && lbFrom) { lbFrom.focus({ preventScroll: true }); lbFrom = null; }
  }, true);
  MO.onLeave(P, '*', function (el) { closeSheets(el); });

  /* =========================================================================
     1 · Accueil : questions rapides à Sarah D., responsable du garage
     ========================================================================= */
  var chat = $('#ec-chat'), quick = $('#ec-chat-quick');
  var CHAT0 = chat ? chat.innerHTML : '';
  var ANSWERS = {
    visite: 'Avec plaisir, et c\'est le bon moment : vos essais de teinte sont prêts. Choisissez votre heure dans l\'onglet Teinte. Nous sommes au 17 rue Pierre Curie, ouverts de 9 h à 19 h.',
    paiement: 'Quand vous voulez : en ligne dès maintenant, ou à la restitution. Le montant est celui de votre devis, plus le supplément de 186' + NB + '€ si vous l\'acceptez.',
    report: 'Oui, jusqu\'à la veille au soir, dans l\'onglet Restitution. Votre 911 vous attend à l\'atelier à partir de mardi, 17 h 30.'
  };
  function bubble(cls, html) {
    var p = document.createElement('p');
    p.className = cls;
    p.innerHTML = html;
    chat.appendChild(p);
    chat.scrollTop = chat.scrollHeight;
    return p;
  }
  on(quick, 'click', function (e) {
    var b = e.target.closest('button[data-q]');
    var a = b && ANSWERS[b.getAttribute('data-q')];
    if (!a) return;
    b.hidden = true;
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
  MO.onEnter(P, 1, function () {
    chat.innerHTML = CHAT0;
    $$('button', quick).forEach(function (b) { b.hidden = false; });
  });

  /* =========================================================================
     2 · Suivi : photo agrandie, défilement jusqu'à l'étape en cours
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
      lbPhoto.className = 'ec-lb-photo ' + (t.getAttribute('data-shot') || 'shot');
      lbPhoto.innerHTML = t.innerHTML;
      $$('.shot-tag', lbPhoto).forEach(function (n) { n.remove(); });
      $('#ec-lb-cap').textContent = t.getAttribute('data-cap') || '';
      $('#ec-lb-by').textContent = t.getAttribute('data-by') || '';
      lb.classList.add('on');
      /* le focus suit la photo (bouton Fermer), puis revient à sa vignette */
      lbFrom = t;
      lbKbd = e.detail === 0; /* ouverte au clavier (Entrée, Espace) */
      $('.ec-lb-x', lb).focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('#ec-lb')) {
      lb.classList.remove('on');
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
  MO.onEnter(P, 2, function (el) {
    lb.classList.remove('on');
    lbFrom = null;
    if (s2Top) { s2Top = false; return; }
    var body = $('.m-body', el), now = $('.is-now', el);
    if (!body || !now) return;
    MO.later(function () {
      var ref = now.previousElementSibling || now;
      var d = (ref.getBoundingClientRect().top - body.getBoundingClientRect().top) / scaleOf(body);
      scrollTo(body, Math.max(0, body.scrollTop + d - 6));
    }, 900);
  });

  /* =========================================================================
     3 · Teinte : lumière du rendu, projection d'une autre teinte
     ========================================================================= */
  var s3 = scr(3), stage = $('#ec-stage'), stageCar = $('.ec-stage-car', s3), sheenEl = $('.ec-sheen', s3);
  var s3root = $('.m', s3) || s3;
  var lights = $('#ec-lights'), paints = $('#ec-paints');
  var tName = $('#ec-tint-name'), tCode = $('#ec-tint-code'), tSub = $('#ec-tint-sub');
  var tDevis = $('#ec-tint-devis'), tReset = $('#ec-paint-reset'), flag = $('#ec-proj-flag');
  var ORIGIN = '#C9C6BD', SUB0 = tSub.textContent;

  function sheen() {
    if (!sheenEl) return;
    sheenEl.classList.remove('run');
    void sheenEl.getBoundingClientRect();
    sheenEl.classList.add('run');
  }
  function setLight(l) {
    stage.setAttribute('data-light', l);
    pick(lights, $('button[data-light="' + l + '"]', lights));
  }
  function setPaint(btn, quiet) {
    var c = btn.getAttribute('data-paint'), sim = c.toUpperCase() !== ORIGIN;
    pick(paints, btn);
    if (sim) stageCar.style.setProperty('--paint', c); else stageCar.style.removeProperty('--paint');
    /* le halo d'ambiance de l'écran (jeton --tint de base.css) prend la teinte projetée : tout le verre la reflète */
    if (sim) s3root.style.setProperty('--tint', c); else s3root.style.removeProperty('--tint');
    tName.textContent = btn.getAttribute('data-name');
    tCode.hidden = sim;
    tSub.textContent = sim ? 'Simulation sur votre 911. Votre réparation reste en Craie M9A.' : SUB0;
    tDevis.hidden = !sim;
    tReset.hidden = !sim;
    stage.classList.toggle('is-sim', sim);
    flag.className = sim ? 'chip' : 'chip chip--ok';
    flag.innerHTML = sim ? icon('i-eye') + 'Simulation' : icon('i-check') + 'Teinte réelle';
    if (!quiet) sheen();
  }
  on(lights, 'click', function (e) {
    var b = e.target.closest('button[data-light]');
    if (b) setLight(b.getAttribute('data-light'));
  });
  on(paints, 'click', function (e) {
    var b = e.target.closest('button[data-paint]');
    if (b) setPaint(b);
  });
  on(tReset, 'click', function () { setPaint($('button', paints)); });
  on(tDevis, 'click', function () { MO.toast(icon('i-check') + 'Demande transmise à Sarah. Devis sous 24' + NB + 'h.'); });
  on($('#ec-tint-ok'), 'click', function () { MO.toast(icon('i-check') + 'Validation du sam. 19' + NB + 'déc. jointe au dossier'); });
  MO.onEnter(P, 3, function () {
    setLight('atelier');
    setPaint($('button', paints), true);
    MO.later(sheen, 650);
  });
  MO.onLeave(P, 3, function () { s3root.style.removeProperty('--tint'); });

  /* =========================================================================
     4 · Supplément : glisser pour accepter
     ========================================================================= */
  var slide = $('#ec-slide'), slideL = $('#ec-slide-label'), callme = $('#ec-callme');
  var supDone = $('#ec-sup-done'), supChip = $('#ec-sup-chip'), supBody = $('#ec-sup-body'), supSigned = $('#ec-sup-signed');
  var CHIP0 = supChip.innerHTML, LABEL0 = slideL.textContent;
  var accepted = false, drag = null;

  function slideMax() { return Math.max(0, slide.clientWidth - 56); }
  function setX(x) {
    var m = slideMax();
    slide.style.setProperty('--x', x + 'px');
    slide.style.setProperty('--k', m ? (x / m).toFixed(3) : '0');
    slide.setAttribute('aria-valuenow', String(m ? Math.round(100 * x / m) : 0));
  }
  function accept() {
    if (accepted) return;
    accepted = true;
    drag = null;
    slide.classList.remove('is-drag');
    slide.classList.add('is-done');
    setX(slideMax());
    slideL.textContent = 'Supplément accepté';
    MO.later(function () {
      slide.hidden = true;
      callme.hidden = true;
      supDone.hidden = false;
      supSigned.hidden = false;
      supChip.className = 'chip chip--ok';
      supChip.innerHTML = icon('i-check') + 'Accepté';
      var r = document.createElement('div');
      r.className = 'ec-msg ec-msg-reply';
      r.innerHTML = '<span class="avatar">KB</span><div class="ec-bubble"><p class="ec-typing"><i></i><i></i><i></i></p></div>';
      supBody.appendChild(r);
      scrollTo(supBody, supBody.scrollHeight);
      MO.later(function () {
        $('.ec-bubble', r).innerHTML = '<p class="ec-msg-meta">Karim B. <span>à l\'instant</span></p>' +
          '<p>Merci, c\'est noté. La pièce arrive demain à 9' + NB + 'h. Votre livraison reste fixée à mardi, 17' + NB + 'h' + NB + '30.</p>';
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
  on(slide, 'pointerup', function () {
    unfocus(slide);
    if (!drag) return;
    var d = drag;
    drag = null;
    slide.classList.remove('is-drag');
    /* un simple clic, ou un glissé au-delà de 60 % : accord donné */
    if (!d.moved || d.x > slideMax() * 0.6) accept(); else setX(0);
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
  on(callme, 'click', function () { MO.toast(icon('i-phone') + 'C\'est noté. Karim vous appelle avant 10' + NB + 'h' + NB + '30.'); });
  MO.onEnter(P, 4, function () {
    accepted = false;
    drag = null;
    slide.hidden = false;
    slide.classList.remove('is-done', 'is-drag');
    setX(0);
    slideL.textContent = LABEL0;
    callme.hidden = false;
    supDone.hidden = true;
    supSigned.hidden = true;
    supChip.className = 'chip chip--warn';
    supChip.innerHTML = CHIP0;
    $$('.ec-msg-reply', supBody).forEach(function (n) { n.remove(); });
  });

  /* =========================================================================
     5 · Restitution : mode, créneau, paiement
     ========================================================================= */
  var modes = $('#ec-modes'), days = $('#ec-days'), slots = $('#ec-slots'), methods = $('#ec-methods');
  var payBtn = $('#ec-paybtn'), payL = $('#ec-paybtn-l'), payNote = $('#ec-pay-note'), paid = $('#ec-paid');
  var TOTAL = '2' + NNB + '151,00' + NB + '€';
  var DAY = { mar: 'Mardi 22 déc.', mer: 'Mercredi 23 déc.' };
  var PAY = {
    mobile: { label: 'Payer ' + TOTAL, amount: TOTAL, sub: 'Facture ajoutée à vos documents',
      note: 'Paiement sécurisé. Votre facture arrive aussitôt dans vos documents.' },
    carte: { label: 'Payer ' + TOTAL + ' par carte', amount: TOTAL, sub: 'Facture ajoutée à vos documents',
      note: 'Carte bancaire, paiement sécurisé. Reçu immédiat dans vos documents.' },
    x3: { label: 'Payer 717,00' + NB + '€ aujourd\'hui', amount: '717,00' + NB + '€', sub: '1re échéance sur 3 · facture dans vos documents',
      note: '3 échéances de 717,00' + NB + '€' + NB + ': aujourd\'hui, le 21 janvier et le 21 février.' }
  };
  var st5 = { mode: 'atelier', day: 'mar', slot: null, method: 'mobile', busy: false };

  function apply5() {
    var jockey = st5.mode === 'jockey';
    pick(modes, $('button[data-mode="' + st5.mode + '"]', modes));
    pick(days, $('button[data-day="' + st5.day + '"]', days));
    pick(methods, $('button[data-method="' + st5.method + '"]', methods));
    $$('.ec-slot', slots).forEach(function (b) {
      b.hidden = b.getAttribute('data-day') !== st5.day;
      b.classList.toggle('on', b === st5.slot);
    });
    $('#ec-place-t').textContent = jockey ? 'Chez vous, à Neuilly-sur-Seine' : 'Modena Courbevoie';
    $('#ec-place-s').textContent = jockey
      ? 'Le jockey vous prévient 20' + NB + 'minutes avant son arrivée.'
      : '17 rue Pierre Curie, 92400 Courbevoie · lundi au samedi, 9' + NB + 'h à 19' + NB + 'h';
    payL.textContent = PAY[st5.method].label;
    payNote.textContent = PAY[st5.method].note;
  }
  on(modes, 'click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (b) { st5.mode = b.getAttribute('data-mode'); apply5(); }
  });
  on(days, 'click', function (e) {
    var b = e.target.closest('button[data-day]');
    if (!b) return;
    st5.day = b.getAttribute('data-day');
    st5.slot = $('.ec-slot[data-day="' + st5.day + '"]', slots);
    apply5();
  });
  on(slots, 'click', function (e) {
    var b = e.target.closest('.ec-slot');
    if (b) { st5.slot = b; apply5(); }
  });
  on(methods, 'click', function (e) {
    var b = e.target.closest('button[data-method]');
    if (b) { st5.method = b.getAttribute('data-method'); apply5(); }
  });
  on(payBtn, 'click', function () {
    if (st5.busy) return;
    st5.busy = true;
    payBtn.classList.add('is-busy');
    payL.textContent = 'Paiement en cours…';
    MO.later(function () {
      var p = PAY[st5.method], jockey = st5.mode === 'jockey';
      $('#ec-paid-amount').textContent = p.amount;
      $('#ec-paid-sub').textContent = p.sub;
      $('#ec-paid-when').textContent = DAY[st5.day] + ' à ' + st5.slot.textContent;
      $('#ec-paid-where').textContent = jockey
        ? 'Livraison chez vous, à Neuilly-sur-Seine. Le jockey vous prévient 20' + NB + 'minutes avant.'
        : 'Modena Courbevoie, 17 rue Pierre Curie. Vos clés vous attendent.';
      paid.classList.add('on');
      paid.scrollTop = 0;
      /* le focus passe sur « Continuer », au-dessus du voile, sans le faire défiler : la coche et le titre restent en haut */
      $('[data-go="next"]', paid).focus({ preventScroll: true });
      payBtn.classList.remove('is-busy');
      payL.textContent = p.label;
      st5.busy = false;
    }, 1100);
  });
  MO.onEnter(P, 5, function () {
    st5 = { mode: 'atelier', day: 'mar', slot: $('.ec-slot[data-day="mar"]', slots), method: 'mobile', busy: false };
    paid.classList.remove('on');
    payBtn.classList.remove('is-busy');
    apply5();
  });

  /* =========================================================================
     6 · Remise des clés : comparateur avant / après, signature du PV
     ========================================================================= */
  var ba = $('#ec-ba'), baHandle = $('#ec-ba-handle');
  var baDrag = false, baTok = 0;

  function setP(p) {
    p = Math.max(4, Math.min(96, p));
    ba.style.setProperty('--ec-p', p.toFixed(2) + '%');
    baHandle.setAttribute('aria-valuenow', String(Math.round(p)));
    baHandle.setAttribute('aria-valuetext', Math.round(p) + ' % avant, ' + (100 - Math.round(p)) + ' % après');
  }
  function getP() { return parseFloat(ba.style.getPropertyValue('--ec-p')) || 36; }
  function baStop() { baTok++; ba.classList.remove('is-auto'); }
  function baFrom(e) { var r = ba.getBoundingClientRect(); if (r.width) setP(100 * (e.clientX - r.left) / r.width); }
  on(ba, 'pointerdown', function (e) {
    baStop();
    baDrag = true;
    baFrom(e);
    try { ba.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
  });
  on(ba, 'pointermove', function (e) { if (baDrag) baFrom(e); });
  on(ba, 'pointerup', function () { baDrag = false; unfocus(baHandle); });
  on(ba, 'pointercancel', function () { baDrag = false; unfocus(baHandle); });
  on(baHandle, 'keydown', function (e) {
    var d = { ArrowLeft: -6, ArrowDown: -6, ArrowRight: 6, ArrowUp: 6 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); baStop(); setP(4); }
    else if (e.key === 'End') { e.preventDefault(); baStop(); setP(96); }
    else if (d) { e.preventDefault(); baStop(); setP(getP() + d); }
  });

  var cv = $('#ec-sign'), signBox = $('#ec-sign-box'), pv = $('#ec-pv'), pvCta = $('#ec-pv-cta'), pvCtaL = $('#ec-pv-cta-l');
  var CTA0 = pvCtaL.textContent;
  var ctx = null, cvW = 0, cvH = 0, ink = false, signed = false, last = null, sigTok = 0, sigBusy = false;
  /* Signature type, en courbes de Bézier dans une boîte 300 × 90 : [départ, segments cubiques] */
  var SIG = [
    { m: [66, 28], c: [[58, 14, 36, 16, 32, 40], [29, 58, 44, 68, 60, 58], [70, 52, 76, 42, 82, 44], [74, 44, 72, 60, 80, 60],
      [88, 60, 88, 46, 86, 44], [86, 54, 90, 62, 96, 58], [102, 54, 102, 46, 104, 46], [106, 46, 104, 60, 108, 58],
      [112, 50, 114, 44, 118, 46], [122, 48, 118, 60, 124, 58], [130, 52, 132, 44, 136, 46], [138, 50, 136, 60, 142, 58],
      [150, 54, 158, 30, 156, 20], [154, 12, 148, 40, 152, 58], [156, 62, 166, 34, 166, 22], [166, 12, 158, 42, 164, 58],
      [170, 62, 180, 52, 184, 48], [190, 44, 182, 40, 180, 48], [178, 58, 196, 62, 214, 52], [236, 40, 256, 44, 276, 34]] },
    { m: [112, 76], c: [[150, 70, 212, 74, 270, 65]] }
  ];

  function sizeCanvas() {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return false;
    /* redimensionner vide le canevas : un tracé commencé est recopié à la nouvelle taille (rotation, fenêtre) */
    var old = null;
    if (ink && cv.width && cv.height) {
      old = document.createElement('canvas');
      old.width = cv.width;
      old.height = cv.height;
      old.getContext('2d').drawImage(cv, 0, 0);
    }
    var k = Math.min(4, (window.devicePixelRatio || 1) * Math.max(1, scaleOf(cv)));
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    cvW = w;
    cvH = h;
    ctx = cv.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (old) ctx.drawImage(old, 0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    var col = window.getComputedStyle(cv).color || '#000';
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    return true;
  }
  function resetSign() {
    sigTok++;
    sigBusy = false;
    ink = false;
    signed = false;
    last = null;
    sizeCanvas();
    signBox.classList.remove('has-ink');
    pv.classList.remove('is-signed');
    pvCta.removeAttribute('data-go');
    pvCtaL.textContent = CTA0;
  }
  function sigPoints() {
    var s = Math.min(cvW / 300, cvH / 90), ox = (cvW - 300 * s) / 2, oy = (cvH - 90 * s) / 2, out = [];
    SIG.forEach(function (st) {
      var p0 = st.m;
      out.push([ox + p0[0] * s, oy + p0[1] * s, 1]);
      st.c.forEach(function (c) {
        for (var i = 1; i <= 10; i++) {
          var t = i / 10, u = 1 - t;
          var x = u * u * u * p0[0] + 3 * u * u * t * c[0] + 3 * u * t * t * c[2] + t * t * t * c[4];
          var y = u * u * u * p0[1] + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5];
          out.push([ox + x * s, oy + y * s, 0]);
        }
        p0 = [c[4], c[5]];
      });
    });
    return out;
  }
  function autoSign(done) {
    if (!sizeCanvas()) { if (done) done(); return; }
    var tok = ++sigTok, pts = sigPoints(), i = 0;
    ink = true;
    signBox.classList.add('has-ink');
    var draw = function (n) {
      var end = Math.min(pts.length, i + n), j = i;
      ctx.beginPath();
      if (j > 0 && !pts[j][2]) ctx.moveTo(pts[j - 1][0], pts[j - 1][1]);
      for (; j < end; j++) {
        if (pts[j][2]) ctx.moveTo(pts[j][0], pts[j][1]); else ctx.lineTo(pts[j][0], pts[j][1]);
      }
      ctx.stroke();
      i = end;
    };
    if (reduced()) { draw(pts.length); if (done) done(); return; }
    var id = MO.every(function () {
      if (tok !== sigTok) { clearInterval(id); return; }
      draw(5);
      if (i >= pts.length) { clearInterval(id); if (done) done(); }
    }, 16);
  }
  function finalize() {
    if (signed) return;
    signed = true;
    sigBusy = false;
    pv.classList.add('is-signed');
    pvCtaL.textContent = 'Continuer';
    MO.toast(icon('i-check') + 'PV signé. Une copie est dans vos documents.');
    /* posé après coup : le clic en cours ne doit pas déjà changer d'écran */
    MO.later(function () { pvCta.setAttribute('data-go', 'next'); }, 80);
  }
  var pt = function (e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * cvW / r.width, y: (e.clientY - r.top) * cvH / r.height };
  };
  on(cv, 'pointerdown', function (e) {
    if (signed || sigBusy) return;
    if (!ctx || cv.clientWidth !== cvW) { if (!sizeCanvas()) return; }
    e.preventDefault();
    last = pt(e);
    ink = true;
    signBox.classList.add('has-ink');
    ctx.beginPath();
    ctx.arc(last.x, last.y, 1.1, 0, Math.PI * 2);
    ctx.fill();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
  });
  on(cv, 'pointermove', function (e) {
    if (!last) return;
    var p = pt(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
  });
  on(cv, 'pointerup', function () { last = null; });
  on(cv, 'pointercancel', function () { last = null; });
  on($('#ec-sign-clear'), 'click', function () { if (!signed) resetSign(); });
  on(pvCta, 'click', function () {
    if (signed || sigBusy) return;
    if (ink) { finalize(); return; }
    sigBusy = true;
    autoSign(finalize);
  });
  MO.onEnter(P, 6, function () {
    baStop();
    baDrag = false;
    setP(36);
    resetSign();
    if (reduced()) return;
    var tok = baTok;
    ba.classList.add('is-auto');
    [[600, 12], [1400, 84], [2200, 36]].forEach(function (s) {
      MO.later(function () { if (tok === baTok) setP(s[1]); }, s[0]);
    });
    MO.later(function () { if (tok === baTok) ba.classList.remove('is-auto'); }, 3000);
  });

  /* =========================================================================
     7 · Avis, parrainage, rappel
     ========================================================================= */
  var stars = $('#ec-stars'), starsL = $('#ec-stars-l'), review = $('#ec-review'), pub = $('#ec-publish'), recall = $('#ec-recall');
  var REVIEW0 = review.value, PUB0 = pub.innerHTML;
  var NOTES = ['', 'À revoir', 'Décevant', 'Correct', 'Très bien', 'Parfait'];
  var published = false;

  function setStars(n) {
    $$('button[data-star]', stars).forEach(function (b) {
      var k = +b.getAttribute('data-star');
      b.classList.toggle('on', k <= n);
      b.setAttribute('aria-checked', String(k === n));
    });
    starsL.textContent = NOTES[n] || '';
  }
  on(stars, 'click', function (e) {
    var b = e.target.closest('button[data-star]');
    if (b && !published) setStars(+b.getAttribute('data-star'));
  });
  on(pub, 'click', function () {
    if (published) return;
    published = true;
    review.readOnly = true;
    pub.classList.remove('btn--primary');
    pub.classList.add('is-done');
    pub.innerHTML = icon('i-check') + '<span>Avis publié. Merci, Camille.</span>';
    MO.toast(icon('i-star') + 'Merci. Votre avis est en ligne.');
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
    MO.toast(icon(is ? 'i-bell' : 'i-x') + (is ? 'Rappel programmé pour décembre 2027' : 'Rappel désactivé'));
  });
  MO.onEnter(P, 7, function () {
    published = false;
    review.readOnly = false;
    review.value = REVIEW0;
    pub.classList.add('btn--primary');
    pub.classList.remove('is-done');
    pub.innerHTML = PUB0;
    recall.classList.add('on');
    recall.setAttribute('aria-checked', 'true');
    setStars(5);
  });
})();
