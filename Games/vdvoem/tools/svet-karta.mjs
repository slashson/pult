// Посчитать свет тестовой площадки заранее: node Games/vdvoem/tools/svet-karta.mjs. Пишет public/svet-karta.bin. Уровень поменялся: запустить снова.
// Если забыть, игра заметит по сумме и посчитает сама, в отдельном потоке и грубее. Со словом quick: как раз так, чтобы посмотреть
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { bake, finish, keyOf, worldOf, FINE, QUICK } from '../public/svet-schet.js'; import { pack } from '../public/svet-karta.js';
const file = fileURLToPath(import.meta.url), root = path.join(path.dirname(file), '..');
if (!isMainThread) { const { world, how, part } = workerData, out = bake(world, how, part); parentPort.postMessage(out); }
else {
  const { makeLevel } = await import('../public/level.js'), stage = await import('../public/stage.js'), place = makeLevel().places.find(p => p.name === 'yard'), how = process.argv.includes('quick') ? QUICK : FINE, world = worldOf(place, s => stage.hue(s, place.real)), key = keyOf(world, how), to = process.env.OUT ?? path.join(root, 'public/svet-karta.bin'), t = Date.now();
  const n = Math.max(1, Math.min(12, os.availableParallelism?.() ?? os.cpus().length)), parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(file, { workerData: { world, how, part: { i, n } } }); w.once('message', ok); w.once('error', no); })));
  const mid = Date.now(), all = finish(world, how, parts), bytes = pack(all, key, how, b => zlib.deflateSync(b, { level: 7 })); fs.writeFileSync(to, bytes);
  console.log(`свет площадки: ${world.boxes.length} ящиков, ${world.lamps.length} ламп, лава ${world.lava.length}, картинка ${all.w}×${all.h}, воздух ${all.air.nx}×${all.air.ny}×${all.air.nz}, ${n} потока, счёт ${((mid - t) / 1000).toFixed(1)} с, всего ${((Date.now() - t) / 1000).toFixed(1)} с, файл ${(bytes.length / 1e6).toFixed(2)} МБ, сумма ${key}`);
}
