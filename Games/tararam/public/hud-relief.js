// Лепка для экранов: плоский рисунок (canvas) надувается, освещается сверху слева и красится мазками, как вещи в мастерской studio/.
// Считается один раз на процессоре, дальше это обычная картинка, её только двигают.
export const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
export const pen = c => c.getContext('2d', { willReadFrequently: true });
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const rgb = c => { const s = c.replace('#', ''), n = parseInt(s.length === 3 ? [...s].map(q => q + q).join('') : s.slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const INK = '#1c0b38';

/* ---------- мазки: одна бесшовная плитка шума на всё ---------- */
const N = 256, grain = new Float32Array(N * N);
{ // три слоя гладкого шума, вытянутых наискось: так ложится кисть
  const cell = (x, y, m) => hash(((y % m + m) % m) * m + (x % m + m) % m + m * 17.3), ease = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0; for (const [mx, my, a] of [[8, 16, .5], [16, 48, .32], [64, 64, .18]]) { const m = Math.max(mx, my), px = x / N * mx, py = (y / N + x / N) * my, ix = Math.floor(px), iy = Math.floor(py), fx = ease(px - ix), fy = ease(py - iy), c = (i, j) => cell((i % mx) + 3, (j % my) + 5, m); v += a * ((c(ix, iy) * (1 - fx) + c(ix + 1, iy) * fx) * (1 - fy) + (c(ix, iy + 1) * (1 - fx) + c(ix + 1, iy + 1) * fx) * fy); }
    grain[y * N + x] = v * 2 - 1;
  }
}

/* ---------- расстояние до края ---------- */
function distance(inside, w, h, wall = true) { // wall: за краем картинки пусто
  const INF = 1e9, d = new Float32Array(w * h), m = Math.max(w, h) + 2, f = new Float32Array(m), z = new Float32Array(m + 1), v = new Int32Array(m);
  for (let x = 0; x < w; x++) { // по столбцам хватает двух проходов
    let c = wall ? 0 : 1e4; for (let y = 0, i = x; y < h; y++, i += w) d[i] = c = inside[i] ? c + 1 : 0; c = wall ? 0 : 1e4;
    for (let y = h - 1, i = x + y * w; y >= 0; y--, i -= w) { c = inside[i] ? c + 1 : 0; const q = Math.min(d[i], c); d[i] = q >= 1e4 ? INF : q * q; }
  }
  const pass = (from, step, n) => {
    for (let i = 0; i < n; i++) f[i + 1] = d[from + i * step]; f[0] = f[n + 1] = wall ? 0 : INF; const len = n + 2; let k = 0, first = 0; while (first < len && f[first] >= INF) first++; if (first === len) return; v[0] = first; z[0] = -INF; z[1] = INF;
    for (let q = first + 1; q < len; q++) { if (f[q] >= INF) continue; let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 1; q <= n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[from + (q - 1) * step] = (q - p) * (q - p) + f[p]; }
  };
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);
  return d;
}
function soften(a, w, h, r) {
  if (r < 1) return; const t = new Float32Array(a.length), n = r * 2 + 1;
  for (let turn = 0; turn < 2; turn++) {
    for (let y = 0; y < h; y++) { let s = 0, o = y * w; for (let x = -r; x <= r; x++) s += x >= 0 && x < w ? a[o + x] : 0; for (let x = 0; x < w; x++) { t[o + x] = s / n; s += (x + r + 1 < w ? a[o + x + r + 1] : 0) - (x - r >= 0 ? a[o + x - r] : 0); } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += y >= 0 && y < h ? t[y * w + x] : 0; for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += (y + r + 1 < h ? t[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? t[(y - r) * w + x] : 0); } }
  }
}

