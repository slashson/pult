// Движение деда. Ни экрана, ни телефона здесь нет, поэтому всё проверяет tools/walk.mjs.
// Единица длины это клетка, дед ростом 1,2. x вправо, z вглубь экрана, y вверх, y героя это его низ.
export const FEEL = {
  run: 7, sneak: 3, speedUp: 75, stop: 95, airTurn: 42, // шаг, тихий шаг, разгон и остановка за десятую секунды, поворот в воздухе
  jump: 16.4, second: 14.5, rise: 45, fall: 60, limit: 27, // прыжок на 3 клетки, второй ещё на 2,3
  late: .14, early: .16,                 // прыжок чуть после края и чуть раньше приземления
  climb: .7,                             // не допрыгнул на столько: подтягивается сам
  step: .36,                             // такую ступеньку дед проходит шагом, вверх и вниз
  slam: 36,                              // удар вниз
};
export const HALF = .42, TALL = .9, LOW = .5; // половина ширины, рост стоя и в приседе
const { min, max, hypot } = Math;

export const makeHero = (kind, x, y, z) => ({ kind, x, y, z, vx: 0, vy: 0, vz: 0, fx: 0, fz: 1, ground: true, coyote: 0, jumpT: 0, air: false, low: false, slam: false, hit: 0, push: 0, load: 0, bump: 0, on: null, grip: null, ix: 0, iz: 0, asked: [], news: [] });
const tall = o => o.low ? LOW : TALL;
const inside = (s, x, y, z, h) => x + HALF > s.x0 && x - HALF < s.x1 && z + HALF > s.z0 && z - HALF < s.z1 && y + h > s.y0 && y < s.y1;
const wall = (level, x, y, z, h) => level.solids.find(s => inside(s, x, y, z, h)) ?? null;
const solidUnder = (level, o) => level.solids.reduce((best, s) => s.y1 <= o.y + .05 && s.y1 > best && o.x + HALF > s.x0 && o.x - HALF < s.x1 && o.z + HALF > s.z0 && o.z - HALF < s.z1 ? s.y1 : best, -Infinity);

export const floorUnder = (level, o) => max(solidUnder(level, o), level.things?.floor(o) ?? -Infinity);

// Низ потолка над дедом. near: с запасом по сторонам, чтобы голова пригибалась заранее
export const roofOver = (level, o, near = .5) => level.solids.reduce((best, s) => s.y0 >= o.y + LOW - .05 && s.y0 < best && o.x + HALF + near > s.x0 && o.x - HALF - near < s.x1 && o.z + HALF + near > s.z0 && o.z - HALF - near < s.z1 ? s.y0 : best, Infinity);

// Сколько от середины деда до стены прямо по взгляду. Дальше клетки не смотрим
export function wallAhead(level, o) {
  let best = Infinity; for (const s of level.solids) { if (s.y1 < o.y + .35 || s.y0 > o.y + tall(o) - .05) continue; let from = 0, to = 1 + HALF;
    for (const [k, d] of [['x', o.fx], ['z', o.fz]]) { if (Math.abs(d) < 1e-6) { if (o[k] <= s[`${k}0`] || o[k] >= s[`${k}1`]) to = -1; continue; } const a = (s[`${k}0`] - o[k]) / d, b = (s[`${k}1`] - o[k]) / d; from = max(from, min(a, b)); to = min(to, max(a, b)); }
    if (from <= to && from < best) best = from; } return min(best, level.things?.ahead(o) ?? Infinity);
}

