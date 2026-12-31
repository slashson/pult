// Движение деда. Ни экрана, ни телефона здесь нет, поэтому всё проверяет tools/walk.mjs.
// Единица длины это клетка, дед ростом 1,2. x вправо, z вглубь экрана, y вверх, y героя это его низ.
import { fate } from './fate.js';
import { placeOf } from './places.js';
import { aside, over } from './povorot.js';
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

export const makeHero = (kind, x, y, z) => ({ kind, x, y, z, vx: 0, vy: 0, vz: 0, fx: 0, fz: 1, ground: true, coyote: 0, jumpT: 0, air: false, low: false, slam: false, hit: 0, push: 0, load: 0, bump: 0, on: null, grip: null, seat: null, held: null, down: 0, hands: true, pace: 1, loose: 0, hang: false, chih: null, tooth: null, dead: null, calm: 0, ix: 0, iz: 0, asked: [], news: [] });
const tall = o => o.low ? LOW : TALL;
const inside = (s, x, y, z, h) => over(s, x, z, HALF) && y + h > s.y0 && y < s.y1;
// Все ящики мест обходим простым циклом, без find, filter и reduce: это десятки обходов за кадр, и каждый просил бы память под числа, а её потом убирают посреди игры
// Соседи: всё, что ближе r клеток по сторонам, на любой высоте и в том же порядке. Перебирать потом десятки ящиков, а не две с половиной тысячи. to: куда сложить, чтобы не просить новый список. Живёт один шаг: дальше ящики могли сдвинуться
export function nearby(level, o, r, to = { solids: [] }) { const L = level.solids, out = to.solids, x0 = o.x - r, x1 = o.x + r, z0 = o.z - r, z1 = o.z + r; out.length = 0; for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.x0 < x1 && s.x1 > x0 && s.z0 < z1 && s.z1 > z0) out.push(s); } to.things = level.things; return to; }
const STEP = { solids: [] };
function wall(level, x, y, z, h) { const L = level.solids; for (let i = 0; i < L.length; i++) if (inside(L[i], x, y, z, h)) return L[i]; return null; }
function walls(level, x, y, z, h) { const L = level.solids, out = []; for (let i = 0; i < L.length; i++) if (inside(L[i], x, y, z, h)) out.push(L[i]); return out; }
function plain(level, x, y, z, h) { const L = level.solids; for (let i = 0; i < L.length; i++) if (!L[i].turn && inside(L[i], x, y, z, h)) return L[i]; return null; } // только ровные
function solidUnder(level, o) { const L = level.solids, top = o.y + .05, { x, z } = o; let best = -Infinity; for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.y1 <= top && s.y1 > best && over(s, x, z, HALF)) best = s.y1; } return best; }

export const floorUnder = (level, o) => max(solidUnder(level, o), level.things?.floor(o) ?? -Infinity);

// Низ потолка над дедом. near: с запасом по сторонам, чтобы голова пригибалась заранее
export function roofOver(level, o, near = .5) { const L = level.solids, from = o.y + LOW - .05, { x, z } = o, r = HALF + near; let best = Infinity; for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.y0 >= from && s.y0 < best && over(s, x, z, r)) best = s.y0; } return best; }

// Сколько от середины деда до стены прямо по взгляду. Дальше клетки не смотрим
export function wallAhead(level, o) {
  const L = level.solids, foot = o.y + .35, head = o.y + tall(o) - .05; let best = Infinity;
  for (let i = 0; i < L.length; i++) {
    const s = L[i], t = s.turn; if (s.y1 < foot || s.y0 > head || !over(s, o.x, o.z, t ? 1 + HALF : 1.01 + HALF)) continue; let { x, z, fx: dx, fz: dz } = o, b = s, from = 0, to = 1 + HALF;
    if (t) { const u = x - t.x, w = z - t.z, d = dx; x = t.x + u * t.c - w * t.n; z = t.z + u * t.n + w * t.c; dx = d * t.c - dz * t.n; dz = d * t.n + dz * t.c; b = s.flat; }
    if (Math.abs(dx) < 1e-6) { if (x <= b.x0 || x >= b.x1) continue; } else { const p = (b.x0 - x) / dx, q = (b.x1 - x) / dx; from = max(from, min(p, q)); to = min(to, max(p, q)); }
    if (Math.abs(dz) < 1e-6) { if (z <= b.z0 || z >= b.z1) continue; } else { const p = (b.z0 - z) / dz, q = (b.z1 - z) / dz; from = max(from, min(p, q)); to = min(to, max(p, q)); }
    if (from <= to && from < best) best = from;
  } return min(best, level.things?.ahead(o) ?? Infinity);
}

