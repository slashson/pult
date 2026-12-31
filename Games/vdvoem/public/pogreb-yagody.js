// Что плавает в банках: кубик пространства, который повторяется во все стороны. В каждой точке записано, сколько до ближайшей ягоды и которая она по счёту.
// По кубику луч шагает от ягоды к ягоде, а саму ягоду считает точно, поэтому край у неё ровный. Так делают и шейдер банки, и расчёт света: тени от вишен на полке падают там, где вишни нарисованы.
import { take } from './zapas.js';
const BAG = new Map(), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const REACH = .6; // дальше этого расстояние не пишем: 0…255 это -REACH…+REACH
export const LIFT = { cherry: .54, apricot: .58, plum: .92, cucumber: 2.42 }, HEAP = .8, MOST = 40; // LIFT: на сколько ягода торчит над своей серединой. Горка сверху не срезана: лежат только те ягоды, чья середина ниже края, а край у каждой свой, разброс HEAP. MOST: больше ягод в кубик не класть
export const tile = kind => { if (!BAG.has(kind)) BAG.set(kind, take(kind, 'pogreb-yagody.js', () => pack(kind))); return BAG.get(kind); };
function pack(kind) {
  let seed = 7 + kind.length * 91; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, n = 48, balls = [];
  // L: сторона кубика в клетках. squash: сплюснуты, tall: вытянуты вверх
  const K = { cherry: { L: 3.2, r: [.44, .52], many: 40, tall: 1 }, apricot: { L: 4.8, r: [.72, .9], many: 30, tall: .62 }, plum: { L: 4, r: [.6, .72], many: 26, tall: 1.25 }, cucumber: { L: 5.4, r: [.62, .8], many: 14, tall: 3 } }[kind], { L, tall } = K, wrap = d => d - Math.round(d / L) * L;
  for (let i = 0; i < K.many; i++) balls.push({ p: [rnd() * L, rnd() * L, rnd() * L], r: K.r[0] + rnd() * (K.r[1] - K.r[0]), a: rnd() * 6.28, b: (rnd() - .5) * .5 });
  // Расталкиваем, пока не перестанут сидеть друг в друге
  for (let pass = 0; pass < 220; pass++) for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { const A = balls[i], B = balls[j], d = [wrap(B.p[0] - A.p[0]), wrap(B.p[1] - A.p[1]) / tall, wrap(B.p[2] - A.p[2])], l = Math.hypot(...d) || 1e-3, gap = A.r + B.r - l; if (gap <= 0) continue; for (let k = 0; k < 3; k++) { const m = d[k] / l * gap * .26 * (k === 1 ? tall : 1); A.p[k] -= m; B.p[k] += m; } }
  const data = new Uint8Array(n * n * n * 2), ball = new Float32Array(MOST * 4); balls.forEach((b, i) => ball.set([...b.p.map(v => ((v % L) + L) % L), b.r], i * 4));
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const q = [(x + .5) / n * L, (y + .5) / n * L, (z + .5) / n * L]; let best = 9, who = 0;
    balls.forEach((b, i) => { const d = [wrap(q[0] - b.p[0]), wrap(q[1] - b.p[1]) / tall, wrap(q[2] - b.p[2])], l = (Math.hypot(...d) - b.r) * Math.min(1, tall); if (l < best) { best = l; who = i; } });
    const o = (z * n * n + y * n + x) * 2; data[o] = Math.round((clamp(best / REACH, -1, 1) * .5 + .5) * 255); data[o + 1] = who;
  }
  return { n, L, tall, data, ball };
}
// То же, что в шейдере, для расчёта света. Из точки в сторону d не дальше far; top: край горки, wave: на сколько сдвинут кубик этой банки. Отдаёт расстояние или -1, в FACE кладёт, куда смотрит кожица
export const FACE = [0, 0, 0];
export function meet(kind, x, y, z, dx, dy, dz, far, top, wave) {
  const { n, L, tall, data, ball } = tile(kind), lift = LIFT[kind] + HEAP / 2, vy = dy / tall, A = dx * dx + vy * vy + dz * dz, at = v => { const i = Math.floor(v / L * n) % n; return i < 0 ? i + n : i; }, near = v => v - L * Math.floor(v / L + .5);
  for (let i = 0, g = 0; i < 40 && g < far; i++) {
    const X = x + dx * g, Y = y + dy * g + wave, Z = z + dz * g, up = Y - wave - top; if (up > lift) { if (dy > -.02) return -1; g += (up - lift) / -dy + .01; continue; }
    const o = (at(Z) * n * n + at(Y) * n + at(X)) * 2, d = (data[o] / 255 * 2 - 1) * REACH, b = data[o + 1] * 4, r = ball[b + 3], a = near(X - ball[b]), c = near(Y - ball[b + 1]), e = near(Z - ball[b + 2]), cy = c / tall, B = a * dx + cy * vy + e * dz, h = B * B - A * (a * a + cy * cy + e * e - r * r); let step = Math.max(d, .12);
    if (h > 0) { const s = Math.sqrt(h), t0 = Math.max(-g, (-B - s) / A), t1 = (-B + s) / A; if (t1 > 0 && t0 < step + .01) { if (up - c > (r * 91.7 % 1 - .5) * HEAP) step = Math.max(t1, .1); else { if (g + t0 > far) return -1; const nx = a + dx * t0, ny = (c + dy * t0) / tall / tall, nz = e + dz * t0, l = Math.hypot(nx, ny, nz) || 1; FACE[0] = nx / l; FACE[1] = ny / l; FACE[2] = nz / l; return g + t0; } } }
    g += step;
  }
  return -1;
}
