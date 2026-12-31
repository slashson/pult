// Седой дед. Голова вылеплена полем (dedy-lepka.js): череп, лицо, рот и уши одним куском, без стыков и приставленных деталей.
// Меряем от середины головы: x вправо по модельке, y вверх, z вперёд. Середина головы стоит на высоте HY.
import * as T from './lib/three.js';
import { KIND } from './dedy-skin.js';
import { sculpt, shade, smin, smax, flip, relief } from './dedy-lepka.js';

const { abs, min, max, sqrt, exp, sin, cos, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (x, y, cx, cy, sx, sy) => exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const RX = 2.08, RY = 3.2, RZ = 2.42, POW = 2 / .88;

/* ---------- кирпичики поля ---------- */
const ell = (x, y, z, rx, ry, rz) => { const a = x / rx, b = y / ry, c = z / rz, k = sqrt(a * a + b * b + c * c), q = sqrt(a * a / (rx * rx) + b * b / (ry * ry) + c * c / (rz * rz)); return q < 1e-9 ? -min(rx, ry, rz) : k * (k - 1) / q; }; // яйцо
const rod = (x, y, z, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t; return sqrt(qx * qx + qy * qy + qz * qz) - (a[3] + (b[3] - a[3]) * t); }; // палка от a к b: [x, y, z, толщина]
const curve = (pts, n) => { const c = new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2]))), m = pts.length - 1; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, j = min(m - 1, t * m | 0), q = c.getPoint(t); return [q.x, q.y, q.z, mix(pts[j][3], pts[j + 1][3], t * m - j)]; }); }; // плавная линия через точки
const chain = (x, y, z, pts, k) => { let d = 9; for (let i = 1; i < pts.length; i++) { const e = rod(x, y, z, pts[i - 1], pts[i]); d = k ? smin(d, e, k) : min(d, e); } return d; };

/* ---------- череп ---------- */
const WIDE = [[-1, .66], [-.8, .74], [-.55, .8], [-.32, .88], [-.1, 1.02], [.08, 1.03], [.3, .97], [.55, 1], [1, 1]];
const WIDTH = (() => { const at = y => { for (let i = 1; i < WIDE.length; i++) if (y <= WIDE[i][0]) { const [a, b] = [WIDE[i - 1], WIDE[i]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); } return 1; }; return Float32Array.from({ length: 257 }, (_, i) => { const y = (i / 128 - 1) * 1.05; return RX * (at(y - .09) + 2 * at(y) + at(y + .09)) / 4; }); })();
const wide = y => { const t = clamp((y / RY / 1.05 + 1) * 128, 0, 255.99), i = t | 0; return WIDTH[i] + (WIDTH[i + 1] - WIDTH[i]) * (t - i); };
const JAW = [[.24, -2.6, 1.86, .36], [.74, -2.3, 1.28, .33], [1.14, -1.7, .4, .33], [1.46, -.9, -.2, .3]];
// Край волос по кругу головы: [поворот от лица, высота]. Под прядями сама голова серая и чуть толще: просветов до кожи нет
const EDGE = [[0, 2.36], [.3, 2.46], [.62, 2.5], [.82, 2.2], [1.0, 1.5], [1.15, .6], [1.24, -.1], [1.31, -.42], [1.4, -.3], [1.47, .5], [1.56, .86], [1.76, .86], [1.88, .3], [2.05, -.7], [2.35, -1.45], [2.75, -1.8], [3.15, -1.9]], EDGES = Float32Array.from({ length: 129 }, (_, i) => { const a = i / 128 * 3.15; for (let j = 1; j < EDGE.length; j++) if (a <= EDGE[j][0]) { const [p, q] = [EDGE[j - 1], EDGE[j]]; return mix(p[1], q[1], (a - p[0]) / (q[0] - p[0])); } return -1.9; });
const over = (ax, y, z) => { const t = min(127.99, Math.atan2(ax, z) / 3.15 * 128), i = t | 0; return y - EDGES[i] - (EDGES[i + 1] - EDGES[i]) * (t - i); }; // насколько точка выше края волос
const PW = Float32Array.from({ length: 2050 }, (_, i) => (i / 1024) ** POW), pw = x => { const t = x * 1024, i = t | 0; return i > 2047 ? x ** POW : PW[i] + (PW[i + 1] - PW[i]) * (t - i); }; // степень из таблицы: втрое быстрее
function bare(ax, y, z) {
  const s = max(.25, (pw(ax / wide(y)) + pw(abs(y) / RY) + pw(abs(z) / (z < 0 ? RZ * 1.08 : RZ))) ** (1 / POW)); let d = sqrt(ax * ax + y * y + z * z) * (1 - 1 / s);
  if (y < .4) { d = smin(d, chain(ax, y, z, JAW, .1), .3); d = smax(d, (-2.55 - .24 * z - y) * .97, .4); d = smax(d, -(y + 1.1 + z + 2.4) * .707, .7); } // челюсть, под ней и на затылке подрезано к шее
  return d;
}
const skull = (ax, y, z) => { const d = bare(ax, y, z); return y > -2.2 && d < .6 ? d - soft(-.06, .3, over(ax, y, z)) * (.09 + .15 * soft(0, 2.8, y)) : d; }; // с подложкой под волосами
const mane = (x, y, z) => { const ax = sqrt(x * x + 4e-4), d = bare(ax, y, z); return y > -2.4 && d < .8 ? d - soft(-.7, .3, over(ax, y, z)) * (.09 + .15 * soft(0, 2.8, y)) : d; }; // по этому полю ложатся пряди: к лицу оно сходит плавно