// input: { x, z } от -1 до 1 и low: палец держит присед. Жесты в hero.asked: 'up' или 'down'. Способности: use, aim, down, yaw, их читают chih.js и zub.js.
// face: угол, куда он смотрит, пока целится чихом: ноги идут куда угодно, хоть боком.
// Они же вешают на деда: pace во сколько раз медленнее идёт, hands свободны ли руки, loose сколько секунд воздух его не тормозит, hang висит
export function stepHero(level, o, input, dt) { const n = max(1, Math.ceil(dt * 100)); for (let i = 0; i < n; i++) { want(level, o, input, dt / n); move(level, o, dt / n); } }
// Все деды вместе с предметами: сначала каждый решает, куда шагнуть, потом движок считает толчки, потом шагаем
export function stepAll(level, heroes, inputs, dt) {
  const n = max(1, Math.ceil(dt * 100)), h = dt / n; for (let i = 0; i < n; i++) { for (const p of level.places ?? []) p.robot?.step(level, heroes, h); level.mechs?.step(heroes, h, inputs); heroes.forEach((o, k) => { if (!o.dead && !o.seat && !o.held) want(level, o, inputs[k], h); }); level.points?.step(heroes, inputs, h, 1 / n); level.things?.step(heroes, h); for (const o of heroes) { if (o.seat) continue; if (!o.dead && !o.held) { move(level, o, h); keepIn(level, o); } fate(level, o, h); } level.mechs?.after(heroes, h); } // seat: взялся за вещь, и двигает его она (tochki.js). held: его засасывает пылесос (pylesos.js) или несёт своя механика карты (mehaniki.js)
}
function want(level, o, input, dt) {
  if (level.tooth?.want(o, input, dt)) return; // висит на нитке или летит к крюку: скорость считает zub.js
  o.loose = o.ground ? 0 : max(0, o.loose - dt); const F = FEEL, push = hypot(input.x, input.z), k = push > 1 ? 1 / push : 1, on = o.on ?? (o.carry = o.ground ? null : o.carry ?? null); // on: предмет под ногами, он может ехать. carry: спрыгнул с едущего пылесоса и летит вместе с ним (pylesos-ezda.js)
  o.push = min(1, push); o.ix = input.x * k; o.iz = input.z * k; for (const e of o.asked.splice(0)) {
    if (e === 'up') { if (!(o.calm > 0)) o.jumpT = F.early; }
    else if (e === 'down') { if (!o.ground) { o.slam = true; o.vx = o.vz = 0; o.vy = -F.slam; o.news.push('slam'); } }
  }
  const low = !!input.low && o.ground; // над головой низко: сам не встанет, пока не выйдет
  const lid = o.low && (wall(level, o.x, o.y + .01, o.z, TALL) || !!level.things?.over?.(o)); if (low !== o.low && !lid) { o.low = low; o.news.push(low ? 'low' : 'stand'); }
  if (!o.slam && !o.grip) { // держит предмет руками: скорость и взгляд считает shove.js. Просто задел: load из things.js
    const top = (o.low ? F.sneak : F.run) * (1 - (o.load ?? 0)) * (o.pace ?? 1), ax = input.x * k * top + (on?.vx ?? 0) - o.vx, az = input.z * k * top + (on?.vz ?? 0) - o.vz, far = hypot(ax, az), change = (!o.ground ? F.airTurn * (o.loose > 0 ? .15 : 1) : push < .1 ? F.stop : F.speedUp) * dt, q = far > change ? change / far : 1; o.vx += ax * q; o.vz += az * q;
    if (Number.isFinite(input.face)) { o.fx = Math.sin(input.face); o.fz = Math.cos(input.face); } else if (push > .15) { o.fx = input.x / push; o.fz = input.z / push; }
  }
  o.coyote = o.ground ? F.late : max(0, o.coyote - dt); if (o.ground) o.air = false;
  if (o.jumpT > 0) {
    const first = o.coyote > 0; if (!lid && (first || !o.air)) { const up = (first ? F.jump : F.second) + max(0, min(30, (on?.vy ?? 0) * (on?.thing?.ride ? .3 : 1))); /* пылесос лезет на вещь рывком: толкает, но не катапульта */ level.things?.kick(o, up); Object.assign(o, { vy: up, jumpT: 0, coyote: 0, ground: false, slam: false, low: false, air: !first, on: null }); o.news.push(first ? 'jump' : 'second'); }
    o.jumpT = max(0, o.jumpT - dt);
  }
}
function move(level, o, dt) {
  if (level.tooth?.move(o, dt)) return;
  const F = FEEL, things = level.things, dx = o.dx ?? o.vx * dt, dz = o.dz ?? o.vz * dt, near = nearby(level, o, 5 + Math.abs(dx) + Math.abs(dz), STEP); out(near, o); const { x, z } = o; side(near, o, 'x', 'vx', dx); side(near, o, 'z', 'vz', o.dz ?? o.vz * dt); slant(near, o, x, z); o.dx = o.dz = null; // dx, dz: сколько пустили предметы. near: пока он шагает, ящики стоят, а сам он дальше пяти клеток не уйдёт
  const vy = max(o.slam ? -F.slam : -F.limit, o.vy - (o.vy > 0 ? F.rise : F.fall) * dt), way = (o.vy + vy) / 2 * dt; o.vy = vy;
  const y = o.y + way, was = o.ground, on = o.on, s = walls(near, o.x, y, o.z, tall(o)).filter(q => way > 0 ? q.y0 > o.y + tall(o) - .05 : q.y1 < o.y + .05).sort((a, b) => way > 0 ? a.y0 - b.y0 : b.y1 - a.y1)[0]; o.ground = false; o.on = null; // потолок это то, что было над головой, пол то, что было под ногами
  if (way > 0) { const top = min(s ? s.y0 : Infinity, things?.roof?.(o, y + tall(o), tall(o)) ?? Infinity); if (top < Infinity) { o.y = top - tall(o) - 1e-6; o.vy = 0; } else o.y = y; return; }
  const t = things?.support(o, o.y + F.step, was ? o.y - F.step : y) ?? null;
  if (was && on && !on.thing.kin && on.vy > 1.5 && (t?.vy ?? 0) < on.vy - F.rise * dt * 1.3) { o.vy = on.vy; o.y += on.vy * dt; o.air = false; o.coyote = 0; o.news.push('jump'); return; } // доска под ногами встала, а деда несёт дальше вверх
  let floor = s ? s.y1 : -Infinity; if (!s && was) { const under = solidUnder(near, o); if (o.y - under <= F.step) floor = under; } // по лестнице вниз не падает, а сходит
  if (t && t.y > floor && !wall(near, o.x, t.y + .001, o.z, tall(o))) { floor = t.y; o.on = t; }
  if (floor === -Infinity) { o.y = y; return; }
  if (!was) { o.hit = -o.vy + (o.on?.vy ?? 0); o.bump = o.on ? min(26, max(0, o.hit)) : 0; if (o.slam) things?.wave(o, floor); const spring = o.on?.thing.spring; if (spring && !o.slam) { Object.assign(o, { y: floor + .01, vy: max(spring, min(19, o.hit * .85)), air: false, on: null }); o.news.push('bounce', 'jump'); return; } o.news.push(o.slam ? 'thud' : 'land'); o.slam = false; }
  o.y = floor; o.vy = 0; o.ground = true;
}
// Каждую ось двигаем отдельно: вдоль стены дед скользит. Упёрся сразу в несколько вещей: держит ближняя, а перешагнуть или подтянуться надо на самую высокую
function side(level, o, axis, speed, way) {
  if (!way) return; const to = o[axis] + way, at = (y, q = to) => axis === 'x' ? [q, y, o.z] : [o.x, y, q], hit = walls(level, ...at(o.y), tall(o)).filter(s => !s.turn); if (!hit.length) { o[axis] = to; return; }
  const top = max(...hit.map(s => s.y1)), lift = top - o.y; if (o.ground && lift <= FEEL.step && !wall(level, ...at(top + .001), tall(o))) { o.y = top; o[axis] = to; return; }
  if (!o.ground && !o.slam && lift > 0 && lift <= FEEL.climb && !wall(level, ...at(top + .01), TALL)) o.vy = max(o.vy, Math.sqrt(2 * FEEL.rise * (lift + .12)));
  else o[speed] = 0; const stop = hit.map(s => way > 0 ? s[`${axis}0`] - HALF - 1e-6 : s[`${axis}1`] + HALF + 1e-6), q = way > 0 ? max(o[axis], min(...stop)) : min(o[axis], max(...stop)); if (!o.ground || !plain(level, ...at(o.y, q), tall(o))) o[axis] = q;
}
// Косо стоящие ящики (povorot.js): выталкивает поперёк стены и гасит только ту часть скорости, что идёт в неё, поэтому дед скользит вдоль. Порожек и подтягивание те же, что у ровных. x, z: где стоял до шага
function slant(near, o, x, z) {
  const list = near.solids.filter(s => s.turn), h = tall(o), hit = list.filter(s => inside(s, o.x, o.y, o.z, h)); if (!hit.length) return;
  const top = max(...hit.map(s => s.y1)), lift = top - o.y; if (o.ground && lift <= FEEL.step && !wall(near, o.x, top + .001, o.z, h)) { o.y = top; return; }
  const climbs = !o.ground && !o.slam && lift > 0 && lift <= FEEL.climb && !wall(near, o.x, top + .01, o.z, TALL); if (climbs) o.vy = max(o.vy, Math.sqrt(2 * FEEL.rise * (lift + .12)));
  for (let n = 0; n < 5; n++) {
    const far = list.filter(s => inside(s, o.x, o.y, o.z, h)).map(s => aside(s, o.x, o.z, HALF)).reduce((a, b) => !a || b.by > a.by ? b : a, null); if (!far) { if (!plain(near, o.x, o.y, o.z, h)) return; break; }
    if (far.by > .5) return; // оказался глубоко внутри: далеко не переставляет, выйдет сам
    o.x += far.x * (far.by + 1e-6); o.z += far.z * (far.by + 1e-6); const v = o.vx * far.x + o.vz * far.z; if (v < 0 && !climbs) { o.vx -= far.x * v; o.vz -= far.z * v; }
  }
  o.x = x; o.z = z; if (!climbs) o.vx = o.vz = 0; // угол, где косая стена сходится с соседней: стоит, где стоял
}
// Две стенки стоят почти вровень, и он оказался внутри одной на сотую клетки: выходит в ближнюю сторону. Далеко не переставляет никогда
function out(level, o) {
  const h = tall(o); for (let n = 0, s; n < 3 && (s = plain(level, o.x, o.y, o.z, h)); n++) {
    const ways = [['x', s.x0 - HALF - 1e-6], ['x', s.x1 + HALF + 1e-6], ['z', s.z0 - HALF - 1e-6], ['z', s.z1 + HALF + 1e-6], ['y', s.y1 + 1e-6], ['y', s.y0 - h - 1e-6]].map(([k, v]) => [k, v, Math.abs(v - o[k])]).filter(w => w[2] < .5).sort((a, b) => a[2] - b[2]);
    const [k, v] = ways.find(([k, v]) => !wall(level, k === 'x' ? v : o.x, k === 'y' ? v : o.y, k === 'z' ? v : o.z, h)) ?? ways[0] ?? []; if (!k) return; o[k] = v;
  }
}
export function keepIn(level, o) { const { room } = placeOf(level, o); o.x = max(room.x0 + HALF, min(room.x1 - HALF, o.x)); o.z = max(room.z0 + HALF, min(room.z1 - HALF, o.z)); }
