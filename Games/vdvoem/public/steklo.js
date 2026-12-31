// Осколки: режем разбитое стекло от точки удара на куски и отдаём их движку. Ни экрана, ни звука здесь нет, поэтому всё проверяет tools/steklo.mjs.
// Что и когда бьётся, решает things.js: у вещи появляется broken. Рисует steklo-vid.js, звук слушает news. Стеклянной вещь делает одна пометка в её записи: glass: true.
//   shape 'box'   тонкая это лист (окно, пол, полка), толстая пустая внутри, как аквариум. open: true без крышки
//   shape 'can'   бутылка: с neck у неё плечи и горлышко. open: true стакан или банка без крышки
//   shape 'ball'  пустой шар
//   color: цвет стекла, без него светло-голубое. still: true не сдвинуть. framed: true вставлено в раму, и у рамы кое-где останутся зубья
// Куски настоящие: падают, крутятся, лежат на полу и на вещах, разлетаются от ног, от чиха и от следующего удара вниз. Самих дедов и вещи не толкают.
import { peril } from './fate.js';
const { PI, min, max, abs, hypot, sin, cos, tan, sqrt, ceil, round, exp, atan2, sign } = Math, TAU = PI * 2;
export const MOST = 440, CORNERS = 14, SIZE = CORNERS * 12; // сколько кусков бывает сразу, сколько у куска углов по краю и сколько у него точек для видеокарты
const CHIP = 512 << 16 | (1 | 2 | 4 | 8), REACH = 3.4, ROLL = .55, REST = 1.4; // осколок видит стены, пол и вещи. Докуда бьёт удар вниз (CRACK в things.js) и сколько секунд идёт волна по полу (udar-vid.js)
const G = 30, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k);
// Когда волна по полу добежит на столько клеток. Те же числа, что у картинки удара
export const when = r => ROLL * (1 - (1 - clamp((r - .2) / 3.7, 0, 1)) ** (1 / 2.4));
export const turned = (q, x, y, z) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]; };
const back = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w }), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- форма ---------- */
// Стекло это листы. У листа свои координаты u и v от −a до a и от −b до b в клетках, at(u, v) отдаёт точку и куда смотрит поверхность. Лист бывает гнутый, bend: через сколько клеток его дробить, чтобы гнулся
export const wall = t => t.wall ? t.r * t.wall : t.shape === 'box' ? max(.05, min(.09, min(...t.size) * .2)) : max(.02, t.r * .05);
export const flat = t => t.shape === 'box' && min(...t.size) < .4 && min(...t.size) * 3 < [...t.size].sort((a, b) => a - b)[1];
export const neckOf = t => t.neck && !t.open ? t.neck : null;
export const slope = t => { const n = neckOf(t); return n ? min(t.h * .4, (t.r - n.r) * 1.5) : 0; }; // плечи бутылки
export const wide = (t, y) => { const n = neckOf(t), s = slope(t); if (t.taper) return t.r * mix(t.taper, 1, clamp(y / t.h + .5, 0, 1)); if (!n || y < t.h / 2 - s) return t.r; return mix(t.r, n.r, soft(clamp((y - t.h / 2 + s) / s, 0, 1))); };
export function sheets(t) {
  const th = wall(t);
  if (flat(t)) { const k = t.size.indexOf(min(...t.size)), [i, j] = [0, 1, 2].filter(q => q !== k); return [{ a: t.size[i] / 2, b: t.size[j] / 2, hi: t.size[k] / 2, lo: -t.size[k] / 2, axes: [i, j, k], at: (u, v) => { const p = [0, 0, 0], n = [0, 0, 0]; p[i] = u; p[j] = v; n[k] = 1; return [p, n]; } }]; }
  if (t.shape === 'box') return [0, 1, 2].flatMap(k => (t.open && k === 1 ? [-1] : [1, -1]).map(s => { const [i, j] = [0, 1, 2].filter(q => q !== k); return { a: t.size[i] / 2, b: t.size[j] / 2, hi: 0, lo: -th, axes: [i, j, k], side: s, at: (u, v) => { const p = [0, 0, 0], n = [0, 0, 0]; p[i] = u; p[j] = v; p[k] = s * t.size[k] / 2; n[k] = s; return [p, n]; } }; }));
  if (t.shape === 'ball') return [0, 1, 2].flatMap(k => [1, -1].map(s => { const i = (k + 1) % 3, j = (k + 2) % 3; return { a: t.r * PI / 4, b: t.r * PI / 4, hi: 0, lo: -th, bend: t.r * .42, axes: [i, j, k], side: s, at: (u, v) => { const n = [0, 0, 0]; n[k] = s; n[i] = tan(u / t.r); n[j] = tan(v / t.r); const l = hypot(...n); for (const q of [0, 1, 2]) n[q] /= l; return [n.map(q => q * t.r), n]; } }; }));
  const low = wide(t, -t.h / 2), disc = (y, s, r = t.r, thick = th) => ({ round: r === t.r ? r * .97 : r, one: thick > th, a: r, b: r, hi: 0, lo: -thick, at: (u, v) => [[u, y, v], [0, s, 0]] }), out = [{ wall: true, a: PI * t.r, b: t.h / 2, hi: 0, lo: -th, bend: t.r * .5, high: neckOf(t) ? t.h * .16 : 9, at: (u, v, turn = 0) => { const f = u / t.r + turn, r = wide(t, v), e = .01, k = (wide(t, v + e) - wide(t, v - e)) / e / 2, l = hypot(1, k); return [[sin(f) * r, v, cos(f) * r], [sin(f) / l, -k / l, cos(f) / l]]; } }, t.foot ? disc(-t.h / 2, -1, low - th * 1.05, t.r * t.foot) : disc(-t.h / 2, -1, low)];
  if (!t.open && !neckOf(t)) out.push(disc(t.h / 2, 1)); return out;
}

