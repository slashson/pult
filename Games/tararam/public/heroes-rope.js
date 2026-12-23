// Верёвочка из точек: уши, хвост, концы шарфа. Живёт в мире, корень держит кукла, остальное догоняет само.
const STEP = 1 / 120, dx0 = (a, b, steps) => (a - b) / (steps * STEP);
export class Rope {
  // n точек, seg длина звена
  constructor(n, seg) { this.n = n; this.seg = seg; this.p = Array.from({ length: n }, () => [0, 0]); this.v = new Float64Array(n * 2); this.t = new Float64Array(n * 2); this.fresh = true; this.rest = 0; this.at = [0, 0]; }
  // Куда звенья тянутся: форма описана углами от корня. angle(k): направление звена, k доля длины 0..1; flip: зеркально
  aim(x, y, angle, len = 1) { const { t, n, seg } = this; let px = x, py = y; t[0] = x; t[1] = y; for (let i = 1; i < n; i++) { const a = angle((i - .5) / (n - 1)); px += Math.cos(a) * seg * len; py += Math.sin(a) * seg * len; t[i * 2] = px; t[i * 2 + 1] = py; } }
  settle() { const { p, v, t, n } = this; for (let i = 0; i < n; i++) { p[i][0] = t[i * 2]; p[i][1] = t[i * 2 + 1]; } v.fill(0); this.at[0] = t[0]; this.at[1] = t[1]; this.fresh = false; this.rest = 0; }
  // k: как сильно держит форму у корня и на конце, g тяжесть, d сопротивление воздуха, wind [x, y], floor(x): высота земли
  step(dt, { k0 = 200, k1 = 60, g = 0, d = 6, wx = 0, wy = 0, len = 1, floor = null, shake = 0, time = 0, bend = 9, snap = 0, calmer = .05, pad = 6 }) {
    const { p, v, t, n, at } = this, x1 = t[0], y1 = t[1]; if (this.fresh || Math.abs(x1 - at[0]) + Math.abs(y1 - at[1]) > 260) { this.settle(); return; }
    this.rest += dt; const steps = Math.min(8, Math.floor(this.rest / STEP + .001)); this.rest = Math.min(STEP, this.rest - steps * STEP); if (!steps) { p[0][0] = x1; p[0][1] = y1; return; }
    // calmer: звено гасит рывки относительно соседа, иначе лента хлещет сама по себе
    const x0 = at[0], y0 = at[1], hvx = dx0(x1, at[0], steps), hvy = dx0(y1, at[1], steps), seg = this.seg * len, dx = x1 - x0, dy = y1 - y0;
    for (let s = 1; s <= steps; s++) {
      const q = s / steps, back = 1 - q, hx = dx * back, hy = dy * back; p[0][0] = x0 + dx * q; p[0][1] = y0 + dy * q;
      for (let i = 1; i < n; i++) {
        const a = p[i], b = p[i - 1], u = i / (n - 1), k = k0 + (k1 - k0) * u, o = i * 2, ox = a[0], oy = a[1];
        const ph = time * 9 - u * 5 + i * .7, sh = shake * u * Math.sin(ph) * 60;
        v[o] += ((t[o] - hx - ox) * k + (wx - v[o]) * d) * STEP; v[o + 1] += ((t[o + 1] - hy - oy) * k + (wy - v[o + 1]) * d + g + sh) * STEP;
        let nx = ox + v[o] * STEP, ny = oy + v[o + 1] * STEP, ex = nx - b[0], ey = ny - b[1]; const l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l;
        // круче bend звено к звену не гнётся: лента не ломается
        const qx = i > 1 ? b[0] - p[i - 2][0] : t[2] - t[0], qy = i > 1 ? b[1] - p[i - 2][1] : t[3] - t[1], turn = Math.atan2(qx * ey - qy * ex, qx * ex + qy * ey), most = i > 1 ? bend : bend + 1; if (turn > most || turn < -most) { const c = Math.cos(turn > 0 ? most : -most), z = Math.sin(turn > 0 ? most : -most), m = Math.hypot(qx, qy) || 1; ex = (qx * c - qy * z) / m; ey = (qx * z + qy * c) / m; }
        nx = b[0] + ex * seg; ny = b[1] + ey * seg; if (floor) { const f = floor(nx) - pad; if (ny > f) ny = f; }
        const px = i > 1 ? v[o - 2] : hvx, py = i > 1 ? v[o - 1] : hvy; v[o] = (nx - ox) / STEP; v[o + 1] = (ny - oy) / STEP; v[o] += (px - v[o]) * calmer; v[o + 1] += (py - v[o + 1]) * calmer; a[0] = nx; a[1] = ny;
      }
    }
    if (snap > 0) for (let i = 1; i < n; i++) { p[i][0] += (t[i * 2] - p[i][0]) * snap; p[i][1] += (t[i * 2 + 1] - p[i][1]) * snap; }
    at[0] = x1; at[1] = y1;
  }
}
// Гладкая кривая по точкам верёвочки: out заполняем, per точек на звено
export function smooth(p, out, per) {
  const n = p.length; let o = 0;
  for (let i = 0; i + 1 < n; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)];
    for (let j = 0; j < per; j++) { const t = j / per, t2 = t * t, t3 = t2 * t, q = out[o++]; q[0] = .5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3); q[1] = .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3); } }
  out[o][0] = p[n - 1][0]; out[o][1] = p[n - 1][1]; return o + 1;
}
export const points = n => Array.from({ length: n }, () => [0, 0]);
