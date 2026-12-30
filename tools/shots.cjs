#!/usr/bin/env node
/* Captures d'écran de la maquette pour relecture.
   node tools/shots.cjs <home|devis|cockpit|atelier|client|all> [--mobile] [--w=1440 --h=900] [--scale=2] [--delay=1800] [--steps=1,2] [--out=dossier] [--file=chemin]
   Les erreurs JavaScript de la page sont listées à la fin. */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const args = process.argv.slice(2);
  const what = args.find((a) => !a.startsWith('--')) || 'all';
  const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
    const [k, v] = a.slice(2).split('=');
    return [k, v === undefined ? true : v];
  }));
  const out = opt.out || process.env.SHOTS_DIR || path.join(__dirname, '..', '.work', 'shots');
  fs.mkdirSync(out, { recursive: true });
  // --file=chemin : capture un autre fichier que index.html (voir build.cjs --out)
  const file = 'file://' + (opt.file ? path.resolve(String(opt.file)) : path.join(__dirname, '..', 'index.html'));
  const viewport = opt.mobile
    ? { width: +(opt.w || 390), height: +(opt.h || 760) }
    : { width: +(opt.w || 1440), height: +(opt.h || 900) };
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: +(opt.scale || (opt.mobile ? 2 : 1)),
    hasTouch: !!opt.mobile,
    isMobile: !!opt.mobile,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  const steps = (p) => (opt.steps ? String(opt.steps).split(',') : Array.from({ length: p === 'atelier' ? 8 : 7 }, (_, i) => i + 1));
  let targets;
  if (what === 'home') targets = ['accueil'];
  else if (what === 'all') targets = ['accueil', ...['devis', 'cockpit', 'atelier', 'client'].flatMap((p) => steps(p).map((s) => `${p}-${s}`))];
  else targets = steps(what).map((s) => `${what}-${s}`);

  for (const t of targets) {
    await page.goto(file + '#' + t);
    await page.reload();
    await page.waitForTimeout(+(opt.delay || 1800));
    const f = path.join(out, `${t}${opt.mobile ? '-m' : ''}.png`);
    await page.screenshot({ path: f });
    console.log(f);
  }
  console.log(errs.length ? 'ERREURS JS :\n' + errs.join('\n') : 'aucune erreur JS');
  await browser.close();
})();
