/* Предметы. Что видно на экране, то и лежит в полях: рисуйте только из них.

   У всех: id, type, x, y (x середина, y низ), on 0..1, hit (секунд с последнего удара или касания, 99 давно), gone. Углы dir: от вертикали вверх, по часовой плюс:
   0 вверх, PI/2 вправо, -PI/2 влево. Массивы внутри предмета физика не правит, а заменяет новыми. Собранная нота это уже другой объект в sim.things: ссылки не храните.

   type        y это          живые поля сверх договора
   note        середина       gone; hit растёт секунду после того, как собрали; who: кто собрал
   cage        низ            gone, hit; voice. Размер 90 × 100
   drum        низ, h 44      on 1 → 0 прогиб после удара, power2: сила последнего удара 0..1. Верх на y - h
   string      по pts         on: едет ли кто; riders [{ x, d } | null, …] по героям: где прогнулась и на сколько единиц; at: где задели в последний раз
   sling       по pts         on 0..1 натяг; at: x точки, где прогнулась; bend: прогиб в единицах вниз; power (клеток, обычно 7)
   pipe        начало пути    load [0..1 | -1, …] по героям: где внутри едет; on: занята; speed
   cannon      низ, ~130      rider: кто внутри, -1 пусто; left: секунд до выстрела; hit: с выстрела; on: занята. Центр на y - 65, круг 65
   wind        низ зоны       on 1; force: скорость потока
   wall        низ            gone; crack 0..1 трещины от слабых ударов; dir: с какой стороны последний удар; hard
   bell        низ            on 0, .5 (ждёт пару), 1 (звонит, ворота открыты); wait: секунд ждёт пару; left: секунд до закрытия; swing: сторона удара
   gate        низ            on 0..1 открыты; left: секунд до закрытия (Infinity навсегда); k 1..0: доля оставшегося времени
   bloom       верх, где стоят  on 0..1 раскрыт (держит от .5); soon 0..1: вот-вот сменится; k, left как у ворот, если от колокола
   mover       верх           x, y живые; vx, vy; path, beats
   crumble     верх           on 0..1: сколько уже держит (1 рассыпается); gone; left: секунд до возвращения
   disc        середина       R: радиус; a: угол поворота; w: скорость поворота, рад/с
   eq          низ столбика   on 0..1 высота сейчас, top: она же в единицах; w, h (наибольшая)
   seesaw      ось            a: наклон доски (плюс: правый край ниже); half
   thorns      низ            w, h: прямоугольник; dir: куда смотрят острия
   foe         низ            см. sim-foes.js: face, do, dt, vx, how, kx, ky, back
   sign        низ            on 0..1: герой рядом
   checkpoint  низ            on 0..1; n; now: последняя отметка
   gong        низ            on 0, .5 (ударил один), 1; who: кто ударил; left: секунд до конца */
import { N, DT, launchSpeed } from './numbers.js';
import { lift, canStand } from './sim-move.js';
import { setPose, caught, busy, guarded, shoot, tryJump } from './sim-hero.js';
import { initFoe, stepFoe } from './sim-foes.js';
import { bacStrike } from './sim-hits.js';
import { runSpeed } from './sim-run.js';

export const PLATES = new Set(['mover', 'bloom', 'crumble', 'eq', 'seesaw']), SOLID = new Set(['wall', 'gate', 'disc']);
const TAU = Math.PI * 2, wrap = v => v - Math.floor(v), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const dirOf = (a, n) => [Math.sin(a) * n, -Math.cos(a) * n];

/* ---------- пути ---------- */
export const lengths = pts => {
  const out = [0]; for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return out;
};
export function pointAt(pts, lens, s) { // точка на пути и направление в ней
  const end = lens.at(-1), d = clamp(s, 0, end); let i = 1; while (i < pts.length - 1 && lens[i] < d) i++;
  const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = lens[i] - lens[i - 1] || 1, k = (d - lens[i - 1]) / l;
  return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, tx: (bx - ax) / l, ty: (by - ay) / l };
}
function railAt(pts, x) { // высота струны над x, null мимо
  for (let i = 1; i < pts.length; i++) if (x >= pts[i - 1][0] && x <= pts[i][0]) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], k = (by - ay) / (bx - ax || 1); return { y: ay + (x - ax) * k, k, i, ax, ay };
  }
  return null;
}
export function moverAt(th, beat) {
  const { path: p, lens } = th, end = lens.at(-1), ring = p.length > 2 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1, b = beat / th.beats + (th.phase ?? 0);
  return pointAt(p, lens, ring ? wrap(b) * end : (.5 - .5 * Math.cos(b * TAU)) * end);
}
const eqLevel = (th, beat) => { const low = th.low ?? .12; return low + (1 - low) * (.5 - .5 * Math.cos((beat / th.beats + (th.phase ?? 0)) * TAU)); };
const openAt = (th, beat) => wrap(beat / th.beats + (th.phase ?? 0)); // первая половина раскрыт

