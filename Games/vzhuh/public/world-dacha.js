// «Дача»: летний полдень, карты размером с игрушку катят между грядками.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, picture, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, leaf, ribbon, steps } from './world-kit.js';
import { sunset, AIR, BEAMS } from './dacha-day.js';
import { sculpt, pond as water, burrow, high, mole, HIGH, HOLE, CAVE } from './dacha-land.js';
import { bursts, shower as bath, goldfish, paw, flock, straw, biplane, lanterns, salute, meadow, evening, cloudy, panes } from './dacha-places.js';

const X0 = -118, X1 = 258, Z0 = -250, Z1 = 282;
const soft = (o, k = .3) => { for (let i = 0; i < o.c.length; i += 3) { const l = o.c[i] * .3 + o.c[i + 1] * .59 + o.c[i + 2] * .11; for (let j = 0; j < 3; j++) o.c[i + j] += (l - o.c[i + j]) * k; } return o; }; // приглушить краски вещи
const GREEN = [C('#5fb52f'), C('#8fd23f'), C('#4b9d33'), C('#c3dc52')];
const grass = new T.Color();

/* ---------- овощи и вещи ---------- */
const veg = {
  cabbage() {
    const o = new Shape(), w = t => 1.15 * Math.sin(PI * (.2 + .68 * t)) + .1; o.add(ball(1.15, 8, 5), ['#8ecf58', '#dcf5a4'], { at: [0, 1.15, 0], size: [1, .92, 1] });
    for (let i = 0; i < 5; i++) o.add(leaf(1.75, t => w(t) * 1.15, t => 1.5 * t * t, { rows: 2, cup: .3 }), (x, y, z, t) => blend(Math.abs(x) < .1 ? '#d8f2b0' : '#4ea63c', '#b4e671', z / 1.75), { at: [Math.sin(i / 5 * TAU) * .5, .25, Math.cos(i / 5 * TAU) * .5], turn: [0, i / 5 * TAU, 0] });
    for (let i = 0; i < 5; i++) o.add(leaf(2.2, t => w(t) * 1.15, t => .95 * t * t + .1, { rows: 2, cup: .22 }), (x, y, z) => blend(Math.abs(x) < .1 ? '#a9d98a' : '#2f8a3a', '#6fc04a', z / 2.2), { at: [0, .1, 0], turn: [0, (i + .5) / 5 * TAU, 0] });
    return o.floor(1.1, .6);
  },
  carrot() {
    const o = new Shape().add(lathe([[.72, -.4], [.95, .5], [.98, 1.1], [.7, 1.5], [.2, 1.6], [0, 1.58]], 10), ['#e2641a', '#ff9a35']);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, l = i % 2 ? 2.2 : 3.1; o.add(leaf(l * .7, t => .42 * Math.sin(PI * (.12 + .8 * t)) + .04, t => l * (t - .28 * t * t), { rows: 2 }), (x, y, z, t) => blend('#3f8f2c', '#9ade4c', t), { at: [Math.sin(a) * .2, 1.45, Math.cos(a) * .2], turn: [0, a, 0] }); }
    return o.floor(.8, .6);
  },
  pumpkin() {
    const g = new T.SphereGeometry(2, 20, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = .9 + .14 * Math.abs(Math.cos(a * 5)), y = p.getY(i); p.setXYZ(i, p.getX(i) * k, y * .74 - .35 * Math.exp(-(p.getX(i) ** 2 + p.getZ(i) ** 2) * 2) * Math.sign(y), p.getZ(i) * k); }
    g.computeVertexNormals(); const o = new Shape().add(g, (x, y, z, t) => blend('#d9560f', '#ffae34', clamp(t * .8 + (Math.hypot(x, z) - 1.6) * .45)), { at: [0, 1.4, 0] });
    o.add(pipe([[0, 2.35, 0], [.05, 2.9, .05], [.35, 3.25, .2]], .2, 4, 6), ['#5b7a2a', '#8fae45']); o.add(leaf(1.9, t => 1 * Math.sin(PI * (.15 + .8 * t)), t => .5 * Math.sin(t * 2.6), { rows: 3 }), ['#2f7d33', '#66b843'], { at: [.2, 2.4, .1], turn: [0, 1.1, 0] }); return o.floor(1.2, .55);
  },
  sunflower() {
    const o = new Shape().add(pipe([[0, -.5, 0], [.15, 6, -.1], [0, 12, 0], [0, 13.4, .5]], .32, 6, 6), ['#3f8a2d', '#7fc043']);
    for (const [y, a, l] of [[3, .6, 3.6], [5, 3.4, 3.8], [7.4, 1.7, 3.2], [9, 4.7, 2.8]]) o.add(leaf(l, t => l * .3 * Math.sin(PI * (.1 + .86 * t)), t => 1.5 * Math.sin(t * 2.4), { rows: 3 }), ['#2f7d33', '#79c545'], { at: [0, y, 0], turn: [0, a, 0] });
     return o.shape(bloom(), { at: [0, 13.6, .7], turn: [1.15, 0, 0] });
  },
  tomato() {
    const o = new Shape().add(cyl(.16, .14, 8.4, 5), ['#a8753f', '#d9a561']); for (const [x, y, z, r] of [[0, 2, 0, 1.8], [.4, 4.4, .2, 1.55], [-.2, 6.6, -.1, 1.2]]) o.add(new T.IcosahedronGeometry(r, 1), ['#2f7a2f', '#74bd3f'], { at: [x, y, z], turn: [y, y * 2, 0] });
    for (const [x, y, z, c] of [[1.5, 1.7, .8, 0], [-1.3, 2.6, .9, 1], [.4, 3.4, 1.6, 0], [1.5, 4.6, .4, 2], [-.2, 6, 1.1, 0], [-.6, 2.4, -1.6, 0]]) o.add(ball(.68, 6, 3), [['#c91f1c', '#ff5a3c'], ['#e07a10', '#ffbe3a'], ['#7fae2c', '#c6e05a']][c], { at: [x, y, z] }); return o.floor(2, .6);
  },
  onion() {
    const o = new Shape().add(ball(.95, 9, 6), ['#e9d3a2', '#fffbe8'], { at: [0, .6, 0] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; o.add(new T.ConeGeometry(.24, 3.6, 5).translate(0, 1.8, 0), ['#8fd05a', '#2f8f46'], { at: [Math.sin(a) * .22, 1.1, Math.cos(a) * .22], turn: [.28 + (i % 2) * .16, a, 0] }); } return o.floor(.7, .6);
  },
  berry() { // клубника
    const o = new Shape(); for (let i = 0; i < 6; i++) o.add(leaf(1.9, t => .75 * Math.sin(PI * (.15 + .8 * t)), t => 1.5 * Math.sin(t * 2.1) + .15, { rows: 2 }), ['#2c7d35', '#6cc048'], { turn: [0, i / 6 * TAU, 0] });
    for (const [x, z] of [[1.4, .7], [-1.1, 1.3], [.2, -1.6]]) o.add(lathe([[0, 0], [.35, .2], [.62, .75], [.5, 1.05], [0, 1.15]], 8), ['#ff3d49', '#d3182c'], { at: [x, .1, z], turn: [.5, x, .3] }); return o.floor(.9, .6);
  },
  tuft() { const o = new Shape(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; o.add(leaf(.8, t => .13 * (1.02 - t), t => (1.5 + i % 2 * .7) * (t - .2 * t * t), { rows: 1 }), ['#4b9d33', '#b7e35c'], { at: [Math.sin(a) * .15, -.1, Math.cos(a) * .15], turn: [0, a, 0] }); } return o; },
  daisy(c) { const o = new Shape().add(cyl(.07, .06, 1.7, 4, true), '#5aa838'); for (let i = 0; i < 8; i++) o.add(leaf(.62, t => .2 * Math.sin(PI * (.25 + .7 * t)), t => .1 * t, { rows: 1 }), c, { at: [0, 1.7, 0], turn: [-.25, i / 8 * TAU, 0] }); return o.add(ball(.24, 6, 4), '#ffc62e', { at: [0, 1.75, 0], size: [1, .6, 1] }); },
  stone() { return new Shape().add(new T.IcosahedronGeometry(1, 1), ['#8d8f98', '#d7d5cc'], { at: [0, .35, 0], size: [1.2, .75, 1] }).floor(.7, .6); },
  tree(top, low, apples = 0) {
    const o = new Shape().add(cyl(2.4, 1.5, 17, 7), ['#6b4a30', '#9a6e45']); for (const [x, y, z, r] of [[0, 25, 0, 11], [8, 21, 3, 8], [-8, 22, -2, 8.4], [-1, 21, 7, 8], [1, 33, 1, 7.5]]) o.add(new T.IcosahedronGeometry(r, 1), (a, b, c, t) => blend(low, top, t * .7 + (y - 18) / 40), { at: [x, y, z], turn: [x, y, z] });
    const crown = [[0, 25, 0, 11], [8, 21, 3, 8], [-8, 22, -2, 8.4], [-1, 21, 7, 8], [1, 33, 1, 7.5]]; for (let i = 0; i < apples; i++) { const [x, y, z, r] = crown[i % 5], a = i * 2.4, u = Math.sin(i * 1.7) * .5, k = Math.sqrt(1 - u * u) * r * .97; if (!crown.some((q, j) => j !== i % 5 && Math.hypot(x + Math.sin(a) * k - q[0], y + u * r - q[1], z + Math.cos(a) * k - q[2]) < q[3] * .9)) o.add(ball(1.25, 8, 6), ['#cf2a22', '#ff6a45'], { at: [x + Math.sin(a) * k, y + u * r, z + Math.cos(a) * k] }); } return o; // яблоки сидят на листве
  },
  // Второй ряд вещей: то, что стоит вплотную к дороге
  gnome(hat, coat) {
    const o = new Shape().add(lathe([[0, 0], [2.5, 0], [2.7, .8], [2.3, 3.4], [1.5, 5.2], [0, 5.4]], 14), [blend(coat, '#1b1b3a', .3), coat]).add(cyl(2.62, 2.5, .7, 14, true), '#6b3b22', { at: [0, 2, 0] }).add(cube(.9, .8, .3), '#ffd23f', { at: [0, 2.35, 2.55] });
    for (const k of [-1, 1]) o.add(ball(1, 8, 5), '#5a3420', { at: [k * 1.2, .4, 1.7], size: [1, .7, 1.4] }).add(pipe([[k * 1.7, 4.6, 0], [k * 2.9, 3.6, .7], [k * 2.2, 2.9, 2.1]], .62, 5, 6), coat).add(ball(.62, 7, 5), '#ffd0a6', { at: [k * 2.1, 2.9, 2.3] }).add(ball(.24, 6, 5), '#2a1a22', { at: [k * .62, 6.7, 1.52] }).add(ball(.45, 7, 5), '#ff9a86', { at: [k * 1.15, 6, 1.35], size: [1, .8, .5] });
    o.add(ball(1.75, 12, 8), ['#f2b98c', '#ffdcb8'], { at: [0, 6.4, 0] }).add(ball(.52, 8, 6), '#ff9470', { at: [0, 6.2, 1.85] }).add(lathe([[0, -3], [.9, -2], [1.75, -.2], [1.9, 1], [1.2, 1.5], [0, 1.4]], 12), ['#dfe8f4', '#ffffff'], { at: [0, 5, .55], size: [1.1, 1, .85] });
    return o.add(lathe([[2.15, 0], [2.2, .5], [1.5, 2.6], [.7, 4.8], [0, 6.2]], 14), [blend(hat, '#1b1b3a', .15), hat], { at: [0, 7.3, -.1], turn: [-.1, 0, .06] }).floor(1.4, .65);
  },
  pot(clay, bloom) {
    const o = new Shape().add(lathe([[0, 0], [2.9, 0], [3.7, 4.6], [4.2, 4.6], [4.3, 6], [3.8, 6], [3.6, 5.3], [0, 5.3]], 16), (x, y, z) => y > 5.1 && Math.hypot(x, z) < 3.7 ? C('#5b3620') : blend(blend(clay, '#3a1a2a', .25), clay, y / 5));
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = i % 2 ? 2.4 : 1.3, y = 8.6 + (i * 5 % 4) * .9; o.add(cyl(.16, .14, y - 5, 4, true), '#4b9d33', { at: [Math.sin(a) * r, 5, Math.cos(a) * r] }).add(new T.IcosahedronGeometry(1.35, 1), (x, yy, z, t) => blend(blend(bloom, '#7a1a5a', .25), blend(bloom, '#ffffff', .25), t), { at: [Math.sin(a) * r, y, Math.cos(a) * r], size: [1, .72, 1] }).add(ball(.5, 6, 4), '#ffd23f', { at: [Math.sin(a) * r, y + .9, Math.cos(a) * r], size: [1, .5, 1] }); }
    for (let i = 0; i < 8; i++) o.add(leaf(2.6, t => .7 * Math.sin(PI * (.12 + .8 * t)), t => 1.4 * Math.sin(t * 2.6), { rows: 2 }), ['#2f7d33', '#79c545'], { at: [0, 5.2, 0], turn: [0, i / 8 * TAU, 0] }); return o.floor(1.4, .65);
  },
  mushroom() {
    const o = new Shape(); for (const [x, z, k, q] of [[0, 0, 1, 0], [3.6, 1.4, .55, .16], [-3, 1.8, .42, -.2]]) { const m = new Shape().add(lathe([[1.7, -.4], [1.5, 1.4], [1.15, 4], [1.3, 5.6], [0, 5.8]], 12), ['#e6d3b4', '#fffaf0']).add(lathe([[0, 5], [3.6, 4.9], [4.3, 5.3], [3.9, 7.2], [2.5, 8.7], [0, 9.3]], 18), (a, y) => y < 5.1 ? C('#ffe6cc') : blend('#c4202c', '#ff5a48', (y - 5) / 4));
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3.75 - (i % 3) * 1.35; m.add(ball(.55, 7, 4), '#fff8ea', { at: [Math.sin(a) * r, [6.6, 8.35, 9.05][i % 3], Math.cos(a) * r], size: [1, .55, 1] }); } o.shape(m, { at: [x, 0, z], size: k * 1.1, turn: [q, 0, -q] }); } return o.floor(1.4, .65);
  },
  hive() { // улей на ножках
    const o = new Shape(); for (const x of [-2.2, 2.2]) for (const z of [-2.2, 2.2]) o.add(slab(.6, 2, .6), '#8a5a33', { at: [x, 0, z] }); ['#ffd34d', '#5cc4ea', '#ffd34d'].forEach((c, i) => o.add(block(6.4 - i * .3, 3, 6.2 - i * .3, .35), [blend(c, '#6b3a10', .22), c], { at: [0, 1.8 + i * 2.95, 0] }));
    for (const k of [-1, 1]) o.add(cube(5, .5, 7.6), ['#fffaf0', '#ffffff'], { at: [k * 2, 11.6, 0], turn: [0, 0, -k * .5] }); o.add(slab(3, .35, 1.8), '#8a5a33', { at: [0, 2.3, 3.6] }).add(new T.CircleGeometry(.8, 10), '#3b2418', { at: [0, 3.6, 3.14] }).add(cut([[-3, 0], [3, 0], [0, 1.6]], 5.6), '#ffd34d', { at: [0, 10.4, 0] });
    for (const [x, y, z, t] of [[1.6, 5.4, 3.7, .4], [-2.2, 7.6, 4, -.5], [2.6, 9.4, 3.9, .9]]) { const b = new Shape().add(ball(.7, 9, 6), (a, q, e) => Math.sin(a * 6) > 0 ? C('#ffc31f') : C('#33211c'), { size: [1.35, 1, 1] }); for (const k of [-1, 1]) b.add(ball(.55, 7, 4), '#eef9ff', { at: [-.1, .75, k * .5], size: [.7, .2, 1.1], turn: [k * .5, 0, 0] }); o.shape(b, { at: [x, y, z], turn: [0, t, .2] }); } return o.floor(1.4, .65);
  },
  boots(c) { const o = new Shape(); for (const k of [-1, 1]) o.shape(new Shape().add(lathe([[1.7, 0], [1.75, 3], [1.9, 7.6], [2.15, 8], [1.8, 8.1], [1.6, 7], [0, 6.6]], 14), (x, y, z) => Math.hypot(x, z) < 1.75 && y > 6.5 ? C('#6b3a20') : blend(blend(c, '#1b1b3a', .28), c, y / 7)).add(ball(1.85, 12, 7), [blend(c, '#1b1b3a', .28), c], { at: [0, 1.1, 1.9], size: [1, .85, 1.35] }).add(block(3.8, .7, 7, .3), '#fff6e0', { at: [0, -.2, 1] }).add(cyl(1.98, 2.02, .8, 14, true), '#fff6e0', { at: [0, 6.6, 0] }), { at: [k * 2.3, .2, k * .5], turn: [0, k * .22, 0] }); for (let i = 0; i < 5; i++) o.shape(veg.daisy(['#ffffff', '#ff9cc6', '#ffe25a'][i % 3]), { at: [-2.3 + Math.sin(i * 2.4) * .8, 6.4, -.5 + Math.cos(i * 2.4) * .8], size: 1.5, turn: [.2 * Math.cos(i), i, .2 * Math.sin(i * 2)] }); return o.floor(1.4, .65); },
  barrow() { // тачка с урожаем
    const o = new Shape(), c = ['#1f9a6a', '#4fd08f'], g = new T.BoxGeometry(6, 3, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * .66, p.getY(i), p.getZ(i) * .7); g.computeVertexNormals(); o.add(g, c, { at: [0, 4.2, 0] }).add(slab(5.2, .3, 7.2), '#6b3f22', { at: [0, 5.6, 0] });
    o.add(ring(1.5, .45, 6, 14), '#3b3340', { at: [0, 1.9, 5], turn: [0, PI / 2, 0] }).add(ball(.7, 8, 5), '#ffd23f', { at: [0, 1.9, 5], size: [.8, 1, 1] }); for (const k of [-1, 1]) o.add(pipe([[k * .8, 1.9, 5], [k * 2, 3, 0], [k * 2.6, 4.6, -5], [k * 2.6, 5.1, -7.4]], .27, 8, 6), '#ffd23f').add(slab(.5, 3.4, .5), '#3b3340', { at: [k * 1.9, 0, -2.6] });
    o.shape(veg.pumpkin(), { at: [.2, 5, .4], size: .95, turn: [0, 1, 0] }); for (const [x, z, a] of [[-1.7, 2.2, .7], [1.8, -2.2, 2.6], [-1.6, -2.3, 4.2]]) o.shape(veg.carrot(), { at: [x, 6.6, z], turn: [1.2, a, 0], size: .95 }); return o.floor(1.4, .65);
  },
};

