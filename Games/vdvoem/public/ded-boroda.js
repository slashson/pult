// Бородатый дед целиком: голова, борода, рубашка, брюки, ботинки. Зовёт его dedy.js, там же скелет и глина. Кисти: dedy-kisti.js, поры и ткань: dedy-skin.js, мягкие тени: dedy-ten.js.
// Голова вылеплена объёмами: шар к шару с мягким стыком (form), по ней складки, по складкам волосы.
// Свои координаты те же: пол 0, макушка около 12, лицом к +z. У головы свой ноль, HY.
import * as T from './lib/three.js';
import { KIND } from './dedy-skin.js';
import { makeHand } from './dedy-kisti.js';
import { sculpt } from './dedy-lepka.js';
import { soak } from './dedy-ten.js';

const { abs, sin, cos, min, max, sqrt, exp, hypot, sign, round, floor, atan2, acos, PI } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bell = x => exp(-x * x), hill = (x, y, cx, cy, sx, sy) => exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2), dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, both = fn => { fn(1); fn(-1); };
const known = new Map(), ink = c => { if (typeof c !== 'string') return c; if (!known.has(c)) known.set(c, new T.Color(c)); return known.get(c); }, blend = (a, b, t) => ink(a).clone().lerp(ink(b), clamp(t));
// Плавная линия через точки [x, y]: монотонный кубик, без волн
const line = pts => { const n = pts.length, d = pts.map((p, i) => i ? (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]) : 0), m = pts.map((p, i) => i === 0 ? d[1] : i === n - 1 ? d[n - 1] : d[i] * d[i + 1] <= 0 ? 0 : 2 * d[i] * d[i + 1] / (d[i] + d[i + 1]));
  return x => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 1; while (x > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]], h = b[0] - a[0], t = (x - a[0]) / h, s = 1 - t; return a[1] * (1 + 2 * t) * s * s + m[i - 1] * h * t * s * s + b[1] * t * t * (3 - 2 * t) - m[i] * h * t * t * s; }; };
// Ровный шум без клеток: от -1 до 1
const hash = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1; };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), at = (a, b, c) => hash(i + a, j + b, k + c); return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w); };

/* ---------- объёмы: расстояние до формы, меньше нуля внутри ---------- */
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c), g = hypot(a / rx, b / ry, c / rz); return g < 1e-6 ? -min(rx, ry, rz) : k * (k - 1) / g; };
const rod = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(ra, rb, t); };
const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, carve = (a, b, k) => -join(-a, b, k), smax = (a, b, k) => -join(-a, -b, k);

// Сетка из точек fn(u, v): u по кругу, v вдоль. Нормали сходятся на шве и в полюсах
function net(nu, nv, fn) {
  const p = new Float32Array((nu + 1) * (nv + 1) * 3), ix = []; let o = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv, i, j); p[o++] = q.x; p[o++] = q.y; p[o++] = q.z; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); return sleek(g);
}
const flip = g => { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i + 1], q[i + 2]] = [q[i + 2], q[i + 1]]; return sleek(g); }; // вывернуть лицом наружу
function sleek(g) { // нормали: точки с одного места делят одну
  g.computeVertexNormals(); const p = g.attributes.position.array, n = g.attributes.normal.array, seen = new Map(), N = p.length / 3, home = new Int32Array(N);
  for (let i = 0; i < N; i++) { const key = `${round(p[i * 3] * 5e3)},${round(p[i * 3 + 1] * 5e3)},${round(p[i * 3 + 2] * 5e3)}`, k = seen.get(key); if (k === undefined) { seen.set(key, i); home[i] = i; } else { home[i] = k; for (let a = 0; a < 3; a++) n[k * 3 + a] += n[i * 3 + a]; } }
  for (let i = 0; i < N; i++) { const k = home[i] * 3, l = hypot(n[k], n[k + 1], n[k + 2]) || 1; if (home[i] === i) { n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } else { n[i * 3] = n[k]; n[i * 3 + 1] = n[k + 1]; n[i * 3 + 2] = n[k + 2]; } } return g;
}
// Колбаска по точкам: size(t) = [ширина, толщина], up(точка, t): куда смотрит толщина. Концы закрыты
function hose(points, size, { seg = 10, sides = 8, up = null, flat = 0 } = {}) {
  const curve = new T.CatmullRomCurve3(points), rows = []; let n = null;
  for (let j = 0; j <= seg; j++) { const t = j / seg, o = curve.getPoint(t), d = curve.getTangent(t); n = up ? up(o, t).clone() : n ?? (abs(d.y) > .9 ? V(0, 0, 1) : V(0, 1, 0)); n.addScaledVector(d, -n.dot(d)).normalize(); rows.push([o, n.clone(), d.clone().cross(n).normalize(), size(t)]); }
  return net(sides, seg + 2, (u, v, i, j) => { const [o, h, w, [a, b]] = rows[clamp(j - 1, 0, seg)]; if (j === 0 || j === seg + 2) return o.clone(); const k = u * PI * 2, c = cos(k), s = sin(k); return o.clone().addScaledVector(w, sign(c) * abs(c) ** (1 - flat) * a).addScaledVector(h, sign(s) * abs(s) ** (1 - flat) * b); });
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)), orb = (rx, ry, rz, n = 14) => new T.SphereGeometry(1, n, max(4, round(n * .7))).scale(rx, ry, rz);

/* ---------- голова ---------- */
export const HY = 8.8, EYE = { x: .9, y: .2, z: 1.829, r: .46 }; // глаз стоит там же, где кости eye и lid
const TONE = { skin: '#eeb394', deep: '#9a4d37', blush: '#d5604a', iris: '#75614a' };
const HEART = [0, .4, .1]; // отсюда расходятся лучи, по которым ищем поверхность головы
const HAIR = ['#a39c94', '#cdc7bf', '#ebe7e0', '#fdfbf7'], BROW = ['#91887d', '#c4bbaf', '#efeae2'];

const nose = (x, y, z) => join(join(rod(x, y, z, 0, .8, 2.26, 0, -.3, 2.84, .16, .28), ell(x, y, z, 0, -.56, 2.98, .41, .37, .41), .2), ell(abs(x), y, z, .41, -.7, 2.64, .25, .22, .33), .12);
// Голая голова: череп, лицо, надбровье, глазницы, щёки, нос с ноздрями, складки на затылке
const skullForm = (x, y, z) => { const X = abs(x);
  let d = join(ell(x, y, z, 0, .8, -.2, 2.4, 2.18, 2.58), ell(x, y, z, 0, -.85, .12, 2.34, 2.02, 2.12), 1.2);
  if (z > -.6) {
    d = join(d, ell(X, y, z, 1.5, -1.45, .7, .92, .9, 1.15), .6); d = join(d, ell(X, y, z, 1.3, -.98, 1.5, .74, .6, .72), .5);
    d = join(d, rod(X, y, z, .2, .84, 2.3, 1.4, 1.0, 1.84, .24, .2), .35); d = join(d, ell(x, y, z, 0, -1.3, 1.92, 1.0, .62, .62), .4); d = join(d, ell(x, y, z, 0, -2.3, 1.5, .85, .6, .72), .5);
    d = carve(d, ell(X, y, z, .92, .14, 2.52, .68, .45, .64), .3); d = carve(d, ell(X, y, z, 2.62, 1.0, 1.0, .42, .7, .8), .5);
    d = join(d, ell(X, y, z, 1.34, -.46, 1.66, .56, .34, .5), .35);
    d = join(d, rod(X, y, z, .5, -.2, 2.14, .98, -.36, 2.12, .1, .12), .14); d = join(d, rod(X, y, z, .98, -.36, 2.12, 1.44, -.16, 1.74, .12, .08), .14); // мешки под глазами
    d = join(d, rod(X, y, z, .52, .62, 2.12, 1.1, .7, 2.02, .1, .13), .12); d = join(d, rod(X, y, z, 1.1, .7, 2.02, 1.52, .3, 1.66, .13, .08), .12); // веко нависает
  } else if (y < -.9) for (const [h, b, f, r] of [[-1.62, -1.72, -1.22, .38], [-2.2, -1.42, -.95, .37]]) d = join(d, rod(X, y, z, 0, h, b, 1.05, h + .06, f, r, r * .7), .07);
  return d; };
const form = (x, y, z) => { const d = skullForm(x, y, z); return z > 1.4 && abs(x) < 1.2 && y < 1.3 && y > -1.5 ? carve(join(d, nose(x, y, z), .2), ell(abs(x), y, z, .2, -.95, 2.84, .12, .15, .17), .07) : d; };
const beardy = (x, y, z) => join(form(x, y, z), ell(x, y, z, 0, -2.04, 1.28, 1.64, 1.08, 1.25), .5);
const reach = (fn, dx, dy, dz, ox = HEART[0], oy = HEART[1], oz = HEART[2], from = 4.6) => { let r = from; for (let i = 0; i < 60; i++) { const d = fn(ox + dx * r, oy + dy * r, oz + dz * r); r -= d * .9; if (abs(d) < 4e-4) break; } return r; };
// Точка головы по направлению. Нос с боков и снизу из сердца головы не виден, поэтому возле него лучи расходятся веером из-под кожи
const spot = (dx, dy, dz) => { const r = reach(skullForm, dx, dy, dz), x = HEART[0] + dx * r, y = HEART[1] + dy * r, z = HEART[2] + dz * r, h = y + .35, w = z > 1.2 ? soft(1, .4, hypot(x / .85, h / (h < 0 ? .7 : 1.1))) : 0; if (w <= 0) return z > 1.4 && y < 1.3 && abs(x) < 1.2 ? (k => [HEART[0] + dx * k, HEART[1] + dy * k, HEART[2] + dz * k])(reach(form, dx, dy, dz)) : [x, y, z];
  const oy = mix(HEART[1], mix(-.42, y, .45), w), oz = mix(HEART[2], 2.0, w), ex = x, ey = y - oy, ez = z - oz, l = hypot(ex, ey, ez), k = reach(form, ex / l, ey / l, ez / l, 0, oy, oz, mix(4.6, 2.2, w)); return [ex / l * k, oy + ey / l * k, oz + ez / l * k]; };
// Точка лица по x и y, если смотреть спереди
const face = (x, y, out = 0) => { let z = 4; for (let i = 0; i < 40; i++) { const d = form(x, y, z); z -= d * .85; if (abs(d) < 1e-3) break; } const p = V(x, y, z); return out ? p.addScaledVector(slope(p), out) : p; };
const slope = p => { const e = .02, { x, y, z } = p; return V(form(x + e, y, z) - form(x - e, y, z), form(x, y + e, z) - form(x, y - e, z), form(x, y, z + e) - form(x, y, z - e)).normalize(); };

// Складки: [точки, глубина, ширина, с двух сторон]
const fan = (x, y, n) => Array.from({ length: n }, (_, i) => [[[x, y + (i - (n - 1) / 2) * .13], [x + .2, y + (i - (n - 1) / 2) * .24], [x + .36, y + (i - (n - 1) / 2) * .4 - .02]], .045, .045, true]);
const FOLDS = [
  ...[1.42, 1.72, 2.0].map((y, i) => [[-1, -.72, -.45, -.18, 0, .18, .45, .72, 1].map(t => [t * (1.5 - i * .14), y + .07 * cos(t * 6.3) + .03 * sin(t * 8 + i * 3)]), .085 - i * .012, .075]), [[[-.7, 2.26], [-.3, 2.22], [.1, 2.25], [.5, 2.2]], .04, .06],
  [[[.16, 1.32], [.19, 1.04], [.13, .76]], .13, .07, true], [[[.4, 1.18], [.38, 1.0], [.31, .86]], .06, .055, true], [[[-.3, .62], [0, .57], [.3, .62]], .08, .06],
  [[[.6, -.62], [.95, -.86], [1.2, -1.2], [1.28, -1.6]], .14, .1, true], [[[.42, -.4], [.78, -.62], [1.16, -.6], [1.52, -.34]], .1, .07, true], [[[.66, -.72], [1.02, -.8], [1.42, -.64]], .04, .055, true],
  ...fan(1.5, .16, 4),
];
const COMB = FOLDS.flatMap(([pts, deep, w, two]) => (two ? [1, -1] : [1]).map(s => { const c = new T.CatmullRomCurve3(pts.map(([x, y]) => V(x * s, y, 0))).getPoints(14), xs = c.map(p => p.x), ys = c.map(p => p.y), r = w * 5; return { c, deep, w, box: [min(...xs) - r, max(...xs) + r, min(...ys) - r, max(...ys) + r] }; }));
// Ложбина, а по краям кожа вздувается валиком. grow: на редкой сетке складка шире, иначе пропадёт
const crease = (x, y, grow) => { let up = 0, dark = 0; for (const { c, deep, w: own, box } of COMB) { if (x < box[0] || x > box[1] || y < box[2] || y > box[3]) continue; const w = max(own, grow); let best = 9, along = 0;
  for (let i = 1; i < c.length; i++) { const ax = c[i - 1].x, ay = c[i - 1].y, bx = c[i].x - ax, by = c[i].y - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)), d = hypot(x - ax - bx * t, y - ay - by * t); if (d < best) { best = d; along = (i - 1 + t) / (c.length - 1); } }
  const k = sin(PI * clamp(.04 + .92 * along)) ** .55, g = bell(best / w); up += deep * k * (.5 * bell((best - w * 2.1) / (w * 1.3)) - g); dark = max(dark, g * k * min(1, deep / .09)); } return [up, dark]; };

// Где растут волосы. az: поворот от лица, 0 спереди, около 1.6 ухо, PI затылок
const beardTop = line([[0, -1.84], [.17, -1.84], [.24, -1.66], [.33, -1.15], [.42, -1.0], [.6, -.96], [.85, -.62], [1.1, -.04], [1.3, .55], [1.42, 1.1]]), hairTop = line([[1.1, .7], [1.2, 1.15], [1.4, 1.5], [1.8, 1.6], [2.4, 1.42], [PI, 1.22]]), hairLow = line([[1.6, -.2], [1.8, -.95], [2.2, -1.35], [PI, -1.55]]);
const ragged = (x, y, z) => .07 * noise(x * 3, y * 3, z * 3) + .05 * noise(x * 9, y * 9, z * 9);
const where = (x, y, z) => { const az = atan2(abs(x), z), j = ragged(x, y, z), front = az < 1.62 ? 1 : soft(1.62 + .3 * soft(-.7, -1.3, y), 1.5 + .3 * soft(-.7, -1.3, y), az + j * .6) , beard = soft(-.1, .12, beardTop(az) - y + j) * (az < 1.45 ? 1 : soft(1.72 + .26 * soft(-.7, -1.3, y), 1.6 + .2 * soft(-.7, -1.3, y), az + j));
  const hair = soft(1.1, 1.26, az + j) * soft(-.06, .2, hairTop(az) - y + j) * (az < 1.6 ? soft(-.6, 0, y - .1) : soft(-.12, .16, y - hairLow(az) + j)); return [beard, hair]; };
const whiskerRod = (x, y, z) => rod(abs(x), y, z, .12, -1.12, 2.56, 1.0, -1.42, 2.06, .22, .14);

