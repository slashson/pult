// «Орбита»: дорога из светящихся сот висит в космосе и петляет вокруг станции. Земли нет: внизу звёзды и планеты.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, ball, cyl, cube, slab, block, ring, lathe, pipe, cut } from './world-kit.js';
import { overCut, chevrons } from './world-roofs.js';
import { NOISE } from './light.js';

const X0 = -130, X1 = 440, Z0 = -330, Z1 = 312, EDGE = 14, TEAL = '#38e8dc', DEEP = '#15285f', HOT = '#ff8a3c', STEEL = ['#8f9cc8', '#f4f7ff'];
const hull = (x, y, z, t) => blend('#a9b6dc', '#ffffff', t);

/* ---------- камни ---------- */
function rock(r, seed, flat = false, far = false) { // flat: сверху площадка на нуле, на ней что-то стоит. far: проще, для дальних
  const g = flat ? ball(1, 13, 9) : new T.IcosahedronGeometry(1, far ? 1 : 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .74 + .5 * noise(x * 1.7 + seed * 7 + 20, z * 1.7 + y * 2.3 + 30); if (flat) p.setXYZ(i, x * (y > 0 ? 1 : .8 + k * .25), y > .3 ? -.02 : y > -.1 ? -.1 : y * k * 1.25, z * (y > 0 ? 1 : .8 + k * .25)); else p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); const o = new Shape().add(g, (x, y) => flat ? blend('#4a3a86', '#b9a4ec', smooth(y, -1, 0)) : blend('#54449a', '#c3b0f2', smooth(y, -.8, .8)), { size: r });
  for (let i = 0; i < (flat ? 4 : far ? 0 : 7); i++) { const a = i * 2.4 + seed, y = flat ? -.45 : -.6 + i * .2, q = Math.sqrt(1 - y * y), k = flat ? .93 : .74 + .5 * noise(Math.sin(a) * q * 1.7 + seed * 7 + 20, Math.cos(a) * q * 1.7 + y * 2.3 + 30); o.add(ball(1, 9, 5), ['#43347c', '#7a66bd'], { at: [Math.sin(a) * q * r * k * .97, y * r * k * .97, Math.cos(a) * q * r * k * .97], turn: [Math.acos(clamp(y, -1, 1)), a, 0], size: [r * (.16 + i % 3 * .05), r * .05, r * (.16 + i % 3 * .05)] }); } return o;
}
const isle = (o, r, seed = 1) => new Shape().shape(rock(r + .8, seed, true)).shape(o, { at: [0, -.05, 0] });

