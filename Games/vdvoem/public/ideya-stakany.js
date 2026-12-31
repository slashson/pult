// Идея «Два стакана». Прыгнул в один стакан, вылетел из другого. Куда смотрит второй, решает напарник: он ходит по кругу, и стакан поворачивается за ним. Ближе к пропасти: летишь дальше.
import { FEEL } from './sim.js';
import { arc, arcY, clamp, free, near, wait, walk, news } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, max, min, sin, cos, atan2, abs, PI } = Math;
export const A = { u: -3.4, w: 6.4, r: 1.25, h: 1.25 }, B = { u: 3, w: 9.2, y: 1.7 }, RING = { u: 2.6, w: 4, r: 1.9 }; // первый стакан, второй на подставке, круг прицела
export function makeStakany(T) {
  const { X, Z } = T; T.page(-6, 6, 0, 11); T.page(-6, 6, 30, 42); T.post(B.u, B.w, .55, 0, 1.05, { n: 14, kind: 'card', color: '#c8a27a' });
  { const q = A.r * .98, t = .16; for (const [a, b, c, d] of [[-q, q, -q - t, -q], [-q, q, q, q + t], [-q - t, -q, -q, q], [q, q + t, -q, q]]) T.solid(A.u + a, A.u + b, A.w + c, A.w + d, 0, A.h * .62); } // борта низкие: в стакан запрыгивают с любой стороны
  // Звёзды висят в воздухе: каждую ловят своей дугой. Обратный стакан на той стороне возвращает к началу
  const stars = [[-6.4, 4.6, 21], [1.5, 7.4, 20.5], [8.6, 5.4, 22]].map(([u, y, w]) => ({ x: X + u, y, z: Z + w, got: 0, spin: 0 })), C = { u: 4.2, w: 38.4 };
  { const q = A.r * .98, t = .16; for (const [a, b, c, d] of [[-q, q, -q - t, -q], [-q, q, q, q + t], [-q - t, -q, -q, q], [q, q + t, -q, q]]) T.solid(C.u + a, C.u + b, C.w + c, C.w + d, 0, A.h * .62); }
  const aim = { a: 0, d: 12, yaw: 0, dist: 12, by: null }, S = { dots: [], land: null, inside: [], puff: 0, back: 0 }, flight = new Map(); let hold = 0, turn = 0, empty = 0;
  // Дуга из второго стакана: куда упрётся и точки для пунктира
  const muzzle = () => ({ x: X + B.u + sin(aim.yaw) * .9, y: B.y + .5, z: Z + B.w + cos(aim.yaw) * .9 }), shape = () => { const h = 3 + aim.dist * .17, f = arc(h, -(B.y + .5)), v = aim.dist / f.t; return { ...f, h, vx: sin(aim.yaw) * v, vz: cos(aim.yaw) * v }; };
  const m = {
    name: T.name, T, S, aim, stars, C, done: false, news: news(), spots: [[X + RING.u, Z + RING.w, 0], [X, Z + 35, 0]], r: .9, muzzle, shape,
    step(level, heroes, dt) {
      const inside = heroes.filter(o => T.on(o, -1, 43, 8) && !inoeOf(o)); empty = inside.length ? 0 : empty + dt; if (empty > 4) { empty = -1e9; m.done = false; for (const s of stars) s.got = 0; } S.puff = max(0, S.puff - dt * 2.4); S.back = max(0, S.back - dt * 2.4); for (const s of stars) s.spin += dt * (s.got ? 9 : 1.4);
      const by = inside.find(o => free(o) && o.ground && near(o, X + RING.u, Z + RING.w, RING.r)); if (by && aim.by !== by) m.news.push({ e: 'krug', x: by.x, z: by.z }); aim.by = by ?? null; if (by) { const dx = (by.x - X - RING.u) / (RING.r * .82), dz = (by.z - Z - RING.w) / (RING.r * .82); aim.a = clamp(dx, -1, 1) * .8; aim.d = 17.5 + clamp(dz, -1, 1) * 10; }
      const k = 1 - Math.exp(-dt * 9), was = aim.yaw; aim.yaw += (aim.a - aim.yaw) * k; aim.dist += (aim.d - aim.dist) * k; turn += abs(aim.yaw - was);
      for (const o of heroes) {
        const g = o.held?.by === m ? o.held : null; if (g) { // внутри: провалился в один, сейчас вылетит из другого
          g.t += dt; const c = g.back ? C : A; if (g.t < .2) { o.x += (X + c.u - o.x) * min(1, dt * 16); o.z += (Z + c.w - o.z) * min(1, dt * 16); o.y -= dt * 7; o.vx = o.vz = 0; o.vy = -7; continue; }
          if (g.back) { Object.assign(o, { x: X + A.u, y: .4, z: Z + A.w, vx: 5, vy: 15, vz: -3.4, held: null, ground: false, air: false, on: null, loose: .5 }); S.puff = 1; m.news.push({ e: 'vyletel', x: o.x, y: 1, z: o.z }); o.news.push('jump', 'buzz:40'); continue; }
          const q = muzzle(), f = shape(); Object.assign(o, { x: q.x, y: q.y, z: q.z, vx: f.vx, vy: f.up, vz: f.vz, fx: sin(aim.yaw), fz: cos(aim.yaw), held: null, ground: false, air: false, slam: false, on: null, loose: 2 }); flight.set(o, { vx: f.vx, vz: f.vz }); S.puff = 1; m.news.push({ e: 'vyletel', x: q.x, y: q.y, z: q.z }); o.news.push('bounce', 'buzz:60'); continue;
        }
        const f = flight.get(o); if (f) { if (o.ground || o.dead || o.held || o.slam || o.air || o.y < -8) flight.delete(o); else { o.vx = f.vx + o.ix * 2.6; o.vz = f.vz + o.iz * 2.6; o.loose = .3; for (const s of stars) if (!s.got && hypot(s.x - o.x, s.y - o.y - .5, s.z - o.z) < 1.9) { s.got = 1; m.news.push({ e: 'zvezda', x: s.x, y: s.y, z: s.z, n: stars.filter(q => q.got).length }); o.news.push('buzz:40'); } } }
        if (!free(o) || o.ground && o.y < .05 && !(hypot(o.x - X - A.u, o.z - Z - A.w) < A.r * .7)) continue; for (const [c, back] of [[A, false], [C, true]]) if (o.y < A.h * .8 && o.y > -.4 && o.vy <= 0 && near(o, X + c.u, Z + c.w, A.r * .86)) { o.held = { by: m, t: 0, back }; o.asked.length = 0; if (back) S.back = 1; m.news.push({ e: 'plyuh', x: o.x, y: .5, z: o.z }); o.news.push('buzz:20'); break; }
      }
      if (!m.done && heroes.every(o => !inoeOf(o) && T.on(o, 29.5, 42.5, 7) && o.ground)) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 36 }); }
    },
    forget(o) { flight.delete(o); },
    phone: o => aim.by === o ? { left: 'Крутить стакан', right: ['↑ Прыжок', '↔ Камера'] } : null,
    look: o => flight.has(o) ? { yaw: aim.yaw * .7, pitch: .34, more: 3, speed: 3 } : aim.by === o ? { yaw: aim.yaw * .35, pitch: .3, more: 4.5, speed: 1.6 } : null,
    // Бот: ты в круге, значит, он прыгает. Ты идёшь к стакану: он в круге и целится, каждый раз в новое место
    bot(me, friend, dt) {
      const level = m.level, w = friend.z - Z; if (!T.on(friend, -.5, 42.5, 8) || m.done || inoeOf(friend)) { hold = 0; return null; } if (!me.ground && flight.has(me)) return wait; const over = me.z > Z + 28 && me.ground, go = (u, w, more) => walk(level, me, X + u, Z + w, more);
      if (w > 28) return over ? null : hopIn(level, me); if (over) return go(C.u, C.w - 2.2);
      if (near(friend, X + RING.u, Z + RING.w, RING.r + .3)) { hold = hypot(friend.vx, friend.vz) < .6 ? hold + dt : 0; if (hold > 1.1 || me.y > .3 || !me.ground) return hopIn(level, me); return go(A.u + .4, A.w - 2.4); } hold = 0;
      if (w > 11.5) return wait; const want = stars.find(s => !s.got) ?? { x: X, z: Z + 21, y: 5 }, goal = best(want), a = (goal.a) / .8, d = (goal.d - 17.5) / 10; return go(RING.u + a * RING.r * .82, RING.w + d * RING.r * .82, { close: .08, hop: false });
    },
    vid: () => import('./ideya-stakany-vid.js'),
  };
  function hopIn(level, me) { const dx = X + A.u - me.x, dz = Z + A.w - me.z, d = hypot(dx, dz) || 1; if (me.ground && d < 2.5 && d > 1) me.asked.push('up'); if (d > 6) return walk(level, me, X + A.u, Z + A.w - 2, {}); const k = me.ground ? 1 : min(1, d * .9); return { x: dx / d * k, z: dz / d * k, low: false }; }
  // Каким прицелом пройти через звезду и всё-таки упасть на ту сторону
  function best(s) { let b = { a: 0, d: 25.5 }, least = 99; const keep = { ...aim }; for (let a = -.8; a <= .801; a += .05) for (let d = 21; d <= 27.4; d += .5) { aim.yaw = a; aim.dist = d; const q = muzzle(), f = shape(); if (abs(q.x + f.vx * f.t - X) > 5.4 || q.z + f.vz * f.t < Z + 31 || q.z + f.vz * f.t > Z + 41) continue; let n = 99; for (let t = 0; t < f.t; t += .06) n = min(n, hypot(q.x + f.vx * t - s.x, q.y + arcY(f.up, t) - s.y + .5, q.z + f.vz * t - s.z)); if (n < least) { least = n; b = { a, d }; } } Object.assign(aim, keep); return b; }
  for (const s of stars) { const b = best(s); Object.assign(s, reach(b)); } // звезда висит ровно на той дуге, которой до неё долетают
  function reach({ a, d }) { const keep = { ...aim }; Object.assign(aim, { yaw: a, dist: d }); const q = muzzle(), f = shape(), t = f.t * .52, r = { x: q.x + f.vx * t, y: q.y + arcY(f.up, t) + .5, z: q.z + f.vz * t }; Object.assign(aim, keep); return r; }
  T.sign(T.name, 0, 4.6, 1); return m;
}
