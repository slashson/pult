// Идея «Вчера и сегодня». Наступил на листок календаря: ты во вчерашнем дне, а друг остался в сегодняшнем. Что сделал вчера, то у него сегодня уже выросло.
// Вчера это «иное место» (inoe.js): та же страница, только на OLD клеток выше, а на экране её прикладывают обратно. У каждого дня свои вещи и свои ящики. Друга из другого дня видно в круге карманных часов: там, вокруг него, его день (ideya-vchera-vid.js).
// Прыгнул вчера на жёлудь: сегодня дуб, и кто стоял на этом месте, уже на его макушке. Прыгнул вчера на рулон: дорожка легла через пропасть и лежит до сих пор. Кинул вчера монету: сегодня копилка разжирела на процентах.
import { clamp, free, hopTo, mix, near, news, prune, soft, wait, walk } from './chernovik-pravila.js';
import { inoeOf, makeInoe, move, real } from './inoe.js';
const { abs, max, min, exp, cos, sin, hypot, PI } = Math;
// GAP: пропасть между листами. SEED: где жёлудь, он же место, где встать другу. OAK: верх кроны, половина её ширины, докуда тянется ветка и её половина ширины. TWIGS: ступеньки на дуб, если под ним никто не стоял. PADS: листки календаря
export const OLD = 800, GAP = [12, 21], SEED = { u: 2.6, w: 8.2 }, OAK = { top: 7.2, r: 2, bough: 14.7, wide: .62 }, TWIGS = [{ u: -.7, w: 8.2, y: 2.4 }, { u: 2.6, w: 4.6, y: 4.8 }], PADS = [{ u: -3.3, w: 5.6 }, { u: 3.6, w: 25 }];
// RUG: рулон, половина ширины дорожки и докуда она ложится. PIG: копилка, SIZE: какого она сегодня роста с 0, 1, 2 и 3 монетами, COINS: где лежат монеты вчера
export const RUG = { w: 22, r: .52, half: 1.6, to: GAP[0] - .5 }, PIG = { u: -1.9, w: 31 }, SIZE = [.9, 1.8, 3.1, 4.8], COINS = [{ u: 3.6, w: 29.6 }, { u: 2.6, w: 35.6 }, { u: -4.7, w: 35.6 }], FLY = .5;
// CAL: отрывные календари у листков, SNOW: снеговик, он есть только вчера (сегодня от него лужа, ведро и морковка)
export const CAL = [{ u: -5.1, w: 7.7 }, { u: 5.1, w: 27.1 }], SNOW = { u: -4.4, w: 10.7 };
const spring = (t, slow = 5, wave = 8) => t >= 1 ? 1 : 1 - exp(-slow * t) * cos(t * wave) * Math.sqrt(1 - t); // растёт с перелётом и садится на место
export function makeVchera(T) {
  const { X, Z } = T, B = makeInoe({ name: 'вчера', from: { x: X, y: 0, z: Z + 20 }, to: { x: X, y: OLD, z: Z + 20 } }); T.tabs = [[3, 6.4], [33, 36.2]]; T.road = 36; T.page(-6, 6, 0, GAP[0]); T.page(-6, 6, GAP[1], 38);
  for (const c of CAL) T.solid(c.u - .8, c.u + .8, c.w - .22, c.w + .22, 0, 1.95); T.solid(SNOW.u - .5, SNOW.u + .5, SNOW.w - .5, SNOW.w + .5, OLD, OLD + 1.9);
  for (const s of [...T.solids]) if (s.y0 < 100) T.solids.push(B.copy(s)); const out = -T.side; for (const [a, b] of T.tabs) T.solid(min(out * 6, out * 8.6), max(out * 6, out * 8.6), a, b, OLD - .3, OLD); // закладка у вчерашнего листа короткая: сошёл на неё, и снова сегодня
  const live = more => T.solid(0, 0, 0, 0, -400, -399, more), crown = live(), leaf = live(), trunk = live(), bough = live(), twigs = TWIGS.map(() => live()), rug = live(), roll = live(), pig = live(); T.solid(PIG.u - .42, PIG.u + .42, PIG.w - .5, PIG.w + .5, OLD, OLD + .8); T.solids.push(B.copy(rug), B.copy(roll));
  // k: насколько дуб вырос, g: то же с перелётом, run: насколько раскатана дорожка, h: рост копилки, fat: сколько прошло с последней монеты, coins: сколько в ней, got: какие монеты уже летят или долетели
  const S = { seed: false, k: 0, g: 0, ripe: 0, rug: false, run: 0, coins: 0, got: COINS.map(() => -1), h: SIZE[0], from: SIZE[0], fat: 9, smash: false, t: 0, squash: 0 }, men = new WeakMap(), eyes = new WeakMap(); let empty = 0, plan = null, bored = 0;
  const past = o => inoeOf(o) === B, ours = o => { const p = inoeOf(o); return !p || p === B; }, here = o => ours(o) && T.on(real(o), -.8, 38.8, 8.7), info = o => { let q = men.get(o); if (!q) men.set(o, q = { ground: true, vy: 0, slam: false, era: null, armed: true }); return q; }, say = (e, x, y, z, more) => m.news.push({ e, x, y, z, ...more });
  const put = (s, u0, u1, w0, w1, y0, y1) => Object.assign(s, u0 === null ? { y0: -400, y1: -399 } : { x0: X + u0, x1: X + u1, z0: Z + w0, z1: Z + w1, y0, y1 });
  function lay() {
    const { g } = S, top = OAK.top * g, r = OAK.r * min(1, g * 1.1), a = SEED.u, b = SEED.w; g > .04 ? put(crown, a - r, a + r, b - r, b + r, max(0, top - 1.5 * g), top) : put(crown, null); g > .5 ? put(leaf, a - r * 1.38, a + r * 1.38, b - r * 1.38, b + r * 1.38, top - 2.2 * g, top - .75 * g) : put(leaf, null); g > .3 ? put(trunk, a - .4, a + .4, b - .4, b + .4, 0, top - 1.2) : put(trunk, null); g > .2 ? put(bough, a - OAK.wide, a + OAK.wide, b + r - .2, mix(b + r, OAK.bough, min(1, g)), top - .85, top - .35) : put(bough, null);
    TWIGS.forEach((q, i) => g > .6 ? put(twigs[i], q.u - .62, q.u + .62, q.w - .62, q.w + .62, q.y * g - .3, q.y * g) : put(twigs[i], null)); S.run > .02 ? put(rug, -RUG.half, RUG.half, mix(RUG.w, RUG.to, S.run), RUG.w, -.2, .03) : put(rug, null); S.run < .02 ? put(roll, -RUG.half, RUG.half, RUG.w - RUG.r, RUG.w + RUG.r, 0, RUG.r * 2) : put(roll, null);
    S.smash ? put(pig, null) : put(pig, PIG.u - S.h * .4, PIG.u + S.h * .4, PIG.w - S.h * .5, PIG.w + S.h * .5, 0, S.h); B.refresh();
  }
  // Растёт под ногами: кто сверху, едет вверх. y0: где верх был, y1: где стал
  const lift = (heroes, s, y0, y1) => { for (const o of heroes) if (!inoeOf(o) && free(o) && o.x > s.x0 - .3 && o.x < s.x1 + .3 && o.z > s.z0 - .3 && o.z < s.z1 + .3 && o.y < y1 + .02 && o.y > y0 - 2.2 || !inoeOf(o) && free(o) && o.ground && abs(o.y - y0) < .05 && o.x > s.x0 - .3 && o.x < s.x1 + .3 && o.z > s.z0 - .3 && o.z < s.z1 + .3) { o.y = y1 + (o.ground ? 0 : .01); o.vy = o.vy > (y1 - y0) * 60 ? o.vy : 0; } };
  function land(o, q, p) {
    const r = real(o), hard = q.slam, u = r.x - X, w = r.z - Z; if (q.vy > -4) return;
    if (p === B) {
      if (near(r, X + SEED.u, Z + SEED.w, 1.35) && r.y < .6) { if (!S.seed) { S.seed = true; S.k = 0; o.news.push('buzz:70'); say('posadil', X + SEED.u, 0, Z + SEED.w); } else if (hard && S.k >= 1) { S.seed = false; o.news.push('buzz:50'); say('vydernul', X + SEED.u, 0, Z + SEED.w); } }
      if (!S.rug && abs(u) < RUG.half + .4 && (abs(w - RUG.w) < 1 && r.y > .5 || hard && abs(w - RUG.w) < 1.9)) { S.rug = true; o.news.push('buzz:70'); say('dorozhka', X, .5, Z + RUG.w); }
    } else if (!S.smash && r.y > S.h - .3 && r.x > pig.x0 - .4 && r.x < pig.x1 + .4 && r.z > pig.z0 - .4 && r.z < pig.z1 + .4) { S.squash = 1; if (hard && S.coins >= COINS.length && S.fat > .5) { S.smash = true; S.t = 0; m.done = true; o.vy = 9; o.ground = false; for (const f of m.men) f.news.push('buzz:150'); say('bah', X + PIG.u, S.h * .5, Z + PIG.w); say('gotovo', X + PIG.u, 1, Z + PIG.w); } else say('hryuk', X + PIG.u, S.h, Z + PIG.w, { hard }); }
  }
  const m = {
    name: T.name, T, S, B, past, info, crown, pig, done: false, news: news(), spots: [[X + SEED.u, Z + SEED.w, 0], [X, Z + 27, 0]], r: 1, paint: () => m.done ? 1 : clamp((S.seed ? .24 : 0) + (S.rug ? .22 : 0) + S.coins * .1),
    step(level, heroes, dt) {
      m.men = heroes; S.t += dt; const inside = heroes.map(here); empty = inside.some(Boolean) ? 0 : empty + dt; if (empty > 4 && (S.seed || S.rug || S.coins || S.smash)) { Object.assign(S, { seed: false, k: 0, g: 0, rug: false, run: 0, coins: 0, h: SIZE[0], from: SIZE[0], fat: 9, smash: false }); S.got.fill(-1); m.done = false; }
      heroes.forEach((o, i) => { const q = info(o), r = real(o), p = inoeOf(o); if (!inside[i]) { eyes.delete(o); q.armed = true; return; }
        const pad = PADS.find(d => near(r, X + d.u, Z + d.w, .95)); if (!pad) { if (!PADS.some(d => near(r, X + d.u, Z + d.w, 1.35))) q.armed = true; } else if (q.armed && free(o) && o.ground && abs(r.y) < .3) { q.armed = false; move(o, p ? null : B); say('vremya', r.x, 0, r.z, { to: p ? 0 : 1 }); o.news.push('buzz:60'); return; }
        if (p === B && free(o) && r.y > -.5 && (abs(r.x - X) > 6.8 || r.z < Z - .5 || r.z > Z + 38.4)) { move(o, null); say('vremya', r.x, 0, r.z, { to: 0 }); }
        else if (p === B && !o.dead) for (const [n, c] of COINS.entries()) if (S.got[n] < 0 && !S.smash && near(r, X + c.u, Z + c.w, 1.1) && r.y < 1.5) { S.got[n] = 0; o.news.push('buzz:30'); say('vzyal', X + c.u, .8, Z + c.w); } });
      // Дуб
      const top = OAK.top * S.g; S.k = S.seed ? min(1, S.k + dt / 1.15) : max(0, S.k - dt / .3); S.g = S.seed ? spring(S.k, 4.6, 6.2) : S.k * S.k; S.ripe = S.k >= 1 ? S.ripe + dt : 0; if (S.seed && S.k < 1) { lay(); lift(heroes, crown, top, OAK.top * S.g); }
      // Дорожка катится
      S.run = clamp(S.run + (S.rug ? dt / .75 : 0));
      // Монеты летят в копилку, и сегодня она толще
      S.fat += dt; S.squash = max(0, S.squash - dt * 3); for (const [n, t] of S.got.entries()) if (t >= 0 && t < FLY) { S.got[n] = t + dt; if (S.got[n] >= FLY) { S.coins++; S.from = S.h; S.fat = 0; say('dzyn', X + PIG.u, .8, Z + PIG.w, { n: S.coins }); say('rastet', X + PIG.u, S.h, Z + PIG.w, { n: S.coins }); } }
      const was = S.h; S.h = mix(S.from, SIZE[S.coins], spring(clamp(S.fat / .8))); lay(); if (!S.smash && S.fat < .9) lift(heroes, pig, was, S.h);
      if (heroes.length > 1) heroes.forEach((o, i) => { if (inside[i]) look(o, heroes[1 - i], inside[1 - i], dt); });
    },
    // Как он приземлился. Упал вчера мимо листа: возвращается вчера же
    after(level, heroes) { for (const o of heroes) { const q = info(o), p = inoeOf(o); if (p === B) { prune(level, o); if (o.y < OLD - 9) { const a = o.safe?.[0] ?? { ...B.there({ x: X - 1.5, y: 0, z: Z + 7 }) }; Object.assign(o, { x: a.x, y: a.y + 2.5, z: a.z, vx: 0, vy: 0, vz: 0, ground: false, slam: false, air: false, on: null, loose: 0 }); o.news.push('table'); } } if (o.ground && !q.ground && q.era === p && !o.dead && here(o)) land(o, q, p); Object.assign(q, { ground: o.ground, vy: o.vy, slam: o.slam, era: p }); } },
    // Камера держит в кадре обоих, пока они рядом: иначе не увидеть, что у друга выросло
    view(o) { const e = eyes.get(o); if (!e || o.held || !here(o)) return null; const y = past(o) ? OLD : 0; return { on: { x: e.x, y: y + e.y, z: e.z }, floor: y + e.y, up: e.up, to: e.to, back: e.back, wide: 0, mid: e.x, live: true, quick: .6, slow: .7, clear: !past(o) && near(o, X + SEED.u, Z + SEED.w, 3.2) && o.y > .4 /* дуб растёт прямо под ним: крона камере не стена */ }; },
    phone(o) {
      if (!here(o)) return null; const p = past(o), r = real(o), w = r.z - Z, mate = m.men?.find(q => q !== o), split = mate && here(mate) && past(mate) !== p;
      if (m.done) return { right: ['Разбогатели!', '↑ Прыжок'] }; if (p) return { right: w < GAP[1] - 1 ? S.seed ? [S.rug ? 'Дорожка лежит' : 'Дуб уже вырос', S.rug ? 'Беги к другу' : 'Друг, лезь на ветку'] : ['Это вчера', 'Прыгни на жёлудь'] : !S.rug ? ['Это вчера', 'Прыгни на рулон'] : S.coins < 3 ? ['Собери монеты', 'в копилку: ' + S.got.filter(t => t >= 0).length + ' из 3'] : ['Копилка сыта', 'Друг, разбей её'] };
      return { right: w < GAP[1] - 1 ? !S.seed ? split ? ['Встань в кружок', 'Друг сажает дуб'] : ['Листок календаря', 'уносит во вчера'] : r.y > 4 ? ['По ветке', 'и прыгай туда'] : S.rug ? ['Дорожка лежит', 'Беги к другу'] : ['Лезь на дуб', 'по веткам'] : S.coins >= 3 ? r.y > 2 ? ['↑ Подпрыгни', '↓ И разбей!'] : ['Лезь на копилку', '↑ ↑ Два прыжка'] : split ? ['Встань на копилку', 'Друг копит вчера'] : ['Листок календаря', 'уносит во вчера'] };
    },
    // Бот всегда берёт другой день: ты вчера, он под дубом и на копилке. Ты сегодня, он сажает, катит дорожку и копит
    bot(me, friend, dt) {
      const level = m.level, f = real(friend), r = real(me), hp = past(friend), bp = past(me), hw = f.z - Z, hu = f.x - X, bw = r.z - Z, bu = r.x - X; if (!here(friend) || !here(me) && !T.on(r, -3, 41, 12)) { plan = null; bored = 0; return null; }
      const over = w => w > GAP[1] - .7, far = over(bw), go = (u, w, more) => walk(level, me, X + u, Z + w, more), box = (u, w, y, e = .2) => ({ x0: X + u - e, x1: X + u + e, z0: Z + w - e, z1: Z + w + e, y1: (bp ? OLD : 0) + y });
      const turn = () => { const d = PADS[far ? 1 : 0]; if (!info(me).armed) return go(d.u + (d.u > 0 ? -2.2 : 2.2), d.w + .4, { close: .3 }); return go(d.u, d.w, { close: .2 }); }; // в другой день: на листок. Уже на нём: сперва сойти
      const spot = near(f, X + SEED.u, Z + SEED.w, 1.5) && !hp && friend.ground; bored = spot || hp ? 0 : bored + dt;
      if (!me.ground && plan?.box) return hopTo(me, plan.box, dt); plan = null; const leap = b => { plan = { box: b }; return hopTo(me, b, dt); };
      if (S.smash) return far && over(hw) ? near(r, X + PIG.u, Z + PIG.w, 3.4) ? wait : go(PIG.u + 2.4, PIG.w - 2) : S.run >= 1 ? go(0, 24) : wait;
      // Первый лист, жёлудь ещё не посажен
      if (!far && !S.seed) {
        if (hp && !bp) return go(SEED.u, SEED.w, { close: .25 }); if (hp) return turn(); if (!spot) { if (bp && !over(hw)) return near(r, X + SEED.u, Z + SEED.w - 2.4, .5) ? wait : go(SEED.u, SEED.w - 2.4, { close: .3 }); return over(hw) ? (bp ? leapSeed() : turn()) : near(f, r.x, r.z, 3) ? wait : go(clamp(hu - 1.8, -5, 5), clamp(hw - .6, 1, 10.6), { close: .6 }); }
        return bp ? leapSeed() : turn();
      }
      function leapSeed() { return near(r, X + SEED.u, Z + SEED.w, 1) && me.ground ? leap(box(SEED.u, SEED.w + .01, 1.2)) : near(r, X + SEED.u, Z + SEED.w, 3) && me.ground ? leap(box(SEED.u, SEED.w, 0)) : go(SEED.u, SEED.w, { close: .2 }); }
      // Надо на второй лист: по дорожке, а нет её, так по дубу
      if (!far) {
        if (S.run >= 1) return over(hw) || hw > 10 || bp !== hp ? go(clamp(bu, -1, 1), bw < GAP[0] - 1 ? GAP[0] - .6 : 23.6, { hop: false, close: .3 }) : go(clamp(hu, -5, 5), clamp(hw - 1.6, 1, 10.6), { close: .8 });
        if (bp && !(over(hw) && !hp && (plan = null, S.wait = (S.wait ?? 0) + dt) > 14)) return near(r, X, Z + 10.4, .5) ? wait : go(0, 10.4, { close: .3 }); if (bp) return turn(); S.wait = 0;
        if (S.k < 1 || S.ripe < .9) return wait; /* пусть друг увидит, куда он попал */ if (r.y > OAK.top - 1.4) return bw < 14.1 ? go(SEED.u, 15.2, { close: .1 }) : go(1.6, 23.6); const [a, b] = TWIGS; if (r.y > b.y - .4 && r.y < b.y + .4) return leap(box(SEED.u, SEED.w - 1.2, OAK.top)); if (r.y > a.y - .3 && r.y < a.y + .4) return leap(box(b.u, b.w, b.y)); if (r.y > .6) return go(a.u - 2, a.w, { close: .3 }); return near(r, X + a.u - 1.4, Z + a.w, .5) ? leap(box(a.u, a.w, a.y)) : go(a.u - 1.4, a.w, { close: .3, hop: false });
      }
      // Второй лист: дорожка, потом копилка
      if (!S.rug) { if (hp && over(hw)) return near(r, X - 2.6, Z + 24, .6) ? wait : go(-2.6, 24, { close: .4 }); if (!bp) return turn(); return near(r, X, Z + RUG.w + 2, .6) ? leap(box(0, RUG.w, RUG.r * 2)) : r.y > .7 ? leap(box(.02, RUG.w, 1.6)) : go(0, RUG.w + 2, { close: .3 }); }
      if (!over(hw)) return near(r, X + 1.6, Z + 23.6, .6) ? wait : go(1.6, 23.6, { close: .4 });
      if (hp) { if (bp) return turn(); const onIt = r.y > S.h - .3 && abs(bu - PIG.u) < S.h * .4 + .3 && abs(bw - PIG.w) < S.h * .5 + .3; if (onIt || !me.ground && r.y > S.h) { if (S.coins < 3 || S.fat < 1.1) return go(PIG.u, PIG.w, { close: .15, hop: false }); if (me.ground) me.asked.push('up'); else if (me.vy < 1 && !me.slam) me.asked.push('down'); return go(PIG.u, PIG.w, { close: .1, hop: false }); } return hypot(bu - PIG.u, bw - PIG.w) < S.h * .5 + 2.2 ? leap(box(PIG.u, PIG.w, S.h)) : go(PIG.u + 1, PIG.w - S.h * .5 - 1.4, { close: .4 }); }
      if (!bp) return turn(); const next = S.got.findIndex(t => t < 0), ready = S.got.every(t => t < 0) || hypot(hu - PIG.u, hw - PIG.w) < 4.5 && S.fat > 1 && !S.got.some(t => t >= 0 && t < FLY); if (next < 0 || !ready) return near(r, X + 1.4, Z + 32.6, .8) ? wait : go(1.4, 32.6, { close: .5 }); return go(COINS[next].u, COINS[next].w, { close: .3, hop: false });
    },
    forget(o) { const q = men.get(o); if (q) Object.assign(q, { armed: false, ground: true, era: null }); }, // игра зовёт это и после каждого переноса во вчера: листок под ним снова сработает, только когда с него сойдут
    sounds: {
      vremya: (v, e, { tone, rustle }) => { const up = e.to ? -1 : 1; for (let i = 0; i < 9; i++) tone([1500 + up * (i - 4) * 110, 1300 + up * (i - 4) * 110], .03, 'square', .035 * v, (e.to ? i * i : 9 * i) * .008); rustle(e.to ? 3200 : 500, e.to ? 400 : 3600, .5, .3 * v, 0, .8); tone(e.to ? [620, 160] : [180, 700], .45, 'sine', .11 * v); },
      posadil: (v, e, { tone, rustle }) => { tone([140, 60], .14, 'sine', .4 * v); rustle(700, 200, .16, .4 * v); tone([90, 240, 200], .7, 'sawtooth', .035 * v, .06); rustle(500, 4200, .7, .3 * v, .08, .8); for (let i = 0; i < 6; i++) rustle(3800 + i * 200, 2400, .05, .2 * v, .3 + i * .07); }, vydernul: (v, e, { tone, rustle }) => { tone([170, 620], .09, 'sine', .3 * v); rustle(2800, 300, .3, .3 * v, .05); },
      dorozhka: (v, e, { tone, rustle }) => { tone([130, 70], .14, 'sine', .35 * v); rustle(260, 900, .75, .4 * v, .04, .7); tone([95, 60], .16, 'sine', .4 * v, .74); }, vzyal: (v, e, { tone }) => { tone([1320, 1320], .08, 'triangle', .14 * v); tone([1760, 1760], .16, 'triangle', .12 * v, .07); },
      dzyn: (v, e, { tone }) => { const f = [1568, 1760, 2093][e.n - 1] ?? 1568; tone([f, f], .5, 'sine', .15 * v); tone([f * 2.76, f * 2.76], .25, 'sine', .05 * v); }, rastet: (v, e, { tone, rustle }) => { tone([170 - e.n * 25, 300 - e.n * 40, 230 - e.n * 32], .5, 'sawtooth', .05 * v, .05); rustle(300, 1100, .4, .3 * v, .05); tone([420, 330], .08, 'sawtooth', .05 * v, .62); tone([460, 340], .12, 'sawtooth', .05 * v, .74); },
      hryuk: (v, e, { tone, rustle }) => { tone([330, 240], .1, 'sawtooth', .07 * v); tone([360, 230], .16, 'sawtooth', .07 * v, .13); rustle(700, 400, .1, .2 * v); }, bah: (v, e, { tone, rustle }) => { rustle(5200, 900, .3, .7 * v); rustle(2400, 300, .5, .5 * v, .03); tone([150, 50], .3, 'sine', .5 * v); for (let i = 0; i < 26; i++) { const f = 1500 + i * 811 % 1700; tone([f, f], .12, 'sine', .055 * v, .12 + i * .055 + (i * 7 % 5) * .008); } },
    },
    vid: () => import('./ideya-vchera-vid.js'),
  };
  // Камера: сама точка, за которую она держится, между ними, а друг далеко, так у меня
  function look(o, f, both, dt) {
    const r = real(o), q = real(f), d = hypot(r.x - q.x, r.z - q.z), side = o => o.z - Z > (o.y > 3 ? GAP[1] : GAP[0] + 1.5), share = both && side(r) === side(q) ? 1 - soft(clamp((d - 11) / 7)) : 0, y = o.ground ? max(0, r.y) : null; let e = eyes.get(o); const x = r.x + (q.x - r.x) * .46 * share, z = r.z + (q.z - r.z) * .46 * share, high = share * max(0, q.y - r.y), low = share * max(0, r.y - q.y), goal = { x, z, back: 10.6 + share * (d * .5 + high * .35 + low * .2), up: 5 + share * (d * .12 + high * .55), to: 1.5 + high * .42 - low * .12 };
    if (!e || hypot(e.x - x, e.z - z) > 7) return void eyes.set(o, { ...goal, y: y ?? clamp(r.y, 0, 9) }); const k = 1 - exp(-dt * 5), fast = 1 - exp(-dt * 11); e.x += (goal.x - e.x) * fast; e.z += (goal.z - e.z) * fast; for (const n of ['back', 'up', 'to']) e[n] += (goal[n] - e[n]) * k; const to = y ?? clamp(e.y, r.y - 2.6, r.y + .4); const gap = max(0, to) - e.y; e.y += gap * (1 - exp(-dt * ((y === null ? 7 : 5) + 3 * max(0, abs(gap) - 1)))); // дуб вырос под ним за треть секунды: камера не отстаёт
  }
  // Вчера тикают часы
  let tick = 0; m.sing = ({ tone, loud }) => { const now = performance.now() / 1e3; if (now < tick || !m.men?.some(o => past(o) && here(o))) return; tick = now + .5; const v = loud({ x: X, z: Z + 18 }); if (v > .05) tone(Math.round(now * 2) % 2 ? [2300, 2100] : [1900, 1750], .025, 'square', .022 * v); };
  lay(); T.sign(T.name, 0, 4.6, 1); return m;
}
