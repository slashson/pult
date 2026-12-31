// «Погреб»: у окна бродит трёхлитровая банка, крышку вспучило. Ударил по ней сверху: крышка проминается и подбрасывает того, кто стоял рядом. Он падает, бьёт в ответ, и первый летит ещё выше. На седьмом ударе по очереди крышку срывает, и струя выносит обоих на ней в форточку.
// Один так не может: второй свой удар подряд ничего не добавляет. Ударили в один миг: это один удар, и дальше бьёт любой. Перестали бить: банка понемногу остывает.
// За форточкой белый свет, на нём итог (сколько шли, рекорд, удары, чихи, броски зуба), и оба снова в начале. Касание убирает итог раньше.
// Как устроено. mode: calm стоит, swell раздуло и дрожит, fly летят, card итог, back свет гаснет. Со swell до card обоих держит банка (o.held): никто не отстанет и не упадёт.
// Здесь только правила. Саму банку, пену, струю и форточку рисует «Погреб» по полям brew, слова и итог рисует banka-vid.js, звучит banka-zvuk.js, проверяет tools/banka.mjs
// brew: at { x, z, y край крышки, r }, vent { x0, x1, y0, y1, z } и high(d) (на какой высоте крышка в d клетках от середины при нынешнем press) даёт карта. Отсюда приходят: press (0 как стоит, 1 вмята, меньше нуля вздута ещё сильнее), hit { x, z, t }, boil 0..1, lid (null на месте, иначе { x, y, z, rx, ry, rz }: сначала поворот ry, потом наклон, точка (dx, dz) выше середины на dx·sin(rz) + dz·sin(rx)), jet 0..1, top докуда струя, open 0..1 форточка, white 0..1
import { HALF, makeHero } from './sim.js';
import { placeOf } from './places.js';
import { makeZvuk } from './banka-zvuk.js';

const { min, max, hypot, sin, cos, atan2, exp, round, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };
export const BANKA = { // клетки, секунды
  need: 7, both: .12,        // столько ударов по очереди, и рванёт. Ударили почти в один миг: это один удар
  toss: [17, 22.5],          // с какой скоростью подлетает напарник: после первого удара (три клетки) и перед последним (пять с половиной)
  keep: 2.6, cool: 1,        // перестали бить: через сколько начинает остывать и за сколько гаснет каждый удар
  puff: .4,                  // до какого press её вздувает под конец
  beat: 3.4, damp: .17,      // крышка пружинит: сколько раз в секунду и как быстро успокаивается
  apart: [.42, -.91], stand: .95, // вдоль какой линии стоят на крышке: так камера видит обоих рядом, и сколько от середины
  swell: 1.35, hush: .98,    // раздувается и дрожит, а с этой секунды вдруг тихо
  open: 1.1, blind: [2, 2.75], // в полёте: когда распахивается форточка, когда начинает слепить и когда всё бело
  hurry: .5,                 // с этой секунды полёта касание торопит: слепит сразу
  card: 13, soon: 1.3, back: .8, // сколько висит итог, раньше чего касание его не убирает, за сколько гаснет свет
  mate: 1.2, reach: 40,      // напарник-бот отстал: через сколько прыгает к тебе и с какого расстояния сам, а не из-за кадра
  hint: 1.6,                 // твоя очередь, а ты стоишь: через сколько подсказать
};
// Путь крышки от середины банки: секунда, вправо, вверх, вперёд
const WAY = [[0, 0, 0, 0], [.12, 0, 3.4, .1], [.45, .1, 9.4, .7], [.9, .25, 14.2, 2.2], [1.3, .4, 16.1, 4.6], [1.7, .45, 16.4, 8.4], [2.1, .45, 15.9, 13], [2.8, .45, 14.2, 22]];
const pass = (W, n, t) => { const last = W.length - 1; let i = 0; while (i < last - 1 && t > W[i + 1][0]) i++; const [a, b, c, d] = [-1, 0, 1, 2].map(j => W[clamp(i + j, 0, last)]), h = c[0] - b[0], u = clamp((t - b[0]) / h), v = u * u, w = v * u, from = i ? (c[n] - a[n]) / (c[0] - a[0]) * h : (c[n] - b[n]), to = (d[n] - b[n]) / (d[0] - b[0]) * h; return (2 * w - 3 * v + 1) * b[n] + (w - 2 * v + u) * from + (3 * v - 2 * w) * c[n] + (w - v) * to; };

