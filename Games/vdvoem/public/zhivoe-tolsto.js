// Ткань под размер дедов. Они ростом с рюмку, поэтому полотенце для них толстое, как матрас: складки широкие и редкие, качается медленно и тяжело, плетение крупное.
// Раз складки большие, то и считать надо редко: точка раз в полклетки вместо семи на клетку. Гладкой её делает видеокарта: через эти точки проходит плавная поверхность, каждую мелочь считает уже она (zhivoe-tolsto-vid.js).
// Запись в soft: { kind: 'giant', from: [x, z], to: [x, z], y, sag, items: [{ look, shape, s, w, h, thick, nx, ny, pins, slack, stiff }] }. s: где на верёвке начинается, pins: где прищепки, доли ширины, slack: насколько теснее они стоят, чем позволяет ширина (тогда лишнее ложится складками, waves: сколько их), stiff: как держит изгиб, give: как держит сжатие.
// Экрана здесь нет. Оси картинки: z НАРУЖУ, как в zhivoe.js. Дедов ткань не толкает и не держит.

const { min, max, abs, sqrt, hypot, sin, cos, exp, PI, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const BIG = {
  step: 1 / 240,          // шаг ВСЕГДА один, как бы ни шли кадры: иначе ткань дрожит
  g: 20, near: 34,
  drag: .16, gust: .075, slide: .04, // слабому ветру такую ткань почти не сдвинуть, а сильный порыв наваливается всем весом: сила растёт как квадрат
  shock: 80,              // удар вниз рядом: волна по полу бьёт ткань снизу
  numb: 7,                // как быстро соседние точки сравнивают скорость: мелкая рябь гаснет сразу, а вся вещь качается долго
  calm: .22,              // и само качание потихоньку гаснет
  rub: .22,               // трение о деда за шаг
  line: 11, taut: 5,      // верёвка: как быстро возвращается и как быстро успокаивается
};
const H = BIG.step, NONE = [];

/* ---------- выкройки ---------- */
// Где на плоскости лежит точка вещи (u, v от 0 до 1): a вдоль верёвки, b вниз. Носок изогнут, и петли на нём идут по ноге, как у настоящего
const curve = (pts, v) => { let i = 0; while (i < pts.length - 2 && v > pts[i + 1][0]) i++; const at = k => pts[clamp(k, 0, pts.length - 1)], [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = clamp((v - p1[0]) / (p2[0] - p1[0])), slope = (a, b, c) => (b - a) / (c || 1e-6); return [1, 2].map(c => { const m1 = slope(p0[c], p2[c], p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = slope(p1[c], p3[c], p3[0] - p1[0]) * (p2[0] - p1[0]), f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * p1[c] + (f3 - 2 * f2 + f) * m1 + (3 * f2 - 2 * f3) * p2[c] + (f3 - f2) * m2; }); };
const HEEL = [[0, 0, 0], [.16, .02, 1.15], [.32, .06, 2.35], [.46, .02, 3.7], [.56, .02, 4.75], [.67, .58, 5.68], [.78, 1.6, 6.02], [.9, 2.72, 6.08], [1, 3.62, 5.78]], SHIN = [[0, 1.7, 0], [.16, 1.68, 1.05], [.32, 1.65, 2.15], [.46, 1.68, 3.1], [.56, 1.78, 3.68], [.67, 2.02, 4.1], [.78, 2.42, 4.36], [.9, 3.12, 4.52], [1, 3.8, 5.12]];
export const SHAPES = {
  list: ({ w, h }) => (u, v) => [u * w, v * h],
  nosok: ({ w, h }) => (u, v) => { const [a, b] = curve(HEEL, v), [c, d] = curve(SHIN, v); return [mix(a, c, u) * w / 1.7, mix(b, d, u) * h / 6.1]; },
};

/* ---------- верёвка с вещами ---------- */
function line({ from, to, y, sag = .3, items }) {
  const len = hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / len, uz = -(to[1] - from[1]) / len, at = (s, down = 0, out = 0) => [from[0] + ux * s - uz * out, y - sag * 4 * s / len * (1 - s / len) - down, -from[1] + uz * s + ux * out];
  const X = [], M = [], A = [], B = [], R = [], K = [], C = [], dot = (p, light) => { X.push(...p); return M.push(light) - 1; }, tie = (a, b, k, c, r = hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2])) => { A.push(a * 3); B.push(b * 3); R.push(r); K.push(k); C.push(c); return A.length - 1; };
  // Узлы верёвки ровно под прищепками, промежутки поровну
  const spot = (t, u) => t.s + u * t.w * (t.slack ?? 1), marks = [0]; for (const s of [...items.flatMap(t => t.pins.map(u => spot(t, u))), len].sort((a, b) => a - b)) { const a = marks.at(-1), k = max(1, round((s - a) / .55)); if (s - a > .05) for (let i = 1; i <= k; i++) marks.push(a + (s - a) * i / k); }
  const n = marks.length - 1, rope = marks.map((s, i) => dot(at(s), i % n ? .06 : 0)), knot = s => rope[marks.reduce((b, m, i) => abs(m - s) < abs(marks[b] - s) ? i : b, 0)]; for (let i = 0; i < n; i++) tie(rope[i], rope[i + 1], .5, .5); const things = [];
  for (const t of items) {
    const { nx, ny } = t, plan = SHAPES[t.shape ?? 'list'](t), flat = new Float32Array((nx + 1) * (ny + 1) * 2), first = M.length, id = (i, j) => first + j * (nx + 1) + i, far = (a, b) => hypot(flat[(a - first) * 2] - flat[(b - first) * 2], flat[(a - first) * 2 + 1] - flat[(b - first) * 2 + 1]), tight = t.slack ?? 1;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [a, b] = plan(i / nx, j / ny); flat.set([a, b], (j * (nx + 1) + i) * 2); dot(at(t.s + a * tight, b + .1, sin(i / nx * PI * 2 * (t.waves ?? 1) + (t.turn ?? .6)) * min(1, j / 3 + .2) * t.w / (t.waves ?? 1) / PI * sqrt(1 - tight)), 1); }
    const pair = (a, b, k, c, part = 1) => tie(a, b, k, c, far(a, b) * part), stiff = t.stiff ?? .15, give = t.give ?? .3, quads = [], near = new Int32Array((nx + 1) * (ny + 1) * 4), edges = A.length; // тянуться не даёт, а сжаться чуть-чуть может: это мелкие морщины, которых мы не считаем
    for (let j = 0; j <= ny; j++) { for (let i = 0; i < nx; i++) pair(id(i, j), id(i + 1, j), 1, give); if (j < ny) for (let i = 0; i <= nx; i++) pair(id(i, j), id(i, j + 1), 1, give); } const crossed = A.length;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { pair(id(i, j), id(i + 1, j + 1), .35, give * .4); pair(id(i + 1, j), id(i, j + 1), .35, give * .4); quads.push(id(i, j) * 3, id(i + 1, j) * 3, id(i + 1, j + 1) * 3, id(i, j + 1) * 3); }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { if (i + 2 <= nx) pair(id(i, j), id(i + 2, j), 0, stiff, .985); if (j + 2 <= ny) pair(id(i, j), id(i, j + 2), 0, stiff, .985); const k = (j * (nx + 1) + i) * 4; near.set([id(max(0, i - 1), j) * 3, id(min(nx, i + 1), j) * 3, id(i, max(0, j - 1)) * 3, id(i, min(ny, j + 1)) * 3], k); }
    const last = M.length, wide = max(...t.pins) - min(...t.pins); things.push({ ...t, thick: t.thick ?? .1, flat, first, last, quads: Int32Array.from(quads), near, edges: [edges, crossed], c: new Float32Array((nx + 3) * (ny + 3) * 4), pins: t.pins.map(u => { const d = id(round(u * nx), 0), q = knot(spot(t, u)); return { dot: d, node: q, tie: tie(d, q, 1, 1, .1), load: (last - first) / t.pins.length }; }), x: 0, y: 0, z: 0, r: 0, balls: [], push: 0, was: 0, wide });
  }
  const w = Float32Array.from(M), N = M.length, share = side => Float32Array.from(A, (_, i) => { const a = w[A[i] / 3], b = w[B[i] / 3]; return a + b ? (side ? b : a) / (a + b) : 0; }), x = new Float32Array(X);
  return { kind: 'giant', n: N, x, p: x.slice(), v: x.slice(), a: new Float32Array(N * 3), n3: new Float32Array(N * 3), w, home: x.slice(), A: Int32Array.from(A), B: Int32Array.from(B), R: Float32Array.from(R), K: Float32Array.from(K), C: Float32Array.from(C), fa: share(0), fb: share(1), rope: { first: rope[0], count: n + 1, ux, uz, marks }, things, mid: at(len / 2, 3.5), reach: len / 2 + 2, live: true };
}