/* ---------- арки: стоят на ±p, середина свободна ---------- */
function pergola(p, bloom) { // решётка в цветах
  const o = new Shape(), n = 22, high = 9.4, rise = 4.6, at = (i, q = 0) => { const a = PI * i / n; return [-Math.cos(a) * (p + q), high + Math.sin(a) ** .8 * (rise + q), 0]; }, wood = ['#e9dfca', '#ffffff'];
  for (const z of [-1.5, 1.5]) { for (const k of [-1, 1]) o.add(slab(.55, high + .3, .55), wood, { at: [k * p, 0, z] }); o.add(pipe(Array.from({ length: n + 1 }, (_, i) => { const a = at(i); return [a[0], a[1], z]; }), .3, 26, 5), '#fffaf0'); }
  for (let i = 1; i < n; i++) o.add(cube(.3, .3, 3.6), '#fffaf0', { at: at(i) }); for (const k of [-1, 1]) for (let y = 1.4; y < high; y += 1.6) o.add(cube(.3, .3, 3.6), '#fffaf0', { at: [k * p, y, 0] });
  let seed = 3; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; const leafy = (x, y, z, k) => o.add(new T.IcosahedronGeometry(1.25 * k, 0), ['#2f8f3a', '#86cf4a'], { at: [x, y, z], turn: [x, y, z] });
  for (let i = 0; i <= n; i++) for (const z of [-1.2, 1.2]) { const a = at(i, .7); leafy(a[0], a[1], z + r() - .5, .8 + r() * .5); if (r() < .75) o.add(new T.IcosahedronGeometry(.75, 0), [blend(bloom, '#7a1a4a', .2), blend(bloom, '#ffffff', .3)], { at: [a[0] * 1.02, a[1] + .7 - r() * .3, z * 1.5 + (r() - .5)] }); }
  for (const k of [-1, 1]) for (let i = 0; i < 11; i++) { const y = .8 + i * .85, z = (r() - .5) * 3; leafy(k * (p + .5), y, z, .75 + r() * .45); if (i % 2) o.add(new T.IcosahedronGeometry(.68, 0), [blend(bloom, '#7a1a4a', .2), blend(bloom, '#ffffff', .3)], { at: [k * (p + .2), y + .5, z + 1.3] }); } return o.floor(1.2, .7);
}
function tools(p) { // грабли и лопата скрестились над дорогой
  const o = new Shape(), L = 44, lean = Math.atan2(p, 31), wood = ['#b8783c', '#e8b26c'], rake = new Shape().add(cyl(.62, .55, L, 8), wood).add(cube(9, .9, .9), ['#c4302c', '#ff6a55'], { at: [0, L, 0] }), spade = new Shape().add(cyl(.62, .55, L - 3, 8), wood).add(cut([[-3, 0], [3, 0], [3, 5.5], [0, 8.6], [-3, 5.5]], .5, .1), ['#5d8fc4', '#cfe6fa'], { at: [0, L - 4, 0] });
  for (let i = 0; i < 7; i++) rake.add(new T.ConeGeometry(.42, 2.8, 5), '#ff6a55', { at: [-3.9 + i * 1.3, L + .1, 1.2], turn: [PI / 2, 0, 0] }); rake.add(cyl(.75, .75, 2, 8), '#ff6a55', { at: [0, L - 2, 0] });
  o.shape(rake, { at: [-p, -.5, .7], turn: [0, 0, -lean] }).shape(spade, { at: [p, -.5, -.7], turn: [0, 0, lean] }); for (const k of [-1, 1]) o.add(ball(3, 12, 6), ['#5b3620', '#a0683c'], { at: [k * p, -.2, 0], size: [1, .6, 1] }); return o.add(ring(1.2, .42, 6, 12), '#ffd23f', { at: [0, 30.4, 0], turn: [0, PI / 2, 0], size: [1, 1.1, 1] });
}
function hose(p) { // садовый шланг дугой, из кончика летит вода
  const pts = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; pts.push([-Math.cos(a) * p, Math.max(-.2, 9 + Math.sin(a) * 6.5), Math.sin(a * 2) * 1.6]); } pts.unshift([-p - .5, 4, 0], ); pts.unshift([-p - .4, -.4, 0]); pts.push([p + .5, 4, 0], [p + .4, -.4, 0]);
  const o = new Shape(); let i = 0; const g = pipe(pts, .85, 60, 9); o.add(g, () => (Math.floor(i++ / 10) % 6) < 1 ? C('#fff38a') : Math.floor(i / 10) % 2 ? C('#22a85c') : C('#35c873')); for (const k of [-1, 1]) for (let q = 0; q < 3; q++) o.add(ring(2.6 - q * .5, .75, 6, 14), q % 2 ? '#35c873' : '#22a85c', { at: [k * (p + 1.6), .6 + q * 1.1, 0], turn: [PI / 2, 0, 0] });
  for (let q = 0; q < 7; q++) { const a = PI * (q + 1) / 8; o.add(lathe([[0, -1], [.5, -.5], [.55, 0], [.3, .6], [0, 1.3]], 8), ['#4fb8f0', '#dff6ff'], { at: [-Math.cos(a) * p * .95, 9 + Math.sin(a) * 6.5 - 1.8 - (q % 2) * .8, Math.sin(a * 2) * 1.6], size: .85 }); } return o;
}
function bridge(p, high) { // дощатый мостик, сверху корзины и лейки
  const o = new Shape(), deck = x => high + 1.6 * Math.cos(x / (p + 4) * PI / 2), wood = ['#a86a38', '#dca064']; for (const k of [-1, 1]) for (const z of [-2.6, 2.6]) o.add(cyl(.9, .75, deck(k * p) + .4, 8), wood, { at: [k * p, -.4, z] }).add(cyl(1.3, 1.1, 1.2, 8), ['#8c8378', '#c9bfae'], { at: [k * p, -.3, z] });
  for (const k of [-1, 1]) for (const s of [-1, 1]) o.add(cube(.5, deck(p) * 1.02, .5), '#c08a50', { at: [k * p, deck(p) * .5, 0], turn: [s * Math.atan2(5, deck(p)), 0, 0] }); const n = 17; for (let i = 0; i < n; i++) { const x = mix(-p - 2, p + 2, (i + .5) / n); o.add(cube((p * 2 + 4) / n - .16, .6, 7), i % 2 ? '#e0a668' : '#cf9152', { at: [x, deck(x) + .3, 0] }); }
  for (const z of [-3.2, 3.2]) { for (let i = 0; i <= 8; i++) { const x = mix(-p - 1.6, p + 1.6, i / 8); o.add(slab(.4, 3.2, .4), '#fffaf0', { at: [x, deck(x), z] }); } for (const y of [1.7, 3.1]) o.add(pipe([-1, -.5, 0, .5, 1].map(k => [k * (p + 1.6), deck(k * (p + 1.6)) + y, z]), .22, 10, 5), '#fffaf0'); }
  return o;
}

