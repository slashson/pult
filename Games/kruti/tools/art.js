// Рисует арт для меню тем же кодом, что и игру: node Games/kruti/tools/art.js. Пишет public/art.jpg и public/thumb.jpg
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPult } from '../../../server/app.js';
import { launch } from '../../../tools/lib/chrome.js';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-check-data-')), pult = await createPult({ port: 0, dataDir: data, dev: true, log: () => {} }), chrome = await launch(), base = `http://localhost:${pult.port}`;
try {
  for (const i of [1, 2]) await chrome.page(`${base}/p?dev=${i}`, { width: 390, height: 664, mobile: true });
  const tv = await chrome.page(`${base}/tv?force&play=kruti&phones=2&quick`); await tv.until(() => window.tv?.match?.phase === 'playing', 'начало', 40000);
  for (const [name, w, h, cx, r] of [['art', 1920, 1080, 128, 56], ['thumb', 768, 432, 112, 58]]) {
    const url = await tv.game(async (w, h, cx, r) => {
      const D = await import('./draw.js'), { build } = await import('./ball.js'), { TIERS } = await import('./levels.js'), canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d'), map = build(TIERS[7][0]), a = .42, s = (r - 2.6) * Math.SQRT2 / map.n;
      D.use(c); c.scale(w / 192, w / 192); D.back(192, 108, 3, true); c.translate(cx, 54); c.rotate(a); D.drum(r, map.n, s); c.scale(s, s); c.translate(-map.n / 2, -map.n / 2);
      D.hole(map.exit[0] + .5, map.exit[1] + .5, true, 0); map.gems.forEach(([x, y]) => D.gem(x + .5, y + .5, -a, 0)); for (const g of map.doors) D.door(g, g.color === 1 ? 1 : 0); for (const g of map.segs) if (g.color < 0) D.wall(g);
      D.ball(2.5, 2.35, .44, -a, { happy: false, look: [.6, .8], fast: 1 }); return canvas.toDataURL('image/jpeg', .9);
    }, w, h, cx, r);
    fs.writeFileSync(new URL(`../public/${name}.jpg`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  }
} finally { await chrome.close().catch(e => console.log(e.message)); await pult.close(); fs.rmSync(data, { recursive: true, force: true }); }
process.exit(0);
