#!/usr/bin/env node
/* Lisibilité : taille réelle des caractères affichés, écran par écran, une fois le zoom et l'échelle appliqués.

   node tools/lisibilite.cjs <largeur> <hauteur> [--ecrans=cockpit,atelier-3] [--mobile] [--seuil=11]
                             [--detail] [--file=chemin] [--json]

     --ecrans   produits ou écrans (par défaut cockpit et atelier, les deux produits denses)
     --mobile   contexte tactile de téléphone (hasTouch, isMobile)
     --seuil    taille minimale voulue, en px (11 par défaut) ; le code de sortie vaut 1 si un écran
                montre des caractères plus petits
     --detail   liste les textes sous le seuil (taille, extrait, sélecteur), les plus petits d'abord
     --file     autre fichier que index.html
     --json     sortie JSON

   Pour chaque écran : échelle de l'appareil, part des caractères visibles sous le seuil et sous 9 px,
   plus petite taille, hauteur de défilement de la zone d'affichage, débordement horizontal éventuel. */
const { chromium } = require('playwright');
const path = require('path');

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const w = +pos[0], h = +pos[1];
if (!w || !h) { console.error('usage : node tools/lisibilite.cjs <largeur> <hauteur> [--ecrans=…] [--mobile] [--seuil=11] [--detail] [--file=…] [--json]'); process.exit(2); }
const file = 'file://' + (opt.file ? path.resolve(String(opt.file)) : path.join(__dirname, '..', 'index.html'));
const PRODUCTS = ['devis', 'cockpit', 'atelier', 'client'];
const ETAPES = (p) => Array.from({ length: p === 'atelier' ? 8 : 7 }, (_, i) => i + 1);
const targets = String(opt.ecrans || 'cockpit,atelier').split(',').map((s) => s.trim()).filter(Boolean)
  .flatMap((t) => (PRODUCTS.includes(t) ? ETAPES(t).map((s) => `${t}-${s}`) : [t === 'home' ? 'accueil' : t]));
const seuil = +(opt.seuil || 11);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!opt.mobile, isMobile: !!opt.mobile, reducedMotion: 'reduce' });
  const rows = [];
  for (const t of targets) {
    const page = await ctx.newPage();
    await page.goto(file + '#' + t);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1600);
    const r = await page.evaluate(({ seuil }) => {
      const root = document.querySelector('.screen.is-active') || document.querySelector('#home');
      if (!root) return null;
      const sel = (el) => {
        const parts = [];
        for (let n = el; n && n !== root && parts.length < 4; n = n.parentElement) {
          parts.unshift(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.classList.length ? '.' + Array.from(n.classList).slice(0, 2).join('.') : ''));
        }
        return parts.join(' > ');
      };
      // échelle exacte d'un élément : produit des zoom et des transform de ses ancêtres. Le rapport
      // « boîte rendue / offsetWidth » est faux de 1 % dès que la largeur réelle est fractionnaire
      // (78,53 px rendus pour 79 px arrondis) : il faisait passer 11 px pour 10,9.
      const memo = new Map();
      const scaleOf = (el) => {
        if (!el || el.nodeType !== 1) return 1;
        if (memo.has(el)) return memo.get(el);
        const cs = getComputedStyle(el);
        let k = 1;
        const z = parseFloat(cs.zoom);
        if (isFinite(z) && z > 0) k *= z;
        if (cs.transform && cs.transform !== 'none') {
          const m = new DOMMatrixReadOnly(cs.transform);
          const d = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
          if (isFinite(d) && d > 0) k *= d;
        }
        k *= scaleOf(el.parentElement);
        memo.set(el, k);
        return k;
      };
      // texte réservé aux lecteurs d'écran (boîte de 1 px rognée) : présent dans la page, jamais affiché
      const vu = new Map();
      const masque = (el) => {
        if (!el || el === root || el.nodeType !== 1) return false;
        if (vu.has(el)) return vu.get(el);
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const m = /inset\(50%/.test(cs.clipPath) || /rect\(0px,? 0px,? 0px,? 0px\)/.test(cs.clip)
          || (r.width <= 2 && r.height <= 2 && cs.overflow !== 'visible') || masque(el.parentElement);
        vu.set(el, m);
        return m;
      };
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n, tot = 0, sous = 0, sous9 = 0, min = 999;
      const petits = [];
      while ((n = tw.nextNode())) {
        const txt = n.nodeValue.replace(/\s+/g, ' ').trim();
        if (!txt) continue;
        const el = n.parentElement;
        if (!el || (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) || masque(el)) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        const rc = rg.getBoundingClientRect();
        if (!rc.width || !rc.height) continue;
        const cs = getComputedStyle(el);
        // dans un SVG, la matrice vers l'écran (elle porte déjà le viewBox, les zoom et les transform)
        let k = 1;
        if (el instanceof SVGElement && el.getScreenCTM) { const m = el.getScreenCTM(); if (m) k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }
        else k = scaleOf(el);
        if (!isFinite(k) || k <= 0) k = 1;
        const fs = parseFloat(cs.fontSize) * k;
        const len = txt.replace(/\s/g, '').length;
        tot += len;
        if (fs < seuil - 0.05) { sous += len; petits.push({ px: +fs.toFixed(1), texte: txt.slice(0, 60), ou: sel(el) }); }
        if (fs < 8.95) sous9 += len;
        if (fs < min) min = fs;
      }
      const dev = document.querySelector('.device.is-on');
      const v = document.querySelector('#viewport');
      const inPlayer = document.querySelector('#app').dataset.view === 'player';
      const box = inPlayer && v ? v : document.scrollingElement;
      petits.sort((a, b) => a.px - b.px);
      return {
        car: tot, sous: tot ? Math.round(100 * sous / tot) : 0, sous9: tot ? Math.round(100 * sous9 / tot) : 0,
        min: +min.toFixed(1), echelle: inPlayer && dev && dev.offsetWidth ? +(dev.getBoundingClientRect().width / dev.offsetWidth).toFixed(2) : 1,
        defile: box.scrollHeight + '/' + box.clientHeight, deborde: box.scrollWidth > box.clientWidth + 1 ? box.scrollWidth - box.clientWidth : 0,
        petits,
      };
    }, { seuil });
    rows.push({ ecran: t, ...r });
    await page.close();
  }
  await browser.close();
  if (opt.json) console.log(JSON.stringify({ fenetre: `${w}x${h}`, seuil, ecrans: rows }, null, 1));
  else {
    console.log(`Fenêtre ${w}×${h}${opt.mobile ? ' (tactile)' : ''} · seuil ${seuil} px`);
    for (const r of rows) {
      console.log(`${r.ecran.padEnd(10)} ×${String(r.echelle).padEnd(4)} sous ${seuil} px : ${String(r.sous).padStart(3)} %   sous 9 px : ${String(r.sous9).padStart(3)} %   plus petit : ${String(r.min).padStart(4)} px   défile ${r.defile}${r.deborde ? '   DÉBORDE de ' + r.deborde + ' px en largeur' : ''}`);
      if (opt.detail) for (const p of r.petits.slice(0, 40)) console.log(`      ${String(p.px).padStart(4)} px  « ${p.texte} »  ${p.ou}`);
    }
  }
  process.exit(rows.some((r) => r.sous > 0 || r.deborde) ? 1 : 0);
})();
