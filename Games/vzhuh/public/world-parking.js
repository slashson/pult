// «Парковка»: ночь у большого супермаркета. Мокрый асфальт, неон, тележки, машины-великаны, мойка и заправка прямо над дорогой.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, Land, picture, ball, cyl, cube, slab, block, brick, ring, lathe, pipe, cut, ribbon, steps } from './world-kit.js';
import { CORE as TUBE, BEND } from './track.js';
import { beam, wet } from './light.js';

const X0 = -130, X1 = 390, Z0 = -300, Z1 = 270, LAMP = 46, tone = new T.Color();
const RED = '#ff3d58', BLUE = '#2f7dff', YELLOW = '#ffd02e', MINT = '#2fe0b0', PINK = '#ff5ac0', DARK = '#2a2752', STEEL = ['#8f97c8', '#eef1ff'];

/* ---------- общие приёмы (ими пользуется и «Аквапарк») ---------- */
// Палка между двумя точками
export function rod(o, a, b, t, paint, wide = t) {
  const u = b[0] - a[0], v = b[1] - a[1], q = b[2] - a[2], l = Math.hypot(u, v, q); return o.add(cube(wide, t, l), paint, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], turn: [-Math.atan2(v, Math.hypot(u, q)), Math.atan2(u, q), 0] });
}
// Лицом (+z) к дороге с её стороны side
// Приглушить вещь, что стоит у самой дороги: k доля серого той же светлоты. Ярче всех там гонщики
export const soft = (o, k = .3) => { for (let i = 0; i < o.c.length; i += 3) { const l = o.c[i] * .3 + o.c[i + 1] * .59 + o.c[i + 2] * .11; for (let j = 0; j < 3; j++) o.c[i + j] += (l - o.c[i + j]) * k; } return o; };
export const facing = (a, side) => -a - side * PI / 2;
// Поставить длинную вещь: проверяет весь прямоугольник, а не круг, и кладёт её по склону. Не встала: null
export function plant(w, shape, x, z, { turn = 0, wide = 4, long = 4, high = 0, size = 1, sink = .15, to = w.land, tint, flat = false, shade = true, gap = 2 } = {}) {
  const W = wide * size / 2, L = long * size / 2, H = high * size, c = Math.cos(turn), s = Math.sin(turn), nu = Math.max(1, Math.round(W / 2.2)), nv = Math.max(1, Math.round(L / 2.2)), spots = [], { edge } = w.track, h = w.ground.height;
  const at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const [X, Z] = at(mix(-W, W, i / nu), mix(-L, L, j / nv)); if (!w.inside(X, Z, 1) || w.near(X, Z) < edge + gap) return null;
    for (const o of w.taken) if ((o.x - X) ** 2 + (o.z - Z) ** 2 < (o.r + .5) ** 2) return null;
    spots.push([X, Z]);
  }
  if (H > 3) { const mu = Math.max(1, Math.round(W / 3)), mv = Math.max(1, Math.round(L / 3)); for (let i = 0; i <= mu; i++) for (let j = 0; j <= mv; j++) { const [X, Z] = at(mix(-W, W, i / mu) * .9, mix(-L, L, j / mv) * .9); if (w.near(X, Z) < 45 && w.blocks(X, Z, 1.6, H)) return null; } }
  const a = h(...at(0, L)), b = h(...at(0, -L)), e = h(...at(W, 0)), f = h(...at(-W, 0)), y = (flat ? Math.min(a, b, e, f) : (a + b + e + f) / 4) - sink, lean = flat ? [0, turn, 0] : [-Math.atan2(a - b, 2 * L), turn, Math.atan2(e - f, 2 * W)];
  to.put(shape, { x, y, z, turn: lean, size, tint }); const S = Math.min(W, L), B = Math.max(W, L), n = Math.max(1, Math.round(B / S * 1.3)), q = B / n; // занятое: цепочка кругов вдоль длинной стороны
  for (let i = 0; i < n; i++) { const m = (i * 2 + 1) * q - B, [X, Z] = W > L ? at(m, 0) : at(0, m); w.taken.push({ x: X, z: Z, r: Math.hypot(S, q) * .95 }); }
  if (shade) w.spot({ x, z, r: W * 1.35, long: L * 1.25, turn, power: .55 }); return { x, y, z, turn, lean, size };
}
// Вдоль дороги с шагом step (метры) от s0 до s1 (доли круга): place(x, z, поворот лицом к дороге, номер, s)
export function roadside(w, s0, s1, side, d, step, place) {
  const { track } = w, L = track.length, n = Math.max(1, Math.floor((s1 - s0) * L / step)); for (let i = 0; i <= n; i++) { const s = s0 * L + i * step, p = track.place(s, side * (track.edge + d)); place(p.x, p.z, facing(p.a, side), i, s); }
}
// Ворота над дорогой в месте s (доля круга)
export function over(w, shape, f, { to = w.land, size = 1 } = {}) { const p = w.track.at(f * w.track.length); to.put(shape, { x: p.x, y: p.y, z: p.z, turn: -p.a, size }); return p; }
// Плоские картинки из одного листа одной сеткой. cells: { имя: [x, y, ширина, высота, рисовать(c, w, h)] }
export class Boards {
  p = []; uv = []; i = [];
  constructor(w, W, H, cells) {
    Object.assign(this, { w, W, H, cells }); const all = c => { for (const [x, y, u, v, f] of Object.values(cells)) { c.save(); c.beginPath(); c.rect(x, y, u, v); c.clip(); c.translate(x, y); f(c, u, v); c.restore(); } }; this.map = picture(W, H, all);
    document.fonts?.load?.('900 100px Unbounded', 'СКИДКИ 24').then(() => this.map.redraw()).catch(() => {});
  }
  add(name, x, y, z, turn, wide) { // середина картинки
    const [u, v, cw, ch] = this.cells[name], a = wide / 2, b = a * ch / cw, base = this.p.length / 3, c = Math.cos(turn), s = Math.sin(turn);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + i * a * c, y + j * b, z - i * a * s); this.uv.push((u + (i + 1) / 2 * cw) / this.W, 1 - (v + (1 - j) / 2 * ch) / this.H); } this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: this.map })); m.name = 'board'; return this.w.own(m); }
}

