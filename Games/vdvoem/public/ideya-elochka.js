// Идея «Ёлочка». Огромное пианино, на нём играют ногами: загорелась цветная клавиша, кто ближе, тот на неё и наступает. Каждая верная нота летит игрушкой на бумажную ёлку, и ёлка растёт. Две ноты сразу берут только вдвоём.
// Ошибиться нельзя: любая клавиша просто звучит, чёрные тоже. Ударил по клавише вниз: громко. Чихнул: пробежало по всем. Мелодия Л. Бекмана (1905), слов здесь нет.
import { clamp, free, mix, news, soft, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, abs, max, min, floor, sign, sin, cos } = Math;
export const WIDE = 1.4, MANY = 8, KEYS = { w0: 9, w1: 16, y: .22, up: .09 }, BLACK = { w0: 12.5, half: .4, y: .55, after: [0, 1, 3, 4, 6] }, PANEL = { w0: 16.2, w1: 17, y: 3.7, u: 6.6 }, TREE = { w: 21 }; // ширина клавиши, сколько белых, где лежат; чёрные стоят после белых с этими номерами; доска с нотами; где ёлка
export const TINT = ['#d2574c', '#e08a3c', '#dfb53a', '#6fa457', '#3a9a90', '#4f82cf', '#7c66bd', '#c0609a'], MIDI = [55, 57, 59, 60, 62, 64, 65, 67, 56, 58, 61, 63, 66];
// Какую клавишу следующей. Пара: две сразу, на каждой свой дед
export const SONG = [0, 5, 5, 4, 5, 3, 0, 0, 0, 5, 5, 6, 4, [2, 7], 0, 1, 1, 6, 6, 5, 4, 3, 0, 5, 5, 4, 5, [3, 7]].map(k => Array.isArray(k) ? k : [k]), PHRASES = [[0, 8], [8, 14], [14, 22], [22, 28]];
// Когда всё сыграно, пианино играет само: такт четыре доли, первая нота из-за такта, две длинные по три доли. Под мелодией бас и аккорд
const BEAT = .37, LONG = 1 + 4 * 8, TUNE = [], C_ = [48, 52, 55], G_ = [43, 53, 59], F_ = [41, 57, 60], CHORDS = [C_, C_, C_, C_, C_, G_, G_, G_, F_, F_, C_, C_, C_, G_, C_, C_]; /* на каждые две доли: бас и две ноты */ { let b = 0; SONG.forEach((keys, n) => { TUNE.push({ b, keys }); b += n === 13 || n === 27 ? 3 : 1; }); }
export const uOf = k => k < MANY ? (k - MANY / 2 + .5) * WIDE : (BLACK.after[k - MANY] + 1 - MANY / 2) * WIDE, hz = m => 440 * 2 ** ((m - 69) / 12);
export function makeElochka(T) {
  const { X, Z } = T, half = MANY / 2 * WIDE; T.page(-7, 7, 0, 25);
  for (let k = 0; k < MANY; k++) T.solid(uOf(k) - WIDE / 2, uOf(k) + WIDE / 2, KEYS.w0, KEYS.w1, -.3, KEYS.y); BLACK.after.forEach((_, j) => T.solid(uOf(MANY + j) - BLACK.half, uOf(MANY + j) + BLACK.half, BLACK.w0, KEYS.w1, 0, BLACK.y));
  T.box(-PANEL.u, PANEL.u, PANEL.w0, PANEL.w1, 0, PANEL.y, { kind: 'crayon', color: '#7a5340' }); for (const s of [-1, 1]) T.box(s > 0 ? half : -PANEL.u, s > 0 ? PANEL.u : -half, KEYS.w0 - .2, PANEL.w0, 0, .95, { kind: 'crayon', color: '#7a5340' }); T.solid(-PANEL.u - .15, PANEL.u + .15, PANEL.w0 - .35, PANEL.w1 + .15, PANEL.y, PANEL.y + .22); T.solid(-.5, .5, TREE.w - .5, TREE.w + .5, 0, 2.7); T.solid(-.5, .5, TREE.w - .5, TREE.w + .5, 2.7, 9, { through: true }); // ствол. Выше 2,7 он только затем, чтобы на ёлку не запрыгивали: самолётик и камера проходят, ёлка перед ними пригибается
  const S = { n: 0, since: 0, down: new Array(13).fill(0), play: null, total: 0 }, last = new WeakMap(), hold = new WeakMap(); let home = 0, step_ = 0, plane = null, brushed = false; const bow = { x: 0, z: 0, vx: 0, vz: 0 };
  // Летит самолётик: ёлка ложится набок, пропускает его и качается
  function lean(level, dt) {
    plane ??= level.mechs?.list?.find(q => q.rings && q.P)?.P ?? null; let x = 0, z = 0; const p = plane; if (p?.fly && p.y < 13 && m.grown() > 0) { const dx = X - p.x, dz = Z + TREE.w - p.z, far = hypot(dx, dz), side = dx * cos(p.yaw) - dz * sin(p.yaw), k = soft(clamp((14 - far) / 7, 0, 1)) * clamp((6.5 - abs(side)) / 3, 0, 1) * 1.32 * (side < 0 ? -1 : 1); x = cos(p.yaw) * k; z = -sin(p.yaw) * k; if (far < 3.6 && !brushed) { brushed = true; m.news.push({ e: 'igolki', x: p.x, y: p.y, z: p.z, n: m.grown() }); } if (far > 9) brushed = false; } else brushed = false;
    const held = x || z, k = held ? 130 : 42, d = held ? 19 : 2.4; bow.vx += ((x - bow.x) * k - bow.vx * d) * dt; bow.vz += ((z - bow.z) * k - bow.vz * d) * dt; bow.x += bow.vx * dt; bow.z += bow.vz * dt; if (!held && hypot(bow.x, bow.z, bow.vx, bow.vz) < .002) bow.x = bow.z = bow.vx = bow.vz = 0;
  }
  const inside = o => T.on(o, -1, 25, 8) && !inoeOf(o), at = o => ({ x: X, z: Z + KEYS.w0 + 2, u: o.x - X, w: o.z - Z });
  // На какой клавише стоит. Край соседней не считается, пока не зашёл на неё чуть глубже
  function keyOf(o, was = -1) { const u = o.x - X, w = o.z - Z; if (w < KEYS.w0 - .15 || w > KEYS.w1 || abs(u) > half || o.y > BLACK.y + .3) return -1; if (w > BLACK.w0 - .1 && o.y > (KEYS.y + BLACK.y) / 2) { const j = BLACK.after.findIndex((_, j) => abs(u - uOf(MANY + j)) < BLACK.half + .3); if (j >= 0) return MANY + j; } const k = clamp(floor(u / WIDE + MANY / 2), 0, MANY - 1); return was >= 0 && was < MANY && abs(u - uOf(was)) < WIDE / 2 + .1 ? was : k; }
  const now = () => S.play || S.n >= SONG.length ? null : SONG[S.n], say = (e, o, more = {}) => m.news.push({ e, x: o.x, y: o.y, z: o.z, ...more });
  function press(level, o, k, hard) {
    const q = now(); let ok = false; hold.set(o, k); if (q) { if (q.length === 1) ok = q[0] === k; else { const mate = m.men.find(p => p !== o && hold.get(p) >= 0 && hold.get(p) !== k); ok = q.includes(k) && !!mate && q.includes(hold.get(mate)); } }
    say('nota', o, { k, ok, hard, n: S.n, pair: ok && q.length > 1 ? q : null }); o.news.push(ok ? 'buzz:35' : 'buzz:12'); if (!ok) return; S.n++; S.since = 0; S.total++; for (const p of m.men) if (inside(p) && q.length > 1) p.news.push('buzz:60');
    if (S.n === SONG.length) { m.done = true; S.play = { t: -.9, i: 0, b: -1 }; m.news.push({ e: 'gotovo', x: X, z: Z + TREE.w }); }
  }
  const m = {
    name: T.name, T, S, bow, done: false, news: news(), spots: [[X, Z + 6, 0], [X, Z + KEYS.w0 + 1.6, 0]], r: 1.4, now, keyOf,
    // Сколько нот уже на ёлке: столько же и цвета на странице
    grown: () => m.done ? SONG.length : S.n, paint: () => m.done ? 1 : S.n / SONG.length * .8,
    step(level, heroes, dt) {
      m.men = heroes; lean(level, dt); S.since += dt; for (let k = 0; k < 13; k++) S.down[k] = max(0, S.down[k] - dt);
      for (const g of level.chih?.gusts ?? []) if (!g.sung && inside(g.by) && g.by.z - Z > 5) { g.sung = true; const u = g.by.x - X, way = u > 0 ? -1 : 1; m.news.push({ e: 'gliss', x: g.by.x, y: 0, z: Z + KEYS.w0, way }); for (let i = 0; i < MANY; i++) S.down[way > 0 ? i : MANY - 1 - i] = .1 + i * .045; }
      const p = S.play; if (p) { p.t += dt; const b = floor(p.t / BEAT); if (b !== p.b && b >= 0) { p.b = b; while (p.i < TUNE.length && TUNE[p.i].b <= b) { const q = TUNE[p.i++]; for (const k of q.keys) S.down[k] = BEAT * (q.keys.length > 1 ? 2.6 : .7); m.news.push({ e: 'sam', x: X, y: 1, z: Z + KEYS.w0 + 3, keys: q.keys, n: p.i - 1 }); } if (b >= 1 && b < LONG - 1) { const c = CHORDS[floor((b - 1) / 2)]; if (c && b < LONG - 2) m.news.push({ e: 'bas', x: X, y: 1, z: Z + KEYS.w0 + 3, notes: b % 2 ? [c[0]] : c.slice(1) }); } if (b > LONG + 5) { S.play = null; S.n = 0; S.since = 0; } } }
    },
    after(level, heroes) { for (const o of heroes) { const was = last.get(o) ?? { k: -1, ground: true, slam: false, vy: 0 }, ok = o.ground && !o.dead && !o.held && inside(o), k = ok ? keyOf(o, was.k) : -1; if (k >= 0) S.down[k] = max(S.down[k], .05); if (k >= 0 && (k !== was.k || !was.ground)) press(level, o, k, was.slam || !was.ground && was.vy < -20); else hold.set(o, k); last.set(o, { k, ground: o.ground, slam: o.slam, vy: o.vy }); } },
    phone(o) { if (!T.on(o, 4, 17, 7) || inoeOf(o)) return null; const q = now(); if (!q) return { right: ['Играет само', '↑ Танцуй'], left: 'Ходить' }; return { right: q.length > 1 ? ['Теперь вдвоём:', 'каждый на свою'] : ['Беги на цветную', '↑ Ту же ещё раз', '↔ Камера'], left: `Нота ${S.n + 1} из ${SONG.length}` }; },
    look: o => T.on(o, 6, 17, 7) && !inoeOf(o) ? { yaw: 0, pitch: .3, more: 1, speed: 1 } : null,
    // Видно всё сразу: клавиши, ноты на доске и ёлку над ней
    view: o => T.on(o, 6.4, 17, 7) && !inoeOf(o) && !o.held ? { floor: 0, up: 6.3, to: 4.2, back: 11.8, wide: .72, mid: X, quick: .7, slow: .8, clear: true } : null,
    // Бот играет другой рукой: берёт только ноты в трёх клавишах от тебя и дальше, а к остальным не лезет. Ждёт у своей следующей
    bot(me, friend, dt) {
      if (!inside(friend) || !inside(me) || friend.z - Z < 5) return null; const level = m.level, fu = friend.x - X, fk = clamp(fu / WIDE + MANY / 2 - .5, 0, MANY - 1), u = me.x - X, w = me.z - Z, k0 = me.ground ? keyOf(me) : -1, q = now(); step_ += dt; if (!me.ground) return { x: clamp((home - me.x) * 1.4, -1, 1) * .6, z: 0 };
      if (!q) { home = X + (fu > 0 ? -2.1 : 2.1); if (S.play && S.play.t > 0 && k0 >= 0 && S.play.b % 2 === 0 && step_ > .5) { step_ = 0; me.asked.push('up'); } return walk(level, me, home, Z + 10.4, { hop: false, close: .3 }); }
      const mine = k => abs(k - fk) >= 2.6, pair = q.length > 1; let k = -1, go = false; if (pair) { k = abs(q[0] - fk) > abs(q[1] - fk) ? q[0] : q[1]; go = true; } else if (mine(q[0])) { k = q[0]; const comes = sign(k - fk) === sign(friend.vx) && abs(friend.vx) > 2; go = S.since > (comes ? 1.1 : .3); } else for (let j = S.n + 1; j < min(SONG.length, S.n + 6) && k < 0; j++) { const c = SONG[j].filter(mine); if (c.length) k = c[0]; } if (k < 0) k = fk < 3.5 ? 5 : 1;
      const to = uOf(k); home = X + to; if (go && k0 === k) { if (!pair && S.since > .22 && step_ > .3) { step_ = 0; me.asked.push('up'); } return walk(level, me, X + to, Z + 10.3, { hop: false, close: .3 }); } if (go) step_ = min(step_, .2);
      if (w > KEYS.w0 - .5 && abs(u - to) > .62) return walk(level, me, X + mix(u, to, .35), Z + KEYS.w0 - .95, { hop: false, close: .1 }); return walk(level, me, X + to, Z + (go && abs(u - to) < .5 ? 10.3 : KEYS.w0 - .75), { hop: false, close: .15 });
    },
    forget(o) { last.delete(o); hold.delete(o); },
    sounds: {
      nota(v, e, t) { grand(t, MIDI[e.k], v * (e.hard ? .5 : .32), 0); if (e.hard) { grand(t, MIDI[e.k] - 12, v * .34, 0); t.rustle(300, 120, .12, .3 * v); } if (e.ok) { const f = hz(MIDI[e.k] + 24); t.tone([f, f], .5, 'sine', .045 * v, .03); } if (e.pair) for (const k of e.pair) if (k !== e.k) grand(t, MIDI[k], v * .3, .01); },
      sam(v, e, t) { for (const k of e.keys) { grand(t, MIDI[k] + 12, v * .26, 0); grand(t, MIDI[k], v * .16, 0); } }, bas(v, e, t) { for (const n of e.notes) grand(t, n, v * .13, 0); },
      gliss(v, e, t) { for (let i = 0; i < MANY; i++) grand(t, MIDI[e.way > 0 ? i : MANY - 1 - i], v * (.12 + i * .02), i * .045); },
      igolki(v, e, { tone, rustle }) { rustle(2600, 900, .5, .5 * v); rustle(5200, 2600, .3, .22 * v, .06); for (let i = 0; i < min(7, 1 + e.n / 4); i++) { const f = hz(MIDI[i * 3 % 8] + 36); tone([f, f * .998], .6, 'sine', .03 * v, i * .05); } }, // самолётик прошелестел по веткам, игрушки звякнули
      igrushka(v, e, { tone }) { const f = hz(MIDI[e.k] + 36); tone([f, f * .998], .7, 'sine', .035 * v); },
    },
    vid: () => import('./ideya-elochka-vid.js'),
  };
  // Струна: удар молоточка, тон и два призвука, низкие звучат дольше
  const grand = ({ tone, rustle }, n, v, w) => { const f = hz(n), long = clamp(1.9 - (n - 40) / 50, .7, 1.9); tone([f, f * .999], long, 'triangle', v * .8, w); tone([f * 2, f * 2.001], long * .55, 'sine', v * .3, w); tone([f * 3, f * 3.003], long * .28, 'sine', v * .12, w); rustle(2600, 1100, .02, v * .35, w, 1.2); };
  m.men = []; T.sign(T.name, 0, 4.6, 1); return m;
}
