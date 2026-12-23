// Путь прыжка, парения, батута, снаряда и пружины: считает настоящая физика на пустом полигоне, поэтому ноты ложатся точно на полёт.
import { createSim, DT } from './sim.js';
import { N, T } from './numbers.js';

const cache = new Map();
const FAR = 60 * T;
// how: 'jump' | 'boing' | 'boingPlukh' | 'shot' | 'drum' | 'stomp' | 'wall'. Вернёт [{ x, y, t }] подошв от места отрыва, y вниз плюс
export function flight(what = {}) {
  const { how = 'jump', glide = false, stick = 1, power = 5, dir = 0, bac = 0, run = null, plukh = false, wind = null } = typeof what === 'string' ? { how: what } : what;
  const key = JSON.stringify([how, glide, stick, power, dir, bac, run?.bpm, plukh, wind]); if (cache.has(key)) return cache.get(key);
  const level = { bpm: run?.bpm ?? 120, bounds: { x0: -FAR, y0: -FAR, x1: FAR * 3, y1: FAR }, start: { x: how === 'jump' ? -700 : 0, y: 0 }, solids: [{ pts: [[-FAR, how === 'drum' ? 44 : 0], [6, how === 'drum' ? 44 : 0], [6, FAR * 2], [-FAR, FAR * 2]], mat: 'main' }], ledges: [], zones: [], chase: null, run: run && { ...run, from: -700, beats: 1e4 }, things: how === 'drum' ? [{ id: 'd', type: 'drum', x: 0, y: 44, w: 120, power, dir }] : [] };
  if (how === 'wall') level.things.push({ id: 'w', type: 'wall', x: -60, y: 0, w: 60, h: 1200, hard: true });
  if (wind) level.things.push({ id: 'v', type: 'wind', x: wind.c * T, y: 4 * T, w: wind.w * T, h: (wind.top + 4) * T, force: wind.force });
  const sim = createSim(level, { heroes: how === 'jump' || how === 'drum' || how === 'wall' ? 1 : 2 }), [h, pal] = sim.heroes, me = { x: run ? 0 : stick, hold: 0 }, other = { x: 0, hold: 0 }, out = [];
  const go = more => { sim.step(DT, [{ ...me, ...more }, other]); };
  if (how === 'jump') { for (let i = 0; i < 400 && h.x < (run ? 0 : -6); i++) go(); go({ up: 1 }); }
  else if (how === 'shot') {
    Object.assign(h, { x: 0, y: 0 }); Object.assign(pal, { x: -90, y: 0, face: 1 }); other.hold = 2; h.x = -90; pal.x = 0;
    for (let i = 0; i < 60; i++) sim.step(DT, [{ x: 0, hold: 0 }, other]); sim.step(DT, [{ x: 0, hold: 0, side: 1 }, other]);
  }
  else if (how === 'drum' || how === 'wall') {
    Object.assign(h, { x: 0, y: how === 'drum' ? -60 : -300, ground: false, vy: 300, vx: how === 'drum' ? stick * N.run : 0 });
    if (how === 'wall') { h.x = -2; go({ up: 1 }); } else { if (plukh) go({ down: 1 }); for (let i = 0; i < 90 && h.vy >= 0; i++) { h.x = 0; go(); } }
  }
  else {
    other.hold = 2; Object.assign(pal, { x: 0, y: 0 });
    for (let i = 0; i < 60; i++) { Object.assign(h, { x: 0, y: -200, vy: 300, vx: 0, ground: false, met: 9 }); sim.step(DT, [{ x: 0 }, other]); }
    if (how === 'boingPlukh') go({ down: 1 });
    for (let i = 0; i < 90 && h.vy >= 0; i++) { h.x = 0; h.vx = stick * N.run; go(); }
  }
  const body = how === 'shot' ? pal : h, x0 = body.x, y0 = how === 'drum' ? 44 : how === 'wall' ? body.y : 0; // у барабана считаем от земли, на которой он стоит
  if (run && how !== 'jump') sim.run = { ...sim.run, from: body.x - body.off - sim.run.speed * 60 / run.bpm * sim.beat }; // оторвался ровно на своей доле
  let t = 0; me.hold = glide ? 2 : 0;
  for (let i = 0; i < 1200 && body.y < 30 * T && body.pose !== 'bubble'; i++) {
    out.push({ x: body.x - x0, y: body.y - y0, t, vy: body.vy });
    const hit = bac && Math.abs(t - bac) < DT * .6 ? { side: 1 } : {}; go(hit); t += DT;
    if (body.ground && i > 3) { out.push({ x: body.x - x0, y: body.y - y0, t, vy: 0 }); break; }
  }
  cache.set(key, out); return out;
}
// Обрезать там, где путь на спуске проходит высоту drop (клетки, вверх плюс)
export const until = (path, drop = 0) => {
  const top = path.reduce((n, p, i) => p.y < path[n].y ? i : n, 0), i = path.findIndex((p, n) => n > Math.max(4, top) && p.vy > 0 && p.y >= -drop * T); // после самой высокой точки: ветер может поднять дважды
  return i < 0 ? path : path.slice(0, i + 1);
};
export const reach = (how, drop = 0) => { const p = until(flight(how), drop).at(-1); return { cells: p.x / T, time: p.t }; };
export const highest = how => Math.max(...flight(how).map(p => -p.y)) / T;
// Точки пути ровно на половинках доли: в беге собранные ноты складываются в мелодию. from: с какой доли пути
export function inBeat(path, bps, step = .5, from = 0) {
  const out = [];
  for (let b = Math.max(step, from); b < path.at(-1).t * bps - .12; b += step) { const p = path.find(q => q.t * bps >= b + .12); if (p) out.push([p.x, p.y]); }
  return out;
}
// Точки через равные куски пути
export function along(path, step) {
  const out = []; let left = step / 2;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; let d = Math.hypot(b.x - a.x, b.y - a.y), k0 = 0;
    while (d > 0 && left <= d * (1 - k0) + 1e-9) { k0 += left / d; out.push([a.x + (b.x - a.x) * k0, a.y + (b.y - a.y) * k0]); left = step; }
    left -= d * (1 - k0);
  }
  return out;
}