/* ---------- лицо ---------- */
export const EYE = [.82, .3, 1.758, .47];
const BROW = [[.26, 1.22, 2.1, .25], [.9, 1.08, 1.98, .26], [1.46, .72, 1.42, .24]], NOSE = [[0, .62, 2.2, .19], [0, .12, 2.58, .18], [0, -.34, 2.84, .19], [0, -.7, 3.02, .3]], ROOT = [[0, .5, 1.95, .3], [0, -.2, 2.24, .4], [0, -.72, 2.4, .46]]; // спинка носа и его основание
const UPLIP = curve([[-.14, -1.42, 2.55, .11], [0, -1.455, 2.56, .1], [.14, -1.42, 2.55, .11], [.4, -1.47, 2.46, .1], [.62, -1.57, 2.28, .075], [.8, -1.67, 2.08, .035]], 9).slice(1), LOLIP = curve([[-.22, -2.055, 2.46, .135], [0, -2.08, 2.48, .14], [.22, -2.055, 2.46, .135], [.43, -1.97, 2.38, .12], [.62, -1.83, 2.24, .085], [.8, -1.67, 2.08, .035]], 10).slice(2);
const AX = .2, slope = deg => { const a = deg * PI / 180, t = Math.atan2(EYE[3] * sin(a), EYE[3] * cos(a) - AX); return [cos(t), sin(t)]; }; // край века это плоскость через уголки глаза
const UP = slope(57), LOW = slope(-34), LID = slope(38);
const TILT = .1, CT = cos(TILT), ST = sin(TILT); // глаз опущен наружным уголком

// Складки: [точки, глубина, ширина]
const fan = (x, y, n) => Array.from({ length: n }, (_, i) => [[[x, y + (i - (n - 1) / 2) * .13], [x + .2, y + (i - (n - 1) / 2) * .24], [x + .36, y + (i - (n - 1) / 2) * .4 - .02]], .03, .042]);
const wrinkles = least => [ // least: уже этого складку не режем, иначе на крупной сетке она рвётся
  ...[1.72, 1.96, 2.2, 2.42].map((y, i) => [[0, .12, .4, .7, 1].map(t => [t * (1.36 - i * .1), y + .16 * cos(t * 2.6) + .02 * sin(t * 9 + i * 2)]), .07 - i * .008, .065]),
  [[[.5, -.86], [.8, -1.16], [.98, -1.56], [.98, -1.98]], .11, .1], [[[1.3, -.9], [1.27, -1.3], [1.14, -1.7], [1.0, -2.1]], .028, .1],
  [[[.38, -.06], [.6, -.24], [.88, -.32], [1.2, -.2], [1.36, .02]], .07, .055], [[[.44, -.34], [.74, -.52], [1.1, -.46]], .045, .06], ...fan(1.38, .26, 4),
  [[[0, -2.33], [.22, -2.34], [.44, -2.4]], .05, .09], [[[.16, .95], [.13, 1.2], [.18, 1.42]], .06, .05], [[[0, .62], [.2, .66]], .04, .05],
].map(([pts, deep, w0]) => { const w = max(w0, least), k = w0 / w;  return [pts, deep * (.35 + .65 * k), w]; }).map(([pts, deep, w]) => { const c = new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))).getPoints(12), xs = c.map(p => p.x), ys = c.map(p => p.y), r = w * 4.4; return { x: Float32Array.from(xs), y: Float32Array.from(ys), deep, w, open: xs[0] < .01, box: [min(...xs) - r, max(...xs) + r, min(...ys) - r, max(...ys) + r] }; });
const FINE = wrinkles(.04), ROUGH = wrinkles(.082); let FOLDS = FINE;
// Складка: ложбина, а по краям кожа вздувается валиком. dark: насколько глубоко в ней точка
const crease = { up: 0, dark: 0 };
function carve(ax, y) {
  let up = 0, dark = 0; for (const { x: X, y: Y, deep, w, open, box } of FOLDS) { if (ax < box[0] || ax > box[1] || y < box[2] || y > box[3]) continue; let best = 9, along = 0;
    for (let i = 1; i < X.length; i++) { const px = X[i - 1], py = Y[i - 1], bx = X[i] - px, by = Y[i] - py, t = clamp(((ax - px) * bx + (y - py) * by) / (bx * bx + by * by)), dx = ax - px - bx * t, dy = y - py - by * t, d = dx * dx + dy * dy; if (d < best) { best = d; along = (i - 1 + t) / (X.length - 1); } }
    best = sqrt(best); const k = sin(PI * clamp(open ? .5 + .48 * along : .04 + .92 * along)) ** .55, g = exp(-((best / w) ** 2)); up += deep * k * (.5 * exp(-(((best - w * 2.1) / (w * 1.3)) ** 2)) - g); dark = max(dark, g * k * min(1, deep / .08)); }
  crease.up = up; crease.dark = dark;
}
let HILL = null, DARK = null; const creases = (ax, y) => { crease.up = HILL(ax, y); crease.dark = DARK(ax, y); };
const grooves = small => { FOLDS = small ? FINE : ROUGH; const k = small ? 3 : 1, nx = 80 * k, ny = 200 * k, dark = new Float32Array((nx + 1) * (ny + 1)); let i = 0; HILL = relief((x, y) => { carve(x, y); dark[i++] = crease.dark; return crease.up; }, 0, 2.4, nx, -3.2, 2.8, ny); i = 0; DARK = relief(() => dark[i++], 0, 2.4, nx, -3.2, 2.8, ny); };

