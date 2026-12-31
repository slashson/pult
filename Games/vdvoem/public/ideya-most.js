// Идея «Мост пальцем». Встал у мольберта: половина телефона стала листом тетради, на нём ущелье сбоку. Ведёшь пальцем, и огромный карандаш в игре тем же движением рисует дорогу, а друг по ней уже бежит.
// Чернил на INK клеток: рисуешь дальше, стирается старый конец. Нарисовал линию под другом: она его поднимает.
import { INK, PAPER, STARS } from './ideya-most-tel.js';
import { TALL, HALF } from './sim.js';
import { clamp, free, near, news, soft, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, abs, max, min, round, exp } = Math;
export const STEP = .3, MANY = round(INK / STEP), WIDE = 1.15, THICK = .4, A = PAPER.left, B = PAPER.right; // дорога из коротких плиток: через сколько клеток, сколько всего, полширины, толщина
export function makeMost(T) {
  const { X, Z } = T; T.page(-6, 6, 0, A); T.page(-6, 6, B, 42); const spare = Array.from({ length: MANY }, (_, i) => ({ i, w: 0, y: 0, cut: true, t: 0, firm: false, s: T.solid(0, 0, 0, 0, -400, -399) })), line = [];
  const stands = [{ u: -4, w: 4.6 }, { u: -4, w: 37.4 }].map(p => ({ ...p, x: X + p.u, z: Z + p.w, r: 1.5, by: null })), stars = STARS.map(([w, y]) => ({ w, y, x: X, z: Z + w, got: 0 }));
  for (const p of stands) T.solid(p.u - .9, p.u + .9, p.w + 1.75, p.w + 1.95, 0, 2.6); // мольберты
  const S = { by: null, tip: null, end: true, fast: 0, busy: 0, n: 0 }; const landed = { side: 0, n: 0 }; const eyes = new WeakMap(); let empty = 0, plan = null, idle = 0, run = 1; // by: кто рисует, tip: где кончик, end: палец поднят, n: сколько всего нарисовано
  const drop = d => { d.firm = false; d.s.y0 = -400; d.s.y1 = -399; }, wipe = () => { while (line.length) { const d = line.pop(); drop(d); spare.push(d); } S.tip = null; };
  function add(w, y, cut) { let d = spare.pop(); if (!d) { d = line.shift(); drop(d); if (line[0]) line[0].cut = true; } Object.assign(d, { w, y, cut, t: 0 }); line.push(d); d.n = ++S.n; }
  // Кончик карандаша едет в точку. fresh: с нового места, без следа от старого
  function stroke(o, w, y, fresh) { w = clamp(w, PAPER.w0 - .5, PAPER.w1 + .5); y = clamp(y, -6, 17); S.by = o; S.end = false; S.busy = .6; if (fresh || !S.tip) { S.tip = { w, y }; add(w, y, true); return; } for (let i = 0; i < 90; i++) { const a = w - S.tip.w, b = y - S.tip.y, d = hypot(a, b); if (d < STEP) break; S.tip.w += a / d * STEP; S.tip.y += b / d * STEP; add(S.tip.w, S.tip.y, false); } }
  // Плитка твердеет, если никому не вырастет в живот: под ногами она поднимает, у груди подождёт
  function harden(heroes) { for (const d of line) { if (d.firm || d.w < A && d.y < .05 && d.y > -.7 || d.w > B && d.y < .05 && d.y > -.7) continue; let ok = true; for (const o of heroes) { if (o.dead || o.seat || abs(o.x - X) > WIDE + HALF || abs(o.z - Z - d.w) > .2 + HALF || o.y >= d.y || o.y + TALL <= d.y - THICK) continue; if (d.y - o.y < .75 && free(o)) { o.y = d.y; o.vy = max(o.vy, 0); } else ok = false; } if (!ok) continue; d.firm = true; Object.assign(d.s, { x0: X - WIDE, x1: X + WIDE, z0: Z + d.w - .2, z1: Z + d.w + .2, y0: d.y - THICK, y1: d.y }); } }
  const m = {
    name: T.name, T, S, line, stars, stands, done: false, news: news(), spots: [[X - 4, Z + 4.6, 0], [X, Z + 36, 0]], r: .9, stroke, wipe,
    step(level, heroes, dt) {
      const inside = heroes.filter(o => T.on(o, -1, 43, 8) && !inoeOf(o)); empty = inside.length ? 0 : empty + dt; if (empty > 4) { empty = -1e9; m.done = false; for (const s of stars) s.got = 0; wipe(); }
      for (const p of stands) { const was = p.by; p.by = inside.find(o => free(o) && o.ground && near(o, p.x, p.z, p.r)) ?? null; if (p.by && !was) m.news.push({ e: 'krug', x: p.x, z: p.z }); }
      if (S.by && !stands.some(p => p.by === S.by)) { S.by = null; S.end = true; } S.busy = max(0, S.busy - dt); for (const d of line) d.t += dt; harden(heroes);
      for (const o of heroes) { const w = o.z - Z; if (o.dead || o.held || inoeOf(o) || w < A - .4 || w > B + .4 || abs(o.x - X) > 4 || (o.y < -.6 && !o.ground && !line.some(d => d.firm && d.y < o.y + .4 && d.y > -7 && abs(d.w - w) < .7))) { eyes.delete(o); continue; } let e = eyes.get(o); if (!e) eyes.set(o, e = { y: max(0, o.y), v: 0 }); const was = e.y; e.y += ((o.ground ? o.y : clamp(e.y, o.y - 2.4, o.y + .4)) - e.y) * (1 - exp(-dt * (o.ground ? 4 : 7))); e.v += ((e.y - was) / dt - e.v) * (1 - exp(-dt * 3)); } // взгляд бегущего идёт за дорогой, прыжки сглаживает, а под горку поднимается, чтобы горка не заслоняла
      for (const s of stars) if (!s.got) for (const o of inside) if (!o.dead && abs(o.x - X) < 1.8 && hypot(o.z - s.z, o.y + .55 - s.y) < 1.3) { s.got = 1; m.news.push({ e: 'zvezda', x: s.x, y: s.y, z: s.z, n: 1 + stars.filter(q => q.got).length % 3 }); o.news.push('buzz:40'); break; }
      if (!m.done && stars.every(s => s.got)) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 21 }); }
    },
    phone(o) {
      if (!T.on(o, -.5, 42.5, 7) || inoeOf(o)) return null; if (!stands.some(p => p.by === o)) return { right: ['Беги по линии', '↑ Прыжок', '↔ Камера'] }; const f = v => round(v * 10) / 10;
      return { pad: 'ideya-most-tel', left: 'Отойти', own: { men: (m.men ?? []).filter(q => T.on(q, -1, 43, 8)).map(q => [f(q.z - Z), f(q.y), q.kind ? '#e2a184' : '#a9abb2']), stars: stars.map(s => s.got), line: line.filter((d, i) => d.cut || i % 5 === 0 || i === line.length - 1 || line[i + 1]?.cut).flatMap(d => [round(d.w * 10) + (d.cut ? 1000 : 0), round(d.y * 10)]) } }; // линия коротко: десятые доли клетки парами, +1000 у начала нового штриха
    },
    got(o, d) { if (S.by && S.by !== o && !S.end) return; if (d?.end) { if (S.by === o) S.end = true; return; } const [w, y] = Array.isArray(d?.p) ? d.p : []; if (!Number.isFinite(w) || !Number.isFinite(y)) return; stroke(o, w, y, !!d.new || S.by !== o || S.end); },
    look: o => stands.some(p => p.by === o) ? { yaw: -Math.PI / 2, pitch: .2, more: 1, speed: 2.2 } : null,
    // Рисующий видит всё ущелье сбоку, как на своём листе
    view(o) { if (o.held) return null; if (stands.some(p => p.by === o)) return { at: [X, 4.4, Z + 21], from: [1, .16, 0], fit: 38, quick: .7, slow: .6 }; const e = eyes.get(o); return e ? { floor: e.y, up: 3.9 + clamp(-e.v * .9, 0, 3.4), to: 1.7, back: 9.6, wide: .3, mid: X, quick: .5, slow: .7, live: true } : null; }, // а бегущий видит дорогу перед собой, и в прыжке тоже
    forget(o) { if (S.by === o) { S.by = null; S.end = true; } },
    // Бот: ты рисуешь, он бежит. Ты у края, он встаёт к мольберту и рисует прямо у тебя под ногами. Ты уже на той стороне: дорисует и прибежит
    bot(me, friend, dt) {
      const level = m.level, hw = friend.z - Z, mw = me.z - Z; if (!T.on(friend, -.5, 42.5, 8) || inoeOf(friend)) { plan = null; idle = 0; return null; } const go = (u, w, more) => walk(level, me, X + u, Z + w, more), artist = stands.some(p => p.by === friend), side = mw < 21 ? 0 : 1, far = side ? -1 : 1, onPage = me.ground && (mw < A + .2 || mw > B - .2) && me.y < .4, start = side ? B - .3 : A - .3, end = side ? A - .4 : B + .4, over = side ? hw < A + .5 : hw > B - .5;
      if (onPage && landed.side !== side) { landed.side = side; landed.n = S.n; idle = 0; }
      const ready = i => i >= 0 && (() => { let k = i; while (k < line.length - 1 && !line[k + 1].cut) k++; let j = i; while (j > 0 && !line[j].cut) j--; return max(abs(line[k].w - start), abs(line[j].w - start)) > 23.4; })(), near0 = () => { let i = -1; line.forEach((d, k) => { if (abs(d.w - start - far) < 2.2 && d.y < 2.6 && d.y > -3 && (i < 0 || abs(d.w - start - far * .9) < abs(line[i].w - start - far * .9))) i = k; }); return i; };
      if (!onPage || artist || over && idle > 1.2 && ready(near0())) { // бегу по линии
        plan = null; let i = -1, to = far; if (onPage) { i = near0(); if (artist && side && hw < 21 && (i < 0 || line[i].n <= landed.n)) return go(1.5, 36, { hop: false }); } else { to = run; line.forEach((d, k) => { if (abs(d.w - mw) < .8 && me.y - d.y > -.7 && me.y - d.y < 1.7) i = k; }); } run = to;
        if (i < 0) return onPage ? go(clamp(me.x - X, -.6, .6), start - far, { hop: false }) : me.ground ? wait : { x: clamp((X - me.x) * 2, -1, 1), z: .5 * to }; let b = i, a = i; while (b < line.length - 1 && !line[b + 1].cut) b++; while (a > 0 && !line[a].cut) a--; const step = (line[b].w - line[a].w) * to < -3 ? -1 : 1; let j = i; for (let n = 0; n < 5; n++) { const q = j + step; if (q < 0 || q >= line.length || line[step > 0 ? q : j].cut) break; j = q; }
        const d = line[j], last = abs(j - i) < 3, left = to > 0 ? B - mw : mw - A; if (left < 3.4 && abs(me.y) < 3.2 && last) { if (me.ground) me.asked.push('up'); return { x: 0, z: to }; } const star = stars.find(s => !s.got && abs(s.w - mw) < 1.3 && s.y - me.y > 1.5 && s.y - me.y < 3.9); if (me.ground && (star || d.y - me.y > .55)) me.asked.push('up'); return last && !onPage ? { x: clamp((X - me.x) * 2, -1, 1), z: 0 } : go(0, d.w, { hop: false, close: .1 });
      }
      idle = over && friend.ground ? idle + dt : 0; const p = stands[side]; if (p.by !== me) return go(p.u, p.w, { hop: false, close: .5 }); if (friend.dead) return wait; const solo = over && idle > 1.2, edge = side ? hw < B + 2.6 && hw > 21 : hw > A - 2.6 && hw < 21, home = friend.ground && friend.y < .4 && (side ? hw > B - .5 : hw < A + .5);
      if (!plan || solo && !plan.solo || home && abs(plan.w - hw) > 14) { if (!solo && !(edge && abs(friend.x - X) < 3.4)) return wait; plan = { w: start, fresh: true, solo, nodes: [[start, .02], ...stars.filter(s => !s.got).map(s => [s.w, s.y - 1.15]), [end, .02]].sort((a, b) => a[0] - b[0]) }; }
      const goal = solo ? end : clamp(hw + far * 5.2, min(start, end), max(start, end)), jump = clamp(goal - plan.w, -dt * 15, dt * 15); if (jump * far <= 1e-4 && !plan.fresh) return wait;
      plan.w += jump; const n = plan.nodes, k = max(1, n.findIndex(q => q[0] >= plan.w - 1e-6)), [a, b] = [n[k - 1], n[k]], y = a[1] + (b[1] - a[1]) * soft(clamp((plan.w - a[0]) / (b[0] - a[0] || 1))); stroke(me, plan.w, y, plan.fresh); plan.fresh = false; return wait;
    },
    vid: () => import('./ideya-most-vid.js'),
  };
  const { step } = m; m.step = (level, heroes, dt, inputs) => { m.men = heroes; step(level, heroes, dt, inputs); };
  T.sign(T.name, 0, 4.6, 1); return m;
}