/* ---------- вещи ---------- */
function cart(color, full = 0) { // тележка смотрит в +z, без колёс на нуле
  const o = new Shape(), s = '#c9cff0', B = 4.6, T1 = 11, back = -5, front = 6, wb = 3.7, wf = 2.9;
  const P = (k, t, u) => [k * mix(mix(wb, wf, t), mix(wb, wf, t) * .8, 1 - u), mix(B, T1 - t * .9, u), mix(back, front, t) - (1 - u) * (t - .3) * 1.4]; // k бок, t вперёд, u вверх
  for (const k of [-1, 1]) { for (let i = 0; i <= 6; i++) rod(o, P(k, i / 6, 0), P(k, i / 6, 1), .2, s); for (const u of [.02, .35, .67]) rod(o, P(k, 0, u), P(k, 1, u), .2, s); rod(o, P(k, 0, 1), P(k, 1, 1), .5, color); }
  for (const t of [0, 1]) { for (let i = 1; i < 5; i++) rod(o, P(-1 + i * .4, t, 0), P(-1 + i * .4, t, 1), .2, s); for (const u of [.35, .67]) rod(o, P(-1, t, u), P(1, t, u), .2, s); rod(o, P(-1, t, 1), P(1, t, 1), .5, color); }
  for (let i = 0; i < 5; i++) rod(o, P(-.8 + i * .4, 0, 0), P(-.8 + i * .4, 1, 0), .24, s); rod(o, P(-1, 0, 0), P(1, 0, 0), .35, s); rod(o, P(-1, 1, 0), P(1, 1, 0), .35, s);
  for (const k of [-1, 1]) { rod(o, [k * 3.6, 11, -5], [k * 3.6, 12.6, -6.8], .45, STEEL[0]); rod(o, [k * 2.9, B, -4.6], [k * 3.3, 1.7, -4.4], .5, STEEL[0]); rod(o, [k * 3.3, 1.9, -4.8], [k * 2.6, 1.9, 5.4], .5, STEEL[0]); rod(o, [k * 2.4, B, 4.4], [k * 2.6, 1.9, 1], .4, STEEL[0]);
    for (const [x, z] of [[3.3, -4.4], [2.6, 5]]) o.add(cyl(1, 1, .7, 10).translate(0, -.35, 0), DARK, { at: [k * x, 1, z], turn: [0, 0, PI / 2] }).add(cyl(.45, .45, .9, 7).translate(0, -.45, 0), color, { at: [k * x, 1, z], turn: [0, 0, PI / 2] }); }
  o.add(cyl(.55, .55, 8.4, 8).translate(0, -4.2, 0), color, { at: [0, 12.7, -6.9], turn: [0, 0, PI / 2] });
  if (full) { const q = [['#ff5a3c', 1.9, -1.6, -2.4], ['#7fd048', 2.3, 1, .4], ['#ffb02e', 1.7, -1.5, 1.6], ['#8a5ae0', 1.6, 1.4, -3], ['#ffe05a', 1.6, .2, 4]]; for (const [c, r, x, z] of q) o.add(ball(r, 9, 6), [blend(c, DARK, .35), c], { at: [x, 9.6, z] }); o.add(slab(5.6, 3.6, 8), '#ffb27a', { at: [0, B + .2, .2] }).add(slab(1.2, 7, 2.6), ['#e8f0ff', '#ffffff'], { at: [-2, 8, 3.6], turn: [.1, .3, .12] }); }
  return o;
}
function car(color, kind = 0) { // длина 24 вдоль z, лицом в +z. Возвращает [кузов, огни]
  const o = new Shape(), lit = new Shape(), side = [0, -PI / 2, 0], dark = blend(color, '#1c1a48', .45), glass = (x, y, z, t) => blend('#263a86', '#a9d8ff', smooth(t + x * .03, .1, 1.1)), van = kind === 1;
  o.add(cut([[-11.4, 1.5], [11.4, 1.5], [12, 3], [11.6, 5], [van ? 9.4 : 4.8, 6.1], [-11, 6.3], [-12, 5], [-12, 3]], 10.4, .4), (x, y) => blend(dark, color, smooth(y, 1.4, 4.4)), { turn: side });
  if (van) { o.add(cut([[-11.6, 6], [9.2, 6], [5.6, 11.4], [-11, 11.8]], 10, .3), (x, y) => blend(color, '#ffffff', smooth(y, 6, 14) * .4), { turn: side }).add(cut([[1.6, 6.6], [8.4, 6.6], [5.6, 10.6], [1.6, 10.6]], 10.8, .04), glass, { turn: side }).add(cube(8.6, 5.2, .2), glass, { at: [0, 8.7, 7.75], turn: [-.585, 0, 0] }); o.add(cube(10.9, 2.2, 8), '#ffffff', { at: [0, 8.6, -5.4] }).add(ball(1.5, 10, 6), YELLOW, { at: [5.3, 8.7, -5.4], size: [.3, 1, 1] }).add(ball(1.5, 10, 6), YELLOW, { at: [-5.3, 8.7, -5.4], size: [.3, 1, 1] }); }
  else { o.add(cut([[-9.8, 6], [5, 6], [1.2, 9.6], [-7.6, 9.6]], 8.8, .1), glass, { turn: side }).add(cut([[-8.2, 9.4], [1.8, 9.4], [.8, 10.2], [-7.2, 10.2]], 9.1, .2), (x, y, z) => blend(color, '#ffffff', .18), { turn: side }); for (const k of [-1, 1]) { rod(o, [k * 4.55, 6, 5.1], [k * 4.55, 9.6, 1.3], .7, color); rod(o, [k * 4.55, 6, -1.8], [k * 4.55, 9.6, -1.8], .8, color); rod(o, [k * 4.55, 6, -10], [k * 4.55, 9.6, -7.7], .9, color); } }
  for (const k of [-1, 1]) for (const z of [-7.2, 7.2]) o.add(cyl(2.35, 2.35, 1.5, 14).translate(0, -.75, 0), '#241f45', { at: [k * 4.9, 2.2, z], turn: [0, 0, PI / 2] }).add(cyl(1.25, 1.25, 1.7, 10).translate(0, -.85, 0), STEEL[1], { at: [k * 4.9, 2.2, z], turn: [0, 0, PI / 2] });
  o.add(slab(10.8, 1.3, 1.2), STEEL, { at: [0, 1.4, 12] }).add(slab(10.8, 1.3, 1.2), STEEL, { at: [0, 1.4, -12] }).add(slab(4.2, .9, .3), '#241f45', { at: [0, 3.5, 12.1] }).add(slab(3.4, .9, .3), '#ffffff', { at: [0, 1.7, 12.6] });
  if (kind === 2) lit.add(block(4.4, 1.5, 1.8, .3), ['#ffb52e', '#fff08a'], { at: [0, 10.3, -2.6] });
  for (const k of [-1, 1]) { o.add(ball(1.45, 12, 6), STEEL[0], { at: [k * 3.7, 4.1, 11.8], size: [1, 1, .4] }); lit.add(ball(1.15, 12, 6), '#fff6c8', { at: [k * 3.7, 4.1, 12.15], size: [1, 1, .4] }).add(slab(1.8, 1.1, .3), '#ff4a5c', { at: [k * 3.9, 3.8, -12.35] }); }
  return [o.floor(2, .6), lit];
}
function lampPost() { const o = new Shape().add(cyl(.9, .75, 1.6, 8), YELLOW).add(cyl(.42, .3, 21, 7), ['#5a5fa0', '#b9c0ee'], { at: [0, 1.4, 0] }); o.add(pipe([[0, 21.6, 0], [0, 23.2, .8], [0, 23.6, 3.4], [0, 23.3, 6]], .3, 7, 6), '#b9c0ee').add(block(2.4, .9, 4.4, .3), '#6a6fb4', { at: [0, 22.8, 7] }); return [o, new Shape().add(cube(1.9, .3, 3.8), '#fff2b8', { at: [0, 22.7, 7] })]; }
function crate(kind, w = 9, h = 5) { // ящик с овощами
  const o = new Shape(), wood = ['#a86a38', '#f0b878']; o.add(slab(w - .6, h * .7, w - .6), '#7a4a30'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) o.add(slab(w, h * .27, .5), wood, { at: [Math.sin(i * PI / 2) * w / 2, h * (.03 + j * .33), Math.cos(i * PI / 2) * w / 2], turn: [0, i * PI / 2, 0] });
  for (const u of [-1, 1]) for (const v of [-1, 1]) o.add(slab(.9, h + .3, .9), '#8a5230', { at: [u * w / 2, 0, v * w / 2] });
  const look = { tomato: ['#c81f30', '#ff6a4a', 1.5, 1], orange: ['#e8781a', '#ffc04a', 1.5, 1], cabbage: ['#4ea63c', '#d5f59a', 1.9, .9], melon: ['#1f7a3c', '#6fd05a', 2.3, .95], plum: ['#5a2fae', '#b583ff', 1.3, 1.15], lemon: ['#e8b81a', '#fff27a', 1.35, 1.1] }[kind], [a, b, r, k] = look, n = Math.max(2, Math.round(w / r / 2.1));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = ((i + .5) / n - .5) * (w - 1), z = ((j + .5) / n - .5) * (w - 1), up = 1 - Math.hypot(x, z) / w; o.add(ball(r, 8, 6), kind === 'melon' ? (x, y, z, t) => blend(Math.sin(Math.atan2(x, z) * 6) > 0 ? '#15602f' : '#7fdc62', '#d8ff9a', t * .3) : [a, b], { at: [x, h * .84 + up * 1.7, z], size: [1, k, 1] }); if (r > 1.4 && kind !== 'melon') o.add(cyl(.12, .12, .6, 4), '#3f8f3a', { at: [x, h * .84 + up * 1.7 + r * k * .9, z] }); }
  return o.floor(1.4, .6);
}
function stall(a, b) { // прилавок под полосатым навесом, 18 × 9
  const o = new Shape(); for (const k of [-1, 1]) for (const z of [-3.6, 3.8]) o.add(cyl(.35, .35, z > 0 ? 9 : 11, 6), '#fff3dc', { at: [k * 8.4, 0, z] }); for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 2.4; o.add(cube(2.4, .35, 10.4), i % 2 ? a : b, { at: [x, 10.2, 0], turn: [.22, 0, 0] }).add(cyl(1.2, 1.2, .35, 10).translate(0, -.17, 0), i % 2 ? a : b, { at: [x, 8.9, 5.1], turn: [PI / 2, 0, 0], size: [1, 1, 1] }); }
  o.add(slab(17, 4, 6), ['#8a5230', '#d99a5c']); const c = ['#ff5a3c', '#ffb52e', '#7fd048', '#a06aff', '#ffe05a']; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) for (let q = 0; q < 2; q++) o.add(ball(.95, 7, 5), [blend(c[i], DARK, .3), c[i]], { at: [(i - 2) * 3.3 + q * 1.5 - .75, 4.5 + j * .5, 1.6 - j * 2.2] }); return o.floor(1.4, .65);
}
function cans(rows, looks) { // пирамида банок, лицом в +z
  const o = new Shape(), r = 2.5, h = 5.6; for (let y = 0; y < rows; y++) for (let i = 0; i < rows - y; i++) { const [a, b] = looks[(i + y * 2) % looks.length], x = (i - (rows - y - 1) / 2) * (r * 2 + .15); o.add(cyl(r, r, h - .1, 14, true), a, { at: [x, y * h, 0] }).add(cyl(r + .05, r + .05, .45, 14, true), STEEL[1], { at: [x, y * h, 0] }).add(cyl(r + .05, r + .05, .45, 14, true), STEEL[1], { at: [x, y * h + h - .55, 0] }).add(cyl(r, r * .96, .1, 14), STEEL[1], { at: [x, y * h + h - .12, 0] }).add(new T.CircleGeometry(1.25, 12), b, { at: [x, y * h + h * .5, r + .04] }).add(cyl(r + .04, r + .04, .5, 14, true), b, { at: [x, y * h + .9, 0] }); }
  return o.floor(1.6, .65);
}
function carton(a, b, w = 7, h = 12) { // пакет молока
  const o = new Shape().add(slab(w, h, w), '#ffffff').add(slab(w + .06, h * .34, w + .06), a).add(slab(w + .06, h * .1, w + .06), a, { at: [0, h * .88, 0] }); o.add(cut([[-w / 2, 0], [w / 2, 0], [0, 3.6]], w), ['#dfe6ff', '#ffffff'], { at: [0, h, 0] }).add(slab(.5, 1.6, w), a, { at: [0, h + 3.2, 0] }); for (const t of [0, PI]) o.add(new T.CircleGeometry(w * .3, 14), b, { at: [0, h * .5, Math.cos(t) * (w / 2 + .05)], turn: [0, t, 0] }).add(cube(w + .1, .7, .1), b, { at: [0, h * .12, Math.cos(t) * (w / 2 + .03)] }); return o.floor(1.6, .65);
}
function boxes() { const o = new Shape(); for (const [x, y, z, s, t] of [[-4, 0, 0, 7.4, .1], [4, 0, .6, 7, -.12], [0, 7.2, 0, 6.6, .3]]) o.add(slab(s, s, s), ['#b87843', '#efb67a'], { at: [x, y, z], turn: [0, t, 0] }).add(slab(1.3, s + .06, s + .06), '#ffe3b0', { at: [x, y, z], turn: [0, t, 0] }); return o.floor(1.4, .65); }
function cone() { return new Shape().add(slab(2.6, .4, 2.6), '#e8501f').add(cyl(1, .25, 3.8, 10), (x, y, z, t) => t > .5 ? '#ffffff' : '#ff6a2e', { at: [0, .4, 0] }).add(cyl(.72, .5, 1, 10), '#ffffff', { at: [0, 1.8, 0] }); }
function bush() { const o = new Shape(); for (const [x, y, z, r] of [[0, 1.8, 0, 2.6], [2.6, 1.3, .3, 2], [-2.5, 1.4, -.2, 2.1]]) o.add(new T.IcosahedronGeometry(r, 1), ['#1c6a5a', '#5fd88a'], { at: [x, y, z] }); return o; }
function tree() { const o = new Shape().add(slab(6, 1.6, 6), ['#6a6fb4', '#aab0e8']).add(cyl(.9, .6, 9, 7), ['#5a3a50', '#9a6a60']); for (const [x, y, z, r] of [[0, 14, 0, 5.4], [3.2, 11.6, 1, 3.8], [-3.2, 12, -1, 4]]) o.add(new T.IcosahedronGeometry(r, 1), ['#1c6a5a', '#62dc8c'], { at: [x, y, z] }); return o; }
function shelter() { // навес для тележек 26 × 13
  const o = new Shape(), lit = new Shape(); for (const x of [-12, 0, 12]) for (const z of [-5.6, 5.6]) o.add(cyl(.4, .4, 15, 6), STEEL, { at: [x, 0, z] }); for (let i = 0; i < 6; i++) { const a = (i - 2.5) / 6 * 1.8; o.add(cube(27, .4, 2.6), i % 2 ? '#8fc0ff' : BLUE, { at: [0, 8.4 + Math.cos(a) * 8.4, Math.sin(a) * 8.4], turn: [a, 0, 0] }); }
  for (const z of [-6.4, 6.4]) lit.add(cube(27.4, .6, .5), YELLOW, { at: [0, 15, z] }); for (const x of [-12, 12]) o.add(cube(.4, .5, 11), STEEL[0], { at: [x, 4.4, 0] }); return [o, lit];
}
function pump() { const o = new Shape().add(slab(4, .8, 8), '#aab0e8').add(block(3, 8, 4.6, .5), ['#c81f3c', RED], { at: [0, .8, 0] }).add(slab(3.2, 1, 4.8), '#ffffff', { at: [0, 6.2, 0] }), lit = new Shape(); for (const k of [-1, 1]) { lit.add(cube(.1, 1.8, 3), '#aef4ff', { at: [k * 1.56, 5, 0] }); o.add(pipe([[k * 1.4, 7.4, 1.8], [k * 2.6, 5, 2.6], [k * 2.2, 2.4, 2.4], [k * 1.7, 4.2, 2.2]], .2, 8, 5), DARK); } return [o, lit]; }

