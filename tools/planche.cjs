#!/usr/bin/env node
/* Planche-contact : toutes les captures d'un dossier sur une seule image, pour une relecture d'ensemble.

   node tools/planche.cjs <dossier de captures> <sortie.png> [--colonnes=5] [--largeur=400] [--suffixe=-m]

   Le dossier est celui de tools/shots.cjs (accueil.png, devis-1.png … client-7.png ; suffixe -m en --mobile). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (pos.length < 2) { console.error('usage : node tools/planche.cjs <dossier> <sortie.png> [--colonnes=5] [--largeur=400] [--suffixe=-m]'); process.exit(2); }
const dir = path.resolve(pos[0]), out = path.resolve(pos[1]);
const cols = +(opt.colonnes || 5), tw = +(opt.largeur || 400), suffix = opt.suffixe === true ? '' : String(opt.suffixe || '');

(async () => {
  const order = ['accueil', ...['devis', 'cockpit', 'atelier', 'client'].flatMap((p) => Array.from({ length: p === 'atelier' ? 8 : 7 }, (_, i) => i + 1).map((s) => `${p}-${s}`))];
  let files = order.map((n) => [n, path.join(dir, n + suffix + '.png')]).filter(([, f]) => fs.existsSync(f));
  // dossier quelconque : toutes ses images, par ordre de nom
  if (!files.length) files = fs.readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort().map((f) => [f.replace(/\.png$/i, ''), path.join(dir, f)]);
  if (!files.length) { console.error('aucune capture dans ' + dir); process.exit(1); }
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#111;font:600 14px system-ui,sans-serif;color:#fff}
.g{display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:10px;padding:10px}
figure{margin:0;position:relative}img{width:100%;display:block;border:1px solid #333}
figcaption{position:absolute;left:6px;top:6px;background:#d11;color:#fff;padding:2px 8px;border-radius:4px}</style>
<div class="g">${files.map(([n, f]) => `<figure><img src="file://${f}"><figcaption>${n}</figcaption></figure>`).join('')}</div>`;
  const tmp = out.replace(/\.png$/i, '') + '.html';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(tmp, html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: cols * (tw + 10) + 10, height: 800 } });
  await page.goto('file://' + tmp, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  fs.unlinkSync(tmp);
  console.log(out);
})();
