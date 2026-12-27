// Еда из банок с предметами: банка «Редбула» с крылышками и хот-дог с морковкой по-корейски. Хот-дог той же породы, что «Хот-доги» Павла в «Махаче».
// В правилах они по-прежнему pepper и tomato. Летящий хот-дог ставит things.js, банку, крылья и морковку на голове носит карт (kart.js).
import * as THREE from './lib/three.js';
import { PI, clamp, mix, ball, vase, donut, hull, put, join } from './drivers.js';

export const CARROT = ['#ff8a1c', '#f47312', '#ffa437', '#ee6a10'], SAUCE = ['#d8201c', '#ffc21f'];
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const BLUE = '#1c3f9e', SILVER = '#d9e0ea', RED = '#d8142c', SUN = '#ffc81e';

// Сетка n на m: point(u, v) — точка, shade(u, v) — цвет
function sheet(n, m, point, shade) {
  const pos = [], col = [], idx = [];
  for (let j = 0; j <= n; j++) for (let k = 0; k <= m; k++) { pos.push(...point(j / n, k / m)); const c = shade(j / n, k / m); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < n; j++) for (let k = 0; k < m; k++) { const a = j * (m + 1) + k, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- морковка по-корейски ---------- */
const ORANGE = CARROT.map(c => new THREE.Color(c).multiplyScalar(1.25));
// Полоска: тонкая трёхгранная лента по дуге от a к c через изгиб b
function strand(a, b, c, i, w = .02) {
  const curve = new THREE.QuadraticBezierCurve3(...[a, b, c].map(p => new THREE.Vector3(...p))), v = new THREE.Vector3(), tone = ORANGE[i % 4];
  return sheet(6, 3, (u, k) => { curve.getPoint(u, v); const r = w * (1 - .5 * Math.abs(u * 2 - 1) ** 4), f = k * 2 * PI; return [v.x + Math.sin(f) * r * .5, v.y + Math.cos(f) * r, v.z + Math.sin(f) * r]; }, () => tone);
}
// Копна на голове: пряди свисают, как волосы. Ноль у макушки
export function mopShape() {
  const rnd = dice(29), list = [];
  for (let j = 0; j < 84; j++) {
    const a = j * 2.4, x = Math.cos(a), z = Math.sin(a), k = .42 + .06 * rnd(), drop = z < -.3 ? .1 + .2 * rnd() : .3 + .4 * rnd(); // на лице покороче
    list.push(strand([x * .1 + .08 * (rnd() - .5), .06 + .1 * rnd(), z * .1], [x * k * 1.15, .08 - .08 * rnd(), z * k * 1.15], [x * (k + .03) + .08 * (rnd() - .5), -drop, z * (k + .05)], j, .024));
  }
  return join(list);
}

/* ---------- хот-дог ---------- */
// Лежит вдоль x, длина около двух метров. Булка с полосами гриля, сосиска торчит с концов, сверху гора морковки
export function hotdogShape() {
  const rnd = dice(11), gold = new THREE.Color('#d98a36'), pale = new THREE.Color('#f4cf8c'), burnt = new THREE.Color('#4a2410'), meat = new THREE.Color('#c4472c'), dark = new THREE.Color('#84301c'), red = new THREE.Color(SAUCE[0]), list = [];
  const loaf = (half, r, p = 5) => (u, f) => { const x = u * 2 - 1, k = (1 - Math.abs(x) ** p) ** .5; return [x * half, Math.cos(f) * r * k, Math.sin(f) * r * k]; };
  for (const s of [-1, 1]) { // две половины булки, раскрыты кверху
    const body = loaf(.5, .17), co = Math.cos(s * .45), si = Math.sin(s * .45);
    list.push(sheet(34, 14, (u, k) => { const [x, y, z] = body(u, k * 2 * PI), Y = y * 1.12, Z = z * .74; return [x, Y * co - Z * si - .07, Y * si + Z * co + s * .13]; },
      (u, k) => { const out = Math.sin(k * 2 * PI) * s, bar = smooth((Math.sin(u * 38) - .15) * 2) * smooth((out - .05) * 2.4) * smooth(u * 7) * smooth((1 - u) * 7); return new THREE.Color().copy(pale).lerp(gold, smooth(out + .75)).lerp(burnt, .8 * bar); }));
  }
  const body = loaf(.6, .105, 8);
  list.push(sheet(22, 10, (u, k) => { const [x, y, z] = body(u, k * 2 * PI); return [x, y + .05 + .1 * x * x, z]; }, u => new THREE.Color().copy(meat).lerp(dark, .6 * smooth(Math.abs(u * 2 - 1) * 5 - 4))));
  // Соус зигзагом поверх морковки
  const zig = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const x = (i / 12 - .5) * .78; return new THREE.Vector3(x, .335 - .6 * x * x, i % 2 ? .085 : -.085); })), tube = new THREE.TubeGeometry(zig, 60, .02, 5);
  tube.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: tube.attributes.position.count }, () => [red.r, red.g, red.b]).flat(), 3)); list.push(tube);
  for (let j = 0; j < 84; j++) {
    const x = (rnd() * 2 - 1) * .4, over = j % 4 === 0, side = j % 8 ? 1 : -1, h = .14 + .13 * rnd() * (1 - x * x * 3), way = rnd() < .5 ? -1 : 1, len = .1 + .17 * rnd(), z = (rnd() - .5) * .22;
    list.push(strand([x - way * len, h - .05 * rnd(), z], [x, h + .11 * rnd(), z * 1.3 + (over ? side * .12 : 0)], over ? [x + way * len * .6, -.02 - .12 * rnd(), side * (.33 + .03 * rnd())] : [x + way * len, h - .08 * rnd(), (rnd() - .5) * .22], j, .027));
  }
  return join(list).scale(1.75, 1.75, 1.75);
}

