// Живое вокруг дедов: ткань на верёвке, бусы, гирлянда, лампа, пух и бумажки. Отзывается на бег, удар вниз, чих и зуб, но никого не толкает и не держит: правила движения прежние.
// Экрана здесь нет. Рисует zhivoe-vid.js, где что стоит: dvor.js (записи soft), проверяет tools/zhivoe.mjs.
// Считаем в осях картинки: x вправо, y вверх, z НАРУЖУ. В игре z вглубь, поэтому у дедов, вещей и порывов знак z меняем на входе, зато готовые точки уходят в видеокарту как есть.
import { makeWalls } from './zhivoe-steny.js'; import { placeOf } from './places.js';
import { makeBig } from './zhivoe-tolsto.js';
import { makeWet } from './zhivoe-voda.js';
import { makeBalls } from './zhivoe-shary.js';
import { makeQuill } from './zhivoe-pero.js';
import { makePaper } from './zhivoe-gazeta.js';
import { makeSoap } from './zhivoe-mylo.js';

const { min, max, abs, sqrt, hypot, sin, cos, exp, PI, floor, ceil, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k);
export const LIVE = {
  step: 1 / 120, sub: 4,       // как часто заново считаем ветер и сколько за это время шагов у нитей. Их шаг ВСЕГДА один, 1/480 с: кадры бывают неровные, и если делить каждый кадр на глазок, ткань то мягче, то жёстче и вся дрожит
  g: 19,                       // ткань падает медленнее ящиков, иначе кажется мокрой
  near: 32,                    // дальше от дедов всё замирает
  drag: 5.2, slide: .5,        // как сильно ветер давит на ткань поперёк и вдоль
  rub: .3, hold: .75,          // трение ткани о деда: пока висит и когда её сорвало
  line: 13, stretch: .7,       // бельевая верёвка: как быстро возвращается и насколько её можно оттянуть
  tear: [.7, 7.5],             // чих такой силы и такой ветер у прищепок срывают ткань
  lost: [6, 15], home: 1.1,    // сорванное ждёт столько секунд, пока рядом нет деда или как бы то ни было, и возвращается
  wake: .8, breeze: .45,       // какую часть скорости дед отдаёт воздуху и как сильно дует само
};
const TINY = LIVE.step / LIVE.sub, BALL = 0, RING = 1, JET = 2, HAND = .85; // HAND: где у деда кулаки, которыми он держит нитку (как в zub.js)

/* ---------- воздух ---------- */
// Один на всех: слабый ветер, клубы за бегущим, кольцо от удара вниз, струя от чиха. at(x, y, z) говорит, куда и как быстро дует в точке, клеток в секунду.
// Тут же дрожь пола от удара вниз: quake пускает её, tremor(x, z) отдаёт толчок вверх и вниз прямо сейчас. Подпрыгивает всё, что висит и лежит
export function makeAir() {
  const puffs = [], quakes = [], W = { x: 0, y: 0, z: 0 }; let t = 0;
  const add = p => { p.age = 0; p.k = 1; if (puffs.length > 63) puffs.shift(); puffs.push(p); return p; };
  function step(dt) {
    t += dt; for (let i = quakes.length; i--;) if ((quakes[i].age += dt) > 1.1) quakes.splice(i, 1);
    for (let i = puffs.length; i--;) {
      const p = puffs[i], k = (p.age += dt) / p.life; if (k >= 1) { puffs.splice(i, 1); continue; }
      if (p.kind === BALL) { p.k = (1 - k) * (1 - k); p.r += p.grow * dt; p.x += p.vx * dt * .35; p.y += p.vy * dt * .35; p.z += p.vz * dt * .35; }
      else if (p.kind === RING) { p.r = .2 + p.reach * (1 - (1 - k) ** 2.4); p.k = (1 - k) ** .8; } // идёт вместе с рябью на полу (udar-vid.js)
      else { p.far = min(p.range, .8 + p.age * 42); p.k = p.age < .1 ? 1 : exp(-(p.age - .1) * 7); }
    }
  }
  const gust = (x, z) => { const a = sin(t * .62 - x * .13 + z * .24), b = sin(t * .27 + x * .05 + 1.3), q = max(0, .5 + .38 * a + .3 * b); return LIVE.breeze * (.35 + 1.9 * q * q); };
  // near(x, y, z, r): клубы, которые достают до шара. Дальше спрашиваем только их
  const near = (x, y, z, r) => puffs.filter(p => { const d = hypot(p.x - x, p.y - y, p.z - z); return d < r + (p.kind === BALL ? p.r : p.kind === RING ? p.reach + 1.2 : p.range); });
  function at(x, y, z, list = puffs) {
    const g = gust(x, z); W.x = g * .45 + .12 * sin(t * 1.9 + z * .8 + y); W.y = .10 * g * sin(t * 1.4 + x * .9); W.z = -g;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], dx = x - p.x, dy = y - p.y, dz = z - p.z;
      if (p.kind === BALL) { const q = 1 - (dx * dx + dy * dy * .7 + dz * dz) / (p.r * p.r); if (q > 0) { const s = q * q * p.k; W.x += p.vx * s; W.y += p.vy * s; W.z += p.vz * s; } }
      else if (p.kind === RING) { if (dy < -.6 || dy > 3.4) continue; const d = sqrt(dx * dx + dz * dz) || .01, q = 1 - ((d - p.r) / p.wide) ** 2; if (q > 0) { const s = q * p.k * p.s * (1 - max(0, dy) / 3.6) / (1 + d * .12); W.x += dx / d * s; W.z += dz / d * s; W.y += s * .6; } }
      else { const d = sqrt(dx * dx + dy * dy + dz * dz) || .01; if (d > p.far) continue; const c = (dx * p.dx + dy * p.dy + dz * p.dz) / d, q = d < .6 ? 1 : (c - .62) / .28; if (q <= 0) continue; const s = soft(min(1, q)) * (1 - (d / p.range) ** 2) * p.s * p.k * (1 + .3 * sin(t * 47 + x * 5 + y * 7)); W.x += (p.dx + dx / d) * .5 * s; W.y += ((p.dy + dy / d) * .5 + .12) * s; W.z += (p.dz + dz / d) * .5 * s; }
    }
    return W;
  }
  const quake = (x, z, s) => { quakes.push({ x, z, s, age: 0 }); };
  function tremor(x, z) { let a = 0; for (const q of quakes) { const d = hypot(x - q.x, z - q.z), k = q.age - d / 18; if (k > 0 && k < .35 && d < 11) a += q.s * (1 - d / 11) * sin(k * 60) * exp(-k * 12); } return a; }
  return { puffs, quakes, add, step, at, near, quake, tremor, get time() { return t; },
    ball: (x, y, z, vx, vy, vz, r, life) => add({ kind: BALL, x, y, z, vx, vy, vz, r, grow: .9, life }),
    ring: (x, y, z, s, reach = 3.7, life = .55) => add({ kind: RING, x, y, z, s, reach, wide: .75, r: .2, life }),
    jet: (x, y, z, dx, dy, dz, s, range) => add({ kind: JET, x, y, z, dx, dy, dz, s, range, far: .8, life: .5 }) };
}