function makeHead({ fine, rnd }) {
  const nu = fine < .5 ? 96 : round(70 + 180 * fine), nv = fine < .5 ? 72 : round(56 + 136 * fine), grow = 1.15 * 4.5 / nu; // сетка гуще на лице
  const turnOf = u => { const s = 2 * u - 1; return PI * (.42 * s + .58 * s ** 3); }, tiltOf = v => PI * (v + .42 * sin(2 * PI * v) / (2 * PI));
  const info = [], rays = []; let g = net(nu, nv, (u, v) => { const a = turnOf(u), b = tiltOf(v), sb = sin(b), dx = sin(a) * sb, dy = cos(b), dz = cos(a) * sb; let [x, y, z] = spot(dx, dy, dz); const [beard, hair] = where(x, y, z), az = atan2(abs(x), z), steep = (beardTop(az + .03) - beardTop(az - .03)) / .06 / 2.5, full = az < 1.3 ? soft(-.04, .5, (beardTop(az) - y) / hypot(1, steep)) : 1; // к губам и щекам борода сходит на нет
    const r0 = hypot(x - HEART[0], y - HEART[1], z - HEART[2]), thick = min(beard, full); rays.push(dx, dy, dz, beard > .01 ? mix(r0, reach(beardy, dx, dy, dz), thick) : r0, beard > .01 ? soft(.0, .5, thick) : 0); const stache = z > 1 ? soft(.16, .0, whiskerRod(x, y, z)) : 0; info.push({ beard, hair, stache, thick, dark: 0 }); return V(x, y, z); });
  // Бока носа крутые, и сетка на них растянута до полос. Подвигаем точки по поверхности к середине между соседями, пока клетки не выровняются. К кончику носа точки тянет сильнее: он круглый и виден сбоку
  { const W = nu + 1, p = g.attributes.position.array, near = [], at = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], land = (x, y, z, i) => { for (let n = 0; n < 2; n++) { const d = form(x, y, z), e = .012, gx = form(x + e, y, z) - d, gy = form(x, y + e, z) - d, gz = form(x, y, z + e) - d, l = d / max(hypot(gx, gy, gz), 1e-6); x -= gx * l; y -= gy * l; z -= gz * l; } p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
    for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) { const k = j * W + i, [x, y, z] = at(k), w = info[k].beard > 0 ? 0 : soft(1.3, 1.6, z) * soft(1.25, .85, hypot(x / 1.05, (y + .3) / 1.15)); if (w > .02) near.push([k, .8 * w]); }
    const tip = fine < .5 ? 1.6 : .6; for (let n = 0; n < (fine < .5 ? 4 : 12); n++) for (const [k, w] of n % 2 ? near.slice().reverse() : near) { const o = [k - 1, k + 1, k - W, k + W], [x, y, z] = at(k); let ax = 0, ay = 0, az = 0, sum = 0; for (const i of o) { const [X, Y, Z] = at(i), m = 1 + tip * bell(hypot(X, Y + .56, Z - 3.3) / .5); ax += X * m; ay += Y * m; az += Z * m; sum += m; } land(mix(x, ax / sum, w), mix(y, ay / sum, w), mix(z, az / sum, w), k); }
    for (const [k] of near) info[k].stache = soft(.16, .0, whiskerRod(...at(k))); g = sleek(g); }
  // Борода без ступенек: расстояние до неё размываем по соседям
  { const W = nu + 1, R = Float32Array.from({ length: info.length }, (_, i) => rays[i * 5 + 3]), S = R.slice(); for (let n = round(26 * (nu / 250) ** 2) + 2; n > 0; n--) { for (let j = 1; j < nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i; if (rays[k * 5 + 4] <= 0) continue; S[k] = .5 * R[k] + .125 * (R[k - W] + R[k + W] + R[i ? k - 1 : k + nu - 1] + R[i < nu ? k + 1 : k - nu + 1]); } R.set(S); }
    const p = g.attributes.position; for (let i = 0; i < info.length; i++) { const w = rays[i * 5 + 4], o = i * 5; if (w > 0) { const r = mix(rays[o + 3], R[i], w); p.setXYZ(i, HEART[0] + rays[o] * r, HEART[1] + rays[o + 1] * r, HEART[2] + rays[o + 2] * r); } else if (info[i].beard > .01) { const r = rays[o + 3]; p.setXYZ(i, HEART[0] + rays[o] * r, HEART[1] + rays[o + 1] * r, HEART[2] + rays[o + 2] * r); } } g = sleek(g); }
  { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const o = info[i], x = p.getX(i), y = p.getY(i), z = p.getZ(i), bare = 1 - max(o.beard, o.hair, o.stache); let k = 0; if (z > .1 && bare > .02) { const [up, dark] = crease(x, y, grow), m = bare * (y > .45 ? 1 : soft(.12, .5, nose(x, y, z))); k += up * soft(.1, .8, z) * m; o.dark = dark * m; }
      const chin = soft(-1.5, -2.6, y) * soft(.2, 1.4, z), clump = noise(x * 3.4, y * 1.7, z * 3.4); k += o.beard * (.05 + .07 * soft(-.6, -1.8, y) + .10 * chin) * (1 + .3 * clump) + o.hair * .045 * (1 + .5 * clump) + o.stache * .05; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); } g = sleek(g); }
  return { g, info, nu, nv, turnOf, tiltOf, grow };
}

/* ---------- волосы: пряди лежат на готовой голове ---------- */
// Точка поверхности и нормаль под точкой p: луч из сердца головы в сетку
function ground({ g, nu, nv, turnOf, tiltOf }) {
  const M = 1024, back = (fn, lo, hi) => { const t = new Float32Array(M + 1); let j = 0; for (let i = 0; i <= M; i++) { const want = mix(lo, hi, i / M); while (j < 4095 && fn((j + 1) / 4096) < want) j++; const a = fn(j / 4096), b = fn((j + 1) / 4096); t[i] = (j + clamp((want - a) / (b - a || 1))) / 4096; } return x => { const k = clamp((x - lo) / (hi - lo)) * M, i = min(M - 1, floor(k)); return mix(t[i], t[i + 1], k - i); }; };
  const uOf = back(turnOf, -PI, PI), vOf = back(tiltOf, 0, PI), P = g.attributes.position.array.slice(), N = g.attributes.normal.array.slice(); // свои копии: сетку головы потом двигают
  // Сетку раздвинули по нормалям, поэтому луч сначала промахивается: два раза поправляем направление на промах
  return (p, at, up) => { let x = p.x - HEART[0], y = p.y - HEART[1], z = p.z - HEART[2]; const l = hypot(x, y, z), tx = x /= l, ty = y /= l, tz = z /= l;
    for (let turn = 0; ; turn++) { const u = uOf(atan2(x, z)) * nu, v = vOf(acos(clamp(y / hypot(x, y, z), -1, 1))) * nv, i = min(nu - 1, floor(u)), j = min(nv - 1, floor(v)), a = u - i, b = v - j, o = (j * (nu + 1) + i) * 3, r = o + (nu + 1) * 3, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, pick = (A, k) => A[o + k] * w0 + A[o + 3 + k] * w1 + A[r + k] * w2 + A[r + 3 + k] * w3;
      at.set(pick(P, 0), pick(P, 1), pick(P, 2)); if (turn === 3) { up.set(pick(N, 0), pick(N, 1), pick(N, 2)).normalize(); return; } const dx = at.x - HEART[0], dy = at.y - HEART[1], dz = at.z - HEART[2], q = hypot(dx, dy, dz); x += tx - dx / q; y += ty - dy / q; z += tz - dz / q; } };
}
// Прядь: root точка на голове, flow(p, t, up) куда течёт, w полуширина, lift(t) отступ от поверхности, drop(t, p) свисание
const f0 = V(), s0 = V(), t0 = V(), m0 = V();
function lock(out, touch, root, flow, len, w, lift, tones, { n = 6, tall = .55, drop = null, puff = .5, dim = 0, shut = false } = {}) {
  const at = [], ups = []; let p = root.clone(); for (let i = 0; i < n; i++) { const t = i / (n - 1), s = V(), u = V(); touch(p, s, u); f0.copy(flow(s, t, u)); f0.addScaledVector(u, -f0.dot(u)).normalize(); p.copy(s).addScaledVector(f0, len / (n - 1)); s.addScaledVector(u, lift(t)); if (drop) s.add(drop(t, s)); at.push(s); ups.push(u); }
  const from = out.p.length / 3, [c0, c1] = tones, ring = n < 6 ? [-1, 0, 1] : [-1, -.55, 0, .55, 1], high = n < 6 ? [0, 1, 0] : [0, .8, 1, .8, 0], m = ring.length, c = m0; // n < 6: прядь для игры, издалека
  for (let i = 0; i < n; i++) { const t = i / (n - 1), last = i === n - 1; t0.subVectors(at[min(n - 1, i + 1)], at[max(0, i - 1)]).normalize(); s0.crossVectors(t0, ups[i]).normalize(); f0.crossVectors(s0, t0).normalize(); const r = w * (t < .35 ? mix(.55, 1, sin(t / .35 * PI / 2)) : sqrt(max(0, 1 - ((t - .35) / .65) ** 1.7)));
    if (last) { out.p.push(at[i].x, at[i].y, at[i].z); out.n.push(f0.x, f0.y, f0.z); out.c.push(c1.r, c1.g, c1.b); out.k.push(KIND.hair, 0); break; }
    for (let k = 0; k < m; k++) { const a = ring[k], h = high[k] * tall * r, d = (abs(a) === 1 ? .78 : abs(a) > .5 ? .93 : 1) * (1 - dim * (1 - t)); out.p.push(at[i].x + s0.x * a * r + f0.x * h, at[i].y + s0.y * a * r + f0.y * h, at[i].z + s0.z * a * r + f0.z * h);
      c.copy(f0).addScaledVector(s0, a * 1.25).normalize().multiplyScalar(1 - puff).addScaledVector(ups[i], puff).normalize(); out.n.push(c.x, c.y, c.z); out.c.push(mix(c0.r, c1.r, t) * d, mix(c0.g, c1.g, t) * d, mix(c0.b, c1.b, t) * d); out.k.push(KIND.hair, a || .001); }
    const b = from + i * m; if (i < n - 2) for (let k = 0; k < m - 1; k++) out.ix.push(b + k, b + k + 1, b + k + m, b + k + 1, b + k + m + 1, b + k + m); else for (let k = 0; k < m - 1; k++) out.ix.push(b + k, b + k + 1, b + m);
    if (shut) i < n - 2 ? out.ix.push(b + m - 1, b, b + 2 * m - 1, b, b + m, b + 2 * m - 1) : out.ix.push(b + m - 1, b, b + m); } // закрыть и снизу: видно с изнанки
}
// Рассада: корни ложатся по сетке ровно, dens(i) штук на единицу площади у вершины i
function sow({ g, nu, nv }, rnd, dens, fn) { const p = g.attributes.position, a = V(), b = V(), c = V(), d = V(); let debt = rnd();
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, want = dens(k); if (want <= 0) continue; a.fromBufferAttribute(p, k); b.fromBufferAttribute(p, k + 1); c.fromBufferAttribute(p, k + nu + 1); d.fromBufferAttribute(p, k + nu + 2); debt += d.clone().sub(a).cross(c.clone().sub(b)).length() / 2 * want; while (debt > 1) { debt -= 1 + (rnd() - .5) * .6; const u = rnd(), v = rnd(); fn(a.clone().lerp(b, u).lerp(c.clone().lerp(d, u), v), k); } } }
const piece = () => ({ p: [], n: [], c: [], k: [], ix: [] });
const tone = (list, x) => { const k = clamp(x) * (list.length - 1), i = min(list.length - 2, floor(k)); return blend(list[i], list[i + 1], k - i); };

