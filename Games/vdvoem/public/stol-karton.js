// Картонный ящик мандаринов: стенки, крышка со скотчем, рваная дыра внизу и две слабые крышки с крестиками, их пробивают ударом вниз.
// Стенки лепятся по ящикам stol.js (части reyki и kryshka), поэтому столкновения и карта света те же. Всё вместе чуть мятое: сдвиг точек один на все детали (dent), швов нет.
// Слабая крышка (вещь kryshka) это четыре створки, разрезанные от углов к середине. Пробили: things.js убирает тело и ставит t.broken, створки проваливаются внутрь и остаются висеть.
import * as T from './lib/three.js';
import { bend, col, hash, inside, join, sheet, smooth } from './stol-lepka.js';
import { pack } from './materialy.js';
import { lm } from './stol-svet.js';
import { AGE } from './stol-starost.js';

const { min, max, hypot, cos, sin, abs, exp, ceil, round, sign, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const old = (g, kind, seed = 0) => { const k = g.attributes.aKind, v = -(200 + AGE.indexOf(kind) * 10 + (abs(round(seed)) % 10)); for (let i = 0; i < k.count; i++) k.setY(i, v); return g; };
const KRAFT = '#c2935c', RAW = '#dcc096', FAR = [9, 9, 99, 99];

/* ---------- печать ---------- */
let seed = 17; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, BIG = 'Unbounded, Arial, sans-serif';
const word = (c, t, x, y, size, color, wide) => { c.save(); c.translate(x, y); c.font = `800 ${size}px ${BIG}`; const w = c.measureText(t).width; if (w > wide) c.scale(wide / w, 1); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, 0, 0); c.restore(); };
const worn = (c, w, h, n) => { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { c.globalAlpha = .35 + rnd() * .65; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, .8 + rnd() * 3.2, .6 + rnd() * 1.6, rnd() * 3, 0, 7); c.fill(); } for (let i = 0; i < 9; i++) { c.globalAlpha = .5; c.lineWidth = 1 + rnd() * 3; c.beginPath(); const x = rnd() * w, y = rnd() * h; c.moveTo(x, y); c.lineTo(x + (rnd() - .5) * 260, y + (rnd() - .5) * 90); c.stroke(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
// Мазок сухой кистью: щетинки идут рядом, каждая то берёт краску, то нет, к концу мазка краска кончается
const brush = (c, a, b, wide, color, bow) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy), nx = -dy / l, ny = dx / l, N = 58, M = 150; c.strokeStyle = color; c.lineCap = 'butt';
  for (let i = 0; i < N; i++) { const o = (i / (N - 1) - .5) * wide, rim = abs(o) / wide * 2, from = .0 + rnd() * .05 + rim * .03, to = 1 - rnd() * .16 - rim * .05, dry = .10 + rnd() * .55 + rim * .22, ph = rnd() * 9; c.lineWidth = wide / N * (.9 + rnd() * 1.1); let on = false; c.beginPath();
    for (let k = 0; k <= M; k++) { const t = k / M, paint = t > from && t < to && .5 + .5 * sin(t * 17 + ph) * sin(t * 41 + ph * 3) + (rnd() - .5) * .16 > dry * (.12 + t * 1.05), q = o * (1 - .22 * t) + bow * sin(t * PI) + 3 * sin(t * 6 + 1), x = a[0] + dx * t + nx * q, y = a[1] + dy * t + ny * q; if (paint && on) c.lineTo(x, y); else c.moveTo(x, y); on = paint; } c.stroke(); } };