/* ---------- медь: что отражается под каким углом ---------- */
const BRASS = [[-1, 58, 18, 44], [-.55, 128, 48, 22], [-.18, 196, 104, 18], [-.02, 112, 42, 24], [.1, 236, 150, 24], [.38, 255, 202, 62], [.66, 255, 240, 170], [.82, 255, 214, 92], [1, 250, 180, 50]];
const ramp = new Float32Array(256 * 3); for (let i = 0, k = 0; i < 256; i++) { const e = i / 127.5 - 1; while (k < BRASS.length - 2 && BRASS[k + 1][0] < e) k++; const a = BRASS[k], b = BRASS[k + 1], q = clamp((e - a[0]) / (b[0] - a[0])); for (let c = 0; c < 3; c++) ramp[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * q; }

/* Лепит прямо в canvas и возвращает его.
   round: на сколько точек скругляется край, high: насколько выпукло, metal: 0 краска, 1 медь, gloss и shine: блик, rough: бугры, paint: мазки,
   lines: тёмные контуры рисунка становятся бороздками, bump(x, y): своя высота в точках, fat: общая пухлость, cool: сила холодного света снизу справа */
export function relief(el, { round = 12, high = 1, metal = 0, tint = null, gloss = 34, shine = .55, rough = .5, paint = .16, lines = false, bump = null, fat = .3, cool = .5, soft = .28, dark = 1, seed = 0, k = 1 } = {}) {
  const w = el.width, h = el.height, g = pen(el), img = g.getImageData(0, 0, w, h), px = img.data, n = w * h, inside = new Uint8Array(n), ink = lines ? new Float32Array(n) : null;
  for (let i = 0; i < n; i++) { const o = i * 4; let on = px[o + 3] > 110; if (lines && on) { const l = px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11, k = clamp((58 - l) / 26); ink[i] = k; if (k > .5) on = false; } inside[i] = on ? 1 : 0; }
  const d = distance(inside, w, h), z = new Float32Array(n), big = round * 3.2;
  for (let i = 0; i < n; i++) if (d[i]) { const a = Math.min(1, d[i] / round), b = Math.min(1, d[i] / big); z[i] = Math.sqrt(1 - (1 - a) * (1 - a)) * round * high + Math.sqrt(1 - (1 - b) * (1 - b)) * big * fat; }
  soften(z, w, h, Math.max(1, Math.round(round * soft)));
  const sx = Math.floor(hash(seed + 1) * N), sy = Math.floor(hash(seed + 2) * N), q = 1 / k, at = (x, y) => grain[((y * q | 0) + sy & N - 1) * N + ((x * q | 0) + sx & N - 1)], top = new Float32Array(n);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (z[i] > 0 || inside[i]) top[i] = z[i] + at(x, y) * rough + (bump ? bump(x, y) : 0);
  if (k > 1.2) soften(top, w, h, 1);
  const glint = new Float32Array(513); for (let i = 0; i < 513; i++) glint[i] = Math.pow(i / 512, gloss) * shine * 255 * (metal ? .8 : 1);
  const base = tint ? rgb(tint) : null, LX = -.46, LY = -.7, LZ = .546, HX = LX / 1.758, HY = LY / 1.758, HZ = (LZ + 1) / 1.758;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const o = i * 4; if (!px[o + 3]) continue;
    const l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, b = y < h - 1 ? i + w : i; let nx = (top[l] - top[r]) * .5, ny = (top[u] - top[b]) * .5; const nz = 1 / Math.sqrt(1 + nx * nx + ny * ny); nx *= nz; ny *= nz;
    const lay = at(x + 90 * k, y + 40 * k), ndl = nx * LX + ny * LY + nz * LZ, lit = clamp(ndl * .62 + .34 + lay * paint * .55), edge = clamp(d[i] / (round * .7)), ndh = Math.max(0, nx * HX + ny * HY + nz * HZ), rim = (1 - nz) * (1 - nz) * Math.max(0, nx * .62 + ny * .56) * cool;
    let R = px[o], G = px[o + 1], B = px[o + 2];
    if (metal) {
      const e = clamp((-2 * nz * ny * .86 - 2 * nz * nx * .46 + (2 * nz * nz - 1) * .1 + lay * .05) * .5 + .5), q = Math.min(255, e * 255 | 0) * 3; let mr = ramp[q], mg = ramp[q + 1], mb = ramp[q + 2];
      if (base) { const v = (mr * .3 + mg * .59 + mb * .11) / 158, s = Math.max(0, v - 1.05); mr = base[0] * v + s * 200; mg = base[1] * v + s * 200; mb = base[2] * v + s * 200; }
      R += (mr - R) * metal; G += (mg - G) * metal; B += (mb - B) * metal; const sh = .62 + .38 * edge; R *= sh; G *= sh * .97; B *= sh + .06;
    }
    if (metal < 1) { // тень не чёрная, а сине-фиолетовая и насыщенная, свет тёплый
      const p = 1 - metal, a = lit < .5 ? 1 - lit * 2 : 0, t = lit > .5 ? lit * 2 - 1 : 0, k = a * .82 * dark, tr = R * R / 255 * .52 + 14, tg = G * G / 255 * .4 + 5, tb = B * B / 255 * .55 + 40; let r1 = R + (tr - R) * k, g1 = G + (tg - G) * k, b1 = B + (tb - B) * k; r1 += (255 - r1) * t * .42; g1 += (250 - g1) * t * .36; b1 += (222 - b1) * t * .26;
      const s = (1 - edge) * .34 * dark; r1 *= 1 - s; g1 *= 1 - s * 1.15; b1 *= 1 - s * .72; const m = 1 + lay * paint * .5; R = R * metal + r1 * m * p; G = G * metal + g1 * m * p; B = B * metal + b1 * (2 - m) * p;
    }
    const spec = glint[Math.min(512, ndh * 512 | 0)]; R += spec + rim * 70; G += spec * .97 + rim * 120; B += spec * .88 + rim * 255;
    if (ink && ink[i] > 0) { const k = ink[i], q = .75 + lit * .5; R += (34 * q - R) * k; G += (14 * q - G) * k; B += (58 * q - B) * k; }
    px[o] = R; px[o + 1] = G; px[o + 2] = B;
  }
  g.putImageData(img, 0, 0); return el;
}

