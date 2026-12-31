// План на салфетке: лежит на табуретке, куда спрыгивают со стола. Деды нарисовали его шариковой ручкой, пока ещё были большими. Кто не знает, куда идти, увидит: на пылесосе к ёлке, один на звезду, другой по ящикам шкафа на лыжи (ящики по очереди вытягивает зубом первый), чихнул, и оба летят на ручку двери.
// Салфетка только нарисована: столкновений у неё нет. Углы загнулись, от чиха и от удара рядом вздрагивают.
import * as T from './lib/three.js';
const { PI, cos, sin, abs, min, max, hypot, exp, sqrt } = Math, S = 1024, INK = '#2a4193';
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, jit = v => (rnd() - .5) * 2 * v;

/* ---------- ручка ---------- */
// Линия дрожит: рука после праздника. Точки соединяет плавно, под конец отрывается
function pen(c, pts, { w = 9, shake = 2.6, ink = INK, close = false, twice = false } = {}) {
  const P = close ? [...pts, pts[0]] : pts, go = off => { c.beginPath(); let last = null; for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], n = max(2, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 26)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, p = [a[0] + (b[0] - a[0]) * t + jit(shake) + off, a[1] + (b[1] - a[1]) * t + jit(shake) + off * .6]; if (!last) c.moveTo(...p); else c.quadraticCurveTo(last[0], last[1], (last[0] + p[0]) / 2, (last[1] + p[1]) / 2); last = p; } } c.lineTo(...last); c.stroke(); };
  c.strokeStyle = ink; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = .93; go(0); if (twice) { c.lineWidth = w * .7; c.globalAlpha = .7; go(3.4); } c.globalAlpha = 1;
}
const arc = (x, y, rx, ry = rx, a = 0, b = 2 * PI, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + cos(t) * rx, y + sin(t) * ry]; });
const arrow = (c, pts, w = 9, head = 26) => { pen(c, pts, { w }); const [a, b] = pts.slice(-2), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = s => [b[0] - u[0] * head + u[1] * head * .62 * s, b[1] - u[1] * head - u[0] * head * .62 * s]; pen(c, [f(1), b, f(-1)], { w, shake: 1.4 }); };
const dash = (c, pts, w = 8) => { for (let i = 0; i + 1 < pts.length; i += 2) pen(c, [pts[i], pts[i + 1]], { w, shake: 1.6 }); };
// Буквы палочками, ячейка 0..1 на 0..1.4
const ABC = { П: [[[0, 1.4], [0, 0], [.9, 0], [.9, 1.4]]], Л: [[[0, 1.4], [.45, 0], [.95, 1.4]]], А: [[[0, 1.4], [.48, 0], [1, 1.4]], [[.2, .92], [.82, .9]]], Н: [[[0, 0], [0, 1.4]], [[.85, 0], [.85, 1.4]], [[0, .72], [.85, .68]]], Ч: [[[0, 0], [.05, .6], [.8, .62]], [[.82, 0], [.8, 1.4]]], Х: [[[0, 0], [.9, 1.4]], [[.9, 0], [0, 1.4]]], И: [[[0, 0], [0, 1.4], [.85, 0], [.85, 1.4]]], '!': [[[.2, 0], [.16, .95]], [[.15, 1.3], [.17, 1.4]]], Д: [[[0, 1.65], [0, 1.25], [1.05, 1.25], [1.05, 1.65]], [[.15, 1.25], [.42, 0], [.86, 0], [.86, 1.25]]], О: [arc(.45, .7, .45, .7, -1.4, 5.1, 12)], Г: [[[0, 1.4], [0, 0], [.75, 0]]], 1: [[[.05, .35], [.4, 0], [.4, 1.4]]], 2: [[[.02, .35], [.2, .02], [.65, .05], [.7, .45], [0, 1.4], [.8, 1.36]]], 3: [[[.02, .1], [.6, 0], [.3, .6], [.72, .95], [.4, 1.42], [0, 1.25]]], '?': [[[.02, .35], [.2, .02], [.65, .05], [.7, .4], [.36, .72], [.36, 1]], [[.35, 1.3], [.37, 1.4]]] };
const word = (c, text, x, y, h, { w = 9, turn = 0, gap = 1.32, twice = false } = {}) => { const k = h / 1.4, [ca, sa] = [cos(turn), sin(turn)]; let at = 0; for (const ch of text) { const dy = jit(.05), g = 1 + jit(.05); for (const s of ABC[ch] ?? []) pen(c, s.map(([u, v]) => { const px = (at + u * g) * k, py = (v + dy) * k; return [x + px * ca - py * sa, y + px * sa + py * ca]; }), { w, shake: h * .018, twice }); at += ch === '!' ? .55 : gap; } };
// Дед: кружок, палка, руки и ноги. arms, legs: куда торчат. beard: у бородатого
function man(c, x, y, h, { arms = [[-.3, .5], [.3, .5]], legs = [[-.18, 1], [.18, 1]], beard = false, w = 7, lean = 0 } = {}) {
  const at = (u, v) => [x + (u + lean * (1 - v)) * h, y - h + v * h], r = h * .155; pen(c, arc(...at(0, .16), r, r, 0, 2 * PI, 12), { w, shake: 1.2 }); if (beard) { for (const d of [-.09, 0, .09]) pen(c, [at(d, .27), at(d * 1.5, .43)], { w: w * .8, shake: 1 }); } else pen(c, [at(-.1, .02), at(-.05, -.06), at(0, .01), at(.06, -.07), at(.1, .02)], { w: w * .7, shake: 1 });
  pen(c, [at(0, .32), at(0, .68)], { w, shake: 1.4 }); for (const [u, v] of arms) pen(c, [at(0, .42), at(u, v)], { w, shake: 1.2 }); for (const [u, v] of legs) pen(c, [at(0, .68), at(u, v)], { w, shake: 1.2 });
}
const puff = (c, x, y, r, a0, a1, n = 5, w = 7) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - 1), k = i % 2 ? .7 : 1; pen(c, [[x + cos(a) * r * .35, y + sin(a) * r * .35], [x + cos(a) * r * k, y + sin(a) * r * k]], { w, shake: 1.4 }); } };