function can() { // лейка
  const o = new Shape(), body = ['#1f8fc4', '#58c8ee'], dark = '#166f9f'; o.add(lathe([[0, 0], [6.4, 0], [6.6, .6], [5.9, 10.4], [6.1, 11], [5.5, 11], [5.2, 10.2], [0, 10.2]], 22), (x, y, z) => Math.hypot(x, z) < 5.3 && y > 5 ? C('#0f5d86') : blend(...body, y / 11));
  o.add(ring(6.65, .3, 6, 22), dark, { at: [0, 1.4, 0], turn: [PI / 2, 0, 0] }).add(ring(6.2, .3, 6, 22), dark, { at: [0, 8.4, 0], turn: [PI / 2, 0, 0] });
  o.add(pipe([[5.5, 2, 0], [9.5, 4.5, 0], [12.4, 9.5, 0], [14, 13, 0]], 1.05, 10, 9), body).add(cyl(1, 2.7, 2.6, 14), ['#1f8fc4', '#f7d23c'], { at: [13.8, 12.6, 0], turn: [0, 0, -.52] }).add(ball(2.7, 14, 6), '#ffe06a', { at: [15.1, 14.9, 0], turn: [0, 0, -.52], size: [1, .25, 1] });
  o.add(pipe([[-5.7, 2.4, 0], [-10, 4.5, 0], [-10.4, 10, 0], [-5.5, 12.6, 0], [-1, 13.6, 0], [4.8, 11, 0]], .62, 18, 7), ['#f0b51f', '#ffe06a']);
  for (let i = 0; i < 6; i++) o.shape(petals(), { at: [Math.sin(.9 - i * 1.05) * 6.42, 5.4, Math.cos(.9 - i * 1.05) * 6.42], turn: [-.07, .9 - i * 1.05, 0] }); return o.floor(2.4, .6);
}
function bloom() { const head = new Shape(); for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const a = (i + r / 2) / 9 * TAU; head.add(leaf(r ? 2 : 2.4, t => .66 * Math.sin(PI * (.2 + .76 * t)), t => .3 * t * t + r * .16, { rows: 2 }), r ? ['#ffb400', '#ffdf3a'] : ['#f59a00', '#ffc91f'], { at: [Math.sin(a) * 1.35, r * .12, Math.cos(a) * 1.35], turn: [0, a, 0] }); }
    head.add(ball(1.65, 12, 4), (x, y, z) => blend('#8a4f1c', '#4a2712', smooth(Math.hypot(x, z), 1.5, .5)), { size: [1, .35, 1] }); return head; } // голова подсолнуха
// Лягушка смотрит в +z, сидит на нуле, ростом около двух метров
function frog(a = '#4f9f3a', b = '#a8dc6a') {
  const o = new Shape().add(ball(1.3, 12, 8), [b, a], { at: [0, .95, -.1], size: [1, .72, 1.15], turn: [-.3, 0, 0] }).add(ball(1, 12, 8), [b, a], { at: [0, 1.55, .85], size: [1.12, .68, .85] }).add(pipe([[-.85, 1.4, 1.35], [-.45, 1.28, 1.66], [0, 1.24, 1.74], [.45, 1.28, 1.66], [.85, 1.4, 1.35]], .06, 8, 4), '#2c4a26');
  for (const k of [-1, 1]) o.add(ball(.42, 9, 6), a, { at: [k * .58, 2.15, .85] }).add(ball(.33, 9, 6), '#ffffff', { at: [k * .62, 2.24, 1.02] }).add(ball(.18, 7, 5), '#1d1a22', { at: [k * .65, 2.27, 1.26] }).add(ball(.75, 8, 6), [b, a], { at: [k * 1.15, .6, -.55], size: [.7, .8, 1.35] }).add(ball(.5, 7, 4), b, { at: [k * 1.5, .16, .35], size: [.75, .35, 1.3] }).add(ball(.34, 7, 5), b, { at: [k * .8, .3, 1.35], size: [.8, 1, 1] });
  return o;
}
function lily(flower) { // лист кувшинки радиусом 1 с вырезом, по желанию цветок
  const o = new Shape(), g = new T.CylinderGeometry(1, .93, .1, 20, 1, false, .25, TAU - .5); o.add(g, (x, y, z) => blend('#3f8f4a', '#8cc860', smooth(Math.hypot(x, z), .2, 1)));
  if (flower) for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) o.add(leaf(r ? .34 : .46, t => .12 * Math.sin(PI * (.2 + .74 * t)), t => (r ? .34 : .16) * t, { rows: 2 }), r ? '#ffe9f4' : [flower, '#ffd8ea'], { at: [.42, .06 + r * .03, -.3], turn: [0, (i + r / 2) / 7 * TAU, 0] }); return flower ? o.add(ball(.09, 7, 5), '#ffd23f', { at: [.42, .2, -.3] }) : o;
}
function reeds() { // камыш
  const o = new Shape(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .4 + i * .22, x = Math.sin(a) * r, z = Math.cos(a) * r, t = 6.5 + i * 13 % 5; o.add(cyl(.13, .09, t, 4, true), '#7fae4a', { at: [x, 0, z], turn: [z * .04, 0, -x * .04] }); if (i % 2 === 0) o.add(cyl(.34, .3, 1.9, 7), ['#5a3420', '#8a5a36'], { at: [x * 1.2, t - 1.2, z * 1.2] }); }
  for (let i = 0; i < 8; i++) o.add(leaf(2.4, t => .24 * (1.03 - t), t => 7 * (t - .3 * t * t), { rows: 3 }), ['#3f8f3c', '#a8d85a'], { turn: [0, i / 8 * TAU, 0] }); return o;
}
function dragonfly() { const o = new Shape().add(ball(.55, 9, 6), ['#1f7fae', '#5cd0e8'], { at: [0, 0, 1.5] }).add(ball(.6, 9, 6), ['#1f7fae', '#5cd0e8'], { size: [.8, .8, 1.5] }); for (let i = 0; i < 5; i++) o.add(ball(.3, 7, 5), i % 2 ? '#1f6f9e' : '#6fdcf0', { at: [0, 0, -1.2 - i * .62], size: [1, 1, 1.25] });
  for (const k of [-1, 1]) { o.add(ball(.32, 8, 6), '#ff7a4a', { at: [k * .38, .2, 1.8] }); for (const [z, t] of [[.5, .25], [-.4, -.25]]) o.add(ball(1, 10, 5), '#e4f8ff', { at: [k * 2.1, .5, z - t * 1.4], turn: [0, k * t, k * .14], size: [1.9, .05, .5] }); } return o; }
function melon() { const o = new Shape().add(ball(1.8, 20, 9), (x, y, z) => blend('#2f6f35', '#9ccc6a', .5 + .5 * Math.sin(Math.atan2(x, y) * 9 + Math.sin(z * 4) * .5)), { at: [0, 1.5, 0], size: [1, .9, 1.25] }); return o.add(pipe([[0, 1.6, -2.1], [.2, 2.1, -2.7], [.8, 1.6, -3.1]], .14, 5, 5), '#6f9a3a').add(leaf(2.2, t => 1.1 * Math.sin(PI * (.15 + .8 * t)), t => .8 * Math.sin(t * 2.6), { rows: 3 }), ['#3f7f3a', '#86bc58'], { at: [.8, .3, -2.6], turn: [0, 2.6, 0] }).floor(.8, .6); }
function trellis(p) { // шпалера с огурцами над тропинкой: стойки на ±p, середина свободна
  const o = new Shape(), n = 14, at = (i, q = 0) => { const a = PI * i / n; return [-Math.cos(a) * (p + q), 5 + Math.sin(a) * (5.6 + q), 0]; }; for (const z of [-1.1, 1.1]) { for (const k of [-1, 1]) o.add(slab(.36, 5.6, .36), ['#8a6a4a', '#b8946a'], { at: [k * p, -.4, z] }); o.add(pipe(Array.from({ length: n + 1 }, (_, i) => { const a = at(i); return [a[0], a[1], z]; }), .19, 16, 5), '#b8946a'); }
  for (let i = 0; i <= n; i++) { const a = at(i, .45); o.add(new T.IcosahedronGeometry(1.05, 0), ['#3a7f3a', '#8cc05a'], { at: [a[0], a[1], (i % 3 - 1) * .8], turn: [i, i * 2, 0] }); if (i % 2 && i > 4 && i < n - 4) o.add(cyl(.34, .3, 1.9, 7), ['#9ccc6a', '#4f8f3c'], { at: [a[0] * .95, a[1] - 2.7, (i % 4 - 2) * .6] }).add(ball(.33, 7, 4), '#9ccc6a', { at: [a[0] * .95, a[1] - 2.7, (i % 4 - 2) * .6] }); if (i % 3 === 0) o.add(new T.IcosahedronGeometry(.42, 0), '#ffe066', { at: [a[0], a[1] + .7, 1.3] }); }
  for (const k of [-1, 1]) for (let y = .8; y < 5; y += 1.3) o.add(new T.IcosahedronGeometry(.85, 0), ['#3a7f3a', '#7fb450'], { at: [k * (p + .35), y, Math.sin(y * 3)], turn: [y, y, 0] }); return o;
}
function snail() { const o = new Shape().add(pipe([[0, .7, -5], [0, .8, -1], [0, .9, 3], [0, 2.6, 4.6], [0, 4, 4.9]], 1, 14, 9), ['#c9b48a', '#efe2bd']).add(ball(1.15, 10, 7), '#efe2bd', { at: [0, 4.2, 5] }); for (const k of [-1, 1]) o.add(cyl(.16, .13, 2, 5), '#e0cfa2', { at: [k * .5, 4.8, 5.1], turn: [.25, 0, -k * .3] }).add(ball(.36, 8, 6), '#ffffff', { at: [k * 1.08, 6.8, 5.6] }).add(ball(.19, 6, 5), '#1d1a22', { at: [k * 1.1, 6.82, 5.9] });
  for (const k of [-1, 1]) o.add(pipe(Array.from({ length: 26 }, (_, i) => { const a = i * .55, r = 3.3 * (1 - i / 30); return [k * (.3 + i * .035), 4.1 + Math.sin(a) * r, -1 + Math.cos(a) * r]; }), .95, 44, 7), ['#a8683f', '#e0a060']); return o.floor(1.2, .65); }