/* ---------- неон ---------- */
const FONT = 'Unbounded, "Arial Black", sans-serif';
const neon = (text, { back = '#1b1f6a', frame = YELLOW, ink = '#fff9d6', glow = '#ffb300', k = .56, sub } = {}) => (c, W, H) => {
  c.fillStyle = back; c.fillRect(0, 0, W, H); const e = H * .07; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = frame; c.shadowBlur = H * .12; c.strokeStyle = frame; c.lineWidth = H * .035; c.beginPath(); c.roundRect(e, e, W - 2 * e, H - 2 * e, H * .14); c.stroke(); c.stroke();
  c.font = `900 ${H * k}px ${FONT}`; c.shadowColor = glow; c.shadowBlur = H * .16; c.strokeStyle = glow; c.lineWidth = H * .05; const y = H * (sub ? .42 : .53); c.strokeText(text, W / 2, y, W * .88); c.strokeText(text, W / 2, y, W * .88); c.shadowBlur = 0; c.fillStyle = ink; c.fillText(text, W / 2, y, W * .88);
  if (sub) { c.font = `900 ${H * .17}px ${FONT}`; c.fillStyle = frame; c.fillText(sub, W / 2, H * .8, W * .8); }
};
const SIGNS = {
  market: [0, 0, 2048, 300, neon('СУПЕРМАРКЕТ', { back: '#1a3cc0', k: .62 })],
  hours: [0, 300, 1024, 300, neon('24 ЧАСА', { back: '#c01440', frame: '#ffffff', ink: '#ffffff', glow: '#ff7a9a' })], sale: [1024, 300, 1024, 300, neon('СКИДКИ', { back: '#c01440', k: .62 })],
  wash: [0, 600, 1024, 256, neon('АВТОМОЙКА', { back: '#0f5fc0', frame: '#8ff6ff', ink: '#ffffff', glow: '#27c8ff' })], fuel: [1024, 600, 1024, 256, neon('ЗАПРАВКА', { back: '#a01038', k: .6 })],
  half: [0, 856, 512, 512, neon('−50%', { back: '#c01440', k: .3, sub: 'СЕГОДНЯ' })], park: [512, 856, 512, 512, neon('P', { back: '#1a48d8', frame: '#ffffff', ink: '#ffffff', glow: '#7fb4ff', k: .7 })],
  price: [1024, 856, 512, 512, (c, W, H) => { neon('', { back: '#2a1450', frame: RED })(c, W, H); c.textAlign = 'left'; ['95', '92', 'ДТ'].forEach((t, i) => { const y = H * (.26 + i * .25); c.font = `900 ${H * .15}px ${FONT}`; c.fillStyle = ['#ffd02e', '#5affc0', '#8ff6ff'][i]; c.fillText(t, W * .13, y); c.fillStyle = '#ffffff'; c.fillText(['4,50', '3,90', '5,10'][i], W * .45, y, W * .42); }); }],
  fresh: [1536, 856, 512, 512, neon('СВЕЖЕЕ', { back: '#0c7a5a', frame: '#c8ff6a', ink: '#ffffff', glow: '#4affa0', k: .16, sub: 'С ГРЯДКИ' })],
};