const cross = (n, list) => [900, 622, (c, w, h) => { seed = 91 + n * 57; for (const [a, b, wide, bow] of list) brush(c, a, b, wide * 1.25, '#b0201a', bow); c.fillStyle = '#b0201a'; for (let i = 0; i < 16; i++) { const [a, b] = list[i % 2], t = rnd() * 1.1 - .05; c.globalAlpha = .8; c.beginPath(); c.arc(mix(a[0], b[0], t) + (rnd() - .5) * 150, mix(a[1], b[1], t) + (rnd() - .5) * 150, 1.5 + rnd() * 4, 0, 7); c.fill(); } c.globalAlpha = 1;
  // Надрезы ножом: тонкие тёмные черты вдоль разрезов, местами мимо
  c.strokeStyle = '#5b3a1c'; for (let k = 0; k < 4; k++) for (let s = 0; s < 2; s++) { const side = s ? 5 : 0; c.lineWidth = s ? 1.6 : 2.6; c.beginPath(); for (let i = 0; i <= 24; i++) { const q = mix(s ? .18 : .02, s ? .52 : .98, i / 24), [x, z] = cut(n, k, q), X = (x / WIDE + .5) * w + side, Y = (z / DEEP + .5) * h - side; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.stroke(); } }];
export const KARTON_INK = {
  'karton-pechat': [1000, 380, (c, w, h) => { seed = 31; const G = '#35593a', O = '#c0561c'; word(c, 'МАНДАРИНЫ', w * .5, 96, 118, G, w * .96); c.fillStyle = G; c.fillRect(20, 176, w - 40, 9); word(c, '1 СОРТ', w * .27, 268, 96, G, 400); word(c, 'сладкие, к столу', w * .27, 344, 34, G, 420);
    for (const [x, y, r] of [[640, 292, 74], [800, 280, 86], [925, 306, 62]]) { c.fillStyle = O; c.beginPath(); c.ellipse(x, y, r, r * .92, 0, 0, 7); c.fill(); c.fillStyle = G; c.beginPath(); c.ellipse(x + r * .34, y - r * .88, r * .42, r * .16, -.4, 0, 7); c.fill(); c.strokeStyle = KRAFT; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r * .72, 2.6, 4.2); c.stroke(); } worn(c, w, h, 900); }],
  'karton-znaki': [330, 150, (c, w, h) => { seed = 47; const G = '#35593a'; c.strokeStyle = c.fillStyle = G; c.lineWidth = 7; c.strokeRect(6, 6, 138, 138); for (const x of [48, 102]) { c.fillRect(x - 7, 52, 14, 66); c.beginPath(); c.moveTo(x - 24, 58); c.lineTo(x, 24); c.lineTo(x + 24, 58); c.fill(); } c.fillRect(24, 124, 102, 8); c.strokeRect(186, 6, 138, 138); c.beginPath(); c.arc(255, 78, 48, PI, 0); c.fill(); c.beginPath(); c.moveTo(255, 70); c.lineTo(255, 116); c.arc(243, 116, 12, 0, PI); c.stroke(); worn(c, w, h, 160); }],
  'karton-krest-0': cross(0, [[[205, 95], [715, 530], 104, 16], [[690, 105], [190, 500], 92, -22]]),
  'karton-krest-1': cross(1, [[[230, 520], [700, 85], 96, 20], [[180, 130], [745, 505], 108, -12]]),
};

/* ---------- стенки и крышка ---------- */
// Помятость: углы вдавлены, стенки чуть раздуло. Один сдвиг на стенки, печать и скотч. У окон крышки его нет
const CORNERS = [[1, 1, 1, .34, .62], [1, -1, 1, .16, .5], [-1, -1, 1, .24, .6], [-1, 1, 1, .14, .5], [1, 1, 0, .16, .55], [1, -1, 0, .20, .5], [-1, -1, 0, .12, .5]];
const dent = C => { const cx = (C.lo[0] + C.hi[0]) / 2, cz = (C.lo[2] + C.hi[2]) / 2, hx = (C.hi[0] - C.lo[0]) / 2, hz = (C.hi[2] - C.lo[2]) / 2, H = 6.5; return (x, y, z) => { const u = (x - cx) / hx, v = (z - cz) / hz, tall = sin(PI * clamp(y / H)), q = [x, y, z];
  q[0] += sign(u) * abs(u) ** 12 * (.10 * cos(v * PI / 2) * tall * (1 + .5 * sin(z * 1.3 + 1)) - .02); q[2] += sign(v) * abs(v) ** 12 * (.09 * cos(u * PI / 2) * tall * (1 + .5 * sin(x * 1.1)) - .02);
  for (const [a, b, up, deep, wide] of CORNERS) { const X = cx + a * hx, Z = cz + b * hz, Y = up * H, d = hypot(x - X, y - Y, z - Z), k = deep * exp(-((d / wide) ** 2)); if (k > .002) { q[0] -= a * k; q[1] -= (up ? 1 : -.2) * k * .8; q[2] -= b * k; } } return q; }; };
