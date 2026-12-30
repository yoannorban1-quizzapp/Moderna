#!/usr/bin/env node
/* Non-régression au pixel : compare des captures de la maquette à des captures de référence.

   node tools/regress.cjs ref [--out=.work/ref]                 fabrique les captures de référence
   node tools/regress.cjs cmp [--ref=.work/ref] [--out=.work/cmp]   capture de nouveau et compare

   Options communes
     --file=chemin            autre fichier que index.html (voir build.cjs --out)
     --tailles=1440x900,…     tailles de fenêtre (par défaut celles où l'affichage ne doit pas bouger :
                              1920x1080, 1440x900, 1366x768, 1024x768)
     --ecrans=cockpit,atelier-3,accueil   produits ou écrans (par défaut l'accueil et les 28 écrans)
     --mobile                 contexte tactile de téléphone (hasTouch, isMobile)
     --tol=64                 écart toléré par canal (0 à 255) avant de compter un pixel comme différent
     --pixels=non             ne compare que la géométrie

   Deux contrôles par écran :
     - la GÉOMÉTRIE : la boîte, le texte et le style calculé de chaque élément visible (fichier .json
       à côté de la capture). Comparaison exacte : c'est elle qui fait foi pour la mise en page ;
     - les PIXELS : un pixel compte comme différent au-delà de --tol (64 par défaut, parce que le lissage
       des caractères varie de quelques dizaines de niveaux d'une exécution à l'autre sans que rien n'ait
       bougé). Il attrape ce que la géométrie ne voit pas : image, dégradé, ombre, dessin SVG.
   Les captures sont rendues reproductibles : mouvement réduit, date figée (comptes à rebours et
   horloges immobiles), puis 2,8 s d'attente réelle (--delai=ms) pour laisser finir les minuteries
   d'entrée. Six écrans sont capturés en même temps (--jobs=6).
   « cmp » liste les écrans qui diffèrent (huit écarts de géométrie au plus par écran, --tout pour
   les voir tous), écrit une image des écarts à côté de la capture (…-ecart.png, pixels différents en
   rouge) et sort avec le code 1 s'il y en a. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (mode !== 'ref' && mode !== 'cmp') {
  console.error('usage : node tools/regress.cjs <ref|cmp> [--ref=…] [--out=…] [--file=…] [--tailles=…] [--ecrans=…] [--mobile] [--tol=0]');
  process.exit(2);
}

const root = path.join(__dirname, '..');
const file = 'file://' + (opt.file ? path.resolve(String(opt.file)) : path.join(root, 'index.html'));
const sizes = String(opt.tailles || '1920x1080,1440x900,1366x768,1024x768').split(',').map((s) => s.trim()).filter(Boolean);
const PRODUCTS = ['devis', 'cockpit', 'atelier', 'client'];
const ETAPES = (p) => Array.from({ length: p === 'atelier' ? 8 : 7 }, (_, i) => i + 1);
const ALL = ['accueil', ...PRODUCTS.flatMap((p) => ETAPES(p).map((s) => `${p}-${s}`))];
const targets = opt.ecrans
  ? String(opt.ecrans).split(',').map((s) => s.trim()).filter(Boolean)
    .flatMap((t) => (PRODUCTS.includes(t) ? ETAPES(t).map((s) => `${t}-${s}`) : [t === 'home' ? 'accueil' : t]))
  : ALL;
const refDir = path.resolve(root, String(opt.ref || '.work/ref'));
const outDir = path.resolve(root, String(opt.out || (mode === 'ref' ? '.work/ref' : '.work/cmp')));
const tol = opt.tol === undefined ? 64 : +opt.tol;
const delay = +(opt.delai || 2800), par = Math.max(1, +(opt.jobs || 6));
const name = (size, t) => `${size}${opt.mobile ? '-m' : ''}_${t}.png`;


/* Instantané de géométrie : chaque élément visible de #app, sa boîte, son texte propre et son style calculé.
   Les styles identiques sont mis en commun (table « styles ») pour garder des fichiers légers. */