function makeHair(H, { fine, rnd }) {
  const touch = ground(H), out = { beard: piece(), stache: piece(), hair: piece() }, fat = fine < .5 ? 2.15 : 1 / sqrt(fine), few = 1 / (fat * fat), a = V(), u = V(), jit = k => V(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(k), n = fine < .5 ? 5 : 7;
  const wave = (p, f, k) => V(noise(p.x * f + 7, p.y * f, p.z * f), noise(p.x * f, p.y * f + 9, p.z * f), noise(p.x * f, p.y * f, p.z * f + 5)).multiplyScalar(k);
  const bare = i => { const p = H.g.attributes.position; return abs(p.getX(i)) > 1.6 && hypot((p.getY(i) - .02) / .62, (p.getZ(i) + .02) / .42) < 1 ? 0 : 1; }; // там сидит ухо
  const TIP = V(0, -4.5, 1.75); // пряди сходятся к кончику бороды
  // Борода: у щеки короче и плотнее, у подбородка длинные пряди свисают
  sow(H, rnd, i => H.info[i].beard > .3 && H.info[i].stache < .6 && !(abs(H.g.attributes.position.getX(i)) < .8 && H.g.attributes.position.getY(i) > -1.95) ? 150 * few * H.info[i].beard * soft(.10, .36, H.info[i].thick) * bare(i) : 0, (p, i) => { const chin = soft(-1.7, -2.6, p.y) * soft(.3, 1.6, p.z), big = rnd() < .5 ? 1 : .62, bend = (rnd() - .5) * 1.1, turn = wave(p, .9, .62).add(jit(.3)), light = .3 + .55 * rnd() + .2 * chin, rise = .7 + .6 * rnd(), thin = mix(.55, 1, soft(.3, .9, H.info[i].beard));
    lock(out.beard, touch, p, (s, t, up) => { const d = V(TIP.x - s.x, TIP.y - s.y, TIP.z - s.z).normalize().add(V(s.x * .22, 0, .3 * soft(-.2, 1.2, s.z))); d.addScaledVector(up, -d.dot(up)); const own = min(1, d.length() * 1.15); return d.normalize().addScaledVector(turn, own * soft(.3, 1.6, s.y - TIP.y)).add(V(bend * t * .5 * own, 0, 0)); }, (.38 + .24 * chin + .14 * rnd()) * (.75 + .25 * big) * thin, .050 * fat * big * thin * (.8 + .4 * rnd()), t => -.02 + (.10 + .10 * chin) * thin * sin(t * 2.3) * rise, [tone(HAIR, light - .3), tone(HAIR, light + .3)], { n, drop: chin > .02 ? t => V(0, -.22 * chin * t * t, .05 * chin * t) : null, dim: .25 }); });
  // Усы: от носа в стороны и вниз, концы ложатся на бороду
  both(s => { const N = round(330 * few); for (let i = 0; i < N; i++) { const t = (i + rnd()) / N, x = mix(.04, 1.0, t ** .9), h = rnd(), y = mix(-1.04, -1.34, t) + (.02 + .12 * t) - .26 * h, p = V(s * x, y, 0); p.z = face(p.x, p.y).z; const turn = jit(.3), light = .45 + .55 * rnd();
    lock(out.stache, touch, p, (q, k) => V(s * (.35 + 1.05 * t + .5 * k * t), -1 + .55 * t - .5 * k, .1).add(turn), .30 + .20 * t + .22 * soft(.6, 1, t) + .08 * rnd(), .046 * fat * (.8 + .5 * rnd()), k => (.15 - .06 * h) * sin(.25 + k * 2.2), [tone(HAIR, light - .25), tone(HAIR, light + .25)], { n, dim: .2 }); } });
  // Венчик вокруг лысины: короткие, лежат назад и вниз
  sow(H, rnd, i => H.info[i].hair > .25 && H.info[i].beard < .5 ? 150 * few * H.info[i].hair * bare(i) : 0, p => { const az = atan2(abs(p.x), p.z), rear = soft(1.7, 2.6, az), turn = wave(p, 1.1, .7).add(jit(.35)), light = .15 + .75 * rnd(), thin = rnd() < .5 ? 1 : .6, rise = .055 + .03 * rnd();
    lock(out.hair, touch, p, s => V(-s.x * .25, -.9, -.8 * (1 - rear)).add(turn), .22 + .14 * rnd(), .040 * fat * thin, t => -.015 + rise * sin(t * 2.5), [tone(HAIR, light - .2), tone(HAIR, light + .25)], { n: max(4, n - 1), dim: .15 }); });
  // Пушок на лысине: издалека его не видно
  if (fine > .5) sow(H, rnd, i => { const y = H.g.attributes.position.getY(i), z = H.g.attributes.position.getZ(i); return y > 1.1 && z < 1.3 && H.info[i].hair < .4 ? 9 * few : 0; }, p => { const turn = jit(1); lock(out.hair, touch, p, s => V(s.x * .5, -.2, -1).add(turn), .2 + rnd() * .2, .010 * fat, t => .01 + .05 * sin(t * 2.6), [tone(HAIR, .7), tone(HAIR, 1)], { n: 5, puff: .8 }); });
  return { out, touch };
}

/* ---------- глаза, веки, брови, рот, уши ---------- */
// Ухо по лучам из раковины. Профиль луча: [доля до края, высота]. Завиток, мочка и козелок это три разных профиля
const EAR = {
  rim: line([[-PI, .3], [-2.7, .29], [-2.25, .44], [-1.9, .72], [-1.55, .88], [-1.2, .86], [-.8, .75], [-.35, .72], [0, .75], [.5, .82], [1, .94], [1.35, 1], [1.7, .95], [2.1, .74], [2.5, .48], [2.9, .33], [PI, .3]]),
  curl: [[0, -.17], [.22, -.17], [.36, -.1], [.44, .02], [.52, .055], [.62, .02], [.72, -.045], [.8, -.03], [.82, .05], [.88, .105], [.96, .09], [1.02, .01], [.99, -.07], [.85, -.12], [.6, -.16], [.45, -.26], [.42, -.42], [.34, -.95]],
  lobe: [[0, -.17], [.12, -.16], [.22, -.09], [.3, .0], [.38, .045], [.46, .05], [.56, .055], [.66, .07], [.76, .08], [.86, .07], [.95, .035], [1.0, -.03], [.96, -.1], [.82, -.14], [.62, -.17], [.45, -.26], [.42, -.42], [.34, -.95]],
  front: [[0, -.17], [.2, -.16], [.4, -.12], [.55, -.04], [.7, .05], [.85, .09], [1.0, .09], [1.15, .05], [1.28, -.02], [1.36, -.1], [1.4, -.18], [1.4, -.24], [1.35, -.3], [1.3, -.34], [1.2, -.38], [1.1, -.42], [1.0, -.46], [.8, -.95]],
};
/* За чем идёт кожа лица. Щель рта делит её пополам: верх на голове, низ на челюсти. К углам рта разница сходит на нет, поэтому открытый рот овальный, без рваных краёв */
const HALF = .56, smile = x => -1.56 - .1 * (x / .55) ** 2, yawn = x => abs(x) < HALF ? sqrt(1 - (abs(x) / HALF) ** 2.4) : 0; // полширины рта, линия губ и насколько рот раскрывается в этом месте
const cheek = line([[.23, -1.664], [.6, -1.5], [1.1, -1.08], [1.5, -.62]]), stretch = line([[.23, .4], [.6, .52], [1.1, .62]]); // за углами рта линия уходит к уху, и полоса, где щека тянется, всё шире
const jawOf = (x, y, z, low) => { const X = abs(x), az = atan2(X, max(z, .01)), b = stretch(az), s = soft(b, -b, y - (X < HALF ? smile(x) : cheek(az))), g = yawn(x); return (low ? 1 - (1 - s) * (1 - g) : s * (1 - g)) * soft(-.5, 1, z); };
const beardOf = (y, z) => soft(-1.5, -2.7, y) * soft(.2, 1.6, z), noseOf = (x, y, z) => z < 1.6 || y > .6 || y < -1.5 ? 0 : soft(.30, .02, nose(x, y, z)) * soft(.55, -.25, y);
const whose = (p, low, snout = 'nose') => { const y = p.y - HY, k = beardOf(y, p.z), j = (1 - k) * jawOf(p.x, y, p.z, low), s = noseOf(p.x, y, p.z); return ['head', max(0, 1 - k - j - s), 'beard', k, 'jaw', j, snout, s]; };

// Горло: шея и горловина рубашки спрятаны под бородой, но в открытый рот они лезут. Доля челюсти с плюсом, столько же головы с минусом: пока рот закрыт, это ничего не меняет ни в одной позе, открылся, и горло отходит вместе с челюстью
const throat = p => .9 * soft(5.95, 6.25, p.y) * soft(.3, .75, p.z) * soft(1.15, .75, abs(p.x));

function makeFace({ clay, wet, joints, hang, only, fine, rnd, pour, touch, skin }) {
  const lift = new T.Matrix4().makeTranslation(0, HY, 0), P = V(), S = V(), S2 = V(), core = V(...HEART), under = [], more = (a, b) => round(a + b * fine), far = fine < .5, { r } = EYE;
  both(s => {
    const i = s > 0 ? 1 : 0, c = V(s * EYE.x, EYE.y + HY, EYE.z); joints['eye' + i] = ['head', c.clone()]; joints['lid' + i] = ['head', c.clone()];
    // Яблоко: кольца стоят ровно на краях зрачка и радужки, поэтому они чёткие и на редкой сетке
    hang(only('eye' + i)); const rings = far ? [0, .19, .215, .32, .435, .5, .8, 1.2, 1.9] : [0, .1, .19, .215, .3, .38, .435, .47, .5, .6, .8, 1.05, 1.4, 1.9], m = far ? 1 : 3, eyeN = far ? 18 : more(16, 40), ringOf = v => { const k = v * (rings.length - 1), j = min(rings.length - 2, floor(k)); return mix(rings[j], rings[j + 1], k - j); };
    wet.add(net(eyeN, (rings.length - 1) * m, (u, v) => { const a = ringOf(v), b = u * PI * 2, k = r * (1 + .045 * soft(.52, .25, a)); return V(sin(a) * cos(b) * k, sin(a) * sin(b) * k, cos(a) * k); }), (v, k) => { const a = ringOf(floor(k / (eyeN + 1)) / ((rings.length - 1) * m)), b = k % (eyeN + 1) / eyeN * PI * 2, ray = .5 + .5 * noise(cos(b) * 5.5, sin(b) * 5.5, a * 3), vein = max(0, 1 - abs(noise(cos(b) * 3, sin(b) * 3, a * 4)) * 14) * soft(.7, 1.1, a);
      return a < .2 ? '#080606' : a < .475 ? blend(blend(blend(TONE.iris, '#b89a5e', .6 * soft(.33, .21, a)), '#c9c3a0', .35 * ray), '#1a1a17', soft(.38, .475, a) * .9) : blend(blend('#f7f0e4', '#e2a592', soft(.7, 1.25, a)), '#c4412f', .5 * vein); }, at(c.x, c.y, c.z, 0, s * -.03));
    hang(only('head')); wet.add(orb(.04, .037, .012, 10), '#ffffff', at(c.x - .105, c.y + .035, c.z + r * 1.012, -.1, -.2)); wet.add(orb(.085, .07, .07, 10), '#d98574', at(c.x - s * r * .9, c.y - .05, c.z + r * .3)); // блик и слёзник
    // Веко: полосы между углами глаза. По краю толщина, дальше кожа с тонкими складками. Верхнее уходит далеко назад: когда глаз закрыт, сверху не видно белка
    const nu = far ? 14 : more(18, 26), edges = over => [[1.0, 6], [1.012, 1], [over - .02, 0], [over + .005, 2.2], [over + .018, 6]], lid = (edge, d, slant, rows, tint, seat) => { const last = rows.length - 1;
      const place = (u, v) => { const j = round(v * last), f = d * mix(1.5, -1.5, u), [k, th] = rows[j], bow = cos(f) ** .55, a = (edge + slant * s * sin(f) + d * th) * PI / 180, fold = j > 4 ? .012 * bell((th - 17) / 3) + .009 * bell((th - 25) / 3) : 0, q = r * (1 + (k - 1 - fold) * bow), x = sin(f) * q; return V(x, cos(f) * sin(a) * q, cos(f) * cos(a) * q); };
      if (seat) under.push([clay.p.length / 3 + 5 * (nu + 1), clay.p.length / 3 + (last + 1) * (nu + 1)]);
      let j = 0; clay.add(net(nu, last, place), (p, k) => { j = floor(k / (nu + 1)); if (j < 3) return blend(TONE.blush, '#7d2f28', .25); const own = blend(tint, TONE.blush, j < 5 ? (seat ? .2 : .3) : 0); return seat ? blend(own, skin(p.x, p.y - HY, p.z, 0), soft(4.5, 4 + .75 * (last - 4), j)) : blend(own, TONE.skin, soft(8, 60, rows[j][1]) * .8); }, at(c.x, c.y, c.z), () => [KIND.skin, -.25 * (seat ? soft(last - 1, 5, j) : 1)]); };
    const R = far ? 4 : more(8, 10); hang(only('lid' + i)); lid(10, 1, -4, [...edges(1.13), ...Array.from({ length: R }, (_, j) => [1.15 + .07 * (j + 1) / R, mix(6, 94, (j + 1) / R)]), ...(far ? [128, 160] : [106, 118, 130, 145, 160]).map(t => [1.22, t])], blend(TONE.skin, TONE.deep, .3));
    hang(only('head')); const Q = far ? 4 : more(6, 8); lid(-25, -1, 2, [...edges(1.08), ...Array.from({ length: Q }, (_, j) => { const t = (j + 1) / Q; return [1.10 + .05 * soft(.5, 1, t), mix(6, 42, t)]; })], blend(TONE.skin, TONE.blush, .14), true);
    // Бровь: тёмная основа и пучки поверх неё
    const mid = face(s * .9, 1.1); joints['brow' + i] = ['head', V(mid.x, mid.y + HY, mid.z)]; hang(only('brow' + i));
    const arch = line([[.26, .62], [.6, .86], [1.1, 1.02], [1.7, .82]]), spine = [.32, .6, .95, 1.3, 1.6].map(x => face(s * x, arch(x) - .02, .02)); clay.add(hose(spine, t => { const k = sin(PI * clamp(.1 + .82 * t)) ** .6; return [.095 * k, .06 * k]; }, { seg: more(6, 10), sides: more(6, 8), up: slope }), tone(BROW, .3), lift, KIND.hair);
    const tuft = piece(), fat = far ? 2.1 : 1 / sqrt(fine), N = round(230 / (fat * fat)); for (let k = 0; k < N; k++) { const t = (k + rnd()) / N, x = mix(.24, 1.62, t), h = (rnd() - .5) * 2, wild = rnd() < .1, p = face(s * x, arch(x) + .015 + h * .145 * (1 - .4 * t)), turn = V(rnd() - .5, rnd() - .5, 0).multiplyScalar(.5), light = .45 + .5 * rnd();
      lock(tuft, touch, p, (q, k2) => V(s * mix(.55, 1.1, t), mix(1, -.15, soft(0, .6, t)) - h * .35 - .5 * k2, 0).add(turn), (.24 + .14 * rnd()) * (wild ? 1.5 : 1), .032 * fat * (.8 + .4 * rnd()), k2 => .06 + (wild ? .24 : .15) * sin(.2 + k2 * 2) + .04 * h, [tone(BROW, light - .35), tone(BROW, light + .3)], { n: fine < .5 ? 5 : 6, dim: .2, shut: true }); } pour(clay, tuft, HY);
  });

  /* рот: щель под усами и нижняя губа */
  const lip = p => { const k = beardOf(p.y - HY, p.z), j = (1 - k) * jawOf(p.x, smile(p.x) - .02, p.z, true); return ['head', 1 - k - j, 'beard', k, 'jaw', j]; }, slit = p => { const q = lip(p), d = (p.y - HY - smile(p.x) + .085) / .9; q[5] += d; q[1] -= d; return q; }; hang(slit); const xs = [-1, -.6, -.2, .2, .6, 1], taper = t => sin(PI * clamp(.03 + .94 * t)) ** .7;
  clay.add(hose(xs.map(t => face(t * .52, smile(t * .52), .015)), t => [.05 * taper(t), .035 * taper(t)], { seg: more(8, 14), sides: 6, up: slope }), '#3a1210', lift, p => [KIND.skin, -.3]); // верхний край щели едет чуть дальше нижнего: рот открывается, и она сплющивается за губой
  hang(lip);
  clay.add(hose(xs.map(t => face(t * .47, smile(t * .47) - .115, .01)), t => [.095 * taper(t), .085 * taper(t)], { seg: more(10, 18), sides: more(8, 8), up: slope }), p => blend(blend('#b9695a', '#8f4438', .5 + .5 * noise(p.x * 16, p.y * 3, 1)), TONE.skin, soft(-1.68, -1.78, p.y)), lift, p => [KIND.skin, -.35]);

  /* уши */
  hang(only('head')); both(s => {
    const o = V(), u = V(); touch(V(s * 2.4, -.02, -.12), o, u); const flare = .74, lean = .2, ex = V(s * sin(flare), 0, -cos(flare)), ez = V(s * cos(flare), 0, sin(flare)), ey = V(0, cos(lean), 0).addScaledVector(ex, sin(lean) * .9).normalize(); ex.addScaledVector(ey, -ex.dot(ey)).normalize();
    const m = new T.Matrix4().makeBasis(ex.clone().multiplyScalar(1.02), ey.clone().multiplyScalar(1.02), ez).setPosition(o.x + s * .25, o.y + HY, o.z + .02), smoothAt = (list, k) => { const j = min(list.length - 2, floor(k)), f = k - j, a = list[max(0, j - 1)], b = list[j], c = list[j + 1], d = list[min(list.length - 1, j + 2)], w = i => .5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f * f * f); return [w(0), w(1)]; };
    const back = m.clone().invert(), nv = far ? 15 : 51, L = EAR.curl.length - 1; clay.add(net(far ? 28 : more(20, 40), nv, (a, v) => { const psi = (s > 0 ? a : 1 - a) * PI * 2 - PI, lo = bell((psi + 1.5) / .62), fr = max(bell((psi - PI) / .72), bell((psi + PI) / .72)), cu = max(0, 1 - lo - fr), sum = lo + fr + cu, k = v * L, [c, l, f] = [smoothAt(EAR.curl, k), smoothAt(EAR.lobe, k), smoothAt(EAR.front, k)], rho = (c[0] * cu + l[0] * lo + f[0] * fr) / sum * EAR.rim(psi), h = (c[1] * cu + l[1] * lo + f[1] * fr) / sum; return V(cos(psi) * rho + min(0, h + .46) * .95, sin(psi) * rho, h * 1.05 + .16 * rho * soft(.2, 1, rho)).applyMatrix4(m); }), // сразу на место: у правого уха оси зеркальные, иначе свет ложится наизнанку
      v => { const p = v.clone().applyMatrix4(back), d = hypot(p.x, p.y); return blend(blend(blend(TONE.skin, TONE.blush, .30 + .25 * soft(.5, .95, d)), TONE.deep, .75 * soft(.4, .1, d) * soft(.02, -.1, p.z)), TONE.deep, .3 * soft(-.02, -.2, p.z)); }, null, KIND.skin);
  });
  return under; // нижние веки: кожа под глазом, тень на неё ложится как на лицо
}