/* ---------- редбул ---------- */
// Ноль в середине банки, рисунок с обеих сторон
export function canShape() {
  const R = .2, H = .3, wrap = (a, y, r = R + .004) => [Math.sin(a) * r, y, Math.cos(a) * r], blue = new THREE.Color(BLUE), sun = new THREE.Color(SUN), list = [
    put(vase([[0, -.36], [.13, -.36], [.16, -.345], [R, -H], [R, -.1], [R, .1], [R, H], [.165, .35], [.155, .36]], 28, 30), { paint: SILVER }),
    put(donut(.158, .014, 24, 6), { at: [0, .36, 0], turn: [PI / 2, 0, 0], paint: '#f4f7fb' }), put(ball(20, 4), { at: [0, .352, 0], size: [.155, .006, .155], paint: '#b7c0cd' }), put(donut(.035, .012, 12, 5), { at: [0, .37, .05], turn: [PI / 2, 0, 0], paint: '#8d98a8' }), put(ball(10, 5), { at: [0, .362, -.07], size: [.05, .008, .035], paint: '#1b1626' })];
  for (const turn of [0, PI]) {
    // Шахматка: синие четверти со скошенным краем
    for (const s of [-1, 1]) list.push(sheet(14, 6, (u, v) => { const a = turn + s * u * PI / 2, mid = -s * .0 + (u - .5) * .1; return wrap(a, s > 0 ? mix(mid, -H, v) : mix(mid, H, v)); }, () => blue));
    list.push(sheet(3, 24, (u, v) => { const a = v * 2 * PI, r = u * .105; return wrap(turn + Math.cos(a) * r / R, Math.sin(a) * r + .02, R + .009); }, () => sun));
    // Два быка лбами друг к другу
    for (const s of [-1, 1]) {
      const at = (x, y, r = R + .008) => wrap(turn + s * x / R, y, r), one = (x, y, w, h, tilt = 0) => put(ball(12, 8), { at: at(x, y), size: [w, h, .014], turn: [0, turn + s * x / R, s * tilt, 'YXZ'], paint: RED });
      list.push(one(.125, .03, .066, .042, .15), one(.066, .012, .034, .03, -.5), one(.1, .055, .036, .03), one(.17, -.03, .014, .042, .35), one(.143, -.035, .013, .036, -.2), one(.093, -.032, .013, .04, -.5), one(.044, .046, .024, .008, -.7), one(.188, .062, .028, .007, .9));
    }
  }
  return join(list).scale(.86, 1.08, .86); // тонкая, как у маленькой банки
}
// Крылышки: перья веером от плеча. Половины машут вокруг x = 0, сгиб в шейдере, как у большого крыла
export function featherShape() {
  const list = [], tip = new THREE.Color('#9fd0ff'), white = new THREE.Color('#ffffff');
  const row = (n, from, to, long, wide, z, near) => { for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = mix(from, to, t), l = long * mix(1, .55, t), x = .42 + mix(near, .02, t), y = mix(.3, .02, t); // a: от вертикали вверх к горизонтали и ниже
    list.push(put(ball(10, 10), { at: [x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, z + .012 * i], turn: [0, 0, a - PI / 2], size: [wide, l * .55, .03], paint: (X, Y) => new THREE.Color().copy(white).lerp(tip, .75 * smooth((Math.hypot(X - x, Y - y) / l - .55) * 2.2)) }));
  } };
  row(8, 1.0, -.75, 1.05, .1, .04, .3); row(7, .95, -.6, .68, .095, -.03, .26); row(5, .9, -.4, .4, .09, -.08, .2);
  list.push(put(hull([[.3, -.02, 0], [.5, .16, 0], [.74, .34, 0]], .085, { mirror: false }), { paint: '#ffffff' }));
  const half = join(list), other = half.clone().scale(-1, 1, 1), i = other.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; other.computeVertexNormals(); return join([half, other]);
}