/* ---------- трещины ---------- */
// Что осталось от многоугольника по эту сторону прямой
function clip(poly, nx, ny, d) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], p = nx * a[0] + ny * a[1] - d, q = nx * b[0] + ny * b[1] - d; if (p <= 0) out.push(a); if (p < 0 && q > 0 || p > 0 && q < 0) { const k = p / (p - q); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return out; }
const area = poly => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// Паутина: от точки (x, y) во все стороны бегут лучи, между ними рвутся кольца. У удара мелко, дальше всё крупнее, и куски длинные и острые, как у настоящего окна
export function web(a, b, x, y, { rays = 10, first = .2, grow = 2.1, round: r = 0, big = 1.15 }, rnd) {
  const far = hypot(max(abs(a - x), abs(a + x)), max(abs(b - y), abs(b + y))), spin = rnd() * TAU, way = Array.from({ length: rays }, (_, i) => spin + (i + (rnd() - .5) * .62) / rays * TAU), many = max(1, ceil(Math.log(far * 1.25 / first) / Math.log(grow))), at = way.map(() => Array.from({ length: many + 1 }, (_, k) => first * grow ** k * (k === many ? 1.6 : k ? .82 + .36 * rnd() : .94 + .12 * rnd())));
  const dot = (i, k) => { const q = at[i % rays][k], w = way[i % rays]; return [x + cos(w) * q, y + sin(w) * q]; }, half = (p, q, k) => [mix(p[0], q[0], k), mix(p[1], q[1], k)], cells = [way.map((_, i) => dot(i, 0))];
  for (let i = 0; i < rays; i++) for (let k = 0; k < many; k++) {
    const A = dot(i, k), B = dot(i, k + 1), C = dot(i + 1, k + 1), D = dot(i + 1, k), arc = min(hypot(C[0] - B[0], C[1] - B[1]), 9), parts = arc > big && k < many ? (() => { const m = half(A, D, .35 + .3 * rnd()), n = half(B, C, .3 + .4 * rnd()); return [[A, B, n, m], [m, n, C, D]]; })() : [[A, B, C, D]];
    for (const q of parts) if (k && rnd() < .42) cells.push(...(rnd() < .5 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]])); else cells.push(q);
  }
  const cut = []; for (let q of cells) { q = clip(clip(clip(clip(q, 1, 0, a), -1, 0, a), 0, 1, b), 0, -1, b); if (r) for (let i = 0; i < 14 && q.length > 2; i++) q = clip(q, cos(i / 14 * TAU), sin(i / 14 * TAU), r); if (q.length > 2 && abs(area(q)) > .0035) cut.push(area(q) < 0 ? q.reverse() : q); } return cut;
}