/* ---------- начало ---------- */
export function initThing(sim, th) {
  Object.assign(th, { on: 0, hit: 99, gone: false }); if (th.type === 'disc') th.R ??= th.r; /* радиус: th.r ниже займёт правый край */ if (th.path) th.lens = lengths(th.path); else if (th.pts) th.lens = lengths(th.pts);
  const more = {
    drum: { h: th.h ?? 44, dir: th.dir ?? 0, power2: 0 }, string: { speed: th.speed ?? 760, riders: [null, null], at: th.x }, sling: { power: th.power ?? 7, bend: 0, at: th.x },
    pipe: { load: [-1, -1], speed: th.speed ?? 1100, vx: th.vx ?? 0, vy: th.vy ?? 0 }, cannon: { rider: -1, left: 0, dir: th.dir ?? 0, power: th.power ?? 14 }, wind: { on: 1, dir: th.dir ?? 0, force: th.force ?? 520 },
    wall: { solid: true, crack: 0, dir: 1 }, bell: { wait: 0, left: 0, swing: 1, time: th.time ?? 0 }, gate: { solid: true, want: false, left: 0, time: 0, k: 1 }, bloom: { want: false, left: 0, time: 0, k: 1, soon: 0 },
    mover: { beats: th.beats ?? 8, vx: 0, vy: 0 }, crumble: { left: 0, used: 0 }, disc: { solid: true, a: 0, w: 0, beats: th.beats ?? 8 }, eq: { beats: th.beats ?? 4, top: 0 }, seesaw: { a: 0, spin: 0 }, checkpoint: { now: false }, gong: { who: -1, left: 0 }
  }[th.type]; Object.assign(th, more);
  const xs = th.path && th.type !== 'pipe' ? [th.x] : th.type === 'pipe' ? [th.path[0][0]] : th.pts ? th.pts.map(p => p[0]) : [th.x], half = (th.w ?? 0) / 2;
  th.l = Math.min(...xs) - half; th.r = Math.max(...xs) + half; // край слева и справа
  if (th.type === 'foe') initFoe(sim, th); if (th.type === 'mover') { const p = moverAt(th, 0); th.x = p.x; th.y = p.y; }
  if (th.type === 'eq') { th.on = eqLevel(th, 0); th.top = th.h * th.on; } if (th.type === 'bloom' && th.beats) th.on = openAt(th, 0) < .5 ? 1 : 0;
}