/* ---------- дорога помнит, где стоят фонари и неон ---------- */
const pools = []; // { x, z, r, c }: пятна света и на дороге, и на земле
const shine = (x, z, out, power = 1) => { for (const o of pools) { const q = (o.x - x) ** 2 + (o.z - z) ** 2, r = o.r * o.r; if (q < r * 5) { const k = Math.exp(-q / r) * o.k * power; out.r += o.c.r * k; out.g += o.c.g * k; out.b += o.c.b * k; } } return out; };
const lampAt = (track, i) => { const n = Math.round(track.length / LAMP), side = i % 2 ? 1 : -1; return { s: i * track.length / n + 14, side, n }; };
const NEON = [[.13, 1, PINK], [.17, -1, YELLOW], [.21, -1, '#4f8bff'], [.255, -1, PINK], [.35, 1, '#5affa0'], [.615, 0, '#ff6a7a'], [.64, 0, '#ffd890'], [.752, 0, '#38d0ff'], [.893, 0, '#38d0ff'], [.05, 1, '#ff5a7a'], [.945, 1, '#4f8bff']];
const spot = { x: 0, z: 0 }, WHEEL = { x: 196, z: -118 };
/* ---------- срезки: склад. труба: автомойка ---------- */
const WASH = ['#38c8ff', '#ff6ac4', '#ffd84a'];
function pallet() { const o = new Shape(), w = ['#8a6a50', '#b8957a']; for (const z of [-.75, 0, .75]) o.add(slab(.62, .5, .3), '#7a5c46', { at: [0, 0, z] }); for (const y of [.5, .8]) o.add(slab(.7, .22, 2.3), y > .6 ? w[1] : w[0], { at: [0, y, 0] }); return o; }
function rack(looks) { // стеллаж с коробками 13 × 5, лицом в +z
  const o = new Shape(); for (const x of [-6.3, 0, 6.3]) for (const z of [-2, 2]) o.add(slab(.4, 13, .4), '#5f74c8', { at: [x, -.4, z] }); for (const y of [.6, 4.8, 9]) { o.add(cube(13.2, .4, 4.6), '#e09a4a', { at: [0, y, 0] }); for (let i = 0; i < 4; i++) { const q = (i * 3 + (y | 0) * 2) % 5; if (q === 4) continue; const h = 2 + q % 3 * .55; o.add(slab(2.6, h, 3.2), [blend(looks[q % looks.length], '#2a2458', .25), looks[q % looks.length]], { at: [-4.7 + i * 3.1, y + .2, 0], turn: [0, (q - 1.5) * .08, 0] }).add(slab(.5, h + .02, 3.24), '#efe6dc', { at: [-4.7 + i * 3.1, y + .2, 0], turn: [0, (q - 1.5) * .08, 0] }); } } return o;
}
function portal(G) { // въезд в мойку: рама, бахрома над дорогой, трубки света
  const o = new Shape(); for (const k of [-1, 1]) { o.add(block(3, 17.6, 3.6, .5), ['#1c4fae', '#5fa8ee'], { at: [k * (G + .4), -.6, 0] }).add(cube(.4, 14, .5), '#a8f8ff', { at: [k * (G - 1.2), 8, 1.7] }); for (let i = 0; i < 5; i++) o.add(cube(3.1, 1.1, .3), i % 2 ? '#26235a' : '#ffd84a', { at: [k * (G + .4), 1.2 + i * 1.1, 1.75] }); }
  o.add(block(G * 2 + 4, 3.6, 4, .5), ['#1c4fae', '#5fa8ee'], { at: [0, 15.6, 0] }).add(cube(G * 2, .4, .5), '#a8f8ff', { at: [0, 15.4, 2] }); for (let i = 0; i < 21; i++) o.add(slab(1.45, 2.4 + i % 3 * .4, .3), WASH[i % 3], { at: [(i - 10) * 1.52, 13.2 - i % 3 * .4, 0] }); return o;
}
function bristle(R) { // воротник: круглая щётка
  const o = new Shape().add(ring(R + 1.9, .5, 6, 36), '#e8f4ff'), n = 40; for (let i = 0; i < n; i++) { const q = i / n * TAU; for (const z of [-.7, .7]) o.add(cube(1.9, .72, 1.1), WASH[(i >> 1) % 3], { at: [Math.cos(q) * (R + 1.05), Math.sin(q) * (R + 1.05), z], turn: [0, 0, q + z * .12] }); } return o;
}
const theme = {
  quiet: .3,
  look: { shade: .3, rim: ['#8fa4ff', .5], haze: ['#c86ad8', .35], glow: { cut: .8, power: .5 }, grade: { sat: 1.12, tone: [1, .99, 1.03], deep: .2, edge: .26 } },
  drift: { n: 260, box: 44, size: [.16, .3], colors: ['#bcd0ff', '#ffd0f0', '#ffffff'], speed: [1.2, -17, .8], sway: 0, shape: 'rain', power: .3 }, // моросит
  belt: ['#1b2050', '#ff5ac0'], // траволатор
  cut: { low: '#436571', high: '#4c717c', side: '#6d8398',
    draw(c, { half, edge, tile, rnd }) { // крашеный бетон склада, по краям косая разметка
      c.fillStyle = '#6d8398'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 4; i++) for (const k of [-1, 0]) { c.fillStyle = ['#44666f', '#496c76', '#40616b', '#4b6e79'][(i * 3 - k) % 4]; c.fillRect(k * half, i * tile / 4, half + .01, tile / 4 + .01); } c.fillStyle = 'rgba(16,30,48,.4)'; c.fillRect(-.05, 0, .1, tile); for (let i = 0; i < 4; i++) c.fillRect(-half, i * tile / 4 - .05, half * 2, .1);
      for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? 'rgba(170,205,215,.25)' : 'rgba(20,34,52,.25)'; c.beginPath(); c.arc((rnd() * 2 - 1) * half, rnd() * tile, .05 + rnd() * .08, 0, TAU); c.fill(); }
      for (const k of [-1, 1]) { c.fillStyle = '#ffd84a'; c.fillRect(k * (half - .3) - .3, 0, .6, tile); c.fillStyle = '#2c3a52'; const n = 13; for (let i = 0; i < n; i++) { const y = i / n * tile, h = tile / n * .5, x = k * (half - .3); c.beginPath(); c.moveTo(x - .3, y); c.lineTo(x + .3, y + .35); c.lineTo(x + .3, y + .35 + h); c.lineTo(x - .3, y + h); c.fill(); } }
      c.globalAlpha = .55; c.fillStyle = '#ffd84a'; for (const q of [1.6, 8.1]) { c.beginPath(); for (const [x, y] of [[-1.5, 0], [0, 1.6], [1.5, 0], [1.5, 1.1], [0, 2.7], [-1.5, 1.1]]) c.lineTo(x, y + q); c.fill(); } c.globalAlpha = 1; },
    get curb() { return { step: 2.4, wide: .7, pieces: [pallet()] }; }, get nose() { return new Shape().shape(cone(), { size: .82 }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) { o.add(slab(1.1, 11.4, 1.1), ['#5f74c8', '#a9b8f0'], { at: [k * p, -.4, 0] }); for (let i = 0; i < 4; i++) o.add(slab(1.16, .9, 1.16), i % 2 ? '#26235a' : '#ffd84a', { at: [k * p, .3 + i * .9, 0] }); o.add(ball(.6, 9, 6), '#ffb84a', { at: [k * p, 11.5, 0] }); } o.add(cube(p * 2, 3.3, .4), '#0c6a3c', { at: [0, 8.3, 0] }); for (let i = 0; i < 6; i++) o.add(cube(p * 2 + .8, .28, .9), i % 2 ? '#a9b8f0' : '#8494dc', { at: [0, 10.2 + i * .28, 0] }); return o; } }, // поднятые рольставни
  tube: { skin: 'float fo=n2(vec2(p.x*14.,p.y*.55-time_*1.5))*.65+n2(vec2(p.x*34.,p.y*1.3-time_*2.4))*.35,fk=smoothstep(.56,.72,fo)*smoothstep(.08,.3,u);vec3 fi=.5+.5*cos(6.28*(vec3(0.,.33,.67)+p.x*2.+p.y*.02+fo));c=mix(c,mix(vec3(.75,.88,1.),fi,.3),fk*.62);', // мыльная пена с радужной плёнкой
    low: '#4c68ac', high: '#93b4e6', ring: '#e2f2ff', line: '#86a6dc', glass: '#d8f4ff', out: ['#2a6fd8', '#dcecff'], rib: '#ffd84a', arch: portal(17), gate: bristle },
  sky: { top: '#141a5c', mid: '#3b3aa0', low: '#8a55ae', sun: [-.42, .42, -.8], glow: '#ffe9c8' },
  fog: ['#6a489e', 170, 760], light: { hemi: ['#cdd2ff', '#8a78cc', 1.9], sun: ['#dfe2ff', 2, [-.5, .78, -.52]] }, shade: '#120e38', halo: .75,
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 3.6, tile: 13, base: (x, z) => 1.2 + 1.2 * noise(x * .012 + 5, z * .012),
    paint(x, z, d) { const n = noise(x * .05, z * .05); tone.copy(C('#5c5f9e')).lerp(C('#7a7cc0'), smooth(n, .3, .8)).lerp(C('#474a86'), smooth(noise(x * .1 + 30, z * .1), .6, .85) * .6); return shine(x, z, tone); },
    map: () => picture(512, 512, (c, W, H) => { c.fillStyle = '#e4e6f6'; c.fillRect(0, 0, W, H); let a = 5; const r = () => (a = a * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H, q = 14 + r() * 40; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(130,140,205,.22)'; c.beginPath(); c.ellipse(x + ox, y + oy, q, q * .55, .4, 0, TAU); c.fill(); } } for (let i = 0; i < 1500; i++) { c.fillStyle = i % 3 ? 'rgba(110,116,180,.4)' : 'rgba(255,255,255,.75)'; c.fillRect(r() * W, r() * H, 2, 2); } }, true) },
  road: { ink: '#ffffff', dark: '#26235a', soft: .5,
    get skin() { // фонари и неон отражаются в мокром асфальте
      const t = this_track, n = lampAt(t, 0).n, list = Array.from({ length: n }, (_, i) => { const o = lampAt(t, i), p = t.place(o.s, o.side * (t.edge - 4.5)); return { x: p.x, y: p.y + 22, z: p.z, c: '#ffb050', k: 1.1 }; }); for (const [f, side, c] of NEON) { const p = t.place(f * t.length, side * (t.edge + 6)); list.push({ x: p.x, y: p.y + 13, z: p.z, c, k: 1.5 }); } list.push({ x: 20, y: 32, z: -230, c: '#7a8cff', k: 2.4 }, { x: 64, y: 32, z: -230, c: '#ffcf5a', k: 2 }, { x: WHEEL.x, y: 48, z: WHEEL.z, c: '#ff6ac8', k: 1.8 });
      return wet(list, { sky: '#4a3a98', damp: .3, cover: .47, power: 1 });
    },
    prepare(track) {
      pools.length = 0; const n = lampAt(track, 0).n; for (let i = 0; i < n; i++) { const o = lampAt(track, i), p = track.place(o.s, o.side * (track.edge - 5)); pools.push({ x: p.x, z: p.z, r: 12, k: .62, c: C('#ffb860') }); }
      for (const [f, side, c] of NEON) { const p = track.place(f * track.length, side * (track.edge + 3)); pools.push({ x: p.x, z: p.z, r: 17, k: .62, c: C(c) }); }
    },
    light(s, d) { const p = this_track.place(s, d, 0, spot); return shine(p.x, p.z, tone.setRGB(1.02, 1.02, 1.08), 2.1).clone(); },
    draw(c, { edge, half, tile, rnd }) {
      const blob = (x, y, r, col, k = 1) => { c.fillStyle = col; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
      c.fillStyle = '#8386c6'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 320; i++) { const k = i % 2 ? 1 : -1; blob(k * mix(half, edge, rnd()), rnd() * tile, .06 + rnd() * .12, i % 3 ? 'rgba(96,98,160,.7)' : 'rgba(210,214,255,.7)'); }
      for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { c.strokeStyle = 'rgba(70,72,140,.55)'; c.lineWidth = .09; c.beginPath(); c.moveTo(k * half, i * tile / 4); c.lineTo(k * edge, i * tile / 4); c.stroke(); }
      c.fillStyle = '#464a78'; c.fillRect(-half, 0, half * 2, tile); for (let i = 0; i < 900; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .04 + rnd() * .07, i % 2 ? 'rgba(120,128,200,.5)' : 'rgba(36,38,90,.5)');
      for (let i = 0; i < 26; i++) blob((rnd() * 2 - 1) * (half - 1.6), rnd() * tile, .5 + rnd() * 1.1, 'rgba(38,40,98,.32)', 2.4); // мокрые пятна и блики в них
      for (let i = 0; i < 46; i++) { const x = (rnd() * 2 - 1) * (half - 1), y = rnd() * tile; blob(x, y, .05 + rnd() * .1, ['rgba(190,200,255,.4)', 'rgba(255,190,220,.34)', 'rgba(160,240,255,.34)'][i % 3], 9 + rnd() * 9); }
      for (const k of [-1, 1]) { c.fillStyle = '#ffffff'; c.fillRect(k * (half - .45) - .2, 0, .4, tile); const n = 16; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#ffd02e' : '#33306a'; const y = i / n * tile, h = tile / n; c.beginPath(); c.moveTo(k * half, y); c.lineTo(k * (half + .75), y + h * .6); c.lineTo(k * (half + .75), y + h * 1.6); c.lineTo(k * half, y + h); c.fill(); } }
      c.fillStyle = '#ffd94a'; for (let i = 0; i < 4; i++) c.fillRect(-.2, (i + .25) * tile / 4, .4, tile / 8);
    } },
  curb: { step: 2.6, wide: .9, get pieces() { return [['#e8a80f', '#ffdf4a'], ['#332f6c', '#5c58a8']].map(([a, b]) => new Shape().add(brick(.9, 1.05, 2.6, .22), [a, b])); } },
  spring: { base: '#2b3050', cap: '#e0187c', ink: '#ffec5a' },
  pad: { low: '#e0187c', high: '#ffec5a', rim: '#ffffff' }, ramp: { low: '#4a62a8', high: '#b9bfe0' },
  sign: { post: '#8f97c8', rim: '#ffffff', back: '#1f55f0', ink: '#ffe14a' },
  arch: { back: '#1a3cc0', edge: '#0c1a66', ink: '#ffe14a', check: ['#ffffff', '#26235a'],
    post: k => { const o = new Shape().add(block(3, 1.4, 3, .3), YELLOW); for (let i = 0; i < 9; i++) o.add(slab(1.5, 1.52, 1.5), i % 2 ? '#ffffff' : RED, { at: [0, 1.2 + i * 1.5, 0] }); return o.add(ball(1.2, 12, 8), ['#e8a80f', '#fff08a'], { at: [0, 15.6, 0] }); },
    beam: p => { const o = new Shape().add(cube(p * 1.72 + .6, 4.1, .5), '#0c1a66', { at: [0, 11.9, 0] }); for (const y of [9.7, 14.1]) for (let i = 0; i < 18; i++) o.add(cube(p * 2 / 18, .6, .9), i % 2 ? '#ffffff' : RED, { at: [((i + .5) / 9 - 1) * p, y, 0] }); return o; } },
  mover: () => runner(),
  build,
};
let this_track; { const f = theme.road.prepare; theme.road.prepare = t => { this_track = t; f(t); }; }
export default theme;

/* ---------- беглянка-тележка ---------- */
function runner() {
  const g = new T.Group(), m = new T.MeshLambertMaterial({ vertexColors: true }), b = new T.Mesh(new Shape().shape(cart(RED, 1), { size: .31 }).geometry(), m); b.name = 'cart'; g.add(b);
  return { group: g, pose(d, way, time) { b.rotation.y = PI / 2 * clamp(way / .35, -1, 1); b.position.y = Math.abs(Math.sin(d * 3)) * .08; b.rotation.z = Math.sin(time * 9) * .03 * Math.abs(way); } };
}

/* ---------- округа ---------- */
function build(w) {
  const { land, glow, ground, rnd, track } = w, h = ground.height, { edge, length: L } = track, boards = new Boards(w, 2048, 1368, SIGNS), white = '#e8eaff';
  // Разметка на асфальте: полосы по рельефу одной сеткой
  const lines = new Shape(), mark = (x0, z0, x1, z1, wide = .45, col = white) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 3)), u = -(z1 - z0) / l * wide / 2, v = (x1 - x0) / l * wide / 2, c = C(col), base = lines.p.length / 3;
    for (let i = 0; i <= n; i++) for (const k of [-1, 1]) { const x = mix(x0, x1, i / n) + u * k, z = mix(z0, z1, i / n) + v * k; lines.p.push(x, h(x, z) + .1, z); lines.n.push(0, 1, 0); lines.c.push(c.r, c.g, c.b); }
    for (let i = 0; i < n; i++) { const a = base + i * 2; lines.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  const lit = (a, lamp) => { if (a) glow.put(lamp, { x: a.x, y: a.y, z: a.z, turn: a.lean, size: a.size }); return a; }, local = (a, u, v) => [a.x + (u * Math.cos(a.turn) + v * Math.sin(a.turn)) * a.size, a.z + (v * Math.cos(a.turn) - u * Math.sin(a.turn)) * a.size];

  for (const o of w.taken) if (o.r <= 1) o.r = 2.3; // щиты со стрелками ничем не заслонять

  // Фонари
  const [post, bulb] = lampPost(); for (let i = 0; i < lampAt(track, 0).n; i++) { const o = lampAt(track, i), p = track.place(o.s, o.side * (edge + 2.5)); if (w.near(p.x, p.z) < edge + 2.2) continue; const turn = facing(p.a, o.side), y = h(p.x, p.z) - .2; land.put(post, { x: p.x, y, z: p.z, turn }); glow.put(bulb, { x: p.x, y, z: p.z, turn }); w.taken.push({ x: p.x, z: p.z, r: 1.2 }); w.light(p.x + Math.sin(turn) * 7, y + 22.4, p.z + Math.cos(turn) * 7, 7, '#ffc070'); }

  /* ---------- супермаркет в конце прямой ---------- */
  const mx = 42, mz = -252, shop = new Shape(), pane = new Shape(), W = 156, D = 44, H = 30, my = 1;
  shop.add(slab(W, H, D), ['#3a48b0', '#6f86f0']).add(slab(W + 3, 3, D + 3), ['#ffd02e', '#ffe680'], { at: [0, H, 0] }).add(slab(W + 6, 1.4, D + 14), '#9aa0dc', { at: [0, -.9, 4] });
  for (let i = 0; i < 12; i++) { const x = (i - 5.5) * 12.4; pane.add(slab(10.8, 13, .4), ['#ffb84a', '#fff4c0'], { at: [x, 2, D / 2 + .2] }); for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) pane.add(slab(1.5, 1.6 + (q * 7 + i + r) % 3 * .5, .3), [RED, '#38b0ff', '#4fd070', '#ff8a2e', '#a06aff'][(q + r * 2 + i) % 5], { at: [x + (q - 2) * 1.95, 2.8 + r * 3.8, D / 2 + .5] }); shop.add(slab(1.7, 17, 1.6), '#ffffff', { at: [x - 6.2, 0, D / 2 + .5] }); }
  for (let i = 0; i < 26; i++) pane.add(cube(W / 26, .5, 9), i % 2 ? YELLOW : BLUE, { at: [(i - 12.5) * W / 26, 16.6, D / 2 + 4.2], turn: [.2, 0, 0] }).add(cyl(W / 52, W / 52, .5, 8).translate(0, -.25, 0), i % 2 ? YELLOW : BLUE, { at: [(i - 12.5) * W / 26, 15.6, D / 2 + 8.6], turn: [PI / 2, 0, 0] });
  pane.add(cube(W + 3.4, .7, .5), PINK, { at: [0, H - .7, D / 2 + 1.6] }).add(cube(W + 3.4, .7, .5), '#5ae8ff', { at: [0, H + 3.4, D / 2 + 1.6] });
  shop.add(slab(118, 20, 3), '#141c70', { at: [0, H + 2, D / 2 - 3] }); for (const k of [-1, 1]) shop.add(slab(22, H + 12, D * .8), ['#c8264c', '#ff5a78'], { at: [k * (W / 2 + 8), 0, 0] }).add(slab(24, 2.4, D * .8 + 2), '#ffffff', { at: [k * (W / 2 + 8), H + 12, 0] });
  land.put(shop, { x: mx, y: my, z: mz }); glow.put(pane, { x: mx, y: my, z: mz }); w.spot({ x: mx, z: mz + 4, r: 98, long: 42, power: .5 }); for (let x = -90; x <= 90; x += 9) for (let z = -20; z <= 27; z += 9) w.taken.push({ x: mx + x, z: mz + z, r: 6 });
  boards.add('market', mx, my + H + 12, mz + D / 2 - 1.4, 0, 116); for (const k of [-1, 1]) boards.add(k < 0 ? 'park' : 'half', mx + k * (W / 2 + 8), my + 28, mz + D * .4 + .1, 0, 18); w.light(mx - 40, my + H + 12, mz + D / 2 + 3, 46, '#5a6ae0'); w.light(mx + 40, my + H + 12, mz + D / 2 + 3, 46, '#5a6ae0'); w.light(mx, my + 9, mz + D / 2 + 6, 40, '#8a5a20');

  /* ---------- над дорогой ---------- */
  const P = edge + 3.4, legs = (o, y, make) => { for (const k of [-1, 1]) make(o, k * P, y); return o; }, mind = (f, r = 1.6, d = P) => { for (const k of [-1, 1]) { const p = track.place(f * L, k * d); w.taken.push({ x: p.x, z: p.z, r }); w.spot({ x: p.x, z: p.z, r: 3.4 }); } };
  const board = (name, f, y, wide, back = '#26235a') => { const p = track.at(f * L), t = -p.a; for (const k of [1, -1]) boards.add(name, p.x + Math.sin(t) * .5 * k, p.y + y, p.z + Math.cos(t) * .5 * k, k > 0 ? t : t + PI, wide); };
  { // «Скидки» с флажками
    const o = new Shape(), f = .052; legs(o, 0, (o, x) => { for (let i = 0; i < 8; i++) o.add(cyl(.8, .8, 2.1, 10), i % 2 ? '#ffffff' : BLUE, { at: [x, i * 2 - 1, 0] }); o.add(ball(1.3, 10, 7), YELLOW, { at: [x, 15.8, 0] }); }); o.add(cube(P * 2, .8, .8), STEEL[1], { at: [0, 10.2, 0] }).add(cube(P * 2, .8, .8), STEEL[1], { at: [0, 17.6, 0] }).add(cube(26, 7.8, .7), '#7a0c2c', { at: [0, 13.9, 0] });
    for (let i = 0; i < 16; i++) o.add(cut([[-.9, 0], [.9, 0], [0, -1.7]], .1), [RED, YELLOW, BLUE, MINT][i % 4], { at: [(i - 7.5) * 2.1, 9.8, 0] }); over(w, o, f); mind(f); board('sale', f, 13.9, 25); const p = track.at(f * L); w.light(p.x, p.y + 14, p.z, 17, '#8a1a3a');
  }
  { // поезд тележек по мосту
    const f = .238, o = new Shape(); legs(o, 0, (o, x) => { for (const z of [-4, 4]) o.add(cyl(.7, .7, 11, 8), STEEL, { at: [x, -1, z] }); }); for (const z of [-4.2, 4.2]) o.add(cube(P * 2 + 9, 1.2, .8), YELLOW, { at: [0, 10, z] }).add(cube(P * 2 + 9, .5, .5), white, { at: [0, 12.4, z] }); for (let i = 0; i < 22; i++) o.add(cube(1.2, .3, 8.4), i % 2 ? '#6a6fb4' : '#8a90d0', { at: [(i - 10.5) * 2, 9.9, 0] });
    const c = [cart(RED), cart(BLUE), cart(YELLOW)]; for (let i = 0; i < 8; i++) o.shape(c[i % 3], { at: [15 - i * 4.4, 10.1, 0], turn: [0, PI / 2, 0], size: .85 }); over(w, o, f); mind(f, 5);
  }
  { // шлагбаум поднят двумя руками навстречу
    const o = new Shape(), f = .492; for (const k of [-1, 1]) { o.add(block(2.8, 5.4, 3.4, .5), [BLUE, '#8fc0ff'], { at: [k * P, 0, 0] }); const a = [k * P, 5, 0], b = [k * 1.4, 15.5, 0]; for (let i = 0; i < 9; i++) { const q = t => a.map((v, j) => mix(v, b[j], t)); rod(o, q(i / 9), q((i + 1) / 9), 1.2, i % 2 ? '#ffffff' : RED, .8); } o.add(ball(1.5, 10, 7), YELLOW, { at: a }); } over(w, o, f); mind(f, 2.2);
    const s = new Shape().add(ball(.9, 8, 6), '#ff5a5a', { at: [-1.4, 16.2, 0] }).add(ball(.9, 8, 6), '#ff5a5a', { at: [1.4, 16.2, 0] }); over(w, s, f, { to: glow }); const p = track.at(f * L); w.light(p.x, p.y + 16, p.z, 7, '#c03a3a');
  }
  { // автомойка: труба, вокруг неё крутятся щётки, всё в пене
    const q = track.tubes[0], real = Object.getPrototypeOf(track), s0 = q.s + BEND, s1 = q.s + q.len - BEND, calm = w.calm, brush = new Shape().add(cyl(.5, .5, 13.4, 6), STEEL[1]).add(ball(.9, 8, 6), YELLOW, { at: [0, 13.4, 0] }); for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) brush.add(cube(.8, 1.32, 2.3), WASH[(i + (j >> 1)) % 3], { at: [Math.sin(j / 10 * TAU) * 1.55, .9 + i * 1.32, Math.cos(j / 10 * TAU) * 1.55], turn: [0, j / 10 * TAU, 0] });
    const spin = [], M = new T.Matrix4(); for (let s = s0 + 5, i = 0; s < s1 - 2; s += 13, i++) for (const k of [-1, 1]) { const p = track.place(s + (k > 0 ? 6 : 0), k * 0), a = p.a, x = p.x + Math.cos(a) * k * 10.6, z = p.z + Math.sin(a) * k * 10.6; spin.push([x, h(x, z), z, k]); w.taken.push({ x, z, r: 3 }); w.spot({ x, z, r: 3.6 }); }
    const bm = w.own(new T.InstancedMesh(brush.geometry(), w.solid, spin.length), t => { spin.forEach(([x, y, z, k], i) => { M.makeRotationY(k * t * (calm ? .5 : 3)); M.setPosition(x, y, z); bm.setMatrixAt(i, M); }); bm.instanceMatrix.needsUpdate = true; }); bm.name = 'brush'; bm.frustumCulled = false;
    // Пена: шапками на трубе и сугробами по бокам
    const foam = new Shape(), lump = new Shape(); for (const [x, y, z, r] of [[0, .3, 0, 1.7], [1.8, .1, .6, 1.2], [-1.6, .2, .3, 1.4], [.3, 1.3, .3, 1.2], [.2, .1, 1.7, 1], [-.4, .1, -1.6, 1.1]]) lump.add(ball(r, 9, 6), ['#a9c8f4', '#ffffff'], { at: [x, y, z] });
    for (let s = s0 + 2, i = 0; s < s1 - 1; s += 4.2, i++) { const d = Math.PI * TUBE + (Math.sin(i * 2.7) * 4.4), z = .8 + i * 7 % 5 * .13, p = real.place(s, d, -.5 - 1.35 * z); foam.shape(lump, { at: [p.x, p.y, p.z], turn: [0, i * 1.7, 0], size: z }); for (const k of [-1, 1]) { const g = track.at(s), far = k * (8.6 + (i * 5 + k) % 4 * 1.7 + (i % 3 === 0 ? 4 : 0)), x = g.x + Math.cos(g.a) * far, z = g.z + Math.sin(g.a) * far; foam.shape(lump, { at: [x, h(x, z), z], turn: [0, i * 2.3 + k, 0], size: 1 + (i * 3 + k + 1) % 4 * .22 }); } }
    w.own(new T.Mesh(foam.geometry(), w.solid)).name = 'foam';
    // Пузыри поднимаются над трубой
    const one = new T.IcosahedronGeometry(1, 2), pop = w.own(new T.InstancedMesh(one, new T.MeshLambertMaterial({ color: '#d8f2ff', emissive: '#5a7ac0', transparent: true, opacity: .42, depthWrite: false }), 40), t => { for (let i = 0; i < 40; i++) { const s = mix(s0, s1, (i * .618) % 1), k = i % 2 ? 1 : -1, p = track.at(s), far = k * (8.5 + i * 7 % 6), u = ((calm ? 0 : t) * .07 + i * .137) % 1, size = (.4 + i % 5 * .16) * smooth(u, 0, .1) * (1 - smooth(u, .93, 1)); M.makeScale(size, size, size); M.setPosition(p.x + Math.cos(p.a) * far + Math.sin(u * 14 + i) * 1.3, p.y + u * 24, p.z + Math.sin(p.a) * far + Math.cos(u * 11 + i) * 1.3); pop.setMatrixAt(i, M); } pop.instanceMatrix.needsUpdate = true; }); pop.name = 'bubbles'; pop.renderOrder = 4; pop.frustumCulled = false;
    for (const [s, k] of [[q.s - 1.5, 1], [q.s + q.len + 1.5, -1]]) { const p = track.at(s), t = -p.a + (k > 0 ? 0 : PI); boards.add('wash', p.x + Math.sin(t) * 1.4, p.y + 22.6, p.z + Math.cos(t) * 1.4, t, 25); land.put(new Shape().add(cube(26, 7, .6), '#0c3a80', { at: [0, 22.6, 1] }).add(cube(1, 5, 1), '#0c3a80', { at: [-8, 19, .6] }).add(cube(1, 5, 1), '#0c3a80', { at: [8, 19, .6] }), { x: p.x, y: p.y, z: p.z, turn: t }); w.light(p.x, p.y + 22, p.z, 18, '#1a5a8a'); }
  }
  { // срезки: первая под навесом склада тележек, вторая между стеллажами
    const [carts1, racks] = track.lanes.slice(1), on = (b, t, d = 0, up = 0) => track.place(b.s + b.len * t, d, up, {}, b.i), claim = (p, r) => w.taken.push({ x: p.x, z: p.z, r }), D = 12, UP = 10.4, t0 = .3, t1 = .72, mid = on(carts1, .5), by = [mid.x, mid.z];
    const list = steps(carts1.s + carts1.len * t0, carts1.s + carts1.len * t1, 3.5), prof = Array.from({ length: 9 }, (_, i) => { const q = i / 8 * 2 - 1; return [q * (D + 1.4), UP + 2.2 * (1 - q * q)]; }), g = ribbon(track, list, prof.map(([d, up]) => ({ d, up, c: s => Math.floor((s - list[0]) / 7.2) % 2 ? '#3f7fd8' : '#dfe8ff' })), { lane: carts1.i }), roof = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: '#2a3a78' })); roof.name = 'roof'; w.own(roof);
    const n = Math.round(carts1.own * (t1 - t0) / 8), frame = new Shape(), lamp = new Shape().add(cube(6, .3, .7), '#fff6d0', { at: [0, UP + 1.3, 0] }); for (const k of [-1, 1]) frame.add(cyl(.45, .45, UP + .8, 8), STEEL, { at: [k * D, -.6, 0] }).add(cyl(.8, .8, 1.6, 8), YELLOW, { at: [k * D, -.5, 0] }); frame.add(cube(D * 2, .4, .4), STEEL[1], { at: [0, UP + .1, 0] });
    const line = [cart(RED), cart(BLUE), cart(YELLOW)], nest = line.map(c => { const o = new Shape(); for (let i = 0; i < 2; i++) o.shape(c, { at: [0, 0, 1.6 - i * 3.6] }); return soft(o, .15); }); for (let i = 0; i <= n; i++) { const p = on(carts1, mix(t0, t1, i / n)); land.put(frame, { x: p.x, y: p.y, z: p.z, turn: -p.a }); glow.put(lamp, { x: p.x, y: p.y, z: p.z, turn: -p.a }); if (i % 2) w.light(p.x, p.y + UP + 1, p.z, 7, '#6a5a3a'); if (i && i < n) for (const k of [-1, 1]) { const q = on(carts1, mix(t0, t1, (i + .5) / n), k * 10.2); if (w.near(q.x, q.z) > edge + 2.4) land.put(nest[(i + (k > 0 ? 1 : 0)) % 3], { x: q.x, y: h(q.x, q.z), z: q.z, turn: -q.a + PI - k * .08, size: .6 }); } }
    for (let t = t0; t < t1 + .01; t += .03) for (const d of [-9, 0, 9]) claim(on(carts1, t, d), 5.5);
    const shelves = [rack(['#c89468', '#7f9ae0', '#d9a878']), rack(['#d9a878', '#c97a94', '#7fc0b0'])], m = Math.round(racks.own * .62 / 14.5); for (let i = 0; i < m; i++) for (const k of [-1, 1]) { const t = mix(.24, .86, (i + .5) / m), p = on(racks, t, k * (racks.edge + 5)); if (w.near(p.x, p.z) < edge + 3.2) continue; land.put(shelves[(i + (k > 0 ? 1 : 0)) % 2], { x: p.x, y: h(p.x, p.z), z: p.z, turn: facing(p.a, k) }); for (const v of [-4.5, 0, 4.5]) claim({ x: p.x + Math.sin(p.a) * v, z: p.z - Math.cos(p.a) * v }, 3); w.spot({ x: p.x, z: p.z, r: 4.6, long: 8, turn: -p.a }); }
    const tie = new Shape().add(cube(24, .7, .7), '#5f74c8', { at: [0, 12.4, 0] }); for (const k of [-1, 1]) tie.add(slab(.6, 12.6, .6), '#5f74c8', { at: [k * 11.8, -.4, 0] }); for (const t of [.5]) { const p = on(racks, t); land.put(tie, { x: p.x, y: p.y, z: p.z, turn: -p.a }); }
  }
  { // заправка: дорога идёт под её крышей
    const f = .622, R = edge + 9, o = new Shape(), g = new Shape(); o.add(block(R * 2, 3, 34, .6), ['#c01440', '#ff4a68'], { at: [0, 12.4, 0] }).add(cube(R * 2 + .3, .9, 34.3), '#ffffff', { at: [0, 13.4, 0] }).add(cube(R * 2 - 1, .3, 33), '#d8dcff', { at: [0, 12.3, 0] }); for (const x of [-15, -5, 5, 15]) for (const z of [-11, 0, 11]) g.add(cube(4.6, .2, 3), '#fff4c8', { at: [x, 12.1, z] }); for (const k of [-1, 1]) g.add(cube(R * 2, .5, .4), YELLOW, { at: [0, 12.6, k * 17.1] });
    const p = over(w, o, f); over(w, g, f, { to: glow }); const t = -p.a, [pmp, face] = pump(), leg = new Shape().add(cyl(1, 1, 15, 10), STEEL).add(cyl(1.5, 1.5, 1.4, 10), YELLOW);
    for (const k of [-1, 1]) for (const v of [-11, 0, 11]) { const q = track.place(f * L + v, k * (edge + 3.6)), y = h(q.x, q.z); if (v && w.near(q.x, q.z) > edge + 1.6) { land.put(leg, { x: q.x, y: y - 1.6, z: q.z }); w.taken.push({ x: q.x, z: q.z, r: 1.6 }); } const e = track.place(f * L + v * .55, k * (edge + 5.4)); if (v || k > 0) { const a = w.set(pmp, e.x, e.z, { r: 2.6, turn: -e.a, shade: 4.4, sink: .2, size: .95 }); if (a) glow.put(face, { ...a, turn: -e.a, size: .95 }); } }
    for (const k of [1, -1]) boards.add('fuel', p.x + Math.sin(t) * 17.4 * k, p.y + 18.4, p.z + Math.cos(t) * 17.4 * k, k > 0 ? t : t + PI, 26); const plate = new Shape(); for (const k of [-1, 1]) plate.add(cube(27, 7.4, .5), '#a01038', { at: [0, 18.4, k * 17] }); land.put(plate, { x: p.x, y: p.y, z: p.z, turn: t }); w.light(p.x, p.y + 11, p.z, 26, '#7a5a30');
    const kiosk = new Shape().add(slab(34, 13, 16), ['#e8ecff', '#ffffff']).add(slab(36, 2.4, 18), RED, { at: [0, 13, 0] }), kg = new Shape(); for (let i = 0; i < 5; i++) kg.add(slab(5.4, 7.4, .3), ['#ffb84a', '#fff4c0'], { at: [(i - 2) * 6.4, 2, 8.1] }); const q = track.place(f * L, -(edge + 32)); lit(plant(w, kiosk, q.x, q.z, { turn: facing(q.a, -1), wide: 36, long: 18, high: 15, flat: true }), kg);
    const s = track.place(.584 * L, -(edge + 7)), sy = h(s.x, s.z), st = -s.a + .25; if (!w.blocks(s.x, s.z, 3, 20)) { land.put(new Shape().add(slab(11, 21, 1.6), ['#c01440', '#ff4a68'], { at: [0, -.5, 0] }), { x: s.x, y: sy, z: s.z, turn: st }); boards.add('price', s.x + Math.sin(st) * .9, sy + 12.5, s.z + Math.cos(st) * .9, st, 10); w.taken.push({ x: s.x, z: s.z, r: 6 }); }
  }

  /* ---------- щиты у дороги: видно, что впереди ---------- */
  const bill = (name, f, side, wide, tall, up, d = 8) => { const p = track.place(f * L, side * (edge + d)), t = -p.a - side * .35, y = h(p.x, p.z), ratio = SIGNS[name][3] / SIGNS[name][2], o = new Shape(); if (w.near(p.x, p.z) < edge + wide / 2 * .9 || w.blocks(p.x, p.z, 2, up + tall)) return; for (const k of [-1, 1]) o.add(cyl(.55, .55, up + wide * ratio, 7), STEEL, { at: [k * wide * .34, -.5, -.6] }); o.add(cube(wide + 1, wide * ratio + 1, .8), '#4a48a4', { at: [0, up + wide * ratio / 2, -.3] }); land.put(o, { x: p.x, y, z: p.z, turn: t }); boards.add(name, p.x + Math.sin(t) * .3, y + up + wide * ratio / 2, p.z + Math.cos(t) * .3, t, wide); w.taken.push({ x: p.x, z: p.z, r: wide * .45 }); w.light(p.x, y + up + 4, p.z, wide * .7, '#5a2050'); };
  bill('half', .128, 1, 13, 13, 5, 10); bill('hours', .158, -1, 26, 8, 8, 14); bill('fresh', .318, -1, 14, 14, 5, 10); bill('sale', .56, -1, 24, 7, 7, 13); bill('half', .7, -1, 13, 13, 5, 10); bill('hours', .915, 1, 26, 8, 7, 14); bill('fresh', .95, 1, 13, 13, 5, 10);

  wheel(WHEEL.x, WHEEL.z); blimp(); searchlights(); dancers();
  // Колесо обозрения с огнями: его видно с любого места круга
  function wheel(x, z) {
    const y = h(x, z), R = 36, H = 44, turn = 1.15, o = new Shape(), frame = new Shape(), bulbs = new Shape(), n = 12; for (const c of [-6, 6]) { for (const k of [-1, 1]) rod(o, [k * 20, -1, c], [0, H, c * .55], 2, ['#5a5fb8', '#b9c0ff']); o.add(cube(26, 1.2, 1.2), '#8a90d8', { at: [0, 16, c * .85] }); } o.add(cyl(2.4, 2.4, 12, 14).translate(0, -6, 0), YELLOW, { at: [0, H, 0], turn: [PI / 2, 0, 0] }).add(slab(48, 1.6, 20), ['#c01440', '#ff4a68'], { at: [0, 0, 0] });
    if (!w.set(o, x, z, { r: 21, turn, shade: 30, force: true })) return; for (const c of [-3.6, 3.6]) { frame.add(ring(R, .55, 6, 48), '#c9d0ff', { at: [0, 0, c] }).add(ring(R * .62, .35, 5, 36), '#8a90d8', { at: [0, 0, c] }); for (let i = 0; i < n; i++) { const a = i / n * TAU; rod(frame, [0, 0, c], [Math.cos(a) * R, Math.sin(a) * R, c], .5, '#9aa2ec'); } }
    for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; for (const c of [-4.3, 4.3]) bulbs.add(ball(.62, 6, 5), ['#ff5ac0', '#ffe05a', '#5ae8ff'][i % 3], { at: [Math.cos(a) * R, Math.sin(a) * R, c] }); } for (let i = 0; i < n; i++) { const a = i / n * TAU; for (let j = 2; j < 9; j++) for (const c of [-4.1, 4.1]) bulbs.add(ball(.42, 5, 4), j % 2 ? '#fff2b0' : '#ff8ad8', { at: [Math.cos(a) * R * j / 9, Math.sin(a) * R * j / 9, c] }); }
    const hub = new T.Group(); hub.position.set(x, y + H, z); hub.rotation.y = turn; w.group.add(hub); const rim = new T.Mesh(frame.geometry(), w.solid), dots = new T.Mesh(bulbs.geometry(), new T.MeshBasicMaterial({ vertexColors: true })); rim.name = dots.name = 'wheel'; hub.add(rim, dots);
    const pod = new Shape().add(lathe([[0, -7], [3, -6.6], [3.9, -4.6], [3.6, -3.4]], 14), ['#d8dcff', '#ffffff']).add(lathe([[4.4, -.6], [3.4, .6], [0, 1.4]], 14), '#ffffff').add(cyl(.2, .2, 6.6, 5), '#c9d0ff', { at: [0, -6, 0] }), pods = new T.InstancedMesh(pod.geometry(), w.solid, n), M = new T.Matrix4(); for (let i = 0; i < n; i++) pods.setColorAt(i, C([RED, YELLOW, '#5ae8ff', PINK, MINT, '#ff9a3a'][i % 6])); pods.name = 'pods'; pods.frustumCulled = false; hub.add(pods);
    w.tick(t => { const a = t * (w.calm ? .03 : .11); rim.rotation.z = dots.rotation.z = a; for (let i = 0; i < n; i++) { const q = a + (i + .5) / n * TAU; M.makeTranslation(Math.cos(q) * R, Math.sin(q) * R - .5, 0); pods.setMatrixAt(i, M); } pods.instanceMatrix.needsUpdate = true; }); w.light(x, y + H, z, 60, '#4a1a5a');
  }
  // Дирижабль-хот-дог кружит над парковкой
  function blimp() {
    const o = new Shape().add(ball(8, 22, 14), ['#c9803a', '#ffcf8a'], { size: [.78, .72, 2.3] }).add(ball(5.2, 18, 12), ['#a83224', '#ff6a4a'], { at: [0, 3.6, 0], size: [.7, .8, 4] }).add(pipe(Array.from({ length: 17 }, (_, i) => [Math.sin(i * 1.7) * 2, 7.6 - Math.abs(i - 8) ** 2 * .045, (i - 8) * 2]), .75, 64, 7), '#ffd84a').add(block(4, 3, 9, 1), ['#3a48b0', '#8fa4ff'], { at: [0, -8.6, 0] }), g = new Shape(); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) g.add(cube(.2, 1.2, 1.4), '#fff2a8', { at: [k * 2.05, -7, (i - 1.5) * 2] }); g.add(ball(.8, 8, 6), '#ff4a6a', { at: [0, -9.2, 0] }); for (const k of [-1, 1]) o.add(slab(.5, 7, 5), RED, { at: [k * 3, -1, -15], turn: [0, 0, -k * .8] });
    const body = new T.Group(); body.add(new T.Mesh(o.geometry(), w.solid), new T.Mesh(g.geometry(), new T.MeshBasicMaterial({ vertexColors: true }))); body.scale.setScalar(1.5); w.group.add(body); for (const m of body.children) m.name = 'blimp'; w.tick(t => { const a = t * (w.calm ? .015 : .05) + 2.6; body.position.set(110 + Math.cos(a) * 130, 84 + Math.sin(t * .4) * 3, -30 + Math.sin(a) * 120); body.rotation.set(0, -a, Math.sin(t * .5) * .05); });
  }
  // Прожекторы на крыше супермаркета
  function searchlights() { for (const [X, c, v] of [[-20, '#8fb4ff', 1], [104, '#ff9ade', -1]]) { const b = w.own(beam([X, 32, -262], [X, 260, -262], [2.5, 17], c, .5), t => { const q = (w.calm ? .3 : 1) * t * .22 * v; b.quaternion.setFromEuler(new T.Euler(PI + .34 + Math.sin(q) * .2, 0, Math.sin(q * 1.3 + X) * .42)); }); } }
  // Надувные человечки машут руками
  function dancers() {
    const list = []; for (const [f, side] of [[.125, 1], [.27, -1], [.455, 1], [.53, -1], [.6, -1], [.66, 1], [.94, -1]]) for (const d of [5, 8, 11]) { const p = track.place(f * L, side * (edge + d)); if (w.near(p.x, p.z) > edge + 3 && !w.blocks(p.x, p.z, 2, 20) && w.set(new Shape().add(cyl(2, 1.6, 2, 14), ['#2a2752', '#5c58a8']), p.x, p.z, { r: 2.4, shade: 4 })) { list.push({ x: p.x, y: h(p.x, p.z) + 1.6, z: p.z, turn: facing(p.a, side) }); break; } } const n = list.length, S = 11; if (!n) return;
    const seg = new T.InstancedMesh(cyl(1, .97, 1, 12, true), w.lam({ side: T.DoubleSide }), n * (S + 8)), hd = new Shape().add(ball(1.75, 16, 11), '#ffffff', { size: [1, 1.15, 1] }), faces = new Shape(); for (const k of [-1, 1]) faces.add(ball(.42, 8, 6), '#ffffff', { at: [k * .65, .45, 1.45] }).add(ball(.24, 7, 5), '#1c1838', { at: [k * .65, .45, 1.78] }); faces.add(ring(.7, .16, 5, 10, PI), '#1c1838', { at: [0, -.2, 1.62], turn: [0, 0, PI] });
    const head = new T.InstancedMesh(hd.geometry(), w.solid, n), face = new T.InstancedMesh(faces.geometry(), w.solid, n), a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), M = new T.Matrix4(), e = new T.Euler(), tint = ['#ff5a4a', '#ffd23f', '#38d8c0', '#ff6ac8', '#5a9aff', '#9adf4a', '#ff9a3a'];
    list.forEach((o, i) => { for (let j = 0; j < S + 8; j++) seg.setColorAt(i * (S + 8) + j, C(tint[i % 7])); head.setColorAt(i, C(tint[i % 7])); }); for (const m of [seg, head, face]) { m.name = 'dancer'; m.frustumCulled = false; w.own(m); }
    const put = (at, r) => { s.subVectors(b, a); const l = s.length(); q.setFromUnitVectors(up, s.divideScalar(l)); M.compose(a, q, s.set(r, l * 1.08, r)); seg.setMatrixAt(at, M); };
    w.tick(time => { const t = w.calm ? time * .3 : time; list.forEach((o, i) => { const c = Math.cos(o.turn), k = Math.sin(o.turn), sway = u => [Math.sin(t * 2.3 + i * 2 - u * 2.6) * 3.4 * u * u, 15.5 * u - 1.2 * u * u * (1 + Math.sin(t * 4.6 + i)), Math.sin(t * 1.7 + i - u * 2) * 2 * u * u], at = ([X, Y, Z], v) => v.set(o.x + X * c + Z * k, o.y + Y, o.z - X * k + Z * c); let p = i * (S + 8);
      for (let j = 0; j < S; j++) { at(sway(j / S), a); at(sway((j + 1) / S), b); put(p++, 1.5); } const [sx, sy, sz] = sway(.72); for (const g of [-1, 1]) for (let j = 0; j < 4; j++) { const arm = u => [sx + g * (1 + 6.4 * u), sy + Math.sin(t * 5.2 + g + i - u * 2.4) * 3.8 * u, sz]; at(arm(j / 4), a); at(arm((j + 1) / 4), b); put(p++, .62); }
      at(sway(1), a); a.y += .9; q.setFromEuler(e.set(Math.sin(t * 1.7 + i) * .25, o.turn, -Math.cos(t * 2.3 + i * 2 - 2.6) * .35, 'YXZ')); M.compose(a, q, s.set(1, 1, 1)); head.setMatrixAt(i, M); face.setMatrixAt(i, M); }); for (const m of [seg, head, face]) m.instanceMatrix.needsUpdate = true; });
  }

  /* ---------- вещи по местам ---------- */
  const carts = [cart(RED), cart(BLUE), cart(YELLOW), cart(MINT), cart(RED, 1), cart(YELLOW, 1)], [roof, tube] = shelter(), row = new Shape(), row2 = new Shape(); for (let i = 0; i < 4; i++) { row.shape(carts[0], { at: [0, 0, 5.8 - i * 3.6] }); row2.shape(carts[1], { at: [0, 0, 5.8 - i * 3.6] }); }
  const shed = (f, side, d = 11) => { const p = track.place(f * L, side * (edge + d)), a = lit(plant(w, roof, p.x, p.z, { turn: facing(p.a, side), wide: 27, long: 14, high: 9, flat: true, sink: .5 }), tube); if (a) for (const u of [-8, 0, 8]) { const [x, z] = local(a, u, 0); land.put(carts[(u + 8) / 8 + (side > 0 ? 0 : 1)], { x, y: a.y + .5, z, turn: a.turn, size: .82 }); } return a; };
  shed(.022, 1); shed(.074, 1); shed(.985, 1); shed(.205, -1, 13); shed(.87, 1); shed(.925, 1);
  const cars = [['#ff4a5e', 0], ['#2f8bff', 0], [YELLOW, 2], ['#ffffff', 1], ['#28c99a', 0], ['#ff8a2e', 1], ['#a46aff', 0], ['#ff7ac0', 0]].map(([c, k]) => car(c, k));
  let pick = 0; const autos = (f0, f1, side, d, high = 9, step = 15) => roadside(w, f0, f1, side, d + 13, step, (x, z, t, i, s0) => { // d: сколько от бортика до бампера
    const c = Math.cos(t), s = Math.sin(t), q = (u, v) => [x + u * c + v * s, z - u * s + v * c]; if (w.near(x, z) < edge + d + 11) return;
    if (track.curve(s0) * side < 1 / 95) for (const u of [-7.4, 7.4]) { const a = q(u, -13), b = q(u, 13); if (w.near(...b) > edge + 1.6 && w.near(...a) > edge + 2 && w.inside(...a, 2)) mark(...a, ...b); } if (rnd() < .14) return;
    const [body, lamps] = cars[pick++ % cars.length], a = lit(plant(w, body, x, z, { turn: t + (rnd() < .22 ? PI : 0) + (rnd() - .5) * .06, wide: 11.4, long: 25.6, high }), lamps); if (a && Math.cos(a.turn - t) > 0) for (const u of [-3.7, 3.7]) { const [X, Z] = local(a, u, 12.8); w.light(X, a.y + 4.1, Z, 4.6, '#d8b070'); }
  });
  const stack = (o, wide, long, high) => (f, side, d, size = 1, tw = 0) => { const p = track.place(f * L, side * (edge + d)); return plant(w, o, p.x, p.z, { turn: facing(p.a, side) + tw, wide, long, high, size, flat: true }); };

  // Рынок: .28 – .42
  const kinds = ['tomato', 'cabbage', 'orange', 'melon', 'plum', 'lemon'].map(k => crate(k)), heap = kinds.map((k, i) => new Shape().shape(k, { at: [-4.9, 0, 0] }).shape(kinds[(i + 1) % 6], { at: [4.9, 0, 0], turn: [0, PI / 2, 0] }).shape(kinds[(i + 2) % 6], { at: [0, 5.6, 0], turn: [0, .2, 0], size: .95 })), tents = [stall(RED, '#ffffff'), stall('#18b87c', '#fff6c8'), stall(BLUE, '#ffffff')];
  // Встаёт на первое свободное расстояние от бортика: где щит со стрелкой, там чуть дальше
  const nearest = (x, z, t, o, opt, shifts = [0, 2.4, 4.8, 8]) => { for (const q of shifts) { const a = plant(w, o, x - Math.sin(t) * q, z - Math.cos(t) * q, { turn: t, flat: true, ...opt }); if (a) return a; } return null; };
  for (const o of heap) soft(o, .2); for (const side of [-1, 1]) roadside(w, .285, .49, side, 7.4, 20.5, (x, z, t, i) => i % 3 === 1 ? nearest(x, z, t, tents[(i + (side > 0 ? 1 : 0)) % 3], { wide: 19, long: 10, high: 11 }) : nearest(x, z, t, heap[(i * 2 + (side > 0 ? 3 : 0)) % 6], { wide: 19, long: 9.4, high: 11 }));
  for (const side of [-1, 1]) roadside(w, .28, .425, side, 5.6, 11, (x, z, t, i) => nearest(x, z, t, kinds[(i + 1 + side) % 6], { wide: 9, long: 9, high: 6.5, size: .78 }));
  // Банки, коробки, пакеты: .67 – .83
  const looks = [['#ff3d58', '#ffffff'], ['#2f8bff', YELLOW], ['#28c99a', '#ffffff'], [YELLOW, '#ff3d58'], ['#a46aff', '#ffffff']], tins = [cans(4, looks), cans(3, looks.slice(1)), cans(4, looks.slice(2))], milk = [carton(BLUE, RED), carton('#28c99a', YELLOW), carton(PINK, BLUE)], pack = boxes(), trio = new Shape().shape(milk[0], { at: [-7.6, 0, 0], turn: [0, .15, 0] }).shape(milk[1]).shape(milk[2], { at: [7.6, 0, 0], turn: [0, -.2, 0] });
  for (const side of [-1, 1]) roadside(w, .665, .84, side, 6, 23, (x, z, t, i) => { const m = (i + (side > 0 ? 1 : 0)) % 3; nearest(x, z, t, m === 0 ? tins[i % 3] : m === 1 ? trio : pack, { wide: m === 1 ? 23 : m ? 17 : 20, long: 8, high: m === 0 ? 21 : 14 }) ?? nearest(x, z, t, tins[1], { wide: 15.5, long: 6, high: 16, size: .8 }); });
  for (const f of [.175, .235, .505, .545]) stack(tins[1], 15.5, 5.4, 16.6)(f, f > .5 ? 1 : -1, 6);
  // Тележки рядами
  for (const [f, side, d, o] of [[.183, -1, 19, row], [.192, -1, 19, row2], [.201, -1, 19, row], [.222, -1, 19, row2], [.2305, -1, 19, row], [.2475, -1, 19, row2], [.256, -1, 19, row], [.12, -1, 17, row], [.5, -1, 16, row2], [.508, -1, 16, row], [.57, 1, 18, row]]) stack(o, 8, 24, 9)(f, side, d);
  for (const side of [-1, 1]) roadside(w, .49, .99, side, 9.4, 37, (x, z, t, i) => plant(w, carts[(i + side + 6) % 6], x, z, { turn: t + rnd() * 2 - 1, wide: 8, long: 14, high: 10 }));
  // Машины: первый ряд у дороги, второй и третий за ним
  for (const d of [3, 32, 60]) { autos(-.075, .165, -1, d); autos(-.08, .15, 1, d); autos(.16, .29, 1, d); autos(.29, .43, -1, d + 11); autos(.29, .42, 1, d + 11); autos(.43, .58, 1, d); autos(.49, .6, -1, d); autos(.6, .68, -1, d + 20); autos(.6, .67, 1, d + 5); autos(.67, .93, -1, d + (d < 4 ? 14 : 14)); autos(.67, .93, 1, d + (d < 4 ? 11 : 11)); }

  // Мелочь: конусы, кусты, деревца в кадках
  const kegel = cone(), green = bush(), young = tree(); for (const [f0, f1, side] of [[.49, .53, 1], [.49, .52, -1], [.575, .605, 1], [.64, .665, -1], [.088, .12, 1], [.088, .12, -1], [.9, .915, 1], [.9, .915, -1]]) roadside(w, f0, f1, side, 2.9, 5.5, (x, z, t) => w.set(kegel, x, z, { r: .9, turn: t, shade: 1.9 }));
  w.scatter(130, { r: 3.6, high: 4, from: 0, to: 44, tries: 8 }, (x, z) => { const size = .8 + rnd() * .4; w.set(green, x, z, { r: 4.6 * size, turn: rnd() * TAU, size, shade: 4.4 }); }); w.scatter(46, { r: 3.6, high: 19, from: 1, to: 60, tries: 10 }, (x, z) => w.set(young, x, z, { r: 3.6, high: 19, turn: rnd() * TAU, size: .9 + rnd() * .5, shade: 6 }));

  // Город вокруг: дома с окнами, одной сеткой на стены и одной на окна
  const wall = new Land(w.solid, 'town', 1e5), eyes = new Land(new T.MeshBasicMaterial({ vertexColors: true }), 'town', 1e5), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const houses = [['#3c3f98', '#7a6cd0'], ['#54409a', '#a86cc8'], ['#2f4aa0', '#6a8ee0']].map(([a, b], n) => { const o = new Shape(), g = new Shape(), wd = [34, 26, 42][n], hh = [64, 92, 48][n], cols = [5, 4, 6][n], rows = [8, 11, 5][n]; o.add(slab(wd, hh, 24), [a, b]).add(slab(wd * .5, 7, 12), b, { at: [0, hh, 0] }); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = (i * 7 + j * 5 + n * 3 + i * j) % 5; if (k < 2) continue; g.add(new T.PlaneGeometry(3.6, 4.4), ['#ffd98a', '#8fd4ff', '#ffb0d8'][k - 2], { at: [((i + .5) / cols - .5) * wd * .9, 6 + (j + .5) / rows * (hh - 9), 12.1] }); } return [o, g]; });
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, r = 1 / Math.max(Math.abs(Math.cos(a)) / ((X1 - X0) / 2 + 24), Math.abs(Math.sin(a)) / ((Z1 - Z0) / 2 + 24)) + (i * 7 % 3) * 16, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, [o, g] = houses[i * 5 % 3], at = { x, y: -2 - (i * 11 % 4) * 7, z, turn: Math.atan2(-Math.cos(a), -Math.sin(a)), size: 1 + (i * 3 % 4) * .12 }; wall.put(o, at); eyes.put(g, at); } wall.build(w.group); eyes.build(w.group);
  // Звёзды
  const star = []; for (let i = 0; i < 260; i++) { const a = rnd() * TAU, e = .16 + rnd() * 1.2, r = 780; star.push(cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r); } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(star, 3)); const stars = w.own(new T.Points(sg, new T.PointsMaterial({ color: '#dfe4ff', size: 2.4, sizeAttenuation: false, fog: false, depthWrite: false }))); stars.name = 'star'; stars.renderOrder = -9; stars.frustumCulled = false;

  const lm = w.own(new T.Mesh(lines.geometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }))); lm.name = 'line'; boards.build();
}
