// Инструменты предметов: матрицы, трубы и струны лентой, лица, пути, пружинки
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), wrap = v => v - Math.floor(v);
export const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
// Выскочить с перелётом: 0 → 1
export const spring = (t, k = 7, w = 17) => t < 0 ? 0 : 1 - Math.exp(-k * t) * Math.cos(w * t);
// Дрожь после удара: 1 → 0, качаясь
export const ring = (t, k = 6, w = 30) => t > 3 ? 0 : Math.exp(-k * t) * Math.cos(w * t);

/* ---------- матрицы как в canvas: [a, b, c, d, e, f] ---------- */
export const at = (x, y, rot = 0, sx = 1, sy = sx) => { const c = Math.cos(rot), s = Math.sin(rot); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
export const on = (m, x, y, rot = 0, sx = 1, sy = sx) => { const c = Math.cos(rot), s = Math.sin(rot), a = c * sx, b = s * sx, p = -s * sy, q = c * sy; return [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * p + m[2] * q, m[1] * p + m[3] * q, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; };
export const spot = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const put = (b, name, m, o) => { o.m = m; b.put(name, 0, 0, o); o.m = null; };

/* ---------- виды: насколько вещь светится и спит ---------- */
export const GOOD = { glow: .26, sleep: .42 }, WARM = { glow: .5, sleep: .15 }, FOE = { glow: .2, sleep: .3 }, COLD = { glow: .1, sleep: .62 }, FACE = { glow: .55, sleep: 0 };
export const as = (o, more) => ({ ...o, ...more });

/* ---------- пути ---------- */
const STEP = 16; // все бесшовные вещи набора кратны шестнадцати
// Разложить ломаную точками через 16 единиц. n это «вверх» от пути, если идти вправо
export function track(pts, step = STEP) {
  const out = []; let left = 0, len = 0;
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay); if (l < .01) continue; let d = left; for (; d < l; d += step) out.push([ax + (bx - ax) * d / l, ay + (by - ay) * d / l]); left = d - l; len += l; }
  const e = pts.at(-1), z = out.at(-1); if (!z || Math.hypot(e[0] - z[0], e[1] - z[1]) > 1) out.push([e[0], e[1]]); let turn = 0;
  const P = out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; turn += dx - dy * .4; return { x: p[0], y: p[1], dx, dy, s: Math.min(len, i * step) }; });
  return { P, len, step, over: turn < 0 }; // over: путь идёт справа налево, картинку перевернуть, чтобы свет остался сверху
}
export const along = (T, s) => { const i = clamp(s / T.step, 0, T.P.length - 1.001), a = T.P[Math.floor(i)], b = T.P[Math.floor(i) + 1], k = i % 1; return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), dx: a.dx, dy: a.dy }; };
const byte = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0;
const paint = ({ alpha = 1, tint, add = 0 }) => { const a = byte(alpha); return ((add ? byte(alpha * (1 - add)) : a) << 24 | (tint ? byte(alpha * tint[2]) : a) << 16 | (tint ? byte(alpha * tint[1]) : a) << 8 | (tint ? byte(alpha * tint[0]) : a)) >>> 0; };
// Бесшовная вещь лентой вдоль пути. fat: во сколько раз толще картинки, число или функция от длины; off(s, x) сдвиг вниз
export function tube(b, name, T, fat, o, off = null) {
  const a = b.art.get(name), { P } = T, n = P.length; if (n < 2 || b.n + n * 3 > b.max) return; const { glow = 0, sleep = 1 } = o, col = paint(o), per = a.W, s0 = T.over ? -1 : 1, page = a.page + (T.over ? 100 : 0); let last = -1;
  const pair = (p, u) => { const k = typeof fat === 'function' ? fat(p.s) : fat, up = a.oy * k, dn = (a.H - a.oy) * k, y = p.y + (off ? off(p.s, p.x) : 0), nx = p.dy * s0, ny = -p.dx * s0, U = a.u0 + (a.u1 - a.u0) * u; const i = b.vert(p.x + nx * up, y + ny * up, U, a.v0, page, col, p.dx * s0, p.dy * s0, 0, glow, sleep, 0, p.x, y); b.vert(p.x - nx * dn, y - ny * dn, U, a.v1, page, col, p.dx * s0, p.dy * s0, 0, glow, sleep, 0, p.x, y); return i; };
  for (let i = 0; i < n; i++) {
    const u = P[i].s % per / per, end = i > 0 && (u === 0 || u < P[i - 1].s % per / per - 1e-6), k = pair(P[i], end ? 1 : u); if (last >= 0) { b.face(last, last + 1, k); b.face(last + 1, k + 1, k); }
    last = end && i < n - 1 ? pair(P[i], 0) : k;
  }
}
export const line = (x0, y0, x1, y1) => track([[x0, y0], [x1, y1]]);