/* ---------- каждый шаг, до героев ---------- */
const TICK = {
  drum(sim, th) { th.on = Math.max(0, 1 - th.hit * 4); },
  gate(sim, th) {
    timed(sim, th, 'gate'); const to = th.want ? 1 : 0; th.on = clamp(th.on + Math.sign(to - th.on) * DT / .35, 0, 1);
    if (Math.abs(to - th.on) < DT) th.on = to; th.solid = th.on < .6;
  },
  bloom(sim, th) {
    if (th.beats) {
      const p = openAt(th, sim.beat), open = p < .5, was = th.want; th.want = open;
      th.soon = clamp((p % .5 - .36) / .14, 0, 1);
      if (was !== open && sim.near2(th.x, 1500)) sim.say('bloom', null, { x: th.x, y: th.y, id: th.id, on: open });
    } else timed(sim, th, 'bloom');
    th.on = clamp(th.on + (th.want ? DT : -DT) / .14, 0, 1);
  },
  bell(sim, th) { if (th.wait > 0 && (th.wait -= DT) <= 0) { th.wait = 0; th.on = 0; } if (th.left > 0 && (th.left -= DT) <= 0) { th.left = 0; th.on = 0; } },
  mover(sim, th) { const p = moverAt(th, sim.beat); th.vx = (p.x - th.x) / DT; th.vy = (p.y - th.y) / DT; th.x = p.x; th.y = p.y; },
  eq(sim, th) { th.on = eqLevel(th, sim.beat); th.top = th.h * th.on; },
  disc(sim, th) { const a = sim.beat / th.beats * TAU; th.w = (a - th.a) / DT; th.a = a; },
  crumble(sim, th) {
    if (th.gone) { if ((th.left -= DT) <= 0) { th.gone = false; th.used = 0; th.on = 0; } return; }
    if (!th.used) return; th.used += DT; th.on = Math.min(1, th.used / .5);
    if (th.used > .5 && !(sim.run && sim.heroes.some(h => !caught(h) && h.x < th.r && h.x > th.l - 620))) { // в беге ждёт отставшего
      th.gone = true; th.left = 3; th.hit = 0; sim.say('crumble', null, { x: th.x, y: th.y, id: th.id });
      for (const h of sim.heroes) if (h.on === th.id) { lift(h); h.coy = N.late; }
    }
  },
  seesaw(sim, th) {
    const load = sim.heroes.reduce((n, h) => n + (h.on === th.id && h.ground ? clamp((h.x - th.x) / th.half, -1, 1) : 0), 0);
    th.spin += ((load ? clamp(load * 1.4, -1, 1) * .32 : 0) - th.a) * 90 * DT; th.spin *= 1 - 9 * DT; th.a += th.spin * DT;
    if (Math.abs(th.a) > .34) { th.a = Math.sign(th.a) * .34; th.spin = 0; }
  },
  sling(sim, th) {
    if (sim.heroes.every(h => h.held !== sim.index(th.id))) {
      th.on = Math.max(0, th.on - DT * 5); th.bend = Math.sin(th.hit * 55) * 26 * Math.exp(-th.hit * 6);
    }
  },
  cannon(sim, th) { th.on = th.rider >= 0 ? 1 : 0; },
  gong(sim, th) { if (th.on === .5 && (th.left -= DT) <= 0) { th.left = 0; sim.finish(); } }
};
function timed(sim, th, type) {
  if (!th.want || th.left === Infinity) { th.k = 1; return; } th.left -= DT; th.k = th.time ? clamp(th.left / th.time, 0, 1) : 1;
  if (th.left > 0 || type === 'gate' && sim.heroes.some(h => Math.abs(h.x - th.x) < th.w / 2 + 44 && h.y > th.y - th.h - 20 && h.y - N.height < th.y)) return; // на голову не опустятся
  th.want = false; th.left = 0; sim.say(type, null, { x: th.x, y: th.y, id: th.id, on: false });
}
export function tickThings(sim) { for (const i of sim.kit.live) { const th = sim.things[i]; if (th.hit < 90) th.hit += DT; TICK[th.type]?.(sim, th); } }

// Площадки этого шага: где верх сейчас и где был шаг назад
export function layPlates(sim) {
  sim.plates.length = 0; sim.posts.length = 0;
  for (const i of sim.kit.plates) {
    const th = sim.things[i]; if (th.gone || th.type === 'bloom' && th.on < .5) continue;
    if (!sim.near2(th.x, 900 + (th.w ?? th.half ?? 0))) { sim.tops[i] = undefined; continue; }
    const half = (th.type === 'seesaw' ? th.half * Math.cos(th.a) : th.w / 2), y = th.type === 'eq' ? th.y - th.top : th.y, k = th.type === 'seesaw' ? Math.tan(th.a) : 0, old = sim.tops[i] ?? [th.x, y, k];
    sim.plates.push({ id: th.id, i, x0: th.x - half, x1: th.x + half, x: th.x, y, k, ox: old[0], oy: old[1], ok: old[2], dx: th.x - old[0], dy: y - old[1], full: th.type === 'eq', foot: th.y });
    sim.tops[i] = [th.x, y, k];
    if (th.type === 'eq') sim.addPost(th.x - half, th.y, y, -1), sim.addPost(th.x + half, th.y, y, 1);
  }
}