// Рот изнутри. Лепится последним, после теней: с закрытым ртом дед остаётся прежним.
// Сетку головы режем по линии губ прямо по её рёбрам, и каждая точка разреза становится двумя: одна за головой, другая за челюстью. От краёв внутрь идёт мешок: губы, нёбо, дно, горло
function openMouth({ clay, wet, hang, only, fine, tris }) {
  if (!clay.bind) return; const { p, n, c, k, ix } = clay, far = fine < .5, side = i => p[i * 3 + 1] - HY - smile(p[i * 3]), near = i => p[i * 3 + 2] > 1.6 && abs(p[i * 3]) < 1 && abs(side(i)) < .5, name = (a, b) => min(a, b) + '_' + max(a, b), edges = new Map(), cut = [];
  for (let t = 0; t < tris; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]]; if (!q.every(near)) continue; let any = false; for (let e = 0; e < 3; e++) { const a = q[e], b = q[(e + 1) % 3], A = side(a), B = side(b); if (A >= 0 === B >= 0) continue; any = true; const f = clamp(A / (A - B), .02, .98); if (!edges.has(name(a, b))) edges.set(name(a, b), { a, b, f, x: mix(p[a * 3], p[b * 3], f) }); } if (any) cut.push(t); }
  const row = [...edges.values()].sort((a, b) => a.x - b.x), from = row.length - 1 - row.slice().reverse().findIndex(e => e.x <= -HALF), rim = row.slice(from, row.findIndex(e => e.x >= HALF) + 1), v = V(); // за углами рта обе половины едут одинаково, там разрез и кончается
  const add = (e, low) => { for (const [A, m] of [[p, 3], [n, 3], [c, 3], [k, 2]]) for (let i = 0; i < m; i++) A.push(mix(A[e.a * m + i], A[e.b * m + i], e.f)); const i = p.length / 3 - 1; v.fromArray(p, i * 3); clay.hang(v, q => whose(q, low)); return i; }; for (const e of rim) { e.up = add(e, false); e.low = add(e, true); const o = ink('#a04a40'), t = soft(.4, .26, abs(e.x)); ['r', 'g', 'b'].forEach((a, i) => c[e.low * 3 + i] = mix(c[e.low * 3 + i], o[a], t)); } // край нижней губы красный, пока рот закрыт, он под щелью
  for (const t of cut) { const q = [ix[t], ix[t + 1], ix[t + 2]], g = q.map((a, e) => { const o = edges.get(name(a, q[(e + 1) % 3])); return o?.up ? o : null; }), many = g.filter(Boolean).length; if (!many) continue; const own = (o, i) => side(i) >= 0 ? o.up : o.low, put = (...l) => l.forEach((i, j) => j < 3 ? ix[t + j] = i : ix.push(i));
    const e = many === 1 ? g.findIndex(Boolean) : g.findIndex(o => !o), a = q[e], b = q[(e + 1) % 3], d = q[(e + 2) % 3]; if (many === 1) { put(a, g[e].up, d, g[e].up, b, d); continue; } // конец разреза
    const m = g[(e + 1) % 3], h = g[(e + 2) % 3]; put(own(m, d), d, own(h, d), a, b, own(m, a), a, own(m, a), own(h, a)); } // d по одну сторону губ, a и b по другую

  /* мешок: колонки вдоль края, поверху слева направо и понизу обратно, ряды внутрь */
  const loop = [...rim.map(e => [e, 1]), ...rim.slice().reverse().map(e => [e, -1])], wide = max(-rim[0].x, rim.at(-1).x), depth = far ? [0, .08, .2, .34, .34, .5, .68, .84, .95, 1] : [0, 1, 2, 3, 4, 5, 6, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(i => i / 20), dry = depth.findIndex((t, i) => t === depth[i - 1]), D = [0, .08, .2, .34, .5, .68, .84, .95, 1], curve = l => line(D.map((t, i) => [t, l[i]]));
  const inward = curve([0, .04, .10, .18, .33, .57, .80, .95, 1]), roof = curve([0, .035, .13, .25, .35, .39, .31, .15, 0]), floorY = curve([0, .045, .16, .29, .40, .45, .36, .17, 0]), swell = curve([1, 1, 1.03, 1.1, 1.2, 1.22, 1.05, .6, 0]), N = loop.length, pos = [], idx = [], share = [], tint = [];
  for (const t of depth) for (const [e, s] of loop) { const i = s > 0 ? e.up : e.low, x = p[i * 3], y = p[i * 3 + 1] - HY, z = p[i * 3 + 2], high = sqrt(max(0, 1 - (x / wide) ** 2)); pos.push(x * swell(t), mix(y, -1.6, t) + HY + s * high * (s > 0 ? roof(t) : floorY(t)), mix(z, .76, inward(t)));
    const j = mix(jawOf(x, y, z, s < 0), .5, soft(.6, 1, t)); share.push(t ? ['head', 1 - j, 'jaw', j] : whose(v.fromArray(p, i * 3), s < 0)); tint.push(t); }
  for (let j = 1; j < depth.length; j++) for (let i = 0; i < N; i++) { const a = (j - 1) * N + i, b = (j - 1) * N + (i + 1) % N, d = a + N, e = b + N; idx.push(a, d, b, b, d, e); }
  const bag = new T.BufferGeometry(); bag.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bag.setIndex(idx); let hung = 0, last = 0; hang(() => share[hung++]); const red = [[0, '#a8564b'], [.14, '#94433c'], [.34, '#6e2a26'], [.6, '#3a1211'], [.85, '#160606'], [1, '#0c0303']];
  clay.add(sleek(bag), (_, i) => { last = i; const t = tint[i], q = max(1, red.findIndex(r => r[0] >= t)); return blend(red[q - 1][1], red[q][1], (t - red[q - 1][0]) / (red[q][0] - red[q - 1][0])); }, null, () => last < dry * N ? [KIND.skin, -.5] : [KIND.plain, 0]); // губы изнутри влажные, глубже без блеска, иначе горло светится

  // Верхняя губа изнутри: пока рот закрыт, она спрятана за щелью
  hang(p => whose(V(p.x, HY + smile(p.x) + .01, p.z), false)); { const xs = [-1, -.6, -.2, .2, .6, 1], thin = t => sin(PI * clamp(.03 + .94 * t)) ** .6; clay.add(hose(xs.map(t => face(t * .54, smile(t * .54) - .005, -.062)), t => [.06 * thin(t), .055 * thin(t)], { seg: far ? 10 : 24, sides: far ? 6 : 10, up: slope }), '#a9574b', at(0, HY, 0), () => [KIND.skin, -.4]); }
  /* зубы и язык. Верхние зубы чуть впереди нижних, одного внизу уже нет */
  const tooth = (x, y, z, w, h, color, turn) => { const g = new T.SphereGeometry(1, far ? 8 : 16, far ? 6 : 12), q = g.attributes.position, f = a => sign(a) * abs(a) ** .5; for (let i = 0; i < q.count; i++) q.setXYZ(i, f(q.getX(i)) * w * (1 - .1 * q.getY(i) * sign(h)), f(q.getY(i)) * abs(h), q.getZ(i) * .07); g.computeVertexNormals(); wet.add(g, r => blend(color, '#8a6a3c', .5 * soft(.1, 1, (r.y - HY - y) / h)), at(x, HY + y, z, 0, turn, 0)); }; // h с плюсом: корень сверху
  hang(only('head')); both(s => [[.079, .078, 0], [.222, .066, .015], [.355, .070, 0], [.482, .062, .03]].forEach(([x, w, up], i) => tooth(s * x, -1.54 + up, 2.26 - .62 * x * x, w, .19, ['#efe4c8', '#eadcbb', '#dfcda3', '#d8c598'][i], s * x * 1.2)));
  hang(only('jaw')); both(s => [[.060, .057, 0], [.182, .060, .012], [.305, .062, -.006], [.422, .058, .02]].forEach(([x, w, up], i) => { if (s < 0 && i === 1) return; tooth(s * x, -1.78 - up, 2.12 - .62 * x * x, w, -.15, ['#ece0c2', '#e6d8b5', '#dfcfa8', '#d8c69b'][i], s * x * 1.2 + .06 * (i % 2)); }));
  { const g = new T.SphereGeometry(1, far ? 14 : 30, far ? 9 : 20), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); q.setXYZ(i, x * .37 * (1 - .12 * z), y * .14 - .045 * bell(x / .16) * soft(0, .6, y) + .05 * z * z, z * .52); } g.computeVertexNormals(); clay.add(g, r => blend(blend('#c8685f', '#8a3a38', soft(1.75, 1.05, r.z)), '#6a2624', .7 * soft(-1.8, -1.95, r.y - HY)), at(0, HY - 1.85, 1.5), () => [KIND.skin, -.9]); }
  hang(only('head')); clay.add(orb(.075, .19, .07, far ? 8 : 16), r => blend('#a0443c', '#1c0807', soft(-1.46, -1.22, r.y - HY)), at(0, HY - 1.36, 1.16), () => [KIND.skin, -.8]); // язычок
}

/* ---------- рубашка ---------- */
const SHIRT = '#454353', DARK = '#24222d', THREAD = '#918ca3';
const Wide = line([[2.5, 1.6], [2.78, 1.84], [3.05, 2.07], [3.5, 2.16], [4.1, 2.11], [4.8, 2.0], [5.4, 1.88], [5.85, 1.62], [6.15, 1.42], [6.5, 1.34]]), Fore = line([[2.5, 1.34], [2.78, 1.66], [3.05, 1.98], [3.5, 2.12], [4.1, 2.03], [4.8, 1.7], [5.4, 1.4], [5.85, 1.22], [6.5, 1.06]]), Back = line([[2.5, 1.12], [2.78, 1.3], [3.05, 1.42], [3.5, 1.46], [4.1, 1.5], [4.8, 1.6], [5.3, 1.58], [5.85, 1.44], [6.15, 1.38], [6.5, 1.34]]);
const pw = (x, k) => sign(x) * abs(x) ** k;
const torso = (a, y, o = 0) => { const s = sin(a), c = cos(a); return V(pw(s, .85) * (Wide(y) + o), y, pw(c, .85) * ((c > 0 ? Fore(y) : Back(y)) + o)); };
const front = (x, y, o = 0) => { const k = abs(x) / (Wide(y) + o); return V(x, y, (Fore(y) + o) * max(0, 1 - k ** (2 / .85)) ** (.85 / 2)); }; // точка на груди по x
const torsoD = (x, y, z) => (((abs(x) / Wide(y)) ** 2.35 + (abs(z) / (z > 0 ? Fore(y) : Back(y))) ** 2.35) ** (1 / 2.35) - 1) * 1.5;
const ridge = (t, p = 2.4) => { const q = 2 * (t - floor(t)) - 1; return (1 - (sqrt(q * q + .025) - .158) / .8545) ** p; }; // складка ткани: острый гребень, широкая ложбина
const BUTTONS = [5.3, 4.74, 4.16, 3.56, 3.02];
// Как лежит ткань: сборка над ремнём, натяжение от пуговиц на пузе, заломы от подмышек, поперечные складки на пояснице
const crumpled = (a, y) => { const x = sin(a), rear = soft(.15, -.45, cos(a)), S = abs(x), w = noise(x * 2.1, y * 1.3, cos(a) * 2.1), w2 = noise(x * 5, y * 3, cos(a) * 5 + 4); let h = 0;
  h += .085 * soft(3.75, 2.95, y) * (ridge(a * 17 / (2 * PI) + .55 * w + .25 * (y - 3) * clamp(x * 4, -1, 1)) - .25) * (.55 + .45 * w2 + .3);
  if (rear < 1) { const X = S * Wide(y); for (const b of BUTTONS.slice(1, 4)) { const dy = y - b, r = hypot(X, dy); h += (1 - rear) * .052 * soft(.2, .5, X) * soft(1.75, .7, X) * bell((dy - .10 * X * sin(X * 2.2 + b)) / .085) * soft(.1, .3, r); } h += (1 - rear) * .06 * soft(.45, .8, S) * soft(3.9, 4.7, y) * soft(5.7, 5.2, y) * (ridge(1.5 * (y * .8 + X * .9) + .3 * w) - .3); }
  h += rear * (.07 * hill(y, 0, 3.75, 0, .62, 1) * soft(.95, .5, S) * (ridge(y * 2.3 + .5 * S * S + .35 * w) - .3) + .05 * soft(.35, .75, S) * hill(y, 0, 4.9, 0, .6, 1) * (ridge(1.4 * (y * .9 - S * 1.2) + .3 * w) - .3));
  return h + .02 * w + .012 * w2; };

// Рукав: ось от плеча к локтю и до закатанной манжеты. Там, где он выходит из рубашки, обе сетки ложатся на одну поверхность
const SLEEVE = [[.9, 5.62, -.1, .62], [1.6, 5.35, -.08, .71], [2.2, 5.0, -.1, .69], [2.75, 4.3, -.2, .63], [2.737, 3.838, .073, .57]], WELD = .55;
const sleeveD = (x, y, z) => { const X = abs(x); let d = 9; for (let i = 1; i < 4; i++) { const a = SLEEVE[i - 1], b = SLEEVE[i]; d = min(d, rod(X, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3])); } return d; };
const weld = d => { const h = max(0, 1 - abs(d) / WELD); return h * h * WELD * .25; };
const cloth = (a, y) => { const h = crumpled(a, y), p = torso(a, y, h), d = sleeveD(p.x, p.y, p.z); return h * (1 - .6 * soft(WELD, 0, abs(d))) + weld(d); };
// Заправлена: у ремня рубашка уже него, сразу над ним ложится напуском
const tuck = p => { const r = hypot(p.x, p.z), f = atan2(p.x, p.z), h = p.y - beltY(f) - .10, lim = belted(f) + (h > 0 ? .02 + 1.5 * h ** .8 : 0), k = lim - r; if (k > .25) return p; const n = min(r, lim) - (abs(k) < .2 ? (.2 - abs(k)) ** 2 / .8 : 0); p.x *= n / r; p.z *= n / r; return p; };
const belted = f => 1 / ((abs(sin(f)) / HIPS.x) ** 2.22 + (abs(cos(f)) / (cos(f) > 0 ? HIPS.front : HIPS.back)) ** 2.22) ** (1 / 2.22);
const bodyD = (x, y, z) => join(torsoD(x, y, z), sleeveD(x, y, z), WELD);