/* ---------- жители и техника ---------- */
const eye = (o, x, y, z, r, turn = 0) => o.add(ball(r, 12, 8), ['#dfe8ff', '#ffffff'], { at: [x, y, z] }).add(ball(r * .56, 10, 7), '#231a45', { at: [x + Math.sin(turn) * r * .62, y, z + Math.cos(turn) * r * .62] }).add(ball(r * .18, 6, 5), '#ffffff', { at: [x - r * .16, y + r * .24, z + r * 1.08] });
function cyclops(a = '#3fbf6a', b = '#a6f08a') { // одноглазый, машет
  const o = new Shape(), c = [a, b]; o.add(lathe([[0, 0], [2.5, .1], [3.3, 1.6], [3.5, 4], [2.9, 6.6], [1.8, 8.2], [0, 8.8]], 18), c); eye(o, 0, 5.6, 2.3, 1.5); o.add(ring(1.2, .2, 5, 12, PI), '#1d5a4a', { at: [0, 3.2, 3.32], turn: [.1, 0, PI] }).add(cube(.5, .5, .25), '#ffffff', { at: [.35, 2.5, 3.5] });
  for (const k of [-1, 1]) o.add(pipe([[k * .7, 8.2, 0], [k * 1.3, 9.8, 0], [k * 2, 10.8, .2]], .22, 6, 6), a).add(ball(.6, 8, 6), ['#ff7a4a', '#ffd23f'], { at: [k * 2.1, 11.1, .2] }).add(ball(1.2, 8, 5), c, { at: [k * 1.6, .4, 1.4], size: [1, .5, 1.4] }).add(ball(.45, 7, 5), blend(a, '#1a3a5a', .2), { at: [k * 2.6, 2 + k, 2.1], size: [1, 1, .4] });
  o.add(pipe([[3, 4.4, 0], [4.8, 5.4, .5], [5.2, 7.8, .8]], .65, 8, 8), c).add(ball(1.05, 9, 7), c, { at: [5.2, 8.6, .8] }).add(pipe([[-3, 4.4, 0], [-4.6, 3.2, .6], [-4, 1.8, 1.4]], .65, 8, 8), c).add(ball(1, 9, 7), c, { at: [-3.9, 1.5, 1.6] }); return o.floor(1.4, .7);
}
function squid(a = '#e0457f', b = '#ffa3c4') { // трёхглазый на щупальцах
  const o = new Shape(), c = [a, b]; for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; o.add(pipe([[Math.sin(q) * 1.4, 3.4, Math.cos(q) * 1.4], [Math.sin(q) * 2.8, 2, Math.cos(q) * 2.8], [Math.sin(q) * 3.4, .5, Math.cos(q) * 3.4], [Math.sin(q) * 4.3, .9, Math.cos(q) * 4.3]], .6, 8, 7), c); }
  o.add(ball(3.3, 16, 11), c, { at: [0, 6, 0], size: [1, 1.12, 1] }); eye(o, -1.45, 6.6, 2.5, .85); eye(o, 1.45, 6.6, 2.5, .85); eye(o, 0, 8.2, 2.35, .8); o.add(ball(.9, 9, 6), '#7a1f4c', { at: [0, 4.9, 3.05], size: [1.1, .6, .4] }); for (let i = 0; i < 6; i++) o.add(ball(.5, 7, 5), '#ffd0e0', { at: [Math.sin(i * 1.1 + 1.6) * 3, 7 + i % 3 * .7, Math.cos(i * 1.1 + 1.6) * 3 - .4], size: [1, 1, .6] }); return o.floor(1.2, .7);
}
function saucer(a = '#5b7cf0', pilot = true) { // тарелка с пассажиром под колпаком
  const o = new Shape(); o.add(lathe([[0, 0], [2.4, 0], [5.6, 1.5], [6.8, 2.5], [5.4, 3.3], [3, 4], [0, 4]], 26), (x, y) => blend(blend(a, '#1a1450', .35), blend(a, '#ffffff', .35), y / 4)).add(ring(6.7, .35, 6, 26), '#ffffff', { at: [0, 2.5, 0], turn: [PI / 2, 0, 0] }); for (let i = 0; i < 10; i++) o.add(ball(.5, 7, 5), i % 2 ? '#ffd23f' : TEAL, { at: [Math.sin(i / 10 * TAU) * 5.6, 3.25, Math.cos(i / 10 * TAU) * 5.6] });
  o.add(ring(2.9, .3, 6, 20), HOT, { at: [0, 4, 0], turn: [PI / 2, 0, 0] }); if (pilot) { o.add(ball(1.9, 12, 9), ['#3fbf6a', '#a6f08a'], { at: [0, 5.4, 0], size: [1, 1.15, 1] }); eye(o, -.75, 6, 1.45, .55); eye(o, .75, 6, 1.45, .55); o.add(ring(.6, .13, 4, 8, PI), '#1d5a4a', { at: [0, 5, 1.82], turn: [0, 0, PI] }); for (const k of [-1, 1]) o.add(cyl(.1, .1, 1.5, 5), '#3fbf6a', { at: [k * .6, 7.2, 0], turn: [0, 0, -k * .3] }).add(ball(.32, 6, 5), HOT, { at: [k * 1.05, 8.8, 0] }); } return o;
}
function spaceman(trim = HOT) { // игрушечный космонавт
  const o = new Shape(), suit = ['#b7c4e8', '#ffffff']; o.add(block(4, 4.4, 3, .9), suit, { at: [0, 3, 0] }).add(ball(2.3, 16, 11), suit, { at: [0, 9.2, 0] }).add(ball(1.95, 14, 9), (x, y, z) => blend('#152a6a', '#6fd8ff', smooth(y + x * .4, -1, 1.6)), { at: [0, 9.2, .75], size: [.95, .8, .95] }).add(ring(1.7, .28, 6, 18), trim, { at: [0, 9.2, 1.75], size: [1, .86, 1] }).add(block(3, 3.6, 1.6, .4), [blend(trim, '#1a1450', .3), trim], { at: [0, 3.6, -2] });
  o.add(cube(1.8, 1.2, .3), '#38456f', { at: [0, 5.6, 1.5] }); for (const [x, c] of [[-.5, '#ff5a6a'], [0, '#ffd23f'], [.5, TEAL]]) o.add(ball(.2, 6, 4), c, { at: [x, 5.6, 1.7] }); for (const k of [-1, 1]) o.add(cyl(.95, .85, 3, 10), suit, { at: [k * 1, .5, 0] }).add(block(1.9, 1.1, 2.7, .4), trim, { at: [k * 1, 0, .3] });
  o.add(pipe([[1.9, 6.6, 0], [3.4, 7.4, .3], [3.9, 9.6, .5]], .75, 6, 8), suit).add(ball(.95, 9, 7), trim, { at: [3.9, 10.3, .5] }).add(pipe([[-1.9, 6.6, 0], [-3.1, 5.4, .3], [-3.1, 3.8, .8]], .75, 6, 8), suit).add(ball(.95, 9, 7), trim, { at: [-3.1, 3.3, .9] }); return o.floor(1.4, .7);
}
function rocket(a = '#ff5a5a', b = '#ffffff') {
  const o = new Shape(); o.add(lathe([[1.6, 1.4], [2.6, 3], [3.4, 7], [3.5, 11], [2.9, 15], [1.7, 18.4], [0, 20.6]], 18), (x, y) => y > 14.9 ? blend(blend(a, '#40104a', .15), a, (y - 14.9) / 5) : y < 3.2 ? C('#66739f') : blend('#c4cfee', b, y / 14)).add(cyl(2.1, 1.5, 1.8, 14, true), ['#38456f', '#8f9cc8']);
  for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + PI / 4; o.add(cut([[2.4, 7.4], [5.8, 3], [6, -.4], [4.6, 1.4], [2, 3]], .5, .1), [blend(a, '#40104a', .25), a], { turn: [0, q, 0] }); } for (const q of [0, PI / 2, PI, -PI / 2]) o.add(ring(1.15, .3, 6, 16), '#ffd23f', { at: [Math.sin(q) * 3.45, 10.4, Math.cos(q) * 3.45], turn: [0, q, 0] }).add(ball(1.05, 12, 6), ['#2a6fd8', '#a6ecff'], { at: [Math.sin(q) * 3.35, 10.4, Math.cos(q) * 3.35], turn: [0, q, 0], size: [1, 1, .3] });
  return o.add(ring(3.5, .22, 5, 20), a, { at: [0, 7.4, 0], turn: [PI / 2, 0, 0] }).add(ring(3.05, .22, 5, 20), a, { at: [0, 14.2, 0], turn: [PI / 2, 0, 0] });
}
function panel(w, h, sides = [-1, 1]) { // солнечная батарея в плоскости xy, центр в нуле
  const o = new Shape().add(cube(w, h, .3), ['#dfe7ff', '#ffffff']), n = Math.max(2, Math.round(w / 2.4)), m = Math.max(1, Math.round(h / 2.4)); for (const k of sides) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) o.add(new T.PlaneGeometry(w / n - .3, h / m - .3), (i + j) % 2 ? ['#1c3fae', '#3f7cf0'] : ['#2348c0', '#5b9cff'], { at: [(i + .5) / n * w - w / 2, (j + .5) / m * h - h / 2, k * .17], turn: [0, k > 0 ? 0 : PI, 0] }); return o;
}
function satellite() {
  const o = new Shape().add(block(4, 4.6, 4, .4), ['#d99a2e', '#ffd86a'], { at: [0, -2.3, 0] }).add(cyl(.3, .3, 22, 7).translate(0, -11, 0), STEEL, { turn: [0, 0, PI / 2] }); for (const k of [-1, 1]) o.shape(panel(8, 5), { at: [k * 7.6, 0, 0], turn: [-.35, 0, 0] });
  o.add(lathe([[0, 0], [1.4, .25], [2.7, 1.1], [3.2, 2], [3, 2], [1.3, .6], [0, .4]], 18), ['#ffffff', '#c4d0f2'], { at: [0, 2.2, .6], turn: [.5, 0, 0] }).add(cyl(.12, .12, 2.6, 5), '#66739f', { at: [0, 2.4, .7], turn: [.5, 0, 0] }).add(ball(.45, 7, 5), HOT, { at: [0, 4.8, 2] }); for (const [x, c] of [[-1, TEAL], [1, '#ff5a6a']]) o.add(ball(.55, 7, 5), c, { at: [x, -.6, 2.05] }); return o;
}
function dish() { // тарелка связи на ферме
  const o = new Shape().add(cyl(2.6, 1.4, 6, 8), STEEL).add(cyl(2.9, 2.9, .8, 14), HOT); const d = new Shape().add(lathe([[0, 0], [2.4, .4], [4.8, 1.7], [6.4, 3.8], [6.6, 4.4], [6.1, 4.1], [4.4, 2.1], [2.2, .9], [0, .6]], 22), (x, y, z) => Math.hypot(x, z) > 6.05 ? C(HOT) : blend('#b7c4e8', '#ffffff', y / 4)); for (let i = 0; i < 3; i++) { const q = i / 3 * TAU; d.add(pipe([[Math.sin(q) * 4.4, 2, Math.cos(q) * 4.4], [0, 6.6, 0]], .14, 2, 5), '#66739f'); } d.add(ball(.8, 9, 6), ['#ff5a6a', '#ffb0a0'], { at: [0, 6.7, 0] }); return o.shape(d, { at: [0, 6.6, 0], turn: [.85, 0, 0] }).floor(1.2, .75);
}
function flag(c) { const o = new Shape().add(cyl(.22, .18, 11, 6), STEEL), n = 6, g = new T.PlaneGeometry(6, 3.8, n, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 3) * 1.1) * .45); g.computeVertexNormals(); for (const k of [0, 1]) { const q = g.clone(); if (k) { const x = q.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; } o.add(q, (x) => Math.floor((x + 3) / 1.5) % 2 ? C('#ffffff') : C(c), { at: [3.1, 8.8, 0] }); } return o.add(ball(.45, 7, 5), '#ffd23f', { at: [0, 11.2, 0] }); }
function crystals(a = '#2fb8d8', b = '#c8fbff') { const o = new Shape(); for (const [x, z, r, h, q] of [[0, 0, 1.5, 9, 0], [1.9, .6, 1.1, 6, .3], [-1.7, .9, 1.2, 6.8, -.28], [.5, -1.8, 1, 5, .1], [-.6, 2, .9, 4, -.1]]) o.add(new T.CylinderGeometry(r * .8, r, h, 6).translate(0, h / 2, 0), [a, b], { at: [x, -.3, z], turn: [z * .14, x, -q] }).add(new T.ConeGeometry(r * .8, r * 1.8, 6).translate(0, h + r * .9, 0), [b, '#ffffff'], { at: [x, -.3, z], turn: [z * .14, x, -q] }); return o; }
function telescope() { // великан: труба на треноге, смотрит вверх и вперёд
  const o = new Shape(); for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + .5; o.add(pipe([[0, 11, 0], [Math.sin(q) * 6.5, 0, Math.cos(q) * 6.5]], .55, 3, 8), ['#c98a2e', '#ffd86a']).add(ball(1, 8, 5), HOT, { at: [Math.sin(q) * 6.5, .2, Math.cos(q) * 6.5], size: [1, .6, 1] }); }
  const t = new Shape().add(lathe([[0, -9], [1.5, -9], [1.5, -6], [2.2, -5.6], [2.2, 1], [3, 1.6], [3, 9.6], [3.9, 10], [3.9, 12.6], [3.5, 12.6], [3.3, 11.6], [0, 11.6]], 20), (x, y, z) => y > 11.5 && Math.hypot(x, z) < 3.4 ? C('#8fe8ff') : y > 9.9 ? C('#ffd23f') : y > 1.5 ? blend('#2a4fc0', '#6f9cff', (y - 1) / 9) : y > -5.7 ? blend('#c4cfee', '#ffffff', (y + 6) / 7) : C('#ffd23f')); return o.add(ball(1.9, 10, 7), ['#c98a2e', '#ffd86a'], { at: [0, 11.4, 0] }).shape(t, { at: [0, 14, 0], turn: [.95, 0, 0] });
}
// Модуль станции: бочка вдоль x, окна отдельно: они светятся
function pod(long, r, a = HOT) {
  const o = new Shape(), lit = new Shape(), side = { turn: [0, 0, -PI / 2] }; o.add(lathe([[0, -long / 2 - r * .5], [r * .5, -long / 2 - r * .5], [r, -long / 2], [r, long / 2], [r * .5, long / 2 + r * .5], [0, long / 2 + r * .5]], 18), (x, y, z) => blend('#a9b6dc', '#ffffff', clamp(.5 - x / r * .5)), side);
  for (const x of [-long / 2, 0, long / 2]) o.add(cyl(r * 1.05, r * 1.05, r * .22, 18).translate(0, -r * .11, 0), x ? a : '#66739f', { at: [x, 0, 0], turn: [0, 0, PI / 2] }); const n = Math.max(1, Math.round(long / 2 / (r * 1.1)));
  for (const h of [-1, 1]) for (let i = 0; i < n; i++) for (const k of [-1, 1]) { const x = h * (i + .5) / n * long / 2; o.add(ring(r * .34, r * .09, 5, 14), a, { at: [x, r * .22, k * r * .97], turn: [-k * .22, 0, 0] }); lit.add(new T.CircleGeometry(r * .32, 14), ['#ffb84a', '#fff3b8'], { at: [x, r * .22, k * r * 1.0], turn: [-k * .22, k > 0 ? 0 : PI, 0] }); } return [o, lit];
}