export function drawPlan(c) {
  seed = 11; c.save();
  // Бумага: сложена вчетверо, по краю тиснение, посередине след от стопки и капли
  c.fillStyle = '#f3efe6'; c.fillRect(0, 0, S, S); for (const [x, y, w, h, a, b] of [[S / 2 - 26, 0, 26, S, 0, .07], [S / 2, 0, 20, S, .05, 0], [0, S / 2 - 24, S, 24, 0, .06], [0, S / 2, S, 18, .045, 0]]) { const g = w < h ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(92,78,60,${a})`); g.addColorStop(1, `rgba(92,78,60,${b})`); c.fillStyle = g; c.fillRect(x, y, w, h); }
  for (let i = 0; i < 44; i++) for (const q of [18, 38]) for (const [x, y] of [[(i + .5) * S / 44, q], [(i + .5) * S / 44, S - q], [q, (i + .5) * S / 44], [S - q, (i + .5) * S / 44]]) { c.fillStyle = 'rgba(120,104,84,.20)'; c.beginPath(); c.arc(x + 1.5, y + 1.5, 4.6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - .8, y - .8, 3.4, 0, 7); c.fill(); }
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(120,100,76,${rnd() * .05})`; c.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 14, 1 + rnd() * 2); }
  const ring = (x, y, r, ink, a) => { c.fillStyle = ink; for (let i = 0; i < 420; i++) { const t = i / 420 * 2 * PI, k = .5 + .5 * sin(t * 1.5 + 1) * sin(t * 2.5), q = 3 + 5 * k; c.globalAlpha = a * (.10 + .16 * k); c.beginPath(); c.arc(x + cos(t) * (r + sin(t * 3) * 1.5), y + sin(t) * (r + sin(t * 3) * 1.5), q, 0, 7); c.fill(); } c.globalAlpha = 1; }; ring(890, 806, 104, '#a8434a', .26); for (const [x, y, r] of [[828, 944, 13], [856, 972, 7], [952, 640, 9]]) { c.fillStyle = 'rgba(168,67,74,.24)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

  word(c, 'ПЛАН', 78, 72, 96, { w: 13, twice: true }); pen(c, [[62, 196], [170, 188], [300, 198], [436, 186]], { w: 9 }); pen(c, [[92, 214], [250, 208], [404, 210]], { w: 7 });
  // 1. Со стола на пылесос
  pen(c, arc(96, 292, 34, 34, 0, 2 * PI, 14), { w: 7 }); word(c, '1', 84, 270, 44, { w: 8 });
  pen(c, [[52, 372], [300, 364]], { w: 11, twice: true }); pen(c, [[84, 374], [82, 508]], { w: 9 }); pen(c, [[268, 370], [271, 420]], { w: 9 }); pen(c, [[176, 366], [174, 322], [186, 306], [186, 280], [204, 280], [204, 306], [216, 322], [216, 364]], { w: 7 }); // стол и бутылка
  arrow(c, [[238, 346], [292, 300], [338, 330], [352, 392]], 8, 24);
  pen(c, arc(338, 512, 112, 34, PI, 2 * PI, 14), { w: 10 }); pen(c, [[226, 512], [226, 540], [256, 558], [420, 558], [450, 540], [450, 512]], { w: 10 }); pen(c, [[228, 520], [448, 520]], { w: 7 }); for (const x of [310, 366]) pen(c, arc(x, 538, 7, 7, 0, 2 * PI, 8), { w: 6, shake: .8 }); // пылесос с глазами
  man(c, 306, 486, 86, { arms: [[-.34, .28], [.3, .3]], legs: [[-.2, 1], [.16, 1]] }); man(c, 374, 486, 86, { arms: [[-.2, .3], [.38, .22]], beard: true }); for (const [x, y, l] of [[204, 492, 60], [190, 520, 78], [206, 548, 54]]) pen(c, [[x, y], [x - l, y + 2]], { w: 7 });
  arrow(c, [[472, 530], [512, 525], [560, 528]], 9, 28);
  // 2. Ёлка, шкаф, лыжи
  pen(c, arc(600, 344, 34, 34, 0, 2 * PI, 14), { w: 7 }); word(c, '2', 587, 322, 42, { w: 8 });
  { const X = 40; pen(c, [[690, 300], [650, 372], [676, 370], [628, 446], [662, 443], [612, 528], [682, 522], [682, 562], [704, 562], [704, 522], [772, 526], [722, 442], [756, 445], [706, 370], [732, 371], [690, 300]].map(([x, y]) => [x + X, y]), { w: 10 }); pen(c, [[690, 262], [698, 282], [719, 284], [702, 296], [708, 316], [690, 305], [672, 316], [678, 296], [661, 284], [682, 282], [690, 262]].map(([x, y]) => [x + X, y]), { w: 7, shake: 1.4 }); // ёлка и звезда
    man(c, 690 + X, 262, 84, { arms: [[-.42, .3], [.3, .52]] }); dash(c, Array.from({ length: 10 }, (_, i) => [688 - i * 15, 204 - i * 3 + sin(i / 9 * PI) * 16]), 5); pen(c, arc(540, 178, 13, 13, 0, 2 * PI, 10), { w: 7, shake: 1 }); pen(c, [[486, 250], [488, 92], [580, 88], [582, 250], [486, 250]], { w: 7 }); pen(c, [[534, 90], [535, 160]], { w: 5 }); pen(c, [[488, 196], [526, 190]], { w: 5 }); } // седой на звезде, нитка зацепилась за петлю в окне
  // Шкаф: ящики в шахматку. Два нижних уже выехали, седой достал зубом до кольца третьего, бородатый взлетает к нему чихом себе под ноги
  { pen(c, [[838, 704], [838, 338], [1000, 334], [1000, 702]], { w: 10 }); const box = (x, y, out) => { if (out) { pen(c, [[x - 12, y + 12], [x + 56, y + 10], [x + 56, y + 50], [x - 12, y + 52]], { w: 9, close: true }); for (const [a, b] of [[0, 0], [1, 0], [1, 1]]) pen(c, [[x - 12 + a * 68, y + 12 + b * 39], [x + 2 + a * 66, y + b * 39 + 1]], { w: 6, shake: 1 }); pen(c, [[x + 3, y], [x + 68, y - 1]], { w: 6, shake: 1.2 }); } else pen(c, [[x, y], [x + 64, y - 1], [x + 64, y + 42], [x, y + 43]], { w: 7, close: true }); pen(c, arc(x + (out ? 22 : 32), y + (out ? 31 : 21), 7, 7, 0, 2 * PI, 9), { w: 5, shake: .8 }); };
    box(856, 648, 1); box(928, 584, 1); box(852, 474, 0); box(924, 372, 0); for (const a of [-1.1, -.35, .4]) pen(c, [[884 + cos(a) * 15, 495 + sin(a) * 15], [884 + cos(a) * 26, 495 + sin(a) * 26]], { w: 5, shake: .8 }); // кольцо третьего блестит
    pen(c, [[808, 634], [842, 572], [879, 501]], { w: 6, shake: 1.2 }); man(c, 803, 704, 88, { arms: [[.24, .34], [.3, .5]], legs: [[-.2, 1], [.16, .98]], lean: -.14 }); // нитка изо рта, сам отклонился назад и тянет
    man(c, 956, 552, 88, { arms: [[-.32, .14], [.3, .16]], legs: [[-.16, .92], [.16, .92]], beard: true }); puff(c, 956, 546, 34, PI * .14, PI * .86, 5, 6); arrow(c, [[928, 470], [908, 444], [888, 442], [880, 462]], 6, 13); }
  pen(c, [[780, 326], [904, 322]], { w: 9, twice: true }); man(c, 852, 318, 86, { beard: true, arms: [[-.3, .34], [.26, .6]], lean: -.12 }); puff(c, 812, 250, 54, PI * .82, PI * 1.16, 5); word(c, 'АПЧХИ!', 786, 128, 44, { w: 8, turn: .05, gap: 1.2 }); // бородатый на лыже чихает в седого
  // 3. Оба летят на ручку, дверь открылась, а за ней то, за чем шли
  dash(c, Array.from({ length: 20 }, (_, i) => { const t = i / 19; return [690 - 52 * t - sin(t * PI) * 70, 336 + 372 * t]; }), 8); pen(c, [[668, 678], [634, 716], [616, 670]], { w: 8 });
  pen(c, arc(360, 650, 34, 34, 0, 2 * PI, 14), { w: 7 }); word(c, '3', 348, 628, 42, { w: 8 });
  pen(c, [[420, 988], [418, 634], [592, 622]], { w: 10 }); pen(c, [[592, 988], [592, 622], [770, 590], [774, 1004]], { w: 11, twice: true }); pen(c, [[606, 826], [704, 818], [706, 842], [608, 850]], { w: 9, close: true }); // проём, дверь, ручка
  man(c, 632, 818, 84, { arms: [[-.3, .16], [.3, .16]] }); man(c, 682, 814, 84, { arms: [[-.26, .2], [.34, .12]], beard: true });
  pen(c, [[466, 978], [464, 870], [484, 842], [484, 790], [518, 790], [518, 842], [540, 870], [538, 978]], { w: 10, close: true }); pen(c, [[468, 900], [536, 898]], { w: 6 }); pen(c, [[468, 944], [536, 942]], { w: 6 }); puff(c, 501, 768, 58, PI * 1.08, PI * 1.92, 5, 8); for (const [x, s] of [[452, -1], [552, 1]]) for (const [y, d] of [[842, -8], [890, 0]]) pen(c, [[x, y], [x + s * 16, y + d]], { w: 6, shake: 1 });
  word(c, 'ДОГОН', 92, 908, 62, { w: 10, twice: true, gap: 1.24 }); arrow(c, [[356, 948], [400, 962], [446, 944]], 8, 24);
  // Пешком по полу: зачёркнуто
  man(c, 118, 822, 84, { arms: [[-.32, .24], [.32, .2]], legs: [[-.3, .96], [.26, .92]] }); pen(c, arc(248, 806, 60, 20, PI, 2 * PI, 10), { w: 8 }); pen(c, [[188, 806], [190, 828], [306, 828], [308, 806]], { w: 8 }); for (const x of [232, 262]) pen(c, arc(x, 817, 4, 4, 0, 2 * PI, 6), { w: 5, shake: .6 }); pen(c, [[66, 716], [318, 856]], { w: 12, twice: true }); pen(c, [[314, 716], [70, 858]], { w: 12, twice: true });
  c.restore();
}