/* ---------- кусок ---------- */
// Из многоугольника на листе настоящий кусок: лицо, изнанка и бока. Точки считаем от его середины. mark: 0 в середине лица и 1 у края, по нему видно излом, а 2 это бок
// Точки пишет сразу туда, откуда их возьмёт видеокарта: to это массивы P, N, K и с какой точки начинать. Так в кадре удара не плодятся тысячи мелких списков, и он не дёргается
const fresh = () => ({ P: new Float32Array(SIZE * 3), N: new Float32Array(SIZE * 3), K: new Float32Array(SIZE), from: 0 }), pen = { P: null, N: null, K: null, i: 0, x: 0, y: 0, z: 0 };
const dot = (x, y, z, nx, ny, nz, k) => { const i = pen.i++, j = i * 3; pen.P[j] = x - pen.x; pen.P[j + 1] = y - pen.y; pen.P[j + 2] = z - pen.z; pen.N[j] = nx; pen.N[j + 1] = ny; pen.N[j + 2] = nz; pen.K[i] = k; };
const rest = to => { const many = pen.i - to.from, a = pen.i, z = to.from + SIZE; to.P.fill(0, a * 3, z * 3); to.N.fill(0, a * 3, z * 3); to.K.fill(0, a, z); return many; }; // от прежнего куска здесь могло остаться лишнее
export function chunk(poly, s, turn = 0, to = fresh()) {
  let ring = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], n = s.bend ? max(1, ceil(abs(q[0] - p[0]) / s.bend), s.wall ? ceil(abs(q[1] - p[1]) / s.high) : ceil(abs(q[1] - p[1]) / s.bend)) : 1; for (let k = 0; k < n; k++) ring.push([mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); }
  while (ring.length > CORNERS) ring = ring.filter((_, i) => i % 2 || ring.length - ceil(i / 2) <= CORNERS); // слишком много углов: через один
  const m = ring.length, mid = [0, 0]; for (const p of ring) { mid[0] += p[0]; mid[1] += p[1]; } mid[0] /= m; mid[1] /= m;
  const { hi, lo } = s, M = s.at(mid[0], mid[1], turn), [mp, mn] = M, h = (hi + lo) / 2, c = [mp[0] + mn[0] * h, mp[1] + mn[1] * h, mp[2] + mn[2] * h], R = ring.map(p => s.at(p[0], p[1], turn));
  const e = .01, u = s.at(mid[0] + e, mid[1], turn)[0], w = s.at(mid[0], mid[1] + e, turn)[0], ux = u[0] - mp[0], uy = u[1] - mp[1], uz = u[2] - mp[2], wx = w[0] - mp[0], wy = w[1] - mp[1], wz = w[2] - mp[2], same = (uy * wz - uz * wy) * mn[0] + (uz * wx - ux * wz) * mn[1] + (ux * wy - uy * wx) * mn[2] > 0; // в какую сторону обходить, чтобы лицо смотрело наружу
  pen.P = to.P; pen.N = to.N; pen.K = to.K; pen.i = to.from; pen.x = c[0]; pen.y = c[1]; pen.z = c[2]; const hull = new Float32Array(m * 6); let size = 0;
  for (let i = 0; i < m; i++) {
    const [[p, n], [q, k]] = same ? [R[i], R[(i + 1) % m]] : [R[(i + 1) % m], R[i]], ax = p[0] + n[0] * hi, ay = p[1] + n[1] * hi, az = p[2] + n[2] * hi, bx = q[0] + k[0] * hi, by = q[1] + k[1] * hi, bz = q[2] + k[2] * hi, a2x = p[0] + n[0] * lo, a2y = p[1] + n[1] * lo, a2z = p[2] + n[2] * lo, b2x = q[0] + k[0] * lo, b2y = q[1] + k[1] * lo, b2z = q[2] + k[2] * lo;
    dot(mp[0] + mn[0] * hi, mp[1] + mn[1] * hi, mp[2] + mn[2] * hi, mn[0], mn[1], mn[2], 0); dot(ax, ay, az, n[0], n[1], n[2], 1); dot(bx, by, bz, k[0], k[1], k[2], 1); dot(mp[0] + mn[0] * lo, mp[1] + mn[1] * lo, mp[2] + mn[2] * lo, -mn[0], -mn[1], -mn[2], 0); dot(b2x, b2y, b2z, -k[0], -k[1], -k[2], 1); dot(a2x, a2y, a2z, -n[0], -n[1], -n[2], 1);
    const dx = bx - ax, dy = by - ay, dz = bz - az, ex = dy * n[2] - dz * n[1], ey = dz * n[0] - dx * n[2], ez = dx * n[1] - dy * n[0], l = hypot(ex, ey, ez) || 1, nx = ex / l, ny = ey / l, nz = ez / l; dot(ax, ay, az, nx, ny, nz, 2); dot(a2x, a2y, a2z, nx, ny, nz, 2); dot(b2x, b2y, b2z, nx, ny, nz, 2); dot(ax, ay, az, nx, ny, nz, 2); dot(b2x, b2y, b2z, nx, ny, nz, 2); dot(bx, by, bz, nx, ny, nz, 2);
    const [r, g] = R[i], j = i * 6; hull[j] = r[0] + g[0] * hi - c[0]; hull[j + 1] = r[1] + g[1] * hi - c[1]; hull[j + 2] = r[2] + g[2] * hi - c[2]; hull[j + 3] = r[0] + g[0] * lo - c[0]; hull[j + 4] = r[1] + g[1] * lo - c[1]; hull[j + 5] = r[2] + g[2] * lo - c[2]; size = max(size, hypot(r[0] - mp[0], r[1] - mp[1], r[2] - mp[2]));
  }
  return { c, n: mn, P: to.P, N: to.N, K: to.K, many: rest(to), hull, area: abs(area(poly)), size, mid, thick: hi - lo, rim: poly.some(p => abs(abs(p[0]) - s.a) < 1e-6 || abs(abs(p[1]) - s.b) < 1e-6), side: s.side ?? 1 };
}
// Горлышко отлетает целым: кольцо из девяти граней
export function collar(t, y0, y1, r, to = fresh()) {
  pen.P = to.P; pen.N = to.N; pen.K = to.K; pen.i = to.from; pen.x = pen.y = pen.z = 0;
  const n = 9, th = wall(t), c = [0, (y0 + y1) / 2, 0], h = (y1 - y0) / 2, at = (i, q) => { const f = i / n * TAU; return [sin(f) * q, cos(f) * q]; }, quad = (p, q, u, v, n1, n2, k) => { for (const [w, m] of [[p, n1], [q, n1], [u, n2], [p, n1], [u, n2], [v, n2]]) dot(...w, ...m, k(w)); }, low = p => p[1] < 0 ? 1 : 0;
  for (let i = 0; i < n; i++) { const [ax, az] = at(i, r), [bx, bz] = at(i + 1, r), [cx, cz] = at(i, r - th), [dx, dz] = at(i + 1, r - th), na = [ax / r, 0, az / r], nb = [bx / r, 0, bz / r], ma = na.map(v => -v), mb = nb.map(v => -v);
    quad([ax, -h, az], [ax, h, az], [bx, h, bz], [bx, -h, bz], na, nb, low); quad([dx, -h, dz], [dx, h, dz], [cx, h, cz], [cx, -h, cz], mb, ma, low); quad([ax, h, az], [cx, h, cz], [dx, h, dz], [bx, h, bz], [0, 1, 0], [0, 1, 0], () => 2); }
  const hull = new Float32Array(Array.from({ length: 8 }, (_, i) => at(i * n / 8, r)).flatMap(([x, z]) => [x, h, z, x, -h, z])); return { c, n: [0, 1, 0], P: to.P, N: to.N, K: to.K, many: rest(to), hull, area: TAU * r * h * 2, size: hypot(r, h), mid: [0, c[1]], rim: false, side: 1, neck: true };
}

