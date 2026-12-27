// «Парковка»: ночь у большого супермаркета. Влетаем в двери, едем между полками к кассам, вверх по паркингу, с его крыши летим
// сквозь колесо обозрения без спиц над рекой фар, потом рынок, заправка, склад и автомойка. Дорога в track.js.
// Здесь по порядку: общие приёмы, вещи, вывески, где что стоит (HALL, place), свет, тема, округа (build).
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, Land, picture, ball, cyl, cube, slab, block, brick, ring, lathe, pipe, cut, ribbon, steps } from './world-kit.js';
import { CORE as TUBE, BEND, random } from './track.js';
import * as light from './light.js';

const { beam } = light, X0 = -130, X1 = 370, Z0 = -300, Z1 = 260, LAMP = 46, tone = new T.Color();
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
  milk: [0, 1368, 512, 256, neon('МОЛОКО', { back: '#1f63d8', frame: '#ffffff', ink: '#ffffff', glow: '#7fb4ff', k: .34 })], bread: [512, 1368, 512, 256, neon('ХЛЕБ', { back: '#c8641a', frame: '#fff0c0', ink: '#ffffff', glow: '#ffb35a', k: .42 })],
  cash: [1024, 1368, 512, 256, neon('КАССЫ', { back: '#0c8a5a', frame: '#ffffff', ink: '#ffffff', glow: '#5affb0', k: .4 })], thanks: [1536, 1368, 512, 256, neon('СПАСИБО', { back: '#c01440', frame: '#ffe14a', ink: '#ffffff', glow: '#ff7a9a', k: .3, sub: 'ЗА ПОКУПКУ' })],
  garage: [0, 1624, 1024, 256, neon('ПАРКИНГ', { back: '#12206e', frame: '#5ae8ff', ink: '#ffffff', glow: '#27c8ff', k: .62 })], fly: [1024, 1624, 1024, 256, neon('НА ВЗЛЁТ', { back: '#5a1080', frame: '#ff8ae0', ink: '#ffffff', glow: '#ff5ac0', k: .58 })],
};

/* ---------- где что стоит: метры макета ---------- */
const HALL = { x0: -46, x1: 132, z0: -236, z1: -106, top: 25.4, floor: 1 }, DOOR = 17.5; // супермаркет: внутренние размеры и полширины дверей
const f3 = v => Number(v).toFixed(3), glsl = c => { c = C(c); return `vec3(${f3(c.r)},${f3(c.g)},${f3(c.b)})`; };
const place = track => { const L = track.length; return { L, climb: [.338 * L, .428 * L], scan: .2465 * L, code: [.234 * L, .243 * L], wheel: .543 * L }; }; // крыша над подъёмом, лазер на кассе, штрихкод на полу, колесо
// Фонари и неоновые столбы вперемежку: их же отражает мокрый асфальт
const NEONS = [PINK, '#38d0ff', YELLOW, MINT, '#a46aff', '#ff7a3a'];
const indoors = (x, z, gap = 0) => x > HALL.x0 - gap && x < HALL.x1 + gap && z > HALL.z0 - gap && z < HALL.z1 + gap;
function posts(track) {
  const { L, climb } = place(track), n = Math.round(L / LAMP), out = [];
  for (let i = 0; i < n * 2; i++) { const s = (i / 2 * L / n + 14) % L, side = (i >> 1) % 2 ? 1 : -1, tube = i % 2 === 1, d = tube ? track.edge + 3.4 : track.edge + 2.5, k = tube ? -side : side, p = track.place(s, k * d);
    const dark = indoors(p.x, p.z, 4) || (s > climb[0] - 8 && s < climb[1] + 8) || track.zone(s) === 'fly' || track.zone(s) === 'tube'; out.push({ s, side: k, tube, x: p.x, y: p.y, z: p.z, a: p.a, c: tube ? NEONS[(i >> 1) % NEONS.length] : '#ffb050', dark }); }
  return out;
}
const pools = []; // { x, z, r, c }: пятна света и на дороге, и на земле
const shine = (x, z, out, power = 1) => { for (const o of pools) { const q = (o.x - x) ** 2 + (o.z - z) ** 2, r = o.r * o.r; if (q < r * 5) { const k = Math.exp(-q / r) * o.k * power; out.r += o.c.r * k; out.g += o.c.g * k; out.b += o.c.b * k; } } return out; };
const spot = { x: 0, z: 0 };

/* ---------- свет: зал супермаркета ---------- */
// Последний круг: распродажа! Зал гаснет до цветных ламп, у каждой свой цвет, и он медленно плывёт
const party = (q, t) => `(.55+.45*cos(6.283*(vec3(0.,.33,.67)+floor(${q}.x/16.)*.21+floor(${q}.y/15.)*.37-${t}*.16)))`;
const live = w => ({ time_: w.air.u.time_, last_: w.air.u.last_, beat_: w.air.u.beat_ });
// Светильники на потолке зала: длинные полосы. q: место на потолке, b: размытие краёв
const strips = (q, b) => `(smoothstep(6.4+${b},6.4-${b},abs(fract(${q}.x/16.)-.5)*16.)*smoothstep(1.+${b},1.-${b},abs(fract(${q}.y/15.)-.5)*15.))`;
const AIR = `{vec2 q_=min(at.xz-vec2(${f3(HALL.x0)},${f3(HALL.z0)}),vec2(${f3(HALL.x1)},${f3(HALL.z1)})-at.xz);float in_=min(q_.x,q_.y);
  if(at.y<${f3(HALL.top + .2)}&&in_>-30.){float k_=smoothstep(-.3,.3,in_);vec3 b_=diffuseColor.rgb;
    #ifndef ROAD_
    if(k_>.5&&N.y>.9&&at.y<.985){vec2 t_=abs(fract(at.xz/4.)-.5);b_=mix(vec3(.5,.62,.68),vec3(.62,.73,.78),mod(floor(at.x/4.)+floor(at.z/4.),2.));b_*=1.-.35*smoothstep(.485,.497,max(t_.x,t_.y));}
    #endif
    vec3 w_=b_*(vec3(.95,.98,1.)*(.66+.24*N.y)+.14*abs(N.z))*mix(.8,1.,smoothstep(1.,7.,at.y));if(last_>.01){vec3 p_=.55+.45*cos(6.283*(vec3(0.,.33,.67)+at.x*.013+at.z*.021-time*.16));w_=mix(w_,b_*(.3+.95*p_*(1.+.25*beat_)),last_*.8);}
    #ifndef ROAD_
    if(N.y>.9){vec3 r_=reflect(-V,N);vec2 h_=at.xz+r_.xz*(${f3(HALL.top)}-at.y)/max(r_.y,.05);w_+=mix(vec3(.9,.97,1.),${party('h_', 'time')}*1.5,last_)*${strips('h_', '1.6')}*.3;}
    #endif
    #ifndef ROAD_
    c=mix(c,w_,k_);
    #endif
    c+=diffuseColor.rgb*vec3(1.,.86,.62)*(1.-k_)*exp(min(in_,0.)*.11)*.55*max(N.y,.25)*smoothstep(22.,8.,at.y);}}`; // снаружи у стен лежит свет из окон
