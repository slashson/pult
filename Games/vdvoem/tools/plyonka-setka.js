// Ненастоящая плёнка для стенда: целая с прогибом и рваная звездой. Атрибуты честные, как в DOGOVOR.md, движения нет. Настоящую считает public/plyonka.js
const { PI, sin, cos, min, max, abs, hypot, sqrt, sign, floor, atan2 } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (a, b = 0, c = 0) => { const v = sin(a * 127.1 + b * 311.7 + c * 74.7 + 13.7) * 43758.5453; return v - floor(v); };
const bump = (x, z) => sin(x * 2.1 + sin(z * 1.7) * 1.3) * .5 + sin(z * 3.3 + sin(x * 2.3) * 1.1) * .3 + sin((x + z) * 5.1 + 1) * .2;

function pack(T, P, R, S, I) {
  const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('rest', f(R, 2)); g.setAttribute('state', f(S, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// Прогиб целой: под каждой ступнёй ямка, как у мембраны, у рамы ноль. feet: [x, z, сила], deep: глубина посередине
const edge = ([W, D], x, z, wide = 1.5) => { const q = clamp((min(W - abs(x), D - abs(z))) / wide); return q * (2 - q); };
export const sink = (half, feet, x, z, deep = .17) => { let y = 0; for (const [a, b, k = 1] of feet) { const r = hypot(x - a, z - b); y = max(y, k * deep * edge(half, a, b) * (1 - step(.12, 2.1, r) * .55 - .45 * clamp(r / 2.3))); } return y * min(1, edge(half, x, z, 1.1) * 1.15); };
export function whole(T, { half, feet = [], deep = .17, n = 44 }) {
  const [W, D] = half, P = [], R = [], S = [], I = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * W, z = (j / n * 2 - 1) * D, y = -sink(half, feet, x, z, deep), e = edge(half, x, z, .5); let pull = 0; for (const [a, b, k = 1] of feet) pull = max(pull, k * clamp(deep / .32) * (1 - step(.15, 1.5, hypot(x - a, z - b)))); P.push(x, y - .02 * e + .012 * bump(x, z) * e, z); R.push(x, z); S.push(9, pull, 0); if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
  return pack(T, P, R, S, I);
}

// Рваная: от точки удара к раме бегут пять неровных лучей, между ними лоскуты. Каждый гнётся вокруг своей хорды, как лист, то есть почти не растягивается
export function torn(T, { half, at = [0, 0], rays = 5, seed = 1, n = 30, hang = 1, curl = 1 }) {
  const [W, D] = half, P = [], R = [], S = [], I = [], [ax, az] = at, M = 40;
  const out = a => { const c = cos(a), s = sin(a), tx = c > 0 ? (W - ax) / c : c < 0 ? (-W - ax) / c : 1e9, tz = s > 0 ? (D - az) / s : s < 0 ? (-D - az) / s : 1e9, t = min(tx, tz); return [ax + c * t, az + s * t]; };
  const angles = Array.from({ length: rays }, (_, i) => hash(seed, 91) * 6.28 + (i + (hash(seed, i, 1) - .5) * .42) / rays * PI * 2);
  // Луч: от рамы (0) к удару (1), с изломами
  const lines = angles.map((a, k) => { const E = out(a), dx = ax - E[0], dz = az - E[1], l = hypot(dx, dz), nx = -dz / l, nz = dx / l, L = []; for (let i = 0; i <= M; i++) { const t = i / M, e = sin(t * PI) * l, q = (sin(t * 7 + k * 2.1 + seed) * .055 + sin(t * 17 + k * 5) * .022 + (hash(k, i, seed) - .5) * .03) * e; L.push([E[0] + dx * t + nx * q, E[1] + dz * t + nz * q]); } return L; });
  const along = (L, t) => { const s = clamp(t) * M, i = min(M - 1, floor(s)), f = s - i; return [mix(L[i][0], L[i + 1][0], f), mix(L[i][1], L[i + 1][1], f)]; };
  // Путь по раме от одного луча к другому, через углы
  const frameOf = (a, b) => { const list = [out(a)]; for (const [cx, cz] of [[W, D], [-W, D], [-W, -D], [W, -D]]) { let t = atan2(cz - az, cx - ax); while (t < a) t += PI * 2; while (t > a + PI * 2) t -= PI * 2; if (t < b) list.push([cx, cz, t]); } list.sort((p, q) => (p[2] ?? a) - (q[2] ?? a)); list.push(out(b)); const sum = [0]; for (let i = 1; i < list.length; i++) sum.push(sum[i - 1] + hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1])); return u => { const s = clamp(u) * sum.at(-1); let i = 1; while (i < list.length - 1 && sum[i] < s) i++; const f = (s - sum[i - 1]) / (sum[i] - sum[i - 1] || 1); return [mix(list[i - 1][0], list[i][0], f), mix(list[i - 1][1], list[i][1], f)]; }; };
  for (let k = 0; k < rays; k++) {
    const A = lines[k], B = lines[(k + 1) % rays], a0 = angles[k], a1 = k + 1 < rays ? angles[k + 1] : angles[0] + PI * 2, F = frameOf(a0, a1), e0 = F(0), e1 = F(1), cut = u => .90 + .05 * sin(u * 9 + k * 3) - .04 * hash(k, floor(u * 9), seed), base = P.length / 3;
    const at2 = (u, v) => { const t = v * cut(u), p = along(A, t), q = along(B, t), f = F(u); return [mix(p[0], q[0], u) + (1 - t) * (f[0] - mix(e0[0], e1[0], u)), mix(p[1], q[1], u) + (1 - t) * (f[1] - mix(e0[1], e1[1], u))]; };
    // Край разрыва этого лоскута: два луча и кончик
    const rim = []; for (let i = 0; i <= 60; i++) rim.push(at2(0, i / 60)); for (let i = 1; i <= 16; i++) rim.push(at2(i / 16, 1)); for (let i = 59; i >= 0; i--) rim.push(at2(1, i / 60));
    const far = (x, z) => { let b = 9; for (let i = 1; i < rim.length; i++) { const [px, pz] = rim[i - 1], dx = rim[i][0] - px, dz = rim[i][1] - pz, t = clamp(((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1)); b = min(b, hypot(x - px - dx * t, z - pz - dz * t)); } return b; };
    const L = hypot(e1[0] - e0[0], e1[1] - e0[1]), tx = (e1[0] - e0[0]) / L, tz = (e1[1] - e0[1]) / L; let nx = -tz, nz = tx; if ((ax - e0[0]) * nx + (az - e0[1]) * nz < 0) { nx = -nx; nz = -nz; } const long = max(.3, (ax - e0[0]) * nx + (az - e0[1]) * nz) * .92, turn = (1.25 + hash(k, 3, seed) * .5) * hang, roll = (1.6 + hash(k, 4, seed) * 1.5) * curl * (hash(k, 5, seed) < .75 ? 1 : -.8);
    const bend = (d, s) => { let X = 0, Y = 0; if (d <= 0) return [d, 0, 0]; const m = 24, h = d / m; let a = 0; for (let i = 0; i < m; i++) { const q = (i + .5) * h; a = turn * (1 + .16 * sin(s * 1.7 + k)) * step(-.05, .62, q) + roll * step(long - .75, long + .05, q); X += cos(a) * h; Y -= sin(a) * h; } return [X, Y, a]; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n, [x, z] = at2(u, v), s = (x - e0[0]) * tx + (z - e0[1]) * tz, d = (x - e0[0]) * nx + (z - e0[1]) * nz, [X, Y, a] = bend(d, s), r = j ? far(x, z) : i === 0 || i === n ? 0 : far(x, z), loose = step(.05, .9, d), up = [-sin(a) * -1, cos(a)], w = (.05 * bump(x * 1.7 + k * 3, z * 1.7) + .02 * bump(x * 4.3, z * 4.3 + k)) * loose + .16 * (1 - step(0, .32, r)) * loose * sin(s * 3 + k * 2) + .012 * bump(x, z) * edge(half, x, z, .4);
      P.push(e0[0] + tx * s + nx * (X + up[0] * w), Y + up[1] * w, e0[1] + tz * s + nz * (X + up[0] * w)); R.push(x, z); S.push(r, .75 * (1 - step(0, .5, r)) * step(.6, 0, d) * step(0, .1, v + min(u, 1 - u)), loose);
      if (i < n && j < n) { const q = base + j * (n + 1) + i, tri = (a, b, c) => I.push(a, b, c); tri(q, q + 1, q + n + 1); tri(q + 1, q + n + 2, q + n + 1); }
    }
  }
  // Обход треугольников один и тот же: пока плёнка лежит, лицо смотрит вверх
  const g = pack(T, P, R, S, I); { let up = 0; const N = g.attributes.normal; for (let i = 0; i < N.count; i++) up += S[i * 3 + 2] < .1 ? N.getY(i) : 0; if (up < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i + 1], q[i + 2]] = [q[i + 2], q[i + 1]]; g.computeVertexNormals(); } } return g;
}