// Ухо в своих осях: u от виска к краю, v вверх, w наружу из ушной чаши
const EAR = [2.0, -.02, -.3], EA = 46 * PI / 180, EL = .16, cup = (u, v) => .17 * ((u - .4) / .45) ** 2 + .07 * ((v - .1) / .8) ** 2 - .03, lay = (up, pts) => pts.map(([u, v, r]) => [u, v, cup(u, v) + up, r]);
const HELIX = curve(lay(.05, [[.24, .0, .05], [.1, .12, .065], [.04, .36, .075], [.12, .64, .085], [.36, .84, .09], [.64, .8, .088], [.83, .56, .082], [.87, .24, .075], [.79, -.08, .07], [.64, -.36, .062], [.46, -.56, .055]]), 22), ANTI = curve(lay(.045, [[.3, .62, .05], [.46, .5, .06], [.6, .26, .07], [.6, .0, .07], [.5, -.24, .068], [.32, -.4, .072], [.22, -.4, .06]]), 14), FORK = curve(lay(.03, [[.14, .46, .035], [.32, .46, .05], [.54, .36, .055]]), 4);
export function ear(x, y, z) { // только для x > 0
  const px = x - EAR[0], py0 = y - EAR[1], pz0 = z - EAR[2], py = py0 * cos(EL) - pz0 * sin(EL), pz = py0 * sin(EL) + pz0 * cos(EL), u = px * sin(EA) - pz * cos(EA), v = py, w = px * cos(EA) + pz * sin(EA); if (u < -.6 || u > 1.3 || v < -1.3 || v > 1.3 || w < -.7 || w > .8) return 1;
  const oval = (a, b, ra, rb) => { const k = sqrt(a * a / (ra * ra) + b * b / (rb * rb)); return (k - 1) * min(ra, rb); }, edge = smin(oval(u - .45, v - .2, .43, .66), oval(u - .3, v + .4, .3, .42), .15);
  let d = smax(edge, abs(w - cup(u, v)) - .056, .05); d = smin(d, ell(u - .24, v + .02, w + .1, .27, .36, .2), .1); // пластина и тыльная выпуклость чаши
  d = smin(d, ell(u - .24, v + .68, w - .06, .2, .23, .1), .12); d = smin(d, chain(u, v, w, HELIX, 0), .045); d = smin(d, chain(u, v, w, ANTI, 0), .05); d = smin(d, chain(u, v, w, FORK, 0), .05); // мочка, завиток, внутренний валик
  d = smax(d, -ell(u - .27, v + .03, w - .1, .19, .27, .22), .07); d = smax(d, -ell(u - .15, v + .1, w + .04, .09, .12, .2), .05); return smin(d, ell(u - .02, v + .12, w - .12, .09, .15, .1), .08); // чаша, проход, козелок
}
export const headEar = (x, y, z) => { const ax = abs(x), d = skull(sqrt(x * x + 4e-4), y, z); return ax < 1.2 ? d : smin(d, ear(ax, y, z), .16); };
export function field(x, y, z) {
  const ax = sqrt(x * x + 4e-4); let d = skull(ax, y, z); if (z < .25 || d > 1.7) return d;
  const front = soft(.25, .9, z);
  if (z > .4) {
    d = smin(d, chain(ax, y, z, BROW, .1), .3); // надбровья
    d = smax(d, -ell(ax - 2.1, y - .95, z - 1.2, .42, .7, .6), .35); // висок
    d = smin(d, ell(ax - 1.2, y + .5, z - 1.62, .46, .46, .42), .45); // скула
    d = smax(d, -ell(ax - 1.76, y + 1.55, z - 2.04, .44, .62, .5), .7); // впалая щека, без полки под скулой
    d = smin(d, ell(ax, y + 1.62, z - 1.6, .98, .84, 1.0), .3); // вокруг рта
    d = smin(d, ell(ax, y + 2.62, z - 1.92, .5, .36, .48), .28); // подбородок
    d = smax(d, -ell(ax - .86, y - .42, z - 2.52, .6, .52, .5), .26); // глазница
  }
  if (z > 1.6 && ax < 1.1 && y > -1.5 && y < 1.2) { // нос
    let n = smin(chain(ax, y, z, NOSE, .16), chain(ax, y, z, ROOT, .1), .3); n = smin(n, ell(ax - .34, y + .84, z - 2.62, .17, .19, .3), .13); d = smin(d, n, .2);
    if (y < -.6 && ax < .6) d = smax(d, -ell(ax - .16, y + 1.06, z - 2.86 - (y + 1.06) * .3, .085, .2, .15), .07); // ноздря
  }
  const ex = ax - EYE[0], ey = y - EYE[1], ez = z - EYE[2], e2 = ex * ex + ey * ey + ez * ez;
  if (e2 < 1) { const u = ex * CT - ey * ST, v = ex * ST + ey * CT, r = sqrt(e2), w = ez - AX; d = smin(d, r - EYE[3] - .112, .13); d = smax(d, -smax(smax(v * UP[0] - w * UP[1], -v * LOW[0] - w * -LOW[1], .05), r - .68, .05), .065); } // веки: кожа обтянула глаз, спереди прорезь
  if (y < -.9 && y > -2.6 && ax < 1.2 && z > .8) { // губы и рот
    d = smin(d, min(chain(ax, y, z, UPLIP, 0), chain(ax, y, z, LOLIP, 0)), .1);
    const slit = smax(sqrt(ax * ax + (y + 3.73) ** 2) - 2.2, sqrt(ax * ax + (y + 1.074) ** 2) - .876, .04), room = ell(ax, y + 1.76, z - 1.84, .68, .47, .58);
    d = smax(d, -min(max(slit, 1.85 - z), room), .06);
  }
  if (front > 0 && d < .4 && d > -.4) { creases(ax, y); d -= crease.up * front; }
  return d;
}

