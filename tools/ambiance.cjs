#!/usr/bin/env node
/* Fabrique les fonds d'ambiance placés derrière le verre, à partir de la photo du tunnel de lumière
   (src/img/cabine.jpg). L'image est floutée une fois pour toutes ici : à l'écran, les cartes en verre
   n'ont donc pas besoin de flouter l'arrière-plan elles-mêmes.

   node tools/ambiance.cjs            → écrit src/img/amb-ink.jpg et src/img/amb-paper.jpg
   node tools/ambiance.cjs --apercu=dossier   → écrit aussi des PNG de contrôle dans ce dossier */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src/img/cabine.jpg');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };

/* Chaque fond : taille de sortie, réglages de la photo, puis voiles dégradés par-dessus. */
const FONDS = {
  // Encre : la salle éteinte, la lumière du tunnel au fond. Sert à la page et au Cockpit.
  'amb-ink': {
    w: 960, h: 600, base: '#050506', blur: 11, filter: 'saturate(0) brightness(.9) contrast(1.3)', grain: 2,
    crop: { x: 0, y: 0, w: 1, h: .92 },
    veils: [
      { type: 'radial', cx: .5, cy: .1, r: .9, stops: [[0, 'rgba(5,5,6,.12)'], [.38, 'rgba(5,5,6,.6)'], [1, 'rgba(5,5,6,.94)']] },
      { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, 'rgba(5,5,6,.1)'], [.45, 'rgba(5,5,6,.5)'], [1, 'rgba(5,5,6,.86)']] },
    ],
    q: .9,
  },
  // Papier : le même tunnel, allumé. Sert aux deux applications côté client.
  'amb-paper': {
    w: 360, h: 720, base: '#ECEEF1', blur: 8, filter: 'saturate(0) brightness(1.04) contrast(1.22)', grain: 2,
    crop: { x: .28, y: 0, w: .44, h: 1 },
    veils: [
      { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, 'rgba(244,245,248,.4)'], [.55, 'rgba(238,240,244,.36)'], [1, 'rgba(226,229,234,.5)']] },
    ],
    q: .9,
  },
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const data = 'data:image/jpeg;base64,' + fs.readFileSync(SRC).toString('base64');
  const out = await p.evaluate(async ({ data, FONDS }) => {
    const img = new Image(); img.src = data; await img.decode();
    const res = {};
    for (const [name, f] of Object.entries(FONDS)) {
      const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
      const g = c.getContext('2d');
      g.fillStyle = f.base; g.fillRect(0, 0, f.w, f.h);
      // photo recadrée, floutée ; on déborde pour que le flou ne ramène pas de bord transparent
      const sx = f.crop.x * img.width, sy = f.crop.y * img.height, sw = f.crop.w * img.width, sh = f.crop.h * img.height;
      const m = f.blur * 3;
      g.filter = `blur(${f.blur}px) ${f.filter}`;
      g.drawImage(img, sx, sy, sw, sh, -m, -m, f.w + 2 * m, f.h + 2 * m);
      g.filter = 'none';
      for (const v of f.veils) {
        let gr;
        if (v.type === 'radial') gr = g.createRadialGradient(v.cx * f.w, v.cy * f.h, 0, v.cx * f.w, v.cy * f.h, v.r * Math.max(f.w, f.h));
        else gr = g.createLinearGradient(v.x0 * f.w, v.y0 * f.h, v.x1 * f.w, v.y1 * f.h);
        v.stops.forEach(([o, col]) => gr.addColorStop(o, col));
        g.fillStyle = gr; g.fillRect(0, 0, f.w, f.h);
      }
      // grain très léger : évite les marches d'escalier dans les dégradés sombres une fois compressés
      const id = g.getImageData(0, 0, f.w, f.h); const d = id.data;
      for (let i = 0; i < d.length; i += 4) { const n = Math.round((Math.random() - .5) * f.grain); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(id, 0, 0);
      res[name] = { jpg: c.toDataURL('image/jpeg', f.q), png: c.toDataURL('image/png') };
    }
    return res;
  }, { data, FONDS });
  await b.close();
  const apercu = arg('apercu');
  for (const [name, r] of Object.entries(out)) {
    const jpg = Buffer.from(r.jpg.split(',')[1], 'base64');
    fs.writeFileSync(path.join(ROOT, 'src/img', name + '.jpg'), jpg);
    console.log(name + '.jpg : ' + (jpg.length / 1024).toFixed(1) + ' Ko');
    if (apercu) { fs.mkdirSync(apercu, { recursive: true }); fs.writeFileSync(path.join(apercu, name + '.png'), Buffer.from(r.png.split(',')[1], 'base64')); }
  }
})();
