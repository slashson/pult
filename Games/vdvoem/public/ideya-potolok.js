// Идея «Вверх ногами». Наступил на стрелку: упал на потолок и ходишь по нему, а напарник внизу. Каждый открывает дорогу другому: кнопка на потолке раскатывает мост внизу, кнопка внизу поднимает стенку на потолке.
// Потолок это «иное место» (inoe.js): дед там ходит по обычным правилам, перевёрнут только рисунок.
import { clamp, free, mix, near, prune, soft, wait, walk, news } from './chernovik-pravila.js';
import { inoeOf, makeInoe, move, real } from './inoe.js';
export const H = 8.5, WALL = 6.9; // высота потолка и стенки на нём: стенку не перепрыгнуть, а внизу под ней ещё можно пройти
const { hypot } = Math;
export function makePotolok(T) {
  const { X, Z } = T, S = makeInoe({ name: 'потолок', from: { x: X, y: H, z: Z }, to: { x: X, y: 200, z: Z }, flip: true }), at = (u, w) => ({ x: X + u, z: Z + w }), top = (u, w) => { const p = S.there({ x: X + u, y: H, z: Z + w }); return p; };
  T.page(-6, 6, 0, 9); T.page(-2.6, 2.6, 19, 23.5); T.page(-6, 6, 33.5, 42); const pages = [...T.solids];
  const lid = [[3, 16.5], [20, 29], [32.5, 40]].map(([a, b]) => T.box(-5, 5, a, b, H, H + .5, { kind: 'plain', top: 'paper', color: '#f3ecda' }));
  const live = more => T.solid(0, 0, 0, 0, -400, -399, more), bridges = [{ from: 9, to: 19, k: 0, s: live() }, { from: 23.5, to: 33.5, k: 0, s: live() }], walls = [{ w: 14.4, k: 1, s: live() }, { w: 27.4, k: 1, s: live() }];
  // Кнопки: up: на потолке. Наверху они открывают мосты, внизу стенки
  const buttons = [{ u: 0, w: 11.6, up: true, opens: bridges[0] }, { u: 0, w: 21.2, up: false, opens: walls[0] }, { u: 0, w: 24.6, up: true, opens: bridges[1] }, { u: -2.6, w: 37, up: false, opens: walls[1] }].map(b => ({ ...b, on: false, dip: 0 }));
  const pads = [{ u: 3.2, w: 5, up: false }, { u: -3.2, w: 5, up: true }, { u: 0, w: 37, up: true }].map(p => ({ ...p, glow: 0 }));
  for (const s of [...pages, ...lid, ...bridges.map(b => b.s), ...walls.map(w => w.s)]) T.solids.push(S.copy(s));
  function lay() {
    for (const b of bridges) Object.assign(b.s, b.k > .02 ? { x0: X - 1.3, x1: X + 1.3, z0: Z + b.from - .1, z1: Z + b.from + (b.to - b.from) * b.k, y0: -.3, y1: 0 } : { y0: -400, y1: -399 });
    for (const q of walls) Object.assign(q.s, q.k > .02 ? { x0: X - 5, x1: X + 5, z0: Z + q.w, z1: Z + q.w + .4, y0: H - WALL * q.k, y1: H } : { y0: -400, y1: -399 }); S.refresh();
  }
  lay(); let empty = 0, slow = 0;
  const m = {
    name: T.name, T, S, bridges, walls, buttons, pads, done: false, news: news(), spots: [[X, Z + 6, 0], [X, Z + 21, 0]], r: .9, H,
    step(level, heroes, dt) {
      const all = heroes.map(o => ({ o, up: inoeOf(o) === S, r: real(o) })), here = all.filter(q => T.on(q.r, -1, 43, 8)); m.live = here.length > 0; empty = here.length ? 0 : empty + dt; if (empty > 4) { for (const b of buttons) b.on = false; m.done = false; empty = 0; }
      for (const p of pads) p.glow = Math.max(0, p.glow - dt * 1.6);
      for (const { o, up, r } of here) if (free(o) && o.ground) {
        for (const b of buttons) if (b.up === up && !b.on && near(r, X + b.u, Z + b.w, 1.05)) { b.on = true; m.news.push({ e: 'knopka', x: r.x, z: r.z, up }); o.news.push('buzz:30'); }
        const p = pads.find(p => p.up === up && near(r, X + p.u, Z + p.w, .85)); if (p) { p.glow = 1; move(o, up ? null : S); o.fallen = 0; m.news.push({ e: 'perevorot', x: r.x, z: r.z, up }); o.news.push('buzz:60'); }
      }
      for (const b of buttons) { const q = b.opens, to = b.up ? (b.on ? 1 : 0) : b.on ? 0 : 1; if (q.k !== to) q.k = clamp(q.k + Math.sign(to - q.k) * dt / .7); if (b.on && Math.abs(q.k - to) > .02) m.busy = 1; } m.busy = Math.max(0, (m.busy ?? 0) - dt * 3); lay();
      if (!m.done && all.every(q => !q.up && T.on(q.r, 33, 42.5, 7) && q.o.ground)) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 37 }); }
    },
    // Упал с потолка вверх, в небо: возвращается туда, где стоял
    after(level, heroes) { for (const o of heroes) if (inoeOf(o) === S) { prune(level, o); if (o.y < 200 - 9) { const p = o.safe?.[0] ?? { ...top(-3.2, 7), y: 200 }; Object.assign(o, { x: p.x, y: p.y + 2.5, z: p.z, vx: 0, vy: 0, vz: 0, ground: false, slam: false, air: false, on: null, loose: 0 }); o.news.push('table'); } } },
    bot(me, friend, dt) {
      const level = m.level, his = inoeOf(friend) === S, mine = inoeOf(me) === S, r = real(friend), w = r.z - Z; if (!his && !mine && (!T.on(r, -.5, 42, 7) || m.done || w > 33)) return null;
      const [c1, f1, c2, f2] = buttons.map(b => b.on), go = (u, w) => walk(level, me, X + u, Z + w), up = (u, w) => { const p = top(u, w); return walk(level, me, p.x, p.z); };
      if (mine) return !c1 ? up(0, 11.6) : walls[0].k > .3 ? up(1.6, 12.4) : !c2 ? up(0, 24.6) : walls[1].k > .3 ? up(1.6, 25.4) : up(0, 37);
      if (his) return !c1 || bridges[0].k < 1 && me.z < Z + 18 ? go(-1, 7.4) : !f1 ? go(0, 21.2) : !c2 || bridges[1].k < 1 && me.z < Z + 32 ? go(1.2, 22.4) : !f2 ? go(-2.6, 37) : go(2.6, 38);
      slow = hypot(friend.vx, friend.vz) < 1 ? slow + dt : 0; const wants = pads.some(p => !p.up && near(r, X + p.u, Z + p.w, 2.6)); // человек сам идёт к стрелке: не мешаем
      if (w > 7 && !wants || slow > 2.5 && !wants) return go(3.2, 5); return hypot(me.x - r.x, me.z - r.z) > 3 ? null : wait;
    },
    // Своя камера, пока он на этой полосе: видно оба пола сразу, и свой, и тот, что над головой. Высоты от своего пола: где камера, куда смотрит, и как далеко
    // Внизу под стенкой камера пролезает вместе с ним: стенка висит, не доставая до пола (H - WALL), а сзади она закрыла бы деда или прижала камеру к спине. far: сколько от него до стенки в сторону камеры
    view(o, look) {
      const p = inoeOf(o); if (p && p !== S || o.y < (p ? 200 : 0) - .3) return null; const r = real(o); if (!T.on(r, 1.5, 39.5, 7)) return null; const v = { floor: p ? 200 : 0, up: 5.6, to: 3.7, back: 12.6, wide: .55, mid: X }; if (p || !look || Math.abs(look.z) < .05) return v;
      for (const q of walls) { const far = (r.z - Z - q.w - .2) / look.z, k = q.k * (far < 0 ? soft(clamp((far + 6) / 5)) : 1); if (k < .01 || far > 13.6) continue; const low = far < 7.4 ? 1 : 1 - soft(clamp((far - 7.4) / 5)), back = far < 7.4 ? 6.4 : Math.min(12.6, far - 1); v.up = Math.min(v.up, mix(5.6, mix(5.6, 1.15, low), k)); v.to = Math.min(v.to, mix(3.7, mix(3.7, .95, low), k)); v.back = Math.min(v.back, mix(12.6, back, k)); v.wide = Math.min(v.wide, .55 * (1 - k * low)); v.clear = true; }
      return v;
    },
    vid: () => import('./ideya-potolok-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