/* ---------- сборка головы ---------- */
const ink = new Map(), hue = c => { if (typeof c !== 'string') return c; if (!ink.has(c)) ink.set(c, new T.Color(c)); return ink.get(c); }, blend = (a, b, t) => hue(a).clone().lerp(hue(b), clamp(t));
export function golova({ clay, wet, hang, only, L, fine, rnd, HY }) {
  const small = fine > .6; grooves(small); const up = new T.Matrix4().makeTranslation(0, HY, 0), cell = small ? .046 / sqrt(fine) : .047 / sqrt(fine);
  const byFace = p => { const y = p.y - HY, ax = abs(p.x), throat = p.z < 2.1 && ax < .8 && y > -2.4 ? soft(.12, .03, ell(ax, y + 1.76, p.z - 1.84, .68, .47, .58)) * soft(2.1, 1.5, p.z) : 0, k = soft(-1.5, -1.92, y) * soft(-.9, .6, p.z) * (1 - .85 * throat), b = .7 * bell(abs(p.x), y, .9, 1.2, .75, .4) * soft(.8, 1.6, p.z), m = soft(-.12, .12, p.x); return b < .02 ? ['head', 1 - k, 'jaw', k] : ['head', 1 - b, 'brow0', b * (1 - m), 'brow1', b * m]; }; // низ лица за челюстью, лоб тянется за бровями
  const spots = Array.from({ length: 16 }, () => { const a = (rnd() - .5) * 3.6, y = rnd() * .8 - .28, r = sqrt(1 - y * y); return [sin(a) * r * RX, y * RY, cos(a) * r * RZ, .05 + rnd() ** 2 * .15, .25 + rnd() * .4]; });
  // Цвет кожи: румянец на скулах, носу и ушах, губы, темнее в складках и во рту
  const C = new T.Color(), tint = (c, t) => { if (t > .002) C.lerp(hue(c), min(1, t)); };
  const mop = (ax, y, z) => { const fore = .12 * soft(-.6, .4, z); return soft(.05 + fore, .24 + 1.6 * fore, over(ax, y, z)); }; // где под прядями щетина
  const paint = (g, f, ears) => { const open = shade(f, g, .34); return (v, i) => { const x = v.x, y = v.y - HY, z = v.z, ax = abs(x), front = soft(-.2, .9, z), o = (1 - open[i]) * (ears ? soft(.2, .06, ear(ax, y, z)) : 1 - .85 * bell(ax, y, 1.45, -.8, .5, .34) * front), hairy = mop(ax, y, z); C.copy(hue(L.skin));
    if (hairy < 1) { tint(L.blush, front * (.34 * bell(ax, y, 1.22, -.26, .46, .3) + .5 * bell(x, y, 0, -.76, .44, .32) + .14 * bell(x, y, 0, 1.9, 1.4, .5) + .22 * bell(x, y, 0, -2.65, .5, .35)) + .34 * soft(1.95, 2.5, ax)); tint(L.deep, front * (.30 * bell(ax, y, EYE[0], EYE[1], .56, .5) + .08 * bell(ax, y, 1.3, -1.35, .4, .5)));
      if (z > .5 && !ears) { creases(ax, y); tint(L.deep, .5 * crease.dark * front); } for (const [sx, sy, sz, r, k] of spots) { const d = sqrt((x - sx) ** 2 + (y - sy) ** 2 + (z - sz) ** 2); if (d < r * 1.5) tint('#a4653f', k * soft(r * 1.5, r * .5, d)); }
      if (z > .8 && y < -.9 && y > -2.5 && ax < 1.1 && !ears) { const lip = min(chain(ax, y, z, UPLIP, 0), chain(ax, y, z, LOLIP, 0)); tint(y > -1.66 ? '#a34f44' : '#b95c50', .9 * soft(.05, -.035, lip)); tint('#3a0d0d', .95 * soft(2.42, 2.12, z) * soft(.04, -.03, ell(ax, y + 1.76, z - 1.84, .74, .53, .64))); }
      const ex = ax - EYE[0], ey = y - EYE[1], ez = z - EYE[2]; if (ez > 0 && ez < .62) { const r = sqrt(ex * ex + ey * ey + ez * ez); if (r < .62) tint('#c4604f', .75 * soft(.59, .5, r)); } } // край века розовый
    tint(blend(small ? '#74777b' : '#8b8e92', '#b0b2b3', soft(-.5, .5, z)), ears ? hairy * soft(.03, .12, ear(ax, y, z)) : hairy); tint(hairy > .5 ? '#33353c' : '#3f130c', (.82 * o * o + .16 * o) * (1 - (z > -.5 ? .9 : .6) * hairy)); return C; }; };
  const gloss = v => { const y = v.y - HY, ax = abs(v.x), hairy = mop(ax, y, v.z); if (hairy > .01) return [KIND.skin, hairy]; return [KIND.skin, v.z > 1.4 ? -clamp(.5 * bell(ax, y, 0, -.76, .35, .3) + .6 * bell(ax, y, 0, -1.8, .7, .42) + .25 * bell(ax, y, 0, 1.6, 1, .6)) : 0]; };
  const skin = (f, lo, hi, step, keep) => { const g = sculpt(f, lo, hi, step, { keep, relax: small ? 3 : 2, half: true }), g2 = flip(g), c = paint(g, f); clay.add(g, c, up, gloss); clay.add(g2, c, up, gloss); }; // слева и справа поле одно и то же
  hang(byFace); skin(field, [-2.4, -3.3, .1], [2.4, 2.5, 3.6], cell, (x, y, z) => z > .55 && y < 2.3);
  skin(field, [-2.5, -3.4, -2.9], [2.5, 3.5, 2.6], max(.13, cell * 1.9), (x, y, z) => z < .7 || y > 2.1);
  { const g = sculpt(headEar, [1.6, -1.15, -1.5], [3.0, 1.15, .5], cell * .8, { relax: small ? 3 : 2, keep: (x, y, z) => ear(x, y, z) < .2 }), g2 = flip(g), p = paint(g, headEar, true); clay.add(g, p, up, KIND.skin); clay.add(g2, (v, i) => p(V(-v.x, v.y, v.z), i), up, KIND.skin); }

  /* глаза, веки */
  const [EX, EY, EZ, R] = EYE, seg = small ? 56 : 28;
  for (const s of [-1, 1]) { const i = s > 0 ? 1 : 0, at = new T.Matrix4().makeTranslation(s * EX, HY + EY, EZ), rings = [0, .1, .19, .205, .26, .34, .42, .46, .485, .56, .7, .9, 1.15, 1.45, 1.8], p = [], ix = [];
    hang(only('eye' + i)); for (const a of rings) for (let k = 0; k < seg; k++) { const b = k / seg * PI * 2; p.push(sin(a) * cos(b) * R, sin(a) * sin(b) * R, (cos(a) + .035 * exp(-((a / .42) ** 4))) * R); }
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < seg; k++) { const a = (j - 1) * seg + k, b = (j - 1) * seg + (k + 1) % seg, c = a + seg, d = b + seg; ix.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    wet.add(g, (v, n) => { const a = rings[n / seg | 0], b = (n % seg) / seg * PI * 2, vein = max(0, sin(b * 7 + sin(a * 9) * .9) - .86) * 5 * soft(.55, .95, a); return a < .2 ? '#0a0808' : a < .47 ? blend(blend(L.eye, '#c9c3a0', .5 * (.5 + .5 * sin(b * 14)) * soft(.44, .22, a)), '#23261f', soft(.36, .46, a)) : blend(blend('#f6efe4', '#dd9a88', soft(.75, 1.4, a)), '#c4412f', .5 * vein); }, new T.Matrix4().makeRotationY(s * -.04).premultiply(at));
    hang(only('head')); { const q = new T.CircleGeometry(.075, 14), w = q.attributes.position; for (let k = 0; k < w.count; k++) { const x = w.getX(k) - .13, y = w.getY(k) * 1.15 + .15; w.setXYZ(k, x, y, sqrt((R * 1.02) ** 2 - x * x - y * y) + .006); } q.computeVertexNormals(); wet.add(q, '#ffffff', at); }
  }
  // Верхнее веко: лист по глазу с толстым краем. Кость lid катит его вниз
  { const nu = small ? 36 : 16, rows = [[.004, .1], [.008, .012], [.03, -.03], [.052, .006], [.062, .06], ...Array.from({ length: small ? 14 : 7 }, (_, i, a) => [.062, .06 + 1.75 * (i + 1) / (small ? 14 : 7)])], al = Math.atan2(LID[1], LID[0]), p = [], ix = [], tint = []; for (const [h, f] of rows) for (let k = 0; k <= nu; k++) { const ro = R + h, x = sin((k / nu - .5) * PI) * sqrt((R + .062) ** 2 - AX * AX) * .995, q = sqrt(max(1e-4, ro * ro - x * x)), e = al - Math.asin(min(1, AX * sin(al) / q)) + f, y = q * sin(e), z = q * cos(e); p.push(x * CT + y * ST, -x * ST + y * CT, z); tint.push(f); }
    for (let j = 1; j < rows.length; j++) for (let k = 0; k < nu; k++) { const a = (j - 1) * (nu + 1) + k, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    for (const s of [-1, 1]) { hang(only(s > 0 ? 'lid1' : 'lid0')); const q = s > 0 ? g.clone() : flip(g); q.computeVertexNormals(); clay.add(q, (v, i) => { const f = tint[i]; return f < .055 ? '#a34a3c' : blend(blend(L.skin, L.deep, .22 + .1 * sin(f * 16) + .3 * soft(.35, .8, f)), '#a34a3c', .6 * soft(.16, .06, f)); }, new T.Matrix4().makeTranslation(s * EX, HY + EY, EZ), KIND.skin); } }

  /* зубы, дёсны, язык */
  const arch = (x, z0) => z0 - .62 * x * x, tooth = (x, y, z, w, h, color, turn) => { const g = new T.SphereGeometry(1, small ? 14 : 8, small ? 10 : 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = q => Math.sign(q) * abs(q) ** .55; p.setXYZ(i, f(p.getX(i)) * w * (1 + .12 * -p.getY(i)), f(p.getY(i)) * h, p.getZ(i) * .075); } g.computeVertexNormals(); wet.add(g, v => blend(color, '#8a6a3c', .55 * soft(h * .2, h, abs(v.y - HY - y) * (v.y - HY > y ? 1 : 0))), new T.Matrix4().makeRotationY(turn).setPosition(x, HY + y, z)); };
  const gum = (y, z0, dir) => { const g = new T.TorusGeometry(1, 1, small ? 8 : 5, small ? 28 : 12, PI), p = g.attributes.position, nu = (small ? 28 : 12) + 1; for (let i = 0; i < p.count; i++) { const a = i % nu, b = Math.floor(i / nu) / (small ? 8 : 5) * PI * 2, x = (a / (nu - 1) * 2 - 1) * .62; p.setXYZ(i, -x, y + sin(b) * .1, arch(x, z0) - .03 + cos(b) * .07); } g.computeVertexNormals(); wet.add(g, '#b0544f', up); };
  hang(only('head')); gum(-1.42, 2.36); { let x = -.565; for (const [k, w] of [.12, .125, .13, .15, .17, .17, .148, .13, .125, .12].entries()) { x += w / 2; hang(only(k === 7 ? 'tooth' : 'head')); tooth(x, -1.565 + [.03, .01, .0, .012, 0, .008, .02, -.012, .01, .03][k], arch(x, 2.37), w * .5, .125, k === 7 ? '#d9a63c' : ['#d9c79f', '#e0d0a8', '#e4d6b4', '#e8dcbc', '#efe5cb', '#ece0c2', '#e4d6b4', '', '#dccba5', '#cdb98d'][k], x * 1.15 + (k % 3 - 1) * .06); x += w / 2; } }
  hang(only('jaw')); gum(-2.14, 2.24); { let x = -.49; for (const [k, w] of [.12, .12, .125, .115, .11, .115, .125, .12].entries()) { x += w / 2; tooth(x, -2.0 + [.0, .02, -.01, .015, .0, .02, -.015, .01][k], arch(x, 2.26), w * .48, .1, ['#d2bf95', '#dac9a0', '#e0d1ab', '#ded0ac', '#e2d5b2', '#d9c9a2', '#dccba5', '#cdb98d'][k], x * 1.15 + (k % 2 - .5) * .12); x += w / 2; } }
  { const g = new T.SphereGeometry(1, small ? 28 : 14, small ? 18 : 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * .4, y * .15 - .05 * exp(-((x / .16) ** 2)) * soft(0, .6, y) + .05 * z, z * .55); } g.computeVertexNormals(); clay.add(g, v => blend('#b85e58', '#7d3230', .5 * soft(-1.95, -2.1, v.y - HY)), new T.Matrix4().makeTranslation(0, HY - 1.99, 1.72), () => [KIND.skin, -.9]); }
}

