#!/usr/bin/env node
/* Assemble src/* en un seul fichier index.html autonome (aucune requête externe, fonctionne hors ligne). */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const src = path.join(root, 'src');
const read = (p) => { try { return fs.readFileSync(path.join(src, p), 'utf8'); } catch { return ''; } };

/* Les commentaires restent dans src/ : ce sont des notes de travail, elles n'ont pas à partir dans le fichier que l'on remet
   (un cinquième du texte). Chaque langage est lu caractère par caractère : ce qui ressemble à un commentaire dans une chaîne,
   une url(), un gabarit `…` ou une expression régulière n'en est pas un. */
const sansCommentairesHtml = (s) => s.replace(/<!--(?!__)[\s\S]*?-->/g, '').replace(/\n[ \t]*(?=\n)/g, '');
function sansCommentairesCss(s) {
  // chaîne, url(…) ou commentaire : seul le troisième s'en va
  return s.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\((?:[^)"'\\]|\\[\s\S])*\)|\/\*[\s\S]*?\*\//g, (m) => (m.startsWith('/*') ? '' : m))
    .replace(/\n[ \t]*(?=\n)/g, '');
}
function sansCommentairesJs(s) {
  let out = '', i = 0;
  const gabarits = []; // profondeur d'accolades de chaque ${…} ouvert
  const avantRegex = () => { // une barre oblique ouvre-t-elle une expression régulière ici ?
    const t = out.trimEnd();
    return !t || /[(,=:[!&|?{};+\-*%~^<>]$/.test(t) || /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do)$/.test(t);
  };
  const gabarit = () => { // de la position courante à la fin du gabarit, ou à son prochain ${
    while (i < s.length) {
      if (s[i] === '\\') { out += s.slice(i, i + 2); i += 2; continue; }
      if (s[i] === '`') { out += '`'; i++; return; }
      if (s[i] === '$' && s[i + 1] === '{') { out += '${'; i += 2; gabarits.push(0); return; }
      out += s[i++];
    }
  };
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (c === '/' && d === '/') { while (i < s.length && s[i] !== '\n') i++; out = out.replace(/[ \t]+$/, ''); continue; }
    if (c === '/' && d === '*') {
      const fin = s.indexOf('*/', i + 2) + 2, saut = s.slice(i, fin).includes('\n');
      out = out.replace(/[ \t]+$/, '') + (saut ? '\n' : ' '); i = fin; continue;
    }
    if (c === '"' || c === "'") { let j = i + 1; while (s[j] !== c) j += s[j] === '\\' ? 2 : 1; out += s.slice(i, j + 1); i = j + 1; continue; }
    if (c === '`') { out += c; i++; gabarit(); continue; }
    if (c === '/' && avantRegex()) {
      let j = i + 1, classe = false;
      while (classe || s[j] !== '/') { if (s[j] === '\\') j++; else if (s[j] === '[') classe = true; else if (s[j] === ']') classe = false; j++; }
      out += s.slice(i, j + 1); i = j + 1; continue;
    }
    if (gabarits.length) {
      if (c === '{') gabarits[gabarits.length - 1]++;
      if (c === '}' && gabarits[gabarits.length - 1]-- === 0) { gabarits.pop(); out += c; i++; gabarit(); continue; }
    }
    if (c === '\n' && /\n[ \t]*$/.test(out)) { out = out.replace(/[ \t]*$/, ''); i++; continue; } // lignes vides laissées par un commentaire
    out += c; i++;
  }
  return out;
}

const PRODUCTS = ['devis', 'cockpit', 'atelier', 'client'];
const NB_ECRANS = { devis: 7, cockpit: 7, atelier: 8, client: 7 };
// Polices de la charte Modena (Gulzar pour les titres, Outfit pour le texte) + une mono pour plaques et codes
const FONTS = [
  ['Gulzar', 'normal', '400', 'gulzar.woff2'],
  ['Outfit', 'normal', '200 700', 'outfit.woff2'],
  ['Geist Mono', 'normal', '400 600', 'geist-mono.woff2'],
];

let fontCss = '';
for (const [family, style, weight, file] of FONTS) {
  const p = path.join(src, 'fonts', file);
  if (!fs.existsSync(p)) { console.warn('! police absente :', file); continue; }
  const b64 = fs.readFileSync(p).toString('base64');
  fontCss += `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}\n`;
}

const placeholder = (p) => Array.from({ length: NB_ECRANS[p] }, (_, i) =>
  `<section class="screen" data-product="${p}" data-step="${i + 1}" data-title="Écran ${i + 1}" data-goulot="" data-effet=""><div class="todo">Écran ${i + 1} · en construction</div></section>`
).join('\n');

// Photos de src/img → variable --img-<nom> (image embarquée) et classe .photo-<nom> (image de fond)
let photoCss = '';
let photoVars = '';
const imgDir = path.join(src, 'img');
if (fs.existsSync(imgDir)) {
  for (const f of fs.readdirSync(imgDir).sort()) {
    const m = /^([a-z0-9-]+)\.(jpe?g|png|webp)$/i.exec(f);
    if (!m) continue;
    const ext = m[2].toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const b64 = fs.readFileSync(path.join(imgDir, f)).toString('base64');
    photoVars += `--img-${m[1]}:url(data:${mime};base64,${b64});`;
    photoCss += `.photo-${m[1]}{background-image:var(--img-${m[1]});background-size:cover;background-position:center}\n`;
  }
}
if (photoVars) photoCss = `:root{${photoVars}}\n` + photoCss;

// Fichiers d'un produit : css/<produit>.css, puis ses compléments css/<produit>.<suite>.css dans l'ordre des noms
// (cockpit.lecture-0.css, cockpit.lecture-1.css…), pour qu'une mise en page se range à part sans grossir la feuille principale.
// Même règle pour les scripts : js/<produit>.js, puis js/<produit>.<suite>.js (atelier.parc-1-calcul.js…)
const extras = (p, ext) => fs.readdirSync(path.join(src, ext))
  .filter((f) => f.startsWith(p + '.') && f.endsWith('.' + ext) && f !== `${p}.${ext}`)
  .sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
const css = [fontCss, sansCommentairesCss(read('css/base.css')), photoCss, ...PRODUCTS.flatMap((p) => [`${p}.css`, ...extras(p, 'css')].map((f) => sansCommentairesCss(read(`css/${f}`))))].join('\n');
const js = [read('js/core.js'), ...PRODUCTS.flatMap((p) => [`${p}.js`, ...extras(p, 'js')].map((f) => read(`js/${f}`)))].map(sansCommentairesJs).concat('MO.boot();').join('\n;\n');

const parts = {
  '/*__CSS__*/': css,
  '/*__JS__*/': js,
  '<!--__ICONS__-->': sansCommentairesHtml(read('icons.svg')),
  '<!--__HOME__-->': sansCommentairesHtml(read('screens/home.html')),
  // emblème Modena, 180 × 180 : icône d'onglet et d'écran d'accueil du téléphone
  __ICONE__: 'data:image/png;base64,' + fs.readFileSync(path.join(src, 'icone.png')).toString('base64'),
};
for (const p of PRODUCTS) parts[`<!--__SCREENS:${p}__-->`] = sansCommentairesHtml(read(`screens/${p}.html`)) || placeholder(p);

let html = sansCommentairesHtml(read('shell.html'));
for (const [k, v] of Object.entries(parts)) {
  if (!html.includes(k)) console.warn('! repère absent du shell :', k);
  html = html.split(k).join(v);
}

// Vérifications
for (const p of PRODUCTS) {
  const n = (parts[`<!--__SCREENS:${p}__-->`].match(/<section[^>]*class="screen"/g) || []).length;
  if (n !== NB_ECRANS[p]) console.warn(`! ${p} : ${n} écran(s) au lieu de ${NB_ECRANS[p]}`);
}
if (/<\/script/i.test(js)) console.warn('! "</script" trouvé dans le JS : à échapper');
const ext = html.match(/(?:src|href)="https?:\/\/[^"]+"/g);
if (ext) console.warn('! ressources externes :', [...new Set(ext)].join(', '));

// --out=chemin : écrit ailleurs que index.html (utile pour tester un produit sans gêner les autres)
const outArg = process.argv.find((a) => a.startsWith('--out='));
const outFile = outArg ? path.resolve(root, outArg.slice(6)) : path.join(root, 'index.html');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
console.log(`${path.relative(root, outFile)} écrit : ${(html.length / 1024).toFixed(0)} Ko`);