/* ---------- нити ---------- */
// Точки и нити между ними. Скорость точки это разница с прошлым местом: сдвинули точку, она сама полетела дальше
function net() {
  const X = [], M = [], A = [], B = [], R = [], K = [];
  return { get n() { return M.length; }, dot(x, y, z, light = 1) { X.push(x, y, z); return M.push(light) - 1; }, // light 0: прибита
    tie(a, b, k = 1, rest = hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2])) { A.push(a * 3); B.push(b * 3); R.push(rest); return K.push(k) - 1; },
    done: more => { const part = side => Float32Array.from(K, (k, i) => { const wa = M[A[i] / 3], wb = M[B[i] / 3]; return wa + wb ? k * (side ? wb : wa) / (wa + wb) : 0; }); return { n: M.length, x: new Float32Array(X), p: new Float32Array(X), v: new Float32Array(X), a: new Float32Array(X.length), w: new Float32Array(M), A: new Int32Array(A), B: new Int32Array(B), R: new Float32Array(R), K: new Float32Array(K), fa: part(0), fb: part(1), ...more }; } };
}
function fall(S, calm) { // один шаг по скорости
  const { n, x, p, a, w } = S, q = 1 - calm * TINY, hh = TINY * TINY;
  for (let i = 0, j = 0; i < n; i++, j += 3) { if (!w[i]) { p[j] = x[j]; p[j + 1] = x[j + 1]; p[j + 2] = x[j + 2]; continue; } const X = x[j], Y = x[j + 1], Z = x[j + 2]; x[j] = X + (X - p[j]) * q + a[j] * hh; x[j + 1] = Y + (Y - p[j + 1]) * q + a[j + 1] * hh; x[j + 2] = Z + (Z - p[j + 2]) * q + a[j + 2] * hh; p[j] = X; p[j + 1] = Y; p[j + 2] = Z; }
}
// Картинке нужно место ровно на миг кадра, а шаги туда не попадают: остаток (rest, доля шага) досчитываем по скорости. Рисует всегда v, а не x
function show({ n, x, p, v }, rest) { for (let j = 0; j < n * 3; j++) v[j] = x[j] + (x[j] - p[j]) * rest; }
// Каждая нить тянет свои концы к своей длине. Отрицательная жёсткость: не даёт только сжаться, поэтому складка не острая. fa и fb: какую часть пути проходит каждый конец
function knit({ x, A, B, R, fa, fb }) {
  for (let i = 0, n = A.length; i < n; i++) {
    let u = fa[i], v = fb[i]; if (u === 0 && v === 0) continue; const a = A[i], b = B[i], r = R[i], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], dd = dx * dx + dy * dy + dz * dz; if (u < 0 || v < 0) { if (dd >= r * r) continue; u = -u; v = -v; }
    const f = 1 - r / (Math.sqrt(dd) || 1e-6); u *= f; v *= f; x[a] += dx * u; x[a + 1] += dy * u; x[a + 2] += dz * u; x[b] -= dx * v; x[b + 1] -= dy * v; x[b + 2] -= dz * v;
  }
}
// Дед состоит из шаров. Точка, попавшая в шар, выходит наружу и едет вместе с ним, а вдоль скользит. fat: на сколько шар толще
function touch(S, from, to, balls, k, step, rub, fat) {
  const { x, p, w } = S; let hits = 0;
  for (const b of balls) {
    const cx = b.px + (b.x - b.px) * k, cy = b.py + (b.y - b.py) * k, cz = b.pz + (b.z - b.pz) * k, r = b.r + fat, rr = r * r, mx = (b.x - b.px) * step, my = (b.y - b.py) * step, mz = (b.z - b.pz) * step;
    for (let i = from, j = from * 3; i < to; i++, j += 3) {
      const dx = x[j] - cx; if (dx > r || dx < -r) continue; const dy = x[j + 1] - cy; if (dy > r || dy < -r) continue; const dz = x[j + 2] - cz, dd = dx * dx + dy * dy + dz * dz; if (dd >= rr || !w[i]) continue;
      const d = sqrt(dd) || 1e-6, nx = dx / d, ny = dy / d, nz = dz / d, q = r - d; x[j] += nx * q; x[j + 1] += ny * q; x[j + 2] += nz * q; hits++;
      let vx = x[j] - p[j] - mx, vy = x[j + 1] - p[j + 1] - my, vz = x[j + 2] - p[j + 2] - mz; const vn = vx * nx + vy * ny + vz * nz; vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; // поперёк: ровно как дед, вдоль: притормаживает о него
      p[j] = x[j] - mx - vx * (1 - rub); p[j + 1] = x[j + 1] - my - vy * (1 - rub); p[j + 2] = x[j + 2] - mz - vz * (1 - rub);
    }
  }
  return hits;
}

