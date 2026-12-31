// Идея «Стоп-время». Капли чернил летят в пропасть. Один встал на секундомер: время замерло, капли повисли, и по ним бегут, как по ступеням. Сошёл: всё полетело дальше.
import { clamp, free, hopTo, near, wait, walk, news } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, max, min, abs } = Math;
export const GAP = 6.4, FALL = 5.2, TOP = 15, LOW = -11, R = 1.15; // от капли до капли в одном ряду, скорость, откуда и докуда летят, размер
export function makeStop(T) {
  const { X, Z } = T; T.page(-6, 6, 0, 10); T.page(-6, 6, 30, 42);
  const rows = [[1.3, 12.6], [-1.3, 15.8], [1.4, 19], [-1.2, 22.2], [1.3, 25.4], [-.4, 28]], drops = []; rows.forEach(([u, w], i) => { for (let k = 0; k < 4; k++) drops.push({ row: i, k, x: X + u, z: Z + w, y: 0, s: T.solid(0, 0, 0, 0, -400, -399), squash: 0 }); });
  const clocks = [{ u: -3.6, w: 5.4 }, { u: 3.4, w: 35 }].map(c => ({ ...c, x: X + c.u, z: Z + c.w, dip: 0, by: null })), S = { t: 0, rate: 1, stop: false, wave: 0, at: null, hand: 0 }; let empty = 0, ready = 0, crossing = false, goal = 0, fails = 0;
  const place = () => { for (const d of drops) { const y = (d.row * .85 + d.k * GAP - S.t * FALL) % (GAP * 4); d.y = LOW + (y + GAP * 8) % (GAP * 4); } }; place();
  const solid = heroes => { for (const d of drops) { const on = S.stop && d.y > -3 && !heroes.some(o => !d.firm && abs(o.x - d.x) < R + .4 && abs(o.z - d.z) < R + .4 && o.y < d.y + .4 && o.y > d.y - 1.6); d.firm = on; Object.assign(d.s, on ? { x0: d.x - R, x1: d.x + R, z0: d.z - R, z1: d.z + R, y0: d.y - .7, y1: d.y + .42 } : { y0: -400, y1: -399 }); } }; // капля застыла прямо в деде: пропустит его и отвердеет, когда он выйдет
  const m = {
    name: T.name, T, S, drops, clocks, rows, done: false, news: news(), spots: [[X - 3.6, Z + 5.4, 0], [X + 3.4, Z + 35, 0]], r: .9,
    step(level, heroes, dt) {
      const inside = heroes.filter(o => T.on(o, -1, 43, 8) && !inoeOf(o)); empty = inside.length ? 0 : empty + dt; if (empty > 4) m.done = false; let by = null;
      for (const c of clocks) { c.by = inside.find(o => free(o) && o.ground && o.y < .6 && near(o, c.x, c.z, 1.35)) ?? null; c.dip += ((c.by ? 1 : 0) - c.dip) * min(1, dt * 14); by ??= c.by && c; }
      const stop = !!by; if (stop !== S.stop) { S.stop = stop; if (stop) S.at = { x: by.x, y: .5, z: by.z }; m.news.push({ e: stop ? 'stop' : 'pusk', x: S.at.x, z: S.at.z }); for (const o of inside) o.news.push('buzz:35'); }
      S.rate = stop ? 0 : min(1, S.rate + dt * 2.2); S.wave = stop ? min(60, S.wave + dt * (14 + S.wave * 3.2)) : max(0, S.wave - dt * 130); S.t += dt * S.rate; S.hand += dt * S.rate * 6.283; place(); solid(heroes);
      if (!m.done && heroes.every(o => !inoeOf(o) && T.on(o, 29.5, 42.5, 7) && o.ground)) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 36 }); }
    },
    phone: o => clocks.some(c => c.by === o) ? { left: 'Сойти: время пойдёт', right: ['Стой: время стоит', '↔ Камера'] } : null,
    // Бот: ты у края, он останавливает время. Ты на секундомере: бежит по каплям сам
    bot(me, friend, dt) {
      const level = m.level, w = friend.z - Z, mine = me.z - Z; if (!T.on(friend, -.5, 42.5, 8) || m.done || inoeOf(friend)) { ready = 0; crossing = false; return null; } const go = (u, w, more) => walk(level, me, X + u, Z + w, more), [one, two] = clocks;
      if (crossing || one.by === friend || two.by === friend) { // время стоит из-за тебя: прыгаю по каплям
        const ahead = two.by === friend || one.by === friend; if (!ahead) { crossing = false; } else { if (mine > 29.4) { crossing = false; return go(-3, 36, { hop: false }); } if (me.ground && mine < 10.2) goal = 0; if (!crossing && mine < 8.6) return go(rows[0][0], 9.4, { hop: false }); crossing = true;
          const next = drops.filter(d => d.row === goal && d.firm && d.y < me.y + 4.6 + (me.ground ? 0 : 1) && d.y > me.y - 9).sort((a, b) => abs(a.y - me.y + .6) - abs(b.y - me.y + .6))[0]; if (goal >= rows.length) { if (me.ground && mine < 29.4) me.asked.push('up'); return { x: 0, z: 1 }; } if (!next) return me.ground ? wait : { x: 0, z: .4 }; const step = hopTo(me, next.s, dt); if (step.there) { goal++; return wait; } return step; } }
      if (w > 29.4 && friend.ground) return mine > 29 ? null : go(rows[0][0], 9.3, { hop: false }); // ты уже там: жду, пока встанешь на второй секундомер
      if (w > 10) return one.by === me ? wait : go(one.u, one.w, { hop: false, close: .3 }); ready = w > 7.4 ? ready + dt : 0; if (one.by === me) return w > 5.5 ? wait : ready ? wait : go(one.u + 2.6, one.w - 1, { hop: false }); return ready > .35 ? go(one.u, one.w, { hop: false, close: .3 }) : go(one.u + 2.2, one.w + .6, { hop: false });
    },
    sing({ loud }) { const n = Math.floor(S.hand / 3.1416); if (n !== m.beat) { m.beat = n; const c = clocks.map(c => loud({ x: c.x, z: c.z })); if (max(...c) > .5) m.news.push({ e: 'tik', n, x: c[0] > c[1] ? clocks[0].x : clocks[1].x, z: c[0] > c[1] ? clocks[0].z : clocks[1].z }); } },
    vid: () => import('./ideya-stop-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