function petals() { const o = new Shape(); for (let i = 0; i < 6; i++) o.add(new T.CircleGeometry(.72, 10), '#ffffff', { at: [Math.sin(i / 6 * TAU) * 1.05, Math.cos(i / 6 * TAU) * 1.05, i % 2 * .03] }); return o.add(new T.CircleGeometry(.62, 10), '#ffc928', { at: [0, 0, .1] }); }
function house() {
  const o = new Shape(), W = 38, D = 30, H = 22, wall = (x, y) => blend('#e8932e', '#ffc65a', Math.abs((y / 2.2) % 1 - .5) < .4 ? .35 + y / 40 : 0);
  o.add(slab(W + 2, 3, D + 2), ['#8c8378', '#b5ab9b']); for (let i = 0; i < 9; i++) o.add(block(W, 2.35, D, .55), i % 2 ? '#ffc152' : '#fbb340', { at: [0, 3 + i * 2.2, 0] });
  const gable = cut([[-W / 2, 0], [W / 2, 0], [0, 17]], D - 1); o.add(gable, ['#ffb440', '#ffd271'], { at: [0, H, 0] });
  for (const k of [-1, 1]) for (let r = 0; r < 5; r++) { const l = 27.4 / 5; o.add(cube(l + .7, .9, D + 7), r % 2 ? '#d2453c' : '#e65a4c', { at: [k * (W / 2 + 2.2 - (r + .5) * l * .765), H - 1.2 + (r + .5) * l * .672, 0], turn: [0, 0, -k * .72 - k * .04] }); }
  o.add(cube(1.6, 1.6, D + 7.4), '#ffe9c4', { at: [0, H + 17.4, 0] }); o.add(slab(4.6, 11, 4.6), ['#b9523f', '#d87358'], { at: [-10, H + 7, -5] }).add(slab(5.6, 1.2, 5.6), '#ffe9c4', { at: [-10, H + 18, -5] });
  const win = (x, y, z, turn, s = 1) => { const f = new Shape().add(slab(7.4, 8.4, .8), '#fffaf0').add(slab(5.4, 6.4, .5), ['#8fd4f2', '#dff6ff'], { at: [0, 1, .3] }).add(slab(.55, 6.4, .5), '#fffaf0', { at: [0, 1, .5] }).add(slab(5.4, .55, .5), '#fffaf0', { at: [0, 4.6, .5] })
    .add(cut([[-4.6, 0], [4.6, 0], [3, 1.8], [1.2, 1.5], [0, 2.8], [-1.2, 1.5], [-3, 1.8]], 1), '#4fb0a4', { at: [0, 8.3, .3] }).add(slab(8.6, .8, 1.8), '#4fb0a4', { at: [0, -.6, .5] }); for (const k of [-1, 1]) f.add(slab(2.6, 7.6, .4), '#4fb0a4', { at: [k * 5, .4, .3] }); f.add(slab(6.6, 1.8, 2), '#a4623a', { at: [0, -2.4, 1.3] });
    for (let i = 0; i < 6; i++) f.add(ball(.8, 6, 4), ['#ff5f7e', '#ffd84a', '#ff8fb8'][i % 3], { at: [-2.7 + i * 1.1, .1, 1.5] }); o.shape(f, { at: [x, y, z], turn: [0, turn, 0], size: s }); };
  win(-11, 9, D / 2 + .1, 0); win(11, 9, D / 2 + .1, 0); win(W / 2 + .1, 9, -7, PI / 2); win(W / 2 + .1, 9, 7, PI / 2); win(-W / 2 - .1, 9, 0, -PI / 2); win(0, 24.5, D / 2 - .3, 0, .85);
  o.add(slab(6.4, 12.6, .8), ['#2e7f77', '#4fb0a4'], { at: [0, 3, D / 2 + .3] }).add(ball(.5, 6, 5), '#ffd84a', { at: [2.1, 9, D / 2 + 1] }); for (let i = 0; i < 3; i++) o.add(slab(9 + i * 1.4, 1, 2.2), '#c98a52', { at: [0, 2 - i, D / 2 + 1.6 + i * 2] });
  return o.floor(3, .65);
}
function scarecrow() {
  const o = new Shape().add(cyl(.5, .42, 15, 7), ['#7d532f', '#b07b47']).add(cyl(.36, .36, 15, 6), '#a87341', { at: [-7.5, 11, 0], turn: [0, 0, -PI / 2] });
  o.add(cyl(3.5, 2.4, 6.4, 12), (x, y, z) => (Math.round(Math.atan2(x, z) * 3.2) + Math.round(y / 1.4)) % 2 ? C('#e2483f') : C('#ff7a5a'), { at: [0, 5.4, 0] }).add(cyl(3.9, 3.4, 2, 12, true), ['#3a5fae', '#4f7fd0'], { at: [0, 3.8, 0] });
  for (const k of [-1, 1]) { o.add(cyl(1.5, 1.15, 5.4, 9), ['#ff7a5a', '#e2483f'], { at: [k * 1.4, 11, 0], turn: [0, 0, -k * PI / 2] }); for (let i = 0; i < 6; i++) o.add(new T.ConeGeometry(.22, 2.4, 4), '#ffe07a', { at: [k * 7.6, 11 + Math.sin(i) * .5, Math.cos(i * 2) * .5], turn: [Math.sin(i * 3) * .5, 0, -k * PI / 2 + Math.cos(i * 2) * .5] }); }
  o.add(ball(2.35, 14, 10), ['#e9bd6d', '#ffe7ab'], { at: [0, 14.6, 0], size: [1, 1.05, 1] }); for (const k of [-1, 1]) o.add(ball(.36, 8, 6), '#35231a', { at: [k * .85, 15, 2.15] }).add(ball(.42, 7, 5), '#ff9a6a', { at: [k * 1.4, 14, 1.8], size: [1, .7, .5] });
  o.add(new T.ConeGeometry(.42, 1.9, 7), ['#e2641a', '#ffa43d'], { at: [0, 14.5, 3], turn: [PI / 2, 0, 0] }).add(ring(1, .14, 5, 10, PI), '#6b2f22', { at: [0, 13.9, 2.15], turn: [.2, 0, PI] });
  o.add(cyl(4.6, 4.3, .5, 16), '#c98f37', { at: [0, 16.2, 0], turn: [.08, 0, .1] }).add(cyl(2.5, 1.5, 3.4, 12), ['#d9a044', '#f7cd6e'], { at: [0, 16.4, 0], turn: [.08, 0, .1] }).add(cyl(2.6, 2.45, .8, 12), '#3a5fae', { at: [0, 16.6, 0], turn: [.08, 0, .1] }); return o.floor(2, .7);
}
function tyre(a, b) { return new Shape().add(ring(1.04, .32, 4, 6, PI), (x, y, z) => Math.hypot(x, y) > 1.1 ? C(a) : C(b), { turn: [0, PI / 2, 0] }).add(ring(.62, .17, 3, 3, PI), '#5b5560', { turn: [0, PI / 2, 0] }).floor(.5, .6); }

