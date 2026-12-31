// Идея «Подкидная доска», как в цирке. Один стоит на нижнем краю, другой прыгает на верхний и бьёт вниз: первый улетает. Падая, он бьёт по своему краю, и улетает второй. Каждый удар вниз подбрасывает всё выше.
// Кнопки новой нет: это обычный удар вниз, просто по доске.
import { arc, clamp, free, news, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
import { HALF, LOW, TALL } from './sim.js';
const { hypot, abs, max, min, sign, exp } = Math;
export const AXLE = { w: 14, y: .86 }, ARM = 4.2, SWAY = .72, WIDE = 1.15, POST = { w: 17.4, top: 25 }, TOP = 25.5, STARS = [[-1, 8.5], [1, 12.5], [-1, 16.5], [1, 20.5]], END = 3.35; // ось, плечо доски, на сколько ходят края, полширины, силомер и его верх, выше чего не подбросит, звёзды [край, высота], где стоят на краю
export function makeDoska(T) {
  const { X, Z } = T, N = 6; T.page(-6, 6, 0, 41); T.solid(-1.25, 1.25, POST.w - .3, POST.w + .3, 0, POST.top); const parts = Array.from({ length: N }, (_, i) => ({ u: -ARM + (i + .5) * ARM * 2 / N, s: T.solid(-ARM + i * ARM * 2 / N, -ARM + (i + 1) * ARM * 2 / N, AXLE.w - WIDE, AXLE.w + WIDE, 0, 1, { bed: true }) }));
  const S = { a: 1, to: 1, n: 0, last: 0, best: 0, high: 0, rest: 0 }, men = new WeakMap(), stars = STARS.map(([s, y]) => ({ x: X + s * END, y, z: Z + AXLE.w, got: false })); let empty = 0, hi = 0, role = 0, leap = false; // a: наклон, 1 правый край внизу. n: сколько ударов подряд, last: на сколько подбросило
  const inside = o => T.on(o, -1, 41.5, 8) && !inoeOf(o), info = o => { let q = men.get(o); if (!q) men.set(o, q = { ground: true, vy: 0, slam: false, fly: 0, side: 1 }); return q; }, topAt = u => AXLE.y - S.a * SWAY * clamp(u, -ARM, ARM) / ARM, over = o => abs(o.x - X) < ARM + .35 && abs(o.z - Z - AXLE.w) < WIDE + .3, endOf = o => over(o) && abs(o.x - X) > 1.5 ? sign(o.x - X) : 0, on = o => o.ground && !o.dead && over(o) && abs(o.y - topAt(o.x - X)) < .5;
  const set = () => { for (const p of parts) { p.s.y1 = topAt(p.u); p.s.y0 = p.s.y1 - .2; } }; set();
  // Край с размаху пошёл вниз: кто стоял на другом, летит
  function hit(level, o, q) {
    const side = endOf(o), hard = q.slam || q.vy < -30; if (!side || side === S.to || q.vy > -5) return; S.to = side; const mate = m.men.find(p => p !== o && on(p) && endOf(p) === -side && free(p)); m.news.push({ e: 'dosk', x: o.x, y: o.y, z: o.z, hard, mate: !!mate }); o.news.push('buzz:50');
    if (!mate) { S.n = 0; return; } S.n = hard ? S.n + 1 : max(0, S.n - 1); S.last = hard ? min(TOP, 3.4 + S.n * 4.1) : max(3.4, S.last - 3.5); const f = info(mate); Object.assign(mate, { vy: arc(S.last, 0).up, vx: 0, vz: 0, ground: false, air: true, on: null, coyote: 0, jumpT: 0, slam: false, low: false }); mate.y += .06; Object.assign(f, { fly: 1, side: -side, ground: false }); mate.asked.length = 0; mate.news.push('bounce', 'buzz:80'); m.news.push({ e: 'podkinul', x: mate.x, y: mate.y, z: mate.z, n: S.n, h: S.last });
  }
  const m = {
    name: T.name, T, S, stars, done: false, news: news(), spots: [[X + END, Z + AXLE.w - 2.4, 0], [X, Z + 26, 0]], r: 1.6, topAt,
    step(level, heroes, dt, inputs) {
      m.men = heroes; const all = heroes.filter(inside); empty = all.length ? 0 : empty + dt; if (empty > 4) { m.done = false; S.best = 0; for (const s of stars) s.got = false; }
      const riders = heroes.filter(o => inside(o) && on(o)), before = riders.map(o => topAt(o.x - X)); if (abs(S.to - S.a) > .001) S.a += clamp(S.to - S.a, -dt / .05, dt / .05); else { const sum = riders.reduce((s, o) => s + clamp((o.x - X) / 2.4, -1, 1), 0); S.rest = sum * S.to < -.55 ? S.rest + dt : 0; if (S.rest > .12) { S.to = -S.to; S.rest = 0; m.news.push({ e: 'skrip', x: X, y: 1, z: Z + AXLE.w }); } } set(); // вошёл на пустую доску: она мягко переваливается под ним
      riders.forEach((o, i) => { const y = topAt(o.x - X); if (abs(y - before[i]) > 1e-4) o.y = max(o.y, y) === y || y < before[i] ? y : o.y; });
      // Стоял под поднятым краем, а доска легла: он оказывается на ней, а не внутри неё
      for (const o of heroes) { if (!inside(o) || !free(o) || on(o)) continue; let y = 0; for (const { s } of parts) if (o.x > s.x0 - HALF + .04 && o.x < s.x1 + HALF - .04 && o.z > s.z0 - HALF + .04 && o.z < s.z1 + HALF - .04 && o.y < s.y1 - .02 && o.y + (o.low ? LOW : TALL) > s.y0 + .02) y = max(y, s.y1); if (y > 0) Object.assign(o, { y, vy: max(0, o.vy) }); }
      let up = 0; heroes.forEach((o, i) => {
        const q = info(o); if (!inside(o)) { q.fly = 0; return; } if (abs(o.z - Z - AXLE.w) < 7) up = max(up, o.y + max(0, o.vy) * .1); if (o.ground && !on(o)) q.fly = 0; if (q.fly && o.ground) q.fly = 0; if (!q.fly || !free(o)) return;
        S.high = max(S.high, o.y + .9); if (o.y + .9 > S.best) S.best = o.y + .9; const push = hypot(inputs[i]?.x ?? 0, inputs[i]?.z ?? 0); if (push < .25 && !o.slam) { o.vx = (X + q.side * END - o.x) * 5; o.vz = (Z + AXLE.w - o.z) * 5; o.loose = .05; } // палец не трогает стик: сам падает на свой край
        for (const s of stars) if (!s.got && hypot(o.x - s.x, o.y + .5 - s.y, o.z - s.z) < 1.7) { s.got = true; m.news.push({ e: 'zvezda', ...s, n: stars.filter(p => p.got).length }); o.news.push('buzz:40'); }
        if (!m.done && o.y + .9 > POST.top - 1) { m.done = true; m.news.push({ e: 'gong', x: X, y: POST.top, z: Z + POST.w }); m.news.push({ e: 'gotovo', x: X, z: Z + AXLE.w }); }
      });
      hi += (up - hi) * (1 - exp(-dt * (up > hi ? 14 : 2.4))); if (!heroes.some(o => info(o).fly)) S.high = max(0, S.high - dt * 14);
    },
    after(level, heroes) { for (const o of heroes) { const q = info(o); if (o.ground && !q.ground && inside(o) && on(o)) hit(level, o, q); Object.assign(q, { ground: o.ground, vy: o.vy, slam: o.slam }); } },
    phone(o) { if (!T.on(o, 4, 24, 7) || inoeOf(o)) return null; const q = info(o), side = on(o) ? endOf(o) : 0; return { right: q.fly && !o.ground ? ['↓ Бей вниз', 'по своему краю'] : side && side === S.to ? ['Стой и жди', 'Сейчас подкинут'] : ['↑ Прыгни на край', '↓ и бей вниз', '↔ Камера'] }; },
    look: o => T.on(o, 7, 21, 7) && !inoeOf(o) ? { yaw: 0, pitch: .3, more: 1.1, speed: .8 } : null,
    // Камера отъезжает ровно настолько, чтобы были видны и доска, и тот, кто наверху
    view: o => T.on(o, AXLE.w - 5, AXLE.w + 3.2, 6.5) && !inoeOf(o) && !o.held && hi > 2.2 ? { floor: hi * .5, up: 4.2, to: 1.9, back: 12.5 + hi * .92, wide: 1, mid: X, quick: .3, slow: .9, live: true } : null,
    // Бот: ты стоишь внизу, он прыгает и бьёт. Ты не на доске, он встаёт на нижний край и ждёт. Летит вниз: всегда бьёт
    bot(me, friend, dt) {
      const level = m.level, q = info(me), f = info(friend); if (!inside(friend) || !inside(me)) { leap = false; return null; } const fw = friend.z - Z, W = Z + AXLE.w; if (abs(fw - AXLE.w) > 8.5 || friend.held) { leap = false; return null; } const low = S.to, fs = friend.ground && on(friend) ? endOf(friend) : 0;
      if (q.fly && !me.ground) { if (me.vy < -3 && me.y > 2.4 && !me.slam && (fs === -q.side || me.y < 5 && f.fly === 0)) me.asked.push('down'); return wait; }
      if (leap && !me.ground) { const x = X + role * END, dx = x - me.x, dz = W - me.z; if (hypot(dx, dz) < 1.5 && me.vy < 2 && me.y > 2.3) me.asked.push('down'); return { x: clamp(dx * 1.2, -1, 1), z: clamp(dz * 1.2, -1, 1) }; } leap = false;
      if (fs && fs === low) { role = -low; const x = X + role * END, z = W - 2.7; if (hypot(me.x - x, me.z - z) < .5) { hold += dt; if (hold > .25) { hold = 0; leap = true; me.asked.push('up'); return { x: 0, z: 1 }; } return wait; } hold = 0; return on(me) && endOf(me) === role ? walk(level, me, x, z, { hop: false }) : abs(me.x - x) > 1 && me.z > W - 2 ? walk(level, me, me.x, z, { hop: false }) : walk(level, me, x, z, { hop: false }); }
      if (on(me) && endOf(me) === low) return wait; if (f.fly && !friend.ground) return wait; role = low; const x = X + low * END; if (abs(me.x - x) < .6 && me.z < W) return walk(level, me, x, W, { hop: false, close: .2 }); return me.z > W - 2 && abs(me.x - x) > 1.2 ? walk(level, me, me.x, W - 2.6, { hop: false }) : walk(level, me, x, W - 2.2, { hop: false });
    },
    sounds: {
      dosk(v, e, { tone, rustle }) { tone([e.hard ? 120 : 160, 58], .16, 'triangle', .36 * v); rustle(1800, 500, .05, .6 * v); tone([310, 240], .07, 'square', .05 * v, .012); if (e.mate) { let t = .03; for (let i = 0; i < 7; i++) { tone([210 + i * 14, 150 + i * 10], .045, 'triangle', .14 * v * (1 - i / 8), t); t += .042; } } },
      podkinul(v, e, { tone, rustle }) { tone([180, 420 + e.n * 90], .34, 'sine', .22 * v); rustle(500, 2600 + e.n * 300, .5, .2 * v); }, skrip: (v, e, { tone }) => tone([240, 330, 260], .22, 'sawtooth', .03 * v), lampa: (v, e, { tone }) => tone([420 * 1.06 ** (e.n * 2), 420 * 1.06 ** (e.n * 2)], .09, 'triangle', .09 * v),
      gong(v, e, { tone }) { for (const [f, t, a] of [[196, 3, .2], [292, 2.4, .12], [415, 1.9, .1], [523, 1.4, .07], [784, .9, .05]]) tone([f, f * .996], t, 'sine', a * v); },
    },
    vid: () => import('./ideya-doska-vid.js'),
  }; let hold = 0; m.men = [];
  T.sign(T.name, 0, 4.6, 1); return m;
}