/* ---------- слои одной вещи ---------- */
const far = new WeakMap(); // расстояние от каждой точки до рисунка: нужно и меди, и контуру, считаем один раз
function around(el) {
  let q = far.get(el); if (q) return q; const w = el.width, h = el.height, px = pen(el).getImageData(0, 0, w, h).data, off = new Uint8Array(w * h), alpha = new Uint8Array(w * h);
  for (let i = 0; i < off.length; i++) { alpha[i] = px[i * 4 + 3]; off[i] = alpha[i] > 127 ? 0 : 1; } q = { alpha, d: distance(off, w, h, false) }; const raw = q.d.slice(); soften(q.d, w, h, 1); for (let i = 0; i < raw.length; i++) q.d[i] = Math.max(q.d[i], raw[i] - .6); far.set(el, q); return q;
}
// Силуэт одним цветом, раздутый на r точек
export function shape(el, color, r = 0) {
  const w = el.width, h = el.height, out = sheet(w, h), g = pen(out), img = g.createImageData(w, h), p = img.data, [R, G, B] = rgb(color), { alpha, d } = around(el);
  for (let i = 0; i < d.length; i++) { const v = r ? Math.max(alpha[i], clamp(r - d[i] + 1) * 255) : alpha[i]; if (!v) continue; const o = i * 4; p[o] = R; p[o + 1] = G; p[o + 2] = B; p[o + 3] = v; }
  g.putImageData(img, 0, 0); return out;
}
// Готовая вещь: мягкая тень, толщина вниз, тёмный контур и сама картинка
export function mount(el, { ink = 2, deep = 0, near = '#8a3a1c', far: low = '#2a0d3c', shadow = .5, blur = 14, drop = 10, color = INK } = {}) {
  const w = el.width, h = el.height, { alpha, d } = around(el), all = sheet(w, h), a = pen(all), img = a.createImageData(w, h), p = img.data, I = rgb(color), A = rgb(near), B = rgb(low);
  for (let x = 0; x < w; x++) { // толщина: каждая точка края тянется вниз на deep
    let c = 0, n = 1e6, s = 0, m = 1e6;
    for (let y = 0, i = x; y < h; y++, i += w) {
      const v = Math.max(alpha[i] / 255, clamp(ink - d[i] + 1)), t = alpha[i] / 255; if (v >= c || n >= deep) { c = v; n = 0; } else n++; if (t >= s || m >= deep) { s = t; m = 0; } else m++;
      const full = n ? c * clamp(deep - n + 1) : v; if (full <= 0) continue; const o = i * 4, q = m ? s * clamp(deep - m) : 0, e = m / Math.max(1, deep), z = 1 + .16 * grain[(y * 2 & N - 1) * N + (x >> 1 & N - 1)];
      for (let k = 0; k < 3; k++) p[o + k] = I[k] + ((A[k] + (B[k] - A[k]) * e) * z - I[k]) * q; p[o + 3] = full * 255;
    }
  }
  a.putImageData(img, 0, 0); const out = sheet(w, h), g = out.getContext('2d');
  if (shadow) { g.shadowColor = `rgba(16,4,44,${shadow})`; g.shadowBlur = blur; g.shadowOffsetX = drop * .35; g.shadowOffsetY = drop; } g.drawImage(all, 0, 0); g.shadowColor = 'transparent'; g.drawImage(el, 0, 0); return out;
}