const SNAP = () => {
  const PROPS = ['color', 'backgroundColor', 'backgroundImage', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing',
    'opacity', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'boxShadow', 'transform', 'zoom', 'textAlign', 'textTransform'];
  const hash = (v) => { let h = 0; for (let i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) | 0; return v.length + ':' + (h >>> 0).toString(36); };
  const styles = [], idx = new Map(), els = [];
  const W = innerWidth, H = innerHeight;
  const walk = (el, p) => {
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })) return;
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.right > -200 && r.bottom > -200 && r.left < W + 200 && r.top < H + 4000) {
      const cs = getComputedStyle(el);
      const tuple = PROPS.map((k) => { const v = cs[k] || ''; return v.length > 48 ? hash(v) : v; }).join('|');
      let si = idx.get(tuple);
      if (si === undefined) { si = styles.length; styles.push(tuple); idx.set(tuple, si); }
      let own = '';
      for (const n of el.childNodes) if (n.nodeType === 3) own += n.nodeValue;
      own = own.replace(/\s+/g, ' ').trim();
      const cls = typeof el.className === 'string' ? el.className : (el.className && el.className.baseVal) || '';
      els.push([p, el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls.trim().split(/\s+/).join('.') : ''),
        +r.x.toFixed(2), +r.y.toFixed(2), +r.width.toFixed(2), +r.height.toFixed(2), si, own.length > 60 ? own.slice(0, 60) + '…' + own.length : own]);
    }
    let i = 0;
    for (const c of el.children) walk(c, p + '/' + (i++));
  };
  const app = document.querySelector('#app');
  if (app) walk(app, '0');
  return { props: PROPS, styles, els, scroll: [document.querySelector('#viewport') ? document.querySelector('#viewport').scrollHeight : 0] };
};

/* Capture toutes les paires taille × écran. Le navigateur est relancé et l'écran repris (trois essais)
   s'il se ferme en cours de route : d'autres outils peuvent partager la machine. */
async function shoot(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const errs = [];
  const jobs = [];
  for (const size of sizes) for (const t of targets) jobs.push([size, t]);
  let browser = null, launching = null, ctxs = new Map();
  const live = async () => {
    if (browser && browser.isConnected()) return browser;
    if (!launching) {
      launching = chromium.launch().then((b) => { browser = b; ctxs = new Map(); launching = null; return b; });
    }
    return launching;
  };
  const ctxOf = async (size) => {
    const b = await live();
    if (!ctxs.has(size)) {
      const [w, h] = size.split('x').map(Number);
      ctxs.set(size, b.newContext({
        viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce',
        hasTouch: !!opt.mobile, isMobile: !!opt.mobile,
      }));
    }
    return ctxs.get(size);
  };
  const one = async ([size, t]) => {
    const ctx = await ctxOf(size);
    const page = await ctx.newPage(); // une page neuve par écran : aucun état gardé d'un écran à l'autre
    const mine = [];
    // (l'erreur « reading 'controller' » vient de l'horloge figée de Playwright, pas de la maquette)
    page.on('pageerror', (e) => { if (!/reading 'controller'/.test(e.message)) mine.push(`${size} ${t} : ${e.message}`); });
    // la date est figée (comptes à rebours et horloges immobiles), les minuteries tournent en temps réel
    try {
      await page.clock.setFixedTime(new Date('2026-06-01T10:00:00'));
      await page.goto(file + '#' + t);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(delay);
      const snap = JSON.stringify(await page.evaluate(SNAP));
      await page.screenshot({ path: path.join(dir, name(size, t)) });
      fs.writeFileSync(path.join(dir, name(size, t).replace(/\.png$/, '.json')), snap);
    } finally {
      await page.close().catch(() => {}); // un essai manqué ne laisse pas sa page ouverte
    }
    errs.push(...mine);
  };
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(par, jobs.length) }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      for (let essai = 1; ; essai++) {
        try { await one(job); break; } catch (e) {
          // machine chargée : l'horloge figée de Playwright ou le navigateur peuvent manquer un appel ; six essais, de plus en plus espacés
          if (essai >= 6) throw e;
          if (browser && !browser.isConnected()) browser = null;
          await new Promise((r) => setTimeout(r, 800 * essai));
        }
      }
    }
  }));
  if (browser && browser.isConnected()) await browser.close();
  return errs;
}

/* Écarts de géométrie entre deux instantanés : liste de phrases courtes. */
function geoDiff(A, B) {
  const out = [];
  const key = (e) => e[0];
  const ma = new Map(A.els.map((e) => [key(e), e])), mb = new Map(B.els.map((e) => [key(e), e]));
  for (const [k, a] of ma) {
    const b = mb.get(k);
    if (!b) { out.push(`disparu : ${a[1]} (${a[2]},${a[3]} ${a[4]}×${a[5]}) « ${a[7]} »`); continue; }
    if (a[1] !== b[1]) out.push(`${a[1]} → ${b[1]} : élément différent au même rang`);
    const d = [2, 3, 4, 5].some((i) => Math.abs(a[i] - b[i]) > 0.05);
    if (d) out.push(`${b[1]} : boîte ${a[2]},${a[3]} ${a[4]}×${a[5]} → ${b[2]},${b[3]} ${b[4]}×${b[5]}`);
    if (a[7] !== b[7]) out.push(`${b[1]} : texte « ${a[7]} » → « ${b[7]} »`);
    const sa = A.styles[a[6]], sb = B.styles[b[6]];
    if (sa !== sb) {
      const pa = sa.split('|'), pb = sb.split('|');
      const ch = A.props.map((p, i) => (pa[i] !== pb[i] ? `${p} ${pa[i]} → ${pb[i]}` : null)).filter(Boolean);
      out.push(`${b[1]} : style ${ch.join(' ; ')}`);
    }
  }
  for (const [k, b] of mb) if (!ma.has(k)) out.push(`apparu : ${b[1]} (${b[2]},${b[3]} ${b[4]}×${b[5]}) « ${b[7]} »`);
  if (A.scroll[0] !== B.scroll[0]) out.push(`hauteur de défilement de la zone d'affichage : ${A.scroll[0]} → ${B.scroll[0]}`);
  return out;
}