/* ---------- бельё ---------- */
// Покрой: есть ли ткань в точке (u, v), u вдоль верёвки 0..1, v сверху вниз 0..1. Ровный край рисует картинка, здесь лишь где вообще есть клетки
export const CUT = {
  tshirt: (u, v) => v < .36 || abs(u - .5) < .335, // рукава сверху, ниже только туловище
  trousers: (u, v) => v < .52 || abs(u - .5) > .05,
};
const PINS = [0, .25, .5, .75, 1]; // где на вещи прищепки, доли ширины
// from, to: концы верёвки [x, z] в осях игры, y её высота. items: { look, s, w, h, pins, cut, hole }, s: где начинается, клеток от начала верёвки
function laundry({ from, to, y, items, sag = .16 }) {
  const len = hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / len, uz = -(to[1] - from[1]) / len, N = net(), at = s => [from[0] + ux * s, y - sag * 4 * s / len * (1 - s / len), -from[1] + uz * s];
  // Узлы верёвки стоят ровно под прищепками, а промежутки поделены поровну. Стой они как попало, бельё стягивало бы их, и верёвка ломалась бы зигзагом
  const wide = t => round(t.w / .1334 / 2) * 2, spot = (t, u) => t.s + round(u * wide(t)) / wide(t) * t.w, marks = [0]; for (const s of [...items.flatMap(t => (t.pins ?? PINS).map(u => spot(t, u))), len].sort((a, b) => a - b)) { const a = marks.at(-1), k = max(1, round((s - a) / .2)); if (s - a > .03) for (let i = 1; i <= k; i++) marks.push(a + (s - a) * i / k); }
  const n = marks.length - 1, rope = marks.map((s, i) => N.dot(...at(s), i % n ? .05 : 0)), knot = s => rope[marks.reduce((b, m, i) => abs(m - s) < abs(marks[b] - s) ? i : b, 0)], ropes = []; for (let i = 0; i < n; i++) ropes.push(N.tie(rope[i], rope[i + 1], .5)); const pieces = [];
  items.forEach((t, id) => {
    const nx = wide(t), ny = round(t.h / .1334), cut = CUT[t.cut] ?? (() => true), hole = t.hole, inside = (i, j) => !!hole && abs(i - nx / 2) / hole[0] + abs(j - hole[1]) / hole[2] < 1 - 1e-6, first = N.n, dots = new Int32Array((nx + 1) * (ny + 1)).fill(-1), ok = (i, j) => i >= 0 && j >= 0 && i <= nx && j <= ny ? dots[j * (nx + 1) + i] : -1;
    const has = (i, j) => { let any = false; for (const [a, b] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { const u = (i + a) / nx, v = (j + b) / ny; if (u > 0 && u < 1 && v > 0 && v < 1 && cut(u, v)) any = true; } return any && !inside(i, j); };
    // Висит чуть волнами: ровный лист сразу выдаёт картонку
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) if (has(i, j)) { const [x, yy, z] = at(t.s + i / nx * t.w), f = sin(i / nx * PI * 3 + id * 2) * .05 * min(1, j / 6 + .3); dots[j * (nx + 1) + i] = N.dot(x - uz * f, yy - j / ny * t.h, z + ux * f); }
    const tri = []; for (let j = 0; j <= ny; j++) {
      for (let i = 0; i < nx; i++) { const a = ok(i, j), b = ok(i + 1, j); if (a >= 0 && b >= 0) N.tie(a, b); }
      if (j < ny) for (let i = 0; i <= nx; i++) { const a = ok(i, j), b = ok(i, j + 1); if (a >= 0 && b >= 0) N.tie(a, b); }
      if (j < ny) for (let i = 0; i < nx; i++) { const q = [ok(i, j), ok(i + 1, j), ok(i + 1, j + 1), ok(i, j + 1)], l = q.filter(v => v >= 0); if (l.length === 4) { if ((i + j) % 2) { tri.push(q[0], q[3], q[2], q[0], q[2], q[1]); } else tri.push(q[0], q[3], q[1], q[1], q[3], q[2]); N.tie(...(i + j) % 2 ? [q[1], q[3]] : [q[0], q[2]], .5); } else if (l.length === 3) { tri.push(l[0], l[2], l[1]); } }
    }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = ok(i, j); if (a < 0) continue; const b = ok(i + 2, j), c = ok(i, j + 2); if (b >= 0 && ok(i + 1, j) >= 0) N.tie(a, b, -.06); if (c >= 0 && ok(i, j + 1) >= 0) N.tie(a, c, -.03); }
    const count = N.n - first, near = new Int32Array(count * 4), uv = new Float32Array(count * 2); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = ok(i, j); if (a < 0) continue; const k = (a - first) * 4, q = [ok(i - 1, j), ok(i + 1, j), ok(i, j - 1), ok(i, j + 1)]; q.forEach((v, c) => { near[k + c] = (v < 0 ? a : v) * 3; }); uv[(a - first) * 2] = i / nx; uv[(a - first) * 2 + 1] = 1 - j / ny; }
    pieces.push({ ...t, id, nx, ny, first, last: first + count, near, uv, tri, ok, pins: (t.pins ?? PINS).map((u, i, all) => ({ dot: ok(round(u * nx), 0), node: knot(spot(t, u)), tie: -1, on: true, wait: 0, load: count / all.length })) });
  });
  for (const t of pieces) for (const q of t.pins) q.tie = N.tie(q.dot, q.node, 1, .02);
  const S = N.done({ kind: 'laundry', rope: { first: rope[0], count: n + 1, ux, uz }, pieces }), home = S.home = S.x.slice(); S.n3 = new Float32Array(S.n * 3); S.crease = new Float32Array(S.n); S.lump = Float32Array.from({ length: S.n }, (_, i) => .012 + (i * 7919 % 97) / 97 * .05);
  for (const t of pieces) Object.assign(t, { loose: 0, back: 0, from: null, flap: 0, x: 0, y: 0, z: 0, r: 0 });
  S.mid = [(from[0] + to[0]) / 2, y / 2, -(from[1] + to[1]) / 2]; S.reach = len / 2 + 2; return S;
}
// Нормали: куда смотрит ткань в каждой точке. crease: насколько она тут вогнута, для тени в складках
export function normals(S, x = S.v, creases = true) {
  const { n3, crease, pieces } = S; for (const t of pieces) for (let i = t.first, j = t.first * 3, k = 0; i < t.last; i++, j += 3, k += 4) {
    const l = t.near[k], r = t.near[k + 1], u = t.near[k + 2], d = t.near[k + 3], ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[u] - x[d], by = x[u + 1] - x[d + 1], bz = x[u + 2] - x[d + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, q = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); n3[j] = nx * q; n3[j + 1] = ny * q; n3[j + 2] = nz * q;
    if (creases) crease[i] = ((x[l] + x[r] + x[u] + x[d]) * .25 - x[j]) * n3[j] + ((x[l + 1] + x[r + 1] + x[u + 1] + x[d + 1]) * .25 - x[j + 1]) * n3[j + 1] + ((x[l + 2] + x[r + 2] + x[u + 2] + x[d + 2]) * .25 - x[j + 2]) * n3[j + 2];
  }
}

