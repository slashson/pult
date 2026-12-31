// Идея «Тень». Вечер, и фильмоскоп светит на простыню. Кто стоит в луче, у того на простыне тень в цилиндре: чем ближе к лампе, тем она выше. Тени здесь твёрдые сверху: друг встаёт великану на шляпу и едет на ней за звёздами.
// Подпрыгнул тот, кто в луче: великан подбросил друга. Коробок и ладья на полу тоже дают тени, это башни. Каждая звезда переводит диафильм на кадр дальше.
import { HALF } from './sim.js';
import { clamp, free, gaze, hopTo, news, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { abs, max, min, exp, hypot, sign } = Math;
// Лампа, простыня, полоса перед ней, где тени держат, цилиндр (половина ширины, верх стоя и в приседе), ближе HOT к лампе не подойти: горячо. FAR: от лампы до простыни
export const LAMP = { y: .36, w: 6.4 }, SHEET = { u: 9.6, w: 35.4, y0: .15, y1: 15.6 }, DEPTH = [32.7, 35.3], HAT = { r: .34, h: 1.5, low: 1.05 }, HOT = 3.5, FAR = SHEET.w - LAMP.w, PACE = 11;
// Вещи на полу: u, w передний край, a и b половины ширины и глубины, y до какой высоты достаёт тень. Отсюда их рост h и где тень на простыне (c, half)
export const TOYS = [{ look: 'korobok', u: -1.9, w: 14, a: .5, b: .27, y: 7.6 }, { look: 'ladya', u: 1.95, w: 15.4, a: .7, b: .7, y: 9.2 }].map(p => { const M = FAR / (p.w - LAMP.w), mid = p.look === 'ladya' ? FAR / (p.w + p.b - LAMP.w) : M; return { ...p, h: LAMP.y + (p.y - LAMP.y) / M, c: p.u * mid, half: p.a * mid }; });
export const STARS = [{ u: TOYS[0].c, y: TOYS[0].y + 1.3 }, { u: TOYS[1].c, y: TOYS[1].y + 1.3 }, { u: 0, y: 17.6 }], STAR_W = 34;
const ofY = y => FAR * (HAT.h - LAMP.y) / (y - LAMP.y); // на каком расстоянии от лампы встать, чтобы шляпа тени была на такой высоте
export function makeTen(T) {
  const { X, Z } = T; T.tabs = [[3, 6.4]]; T.road = 31; T.page(-6, 6, 0, 30.6); T.page(-11.4, 11.5, 30.6, 38.4); T.solid(-.8, .8, 4.2, 6.5, 0, .95);
  for (const p of TOYS) T.solid(p.u - p.a, p.u + p.a, p.w, p.w + 2 * p.b, 0, p.h, { bed: true }); /* камера их не обходит: зашёл за ладью, а где он, видно по тени */ T.solid(-SHEET.u, SHEET.u, SHEET.w, SHEET.w + .15, 0, SHEET.y1); for (const s of [-1, 1]) T.post(s * 10.7, SHEET.w + .1, .26, 0, 17.2, { color: '#d9b36a', kind: 'wood' });
  const deck = more => ({ s: T.solid(0, 0, 0, 0, -400, -399), on: false, y: -400, c: 0, half: 0, M: 1, v: 0, vx: 0, by: null, old: null, ...more }), towers = TOYS.map(p => deck({ on: true, y: p.y, c: p.c, half: p.half, tower: true })), hats = [0, 1].map(() => deck({ h: HAT.h })), decks = [...hats, ...towers], rides = [0, 1].map(() => ({ deck: null, wait: 0 }));
  const S = { got: [false, false, false], n: 0, flip: 9, gust: 0 }, nights = new WeakMap(), eyes = gaze(); let empty = 0, plan = null, calm = 0, rest = 0, goal = null;
  const strip = o => o.z - Z > DEPTH[0] - HALF && o.z - Z < DEPTH[1] + HALF, over = (q, u, more = 0) => abs(u - q.c) < q.half + more;
  const m = {
    name: T.name, T, S, hats, towers, rides, done: false, news: news(), spots: [[X - 3, Z + 9, 0], [X + 3.4, Z + 9, 0]], r: .9, night: o => nights.get(o) ?? 0, paint: () => m.done ? 1 : S.n / 3.2,
    step(level, heroes, dt, inputs) {
      m.men = heroes; const inside = heroes.map(o => T.on(o, -1, 38.6, 11.6) && !inoeOf(o)); empty = inside.some(Boolean) ? 0 : empty + dt; if (empty > 4 && S.n) { Object.assign(S, { got: [false, false, false], n: 0, flip: 0 }); m.done = false; }
      S.flip += dt; S.gust = max(0, S.gust - dt / 2.6); for (const g of level.chih?.gusts ?? []) if (T.on(g.by, 12, 38, 11)) S.gust = 1;
      heroes.forEach((o, i) => { const n = nights.get(o) ?? 0; nights.set(o, n + clamp((inside[i] ? 1 : 0) - n, -dt / .5, dt / .9)); eyes.step(o, inside[i] && o.z - Z > 31, dt);
        // Тень этого деда: во сколько раз больше (M), где её шляпа, и с какой скоростью она едет
        const q = hats[i], d = o.z - Z - LAMP.w, u = o.x - X, was = q.on; q.by = o; q.h += ((o.low ? HAT.low : HAT.h) - q.h) * (1 - exp(-dt * 16)); q.on = inside[i] && !o.dead && d > 1.5 && o.z - Z < DEPTH[0] - 1.1 && abs(u) < d * .42 + .3; q.old = was ? { y: q.y, c: q.c, M: q.M } : null; if (!q.on) { q.y = -400; q.v = q.vx = 0; return; }
        q.M = FAR / d; q.y = LAMP.y + (o.y + q.h - LAMP.y) * q.M; q.c = u * q.M; q.half = HAT.r * q.M; q.v = was ? (q.y - q.old.y) / dt : 0; q.vx = was ? (q.c - q.old.c) / dt : 0; o.pace = min(o.pace ?? 1, PACE / (7 * q.M)); // у лампы шаг мельче, а великан идёт широко
        const r = hypot(u, d), nx = u / r, nz = d / r, p = inputs?.[i]; if (r < HOT) { const push = p ? p.x * nx + p.z * nz : 0; if (push < 0) { p.x -= nx * push; p.z -= nz * push; } const v = o.vx * nx + o.vz * nz, out = r < HOT - .1 ? min(6, (HOT - r) * 9) : 0; if (v < out) { o.vx += nx * (out - v); o.vz += nz * (out - v); } if (r < HOT - .02 && !(m.hot > 0)) { m.hot = 1.6; m.news.push({ e: 'zharko', x: o.x, y: .3, z: o.z }); } } });
      m.hot = max(0, (m.hot ?? 0) - dt);
      // Кто на тени, едет с ней. Подпрыгнул её хозяин: подбросила
      heroes.forEach((o, i) => { const r = rides[i], u = o.x - X; r.wait = max(0, r.wait - dt); const here = inside[i] && free(o) && strip(o); let q = r.deck; if (q && (!here || !o.ground || !q.on || q.by === o)) q = r.deck = null; if (here && !q && !(r.wait > 0)) q = hats.find(q => q.on && q.old && q.by !== o && q.old.y <= o.y + .05 && q.y > o.y && o.vy < q.v && over(q, u, HALF * .6)) ?? null;
        if (!q || q.tower) return; const boss = q.by; if (boss.vy > 5 && !boss.ground && q.v > 6) { r.deck = null; r.wait = .4; const up = min(25, 13 + q.M * 1.45); Object.assign(o, { vy: up, ground: false, air: false, slam: false, jumpT: 0, coyote: 0, on: null }); o.y += .02; o.news.push('jump', 'buzz:60'); boss.news.push('buzz:30'); m.news.push({ e: 'podbros', x: o.x, y: o.y, z: o.z, up }); return; }
        if (q.v < -14) { r.deck = null; return; } o.x = X + clamp(q.c + (u - q.old.c) * q.M / q.old.M, -SHEET.u, SHEET.u); if (!o.ground) o.vy = min(0, o.vy); o.y = q.y + (o.ground ? 0 : .01); });
      for (const q of decks) { const x0 = max(-SHEET.u, q.c - q.half), x1 = min(SHEET.u, q.c + q.half), use = q.on && x1 > x0 + .1 && heroes.some((o, i) => inside[i] && o !== q.by && strip(o) && o.y > q.y - .06); Object.assign(q.s, use ? { x0: X + x0, x1: X + x1, z0: Z + DEPTH[0], z1: Z + DEPTH[1], y0: q.y - .3, y1: q.y } : { y0: -400, y1: -399 }); }
      for (const [i, q] of STARS.entries()) if (!S.got[i]) { const o = heroes.find((o, k) => inside[k] && !o.dead && abs(o.z - Z - STAR_W) < 1.9 && hypot(o.x - X - q.u, o.y + .45 - q.y) < 1.05); if (!o) continue; S.got[i] = true; S.n++; S.flip = 0; o.news.push('buzz:40'); m.news.push({ e: 'zvezda', x: X + q.u, y: q.y, z: Z + STAR_W, n: S.n }, ); m.news.push({ e: 'kadr', x: X, y: 1, z: Z + 8 }); if (S.n === 3) { m.done = true; m.news.push({ e: 'gotovo', x: X, y: 9, z: Z + SHEET.w - 2 }); } }
    },
    // На какой тени он стоит теперь. Прыгнул с едущей: её скорость летит с ним
    after(level, heroes) { heroes.forEach((o, i) => { const r = rides[i], was = r.deck; r.deck = null; if (!o.ground || o.dead || !strip(o)) { if (was && !was.tower && o.vy > 5) { o.vx += was.vx; o.vy += clamp(was.v, 0, 6); o.carry = { vx: was.vx, vz: 0, vy: 0 }; } return; } const q = r.deck = decks.find(q => q.s.y1 > -100 && abs(o.y - q.y) < .02 && over(q, o.x - X, HALF)) ?? null; if (q && q !== was) { if (!q.tower) o.vx -= q.vx; m.news.push({ e: 'vstal', x: o.x, y: o.y, z: o.z }); } }); },
    phone(o) { const w = o.z - Z, i = m.men?.indexOf(o) ?? -1; if (!T.on(o, 3.4, 38, 11.3) || inoeOf(o) || i < 0) return null; return { right: w > 31.4 ? ['Встань на тень', '↑ Прыжок', '↔ Камера'] : hats[i].on ? ['К лампе: выше', '↑ Подбросить', '↔ Камера'] : ['Встань в свет', '↑ Прыжок', '↔ Камера'] }; },
    view(o) { if (o.held || inoeOf(o)) return null; const own = eyes.of(o, X, { back: 11, up: 4.4, to: 1.5, wide: .35 }); if (own) return own; const w = o.z - Z; return T.on(o, 6.2, 31.4, 8) ? { floor: 0, up: 5.2, to: 4.4, back: 12, wide: .5, mid: X, quick: .7, slow: .7 } : null; },
    // Бот. Ты у простыни: он светится сам, возит тебя на шляпе и подбрасывает. Ты в луче: он ездит на твоей
    bot(me, friend, dt) {
      const level = m.level, k = m.men?.indexOf(me) ?? -1; if (k < 0 || !T.on(friend, -.5, 38.3, 11.4) || inoeOf(friend)) { plan = goal = null; return null; } const hu = friend.x - X, hw = friend.z - Z, mu = me.x - X, mw = me.z - Z, go = (u, w, more) => walk(level, me, X + u, Z + w, { hop: false, ...more }), next = S.got.indexOf(false), mine = hats[k], his = hats[1 - k]; rest = max(0, rest - dt);
      const before = plan; if (hw > 31.4) plan = 'svechu'; else if (hw > 7.4 || !plan) plan = 'edu'; if (plan !== before) goal = null;
      if (plan === 'svechu') {
        const on = rides[1 - k].deck, air = !friend.ground && friend.y > 1.2, stand = (y, q) => { const d = ofY(y), M = FAR / d; return { u: (q ? q.c - sign(q.c) * (q.half + HAT.r * M - .5) : 0) / M, d }; };
        if (on?.tower) goal = stand(on.y + .1, on); else if (on === mine) goal = next < 0 ? goal : next < 2 ? stand(towers[next].y + .1, towers[next]) : { u: 0, d: HOT + .12 }; else if (!air) { const d = ofY(2.1), M = FAR / d; goal = { u: clamp(hu + (hu > 0 ? -1.7 : 1.7), -8, 8) / M, d }; }
        if (!goal) return wait; let { u } = goal, w = LAMP.w + goal.d; const there = hypot(mu - u, mw - w) < .22; calm = there && on === mine && friend.ground ? calm + dt : 0; if (next === 2 && calm > .45 && !(rest > 0)) { rest = 2.4; me.asked.push('up'); return wait; }
        const [a, b] = [13.2, 17.4], cross = mw > b && w < b || mw < a && w > a || mw >= a && mw <= b; if (cross) { if (abs(mu) > .7 && (mw > b + .2 || mw < a - .2)) { w = clamp(mw, 0, 99); if (mw < b + 1.4 && mw > a - 1.4) return go(sign(mu) * .4, mw, { close: .1 }); w = mw > b ? b + .8 : a - .8; u = clamp(u, -.5, .5); } else u = clamp(u, -.5, .5); } return go(u, w, { close: .08 });
      }
      const at = rides[k].deck, box = (q, on = 0) => { const u = clamp(mu + on, q.c - q.half + .55, q.c + q.half - .55), u_ = q.half < .6 ? q.c : u; return { x0: X + u_ - .2, x1: X + u_ + .2, z0: Z + STAR_W - .2, z1: Z + STAR_W + .2, y1: q.y }; }, gap = q => max(0, abs(mu - q.c) - q.half), tw = towers.filter((q, i) => !S.got[i]).sort((a, b) => gap(a) - gap(b))[0] ?? null, sky = !S.got[2] && his.on && his.y > 7.5 && (!tw || gap(tw) > 4) && abs(his.c) < his.half + 1, star = STARS[2];
      if (mw < DEPTH[0] - .5 && me.y < .8) { const side = mu < -.5 && hu > -1 ? -1 : 1; return mw < 29.5 && (abs(mu) < 3.6 || mw < 12) ? go(side * 4.6, mw < 12 ? min(12.5, mw + 3) : mw + 2.5) : go(clamp(his.on ? his.c : side * 2, -8, 8), STAR_W); }
      if (!me.ground) { // в воздухе правлю туда, куда собирался
        if (!S.got[2] && !goal?.q && me.y > 8) { if (!me.air && me.vy < 2 && me.y + .45 < star.y - .8) me.asked.push('up'); return { x: clamp((star.u - mu) * .8, -1, 1), z: clamp((STAR_W - mw) * .8, -1, 1) }; } return goal?.q ? hopTo(me, box(goal.q, goal.on), dt) : { x: 0, z: clamp((STAR_W - mw) * .8, -1, 1) }; }
      const jumpTo = (q, on = 0) => { goal = { q, on }; return hopTo(me, box(q, on), dt); }; goal = null;
      if (at?.tower) { const i = towers.indexOf(at); if (!S.got[i]) return go(STARS[i].u, STAR_W, { close: .3 }); if (his.on && his.y > me.y - 6 && his.y < me.y + 2.4 && gap(his) < 3.4) return jumpTo(his, sign(his.c - at.c) * 1.2 /* шляпа вровень с башней: не «уже там», а шаг дальше, на саму шляпу */); return go(at.c - sign(at.c) * (at.half - .7), STAR_W, { close: .3 }); }
      if (at === his) { if (tw && me.y > tw.y - 2.5 && me.y < tw.y + 5 && gap(tw) < 2.8) return jumpTo(tw); if (tw && his.y > tw.y - 2.4 && abs(his.c - tw.c) - his.half - tw.half < 2.4) return go(his.c + sign(tw.c - his.c) * (his.half - .45), STAR_W, { close: .15 }); /* башня рядом: встаю на краю шляпы */ if (sky) { if (abs(mu - star.u) < .7 && !(rest > 0)) { rest = 1.7; me.asked.push('up'); } return go(clamp(star.u, his.c - his.half + .4, his.c + his.half - .4), STAR_W, { close: .3 }); } return go(clamp(mu, his.c - his.half * .5, his.c + his.half * .5), STAR_W, { close: .2 }); }
      if (his.on && his.y > .9 && his.y - me.y < 4.6 && gap(his) < 3) return jumpTo(his); return go(clamp(his.on ? his.c : mu, -8, 8), STAR_W, { close: .5 });
    },
    sounds: {
      kadr: (v, e, { tone, rustle }) => { rustle(5200, 2400, .03, .5 * v); for (let i = 0; i < 7; i++) rustle(2600 + i * 120, 1700, .022, .22 * v, .05 + i * .034, 2); tone([820, 240], .06, 'triangle', .16 * v); rustle(5200, 2000, .035, .5 * v, .31); },
      podbros: (v, e, { tone, rustle }) => { tone([70, 190, 120], .34, 'triangle', .3 * v); tone([200, 760], .24, 'sine', .12 * v, .02); rustle(400, 2400, .4, .24 * v); }, vstal: (v, e, { tone }) => tone([170, 110], .1, 'sine', .14 * v), zharko: (v, e, { rustle }) => rustle(5200, 3000, .5, .16 * v, 0, .7),
    },
    vid: () => import('./ideya-ten-vid.js'),
  };
  // Фильмоскоп тихо гудит, а когда тень растёт, слышно, как она растёт
  let hum = 0; m.sing = ({ tone, rustle, loud }) => { const now = performance.now() / 1e3; if (now < hum) return; hum = now + .3; const v = loud({ x: X, z: Z + 14 }); if (v > .1 && m.men?.some(o => m.night(o) > .5)) rustle(190, 205, .5, .05 * v, 0, 4); const q = hats.find(q => q.on && abs(q.v) > .8 && abs(q.v) < 12); if (q && v > .1) tone([260 - q.M * 20, 260 - q.M * 20 - sign(q.v) * 14], .4, 'sine', .05 * v * min(1, abs(q.v) / 3)); };
  T.sign(T.name, 0, 4.6, -5); return m;
}