/* ---------- где земля и потолок ---------- */
export function ground(level, x, y) {
  let floor = Infinity, roof = -Infinity; const see = (p, q) => { if (p[0] === q[0] || x < Math.min(p[0], q[0]) || x > Math.max(p[0], q[0])) return; const v = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); if (v >= y - 12 && v < floor) floor = v; if (v < y - 60 && v > roof) roof = v; };
  for (const s of level.solids) for (let i = 0; i < s.pts.length; i++) see(s.pts[i], s.pts[(i + 1) % s.pts.length]); for (const l of level.ledges ?? []) for (let i = 1; i < l.pts.length; i++) see(l.pts[i - 1], l.pts[i]); return { floor, roof };
}

/* ---------- лица ---------- */
const blink = (time, seed) => { const k = wrap(time * .27 + hash(seed)); return k < .035 ? 1 - Math.abs(k / .035 - .5) * 2 : 0; };
// eyes: 'open' | 'joy' | 'shut' | 'cross'; look [-1..1, -1..1]; lid 0 нет, .5 наполовину; mouth: 'smile' | 'sad' | 'sing' | null
export function face(b, m, { gap = 11, s = 1, eyes = 'open', look = null, lid = 0, tint = null, mouth = null, my = 14, ms = 1, open = 1, brow = 0, time = 0, seed = 0 }, o = FACE) {
  const shut = eyes === 'open' ? blink(time, seed) : 0;
  for (const k of [-1, 1]) {
    if (eyes !== 'open') { put(b, eyes === 'joy' ? 't.joy' : eyes === 'shut' ? 't.shut' : 't.cross', on(m, k * gap, 0, 0, s), o); continue; }
    if (shut > .7) { put(b, 't.shut', on(m, k * gap, 0, 0, s), o); continue; }
    const e = on(m, k * gap, 0, 0, s, s * (1 - shut)); put(b, 't.eye', e, o); if (look) put(b, 't.pupil', on(e, look[0] * 3.6 - k * .8, look[1] * 4 + .5, 0, .95), o); else put(b, 't.pupil', on(e, -k * .8, 1, 0, .95), o);
    if (lid > 0) { const off = -12.5 + 25 * lid; put(b, 't.lid', on(e, 0, off, 0, 1, (13 + off) / 13.8 + .05), as(o, { tint })); }
    if (brow) put(b, 't.brow', on(m, k * gap, -14 * s, k * brow, s * k, s), o);
  }
  if (mouth) put(b, mouth === 'sing' ? 't.sing' : mouth === 'sad' ? 't.sad' : 't.smile', on(m, 0, my, 0, ms * s, ms * s * (mouth === 'sing' ? open : 1)), o);
}
// Куда смотреть: на ближайшего героя
export function watch(ctx, x, y) { let best = 1e9, out = null; for (const h of ctx.sim.heroes) { const dx = h.x - x, dy = h.y - 60 - y, d = Math.hypot(dx, dy); if (d < best) { best = d; out = [clamp(dx / 160, -1, 1), clamp(dy / 160, -1, 1), d]; } } return out ?? [0, 0, 1e9]; }