const birch = seed => new Shape().add(new T.CylinderGeometry(.5, .5, 2.1, 9, 3), (x, y, z) => noise(y * 5 + seed, Math.atan2(x, z) * 1.6 + seed) > .66 ? C('#6b6660') : blend('#c9c4b8', '#f3efe4', clamp(x + .5)), { at: [0, .42, 0], turn: [PI / 2, 0, 0], size: [.7, 1, 1] });
const theme = {
  quiet: .38,
  look: { shade: .1, rim: ['#fff3c8', .3], haze: ['#fff0b8', .7], wind: 1, glow: { cut: .9, power: .3 }, grade: { sat: 1.08, tone: [1.02, 1, .97], deep: .14, edge: .18 },
    air: AIR },
  drift: { n: 220, box: 50, size: [.05, .13], colors: ['#ffffff', '#fff6c8', '#ffe9a0'], speed: [.7, .06, .4], sway: .8, shape: 'flake', power: .75 }, // пух и пыльца
  // Жёлоб для полива: по дну бежит вода
  bowl: { low: '#a9764a', high: '#dcae72', line: '#fff6dc', out: ['#7d532f', '#a06f42'], lip: '#38a7e8', lamp: '#ffe25a',
    skin: `float r=abs(way.x+.7*sin(way.y*.16)+.35*sin(way.y*.41)),w=smoothstep(3.1,2.7,r),f=n2(vec2(way.x*1.7,way.y*.22-time*3.2)),g=n2(vec2(way.x*3.4+7.,way.y*.5-time*5.));
      vec3 q=mix(vec3(.10,.42,.62),vec3(.42,.78,.90),f);q=mix(q,vec3(1.),smoothstep(.62,.8,g)*.7);q=mix(q,vec3(1.),smoothstep(2.4,3.,r)*.55);
      #ifdef DAY_
      q*=mix(1.,.62,day_.y);
      #endif
      c=mix(c,q*(.55+.45*dot(lit,vec3(.33))),w*.88);c*=1.-.28*smoothstep(4.4,3.1,r)*(1.-w);` + BEAMS },
  // Срезки: мостки из серых досок между берёзовыми брёвнами
  cut: { low: '#75685c', high: '#8a7b6b', side: '#7d8f5c', skin: BEAMS, get curb() { return { step: 2.1, wide: .7, pieces: [birch(1), birch(9), birch(17)] }; },
    get nose() { return new Shape().add(lathe([[.7, 0], [.95, 1.3], [1.12, 1.3], [1.12, 1.7], [.9, 1.7], [0, 1.6]], 12), ['#a8573a', '#d98a62']).shape(veg.daisy('#ffffff'), { at: [-.35, 1.2, .2], size: 1.1 }).shape(veg.daisy('#ffe25a'), { at: [.4, 1.1, -.2], size: 1.2 }).shape(veg.tuft(), { at: [0, 1.5, 0] }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.55, .45, 11, 9), (x, y, z) => noise(y * 1.7, Math.atan2(x, z) * 1.6 + k) > .66 ? C('#6b6660') : C('#f3efe4'), { at: [k * p, -.4, 0] }).shape(bloom(), { at: [k * p, 11, .3], turn: [1.25, 0, 0], size: .62 }); return o.add(cube(p * 2, 3.3, .4), '#0c6a3c', { at: [0, 8.3, 0] }).add(cyl(.3, .3, p * 2 + 2, 7).translate(0, -p - 1, 0), '#d8d2c4', { at: [0, 10.2, 0], turn: [0, 0, PI / 2] }); } },
  gorge: { wall: ['#4f5236', '#8f9a5c'], floor: null }, // вода пруда своя: dacha-land.js
  get ring() { const o = new Shape().add(ring(3.2, .4, 7, 28), (x, y, z) => C(z > .1 ? '#fff3a0' : '#ffd23f')); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; o.shape(petals(), { at: [Math.cos(q) * 3.5, Math.sin(q) * 3.5, .35], size: i % 2 ? .42 : .36, tint: i % 2 ? '#ffffff' : '#fff0a0' }).shape(petals(), { at: [Math.cos(q) * 3.5, Math.sin(q) * 3.5, -.35], turn: [0, PI, 0], size: i % 2 ? .42 : .36 }); } return { a: '#ffe25a', b: '#ffffff', shape: o }; }, // венки из ромашек
  landing: { low: '#b98f66', high: '#fff0b0' },
  sky: { top: '#2b86e0', mid: '#79c6f4', low: '#d9f1ee', sun: [-.5, .8, -.45], glow: '#fff2c4' },
  fog: ['#d9f1ee', 190, 640], light: { hemi: ['#dcecff', '#9dbb62', 1.6], sun: ['#ffe9bd', 3, [-.62, .74, .36]] }, shade: '#0c3310',
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 4, tile: 9, base: (x, z) => .4 + 3.4 * noise(x * .021 + 4, z * .021) + 1.2 * noise(x * .07, z * .07),
    paint(x, z, d) {
      const n = noise(x * .035, z * .035), m = noise(x * .13 + 9, z * .13); grass.copy(GREEN[0]).lerp(GREEN[1], smooth(n, .35, .75)).lerp(GREEN[2], smooth(m, .55, .95) * .55).lerp(GREEN[3], smooth(noise(x * .06 + 40, z * .06), .68, .9) * .5);
      return grass;
    },
    map: () => picture(512, 512, (c, W, H) => {
      c.fillStyle = '#eeeeea'; c.fillRect(0, 0, W, H); let a = 7; const r = () => (a = a * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 1500; i++) { const x = r() * W, y = r() * H, l = 10 + r() * 22, k = r(); c.strokeStyle = k > .55 ? `rgba(255,255,240,${.25 + r() * .4})` : `rgba(120,150,95,${.12 + r() * .25})`; c.lineWidth = 2 + r() * 2.5; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { if (x + ox < -40 || x + ox > W + 40 || y + oy < -40 || y + oy > H + 40) continue; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + (k - .5) * 8, y + oy - l * .5, x + ox + (k - .5) * 20, y + oy - l); c.stroke(); } }
    }, true) },
  road: { ink: '#fff8e2', dark: '#4a2f22', soft: .5, only: t => [[0, HIGH[0] * t.length], [HIGH[1] * t.length, t.length]], // эстакада и крыша сарая: своё полотно в dacha-land.js
    // У бревенчатого мостика и за ним дорожка из кирпича, под цветочными арками лепестки, у шланга лужи с небом
    skin: `float s=way.y,b=smoothstep(452.,456.,s)*smoothstep(526.,522.,s);
      if(b>0.&&side>.7){vec2 q=vec2(way.x/1.5,s/.8);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 id=vec2(floor(q.x),row),f=fract(q),w=fwidth(vec2(way.x/1.5,s/.8))+.001;float far=smoothstep(.9,.25,w.y),gap=max(smoothstep(.06+w.x,.05,min(f.x,1.-f.x)),smoothstep(.1+w.y,.08,min(f.y,1.-f.y)));
        vec3 k=mix(vec3(.50,.23,.15),vec3(.66,.36,.23),h2(id));k=mix(k,vec3(.62,.44,.32),step(.86,h2(id+7.)));c=mix(c,lit*mix(mix(vec3(.55,.29,.19),k,far),vec3(.40,.27,.19),gap*far),b*.86*smoothstep(.7,1.,side));}
      for(int i=0;i<3;i++){float at0=i==0?178.:i==1?300.:67.,m=smoothstep(20.,8.,abs(s-at0));if(m<=0.)continue;
        if(i<2){vec2 q=way*1.15,id=floor(q),f=fract(q)-.5;float r=h2(id);vec2 o=(vec2(h2(id+3.),h2(id+9.))-.5)*.6;c=mix(c,lit*(i==0?vec3(.95,.42,.62):vec3(1.,.66,.2)),step(.62,r)*m*smoothstep(.2,.14,length((f-o)*vec2(1.,1.5))));}
        else{float p=smoothstep(.56,.62,n2(way*vec2(.32,.2)+3.)*m);vec3 R=reflect(-V,normalize(vec3(.02*sin(s*3.+time*2.),1.,.02*sin(way.x*4.+time*2.6))));vec3 q=mix(vec3(.50,.74,.92),vec3(.16,.44,.80),clamp(R.y*1.4,0.,1.));q+=vec3(1.,.93,.7)*pow(max(dot(R,sun_),0.),90.);c=mix(c*mix(1.,.72,smoothstep(.5,.56,n2(way*vec2(.32,.2)+3.)*m)),q,p*.8);}}` + BEAMS,
    draw(c, { edge, half, tile, rnd }) {
      const blob = (x, y, r, col, k = 1) => { c.fillStyle = col; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
      c.fillStyle = '#5aa53a'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 420; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * mix(half, edge, rnd()), rnd() * tile, .1 + rnd() * .22, rnd() < .5 ? 'rgba(134,201,74,.55)' : 'rgba(58,132,44,.4)', 2.4); }
      for (let i = 0; i < 46; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * mix(half + .8, edge - .8, rnd()), rnd() * tile, .13, ['#fff', '#ffe25a', '#ffb3d1'][i % 3]); }
      const wave = (k, w) => { c.beginPath(); c.moveTo(-k * 99, 0); for (let i = 0; i <= 80; i++) { const y = i / 80 * tile, q = y / tile * TAU; c.lineTo(k * (w + .16 * Math.sin(q * 7) + .1 * Math.sin(q * 13 + 1)), y); } c.lineTo(-k * 99, tile); c.closePath(); };
      c.save(); c.fillStyle = '#b07a43'; wave(1, half + .35); c.save(); c.clip(); wave(-1, half + .35); c.fill(); c.restore(); wave(1, half); c.clip(); wave(-1, half); c.clip(); c.fillStyle = '#d4b58c'; c.fillRect(-half - 1, 0, half * 2 + 2, tile);
      for (let i = 0; i < 260; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .25 + rnd() * .9, rnd() < .5 ? 'rgba(236,206,160,.22)' : 'rgba(160,124,84,.14)', 2.2);
      for (const x of [-4.9, -3.1, 3.1, 4.9]) { c.fillStyle = 'rgba(160,102,54,.2)'; c.fillRect(x - .5, 0, 1, tile); c.fillStyle = 'rgba(150,92,48,.22)'; for (let y = 0; y < tile - .01; y += tile / 40) c.fillRect(x - .42, y, .84, tile / 105); }
      for (let i = 0; i < 230; i++) { const x = (rnd() * 2 - 1) * half, y = rnd() * tile, r = .05 + rnd() * .1; blob(x + .03, y - .04, r, 'rgba(110,66,34,.4)'); blob(x, y, r, ['#f2d9ae', '#c79a72', '#e9c08a'][i % 3]); } c.restore();
      const n = 22; for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const y = (i + .5) / n * tile, x = k * (half - .35); blob(x + .05, y - .07, .33, 'rgba(96,58,30,.45)', 1.25); blob(x, y, .3, '#fff6e0', 1.35); blob(x - .06, y + .08, .16, '#ffffff', 1.3); } // белёные камешки
      c.fillStyle = '#fff3d6'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-.2, (i + .25) * tile / 4, .4, tile / 8, .2); c.fill(); }
    } },
  curb: { step: 2.5, wide: .64, get pieces() { const p = [tyre('#ff5a4d', '#d93c36'), tyre('#fffaf0', '#dcd6cc'), tyre('#ffc928', '#e6a412'), tyre('#fffaf0', '#dcd6cc'), tyre('#38a7e8', '#1f82c2'), tyre('#fffaf0', '#dcd6cc')]; return p; } },
  spring: { base: '#e8402f', cap: '#e8402f', ink: '#ffffff', round: true },
  pad: { low: '#ff7a1a', high: '#fff3a0', rim: '#ffffff' }, ramp: { low: '#cf8272', high: '#f4e6c8' },
  sign: { post: '#8a5a33', rim: '#fffaf0', back: '#ffc928', ink: '#e2382f' },
  arch: { back: '#ff5a4d', edge: '#7a1f1a', ink: '#fffaf0', check: ['#fffaf0', '#3b2a24'],
    post: () => new Shape().add(lathe([[.2, -.6], [1.15, 2], [1.7, 7], [1.95, 11], [1.5, 13.2], [.5, 13.9], [0, 13.9]], 12), (x, y) => blend('#e05c14', '#ffa040', clamp(y / 13) * (Math.abs(y * .9 % 1) < .16 ? .4 : 1))).shape(tops(), { at: [0, 13.4, 0] }),
    beam: p => new Shape().add(cube(p * 2, .7, .9), ['#8a5a33', '#b07b47'], { at: [0, 13.95, 0] }).add(cube(p * 2, .6, .9), ['#8a5a33', '#b07b47'], { at: [0, 9.9, 0] }).add(cube(p * 1.72, 3.6, .5), '#a83228', { at: [0, 11.9, 0] }) },
  mover: (w, m) => m.kind === 'mole' ? digger() : m.kind === 'paw' ? paw(w, m, () => shoulder, () => days.get(w)) : hen(),
  build,
};
export default theme;
function tops() { const o = new Shape(); for (let i = 0; i < 9; i++) o.add(leaf(2.6, t => .7 * Math.sin(PI * (.12 + .8 * t)), t => 5 * (t - .3 * t * t), { rows: 4 }), ['#3f8f2c', '#a6e552'], { turn: [0, i / 9 * TAU, 0] }); return o; }

const shoulder = new T.Vector3(), days = new WeakMap(); // откуда у кота растёт лапа, ставит cat(); день у каждой постройки свой

// Крот перебегает дорогу в норе
function digger() { const g = new T.Group(), b = new T.Mesh(new Shape().shape(mole('#ffc928'), { size: .95, turn: [0, PI / 2, 0] }).geometry(), new T.MeshLambertMaterial({ vertexColors: true })); g.add(b); return { group: g, pose(d, way, time) { b.rotation.y = PI / 2 * (1 - clamp(way / .4, -1, 1)); b.rotation.z = Math.sin(d * 2.4) * .14; b.position.y = Math.abs(Math.sin(d * 2.4)) * .3; } }; }