function winds(S, balls, air) { // бельё: куда каждую точку тянут верёвка, ветер и вес
  const { x, p, a, w, n3, home, rope, pieces } = S, L = LIVE, q = 1 / TINY, list = air.near(...S.mid, S.reach + 2); normals(S, x, false);
  for (let i = rope.first, j = i * 3; i < rope.first + rope.count; i++, j += 3) { for (let c = 0; c < 3; c++) a[j + c] = -L.line * L.line * (x[j + c] - home[j + c]); if (air.quakes.length) a[j + 1] += air.tremor(x[j], x[j + 2]) * .6; }
  // Под бельём верёвка провисает ровно настолько, как задумано, а сорвало его: подскакивает. Какая прищепка сколько держит (load, в точках ткани), узнаёт сама, пока бельё спокойно: под вырезом почти ничего
  for (const t of pieces) { const calm = !t.loose && !t.back && !t.balls?.length && t.flap < 1.2; for (const e of t.pins) if (e.on) { const j = e.node * 3 + 1; if (calm) e.load = clamp(e.load + (home[j] - x[j]) * L.line * L.line / w[e.node] / L.g * L.step * 1.5, 0, 400); a[j] += e.load * L.g * w[e.node]; } }
  for (const t of pieces) {
    let sx = 0, sy = 0, sz = 0, fast = 0; const heavy = t.heavy ?? 1; for (let i = t.first, j = i * 3; i < t.last; i++, j += 3) {
      const W = air.at(x[j], x[j + 1], x[j + 2], list), rx = W.x - (x[j] - p[j]) * q, ry = W.y - (x[j + 1] - p[j + 1]) * q, rz = W.z - (x[j + 2] - p[j + 2]) * q, nx = n3[j], ny = n3[j + 1], nz = n3[j + 2], f = (rx * nx + ry * ny + rz * nz) * (L.drag - L.slide) / heavy, g = L.slide / heavy;
      a[j] = f * nx + rx * g; a[j + 1] = f * ny + ry * g - L.g; a[j + 2] = f * nz + rz * g; sx += x[j]; sy += x[j + 1]; sz += x[j + 2]; fast += rx * rx + rz * rz;
    }
    const c = t.last - t.first; t.x = sx / c; t.y = sy / c; t.z = sz / c; t.flap += (sqrt(fast / c) - t.flap) * min(1, L.step * 12); t.r = 0; for (let i = t.first, j = i * 3; i < t.last; i += 7, j += 21) t.r = max(t.r, hypot(x[j] - t.x, x[j + 1] - t.y, x[j + 2] - t.z)); t.balls = balls.filter(b => hypot(b.x - t.x, b.y - t.y, b.z - t.z) < t.r + b.r + .4);
  }
}
function hang(S, at, part) { // один шаг белья. at: какую часть кадра деды уже прошли, part: какую часть кадра занимает шаг
  const { x, p, home, rope, pieces } = S, L = LIVE; fall(S, .5);
  for (let i = rope.first, j = i * 3; i < rope.first + rope.count; i++, j += 3) { const ux = rope.ux, uz = rope.uz, s = (x[j] - home[j]) * ux + (x[j + 2] - home[j + 2]) * uz, r = (p[j] - home[j]) * ux + (p[j + 2] - home[j + 2]) * uz; x[j] -= s * ux; x[j + 2] -= s * uz; p[j] -= r * ux; p[j + 2] -= r * uz; // натянутая верёвка ходит вверх и вбок, вдоль себя не едет
    const dx = x[j] - home[j], dy = x[j + 1] - home[j + 1], dz = x[j + 2] - home[j + 2], d = hypot(dx, dy, dz); for (let c = 0; c < 3; c++) p[j + c] = x[j + c] - (x[j + c] - p[j + c]) * (1 - 5 * TINY); if (d > L.stretch) { const q = L.stretch / d; x[j] = home[j] + dx * q; x[j + 1] = home[j + 1] + dy * q; x[j + 2] = home[j + 2] + dz * q; } }
  knit(S); for (const t of pieces) {
    if (t.balls.length) { t.hits = touch(S, t.first, t.last, t.balls, at, part, t.loose ? L.hold : L.rub, .025); if (t.hits > 12) t.held = 0; }
    if (t.loose || t.y < 1.6) for (let i = t.first, j = i * 3; i < t.last; i++, j += 3) if (x[j + 1] < S.lump[i]) { x[j + 1] = S.lump[i]; p[j + 1] = x[j + 1]; p[j] += (x[j] - p[j]) * .5; p[j + 2] += (x[j + 2] - p[j + 2]) * .5; }
  }
}
// Сорвало: прищепки отлетают одна за другой. Полежало, деда рядом нет: летит обратно на верёвку
const clasp = ({ w, fa, fb }, q, on) => { const a = w[q.dot], b = w[q.node]; q.on = on; fa[q.tie] = on ? a / (a + b) : 0; fb[q.tie] = on ? b / (a + b) : 0; };
function loosen(S, t, air, dt, balls, news) {
  const { x, p, home } = S;
  if (!t.loose && !t.back) { const list = air.puffs.filter(p => p.kind === JET && p.age < .16 && p.s > LIVE.tear[0] * 26); if (list.length) { let best = 0; for (const q of t.pins) { const j = q.dot * 3, W = air.at(x[j], x[j + 1], x[j + 2], list); best = max(best, hypot(W.x, W.y, W.z)); } const W = air.at(t.x, t.y, t.z, list); if (max(best, hypot(W.x, W.y, W.z) * .75) > LIVE.tear[1]) { t.loose = 1e-6; t.held = 9; t.pins.forEach((q, i) => { q.wait = .02 + (i * 37 % 11) / 11 * .1; }); news.push({ look: 'tear', power: 9, x: t.x, y: t.y, z: -t.z }); } } }
  if (t.loose) { t.loose += dt; t.held = (t.held ?? 9) + dt; for (const q of t.pins) if (q.on && (q.wait -= dt) <= 0) { clasp(S, q, false); news.push({ look: 'pin', power: 4, x: x[q.dot * 3], y: x[q.dot * 3 + 1], z: -x[q.dot * 3 + 2], pop: true }); }
    const near = balls.some(b => hypot(b.x - t.x, b.y - t.y, b.z - t.z) < 2.4); if (t.call || t.loose > LIVE.lost[1] || t.loose > LIVE.lost[0] && !near) { t.loose = 0; t.call = false; t.back = 1e-6; t.from = x.slice(t.first * 3, t.last * 3); } }
  else if (t.back) { t.back = min(1, t.back + dt / LIVE.home); const k = soft(t.back), up = sin(PI * k) * 1.1; for (let j = t.first * 3, i = 0; j < t.last * 3; j += 3, i += 3) { x[j] = p[j] = mix(t.from[i], home[j], k); x[j + 1] = p[j + 1] = mix(t.from[i + 1], home[j + 1], k) + up; x[j + 2] = p[j + 2] = mix(t.from[i + 2], home[j + 2], k); } if (t.back === 1) { t.back = 0; t.from = null; for (const q of t.pins) clasp(S, q, true); news.push({ look: 'hung', power: 4, x: t.x, y: t.y, z: -t.z }); } }
}