/* ---------- один шаг ---------- */
function forces(S, air) { // воздух, вес, верёвка
  const { x, p, a, w, n3, home, rope, things } = S, q = 1 / H, list = air.near(...S.mid, S.reach + 2), shaky = air.quakes.length > 0;
  for (let i = rope.first, j = i * 3; i < rope.first + rope.count; i++, j += 3) { for (let c = 0; c < 3; c++) a[j + c] = -BIG.line * BIG.line * (x[j + c] - home[j + c]) - BIG.taut * (x[j + c] - p[j + c]) * q; if (shaky) a[j + 1] += air.tremor(x[j], x[j + 2]) * .8; }
  for (const t of things) {
    const quiet = !t.balls.length && t.push < .5; for (const e of t.pins) { const j = e.node * 3 + 1; if (quiet) e.load = clamp(e.load + (home[j] - x[j]) * BIG.line * BIG.line / w[e.node] / BIG.g * H * 3, 0, 600); a[j] += e.load * BIG.g * w[e.node]; } // верёвка провисает как задумано, сколько на какой прищепке висит, узнаёт сама
    let sx = 0, sy = 0, sz = 0, fast = 0; for (let i = t.first, j = i * 3, k = 0; i < t.last; i++, j += 3, k += 4) {
      const l = t.near[k], r = t.near[k + 1], u = t.near[k + 2], d = t.near[k + 3], ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[u] - x[d], by = x[u + 1] - x[d + 1], bz = x[u + 2] - x[d + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const s = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= s; ny *= s; nz *= s;
      const W = air.at(x[j], x[j + 1], x[j + 2], list), vx = (x[j] - p[j]) * q, vy = (x[j + 1] - p[j + 1]) * q, vz = (x[j + 2] - p[j + 2]) * q, e = (W.x - vx) * nx + (W.y - vy) * ny + (W.z - vz) * nz, f = e * (BIG.drag + BIG.gust * min(30, abs(e))), g = BIG.slide;
      a[j] = f * nx + (W.x - vx) * g - vx * BIG.calm; a[j + 1] = f * ny + (W.y - vy) * g - vy * BIG.calm - BIG.g; a[j + 2] = f * nz + (W.z - vz) * g - vz * BIG.calm; for (const h of shaky ? air.quakes : NONE) { const dx = x[j] - h.x, dz = x[j + 2] - h.z, l = hypot(dx, dz) || .01, late = h.age - l / 18; if (late < 0 || late > .13 || l > 5.5 || x[j + 1] > 4.5) continue; const s = BIG.shock * h.s / 170 * (1 - l / 5.5) * (1 - x[j + 1] / 4.5); a[j] += dx / l * s; a[j + 1] += s * .3; a[j + 2] += dz / l * s; } sx += x[j]; sy += x[j + 1]; sz += x[j + 2]; fast += vx * vx + vy * vy + vz * vz;
    }
    const c = t.last - t.first; t.x = sx / c; t.y = sy / c; t.z = sz / c; t.push += (sqrt(fast / c) - t.push) * min(1, H * 14);
  }
}
function move(S) { const { n, x, p, a, w } = S, hh = H * H; for (let i = 0, j = 0; i < n; i++, j += 3) { if (!w[i]) { p[j] = x[j]; p[j + 1] = x[j + 1]; p[j + 2] = x[j + 2]; continue; } for (let c = j; c < j + 3; c++) { const X = x[c]; x[c] = X + (X - p[c]) + a[c] * hh; p[c] = X; } } }
export function knit({ x, A, B, R, K, C, fa, fb }) { for (let i = 0, n = A.length; i < n; i++) { const a = A[i], b = B[i], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = d > R[i] ? K[i] : C[i]; if (!k) continue; const f = k * (1 - R[i] / d), u = f * fa[i], v = f * fb[i]; x[a] += dx * u; x[a + 1] += dy * u; x[a + 2] += dz * u; x[b] -= dx * v; x[b + 1] -= dy * v; x[b + 2] -= dz * v; } }
function numb(S, t) { const { x, p, A, B } = S, q = (1 - exp(-BIG.numb * H)) * .5; for (let i = t.edges[0]; i < t.edges[1]; i++) { const a = A[i], b = B[i]; for (let c = 0; c < 3; c++) { const d = (x[b + c] - p[b + c] - x[a + c] + p[a + c]) * q; p[a + c] -= d; p[b + c] += d; } } } // соседи сравнивают скорость

// Ближайшая к шару точка лоскута. Её доли от трёх углов: Wa, Wb, Wc
let Wa = 0, Wb = 0, Wc = 0;
function closest(x, a, b, c, px, py, pz) {
  const abx = x[b] - x[a], aby = x[b + 1] - x[a + 1], abz = x[b + 2] - x[a + 2], acx = x[c] - x[a], acy = x[c + 1] - x[a + 1], acz = x[c + 2] - x[a + 2], apx = px - x[a], apy = py - x[a + 1], apz = pz - x[a + 2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) { Wa = 1; Wb = Wc = 0; return; }
  const bpx = px - x[b], bpy = py - x[b + 1], bpz = pz - x[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) { Wb = 1; Wa = Wc = 0; return; } const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { Wb = d1 / (d1 - d3 || 1); Wa = 1 - Wb; Wc = 0; return; }
  const cpx = px - x[c], cpy = py - x[c + 1], cpz = pz - x[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) { Wc = 1; Wa = Wb = 0; return; } const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { Wc = d2 / (d2 - d6 || 1); Wa = 1 - Wc; Wb = 0; return; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { Wc = (d4 - d3) / (d4 - d3 + d5 - d6 || 1); Wb = 1 - Wc; Wa = 0; return; } const q = 1 / (va + vb + vc || 1); Wb = vb * q; Wc = vc * q; Wa = 1 - Wb - Wc;
}
// Дед состоит из шаров. Точек у ткани мало, поэтому шар ищет не точки, а лоскуты между ними: ближайшее место выходит на поверхность шара и едет с ним
export function press(S, t, b, at, part) {
  const { x, p } = S, R = b.r + t.thick / 2 + .04, RR = R * R, cx = b.px + (b.x - b.px) * at, cy = b.py + (b.y - b.py) * at, cz = b.pz + (b.z - b.pz) * at, mx = (b.x - b.px) * part, my = (b.y - b.py) * part, mz = (b.z - b.pz) * part, Q = t.quads; let hits = 0;
  for (let i = 0; i < Q.length; i += 4) {
    const a = Q[i], c = Q[i + 1], d = Q[i + 2], e = Q[i + 3]; if (min(x[a], x[c], x[d], x[e]) > cx + R || max(x[a], x[c], x[d], x[e]) < cx - R || min(x[a + 1], x[c + 1], x[d + 1], x[e + 1]) > cy + R || max(x[a + 1], x[c + 1], x[d + 1], x[e + 1]) < cy - R || min(x[a + 2], x[c + 2], x[d + 2], x[e + 2]) > cz + R || max(x[a + 2], x[c + 2], x[d + 2], x[e + 2]) < cz - R) continue;
    for (let half = 0; half < 2; half++) {
      const u = a, v = half ? d : c, w = half ? e : d; closest(x, u, v, w, cx, cy, cz); const dx = x[u] * Wa + x[v] * Wb + x[w] * Wc - cx, dy = x[u + 1] * Wa + x[v + 1] * Wb + x[w + 1] * Wc - cy, dz = x[u + 2] * Wa + x[v + 2] * Wb + x[w + 2] * Wc - cz, dd = dx * dx + dy * dy + dz * dz; if (dd >= RR) continue; hits++;
      const l = sqrt(dd) || 1e-6, nx = dx / l, ny = dy / l, nz = dz / l, f = (R - l) / (Wa * Wa + Wb * Wb + Wc * Wc); for (const [j, k] of [[u, Wa], [v, Wb], [w, Wc]]) { if (k < 1e-4) continue; x[j] += nx * f * k; x[j + 1] += ny * f * k; x[j + 2] += nz * f * k; let vx = x[j] - p[j] - mx, vy = x[j + 1] - p[j + 1] - my, vz = x[j + 2] - p[j + 2] - mz; const vn = vx * nx + vy * ny + vz * nz, s = BIG.rub; p[j] += (vn * nx + (vx - vn * nx) * s) * k; p[j + 1] += (vn * ny + (vy - vn * ny) * s) * k; p[j + 2] += (vn * nz + (vz - vn * nz) * s) * k; }
    }
  }
  return hits;
}
function tick(S, air, at, part) {
  const { x, p, home, rope } = S; forces(S, air); move(S); knit(S); knit(S);
  for (let i = rope.first, j = i * 3; i < rope.first + rope.count; i++, j += 3) { const { ux, uz } = rope, s = (x[j] - home[j]) * ux + (x[j + 2] - home[j + 2]) * uz, r = (p[j] - home[j]) * ux + (p[j + 2] - home[j + 2]) * uz; x[j] -= s * ux; x[j + 2] -= s * uz; p[j] -= r * ux; p[j + 2] -= r * uz; } // вдоль себя натянутая верёвка не едет
  for (const t of S.things) { numb(S, t); for (const b of t.balls) t.hits += press(S, t, b, at, part); const low = t.thick / 2 + .012; if (t.y < 6) for (let i = t.first, j = i * 3 + 1; i < t.last; i++, j += 3) if (x[j] < low) { x[j] = low; p[j] = low; p[j - 1] += (x[j - 1] - p[j - 1]) * .3; p[j + 1] += (x[j + 1] - p[j + 1]) * .3; } }
}

/* ---------- плавная поверхность ---------- */
// Кубический сплайн, который проходит ровно через точки. c: его опорные точки, по одной лишней с каждого края; по ним видеокарта сама найдёт любое место, наклон и изгиб
const SOLVE = Array.from({ length: 64 }, () => 0); { let k = 0; for (let i = 1; i < 64; i++) SOLVE[i] = k = 1 / (4 - k); }
function through(c, at, step, n) { // n промежутков, первая точка в at, соседняя через step
  for (let q = at; q < at + 3; q++) { let was = c[q]; for (let i = 1; i < n; i++) { const j = q + i * step, last = i === n - 1 ? c[q + n * step] : 0; was = (6 * c[j] - was - last) * SOLVE[i]; c[j] = was; } for (let i = n - 2; i > 0; i--) c[q + i * step] -= SOLVE[i] * c[q + (i + 1) * step]; c[q - step] = 2 * c[q] - c[q + step]; c[q + (n + 1) * step] = 2 * c[q + n * step] - c[q + (n - 1) * step]; }
}
export function smoothThrough(t, v) { const { c, nx, ny, first } = t, W = (nx + 3) * 4; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (first + j * (nx + 1) + i) * 3, b = (j + 1) * W + (i + 1) * 4; c[b] = v[a]; c[b + 1] = v[a + 1]; c[b + 2] = v[a + 2]; } for (let j = 0; j <= ny; j++) through(c, (j + 1) * W + 4, 4, nx); for (let i = -1; i <= nx + 1; i++) through(c, W + (i + 1) * 4, W, ny); }

/* ---------- всё вместе ---------- */
export function makeBig(level, { air, news, placeOf }) {
  const lines = (level.soft ?? []).filter(s => s.kind === 'giant').map(s => Object.assign(line(s), { place: placeOf(level, { x: (s.from[0] + s.to[0]) / 2 }) })); if (!lines.length) return null; let left = H / 2; const still = { near: () => [], at: () => ({ x: 0, y: 0, z: 0 }), quakes: [], tremor: () => 0 };
  const show = (S, k) => { const { x, p, v } = S; for (let j = 0; j < v.length; j++) v[j] = x[j] + (x[j] - p[j]) * k; for (const t of S.things) smoothThrough(t, v); };
  for (const S of lines) { for (const t of S.things) t.hits = 0; for (let i = 0; i < 900; i++) { tick(S, still, 1, 0); for (let j = 0; j < S.p.length; j++) S.p[j] += (S.x[j] - S.p[j]) * .012; } S.p.set(S.x); show(S, 0); } // пока игра открывается, ткань успевает повиснуть своими складками
  // Раз в кадр. balls: шары, из которых состоят деды
  function step(here, people, balls, dt) {
    const was = left, m = min(14, floor((left += dt) / H)); left = min(left - m * H, H); for (const S of lines) {
      S.live = S.place === here && min(...people.map(({ hero: o }) => hypot(o.x - S.mid[0], -o.z - S.mid[2]))) - S.reach < BIG.near; if (!S.live) continue;
      for (const t of S.things) { let r = 0; for (let i = t.first, j = i * 3; i < t.last; i += 3, j += 9) r = max(r, hypot(S.x[j] - t.x, S.x[j + 1] - t.y, S.x[j + 2] - t.z)); t.r = r; t.hits = 0; t.balls = balls.filter(b => b.r > 0 && hypot(b.x - t.x, b.y - t.y, b.z - t.z) < r + b.r + .6); }
      for (let k = 1; k <= m; k++) tick(S, air, min(1, (k * H - was) / dt), H / dt); show(S, left / H);
      for (const t of S.things) { if (t.hits && !t.touched) news.push({ look: 'heavy', power: clamp(1 + t.push * 2, 1, 9), x: t.balls[0]?.x ?? t.x, y: t.balls[0]?.y ?? 1, z: -(t.balls[0]?.z ?? t.z), of: t.look }); t.touched = t.hits ? .4 : max(0, (t.touched ?? 0) - dt); }
    }
  }
  return { lines, step };
}