function whale() { // космический кит, носом к +z: туловище и хвост отдельно
  const o = new Shape(), t = new Shape(), back = '#3f5fd0', c = (x, y, z) => y < -.18 - z * .12 ? (Math.floor(x * 9 + 40) % 2 ? C('#eef2ff') : C('#c9d4f8')) : blend(back, '#9cc0ff', clamp(y + .2)); o.add(ball(1, 24, 16), c, { size: [7, 5.8, 14] });
  for (const k of [-1, 1]) { o.add(ball(1, 12, 7), [back, '#7fa4f4'], { at: [k * 8, -2.2, 2], size: [4.6, .6, 2], turn: [.1, k * .5, -k * .35] }).add(ball(1.05, 12, 9), '#ffffff', { at: [k * 5.4, .6, 8.2], size: [.6, 1, 1] }).add(ball(.62, 10, 7), '#231a45', { at: [k * 5.85, .6, 8.6], size: [.5, 1, 1] }).add(ball(.2, 6, 5), '#ffffff', { at: [k * 6.12, .95, 8.9] }).add(ball(.7, 8, 5), '#ff9ac0', { at: [k * 5.7, -1.1, 7.6], size: [.4, .6, 1] }); }
  for (let i = 0; i < 16; i++) { const a = -1.1 + (i * .618 % 1) * 2.2, z = -9 + i * 1.15, r = Math.sqrt(1 - (z / 14) ** 2); o.add(new T.OctahedronGeometry(.3 + i % 3 * .12), i % 2 ? '#8ffbf0' : '#fff0a8', { at: [Math.sin(a) * 7 * r, Math.cos(a) * 5.8 * r, z] }); }
  o.add(ring(1.3, .35, 6, 14), HOT, { at: [0, 5.6, 2], turn: [PI / 2, 0, 0] }); for (const [x, y, r] of [[0, 7.6, .7], [.9, 9.2, .5], [-.8, 10.2, .6], [.2, 11.6, .4]]) o.add(ball(r, 8, 6), ['#8ffbf0', '#ffffff'], { at: [x, y, 2] });
  t.add(new T.ConeGeometry(2.7, 9, 14).rotateX(-PI / 2), (x, y) => blend(back, '#7fa4f4', y * .2 + .5), { at: [0, 0, -3.2], size: [1, .8, 1] }); for (const k of [-1, 1]) t.add(ball(1, 12, 6), [back, '#9cc0ff'], { at: [k * 2.9, 0, -8], size: [3.7, .5, 1.7], turn: [0, k * .5, 0] }); return [o, t];
}

/* ---------- ворота ---------- */
function hexGate(R, a, b) { // шестигранное кольцо вокруг дороги, светлые жилы отдельно
  const o = new Shape(), lit = new Shape(), at = i => [Math.cos(i * PI / 3) * R, 2 + Math.sin(i * PI / 3) * R]; for (let i = 0; i < 6; i++) { const [x, y] = at(i), [u, v] = at(i + 1), q = Math.atan2(v - y, u - x), X = (x + u) / 2, Y = (y + v) / 2; o.add(cube(R - 1.6, 1.9, 2.6), [a, blend(a, '#ffffff', .45)], { at: [X, Y, 0], turn: [0, 0, q] }); for (const z of [-1.36, 1.36]) lit.add(cube(R - 3.4, .62, .12), b, { at: [X, Y, z], turn: [0, 0, q] }); lit.add(cube(R - 3.4, .12, 1.1), b, { at: [X - Math.sin(q) * .98, Y + Math.cos(q) * .98, 0], turn: [0, 0, q] });
    o.add(cyl(1.75, 1.75, 3.4, 6).translate(0, -1.7, 0), ['#ffffff', '#c4d0f2'], { at: [x, y, 0], turn: [PI / 2, 0, 0] }); for (const z of [-1.8, 1.8]) lit.add(cyl(.95, .95, .14, 6), b, { at: [x, y, z], turn: [PI / 2, 0, 0] }); } return [o, lit];
}
function sleeve(R, long) { // звено туннеля станции: рёбра, стены, окна в космос
  const o = new Shape(), lit = new Shape(), pt = (a, r) => [-Math.cos(a) * (r), 4 + Math.sin(a) * (r * .74)], inner = ['#5a6aa8', '#aebbe4'];
  const wall = (a0, a1, r, d, c, out) => { const n = Math.max(1, Math.round((a1 - a0) / .18)), g = new T.BufferGeometry(), p = [], idx = []; for (let i = 0; i <= n; i++) { const [x, y] = pt(mix(a0, a1, i / n), r); p.push(x, y, -d / 2, x, y, d / 2); if (i) { const b = i * 2; if (out) idx.push(b - 2, b - 1, b, b - 1, b + 1, b); else idx.push(b - 2, b, b - 1, b - 1, b, b + 1); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); o.add(g, c); };
  const both = (a0, a1) => { wall(a0, a1, R, long, inner, false); wall(a0, a1, R + .7, long, ['#a9b6dc', '#ffffff'], true); }; both(0, .3); both(.95, PI - .95); both(PI - .3, PI);
  for (const r of [R - .5, R + 1]) wall(0, PI, r, 1.3, ['#d9682a', '#ffa45a'], r > R); for (const z of [-.65, .65]) { const f = new Shape(); const n = 26; for (let i = 0; i < n; i++) { const a = i / n * PI, b = (i + 1) / n * PI, [x, y] = pt(a, R - .5), [u, v] = pt(b, R - .5), [X, Y] = pt(a, R + 1), [U, V] = pt(b, R + 1), base = f.p.length / 3; for (const [q, w] of [[x, y], [u, v], [X, Y], [U, V]]) { f.p.push(q, w, z); f.n.push(0, 0, Math.sign(z)); const c = C(HOT); f.c.push(c.r, c.g, c.b); } if (z > 0) f.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); else f.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 3); } o.shape(f); }
  for (const s of [-1, 1]) o.add(slab(1, 5, long), ['#38456f', '#5a6aa8'], { at: [s * (R + .3), -.6, 0] }); for (const a of [.62, PI - .62]) { const [x, y] = pt(a, R + .1), q = Math.atan2(Math.cos(a) * .74, Math.sin(a)); o.add(cube(R * .62, .6, .7), '#dfe7ff', { at: [x, y, .8 - long / 2], turn: [0, 0, q] }); }
  for (const a of [.34, .9, PI - .34, PI - .9, PI / 2]) { const [x, y] = pt(a, R - .25); lit.add(cube(.5, .5, long * .99), a === PI / 2 ? '#ffffff' : TEAL, { at: [x, y, 0] }); } return [o, lit];
}

