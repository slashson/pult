// Камера: держит обоих, смотрит вперёд по бегу, на прыжок не дёргается, на скорости отъезжает.
import { N, DT } from './numbers.js';
import { caught } from './sim-hero.js';
import { placeAt } from './sim-run.js';

const LOW = 1080, HIGH = 1500, clamp = (v, a, b) => a > b ? (a + b) / 2 : v < a ? a : v > b ? b : v;
// Плавно догнать цель за время около time, без рывков на старте
function ease(cam, key, to, time) {
  const w = 2 / time, x = w * DT, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = cam[key] - to, v = cam[`v${key}`], t = (v + w * d) * DT;
  cam[`v${key}`] = (v - w * t) * e; cam[key] = to + (d + t) * e;
}

export const freshCam = () => ({ x: 0, y: 0, h: LOW, vx: 0, vy: 0, vh: 0, look: 0, quick: 0, line: 0 });

// Высота, за которой следит камера: последняя земля. Пока герой прыгает у себя над землёй, она стоит
function lineOf(sim, h) {
  if (h.ground || h.held >= 0) h.line = h.y; else if (h.y < h.line - 330) h.line = h.y + 330; else if (h.y > h.line) h.line = h.y + Math.max(0, h.vy) * .16;
  return h.line;
}

function target(sim) {
  const { cam, level, aspect } = sim, b = level.bounds, free = sim.heroes.filter(h => !caught(h)); let list = free.length ? free : sim.heroes;
  for (const h of sim.heroes) { h.line ??= h.y; lineOf(sim, h); }
  if (list.length > 1) { const [p, q] = list; if (Math.abs(p.x - q.x) > HIGH * aspect - 420 || Math.abs(p.line - q.line) > HIGH - 420) list = [sim.leader()]; } // обоих уже не удержать: ведёт передний
  const xs = list.map(h => h.x), ys = list.map(h => h.line), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), v = list.reduce((n, h) => n + h.vx, 0) / list.length;
  const fast = clamp((Math.abs(v) - 480) / 500, 0, 1); cam.quick += (fast - cam.quick) * DT * (fast > cam.quick ? .9 : .5);
  cam.look += (clamp(v / N.run, -1.15, 1.15) * 250 - cam.look) * Math.min(1, DT * 1.9);
  let h = Math.max(LOW + 200 * cam.quick, (x1 - x0 + 760) / aspect, y1 - y0 + 640), x = (x0 + x1) / 2 + cam.look * (1 - clamp((x1 - x0) / 1400, 0, .8)), y;
  h = Math.min(h, HIGH); y = (y0 + y1) / 2 - h * .13;
  const zone = level.zones.find(z => z.type === 'cam' && list.some(q => Math.abs(q.x - z.x) < z.w / 2 && q.y <= z.y && q.y > z.y - z.h)); // место, где уровень сам ставит камеру
  if (zone) { h = zone.high ?? h; if (zone.cx !== undefined) x = zone.cx; if (zone.cy !== undefined) y = zone.cy; x += zone.dx ?? 0; y += zone.dy ?? 0; }
  h = Math.min(h, b.y1 - b.y0, Math.max(LOW * .5, (b.x1 - b.x0) / aspect)); const w = h * aspect;
  return { x: clamp(x, b.x0 + w / 2, b.x1 - w / 2), y: clamp(y, b.y0 + h / 2, b.y1 - h / 2), h, falling: list.some(q => !q.ground && q.vy > 700) };
}
const keep = sim => { const { cam, level: { bounds: b }, aspect } = sim, w = cam.h * aspect; cam.x = clamp(cam.x, b.x0 + w / 2, b.x1 - w / 2); cam.y = clamp(cam.y, b.y0 + cam.h / 2, b.y1 - cam.h / 2); };
const runX = sim => placeAt(sim.run, Math.min(sim.beat, sim.run.beats)) + sim.cam.h * sim.aspect * .17;

export function stepCam(sim) {
  const { cam } = sim, to = target(sim);
  ease(cam, 'h', sim.run ? 1140 : to.h, .9); ease(cam, 'y', to.y, to.falling ? .2 : .42);
  if (sim.run) cam.x = runX(sim); else ease(cam, 'x', to.x, .3);
  keep(sim);
}
// Сразу на место: старт, отметка, начало куска
export function snapCam(sim) {
  const { cam } = sim; cam.look = cam.quick = cam.vx = cam.vy = cam.vh = 0; for (const h of sim.heroes) h.line = h.y;
  const to = target(sim); cam.h = sim.run ? 1140 : to.h; cam.y = to.y; cam.x = sim.run ? runX(sim) : to.x; keep(sim);
}