/* ---------- бусы и гирлянда ---------- */
// Занавеска из бусин в проёме: каждая нитка висит сама. bottom: сколько от пола до последней бусины
function beads({ from, to, y, bottom = .3, gap = .2 }) {
  const N = net(), len = hypot(to[0] - from[0], to[1] - from[1]), n = floor(len / gap), m = round((y - bottom) / .165) + 1, strands = [];
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, X = mix(from[0], to[0], u), Z = -mix(from[1], to[1], u), first = N.n, l = m - (i * 5 % 3); for (let j = 0; j < l; j++) { N.dot(X, y - j * .165, Z, j ? 1 : 0); if (j) N.tie(first + j - 1, first + j, 1, .165); } strands.push([first, first + l]); }
  const S = N.done({ kind: 'beads', strands, still: 9 }); S.mid = [(from[0] + to[0]) / 2, y / 2, -(from[1] + to[1]) / 2]; S.reach = hypot(len, y) / 2; return S;
}
// Гирлянда провисает между точками at: [x, y, z]. Под проводом висят лампочки
function garland({ at, slack = 1.05, every = .52 }) {
  const N = net(), wire = [], bulbs = []; for (let i = 1; i < at.length; i++) { const a = at[i - 1], b = at[i], len = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = max(4, round(len * slack / (every / 2))), dip = len * sqrt(.375 * (slack - 1)); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const u = k / n, id = N.dot(mix(a[0], b[0], u), mix(a[1], b[1], u) - 4 * dip * u * (1 - u), -mix(a[2], b[2], u), k % n ? .4 : 0); if (wire.length) N.tie(wire.at(-1), id, 1, len * slack / n); wire.push(id); } }
  wire.forEach((id, i) => { if (i % 2) bulbs.push([id, -1]); }); const P = N.done().x; for (const b of bulbs) { const j = b[0] * 3; b[1] = N.dot(P[j], P[j + 1] - .15, P[j + 2], .8); N.tie(b[0], b[1], 1, .15); }
  const S = N.done({ kind: 'garland', wire, bulbs }), xs = at.map(p => p[0]), zs = at.map(p => -p[2]), ys = at.map(p => p[1]); S.mid = [(min(...xs) + max(...xs)) / 2, min(...ys) - .4, (min(...zs) + max(...zs)) / 2]; S.reach = hypot(max(...xs) - min(...xs), max(...zs) - min(...zs)) / 2 + 1; return S;
}
function sways(S, balls, air) { // бусы и гирлянда тяжёлые, ветер их лишь трогает
  const { x, p, a, w } = S, list = air.near(...S.mid, S.reach + 1.5), q = 1 / TINY, heavy = S.kind === 'beads' ? 1.1 : .8, shaky = air.quakes.length > 0, was = S.fast ?? 0; let fast = 0; S.balls = balls.filter(b => hypot(b.x - S.mid[0], b.z - S.mid[2]) < S.reach + 1);
  for (let i = 0, j = 0; i < S.n; i++, j += 3) { if (!w[i]) continue; const W = air.at(x[j], x[j + 1], x[j + 2], list), vx = (x[j] - p[j]) * q, vy = (x[j + 1] - p[j + 1]) * q, vz = (x[j + 2] - p[j + 2]) * q; a[j] = (W.x - vx) * heavy; a[j + 1] = (W.y - vy) * heavy - 26 + (shaky ? air.tremor(x[j], x[j + 2]) * (S.kind === 'garland' ? 1 + (i % 3) * .3 : .5) : 0); a[j + 2] = (W.z - vz) * heavy; fast += vx * vx + vy * vy + vz * vz; }
  S.fast = sqrt(fast / S.n); S.rattle = max(0, abs(S.fast - was) / LIVE.step * .02 + S.fast * .25);
}
function dangle(S, at, part) { fall(S, .25); knit(S); knit(S); if (S.balls.length) touch(S, 0, S.n, S.balls, at, part, .1, S.kind === 'beads' ? .05 : .06); }

/* ---------- лампа ---------- */
// Висит на цепи, качается от всего, а снизу у неё кольцо: на нём можно повиснуть зубом. Она часть правил: шагает вместе с зубом (moving), в осях игры
export function makeLamp({ x, y, z, long = 1.5 }) {
  const hook = { x, y: y - long, z }, b = { x: .02, y: -long, z: 0 }, v = { x: 0, y: 0, z: 0 }, felt = new WeakSet(); let rider = null;
  return { kind: 'lamp', x, y, z, long, hook, b, v, get rider() { return rider; },
    step(dt, level, heroes) {
      const air = level.air, n = ceil(dt * 240), h = dt / n; rider = heroes.find(o => !o.dead && o.tooth?.target?.hook === hook && (o.tooth.state === 'zip' || o.tooth.state === 'hang')) ?? null;
      const W = air?.at(hook.x, hook.y, -hook.z), wx = (W?.x ?? 0) * .55, wy = (W?.y ?? 0) * .4, wz = -(W?.z ?? 0) * .55; for (const g of level.chih?.gusts ?? []) { const q = g.at(hook.x, hook.y, hook.z); v.x += q.x * .8; v.y += q.y * .3; v.z += q.z * .8; }
      for (const q of air?.quakes ?? []) { const dx = x - q.x, dz = z + q.z, d = hypot(dx, dz); if (felt.has(q) || q.age < d / 18) continue; felt.add(q); const k = 2.6 * max(0, 1 - d / 11) / (d + .4); v.x += (dx + .15) * k; v.z += dz * k; v.y += k * 1.2; }
      for (let i = 0; i < n; i++) {
        if (rider) { const dx = rider.x - x, dy = rider.y + HAND - y, dz = rider.z - z, d = hypot(dx, dy, dz) || 1; for (const [c, q] of [['x', dx], ['y', dy], ['z', dz]]) v[c] += ((q / d * long - b[c]) * 1500 - v[c] * 60) * h; } // натянуло: цепь и нитка одна прямая
        else { const c = 1 - .32 * h; v.x = (v.x + (wx - v.x) * .5 * h) * c; v.z = (v.z + (wz - v.z) * .5 * h) * c; v.y = (v.y + (wy - 30) * h) * c; }
        b.x += v.x * h; b.y += v.y * h; b.z += v.z * h; const l = hypot(b.x, b.y, b.z) || 1, r = (v.x * b.x + v.y * b.y + v.z * b.z) / l; if (l > long || rider) { const q = long / l; b.x *= q; b.y *= q; b.z *= q; if (r > 0 || rider) { v.x -= b.x / long * r; v.y -= b.y / long * r; v.z -= b.z / long * r; } } if (b.y > -.12) { b.y = -.12; v.y = min(0, v.y); }
      }
      hook.x = x + b.x; hook.y = y + b.y; hook.z = z + b.z;
    } };
}

