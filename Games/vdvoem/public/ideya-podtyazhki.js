// Идея «Одни подтяжки». Деды пристёгнуты друг к другу одной резинкой. Один встал у края: он якорь. Второй отбежал, натянул и бежит обратно: резинка разгоняет, прыжок, и его выстреливает через пропасть. Теперь якорь он, и резинка перетягивает к нему напарника.
// Упал: повис на резинке, и она выстреливает его обратно наверх.
import { arc, arcY, clamp, free, mix, news, soft, wait, walk } from './chernovik-pravila.js';
import { floorUnder } from './sim.js';
import { inoeOf } from './inoe.js';
const { hypot, max, min, abs } = Math;
export const REST = 4.2, MOST = 10, FULL = 3.4, FAST = 2.8, PULL = 19, SOFT = .2; // сколько клеток резинка висит свободно; дальше скольких лишних не растянешь; сколько лишних дают полный разгон; во сколько раз быстрее бежит на полном; тяга в воздухе к напарнику за лишнюю клетку и её доля, когда пролетел мимо него
export const EDGE = [[10, 20], [29.5, 39.5]]; // края двух пропастей
const HANG = .62, DEEP = 2.5, OUT = 1.25; // сколько секунд качается внизу, как глубоко и далеко ли от края
export function makePodtyazhki(T) {
  const { X, Z } = T, pages = [T.page(-6, 6, 0, EDGE[0][0]), T.page(-4.5, 4.5, EDGE[0][1], EDGE[1][0], .6), T.page(-6, 6, EDGE[1][1], 44.5)], S = { on: false, k: 0, len: 0, over: 0, tense: 0, wave: 0, bend: null }, run = [0, 1].map(() => ({ k: 0, hold: 0, x: 0, z: 1, up: false, sling: false })); let away = 0, still = 0, plan = null;
  // Повис ниже края: резинка перегнулась через край листа. Качнулся и вылетел обратно на лист. Ведём его сами, поэтому промахнуться нельзя
  function hang(o, mate, page) {
    let x = clamp(o.x, page.x0, page.x1), z = clamp(o.z, page.z0, page.z1), nx = o.x - x, nz = o.z - z, l = hypot(nx, nz); if (l < .05) { const ways = [[1, 0, page.x1 - x], [-1, 0, x - page.x0], [0, 1, page.z1 - z], [0, -1, z - page.z0]].sort((a, b) => a[2] - b[2]); [nx, nz] = ways[0]; x = nx > 0 ? page.x1 : nx < 0 ? page.x0 : x; z = nz > 0 ? page.z1 : nz < 0 ? page.z0 : z; l = 1; }
    o.held = { by: m, free: true, hang: { t: 0, x, z, nx: nx / l, nz: nz / l, y: page.y1, page, shot: null } }; Object.assign(o, { ground: false, slam: false, low: false, on: null, vx: o.vx * .4, vz: o.vz * .4 }); o.news.push('buzz:40'); m.news.push({ e: 'povis', x: o.x, y: o.y, z: o.z });
  }
  function swing(o, h, dt) {
    h.t += dt; if (!h.shot) {
      const tx = h.x + h.nx * OUT, tz = h.z + h.nz * OUT, ty = h.y - DEEP; o.vx += ((tx - o.x) * 60 - o.vx * 9) * dt; o.vz += ((tz - o.z) * 60 - o.vz * 9) * dt; o.vy += ((ty - o.y) * 95 - o.vy * 8) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (h.t < HANG) return;
      const to = { x: clamp(h.x - h.nx * 1.4, h.page.x0 + .6, h.page.x1 - .6), z: clamp(h.z - h.nz * 1.4, h.page.z0 + .6, h.page.z1 - .6) }; h.shot = { t: 0, x: o.x, y: o.y, z: o.z, to, ...arcOf(h.y + 2.3 - o.y, h.y - o.y) }; S.wave = 1; m.news.push({ e: 'vystrel', x: o.x, y: o.y, z: o.z }); o.news.push('buzz:60'); return;
    }
    const q = h.shot, was = [o.x, o.y, o.z]; q.t += dt; const k = soft(clamp((q.t / q.time - .38) / .62)); o.x = mix(q.x, q.to.x, k); o.z = mix(q.z, q.to.z, k); o.y = q.y + arcY(q.up, q.t); o.vx = (o.x - was[0]) / dt; o.vy = (o.y - was[1]) / dt; o.vz = (o.z - was[2]) / dt; if (q.t >= q.time) { Object.assign(o, { held: null, y: h.y + .03, vx: 0, vz: 0, vy: -6, air: false, ground: false, on: null }); }
  }
  const arcOf = (h, dy) => { const { up, t } = arc(h, dy); return { up, time: t }; };
  const m = {
    name: T.name, T, S, run, done: false, news: news(), spots: [[X, Z + 5, 0], [X, Z + 25, .6]], r: .9,
    step(level, heroes, dt) {
      const [a, b] = heroes, w = o => o.z - Z, mine = o => o.held?.by === m, inside = o => (S.on ? T.on(o, -2, 47, 11) : T.on(o, 2, 45, 7)) && !inoeOf(o), ok = heroes.every(o => !o.dead && !o.seat && (!o.held || mine(o))); S.wave = max(0, S.wave - dt * 1.5);
      const far = hypot(a.x - b.x, a.y - b.y, a.z - b.z), home = heroes.every(o => w(o) > EDGE[1][1] - .3 && o.ground), want = ok && heroes.every(inside) && !home && far < 28;
      if (want && !S.on && far < 9) { S.on = true; m.done = false; m.news.push({ e: 'shchyolk', x: a.x, y: a.y, z: a.z }); for (const o of heroes) o.news.push('buzz:30'); }
      away = S.on && !want ? away + dt : 0; if (away > .25 || S.on && !ok) { S.on = false; away = 0; m.news.push({ e: 'otstegnul', x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2 }); if (home) { m.done = true; m.news.push({ e: 'gotovo', x: X, z: Z + 42 }); } }
      S.k += ((S.on ? 1 : 0) - S.k) * min(1, dt * 9); S.len = far; S.bend = null; if (!S.on) { S.tense = S.over = 0; for (const o of heroes) if (mine(o)) o.held = null; for (const q of run) q.k = q.hold = 0, q.sling = false; return; }
      const over = S.over = max(0, far - REST), was = S.tense; S.tense = clamp(over / 6);
      heroes.forEach((o, i) => {
        const mate = heroes[1 - i], q = run[i], h = mine(o) ? o.held.hang : null; if (h) { q.k = q.hold = 0; q.up = q.sling = false; swing(o, h, dt); if (o.held && o.y < h.y - .4) S.bend = [h.x, h.y, h.z, i]; return; } if (!free(o)) { q.k = q.hold = 0; return; }
        const dx = mate.x - o.x, dz = mate.z - o.z, flat = hypot(dx, dz) || 1, tx = dx / flat, tz = dz / flat, goes = o.ix * tx + o.iz * tz, easy = o.pace >= .99; // goes: бежит к напарнику или от него. easy: чих его сейчас не держит
        if (o.ground) { // Бежит к напарнику: резинка разгоняет, и разгон держится ещё миг, когда пробежал мимо. Бежит прочь: чем дальше, тем тяжелее. Стоит: стоит крепко, он якорь
          q.up = q.sling = false; if (goes > .3 && over > 0) { q.k = max(q.k, clamp(over / FULL)); q.hold = .5; const l = hypot(o.ix, o.iz) || 1; q.x = o.ix / l; q.z = o.iz / l; } else if (o.ix * q.x + o.iz * q.z < .4 || (q.hold -= dt) < 0) q.k = q.hold = 0;
          if (easy) { if (q.k > .03) o.pace = 1 + (FAST - 1) * q.k; else if (goes < -.2 && over > 3) o.pace = clamp(1 - (over - 3) / (MOST - 3), .02, 1); } return;
        }
        const v = hypot(o.vx, o.vz); if (!q.up) { q.up = true; q.sling = flat < 5.6 && v > 9; if (q.sling) { m.news.push({ e: 'vystrel', x: o.x, y: o.y, z: o.z }); o.news.push('buzz:50'); S.wave = 1; } }
        const page = mate.ground && o.y < mate.y - 1.3 ? pages.find(s => abs(s.y1 - mate.y) < .3 && mate.x > s.x0 - .5 && mate.x < s.x1 + .5 && mate.z > s.z0 - .5 && mate.z < s.z1 + .5) : null; if (page) { hang(o, mate, page); return; }
        const stay = !q.sling && goes < .3 && floorUnder(level, o) > o.y - 8; // подпрыгнул над листом, а к напарнику не рвётся: резинка его с места не утащит
        if (stay) return; o.loose = max(o.loose, .25); if (easy) o.pace = max(1, v / 7); if (!over) return; const f = PULL * over * (q.sling ? SOFT : 1); o.vx += tx * f * dt; o.vz += tz * f * dt; if (mate.y > o.y + .5) o.vy = min(18, o.vy + min(60, (mate.y - o.y) * 14) * dt);
        if (!q.sling) { const top = min(21, 7 + 2.2 * max(0, flat - 1)), n = hypot(o.vx, o.vz); if (n > top) { o.vx *= top / n; o.vz *= top / n; } } // к напарнику летит быстро, а у него тормозит
      });
      if (was < .5 && S.tense >= .5) m.news.push({ e: 'natyanul', x: a.x, y: a.y, z: a.z });
    },
    forget(o) { const q = run[0]; q.k = q.hold = 0; run[1].k = run[1].hold = 0; if (o.held?.by === m) o.held = null; },
    look: o => !S.on || !T.on(o, 0, 45, 11) ? null : { yaw: 0, pitch: .4, more: 2.5 + 3 * S.tense, speed: 1.2 },
    // Повис под краем: камера заглядывает за край сверху, а не ныряет за ним
    view: o => o.held?.by === m && o.held.hang ? { floor: o.held.hang.y, up: 8.6, to: -1.4, back: 4.2, wide: 0, mid: X, quick: .4, slow: .7 } : null,
    phone: o => !S.on || !T.on(o, -2, 47, 11) ? null : o.held?.by === m ? { right: 'Повис на резинке' } : { right: S.tense > .4 ? ['Беги к другу', 'и прыгай у края!'] : ['Отбеги: натянешь', '↑ Прыжок', '↔ Камера'] },
    // Бот: по умолчанию он якорь и стоит у края. А если у края встал ты и ждёшь, отбегает и летит сам. Ты уже там: прыгает к тебе
    bot(me, friend, dt) {
      const level = m.level, w = friend.z - Z, mine = me.z - Z; if (!T.on(friend, 1, 45, 7) || m.done) { plan = null; return null; } if (me.held) return wait; const go = (u, q, more) => walk(level, me, X + u, Z + q, more), side = z => z < EDGE[0][0] + .5 ? 0 : z < EDGE[1][0] + .5 ? 1 : 2, a = side(mine), f = side(w);
      if (!me.ground) { const to = EDGE.find(([p, q]) => mine > p - .8 && mine < q); if (to && (plan?.fly || w > mine + 2)) { if (me.vy < 1 && !me.air && mine < to[1] + .5) me.asked.push('up'); return { x: clamp(((w > mine + 2 ? friend.x : X) - me.x) / 3, -1, 1), z: 1 }; } return wait; }
      if (f > a && friend.ground) { plan = null; const [edge] = EDGE[a]; if (mine > edge - .7) { me.asked.push('up'); return { x: 0, z: 1 }; } return go(friend.x > X ? .6 : -.6, edge + .3, { hop: false, close: .1 }); }
      if (a > f || a === 2) return go(0, a === 2 ? 42 : EDGE[0][1] + 2, { hop: false }); if (!friend.ground) return plan?.fly ? { x: 0, z: 1 } : wait; const [edge] = EDGE[a], from = a ? EDGE[0][1] + .7 : 1.4, anchor = w > edge - 1.6 && hypot(friend.vx, friend.vz) < 1; still = anchor ? still + dt : 0;
      if (still > 1.5 || plan) { plan ??= { fly: false, u: friend.x > X ? -1.2 : 1.2 }; if (!plan.fly) { if (mine < from + .5) plan.fly = true; return go(plan.u, from, { hop: false }); } if (mine > edge - .7) { me.asked.push('up'); plan.gone = true; } else if (plan.gone) { plan = null; still = 0; return wait; } return { x: 0, z: 1 }; }
      const u = friend.x > X + .5 ? -1.2 : friend.x < X - .5 ? 1.2 : me.x > X ? 1.2 : -1.2; return go(u, edge - .9, { hop: false, close: .2 });
    },
    vid: () => import('./ideya-podtyazhki-vid.js'),
  };
  T.sign(T.name, 0, 4.6, 1); return m;
}