/* ---------- волосы ---------- */
// Прядь: лента с округлым верхом по пути из точек [x, y, z, nx, ny, nz]. kind поперёк от -1 до 1: по ней ложатся тонкие волоски
function lock(clay, HY, path, w, h, root, tip, ring, bind) {
  let along = 0; const own = v => bind(v, along), from = clay.p.length / 3, n = path.length, v = V(0, 0, 0), m = 2 * ring + 1; for (let i = 0; i < n; i++) { const a = path[max(0, i - 1)], b = path[min(n - 1, i + 1)], [x, y, z, nx, ny, nz] = path[i], k = along = i / (n - 1), r = w * (k < .55 ? .7 + .3 * soft(0, .35, k) : max(.05, 1 - ((k - .55) / .45) ** 1.7));
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], sx = dy * nz - dz * ny, sy = dz * nx - dx * nz, sz = dx * ny - dy * nx; const l = 1 / (sqrt(sx * sx + sy * sy + sz * sz) + 1e-6); sx *= l; sy *= l; sz *= l; const c = root.clone().lerp(tip, soft(0, .8, k));
    for (let j = 0; j < m; j++) { const q = j / ring - 1, o = h * r / w * (1 - q * q), t = q * (ring > 1 ? 1.15 : .8), u = 1 / sqrt(1 + t * t); v.set(x + sx * q * r + nx * o, HY + y + sy * q * r + ny * o, z + sz * q * r + nz * o); clay.p.push(v.x, v.y, v.z); clay.n.push((nx + sx * t) * u, (ny + sy * t) * u, (nz + sz * t) * u); clay.c.push(c.r, c.g, c.b); clay.k.push(KIND.hair, q || .001); if (clay.bind) clay.hang(v, own); }
    if (i) for (let j = 0; j < m - 1; j++) { const a = from + (i - 1) * m + j, b = a + m; clay.ix.push(a, a + 1, b, a + 1, b + 1, b); } }
}
const G = [0, 0, 0], land = (f, p, lift, e = .02) => { const { 0: x, 1: y, 2: z } = p, a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); G[0] = a - b - c + d; G[1] = -a - b + c + d; G[2] = -a + b - c + d; const l = 1 / sqrt(G[0] ** 2 + G[1] ** 2 + G[2] ** 2 + 1e-9), t = ((a + b + c + d) / 4 - lift) * min(1, 4 * e * l); for (let i = 0; i < 3; i++) { G[i] *= l; p[i] -= G[i] * t; } }; // посадить точку на кожу, G: куда смотрит кожа
const CROWN = [-.45, 2.72, -1.2], wave = (x, y, z, f) => [sin(x * 2.9 * f + y * 1.6) + sin(z * 4.4 * f), sin(z * 3.5 * f + x * 1.3), sin(y * 3.8 * f + x * 2.2)];
export function volosy({ clay, hang, only, L, fine, rnd, HY }) {
  const small = fine > .6, bind = (v, k) => { const q = .85 * k ** 1.4 * soft(-1.4, 1.2, v.y - HY); return ['head', 1 - q, 'hair', q]; }, N = small ? 5600 : 1500, W = small ? .062 : .115, steps = small ? 8 : 6;
  const even = c => small ? c : c.lerp(hue('#b2b4b6'), .4); // в игре пряди ровнее: издалека пёстрые волосы рябят
  const layer = (n, high, long, near = 0) => { for (let i = 0; i < n; i++) { const y0 = 1 - 2 * (i + rnd()) / n, r0 = sqrt(1 - y0 * y0), a0 = i * 2.39996 + rnd() * .6, p = near ? [CROWN[0] + cos(a0) * near * sqrt((i + .3) / n), CROWN[1] + .1, CROWN[2] + sin(a0) * near * sqrt((i + .3) / n)] : [cos(a0) * r0 * 2.1, y0 * 3.2, sin(a0) * r0 * 2.45]; if (y0 < -.75 && !near) continue; for (let k = 0; k < 3; k++) land(mane, p, 0); const ax = abs(p[0]), ov = over(ax, p[1], p[2]); if (ov < .02 + .1 * rnd()) continue;
    const az = Math.atan2(ax, p[2]), lim = az < .95 ? .35 + .75 * rnd() : az < 1.35 ? .1 + .15 * rnd() : az < 1.95 ? .06 : .3, wild = high > .1 && rnd() < .07 ? .3 : 0, top = soft(.4, 2.6, p[1]), front = soft(.2, 1.5, p[2]) * soft(1.3, 2.3, p[1]), len = long * mix(.75, 1.15, top) * (.75 + rnd() * .5), bun = wave(p[0], p[1], p[2], 1), body = .5 + .5 * sin(p[0] * 4.1 + p[2] * 2.3 + sin(p[1] * 3.4) * 1.4), j = [rnd() - .5, rnd() - .5, rnd() - .5], curl = (rnd() - .5) * .9, path = [], step = len / steps;
    for (let k = 0; k <= steps; k++) { const t = k / steps, lift = k ? high * (.35 + .65 * body) * sin(PI * (.12 + .74 * t)) + front * (.05 + .08 * sin(t * 2.6)) + wild * t * t : -.03; land(mane, p, lift); if (over(abs(p[0]), p[1], p[2]) < -lim && k > 1) break; path.push([p[0], p[1], p[2], G[0], G[1], G[2]]); const nx = G[0], ny = G[1], nz = G[2];
      let rx = p[0] - CROWN[0], ry = p[1] - CROWN[1], rz = p[2] - CROWN[2]; const dist = sqrt(rx * rx + ry * ry + rz * rz) + 1e-3, whirl = exp(-((dist / .8) ** 2)), side = soft(1.0, 1.7, abs(p[0])) * soft(2.3, 1.1, p[1]), back = soft(-.2, -1.4, p[2]), f = soft(.2, 1.5, p[2]) * soft(1.3, 2.3, p[1]); rx /= dist; ry /= dist; rz /= dist;
      const tx = ny * rz - nz * ry, ty = nz * rx - nx * rz, tz = nx * ry - ny * rx, c1 = 1 - .5 * whirl, c2 = .95 * whirl + curl * sin(t * 4.2); let dx = rx * c1 + tx * c2 + .8 * f + .24 * bun[0] + .22 * j[0], dy = ry * c1 + ty * c2 - .9 * side - .5 * back - .35 * f + .24 * bun[1] + .22 * j[1], dz = rz * c1 + tz * c2 + .3 * f - .3 * side * (p[2] < .7 ? 1 : 0) + .24 * bun[2] + .22 * j[2]; const q = dx * nx + dy * ny + dz * nz; dx -= nx * q; dy -= ny * q; dz -= nz * q; const l = step / (sqrt(dx * dx + dy * dy + dz * dz) + 1e-6); p[0] += dx * l; p[1] += dy * l; p[2] += dz * l; }
    if (path.length < 4) continue; const dark = rnd() < .13, tone = rnd(), deep = .55 + .45 * body; lock(clay, HY, path, W * (.75 + rnd() * .6), W * .42, even(blend(L.hair[0], L.hair[1], tone * deep)), even(dark ? blend(L.hair[1], L.hair[2], tone * .6) : blend(L.hair[2], L.hair[3], .25 + .75 * tone)), small ? 2 : 1, bind); } };
  hang(only('head')); layer(N, .07, .95); layer(N * .55 | 0, .17, 1.15); layer(small ? 90 : 30, .15, .62, .42); // последние закрывают середину вихра на макушке
}
// Брови: пучок волосков на надбровье, у переносицы торчат вверх, к виску ложатся
export function brovi({ clay, hang, L, fine, rnd, HY }) {
  const small = fine > .6, line = t => t < -.45 ? mix(.86, 1.12, (t + 1) / .55) : t < .25 ? mix(1.12, 1.38, (t + .45) / .7) : mix(1.38, 1.56, (t - .25) / .75), n = small ? 520 : 100, W = small ? .02 : .042; for (const s of [-1, 1]) { const name = s > 0 ? 'brow1' : 'brow0', bind = () => [name, 1]; hang(bind); for (let i = 0; i < n; i++) {
    const t = -1 + 2 * (i + rnd()) / n, body = 1 - .45 * t * t, wild = rnd() < .1, p = [s * mix(1.5, .27, (t + 1) / 2), line(t) - .06 + (rnd() - .5) * .22 * body, 2.4], len = (.26 + rnd() * .2) * (wild ? 1.35 : 1), path = [], dy0 = .55 - .95 * (1 - t) / 2 + (rnd() - .5) * .7, dx0 = s * mix(.35, 1, (1 - t) / 2 + .15) + (rnd() - .5) * .2; for (let k = 0; k < 3; k++) land(field, p, 0, .03);
    for (let k = 0; k <= 4; k++) { const q = k / 4; land(field, p, -.01 + (wild ? .26 : .15) * body * sin(q * 2.1), .03); path.push([p[0], p[1], p[2], G[0], G[1], G[2]]); const l = len / 4 / Math.hypot(dx0, dy0); p[0] += dx0 * l; p[1] += (dy0 - q * .5) * l; }
    const tone = rnd(); lock(clay, HY, path, W * (.8 + rnd() * .5), W * .5, blend(L.browC[0], L.browC[1], tone), blend(L.browC[1], L.browC[2], tone), 1, bind); } }
}