const theme = {
  look: { shade: .34, rim: ['#8fe8ff', .5], haze: ['#c86ae8', .25], glow: { cut: .86, power: .48 }, grade: { sat: 1.12, tone: [1, 1, 1.02], deep: .22, edge: .26 } },
  sky: { top: '#0d0b38', mid: '#1c1a63', low: '#0f2f6e', sun: [-.62, .34, -.55], glow: '#fff0c8', space: true, mist: ['#2f7fd8', '#b83fc0'] },
  fog: ['#1c1f66', 260, 1150], light: { hemi: ['#d4e2ff', '#7a5cc8', 2.15], sun: ['#fff2dc', 1.9, [-.45, .75, .45]] }, shade: '#0d0b38', halo: .8, quiet: .3, ice: ['#58aee6', '#bfe6fb'], belt: ['#7d86d0', '#ffd08a'],
  under: [[-EDGE, -.02, '#2a4a9a'], [-EDGE - 3.1, -.03, '#2f58b0'], [-EDGE - 3.4, -.5, TEAL], [-EDGE - 2.6, -1.5, '#1b2c74'], [-6, -3.2, '#141f58'], [6, -3.2, '#141f58'], [EDGE + 2.6, -1.5, '#1b2c74'], [EDGE + 3.4, -.5, TEAL], [EDGE + 3.1, -.03, '#2f58b0'], [EDGE, -.02, '#2a4a9a']],
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 6, tile: 10, base: () => 6, paint: () => C('#2a4a9a') }, // только высоты: по ним стоит то, что рядом
  road: { ink: '#eafcff', dark: '#1a1450', rhythm: .7, soft: .45,
    // Дорога стеклянная: под ней туманность и звёзды в три слоя, вперёд уходят волны света, по кромке бегут огни
    skin: `vec3 D=-V;float dn=max(-D.y,.16),F=pow(1.-max(V.y,0.),3.),in_=smoothstep(-.4,.5,side);vec2 g=at.xz+D.xz/dn*16.;float a=n2(g*.032+vec2(time*.02,3.)),b=n2(g*.05+vec2(9.,-time*.025));
      vec3 deep=mix(vec3(.02,.03,.16),vec3(.05,.20,.52),smoothstep(.35,.8,a));deep=mix(deep,vec3(.36,.07,.42),smoothstep(.5,.85,b));
      for(int i=0;i<3;i++){float z=5.+float(i)*7.;vec2 q=(at.xz+D.xz/dn*z)*(.62-float(i)*.13),e=floor(q);float h=h2(e+float(i)*17.);deep+=vec3(.8,.95,1.)*step(.9,h)*smoothstep(.13,.02,length(fract(q)-.5-(vec2(h2(e+3.),h2(e+7.))-.5)*.6))*(.55+.45*sin(time*1.4+h*400.))*smoothstep(90.,30.,length(cameraPosition-at));}
      float cells=smoothstep(.36,.74,dot(c,vec3(.33)));c=mix(c,deep+c*.24,in_*(.84-.36*cells)*(1.-.5*F));
      float wave=fract(way.y/52.-time*.42);c+=vec3(.03,.20,.27)*smoothstep(.0,.55,wave)*smoothstep(1.,.93,wave)*in_*(.25+.9*cells);
      float run=fract(way.y/13.-time*1.2),ln=smoothstep(.55,.2,abs(side-.2));c+=vec3(.25,.95,.9)*ln*smoothstep(0.,.1,run)*smoothstep(.5,.12,run)*.8;`,
    draw(c, { edge, half, tile, rnd }) {
      c.fillStyle = '#4a5fae'; c.fillRect(-edge, 0, edge * 2, tile); for (const k of [-1, 1]) for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(120,190,255,.2)' : 'rgba(10,14,60,.22)'; const y = i / 16 * tile; c.fillRect(k > 0 ? half : -edge, y, edge - half, tile / 16); }
      const g = c.createLinearGradient(-half, 0, half, 0); for (const [t, v] of [[0, '#7fb6cc'], [.25, '#8aa4d6'], [.5, '#8f9fd8'], [.75, '#8aa4d6'], [1, '#7fb6cc']]) g.addColorStop(t, v); c.fillStyle = g; c.fillRect(-half, 0, half * 2, tile);
      // соты: ширина по дороге делится нацело, вдоль тоже, поэтому шва нет
      const cols = 9, w = half * 2 / cols, R = w / Math.sqrt(3), rows = Math.round(tile / (R * 1.5) / 2) * 2, dy = tile / rows; c.save(); c.beginPath(); c.rect(-half, 0, half * 2, tile); c.clip(); c.lineJoin = 'round';
      const tones = Array.from({ length: rows * (cols + 2) }, () => rnd()); for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) { const jj = (j + rows) % rows, x = -half + (i + (jj % 2 ? 1 : .5)) * w, y = (j + .5) * dy, t = tones[jj * (cols + 2) + i + 1], hex = k => { c.beginPath(); for (let q = 0; q < 6; q++) { const a = q * PI / 3 + PI / 6; c.lineTo(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k * dy / (R * 1.5)); } c.closePath(); };
        hex(.93); c.fillStyle = t > .86 ? 'rgba(190,255,248,.4)' : t > .6 ? 'rgba(180,215,255,.3)' : t > .3 ? 'rgba(90,110,190,.2)' : 'rgba(70,84,170,.24)'; c.fill(); c.strokeStyle = 'rgba(225,250,255,.5)'; c.lineWidth = .1; hex(.97); c.stroke(); } c.restore();
      for (const k of [-1, 1]) { c.fillStyle = TEAL; c.fillRect(k * (half - .2) - .32, 0, .64, tile); c.fillStyle = '#eaffff'; c.fillRect(k * (half - .2) - .12, 0, .24, tile); c.fillStyle = 'rgba(56,232,220,.28)'; c.fillRect(k * (half - .2) - .9, 0, 1.8, tile); c.fillStyle = HOT; for (let i = 0; i < 8; i++) { const y = (i + .2) / 8 * tile; c.beginPath(); c.moveTo(k * (half + 1.6), y); c.lineTo(k * (edge - .9), y + 1); c.lineTo(k * (edge - .9), y + 1.7); c.lineTo(k * (half + 1.6), y + .7); c.fill(); } }
      c.fillStyle = '#eafcff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-.2, (i + .25) * tile / 4, .4, tile / 8, .2); c.fill(); }
    } },
  // Срезка: хребет огромного спутника, под колёсами светлые солнечные ячейки
  cut: { edge: '#ffb84a', side: '#6a78c4', sign: { back: '#d9502a' },
    draw(c, { half, edge, tile, rnd }) { c.fillStyle = '#6270bc'; c.fillRect(-edge, 0, edge * 2, tile); const n = 4, m = 6, w = half * 2 / n, h = tile / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -half + i * w, y = j * h; c.fillStyle = ['#8e9fda', '#8596d2', '#98a8e0'][Math.floor(rnd() * 3)]; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,.35)'; for (let q = 1; q < 4; q++) c.fillRect(x, y + q * h / 4 - .02, w, .04); c.fillStyle = 'rgba(80,96,180,.5)'; c.fillRect(x - .06, y, .12, h); c.fillRect(x, y - .06, w, .12); }
      for (const k of [-1, 1]) { c.fillStyle = '#ff8a3c'; c.fillRect(k * (half - .25) - .25, 0, .5, tile); c.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) c.fillRect(k * (half - .25) - .25, i * tile / 8, .5, tile / 22); } chevrons(c, '#4a3fc0', .5); },
    curb: { step: 2.1, wide: .7, get pieces() { return [['#38b8c8', '#a8fff4'], ['#c4d0f2', '#ffffff']].map(p => new Shape().add(block(.72, 1.05, 2, .22), p)); } },
    get nose() { return new Shape().add(cyl(1.1, 1.15, 1.7, 14), (x, y, z) => Math.round(Math.atan2(x, z) / PI * 4 + 8) % 2 ? C('#ffffff') : C(HOT)).add(cyl(1.15, 1.15, .3, 14), '#66739f', { at: [0, 1.6, 0] }).add(ball(.85, 12, 8), [TEAL, '#eaffff'], { at: [0, 1.9, 0] }); },
    gate: p => { const o = new Shape().add(cube(p * 2, 3.3, .4), '#3a1450', { at: [0, 8.3, 0] }); for (const k of [-1, 1]) o.add(slab(1.1, 10.6, 1.1), ['#8f9cc8', '#ffffff'], { at: [k * (p + .1), -.4, 0] }).add(cube(1.3, .5, 1.3), HOT, { at: [k * (p + .1), 2, 0] }).add(cube(1.3, .5, 1.3), HOT, { at: [k * (p + .1), 5.6, 0] }).add(ball(.75, 10, 7), [TEAL, '#eaffff'], { at: [k * (p + .1), 10.6, 0] }); return o; } },
  // Труба: прыжок через гиперпространство, по стенам летят звёзды, под колёсами спокойно
  tube: { skin: `float up_=smoothstep(.1,.34,u);vec3 hue=mix(vec3(.10,.55,1.),vec3(.85,.16,.85),.5+.5*sin(p.y*.05+p.x*3.14-time_*.5));c=mix(c,hue*.34,up_*.75*(.55+.45*n2(vec2(p.x*7.,p.y*.05-time_*1.1))));
      for(int i=0;i<2;i++){float n=46.+float(i)*34.,co=floor(p.x*n),h=h2(vec2(co,float(i)*9.+2.)),r=fract(p.y/(34.+30.*h)-time_*(1.1+h)+h*7.),w_=abs(fract(p.x*n)-.5);c+=mix(vec3(.35,.85,1.),vec3(1.,.75,1.),h)*step(.6,h)*smoothstep(0.,.55,r)*smoothstep(1.,.94,r)*smoothstep(.34,.08,w_)*up_*(.3+.4*h);}`,
    low: '#4a55a8', high: '#5a48b8', ring: '#7ff4ee', line: '#8fa4f0', ink: '#ffffff', glass: '#a8dcff', out: ['#8f9cc8', '#f4f7ff'], rib: '#ffc09a' },
  gorge: { floor: null }, ring: { trail: '#ffe9a0' }, landing: { low: '#a3aee4', high: '#ffd86a' },
  curb: { step: 2.4, wide: 1, get pieces() { return [[HOT, '#ffc08a'], ['#dfe8ff', '#ffffff']].map(([a, b]) => new Shape().add(block(1, 1.15, 2.3, .3), (x, y, z, t) => blend(a, b, t))); } },
  spring: { base: '#e8327a', cap: '#38c8dc', ink: '#ffffff' },
  pad: { low: '#e8327a', high: '#fff3a0', rim: '#ffffff' }, ramp: { low: '#f08a52', high: '#ffd9ae' },
  sign: { post: '#8f9cc8', rim: '#ffffff', back: '#5a2fc0', ink: '#ffd23f', foot: new Shape().add(lathe([[0, -1.8], [1.1, -1.5], [2.5, -.7], [2.7, -.2], [0, .1]], 14), ['#5a6aa8', '#dfe7ff']) },
  arch: { back: '#5a2fc0', edge: '#1a1450', ink: '#ffffff', check: ['#ffffff', '#1a1450'],
    post: () => new Shape().shape(rocket(HOT), { size: [.5, .72, .5] }),
    beam: p => { const o = new Shape().add(cube(p * 1.72 + .5, 4, .5), '#2a1a66', { at: [0, 11.9, 0] }), n = 14, W = p * 1.8; for (const y of [9.8, 14]) o.add(cube(W, .55, .9), ['#a9b6dc', '#ffffff'], { at: [0, y, 0] }); for (let i = 0; i < n; i++) o.add(cube(W / n * 1.12, .28, .5), '#a9b6dc', { at: [(i + .5) / n * W - W / 2, 15.2, 0], turn: [0, 0, i % 2 ? .85 : -.85] }); return o.add(cube(W, .5, .7), ['#a9b6dc', '#ffffff'], { at: [0, 16.4, 0] }); } },
  mover: () => meteor(),
  build,
};
export default theme;