/* ---------- разбилось ---------- */
// Режем вещь. near: точка удара в осях самой вещи, direct: прямо в неё. Отдаёт куски, у каждого far: сколько клеток до удара. place(сколько) отдаёт места для точек, без неё у каждого куска свои массивы
export function cut(t, near, direct, rnd, place = n => Array.from({ length: n }, fresh)) {
  const plan = [], all = sheets(t), full = t.shape === 'box' ? max(...t.size) : max(t.h ?? 0, t.r * 2);
  for (const s of all) {
    const own = s.wall ? [0, clamp(near[1], -s.b, s.b)] : s.round ? [clamp(near[0], -s.a * .6, s.a * .6), clamp(near[2], -s.b * .6, s.b * .6)] : [near[s.axes[0]], near[s.axes[1]]], hit = all.length === 1 || s.wall || s.side && sign(near[s.axes[2]] || 1) === s.side && abs(near[s.axes[2]]) > .9 * (t.shape === 'ball' ? t.r * .5 : t.size[s.axes[2]] / 2);
    const x = hit ? clamp(t.shape === 'ball' ? 0 : own[0], -s.a, s.a) : (rnd() - .5) * s.a, y = hit ? clamp(t.shape === 'ball' ? 0 : own[1], -s.b, s.b) : (rnd() - .5) * s.b, small = min(s.a, s.b), size = max(s.a, s.b);
    // Рядом: стекло лопнуло от волны, трещины бегут не от самого края, а чуть изнутри, и куски крупнее
    const px = direct ? x : clamp(x, -s.a * .86, s.a * .86), py = direct ? y : clamp(y, -s.b * .72, s.b * .72), tiny = size < .8, form = s.round ? { rays: 4, first: small * .34, grow: 9, round: s.round } : t.shape === 'ball' ? { rays: 4, first: small * (hit ? .4 : .55), grow: 9 } : tiny || !flat(t) ? { rays: s.wall ? 6 : 5, first: small * (direct ? .38 : .5), grow: s.wall ? 2.7 : 3.2, big: size * .95 } : { rays: clamp(round(8 + size * .8), 8, 11), first: direct ? .22 : .3, grow: direct ? 2.15 : 2.4, big: clamp(size * .55, .7, 1.25) };
    if (s.one) { plan.push([Array.from({ length: CORNERS }, (_, i) => [cos(i / CORNERS * TAU) * s.round, sin(i / CORNERS * TAU) * s.round]), s, 0, 0, 0, full * .22]); continue; } // толстое донышко не бьётся
    const turn = s.wall ? atan2(near[0], near[2]) : 0; for (const poly of web(s.a, s.b, s.wall ? 0 : px, py, form, rnd)) plan.push([poly, s, turn, s.wall ? 0 : px, py, hit ? 0 : full * .3]);
  }
  const n = neckOf(t), room = place(plan.length + (n ? 1 : 0)), list = []; for (let i = 0; i < plan.length && i < room.length; i++) { const [poly, s, turn, px, py, more] = plan[i], q = chunk(poly, s, turn, room[i]); q.far = hypot(q.mid[0] - px, q.mid[1] - py) + more; q.slot = room[i].slot; list.push(q); }
  if (n && room.length > plan.length) { const to = room[plan.length], q = collar(t, t.h / 2, t.h / 2 + n.h, n.r, to); q.far = .2; q.slot = to.slot; list.push(q); } return list;
}