/* ---------- герой и предмет ---------- */
const spring = (h, vx, vy, lock = 0) => {
  lift(h); h.held = -1; h.vx = vx; h.vy = vy; h.dash = true; h.coy = h.want = 0; h.bacT = 0; h.lock = lock; h.lastJump = 0;
  h.clean = false; setPose(h, 'jump'); h.t = 0; if (lock && Math.abs(vx) > 60) h.face = Math.sign(vx);
};
const crossed = (h, r) => h.oy <= r.ay + (h.ox - r.ax) * r.k + 4 && h.y >= r.y; // подошвы прошли через линию сверху вниз

const MEET = {
  drum(sim, th, h) {
    const top = th.y - th.h, d = Math.abs(h.x - th.x); if (h.pose === 'shot' || h.held >= 0) return;
    if (h.ground ? d > th.w / 2 - 4 || Math.abs(h.y - th.y) > 14 && Math.abs(h.y - top) > 14 : d > th.w / 2 + 16 || h.vy < 0 && !(sim.run && h.skip !== th.id && h.lastJump < .2 && h.y > top - 200) || h.y < top - 2 && h.vy >= 0 || h.vy >= 0 && h.oy > th.y - th.h * .4 + 14) return; // в беге ловит и того, кто прыгнул прямо на барабане
    const hard = h.pose === 'plukh', v = launchSpeed(th.power * 60 * (hard ? 1.5 : 1)) * sim.pace; h.y = Math.min(h.y, top);
    spring(h, th.dir ? v * Math.tan(clamp(th.dir, -1.2, 1.2)) : h.vx, -v, th.dir ? .4 : 0); h.skip = th.id; h.skipT = .4; th.hit = 0; th.on = 1;
    th.power2 = hard ? 1 : .6;
    sim.say('drum', h, { x: th.x, y: top, id: th.id, power: hard ? 1 : .6 });
  },
  string(sim, th, h, i) {
    if (h.held >= 0 || h.pose === 'shot' || h.skip === th.id || h.ground) return; const r = railAt(th.pts, h.x); if (!r || h.vy < h.vx * r.k - 1) return;
    if (!crossed(h, r)) return;
    const way = Math.sign(th.speed), l = Math.hypot(1, r.k); lift(h);
    Object.assign(h, { held: i, s: th.lens[r.i - 1] + (h.x - r.ax) * l, sv: Math.max(200, (h.vx + h.vy * r.k) / l * way), y: r.y, dash: true, on: th.id, land: .8, clean: false });
    h.face = way; setPose(h, 'grind'); h.t = 0; th.hit = 0; th.at = h.x; sim.say('grind', h, { on: true, id: th.id });
  },
  sling(sim, th, h, i) {
    if (h.held >= 0 || h.ground || h.skip === th.id) return; const r = railAt(th.pts, h.x); if (!r || h.vy <= 60 || !crossed(h, r)) return;
    lift(h); h.sv = h.pose === 'plukh' || h.pose === 'shot' ? 1.4 : 1; h.s = Math.atan(r.k); h.held = i; h.hold = r.y;
    h.on = th.id; h.dash = true; setPose(h, 'land'); h.t = 0; h.land = 1; th.at = h.x; th.on = 1; th.hit = 0;
  },
  pipe(sim, th, h, i) {
    if (busy(h) || h.held >= 0 || th.hit < .4 && th.last === h.i || Math.hypot(h.x - th.path[0][0], h.y - 50 - th.path[0][1]) > 66) return;
    lift(h); h.held = i; h.s = 0; h.on = th.id; h.dash = true; setPose(h, 'pipe'); th.last = h.i; sim.say('pipein', h, { id: th.id });
  },
  cannon(sim, th, h, i) {
    if (busy(h) || h.held >= 0 || th.rider >= 0 || th.hit < .8 || h.pose === 'shot' || Math.hypot(h.x - th.x, h.y - 50 - th.y + 65) > 74) return;
    lift(h); h.held = i; h.on = th.id; th.rider = h.i; th.left = 4; setPose(h, 'pipe'); h.t = 0; h.want = h.dive = 0;
    sim.say('pipein', h, { id: th.id, cannon: true });
  },
  thorns(sim, th, h) {
    if (guarded(h) || h.pose === 'shot' || caught(h)) return; const half = th.w / 2 - 8, tall = h.pose === 'ball' ? 56 : 88;
    if (Math.abs(h.x - th.x) < half + 14 && h.y > th.y - th.h + 12 && h.y - tall < th.y - 10) sim.hurt(h, 'thorns');
  },
  checkpoint(sim, th, h) {
    if (th.on || caught(h) || Math.abs(h.x - th.x) > 70 || h.y < th.y - 260 || h.y > th.y + 80) return; th.on = 1;
    th.hit = 0; if (th.n < sim.checkpoint) return;
    for (const i of sim.kit.checkpoints) sim.things[i].now = false; th.now = true; sim.checkpoint = th.n;
    sim.say('checkpoint', h, { x: th.x, y: th.y, n: th.n });
  },
  sign(sim, th, h) { if (Math.abs(h.x - th.x) < 420 && Math.abs(h.y - th.y) < 420) th.lit = true; }
};