(async () => {
  const errs = await shoot(outDir);
  if (mode === 'ref') {
    console.log(`${sizes.length * targets.length} capture(s) de référence dans ${outDir}`);
    if (errs.length) console.log('ERREURS JS :\n' + errs.join('\n'));
    return;
  }
  const browser = await chromium.launch();
  // comparaison dans une page : deux images dessinées sur un canevas, pixels comptés
  const page = await browser.newPage();
  let bad = 0, missing = 0;
  for (const size of sizes) for (const t of targets) {
    const a = path.join(refDir, name(size, t)), b = path.join(outDir, name(size, t));
    if (!fs.existsSync(a)) { console.log(`ABSENT ${size} ${t} : pas de référence (${a})`); missing++; continue; }
    const ja = a.replace(/\.png$/, '.json'), jb = b.replace(/\.png$/, '.json');
    const geo = fs.existsSync(ja) && fs.existsSync(jb) ? geoDiff(JSON.parse(fs.readFileSync(ja, 'utf8')), JSON.parse(fs.readFileSync(jb, 'utf8'))) : ['pas d\'instantané de géométrie dans la référence'];
    const r = opt.pixels === 'non' ? { n: 0 } : await page.evaluate(async ({ A, B, tol }) => {
      const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
      const [ia, ib] = await Promise.all([load(A), load(B)]);
      if (ia.width !== ib.width || ia.height !== ib.height) return { n: -1, why: `tailles ${ia.width}x${ia.height} et ${ib.width}x${ib.height}` };
      const w = ia.width, h = ia.height;
      const mk = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x; };
      const xa = mk(ia), xb = mk(ib), da = xa.getImageData(0, 0, w, h).data, db = xb.getImageData(0, 0, w, h).data;
      const out = xb.getImageData(0, 0, w, h), od = out.data;
      let n = 0, max = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
        if (d > tol) {
          n++; if (d > max) max = d;
          const p = i / 4, x = p % w, y = (p - x) / w;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          od[i] = 255; od[i + 1] = 0; od[i + 2] = 0; od[i + 3] = 255;
        } else { od[i] = od[i] * 0.25; od[i + 1] = od[i + 1] * 0.25; od[i + 2] = od[i + 2] * 0.25; }
      }
      let png = null;
      if (n) { xb.putImageData(out, 0, 0); png = xb.canvas.toDataURL('image/png'); }
      return { n, max, pct: +(100 * n / (w * h)).toFixed(3), box: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null, png };
    }, {
      A: 'data:image/png;base64,' + fs.readFileSync(a).toString('base64'),
      B: 'data:image/png;base64,' + fs.readFileSync(b).toString('base64'),
      tol,
    });
    if (r.n === 0 && !geo.length) { console.log(`OK     ${size} ${t}`); continue; }
    bad++;
    if (geo.length) {
      console.log(`ÉCART  ${size} ${t} : géométrie, ${geo.length} écart(s)`);
      for (const g of (opt.tout ? geo : geo.slice(0, 8))) console.log('         ' + g);
      if (!opt.tout && geo.length > 8) console.log(`         … et ${geo.length - 8} autre(s) (--tout pour les voir)`);
    }
    if (r.n < 0) { console.log(`ÉCART  ${size} ${t} : ${r.why}`); continue; }
    if (r.n > 0) {
      const diff = b.replace(/\.png$/, '-ecart.png');
      fs.writeFileSync(diff, Buffer.from(r.png.split(',')[1], 'base64'));
      console.log(`ÉCART  ${size} ${t} : pixels, ${r.n} px (${r.pct} %), écart max ${r.max}, zone x${r.box[0]} y${r.box[1]} ${r.box[2]}×${r.box[3]} → ${diff}`);
    }
  }
  await browser.close();
  if (errs.length) console.log('ERREURS JS :\n' + errs.join('\n'));
  console.log(bad || missing ? `${bad} écran(s) différent(s), ${missing} sans référence, sur ${sizes.length * targets.length}` : `aucun écart sur ${sizes.length * targets.length} capture(s)`);
  process.exit(bad || missing ? 1 : 0);
})();
