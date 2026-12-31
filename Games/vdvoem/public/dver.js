// Дверь «Зала». Ручка тяжёлая: один её только прогибает, а под двоими она опускается, щёлкает замок, и дверь выезжает в коридор вместе с ними. Там свет, и на этом комната пройдена.
// Коридора пока нет: свет заливает экран, на нём итог (сколько шли, рекорд, чихи, броски зуба, кого съел пылесос), и оба снова на столе. Касание убирает итог раньше.
// Как устроено. mode: shut закрыта, press ручка идёт вниз, open едет дверь, card итог, back свет гаснет, и видно стол. С press до card обоих держит дверь (o.held): никто не отстанет и не упадёт.
// Ящики стены, рамки, двери и ручки в level.solids стоят как всегда, даже пока она открыта: ходить там некому. Рисует всё это dver-vid.js, поэтому они hidden. Полоски обоев и плинтус в проёме вырезает hole().
// Здесь только правила. Звучит dver-zvuk.js, проверяет tools/dver.mjs
import { HALF, makeHero } from './sim.js';
import { over } from './povorot.js';
import { placeOf } from './places.js';
import { makeZvuk } from './dver-zvuk.js';

const { min, max, abs, hypot, sin, cos, atan2, exp, round, floor, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, RAD = PI / 180;
export const DVER = { // клетки комнаты, секунды, градусы
  z: [7.5, 36.5], top: 79,   // проём: от петель до замка, и докуда вверх
  hand: { z: [28, 34.5], y: 39.6, thick: 1.6, out: 4, pivot: 34.2 }, // ручка: на сколько торчит в комнату и где у неё ось
  one: 4.5, two: 26,         // на сколько прогибается под одним и опускается под двоими
  wait: .22, press: .5,      // постояли вдвоём, и ручка пошла: через сколько и за сколько
  wide: 81, swing: 2.7,      // докуда и за сколько открывается
  duck: .75,                 // дверь дёрнулась: столько оба сидят на корточках
  glare: 3.3, blind: 1.3,    // на какой секунде начинает слепить и за сколько заливает весь экран
  hurry: 1,                  // с этой секунды касание торопит: слепит сразу
  card: 13, soon: 1.3,       // сколько висит итог и раньше чего касание его не убирает
  back: .8,                  // за сколько гаснет свет
  heavy: 3.2,                // один простоял столько: телефон скажет, что нужен второй
  mate: 1.5, reach: 40,      // напарник-бот отстал: через сколько прыгает к тебе и с какого расстояния сам, а не из-за кадра
};
// Проём в том, что прижато к стене x1: ящик режется на куски слева, справа и сверху. Коврик перед дверью стены не касается, его не трогаем
export function hole(list, { x1, z0, z1, top }) {
  const out = []; for (const s of list) {
    if (s.x1 < x1 - .01 || s.x0 < x1 - 2 || s.x0 > x1 + 2 || s.z1 <= z0 || s.z0 >= z1 || s.y0 >= top) { out.push(s); continue; }
    if (s.z0 < z0) out.push({ ...s, z1: z0 }); if (s.z1 > z1) out.push({ ...s, z0: z1 }); if (s.y1 > top) out.push({ ...s, z0: max(s.z0, z0), z1: min(s.z1, z1), y0: max(s.y0, top) }); }
  list.length = 0; list.push(...out);
}

// boxes: ящики { wall, frame, leaf, handle } в мире, room: комната, start: откуда начинают, signs: подписи комнаты, пока дверь едет, их не видно
export function makeDver({ boxes, room, start, signs = [] }) {
  const E = DVER, H = E.hand, { leaf, handle } = boxes, x = leaf.x1, hinge = leaf.z0, edge = leaf.z1, z = hinge - E.z[0], long = edge - hinge, pivot = z + H.pivot, arm = pivot - hinge, mid = { x: (handle.x0 + handle.x1) / 2, y: H.y, z: (handle.z0 + handle.z1) / 2 };
  const said = [], me = { name: 'дверь', x: mid.x, z: mid.z, r: 2, spots: [[mid.x, mid.z, H.y]], mode: 'shut', time: 0, unnamed: true, dip: 0, vd: 0, open: 0, white: 0, from: 0, jolt: 0, E, room, boxes, at: { x, hinge, edge, pivot, long }, news: [], card: null };
  const tell = (e, more) => { said.push({ e, ...more }); if (said.length > 30) said.shift(); me.news.push({ e, ...more }); if (me.news.length > 30) me.news.shift(); };
  const P = { x: 0, z: 0 }; let men = [], level = null, both = 0, loaded = 0, hit = false; const alone = new WeakMap(), own = o => o.held?.by === me && !o.held.gone;

  /* ---------- счёт комнаты ---------- */
  const fresh = () => ({ time: 0, moved: false, chih: 0, zub: 0, eaten: 0 }), blown = new WeakSet(), was = new WeakMap(), moved = new Set(), placed = new Set(); let run = fresh(); // moved: кого переставили не мы, placed: кого сейчас ставим на стол сами
  const home = o => { const [a, b, c] = start[o.kind]; return hypot(o.x - a, o.y - b, o.z - c) < .4; };
  function count(h) {
    if (moved.size && men.every(o => moved.has(o))) { moved.clear(); if (men.every(home)) run = fresh(); } // обоих поставили на начало: пришли сюда заново
    run.moved ||= men.some(o => !home(o)); if (run.moved) run.time += h; for (const g of level.chih?.gusts ?? []) if (!blown.has(g)) { blown.add(g); if (men.includes(g.by)) run.chih++; }
    for (const o of men) { const q = was.get(o) ?? {}, fly = o.tooth?.state === 'fly', dead = !!o.dead; if (fly && !q.fly) run.zub++; if (dead && !q.dead) run.eaten++; was.set(o, { fly, dead }); }
  }

  /* ---------- где что ---------- */
  // Точка на двери: dx от стены (в комнате меньше нуля), dz от петель. Открывается от нас, в коридор
  const onLeaf = (dx, dz, out, a = me.open) => { out.x = x + sin(a) * dz + cos(a) * dx; out.z = hinge + cos(a) * dz - sin(a) * dx; return out; };
  const sink = dz => (arm - dz) * sin(me.dip); // насколько ручка опустилась в этом месте
  const stands = o => !o.dead && !o.held && o.ground && abs(o.y - H.y) < .12 && over(handle, o.x, o.z, HALF);
  const sway = o => me.mode === 'shut' && me.dip > 1e-3 && stands(o) ? -sink(o.z - hinge) : 0; // на сколько ниже нарисовать того, кто стоит на закрытой
  // Пока едет, имён мест на экране нет
  const far = signs.map(q => q.far); let hush = false; function names(on) { if (hush === !on) return; hush = !on; signs.forEach((q, i) => { if (on) { if (far[i] === undefined) delete q.far; else q.far = far[i]; } else q.far = 1e4; }); }

  /* ---------- ход ---------- */
  function go(mode) { me.mode = mode; me.time = 0; names(mode === 'shut' || mode === 'back'); }
  // Прервали на полпути: кто ещё на двери, стоит на ручке закрытой, а не в пустоте за стеной
  function reset() { for (const o of men) if (own(o)) { if ((me.mode === 'press' || me.mode === 'open') && !o.dead) { onLeaf(o.held.dx, o.held.dz, P, 0); Object.assign(o, { x: P.x, y: H.y + .02, z: P.z, vx: 0, vy: 0, vz: 0, ground: true, low: false }); } o.held = null; } go('shut'); Object.assign(me, { open: 0, dip: 0, vd: 0, white: 0, card: null }); both = 0; hit = false; placed.clear(); }
  function take() {
    const lo = handle.z0 + .5 - hinge, hi = handle.z1 - .5 - hinge, at = men.map(o => clamp(o.z - hinge, lo, hi)), mid = clamp((at[0] + at[1]) / 2, lo + 1, hi - 1), side = at[0] < at[1] ? 1 : -1, near = abs(at[0] - at[1]) < 2; // дверь уезжает из-под ног: обоих сносит к внешнему краю ручки, и они встают порознь
    for (const [i, o] of men.entries()) { level.chih?.drop(o); level.tooth?.drop(o); o.held = { by: me, dx: o.x - x, dz: at[i], to: [-3.2, near ? mid + (i ? side : -side) : at[i]] }; Object.assign(o, { vx: 0, vy: 0, vz: 0, on: null, grip: null, low: false, slam: false, air: false, jumpT: 0, coyote: 0, dx: null, dz: null, loose: 0 }); o.asked.length = 0; o.news.push('buzz:60'); } }
  // Свет залил весь экран: пока ничего не видно, ставим обоих на стол
  function finish() { me.card = run; go('card'); Object.assign(me, { white: 1, open: 0, dip: 0, vd: 0 }); hit = false; tell('itog'); for (const o of men) { const { chih, tooth, news } = o; Object.assign(o, makeHero(o.kind, ...start[o.kind]), { chih, tooth, news, safe: [], held: { by: me } }); news.push('table'); placed.add(o); } }
  // Итог прочитали: отпускаем обоих, свет гаснет
  function hide() { if (me.mode !== 'card') return; for (const o of men) if (own(o)) o.held = null; run = fresh(); moved.clear(); placed.clear(); go('back'); tell('dalshe'); }
  // Деда переставили. Мы сами: это часть хода. Кто-то листнул уровень: дверь закрыта, экран чистый
  function forget(o) { const q = was.get(o); if (q) q.fly = false; if (placed.delete(o)) return; moved.add(o); alone.delete(o); eyes.delete(o); if (me.mode !== 'shut') reset(); }
  const face = (o, to, h) => { const a = atan2(o.fx, o.fz), d = to - a, b = a + (d - round(d / (2 * PI)) * 2 * PI) * ease(h, 6); o.fx = sin(b); o.fz = cos(b); };
  function step(L, heroes, h) {
    level = L; men = heroes; me.time += h; me.jolt *= exp(-h * 4); const shut = me.mode === 'shut', on = shut ? men.filter(stands) : []; if (shut) { count(h); for (const o of men) if (own(o)) { if (o.held.jump && !o.dead) hop(o, h); else o.held = null; } }
    // Ручка на пружине: прогнулась под весом и пружинит
    const goal = (me.mode === 'press' ? E.two * soft(me.time / E.press) : me.mode === 'open' ? E.two : on.length ? E.one + (on.length - 1) * 3 : 0) * RAD, stiff = shut ? 260 : 900, slow = shut ? 11 : 52; me.vd += ((goal - me.dip) * stiff - me.vd * slow) * h; me.dip += me.vd * h;
    if (shut) {
      for (const o of men) alone.set(o, on.length === 1 && on[0] === o ? (alone.get(o) ?? 0) + h : 0); if (on.length > loaded) { me.vd += 1; tell('progib', { n: on.length }); } loaded = on.length;
      both = men.length > 1 && on.length === men.length ? both + h : 0; if (both > E.wait) { both = loaded = 0; take(); go('press'); tell('davyat'); } return;
    }
    if (me.mode === 'press' && me.time >= E.press) { go('open'); me.from = E.glare; me.jolt = 1; tell('shchelk'); for (const o of men) o.news.push('buzz:90'); }
    if (me.mode === 'open') { // толкнулась, разогналась, упёрлась и чуть отскочила
      const t = me.time - E.swing, u = clamp((me.time - .06) / (E.swing - .06)); me.open = (E.wide * soft(u ** 1.25) + (me.time < .3 ? 2.2 * sin(PI * me.time / .3) : 0) - (t > 0 ? 2.6 * exp(-t * 6) * abs(sin(t * 11)) : 0)) * RAD; if (t >= 0 && !hit) { hit = true; me.jolt = .7; tell('bum'); for (const o of men) o.news.push('buzz:50'); }
      me.white = soft((me.time - me.from) / E.blind); if (me.white >= 1) { finish(); return; } }
    if (me.mode === 'press' || me.mode === 'open') { if (!men.every(own)) { reset(); return; } for (const o of men) { const q = o.held; if (me.mode === 'open') { const e = ease(h, 2.6); q.dx += (q.to[0] - q.dx) * e; q.dz += (q.to[1] - q.dz) * e; } onLeaf(q.dx, q.dz, P); Object.assign(o, { x: P.x, z: P.z, y: H.y - sink(q.dz), vx: 0, vy: 0, vz: 0, ground: true, on: null, low: me.mode === 'open' && me.time < E.duck, ix: 0, iz: 0 }); face(o, PI / 2 - me.open * .35, h); } }
    if (me.mode === 'card') { for (const o of men) if (!o.held && !o.dead) o.held = { by: me }; if (me.time > E.card) hide(); }
    if (me.mode === 'back') { me.white = 1 - soft(me.time / E.back); if (me.time >= E.back) reset(); }
  }

  // Безопасные места, куда возвращают погибшего (fate.js), пока везём, не меняются: за стеной их нет
  const after = (L, heroes) => { for (const o of heroes) { const q = o.held; if (own(o) && me.mode !== 'card') { if (q.safe) o.safe = q.safe.slice(); else q.safe = (o.safe ?? []).slice(); } } };

  /* ---------- камера, телефон, напарник ---------- */
  // Сначала рядом с ручкой: видно, как она пошла вниз. Щёлкнуло: камера отлетает назад и вверх, и видно всю дверь и полосу света на полу. Открылась: летит вдоль двери за дедами, и они тёмные на свету.
  // Когда играют вдвоём, у бородатого другой путь: в щель, мимо дедов, и потом им в лицо, а позади них тёмная комната. Половины экрана показывают одно и то же с двух сторон.
  // Строка: секунда от щелчка, от стены, высота, поперёк, и куда смотрит относительно середины между дедами: вглубь, вверх, поперёк
  const BACK = [[0, -18, 46.5, 46, 0, 0, 0], [1.45, -55, 57, 43, -17, -15, -3], [2.7, -14, 43, 17, 0, .4, 2], [3.5, 9, 39.2, 13.4, 0, .7, 1.2], [4.6, 15.2, 38.5, 12.9, 0, .8, .9]];
  const FACE = [[0, -18, 46.5, 46, 0, 0, 0], [1.2, -27, 31, 45, 0, -7, 0], [2.05, -2, 40, 32.6, 0, 0, 0], [2.7, 20, 41.4, 29, 0, .1, 0], [3.3, 31.4, 42.2, 22.4, 0, .1, .6], [3.9, 33.4, 42.1, 17, 0, .1, 1.5], [4.6, 31.6, 41.7, 15.6, 0, .1, 1.6]];
  const eyes = new WeakMap(), way = (W, n, t) => { const last = W.length - 1; let i = 0; while (i < last - 1 && t > W[i + 1][0]) i++; const [a, b, c, d] = [-1, 0, 1, 2].map(j => W[clamp(i + j, 0, last)]), h = c[0] - b[0], u = clamp((t - b[0]) / h), v = u * u, w = v * u, from = i ? (c[n] - a[n]) / (c[0] - a[0]) * h : 0, to = (d[n] - b[n]) / (d[0] - b[0]) * h; return (2 * w - 3 * v + 1) * b[n] + (w - 2 * v + u) * from + (3 * v - 2 * w) * c[n] + (w - v) * to; };
  function peek(o, dt) {
    let q = eyes.get(o); if (me.mode !== 'press' && me.mode !== 'open') { if (!q) return null; if (me.mode !== 'shut' || (q.k -= dt / .5) <= 0) { eyes.delete(o); return null; } return { k: soft(q.k), cam: q.cam, look: q.look }; }
    if (!q) eyes.set(o, q = { k: 0, W: me.duo && o.kind ? FACE : BACK }); q.k = min(1, q.k + dt / .55); const { W } = q, t = me.mode === 'press' ? 0 : me.time, n = men.length || 1, m = men.reduce((a, o) => [a[0] + o.x / n, a[1] + o.y / n, a[2] + o.z / n], [0, .6, 0]), shake = me.jolt * .18;
    q.cam = [x + way(W, 1, t) + sin(me.time * 61) * shake, way(W, 2, t) + sin(me.time * 73) * shake, z + way(W, 3, t)]; q.look = m.map((v, i) => v + way(W, 4 + i, t)); return { k: soft(q.k), cam: q.cam, look: q.look };
  }
  const look = o => { if (me.mode !== 'card' || !level) return null; const { yaw = 0, tilt = .5 } = placeOf(level, o); return { yaw, pitch: tilt, speed: 30 }; }; // экран залит светом: камера незаметно встаёт как в начале уровня
  const phone = o => me.mode === 'card' ? me.time > E.soon ? { tap: 'Дальше', right: ' ' } : { right: ' ' } : me.mode === 'press' || me.mode === 'open' ? { right: ' ' } : (alone.get(o) ?? 0) > E.heavy ? { right: 'Одному её не продавить' } : null;
  const tap = o => { if (me.mode === 'shut' || me.mode === 'back') return false; if (me.mode === 'card' && me.time > E.soon) { o.news.push('buzz:25'); hide(); } if (me.mode === 'open' && me.time > E.hurry) me.from = min(me.from, me.time); return true; };
  // Напарник-бот стоит на ручке и ждёт, пока ты долетишь. А если ты уже там, а он отстал, прыгает к тебе
  const still = { x: 0, z: 0, low: false }; let late = 0;
  function bot(o, friend, dt) {
    if (own(o)) return still; if (stands(o)) { late = 0; return !friend.dead && (stands(friend) || friend.held?.by && hypot(friend.x - o.x, friend.z - o.z) < 60) ? still : null; }
    if (me.mode !== 'shut' || !stands(friend) || o.dead || o.held || !o.ground) { if (!stands(friend)) late = 0; return null; } if ((late += dt) > E.mate) { late = 0; leap(o, friend); return still; } return null;
  }
  function leap(o, friend) {
    const side = friend.z > mid.z ? -1 : 1, to = { x: x - 2, y: H.y, z: clamp(friend.z + side * 2, handle.z0 + .6, handle.z1 - .6) }, d = hypot(o.x - to.x, o.z - to.z), near = d < E.reach && o.y < H.y + 8; level.chih?.drop(o); level.tooth?.drop(o); o.asked.length = 0;
    o.held = { by: me, jump: { t: 0, long: near ? .6 + d * .016 : .75, up: near ? 3 + max(0, H.y - o.y) * .22 : 2.5, to, from: near ? { x: o.x, y: o.y, z: o.z } : { x: x - 18, y: H.y + 9, z: to.z + side * 6 } } }; Object.assign(o, { on: null, grip: null, low: false, slam: false, ground: false, fx: 1, fz: 0 });
  }
  function hop(o, h) {
    const j = o.held.jump, { from, to } = j; j.t += h; const u = min(1, j.t / j.long), y = o.y; Object.assign(o, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u, y: from.y + (to.y - from.y) * u + 4 * j.up * u * (1 - u), vx: 0, vz: 0, ground: false }); o.vy = (o.y - y) / h; if (u < 1) return; o.held = null; o.y = to.y + .02; o.vy = -3; o.loose = 0;
  }

  const { hear, quiet, bake } = makeZvuk(me, said, mid);
  return Object.assign(me, { step, after, look, peek, phone, tap, bot, hear, quiet, forget, sway, sink, onLeaf, stands, run: () => run, vid: () => { bake(); return import('./dver-vid.js'); } });
}
