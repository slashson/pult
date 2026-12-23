// Стоят ли оба на ездящих полках и роботах, если ничего не нажимать, и доезжает ли прищепка с двумя
import { LEVELS } from '../public/levels.js'; import { createSim, step, moverAt, robotAt, T } from '../public/sim.js';
const idle = [{ x: 0 }, { x: 0 }];
LEVELS.forEach((make, n) => {
  const level = make();
  for (const [kind, list] of [['полка', level.movers], ['робот', level.robots]]) list.forEach((m, i) => {
    const s = createSim(level), at = () => kind === 'полка' ? moverAt(m, s.t) : [robotAt(m, s.t).x, robotAt(m, s.t).y], [x, y] = at(), w = m.w ?? 150;
    s.chasing = false; Object.assign(s.socks[0], { x: x + w * .3, y, on: null }); Object.assign(s.socks[1], { x: x + w * .7, y, on: null }); let off = 0;
    for (let f = 0; f < 900; f++) { step(level, s, idle); if (s.falls || s.socks.some(a => Math.abs(a.y - at()[1]) > 3)) off++; }
    console.log(`${n + 1} ${kind} ${i + 1}: ${off > 2 ? `НЕ ДЕРЖИТ, кадров ${off}, падений ${s.falls}` : 'держит'}`);
  });
  // На каждой полке и роботе можно вцепиться и прыгнуть
  for (const [kind, list, shift] of [['полка', level.movers, 0], ['робот', level.robots, level.movers.length]]) list.forEach((m, i) => {
    const on = [0, 1].map(who => {
      const s = createSim(level), w = m.w ?? 150, p = kind === 'полка' ? moverAt(m, 0) : [robotAt(m, 0).x, robotAt(m, 0).y], act = more => [0, 1].map(k => k === who ? { x: 0, ...more } : { x: 0 }), a = s.socks[who];
      s.socks.forEach((q, k) => Object.assign(q, { x: p[0] + w * (k ? .7 : .3), y: p[1], on: null }));
      for (let f = 0; f < 20; f++) step(level, s, idle); const rides = a.on === shift + i;
      for (let f = 0; f < 10; f++) step(level, s, act({ hold: true })); const grip = a.grip;
      for (let f = 0; f < 10; f++) step(level, s, idle); const y = a.y; let top = y; for (let f = 0; f < 40; f++) { step(level, s, act({ jump: f < 3 })); top = Math.min(top, a.y); }
      return rides && grip && y - top > 120;
    });
    if (!on.every(Boolean)) process.exitCode = 1; console.log(`${n + 1} ${kind} ${i + 1}: ${on.every(Boolean) ? 'прыжок и хват работают' : 'НЕТ ПРЫЖКА ИЛИ ХВАТА ' + on}`);
  });
  level.hooks.forEach((h, i) => { if (!h.period) return; const s = createSim(level); let worst = 0; Object.assign(s.socks[0], { x: h.x, y: h.y + 62, hook: i }); Object.assign(s.socks[1], { x: h.x, y: h.y + 62 + 300, on: null }); for (let f = 0; f < h.period * 30; f++) { step(level, s, [{ x: 0, hold: true }, { x: 0 }]); worst = Math.max(worst, Math.hypot(s.socks[0].x - s.socks[1].x, s.socks[0].y - s.socks[1].y)); if (s.falls) break; } console.log(`${n + 1} прищепка ${i + 1}: падений ${s.falls}, нитка до ${worst.toFixed(0)}, нижний на x ${(s.socks[1].x / T).toFixed(1)}`); });
});