// Полотно: на улице мокрый асфальт, в зале плитка, на подъёме блестящий бетон, где отражаются бегущие лампы
function asphalt(track) {
  const { climb, scan, code, L } = place(track), list = posts(track), n = list.length, step = L / n, tall = o => o.y + (o.tube ? 7 : 22);
  return `
  #define ROAD_
  {vec3 px_=dFdx(at),py_=dFdy(at);vec2 wx_=dFdx(way),wy_=dFdy(way);float d_=wx_.x*wy_.y-wx_.y*wy_.x;d_=abs(d_)<1e-9?1e-9:d_;vec3 T_=normalize((wx_.x*py_-wy_.x*px_)/d_),B_=normalize(vec3(-T_.z,0.,T_.x));
  float hall_=smoothstep(-.3,.3,min(min(at.x-(${f3(HALL.x0)}),${f3(HALL.x1)}-at.x),min(at.z-(${f3(HALL.z0)}),${f3(HALL.z1)}-at.z))),climb_=smoothstep(${f3(climb[0] - 6)},${f3(climb[0])},way.y)*smoothstep(${f3(climb[1] + 6)},${f3(climb[1])},way.y);
  float w1_=n2(at.xz*1.7+time*.5),w2_=n2(at.xz*vec2(.31,.23)+17.);
  if(hall_<.5&&climb_<.99){float pud=smoothstep(.46,.58,w2_*.8+w1_*.2),w=mix(.34,1.,pud)*(1.-climb_);vec2 rip=(vec2(w1_,n2(at.xz*1.7+9.-time*.4))-.5)*mix(.15,.045,pud);
    for(int i=0;i<8;i++){vec2 k=at.xz-karts_[i].xz;float l=length(k);if(l<11.&&abs(at.y-karts_[i].y)<3.)rip+=k/max(l,.3)*sin(l*2.6-time*11.)*exp(-l*.34)*karts_[i].w*.16*(.3+.7*pud);} // круги на воде от карт
    vec3 R=reflect(-V,normalize(vec3(rip.x,1.,rip.y)));float hr=max(length(R.xz),.02),up=R.y/hr;vec2 dir=R.xz/hr;vec3 sum=vec3(0.);
    const vec4 P[${n}]=vec4[${n}](${list.map(o => `vec4(${f3(o.x)},${f3(tall(o))},${f3(o.z)},${o.dark ? '0.' : '1.'})`)});const vec3 Q[${n}]=vec3[${n}](${list.map(o => glsl(o.c))});
    int b=int(floor((way.y-14.)/${f3(step)}));for(int i=0;i<7;i++){int j=(b+i+${n})%${n};vec3 d=P[j].xyz-at;float l=max(length(d.xz),.5),h=dot(dir,d.xz/l);if(P[j].w<.5||h<.9)continue;float v=up-d.y/l;sum+=Q[j]*exp(-(1.-h)*mix(420.,1000.,pud))*exp(-v*v*mix(4.,15.,pud))*smoothstep(150.,70.,l);}
    float F=.05+.6*pow(1.-max(V.y,0.),4.);c*=1.-.32*w;c=mix(c,vec3(.075,.05,.24),F*pud*.8);c+=sum*w*1.5*smoothstep(-1.,.5,side)*(1.+.3*beat_);}
  if(hall_>.01){vec3 a=diffuseColor.rgb;if(side>1.1){a=mix(vec3(.23,.33,.4),vec3(.3,.41,.47),mod(floor(way.x/3.)+floor(way.y/3.),2.));vec2 t=abs(fract(way/3.)-.5);a*=1.-.3*smoothstep(.48,.497,max(t.x,t.y));
      if(way.y>${f3(code[0])}&&way.y<${f3(code[1])}){float b=fract(sin(floor((way.x+9.)*2.2)*91.7)*437.5);a=mix(vec3(.72),vec3(.05,.06,.1),step(.5,b));}} // штрихкод перед кассой
    vec3 R=reflect(-V,normalize(vec3((w1_-.5)*.012,1.,(w2_-.5)*.012)));vec2 h=at.xz+R.xz*(${f3(HALL.top)}-at.y)/max(R.y,.04);float f=pow(1.-max(V.y,0.),3.),z_=.5+length(cameraPosition-at)*.045,lamp=${strips('h', 'z_')}*exp(-length(cameraPosition-at)*.012);
    vec3 s=a*vec3(.95,.98,1.)*.86+mix(vec3(.9,.97,1.),${party('h', 'time')}*1.7,last_)*lamp*(.16+.55*f+.12*last_*beat_)+vec3(.2,.32,.4)*f*.35;s=mix(s,s*.62,last_*(1.-lamp));
    float z=way.y-${f3(scan)}-sin(time*1.7)*7.;s+=vec3(1.,.05,.12)*(exp(-abs(z)*5.)*1.6+exp(-abs(z)*.7)*.3); // лазер кассы бегает по полу
    c=mix(c,s,hall_);}
  if(climb_>.01){vec3 a=mix(vec3(.05,.075,.15),vec3(.075,.1,.18),w2_);a=mix(a,diffuseColor.rgb,smoothstep(1.2,.7,side));vec3 R=reflect(-V,normalize(vec3((w1_-.5)*.03,1.,(w2_-.5)*.03)));float t=12.6/max(R.y,.04),s=way.y+dot(R,T_)*t,x=way.x+dot(R,B_)*t,f=pow(1.-max(V.y,0.),3.);
    float bar=smoothstep(1.7,.2,abs(fract(s/8.)-.5)*8.)*smoothstep(14.,11.,abs(x)),run=.35+1.5*pow(1.-fract(s/48.-time*1.15),5.);vec3 tint=mix(vec3(.15,.85,1.),vec3(1.,.2,.75),smoothstep(-.6,.6,sin(s*.035)));
    c=mix(c,a*1.15+tint*bar*run*(.2+.75*f)+vec3(1.,.55,.15)*exp(-abs(side+1.)*1.4)*.3,climb_);}}`;
}
// Бегущий неон: палки света одной сеткой, у каждой своё место в волне. Волна идёт туда, куда растёт phase
class Neon {
  o = new Shape(); q = [];
  mark(phase) { const n = this.o.p.length / 3; while (this.q.length < n) this.q.push(phase); return this; }
  rod(a, b, t, color, phase = 0, wide = t) { rod(this.o, a, b, t, color, wide); return this.mark(phase); }
  add(g, color, at, phase = 0) { this.o.add(g, color, at); return this.mark(phase); }
  // Рамка вокруг дороги: стойки и перекладина. p: точка дороги
  frame(p, half, high, t, color, phase) { const c = Math.cos(p.a), s = Math.sin(p.a), at = (d, y) => [p.x + c * d, p.y + y, p.z + s * d]; return this.rod(at(-half, 0), at(-half, high), t, color, phase).rod(at(half, 0), at(half, high), t, color, phase).rod(at(-half, high), at(half, high), t, color, phase); }
  build(w, speed = 1.15) {
    const g = this.o.geometry(); g.setAttribute('q', new T.Float32BufferAttribute(this.q, 1));
    const m = new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...live(w), speed: { value: w.calm ? .3 : speed } }, vertexShader: `attribute vec3 color;attribute float q;varying vec3 c;varying float k;
      #include <fog_pars_vertex>
      void main(){c=color;k=q;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: `varying vec3 c;varying float k;uniform float time_,speed,last_,beat_;
      #include <fog_pars_fragment>
      void main(){float r=pow(1.-fract(k-time_*speed),5.);vec3 q=mix(c,.55+.45*cos(6.283*(vec3(0.,.33,.67)+k*.7)),last_*.7);gl_FragColor=vec4(q*(.5+.7*r+.22*beat_)+vec3(.55)*r*r,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` });
    const mesh = w.own(new T.Mesh(g, m)); mesh.name = 'neon'; return mesh;
  }
}
// Несколько лент одной сеткой
function merge(list) {
  const g = new T.BufferGeometry(), index = []; let base = 0; for (const o of list) { const n = o.attributes.position.count; for (const i of o.index?.array ?? Array.from({ length: n }, (_, i) => i)) index.push(i + base); base += n; }
  for (const k of ['position', 'normal', 'color']) { const size = list[0].attributes[k].itemSize, a = new Float32Array(base * size); let at = 0; for (const o of list) { a.set(o.attributes[k].array, at); at += o.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, size)); } for (const o of list) o.dispose(); g.setIndex(index); return g;
}
// Светодиодный экран: рисунок бежит, точки видно, цвета на краях расходятся, иногда экран «глючит»
function screen(w, map, wide, high, { run = .12, dots = 96, glitch = 1 } = {}) {
  map.wrapS = T.RepeatWrapping; const m = new T.ShaderMaterial({ uniforms: { map: { value: map }, time_: w.air.u.time_, k: { value: new T.Vector4(run, dots, dots * high / wide, w.calm ? 0 : glitch) } }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform sampler2D map;uniform vec4 k;uniform float time_;float h(float v){return fract(sin(v*91.7)*437.5);}
      void main(){vec2 n=k.yz,q=(floor(p*n)+.5)/n;float t=floor(time_*7.),g=step(.86,h(floor(time_*.6)))*k.w,row=floor(q.y*9.),off=g*(h(row+t)-.5)*.16;q.x+=time_*k.x+off;float a=.004+g*.012+.006*abs(p.x-.5);
        vec3 c=vec3(texture2D(map,q+vec2(a,0.)).r,texture2D(map,q).g,texture2D(map,q-vec2(a,0.)).b);vec2 f=fract(p*n)-.5;float far=fwidth(p.x*n.x);c*=mix(1.25*smoothstep(.62,.25,length(f)),.8,smoothstep(.25,.8,far));c*=.9+.16*sin(p.y*7.-time_*3.);
        gl_FragColor=vec4(c*1.15,1.);
        #include <colorspace_fragment>
      }` });
  const mesh = new T.Mesh(new T.PlaneGeometry(wide, high), m); mesh.name = 'screen'; return mesh;
}

