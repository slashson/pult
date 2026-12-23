// Новая физика по одной: каждая вертушка, канатка, тостер, качели, кубик, печенье. node tools/physics.mjs
import { LEVELS } from '../public/levels.js'; import { createSim, step, clone, shot, hookAt, T, H } from '../public/sim.js';
const N = [{ x: 0 }, { x: 0 }]; let bad = 0; const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${text}`); };
const lands = (level, s, aim, hold) => { // долетели ли оба до места или до следующей прищепки
  for (let f = 0; f < 200; f++) { step(level, s, [{ x: 0, hold }, { x: 0, hold }]); if (s.dead) return 'упали'; if (s.won) return 'долетели'; if (hold && s.socks.some(a => a.hook >= 0)) return 'схватили'; if (!hold && s.socks.every(a => a.on !== null)) return s.socks.every(a => Math.abs(a.x - aim[0]) < 5 * T) ? 'долетели' : `мимо ${(s.socks[0].x / T).toFixed(1)}`; } return 'висят'; };
LEVELS.forEach((make, n) => {
  const level = make(), name = `${n + 1} ${level.title}`;
  level.hooks.forEach((h, i) => {
    if (!h.spin) return; const next = level.hooks.findIndex(q => Math.abs(q.x - h.aim[0]) < 2 && Math.abs(q.y + 62 - h.aim[1]) < 2) >= 0;
    for (const x of [1, -1]) {
      const s = createSim(level), [hx, hy] = hookAt(level, s, i); s.flood = level.flood ? 1e6 : null; level.flood && (level.flood.from = -1e6); Object.assign(s.socks[0], { x: hx, y: hy + 62, hook: i, on: null }); Object.assign(s.socks[1], { x: hx + 6 * x, y: hy + 300, on: null });
      const go = [{ x: 0, hold: true }, { x }]; let full = 0, ready = 0, all = 0, stuck = 0; const ends = {};
      for (let f = 0; f < 420; f++) { step(level, s, go); if (s.dead) { say(false, `${name}: на вертушке ${i} упали`); return; } if (!full && Math.abs(s.socks[1].om) > 4) full = f; if (f > 240) { all++; const q = shot(level, s); if (q?.ready) { ready++; if (f % 3 === 0) { const z = clone(s); step(level, z, [{ x: 0 }, { x }]); const e = lands(level, z, h.aim, next); ends[e] = (ends[e] ?? 0) + 1; } } } }
      const good = Object.keys(ends).every(k => k === 'долетели' || k === 'схватили') && ready > all * .15 && full;
      say(good, `${name}: вертушка ${i}, вести ${x > 0 ? 'вправо' : 'влево'}: разгон ${(full / 60).toFixed(1)} с, окно ${(ready / all * 100).toFixed(0)} % круга, ${JSON.stringify(ends)}`);
    }
  });
  level.hooks.forEach((h, i) => { if (!h.ride) return; const s = createSim(level); Object.assign(s.socks[0], { x: h.x, y: h.y + 62, hook: i, on: null }); Object.assign(s.socks[1], { x: h.x - 60, y: h.y + 280, on: null }); let t = 0; while (s.rides[i].k < 1 && t++ < 900 && s.socks[0].hook === i && !s.dead) step(level, s, [{ x: 0, hold: true }, { x: 0 }]); const how = s.dead ? 'нижний задел булавки, нужно прыгать' : h.aim ? lands(level, s, h.aim, true) : 'приехали'; console.log(`${name}: канатка ${i}, ${(t / 60).toFixed(1)} с, ${how}`); });
  level.toasters.forEach((q, i) => { const s = createSim(level); s.socks.forEach((a, k) => Object.assign(a, { x: q.x + (k ? 40 : -40), y: q.y - 2, on: null })); let t = 0, fly = false; while (!fly && t++ < 200) fly = step(level, s, N).some(e => e.name === 'toast'); const next = level.hooks.some(h => Math.abs(h.x - q.aim[0]) < 2); const e = lands(level, s, q.aim, next); say(fly && (e === 'долетели' || e === 'схватили'), `${name}: тостер ${i}, выстрел через ${(t / 60).toFixed(1)} с, ${e}`); });
  level.saws.forEach((q, i) => { const s = createSim(level), [a, b] = s.socks; Object.assign(a, { x: q.x + 120, y: q.y - 5, on: null }); Object.assign(b, { x: q.x - 110, y: q.y - 200, on: null }); let top = 1e9; for (let f = 0; f < 90; f++) { step(level, s, N); top = Math.min(top, s.socks[0].y); } say(q.y - top > 4.3 * T, `${name}: качели ${i} подбросили на ${((q.y - top) / T).toFixed(1)} клетки`); });
  if (level.crates.length) { const s = createSim(level), c = s.crates[0], x = c.x; Object.assign(s.socks[0], { x: x - 90 }); Object.assign(s.socks[1], { x: x - 150 }); for (let f = 0; f < 60; f++) step(level, s, [{ x: 1 }, { x: 1 }]); say(c.x - x > 60, `${name}: кубик сдвинули на ${((c.x - x) / T).toFixed(1)} клетки за секунду`); }
});
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