/* ---------- сама салфетка ---------- */
// m.at: середина в мире, m.size: сторона, m.turn: на сколько повёрнута. Сетка 14 на 14: загнутым углам хватает
export function makeView(group, m, { level }) {
  const el = document.createElement('canvas'); el.width = el.height = S; drawPlan(el.getContext('2d')); const map = new T.CanvasTexture(el); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const N = 14, n = N + 1, half = m.size / 2, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; uv.set([i / N, j / N], o * 2); pos.set([(i / N - .5) * m.size, 0, -(j / N - .5) * m.size], o * 3); if (i < N && j < N) idx.push(o, o + 1, o + n + 1, o, o + n + 1, o + n); }
  const geo = new T.BufferGeometry(), P = new T.BufferAttribute(pos, 3), Q = new T.BufferAttribute(nor, 3); P.setUsage(T.DynamicDrawUsage); Q.setUsage(T.DynamicDrawUsage); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const paper = new T.Mesh(geo, new T.MeshLambertMaterial({ map, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); paper.receiveShadow = true; paper.castShadow = false; paper.position.set(m.at[0], m.at[1], -m.at[2]); paper.rotation.y = -m.turn; paper.frustumCulled = false; group.add(paper);
  // Углы: ближний левый, ближний правый, дальний левый, дальний правый. up: насколько загнут, когда лежит спокойно
  const [ct, st] = [cos(m.turn), sin(m.turn)], corners = [[-1, -1, .16], [1, -1, .62], [-1, 1, .74], [1, 1, .10]].map(([a, b, up]) => ({ a, b, up, y: up, v: 0, x: m.at[0] + (a * ct + b * st) * half * .8, z: m.at[2] + (-a * st + b * ct) * half * .8 })), CURL = m.size * .30, known = new WeakSet();
  function shape() { // высота в точке: каждый угол поднимает свой треугольник, по складкам бумага чуть горбится
    const h = (u, v) => { let y = .035; for (const c of corners) { const d = (half - u * c.a + half - v * c.b) / CURL; if (d < 1) y += c.y * (1 - d) ** 2; } const f = min(abs(u), abs(v)); return y + .05 * exp(-f * f * 5); }, e = m.size / N * .5;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3, u = (i / N - .5) * m.size, v = (j / N - .5) * m.size, y = h(u, v), dx = (h(u + e, v) - h(u - e, v)) / (2 * e), dz = (h(u, v + e) - h(u, v - e)) / (2 * e), l = hypot(dx, 1, dz); pos[o + 1] = y; nor[o] = -dx / l; nor[o + 1] = 1 / l; nor[o + 2] = dz / l; } P.needsUpdate = Q.needsUpdate = true;
  }
  shape(); let awake = false; const kick = (x, z, far, power) => { for (const c of corners) { const k = 1 - hypot(c.x - x, c.z - z) / far; if (k > 0) { c.v += power * k * (.7 + .6 * rnd()); awake = true; } } };
  return function draw(dt) {
    if (!dt) return; for (const g of level.chih?.gusts ?? []) if (!known.has(g)) { known.add(g); if (abs(g.y - m.at[1]) < 5) kick(g.x + g.dx * 2.5, g.z + g.dz * 2.5, 9, 9 * (.4 + g.power)); } for (const q of level.air?.quakes ?? []) if (!known.has(q)) { known.add(q); if (hypot(q.x - m.at[0], q.z - m.at[2]) < 12) kick(q.x, q.z, 10, 5); }
    if (!awake) return; let live = 0; const h = min(dt, .03); for (const c of corners) { c.v += ((c.up - c.y) * 70 - c.v * 5) * h; c.y += c.v * h; if (c.y < .02) { c.y = .02; c.v = abs(c.v) * .3; } if (c.y > 2.6) { c.y = 2.6; c.v *= -.2; } live = max(live, abs(c.v) + abs(c.y - c.up)); } shape(); if (live < .01) awake = false;
  };
}