function makeShirt({ clay, wet, hang, joints, fine, rnd, pour }) {
  const near = fine > .5; // издалека строчек не видно, в игре их не лепим
  const more = (a, b) => round(a + b * fine), CL = KIND.cloth, shade = (c, k = 1) => p => blend(c, '#0c0a14', k * (.10 * soft(3.3, 2.8, p.y)));
  const body = p => { const a = soft(2.8, 3.8, p.y), b = soft(3.7, 5, p.y), g = .8 * soft(.2, 1.3, p.z) * hill(p.y, 0, 3.8, 0, .82, 1) * soft(2.75, 3.4, p.y), m = armShare(p), k = (1 - g) * (1 - m); return m > .01 ? ['chest', k * b, 'spine', k * (1 - b), p.x < 0 ? 'arm0' : 'arm1', m] : ['hips', (1 - a) * k, 'spine', a * (1 - b) * k, 'chest', a * b * k, 'belly', g]; };
  hang(p => { const q = body(p), j = throat(p); if (j) q.splice(0, 4, 'jaw', j, 'head', -j); return q; }); /* так высоко таза и поясницы в весах нет, их места свободны */ const nu = near ? more(44, 130) : 56, nv = near ? more(26, 84) : 34, lay = (a, y) => { const p = tuck(torso(a, y, cloth(a, y))), k = 1 - .3 * soft(5.92, 6.2, y) * soft(.45, .05, cos(a)); p.x *= k; p.z *= k; return p; }; // сзади и с боков горловина прячется внутрь шеи, иначе она чернеет над воротником
  { const deep = []; clay.add(net(nu, nv, (u, v) => { const a = u * 2 * PI - PI, y = mix(6.5, 2.5, v); deep.push(crumpled(a, y)); return lay(a, y); }), (p, i) => blend(shade(SHIRT)(p), '#0c0a14', .32 * soft(.01, -.035, deep[i])), null, CL); }
  hang(body);

  // Полоса ткани на рубашке: path(t) = [поворот, высота]
  const strip = (path, w, color, o, n = 16, h = .03, sides = 6) => clay.add(hose(Array.from({ length: n + 1 }, (_, i) => { const [a, y] = path(i / n); return tuck(torso(a, y, cloth(a, y) + o)); }), () => [w, h], { seg: near ? more(n, n) : round(n * .6), sides: near ? sides : 4, up: p => V(p.x, 0, p.z), flat: .5 }), color, null, CL);
  const stitch = (place, n, color, size = .042) => { if (near) for (let i = 0; i < n; i++) { const a = place((i + .2) / n), b = place((i + .74) / n); clay.add(hose([a, a.clone().lerp(b, .5), b], () => [size * .34, size * .34], { seg: 2, sides: 4 }), color, null, KIND.plain); } };

  // Планка. Между нижними пуговицами пузо тянет её в стороны, в щёлках видна майка
  const gap = y => { let g = 0; for (const [b, k] of [[3.86, 1], [4.45, .62], [3.29, .55]]) g = max(g, k * sqrt(max(0, 1 - ((y - b) / .2) ** 2))); return g; };
  const flap = (x, y, o) => { const p = front(x, y, crumpled(asin2(x, y), y)); tuck(p); p.x = x; p.z += o; return p; }, asin2 = (x, y) => Math.asin(clamp(pw(x / Wide(y), 1 / .85), -1, 1));
  { const prof = [[-.235, -.01], [-.225, .035], [-.19, .05], [-.06, .052], [.06, .052], [.17, .05], [.205, .035], [.215, -.01]], N = near ? more(26, 80) : 30; clay.add(net(prof.length - 1, N, (u, v, i) => { const y = mix(5.95, 2.62, v), [x, o] = prof[i]; return flap(x + (i > 4 ? -.075 * gap(y) * soft(3, 7, i) : 0), y, o); }), (p, i) => blend(shade(blend(SHIRT, '#ffffff', .035))(p), '#0c0a14', i % 8 === 0 || i % 8 === 7 ? .55 : 0), null, CL);
    for (const [b, k] of [[3.86, 1], [4.45, .62], [3.29, .55]]) { const h = .2 * sqrt(1 - .1); clay.add(net(6, 12, (u, v) => { const y = b + mix(h, -h, v), g = k * sqrt(max(0, 1 - ((y - b) / .2) ** 2)); return flap(.215 - .1 * g + u * .13 * g, y, .012 + .012 * sin(u * PI)); }), p => blend('#d9d6cd', '#0c0a14', .25), null, CL); }
    for (const s of [-1, 1]) stitch(t => { const y = mix(5.6, 2.8, t); return flap(s < 0 ? -.185 : .165 - .075 * gap(y), y, .058); }, more(18, 26), THREAD, .036); }
  const stiff = p => { const w = body(p); hang(() => w); }; // твёрдое идёт одним куском: пуговица не тянется вместе с тканью
  for (const y of BUTTONS) { stiff(flap(-.01, y, .06)); if (!near) { const p = flap(-.01, y, .066); wet.add(orb(.108, .108, .045, 10), '#77708a', at(p.x, p.y, p.z)); continue; } const p = flap(-.01, y, .058), tilt = atan2(Fore(y - .1) - Fore(y + .1), .2), prof = [[0, .03], [.05, .03], [.066, .034], [.078, .05], [.092, .052], [.104, .04], [.108, .016], [.1, 0]], m = at(p.x, p.y, p.z, -tilt * .9); wet.add(net(more(12, 16), prof.length - 1, (u, v, i, j) => V(cos(u * 2 * PI) * prof[j][0], sin(u * 2 * PI) * prof[j][0], prof[j][1])), '#77708a', m); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) wet.add(orb(.013, .013, .008, 6), '#17151c', at(a * .026, b * .026, .031).premultiply(m));
    if (fine > .6) for (const k of [-1, 1]) wet.add(hose([V(-.026, k * .026, .034), V(0, k * .026, .042), V(.026, k * .026, .034)], () => [.008, .008], { seg: 3, sides: 4 }), THREAD, m); }
  hang(body);

  // Спина: кокетка со строчкой, встречная складка, петелька
  { const yoke = t => [mix(PI * .57, PI * 1.43, t), 5.12 - .12 * sin(t * PI)], along = (t, o) => { const [a, y] = yoke(t); return torso(a, y, cloth(a, y) + o); }; strip(yoke, .05, blend(SHIRT, DARK, .35), .012, 26, .03); stitch(t => along(t, .045).add(V(0, .035, 0)), more(26, 30), THREAD, .036);
    for (const s of [-1, 1]) strip(t => [PI + s * mix(.115, .16, t), mix(5.0, 2.75, t)], .03, blend(SHIRT, DARK, .55), .012, 18, .026); const p = torso(PI, 5.0, .04); clay.add(hose([V(-.09, .1, .02), V(-.075, -.1, -.035), V(.075, -.1, -.035), V(.09, .1, .02)], () => [.035, .014], { seg: 9, sides: 5, flat: .4 }), blend(SHIRT, DARK, .35), at(p.x, p.y, p.z), CL); }
  // Боковые швы
  for (const s of [-1, 1]) strip(t => [s * PI / 2, mix(4.6, 2.7, t)], .02, blend(SHIRT, DARK, .6), .004, 14, .014, 5);

  // Карман, клапан со строчкой и расчёска
  { const at2 = (u, v, o) => { const y = mix(5.0, 4.16, v) - .1 * (1 - abs(u * 2 - 1)) * v, a = mix(.52, 1.02, u); return torso(a, y, o + .6 * crumpled(a, y)); }, edge = u => soft(0, .07, u) * soft(1, .93, u);
    clay.add(net(more(10, 14), more(10, 14), (u, v) => at2(u, v, .012 + .045 * edge(u) * soft(1, .94, v) + .035 * sin(u * PI) * soft(.9, .0, v))), blend(SHIRT, '#ffffff', .03), null, CL);
    stitch(t => t < .32 ? at2(.07, t / .32, .075) : t < .68 ? at2(.07 + (t - .32) / .36 * .86, .94, .075) : at2(.93, 1 - (t - .68) / .32, .075), more(20, 24), THREAD, .036); clay.add(hose([0, .25, .5, .75, 1].map(u => at2(u, .01, .06 + .03 * sin(u * PI))), t => [.075, .024], { seg: 12, sides: 6, up: p => V(p.x, 0, p.z), flat: .5 }), blend(SHIRT, DARK, .25), null, CL);
    const o = at2(.42, .12, .034), m = new T.Matrix4().makeRotationFromEuler(new T.Euler(-.12, .74, .16)).setPosition(o), horn = blend('#7a4526', '#2a1509', .15); stiff(o); wet.add(hose([V(-.07, -.16, 0), V(-.07, .2, 0), V(-.05, .37, 0)], t => [.05 * (t > .92 ? .7 : 1), .02], { seg: 8, sides: 8, up: () => V(0, 0, 1), flat: .4 }), horn, m); wet.add(hose([V(-.07, .36, 0), V(.0, .385, 0), V(.09, .36, 0)], () => [.035, .02], { seg: 5, sides: 6, up: () => V(0, 0, 1) }), horn, m); if (near) for (let i = 0; i < 9; i++) wet.add(new T.BoxGeometry(.13, .022, .02), horn, at(.035, .30 - i * .042, 0).premultiply(m)); else wet.add(new T.BoxGeometry(.13, .32, .02), horn, at(.035, .19, 0).premultiply(m)); hang(body); }
  return { stitch, body };
}

/* ---------- рукава с закатанными манжетами, воротник, шея ---------- */
const ARM = s => { const f = V(s * .05, -1, .25).normalize(), n = V(-s, 0, .1); n.addScaledVector(f, -n.dot(f)).normalize(); return { a: V(s * 1.5, 5.52, -.06), e: V(s * 2.75, 4.3, -.2), w: V(s * 2.72, 3.2, .45), f, n, curl: .8 }; };
const armShare = p => .42 * soft(1.15, 1.95, abs(p.x)) * soft(4.75, 5.5, p.y); // доля руки у рубашки возле плеча
// Кольца вокруг гладкой оси: точка, направление, две оси поперёк (up вперёд, side наружу)
const spineOf = (pts, n) => { const c = new T.CatmullRomCurve3(pts), out = []; for (let j = 0; j <= n; j++) { const t = j / n, o = c.getPointAt(t), d = c.getTangentAt(t), up = V(0, 0, 1); up.addScaledVector(d, -up.dot(d)).normalize(); out.push({ o, d, up, side: d.clone().cross(up).normalize(), t }); } out.long = c.getLength(); return out; };

function makeArms({ clay, wet, hang, joints, palms, fine, rnd, stitch, note }) {
  const more = (a, b) => round(a + b * fine), near = fine > .5, CL = KIND.cloth;
  both(s => { const i = s > 0 ? 1 : 0, { a, e, w, f, n, curl } = ARM(s), u1 = e.clone().sub(a).normalize(), d = w.clone().sub(e).normalize(), m = u1.clone().add(d).normalize(), q = V();
    joints['arm' + i] = ['chest', a]; joints['fore' + i] = ['arm' + i, e]; joints['hand' + i] = ['fore' + i, w];
    const byArm = p => { const k = soft(-.42, .42, q.copy(p).sub(e).dot(m)), h = soft(-.2, .1, q.copy(p).sub(w).dot(d)); return ['arm' + i, 1 - k, 'fore' + i, k * (1 - h), 'hand' + i, k * h]; };
    // У плеча рукав идёт за грудью ровно так же, как рубашка под ним, дальше всё больше за рукой
    const bySleeve = p => { const far = soft(1.55, 2.35, abs(p.x) - .35 * (p.y - 5.2)), own = max(armShare(p), far), k = soft(-.42, .42, q.copy(p).sub(e).dot(m)); return ['chest', 1 - own, 'arm' + i, own * (1 - k), 'fore' + i, own * k]; };
    const size = line(SLEEVE.map((p, k) => [k / 4, p[3]])), pts = SLEEVE.map(p => V(p[0] * s, p[1], p[2])), nv = near ? more(18, 62) : 20, nu = near ? more(16, 48) : 18, rows = spineOf(pts, nv), L = rows.long, lE = L * .73;
    // Складки: у локтя с внутренней стороны собраны гармошкой, снаружи натянуто; над манжетой набегают; под мышкой косые заломы
    const fold = (l, x, z, o) => { const w1 = noise(o.x * 2.2 + 3, o.y * 2.2, o.z * 2.2 + x), w2 = noise(o.x * 5 + z, o.y * 5, o.z * 5 + 8), inner = .5 + .5 * z, cr = L - l;
      return .13 * bell((l - lE) / .42) * (.25 + .75 * inner) * (ridge(l * 4.1 + .22 * x + .5 * w1) - .32) + .085 * soft(.75, .15, cr) * (ridge(l * 5.2 + .5 * x * z + .7 * w1) - .3) + .075 * bell((l - L * .36) / .42) * (.4 + .6 * inner) * (ridge(l * 2.6 + .75 * x + .4 * w1) - .3) + .05 * soft(.3, -.6, z) * bell((l - L * .5) / .8) * (ridge(l * 1.9 - 1.1 * x + .4 * w1) - .3) + .022 * w1 + .012 * w2; };
    const deep = [], tubeAt = (u, l, out = 0) => { const v = clamp(l / L) * nv, j = min(nv - 1, floor(v)), k = v - j, A = rows[j], B = rows[j + 1], o = A.o.clone().lerp(B.o, k), up = A.up.clone().lerp(B.up, k).normalize(), side = A.side.clone().lerp(B.side, k).normalize(), c = u * 2 * PI, x = cos(c), z = sin(c), t = l / L, tuck = soft(.34, .17, L - l), fo = fold(l, x, z, o) * (1 - tuck), r = mix(size(t), .515, tuck) + fo * soft(.1, .3, t); const p = o.addScaledVector(side, x * r).addScaledVector(up, z * r * 1.0), b = torsoD(p.x, p.y, p.z), dir = side.multiplyScalar(x).addScaledVector(up, z); deep.push(fo); return p.addScaledVector(dir, weld(b) + out); };
    let from = note(); hang(bySleeve); clay.add(net(nu, nv, (u, v) => tubeAt(u, v * L)), (p, k) => blend(SHIRT, '#0c0a14', .34 * soft(.0, -.045, deep[k])), null, CL);
    // Шов проймы: кантик и строчка рядом
    if (near) { const lS = L * .155, ring = Array.from({ length: 41 }, (_, k) => tubeAt(k / 40, lS + .05 * cos(k / 40 * 2 * PI), .008)).filter(p => torsoD(p.x, p.y, p.z) > -.04); const runs = []; for (const p of ring) { const r = runs.at(-1); if (r && r.at(-1).distanceTo(p) < .3) r.push(p); else runs.push([p]); } if (runs.length > 1 && runs[0][0].distanceTo(runs.at(-1).at(-1)) < .3) runs[0] = [...runs.pop(), ...runs[0]];
      for (const r of runs) if (r.length > 3) clay.add(hose(r, () => [.03, .016], { seg: r.length * 2, sides: 6, up: p => { const g = p.clone(), h = .02; return V(sleeveD(g.x + h, g.y, g.z) - sleeveD(g.x - h, g.y, g.z), sleeveD(g.x, g.y + h, g.z) - sleeveD(g.x, g.y - h, g.z), sleeveD(g.x, g.y, g.z + h) - sleeveD(g.x, g.y, g.z - h)).normalize(); } }), blend(SHIRT, DARK, .55), null, CL); }

    // Манжета закатана в два слоя: у каждого своя кромка
    const cuff = e.clone().lerp(w, .42), up = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), side = d.clone().cross(up).normalize(), wob = V(rnd() * 9, rnd() * 9, rnd() * 9);
    const prof = near ? [[-.1, .35], [.08, .43], [.22, .445], [.262, .462], [.268, .485], [.245, .505], [.19, .508], [.178, .53], [.205, .548], [.21, .57], [.185, .592], [.10, .605], [-.02, .612], [-.13, .605], [-.185, .592], [-.205, .57], [-.195, .545], [-.13, .52]] : [[-.05, .36], [.255, .46], [.25, .505], [.19, .53], [.19, .59], [0, .612], [-.18, .595], [-.19, .54]];
    hang(byArm); const cs = near ? more(20, 44) : 18; clay.add(net(cs, prof.length - 1, (u, v, _, j) => { const c = -u * 2 * PI, x = cos(c), z = sin(c), [l, r] = prof[j], w1 = noise(x * 1.6 + wob.x, z * 1.6, l * 1.5 + wob.y), w2 = noise(x * 3.4, z * 3.4 + wob.z, l * 6), hem = soft(.0, .2, abs(l)), k = r + .035 * w1 + .018 * w2 + .012 * bell((l + .02) / .05) * w2 * 2; return cuff.clone().addScaledVector(d, l + hem * (.05 * noise(x * 1.3, z * 1.3 + wob.x, 3) + .02 * x)).addScaledVector(side, x * k).addScaledVector(up, z * k); }), (p, k) => { const j = floor(k / (cs + 1)), inside = near ? j < 7 : j < 3; return blend(inside ? blend(SHIRT, '#ffffff', .10) : blend(SHIRT, '#ffffff', .045), '#0c0a14', j === 0 ? .85 : near ? [6, 7].includes(j) ? .5 : j === prof.length - 1 ? .55 : 0 : j === 2 ? .3 : 0); }, null, CL);
    if (near) stitch(t => { const c = t * 2 * PI, x = cos(c), z = sin(c), l = .13, w1 = noise(x * 1.6 + wob.x, z * 1.6, l * 1.5 + wob.y), k = .607 + .035 * w1 + .018 * noise(x * 3.4, z * 3.4 + wob.z, l * 6); return cuff.clone().addScaledVector(d, l + soft(.0, .2, l) * (.05 * noise(x * 1.3, z * 1.3 + wob.x, 3) + .02 * x)).addScaledVector(side, x * k).addScaledVector(up, z * k); }, 44, THREAD, .034);

    from = note(from, .35, 1); // рукав закрывает рубашку вполсилы: руки ведь поднимаются
    // Кисть лепит dedy-kisti.js, отсюда только место, толщина и кости пальцев
    const byFinger = p => { const y = q.copy(p).sub(w).dot(f), g = soft(.46, .74, y), t = soft(.95, 1.2, y); return ['hand' + i, 1 - g, 'grip' + i, g * (1 - t), 'tips' + i, g * t]; };
    joints['grip' + i] = ['hand' + i, w.clone().addScaledVector(f, .6)]; joints['tips' + i] = ['grip' + i, w.clone().addScaledVector(f, 1.08).addScaledVector(n, curl * .25)]; palms[i] = { f: f.clone(), n: n.clone(), side: f.clone().cross(n).normalize() };
    makeHand({ clay, wet, s, e, w, f, n, curl, fine, fat: 1.18, skin: TONE.skin, deep: TONE.deep, blush: TONE.blush, rnd, hang, arm: byArm, fingers: byFinger, ring: s < 0 }); note(from, 0, 0); // у кистей тени уже свои
  });
}

