// Мягкая тень там, где деду тесно: под бородой, под мышками, под пузом, за ушами, в складках. Считается один раз, при сборке, и ложится в цвет вершин.
// Модельку раскладываем по кубикам, заливаем пустоту снаружи, размываем, и смотрим, сколько тела перед каждой вершиной.
const { floor, ceil, max, min, round, hypot } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x));

// clays: куски Clay из dedy.js. parts: [clay, с какой вершины, по какую, сколько закрывает (0..1), сколько темнеет само (0..1)], остальное по 1
export function soak(clays, parts = [], { cell = .11, dark = .62 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const { p } of clays) for (let i = 0; i < p.length; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; }
  for (let a = 0; a < 3; a++) { lo[a] -= 10 * cell; hi[a] += 10 * cell; } const [nx, ny, nz] = lo.map((v, a) => ceil((hi[a] - v) / cell) + 1), N = nx * ny * nz, Y = nx, Z = nx * ny, wall = new Uint8Array(N), full = new Float32Array(N), at = (x, y, z) => floor((x - lo[0]) / cell) + Y * floor((y - lo[1]) / cell) + Z * floor((z - lo[2]) / cell);
  const block = clays.map(c => new Float32Array(c.p.length / 3).fill(1)), take = clays.map(c => new Float32Array(c.p.length / 3).fill(1)); for (const [c, from, to, b, t] of parts) { const k = clays.indexOf(c); block[k].fill(b, from, to); take[k].fill(t, from, to); }
  // Стенки: каждый треугольник точками чаще кубика
  clays.forEach(({ p, ix }, c) => { for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, d = ix[t + 2] * 3, w = block[c][ix[t]]; if (w <= 0) continue; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2], n = max(1, ceil(max(hypot(ux, uy, uz), hypot(vx, vy, vz), hypot(ux - vx, uy - vy, uz - vz)) / cell * 2));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, k = at(p[a] + ux * u + vx * v, p[a + 1] + uy * u + vy * v, p[a + 2] + uz * u + vz * v); wall[k] = 1; if (full[k] < w) full[k] = w; } } });
  // Снаружи пусто, всё, куда не дотекло, это тело
  const seen = new Uint8Array(N), stack = new Int32Array(N); let top = 0; stack[top++] = 0; seen[0] = 1;
  while (top) { const k = stack[--top], x = k % nx, y = floor(k / Y) % ny, z = floor(k / Z); const go = q => { if (!seen[q] && !wall[q]) { seen[q] = 1; stack[top++] = q; } }; if (x > 0) go(k - 1); if (x < nx - 1) go(k + 1); if (y > 0) go(k - Y); if (y < ny - 1) go(k + Y); if (z > 0) go(k - Z); if (z < nz - 1) go(k + Z); }
  for (let k = 0; k < N; k++) if (!seen[k] && !wall[k]) full[k] = 1;
  // Размыть: два прохода скользящим средним по каждой оси
  const blur = (src, r) => { let a = src.slice(), b = new Float32Array(N); const w = 1 / (2 * r + 1); for (let pass = 0; pass < 2; pass++) for (const [step, n, s1, n1, s2, n2] of [[1, nx, Y, ny, Z, nz], [Y, ny, 1, nx, Z, nz], [Z, nz, 1, nx, Y, ny]]) { for (let j = 0; j < n2; j++) for (let i = 0; i < n1; i++) { const o = i * s1 + j * s2; let sum = 0; for (let k = 0; k <= min(r, n - 1); k++) sum += a[o + k * step]; for (let k = 0; k < n; k++) { b[o + k * step] = sum * w; const q = k + r + 1, e = k - r; if (q < n) sum += a[o + q * step]; if (e >= 0) sum -= a[o + e * step]; } } [a, b] = [b, a]; } return a; };
  const levels = [[blur(full, 2), .26, .52], [blur(full, 6), .85, .62]], pick = (g, x, y, z) => { const a = clamp((x - lo[0]) / cell - .5, 0, nx - 1.001), b = clamp((y - lo[1]) / cell - .5, 0, ny - 1.001), c = clamp((z - lo[2]) / cell - .5, 0, nz - 1.001), i = floor(a), j = floor(b), k = floor(c), u = a - i, v = b - j, w = c - k, o = i + Y * j + Z * k, h = q => (g[q] * (1 - u) + g[q + 1] * u) * (1 - v) + (g[q + Y] * (1 - u) + g[q + Y + 1] * u) * v; return h(o) * (1 - w) + h(o + Z) * w; };
  const flat = [.18, .16]; // столько набегает и у ровной стены
  clays.forEach(({ p, n, c }, q) => { for (let i = 0; i < p.length; i += 3) { const own = take[q][i / 3]; if (own <= 0) continue; let open = 1; levels.forEach(([g, h, k], l) => { const d = pick(g, p[i] + n[i] * h, p[i + 1] + n[i + 1] * h, p[i + 2] + n[i + 2] * h); open *= 1 - k * clamp((d - flat[l]) / (.80 - flat[l])); });
    { const d = pick(levels[1][0], p[i] + n[i] * .5, p[i + 1] + n[i + 1] * .5 + .8, p[i + 2] + n[i + 2] * .5); open *= 1 - .6 * clamp((d - .34) / .5); } // свет сверху: темнее под бородой и под пузом
    const s = min(dark, 1 - open) * own; c[i] *= 1 - s * .92; c[i + 1] *= 1 - s * 1.06; c[i + 2] *= 1 - s * 1.04; } });
  return { cells: N, body: full.reduce((a, b) => a + b, 0) * cell ** 3 };
}