/* ---------- пух и бумажки ---------- */
// Плоские лёгкие вещи: поперёк воздух держит, вдоль пропускает, поэтому они не падают, а планируют и кувыркаются. Лежат, пока воздух рядом не дёрнется
export const BITS = [
  { name: 'feather', fall: .8, edge: .45, spin: 16, calm: 4, lift: .8, size: .17 },
  { name: 'news', fall: 2.3, edge: .2, spin: 3.2, calm: 1.8, lift: 1.9, size: .62 },
  { name: 'paper', fall: 2, edge: .22, spin: 6, calm: 2.2, lift: 1.6, size: .3 },
  { name: 'confetti', fall: 1.9, edge: .5, spin: 40, calm: 5, lift: 1, size: .055 },
];
export function makeBits(most, rnd) {
  const list = []; let turn = 0;
  const put = (kind, x, y, z, vx = 0, vy = 0, vz = 0, home = null) => { let b = null; if (list.length < most) list.push(b = {}); else { for (let i = 0; i < list.length; i++) { const q = list[(turn + i) % list.length]; if (!q.home) { b = q; turn = (turn + i + 1) % list.length; break; } } if (!b) return null; } const a = rnd() * 6.283, c = rnd() * .5 - .25; return Object.assign(b, { kind, x, y, z, vx, vy, vz, qx: sin(c) * cos(a), qy: sin(a / 2) * .7, qz: sin(c) * sin(a), qw: cos(a / 2), wx: 0, wy: 0, wz: 0, still: false, born: 0, seed: rnd(), low: .012 + rnd() * .012 + (kind === 1 ? 0 : .01), home, gone: 0 }); };
  function step(h, list_, air, time, floors, balls) {
    let air_ = 0; for (const b of list) {
      const K = BITS[b.kind]; b.born += h; let W = null; if (b.still) { if (!list_.length) continue; const hop = air.quakes.length ? air.tremor(b.x, b.z) : 0; if (hop > 30) { b.still = false; b.vy = hop * .012 * (.6 + b.seed); b.wx += (b.seed - .5) * 9; } W = air.at(b.x, .15, b.z, list_); const gust = hypot(W.x, W.y, W.z); if (gust < K.lift + .9 + b.seed * .7) { if (b.still) continue; } else { b.still = false; b.vy = (gust - K.lift) * (.22 + .3 * b.seed); b.wx += (b.seed - .5) * 12; b.wz += (b.seed * 7 % 1 - .5) * 12; } }
      W ??= air.at(b.x, b.y, b.z, list_); const loud = hypot(W.x, W.y, W.z), t = time * 6 + b.seed * 50, tx = sin(t * 1.3) * loud * .35, ty = sin(t * 1.7 + 2) * loud * .3, tz = cos(t * 1.1) * loud * .35, nx = 2 * (b.qx * b.qy - b.qw * b.qz), ny = 1 - 2 * (b.qx * b.qx + b.qz * b.qz), nz = 2 * (b.qy * b.qz + b.qw * b.qx), rx = b.vx - W.x - tx, ry = b.vy - W.y - ty, rz = b.vz - W.z - tz, vn = rx * nx + ry * ny + rz * nz, kn = LIVE.g / K.fall, kt = kn * K.edge, e = (kn - kt) * vn, q = h / (1 + kn * h * .5);
      b.vx -= (e * nx + kt * rx) * q; b.vy -= (e * ny + kt * ry + LIVE.g) * q; b.vz -= (e * nz + kt * rz) * q; const s = K.spin * vn * h; b.wx += (ny * rz - nz * ry) * s; b.wy += (nz * rx - nx * rz) * s; b.wz += (nx * ry - ny * rx) * s;
      let floor_ = 0; for (const f of floors) if (b.x > f.x0 && b.x < f.x1 && b.z > f.z0 && b.z < f.z1 && b.y > f.y1 - .25) floor_ = f.y1;
      const down = b.y < floor_ + b.low + .02; let calm = K.calm; if (down) { const up = ny < 0 ? -1 : 1; b.wx -= nz * up * 420 * h; b.wz += nx * up * 420 * h; calm = 26; const rub = max(0, 1 - h * 9); b.vx *= rub; b.vz *= rub; }
      const c = max(0, 1 - calm * h), l0 = hypot(b.wx *= c, b.wy *= c, b.wz *= c), cap = l0 > 26 ? 26 / l0 : 1; b.wx *= cap; b.wy *= cap; b.wz *= cap;
      const { qx, qy, qz, qw } = b, H = h * .5; b.qx += (b.wx * qw + b.wy * qz - b.wz * qy) * H; b.qy += (b.wy * qw + b.wz * qx - b.wx * qz) * H; b.qz += (b.wz * qw + b.wx * qy - b.wy * qx) * H; b.qw -= (b.wx * qx + b.wy * qy + b.wz * qz) * H; const l = 1 / hypot(b.qx, b.qy, b.qz, b.qw); b.qx *= l; b.qy *= l; b.qz *= l; b.qw *= l;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; if (b.kind !== 3 && b.y > floor_ + .08) for (const m of balls) { const dx = b.x - m.x, dy = b.y - m.y, dz = b.z - m.z, r = m.r + .04, dd = dx * dx + dy * dy + dz * dz; if (dd > r * r || !m.r) continue; const d = sqrt(dd) || .01, q = r - d, mx = (m.x - m.px) * 60, mz = (m.z - m.pz) * 60, out = ((b.vx - mx) * dx + b.vy * dy + (b.vz - mz) * dz) / d; b.x += dx / d * q; b.y += dy / d * q; b.z += dz / d * q; if (out < 0) { b.vx -= dx / d * out; b.vy -= dy / d * out; b.vz -= dz / d * out; } }
      if (b.y < floor_ + b.low) { b.y = floor_ + b.low; if (b.vy < 0) b.vy = 0; } if (down && hypot(b.vx, b.vz) < .08 && abs(ny) > .998 && hypot(b.wx, b.wz) < .4) { b.still = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; } if (!down) air_++;
    }
    return air_;
  }
  return { list, put, step, most };
}

/* ---------- всё вместе ---------- */
const KINDS = { laundry, beads, garland };
// Дед без картинки: голова, грудь, таз. С картинкой шары берутся с его костей (limbs)
const stout = o => o.low ? [[-.3 * o.fx, .24, -.3 * o.fz, .2], [0, .28, 0, .25], [.38 * o.fx, .34, .38 * o.fz, .27]] : [[0, .93, 0, .31], [0, .56, 0, .27], [0, .25, 0, .22]];