function meteor() { // раскалённый камень с мордочкой, хвост всегда позади
  const g = new T.Group(), body = rock(1.75, 3), tail = new Shape(), glow = [['#ff5a1f', 1.4, 3.8], ['#ff9a2e', 1.1, 3], ['#ffe07a', .8, 2.2]]; for (let i = 0; i < body.c.length; i += 3) { const hot = smooth(body.p[i], -1.2, 1.6), c = blend('#7a3b4a', '#ff9a4a', hot); body.c[i] = c.r; body.c[i + 1] = c.g; body.c[i + 2] = c.b; }
  glow.forEach(([c, r, l], i) => tail.add(new T.ConeGeometry(r, l, 12, 1, true).translate(0, l / 2, 0), [c, blend(c, '#b01f5a', .5)], { at: [-.2 - i * .1, 0, 0], turn: [0, 0, PI / 2 + .12] })); for (let i = 0; i < 6; i++) tail.add(new T.OctahedronGeometry(.42 - i * .04), i % 2 ? '#ffb03a' : '#ff6a2e', { at: [-4.4 - i * 1.1, .7 + Math.sin(i * 2) * .9, Math.cos(i * 2.4) * 1.1] });
  const m = new T.Mesh(body.geometry(), new T.MeshLambertMaterial({ vertexColors: true })), t = new T.Mesh(tail.geometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); g.add(m, t); m.position.y = t.position.y = 1.85;
  return { group: g, pose(d, way, time) { g.rotation.y = PI / 2 * (1 - clamp(way / .35, -1, 1)); m.rotation.z = -Math.abs(d) * .5 - time * .8; t.scale.set(.35 + .65 * Math.min(1, Math.abs(way) * 1.4) * (1 + .06 * Math.sin(time * 7)), 1, 1); } };
}

