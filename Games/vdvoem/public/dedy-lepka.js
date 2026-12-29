// Лепка полем. Тело задано функцией f(x, y, z): минус внутри, плюс снаружи, ноль это кожа. Сетка сама ложится на ноль,
// поэтому пальцы, ладонь и запястье выходят одним куском, без стыков. Счёт примерный, но у самой кожи точный.
import * as T from './lib/three.js';

const { abs, max, min, sqrt } = Math;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0); return min(a, b) - h * h / (4 * k); }; // слить мягко
export const smax = (a, b, k) => -smin(-a, -b, k);

// Сетка по полю в ящике lo..hi с шагом cell. eps: насколько мелкий рельеф видят нормали
// half: слева и справа поле одинаковое, лепим только x >= 0, точки на середине стоят ровно на x = 0. Вторую половину отражает flip
export function sculpt(f, lo, hi, cell, { relax = 3, eps = cell * .3, keep = null, half = false } = {}) {
  if (half) lo = [-cell / 2, lo[1], lo[2]];
  const N = [0, 1, 2].map(i => max(2, Math.ceil((hi[i] - lo[i]) / cell))), [nx, ny, nz] = N, sx = nx + 1, sy = ny + 1, sz = nz + 1, val = new Float32Array(sx * sy * sz), B = 4, far = B * cell * .87 * 1.35;
  // Блоки вдали от кожи пропускаем: считаем только то, что рядом с нулём
  for (let bz = 0; bz < sz; bz += B) for (let by = 0; by < sy; by += B) for (let bx = 0; bx < sx; bx += B) {
    const c = f(lo[0] + (bx + (B - 1) / 2) * cell, lo[1] + (by + (B - 1) / 2) * cell, lo[2] + (bz + (B - 1) / 2) * cell), skip = abs(c) > far;
    for (let k = bz; k < min(sz, bz + B); k++) for (let j = by; j < min(sy, by + B); j++) for (let i = bx; i < min(sx, bx + B); i++) val[i + sx * (j + sy * k)] = skip ? c : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  // Точка в каждом кубике, который кожа пересекает
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], corner = [0, 1, sx, sx + 1, sx * sy, sx * sy + 1, sx * sy + sx, sx * sy + sx + 1], edge = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = i + sx * (j + sy * k); let m = 0; for (let c = 0; c < 8; c++) { v[c] = val[o + corner[c]]; if (v[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of edge) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    at[i + nx * (j + ny * k)] = P.length / 3; P.push(half && i === 0 ? 0 : lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  const quads = [], cellAt = (i, j, k) => at[i + nx * (j + ny * k)];
  for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const o = i + sx * (j + sy * k), a = val[o] < 0;
    if (i < nx && j > 0 && k > 0 && j < ny && k < nz && a !== val[o + 1] < 0) { const q = [cellAt(i, j - 1, k - 1), cellAt(i, j, k - 1), cellAt(i, j, k), cellAt(i, j - 1, k)]; quads.push(a ? q : q.reverse()); }
    if (j < ny && i > 0 && k > 0 && i < nx && k < nz && a !== val[o + sx] < 0) { const q = [cellAt(i - 1, j, k - 1), cellAt(i - 1, j, k), cellAt(i, j, k), cellAt(i, j, k - 1)]; quads.push(a ? q : q.reverse()); }
    if (k < nz && i > 0 && j > 0 && i < nx && j < ny && a !== val[o + sx * sy] < 0) { const q = [cellAt(i - 1, j - 1, k), cellAt(i, j - 1, k), cellAt(i, j, k), cellAt(i - 1, j, k)]; quads.push(a ? q : q.reverse()); } }
  const count = P.length / 3, p = new Float32Array(P), g = new Float32Array(3), grad = (x, y, z, e) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), k = .25 / e; g[0] = (a - b - c + d) * k; g[1] = (-a - b + c + d) * k; g[2] = (-a + b - c + d) * k; return (a + b + c + d) / 4; };
  const n = new Float32Array(count * 3), mid = half ? Uint8Array.from({ length: count }, (_, i) => p[i * 3] === 0 ? 1 : 0) : null, land = e => { for (let o = 0; o < count * 3; o += 3) { const d = grad(p[o], p[o + 1], p[o + 2], e), l = 1 / sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2] + 1e-6), s = max(-cell, min(cell, d * l)); for (let c = 0; c < 3; c++) { n[o + c] = g[c] * l; p[o + c] -= n[o + c] * s; } if (half && mid[o / 3]) { p[o] = n[o] = 0; const q = 1 / sqrt(n[o + 1] ** 2 + n[o + 2] ** 2 + 1e-9); n[o + 1] *= q; n[o + 2] *= q; } } };
  // Точки расходятся по коже ровнее, потом снова садятся на неё
  land(cell * .3); const sum = new Float32Array(count * 3), num = new Float32Array(count);
  for (let r = 0; r < relax; r++) { sum.fill(0); num.fill(0); for (const q of quads) for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) & 3]; for (let c = 0; c < 3; c++) { sum[a * 3 + c] += p[b * 3 + c]; sum[b * 3 + c] += p[a * 3 + c]; } num[a]++; num[b]++; }
    for (let i = 0; i < count; i++) if (num[i]) { const o = i * 3, dx = half && mid[i] ? 0 : sum[o] / num[i] - p[o], dy = sum[o + 1] / num[i] - p[o + 1], dz = sum[o + 2] / num[i] - p[o + 2], k = dx * n[o] + dy * n[o + 1] + dz * n[o + 2]; p[o] += .6 * (dx - n[o] * k); p[o + 1] += .6 * (dy - n[o + 1] * k); p[o + 2] += .6 * (dz - n[o + 2] * k); } land(cell * .3); }
  if (eps !== cell * .3) for (let i = 0; i < count; i++) { const o = i * 3; grad(p[o], p[o + 1], p[o + 2], eps); if (half && mid[i]) g[0] = 0; const l = 1 / (sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) + 1e-6); n[o] = g[0] * l; n[o + 1] = g[1] * l; n[o + 2] = g[2] * l; }
  const ix = [], dist = (a, b) => (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2, use = keep ? new Uint8Array(count) : null; if (keep) for (let i = 0; i < count; i++) use[i] = keep(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) ? 1 : 0;
  for (const [a, b, c, d] of quads) { if (a < 0 || b < 0 || c < 0 || d < 0 || use && !(use[a] || use[b] || use[c] || use[d])) continue; if (dist(a, c) < dist(b, d)) ix.push(a, b, c, a, c, d); else ix.push(a, b, d, b, c, d); }
  // Точки, которые никому не нужны, выбрасываем
  const to = new Int32Array(count).fill(-1); let m = 0; for (let i = 0; i < ix.length; i++) { const o = ix[i]; if (to[o] < 0) to[o] = m++; ix[i] = to[o]; } const P2 = new Float32Array(m * 3), N2 = new Float32Array(m * 3); for (let i = 0; i < count; i++) if (to[i] >= 0) for (let c = 0; c < 3; c++) { P2[to[i] * 3 + c] = p[i * 3 + c]; N2[to[i] * 3 + c] = n[i * 3 + c]; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P2, 3)); out.setAttribute('normal', new T.BufferAttribute(N2, 3)); out.setIndex(ix); return out;
}
// Зеркальная копия: x меняет знак, лицо остаётся снаружи
export const flip = g => { const q = g.clone().scale(-1, 1, 1), ix = q.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } return q; };
// Рельеф fn(x, y), посчитанный один раз сеткой nx на ny: потом берётся быстро
export const relief = (fn, x0, x1, nx, y0, y1, ny) => { const h = new Float32Array((nx + 1) * (ny + 1)), kx = nx / (x1 - x0), ky = ny / (y1 - y0); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) h[i + j * (nx + 1)] = fn(x0 + i / kx, y0 + j / ky); return (x, y) => { const u = max(0, min(nx - .001, (x - x0) * kx)), v = max(0, min(ny - .001, (y - y0) * ky)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = i + j * (nx + 1), q = o + nx + 1; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[q] * (1 - a) + h[q + 1] * a) * b; }; };
// Тень в складках: сколько места перед кожей. 1 открыто, 0 щель
export function shade(f, g, reach) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { let o = 0, w = 0; for (const [h, k] of [[.35, 1], [.7, .8], [1, .6]]) { const r = reach * h; o += k * max(0, min(1, f(p.getX(i) + n.getX(i) * r, p.getY(i) + n.getY(i) * r, p.getZ(i) + n.getZ(i) * r) / r)); w += k; } a[i] = o / w; } return a;
}
