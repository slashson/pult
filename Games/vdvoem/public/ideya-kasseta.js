// Идея «Кассета». Встал на кассету: пять секунд тебя пишут. Потом твой двойник из плёнки повторяет всё это по кругу: добежит до кнопки и держит её, а ты идёшь к другой. Вас двое, а с двойниками четверо.
// Двойник твёрдый сверху: можно встать самому себе на голову.
import { HALF, TALL } from './sim.js';
import { clamp, free, near, news, prune, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, abs, max, min, floor } = Math;
export const SECS = 5, RATE = 30, HOLD = 3, BACK = 1, PAD = { w: 4.6, hu: 2.3, hw: 1.45, y: .28 }, GAP = [16, 27], SPOTS = [[-4, 9], [4, 9], [-4, 13.3], [4, 13.3]], R = 1.05, WIDE = 1.35; // сколько пишем, кадров в секунду, сколько стоит в конце, за сколько отматывается, кассета на полу, пропасть, кнопки, полширины моста из плёнки
export function makeKasseta(T) {
  const { X, Z } = T, N = SECS * RATE + 1; T.page(-6, 6, 0, GAP[0]); T.page(-6, 6, GAP[1], 41); T.solid(-PAD.hu, PAD.hu, PAD.w - PAD.hw, PAD.w + PAD.hw, 0, PAD.y);
  const tapes = [0, 1].map(() => ({ state: 'none', phase: '', t: 0, n: 0, take: 0, armed: true, px: new Float32Array(N), py: new Float32Array(N), pz: new Float32Array(N), x: 0, y: 0, z: 0, at: 0, firm: false, s: T.solid(0, 0, 0, 0, -400, -399, { bed: true }) })); // take: который по счёту дубль, at: какой кадр сейчас играет
  const plates = SPOTS.map(([u, w]) => ({ x: X + u, z: Z + w, on: false, dip: 0 })), S = { len: 0, open: false }, road = T.solid(0, 0, 0, 0, -400, -399), star = { x: X, y: 6.6, z: Z + 11.2, got: 0 }; let empty = 0, twice = 0, aim = null;
  const inside = o => T.on(o, -1, 41.5, 8) && !inoeOf(o), park = q => { q.firm = false; q.s.y0 = -400; q.s.y1 = -399; }, wipe = q => { q.state = 'none'; q.phase = ''; q.n = 0; park(q); };
  const pose = (q, k) => { const a = clamp(floor(k), 0, q.n - 1), b = min(q.n - 1, a + 1), f = clamp(k - a); return { x: q.px[a] + (q.px[b] - q.px[a]) * f, y: q.py[a] + (q.py[b] - q.py[a]) * f, z: q.pz[a] + (q.pz[b] - q.pz[a]) * f }; }, last = q => q.state === 'play' ? pose(q, q.n - 1) : null, plateAt = p => p ? plates.findIndex(s => near(p, s.x, s.z, R)) : -1;
  const cut = (q, o) => { if (q.n < RATE) { wipe(q); return; } q.state = 'play'; q.t = 0; m.news.push({ e: 'zapisal', x: o.x, y: o.y, z: o.z }); o.news.push('buzz:60'); };
  const m = {
    name: T.name, T, S, tapes, plates, star, done: false, news: news(), spots: [[X, Z + 4.6, PAD.y], [X, Z + 33, 0]], r: 1.2, pose,
    step(level, heroes, dt) {
      m.men = heroes; const all = heroes.filter(inside); empty = all.length ? 0 : empty + dt; if (empty > 4) { empty = -1e9; for (const q of tapes) wipe(q); m.done = S.open = false; S.len = 0; star.got = 0; }
      heroes.forEach((o, i) => {
        const q = tapes[i]; if (!q) return; const here = inside(o) && !o.dead, onPad = here && o.ground && free(o) && abs(o.x - X) < PAD.hu && abs(o.z - Z - PAD.w) < PAD.hw; if (!onPad) q.armed = true;
        if (onPad && q.armed && q.state !== 'rec') { wipe(q); Object.assign(q, { state: 'rec', t: 0, n: 0, armed: false, take: q.take + 1 }); m.news.push({ e: 'zapis', x: o.x, y: o.y, z: o.z }); o.news.push('buzz:40'); }
        if (q.state === 'rec') { if (!here) { cut(q, o); return; } q.t += dt; while (q.n < N && q.n <= q.t * RATE) { if (q.n && hypot(o.x - q.px[q.n - 1], o.y - q.py[q.n - 1], o.z - q.pz[q.n - 1]) > 3) { cut(q, o); return; } q.px[q.n] = o.x; q.py[q.n] = o.y; q.pz[q.n] = o.z; q.n++; } if (q.n >= N) cut(q, o); q.x = o.x; q.y = o.y; q.z = o.z; return; }
        if (q.state !== 'play') return; q.t += dt; const long = (q.n - 1) / RATE, t = q.t % (long + HOLD + BACK), was = q.phase; q.phase = t < long ? 'play' : t < long + HOLD ? 'hold' : 'back'; if (q.phase === 'back' && was === 'hold') m.news.push({ e: 'peremotka', x: q.x, y: q.y, z: q.z }); q.at = q.phase === 'play' ? t * RATE : q.phase === 'hold' ? q.n - 1 : (1 - (t - long - HOLD) / BACK) * (q.n - 1); const p = pose(q, q.at), dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; Object.assign(q, p);
        if (hypot(dx, dz) < .5) for (const h of heroes) if (h.ground && q.firm && abs(h.y - q.s.y1) < .08 && abs(h.x - q.x) < .8 && abs(h.z - q.z) < .8) { h.x += dx; h.z += dz; h.y += dy; } // стоит на голове у двойника: едет на нём
        const top = q.y + TALL + .12, body = heroes.some(h => abs(h.x - q.x) < HALF * 2 && abs(h.z - q.z) < HALF * 2 && h.y < top - .16 && h.y + TALL > q.y); if (body || q.phase === 'back') park(q); else { q.firm = true; Object.assign(q.s, { x0: q.x - HALF, x1: q.x + HALF, z0: q.z - HALF, z1: q.z + HALF, y0: q.y, y1: top }); }
      });
      for (const p of plates) { const was = p.on; p.on = S.open || heroes.some(o => inside(o) && !o.dead && o.ground && o.y < .5 && near(o, p.x, p.z, R)) || tapes.some(q => q.state === 'play' && q.phase !== 'back' && q.y < .3 && near(q, p.x, p.z, R)); p.dip += ((p.on ? 1 : 0) - p.dip) * min(1, dt * 14); if (p.on && !was) m.news.push({ e: 'knopka', x: p.x, z: p.z }); }
      if (!S.open && plates.every(p => p.on)) { S.open = true; m.news.push({ e: 'lenta', x: X, z: Z + GAP[0] }); for (const o of all) o.news.push('buzz:80'); } if (S.open && S.len < GAP[1] - GAP[0] + .6) { S.len = min(GAP[1] - GAP[0] + .6, S.len + dt * 13); if (S.len > GAP[1] - GAP[0] && !m.done) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 29 }); } }
      Object.assign(road, S.len > .1 ? { x0: X - WIDE, x1: X + WIDE, z0: Z + GAP[0] - .4, z1: Z + GAP[0] + S.len, y0: -.22, y1: .04 } : { y0: -400, y1: -399 });
      for (const o of all) if (!star.got && !o.dead && hypot(o.x - star.x, o.y + .55 - star.y, o.z - star.z) < 1.25) { star.got = 1; m.news.push({ e: 'zvezda', ...star, n: 3 }); o.news.push('buzz:40'); }
    },
    phone(o) { if (!T.on(o, 0, 41.5, 7) || inoeOf(o)) return null; const q = tapes[m.men?.indexOf(o)]; return { right: S.open ? ['Мост готов', '↑ Прыжок', '↔ Камера'] : q?.state === 'rec' ? [`● Запись: ${max(1, Math.ceil(SECS - q.t))}`, 'Беги к кнопке'] : q?.state === 'play' ? ['Двойник повторяет', 'Встань на кнопку', '↔ Камера'] : ['Встань на кассету', '↑ Прыжок', '↔ Камера'] }; },
    // Бот записывает себя на одну кнопку, сам встаёт на другую. Твой двойник занял ту же: перепишет
    bot(me, friend, dt) {
      const level = m.level, i = m.men?.indexOf(me) ?? -1, q = tapes[i], r = tapes[1 - i]; if (!q || !inside(friend)) { aim = null; return null; } const mw = me.z - Z, fw = friend.z - Z, go = (u, w, more) => walk(level, me, X + u, Z + w, more), to = k => go(SPOTS[k][0], SPOTS[k][1], { hop: false, close: .3 });
      if (S.open) { if (S.len < 11) return wait; if (!(fw < 15.5 && mw > 15.2 || fw > 26.5 && mw < 27.8 || mw > 15 && mw < 28)) return null; const to = fw > 21 ? 1 : -1; return abs(me.x - X) > .7 && (mw < 15.8 || mw > 27.2) ? go(0, to > 0 ? 14.6 : 28.4, { hop: false }) : go(0, to > 0 ? 29.5 : 13, { hop: false }); }
      if (mw > 25) return null;
      const theirs = plateAt(last(r)), mine = plateAt(last(q)), stands = plateAt(friend); twice = q.state === 'play' && theirs >= 0 && theirs === mine ? twice + dt : 0;
      if (q.state === 'rec') { aim ??= [1, 3, 0, 2].find(k => k !== theirs && k !== stands) ?? 1; return to(aim); } if (q.state === 'none' || twice > 1.2) { aim = null; if (abs(me.x - X) < PAD.hu && abs(mw - PAD.w) < PAD.hw && !q.armed) return go(0, 7.4, { hop: false }); return go(1.2, PAD.w, { hop: false, close: .2 }); }
      const free_ = [2, 0, 3, 1].filter(k => k !== mine && k !== theirs && k !== stands); return to(free_[0] ?? 0);
    },
    forget(o) { const q = tapes[m.men?.indexOf(o)]; if (q?.state === 'rec') cut(q, o); },
    sounds: {
      zapis(v, e, { tone, rustle }) { rustle(2600, 900, .05, .5 * v); tone([1000, 1000], .16, 'square', .035 * v, .06); }, zapisal(v, e, { tone, rustle }) { tone([700, 180], .2, 'triangle', .16 * v); rustle(1800, 500, .09, .5 * v); },
      peremotka(v, e, { tone, rustle }) { rustle(900, 5200, .9, .13 * v, 0, 3); tone([320, 1900], .9, 'sawtooth', .02 * v); }, lenta(v, e, { tone, rustle }) { rustle(500, 3000, .9, .32 * v); tone([150, 420], .8, 'triangle', .14 * v); },
    },
    vid: () => import('./ideya-kasseta-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