function makeCollar({ clay, hang, fine, stitch, body, note }) {
  const more = (a, b) => round(a + b * fine), CL = KIND.cloth, mirror = list => [...list.slice(1).reverse().map(([x, y, z]) => V(-x, y, z)), ...list.map(([x, y, z]) => V(x, y, z))];
  const byNeck = p => { const a = .55 * soft(5.9, 6.6, p.y), m = armShare(p) * (1 - a); return a > 0 ? ['chest', 1 - a - m, 'neck', a, p.x < 0 ? 'arm0' : 'arm1', m] : body(p); }; // концы лежат на груди и идут за ней, а у плеч воротник идёт за рукой ровно так же, как рубашка под ним
  // Шея: видно её только сзади и сбоку, между складкой затылка и воротником. Спереди под бородой это горло (throat)
  hang(p => { const a = soft(5.9, 6.6, p.y), b = soft(6.4, 7.1, p.y), j = throat(p); return ['chest', 1 - a, 'neck', a * (1 - b), 'head', a * b - j, 'jaw', j]; });
  // Книзу чуть шире и под воротником сразу внутрь рубашки. Сзади две складки кожи
  const ROWS = [6.8, 6.7, 6.63, 6.57, 6.5, 6.43, 6.37, 6.31, 6.22, 6.13, 6.04, 5.95, 5.86, 5.7, 5.5], rear = c => soft(.35, -.25, c), crease = (y, x) => bell((y - 6.60 + .05 * x * x) / .035) + .8 * bell((y - 6.36 + .04 * x * x) / .035), stem = line([[5.5, .78], [5.86, .86], [5.95, .97], [6.04, 1.045], [6.13, 1.05], [6.31, 1.02], [6.6, 1], [6.8, .98]]);
  const neck = (a, y) => { const x = sin(a), c = cos(a), r = rear(c), k = (1 + .02 * noise(x * 2, y * 4, c * 2)) * (1 + r * (stem(y) - 1)) - .028 * r * crease(y, x); return V(x * 1.3 * k, y, (c > 0 ? .95 : 1.36) * c * k - .08); };
  let from = note(); clay.add(net(more(18, 30), ROWS.length - 1, (u, v, _, j) => neck(u * 2 * PI - PI, ROWS[j])), p => blend(blend(TONE.skin, TONE.blush, .22), TONE.deep, mix(.35, .08 + .3 * clamp(crease(p.y, p.x / 1.3)) + .2 * soft(6.25, 5.95, p.y) + .34 * soft(6.5, 6.78, p.y), soft(.92, .6, p.z + .08))), null, KIND.skin); note(from, 1, .5); // голова наклоняется и открывает шею: тень на ней вполсилы
  // Воротник: сгиб сверху, край лежит на плечах и груди, концы спереди острые
  const F = new T.CatmullRomCurve3(mirror([[0, 6.24, -1.70], [.95, 6.27, -1.40], [1.52, 6.32, -.35], [1.44, 6.2, .42], [1.08, 6.0, .98], [.6, 5.80, 1.30], [.25, 5.66, 1.42]])), D = new T.CatmullRomCurve3(mirror([[0, 5.80, -1.72], [1.05, 5.84, -1.45], [1.86, 5.84, -.3], [1.78, 5.62, .68], [1.44, 5.34, 1.30], [1.08, 5.04, 1.62], [.92, 4.86, 1.74]]));
  const lay = (p, gap) => { for (let i = 0; i < 6; i++) { const e = .03, d = bodyD(p.x, p.y, p.z); if (d > gap) break; const g = V(bodyD(p.x + e, p.y, p.z) - bodyD(p.x - e, p.y, p.z), bodyD(p.x, p.y + e, p.z) - bodyD(p.x, p.y - e, p.z), bodyD(p.x, p.y, p.z + e) - bodyD(p.x, p.y, p.z - e)); const l = g.length() || 1; p.addScaledVector(g, (gap - d) / l * .9 / 1); } return p; }; // край не тонет в рубашке
  const sink = (p, d1, k = 1) => { for (let i = 0; i < 5; i++) { const e = .03, d = bodyD(p.x, p.y, p.z) - d1; if (d <= 0) break; const g = V(bodyD(p.x + e, p.y, p.z) - bodyD(p.x - e, p.y, p.z), bodyD(p.x, p.y + e, p.z) - bodyD(p.x, p.y - e, p.z), bodyD(p.x, p.y, p.z + e) - bodyD(p.x, p.y, p.z - e)); p.addScaledVector(g, -d * k / (g.length() || 1)); if (k < 1) break; } return p; }; // к рубашке: не дальше d1 от неё, k: насколько
  const nu = more(30, 70), outer = (t, v) => { const a = F.getPoint(t), b = D.getPoint(t), c = a.clone().lerp(b, v), out = V(c.x, 0, c.z).normalize(); c.addScaledVector(out, .07 * sin(v * PI)); c.y += .03 * sin(v * PI); return sink(lay(c, .048 + .010 * noise(t * 9, v * 2, 5)), .075, .92 * soft(.15, 1, v)); }; // край лежит на рубашке
  const rows = [[0, -.52], [0, -.3], [0, -.05], [0, .02], [.08, 1], [.3, 1], [.52, 1], [.74, 1], [.92, 1], [.985, 1], [1.0, .6], [.985, .15], [.95, 0], [.9, 0]];
  // Изнутри сзади и с боков воротник сходится к шее (seat), а снизу край садится в рубашку (sink): щелей нет ни сверху, ни снизу
  const seat = (p, y, k) => { const q = neck(atan2(p.x / 1.3, (p.z + .08) / (p.z > -.08 ? .95 : 1.36)), y); return p.lerp(q, k); };
  hang(byNeck); clay.add(flip(net(nu, rows.length - 1, (u, _, i, j) => { const t = u, [v, o] = rows[j], a = F.getPoint(t), inn = V(a.x, 0, a.z).normalize(); if (j < 4) { const side = soft(.6, .1, a.z), low = [6.0, 6.03][j]; a.addScaledVector(inn, -.075 + .02 * (j === 3)).add(V(0, mix(o, [-.3, -.2, -.07, .02][j], side), 0)); return j < 2 ? seat(a, low, side * [1.06, .55][j]) : a; } if (j > 11) return sink(outer(t, v), [-.02, -.08][j - 12]); const p = outer(t, v), n = V(p.x, .5 * hypot(p.x, p.z), p.z).normalize(); return p.addScaledVector(n, .05 * (o - .5)); })), (p, k) => { const j = floor(k / (nu + 1)); return blend(blend(SHIRT, '#ffffff', .05), '#0c0a14', j < 2 ? .5 : j >= 11 ? .5 : 0); }, null, CL);
  stitch(t => { const p = outer(mix(.012, .988, t), .87); return p.addScaledVector(V(p.x, .5 * hypot(p.x, p.z), p.z).normalize(), .03); }, 74, THREAD, .034);
}

/* ---------- брюки одной сеткой, ремень, карманы, газета ---------- */
const PANTS = '#6a5340', PDARK = '#2c2018', PTHREAD = '#b89a72', RIB = .128; // RIB: ширина рубчика вельвета
const LEG = [[.8, 2.45, .02, .86], [.88, 1.7, .03, .81], [.94, 1.05, -.02, .72], [.97, .52, -.12, .55]], legX = line([[.5, .97], [1.05, .94], [1.7, .88], [2.45, .8]]), legR = line([[.4, .62], [.7, .66], [1.35, .78], [2.3, .88], [2.9, 1.0]]);
const HIPS = { x: 1.79, front: 1.53, back: 1.40 };
const waist = (a, o = 0) => { const s = sin(a), c = cos(a); return V(pw(s, .9) * (HIPS.x + o), 0, pw(c, .9) * ((c > 0 ? HIPS.front : HIPS.back) + o) + .02); };
const pantsBase = (x, y, z) => { const X = abs(x), Z = z - .02, dn = max(0, 2.42 - y) / .80; let d = (((X / HIPS.x) ** 2.22 + (abs(Z) / (Z > 0 ? HIPS.front : HIPS.back)) ** 2.22 + dn ** 2.22) ** (1 / 2.22) - 1) * 1.35;
  if (z < .2) { d = join(d, ell(X, y, z, .76, 2.08, -.74, .76, .62, .74), .3); if (X < .3) d += .09 * bell(X / .10) * soft(-.5, -1.05, z) * hill(y, 0, 2.02, 0, .42, 1); }
  let l = 9; for (let i = 1; i < 4; i++) { const a = LEG[i - 1], b = LEG[i]; l = min(l, rod(X, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3])); } return join(d, l, .32); };
const around = (x, y, z) => atan2(z - .02, abs(x) - legX(y)); // угол вокруг ноги: 0 наружный шов, PI шаговый
// Заломы: [угол вокруг ноги, высота, наклон, полдлины, ширина, высота гребня]. PI/2 спереди, -PI/2 сзади. Под гребнем ложбина
const DRAPE = [[1.5, 1.07, .16, .62, .085, .10], [2.1, 1.22, -.30, .46, .08, .07], [.55, 1.06, .34, .46, .08, .085], [-.25, .84, -.12, .5, .085, .10], [-1.35, .88, .18, .6, .085, .115], [-1.95, 1.10, -.36, .5, .08, .085], [2.95, .92, .22, .5, .08, .08],
  [-1.6, 1.36, .22, .5, .07, .085], [-1.3, 1.55, -.32, .46, .07, .07], [-2.3, 1.50, .55, .42, .07, .06], [1.15, 1.22, .42, .42, .08, .05], [2.0, 1.27, -.46, .4, .08, .045], [2.3, 1.72, -.75, .5, .09, .055], [1.75, 1.92, -.62, .62, .10, .05], [-2.2, 1.70, .5, .5, .08, .055], [-.9, 1.68, .12, .5, .08, .05], [.1, 1.45, .3, .4, .09, .035]];
let FOLD = 1; // издалека заломы шире и мягче: редкая сетка узкие превращает в чёрные бусины
const creased = (x, y, z) => { const l = x < 0 ? 1 : 0, f = around(x, y, z), r = max(.3, legR(y)), w1 = noise(x * 2.1 + 5, y * 2.1, z * 2.1), w2 = noise(x * 4.7, y * 4.7 + 3, z * 4.7); let h = 0;
  if (y < 2.4) for (let k = 0; k < DRAPE.length; k++) { const [f0, y0, tilt, half, w0, up] = DRAPE[k], w = w0 * FOLD, dy = y - y0 - l * .05 * ((k * 7) % 5 - 2); if (abs(dy) > .7) continue; let df = f - f0 - l * .16 * ((k * 3) % 5 - 2) * .5; if (df > PI) df -= 2 * PI; else if (df < -PI) df += 2 * PI; const a = df * r, along = a * cos(tilt) + dy * sin(tilt), e = abs(along) / half; if (e > 1.25) continue; const q = (dy * cos(tilt) - a * sin(tilt) + .07 * w1 + .10 * along * along) / w; h += up * soft(1.25, .35, e) * (exp(-q * q) - .62 * exp(-((q + 1.45) ** 2) / 1.3)); }
  h += .035 * soft(2.35, 2.7, y) * (ridge(atan2(x, z) * 17 / (2 * PI) + .6 * w1) - .3); // собрано под ремнём
  const yh = .60 + .30 * soft(-.2, 1, sin(f)); return h * soft(yh, yh + .2, y) + .024 * w1 + .010 * w2; };
// Отворот: вокруг своей оси, спереди лежит на ботинке и потому выше. hem: штанина не шире его горла и напускается сверху
const CUFF = { x: .97, z: -.10 }, lift = c => .40 + .27 * soft(-.2, 1, c), end = (x, z) => { const a = abs(x) - CUFF.x, b = z - CUFF.z; return lift(b / max(hypot(a, b), .01)) + .12; }; // end: где штанина кончается, внутри отворота
const hem = (x, y, z) => { const a = abs(x) - CUFF.x, b = z - CUFF.z, r = hypot(a, b); return r - .635 - 1.3 * max(0, y - lift(b / max(r, .01)) - .24); };
const pants = (x, y, z) => { let d = pantsBase(x, y, z); if (abs(d) < .3) { d -= creased(x, y, z); if (y < 1.2) d = smax(d, hem(x, y, z), .06); } return max(d, (y < 1.2 ? end(x, z) : .52) - y, y - 2.9); };
// Точка на брюках: луч снаружи внутрь
// Карман плотный: лежит ровно поверх складок
const flatBack = (x, y, o) => { let z = -3; for (let i = 0; i < 40; i++) { const d = pantsBase(x, y, z); z += d * .7; if (abs(d) < 1e-3) break; } return V(x, y, z - o); };
const onPants = (ox, oy, oz, dx, dy, dz, out = 0) => { let t = 0; for (let i = 0; i < 50; i++) { const d = pants(ox + dx * t, oy + dy * t, oz + dz * t); t += d * .7; if (abs(d) < 1e-3) break; } const p = V(ox + dx * t, oy + dy * t, oz + dz * t); return out ? p.addScaledVector(pantsUp(p), out) : p; };
const pantsUp = p => { const e = .035, { x, y, z } = p; return V(pants(x + e, y, z) - pants(x - e, y, z), pants(x, y + e, z) - pants(x, y - e, z), pants(x, y, z + e) - pants(x, y, z - e)).normalize(); };
const ribAt = p => 1 + abs(around(p.x, p.y, p.z)) * legR(p.y) / RIB;
const beltY = a => 2.76 - .13 * cos(a);

