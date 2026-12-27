// Вещи «Аквапарка»: надувные утки и круги, пальмы, лежаки, лотки, гости, кораллы и водоросли, затонувший корабль. Стоят на нуле, лицом к +z.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, leaf, picture } from './world-kit.js';

export const CORAL = '#ff5f6d', SUN = '#ffd23a', SKY = '#27b4ff', PINK = '#ff6fb8', LIME = '#7ee04a', VIOLET = '#9a6bff', CHEER = [CORAL, SUN, SKY, PINK, LIME, VIOLET];

// Полосатая лента: строки по длине, at(i, j) → [место, нормаль], цвет строки color(i). На границе полос строка двойная, поэтому края цветов резкие
function strip(o, rows, cols, at, color, flip = false) {
  for (let i = 0; i < rows; i++) { const c = C(color(i)), base = o.p.length / 3, old = i && C(color(i - 1)) === c ? base - cols - 1 : null; for (const r of old === null ? [i, i + 1] : [i + 1]) for (let j = 0; j <= cols; j++) { const [x, y, z, a, b, d] = at(r, j); o.p.push(x, y, z); o.n.push(a, b, d); o.c.push(c.r, c.g, c.b); }
    const f = old ?? base, e = f + cols + 1; for (let j = 0; j < cols; j++) flip ? o.i.push(f + j, f + j + 1, e + j, e + j, f + j + 1, e + j + 1) : o.i.push(f + j, e + j, f + j + 1, e + j, e + j + 1, f + j + 1); } return o;
}
export function tube(o, pts, r, a, b, long = 60, step = 4) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), long, r, 10), p = g.attributes.position, n = g.attributes.normal; return strip(o, long, 10, (i, j, k = i * 11 + j) => [p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k)], i => Math.floor(i / step) % 2 ? a : b); }
export const helix = (R0, R1, y0, y1, turns, a0) => Array.from({ length: Math.round(turns * 10) + 1 }, (_, i, q = i / Math.round(turns * 10)) => [Math.sin(a0 + q * turns * TAU) * mix(R0, R1, q), mix(y0, y1, q), Math.cos(a0 + q * turns * TAU) * mix(R0, R1, q)]);
export function donut(a, b, R = 3.4, r = 1.25) { const o = new Shape(); for (let i = 0; i < 8; i++) o.add(ring(R, r, 8, 3, TAU / 8), i % 2 ? b : a, { at: [0, r * .55, 0], turn: [PI / 2, 0, i * TAU / 8] }); return o; }
export function duck(c = ['#f5a800', '#ffe45a'], q = 1) { // надувная утка, смотрит в +z, на воде в нуле
  const ball = (r, w, h) => new T.SphereGeometry(r, Math.ceil(w * q), Math.ceil(h * q)), o = new Shape().add(ring(3, 1.55, 6 + 3 * q, 22 * q | 0), c, { at: [0, .9, 0], turn: [PI / 2, 0, 0], size: [1, 1.15, 1] }).add(ball(1.7, 10, 7), c, { at: [0, 2.1, -4], turn: [-.7, 0, 0], size: [.9, .7, 1.4] }).add(pipe([[0, 1.6, 2.8], [0, 3.6, 3.1], [0, 5, 2.9]], 1.35, 6, 10), c).add(ball(2.15, 16, 11), c, { at: [0, 6, 3] });
  o.add(ball(1.15, 12, 7), ['#f0641e', '#ff9a3c'], { at: [0, 5.55, 5.1], size: [1.15, .42, 1.15] }).add(ball(.95, 10, 6), '#ffb45a', { at: [0, 5.85, 5], size: [1.1, .4, 1.1] }); for (const k of [-1, 1]) o.add(ball(.55, 10, 8), '#ffffff', { at: [k * .95, 6.7, 4.6], size: [1, 1.2, .7] }).add(ball(.32, 8, 6), '#231a3a', { at: [k * .98, 6.7, 4.95] }).add(ball(1.5, 10, 7), ['#e89400', '#ffd23a'], { at: [k * 4.1, 1.9, -.4], turn: [.3, 0, -k * .3], size: [.42, .8, 1.5] });
  return o;
}
export function flamingo(a = '#ff4f9a', b = '#ffb0d8', q = 1) {
  const ball = (r, w, h) => new T.SphereGeometry(r, Math.ceil(w * q), Math.ceil(h * q)), o = new Shape().add(ring(3.2, 1.55, 6 + 3 * q, 24 * q | 0), [a, b], { at: [0, .9, 0], turn: [PI / 2, 0, 0] }).add(pipe([[0, 1.4, 3.4], [0, 4, 5], [0, 7, 4], [0, 9.6, 3], [0, 11.6, 4], [0, 11.4, 6]], .85, 20 * q | 0, 10 * q | 0), [a, b]).add(ball(1.35, 14, 10), [a, b], { at: [0, 11.3, 6.1], size: [1, 1, 1.15] });
  o.add(pipe([[0, 11.1, 7.2], [0, 10.9, 8.4], [0, 9.9, 9]], .55, 6, 8), '#ffffff').add(pipe([[0, 10.5, 8.75], [0, 9.8, 9.05], [0, 9.2, 9]], .5, 4, 8), '#2b2140'); for (const k of [-1, 1]) { o.add(ball(.36, 9, 7), '#ffffff', { at: [k * 1.02, 11.8, 6.7] }).add(ball(.22, 7, 6), '#231a3a', { at: [k * 1.22, 11.82, 6.85] }); for (let i = 0; i < 3; i++) o.add(ball(1.5, 9, 6), [a, i ? b : '#ffd8ec'], { at: [k * (3.9 + i * .1), 2.1 + i * .7, -.4 - i * 1.1], turn: [.55, k * .15, -k * .2], size: [.35, .7, 1.7 - i * .2] }); }
  return o.add(ball(1.4, 9, 6), [a, '#ffd8ec'], { at: [0, 2.6, -4.2], turn: [-.9, 0, 0], size: [.8, .6, 1.5] });
}
export function palm(tall = 17) {
  const o = new Shape(), bend = 3.4, at = t => [bend * t * t, tall * t - .5, 0]; for (let i = 0; i < 6; i++) { const a = at(i / 6), b = at((i + 1) / 6); o.add(cyl(1.05 - i * .08, .82 - i * .08, tall / 6 + .15, 7, true), i % 2 ? '#c98a4e' : '#e3ab6a', { at: a, turn: [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])] }); }
  for (let i = 0; i < 9; i++) o.add(leaf(8.4 + i % 2, t => 1.35 * Math.sin(PI * (.1 + .86 * t)), t => 3.2 * Math.sin(t * 2.5) - 3.4 * t * t, { rows: 4, cup: -.35 }), (x, y, z) => blend(Math.abs(x) < .1 ? '#d8f58a' : '#1f9a4c', '#8be04a', z / 9), { at: [bend, tall - .8, 0], turn: [0, i / 9 * TAU, 0] });
  for (let i = 0; i < 3; i++) o.add(new T.IcosahedronGeometry(.85, 0), ['#7a4a24', '#b87a42'], { at: [bend + Math.sin(i * 2.1) * .9, tall - 1.3, Math.cos(i * 2.1) * .9] }); return o;
}
export function umbrella(a, b = '#ffffff') { const o = new Shape().add(cyl(.22, .22, 8, 6), '#ffffff'); for (let i = 0; i < 10; i++) o.add(new T.ConeGeometry(5.2, 2.6, 2, 1, true, i / 10 * TAU, TAU / 10), i % 2 ? a : b, { at: [0, 8.3, 0] }).add(new T.ConeGeometry(5.1, 1, 2, 1, true, i / 10 * TAU, TAU / 10), blend(i % 2 ? a : b, '#5a4a8a', .35), { at: [0, 7.5, 0], turn: [PI, 0, 0] }); return o.add(ball(.45, 7, 5), a, { at: [0, 9.7, 0] }); }
export function lounger(c) { const o = new Shape().add(block(3, .6, 5.4, .25), [c, blend(c, '#ffffff', .4)], { at: [0, 1.1, 1.2] }).add(block(3, .6, 3.8, .25), [c, blend(c, '#ffffff', .4)], { at: [0, 1.3, -1.8], turn: [.75, 0, 0] }); for (const k of [-1, 1]) for (const z of [-1, 3.2]) o.add(slab(.35, 1.2, .35), '#ffffff', { at: [k * 1.2, 0, z] }); return o.add(block(1.8, .5, .9, .2), '#ffffff', { at: [0, 2.7, -2.7], turn: [.75, 0, 0] }); }
export function beach(a, b) { return new Shape().add(new T.SphereGeometry(3, 18, 10), (x, y, z) => Math.abs(y) > 2.75 ? C('#ffffff') : [C(a), C('#ffffff'), C(b), C('#ffffff')][Math.floor((Math.atan2(z, x) + PI) / TAU * 6 + .01) % 4], { at: [0, 2.8, 0], turn: [.4, 0, .5] }); }
export function board(a, b) { return new Shape().add(cut([[0, -.6], [1.1, .8], [1.55, 4], [1.3, 7.4], [.6, 9.4], [0, 10], [-.6, 9.4], [-1.3, 7.4], [-1.55, 4], [-1.1, .8]], .4, .12), a).add(slab(.4, 9, .9), b, { at: [0, .2, 0] }).add(slab(2.7, .7, .82), b, { at: [0, 5.8, 0] }).add(slab(2.5, .4, .82), b, { at: [0, 7, 0] }); }
export function juice(a, b) { // стакан с соком, 16 м
  const o = new Shape().add(lathe([[0, 0], [3.6, 0], [3.8, .5], [4.9, 11]], 18), [a, b]).add(new T.CircleGeometry(4.8, 18), blend(b, '#ffffff', .35), { at: [0, 10.6, 0], turn: [-PI / 2, 0, 0] }).add(ring(4.95, .3, 6, 20), '#ffffff', { at: [0, 11, 0], turn: [PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) rod(o, [mix(.4, 3.4, i / 6), 5 + i * 1.9, 0], [mix(.4, 3.4, (i + 1) / 6), 6.9 + i * 1.9, 0], .8, i % 2 ? '#ffffff' : CORAL);
  o.add(cyl(3, 3, .7, 18), '#ff9a1e', { at: [-4.4, 10.8, .4], turn: [PI / 2, 0, 0] }).add(cyl(2.6, 2.6, .8, 18), '#ffd84a', { at: [-4.4, 10.8, .35], turn: [PI / 2, 0, 0] }); for (const [x, y, z] of [[-3.2, 4, 2.6], [0, 6, 4.3], [2.6, 3.4, 3.2]]) o.add(ball(.6, 7, 5), blend(b, '#ffffff', .6), { at: [x, y, z] }); return o.floor(1.5, .75);
}
export function guard() { const o = new Shape(); for (const x of [-2.4, 2.4]) for (const z of [-2, 2]) rod(o, [x * 1.3, -.4, z * 1.3], [x, 8, z], .5, '#ffffff'); o.add(slab(7, .6, 6), CORAL, { at: [0, 8, 0] }).add(slab(5, 4.6, 3), ['#ffffff', '#ffe9d0'], { at: [0, 8.6, -1] }).add(new T.ConeGeometry(5.4, 3, 4).rotateY(PI / 4), [CORAL, '#ff9a8a'], { at: [0, 15, -.6] }).add(cube(3.4, 2, .1), '#8fe4ff', { at: [0, 11, .55] }); for (let i = 0; i < 6; i++) o.add(cube(2.6, .35, .5), CORAL, { at: [0, 1 + i * 1.2, 3.6 - i * .2] }); rod(o, [-1.2, -.3, 3.9], [-1.2, 8, 2.8], .35, '#ffffff'); rod(o, [1.2, -.3, 3.9], [1.2, 8, 2.8], .35, '#ffffff'); return o; }
export function kiosk(a, b) { const o = new Shape().add(block(12, 9, 9, .6), ['#fff0d8', '#ffffff']).add(slab(9.4, 4, .5), '#5a3a70', { at: [0, 3.6, 4.4] }).add(slab(11, .7, 2), a, { at: [0, 3.2, 5.2] }); for (let i = 0; i < 8; i++) o.add(cube(1.6, .4, 5), i % 2 ? a : '#ffffff', { at: [(i - 3.5) * 1.6, 9, 6], turn: [.35, 0, 0] }); o.add(new T.ConeGeometry(2.4, 6, 12).rotateX(PI), ['#d98a3c', '#ffc878'], { at: [0, 12, 0] }); for (const [x, y, z, r, c] of [[-1.3, 15.8, .4, 2, b], [1.4, 15.8, 0, 2, '#fff6e0'], [0, 18, .2, 2, a]]) o.add(ball(r, 12, 8), [blend(c, '#7a4a8a', .25), c], { at: [x, y, z] }); o.add(ball(.6, 8, 6), '#e0183a', { at: [0, 20.2, .2] }); return o; }
function arc(a, b, R = 18.8, r = 1.75) { // надувная арка: полкольца с земли до земли
  const o = new Shape(); for (let i = 0; i < 15; i++) o.add(ring(R, r, 10, 2, PI / 15), i % 2 ? b : a, { at: [0, -.4, 0], turn: [0, 0, i * PI / 15] }); return o;
}
export function bush(c) { const o = new Shape(); for (const [x, y, z, r] of [[0, 1.4, 0, 2.2], [2, 1, .3, 1.6], [-2, 1.1, -.2, 1.7]]) o.add(new T.IcosahedronGeometry(r, 1), ['#1f9a4c', '#9ae85a'], { at: [x, y, z] }); for (let i = 0; i < 9; i++) o.add(ball(.5, 6, 4), c, { at: [Math.sin(i * 2.4) * 2.6, 1.6 + Math.sin(i * 1.7) * .9, Math.cos(i * 2.4) * 1.7] }); return o; }

export const FONT = 'Unbounded, "Arial Black", sans-serif';
export const plate = (text, a, b, ink = '#ffffff', edge = '#0a3a8a') => (c, W, H) => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 40; i++) c.lineTo(i / 40 * W, H * (.8 + .06 * Math.sin(i / 40 * TAU * 5))); c.lineTo(W, H); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = H * .07; c.strokeRect(0, 0, W, H); c.font = `900 ${H * .56}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = H * .14; c.strokeStyle = edge; c.strokeText(text, W / 2, H * .5, W * .86); c.fillStyle = ink; c.fillText(text, W / 2, H * .5, W * .86);
};

// Палка между двумя точками
export function rod(o, a, b, t, paint, wide = t) {
  const u = b[0] - a[0], v = b[1] - a[1], q = b[2] - a[2], l = Math.hypot(u, v, q); return o.add(cube(wide, t, l), paint, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], turn: [-Math.atan2(v, Math.hypot(u, q)), Math.atan2(u, q), 0] });
}
// Приглушить вещь у самой дороги: k доля серого той же светлоты
export const soft = (o, k = .3) => { for (let i = 0; i < o.c.length; i += 3) { const l = o.c[i] * .3 + o.c[i + 1] * .59 + o.c[i + 2] * .11; for (let j = 0; j < 3; j++) o.c[i + j] += (l - o.c[i + j]) * k; } return o; };
// Плоские картинки из одного листа одной сеткой. cells: { имя: [x, y, ширина, высота, рисовать(c, w, h)] }
export class Boards {
  p = []; uv = []; i = [];
  constructor(w, W, H, cells) {
    Object.assign(this, { w, W, H, cells }); this.map = picture(W, H, c => { for (const [x, y, u, v, f] of Object.values(cells)) { c.save(); c.beginPath(); c.rect(x, y, u, v); c.clip(); c.translate(x, y); f(c, u, v); c.restore(); } }); document.fonts?.load?.('900 100px Unbounded', 'АКВАПАРК').then(() => this.map.redraw()).catch(() => {});
  }
  add(name, x, y, z, turn, wide) { // середина картинки
    const [u, v, cw, ch] = this.cells[name], a = wide / 2, b = a * ch / cw, base = this.p.length / 3, c = Math.cos(turn), s = Math.sin(turn);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + i * a * c, y + j * b, z - i * a * s); this.uv.push((u + (i + 1) / 2 * cw) / this.W, 1 - (v + (1 - j) / 2 * ch) / this.H); } this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: this.map })); m.name = 'board'; return this.w.own(m); }
}

/* ---------- гости ---------- */
const SKINS = ['#ffd3ae', '#f2b48a', '#c98a5e', '#8f5a3c'];
// Гость парка ростом 5.4: pose 0 стоит, 1 машет двумя руками, 2 сидит в круге, 3 лежит
export function guest(n = 0, pose = 0) {
  const o = new Shape(), s = SKINS[n % 4], suit = CHEER[(n * 5 + 1) % 6], hair = ['#4a2c1c', '#f0c050', '#23202c', '#b8492c'][(n * 3) % 4];
  o.add(new T.CapsuleGeometry(.72, 1.2, 2, 8), (x, y) => y < .1 ? C(suit) : n % 2 ? C(s) : C(suit), { at: [0, 2.6, 0], size: [1, 1, .8] }).add(ball(.86, 8, 6), s, { at: [0, 4.55, 0] }).add(new T.SphereGeometry(.92, 8, 4, 0, TAU, 0, PI * .55), hair, { at: [0, 4.65, -.08] });
  for (const k of [-1, 1]) { o.add(ball(.1, 5, 4), '#1c1830', { at: [k * .3, 4.6, .8] }); if (pose < 2) o.add(new T.CapsuleGeometry(.28, 1.3, 1, 5), s, { at: [k * .38, .85, 0] }); else o.add(new T.CapsuleGeometry(.28, 1.3, 1, 5), s, { at: [k * .42, 1.9, 1], turn: [PI / 2, 0, 0] });
    const up = pose === 1 || pose === 2 && k > 0; o.add(new T.CapsuleGeometry(.23, 1.3, 1, 5), s, { at: [k * (up ? 1.25 : 1), up ? 4.1 : 2.8, 0], turn: [0, 0, k * (up ? -.45 : .3)] }); }
  return o;
}

/* ---------- под водой ---------- */
export function fan(a, b, n = 7) { // веточный коралл высотой 6
  const o = new Shape(); for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, h = 6 - 2.2 * Math.abs(q), x = q * 3; o.add(pipe([[0, -.4, 0], [x * .35, h * .35, Math.sin(i * 2.3) * .4], [x, h * .72, Math.sin(i * 1.7) * .6], [x * 1.1 + Math.sin(i * 4) * .3, h, 0]], .42 - .03 * n * .4, 8, 6), [a, b]).add(ball(.5, 7, 5), b, { at: [x * 1.1 + Math.sin(i * 4) * .3, h, 0] }); if (i % 2) o.add(pipe([[x * .6, h * .5, 0], [x * .9 + .7, h * .62, .5], [x + 1.1, h * .84, .6]], .24, 5, 5), [a, b]); } return o;
}
export function brain(a, b) { return new Shape().add(new T.SphereGeometry(3, 18, 9, 0, TAU, 0, PI * .6), (x, y, z) => blend(a, b, .5 + .5 * Math.sin(Math.atan2(z, x) * 9 + y * 3.1 + 2 * Math.sin(y * 4 + x))), { size: [1.15, .8, 1] }); }
export function tubes(a, b) { const o = new Shape(); for (let i = 0; i < 6; i++) { const q = i * 1.05, h = 3 + (i * 37 % 5) * .8, r = i ? 1.7 : 0; o.add(lathe([[.5, -.4], [.62, h * .5], [.95, h], [.68, h - .1], [.5, h - .9]], 9), (x, y) => y > h - .3 ? C(b) : blend(a, b, y / h * .6), { at: [Math.sin(q) * r, 0, Math.cos(q) * r], turn: [Math.cos(q) * .14, 0, -Math.sin(q) * .14] }); } return o; }
export function plume(a, b) { const o = new Shape(); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; o.add(leaf(4.4, t => .55 * Math.sin(PI * (.15 + .8 * t)), t => 3.6 * Math.sin(t * 1.9), { rows: 3, cup: -.2 }), (x, y, z) => blend(a, b, z / 4.4), { at: [0, 0, 0], turn: [0, q, 0] }); } o.sway = .5; return o; } // анемон
export function kelp(h = 15, a = '#1f6a3c', b = '#8fd04a') { // лента водорослей
  const o = new Shape(); for (let k = 0; k < 3; k++) { const q = k * 2.1, x0 = Math.sin(q) * .9, z0 = Math.cos(q) * .9, H = h * (1 - k * .16), g = new T.PlaneGeometry(1, H, 1, 10).translate(0, H / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / H; p.setXYZ(i, p.getX(i) * 1.5 * Math.sin(PI * clamp(t * .9 + .08)) + Math.sin(y * .5 + k) * .7, y, Math.cos(y * .43 + k * 2) * .8); } g.computeVertexNormals(); for (const r of [0, PI]) o.add(g.clone(), (x, y) => blend(a, b, y / H), { at: [x0, -.4, z0], turn: [0, q + r, 0] }); } o.sway = .8; return o;
}
export function stone(a = '#6f7f96', b = '#b9c4c9', n = 3) { const o = new Shape(); for (let i = 0; i < n; i++) o.add(new T.IcosahedronGeometry(2.6 - i * .5, 1), (x, y, z, t) => blend(a, b, clamp(t * .9 + .3 * noise(x * 1.7 + i, z * 1.7))), { at: [i * 2.1 - 1.6, .5 - i * .2, (i % 2) * 1.6], turn: [i, i * 2, 0], size: [1.2, .8, 1] }); return o; }
export function wreck() { // парусник лёг на борт, длина 34
  const o = new Shape(), W = ['#4a3428', '#8a6444'], hull = (u, v) => { const z = (u - .5) * 34, k = Math.sin(PI * clamp(.09 + u * .86)) ** .6, a = (v - .5) * PI * 1.12; return [Math.sin(a) * 5.4 * k, -Math.cos(a) * 6.2 * k + 5 + 3.4 * (u - .5) ** 2 * 4, z]; }, g = (flip, r) => { const p = [], i = [], R = 16, S = 10; for (let a = 0; a <= R; a++) for (let b = 0; b <= S; b++) { const q = hull(a / R, b / S); p.push(q[0] * r, q[1], q[2]); if (a && b) { const d = a * (S + 1) + b, c = d - 1, e = d - S - 1, f = e - 1; if ((a * 7 + b * 3) % 23 === 0) continue; flip ? i.push(f, c, e, e, c, d) : i.push(f, e, c, e, d, c); } } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(i); q.computeVertexNormals(); return q; };
  const plank = (x, y, z) => blend(W[0], W[1], .5 + .5 * Math.sin(y * 4.4 + z * .15)); o.add(g(false, 1), plank).add(g(true, .97), W[0]); for (let i = 0; i < 6; i++) rod(o, [-5, 7.2, i * 4.4 - 11], [5, 7.2, i * 4.4 - 11], .5, W[1]);
  o.add(cyl(.7, .45, 20, 8), W, { at: [0, 5, 3] }).add(cyl(.6, .4, 13, 8), W, { at: [0, 5, -8] }); rod(o, [-6, 17, 3], [6, 17, 3], .5, W[1]); rod(o, [-5, 13, -8], [5, 13, -8], .45, W[1]); rod(o, [0, 9, 15], [0, 14, 24], .6, W[1]); const s = leaf(9, () => 5, t => -1.6 * Math.sin(t * PI), { rows: 5, cup: .2 }); o.add(s, ['#b8ae9a', '#efe6cc'], { at: [0, 17, 3.4], turn: [PI / 2, 0, 0] }); return o;
}
export function chest() { const o = new Shape().add(block(5, 3, 3.4, .3), ['#6a3f22', '#a86a3a']); for (const x of [-1.8, 1.8]) o.add(cube(.5, 3.1, 3.6), '#ffc83a', { at: [x, 1.5, 0] }); o.add(new T.CylinderGeometry(1.8, 1.8, 5, 12, 1, false, 0, PI), '#8a5430', { at: [0, 3.6, -1.7], turn: [0, -PI / 2 + .9, PI / 2] }); for (let i = 0; i < 16; i++) o.add(cyl(.5, .5, .16, 9), ['#e89a10', '#ffe45a'], { at: [Math.sin(i * 2.4) * 1.9, 3 + (i % 4) * .22, Math.cos(i * 2.4) * 1.1], turn: [i, 0, i * 1.7] }); return o; }

/* ---------- бегуны ---------- */
export function crab() { // лицом к +z, бежит боком
  const o = new Shape(), R = ['#c8283a', '#ff7a4a']; o.add(ball(1.5, 18, 10), R, { at: [0, 1.3, 0], size: [1.25, .62, .95] }); for (const k of [-1, 1]) { o.add(cyl(.12, .1, .8, 6), R[1], { at: [k * .5, 1.9, .8] }).add(ball(.34, 10, 7), '#ffffff', { at: [k * .5, 2.8, .85] }).add(ball(.18, 8, 6), '#1c1830', { at: [k * .5, 2.84, 1.12] }); o.add(pipe([[k * 1.5, 1.2, .7], [k * 2.3, 1.7, 1.3], [k * 2, 2.1, 2.1]], .26, 8, 7), R).add(ball(.7, 12, 8), R, { at: [k * 1.9, 2.3, 2.5], size: [.8, .7, 1.2] }).add(cut([[-.3, 0], [.35, 0], [.2, 1.1], [-.25, .9]], .3, .06), R[1], { at: [k * 1.65, 2.35, 3], turn: [PI / 2, 0, k * .2] }).add(cut([[-.25, 0], [.25, 0], [.05, .9]], .25, .05), R[1], { at: [k * 2.2, 2.3, 3], turn: [PI / 2, 0, -k * .25] }); }
  o.add(new T.TorusGeometry(.5, .07, 5, 10, PI), '#7a1020', { at: [0, 1.35, 1.4], turn: [-.2, 0, PI] }); return o;
}
export function puffer() { // рыба-ёж: шар с иголками, лицом к +z
  const o = new Shape(); o.add(ball(1.75, 20, 14), (x, y, z) => blend('#fff3d0', blend('#ff9a1e', '#ffd23a', smooth(noise(x * 2 + 4, z * 2 + y), .4, .6)), smooth(y, -.5, .35)), { at: [0, 1.75, 0] });
  for (let i = 0; i < 44; i++) { const y = 1 - (i + .5) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r]; if (d[2] > .72) continue; o.add(new T.ConeGeometry(.13, .62, 5).translate(0, .25, 0), ['#ffb52e', '#fff6dc'], { at: [d[0] * 1.72, 1.75 + d[1] * 1.72, d[2] * 1.72], turn: [Math.atan2(Math.hypot(d[0], d[2]) * Math.cos(Math.atan2(d[0], d[2])), d[1]), 0, -Math.asin(clamp(d[0], -1, 1))] }); }
  for (const k of [-1, 1]) o.add(ball(.52, 13, 9), '#ffffff', { at: [k * .78, 2.35, 1.35] }).add(ball(.29, 10, 7), '#1c1830', { at: [k * .8, 2.36, 1.75] }).add(ball(.1, 6, 5), '#ffffff', { at: [k * .72, 2.5, 1.98] }).add(cut([[0, -.5], [1.1, -.9], [1.2, .7], [0, .4]], .14, .04), '#ff7a1e', { at: [k * 1.65, 1.6, -.1], size: [k, 1, 1] }); o.add(ring(.32, .13, 7, 12), '#ff6a5a', { at: [0, 1.62, 1.72] }).add(cut([[0, 0], [-1, .8], [-.7, 0], [-1, -.8]], .16, .04), '#ff7a1e', { at: [0, 1.8, -1.65], turn: [0, -PI / 2, 0] }); return o;
}

/* ---------- причал и море ---------- */
export function boat(a, b = '#ffffff') { // катамаран с парусом, длина 14
  const o = new Shape(); for (const k of [-1, 1]) o.add(skiff(1.3, 14), (x, y) => y > .2 ? C('#ffffff') : C(a), { at: [k * 2.6, 0, 0] }); o.add(cube(5.4, .35, 5), a, { at: [0, 1.5, 0] }).add(cyl(.22, .16, 17, 7), '#ffffff', { at: [0, 1.4, 1.4] }); const w = 6; for (let i = 0; i < 6; i++) { const t = i / 6, y = 3 + t * 13; o.add(cube(.16, 2.2, w * (1 - t) + .3), i % 2 ? b : a, { at: [0, y + 1.1, 1.2 - w * (1 - t) / 2] }); } return o;
}
const skiff = (r, long) => { const g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * r, Math.min(p.getY(i), .25) * r * 1.1 + .6, p.getZ(i) * long / 2); g.computeVertexNormals(); return g; };
export function buoy(R, r = .75) { const o = new Shape(); for (let i = 0; i < 12; i++) o.add(ring(R, r, 9, 4, TAU / 12), i % 3 ? '#ffffff' : CORAL, { turn: [0, 0, i / 12 * TAU] }); return o; } // спасательный круг
export const roll = (a, b, r = .62, long = 2.3) => new Shape().add(new T.CylinderGeometry(r, r, long, 9, 1), (x, y, z) => blend(a, b, smooth(-z, -.35, .55)), { at: [0, r - .1, 0], turn: [PI / 2, 0, 0], size: [.9, 1, 1] });