/* ---------- округа ---------- */
function build(w) {
  const { track, land, glow, rnd, near } = w, L = track.length, { edge } = track, h = w.ground.height, p0 = edge + 2.8, both = ([o, lit], at) => { land.put(o, at); glow.put(lit, at); };

  // Планеты и луны: далеко, тумана на них нет
  const sky = new Shape(), planet = (x, y, z, r, paint, turn = [0, 0, .3]) => sky.add(r > 100 ? ball(r, 48, 30) : ball(r, 28, 18), paint, { at: [x, y, z], turn });
  planet(170, 150, -690, 118, (x, y, z) => { const v = Math.sin(y * .075 + noise(x * .02 + 9, z * .02) * 1.6) * .5 + .5; return blend(blend('#f0784a', '#ffd9a0', v), '#fff2d8', smooth(noise(y * .06 + 20, 3), .6, .9) * .8); });
  for (const [r, wide, a, b] of [[152, 15, '#ffcf8a', '#ffe9c4'], [172, 17, '#d98a9a', '#ffc4b0'], [194, 8, '#a98ae0', '#d8c4ff']]) for (const k of [0, PI]) sky.add(new T.RingGeometry(r, r + wide, 72, 1), (x, y) => blend(a, b, .5 + .5 * Math.sin(Math.atan2(y, x) * 2)), { at: [170, 150, -690], turn: [1.2 + k, .25, 0] });
  { const k = 1 / Math.hypot(.45, .75, .45); for (let i = 49 * 31 * 3; i < sky.n.length; i += 3) { sky.n[i] = -.45 * k; sky.n[i + 1] = .75 * k; sky.n[i + 2] = .45 * k; } } // кольца светлые с обеих сторон
  planet(330, -330, 640, 300, (x, y, z) => { const n = noise(x * .016 + 5, z * .016 + y * .02 + 8) * .7 + noise(x * .05, y * .05 + z * .03) * .3; return n > .56 ? blend('#3fae6a', '#a8e07a', (n - .56) * 5) : n > .3 ? blend('#1f6fd8', '#4fc4f0', (n - .3) * 3) : C('#f2faff'); });
  planet(-470, 46, -250, 190, (x, y, z) => { const v = Math.sin(y * .06 + noise(x * .015 + 3, z * .015 + 6) * 2) * .5 + .5; return blend(blend('#1f8f9a', '#8ff0d8', v), '#f4fff6', smooth(noise(y * .05 + 7, z * .012 + 9), .62, .9) * .8); }, [0, 0, -.35]); // её видно из окон трубы
  planet(760, 170, -140, 78, (x, y, z) => blend('#8a5ae0', '#ffb0e0', noise(x * .03 + 13, y * .06))); planet(690, 262, -60, 20, () => C('#ffe6b0'));
  w.own(new T.Mesh(sky.geometry(), new T.MeshLambertMaterial({ vertexColors: true, fog: false }))).name = 'planet';

  { // Воздух вокруг планет: светлая кайма, ярче со стороны солнца
    const air = new Shape(); for (const [x, y, z, r, c] of [[170, 150, -690, 118, '#ffb47a'], [330, -330, 640, 300, '#5fc4ff'], [-470, 46, -250, 190, '#6ff0d8'], [760, 170, -140, 78, '#c88aff']]) air.add(ball(r * 1.08, r > 150 ? 48 : 36, 24), c, { at: [x, y, z] });
    const m = new T.Mesh(air.geometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 color;varying vec3 c,n,v;void main(){c=color;n=normal;vec4 g=modelMatrix*vec4(position,1.);v=cameraPosition-g.xyz;gl_Position=projectionMatrix*viewMatrix*g;}',
      fragmentShader: 'varying vec3 c,n,v;void main(){vec3 N=normalize(n);float d=dot(N,normalize(v)),k=d<.378?pow(max(d,0.)/.378,2.2):exp(-(d-.378)*4.2);gl_FragColor=vec4(c*k*(.22+.9*max(0.,dot(N,normalize(vec3(-.45,.75,.45))))),1.);\n#include <colorspace_fragment>\n}' })); m.name = 'air'; w.own(m); }
  { // Чёрная дыра: диск раскалённого газа медленно закручивается, свет огибает её сверху и снизу
    const m = new T.Mesh(new T.PlaneGeometry(760, 760), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float time;${NOISE}
        vec3 heat(float r){return mix(vec3(1.,.93,.75),mix(vec3(1.,.42,.12),vec3(.62,.10,.55),smoothstep(.45,.95,r)),smoothstep(.2,.5,r));}
        float gas(float r,float a){float t=a+2.2/(r+.12)+time*.10/(r+.2);vec2 q=vec2(cos(t),sin(t));return .35+.9*pow(n2(q*3.2+r*9.)*.6+n2(q*7.+r*22.)*.4,1.6);}
        void main(){float r=length(p),hole=.17;vec2 e=vec2(p.x,p.y*4.6);float re=length(e),disk=smoothstep(.24,.3,re)*smoothstep(.98,.45,re)*gas(re,atan(e.y,e.x)),front=smoothstep(.015,-.015,p.y);
          float arc=smoothstep(hole,hole+.03,r)*smoothstep(hole+.17,hole+.035,r)*gas(r+.15,atan(p.y,p.x)*.5+1.),rim=exp(-pow((r-hole-.012)/.009,2.));
          vec3 c=heat(r+.12)*arc*1.1+vec3(1.,.95,.85)*rim;float dark=smoothstep(hole+.006,hole-.006,r);c*=1.-dark;float A=max(dark,clamp(arc+rim,0.,1.));
          float seen=disk*mix(1.-dark,1.,front);c=mix(c,heat(re)*1.15,clamp(seen,0.,1.));A=max(A,clamp(seen*1.2,0.,1.));float halo=.34*exp(-r*4.4)*smoothstep(1.,.5,r);c=(c*A+vec3(.9,.36,.5)*halo*(1.-A));A=max(A,halo*.55);gl_FragColor=vec4(c/max(A,.001),A);
          #include <colorspace_fragment>
        }` })); m.name = 'hole'; m.position.set(-430, 158, 262); m.scale.setScalar(.72); m.lookAt(150, 10, 100); m.rotateZ(-.3); w.own(m, t => { m.material.uniforms.time.value = t * (w.calm ? .3 : 1); }); }
  { // Кометы: по одной неторопливо чертят небо
    const P = [], A = [], B = [], K = [], I = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, x = 150 + Math.cos(a) * 420, z = Math.sin(a) * 420, y = 120 + i * 37 % 150, dir = [-Math.sin(a + .5) * 900, -160 + i % 3 * 60, Math.cos(a + .5) * 900]; for (let j = 0; j <= 10; j++) for (const k of [-1, 1]) { P.push(0, 0, 0); A.push(x - dir[0] / 2, y, z - dir[2] / 2); B.push(...dir); K.push(j / 10, k, i * .37 % 1, .022 + i % 3 * .007); if (j && k > 0) { const n = P.length / 3; I.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 3)); g.setAttribute('b', new T.Float32BufferAttribute(B, 3)); g.setAttribute('k', new T.Float32BufferAttribute(K, 4)); g.setIndex(I);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: 'attribute vec3 a,b;attribute vec4 k;uniform float time;varying vec3 v;void main(){float f=fract(time*k.w+k.z);vec3 d=normalize(b),p=a+b*f-d*k.x*150.,s=normalize(cross(d,cameraPosition/length(modelMatrix[0].xyz)-p));v=vec3(k.xy,smoothstep(0.,.12,f)*smoothstep(1.,.85,f));gl_Position=projectionMatrix*modelViewMatrix*vec4(p+s*k.y*mix(5.,1.,k.x),1.);}',
      fragmentShader: 'varying vec3 v;void main(){float e=1.-abs(v.y),t=1.-v.x;gl_FragColor=vec4(mix(vec3(.15,.45,1.),vec3(.8,1.,1.),t*t*e)*e*e*t*t*v.z*1.5,1.);}' })); m.frustumCulled = false; m.name = 'comet'; w.own(m, t => { m.material.uniforms.time.value = t * (w.calm ? .4 : 1); }); }
  { // Врата гиперпространства: вихрь вокруг входа в трубу и выхода из неё
    const q = track.tubes[0], one = new T.RingGeometry(16.4, 33, 72, 6), v = new T.Vector3(), all = { p: [], u: [], i: [] }; for (const [s, k] of [[q.s + 3, 1], [q.s + q.len - 3, -1]]) { const c = track.at(s), base = all.p.length / 3, a = one.attributes.position; for (let i = 0; i < a.count; i++) { v.set(a.getX(i), a.getY(i), 0); all.u.push(v.x * k / 33, v.y / 33); all.p.push(c.x + Math.cos(c.a) * v.x, c.y + 9 + v.y, c.z + Math.sin(c.a) * v.x); } for (const i of one.index.array) all.i.push(base + i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(all.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(all.u, 2)); g.setIndex(all.i); g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float time;${NOISE}void main(){float r=length(p),a=atan(p.y,p.x)+3./r-time*.55;vec2 q=vec2(cos(a),sin(a));float f=pow(n2(q*4.+r*5.-time*.2)*.6+n2(q*9.+r*12.)*.4,2.2)*2.4,k=smoothstep(1.,.62,r),e=exp(-pow((r-.515)/.02,2.));vec3 c=mix(vec3(.1,.75,1.),vec3(.8,.2,1.),smoothstep(.55,.95,r))*f*k*.5+vec3(.5,.95,1.)*e*.6;gl_FragColor=vec4(c,1.);}` })); m.name = 'portal'; w.own(m, t => { m.material.uniforms.time.value = t * (w.calm ? .3 : 1); }); one.dispose(); }

  // Станция в середине первой петли: кольцо медленно вращается
  const sx = 86, sz = -96, sy = 26, hub = new Shape(), rim = new Shape(), lamps = new Shape(), R = 36; hub.add(lathe([[0, -34], [3, -33], [6, -26], [9, -20], [9, 18], [6, 25], [3, 34], [0, 34]], 24), hull).add(cyl(9.4, 9.4, 2, 24), HOT, { at: [0, -14, 0] }).add(cyl(9.4, 9.4, 2, 24), HOT, { at: [0, 12, 0] }).add(cyl(.5, .3, 16, 6), STEEL, { at: [0, 32, 0] }).add(ball(1.3, 9, 6), '#ff5a6a', { at: [0, 48, 0] });
  for (const k of [-1, 1]) { hub.add(cyl(.9, .9, 24, 8), STEEL, { at: [0, 21, 0], turn: [0, 0, -k * PI / 2] }); for (const y of [-8, 8]) hub.shape(panel(20, 12), { at: [k * 31, 21 + y, 0], turn: [.2, 0, 0] }); }
  for (let i = 0; i < 14; i++) for (const y of [-7, -2, 5]) lamps.add(cube(1.8, 1.6, .2), ['#ffb84a', '#fff3b8'], { at: [Math.sin(i / 14 * TAU) * 9.02, y, Math.cos(i / 14 * TAU) * 9.02], turn: [0, i / 14 * TAU, 0] });
  both([hub, lamps], { x: sx, y: sy, z: sz, turn: .5 }); rim.add(ring(R, 4.6, 12, 60), (x, y, z) => blend('#a9b6dc', '#ffffff', .5 + z / 9), { turn: [PI / 2, 0, 0] }).add(ring(R + 4.4, .7, 6, 60), HOT, { turn: [PI / 2, 0, 0] }); for (let i = 0; i < 4; i++) rim.add(cyl(1.7, 1.7, R - 12, 10), STEEL, { at: [Math.sin(i * PI / 2) * 8, 0, Math.cos(i * PI / 2) * 8], turn: [PI / 2, i * PI / 2, 0] });
  const lights = new Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; lights.add(cube(3, 1.5, .3), ['#ffb84a', '#fff3b8'], { at: [Math.sin(a) * (R + 3.7), 2.4, Math.cos(a) * (R + 3.7)], turn: [-.55, a, 0] }); } const wheel = new T.Group(); for (const [o, basic] of [[rim, 0], [lights, 1]]) { const m = new T.Mesh(o.geometry(), basic ? new T.MeshBasicMaterial({ vertexColors: true }) : w.solid); m.name = 'station'; wheel.add(m); }
  wheel.position.set(sx, sy, sz); wheel.rotation.order = 'ZXY'; wheel.rotation.set(.16, 0, .1); w.own(wheel, t => { wheel.rotation.y = t * (w.calm ? .02 : .07); }); w.taken.push({ x: sx, z: sz, r: 44 });

  // Великаны в серединах петель
  const big = (o, x, z, r, turn, size, lift = 0) => { land.put(o, { x, y: h(x, z) + lift, z, turn, size }); w.taken.push({ x, z, r }); };
  big(isle(cyclops(), 5, 2), 66, 66, 20, -1.4, 3.4, -4); big(isle(telescope(), 8, 4), 222, 98, 20, 2.4, 1.9); big(isle(squid(), 5.4, 5), 104, 122, 14, 2.6, 2.2, -2); big(isle(spaceman(), 5, 3), 40, 4, 12, -1.2, 1.9); big(isle(rocket('#5b7cf0'), 6.4, 6), 250, 122, 12, 0, 1.5); big(isle(cyclops('#e08a1f', '#ffe07a'), 5, 7), -42, -70, 14, 1.3, 2.4, -1); big(isle(spaceman('#5b7cf0'), 5, 9), 214, -132, 14, -1.5, 2.4); big(isle(rocket(), 6.4, 1), -44, 60, 14, 0, 1.8); big(isle(telescope(), 8, 3), 44, -244, 16, .4, 1.6);

  // Открытый космос: вдоль полёта висят большие камни, а сбоку неторопливо плавает космический кит
  { const q = track.skies[0], e = {}, near = [1, 2, 3, 4, 5].map(i => rock(1, i + 10)), gems = [crystals(), crystals('#c03fd0', '#ffd0ff')]; for (let i = 0; i < 30; i++) { const k = i % 2 ? 1 : -1, r = 2.6 + rnd() * (i % 3 ? 3 : 7), low = i % 5 === 0, d = low ? (rnd() - .5) * 26 : k * (edge + 3 + r * 1.3 + rnd() * 24), p = track.place(q.s + 10 + (i + rnd()) / 30 * (q.len - 26), d, low ? -14 - r - rnd() * 14 : mix(-14, 15, rnd())); if (!low && k < 0 && Math.abs(i / 30 - .45) < .22) continue; if (k > 0 && p.y > track.at(q.s).y - 2 && r > 4) p.y -= 14; land.put(near[i % 5], { x: p.x, y: p.y, z: p.z, turn: [i, i * 2, 0], size: r }); if (i % 3 === 0) { glow.put(gems[i % 2], { x: p.x, y: p.y + r * .7, z: p.z, turn: [.2, i, .1], size: r * .13 }); w.light(p.x, p.y + r, p.z, r * 1.6, i % 2 ? '#5a2a6a' : '#1f5f6a'); } w.taken.push({ x: p.x, z: p.z, r }); }
    const [body, fluke] = whale(), g = new T.Group(), tail = new T.Mesh(fluke.geometry(), w.solid), mid = track.place(q.s + q.len * .46, -(edge + 31), 3); g.add(new T.Mesh(body.geometry(), w.solid), tail); tail.position.set(0, .6, -11.5); g.rotation.order = 'YXZ'; g.name = 'whale'; w.taken.push({ x: mid.x, z: mid.z, r: 28 });
    w.own(g, t => { const v = w.calm ? .06 : .16, a = t * v, R = 13; g.position.set(mid.x + Math.cos(a) * R, mid.y + Math.sin(t * .4) * 1.6, mid.z + Math.sin(a) * R); g.rotation.set(Math.cos(t * .4) * -.07, -a, -.12); tail.rotation.x = Math.sin(t * 1.3) * (w.calm ? .12 : .3); }); }

  // Снаружи трубы: солнечные крылья сверху. Слева от неё пусто, чтобы из окон было видно планету
  { const q = track.tubes[0], wing = new Shape().add(cyl(.5, .4, 5, 8), STEEL).add(ball(1, 10, 7), HOT, { at: [0, 5, 0] }).add(cyl(.28, .28, 24, 6).translate(0, -12, 0), STEEL, { at: [0, 5, 0], turn: [0, 0, PI / 2] }); for (const k of [-1, 1]) wing.shape(panel(10, 6), { at: [k * 7, 5, 0], turn: [-1.05, 0, 0] });
    for (let s = q.s + 40; s < q.s + q.len - 34; s += 30) { const p = track.at(s); land.put(wing, { x: p.x, y: p.y + 14.2, z: p.z, turn: -p.a }); } for (let s = q.s + 14; s < q.s + q.len - 8; s += 14) { const p = track.place(s, -(edge + 15)); w.taken.push({ x: p.x, z: p.z, r: 13 }); } }
  // Срезки: от хребта в стороны расходятся солнечные батареи, над ними кольца антенн
  { const wing = k => new Shape().add(cube(3, .4, .5), STEEL, { at: [k * 1.4, 0, 0] }).shape(panel(12, 9, [1]), { at: [k * 8.6, 0, 0], turn: [-PI / 2, 0, 0] }).add(ball(.5, 8, 6), HOT, { at: [k * 14.8, 0, 0] }), wings = { 1: wing(1), [-1]: wing(-1) }, hoop = new Shape(), lit = new Shape(), foot = track.lanes[1].edge + 2.4;
    for (const b of track.lanes.slice(1)) for (let s = b.s + 8; s < b.s + b.len - 8; s += 10.6 * b.len / b.own) for (const k of [-1, 1]) { const D = b.edge + 1.2, ends = [3, 9, 15].map(o => track.place(s, k * (D + o), 0, {}, b.i)), p = track.place(s, k * D, -.7, {}, b.i); if (ends.some((o, i) => near(o.x, o.z) < edge + [2.4, 7.4, 6][i])) continue; land.put(wings[k], { x: p.x, y: p.y, z: p.z, turn: [0, -p.a, k * .1] }); w.taken.push({ x: ends[1].x, z: ends[1].z, r: 6.5 }); }
    const line = Array.from({ length: 13 }, (_, i) => { const a = PI * i / 12; return [-Math.cos(a) * foot, Math.sin(a) * 11.8 - .4, 0]; }); hoop.add(pipe(line, .42, 26, 7), (x, y) => blend('#8f9cc8', '#ffffff', y / 11)); for (let i = 1; i < 12; i++) lit.add(ball(.34, 8, 6), i % 2 ? '#ffd86a' : '#8ffbf0', { at: [line[i][0] * 1.0, line[i][1] - .5, .25] }); hoop.add(cyl(.16, .1, 3, 5), STEEL, { at: [0, 11.6, 0] }).add(ball(.5, 8, 6), '#ff5a6a', { at: [0, 14.8, 0] });
    for (const lane of [1, 2]) overCut(w, lane, { foot, step: 26, r: .8, ease: 10, shape: hoop }, p => { glow.put(lit, p); }); }

  // Кольца-ворота и туннели станции
  const Rg = 21.6, rings = [hexGate(Rg, '#2a6fd8', '#8ffbf0'), hexGate(Rg, '#e0622a', '#fff0b0'), hexGate(Rg, '#6a3fd0', '#ffc4f0')], gate = (s, k) => { const p = w.across(rings[k][0], L * s, { post: Rg - .6, r: 1.8 }); if (p) w.across(rings[k][1], p.s, { to: glow }); };
  [[.03, 0], [.335, 0], [.425, 2], [.55, 0], [.74, 1], [.83, 1], [.875, 0]].forEach(([s, k]) => gate(s, k));
  const tube = [sleeve(p0 + 1.2, 8.7), sleeve(p0 + 1.45, 8.7)]; for (const [from, n] of [[.252, 7]]) for (let i = 0; i < n; i++) { const s = L * from + i * 7.3, t = tube[i % 2]; w.across(t[0], s); w.across(t[1], s, { to: glow }); for (const k of [-1, 1]) { const q = track.place(s, k * (p0 + 1.4)); w.taken.push({ x: q.x, z: q.z, r: 4 }); } }

  // Модули станции вдоль дороги, цепочками
  const pods = [pod(18, 5), pod(13, 4.2, '#5b7cf0'), pod(15, 4.6, '#e8327a')], arm = new Shape().add(cube(1, 1, 16), STEEL).shape(panel(12, 7), { at: [0, 0, 11], turn: [0, PI / 2, 0] });
  for (let i = 0; i < 26; i++) { const s = (i + .5) / 26 * L, side = i % 2 ? 1 : -1, d = side * (edge + 17 + rnd() * 7), p = track.place(s, d), o = pods[i % 3]; if (!w.free(p.x, p.z, 11, 12)) continue; const y = p.y + 1 + rnd() * 6, at = { x: p.x, y, z: p.z, turn: [0, PI / 2 - p.a, (rnd() - .5) * .16] }; both(o, at); land.put(arm, { ...at, y: y + 5, turn: [0, PI / 2 - p.a + (side > 0 ? PI : 0), 0] }); w.taken.push({ x: p.x, z: p.z, r: 11 }); }

  // Крупное вплотную к дороге, каждое на своём камне
  const crowd = [[isle(cyclops(), 4.6, 1), 5.6, 12], [isle(spaceman(), 4, 2), 5, 12], [isle(dish(), 4.4, 3), 6, 15], [isle(crystals(), 3.6, 4), 4.4, 11], [saucer(), 6.6, 9], [isle(squid(), 5, 5), 5.8, 10], [isle(flag('#ff5a6a'), 3.4, 6), 4.6, 11], [isle(rocket(), 5, 7), 6, 21], [isle(crystals('#c03fd0', '#ffd0ff'), 3.6, 8), 4.4, 11], [isle(cyclops('#3a7fe0', '#a6e4ff'), 4.6, 9), 5.6, 12], [saucer('#e0622a'), 6.6, 9], [isle(flag('#38b8e8'), 3.4, 1), 4.6, 11], [isle(spaceman('#5b7cf0'), 4, 3), 5, 12]].map(([shape, r, high]) => ({ shape, r, high }));
  w.line(crowd, { step: 34, from: 16, gap: 2.2 }); w.line(crowd.map(o => ({ ...o, size: .8 })), { step: 34, from: 33, gap: 2.2, shift: 5 });

  // Астероиды: поясом вокруг и под дорогой
  const stones = [1, 2, 3, 4, 5].map(i => rock(1, i)), plain = [1, 2, 3, 4, 5].map(i => rock(1, i, false, true)), marks = ['#ff5a6a', '#ffd23f', '#38b8e8'].map(flag); w.scatter(80, { r: 6, high: 34, from: 8, to: 95, tries: 5 }, (x, z) => { const r = 2.4 + rnd() * 6, y = h(x, z) + mix(-26, 26, rnd()), k = rnd() * 5 | 0; land.put(stones[k], { x, y, z, turn: [rnd() * .6, rnd() * TAU, rnd() * .6], size: r }); if (rnd() < .45) land.put(marks[k % 3], { x, y: y + r * .75, z, turn: rnd() * TAU, size: .9 }); w.taken.push({ x, z, r: r * .9 }); });
  for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = 1 + rnd() * .22, x = 150 + Math.cos(a) * 300 * r, z = Math.sin(a) * 310 * r; land.put(plain[i % 5], { x, y: mix(-40, 60, rnd()), z, turn: [i, i * 2, 0], size: 3 + rnd() * 11 }); }
  for (let i = 0; i < 50; i++) { const p = track.place(rnd() * L, (rnd() - .5) * 60); land.put(plain[i % 5], { x: p.x, y: p.y - 16 - rnd() * 34, z: p.z, turn: [i, i * 2, 0], size: 1.5 + rnd() * 5 }); }

  // Спутники кружат над петлями, тарелка летает змейкой
  const sat = satellite(), flock = new Shape(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; flock.shape(sat, { at: [Math.sin(a) * 62, [0, 9, -4, 14, 5][i], Math.cos(a) * 62], turn: [.2, a + 1, .15], size: 1.5 }); }
  for (const [x, z, y, v] of [[86, -96, 52, .035], [214, 96, 46, -.03]]) { const m = w.own(new T.Mesh(flock.geometry(), w.solid), t => { m.rotation.y = t * v * (w.calm ? .4 : 1); }); m.position.set(x, y, z); m.name = 'sat'; }
  const ufo = w.own(new T.Mesh(saucer('#3fbf8a').geometry(), w.solid), t => { const q = t * (w.calm ? .05 : .16); ufo.position.set(150 + Math.sin(q) * 120, 40 + Math.sin(q * 3) * 5, 10 + Math.sin(q * 2) * 110); ufo.rotation.set(Math.sin(q * 2) * .14, q, Math.cos(q) * .14); }); ufo.scale.setScalar(1.7); ufo.name = 'ufo';

  // Звёздная пыль: стоит на месте, мимо неё летим мы, поэтому видно скорость
  const N = w.calm ? 160 : 420, q = new T.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = rnd(); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('seed', new T.InstancedBufferAttribute(seed, 4)); q.instanceCount = N;
  const dust = w.own(new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 seed;varying vec2 v;varying float k;varying vec3 c;void main(){v=position.xy;c=mix(vec3(.5,1.,.95),vec3(1.,.85,.6),step(.6,seed.w));vec3 box=vec3(90.,44.,90.),p=mod(seed.xyz*box-cameraPosition,box)-box*.5;vec4 e=viewMatrix*vec4(p+cameraPosition,1.);float far=-e.z;k=smoothstep(4.,10.,far)*smoothstep(45.,26.,far);e.xy+=position.xy*(.06+.08*seed.w);gl_Position=projectionMatrix*e;}`,
    fragmentShader: 'varying vec2 v;varying float k;varying vec3 c;void main(){float a=smoothstep(1.,.2,length(v))*k*.8;if(a<.01)discard;gl_FragColor=vec4(c,a);}' }))); dust.frustumCulled = false; dust.renderOrder = 6; dust.name = 'dust';
}