// Сетка g как подложка: over(p, k) ставит точку над ней (k от 0 край утоплен до 1 не ниже ткани), bind берёт веса ткани под точкой
function stick(g, by, cell) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, box = new Map(), key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791, own = new Array(P.length / 3), fl = x => floor(x / cell);
  for (let t = 0; t < I.length; t += 3) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const c = P[I[t + k] * 3 + a]; lo[a] = min(lo[a], c); hi[a] = max(hi[a], c); } for (let x = fl(lo[0]); x <= fl(hi[0]); x++) for (let y = fl(lo[1]); y <= fl(hi[1]); y++) for (let z = fl(lo[2]); z <= fl(hi[2]); z++) { const q = key(x, y, z), l = box.get(q); if (l) l.push(t); else box.set(q, [t]); } }
  const A = V(), B = V(), C = V(), tri = new T.Triangle(A, B, C), q = V(), w = V(), n = V(), best = { p: V(), n: V(), i: [0, 0, 0], w: [1, 0, 0] };
  const near = p => { let d = 1e9; for (let r = 1; r < 5 && d > 1e8; r++) for (let x = fl(p.x) - r; x <= fl(p.x) + r; x++) for (let y = fl(p.y) - r; y <= fl(p.y) + r; y++) for (let z = fl(p.z) - r; z <= fl(p.z) + r; z++) for (const t of box.get(key(x, y, z)) ?? []) { const i = I[t], j = I[t + 1], k = I[t + 2]; A.fromArray(P, i * 3); B.fromArray(P, j * 3); C.fromArray(P, k * 3); tri.closestPointToPoint(p, q); const e = q.distanceToSquared(p); if (e < d) { d = e; best.p.copy(q); tri.getBarycoord(q, w); best.i = [i, j, k]; best.w = [w.x, w.y, w.z]; } }
    best.n.set(0, 0, 0); best.i.forEach((i, k) => best.n.addScaledVector(n.fromArray(N, i * 3), best.w[k])); best.n.normalize(); return best; };
  return { over: (p, k) => { const b = near(p), h = p.clone().sub(b.p).dot(b.n); return b.p.clone().addScaledVector(b.n, mix(-.012, max(h, .02), k)); },
    bind: p => { const b = near(p), sum = {}; b.i.forEach((i, k) => { const l = own[i] ??= by(V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); for (let j = 0; j < l.length; j += 2) sum[l[j]] = (sum[l[j]] ?? 0) + l[j + 1] * max(0, b.w[k]); }); return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 4).flat(); } };
}

function makePants({ clay, wet, hang, fine, rnd, stitch, note }) {
  const more = (a, b) => round(a + b * fine), near = fine > .5; FOLD = near ? 1 : 1.75; const CORD = p => [KIND.cord, ribAt(p)];
  const byPants = p => { const X = abs(p.x), rear = soft(0, -.9, p.z), leg = soft(2.62 - .60 * rear, 1.78 - .60 * rear, p.y - .10 * soft(0, .9, p.z)) * mix(mix(.2, 1, soft(.0, .5, X)), 1, soft(2.0, 1.6, p.y)), k = soft(1.78, .96, p.y), i = p.x < 0 ? 0 : 1, o = .5 * soft(.42, 0, X) * soft(1.1, 1.5, p.y); return ['hips', 1 - leg, 'leg' + i, leg * (1 - k) * (1 - o), 'shin' + i, leg * k * (1 - o), 'leg' + (1 - i), leg * o]; }; // o: в паху тянут обе ноги, ниже каждая свою штанину
  const paint = p => { const h = creased(p.x, p.y, p.z), knee = hill(p.y, 0, 1.4, 0, .34, 1) * soft(.3, .8, p.z), seat = hill(abs(p.x), p.y, .78, 2.05, .5, .4) * soft(-.8, -1.3, p.z); return blend(blend(PANTS, '#0f0a07', .26 * soft(.01, -.07, h) + .2 * soft(2.35, 2.75, p.y)), '#a08767', .30 * knee + .24 * seat + .18 * soft(.03, .08, h)); };
  hang(byPants); const cell = near ? .056 / sqrt(fine) : .15; const skinOf = sculpt(pants, [-2.05, .3, -1.85], [2.05, 3.05, 1.9], cell, { relax: near ? 3 : 2, eps: near ? .02 : .05, keep: (x, y, z) => y < 2.86 && (y > 1.2 || y > end(x, z) + .02) }), rest = stick(skinOf, byPants, near ? .13 : .3); clay.add(skinOf, paint, null, CORD);
  hang(rest.bind); // карманы, швы и строчки едут вместе с той тканью, на которой лежат

  // Линия по брюкам: точки в мире, лежит на ткани
  const seam = (pts, w, color, o = .006, seg = 14) => clay.add(hose(pts, () => [w, w * .7], { seg: more(5, seg), sides: near ? 6 : 4, up: pantsUp }), color, null, KIND.plain), ahead = (x, y, o) => onPants(x, y, 3, 0, 0, -1, o), behind = (x, y, o) => onPants(x, y, -3, 0, 0, 1, o), out = (s, y, z, o) => onPants(s * 3, y, z, -s, 0, 0, o);
  if (near) { seam([2.5, 2.3, 2.1, 1.95, 1.84].map(y => ahead(0, y, .004)), .014, PDARK); seam([2.6, 2.4, 2.2, 2.0, 1.86].map(y => behind(0, y, .004)), .014, PDARK); both(s => seam([2.55, 2.3, 2.05, 1.8, 1.55, 1.3, 1.1, .95, .8, .68].map(y => out(s, y, .0, .002)), .011, blend(PANTS, PDARK, .75), 0, 40));
    stitch(t => t < .7 ? ahead(.19, mix(2.5, 2.08, t / .7), .012) : ahead(.19 * cos((t - .7) / .3 * PI / 2), 2.08 - .17 * sin((t - .7) / .3 * PI / 2), .012), 15, PTHREAD, .036); }
  // Косые карманы спереди и накладные сзади
  both(s => { const line2 = (t, o, k = 0) => { const x = mix(.96, 1.36, t) - k, y = mix(2.44, 1.98, t) - k * .75; return ahead(s * x, y, o); }; clay.add(hose([0, .25, .5, .75, 1].map(t => line2(t, .012)), () => [.034, .026], { seg: more(5, 9), sides: near ? 8 : 5, up: pantsUp }), blend(PANTS, PDARK, .5), null, KIND.plain); stitch(t => line2(t, .012, .075), 13, PTHREAD, .036);
    const cx = s * .74, half = .36, back = (u, v, o) => { const x = cx + mix(-half, half, u), y = mix(2.30, 1.66, v) - .1 * (1 - abs(u * 2 - 1)) * v; return rest.over(flatBack(x, y, o), soft(0, .10, min(u, 1 - u)) * soft(1, .92, v)); }, e = u => soft(0, .08, u) * soft(1, .92, u), nu = more(8, 12), g = net(nu, more(8, 12), (u, v) => { const k = (s > 0 ? .125 : .025) * sin(u * PI) * soft(s > 0 ? .75 : .5, 0, v); return back(1 - u, v, .012 + (near ? 0 : .025) + .05 * e(u) * soft(1, .94, v) + k); });
    clay.add(g, p => blend(PANTS, '#0f0a07', .10), null, p => [KIND.cord, 20 + (p.x - cx) / RIB]); stitch(t => t < .32 ? back(.08, t / .32, .058) : t < .68 ? back(.08 + (t - .32) / .36 * .84, .93, .058) : back(.92, 1 - (t - .68) / .32, .058), 25, PTHREAD, .036);
    clay.add(hose([0, .25, .5, .75, 1].map(u => back(u, .0, .055 + (s > 0 ? .125 : .025) * sin(u * PI))), () => [.03, .02], { seg: more(4, 9), sides: 6, up: p => V(0, 0, -1) }), blend(PANTS, PDARK, .35), null, KIND.plain);
    { const b = back(.5, .13, (s > 0 ? .188 : .078) + (near ? 0 : .03)), whole = rest.bind(b); hang(() => whole); wet.add(orb(.052, .052, .022, more(6, 8)), '#2a1c14', at(b.x, b.y, b.z)); hang(rest.bind); }
  });
  both(s => { const c = V(s * CUFF.x, 0, CUFF.z), i = s > 0 ? 1 : 0, prof = near ? [[.06, .44], [-.02, .57], [-.045, .61], [-.045, .655], [.0, .69], [.10, .705], [.20, .70], [.25, .685], [.265, .655], [.24, .47]] : [[.02, .46], [-.045, .64], [.05, .70], [.24, .69], [.22, .45]], nu = near ? more(16, 40) : 18, wob = rnd() * 9;
    hang(p => { const k = soft(.35, .7, p.y); return ['shin' + i, .55 + .45 * k, 'foot' + i, .45 * (1 - k)]; }); clay.add(net(nu, prof.length - 1, (u, v, _, j) => { const a = -u * 2 * PI, x = sin(a), z = cos(a), [l, r] = prof[j], w1 = noise(x * 1.5 + wob, z * 1.5, 2 * s), w2 = noise(x * 3.3, z * 3.3 + wob, l * 7), k = r + .05 * w1 + .02 * w2; return V(c.x + x * k, lift(z) + l + .05 * w1, c.z + z * k * (z > 0 ? .94 : .97)); }), (p, k) => { const j = floor(k / (nu + 1)); return blend(blend(PANTS, '#a08767', .22), '#0f0a07', j <= 1 ? .7 : j === prof.length - 1 ? .5 : 0); }, null, CORD); });

  /* ремень */
  hang(only1('hips')); const BELT = '#38220f', bw = .155, bt = .05, ring = (a, h, o) => { const p = waist(a, .05 + o); p.y = beltY(a) + h; return p; };
  { const prof = near ? [[-bw + .01, -.03], [-bw, .02], [-bw + .015, .045], [-bw + .05, bt], [0, bt + .004], [bw - .05, bt], [bw - .015, .045], [bw, .02], [bw - .01, -.03]] : [[-bw, -.03], [-bw + .02, bt], [bw - .02, bt], [bw, -.03]], nu = near ? more(30, 90) : 32; clay.add(net(nu, prof.length - 1, (u, v, _, j) => { const a = u * 2 * PI, [h, o] = prof[prof.length - 1 - j]; return ring(a, h + .012 * noise(sin(a) * 3, cos(a) * 3, 1), o + .008 * noise(sin(a) * 4, cos(a) * 4, 7)); }), (p, k) => { const j = floor(k / (nu + 1)); return blend(BELT, '#000000', j === 0 || j === prof.length - 1 ? .6 : near && (j === 2 || j === 6) ? .25 : 0); }, null, () => [KIND.leather, .55]);
    if (near) for (const h of [-1, 1]) stitch(t => ring(t * 2 * PI, h * (bw - .035), bt + .004), 110, '#8a6a43', .026);
    // Конец ремня: лежит сверху, с дырками, дальше шлёвки
    const tail = more(8, 14); clay.add(flip(net(tail, 4, (u, v, i) => { const a = mix(-.12, -.62, u), h = mix(1, -1, v), w = bw * (u > .86 ? sqrt(max(.02, 1 - ((u - .86) / .14) ** 2)) : 1) * .97; return ring(a, h * w, bt + .035 - .05 * max(0, abs(h) * 2 - 1) - (u > .96 ? .03 : 0)); })), blend(BELT, '#8a5a2c', .12), null, () => [KIND.leather, .6]); if (near) for (let k = 0; k < 4; k++) { const p = ring(-.24 - k * .085, 0, bt + .034); wet.add(orb(.017, .017, .006, 8), '#0b0704', at(p.x, p.y, p.z, 0, -.24 - k * .085)); }
    const loop = a => { const pts = [[-bw - .045, .0], [-bw - .03, bt + .02], [0, bt + .035], [bw + .03, bt + .02], [bw + .045, .0]].map(([h, o]) => ring(a, h, o)); clay.add(hose(pts, () => [.062, .02], { seg: more(5, 8), sides: 8, up: p => V(p.x, 0, p.z), flat: .55 }), blend(PANTS, '#a08767', .2), null, p => [KIND.cord, 30 + (atan2(p.x, p.z) - a) * 1.7 / RIB]); }; for (const a of [-.78, .62, -1.95, 1.95, PI]) loop(a); }
  // Пряжка: рамка и язычок
  { const m = new T.Matrix4().makeTranslation(0, beltY(0), waist(0).z + .05 + bt).multiply(at(0, 0, 0, .0)), fr = [[-.2, -.21], [.2, -.21], [.2, .21], [-.2, .21]], N = near ? 48 : 16, path = t => { const a = t * 2 * PI, c = cos(a), s = sin(a); return V(pw(c, .45) * .205, pw(s, .45) * .20, .03); };
    const sides = near ? 10 : 5; wet.add(net(N, sides, (u, v) => { const o = path(1 - u), n = V(o.x, o.y, 0).normalize(), b = v * 2 * PI; return o.addScaledVector(n, cos(b) * .032).add(V(0, 0, sin(b) * .026)); }), '#b08a3e', m); wet.add(hose([V(.17, 0, .05), V(0, .004, .066), V(-.19, 0, .062)], t => [.022 * (1 - .35 * t), .018], { seg: 6, sides: 7, up: () => V(0, 0, 1) }), '#c79e4d', m); }

  // Свёрнутая газета в заднем кармане: торчит наружу, поверх ремня. Идёт за тазом, а не за ногой, иначе на бегу бьёт в спину
  { const from = note?.(); hang(only1('hips')); const base = V(.75, 1.96, -1.20), dir = V(.10, 1, -.48).normalize(), side = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), up = side.clone().cross(dir), len = 1.38, R = .17, nu = more(12, 26);
    // Высоты рядов: снизу ровный кружок, дальше бумага. Издалека строчки реже
    const rows = near ? [.24, .24, .26, ...Array.from({ length: 54 }, (_, i) => .26 + (i + 1) / 54 * (len - .26))] : [.24, .24, .27, ...Array.from({ length: 15 }, (_, i) => .306 + i * .046), 1.02, 1.045, 1.15, 1.175, len], nv = rows.length - 1, fat = j => j ? j === 1 ? .9 : 1 : 0;
    clay.add(flip(net(nu, nv, (u, v) => { const j = round(v * nv), a = u * 2 * PI, k = (R * (1 + .06 * noise(cos(a) * 1.4, sin(a) * 1.4, rows[j] * 2.2)) + .014 * soft(.0, .04, u) * soft(.1, .05, u)) * fat(j); return base.clone().addScaledVector(dir, rows[j]).addScaledVector(side, cos(a) * k * 1.08).addScaledVector(up, -sin(a) * k * .9); })), (p, k) => { const j = floor(k / (nu + 1)), i = k % (nu + 1), y = rows[j]; if (!near) return y > 1.03 && y < 1.16 ? (i % 4 ? '#4f4b46' : '#a39d90') : y > .1 && y < 1 && j % 2 && i % 4 ? '#a7a296' : '#efe9da'; const head = y > 1.03 && y < 1.18, gap = y > 1.26 || y < .15 || y > .98 && y < 1.03, ink2 = !gap && (head ? i % 6 > 0 : j % 3 === 0 && i % 9 > 0 && hash(i, j, 4) > -.75); return ink2 ? (head ? '#4c4a47' : '#8f8b83') : '#e4decf'; }, null, KIND.plain);
    // Торец: видны слои
    const top = base.clone().addScaledVector(dir, len), turns = near ? 3 : 1, M = near ? 60 : 12; clay.add(flip(net(M, 1, (u, v) => { const a = u * turns * 2 * PI, k = R * (1 - .85 * u) - v * R * .22; return top.clone().addScaledVector(side, cos(a) * k * 1.06).addScaledVector(up, -sin(a) * k * .88).addScaledVector(dir, v * -.05); })), (p, k) => k > M ? '#6f6a60' : '#f3eddf', null, KIND.plain); clay.add(flip(net(nu, 1, (u, v) => { const a = u * 2 * PI, k = v ? 0 : R * .97; return top.clone().addScaledVector(side, cos(a) * k).addScaledVector(up, -sin(a) * k * .85).addScaledVector(dir, -.006); })), '#a39d8f', null, KIND.plain); if (from) note(from, .7, .45); }
}
const only1 = name => () => [name, 1];