export function makeLive(level) {
  let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, air = level.air ??= makeAir(), nets = [], news = [], loud = { cloth: 0, beads: 0, paper: 0 }, men = new Map(), blown = new WeakSet(), flown = new Map(), pillows = [], yards = []; let time = 0, tick = 0, rest = TINY / 2;
  for (const s of level.soft ?? []) { if (KINDS[s.kind]) { const S = KINDS[s.kind](s); S.place = placeOf(level, { x: S.mid[0] }); if (S.kind === 'laundry') normals(S); nets.push(S); } if (s.kind === 'litter') yards.push({ ...s, place: placeOf(level, { x: (s.x0 + s.x1) / 2 }) }); }
  const bits = makeBits(420, rnd), floors = []; for (const y of yards) { for (const [kind, n] of [[1, y.news ?? 0], [2, y.papers ?? 0], [3, y.confetti ?? 0]]) for (let i = 0; i < n; i++) { const home = [mix(y.x0, y.x1, rnd()), -mix(y.z0, y.z1, rnd())], b = bits.put(kind, home[0], .02, home[1], 0, 0, 0, home); b.still = true; b.qx = b.qz = 0; b.y = b.low; } for (const s of level.solids) if (s.y1 > .1 && s.y1 < 4 && s.x1 > y.x0 - 6 && s.x0 < y.x1 + 6 && s.z1 > y.z0 - 6 && s.z0 < y.z1 + 6) floors.push({ x0: s.x0, x1: s.x1, z0: -s.z1, z1: -s.z0, y1: s.y1 }); }
  for (const t of level.stuff?.list ?? level.things?.list ?? []) if (t.look === 'pillow') pillows.push({ t, squash: 0, speed: 0, rest: 0, was: null });
  const lamps = (level.moving ?? []).filter(m => m.kind === 'lamp'), DUST = 90; for (const l of lamps) { l.dust = new Float32Array(DUST * 4); for (let i = 0; i < DUST; i++) { const a = rnd() * 6.283, r = sqrt(rnd()) * 3; l.dust.set([cos(a) * r, rnd() * 3.9, sin(a) * r, rnd()], i * 4); } l.place = placeOf(level, { x: l.x }); }
  const wet = makeWet(level, { air, rnd, news, placeOf }), big = makeBig(level, { air, news, placeOf }), shary = makeBalls(level, { air, rnd, news, placeOf, wet, big }); if (shary) wet?.pools.push(shary.pool); const pero = makeQuill(level, { air, rnd, news, placeOf, big }), gazeta = makePaper(level, { air, news, placeOf }), soap = makeSoap(level, { air, news, placeOf, wet, big, gazeta }); if (soap) wet?.pools.push(soap.pool);
  // Пылинки: плывут вместе с воздухом, вылетела из света: появилась с другой стороны
  function motes(l, dt) { const { dust } = l, list = air.near(l.x, 1.6, -l.z, 4); for (let i = 0; i < DUST; i++) { const j = i * 4, s = dust[j + 3], W = air.at(l.x + dust[j], dust[j + 1], -l.z + dust[j + 2], list), k = .55 * dt; dust[j] += W.x * k + sin(time * .5 + s * 40) * .05 * dt; dust[j + 1] += W.y * k + (.02 + .06 * sin(time * .37 + s * 60)) * dt; dust[j + 2] += W.z * k; const r = hypot(dust[j], dust[j + 2]); if (r > 3.1) { dust[j] *= -3 / r; dust[j + 2] *= -3 / r; } if (dust[j + 1] > 4) dust[j + 1] = .1; else if (dust[j + 1] < .05) dust[j + 1] = 3.9; } }

  // Шары, из которых состоят деды: где были кадр назад и где сейчас
  function body(o, limbs) {
    let m = men.get(o); const raw = limbs ?? stout(o).map(([x, y, z, r]) => [o.x + x, o.y + y, -o.z + z, r]); if (!m || m.balls.length !== raw.length) men.set(o, m = { balls: raw.map(([x, y, z, r]) => ({ x, y, z, r, px: x, py: y, pz: z })), x: o.x, y: o.y, z: o.z, way: 0, ground: true });
    const jump = hypot(o.x - m.x, o.y - m.y, o.z - m.z) > 2.2 || o.dead; m.balls.forEach((b, i) => { const [x, y, z, r] = raw[i]; Object.assign(b, { px: jump ? x : b.x, py: jump ? y : b.y, pz: jump ? z : b.z, x, y, z, r: o.dead ? 0 : r }); }); m.jump = jump; return m;
  }
  // Что каждый дед делает с воздухом
  function stir({ hero: o, events = [] }, dt) {
    const m = men.get(o), vx = (o.x - m.x) / dt, vy = (o.y - m.y) / dt, vz = -(o.z - m.z) / dt; Object.assign(m, { x: o.x, y: o.y, z: o.z }); if (m.jump) return; const v = min(30, hypot(vx, vy, vz)), k = LIVE.wake * v / (hypot(vx, vy, vz) || 1) * min(1, v / 4);
    if ((m.way += v * dt) > .42 && v > 1.5) { m.way = 0; air.ball(o.x, o.y + (o.low ? .3 : .55), -o.z, vx * k, vy * k * .5 + v * .09, vz * k, .85 + v * .02, .5 + v * .03); if (o.ground) air.ball(o.x, o.y + .1, -o.z, vx * k * .6, v * .5, vz * k * .6, .8, .38); }
    for (const e of events) { if (e === 'thud') { air.ring(o.x, o.y, -o.z, 17); air.quake(o.x, -o.z, 170); news.push({ look: 'gust', power: 9, x: o.x, y: o.y, z: o.z }); } else if (e === 'land') air.ring(o.x, o.y, -o.z, min(7, 1 + o.hit * .22), 1.5, .3); else if (e === 'second') air.ring(o.x, o.y - .2, -o.z, 5, 1.3, .3); }
  }
  // Мимо едет дрезина или катится шар: тоже ветер
  function passing(here, dt) {
    for (const t of level.things?.list ?? []) { if (t.fixed || !t.p || t.place !== here || t.reach < .35) continue; const old = flown.get(t); if (!old) { flown.set(t, { x: t.p.x, y: t.p.y, z: t.p.z, way: 0 }); continue; } const vx = (t.p.x - old.x) / dt, vy = (t.p.y - old.y) / dt, vz = -(t.p.z - old.z) / dt, v = hypot(vx, vy, vz); old.x = t.p.x; old.y = t.p.y; old.z = t.p.z; if (v < 2.5 || v > 60) continue; if ((old.way += v * dt) < .7 || !near(t.p.x, t.p.y, -t.p.z, t.reach + 2)) continue; old.way = 0; air.ball(t.p.x, t.p.y + .2, -t.p.z, vx * .7, vy * .3 + v * .06, vz * .7, t.reach + 1.1, .8); }
  }
  const near = (x, y, z, r) => [...nets, ...big?.lines ?? []].some(S => hypot(S.mid[0] - x, S.mid[2] - z) < S.reach + r) || yards.some(q => x > q.x0 - r && x < q.x1 + r && -z > q.z0 - r && -z < q.z1 + r);
  function sneezes() { for (const g of level.chih?.gusts ?? []) { if (blown.has(g)) continue; blown.add(g); if (g.down) air.ring(g.x, g.y, -g.z, 20 * g.power * max(.3, g.push), 2.5 + 2 * g.power, .5); else air.jet(g.x, g.y, -g.z, g.dx, g.dy, -g.dz, 27 * mix(.45, 1, g.power), g.range + 1.5); } }
  // Пух: сколько перьев вылетает и куда
  function plume(x, y, z, n, up, wide) { if (n > 20) for (const [r, v, life] of [[1.1, 13, .5], [1.7, 7, 1.1]]) air.ball(x, y + .7, z, 0, v, 0, r, life); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = rnd(), v = wide * (.3 + .7 * rnd()); bits.put(0, x + cos(a) * r * .5, y + rnd() * .25, z + sin(a) * r * .4, cos(a) * v, up * (.35 + .75 * rnd()), sin(a) * v); } }
  function plump(people, dt) {
    for (const q of pillows) {
      const { t } = q; if (!t.p) continue; const on = people.find(({ hero: o }) => o.on?.thing === t), slam = people.find(({ hero: o, events = [] }) => events.includes('thud') && hypot(o.x - t.p.x, o.z - t.p.z) < 1.35 && abs(o.y - t.p.y) < 1), v = t.v ?? { x: 0, y: 0, z: 0 }, hit = q.was ? hypot(v.x - q.was.x, v.y - q.was.y, v.z - q.was.z) : 0; q.was = { x: v.x, y: v.y, z: v.z }; q.rest = max(0, q.rest - dt);
      if (slam && !(q.rest > .3)) { q.speed += 13; q.rest = .45; plume(t.p.x, t.p.y + .1, -t.p.z, 46, 9, 5); news.push({ look: 'pillow', power: 9, x: t.p.x, y: t.p.y, z: t.p.z }); } else if (on && !q.on) { q.speed += 5; plume(t.p.x, t.p.y, -t.p.z, 5, 2.5, 2.4); news.push({ look: 'pillow', power: 4, x: t.p.x, y: t.p.y, z: t.p.z }); } else if (hit > 5 && !q.rest) { q.speed += min(8, hit * .5); q.rest = .2; plume(t.p.x, t.p.y, -t.p.z, min(12, round(hit * .8)), 2.6, 3); news.push({ look: 'pillow', power: min(7, hit * .5), x: t.p.x, y: t.p.y, z: t.p.z }); }
      q.on = !!on; const n = ceil(dt * 240), h = dt / n; for (let i = 0; i < n; i++) { q.speed += (((on ? .5 : 0) - q.squash) * 260 - q.speed * 11) * h; q.squash = clamp(q.squash + q.speed * h, -.35, .8); }
    }
  }

  // people: [{ hero, events }], limbs: по списку шаров [x, y, z, r] на каждого, в осях картинки. Раз в кадр, когда деды уже шагнули
  function step(here, people, dt, limbs = null) {
    news.length = 0; if (!dt) return; dt = min(dt, .05); time += dt; const balls = me.balls = people.flatMap((p, i) => body(p.hero, limbs?.[i]).balls); for (const p of people) stir(p, dt); sneezes(); passing(here, dt);
    const n = clamp(ceil(dt / LIVE.step - .05), 1, 6), h = dt / n, far = (x, z) => min(...people.map(({ hero: o }) => hypot(o.x - x, -o.z - z))), live = nets.filter(S => S.live = S.place === here && far(S.mid[0], S.mid[2]) - S.reach < LIVE.near), reset = (level.things?.plates ?? []).some(p => p.zone === 'dvor' && p.on && p.glow === 1); let up = 0;
    if (reset) for (const S of nets) for (const t of S.pieces ?? []) if (t.loose) t.call = true;
    for (let k = 0; k < n; k++) { air.step(h); if (yards.some(y => y.place === here)) up = bits.step(h, air.puffs, air, time, floors, balls); }
    const m = min(24, floor((rest += dt) / TINY)); rest = min(rest - m * TINY, TINY); for (let k = 1; k <= m; k++, tick++) for (const S of live) { const cloth = S.kind === 'laundry'; if (tick % LIVE.sub === 0 || !S.ready) { S.ready = true; (cloth ? winds : sways)(S, balls, air); } (cloth ? hang : dangle)(S, k / m, 1 / m); }
    loud.cloth = loud.beads = 0; for (const S of live) { if (S.kind === 'laundry') { for (const t of S.pieces) { loosen(S, t, air, dt, balls, news); loud.cloth = max(loud.cloth, clamp((t.flap - 1.6) / 7)); } } else if (S.kind === 'beads') loud.beads = max(loud.beads, clamp(S.rattle)); show(S, rest / TINY); if (S.kind === 'laundry') normals(S); } loud.paper = clamp(up / 40); plump(people, dt); wet?.step(here, people, balls, !!limbs, dt, n, h, reset); big?.step(here, people, balls, dt); shary?.step(here, people, balls, dt); pero?.step(here, people, balls, dt, reset); gazeta?.step(here, people, balls, dt, reset); for (const f of level.lively ?? []) f(here, people, balls, dt, reset); soap?.step(here, people, balls, dt, reset); for (const l of lamps) if (l.place === here && far(l.x, -l.z) < 26) motes(l, dt);
    for (const b of bits.list) if (b.home && (reset || abs(b.x - b.home[0]) > 16 || abs(b.z - b.home[1]) > 16)) { Object.assign(b, { x: b.home[0], y: reset ? 2 + b.seed * 2 : b.low, z: b.home[1], vx: 0, vy: 0, vz: 0, still: !reset, born: 0 }); }
  }
  // Столбы, на которых висит живое, и столбы беседки: в solids они bed, камера смотрит мимо них. Стеной они становятся, только когда стоят у самого объектива (zhivoe-steny.js)
  const posts = (level.solids ?? []).filter(s => s.bed && s.y0 < 1 && s.y1 - s.y0 > 2 && max(s.x1 - s.x0, s.z1 - s.z0) < .7 && [...nets, ...big?.lines ?? []].some(S => hypot((s.x0 + s.x1) / 2 - S.mid[0], -(s.z0 + s.z1) / 2 - S.mid[2]) < S.reach + 1.5)), sheets = makeWalls([...nets, ...big?.lines ?? []].flatMap(S => (S.pieces ?? S.things ?? []).map(t => ({ S, t }))), posts, () => time);
  const me = { nets, news, loud, air, bits, pillows, lamps, yards, wet, big, shary, pero, gazeta, soap, walls: men => [...gazeta?.walls(men) ?? [], ...sheets(men)], step, plume, balls: [], get time() { return time; } }; return me;
}