// brew: договор с картой, solids: её ящики, сюда добавляется крышка
export function makeBanka({ solids, brew }) {
  const E = BANKA, { x, z, y: top, r } = brew.at, W = 2 * PI * E.beat, still = { x: 0, z: 0, low: false };
  // Крышка твёрдая там, где стоит вздутой: три круга, каждый выше прежнего, и каждый из ящиков крест-накрест, как всё круглое в pogreb.js. Под ударом она гнётся только на картинке, вместе с ногами (sway): прыжок от этого не меняется
  for (const [R, d] of [[r, 1.98], [1.5, 1.3], [.9, .7]]) for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * PI / 2, w = R * 1.02 * cos(a), l = R * 1.02 * sin(a); solids.push({ x0: x - w, x1: x + w, z0: z - l, z1: z + l, y0: (brew.neck ?? top - .9), y1: brew.high(d), hidden: true, color: '#ddd' }); }
  const said = [], me = { name: 'банка', x, z, r: r + .4, spots: [[x, z, top]], mode: 'calm', time: 0, unnamed: true, run: 0, since: 99, jolt: 0, E, brew, card: null, news: [], duo: false };
  const tell = (e, more) => { const n = { e, ...more }; said.push(n); if (said.length > 30) said.shift(); me.news.push(n); if (me.news.length > 30) me.news.shift(); };
  const wise = [0, 0]; let men = [], level = null, last = null, solo = 0, cool = 0, press = 0, vp = 0, burst = false; const heard = new WeakMap(), flung = new Map(), own = o => o.held?.by === me && !o.held.gone;
  const calm = () => Object.assign(brew, { press: 0, hit: null, boil: 0, lid: null, jet: 0, top, open: 0, white: 0 }); calm();

  /* ---------- счёт ---------- */
  const fresh = () => ({ time: 0, moved: false, chih: 0, zub: 0, hits: 0 }), blown = new WeakSet(), was = new WeakMap(), moved = new Set(), placed = new Set(); let score = fresh(); // moved: кого переставили не мы, placed: кого сейчас ставим в начало сами
  const start = o => placeOf(level, o).start[o.kind], home = o => { const [a, b, c] = start(o); return hypot(o.x - a, o.y - b, o.z - c) < .4; };
  function count(h) {
    if (moved.size && men.every(o => moved.has(o))) { moved.clear(); if (men.every(home)) score = fresh(); } // обоих поставили на начало: пришли сюда заново
    score.moved ||= men.some(o => !home(o)); if (score.moved) score.time += h; for (const g of level.chih?.gusts ?? []) if (!blown.has(g)) { blown.add(g); if (men.includes(g.by)) score.chih++; }
    for (const o of men) { const fly = o.tooth?.state === 'fly'; if (fly && !was.get(o)) score.zub++; was.set(o, fly); }
  }

  /* ---------- где кто ---------- */
  const off = o => hypot(o.x - x, o.z - z), on = o => !o.dead && !o.held && o.ground && o.y > top - .1 && o.y < top + .7 && off(o) < r + HALF, above = o => !o.dead && (!o.held || own(o)) && !o.seat && o.y > top - .6 && hypot(o.x - x, o.z - z) < r + 1.1; // on: стоит на крышке, above: ещё и в воздухе над ней
  const sway = o => me.mode === 'calm' && on(o) ? brew.high(off(o)) - o.y : 0; // на сколько выше или ниже нарисовать того, кто стоит на крышке: она выпуклая и гнётся
  const turn = o => me.run === 0 || last !== o; // его очередь бить

  /* ---------- ход ---------- */
  function go(mode) { me.mode = mode; me.time = 0; }
  function clear() { last = null; me.run = solo = cool = 0; me.since = 99; me.jolt = 0; press = vp = 0; burst = false; for (const o of men) flung.delete(o); calm(); }
  // Прервали на полпути: кто ещё на крышке, стоит на ней, а она снова на банке
  function reset() { for (const o of men) if (own(o)) { if ((me.mode === 'swell' || me.mode === 'fly') && !o.dead) Object.assign(o, { x: x + o.held.to[0], y: top + .5, z: z + o.held.to[1], vx: 0, vy: 0, vz: 0, ground: true, low: false }); o.held = null; } go('calm'); me.card = null; placed.clear(); clear(); }
  // Ударил по крышке сверху
  function hit(o) {
    const mate = men.find(q => q !== o), twin = last && last !== o && me.since < E.both && !solo /* первым ударил тот, чья очередь прошла: засчитываем второго */, grew = !twin && (!last || last !== o); score.hits++; vp = W * (1.1 - press); brew.hit = { x: o.x, z: o.z, t: 0 }; me.jolt = max(me.jolt, .35); flung.delete(o);
    if (twin) last = null; else { if (grew) { if (me.run) wise[o.kind]++; me.run = min(E.need, me.run + 1); solo = 0; } else solo++; last = o; me.since = cool = 0; }
    const ready = me.run >= E.need && mate && above(mate); if (me.run >= E.need && !ready) me.run = E.need - 1; tell('udar', { n: me.run, x: o.x, z: o.z, grew }); o.news.push('buzz:60'); if (ready) { take(); return; } if (!twin && mate && on(mate)) toss(mate);
  }
  // Его сторона крышки: напротив напарника
  const sideOf = (o, mate) => { const [a, b] = E.apart, mine = (o.x - x) * a + (o.z - z) * b, his = (mate.x - x) * a + (mate.z - z) * b; return (Math.abs(mine - his) < .3 ? his > 0 : mine < his) ? -1 : 1; };
  function toss(o) { const k = clamp((me.run - 1) / (E.need - 2)); Object.assign(o, { y: o.y + .03, vx: o.vx * .2, vz: o.vz * .2, vy: E.toss[0] + (E.toss[1] - E.toss[0]) * k, ground: false, air: false, on: null, coyote: 0, jumpT: 0, slam: false, low: false, loose: .5 }); o.asked.length = 0; o.news.push('bounce', 'buzz:70'); flung.set(o, sideOf(o, last)); tell('vzlet', { n: me.run, x: o.x, z: o.z }); }
  // Последний удар. Оба остаются на крышке и встают порознь: так, чтобы один не закрывал другого
  function take() {
    const A = E.apart, first = sideOf(men[0], men[1]); go('swell');
    for (const [i, o] of men.entries()) { const s = i ? -first : first; level.chih?.drop(o); level.tooth?.drop(o); o.held = { by: me, from: [o.x - x, o.z - z], to: [A[0] * s * E.stand, A[1] * s * E.stand], y: o.y, vy: min(0, o.vy) }; Object.assign(o, { vx: 0, vy: 0, vz: 0, on: null, grip: null, low: false, slam: false, air: false, jumpT: 0, coyote: 0, dx: null, dz: null, loose: 0 }); o.asked.length = 0; o.news.push('buzz:80'); } flung.delete(men[0]); flung.delete(men[1]); tell('drozhit');
  }
  // Свет залил весь экран: пока ничего не видно, ставим обоих в начало
  function finish() { me.card = score; go('card'); clear(); brew.white = 1; tell('itog'); for (const o of men) { const { chih, tooth, news } = o; Object.assign(o, makeHero(o.kind, ...start(o)), { chih, tooth, news, safe: [], held: { by: me } }); news.push('table'); placed.add(o); } }
  function hide() { if (me.mode !== 'card') return; for (const o of men) if (own(o)) o.held = null; score = fresh(); moved.clear(); placed.clear(); go('back'); tell('dalshe'); }
  // Деда переставили. Мы сами: это часть хода. Кто-то листнул уровень: банка целая, экран чистый
  function forget(o) { was.set(o, false); flung.delete(o); if (placed.delete(o)) return; moved.add(o); eyes.delete(o); if (me.mode !== 'calm') reset(); }
  const face = (o, to, h, k = 7) => { const a = atan2(o.fx, o.fz), d = to - a, b = a + (d - round(d / (2 * PI)) * 2 * PI) * ease(h, k); o.fx = sin(b); o.fz = cos(b); };

  function step(L, heroes, h, inputs) {
    level = L; men = heroes; me.time += h; me.jolt *= exp(-h * 4.5); if (brew.hit) brew.hit.t += h; for (const o of men) heard.set(o, o.news.length); const quiet = me.mode === 'calm';
    if (quiet) {
      count(h); me.since += h; for (const o of men) { if (own(o)) { if (o.held.jump && !o.dead) hop(o, h); else o.held = null; } else if (o.ground) flung.delete(o); }
      men.forEach((o, i) => { const s = flung.get(o); if (!s || o.slam || o.held || o.dead || hypot(inputs?.[i]?.x ?? 0, inputs?.[i]?.z ?? 0) > .25) return; o.vx = (x + E.apart[0] * s * E.stand - o.x) * 6; o.vz = (z + E.apart[1] * s * E.stand - o.z) * 6; o.loose = .05; }); // палец не трогает стик: сам падает на свою сторону, и они не слипаются
      if (me.run && me.since > E.keep && (cool += h) > E.cool) { cool = 0; if (!--me.run) last = null; }
    }
    // Крышка на пружине. Чем сильнее бродит, тем выше она вспучена
    if (quiet || me.mode === 'swell') { const k = quiet ? me.run / E.need : 1, puff = quiet ? k : soft((me.time - .18) / .6); vp += ((-E.puff * puff - press) * W * W - 2 * E.damp * W * vp) * h; press = clamp(press + vp * h, -1, 1); brew.boil += (k - brew.boil) * ease(h, k > brew.boil ? 8 : 1.6); }
    const shiver = me.mode === 'swell' ? soft(me.time / .5) * soft((E.hush - me.time) / .07) : 0; brew.press = press + shiver * .12 * sin(me.time * 88);
    if (me.mode === 'swell') {
      me.jolt = max(me.jolt, shiver * .3); for (const o of men) { if (!own(o)) { reset(); return; } }
      for (const [i, o] of men.entries()) { // ещё в воздухе: сперва падает на крышку. Встали, шатаются, а в тишине смотрят друг на друга
        const q = o.held, mate = men[1 - i], u = soft(me.time / .4), dx = q.from[0] + (q.to[0] - q.from[0]) * u, dz = q.from[1] + (q.to[1] - q.from[1]) * u, floor = brew.high(hypot(dx, dz)), y = q.y + q.vy * me.time - 34 * me.time ** 2, down = o.ground || y <= floor, landed = down && !o.ground; Object.assign(o, { x: x + dx, z: z + dz, y: down ? floor : y, ground: down, ix: 0, iz: 0, low: down && me.time > .45 && me.time < E.hush }); if (landed) { o.news.push('land'); vp += W * .4; }
        if (me.time > E.hush - .12) face(o, atan2(mate.x - o.x, mate.z - o.z), h, 14); }
      if (me.time >= E.hush && !burst) { burst = true; tell('tiho'); } if (me.time >= E.swell) { go('fly'); me.jolt = 1.6; tell('hlop'); for (const o of men) o.news.push('buzz:200'); }
    }
    if (me.mode === 'fly') {
      if (!men.every(own)) { reset(); return; } const t = me.time, l = brew.lid ??= { x, y: top, z, rx: 0, ry: 0, rz: 0 }, wild = 1 - soft(t / 1.7); Object.assign(l, { x: x + pass(WAY, 1, t), y: top + pass(WAY, 2, t), z: z + pass(WAY, 3, t), rx: .2 * wild * sin(t * 6.1 + .4) * soft(t / .15) - .16 * soft((t - 1.1) / .5), rz: .17 * wild * sin(t * 7.3) * soft(t / .15), ry: .5 * soft(t / 1.5) }); // к форточке ныряет носом вперёд
      Object.assign(brew, { press: -E.puff * exp(-t * 5), boil: 1 - .6 * soft((t - 1.4) / 1), jet: soft(t / .07) * (1 - soft((t - 1.7) / .8)), top: min(l.y, top + 16), open: t > E.open ? 1 : 0, white: soft((t - E.blind[0] + (me.haste ?? 0)) / (E.blind[1] - E.blind[0])) }); if (brew.open > .5 && !me.flap) { me.flap = true; me.jolt = max(me.jolt, .5); tell('fortochka'); }
      for (const o of men) { const [a, b] = o.held.to, c = cos(l.ry), s = sin(l.ry), dx = a * c - b * s, dz = a * s + b * c; Object.assign(o, { x: l.x + dx, z: l.z + dz, y: l.y + brew.high(E.stand) - top + sin(l.rx) * dz + sin(l.rz) * dx, vx: 0, vy: 0, vz: 0, ground: true, on: null, low: t < 1.05, ix: 0, iz: 0 }); face(o, t < .5 ? atan2(o.fx, o.fz) : atan2(.1 - dx * .3, 1), h, 5); }
      if (brew.white >= 1) { me.flap = false; me.haste = 0; finish(); return; }
    }
    if (me.mode === 'card') { for (const o of men) if (!o.held && !o.dead) o.held = { by: me }; if (me.time > E.card) hide(); }
    if (me.mode === 'back') { brew.white = 1 - soft(me.time / E.back); if (me.time >= E.back) reset(); }
  }
  // Удар видно только после шага дедов: в этот шаг пришла новость thud
  function after(L, heroes) {
    if (me.mode === 'calm') for (const o of heroes.slice().sort((a, b) => turn(b) - turn(a)) /* упали в один кадр: первым считаем того, чья очередь, иначе его подбросит чужой удар */) { const from = heard.get(o) ?? 0; for (let i = from; i < o.news.length; i++) if (o.news[i] === 'thud' && on(o) && me.mode === 'calm') { hit(o); break; } }
    for (const o of heroes) { const q = o.held; if (own(o) && me.mode !== 'card') { if (q.safe) o.safe = q.safe.slice(); else q.safe = (o.safe ?? []).slice(); } } // безопасные места, куда возвращает fate.js, пока несём, не меняются
  }

  /* ---------- камера, телефон, напарник ---------- */
  // Раздувает: камера рядом, сбоку. Рвануло: отлетает к левой стене, и видно всё сразу, банку, струю и дедов на ней, а потом догоняет их и вылетает следом
  // Когда играют вдвоём, у бородатого другой путь: от окна, им в лицо, и мимо камеры в форточку. Выше окна потолка нет, поэтому круто вверх не смотрим
  // Строка: секунда от хлопка, вправо, вверх и вперёд от крышки, и куда смотрит относительно середины между дедами
  const BACK = [[-1.35, -5.8, 2.5, -3.6, 0, .1, 0], [-.4, -4.7, 1.8, -2.9, 0, .25, 0], [0, -4.6, 1.7, -2.85, 0, .25, 0], [.1, -4.7, 1.8, -2.9, 0, .1, 0], [.5, -12.4, 7.4, -3.1, .5, -2.6, .4], [1, -14, 12.6, -3.2, .5, -2.4, 1.6], [1.5, -10, 16.8, -3.2, .3, -.8, 2.4], [2.1, -4.4, 18.2, 2.4, 0, .2, 2], [2.9, -2.4, 17.8, 8.6, 0, .4, 2]];
  const FACE = [[-1.35, 5.4, 2.2, 7.4, 0, .1, 0], [-.4, 4.4, 1.6, 6, 0, .25, 0], [0, 4.3, 1.5, 5.9, 0, .25, 0], [.1, 4.4, 1.6, 6, 0, .1, 0], [.5, 5.9, 8.4, 7.8, 0, -.6, 0], [1, 6.3, 14.8, 8.8, 0, -.4, 0], [1.5, 6.6, 17.8, 9, 0, .1, 0], [2.1, 6, 18.4, 8.4, 0, .3, 1], [2.9, 5, 18.2, 8.4, 0, .4, 2]];
  const eyes = new WeakMap();
  function peek(o, dt) {
    let q = eyes.get(o); if (me.mode !== 'swell' && me.mode !== 'fly') { if (!q) return null; if (me.mode !== 'calm' || (q.k -= dt / .5) <= 0) { eyes.delete(o); return null; } return { k: soft(q.k), cam: q.cam, look: q.look }; }
    if (!q) eyes.set(o, q = { k: 0, W: me.duo && o.kind ? FACE : BACK }); q.k = min(1, q.k + dt / .5); const { W } = q, t = me.mode === 'swell' ? me.time - E.swell : me.time, n = men.length || 1, m = men.reduce((a, o) => [a[0] + o.x / n, a[1] + o.y / n, a[2] + o.z / n], [0, .6, 0]), shake = me.jolt * .12, s = me.time * 60;
    q.cam = [x + pass(W, 1, t) + sin(s) * shake, top + pass(W, 2, t) + sin(s * 1.2) * shake, z + pass(W, 3, t)]; q.look = m.map((v, i) => v + pass(W, 4 + i, t)); return { k: soft(q.k), cam: q.cam, look: q.look };
  }
  const look = o => { if (me.mode === 'card' && level) { const { yaw = 0, tilt = .5 } = placeOf(level, o); return { yaw, pitch: tilt, speed: 30 }; } return me.mode === 'calm' && me.run && above(o) ? { yaw: 1.32, pitch: .15, more: 1.4, speed: 2.8 } : null; }; // экран залит светом: камера незаметно встаёт как в начале уровня. Бьют по крышке: заходит сбоку, со спины она на каждом подлёте въезжала бы в верхнюю полку
  const phone = o => {
    if (me.mode === 'card') return me.time > E.soon ? { tap: 'Дальше', right: ' ' } : { right: ' ' }; if (me.mode === 'swell' || me.mode === 'fly') return { right: ' ' }; if (me.mode !== 'calm' || !me.run || !above(o)) return null;
    return turn(o) ? { right: o.ground ? ['↑ Прыгни', '↓ и бей вниз'] : ['↓ Бей вниз'] } : solo || me.since > E.hint ? { right: ['Теперь очередь', 'напарника'] } : null;
  };
  const tap = o => { if (me.mode === 'calm' || me.mode === 'back') return false; if (me.mode === 'card' && me.time > E.soon) { o.news.push('buzz:25'); hide(); } if (me.mode === 'fly' && me.time > E.hurry && !me.haste) me.haste = max(0, E.blind[0] - me.time); return true; };
  // Крупная подсказка удара: пока по крышке ещё не били, пока первые два раза летишь от чужого удара и когда твоя очередь, а ты стоишь
  const hint = o => !!o && me.mode === 'calm' && !o.held && turn(o) && (!me.run || flung.has(o) && wise[o.kind] < 2 || me.since > E.hint), lesson = { e: 'slam', big: true, air: true, x0: x - r - .5, x1: x + r + .5, z0: z - r - .5, z1: z + r + .5, y0: top - .3, y1: top + 8, wait: 4, when: hint };
  // Напарник-бот первым не бьёт: ждёт тебя и отвечает
  let late = 0; function bot(o, friend, dt) {
    if (own(o)) return still; if (me.mode !== 'calm' || !above(friend)) { late = 0; return null; } if (!above(o)) { if (o.dead || o.held || !o.ground) return null; if ((late += dt) > E.mate) { late = 0; leap(o, friend); return still; } return null; } late = 0;
    const mine = me.run > 0 && last === friend; if (mine && !o.ground && !o.slam && o.vy < 2 && o.y > top + 1) o.asked.push('down'); else if (mine && o.ground && me.since > .75) o.asked.push('up');
    const s = sideOf(o, friend), gx = x + E.apart[0] * s * E.stand - o.x, gz = z + E.apart[1] * s * E.stand - o.z, far = hypot(gx, gz); return far < .25 ? still : { x: gx / max(1, far) * .8, z: gz / max(1, far) * .8, low: false }; // стоит напротив тебя
  }
  function leap(o, friend) {
    const s = sideOf(o, friend), to = { x: x + E.apart[0] * s * E.stand, y: brew.high(E.stand), z: z + E.apart[1] * s * E.stand }, d = hypot(o.x - to.x, o.z - to.z), near = d < E.reach && o.y < top + 8; level.chih?.drop(o); level.tooth?.drop(o); o.asked.length = 0;
    o.held = { by: me, jump: { t: 0, long: near ? .6 + d * .016 : .75, up: near ? 3 + max(0, top - o.y) * .22 : 2.5, to, from: near ? { x: o.x, y: o.y, z: o.z } : { x: x - 4, y: top + 9, z: z - 14 } } }; Object.assign(o, { on: null, grip: null, low: false, slam: false, ground: false }); const f = hypot(to.x - o.x, to.z - o.z) || 1; o.fx = (to.x - o.x) / f; o.fz = (to.z - o.z) / f;
  }
  function hop(o, h) {
    const j = o.held.jump, { from, to } = j; j.t += h; const u = min(1, j.t / j.long), y = o.y; Object.assign(o, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u, y: from.y + (to.y - from.y) * u + 4 * j.up * u * (1 - u), vx: 0, vz: 0, ground: false }); o.vy = (o.y - y) / h; if (u < 1) return; o.held = null; o.y = to.y + .02; o.vy = -3; o.loose = 0;
  }

  const { hear, quiet, bake } = makeZvuk(me, said, { x, y: top, z });
  return Object.assign(me, { step, after, look, peek, phone, tap, bot, hear, quiet, forget, sway, hint, lesson, lessons: [lesson], turn, on, above, run: 0, score: () => score, vid: () => { bake(); return import('./banka-vid.js'); } });
}
