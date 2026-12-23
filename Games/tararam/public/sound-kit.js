// Набор заготовок: просит рабочие потоки посчитать нужное, самое нужное первым. Нет потоков: считает сам, по одной за кадр.
import { bake } from './sound-bake.js';

export function createKit(context) {
  const have = {}, sr = context.sampleRate, asked = new Set(), waiting = []; let queue = [], crew = [], alone = false, began = 0, finished = 0;
  const buffer = data => { const b = context.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; };
  function put(name, zones) {
    if (name === 'hall' || name === 'room') { const b = context.createBuffer(2, zones[0].data.length, sr); zones.forEach((z, i) => b.copyToChannel(z.data, i)); have[name] = b; }
    else have[name] = zones.map(z => ({ midi: z.midi, buffer: buffer(z.data) }));
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].names.every(n => have[n])) waiting.splice(i, 1)[0].done();
  }
  function hire() {
    if (alone) return; const size = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
    try {
      while (crew.length < size && crew.length < queue.length + crew.filter(w => w.job).length) {
        const w = new Worker(new URL('./sound-worker.js', import.meta.url), { type: 'module' }), man = { w, job: null }; crew.push(man);
        w.onmessage = ({ data: { name, zones, error } }) => { man.job = null; if (error) { console.warn(`Звук «${name}»: ${error}`); put(name, [{ midi: 60, data: new Float32Array(64) }]); } else put(name, zones); next(man); };
        w.onerror = () => { alone = true; for (const m of crew) { if (m.job) queue.unshift(m.job); m.w.terminate(); } crew = []; }; next(man);
      }
    } catch { alone = true; }
  }
  function next(man) {
    const name = queue.shift(); if (name) { man.job = name; man.w.postMessage({ name, sr }); return; }
    man.w.terminate(); crew = crew.filter(m => m !== man); if (!crew.length) finished = performance.now();
  }
  return {
    get: name => have[name],
    // Нужны эти: вперёд очереди, если first
    want(names, first = false) {
      if (!began) began = performance.now(); const fresh = names.filter((n, i) => names.indexOf(n) === i && !have[n] && (!asked.has(n) || first && queue.includes(n))); if (!fresh.length) return;
      fresh.forEach(n => asked.add(n)); queue = first ? [...fresh, ...queue.filter(n => !fresh.includes(n))] : [...queue, ...fresh]; hire();
    },
    when(names) { return new Promise(done => { if (names.every(n => have[n])) done(); else waiting.push({ names, done }); }); },
    step() { if (alone && queue.length) { const name = queue.shift(); put(name, bake(name, sr)); finished = performance.now(); } },
    get left() { return queue.length + crew.filter(m => m.job).length; }, get spent() { return Math.max(0, finished - began); },
    get bytes() { return Object.values(have).flat().reduce((a, z) => a + (z.buffer ?? z).length * 4 * (z.buffer ? 1 : 2), 0); },
  };
}