const AX = [[2, 1], [0, 2], [0, 1]];
// Стенки из ящиков b: каждая грань мелкой сеткой, рисунок и потёртость идут через всю стенку. Грань поперёк листа это срез: там гофра
function board(list, other, C, all) {
  const out = pack(), tint = col(KRAFT), cutTint = col('#b98a55'), card = out.kind('card'), flute = out.kind('flute'), H = { lo: [C.lo[0], 0, C.lo[2]], hi: [C.hi[0], 6.5, C.hi[2]] }, full = [...list, ...other], solid = p => full.some(b => p.every((v, k) => v > b.lo[k] && v < b.hi[k]));
  const slimOf = b => { const e = b.hi.map((v, k) => v - b.lo[k]); return e.indexOf(min(...e)); };
  for (const q of list) { const slim = slimOf(q), b = { lo: [...q.lo], hi: [...q.hi], s: q.s }; for (let k = 0; k < 3; k++) if (k !== slim) for (const s of [1, -1]) { const p = q.lo.map((v, i) => (v + q.hi[i]) / 2); p[k] = s > 0 ? q.hi[k] + .05 : q.lo[k] - .05; if (full.some(o => slimOf(o) !== slim && p.every((v, i) => v > o.lo[i] && v < o.hi[i]))) { if (s > 0) b.hi[k] += .14; else b.lo[k] -= .14; } } const e = b.hi.map((v, k) => v - b.lo[k]); // край заходит в соседнюю стенку: на углах нет щелей
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const [u, v] = AX[a], n = [0, 0, 0], at = s > 0 ? b.hi[a] : b.lo[a], rim = a !== slim, hull = abs(at - (s > 0 ? H.hi[a] : H.lo[a])) < .01, nu = max(1, ceil(e[u] / .45)), nv = max(1, ceil(e[v] / .45)), first = out.size, tan = [0, 0, 0]; n[a] = s; const long = e[u] >= e[v]; tan[rim ? long ? u : v : u] = 1;
      const edge = rim && !hull; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = [0, 0, 0]; p[a] = at; p[u] = mix(b.lo[u], b.hi[u], i / nu); p[v] = mix(b.lo[v], b.hi[v], j / nv); const place = edge ? (long ? [p[u] * 3.4, (p[v] - b.lo[v]) / e[v] * 3.4] : [p[v] * 3.4, (p[u] - b.lo[u]) / e[u] * 3.4]) : [p[u], p[v]]; out.add(p, n, place, hull ? [p[u] - H.lo[u], p[v] - H.lo[v], H.hi[u] - H.lo[u], H.hi[v] - H.lo[v]] : FAR, [...tan, 1], edge ? flute : card, 0, edge ? cutTint : tint, lm(b.s, n, p.map((c, k) => clamp(c, q.lo[k], q.hi[k])))); }
      const turn = [2, 0, 1][a] === v ? -1 : 1, flip = s * (a === 0 ? -1 : a === 1 ? -1 : 1) < 0; void turn;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if ([[.03, .03], [.97, .03], [.03, .97], [.97, .97]].every(([x, y]) => { const m = [0, 0, 0]; m[a] = at + s * .02; m[u] = mix(b.lo[u], b.hi[u], (i + x) / nu); m[v] = mix(b.lo[v], b.hi[v], (j + y) / nv); return solid(m); })) continue; const A = first + j * (nu + 1) + i, B = A + 1, D = A + nu + 1, E = D + 1; if (flip) out.index.push(A, D, B, B, D, E); else out.index.push(A, B, D, B, E, D); } } }
  void all; return old(bend(out.done(), dent(C)), 'card', 2);
}
const crateOf = near => { const r = near('reyki'); return { lo: r.lo, hi: r.hi }; };
// Рваная дыра. Края от левого края ящика, как в stol.js: снизу уже, сверху шире
const HOLE = { low: [1.4, 4.45], high: [1.2, 4.65], y: [.2, 1.6, 3.8] };
function torn(C, add) {
  const x0 = C.lo[0], z = C.lo[2], P = [], D = dent(C), put = (a, b, n) => { for (let i = 0; i < n; i++) P.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); }, { low: l, high: h, y } = HOLE; put([x0 + l[0], y[0]], [x0 + l[0], y[1]], 30); put([x0 + h[0], y[1]], [x0 + h[0], y[2]], 46); put([x0 + h[0], y[2]], [x0 + h[1], y[2]], 70); put([x0 + h[1], y[2]], [x0 + h[1], y[1]], 46); put([x0 + l[1], y[1]], [x0 + l[1], y[0]], 32); const cx = x0 + 2.92, cy = 1.9, n = P.length - 1;
  for (const s of [-1, 1]) { const out = pack(), id = out.kind('card'), tint = col(RAW), zz = s < 0 ? z : z + .3; // s: снаружи и внутри
    P.forEach(([x, yy], i) => { const side = x < cx - 1.2 ? -1 : x > cx + 1.2 ? 1 : 0, up = yy > 3.7 ? 1 : 0, dx = up ? 0 : side, dy = up, j = hash(i, 3 + s) , soft = (q, k) => { const a = Math.floor(i / k), t = i / k - a; return mix(hash(a, q), hash(a + 1, q), t * t * (3 - 2 * t)); }, lump = max(0, .5 + .5 * sin(i * .081 + s * 2) + .35 * sin(i * .21 + s)), peel = .03 + .36 * lump * lump + .16 * soft(4 + s, 5) + .03 * j, tooth = (.02 + .20 * soft(9 + s, 9) + .09 * soft(12 + s, 3) + .02 * j) * (yy < .4 ? .3 : 1), curl = .03 + .12 * soft(15 + s, 7);
      for (const [k, off, dark] of [[peel, .006, .92], [peel * .5, .012, 1], [0, .022, 1.02], [-tooth, .022 + curl, 1.08]]) { const c = tint.clone().multiplyScalar(dark * (.93 + .1 * j)); out.add([x + dx * k, max(.21, yy + dy * k), zz + s * off], [0, 0, s], [x + k, yy], FAR, [1, 0, 0, s], id, 0, c); } });
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const A = i * 4 + k, B = A + 1, E = A + 4, F = E + 1; if (s < 0) out.index.push(A, B, E, B, F, E); else out.index.push(A, E, B, B, E, F); } const g = old(bend(out.done(), D), 'card', 3); add(g, inside(g)); }
  // Оторванный кусок стенки отогнут наружу и висит у края дыры
  { const X = x0 + 4.72, tall = [.55, 3.45], g = sheet([0, 0, 0], [-1, 0, 0], [0, 1, 0], 1, 1, null, 'card', KRAFT, { nx: 9, ny: 14 }), rag = v => 1.25 + .28 * sin(v * 7 + 1) + .16 * sin(v * 17) + .12 * sin(v * 31), f = b => q => { const u = .5 - q[0], v = q[1] + .5, r = u * rag(v), a = .42 + .30 * r; return [X + r * cos(a) * .96, mix(tall[0], tall[1], v) + .12 * sin(u * 5 + v * 4) * u, z - .02 - r * sin(a) - (b ? .10 : 0)]; };
    const front = g.clone(), back = inside(g), F = f(0), B = f(1); front.setAttribute('color', g.attributes.color.clone()); const c = col(RAW); for (let i = 0; i < c.length; i++); bend(back, (x, y) => F([x, y])); bend(front, (x, y) => B([x, y])); const n = front.attributes.normal; if (n.getZ(70) > 0) { flipAll(front); flipAll(back); } add(old(front, 'card', 6), old(back, 'card', 4));
    const e = pack(), id = e.kind('flute'), t = col('#cfa871'); const E = []; for (let i = 0; i <= 14; i++) E.push([-.5, i / 14 - .5]); E.forEach(([x, y], i) => { for (const Q of [F, B]) e.add(Q([x, y]), [1, 0, 0], [i * .7, Q === F ? 0 : 3.4], FAR, [0, 1, 0, 1], id, 0, t); }); for (let i = 0; i < 14; i++) { const a = i * 2; e.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const s = old(smooth(e.done()), 'card', 5); add(s, inside(s)); }
}
const flipAll = g => { const n = g.attributes.normal, I = g.index.array; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; };
export const KARTON = {
  reyki: ({ list, all, add, film, ink, near }) => {
    const C = { lo: all.lo, hi: all.hi }, D = dent(C), [x0, , z0] = C.lo, [x1, , z1] = C.hi, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, O = .016; add(board(list, [], C)); torn(C, add);
    const stamp = (c, r, w, name, [pw, ph]) => film(old(bend(sheet(c, r, [0, 1, 0], w, w * ph / pw, ink(name), 'card', '#ffffff', { nx: 20, ny: 8 }), D), 'card', 0)), big = [1000, 380], small = [330, 150];
    stamp([cx - .3, 3.35, z1 + O], [1, 0, 0], 9.6, 'karton-pechat', big); stamp([x0 + 8.6, 2.2, z0 - O], [-1, 0, 0], 5.9, 'karton-pechat', big); stamp([x1 + O, 2.35, cz + .2], [0, 0, -1], 8.2, 'karton-pechat', big); stamp([x0 - O, 2.35, cz - .2], [0, 0, 1], 8.2, 'karton-pechat', big);
    stamp([x1 + O, 5.45, z0 + 1.6], [0, 0, -1], 1.9, 'karton-znaki', small); stamp([x0 + 8.7, 5.3, z0 - O], [-1, 0, 0], 2.0, 'karton-znaki', small);
    // Скотч: по шву крышки между окнами и вниз по бокам, ещё кусок на углу
    const tape = (c, r, up, w, h, s, nx = 4, ny = 10) => add(old(bend(bend(sheet(c, r, up, w, h, null, 'plastic', '#b58a4e', { nx, ny, seed: s }), (x, y, z) => { const v = [x, y, z], k = up[1] ? (c[1] + h / 2 - y) / h : 0; if (k > .93) v[1] += .07 * hash(round((x + z) * 6), s); return v; }), D), 'plastic', s)), Y = 6.5 + O;
    tape([(x0 + x1) / 2, Y, cz], [0, 0, 1], [1, 0, 0], .56, 12.02, 3, 4, 30); tape([x1 + O + .004, 5.6, cz], [0, 0, -1], [0, 1, 0], .56, 1.82, 5); tape([x0 - O - .004, 5.5, cz], [0, 0, 1], [0, 1, 0], .56, 2.0, 7); tape([x1 - .42, 1.5, z1 + O + .004], [1, 0, 0], [0, 1, 0], .86, 1.5, 2); tape([x1 + O + .004, 1.5, z1 - .42], [0, 0, -1], [0, 1, 0], .86, 1.5, 4);
  },
  kryshka: ({ list, add, near }) => add(board(list, [], crateOf(near))),
};