// input: { x, z } от -1 до 1 и low: палец держит присед. Жесты в hero.asked: 'up' или 'down'
export function stepHero(level, o, input, dt) { const n = max(1, Math.ceil(dt * 100)); for (let i = 0; i < n; i++) { want(level, o, input, dt / n); move(level, o, dt / n); } }
// Все деды вместе с предметами: сначала каждый решает, куда шагнуть, потом движок считает толчки, потом шагаем
export function stepAll(level, heroes, inputs, dt) {
  const n = max(1, Math.ceil(dt * 100)), h = dt / n; for (let i = 0; i < n; i++) { heroes.forEach((o, k) => want(level, o, inputs[k], h)); level.things?.step(heroes, h); for (const o of heroes) { move(level, o, h); keepIn(level, o); } }
}
function want(level, o, input, dt) {
  const F = FEEL, push = hypot(input.x, input.z), k = push > 1 ? 1 / push : 1, on = o.on; // on: предмет под ногами, он может ехать
  o.push = min(1, push); o.ix = input.x * k; o.iz = input.z * k; for (const e of o.asked.splice(0)) {
    if (e === 'up') o.jumpT = F.early;
    else if (e === 'down') { if (!o.ground) { o.slam = true; o.vx = o.vz = 0; o.vy = -F.slam; o.news.push('slam'); } }
  }
  const low = !!input.low && o.ground; // над головой низко: сам не встанет, пока не выйдет
  if (low !== o.low && (low || !wall(level, o.x, o.y + .01, o.z, TALL))) { o.low = low; o.news.push(low ? 'low' : 'stand'); }
  if (!o.slam && !o.grip) { // держит предмет руками: скорость и взгляд считает shove.js. Просто задел: load из things.js
    const top = (o.low ? F.sneak : F.run) * (1 - (o.load ?? 0)), ax = input.x * k * top + (on?.vx ?? 0) - o.vx, az = input.z * k * top + (on?.vz ?? 0) - o.vz, far = hypot(ax, az), change = (!o.ground ? F.airTurn : push < .1 ? F.stop : F.speedUp) * dt, q = far > change ? change / far : 1; o.vx += ax * q; o.vz += az * q;
    if (push > .15) { o.fx = input.x / push; o.fz = input.z / push; }
  }
  o.coyote = o.ground ? F.late : max(0, o.coyote - dt); if (o.ground) o.air = false;
  if (o.jumpT > 0) {
    const first = o.coyote > 0; if (!(o.low && wall(level, o.x, o.y + .01, o.z, TALL)) && (first || !o.air)) { const up = (first ? F.jump : F.second) + max(0, on?.vy ?? 0); level.things?.kick(o, up); Object.assign(o, { vy: up, jumpT: 0, coyote: 0, ground: false, slam: false, low: false, air: !first, on: null }); o.news.push(first ? 'jump' : 'second'); }
    o.jumpT = max(0, o.jumpT - dt);
  }
}
function move(level, o, dt) {
  const F = FEEL, things = level.things; side(level, o, 'x', 'vx', o.dx ?? o.vx * dt); side(level, o, 'z', 'vz', o.dz ?? o.vz * dt); o.dx = o.dz = null; // dx, dz: сколько пустили предметы
  const vy = max(o.slam ? -F.slam : -F.limit, o.vy - (o.vy > 0 ? F.rise : F.fall) * dt), way = (o.vy + vy) / 2 * dt; o.vy = vy;
  const y = o.y + way, was = o.ground, on = o.on, s = level.solids.filter(q => inside(q, o.x, y, o.z, tall(o))).sort((a, b) => way > 0 ? a.y0 - b.y0 : b.y1 - a.y1)[0]; o.ground = false; o.on = null;
  if (way > 0) { if (s) { o.y = s.y0 - tall(o) - 1e-6; o.vy = 0; } else o.y = y; return; }
  const t = things?.support(o, o.y + F.step, was ? o.y - F.step : y) ?? null;
  if (was && on && on.vy > 1.5 && (t?.vy ?? 0) < on.vy - F.rise * dt * 1.3) { o.vy = on.vy; o.y += on.vy * dt; o.air = false; o.coyote = 0; o.news.push('jump'); return; } // доска под ногами встала, а деда несёт дальше вверх
  let floor = s ? s.y1 : -Infinity; if (!s && was) { const under = solidUnder(level, o); if (o.y - under <= F.step) floor = under; } // по лестнице вниз не падает, а сходит
  if (t && t.y > floor && !wall(level, o.x, t.y + .001, o.z, tall(o))) { floor = t.y; o.on = t; }
  if (floor === -Infinity) { o.y = y; return; }
  if (!was) { o.hit = -o.vy + (o.on?.vy ?? 0); o.bump = o.on ? min(26, max(0, o.hit)) : 0; if (o.slam) things?.wave(o); const spring = o.on?.thing.spring; if (spring && !o.slam) { Object.assign(o, { y: floor + .01, vy: max(spring, min(19, o.hit * .85)), air: false, on: null }); o.news.push('bounce', 'jump'); return; } o.news.push(o.slam ? 'thud' : 'land'); o.slam = false; }
  o.y = floor; o.vy = 0; o.ground = true;
}
// Каждую ось двигаем отдельно: вдоль стены дед скользит
function side(level, o, axis, speed, way) {
  if (!way) return; const to = o[axis] + way, at = y => axis === 'x' ? [to, y, o.z] : [o.x, y, to], s = wall(level, ...at(o.y), tall(o)); if (!s) { o[axis] = to; return; }
  const lift = s.y1 - o.y; if (o.ground && lift <= FEEL.step && !wall(level, ...at(s.y1 + .001), tall(o))) { o.y = s.y1; o[axis] = to; return; }
  if (!o.ground && !o.slam && lift > 0 && lift <= FEEL.climb && !wall(level, ...at(s.y1 + .01), TALL)) o.vy = max(o.vy, Math.sqrt(2 * FEEL.rise * (lift + .12)));
  else o[speed] = 0; o[axis] = way > 0 ? s[`${axis}0`] - HALF - 1e-6 : s[`${axis}1`] + HALF + 1e-6;
}
export function keepIn({ room }, o) { o.x = max(room.x0 + HALF, min(room.x1 - HALF, o.x)); o.z = max(room.z0 + HALF, min(room.z1 - HALF, o.z)); }
