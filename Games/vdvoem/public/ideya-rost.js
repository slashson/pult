// Идея «Кто большой». Присел и держишь: сдулся до мышонка, а воздух ушёл в напарника, и он великан. Отпустил: оба снова обычные.
// Мышонок лезет в норку и ездит у великана на кепке, великан перешагивает стену и перепрыгивает пропасть.
// Великан и мышонок живут в «иных местах» (inoe.js): копиях полосы, где всё вдвое меньше или вдвое больше. Поэтому и прыгают, и видят они по-своему, а правила движения обычные.
import { TALL, HALF } from './sim.js';
import { AT, clamp, free, near, news, prune, wait, walk } from './chernovik-pravila.js';
import { inoeOf, makeInoe, move, real } from './inoe.js';
const { hypot, abs, max, min } = Math;
export const BIG = 2, TINY = 2.2, WALL = { w: 12, d: 1, h: 6.4 }, HOLE = { half: .36, h: .72 }, GAP = [20, 31.5]; // во сколько раз великан больше, а мышонок меньше; стена, норка в ней, пропасть
export function makeRost(T) {
  const { X, Z } = T, at = y => ({ from: { x: X, y: 0, z: Z + 22 }, to: { x: AT, y, z: 60 } }), L = makeInoe({ name: 'великан', ...at(400), k: 1 / BIG }), S = makeInoe({ name: 'мышонок', ...at(600), k: TINY });
  T.page(-6, 6, 0, GAP[0]); T.page(-6, 6, GAP[1], 44); const { w, d, h } = WALL, q = HOLE.half;
  T.box(-6, -q, w, w + d, 0, h, { kind: 'card', color: '#c98f5e' }); T.box(q, 6, w, w + d, 0, h, { kind: 'card', color: '#c98f5e' }); T.box(-q, q, w, w + d, HOLE.h, h, { kind: 'card', color: '#c98f5e' });
  // Коробок со щелью: на дне щели кнопка, пролезет только мышонок
  const BOX = { u: 3.1, w: 36.4, r: 1.7, h: 1 }; for (const [a, b, c, e] of [[-BOX.r, -q, 0, 2 * BOX.r], [q, BOX.r, 0, 2 * BOX.r], [-q, q, 2.4, 2 * BOX.r]]) T.box(BOX.u + a, BOX.u + b, BOX.w + c, BOX.w + e, 0, BOX.h, { kind: 'card', color: '#7fa06a' });
  const plates = [{ u: -2.7, w: 38, r: 1.7, big: true }, { u: BOX.u, w: BOX.w + 2, r: .75, big: false }].map(p => ({ ...p, x: X + p.u, z: Z + p.w, on: false, dip: 0 }));
  for (const s of [...T.solids]) T.solids.push(L.copy(s), S.copy(s)); const A = { give: null, k: 0, flow: 0 }; const raw = new WeakMap(); let empty = 0, plan = null, hold = 0; // raw: держит ли он палец на самом деле: мышонку приседание убираем, чтобы бегал в полный рост
  // Есть ли ему где стать обычным или большим: в норке и в щели расти некуда
  const fits = (level, o, to) => { const r = real(o), k = to ? to.k : 1, p = to ? to.there(r) : r, half = HALF * .42; /* мышонок вплотную к стене стоит в .19 от неё: тоже может вырасти, стена его отодвинет */ return !level.solids.some(s => s.x1 > p.x - half && s.x0 < p.x + half && s.z1 > p.z - half && s.z0 < p.z + half && s.y1 > p.y + .1 && s.y0 < p.y + TALL); };
  const m = {
    name: T.name, T, L, S, A, plates, BOX, done: false, news: news(), spots: [[X, Z + 7, 0], [X, Z + 35, 0]], r: .9,
    step(level, heroes, dt, inputs) {
      const R = heroes.map(real), inside = heroes.map((o, i) => T.on(R[i], -1, 45, 8) && [null, L, S].includes(inoeOf(o))), pair = inside[0] && inside[1] && heroes.every(o => !o.dead && !o.seat && (!o.held || o.held.by === m) && !o.hang) && hypot(R[0].x - R[1].x, R[0].z - R[1].z) < 34; m.live = inside.some(Boolean); empty = m.live ? 0 : empty + dt; if (empty > 4) m.done = false;
      for (const q of inputs) if (q && !raw.has(q)) raw.set(q, !!q.low); const wants = heroes.map((o, i) => pair && !!raw.get(inputs[i]) && (inoeOf(o) === S || o.ground && !o.chih)); let g = A.give; if (g !== null && !wants[g]) g = null; if (g === null) { g = wants.indexOf(true); if (g < 0) g = null; } if (g !== null && A.give === null && !fits(level, heroes[1 - g], L)) g = null;
      if (g !== A.give) { if (g !== null) m.news.push({ e: 'nadul', x: R[g].x, y: R[g].y + .4, z: R[g].z, to: R[1 - g] }); else if (A.give !== null) m.news.push({ e: 'sdul', x: R[A.give].x, y: R[A.give].y + .4, z: R[A.give].z }); A.give = g; for (const o of heroes) if (inside[0] || inside[1]) o.news.push('buzz:40'); }
      A.k += ((g !== null ? 1 : 0) - A.k) * min(1, dt * 8);
      heroes.forEach((o, i) => {
        const now = inoeOf(o); if (now && now !== L && now !== S) return; const to = g === null || !pair ? null : g === i ? S : L; if (to !== now && (now || to) && (to || now === L || fits(level, o, null))) { const ride = o.held?.by === m; if (ride) o.held = null; o.stuck = 0; const push = ride ? real(heroes[1 - i]) : null; move(o, to); if (ride && push) { o.x += .1; o.vy = 5; o.ground = false; } }
        if (inoeOf(o) === S && inputs[i]) { inputs[i].low = false; if (o.pace >= .99) o.pace = 1.55; } if (inoeOf(o) === L && o.pace >= .99) o.pace = .9;
        const p = inoeOf(o); if (p && o.ground) { const r = real(o); o.firm = { x: r.x, y: r.y, z: r.z }; } if (p && !o.held && o.y < p.to.y - 5 * p.k) { const f = o.firm ?? { x: X, y: 0, z: Z + 6 }; Object.assign(o, p.there(f), { vx: 0, vy: 0, vz: 0, ground: false, slam: false, air: false, on: null }); o.y += 1.2; o.news.push('table'); }
      });
      // Мышонок добежал до великана: едет у него на кепке, пока держит палец
      heroes.forEach((o, i) => {
        const mate = heroes[1 - i], ride = o.held?.by === m ? o.held.ride : null; if (inoeOf(o) !== S || inoeOf(mate) !== L) { if (ride) o.held = null; return; } const a = real(o), b = real(mate), top = 1.18 * BIG;
        if (!ride) { if (free(o) && near(a, b.x, b.z, 1.15) && abs(a.y - b.y) < 1.6 && !(o.off > 0)) { o.held = { by: m, free: true, ride: { t: 0, x: a.x, y: a.y, z: a.z } }; o.news.push('buzz:30'); m.news.push({ e: 'krug', x: a.x, y: a.y, z: a.z }); } o.off = max(0, (o.off ?? 0) - dt); return; }
        ride.t = min(1, ride.t + dt / .28); const k = ride.t * ride.t * (3 - 2 * ride.t), y = b.y + top, P = S.there({ x: ride.x + (b.x - ride.x) * k, y: ride.y + (y - ride.y) * k + Math.sin(k * 3.1416) * .9 * (1 - k * .4), z: ride.z + (b.z - ride.z) * k }), was = [o.x, o.y, o.z]; Object.assign(o, P, { vx: (P.x - was[0]) / dt, vy: 0, vz: (P.z - was[2]) / dt, ground: ride.t >= 1, low: false }); o.vx = o.vz = 0; if (ride.t >= 1 && !(hypot(o.ix, o.iz) > .2)) { o.fx = mate.fx; o.fz = mate.fz; }
      });
      // Две кнопки разом: на большую нужен вес великана, до маленькой долезет мышонок
      for (const p of plates) { const was = p.on; p.on = heroes.some((o, i) => inside[i] && !o.dead && (p.big ? inoeOf(o) === L : inoeOf(o) === S) && o.ground && !o.held && near(R[i], p.x, p.z, p.r)) || m.done; p.dip += ((p.on ? 1 : 0) - p.dip) * min(1, dt * 12); if (p.on && !was) m.news.push({ e: 'knopka', x: p.x, y: 0, z: p.z }); }
      if (!m.done && plates.every(p => p.on)) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 39 }); }
    },
    after(level, heroes) { for (const o of heroes) if (o.held?.by === m && o.ground) o.vy = 0; },
    forget(o) { if (o.held?.by === m) o.held = null; },
    look: o => inoeOf(o) === L ? { yaw: 0, pitch: .5, more: 1.5, speed: .7 } : o.held?.by === m ? { yaw: 0, pitch: .34, more: 2.3, speed: 1.2 } : null,
    phone(o) { const p = inoeOf(o), r = real(o); return !T.on(r, 0, 44.5, 7) ? null : p === S ? { right: o.held?.by === m ? ['Едешь на друге', 'Отпусти: слезешь'] : ['Держи: ты мышонок', '↔ Камера'] } : p === L ? { right: ['Ты великан', '↑ Прыжок', '↔ Камера'] } : { right: ['↓ Держи: сдуешься', '↑ Прыжок', '↔ Камера'] }; },
    // Бот: ты мышонок, он великан и идёт за тобой. Ты стоишь у стены, у пропасти или на большой кнопке: сдувается сам
    bot(me, friend, dt) {
      const level = m.level, f = real(friend), r = real(me), hw = f.z - Z, mw = r.z - Z, hs = inoeOf(friend), ms = inoeOf(me); if (!T.on(f, -.5, 44.5, 7.5) || hs && hs !== L && hs !== S) { hold = 0; plan = null; return null; } const go = (u, w, more) => { const p = ms ? ms.there({ x: X + u, y: 0, z: Z + w }) : { x: X + u, z: Z + w }, v = walk(level, me, p.x, p.z, more); return { ...v, low: !!more?.keep }; };
      if (hs === S && ms === L) { // я великан
        if (mw < 13.4) return hw > 11 ? go(2.6, 16, {}) : go(hw < 9 ? clamp(f.x - X + 2, -4, 4) : 2.6, clamp(hw - .5, 3, 9.6), { hop: false }); if (friend.held?.by === m) return go(0, mw < 20 || mw > 31 ? 34.5 : 35, {}); if (hw > 31) return go(plates[0].u, plates[0].w, { close: .3, hop: false }); return near(r, f.x, f.z, 1.6) ? wait : go(f.x - X, clamp(hw, 14.5, 19), { hop: false });
      }
      const calm = hypot(friend.vx, friend.vz) < 1.2 && friend.ground; hold = calm ? hold + dt : max(0, hold - dt * 2); if (m.done) return ms === S ? go(BOX.u, BOX.w - 1.4, {}) : null;
      const past = hw > 13.4, over = hw > 31.2, mine = mw > 13.4, there = mw > 31.2; if (!plan && hold > .9) { if (!past && hw > 7.5) plan = 'hole'; else if (past && !over && hw > 16.5 && mine) plan = 'ride'; else if (over && there && near(f, plates[0].x, plates[0].z, plates[0].r + .3)) plan = 'slot'; }
      if (plan === 'hole') { me.off = .4;  if (past && mine && friend.ground) { plan = null; return wait; } if (hw < 4) { plan = null; return wait; } if (mine) return ms === S ? { ...wait, low: true } : go(1.6, 15.5, { hop: false }); return ms === S || near(r, X, Z + 9.6, 1.3) ? abs(r.x - X) > .14 && mw < 11.8 ? go(0, Math.min(mw + .2, 11), { hop: false, keep: true, close: .02 }) : go(0, 14.6, { hop: false, keep: true }) : go(0, 9.8, { hop: false }); }
      if (plan === 'ride') { if (over && friend.ground || !past) { plan = null; return wait; } if (me.held?.by === m) return { ...wait, low: true }; return near(r, f.x, f.z, 3.2) || ms === S ? go(f.x - X, hw, { hop: false, keep: true, close: .05 }) : go(clamp(f.x - X, -5, 5), clamp(hw - 1.6, 14.2, 18.6), { hop: false }); }
      if (plan === 'slot') { if (!near(f, plates[0].x, plates[0].z, plates[0].r + 1.2)) { plan = null; return wait; } if (ms !== S && !near(r, X + BOX.u, Z + BOX.w - 1, 1)) return go(BOX.u, BOX.w - 1.1, { hop: false }); return abs(r.x - X - BOX.u) > .14 && mw < BOX.w ? go(BOX.u, BOX.w - .7, { hop: false, keep: true, close: .02 }) : go(BOX.u, BOX.w + 2, { hop: false, keep: true, close: .3 }); }
      if (!past && mine) return go(1.6, 15.5, { hop: false }); if (past && !mine) return null; if (hw > 7.5 && !past) return go(clamp(f.x - X > 0 ? -1.4 : 1.4, -3, 3), 9.4, { hop: false }); return null;
    },
    vid: () => import('./ideya-rost-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