// Герой внутри или верхом: струна, рогатка, труба, пушка
function hold(sim, th, h) {
  if (th.type === 'string') return grind(sim, th, h);
  if (th.type === 'sling') {
    const k = Math.min(1, h.t / .2), deep = 78 * h.sv * Math.sin(k ** .7 * Math.PI * .5) * (k > .7 ? (1 - k) / .3 : 1);
    th.bend = deep; th.at = h.x; h.y = h.hold + deep; h.vx *= 1 - 6 * DT; if (sim.run) h.vx = runSpeed(sim, h);
    h.x += h.vx * DT;
    if (k < 1) return; const v = launchSpeed(th.power * 60 * h.sv * (h.want > 0 ? 1.2 : 1)) * sim.pace; h.y = h.hold - 1;
    h.skip = th.id; h.skipT = .1; th.hit = 0;
    spring(h, h.vx + Math.sin(h.s) * v, -Math.cos(h.s) * v, Math.abs(h.s) > .1 ? .3 : 0); sim.say('spring', h, { id: th.id, power: h.sv > 1 ? 1 : .7 }); return;
  }
  if (th.type === 'pipe') {
    h.s += th.speed * DT; const end = th.lens.at(-1), p = pointAt(th.path, th.lens, h.s); h.x = p.x; h.y = p.y + 50;
    h.vx = p.tx * th.speed; h.vy = p.ty * th.speed; th.load = th.load.map((v, n) => n === h.i ? Math.min(1, h.s / end) : v);
    th.on = 1;
    if (h.s < end) return; th.load = th.load.map((v, n) => n === h.i ? -1 : v); th.on = th.load.some(v => v >= 0) ? 1 : 0;
    th.hit = 0; th.last = h.i; const a = Math.abs(th.vx) > 400 ? .35 : .15; spring(h, th.vx, th.vy, a);
    h.safe = Math.max(h.safe, .3); sim.say('pipeout', h, { id: th.id }); return;
  }
  h.x = th.x; h.y = th.y - 13; h.vx = h.vy = 0; th.left -= DT;
  if (h.dive > 0) { th.rider = -1; th.hit = 0; h.dive = 0; spring(h, 0, -500); return; }
  if (th.left > 0) return; const [vx, vy] = dirOf(th.dir, th.power * 60 / N.shotTime); th.rider = -1; th.left = 0;
  th.hit = 0; h.held = -1; h.on = null; shoot(sim, h, vx, vy); sim.say('shot', h, { id: th.id, cannon: true, dir: h.dir });
}