/* ---------- курица ---------- */
function hen(whole = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true }), g = new T.Group(), body = new Shape(), head = new Shape(), leg = new Shape();
  body.add(ball(1.25, 14, 10), (x, y, z, t) => blend('#e8d2b4', '#ffffff', t * 1.4), { at: [0, 1.75, 0], size: [1.15, .95, .95] }).add(ball(.85, 10, 8), ['#efe0c8', '#ffffff'], { at: [.75, 2.45, 0], turn: [0, 0, -.6], size: [.8, 1.15, .8] });
  for (const [y, a] of [[2.5, .9], [2.2, .55], [2.75, 1.25]]) for (const k of [-.3, 0, .3]) body.add(ball(.5, 7, 5), ['#ffffff', '#ff9c5a'], { at: [-1.35, y, k * 1.4], turn: [0, -k, a], size: [1.5, .5, .4] });
  for (const k of [-1, 1]) body.add(ball(.8, 10, 7), ['#e2b98c', '#fff0da'], { at: [-.1, 1.9, k * 1.05], turn: [0, 0, .25], size: [1.15, .75, .35] });
  head.add(ball(.62, 12, 9), ['#fbeedd', '#ffffff']); for (const [x, y, r] of [[.25, .62, .24], [-.03, .74, .28], [-.32, .62, .24]]) head.add(ball(r, 7, 6), ['#d81f2c', '#ff4d4d'], { at: [x, y, 0], size: [1, 1.2, .6] });
  head.add(new T.ConeGeometry(.24, .7, 6), ['#ff9d1c', '#ffc13d'], { at: [.82, -.02, 0], turn: [0, 0, -PI / 2] }).add(ball(.2, 7, 6), '#e8303a', { at: [.6, -.42, 0], size: [.7, 1.3, .6] }); for (const k of [-1, 1]) head.add(ball(.2, 8, 6), '#ffffff', { at: [.38, .16, k * .42] }).add(ball(.11, 7, 5), '#20161a', { at: [.5, .18, k * .53] });
  leg.add(cyl(.09, .11, 1, 6), '#ff9d1c', { at: [0, -1, 0] }); for (const a of [-.5, 0, .5]) leg.add(cube(.62, .1, .14), '#ff9d1c', { at: [Math.cos(a) * .3, -.97, Math.sin(a) * .3], turn: [0, -a, 0] });
  if (whole) return new Shape().shape(body, { turn: [0, -PI / 2, 0] }).shape(head, { at: [0, 3.5, 1.15], turn: [0, -PI / 2, 0] }).shape(leg, { at: [.45, 1, 0], turn: [0, -PI / 2, 0] }).shape(leg, { at: [-.45, 1, 0], turn: [0, -PI / 2, 0] });
  const mesh = s => new T.Mesh(s.geometry(), m), b = mesh(body), h = mesh(head), legs = [mesh(leg), mesh(leg)]; h.position.set(1.15, 3.5, 0); legs.forEach((l, i) => { l.position.set(0, 1, i ? .45 : -.45); g.add(l); }); g.add(b, h);
  return { group: g, pose(d, way, time) { const p = d * 2.1; g.rotation.y = PI / 2 * (1 - clamp(way / .4, -1, 1)); legs.forEach((l, i) => { l.rotation.z = Math.sin(p + i * PI) * .75; }); b.position.y = Math.abs(Math.sin(p)) * .16; b.rotation.x = Math.sin(p) * .07; h.position.set(1.15 + Math.sin(p * 2) * .16, 3.5 + b.position.y, 0); } };
}