/* ---------- куски в игре ---------- */
export function makeShards(level) {
  const things = level.things, { world, R } = things, slots = Array(MOST).fill(null), news = [], sets = new Map(), was = new Map(); let seed = 4711, count = 0, tick = 0; const P = new Float32Array(MOST * SIZE * 3), N = new Float32Array(MOST * SIZE * 3), K = new Float32Array(MOST * SIZE); // точки всех кусков подряд, у каждого места свой отрезок: их и рисует steklo-vid.js
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, near = v => (rnd() * 2 - 1) * v;
  things.glass.news = news; // звук: zvuk.js читает раз в кадр

  function free(q) { if (q.body) { world.removeRigidBody(q.body); q.body = null; } if (slots[q.slot] === q) slots[q.slot] = null; q.gone = true; }
  // Место под новые куски. Кончилось: уходят те, что лежат дольше всех. Двое разбили разом столько, что лежалых не хватило: редеют все вещи поровну, у каждой сперва самое мелкое, в общем вихре этого не видно. То, что собирается обратно, последним
  function room(n) { let empty = 0; for (const s of slots) if (!s) empty++; if (empty >= n) return; const turn = q => q.from ? 2 : q.age > 3 ? 0 : 1, old = slots.filter(q => q && !q.stuck).sort((a, b) => turn(a) - turn(b) || (turn(a) ? a.share - b.share : b.age - a.age)); for (const q of old) { if (empty >= n) return; free(q); empty++; } }

  function places(n) { room(n); const list = []; for (let slot = 0; slot < MOST && list.length < n; slot++) if (!slots[slot]) list.push({ P, N, K, from: slot * SIZE, slot }); return list; }
  function smash(t) {
    const b = t.broken, l = turned(back(b.q), b.near.x - b.p.x, b.near.y - b.p.y, b.near.z - b.p.z), d = hypot(b.near.x - b.at.x, b.near.y - b.at.y, b.near.z - b.at.z), wait = b.direct ? 0 : when(d); b.pop = wait; b.wait = max(b.wait ?? 0, wait); // pop: через сколько секунд после удара лопнет, для звука и для того, что было налито
    const parts = cut(t, l, b.direct, rnd, places), set = { t, b, list: [], back: 0 }, size = parts.reduce((s, q) => s + q.area, 0); sets.set(t, set); [...parts].sort((a, b) => a.area - b.area).forEach((q, i) => { q.share = i / parts.length; }); // share: какая доля кусков этой вещи мельче него
    for (const q of parts) {
      const w = turned(b.q, ...q.c), p = { x: b.p.x + w[0], y: b.p.y + w[1], z: b.p.z + w[2] };
      const s = { ...q, set, t, body: null, stuck: false, home: { p, q: { ...b.q } }, p: { ...p }, q: { ...b.q }, v: { x: 0, y: 0, z: 0 }, lag: wait + q.far * (b.direct ? .016 : .03) + rnd() * .018, crack: q.far * (b.direct ? .010 : .022), cracked: false, age: 0, still: 0, kicked: 0, glow: 0, fresh: true, seed: rnd(), wake: true };
      if (t.framed && q.rim && q.far > .5 && q.area < .5 && rnd() < .3) s.stuck = true; slots[s.slot] = s; set.list.push(s); count++;
    }
    news.push({ e: 'break', x: b.near.x, y: b.near.y, z: b.near.z, size, wait, direct: b.direct, flat: flat(t) && !!parts[0] && abs(turned(b.q, ...parts[0].n)[1]) > .7, power: b.direct ? 15 : 12 * (1.15 - d / REACH), thing: t });
  }

  // Отпустило: дальше кусок ведёт движок. Скорость ему даёт удар: прямой проламывает под ногами и разбрасывает в стороны, волна сносит от себя, сильнее у пола
  function loose(s) {
    const { t, set: { b } } = s, { p, q } = s, dx = p.x - b.at.x, dy = p.y - b.at.y, dz = p.z - b.at.z, r = hypot(dx, dz) || .01, ex = dx / r, ez = dz / r, n = turned(q, ...s.n), lying = abs(n[1]) > .7 && flat(t); let vx, vy, vz, wx = near(5), wy = near(5), wz = near(5);
    if (b.direct && lying) { const k = exp(-((r / .75) ** 2)), side = 6.5 * exp(-r / 1.1) + .5, hop = r > .35 && r < 1.5 && rnd() < .4 ? 3 + rnd() * 4.5 : 0; vx = ex * side + near(.8); vz = ez * side + near(.8); vy = -13 * k - 1 - rnd() * 1.6 + hop; const tip = 7 * exp(-r / 1.6) + 1; wx += -ez * tip; wz += ex * tip; } // край у ног проваливается первым
    else if (b.direct) { const k = 5 + 4 * rnd(); vx = ex * k + near(1.5); vz = ez * k + near(1.5); vy = 1 + rnd() * 5 - 2 * exp(-r * 2); }
    else { const far = hypot(b.near.x - b.at.x, b.near.y - b.at.y, b.near.z - b.at.z), k = clamp(1.15 - far / 3.7, .2, 1.1), low = exp(-max(0, dy) / 1.3); vx = ex * k * (7.5 * low + 1.7) + near(1.1); vz = ez * k * (7.5 * low + 1.7) + near(1.1); vy = k * low * (1 + rnd() * 4.5) + near(.6); const tip = k * (3 + 4 * low); wx += ez * tip; wz += -ex * tip; }
    if (!flat(t)) { const w = turned(q, ...s.c), l = hypot(w[0], w[2]) || 1, k = 1.6 + 1.8 * rnd(); vx += w[0] / l * k; vz += w[2] / l * k; vy += 1 + rnd() * 2; } // пустое внутри лопается во все стороны
    fly(s, b.v.x + vx, b.v.y + vy, b.v.z + vz, wx, wy, wz);
  }
  function fly(s, vx, vy, vz, wx, wy, wz) {
    const { p, q } = s, body = s.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(vx, vy, vz).setAngvel({ x: wx, y: wy, z: wz }).setLinearDamping(.06).setAngularDamping(.7).setDominanceGroup(-1)), shape = (s.area > .012 ? R.ColliderDesc.convexHull(s.hull) : null) ?? R.ColliderDesc.cuboid(...[0, 1, 2].map(k => max(.012, s.hull.reduce((m, v, i) => i % 3 === k ? max(m, abs(v)) : m, 0) * .8)));
    world.createCollider(shape.setDensity(2.5).setFriction(.45).setRestitution(.28).setCollisionGroups(CHIP), body); s.v = { x: vx, y: vy, z: vz }; s.stuck = false; s.still = 0; s.wake = true;
  }

  // Собирается обратно: каждый кусок летит на своё место, последним встаёт тот, что у самой точки удара
  function gather(set) {
    const k = set.b.back, far = max(.01, ...set.list.map(s => s.far)); if (!set.back) for (const s of set.list) { if (s.gone) continue; s.sink = 0; if (s.body) { s.p = s.body.translation(); s.q = s.body.rotation(); world.removeRigidBody(s.body); s.body = null; } s.from = { p: { ...s.p }, q: { ...s.q } }; s.stuck = false; s.late = .3 * (1 - s.far / far) * (.7 + .3 * s.seed); }
    if (!set.back) { set.back = 1; const { near: q } = set.b; news.push({ e: 'back', x: q.x, y: q.y, z: q.z, size: set.list.reduce((a, s) => a + s.area, 0), power: 9, thing: set.t }); }
    for (const s of set.list) { if (s.gone) continue; const e = clamp((k - s.late) / .7, 0, 1), m = soft(e), a = s.from, h = { p: set.t.home, q: set.t.rest }, w = turned(h.q, ...s.c), to = [h.p.x + w[0], h.p.y + w[1], h.p.z + w[2]], up = sin(PI * m) * min(1.4, .3 + hypot(to[0] - a.p.x, to[2] - a.p.z) * .35), d = a.q.x * h.q.x + a.q.y * h.q.y + a.q.z * h.q.z + a.q.w * h.q.w < 0 ? -1 : 1; if (e === 1 && !s.set_) { s.set_ = true; s.glow = 1; }
      s.p = { x: mix(a.p.x, to[0], m), y: mix(a.p.y, to[1], m) + up, z: mix(a.p.z, to[2], m) }; const q = {}; let l = 0; for (const c of 'xyzw') { q[c] = mix(a.q[c], h.q[c] * d, m); l += q[c] ** 2; } l = sqrt(l) || 1; for (const c of 'xyzw') q[c] /= l; s.q = q; s.wake = true; }
  }

  // Раз в кадр, после things.frame
  function step(dt) {
    news.length = 0; if (!dt) return; tick++; const heroes = [...things.men.keys()];
    const hit = []; for (const t of things.glass) { const set = sets.get(t); if (set && set.b !== t.broken) { for (const s of set.list) free(s); sets.delete(t); t.healed = 1; news.push({ e: 'whole', x: t.home.x, y: t.home.y, z: t.home.z, size: 1, power: 5, thing: t }); } if (t.broken && !sets.has(t)) hit.push(t); }
    if (hit.length) { const far = ({ broken: { at, near, direct } }) => direct ? -1 : hypot(near.x - at.x, near.y - at.y, near.z - at.z), from = performance.now(); hit.sort((a, b) => far(a) - far(b)); for (const t of hit) if (t.broken.direct || performance.now() - from < 1) smash(t); } // разом лопнула целая теплица: режем от ближних к дальним, не дольше миллисекунды за кадр. До дальних волна всё равно ещё не добежала
    // Второй удар вниз подбрасывает и то, что уже лежит, и выбивает зубья из рам
    const thuds = heroes.filter(o => { const slam = was.get(o); was.set(o, o.slam); return slam && !o.slam && o.ground && !o.dead; }), gusts = level.chih?.gusts ?? []; let kicks = 0, best = null;
    const soon = performance.now(); for (const set of sets.values()) { if (set.b.back > 0) { gather(set); continue; } const { b } = set; if (b.call && b.age < REST) b.wait = max(b.wait, REST - b.age); // ударил прямо на плите «заново»: сначала пусть рассыплется, потом собирается
      for (const s of set.list) if (!s.body && !s.gone && !s.stuck && b.age >= s.lag) { if (performance.now() - soon > 1) break; loose(s); } } // тоже не дольше миллисекунды: кто не успел, вылетит в следующем кадре
    for (const s of slots) {
      if (!s) continue; s.age += dt; s.glow = max(0, s.glow - dt * 5); if (!s.cracked && s.set.b.age >= s.crack) { s.cracked = true; s.glow = 1; } s.kicked = max(0, s.kicked - dt); const { body } = s;
      if (s.sink) { s.sink += dt; s.p.y -= dt * .4; s.glow = 1; if (s.sink > .7) free(s); continue; }
      if (!body) { if (s.stuck && s.age > .4) for (const o of thuds) if (hypot(s.p.x - o.x, s.p.y - o.y, s.p.z - o.z) < REACH) { fly(s, near(2), 1 + rnd() * 2, near(2), near(9), near(9), near(9)); break; } continue; }
      if (s.set.b.back > 0) continue; const asleep = body.isSleeping(), p = asleep ? s.p : body.translation();
      if (s.age > .3) for (const o of thuds) { const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, d = hypot(dx, dy, dz); if (d < REACH) { const k = 1 - d / 3.7, u = 1 / (hypot(dx, dz) || 1); body.setLinvel({ x: dx * u * 5 * k + near(1), y: (4 + rnd() * 5) * k, z: dz * u * 5 * k + near(1) }, true); body.setAngvel({ x: near(12) * k, y: near(8) * k, z: near(12) * k }, true); } }
      for (const g of gusts) { const v = g.at(p.x, p.y + .15, p.z); if (v.k > .02) { const a = body.linvel(), w = 1.5 + rnd() * .9; body.setLinvel({ x: a.x + v.x * w, y: a.y + max(0, v.y) + .4 * hypot(v.x, v.z) + rnd(), z: a.z + v.z * w }, true); body.setAngvel({ x: near(14), y: near(14), z: near(14) }, true); } }
      // Ноги: бежит по осколкам, и они брызгают из-под ботинок. Летящий кусок отскакивает от самого деда
      for (const o of heroes) { if (o.dead || o.seat) continue; const dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz), dy = p.y - o.y; if (d > .62 || dy < -.12 || dy > 1.2) continue; const go = hypot(o.vx, o.vz), u = 1 / (d || 1);
        if (dy < .3 && o.ground) { if (go < 1.2 || s.kicked > 0) continue; s.kicked = .22 + rnd() * .2; const k = min(1, go / 7) * (.55 + .6 * rnd()); body.setLinvel({ x: o.vx * .55 * k + dx * u * 2.4 * k + near(.6), y: (1.2 + 2.6 * rnd()) * k, z: o.vz * .55 * k + dz * u * 2.4 * k + near(.6) }, true); body.setAngvel({ x: near(16) * k, y: near(12) * k, z: near(16) * k }, true); kicks++; best = p; }
        else if (dy > .3 && !o.slam && !asleep) { const v = body.linvel(), in_ = v.x * dx * u + v.z * dz * u; if (in_ < 1.5) body.setLinvel({ x: v.x + dx * u * (1.5 - in_), y: v.y, z: v.z + dz * u * (1.5 - in_) }, true); } }
      if (asleep && body.isSleeping()) { s.wake = false; continue; } s.p = asleep ? body.translation() : p; s.q = body.rotation(); s.wake = true; s.gap = (s.gap ?? 0) + dt; if (tick + s.slot & 1) continue; const lap = s.gap; s.gap = 0; const v = body.linvel(), hit = hypot(v.x - s.v.x, v.y - s.v.y + G * lap, v.z - s.v.z); s.v = v; // где кусок, смотрим каждый кадр, а с какой скоростью, через кадр: этого хватает и звону, и чтобы заметить, что он улёгся
      if (hit > 2 + G * lap && s.age > .02 && news.length < 60) news.push({ e: 'shard', x: s.p.x, y: s.p.y, z: s.p.z, size: s.area, power: min(15, hit) });
      const w = body.angvel(); s.still = hypot(v.x, v.y, v.z) < .22 && hypot(w.x, w.y, w.z) < .8 ? s.still + lap : 0; if (s.still > .35) { body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true); body.sleep(); }
      if (s.p.y < -3) free(s); else if (s.p.y < .25 && peril(level, s.p.x, s.p.z) <= 0) { world.removeRigidBody(body); s.body = null; s.sink = .001; } // упал в лаву: раскаляется и тонет
    }
    if (kicks && best) news.push({ e: 'step', x: best.x, y: best.y, z: best.z, size: kicks, power: min(15, 3 + kicks) });
    for (const t of things.glass) if (t.healed) t.healed = max(0, t.healed - dt / .45);
  }
  // Пока игра загружается, режем каждую вещь понемногу впустую: браузер успевает разогнать этот код, и первый в игре удар идёт так же гладко, как десятый
  { const like = new Map(), spare = [fresh()], pick = n => Array.from({ length: n }, () => spare[0]); let k = 7; const any = () => (k = k * 16807 % 2147483647) / 2147483647; for (const t of things.glass) like.set(`${t.shape} ${t.size ?? [t.r, t.h]} ${!!t.neck} ${!!t.open}`, t); const kinds = [...like.values()].slice(0, 12); for (let i = 0; i < 48 && kinds.length; i++) { const t = kinds[i % kinds.length], e = t.size ?? [t.r, t.h ?? t.r, t.r]; cut(t, e.map(v => (any() - .5) * v), i % 2 > 0, any, pick); } }
  return { step, slots, news, sets, P, N, K, get count() { return count; } };
}