function grind(sim, th, h) {
  const way = Math.sign(th.speed), end = th.lens.at(-1); let p;
  if (sim.run) {
    h.x += runSpeed(sim, h) * DT; h.sv = sim.run.speed; const r = railAt(th.pts, h.x);
    if (r) h.s = th.lens[r.i - 1] + (h.x - r.ax) * Math.hypot(1, r.k);
    p = r ? { x: h.x, y: r.y, tx: 1 / Math.hypot(1, r.k), ty: r.k / Math.hypot(1, r.k) } : null; if (!p) h.s = end + 1;
  }
  else { const to = Math.abs(th.speed); h.sv += clamp(to - h.sv, -900 * DT, 2200 * DT); h.s += h.sv * way * DT; }
  p ??= pointAt(th.pts, th.lens, h.s); const deep = 9 + h.land * 22; h.x = p.x; h.y = p.y; h.vx = p.tx * h.sv * way;
  h.vy = p.ty * h.sv * way; h.slope = Math.atan2(p.ty, p.tx); h.run = 1; h.face = way;
  th.riders = th.riders.map((r, n) => n === h.i ? { x: h.x, d: deep } : r); th.on = 1; th.at = h.x;
  if (h.strike > 0) bacStrike(sim, h);
  if (h.wish > 0 && h.bacRest <= 0) { h.wish = 0; h.strike = N.strike; h.bacRest = .35; h.struck = []; h.dir = h.wishDir; sim.say('bac', h, { dir: h.dir }); }
  const off = () => {
    th.riders = th.riders.map((r, n) => n === h.i ? null : r); th.on = th.riders.some(Boolean) ? 1 : 0; th.hit = 0;
    h.held = -1; h.on = null; h.skip = th.id; h.skipT = .18; sim.say('grind', h, { on: false, id: th.id });
  };
  if (h.want > 0) { off(); h.coy = .1; const { vx } = h; tryJump(sim, h); h.vx = clamp(vx, -N.shotOut, N.shotOut); return; }
  if (h.dive > 0) { h.dive = 0; off(); h.vy = Math.max(120, h.vy); setPose(h, 'fall'); return; }
  if (h.s > 0 && h.s < end || way > 0 && h.s <= 0 || way < 0 && h.s >= end) return;
  off(); h.coy = N.late; h.ground = false; setPose(h, h.vy < -80 ? 'jump' : 'fall');
}

// Отпустить героя, если его поймали, пока он на предмете
export function letGo(sim, h) {
  if (h.held < 0) return; const th = sim.things[h.held]; h.held = -1; h.on = null;
  if (th.riders) th.riders = th.riders.map((r, n) => n === h.i ? null : r);
  if (th.load) th.load = th.load.map((v, n) => n === h.i ? -1 : v); if (th.rider === h.i) th.rider = -1;
}

export function meetThings(sim, h) {
  if (h.held >= 0) { hold(sim, sim.things[h.held], h); return; }
  if (caught(h)) return;
  for (const i of sim.kit.meet) {
    const th = sim.things[i]; if (th.gone || th.r < h.x - 80 || th.l > h.x + 80) continue; MEET[th.type](sim, th, h, i); if (h.held >= 0) return;
  }
}
export const MEETS = new Set(Object.keys(MEET)), LIVE = new Set([...Object.keys(TICK), 'wall', 'cage', 'string', 'pipe', 'checkpoint', 'sign', 'foe']);

export function lateThings(sim) { // враги и подсказки, после героев
  for (const i of sim.kit.foes) stepFoe(sim, sim.things[i]);
  for (const i of sim.kit.signs) { const th = sim.things[i]; th.on = clamp(th.on + (th.lit ? DT : -DT) * 3, 0, 1); th.lit = false; }
}
export function treadOn(sim, h) {
  const th = sim.things[sim.index(h.on)]; if (th?.type === 'crumble' && !th.used) { th.used = DT; sim.say('crack', h, { x: th.x, y: th.y, id: th.id }); }
}
// Приземлился на живую площадку
export function landOn(sim, h, plukh) {
  const th = sim.things[sim.index(h.on)]; if (!th) return;
  if (th.type !== 'seesaw') return; const arm = clamp((h.x - th.x) / th.half, -1, 1); th.spin += arm * Math.min(9, h.fell * .008); th.hit = 0;
  if (Math.abs(arm) < .25 || h.fell < 300) return;
  for (const pal of sim.heroes) if (pal !== h && pal.on === th.id && (pal.x - th.x) * arm < 0) {
    spring(pal, pal.vx, -launchSpeed((plukh ? 10 : 5.5) * 60)); pal.met = 0; sim.say('spring', pal, { id: th.id, power: plukh ? 1 : .6 });
  }
}

/* ---------- ветер ---------- */
export function windAt(sim, h) {
  let x = 0, y = 0;
  for (const i of sim.kit.winds) {
    const th = sim.things[i], top = th.y - th.h; if (Math.abs(h.x - th.x) > th.w / 2 + 10 || h.y - 40 > th.y || h.y - 40 < top) continue;
    const [fx, fy] = dirOf(th.dir, th.force); x += fx; y += fy < 0 ? fy * clamp((h.y - 40 - top) / 150, 0, 1) : fy;
  }
  return x || y ? [x, y] : null;
}
export { canStand };