/* ---------- округа ---------- */
function build(w) {
  const { track, land, ground, rnd } = w, { edge } = track, h = ground.height, day = sunset(w, { ...CAVE, mouth: HOLE }); days.set(w, day);
  sculpt(w, theme);
  const kinds = { cabbage: veg.cabbage(), carrot: veg.carrot(), pumpkin: veg.pumpkin(), tomato: veg.tomato(), onion: veg.onion(), berry: veg.berry() }, flower = Object.assign(veg.sunflower(), { sway: .5 }), tuft = Object.assign(veg.tuft(), { sway: 1.6 }), stone = veg.stone(), daisies = [veg.daisy('#ffffff'), veg.daisy('#ff9cc6'), veg.daisy('#ffe25a')];

  // Крупное, места выбраны по карте трассы
  { const at = w.set(house(), -51, -34, { r: 31, turn: PI / 2 + .12, shade: 42, size: 1.25, force: true }), W = 38, D = 30; if (at) { day.lit.put(panes([[-11, 9, D / 2 + .1, 0], [11, 9, D / 2 + .1, 0], [W / 2 + .1, 9, -7, PI / 2], [W / 2 + .1, 9, 7, PI / 2], [0, 24.5, D / 2 - .3, 0, .85]]), { ...at, turn: PI / 2 + .12, size: 1.25 }); for (const [x, z] of [[-24, -52], [-24, -20], [-28, -4]]) day.lamp(x, 13, z, { r: 17, size: x < -26 ? 0 : 9, when: .02, power: .8 }); } }
  w.set(scarecrow(), 62, 122, { r: 6, turn: -.5, shade: 12, size: 1.35, force: true });
  const [cx0, cz0, cr] = w.best(36, 2), ck = Math.min(1.35, cr / 14.5); w.set(can(), cx0, cz0, { r: Math.min(cr, 15 * ck), size: ck, turn: .5, shade: 14, force: true, sink: .3 });
  const [path, garden] = track.lanes.slice(1), on = (b, t, d = 0, up = 0) => track.place(b.s + b.len * t, d, up, {}, b.i), claim = (p, r) => w.taken.push({ x: p.x, z: p.z, r });
  burrow(w, day, veg); high(w, day, veg); warm(); vines(); pond();
  const lake = water(w, day), burst = bursts(w, day); bath(w, day, burst); goldfish(w, day, lake, burst); straw(w, burst); flock(w, hen(true), burst);
  // Первая срезка идёт насквозь через теплицу
  function warm() {
    const D = 10.6, WALL = 4, HIGH = 8.6, t0 = .33, t1 = .69, rib = new Shape(), n = 14, white = '#eef2ea', arc = a => [-Math.cos(a) * D, WALL + Math.sin(a) * HIGH]; rib.add(pipe([[-D, -1, 0], [-D, WALL * .5, 0], ...Array.from({ length: n + 1 }, (_, i) => [...arc(PI * i / n), 0]), [D, WALL * .5, 0], [D, -1, 0]], .3, 34, 5), white);
    const face = new Shape().shape(rib, { size: [1.02, 1.03, 1.7] }).shape(bloom(), { at: [0, WALL + HIGH + .6, .5], turn: [PI / 2, 0, 0], size: 1.1 }), basket = new Shape().add(lathe([[0, 0], [.8, .1], [1.15, 1], [1.2, 1.1]], 10), ['#7a5034', '#b07a4c']).add(new T.IcosahedronGeometry(1.25, 1), ['#3f8f3a', '#9ed05e'], { at: [0, 1.4, 0], size: [1, .7, 1] }).add(cube(.07, 2.4, .07), white, { at: [0, 2.8, 0] }); for (let i = 0; i < 6; i++) basket.add(ball(.36, 6, 4), i % 2 ? '#ff8fb8' : '#ffe25a', { at: [Math.sin(i) * 1.05, 1.5 + i % 3 * .25, Math.cos(i) * 1.05] });
    const count = Math.round((t1 - t0) * path.own / 6.2); for (let i = 0; i <= count; i++) { const t = mix(t0, t1, i / count), p = on(path, t); land.put(i % count ? rib : face, { x: p.x, y: p.y, z: p.z, turn: -p.a + (i ? PI : 0) }); if (i % 2) { const q = on(path, t, i % 4 === 1 ? -3.4 : 3.4, 8); land.put(basket, { x: q.x, y: q.y, z: q.z }); }
      if (i < count) for (const k of [-1, 1]) { const q = on(path, mix(t0, t1, (i + .5) / count), k * 9.1); land.put(kinds.tomato, { x: q.x, y: q.y - .2, z: q.z, turn: i * 2 + k, size: .82 }); } }
    for (const t of steps(t0, t1, .02)) for (const d of [-9, 0, 9]) claim(on(path, t, d), 5);
    const list = steps(path.s + path.len * t0, path.s + path.len * t1, 4), skin = [[-D, -.6], [-D, WALL * .5]]; for (let i = 0; i <= 10; i++) skin.push(arc(PI * i / 10)); skin.push([D, WALL * .5], [D, -.6]);
    const pane = w.own(new T.Mesh(ribbon(track, list, skin.map(([d, up]) => ({ d, up, c: '#dff8ff' })), { lane: path.i }), new T.MeshBasicMaterial({ color: '#e6faff', transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }))); pane.name = 'glass'; pane.renderOrder = 3;
    for (const y of [WALL * .5, WALL]) for (const k of [-1, 1]) land.put(new Shape().add(pipe(list.filter((_, i) => i % 2 === 0).map(s => { const p = track.place(s, k * D, y, {}, path.i); return [p.x, p.y, p.z]; }), .18, 24, 4), white), { by: [on(path, .5).x, on(path, .5).z] });
  }
  // Вторая срезка: тропинка через огород, над ней шпалеры с огурцами, по бокам арбузы и капуста
  function vines() {
    const arch = trellis(8.6), big = [melon(), veg.cabbage(), melon(), veg.pumpkin()]; for (const t of [.37, .42, .47, .6, .65]) { const p = on(garden, t); land.put(arch, { x: p.x, y: p.y, z: p.z, turn: -p.a }); for (const k of [-1, 1]) claim(on(garden, t, k * 8.8), 1.6); }
    const s = on(garden, .535, -13.5); w.set(snail(), s.x, s.z, { r: 5.5, turn: -s.a - 2.2, shade: 6, size: 1.15 }); const m = Math.round(garden.own / 6.4);
    for (let i = 0; i < m; i++) for (const k of [-1, 1]) for (const [d, q] of [[9.4, 0], [14, 2]]) { const p = on(garden, (i + .5) / m, k * d); w.set(big[(i + q + (k > 0 ? 1 : 0)) % 4], p.x, p.z, { r: 2, turn: i * 1.7 + k, size: (d > 10 ? 1.25 : .95) * (big[(i + q + (k > 0 ? 1 : 0)) % 4] === big[1] ? 1.2 : 1), shade: 2.8 }); }
  }
  // Полёт над прудом: кувшинки, лягушки, камыш по берегам, стрекозы
  function pond() {
    const q = track.skies[0], top = -11, at = (f, d, up = top) => track.place(q.s + q.len * f, d, up), pads = [lily(), lily('#ff7fb4'), lily(), lily('#ffc04a')], frogs = [frog(), frog('#3f8f6a', '#9adcb0'), frog('#8a8f2f', '#dcd86a')], hop = []; let n = 0;
    for (let f = .06; f < .9; f += .052, n++) for (const k of [-1, 0, 1]) { const d = k * 9.5 + Math.sin(n * 2.3 + k * 4) * 3.6, p = at(f + Math.sin(n * 5 + k) * .012, d), size = 2.8 + (n * 7 + k * 3 + 9) % 5 * .75; land.put(pads[(n + k + 4) % 4], { x: p.x, y: p.y + .12, z: p.z, turn: n * 2 + k, size: [size, 1.6, size] }); if (k) hop.push([p.x, p.y + .25, p.z]); if ((n + k + 4) % 4 === 0 || (k && n % 3 === 1)) land.put(frogs[(n + k + 3) % 3], { x: p.x, y: p.y + .22, z: p.z, turn: -p.a + Math.sin(n) * .8, size: 1.5 + n % 2 * .5 }); }
    const reed = Object.assign(reeds(), { sway: .9 }); for (let f = .03; f < .97; f += .024) for (const k of [-1, 1]) { const p = at(f, k * (edge + 7 + Math.sin(f * 90) * 1.6), 0), y = h(p.x, p.z); if (y < p.y - 3 && w.inside(p.x, p.z, 4)) land.put(reed, { x: p.x, y: Math.max(y - .5, p.y + top), z: p.z, turn: f * 70, size: .85 + (f * 61 % 1) * .4 }); }
    // Прыгают с листа на лист, выше берега не взлетают
    const still = w.calm, o = new T.Object3D(), jump = w.own(new T.InstancedMesh(frog().geometry(), w.solid, 6), t => { for (let i = 0; i < 6; i++) { const u = (still ? 0 : t) * .42 + i * .37, a = hop[(Math.floor(u) * 2 + i * 4) % hop.length], b = hop[(Math.floor(u) * 2 + 2 + i * 4) % hop.length], v = smooth(u % 1, .45, .95), far = Math.hypot(b[0] - a[0], b[2] - a[2]), up = far > 40 ? -30 : 5.5; o.position.set(mix(a[0], b[0], v), mix(a[1], b[1], v) + 4 * v * (1 - v) * up, mix(a[2], b[2], v)); o.rotation.set(-Math.cos(v * PI) * .5 * Math.sin(v * PI), Math.atan2(b[0] - a[0], b[2] - a[2]), 0); o.scale.setScalar(1.7); o.updateMatrix(); jump.setMatrixAt(i, o.matrix); } jump.instanceMatrix.needsUpdate = true; }); jump.name = 'frogs'; jump.frustumCulled = false;
    const nest = [.16, .33, .47, .6, .74, .86].map((f, i) => { const k = i % 2 ? 1 : -1, p = at(f, k * (edge + 5), [5, 8, 6][i % 3]); return [p.x, p.y, p.z, -p.a + k * 1.9]; }), flies = w.own(new T.InstancedMesh(dragonfly().geometry(), w.solid, nest.length), t => { nest.forEach(([x, y, z, a], i) => { const v = still ? 0 : t; o.position.set(x + Math.sin(v * .9 + i) * 1.6, y + Math.sin(v * 2.3 + i * 2) * .7, z + Math.cos(v * .7 + i * 3) * 1.6); o.rotation.set(0, a + Math.sin(v * .8 + i) * .5, Math.sin(v * 3 + i) * .12); o.scale.setScalar(1.35); o.updateMatrix(); flies.setMatrixAt(i, o.matrix); }); flies.instanceMatrix.needsUpdate = true; }); flies.name = 'flies'; flies.frustumCulled = false;
  }

  // Арки и мостики над дорогой
  const p0 = edge + 2.8, bush = [pergola(p0, '#ff6fa8'), pergola(p0, '#ffb52e'), pergola(p0, '#ff5a4d')], L = track.length;
  for (let i = 0; i < 3; i++) w.across(bush[0], L * .162 + i * 8.5, { post: p0 }); w.across(tools(p0 + 5), L * .33, { post: p0 + 5, r: 3 });
  lanterns(w, day, veg);
  // Крупное вплотную к бортику
  const near = [{ shape: veg.gnome('#e2382f', '#3a7fd0'), r: 3.2, high: 13 }, { shape: veg.pot('#e0703f', '#ff6fa8'), r: 4.4, high: 11 }, { shape: veg.mushroom(), r: 5.2, high: 10 }, { shape: veg.hive(), r: 4.6, high: 13 }, { shape: veg.boots('#ffc928'), r: 4.4, high: 8 }, { shape: veg.barrow(), r: 5.4, high: 9, turn: 1 }, { shape: veg.gnome('#2f9a4a', '#e2543f'), r: 3.2, high: 13 }, { shape: veg.pot('#3aa7c4', '#ffb52e'), r: 4.4, high: 11 }, { shape: veg.boots('#e8415a'), r: 4.4, high: 8 }];
  for (const o of near) soft(o.shape, .28); w.line(near.map(o => ({ ...o, size: 1.15 })), { step: 42, from: 26, gap: 2.2 }); w.line(near.map(o => ({ ...o, size: .8 })), { step: 42, from: 47, shift: 4, gap: 1.6 });

  // Грядки вдоль дороги: гребень земли и ряд овощей на нём
  const soil = (s, t) => blend('#5b3620', '#9a6238', t), beds = [], runs = [['cabbage', 6.2, 1.15], ['carrot', 4, 1.15], ['pumpkin', 7.8, 1.15], ['onion', 4, 1.2], ['berry', 5.6, 1.1], ['tomato', 7.6, 1.05]];
  let turnK = 0;
  for (const side of [-1, 1]) for (let s = side < 0 ? 16 : 34; s < track.length - 20; s += 46) for (let row = 0; row < 3; row++) {
    const d = side * (edge + 6.2 + row * 6.2), bump = new Shape(), len = 34, pts = [], ok = q => { const p = track.place(q, d); return w.near(p.x, p.z) > edge + 1.7 + 2.6 && [-3, 0, 3].every(o => { const e = track.place(q, d + o); return ground.drop(e.x, e.z) < .2; }) && w.inside(p.x, p.z, 4) && !w.taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 2.6); };
    if (row === 2 && rnd() < .75) continue; for (let q = s; q <= s + len; q += 2) { if (!ok(q)) { if (pts.length > 5) break; pts.length = 0; continue; } pts.push(q); } if (pts.length < 6) continue;
    const prof = [[-2.3, -.35], [-1.4, .55], [0, .8], [1.4, .55], [2.3, -.35]], n = pts.length;
    pts.forEach((q, i) => { const end = i === 0 || i === n - 1 ? 0 : 1; for (const [o, up] of prof) { const p = track.place(q, d + o), y = h(p.x, p.z) + (end ? up : -.4), k = C(soil(q, clamp(up + .3) * (.75 + .5 * noise(p.x, p.z)))); bump.p.push(p.x, y, p.z); bump.n.push(...(o ? [Math.cos(p.a) * o * .28, 1, Math.sin(p.a) * o * .28] : [0, 1, 0])); bump.c.push(k.r, k.g, k.b); }
      if (i) for (let j = 1; j < 5; j++) { const a = i * 5 + j, b = a - 5; bump.i.push(b - 1, b, a - 1, b, a, a - 1); } });
    const mid = track.place(pts[n >> 1], d); land.put(bump, { by: [mid.x, mid.z] });
    const kind = runs[(turnK + row * 2) % runs.length], [name, gap, size] = kind; beds.push(name);
    for (let q = pts[0] + 2.4; q < pts[n - 1] - 1.6; q += gap) { const p = track.place(q, d); if (name === 'tomato' && w.blocks(p.x, p.z, 2, 8.6)) continue; land.put(kinds[name], { x: p.x, y: h(p.x, p.z) + .62, z: p.z, turn: rnd() * TAU, size: size * (.86 + rnd() * .3), tint: rnd() < .5 ? '#fff' : '#f3f3e6' }); }
    for (const q of pts.filter((_, i) => i % 2)) { const p = track.place(q, d); w.taken.push({ x: p.x, z: p.z, r: 2.6 }); }
    if (row === 2 || (row && rnd() < .5)) turnK++;
  }

  // Подсолнухи группами, лицом к дороге
  w.scatter(46, { r: 3, high: 15, from: 3.6, to: 46, tries: 14 }, (x, z, a) => w.set(flower, x, z, { r: 2.4, high: 15, turn: a + (rnd() - .5) * .6, size: .9 + rnd() * .5, shade: 3.4 }));

  // Бельё на верёвке
  const poles = [[168, -14], [218, -2]], top = 15, py = poles.map(([x, z]) => h(x, z)), pole = new Shape().add(cyl(.55, .45, top + 1, 7), ['#8a5a33', '#d19a5f']).add(cube(5, .5, .5), '#d19a5f', { at: [0, top, 0] });
  const ang = -Math.atan2(poles[1][1] - poles[0][1], poles[1][0] - poles[0][0]); poles.forEach(([x, z]) => w.set(pole, x, z, { r: 2, turn: ang + PI / 2, force: true }));
  const rope = t => { const k = t * (1 - t) * 4; return [mix(poles[0][0], poles[1][0], t), mix(py[0], py[1], t) + top + .3 - 1.8 * k, mix(poles[0][1], poles[1][1], t)]; }; land.put(new Shape().add(pipe([0, .2, .4, .6, .8, 1].map(rope), .1, 14, 4), '#fff6e0'), { by: poles[0] });
  const cloth = new Shape(), sheets = [['#ffffff', '#7cc7ff'], ['#ffd34d', '#ffffff'], ['#ff7fa6', '#ffffff'], ['#ffffff', '#6fd08c'], ['#58b7f0', '#ffffff']], sway = [];
  sheets.forEach(([a, b], n) => { const nx = 8, ny = 6, t0 = .06 + n * .185, t1 = t0 + .15, long = [9, 7.5, 10, 8, 9][n], base = cloth.p.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = rope(mix(t0, t1, i / nx)), k = C((n % 2 ? i : j) % 2 ? a : b); cloth.p.push(p[0], p[1] - long * j / ny, p[2]); cloth.n.push(Math.sin(ang), .2, Math.cos(ang)); cloth.c.push(k.r, k.g, k.b); sway.push(j / ny); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = base + j * (nx + 1) + i; cloth.i.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } });
  const cg = cloth.geometry(); cg.setAttribute('sway', new T.Float32BufferAttribute(sway, 1)); const wind = { value: 0 }, cm = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  cm.onBeforeCompile = o => { o.uniforms.wind = wind; o.vertexShader = `attribute float sway;uniform float wind;\n${o.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;float q=sin(position.x*.55+wind*1.7)*.8+sin(position.x*.21-wind*1.1)*.9;transformed+=vec3(.25,0.,1.)*q*sway;transformed.y+=abs(q)*sway*.25;`)}`; };
  w.own(new T.Mesh(cg, cm), t => { wind.value = w.calm ? t * .35 : t; }).name = 'cloth';

  // Забор вокруг участка и деревья за ним
  const plank = ['#4fbdb0', '#63cbbd', '#45aea3'].map(c => new Shape().add(cut([[-1.6, 0], [1.6, 0], [1.6, 13.6], [0, 15.6], [-1.6, 13.6]], .6), (x, y) => blend('#2f8f86', c, smooth(y, -1, 9)))), wide = 4.3, a = X0 + 7, b = X1 - 7, c = Z0 + 7, d = Z1 - 7;
  const wall = (x0, z0, x1, z1, turn) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / wide); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = mix(x0, x1, t), z = mix(z0, z1, t); land.put(plank[i * 7 % 3], { x, y: h(x, z) - .5 + rnd() * .5, z, turn: [0, turn, (rnd() - .5) * .05] }); }
    const m = Math.round(L / 26); for (let i = 0; i < m; i++) for (const y of [3.6, 10.4]) { const t = (i + .5) / m, x = mix(x0, x1, t), z = mix(z0, z1, t); land.put(new Shape().add(cube(L / m + .3, 1, .5), ['#2a837a', '#3a9d92']), { x: x + Math.sin(turn) * .55, y: h(x, z) + y, z: z + Math.cos(turn) * .55, turn }); } };
  wall(a, c, b, c, 0); wall(a, d, b, d, PI); wall(a, c, a, d, PI / 2); wall(b, c, b, d, -PI / 2);
  for (const k of ['carrot', 'onion', 'cabbage']) kinds[k].sway = .6; for (const d of daisies) d.sway = 1.8; const trees = [veg.tree('#a8dd4a', '#2f7f35'), veg.tree('#7fcb4c', '#27703a')], apple = veg.tree('#a8dd4a', '#2f7f35', 24);
  for (let i = 0; i < 34; i++) { const t = i / 34 * TAU, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, k = 1 / Math.max(Math.abs(Math.cos(t)) / ((X1 - X0) / 2 + 20), Math.abs(Math.sin(t)) / ((Z1 - Z0) / 2 + 20)), r = k + (i % 3) * 15; if (cz + Math.sin(t) * r < Z0 + 30 && Math.abs(cx + Math.cos(t) * r + 22) < 74) continue; /* здесь садится солнце */ land.put(trees[i % 2], { x: cx + Math.cos(t) * r, y: -3, z: cz + Math.sin(t) * r, turn: i * 2.1, size: 1 + (i * 7 % 5) * .13 }); }
  for (const [x, z] of [[-34, 62], [-44, 118], [-40, 176], [-88, 40], [-84, 150], [204, -120], [206, 34], [214, 96], [-20, 232], [60, 250], [150, 246], [212, 196], [-62, -150], [-34, -186], [116, -104], [98, 138], [232, 150], [46, 80]]) w.set(apple, x, z, { r: 12, high: 40, turn: x, shade: 17, size: .85 });

  mill(); cat(); butterflies();
  // Мельница прямо по курсу стартовой прямой, крылья крутятся
  function mill() {
    const [x, z] = [6, -222], y = h(x, z), o = new Shape().add(cyl(9.5, 6.4, 30, 8), (a, b) => blend('#e9dcc4', '#fffaf0', clamp(b / 24)), { at: [0, -1, 0] }).add(cyl(10.2, 9.8, 3.4, 8), ['#8c8378', '#b5ab9b'], { at: [0, -1, 0] }).add(new T.ConeGeometry(8.6, 9, 8).translate(0, 33.5, 0), ['#b8382f', '#ff6a55']);
    for (const yy of [9, 18]) o.add(cyl(8.6 - yy * .1, 8.5 - yy * .1, .8, 8, true), '#d8573f', { at: [0, yy, 0] }); o.add(slab(5, 9, 1.2), ['#2e7f77', '#4fb0a4'], { at: [0, 0, 8.4] }); for (const [a, b] of [[0, 14], [0, 22]]) o.add(slab(3.4, 4, 1), '#8fd4f2', { at: [a, b, 7.6 - b * .06] }).add(slab(4.4, .7, 1.6), '#fffaf0', { at: [a, b - .5, 7.7 - b * .06] }); o.add(cyl(.9, .9, 5, 9), '#6b4a30', { at: [0, 28, 5], turn: [PI / 2, 0, 0] });
    if (!w.set(o, x, z, { r: 11, turn: .02, shade: 16, force: true })) return; const s = new Shape().add(ball(1.7, 12, 8), '#ffd23f'); for (let i = 0; i < 4; i++) { const v = new Shape().add(slab(.7, 17, .5), '#8a5a33').add(slab(4.6, 13.4, .25), (a, b) => Math.floor(b / 2.7) % 2 ? C('#ffffff') : C(i % 2 ? '#ff8a7a' : '#ffd97a'), { at: [2.3, 3.2, 0] }); for (let q = 0; q < 6; q++) v.add(slab(5, .3, .5), '#8a5a33', { at: [2.3, 3 + q * 2.7, 0] }); s.shape(v, { turn: [0, 0, i * PI / 2] }); }
    const sails = w.own(new T.Mesh(s.geometry(), w.solid), t => { sails.rotation.z = -t * (w.calm ? .15 : .55); }); sails.position.set(x, y + 28.4, z + 10.4); sails.name = 'sails';
  }
  // Рыжий кот величиной с дом сидит у жёлоба и смотрит на гонку
  function cat() {
    const s = L * .915, p = track.place(s, -(edge + 21)), [x, z] = [p.x, p.z], y = h(x, z) - .4, fur = ['#e8802a', '#ffb45c'], white = '#fff3e2', turn = PI / 2 + .25, o = new Shape(), stripe = (k, a = '#c25f18') => (px, py, pz, t) => Math.sin(py * k + Math.abs(px) * .5) > .62 ? C(a) : blend(...fur, t);
    o.add(lathe([[0, 0], [8.2, .2], [9, 3], [8.2, 8], [6, 13], [4.2, 17], [0, 18]], 20), stripe(1.25)).add(ball(5, 14, 10), white, { at: [0, 9, 4.2], size: [.8, 1.25, .8] }); for (const k of [-1, 1]) o.add(ball(4.2, 14, 9), stripe(1.5), { at: [k * 6, 3.4, 2.6], size: [.9, .95, 1.35] }).add(lathe([[0, 0], [2.1, .1], [2, 2], [1.7, 9], [0, 11]], 12), [white, '#ffb45c'], { at: [k * 2.4, 0, 6.6] }).add(ball(2.1, 12, 7), white, { at: [k * 2.4, 1, 7.9], size: [1, .62, 1.3] });
    const tail = pipe([[0, 2, -7], [-6, 1.6, -9], [-12, 2, -5], [-14, 3, 2]], 1.7, 18, 9); o.add(tail, (a, b, c2) => a < -12.4 ? C(white) : Math.sin(a * 1.6) > .5 ? C('#c25f18') : C(fur[1])); if (!w.set(o.floor(4, .75), x, z, { r: 12, turn, sink: .4, shade: 15, force: true })) return; shoulder.set(x + Math.sin(turn) * 5, y + 13, z + Math.cos(turn) * 5);
    const f = new Shape().add(ball(6.2, 20, 14), (a, b, c2, t) => c2 > 3.6 && b < .6 ? C(white) : Math.abs(a) < 3.2 && b > 2.8 && Math.sin(a * 4) > .35 ? C('#c25f18') : blend(...fur, t), { size: [1.12, .92, .95] }); for (const k of [-1, 1]) f.add(new T.ConeGeometry(2.4, 4.6, 5), fur, { at: [k * 4.2, 5.6, 0], turn: [0, k * .4, -k * .34] }).add(new T.ConeGeometry(1.4, 3, 5), '#ff9d8a', { at: [k * 4.1, 5.4, .95], turn: [.1, k * .4, -k * .34] }).add(ball(1.55, 12, 9), '#ffffff', { at: [k * 2.5, 1.1, 4.85], size: [1, 1.1, .6] }).add(ball(1.05, 10, 8), '#4f9a3a', { at: [k * 2.5, 1.05, 5.4], size: [1, 1.1, .5] }).add(ball(.55, 9, 7), '#1b1520', { at: [k * 2.45, 1.05, 5.82], size: [.7, 1.5, .4] }).add(ball(.24, 6, 5), '#ffffff', { at: [k * 2.45 + .3, 1.6, 6] }).add(ball(1.7, 12, 8), '#ffffff', { at: [k * 1.25, -2, 5.1], size: [1, .78, .8] }); for (const k of [-1, 1]) for (const q of [-.28, 0, .28]) f.add(cyl(.07, .03, 6.5, 4).translate(0, 1.6, 0), '#ffffff', { at: [k * 1.4, -1.8, 5.6], turn: [0, -k * .5, -k * (PI / 2 + q)] });
    f.add(ball(.72, 9, 6), '#ff7f8a', { at: [0, -.75, 6.35], size: [1.2, .8, .7] }).add(ball(1, 9, 5), '#e2566a', { at: [0, -3.3, 5.1], size: [.8, .45, .6] });
    const face = w.own(new T.Mesh(f.geometry(), w.solid), (t) => { const q = w.calm ? 0 : t; face.rotation.set(.12 + Math.sin(q * .9) * .04, turn + Math.sin(q * .35) * .5, Math.sin(q * .5) * .1, 'YXZ'); face.position.y = y + 21.4 + Math.sin(q * 1.3) * .25; }); face.position.set(x + Math.sin(turn) * 2.6, y + 21.4, z + Math.cos(turn) * 2.6); face.name = 'cat';
    const eyes = new Shape(); for (const k of [-1, 1]) eyes.add(ball(1.07, 12, 9), '#a8f04a', { at: [k * 2.5, 1.05, 5.46], size: [1, 1.1, .5] }); face.add(new T.Mesh(eyes.geometry(), day.own)); // ночью горят
  }
  // Бабочки над обочиной
  function butterflies() {
    const wing = new Shape(); wing.add(cut([[0, -.2], [.5, -.9], [1.25, -.8], [1.1, -.1], [1.6, .55], [1.3, 1.25], [.5, 1], [0, .25]], .02), (x) => x > 1.05 ? C('#3a2a4a') : C('#ffffff')); const g = wing.geometry(); g.rotateX(-PI / 2); const n = 30, homes = Array.from({ length: n }, (_, i) => { const p = track.place(L * ((i + .5) / n), (i % 2 ? 1 : -1) * (edge + 2.6 + i % 4 * 1.7)); return [p.x, h(p.x, p.z) + 3 + i % 3 * .9, p.z]; }), o = new T.Object3D(), all = w.own(new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), n * 2), t => {
      const q = w.calm ? t * .3 : t; homes.forEach(([x, y, z], i) => { const a = q * (.5 + i % 3 * .12) + i * 2, flap = .25 + Math.abs(Math.sin(q * 9 + i)) * 1.05; o.position.set(x + Math.sin(a) * 2.2, y + Math.sin(a * 2.3) * .8, z + Math.cos(a * .8) * 2.2); for (const k of [0, 1]) { o.rotation.set(0, a + PI / 2, k ? -flap : flap, 'YXZ'); o.scale.set(k ? -.62 : .62, .62, .62); o.updateMatrix(); all.setMatrixAt(i * 2 + k, o.matrix); } }); all.instanceMatrix.needsUpdate = true; });
    for (let i = 0; i < n * 2; i++) all.setColorAt(i, C(['#ff9a3d', '#5cc4ff', '#fff27a', '#ff7fb4'][(i >> 1) % 4])); all.name = 'butterflies'; all.frustumCulled = false;
  }

  // Мелочь: трава, ромашки, камни
  w.scatter(560, { r: 1.2, from: .1, to: 34, tries: 3 }, (x, z) => land.put(tuft, { x, y: h(x, z), z, turn: rnd() * TAU, size: .8 + rnd() * .9 }));
  w.scatter(170, { r: .9, from: .1, to: 22, tries: 4 }, (x, z) => land.put(daisies[rnd() * 3 | 0], { x, y: h(x, z), z, turn: rnd() * TAU, size: .9 + rnd() * .8 }));
  w.scatter(80, { r: 1.6, from: .4, to: 26 }, (x, z) => w.set(stone, x, z, { r: 1.6, turn: rnd() * TAU, size: .6 + rnd() * .8, shade: 2.4 }));

  // Облака
  const sky = new Shape(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU + (i % 3) * .1, r = 260 + (i * 37 % 5) * 55, y = 95 + (i * 53 % 7) * 13, k = 1 + (i % 4) * .28; for (let j = 0; j < 5; j++) sky.add(new T.IcosahedronGeometry(1, 2), (x, yy, z, t) => blend('#c5dcf0', '#ffffff', smooth(t, .05, .6)), { at: [Math.cos(q) * r - Math.sin(q) * (j - 2.5) * 12 * k, y + [0, 5, 8, 7, 3, 0][j] * k * .7, Math.sin(q) * r + Math.cos(q) * (j - 2.5) * 12 * k], size: [[9, 13, 16, 14, 11, 8][j] * k, [6, 9, 12, 10, 8, 5][j] * k, [9, 12, 14, 13, 10, 8][j] * k] }); }
  const clouds = w.own(new T.Mesh(sky.geometry(), cloudy(day)), t => { clouds.rotation.y = w.calm ? 0 : t * .0035; }); clouds.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); clouds.name = 'puffs';
  biplane(w, day); salute(w, day); meadow(w, day); evening(w, day);
  day.finish();
}
