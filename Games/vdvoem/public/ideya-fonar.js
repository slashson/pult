// Идея «Фонарик». Темно, и над пропастью только рисунки мелом. Один встал у фонаря и водит лучом (пальцем по телефону): рисунок в луче становится настоящим, на нём можно стоять.
// Луч ушёл: ещё HOLD секунд держит, и снова рисунок. Добежал до выключателя: свет горит, и дорога остаётся.
import { PAPER, PLATES, SPOT } from './ideya-fonar-tel.js';
import { HALF, TALL } from './sim.js';
import { clamp, free, gaze, hopTo, mix, near, news, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { hypot, abs, max, min, exp, sqrt } = Math;
export const HAND = { u: -4.3, w: 3.7, r: 1.3 }, LAMP = { u: -4.3, y: 2.1, w: 5.5 }, KEY = { u: 0, w: 37.4, a: 1.6, b: 2.2 }, THICK = .5, HOLD = .4, EDGE = [10, 32]; // где стоит тот, кто светит, где сам фонарь, выключатель на той стороне, толщина рисунка, сколько держит без света, края пропасти
export function makeFonar(T) {
  const { X, Z } = T; T.page(-6, 6, 0, EDGE[0]); T.page(-6, 6, EDGE[1], 42); T.solid(KEY.u - KEY.a, KEY.u + KEY.a, KEY.w - KEY.b, KEY.w + KEY.b, 0, .2);
  const plates = PLATES.map(([u, w, y, a, b, look], i) => ({ i, u, w, y, a, b, look, x: X + u, z: Z + w, lit: 0, firm: false, s: T.solid(0, 0, 0, 0, -400, -399), box: { x0: X + u - a, x1: X + u + a, z0: Z + w - b, z1: Z + w + b, y1: y } }));
  const nodes = [[EDGE[0], 0], ...plates.map(p => [p.w, p.y]), [EDGE[1], 0]], aimY = w => { if (w <= nodes[0][0]) return 0; for (let i = 1; i < nodes.length; i++) if (w <= nodes[i][0]) return mix(nodes[i - 1][1], nodes[i][1], (w - nodes[i - 1][0]) / (nodes[i][0] - nodes[i - 1][0])); return 0; };
  const S = { by: null, u: 0, w: 11.5, cu: 0, cw: 11.5, x: X + LAMP.u, y: LAMP.y, z: Z + LAMP.w, dx: 0, dy: 0, dz: 1, cos: .95, far: 20, key: 0 }, nights = new WeakMap(), eyes = gaze(); let empty = 0, last = 0, next = 0;
  const aim = dt => { const k = 1 - exp(-dt * 20); S.cu += (S.u - S.cu) * k; S.cw += (S.w - S.cw) * k; const x = X + S.cu - S.x, y = aimY(S.cw) - .1 - S.y, z = Z + S.cw - S.z, d = hypot(x, y, z) || 1; Object.assign(S, { dx: x / d, dy: y / d, dz: z / d, cos: d / sqrt(d * d + SPOT * SPOT), far: d + 7 }); };
  const beam = (x, y, z) => { const a = x - S.x, b = y - S.y, c = z - S.z, d = hypot(a, b, c) || 1, k = (a * S.dx + b * S.dy + c * S.dz) / d; return d > S.far ? 0 : clamp((k - S.cos) / (1 - S.cos) * 3.4); }; // сколько света в точке, 0..1
  const hold = p => { p.firm = true; Object.assign(p.s, { ...p.box, y0: p.y - THICK }); }, drop = p => { p.firm = false; p.s.y0 = -400; p.s.y1 = -399; };
  const m = {
    name: T.name, T, S, plates, done: false, news: news(), spots: [[X + HAND.u, Z + HAND.w, 0], [X + 2, Z + 8, 0]], r: .9, beam, night: o => nights.get(o) ?? 0, lit: o => beam(o.x, o.y + .6, o.z),
    step(level, heroes, dt) {
      m.men = heroes; const inside = heroes.filter(o => T.on(o, -1, 43, 8) && !inoeOf(o)); empty = inside.length ? 0 : empty + dt; if (empty > 4 && (m.done || S.w !== 11.5)) { m.done = false; Object.assign(S, { u: 0, w: 11.5 }); for (const p of plates) { p.lit = 0; drop(p); } }
      const was = S.by; S.by = inside.find(o => free(o) && o.ground && o.y < .5 && near(o, X + HAND.u, Z + HAND.w, HAND.r)) ?? null; if (S.by && !was) { m.news.push({ e: 'krug', x: X + HAND.u, z: Z + HAND.w }); S.by.news.push('buzz:30'); } aim(dt);
      for (const o of heroes) { const n = nights.get(o) ?? 0, to = !m.done && inside.includes(o) ? 1 : 0; nights.set(o, n + clamp(to - n, -dt / .35, dt / .7)); eyes.step(o, inside.includes(o) && o.z - Z > EDGE[0] - .4 && o.z - Z < EDGE[1] + .4, dt); }
      for (const p of plates) {
        const on = m.done || beam(p.x, p.y, p.z) > .08; p.lit = on ? HOLD : max(0, p.lit - dt);
        if (p.lit > 0 && !p.firm) { let ok = true; for (const o of heroes) { if (o.dead || o.seat || abs(o.x - p.x) > p.a + HALF || abs(o.z - p.z) > p.b + HALF || o.y >= p.y || o.y + TALL <= p.y - THICK) continue; if (p.y - o.y < .6 && free(o)) { o.y = p.y; o.vy = max(o.vy, 0); } else ok = false; } if (ok) { hold(p); m.news.push({ e: 'ozhil', x: p.x, y: p.y, z: p.z, n: p.i }); } } // засветили прямо внутри деда: оживёт, когда он выйдет
        else if (!p.lit && p.firm) { drop(p); m.news.push({ e: 'pogas', x: p.x, y: p.y, z: p.z, n: p.i }); }
      }
      const key = !m.done && inside.find(o => free(o) && o.ground && abs(o.x - X - KEY.u) < KEY.a && abs(o.z - Z - KEY.w) < KEY.b); if (key) { m.done = true; m.news.push({ e: 'svet', x: X + KEY.u, y: .3, z: Z + KEY.w }); m.news.push({ e: 'gotovo', x: X, z: Z + KEY.w }); for (const o of inside) o.news.push('buzz:70'); } S.key += ((m.done ? 1 : 0) - S.key) * min(1, dt * 16);
    },
    phone(o) { if (!T.on(o, -.5, 42.5, 7) || inoeOf(o) || m.done) return null; if (S.by !== o) return { right: ['Беги по свету', '↑ Прыжок', '↔ Камера'] }; const f = v => Math.round(v * 10) / 10; return { pad: 'ideya-fonar-tel', left: 'Отойти', own: { at: [f(S.u), f(S.w)], lit: plates.map(p => p.firm ? 1 : 0), men: (m.men ?? []).filter(q => q !== o && T.on(q, -1, 43, 8)).map(q => [f(q.x - X), f(q.z - Z), q.kind ? '#e2a184' : '#a9abb2']) } }; },
    got(o, d) { if (S.by !== o) return; const [u, w] = Array.isArray(d?.p) ? d.p : []; if (!Number.isFinite(u) || !Number.isFinite(w)) return; S.u = clamp(u, -PAPER.u, PAPER.u); S.w = clamp(w, PAPER.w0, PAPER.w1); },
    // Кто светит, видит всю пропасть из-за своей спины, и палец на телефоне ведёт луч туда же
    view: o => o.held || m.done ? null : S.by === o ? { at: [X, 1.6, Z + 14.5], from: [0, .65, -1], far: 24.5, quick: .7, slow: .6 } : eyes.of(o, X),
    // Бот: ты у фонаря, он бежит по светлому. Ты побежал, он светит чуть впереди тебя
    bot(me, friend, dt) {
      const level = m.level, hw = friend.z - Z, mw = me.z - Z; if (!T.on(friend, -.5, 42.5, 8) || inoeOf(friend)) { last = next = 0; return null; } const go = (u, w, more) => walk(level, me, X + u, Z + w, more), over = o => plates.find(p => abs(o.x - p.x) < p.a + .5 && abs(o.z - p.z) < p.b + .5 && o.y > p.y - .3 && o.y < p.y + 5.5);
      if (m.done) { // свет горит, дорога настоящая: догоняю по ней, в любую сторону
        const to = hw > EDGE[1] - .4 ? 1 : hw < EDGE[0] + .4 ? -1 : 0, far = mw > EDGE[1] - .3 ? 1 : mw < EDGE[0] + .3 ? -1 : 0; if (far && (far === to || !to)) return to ? null : go(0, far > 0 ? EDGE[1] + 2 : EDGE[0] - 2, { hop: false }); const cur = me.ground ? over(me) : null, dir = to || 1; if (me.ground) next = cur ? cur.i + dir : dir > 0 ? 0 : plates.length - 1; const p = plates[next]; if (p) return hopTo(me, p.box, dt); if (me.ground) me.asked.push('up'); return { x: clamp((X - me.x) * .5, -.5, .5), z: dir };
      }
      if (S.by === friend || mw > EDGE[0] + .3 && S.by !== me) {
        if (mw > EDGE[1] - .2 && me.y < .5) return go(KEY.u, KEY.w, { hop: false, close: .4 }); const cur = me.ground ? over(me) : null; if (me.ground) next = cur ? cur.i + 1 : 0; const p = plates[next];
        if (!p) { if (me.ground) me.asked.push('up'); return { x: clamp((X - me.x) * .5, -.5, .5), z: 1 }; } if (me.ground && !p.firm) return cur ? go(cur.u, cur.w, { hop: false, close: .3 }) : go(p.u * .6, EDGE[0] - 1, { hop: false, close: .3 }); return hopTo(me, p.box, dt);
      }
      if (hw > EDGE[1] - .2 && friend.y < .5) return S.by === me ? wait : null; if (S.by !== me) return go(HAND.u, HAND.w, { hop: false, close: .4 });
      const cur = over(friend); last = cur ? cur.i + 1 : hw < EDGE[0] + .4 && friend.y < .6 ? 0 : last; const p = plates[last], tu = p ? p.u : 0, tw = p ? p.w : EDGE[1] + 1, k = hw < EDGE[0] - 2.6 ? 1 : .56, slow = 1 - exp(-dt * 7); S.u += (mix(friend.x - X, tu, k) - S.u) * slow; S.w += (mix(hw, tw, k) - S.w) * slow; return wait;
    },
    sounds: {
      krug: (v, e, { tone, rustle }) => { tone([1900, 1300], .03, 'square', .05 * v); rustle(2600, 1800, .05, .3 * v); }, ozhil: (v, e, { tone, rustle }) => { const k = 2 ** ([0, 2, 4, 7, 9, 12, 14][e.n % 7] / 12); tone([392 * k, 392 * k], .5, 'sine', .11 * v); tone([784 * k, 784 * k], .3, 'triangle', .05 * v, .02); rustle(1800, 4200, .12, .12 * v); }, pogas: (v, e, { rustle }) => rustle(2400, 500, .22, .12 * v),
      svet: (v, e, { tone, rustle }) => { tone([1500, 700], .035, 'square', .12 * v); rustle(1400, 700, .06, .6 * v); for (const [f, w] of [[262, .08], [330, .14], [392, .2], [523, .28]]) tone([f, f], 1.1, 'sine', .1 * v, w); },
    },
    vid: () => import('./ideya-fonar-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