/* ---------- слабые крышки ---------- */
const WIDE = 4.54, DEEP = 3.14, NU = 10, NV = 14, THICK = .095;
// Разрез k от угла к середине: q от 0 до 1. Углы по кругу, поэтому створка k лежит между разрезами k и k+1
const MIDDLE = [[.16, -.08], [-.20, .06]], SPOT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function cut(n, k, q) { const [a, b] = SPOT[k], X = a * WIDE / 2, Z = b * DEEP / 2, [mx, mz] = MIDDLE[n], dx = mx - X, dz = mz - Z, l = hypot(dx, dz), s = n * 5 + k * 2.3, o = sin(q * PI) * (.10 * sin(q * 5 + s) + .045 * sin(q * 17 + s * 2) + .022 * sin(q * 43 + s)); return [X + dx * q - dz / l * o, Z + dz * q + dx / l * o]; }
const slit = (n, k, q) => .012 + .055 * step(.10, .2, q) * step(.62 + .1 * sin(n + k), .42, q) * (k % 2 ? 1 : .55) + .045 * step(.72, .95, q); // где уже прорезано насквозь
const HANG = [[1.38, 1.12, 1.50, 1.22], [1.20, 1.46, 1.10, 1.42]], CURL = [[.28, -.12, .34, .10], [-.10, .30, .16, .36]], LIFT = [[.085, -.05, .03, -.07], [-.06, .09, -.04, .05]], US = [0, .035, .12, .24, .38, .5, .62, .76, .88, .965, 1];
export function makeKarton({ root, level, place, solid, ink, moving }) {
  const lids = moving.filter(([t]) => t.part === 'kryshka').map(([t, node], n) => lid(t, node, n % 2)); if (!lids.length) return null;
  function lid(t, node, n) {
    const out = pack(), card = out.kind('card'), flute = out.kind('flute'), uv = [], q = ink(`karton-krest-${n}`), tint = col(KRAFT), under = col('#b88a55'), rim = col('#cfa468'), V = [], flaps = [];
    // Створка: петля на краю окна, dir куда от неё к середине. Точка: s от петли, t вдоль неё
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4, dir = [[0, 1], [-1, 0], [0, -1], [1, 0]][k], home = k % 2 ? WIDE / 2 : DEEP / 2, along = k % 2 ? [0, 1] : [1, 0], F = { k, dir, along, home, long: home, th: 0, w: 0, wait: 0, from: V.length, X: new Float32Array(33), Y: new Float32Array(33), A: new Float32Array(33) }, G = [];
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const f = j / NV, a = cut(n, k, f), b = cut(n, m, f), L = hypot(b[0] - a[0], b[1] - a[1]) || 1, ga = min(slit(n, k, f) * .7, L / 2), gb = min(slit(n, m, f) * .7, L / 2), u = US[i], x = mix(a[0] + (b[0] - a[0]) / L * ga, b[0] - (b[0] - a[0]) / L * gb, u), z = mix(a[1] + (b[1] - a[1]) / L * ga, b[1] - (b[1] - a[1]) / L * gb, u); G.push([max(0, home + x * dir[0] + z * dir[1]), x * along[0] + z * along[1], x, z]); }
      F.long = max(...G.map(g => g[0])); const W = NU + 1, put = (g, side, e, c, id, place, tan) => { V.push({ F, s: g[0], t: g[1], side, e }); out.add([g[2], 0, g[3]], [0, 1, 0], place, FAR, tan, id, 0, c); uv.push(...side > 0 && !e && id === card ? [mix(q[0], q[2], g[2] / WIDE + .5), mix(q[3], q[1], g[3] / DEEP + .5)] : [0, 0]); };
      for (const side of [1, -1]) { const first = out.size; G.forEach((g, o) => { const i = o % W, r = step(.13, .0, min(US[i], 1 - US[i])); put(g, side, null, side > 0 ? tint : under, card, [g[2] + n * 7, g[3]], [1, 0, 0, side]); V.at(-1).raw = r; }); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const A = first + j * W + i, B = A + 1, D = A + W, E = D + 1, p = G[j * W + i], r = G[j * W + i + 1], d = G[(j + 1) * W + i], up = (r[2] - p[2]) * (d[3] - p[3]) - (r[3] - p[3]) * (d[2] - p[2]) < 0; if (up === side > 0) out.index.push(A, B, D, B, E, D); else out.index.push(A, D, B, B, D, E); } }
      for (const i of [0, NU]) { const first = out.size; let way = 0; for (let j = 0; j <= NV; j++) { const g = G[j * W + i], a = G[max(0, j - 1) * W + i], b = G[min(NV, j + 1) * W + i], ds = b[0] - a[0], dt = b[1] - a[1], l = hypot(ds, dt) || 1, mid2 = G[j * W + 5], e = [-dt / l, ds / l]; if (e[0] * (mid2[0] - g[0]) + e[1] * (mid2[1] - g[1]) > 0) { e[0] *= -1; e[1] *= -1; } if (j) way += hypot(g[0] - a[0], g[1] - a[1]) * (j < NV ? .5 : 1); for (const side of [1, -1]) put(g, side, e, rim, flute, [way * 9, side > 0 ? 3.4 : 0], [b[2] - a[2], 0, b[3] - a[3], 1].map((v, o) => o < 3 ? v / l : v)); } for (let j = 0; j < NV; j++) { const a = first + j * 2; out.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      flaps.push(F);
    }
    // Клочки: вылетают из середины, падают на дно и лежат
    const bits = Array.from({ length: 11 }, (_, i) => { const b = { at: out.size, r: .07 + .12 * hash(i, n + 1), f: hash(i, 4) * 6, p: [0, 0, 0], v: [0, 0, 0], a: 0, w: 0, still: true }; for (let j = 0; j < 10; j++) { V.push(null); out.add([0, 0, 0], [0, j < 5 ? 1 : -1, 0], [j * .1 + i, i * .3], FAR, [1, 0, 0, 1], card, 0, i % 3 ? col(RAW) : tint); uv.push(0, 0); } for (const [o, s] of [[0, 0], [5, 1]]) for (let j = 1; j < 4; j++) { const A = b.at + o; if (s) out.index.push(A, A + j + 1, A + j); else out.index.push(A, A + j, A + j + 1); } return b; });
    let g = out.done(); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g = old(join([g]), 'card', 1 + n * 3); const m = new T.Mesh(g, solid); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.boundingSphere = new T.Sphere(new T.Vector3(0, -1.5, 0), 6.5); m.position.set(t.home.x, t.home.y, -t.home.z); m.quaternion.set(-t.rest.x, -t.rest.y, t.rest.z, t.rest.w); root.add(m); node.visible = false;
    const color = g.attributes.color, clean = color.array.slice(), raw = col('#e6cfa6').toArray(), L = { t, n, m, g, V, flaps, bits, open: false, feet: new Map(), live: 1, inv: m.quaternion.clone().invert(), at: new T.Vector3(), floor: 0 };
    L.tear = on => { for (let i = 0; i < V.length; i++) { const k = on && V[i]?.raw ? V[i].raw * .8 : 0; for (let c = 0; c < 3; c++) color.array[i * 3 + c] = mix(clean[i * 3 + c], raw[c], k); } color.needsUpdate = true; }; shape(L, 0); return L;
  }
  // Где сейчас каждая точка. Створка гнётся у петли, дальше чуть заламывается; close: собирается обратно
  function shape(L, close) {
    const P = L.g.attributes.position, N = L.g.attributes.normal, { n, V } = L, dips = [...L.feet.values()], open = 1 - close;
    for (const F of L.flaps) { const th = F.th * open, curl = CURL[n][F.k] * step(0, 1.1, th), crease = .30 * step(.4, 1.2, th) * (F.k % 2 ? 1 : .4), M = 32; let X = 0, Y = 0; for (let i = 0; i <= M; i++) { const s = i / M, f = th * step(0, .13, s) + curl * s + crease * step(.52, .60, s) * (F.k % 2 ? 1 : -1); F.A[i] = f; F.X[i] = X; F.Y[i] = Y; X += cos(f) * F.long / M; Y -= sin(f) * F.long / M; } }
    for (let i = 0; i < V.length; i++) { const v = V[i]; if (!v) continue; const { F } = v, q = clamp(v.s / F.long) * 32, a = min(31, Math.floor(q)), k = q - a, s = mix(F.X[a], F.X[a + 1], k), f = mix(F.A[a], F.A[a + 1], k); let y = mix(F.Y[a], F.Y[a + 1], k); const c = cos(f), d = sin(f), off = v.side > 0 ? 0 : -THICK, shut = 1 - step(0, .5, F.th * open), tip = (v.s / F.long) ** 3;
      let x = F.dir[0] * (s - F.home + d * off) + F.along[0] * v.t, z = F.dir[1] * (s - F.home + d * off) + F.along[1] * v.t; y += c * off + .06 + LIFT[n][F.k] * tip * shut; let gx = 0, gz = 0; if (shut) for (const o of dips) { const ex = x - o.x, ez = z - o.z, w = o.k * exp(-(ex * ex + ez * ez) / .9) * step(0, .5, v.s) * shut; y -= w; gx += 2 * ex / .9 * w; gz += 2 * ez / .9 * w; }
      P.setXYZ(i, x, y, z); if (v.e) N.setXYZ(i, F.dir[0] * v.e[0] * c + F.along[0] * v.e[1], -d * v.e[0], F.dir[1] * v.e[0] * c + F.along[1] * v.e[1]); else { const l = v.side / hypot(1, gx, gz); N.setXYZ(i, (F.dir[0] * d - gx) * l, c * l, (F.dir[1] * d - gz) * l); } }
    for (const b of L.bits) for (let j = 0; j < 10; j++) { const e = j % 5, r = e ? b.r * (.85 + .35 * hash(e, b.at % 13)) * (L.open ? open : 0) : 0, a = b.f + e * 1.5, u = cos(a) * r, w = sin(a) * r, c = cos(b.a), d = sin(b.a); P.setXYZ(b.at + j, b.p[0] + u, b.p[1] + w * d + (j < 5 ? .006 : -.006), b.p[2] + w * c); N.setXYZ(b.at + j, 0, (j < 5 ? 1 : -1) * c, (j < 5 ? -1 : 1) * d); }
    P.needsUpdate = N.needsUpdate = true;
  }
  const local = (L, x, y, z) => L.at.set(x, y, z).sub(L.m.position).applyQuaternion(L.inv);
  function burst(L, hit) { L.open = true; L.tear(true); local(L, hit.at.x, hit.at.y, -hit.at.z); const hx = clamp(L.at.x, -WIDE / 2, WIDE / 2), hz = clamp(L.at.z, -DEEP / 2, DEEP / 2); for (const F of L.flaps) { const d = hypot(-F.dir[0] * F.home * .5 - hx, -F.dir[1] * F.home * .5 - hz); F.th = 0; F.w = 0; F.wait = d * .012; F.go = 30 - d * 3.5; }
    L.bits.forEach((b, i) => { const a = hash(i, 7) * 7, k = 1 + 2.5 * hash(i, 8); b.p = [hx + cos(a) * .3, .05, hz + sin(a) * .3]; b.v = [cos(a) * k, 2.5 + 4.5 * hash(i, 9), sin(a) * k]; b.a = a; b.w = (hash(i, 10) - .5) * 22; b.still = false; }); }
  function tick(here, people, dt) {
    if (here !== place || !dt) return; const h = min(dt, 1 / 20);
    for (const L of lids) { const b = L.t.broken; let live = false; if (b && !L.open) { burst(L, b); live = true; } if (!b && L.open) { L.open = false; L.tear(false); for (const F of L.flaps) F.th = F.w = 0; live = true; }
      for (const { hero: o } of people) { local(L, o.x, o.y, -o.z); const { x, y, z } = L.at, over = abs(x) < WIDE / 2 + .3 && abs(z) < DEEP / 2 + .3 && !o.dead; let f = L.feet.get(o);
        if (!L.open) { const on = over && o.ground && abs(y - .06) < .25; if (!f && on) L.feet.set(o, f = { x, z, k: 0, v: 1.1 }); if (f) { if (on) { f.x = x; f.z = z; } const n = 4; for (let i = 0; i < n; i++) { f.v += ((on ? .055 : 0) - f.k) * 420 * h / n - f.v * 20 * h / n; f.k = clamp(f.k + f.v * h / n, -.03, .12); } live = true; if (!on && abs(f.k) < .001 && abs(f.v) < .02) L.feet.delete(o); else if (on && abs(f.v) < .002 && hypot(f.x - (f.px ?? 9), f.z - (f.pz ?? 9)) < 1e-4) live = false; f.px = f.x; f.pz = f.z; } }
        else if (over && y > -2 && y < .1) for (const F of L.flaps) { const s = F.home + x * F.dir[0] + z * F.dir[1]; if (s < .9 && F.th > .5) F.w += (F.th > 1 ? 14 : 5) * h; } } // задел плечом
      if (L.open) { L.feet.clear(); const steps = max(1, ceil(h * 240)), e = h / steps; for (let i = 0; i < steps; i++) { for (const F of L.flaps) { if (F.wait > 0) { F.wait -= e; if (F.wait <= 0) F.w = F.go; continue; } const end = HANG[L.n][F.k]; F.w += ((end - F.th) * 95 - F.w * 6.5) * e; F.th += F.w * e; if (F.th > 1.66) { F.th = 1.66; F.w *= -.35; } }
          for (const q of L.bits) if (!q.still) { q.v[1] -= 26 * e; for (let c = 0; c < 3; c++) { q.v[c] *= 1 - 1.6 * e; q.p[c] += q.v[c] * e; } q.a += q.w * e; const low = -6.21 + q.r * .1; if (q.p[1] < low) { q.p[1] = low; if (q.v[1] < -2) { q.v[1] *= -.2; q.v[0] *= .5; q.v[2] *= .5; q.w *= .4; } else { q.still = true; q.a = (hash(q.at, 3) - .5) * .3; } } } }
        live ||= b.back > 0 || L.flaps.some(F => F.wait > 0 || abs(F.w) > .004 || abs(F.th - HANG[L.n][F.k]) > .002) || L.bits.some(q => !q.still); }
      if (live || L.live) { shape(L, b ? step(0, 1, b.back ?? 0) : 0); L.live = live ? 1 : 0; }
    }
  }
  (level.lively ??= []).push((here, people, balls, dt) => tick(here, people, dt)); let seen = 0; const wake = lids.map(L => L.m); wake[0].onBeforeRender = () => { if (++seen > 40) { for (const m of wake) m.frustumCulled = true; wake[0].onBeforeRender = () => {}; } };
  return { lids, tick, shape, burst };
}
