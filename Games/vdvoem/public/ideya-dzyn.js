// Идея «Дзынь». Прыгнули вместе и вместе ещё раз прыгнули в воздухе: рюмки чокнулись, и обоих подбросило вдвое выше. Не приземлились: можно чокаться дальше, хоть до облаков.
// Кнопки новой нет: это тот же второй прыжок, просто вдвоём и вовремя.
import { FEEL } from './sim.js';
import { arc, clamp, free, news, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, abs, max, min, sqrt } = Math;
export const WINDOW = .36, REACH = 2.9, KICK = 25, SHELVES = [[-1, 7.4], [1, 14.8], [-1, 22.2]], IN = 2.6, OUT = 6.7, FROM = 14, TO = 22, BELL = { w: 18, y: 31 }, ROOF = 37; // насколько вместе надо нажать, с какого расстояния достают, сила, полки [с какого бока, высота], от и до вбок и вглубь (посередине шахта), колокол, балка
export function makeDzyn(T) {
  const { X, Z } = T; T.page(-6, 6, 0, 41); for (const [s, y] of SHELVES) T.box(s < 0 ? -OUT : IN, s < 0 ? -IN : OUT, FROM, TO, y - .35, y, { kind: 'wood', color: '#dcb670' });
  for (const u of [-7.3, 7.3]) for (const w of [FROM - .6, TO + .6]) T.draw({ t: 'pencil', x: X - 1600 + u, z: Z + w, y0: -9, y1: ROOF, color: T.color, r: .5 });
  const eyes = new WeakMap(), S = { press: [-9, -9], chain: 0, wave: null, bell: 0, swing: 0, rung: 0, best: 0, t: 0 }; let empty = 0, lost = 0, follow = 0, side = 1;
  const inside = o => T.on(o, -1, 41.5, 7.6) && !inoeOf(o), ring = () => { S.swing = 1; if (S.t - S.rung < 1.2) return; S.rung = S.t; m.news.push({ e: 'kolokol', x: X, y: BELL.y, z: Z + BELL.w }); if (!m.done) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + BELL.w }); } };
  const m = {
    name: T.name, T, S, done: false, news: news(), spots: [[X - .6, Z + 16, 0], [X - 4.6, Z + 17, SHELVES[2][1]]], r: 1,
    step(level, heroes, dt) {
      S.t += dt; const all = heroes.filter(inside); empty = all.length ? 0 : empty + dt; if (empty > 4) m.done = false; S.swing = max(0, S.swing - dt * .22); for (const o of heroes) { const e = eyes.get(o); if (!e || abs(e.y - o.y) > 14) eyes.set(o, { y: o.y, fly: 0 }); else { e.y += (o.y - e.y) * (1 - Math.exp(-dt * 8)); e.fly = o.ground ? 0 : S.chain ? 1 : e.fly; } } if (S.wave && (S.wave.t += dt) > 1) S.wave = null;
      heroes.forEach((o, i) => { if (inside(o) && !o.ground && free(o) && !o.slam && o.asked.includes('up') && S.t - S.press[i] > .12) { S.press[i] = S.t; m.news.push({ e: 'zamah', x: o.x, y: o.y + 1, z: o.z }); } if (inside(o) && hypot(o.z - Z - BELL.w, o.y + .9 - BELL.y, o.x - X) < 1.9) ring(); }); if (heroes.every(o => o.ground)) S.chain = 0;
      const [a, b] = heroes; if (!b || !inside(a) || !inside(b) || a.ground || b.ground || !free(a) || !free(b) || a.slam || b.slam || S.t - S.press[0] > WINDOW || S.t - S.press[1] > WINDOW || hypot(a.x - b.x, a.y - b.y, a.z - b.z) > REACH) return;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 1, z: (a.z + b.z) / 2 }, up = KICK * clamp((80 - mid.y) / 34); if (up < 6) return; // выше облаков уже не подбрасывает: там начинаются иные места
      S.press.fill(-9); S.chain++; S.best = max(S.best, S.chain); S.wave = { ...mid, t: 0, n: S.chain }; m.news.push({ e: 'dzyn', ...mid, n: S.chain });
      for (const o of heroes) { o.asked = o.asked.filter(e => e !== 'up'); Object.assign(o, { vy: up + clamp((mid.y - 1 - o.y) * 2.4, -4, 4), ground: false, air: false, on: null, coyote: 0, slam: false }); o.y += .02; o.vx += (mid.x - o.x) * .6; o.vz += (mid.z - o.z) * .6; o.news.push('bounce', 'buzz:70'); } if (hypot(mid.x - X, mid.z - Z - BELL.w) < 6 && abs(mid.y - BELL.y) < 6) ring();
    },
    phone: o => !T.on(o, 0, 41.5, 7) || inoeOf(o) ? null : { right: o.ground ? ['↑ Прыгайте вместе', '↔ Камера'] : ['↑ Ещё раз: дзынь!', '↓ Удар вниз'] },
    look: o => T.on(o, 7, 32, 7) && !inoeOf(o) ? { yaw: 0, pitch: o.ground ? .2 : .3, more: 1.35, speed: .9 } : null,
    // Чокнулись: камера летит за ним, а не ждёт внизу
    view(o) { const e = eyes.get(o); return e?.fly && inside(o) && !o.ground && !o.held ? { floor: e.y, up: 4.2, to: 2.3, back: 10.5, wide: .5, mid: X, quick: .3, slow: .7 } : null; },
    // Бот прыгает, когда прыгнул ты, держится рядом и чокается, как только ты поднял рюмку. Отстал: догоняет одним большим прыжком
    bot(me, friend, dt) {
      const level = m.level, i = me.kind === friend.kind ? 1 : null, f = m.men.indexOf(friend), q = m.men.indexOf(me); if (!inside(friend) || i !== null) return null; if (abs(friend.x - X) > 1.6) side = friend.x > X ? -1 : 1; const x = friend.x + side * 1.25, z = friend.z, dx = x - me.x, dz = z - me.z, d = hypot(dx, dz);
      if (!me.ground) { if (S.t - S.press[f] < WINDOW * .8 && S.t - S.press[f] > .06 && S.t - S.press[q] > .4) me.asked.push('up'); return { x: clamp(dx * 1.4 + friend.vx / FEEL.run, -1, 1), z: clamp(dz * 1.4 + friend.vz / FEEL.run, -1, 1) }; }
      if (!friend.ground && friend.vy > 3 && d < 4 && abs(friend.y - me.y) < 3.5) { follow += dt; if (follow > .03) me.asked.push('up'); return { x: clamp(dx, -1, 1), z: clamp(dz, -1, 1) }; } follow = 0; const up = friend.y - me.y;
      if (friend.ground && up > 2.5) { lost += dt; if (lost > .9 && d < 9) { lost = 0; const h = up + 1.6, a = arc(h, up); Object.assign(me, { vy: a.up, vx: dx / a.t, vz: dz / a.t, ground: false, on: null, air: true, loose: a.t * .8 }); me.news.push('jump'); return { x: 0, z: 0 }; } return d > 7 ? walk(level, me, X + 1, Z + 12, { hop: false }) : wait; } lost = 0;
      return d > .5 ? walk(level, me, clamp(x, X - 5.4, X + 5.4), clamp(z, Z + .8, Z + 40), { hop: up > -1.5 && friend.y < 1 }) : wait;
    },
    sounds: {
      dzyn(v, e, { tone, rustle }) { const k = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2][min(7, e.n - 1)]; for (const [f, t, a] of [[2093, .9, .13], [3140, .7, .08], [4710, .5, .05], [6280, .3, .03]]) tone([f * k, f * k * .998], t, 'sine', a * v); tone([2480 * k, 2470 * k], .8, 'sine', .07 * v, .012); rustle(5200, 7600, .05, .3 * v); tone([190, 420], .16, 'sine', .22 * v); rustle(900, 3800, .38, .16 * v, .03); },
      zamah: (v, e, { tone }) => tone([1900, 2100], .06, 'sine', .035 * v),
      kolokol(v, e, { tone }) { for (const [f, t, a] of [[262, 2.8, .2], [524, 2.2, .14], [629, 1.8, .11], [786, 1.4, .08], [1048, 1.1, .06], [1410, .7, .04]]) tone([f, f * .998], t, 'sine', a * v); },
    },
    vid: () => import('./ideya-dzyn-vid.js'),
  };
  const { step } = m; m.step = (level, heroes, dt, inputs) => { m.men = heroes; step(level, heroes, dt, inputs); }; m.men = [];
  T.sign(T.name, 0, 4.6, 1); return m;
}