/* ---------- ботинки: подошва с рантом и каблуком, верх полем, язычок, люверсы, шнурки ---------- */
const BOOT = '#3a241a', BDARK = '#120b08', LACE = '#cdbf9f';
// Свои оси: x наружу, y вверх, z к носку. Контур подошвы: внутренняя сторона прямее
const SOLE = [[0, -.76], [.27, -.70], [.42, -.48], [.44, -.12], [.45, .22], [.55, .62], [.60, .95], [.50, 1.24], [.24, 1.41], [-.04, 1.44], [-.32, 1.36], [-.49, 1.12], [-.51, .78], [-.43, .38], [-.38, .05], [-.41, -.22], [-.41, -.48], [-.27, -.70]];
const bootD = (x, y, z) => {
  let d = join(ell(x, y, z, 0, .37, -.28, .42, .40, .46), rod(x, y, z, 0, .55, -.14, 0, 1.1, -.10, .37, .38), .2);
  d = join(d, rod(x, y, z, .01, .46, -.05, .02, .33, .78, .42, .34), .25); d = join(d, ell(x, y, z, .03, .28, .88, .57, .335, .54), .22);
  d = join(d, ell(x, y, z, .32, .24, .66, .24, .20, .34), .15); // косточка: стоптан наружу
  return d; };
const capLine = x => 1.10 - .42 * (x - .03) ** 2; // край носка
const bootLook = (x, y, z) => { const up = soft(.34, .5, y), X = abs(x - .02), w1 = noise(x * 3, y * 3, z * 3 + 4); let h = 0;
  h += .020 * soft(-.012, .012, z - capLine(x)); // накладной носок
  h += .018 * soft(.010, -.010, z + .30 + .12 * (y - .3)); // задник
  h += .016 * soft(.010, -.010, z - (.80 - .62 * soft(.12, .42, X) - .5 * (y - .5))) * soft(-.32, -.26, z); // берцы поверх союзки
  h -= .055 * soft(.135, .10, X) * soft(.34, .40, z) * soft(.88, .82, z) * up; // прорезь под шнурки
  h += .028 * bell((z - .96) / .10) * soft(.38, .55, y) * (ridge(z * 9.5 + .25 * sin(x * 7) + .5 * w1) - .35); // заломы там, где гнётся стопа
  return h + .010 * w1; };
const boot = (x, y, z) => { const d = bootD(x, y, z); return max(abs(d) < .2 ? d - bootLook(x, y, z) : d, .17 - y, y - .98); };

function makeBoots({ clay, wet, hang, fine, rnd, near = fine > .5 }) {
  const more = (a, b) => round(a + b * fine), out = new T.CatmullRomCurve3(SOLE.map(([x, z]) => V(x, 0, z)), true), nu = near ? 96 : 24, edge = Array.from({ length: nu + 1 }, (_, i) => { const t = i / nu, p = out.getPointAt(t % 1), d = out.getTangentAt(t % 1); return [p, V(d.z, 0, -d.x)]; });
  if (edge[round(nu * .25)][1].x < 0) for (const e of edge) e[1].negate();
  const cell = near ? .042 / sqrt(fine) : .115, upper = sculpt(boot, [-.75, .1, -.95], [.85, 1.1, 1.6], cell, { relax: near ? 3 : 2, eps: near ? .012 : .05, keep: (x, y, z) => y > .18 && y < .95 });
  const top = (x, z, o = 0) => { let y = 1.3; for (let i = 0; i < 40; i++) { const d = max(boot(x, y, z), 0); y -= d * .7; if (d < 1e-3) break; } const e = .02, n = V(boot(x + e, y, z) - boot(x - e, y, z), boot(x, y + e, z) - boot(x, y - e, z), boot(x, y, z + e) - boot(x, y, z - e)).normalize(); return V(x, y, z).addScaledVector(n, o); }, upAt = p => { const e = .02, { x, y, z } = p; return V(boot(x + e, y, z) - boot(x - e, y, z), boot(x, y + e, z) - boot(x, y - e, z), boot(x, y, z + e) - boot(x, y, z - e)).normalize(); };
  both(s => { const i = s > 0 ? 1 : 0, m = new T.Matrix4().makeTranslation(s * 1.0, 0, 0).multiply(new T.Matrix4().makeRotationY(s * .16)), back = m.clone().invert(), flip = g => { const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array; for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); n.setX(k, -n.getX(k)); } for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } return g; }, side = g => s < 0 ? flip(g) : g, own = p => { const q = p.clone().applyMatrix4(back); q.x *= s; return q; };
    hang(p => { const t = soft(.6, 1.1, p.z), k = soft(.62, .98, p.y); return ['foot' + i, (1 - t) * (1 - k), 'toe' + i, t, 'shin' + i, (1 - t) * k]; });
    const lift = z => .055 * soft(1.0, 1.46, z) ** 1.5, arch = z => .075 * soft(-.13, -.03, z) * soft(.55, .28, z); // нос чуть вверх, под сводом пусто
    // Подошва: каблук, подмётка, рант со строчкой
    const prof = near ? [[0, -.30, 1], [0, -.05, 1], [.012, -.012, 1], [.03, 0, 1], [.105, .002, 0], [.118, -.018, 0], [.128, -.018, 0], [.135, .018, 0], [.142, .034, 0], [.185, .036, 0], [.196, .026, 0], [.196, -.03, 0], [.20, -.12, 0]] : [[0, -.30, 1], [.0, -.01, 1], [.12, 0, 0], [.14, .034, 0], [.19, .032, 0], [.20, -.1, 0]];
    clay.add(side(net(nu, prof.length - 1, (u, v, k, j) => { const [p, n] = edge[k], [y, o, low] = prof[j]; return V(p.x + n.x * o, y + lift(p.z) + low * arch(p.z), p.z + n.z * o); })), (p, k) => { const j = floor(k / (nu + 1)), welt = near ? j >= 7 : j >= 3; return welt ? blend('#6b4a2c', BDARK, near && (j === 7 || j >= 11) ? .7 : .1) : blend('#1b1512', '#000000', j < 2 ? .5 : 0); }, m, p => { const j = own(p).y; return [KIND.leather, j > .13 ? .25 : .7]; });
    clay.add(side(net(nu, 1, (u, v, k) => { const p = edge[k][0], n = edge[k][1]; return v ? V(p.x - n.x * .29, lift(p.z) + arch(p.z), p.z - n.z * .29) : V(0, .0 + arch(p.z * .6), p.z * .6); })), '#0c0908', m, KIND.plain);
    // Верх
    const shine = p => { const q = own(p), z = q.z, h = bootLook(q.x, q.y, z), toe = soft(.95, 1.35, z), worn = clamp(.35 + .5 * toe + .3 * soft(.8, .4, abs(z - .82) * 3) + .4 * soft(-.45, -.75, z)); return [KIND.leather, worn]; };
    clay.add(side(upper.clone()), p => { const q = own(p), X = abs(q.x - .02), slit = soft(.13, .10, X) * soft(.35, .40, q.z) * soft(.875, .82, q.z) * soft(.34, .5, q.y), low = soft(.30, .19, q.y), seam = near ? max(bell((q.z - capLine(q.x)) / .012), bell((q.z + .30 + .12 * (q.y - .3)) / .012)) : 0, cr = bootLook(q.x, q.y, q.z); return blend(blend(blend(BOOT, '#6b4128', .35 * soft(.9, 1.3, q.z) + .2 * soft(.0, .03, cr)), BDARK, .55 * low + .75 * slit + .6 * seam), '#a08a70', .10 * low); }, m, shine);
    const stitches = (place, n, color, size) => { if (near) for (let k = 0; k < n; k++) { const a = place((k + .2) / n), b = place((k + .74) / n); clay.add(side(hose([a, a.clone().lerp(b, .5), b], () => [size, size], { seg: 2, sides: 4 })), color, m, KIND.plain); } };
    stitches(t => { const k = t * nu, a = edge[floor(k)][0], b = edge[min(nu, floor(k) + 1)][0], n = edge[floor(k)][1], p = a.clone().lerp(b, k - floor(k)); return V(p.x + n.x * .012, .200 + lift(p.z), p.z + n.z * .012); }, 84, '#d9c39a', .010);
    stitches(t => { const x = mix(-.42, .46, t); return top(x, capLine(x) + .035, .004); }, 20, '#b59468', .009); stitches(t => { const x = mix(-.42, .46, t); return top(x, capLine(x) + .065, .004); }, 20, '#b59468', .009);
    // Язычок, люверсы, шнурки крест-накрест и бант
    const rows = near ? [.47, .575, .68, .785] : [.54, .70], eye = (k, d, o) => top(.02 + d * .175, rows[k], o);
    if (near) for (let k = 0; k < rows.length; k++) both(d => { const p = eye(k, d, .006), n = upAt(p), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n); wet.add(side(new T.TorusGeometry(.030, .011, 6, 16).applyQuaternion(q).translate(p.x, p.y, p.z)), '#a48a55', m); });
    const lw = near ? [.026, .015] : [.034, .02], cord = (pts, up, seg = 10) => clay.add(side(hose(pts, () => lw, { seg: near ? seg : 4, sides: near ? 7 : 4, up, flat: .3 })), p => blend(LACE, '#5b4a35', near ? .25 * (noise(p.x * 30, p.y * 30, p.z * 30) + .3) : .1), m, KIND.plain);
    for (let k = 0; k < rows.length; k++) { const a = eye(k, -1, .012), b = eye(k, 1, .012), c = a.clone().lerp(b, .5); c.y = max(a.y, b.y) + .035; cord([a, a.clone().lerp(c, .55).add(V(0, .02, 0)), c, b.clone().lerp(c, .55).add(V(0, .02, 0)), b], () => V(0, 1, .3)); if (k < rows.length - 1) both(d => { const a = eye(k, d, .01), b = eye(k + 1, -d, .01), c = a.clone().lerp(b, .5); c.y = max(a.y, b.y) + .02; cord([a, c, b], () => V(0, 1, .3), 6); }); }
    const knot = eye(near ? 0 : 0, 0, .0).add(V(-.01, .055, .03)); wet; clay.add(side(orb(.055, .042, .046, more(6, 8)).applyMatrix4(at(knot.x, knot.y, knot.z))), LACE, m, KIND.plain);
    const drop = (x, z, o) => { const p = top(x, z, o); return p; };
    both(d => { const w = rnd() * .04; cord([knot, V(knot.x + d * .13, knot.y + .075, knot.z + .03), drop(knot.x + d * (.27 + w), knot.z + .09, .05), drop(knot.x + d * (.25 + w), knot.z + .20, .03), V(knot.x + d * .11, knot.y + .012, knot.z + .09), knot], () => V(0, 1, .2), 18); cord([knot, V(knot.x + d * .07, knot.y + .01, knot.z + .09), drop(knot.x + d * (.17 + w), knot.z + .22, .022), drop(knot.x + d * (.20 + w), knot.z + .36, .016)], () => V(0, 1, .2), 12); });
  });
}

export function lepiBorodu({ clay, wet, joints, palms, hang, only, fine }) {
  const rnd = dice(29 * 991), parts = [], here = () => [clay.p.length / 3, wet.p.length / 3], note = (from, block, take) => { const to = here(); if (from) [clay, wet].forEach((c, i) => parts.push([c, from[i], to[i], block, take])); return to; };
  // Готовый кусок в общую глину: move сдвигает, привязка из последнего hang
  const pour = (to, o, dy = 0) => { const from = to.p.length / 3, v = V(); for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i], o.p[i + 1] + dy, o.p[i + 2]); to.p.push(v.x, v.y, v.z); if (to.bind) to.hang(v); } for (const k of ['n', 'c', 'k']) for (const x of o[k]) to[k].push(x); for (const i of o.ix) to.ix.push(from + i); };
  const snout = joints.nose ? 'nose' : 'head', byFace = p => whose(p, p.y - HY < smile(p.x), snout), byBeard = p => { const k = beardOf(p.y - HY, p.z); return ['head', 1 - k, 'beard', k]; }; joints.nose = ['head', V(0, HY - .35, 2.35)]; // усы на голове, кончики чуть тянет борода
  hang(byFace); const up = new T.Matrix4().makeTranslation(0, HY, 0), H = makeHead({ fine, rnd }), hairOf = i => max(H.info[i].beard, H.info[i].hair, H.info[i].stache);
  const { out, touch } = makeHair(H, { fine, rnd });
  // Цвет кожи: нос и щёки красные, под глазами и у крыльев носа темнее, на лысине пигментные пятна
  const spots = Array.from({ length: 34 }, () => { const a = (rnd() - .5) * 4.4, y = .55 + rnd() * .42, r = sqrt(1 - y * y), p = V(HEART[0] + sin(a) * r, HEART[1] + y, HEART[2] + cos(a) * r), o = V(); touch(p, o, V()); return [o, .05 + rnd() ** 2 * .16, .25 + rnd() * .4]; });
  const skin = (x, y, z, dark) => { const X = abs(x), f = soft(-.2, .8, z); let c = blend(TONE.skin, TONE.blush, f * (.5 * hill(X, y, 1.25, -.62, .5, .36) + .75 * hill(x, y, 0, -.62, .52, .34) * soft(2.4, 2.9, z) + .14 * hill(x, y, 0, 2, 1.4, .5)) + .22 * hill(z, y, -1.6, -1.9, .8, .7));
    c = blend(c, TONE.deep, f * (.38 * hill(X, y, .92, .1, .52, .42) + .4 * hill(X, y, .62, -.78, .12, .2)) + .6 * dark); c = blend(c, '#fbd9bd', .3 * soft(1.6, 2.7, y)); for (const [s, r, k] of spots) { const d = hypot(x - s.x, y - s.y, z - s.z); if (d < r * 1.6) c = blend(c, '#a4653f', k * soft(r * 1.5, r * .5, d)); } return c; };
  let last = 0; const tris = H.g.index.count, P = H.g.attributes.position, home = P.array.slice(); clay.add(H.g, (_, i) => { last = i; return blend(skin(home[i * 3], home[i * 3 + 1], home[i * 3 + 2], H.info[i].dark), HAIR[1], hairOf(i)); }, up, p => [KIND.skin, hairOf(last) > .01 ? hairOf(last) : -.5 * soft(1.5, 2.7, p.y - HY) - .35 * hill(p.x, p.y - HY, 0, -.55, .4, .3) * soft(2.6, 3, p.z)]);
  let from = note(); const under = makeFace({ clay, wet, joints, hang, only, fine, rnd, pour, touch, skin: (x, y, z) => skin(x, y, z, crease(x, y, H.grow)[1]) }); note(from, 1, .55); for (const [a, b] of under) parts.push([clay, a, b, 1, .6]);
  hang(byFace); pour(clay, out.beard, HY); hang(byBeard); pour(clay, out.stache, HY); hang(only('head')); pour(clay, out.hair, HY);
  const { stitch, body } = makeShirt({ clay, wet, hang, joints, fine, rnd, pour }); makeArms({ clay, wet, hang, joints, palms, fine, rnd, stitch, note }); makeCollar({ clay, hang, fine, stitch, body, note }); makePants({ clay, wet, hang, fine, rnd, stitch, note }); makeBoots({ clay, wet, hang, fine, rnd });
  soak([clay, wet], parts); openMouth({ clay, wet, hang, only, fine, tris });
}
