// Посчитать свет стола заранее: node Games/vdvoem/tools/stol-karta.mjs, в контейнере. Пишет public/stol-karta.bin. Поменялся стол (stol.js) или свет (stol-plan.js): запустить снова.
// Со словом quick: грубо и быстро, для примерки
// Считаем два раза, с гирляндой и без: разница это и есть свет гирлянды, она лежит отдельно, и в игре лампочки могут дышать
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as S from './stol-schet.mjs'; import { pack } from '../public/svet-karta.js'; import { HOW, ROOM_SKY, keyOf, worldOf } from '../public/stol-plan.js';
const file = fileURLToPath(import.meta.url), root = path.join(path.dirname(file), '..'), lum = (a, i) => a[i] * .35 + a[i + 1] * .5 + a[i + 2] * .15;
if (!isMainThread) { Object.assign(S.SKY, ROOM_SKY); const { world, how, part } = workerData; parentPort.postMessage([true, false].map(on => S.bake(on ? world : { ...world, lamps: [] }, how, part))); }
else {
  const { makeLevel } = await import('../public/level.js'), { world } = worldOf(makeLevel().places.find(p => p.solids.some(s => s.part === 'skatert'))), key = keyOf(world), quick = process.argv.includes('quick'), how = quick ? { ...HOW, rays: 32, soft: 6, bounce: 20, passes: 1, air: { step: HOW.air.step, rays: 24 } } : HOW, t = Date.now();
  Object.assign(S.SKY, ROOM_SKY); const n = Math.max(1, Math.min(12, os.availableParallelism())), parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(file, { workerData: { world, how, part: { i, n } } }); w.once('message', ok); w.once('error', no); })));
  const [all, dark] = [0, 1].map(k => S.finish(world, how, parts.map(p => p[k])));
  for (let i = 0; i < all.light.length; i += 4) { const a = Math.max(0, lum(all.light, i) - lum(dark.light, i)); for (let k = 0; k < 3; k++) all.light[i + k] = dark.light[i + k]; all.light[i + 3] = a; }
  for (let i = 0; i < all.up.length; i += 4) { const u = Math.max(0, lum(all.up, i) - lum(dark.up, i)), d = Math.max(0, lum(all.down, i) - lum(dark.down, i)); all.hot.set([0, (u - d) / 2, 0, (u + d) / 2], i); } all.up = dark.up; all.down = dark.down;
  const bytes = pack(all, key, how, b => zlib.deflateSync(b, { level: 8 })); fs.writeFileSync(path.join(root, 'public/stol-karta.bin'), bytes);
  console.log(`свет стола: ${world.boxes.length} ящиков, ${world.lamps.length} лампочек, картинка ${all.w}×${all.h}, воздух ${all.air.nx}×${all.air.ny}×${all.air.nz}, ${((Date.now() - t) / 1000).toFixed(0)} с, файл ${(bytes.length / 1e6).toFixed(2)} МБ, сумма ${key}`);
}