/* ---------- срезки и труба ---------- */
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
// Стеллаж с товаром: 22 вдоль x, лицом в обе стороны
function gondola(colors, seed) {
  const o = new Shape(), r = random(seed), W = 22, H = 15; o.add(slab(W, H, 1), ['#c8d4e4', '#f4f8ff']).add(slab(W + .6, 1.1, 6), '#3f5f9a').add(slab(W + .6, 2, 1.8), colors[0], { at: [0, H, 0] }); for (const k of [-1, 1]) o.add(slab(.5, H + 2, 5), [blend(colors[0], '#ffffff', .2), blend(colors[2], '#ffffff', .35)], { at: [k * (W / 2 + .1), 0, 0] });
  for (const k of [-1, 1]) for (let y = 0; y < 3; y++) { const Y = 1.1 + y * 4.7; if (y) o.add(slab(W, .35, 2.5), '#ffffff', { at: [0, Y - .35, k * 1.6] }).add(cube(W, .6, .12), y % 2 ? '#ffd02e' : '#ff3d58', { at: [0, Y - .2, k * 2.92] });
    for (let x = -W / 2 + .5; x < W / 2 - 1.4;) { const c = colors[Math.floor(r() * colors.length)], kind = Math.floor(r() * 3), wide = [2, 2.2, 1.7][kind], n = 1 + Math.floor(r() * 3), h = [3.2, 2.6, 3.6][kind] * (.85 + r() * .2);
      for (let i = 0; i < n && x < W / 2 - wide + .2; i++, x += wide + .12) { const at = [x + wide / 2, Y, k * 1.8]; if (kind === 1) o.add(cyl(wide / 2, wide / 2, h, 9), [blend(c, DARK, .25), c], { at }).add(cyl(wide / 2 + .03, wide / 2 + .03, h * .3, 9, true), '#ffffff', { at: [at[0], Y + h * .35, at[2]] }); else { o.add(slab(wide, h, 1.7), [blend(c, DARK, .2), c], { at }).add(cube(wide * .66, h * .34, .1), '#ffffff', { at: [at[0], Y + h * .55, k * 2.68] }); if (kind === 2) o.add(cyl(.45, .35, .7, 7), '#ffffff', { at: [at[0], Y + h, at[2]] }); } } x += .3; } }
  return o.floor(1.2, .7);
}
function fridge() { // холодильник со стеклянными дверями, 24 вдоль x, лицом в +z: [корпус, свет]
  const o = new Shape().add(slab(24, 15, 5), ['#5a78b8', '#e8f2ff']).add(slab(24.4, 2, 5.4), '#2f7dff', { at: [0, 15, 0] }), g = new Shape(); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 4; g.add(cube(3.6, 12, .2), ['#8fd8ff', '#e6fbff'], { at: [x, 7.8, 2.55] }); for (let y = 0; y < 4; y++) for (let q = 0; q < 3; q++) g.add(slab(.9, 1.9, .3), ['#ffffff', '#ff6a7a', '#4fb8ff', '#ffd84a', '#5ad89a'][(i * 2 + y + q * 3) % 5], { at: [x + (q - 1) * 1.08, 2.4 + y * 2.9, 2.6] }); o.add(cube(.3, 5, .4), '#f4f8ff', { at: [x + 1.6, 8, 2.9] }); }
  return [o, g];
}
function till() { // касса: стойка с лентой, экран и лампа, 6 × 14
  const o = new Shape().add(slab(5, 3.4, 13), ['#2f4a8a', '#7fa0e8']).add(slab(3, .3, 12), '#20233f', { at: [0, 3.4, 0] }).add(cyl(.3, .3, 9, 7), STEEL, { at: [2, 3, -4.5] }).add(block(3, 2.2, .8, .2), '#26235a', { at: [1.6, 7, -4], turn: [0, .3, 0] }), c = ['#ff5a3c', '#ffd02e', '#7fd048', '#a06aff']; for (let i = 0; i < 4; i++) o.add(i % 2 ? ball(.8, 8, 6) : slab(1.3, 1.6, 1.3), c[i], { at: [0, i % 2 ? 4.4 : 3.7, -3 + i * 2.6] });
  return [o, new Shape().add(cube(2.5, 1.7, .1), '#7affc0', { at: [1.72, 8.1, -3.56], turn: [0, .3, 0] }).add(cyl(.9, .9, 1.5, 10), '#5aff9a', { at: [2, 12, -4.5] })];
}
const theme = {
  quiet: .3, pit: 16,
  look: { air: AIR, shade: .26, rim: ['#7f9cff', .55], haze: ['#ff6ac0', .5], glow: { cut: .74, power: .62 }, grade: { sat: 1.14, tone: [1, .99, 1.03], deep: .26, edge: .26 } },
  drift: { n: 260, box: 44, size: [.16, .3], colors: ['#bcd0ff', '#ffd0f0', '#ffffff'], speed: [1.2, -17, .8], sway: 0, shape: 'rain', power: .3 }, // моросит
  belt: ['#1b2050', '#2fe0b0'], ice: ['#7fc4ff', '#ffffff'], // лента кассы; пена, что натекла из мойки
  gorge: { deep: 16, wall: ['#1d1a4e', '#5a5fb0'], floor: null, cliff: 17 }, ring: { a: '#ff5ac0', b: '#ffffff', trail: '#8ff6ff' }, landing: { high: '#5affc0' },
  cut: { low: '#436571', high: '#4c717c', side: '#6d8398',
    draw(c, { half, edge, tile, rnd }) { // крашеный бетон склада, по краям косая разметка
      c.fillStyle = '#6d8398'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 4; i++) for (const k of [-1, 0]) { c.fillStyle = ['#44666f', '#496c76', '#40616b', '#4b6e79'][(i * 3 - k) % 4]; c.fillRect(k * half, i * tile / 4, half + .01, tile / 4 + .01); } c.fillStyle = 'rgba(16,30,48,.4)'; c.fillRect(-.05, 0, .1, tile); for (let i = 0; i < 4; i++) c.fillRect(-half, i * tile / 4 - .05, half * 2, .1);
      for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? 'rgba(170,205,215,.25)' : 'rgba(20,34,52,.25)'; c.beginPath(); c.arc((rnd() * 2 - 1) * half, rnd() * tile, .05 + rnd() * .08, 0, TAU); c.fill(); }
      for (const k of [-1, 1]) { c.fillStyle = '#ffd84a'; c.fillRect(k * (half - .3) - .3, 0, .6, tile); c.fillStyle = '#2c3a52'; const n = 13; for (let i = 0; i < n; i++) { const y = i / n * tile, h = tile / n * .5, x = k * (half - .3); c.beginPath(); c.moveTo(x - .3, y); c.lineTo(x + .3, y + .35); c.lineTo(x + .3, y + .35 + h); c.lineTo(x - .3, y + h); c.fill(); } }
      c.globalAlpha = .55; c.fillStyle = '#ffd84a'; for (const q of [1.6, 8.1]) { c.beginPath(); for (const [x, y] of [[-1.5, 0], [0, 1.6], [1.5, 0], [1.5, 1.1], [0, 2.7], [-1.5, 1.1]]) c.lineTo(x, y + q); c.fill(); } c.globalAlpha = 1; },
    get curb() { return { step: 2.4, wide: .7, pieces: [pallet()] }; }, get nose() { return new Shape().shape(cone(), { size: .82 }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) { o.add(slab(1.1, 11.4, 1.1), ['#5f74c8', '#a9b8f0'], { at: [k * p, -.4, 0] }); for (let i = 0; i < 4; i++) o.add(slab(1.16, .9, 1.16), i % 2 ? '#26235a' : '#ffd84a', { at: [k * p, .3 + i * .9, 0] }); o.add(ball(.6, 9, 6), '#ffb84a', { at: [k * p, 11.5, 0] }); } o.add(cube(p * 2, 3.3, .4), '#0c6a3c', { at: [0, 8.3, 0] }); for (let i = 0; i < 6; i++) o.add(cube(p * 2 + .8, .28, .9), i % 2 ? '#a9b8f0' : '#8494dc', { at: [0, 10.2 + i * .28, 0] }); return o; } }, // поднятые рольставни
  tube: { skin: 'float fo=n2(vec2(p.x*14.,p.y*.55-time_*1.5))*.65+n2(vec2(p.x*34.,p.y*1.3-time_*2.4))*.35,fk=smoothstep(.56,.72,fo)*smoothstep(.08,.3,u);vec3 fi=.5+.5*cos(6.28*(vec3(0.,.33,.67)+p.x*2.+p.y*.02+fo));c=mix(c,mix(vec3(.75,.88,1.),fi,.3),fk*.62);c+=(.5+.5*cos(6.28*(vec3(0.,.33,.67)+p.y*.012)))*pow(fract(p.y/34.-time_*1.3),9.)*.75*smoothstep(.02,.6,f.x);', // мыльная пена с радужной плёнкой, вперёд бегут кольца света
    low: '#4c68ac', high: '#93b4e6', ring: '#e2f2ff', line: '#86a6dc', glass: '#d8f4ff', out: ['#2a6fd8', '#dcecff'], rib: '#ffd84a', arch: portal(17), gate: bristle },
  sky: { top: '#0b0f42', mid: '#33278a', low: '#b04aa0', sun: [-.42, .42, -.8], glow: '#ffe9c8' },
  fog: ['#5a3a94', 190, 760], light: { hemi: ['#bcc6ff', '#7a62c0', 1.7], sun: ['#cfd8ff', 1.9, [-.5, .78, -.52]] }, shade: '#0c0a30', halo: .8,
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 3.6, tile: 13, reach: 18, base: (x, z) => mix(.7 + .5 * noise(x * .012 + 5, z * .012), HALL.floor, 1 - smooth(Math.max(HALL.x0 - x, x - HALL.x1, HALL.z0 - z, z - HALL.z1), 0, 16)),
    paint(x, z, d) { const n = noise(x * .05, z * .05); tone.copy(C('#454a8c')).lerp(C('#5f64ae'), smooth(n, .3, .8)).lerp(C('#343872'), smooth(noise(x * .1 + 30, z * .1), .6, .85) * .6); return shine(x, z, tone); },
    map: () => picture(512, 512, (c, W, H) => { c.fillStyle = '#e4e6f6'; c.fillRect(0, 0, W, H); let a = 5; const r = () => (a = a * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H, q = 14 + r() * 40; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(130,140,205,.22)'; c.beginPath(); c.ellipse(x + ox, y + oy, q, q * .55, .4, 0, TAU); c.fill(); } } for (let i = 0; i < 1500; i++) { c.fillStyle = i % 3 ? 'rgba(110,116,180,.4)' : 'rgba(255,255,255,.75)'; c.fillRect(r() * W, r() * H, 2, 2); } }, true) },
  road: { ink: '#ffffff', dark: '#26235a', soft: .5,
    get skin() { return asphalt(this_track); }, // фонари и неон в мокром асфальте, плитка зала, бегущие лампы паркинга
    prepare(track) {
      pools.length = 0; for (const o of posts(track)) if (!o.dark) { const p = track.place(o.s, o.side * (track.edge - 4)); pools.push({ x: p.x, z: p.z, r: o.tube ? 14 : 12, k: o.tube ? .5 : .62, c: C(o.tube ? o.c : '#ffb860') }); }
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
  mover: (w, m) => m.kind === 'cans' ? tower() : runner(),
  build,
};
let this_track; { const f = theme.road.prepare; theme.road.prepare = t => { this_track = t; f(t); }; }
export default theme;
/* ---------- бегуны: тележка и пирамида банок в проходе ---------- */
function runner() {
  const g = new T.Group(), m = new T.MeshLambertMaterial({ vertexColors: true }), b = new T.Mesh(new Shape().shape(cart(RED, 1), { size: .31 }).geometry(), m); b.name = 'cart'; g.add(b);
  return { group: g, pose(d, way, time) { b.rotation.y = PI / 2 * clamp(way / .35, -1, 1); b.position.y = Math.abs(Math.sin(d * 3)) * .08; b.rotation.z = Math.sin(time * 9) * .03 * Math.abs(way); } };
}
function tower() {
  const looks = [['#ff3d58', '#ffffff'], [YELLOW, RED], ['#2f8bff', '#ffffff']], o = new Shape(); for (let y = 0, i = 0; y < 3; y++) for (let a = 0; a < [5, 3, 1][y]; a++, i++) { const q = a / [5, 3, 1][y] * TAU, r = [4.6, 2.9, 0][y]; o.shape(cans(1, [looks[i % 3]]), { at: [Math.sin(q) * r, y * 5.6, Math.cos(q) * r], turn: [0, q, 0] }); }
  const g = new T.Group(), b = new T.Mesh(o.geometry(), new T.MeshLambertMaterial({ vertexColors: true, emissive: '#30343c' })); b.name = 'cans'; b.scale.setScalar(.2); g.add(b); return { group: g, pose(d, way, time, hit) { const k = hit < 1.6 ? Math.exp(-hit * 2.6) * Math.sin(hit * 17) * .34 : 0; b.rotation.z = -way * k; b.position.y = Math.abs(k) * 1.2; } };
}

/* ---------- округа ---------- */
function build(w) {
  const { land, glow, ground, rnd, track, calm } = w, h = ground.height, { edge, length: L } = track, boards = new Boards(w, 2048, 1880, SIGNS), white = '#e8eaff', spots = place(track), chase = new Neon();
  // Разметка на асфальте: полосы по рельефу одной сеткой
  const lines = new Shape(), mark = (x0, z0, x1, z1, wide = .45, col = white) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 3)), u = -(z1 - z0) / l * wide / 2, v = (x1 - x0) / l * wide / 2, c = C(col), base = lines.p.length / 3;
    for (let i = 0; i <= n; i++) for (const k of [-1, 1]) { const x = mix(x0, x1, i / n) + u * k, z = mix(z0, z1, i / n) + v * k; lines.p.push(x, h(x, z) + .1, z); lines.n.push(0, 1, 0); lines.c.push(c.r, c.g, c.b); }
    for (let i = 0; i < n; i++) { const a = base + i * 2; lines.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  const lit = (a, lamp) => { if (a) glow.put(lamp, { x: a.x, y: a.y, z: a.z, turn: a.lean, size: a.size }); return a; }, local = (a, u, v) => [a.x + (u * Math.cos(a.turn) + v * Math.sin(a.turn)) * a.size, a.z + (v * Math.cos(a.turn) - u * Math.sin(a.turn)) * a.size];
  const cars = [['#ff4a5e', 0], ['#2f8bff', 0], [YELLOW, 2], ['#ffffff', 1], ['#28c99a', 0], ['#ff8a2e', 1], ['#a46aff', 0], ['#ff7ac0', 0]].map(([c, k]) => car(c, k)); let pick = 0;
  const P = edge + 3.4, legs = (o, y, make) => { for (const k of [-1, 1]) make(o, k * P, y); return o; }, mind = (f, r = 1.6, d = P) => { for (const k of [-1, 1]) { const p = track.place(f * L, k * d); w.taken.push({ x: p.x, z: p.z, r }); w.spot({ x: p.x, z: p.z, r: 3.4 }); } };
  const board = (name, f, y, wide) => { const p = track.at(f * L), t = -p.a; for (const k of [1, -1]) boards.add(name, p.x + Math.sin(t) * .5 * k, p.y + y, p.z + Math.cos(t) * .5 * k, k > 0 ? t : t + PI, wide); };

  for (const o of w.taken) if (o.r <= 1) o.r = 2.3; // щиты со стрелками ничем не заслонять

  // Фонари и неоновые столбы между ними
  const [post, bulb] = lampPost(), foot = new Shape().add(cyl(1.1, .8, 1.4, 8), ['#26235a', '#5c58a8']); for (const o of posts(track)) { if (o.dark || w.near(o.x, o.z) < edge + 2.2 || w.taken.some(q => Math.hypot(q.x - o.x, q.z - o.z) < q.r + .8)) continue; const turn = facing(o.a, o.side), y = h(o.x, o.z) - .2; w.taken.push({ x: o.x, z: o.z, r: 1.2 });
    if (o.tube) { land.put(foot, { x: o.x, y, z: o.z, turn }); for (let i = 0; i < 5; i++) chase.rod([o.x, y + 1.4 + i * 2.1, o.z], [o.x, y + 3.2 + i * 2.1, o.z], .7, o.c, i * .16 + o.s / 180); w.light(o.x, y + 7, o.z, 7, blend(o.c, '#000000', .55)); }
    else { land.put(post, { x: o.x, y, z: o.z, turn }); glow.put(bulb, { x: o.x, y, z: o.z, turn }); w.light(o.x + Math.sin(turn) * 7, y + 22.4, o.z + Math.cos(turn) * 7, 7, '#ffc070'); } }

  // Сигнал, что мимо проехали: 1 в миг проезда, гаснет за secs. Чаще двух раз в секунду не вспыхивает
  function pulse(s, secs) { const u = { value: 0 }; let hit = -9; w.pass(s, (i, time) => { if (time - hit > .55 || time < hit) hit = time; }); w.tick(time => { u.value = calm ? 0 : clamp(1 - (time - hit) / secs) ** 2; }); return u; }

  market(); garage(); river(); wheel(); drones(); blimp(); searchlights();

  /* ---------- супермаркет: заезжаем в южные двери, выезжаем из восточных ---------- */
  function market() {
    const { x0, x1, z0, z1, top, floor } = HALL, H = top + 1, shop = new Shape(), pane = new Shape(), inn = ['#a8c4d8', '#e6f2fa'], ex = track.at(.2585 * L), dz = ex.z; for (let x = x0 - 6; x < x1 + 8; x += 9) for (const z of [z1, z0]) w.taken.push({ x, z, r: 1.6 });
    // Стена от a до b по линии двери; out: сторона улицы. Внутри светлая, снаружи синяя
    const wall = (a, b, y0, y1, flat, at, out) => { if (b - a < .1) return; const paint = (x, y, z) => { const v = flat ? z : x; return v * out > .2 ? blend('#27359a', '#5a74e8', clamp((y + y0) / H)) : Math.abs(v) > .2 ? (y + y0 > 17 && y + y0 < 18.6 ? C('#ff3d58') : blend(inn[0], inn[1], clamp((y + y0) / H))) : C('#ffffff'); }, n = Math.max(1, Math.round((y1 - y0) / 1.6));
      const g = new T.BoxGeometry(flat ? b - a : 1.2, y1 - y0, flat ? 1.2 : b - a, 1, n, 1).translate(0, (y1 - y0) / 2, 0); shop.add(g, paint, { at: flat ? [(a + b) / 2, y0, at] : [at, y0, (a + b) / 2] }); };
    wall(x0, -DOOR, 0, H, true, z1, 1); wall(DOOR + 1, x1, 0, H, true, z1, 1); wall(-DOOR, DOOR + 1, 17.4, H, true, z1, 1); wall(x0, x1, 0, H, true, z0, -1); wall(z0, z1, 0, H, false, x0, -1);
    wall(z0, dz - DOOR, 0, H, false, x1, 1); wall(dz + DOOR, z1, 0, H, false, x1, 1); wall(dz - DOOR, dz + DOOR, 17.4, H, false, x1, 1);
    shop.add(slab(x1 - x0 + 4, 1.6, z1 - z0 + 4), ['#2b3590', '#4a58c0'], { at: [(x0 + x1) / 2, H - .1, (z0 + z1) / 2] }).add(slab(x1 - x0 + 5, 2.4, 1.4), YELLOW, { at: [(x0 + x1) / 2, H, z1 + 1.6] }).add(slab(1.4, 2.4, z1 - z0 + 5), YELLOW, { at: [x1 + 1.6, H, (z0 + z1) / 2] });
    for (const [x, z] of [[-20, -210], [30, -215], [80, -140], [100, -215], [-15, -150]]) shop.add(slab(12, 5, 9), ['#3a4298', '#8a94dc'], { at: [x, H + 1.5, z] }).add(cyl(3.2, 3.2, 1, 14), '#c9d0ff', { at: [x, H + 6.5, z] });
    land.put(shop, { y: floor - 1 }); // окна снаружи: полки с товаром на тёплом свету
    const windows = (n, at) => { for (let i = 0; i < n; i++) { const [x, z, t] = at(i), c = Math.cos(t), s = Math.sin(t), q = (u, y, v) => ({ at: [x + u * c + v * s, y, z - u * s + v * c], turn: [0, t, 0] }); pane.add(slab(10.8, 13, .4), ['#ffb84a', '#fff4c0'], q(0, 2.4, .2)); for (let r = 0; r < 3; r++) for (let j = 0; j < 5; j++) pane.add(slab(1.5, 1.6 + (j * 7 + i + r) % 3 * .5, .3), [RED, '#38b0ff', '#4fd070', '#ff8a2e', '#a06aff'][(j + r * 2 + i) % 5], q((j - 2) * 1.95, 3.2 + r * 3.8, .5)); } };
    windows(2, i => [-25.5 - i * 12.6, z1 + .8, 0]); windows(4, i => [80 + i * 13, z1 + .8, 0]); windows(3, i => [x1 + .8, -152 + i * 13.5, PI / 2]);
    for (let i = 0; i < 30; i++) { const x = mix(x0, x1, (i + .5) / 30); if (Math.abs(x) < DOOR + 3) continue; pane.add(cube(5.95, .5, 7), i % 2 ? YELLOW : BLUE, { at: [x, 17, z1 + 3.6], turn: [.24, 0, 0] }); } glow.put(pane);
    // Вывеска во всю крышу и светодиодный экран
    land.put(new Shape().add(slab(126, 21, 2.4), '#10175e', { at: [38, H + 1.5, z1 - 2] })); boards.add('market', 38, H + 12, z1 - .7, 0, 121); w.light(0, H + 12, z1 + 3, 44, '#4456d0'); w.light(76, H + 12, z1 + 3, 44, '#4456d0');
    for (const [n, x] of [['park', -36], ['half', 112]]) { land.put(new Shape().add(slab(21, 21, 2), n === 'park' ? '#1a3cc0' : '#c8264c', { at: [x, H + 1.5, z1 - 1.6] })); boards.add(n, x, H + 12, z1 - .5, 0, 18); }
    const show = picture(1536, 256, (c, W, Q) => { const g = c.createLinearGradient(0, 0, W, 0); for (const [i, k] of ['#0a1a8a', '#8a0f8a', '#c01440', '#8a0f8a', '#0a1a8a'].entries()) g.addColorStop(i / 4, k); c.fillStyle = g; c.fillRect(0, 0, W, Q); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${Q * .62}px ${FONT}`; for (const [t, x, k] of [['ВЖУХ!', .16, '#ffe14a'], ['−50%', .5, '#ffffff'], ['ГАЗУЙ', .83, '#5affe0']]) { c.fillStyle = k; c.fillText(t, x * W, Q * .53, W * .28); } });
    document.fonts?.load?.('900 100px Unbounded', 'ГАЗУЙ').then(() => show.redraw()).catch(() => {}); const led = w.own(screen(w, show, 48, 12)); led.position.set(48, 9.6, z1 + 1.6); land.put(new Shape().add(cube(50, 14, 1), '#10153a', { at: [48, 9.6, z1 + 1] })); w.light(48, 10, z1 + 6, 22, '#4a1a6a');
    // Двери: рамы бегущего неона, за ними марево тёплого воздуха
    for (const [s, k] of [[(40 - z1) - 1, 1], [.2585 * L + 1.4, -1]]) { const p = track.at(s); for (let i = 0; i < 3; i++) { const q = track.at(s - k * i * 1.5); chase.frame({ ...q, y: q.y - .4 }, DOOR + .6 + i * .8, 17.6 + i * .8, .6, [PINK, YELLOW, '#38d0ff'][i], -i * .2); } w.light(p.x, p.y + 17, p.z, 24, '#6a3a5a');
      { const m = w.own(light.lens(new T.PlaneGeometry(DOOR * 2, 17), w.air, { power: .012, chroma: .5, scale: 3, tint: '#fff0d8', edge: .12 })); m.position.set(p.x, p.y + 8.4, p.z); m.rotation.y = -p.a; } }
    // Потолок: полосы света, бегущая волна к кассам
    const roof = w.own(new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(PI / 2), new T.ShaderMaterial({ uniforms: live(w), vertexShader: 'varying vec3 at;void main(){vec4 g=modelMatrix*vec4(position,1.);at=g.xyz/length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*g;}', fragmentShader: `varying vec3 at;uniform float time_,last_,beat_;void main(){vec2 h=at.xz,g=abs(fract(h/5.)-.5)*5.;float k=${strips('h', '.08')},r=${strips('h', '2.4')},wave=.8+.4*pow(.5+.5*sin(h.x*.05-time_*2.6),4.);vec3 c=mix(vec3(.1,.17,.27),vec3(.06,.1,.18),step(2.38,max(g.x,g.y)));vec3 l=mix(vec3(1.,1.05,1.05),${party('h', 'time_')}*(1.1+.35*beat_),last_);c*=1.-.5*last_;c+=vec3(.21,.31,.4)*l*r;c=mix(c,l*.95*wave,k);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` }))); roof.position.set((x0 + x1) / 2, top, (z0 + z1) / 2); roof.name = 'ceiling';
    // Товар. Сначала вдоль дороги, потом ряды по всему залу
    const goods = [['#2f8bff', '#dff0ff', '#7fc4ff', '#ffffff', '#ff5a7a'], ['#ff8a2e', '#ffd84a', '#c8642a', '#ff4a4a'], ['#28c99a', '#a8e05a', '#ffd02e', '#ff6a3a'], ['#a46aff', '#ff7ac0', '#38d0ff', '#ffe14a']].map((c, i) => gondola(c, 31 + i * 7)), veg = ['tomato', 'cabbage', 'orange', 'melon', 'plum', 'lemon'].map(k => crate(k)), [cool, ice] = fridge();
    const heap = [0, 1, 2].map(i => soft(new Shape().shape(veg[i * 2], { at: [-4.9, 0, 0] }).shape(veg[i * 2 + 1], { at: [4.9, 0, 0], turn: [0, PI / 2, 0] }).shape(veg[(i * 2 + 2) % 6], { at: [0, 5.6, 0], turn: [0, .2, 0], size: .95 }), .1));
    for (const side of [-1, 1]) roadside(w, .108, .222, side, 6, 24.5, (x, z, t, i) => { if (!indoors(x, z, -6)) return; if (i % 3 === 1) nearest(x, z, t, heap[(i + (side > 0 ? 1 : 0)) % 3], { wide: 19, long: 9.4, high: 11 }, [0, 3, 6, 10]); else nearest(x, z, t, goods[(i + (side > 0 ? 2 : 0)) % 4], { wide: 23, long: 6, high: 17 }, [0, 3, 6, 10, 15]); });
    for (let x = x0 + 14; x < x1 - 12; x += 25) lit(plant(w, cool, x, z0 + 4, { wide: 24, long: 5, high: 0, flat: true }), ice); for (let z = z0 + 22; z < z1 - 8; z += 16) for (let x = x0 + 16; x < x1 - 14; x += 25) plant(w, goods[Math.round(x + z * 3) % 4 & 3], x, z, { wide: 23, long: 6, high: 17, flat: true, gap: 4 });
    const tins = cans(4, [['#ff3d58', '#ffffff'], ['#2f8bff', YELLOW], [YELLOW, '#ff3d58']]); for (const [f, side] of [[.135, 1], [.165, -1], [.205, 1], [.215, -1]]) { const p = track.place(f * L, side * (edge + 5)); nearest(p.x, p.z, facing(p.a, side), tins, { wide: 20, long: 5.4, high: 17, size: .75 }); }
    // Указатели отделов висят под потолком, над дорогой
    const hang = (name, f, y = 16.2, wide = 17) => { const p = track.at(f * L), t = -p.a; land.put(new Shape().add(cube(wide + 1, wide / 2 + 1, .7), '#26357a').add(cube(.2, top - y - wide / 4, .2), '#ffffff', { at: [-wide * .35, (top - y) / 2 + wide / 8, 0] }).add(cube(.2, top - y - wide / 4, .2), '#ffffff', { at: [wide * .35, (top - y) / 2 + wide / 8, 0] }), { x: p.x, y: p.y - floor + y, z: p.z, turn: t }); board(name, f, y - floor, wide); }; hang('milk', .142); hang('bread', .176); hang('cash', .222);
    // Кассы: лазер, ворота «СПАСИБО»
    const [desk, face] = till(); for (const f of [.236, .2475]) for (const side of [-1, 1]) for (const d of [6, 18, 30]) { const p = track.place(f * L, side * (edge + d)); if (indoors(p.x, p.z, -5)) lit(plant(w, desk, p.x, p.z, { turn: -p.a, wide: 6, long: 14, flat: true }), face); }
    const q = track.at(spots.scan), gate = new Shape(); for (const k of [-1, 1]) gate.add(block(2.6, 15, 4, .5), ['#0c8a5a', '#5affb0'], { at: [k * (edge + 2.4), -.3, 0] }); gate.add(block(edge * 2 + 7.4, 3, 4, .5), ['#0c8a5a', '#2fd08a'], { at: [0, 13.8, 0] }); land.put(gate, { x: q.x, y: q.y, z: q.z, turn: -q.a }); board('thanks', spots.scan / L - .0018, 19.4, 13); for (const k of [-1, 1]) { const o = track.place(spots.scan, k * (edge + 2.4)); w.taken.push({ x: o.x, z: o.z, r: 2 }); }
    // Стена у выхода: светящиеся афиши и бегущий кант
    for (const k of [-1, 1]) for (const [i, name] of ['half', 'fresh'].entries()) { const z = dz + k * (DOOR + 11 + i * 17); if (z < HALL.z0 + 8 || z > HALL.z1 - 8) continue; boards.add(name, HALL.x1 - 1, 9.6, z, -PI / 2, 12.4); for (const v of [-7.4, 7.4]) chase.rod([HALL.x1 - 1.2, 2, z + v], [HALL.x1 - 1.2, 17, z + v], .5, i ? MINT : PINK, i * .3); }
    const beep = pulse(spots.scan, .45), ray = w.own( // проехали кассу: лазер мигает зелёным штрихкодом
      new T.Mesh(new T.PlaneGeometry(edge * 2 + 2, 13), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time_: w.air.u.time_, hit: beep }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float time_,hit;void main(){float y=abs(p.y-(.5+.46*sin(time_*2.3)));float k=exp(-y*90.)*.9+exp(-y*14.)*.16+.03*step(.5,fract(p.y*40.));gl_FragColor=vec4(mix(vec3(1.,.08,.16),vec3(.15,1.,.5),min(1.,hit*2.))*(k+hit*(.1+.3*step(.5,fract(p.x*23.+sin(p.x*61.))))),1.);}' }))); ray.position.set(q.x, q.y + 6.6, q.z); ray.rotation.y = -q.a; ray.name = 'laser'; ray.renderOrder = 5;
  }

  /* ---------- паркинг: подъём под крышей с бегущими лампами, наверху открытая площадка ---------- */
  function garage() {
    const [s0, s1] = spots.climb, take = track.skies[0].s, stone = lam2(), up = 13.4, list = (a, b, st = 3) => steps(a, b, st);
    function lam2() { return w.lam({ vertexColors: true, side: T.DoubleSide }); }
    const sheet = (rows, pts, m) => { const g = ribbon(track, rows, pts); g.computeVertexNormals(); (m === basic ? lit2 : cold).push(g); }, cold = [], lit2 = [], basic = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    // Площадка сбоку от дороги: на ней стоят машины, по краю парапет, снаружи этажи
    const wing = (k, a, b) => {
      const wide = s => edge + mix(2.9, 15, smooth(Math.min(s - a, b + 14 - s), 0, 16)), rows = list(a, b), deck = s => (Math.floor(s / 14) % 2 ? '#4c5398' : '#565ea8');
      sheet(rows, [{ d: k * (edge + .8), up: -.06, c: deck }, { d: s => k * wide(s), up: -.06, c: deck }], stone);
      sheet(rows, [{ d: s => k * wide(s), up: -.06, c: '#6a74c8' }, { d: s => k * wide(s), up: 1.7, c: '#c9d0ff' }], stone); sheet(rows, [{ d: s => k * (wide(s) + .9), up: 1.7, c: '#c9d0ff' }, { d: s => k * (wide(s) + .9), up: -1.6, c: '#7f88dc' }], stone);
      const out = s => k * (wide(s) + .9); for (let y = 0; y < 3; y++) { const Y = -1.6 - y * 6; sheet(rows, [{ d: out, up: Y, c: s => ['#ffb45a', '#5a4ab8', '#38a8e8', '#ff7ab8'][Math.floor(s / 9 + y * 3) % 4] }, { d: out, up: Y - 3.8, c: '#1a1648' }], basic); sheet(rows, [{ d: out, up: Y - 3.8, c: '#8f98e8' }, { d: out, up: Y - 6, c: '#5a62b8' }], stone); }
      for (let i = 1; i < rows.length; i++) { const p = track.place(rows[i - 1], k * (wide(rows[i - 1]) + .5), 1.95), q = track.place(rows[i], k * (wide(rows[i]) + .5), 1.95); chase.rod([p.x, p.y, p.z], [q.x, q.y, q.z], .5, k > 0 ? '#38d0ff' : PINK, rows[i] / 60); }
      for (let s = a; s <= b; s += 6) for (const d of [6, 14]) { const p = track.place(s, k * (edge + d)); w.taken.push({ x: p.x, z: p.z, r: 5 }); }
      for (let s = a + 12; s < b - 4; s += 13.5) { if (rnd() < .16) continue; const p = track.place(s, k * (edge + 2)), t = facing(p.a, k), y = track.at(s).y, e = track.place(s, k * (edge + 9.4)); if (wide(s) < edge + 14 || w.near(e.x, e.z) < edge + 7) continue; const [body, lamps] = cars[pick++ % 8], turn = [0, t, -k * Math.atan(track.at(s, {}).slope ?? 0)], size = .46; land.put(body, { x: e.x, y, z: e.z, turn, size }); glow.put(lamps, { x: e.x, y, z: e.z, turn, size }); }
    };
    wing(-1, .292 * L, take - 1); wing(1, .452 * L, take - 1);
    // Крыша над подъёмом: снизу тёмная, лампы поперёк, колонны в полоску
    const roof = [[-edge - 4.6, up], [-edge - 4.6, up + 2.2], [edge + 4.6, up + 2.2], [edge + 4.6, up]]; for (let i = 0; i < 4; i++) { const [a, b] = [roof[i], roof[(i + 1) % 4]]; sheet(list(s0, s1), [{ d: a[0], up: a[1], c: i === 3 ? '#2a2c6a' : '#8f98e8' }, { d: b[0], up: b[1], c: i === 3 ? '#2a2c6a' : '#6a74d0' }], stone); }
    const pillar = new Shape().add(cyl(1.1, 1.1, up + 1.4, 10).translate(0, -1, 0), ['#5a62b8', '#b9c2ff']); for (let i = 0; i < 4; i++) pillar.add(cyl(1.18, 1.18, .8, 10), i % 2 ? '#26235a' : YELLOW, { at: [0, .6 + i * .8, 0] });
    for (let s = Math.ceil(s0 / 8) * 8 - 4; s < s1; s += 8) { const p = track.at(s), c = Math.cos(p.a), n = Math.sin(p.a), at = d => [p.x + c * d, p.y + up - .3, p.z + n * d], tint = blend('#26d8ff', '#ff33c0', smooth(Math.sin(s * .035), -.6, .6)); chase.rod(at(-12.5), at(12.5), .5, tint, s / 48, 1.1);
      for (const k of [-1, 1]) { const o = track.at(s + 7), d = k * (edge + 1.2); chase.rod(at(d), [o.x + Math.cos(o.a) * d, o.y + up - .3, o.z + Math.sin(o.a) * d], .5, YELLOW, s / 48); const e = track.place(s, k * (edge + 2)); if ((s / 8 - .5) % 2 < 1 && w.near(e.x, e.z) > edge + 1.4) chase.rod([e.x, p.y, e.z], [e.x, p.y + up, e.z], .45, tint, s / 48); } }
    for (let s = s0 + 3; s < s1; s += 17) for (const k of [-1, 1]) { const p = track.place(s, k * (edge + 3)); if (w.near(p.x, p.z) < edge + 2) continue; land.put(pillar, { x: p.x, y: track.at(s).y, z: p.z }); w.taken.push({ x: p.x, z: p.z, r: 1.4 }); }
    { const p = track.at(s0), t = -p.a; land.put(new Shape().add(cube(30, 8, .8), '#0c1552'), { x: p.x, y: p.y + up + 6.4, z: p.z, turn: t }); boards.add('garage', p.x + Math.sin(t) * .6, p.y + up + 6.4, p.z + Math.cos(t) * .6, t, 28); w.light(p.x, p.y + up + 6, p.z, 20, '#1a4a7a'); }
    // Срезка наискосок сквозь паркинг: рамки света всё быстрее
    const b = track.lanes[1]; for (let i = 0, n = 13; i < n; i++) { const t = mix(.27, .73, i / (n - 1)), p = track.at(b.s + b.len * t, {}, 1), q = track.place(b.s + b.len * t, b.edge + 1.9, 0, {}, 1), r = track.place(b.s + b.len * t, -b.edge - 1.9, 0, {}, 1); if ([q, r].some(o => track.find(o.x, o.z, 0, b.s - 20, b.s + b.len + 20) && Math.abs(track.find(o.x, o.z, 0, b.s - 20, b.s + b.len + 20).d) < edge + 1.4)) continue; chase.frame({ ...p, y: p.y - .5 }, b.edge + 1.9, 10.6, .55, blend('#ffd84a', '#ff3d7a', i / n), i * .17); w.light(p.x, p.y + 10, p.z, 8, '#5a3a1a'); }
    // Взлёт: стрелы и ворота на краю крыши
    const f = (take - 15) / L; { const o = new Shape(); legs(o, 0, (o, x) => { for (let i = 0; i < 9; i++) o.add(slab(1.8, 2, 1.8), i % 2 ? '#ffffff' : '#a01ad0', { at: [x, i * 2 - 1, 0] }); o.add(ball(1.4, 12, 8), '#ff8ae0', { at: [x, 17.8, 0] }); }); o.add(cube(P * 2, .9, .9), STEEL[1], { at: [0, 16.4, 0] }).add(cube(29, 8.4, .8), '#3a0a5a', { at: [0, 21, 0] }); over(w, o, f); board('fly', f, 21, 28); }
    for (let i = 0; i < 6; i++) { const s = take - 52 + i * 8; for (const k of [-1, 1]) { const p = track.at(s), g = track.at(s + 4), at = (q, d, y) => [q.x + Math.cos(q.a) * d, q.y + y, q.z + Math.sin(q.a) * d]; chase.rod(at(p, k * (edge + 1.7), 1.6), at(g, k * (edge + 1.7), 1.6), .6, YELLOW, i * .16); } }
    for (const [list, m] of [[cold, stone], [lit2, basic]]) w.own(new T.Mesh(merge(list), m)).name = 'deck';
  }

  /* ---------- под полётом ночная трасса: фары и стоп-сигналы сливаются в реку света ---------- */
  function river() {
    const q = track.skies[0], g = ribbon(track, steps(q.s - 1, q.s + q.len - 5, 3), steps(-edge - 17, edge + 17, 6).map(d => ({ d, u: d, up: -theme.pit + 1.4 })));
    const m = new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), time_: w.air.u.time_ }, vertexShader: `varying vec2 p;
      #include <fog_pars_vertex>
      void main(){p=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: `varying vec2 p;uniform float time_;float h(float v){return fract(sin(v*91.7)*437.5);}
      #include <fog_pars_fragment>
      vec3 car(float lane,float k){float x=p.x-lane*3.7-1.85,go=lane<0.?1.:-1.,v=26.+20.*h(lane*3.1+k),len=70.+50.*h(lane+k*7.),y=(p.y*go+time_*v)/len+h(lane*5.3+k*1.7),f=fract(y),head=1.-f,trail=exp(-head*(4.+3.*k))*smoothstep(1.,.985,f);
        float two=exp(-pow((abs(x)-.75)*3.2,2.))+.22*exp(-x*x*.5);vec3 c=lane<0.?mix(vec3(1.,.62,.22),vec3(1.,.96,.84),exp(-head*14.)):mix(vec3(.95,.05,.2),vec3(1.,.3,.12),exp(-head*14.));return c*two*trail*(1.4+2.6*exp(-head*40.));}
      void main(){float lane=floor(p.x/3.7),e=abs(p.x);vec3 c=mix(vec3(.018,.02,.07),vec3(.05,.045,.15),smoothstep(26.,33.,e));c+=vec3(.5,.55,.9)*smoothstep(.12,.05,abs(fract(p.x/3.7+.5)-.5)*3.7)*step(.5,fract(p.y/9.))*step(e,25.)*.35;c+=vec3(1.,.7,.2)*smoothstep(.35,.1,abs(e-.0))*.5;
        if(e<26.){for(int i=0;i<3;i++)c+=car(lane,float(i));c+=.35*(car(lane-1.,0.)+car(lane+1.,0.));}c+=vec3(.2,.75,1.)*exp(-abs(e-27.)*1.6)*.7;gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` }); const o = w.own(new T.Mesh(g, m)); o.name = 'river';
    // Борт вдоль реки прикрывает рваный край земли, по верху светлая кромка
    const rows = steps(q.s - 1, q.s + q.len - 5, 4), low = -theme.pit + 1, sides = [-1, 1].flatMap(k => [[[18, 0, '#1b1f66'], [18, 5, '#5b6be0']], [[18, 5, '#7ff0ff'], [19.1, 5.3, '#38c8ff']], [[19.1, 5.3, '#4650b4'], [31, 7, '#2c2f86']]].map(e => { const g = ribbon(track, rows, e.map(([d, up, c]) => ({ d: k * d, up: low + up, c }))); g.computeVertexNormals(); return g; }));
    w.own(new T.Mesh(merge(sides), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))).name = 'deck';
  }

  /* ---------- колесо обозрения без спиц и оси: летим прямо сквозь него ---------- */
  function wheel() {
    const p = track.at(spots.wheel), R = 33, up = 12, n = 16, hub = new T.Group(), frame = new Shape(), turn = -p.a, M = new T.Matrix4(); hub.position.set(p.x, p.y + up, p.z); hub.rotation.y = turn; w.group.add(hub);
    for (const c of [-3.4, 3.4]) frame.add(ring(R, 1.1, 7, 72), '#c9d0ff', { at: [0, 0, c] }); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + .5) / 48 * TAU; rod(frame, [Math.cos(a) * R, Math.sin(a) * R, -3.4], [Math.cos(b) * R, Math.sin(b) * R, 3.4], .5, '#8a94ec'); }
    const rim = new T.Mesh(frame.geometry(), w.solid); rim.name = 'wheel'; hub.add(rim);
    const tube = [ring(R - 1.3, .85, 7, 120), ring(R + 1.5, .85, 7, 120)], through = pulse(spots.wheel, 1.3), glowM = new T.ShaderMaterial({ uniforms: { ...live(w), hit: through }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float time_,last_,beat_,hit;void main(){vec3 c=.55+.45*cos(6.283*(vec3(0.,.36,.68)+p.x*2.-time_*.12));float r=pow(fract(p.x*4.+time_*.35),6.),d=step(.35,fract(p.x*120.));float s=abs(abs(p.x-.75)-.5);s=min(s,1.-s);float v=exp(-pow((s-(1.-sqrt(hit))*.6)*16.,2.))*hit;gl_FragColor=vec4(c*(.35+.5*d+.3*beat_+.3*last_)+vec3(1.)*r+vec3(1.,.95,.8)*v*2.,1.);
      #include <colorspace_fragment>
      }` }); for (const g of tube) for (const c of [-3.9, 3.9]) { const m = new T.Mesh(g, glowM); m.position.z = c; m.name = 'wheel'; hub.add(m); }
    { const m = w.own(light.lens(new T.CircleGeometry(R - 2, 40), w.air, { power: .011, chroma: .9, scale: 9, speed: .7, tint: '#cfe0ff', glow: .035, edge: .16 })); m.position.copy(hub.position); m.rotation.y = turn; } // внутри колеса дрожит воздух
    const pod = new Shape().add(lathe([[0, -3.2], [2.6, -2.8], [3.1, -.8]], 12), ['#d8dcff', '#ffffff']).add(cyl(2.9, 2.9, 2.2, 12, true), '#fff2b0', { at: [0, -.8, 0] }).add(lathe([[3.2, 1.3], [2.4, 2.4], [0, 2.9]], 12), '#ffffff'), pods = new T.InstancedMesh(pod.geometry(), w.solid, n); for (let i = 0; i < n; i++) pods.setColorAt(i, C([RED, YELLOW, '#5ae8ff', PINK, MINT, '#ff9a3a'][i % 6])); pods.name = 'pods'; pods.frustumCulled = false; hub.add(pods);
    w.tick(t => { const a = t * (calm ? .03 : .09); rim.rotation.z = a; for (let i = 0; i < n; i++) { const q = a + i / n * TAU; M.makeTranslation(Math.cos(q) * (R + 4.6), Math.sin(q) * (R + 4.6), 0); pods.setMatrixAt(i, M); } pods.instanceMatrix.needsUpdate = true; });
    const leg = new Shape(); for (const k of [-1, 1]) { for (const z of [-1, 1]) rod(leg, [k * (R + 13), -34, z * 15], [k * (R - .5), 3, z * 4.6], 2.6, ['#4a52b0', '#b9c2ff']); leg.add(block(6, 8, 13, 1), ['#c01440', '#ff4a68'], { at: [k * (R + 1), -4, 0] }); } const legs3 = w.own(new T.Mesh(leg.geometry(), w.solid)); legs3.name = 'thing'; legs3.position.copy(hub.position); legs3.rotation.y = turn; for (const k of [-1, 1]) { const x = p.x + Math.cos(p.a) * k * (R + 9), z = p.z + Math.sin(p.a) * k * (R + 9); w.taken.push({ x, z, r: 17 }); }
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; w.light(p.x + Math.cos(q) * R * Math.cos(turn), p.y + up + Math.sin(q) * R, p.z - Math.cos(q) * R * Math.sin(turn), 15, ['#4a1a5a', '#1a3a6a'][i % 2]); }
  }

  /* ---------- дроны в небе складываются в картинки ---------- */
  function drones() {
    const n = 520, W = 200, sets = [c => { c.font = `900 78px ${FONT}`; c.fillText('ВЖУХ', 128, 66, 240); }, c => { c.lineWidth = 9; c.beginPath(); c.moveTo(40, 22); c.lineTo(68, 22); c.lineTo(92, 86); c.lineTo(190, 86); c.lineTo(212, 36); c.lineTo(74, 36); c.stroke(); for (const x of [104, 180]) { c.beginPath(); c.arc(x, 108, 9, 0, TAU); c.fill(); } }, c => { c.font = `900 84px ${FONT}`; c.fillText('−50%', 128, 66, 240); }, c => { c.font = `900 70px ${FONT}`; c.fillText('ФИНАЛ', 128, 66, 244); }], g = new T.BufferGeometry();
    sets.forEach((draw, k) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c); const d = c.getImageData(0, 0, 256, 128).data, on = []; for (let y = 0; y < 128; y += 3) for (let x = 0; x < 256; x += 3) if (d[(y * 256 + x) * 4 + 3] > 120) on.push([x, y]); const r = random(5 + k), p = []; for (let i = 0; i < n; i++) { const [x, y] = on[Math.floor((i + r() * .9) / n * on.length)] ?? [128, 64]; p.push((x / 256 - .5) * W, (.5 - y / 128) * W / 2, (r() - .5) * 6); } g.setAttribute(['position', 'b', 'c', 'last'][k], new T.Float32BufferAttribute(p, 3)); });
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: live(w), vertexShader: `attribute vec3 b,c,last;uniform float time_,last_,beat_;varying vec3 k;void main(){float u=time_/9.+position.x*.0006,i=mod(floor(u),3.),f=smoothstep(.72,1.,fract(u));vec3 x=i<.5?position:i<1.5?b:c,y=i<.5?b:i<1.5?c:position,p=mix(x,y,f);p+=sin(f*3.1416)*vec3(sin(position.y*3.)*14.,cos(position.x*2.)*16.,sin(position.x*5.)*30.);p=mix(p,last,smoothstep(0.,1.,last_));p.y+=sin(time_*.7+position.x*.05)*1.2;
      k=(.6+.4*cos(6.283*(vec3(0.,.33,.67)+i*.3+f*.3+p.x*.004)))*(.8+.2*sin(time_*3.+position.x*9.));vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(4200./-e.z,2.5,14.)*(1.+.25*beat_);}`, fragmentShader: 'varying vec3 k;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(k*(smoothstep(.45,.2,r)+.5*pow(max(0.,1.-r),2.)),1.);}' });
    const o = w.own(new T.Points(g, m)); o.position.set(40, 128, -300); o.frustumCulled = false; o.name = 'drones'; o.renderOrder = -5;
  }

  /* ---------- над дорогой ---------- */
  { // «Скидки» с флажками
    const o = new Shape(), f = .052; legs(o, 0, (o, x) => { for (let i = 0; i < 8; i++) o.add(cyl(.8, .8, 2.1, 10), i % 2 ? '#ffffff' : BLUE, { at: [x, i * 2 - 1, 0] }); o.add(ball(1.3, 10, 7), YELLOW, { at: [x, 15.8, 0] }); }); o.add(cube(P * 2, .8, .8), STEEL[1], { at: [0, 10.2, 0] }).add(cube(P * 2, .8, .8), STEEL[1], { at: [0, 17.6, 0] }).add(cube(26, 7.8, .7), '#7a0c2c', { at: [0, 13.9, 0] });
    for (let i = 0; i < 16; i++) o.add(cut([[-.9, 0], [.9, 0], [0, -1.7]], .1), [RED, YELLOW, BLUE, MINT][i % 4], { at: [(i - 7.5) * 2.1, 9.8, 0] }); over(w, o, f); mind(f); board('sale', f, 13.9, 25); const p = track.at(f * L); w.light(p.x, p.y + 14, p.z, 17, '#8a1a3a');
  }
  { // поезд тележек по мосту
    const f = .284, o = new Shape(); legs(o, 0, (o, x) => { for (const z of [-4, 4]) o.add(cyl(.7, .7, 12, 8), STEEL, { at: [x, -1, z] }); }); for (const z of [-4.2, 4.2]) o.add(cube(P * 2 + 9, 1.2, .8), YELLOW, { at: [0, 11, z] }).add(cube(P * 2 + 9, .5, .5), white, { at: [0, 13.4, z] }); for (let i = 0; i < 22; i++) o.add(cube(1.2, .3, 8.4), i % 2 ? '#6a6fb4' : '#8a90d0', { at: [(i - 10.5) * 2, 10.9, 0] });
    const c = [cart(RED), cart(BLUE), cart(YELLOW)]; for (let i = 0; i < 8; i++) o.shape(c[i % 3], { at: [15 - i * 4.4, 11.1, 0], turn: [0, PI / 2, 0], size: .85 }); over(w, o, f); mind(f, 5);
  }
  { // автомойка: труба, вокруг неё крутятся щётки, всё в пене
    const q = track.tubes[0], real = Object.getPrototypeOf(track), s0 = q.s + BEND, s1 = q.s + q.len - BEND, brush = new Shape().add(cyl(.5, .5, 13.4, 6), STEEL[1]).add(ball(.9, 8, 6), YELLOW, { at: [0, 13.4, 0] }); for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) brush.add(cube(.8, 1.32, 2.3), WASH[(i + (j >> 1)) % 3], { at: [Math.sin(j / 10 * TAU) * 1.55, .9 + i * 1.32, Math.cos(j / 10 * TAU) * 1.55], turn: [0, j / 10 * TAU, 0] });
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
  { // срезка между стеллажами склада: над головой бегут рамки света
    const racks = track.lanes[2], on = (t, d = 0) => track.place(racks.s + racks.len * t, d, 0, {}, 2), shelves = [rack(['#c89468', '#7f9ae0', '#d9a878']), rack(['#d9a878', '#c97a94', '#7fc0b0'])], m = Math.round(racks.own * .5 / 14.5);
    for (let i = 0; i < m; i++) for (const k of [-1, 1]) { const p = on(mix(.26, .78, (i + .5) / m), k * (racks.edge + 5)); if (w.near(p.x, p.z) < edge + 3.2) continue; land.put(shelves[(i + (k > 0 ? 1 : 0)) % 2], { x: p.x, y: h(p.x, p.z), z: p.z, turn: facing(p.a, k) }); for (const v of [-4.5, 0, 4.5]) w.taken.push({ x: p.x + Math.sin(p.a) * v, z: p.z - Math.cos(p.a) * v, r: 3 }); w.spot({ x: p.x, z: p.z, r: 4.6, long: 8, turn: -p.a }); }
    for (let i = 0; i < 7; i++) { const p = on(mix(.34, .7, i / 6)); chase.frame({ ...p, y: p.y - .5 }, racks.edge + 1.9, 10.6, .5, i % 2 ? MINT : '#38d0ff', i * .15); }
  }
  { // заправка: дорога идёт под её крышей
    const f = .7135, R = edge + 9, o = new Shape(), g = new Shape(); o.add(block(R * 2, 3, 34, .6), ['#c01440', '#ff4a68'], { at: [0, 12.4, 0] }).add(cube(R * 2 + .3, .9, 34.3), '#ffffff', { at: [0, 13.4, 0] }).add(cube(R * 2 - 1, .3, 33), '#d8dcff', { at: [0, 12.3, 0] }); for (const x of [-15, -5, 5, 15]) for (const z of [-11, 0, 11]) g.add(cube(4.6, .2, 3), '#fff4c8', { at: [x, 12.1, z] }); for (const k of [-1, 1]) g.add(cube(R * 2, .5, .4), YELLOW, { at: [0, 12.6, k * 17.1] });
    const p = over(w, o, f); over(w, g, f, { to: glow }); const t = -p.a, [pmp, face] = pump(), leg = new Shape().add(cyl(1, 1, 15, 10), STEEL).add(cyl(1.5, 1.5, 1.4, 10), YELLOW);
    for (const k of [-1, 1]) for (const v of [-11, 0, 11]) { const q = track.place(f * L + v, k * (edge + 3.6)), y = h(q.x, q.z); if (v && w.near(q.x, q.z) > edge + 1.6) { land.put(leg, { x: q.x, y: y - 1.6, z: q.z }); w.taken.push({ x: q.x, z: q.z, r: 1.6 }); } const e = track.place(f * L + v * .55, k * (edge + 5.4)); if (v || k > 0) { const a = w.set(pmp, e.x, e.z, { r: 2.6, turn: -e.a, shade: 4.4, sink: .2, size: .95 }); if (a) glow.put(face, { ...a, turn: -e.a, size: .95 }); } }
    for (const k of [1, -1]) boards.add('fuel', p.x + Math.sin(t) * 17.4 * k, p.y + 18.4, p.z + Math.cos(t) * 17.4 * k, k > 0 ? t : t + PI, 26); const plate = new Shape(); for (const k of [-1, 1]) plate.add(cube(27, 7.4, .5), '#a01038', { at: [0, 18.4, k * 17] }); land.put(plate, { x: p.x, y: p.y, z: p.z, turn: t }); w.light(p.x, p.y + 11, p.z, 26, '#7a5a30');
    const kiosk = new Shape().add(slab(34, 13, 16), ['#e8ecff', '#ffffff']).add(slab(36, 2.4, 18), RED, { at: [0, 13, 0] }), kg = new Shape(); for (let i = 0; i < 5; i++) kg.add(slab(5.4, 7.4, .3), ['#ffb84a', '#fff4c0'], { at: [(i - 2) * 6.4, 2, 8.1] }); const q = track.place(f * L, -(edge + 32)); lit(plant(w, kiosk, q.x, q.z, { turn: facing(q.a, -1), wide: 36, long: 18, high: 15, flat: true }), kg);
    const s = track.place((.7135 - .036) * L, -(edge + 7)), sy = h(s.x, s.z), st = -s.a + .25; if (!w.blocks(s.x, s.z, 3, 20)) { land.put(new Shape().add(slab(11, 21, 1.6), ['#c01440', '#ff4a68'], { at: [0, -.5, 0] }), { x: s.x, y: sy, z: s.z, turn: st }); boards.add('price', s.x + Math.sin(st) * .9, sy + 12.5, s.z + Math.cos(st) * .9, st, 10); w.taken.push({ x: s.x, z: s.z, r: 6 }); }
  }

  /* ---------- щиты у дороги: видно, что впереди ---------- */
  const bill = (name, f, side, wide, tall, up, d = 8) => { const p = track.place(f * L, side * (edge + d)), t = -p.a - side * .35, y = h(p.x, p.z), ratio = SIGNS[name][3] / SIGNS[name][2], o = new Shape(); if (w.near(p.x, p.z) < edge + wide / 2 * .9 || w.blocks(p.x, p.z, 2, up + tall)) return; for (const k of [-1, 1]) o.add(cyl(.55, .55, up + wide * ratio, 7), STEEL, { at: [k * wide * .34, -.5, -.6] }); o.add(cube(wide + 1, wide * ratio + 1, .8), '#4a48a4', { at: [0, up + wide * ratio / 2, -.3] }); land.put(o, { x: p.x, y, z: p.z, turn: t }); boards.add(name, p.x + Math.sin(t) * .3, y + up + wide * ratio / 2, p.z + Math.cos(t) * .3, t, wide); w.taken.push({ x: p.x, z: p.z, r: wide * .45 }); w.light(p.x, y + up + 4, p.z, wide * .7, '#5a2050'); };
  bill('hours', .088, -1, 26, 8, 8, 14); bill('fresh', .092, 1, 13, 13, 5, 12); bill('sale', .652, -1, 24, 7, 7, 13); bill('half', .755, -1, 13, 13, 5, 10); bill('hours', .955, 1, 26, 8, 7, 14); bill('fresh', .985, 1, 13, 13, 5, 10);

  // Дирижабль-хот-дог кружит над парковкой
  function blimp() {
    const o = new Shape().add(ball(8, 22, 14), ['#c9803a', '#ffcf8a'], { size: [.78, .72, 2.3] }).add(ball(5.2, 18, 12), ['#a83224', '#ff6a4a'], { at: [0, 3.6, 0], size: [.7, .8, 4] }).add(pipe(Array.from({ length: 17 }, (_, i) => [Math.sin(i * 1.7) * 2, 7.6 - Math.abs(i - 8) ** 2 * .045, (i - 8) * 2]), .75, 64, 7), '#ffd84a').add(block(4, 3, 9, 1), ['#3a48b0', '#8fa4ff'], { at: [0, -8.6, 0] }), g = new Shape(); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) g.add(cube(.2, 1.2, 1.4), '#fff2a8', { at: [k * 2.05, -7, (i - 1.5) * 2] }); g.add(ball(.8, 8, 6), '#ff4a6a', { at: [0, -9.2, 0] }); for (const k of [-1, 1]) o.add(slab(.5, 7, 5), RED, { at: [k * 3, -1, -15], turn: [0, 0, -k * .8] });
    const body = new T.Group(); body.add(new T.Mesh(o.geometry(), w.solid), new T.Mesh(g.geometry(), new T.MeshBasicMaterial({ vertexColors: true }))); body.scale.setScalar(1.5); w.group.add(body); for (const m of body.children) m.name = 'blimp'; w.tick(t => { const a = t * (calm ? .015 : .05) + 2.6; body.position.set(110 + Math.cos(a) * 130, 84 + Math.sin(t * .4) * 3, -30 + Math.sin(a) * 120); body.rotation.set(0, -a, Math.sin(t * .5) * .05); });
  }
  // Прожекторы на крыше супермаркета
  function searchlights() { for (const [X, c, v] of [[-34, '#8fb4ff', 1], [118, '#ff9ade', -1]]) { const b = w.own(beam([X, 27, -222], [X, 260, -222], [2.5, 17], c, .5), t => { const q = (calm ? .3 : 1) * t * .22 * v; b.quaternion.setFromEuler(new T.Euler(PI + .3 + Math.sin(q) * .2, 0, Math.sin(q * 1.3 + X) * .42)); }); } }
  // Надувные человечки машут руками
  function dancers() {
    const list = []; for (const [f, side] of [[.078, 1], [.078, -1], [.298, -1], [.655, 1], [.69, -1], [.77, -1], [.945, 1]]) for (const d of [5, 8, 11]) { const p = track.place(f * L, side * (edge + d)); if (w.near(p.x, p.z) > edge + 3 && !w.blocks(p.x, p.z, 2, 20) && w.set(new Shape().add(cyl(2, 1.6, 2, 14), ['#2a2752', '#5c58a8']), p.x, p.z, { r: 2.4, shade: 4 })) { list.push({ x: p.x, y: h(p.x, p.z) + 1.6, z: p.z, turn: facing(p.a, side) }); break; } } const n = list.length, S = 11; if (!n) return;
    const seg = new T.InstancedMesh(cyl(1, .97, 1, 12, true), w.lam({ side: T.DoubleSide }), n * (S + 8)), hd = new Shape().add(ball(1.75, 16, 11), '#ffffff', { size: [1, 1.15, 1] }), faces = new Shape(); for (const k of [-1, 1]) faces.add(ball(.42, 8, 6), '#ffffff', { at: [k * .65, .45, 1.45] }).add(ball(.24, 7, 5), '#1c1838', { at: [k * .65, .45, 1.78] }); faces.add(ring(.7, .16, 5, 10, PI), '#1c1838', { at: [0, -.2, 1.62], turn: [0, 0, PI] });
    const head = new T.InstancedMesh(hd.geometry(), w.solid, n), face = new T.InstancedMesh(faces.geometry(), w.solid, n), a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), M = new T.Matrix4(), e = new T.Euler(), tint = ['#ff5a4a', '#ffd23f', '#38d8c0', '#ff6ac8', '#5a9aff', '#9adf4a', '#ff9a3a'];
    list.forEach((o, i) => { for (let j = 0; j < S + 8; j++) seg.setColorAt(i * (S + 8) + j, C(tint[i % 7])); head.setColorAt(i, C(tint[i % 7])); }); for (const m of [seg, head, face]) { m.name = 'dancer'; m.frustumCulled = false; w.own(m); }
    const put = (at, r) => { s.subVectors(b, a); const l = s.length(); q.setFromUnitVectors(up, s.divideScalar(l)); M.compose(a, q, s.set(r, l * 1.08, r)); seg.setMatrixAt(at, M); };
    w.tick(time => { const t = calm ? time * .3 : time; list.forEach((o, i) => { const c = Math.cos(o.turn), k = Math.sin(o.turn), sway = u => [Math.sin(t * 2.3 + i * 2 - u * 2.6) * 3.4 * u * u, 15.5 * u - 1.2 * u * u * (1 + Math.sin(t * 4.6 + i)), Math.sin(t * 1.7 + i - u * 2) * 2 * u * u], at = ([X, Y, Z], v) => v.set(o.x + X * c + Z * k, o.y + Y, o.z - X * k + Z * c); let p = i * (S + 8);
      for (let j = 0; j < S; j++) { at(sway(j / S), a); at(sway((j + 1) / S), b); put(p++, 1.5); } const [sx, sy, sz] = sway(.72); for (const g of [-1, 1]) for (let j = 0; j < 4; j++) { const arm = u => [sx + g * (1 + 6.4 * u), sy + Math.sin(t * 5.2 + g + i - u * 2.4) * 3.8 * u, sz]; at(arm(j / 4), a); at(arm((j + 1) / 4), b); put(p++, .62); }
      at(sway(1), a); a.y += .9; q.setFromEuler(e.set(Math.sin(t * 1.7 + i) * .25, o.turn, -Math.cos(t * 2.3 + i * 2 - 2.6) * .35, 'YXZ')); M.compose(a, q, s.set(1, 1, 1)); head.setMatrixAt(i, M); face.setMatrixAt(i, M); }); for (const m of [seg, head, face]) m.instanceMatrix.needsUpdate = true; });
  }
  dancers();

  /* ---------- вещи по местам ---------- */
  const carts = [cart(RED), cart(BLUE), cart(YELLOW), cart(MINT), cart(RED, 1), cart(YELLOW, 1)], [roof, tube] = shelter(), row = new Shape(), row2 = new Shape(); for (let i = 0; i < 4; i++) { row.shape(carts[0], { at: [0, 0, 5.8 - i * 3.6] }); row2.shape(carts[1], { at: [0, 0, 5.8 - i * 3.6] }); }
  const shed = (f, side, d = 11) => { const p = track.place(f * L, side * (edge + d)), a = lit(plant(w, roof, p.x, p.z, { turn: facing(p.a, side), wide: 27, long: 14, high: 9, flat: true, sink: .5 }), tube); if (a) for (const u of [-8, 0, 8]) { const [x, z] = local(a, u, 0); land.put(carts[(u + 8) / 8 + (side > 0 ? 0 : 1)], { x, y: a.y + .5, z, turn: a.turn, size: .82 }); } return a; };
  shed(.022, 1); shed(.985, 1); shed(.962, -1);
  const autos = (f0, f1, side, d, high = 9, step = 15) => roadside(w, f0, f1, side, d + 13, step, (x, z, t, i, s0) => { // d: сколько от бортика до бампера
    const c = Math.cos(t), s = Math.sin(t), q = (u, v) => [x + u * c + v * s, z - u * s + v * c]; if (w.near(x, z) < edge + d + 11) return;
    if (track.curve(s0) * side < 1 / 95) for (const u of [-7.4, 7.4]) { const a = q(u, -13), b = q(u, 13); if (w.near(...b) > edge + 1.6 && w.near(...a) > edge + 2 && w.inside(...a, 2)) mark(...a, ...b); } if (rnd() < .14) return;
    const [body, lamps] = cars[pick++ % cars.length], a = lit(plant(w, body, x, z, { turn: t + (rnd() < .22 ? PI : 0) + (rnd() - .5) * .06, wide: 11.4, long: 25.6, high }), lamps); if (a && Math.cos(a.turn - t) > 0) for (const u of [-3.7, 3.7]) { const [X, Z] = local(a, u, 12.8); w.light(X, a.y + 4.1, Z, 4.6, '#d8b070'); }
  });
  const stack = (o, wide, long, high) => (f, side, d, size = 1, tw = 0) => { const p = track.place(f * L, side * (edge + d)); return plant(w, o, p.x, p.z, { turn: facing(p.a, side) + tw, wide, long, high, size, flat: true }); };

  // Встаёт на первое свободное расстояние от бортика: где щит со стрелкой, там чуть дальше
  function nearest(x, z, t, o, opt, shifts = [0, 2.4, 4.8, 8]) { for (const q of shifts) { const a = plant(w, o, x - Math.sin(t) * q, z - Math.cos(t) * q, { turn: t, flat: true, ...opt }); if (a) return a; } return null; }
  // Ночной рынок у посадки
  const tents = [stall(RED, '#ffffff'), stall('#18b87c', '#fff6c8'), stall(BLUE, '#ffffff')], kinds = ['tomato', 'cabbage', 'orange', 'melon', 'plum', 'lemon'].map(k => soft(crate(k), .2));
  for (const side of [-1, 1]) { roadside(w, .642, .695, side, 7.4, 20.5, (x, z, t, i) => nearest(x, z, t, tents[(i + (side > 0 ? 1 : 0)) % 3], { wide: 19, long: 10, high: 11 })); roadside(w, .642, .7, side, 5.6, 11, (x, z, t, i) => nearest(x, z, t, kinds[(i + 1 + side) % 6], { wide: 9, long: 9, high: 6.5, size: .78 })); }
  // Банки, коробки, пакеты у склада и перед мойкой
  const looks = [['#ff3d58', '#ffffff'], ['#2f8bff', YELLOW], ['#28c99a', '#ffffff'], [YELLOW, '#ff3d58'], ['#a46aff', '#ffffff']], tins = [cans(4, looks), cans(3, looks.slice(1)), cans(4, looks.slice(2))], milk = [carton(BLUE, RED), carton('#28c99a', YELLOW), carton(PINK, BLUE)], pack = boxes(), trio = new Shape().shape(milk[0], { at: [-7.6, 0, 0], turn: [0, .15, 0] }).shape(milk[1]).shape(milk[2], { at: [7.6, 0, 0], turn: [0, -.2, 0] });
  for (const side of [-1, 1]) roadside(w, .73, .83, side, 6, 23, (x, z, t, i) => { const m = (i + (side > 0 ? 1 : 0)) % 3; nearest(x, z, t, m === 0 ? tins[i % 3] : m === 1 ? trio : pack, { wide: m === 1 ? 23 : m ? 17 : 20, long: 8, high: m === 0 ? 21 : 14 }) ?? nearest(x, z, t, tins[1], { wide: 15.5, long: 6, high: 16, size: .8 }); });
  // Тележки рядами у входа и на выезде из магазина
  for (const [f, side, d, o] of [[.0655, -1, 16, row], [.0655, 1, 16, row2], [.268, 1, 17, row], [.276, 1, 17, row2], [.268, -1, 17, row2], [.276, -1, 17, row]]) stack(o, 8, 24, 9)(f, side, d);
  for (const side of [-1, 1]) roadside(w, .64, .99, side, 9.4, 37, (x, z, t, i) => plant(w, carts[(i + side + 6) % 6], x, z, { turn: t + rnd() * 2 - 1, wide: 8, long: 14, high: 10 }));
  // Машины: первый ряд у дороги, второй и третий за ним
  for (const d of [3, 32, 60]) { autos(-.06, .092, -1, d); autos(-.06, .092, 1, d); autos(.262, .3, 1, d); autos(.64, .7, -1, d + 20); autos(.74, .94, -1, d + 13); autos(.8, .94, 1, d + 11); }
  // Внутри круга стоянка рядами
  for (let x = 34; x < 200; x += 15) for (const [z, t] of [[-88, 0], [-58, PI], [-28, 0], [70, PI], [100, 0]]) { if (w.near(x, z) < edge + 24 || rnd() < .15) continue; mark(x - 7.4, z - 13, x - 7.4, z + 13); const [body, lamps] = cars[pick++ % 8]; lit(plant(w, body, x, z, { turn: t + (rnd() - .5) * .06, wide: 11.4, long: 25.6, high: 9 }), lamps); }

  // Мелочь: конусы, кусты, деревца в кадках
  const kegel = cone(), green = bush(), young = tree(); for (const [f0, f1, side] of [[.06, .08, 1], [.06, .08, -1], [.262, .275, 1], [.262, .275, -1], [.94, .955, -1], [.68, .7, -1]]) roadside(w, f0, f1, side, 2.9, 5.5, (x, z, t) => w.set(kegel, x, z, { r: .9, turn: t, shade: 1.9 }));
  const out = (x, z) => !indoors(x, z, 6); w.scatter(120, { r: 3.6, high: 4, from: 0, to: 44, tries: 8 }, (x, z) => { const size = .8 + rnd() * .4; if (out(x, z)) w.set(green, x, z, { r: 4.6 * size, turn: rnd() * TAU, size, shade: 4.4 }); }); w.scatter(46, { r: 3.6, high: 19, from: 1, to: 60, tries: 10 }, (x, z) => out(x, z) && w.set(young, x, z, { r: 3.6, high: 19, turn: rnd() * TAU, size: .9 + rnd() * .5, shade: 6 }));

  // Город вокруг: дома с окнами, одной сеткой на стены и одной на окна
  const wall = new Land(w.solid, 'town', 1e5), eyes = new Land(new T.MeshBasicMaterial({ vertexColors: true }), 'town', 1e5), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const houses = [['#3c3f98', '#7a6cd0'], ['#54409a', '#a86cc8'], ['#2f4aa0', '#6a8ee0']].map(([a, b], n) => { const o = new Shape(), g = new Shape(), wd = [34, 26, 42][n], hh = [64, 92, 48][n], cols = [5, 4, 6][n], rows = [8, 11, 5][n]; o.add(slab(wd, hh, 24), [a, b]).add(slab(wd * .5, 7, 12), b, { at: [0, hh, 0] }); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = (i * 7 + j * 5 + n * 3 + i * j) % 5; if (k < 2) continue; g.add(new T.PlaneGeometry(3.6, 4.4), ['#ffd98a', '#8fd4ff', '#ffb0d8'][k - 2], { at: [((i + .5) / cols - .5) * wd * .9, 6 + (j + .5) / rows * (hh - 9), 12.1] }); } return [o, g]; });
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, r = 1 / Math.max(Math.abs(Math.cos(a)) / ((X1 - X0) / 2 + 24), Math.abs(Math.sin(a)) / ((Z1 - Z0) / 2 + 24)) + (i * 7 % 3) * 16, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, [o, g] = houses[i * 5 % 3], at = { x, y: -2 - (i * 11 % 4) * 7, z, turn: Math.atan2(-Math.cos(a), -Math.sin(a)), size: 1 + (i * 3 % 4) * .12 }; wall.put(o, at); eyes.put(g, at); } wall.build(w.group); eyes.build(w.group);
  // Звёзды
  const star = []; for (let i = 0; i < 260; i++) { const a = rnd() * TAU, e = .16 + rnd() * 1.2, r = 780; star.push(cx + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r); } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(star, 3)); const stars = w.own(new T.Points(sg, new T.PointsMaterial({ color: '#dfe4ff', size: 2.4, sizeAttenuation: false, fog: false, depthWrite: false }))); stars.name = 'star'; stars.renderOrder = -9; stars.frustumCulled = false;

  const lm = w.own(new T.Mesh(lines.geometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }))); lm.name = 'line'; boards.build(); chase.build(w);
}
