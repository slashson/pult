// «Крыши»: дорога по крышам большого города. Старт на крыше небоскрёба лицом к закату, пике в ущелье сквозь дом с проёмом, ночной рынок, неоновая труба сквозь две башни, рампа и прыжок сквозь экран из света.
// За заезд закат переходит в ночь, на последнем круге салют. Всё, что светится и живёт, лежит в world-roofs-show.js.
import { CORE } from './track.js';
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, picture, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, ribbon, steps } from './world-kit.js';
import { beam as ray, jets, lens } from './light.js';
import { ENV } from './polish.js';
import { clock, heavens, facade, Screens, SHOWS, whale, gate, swarm, salute, chase, tails, pigeons } from './world-roofs-show.js';

const STREET = -54, GRID = 44, DECK = 5.2, SUNSET = [.42, .07, -.9], NEON = ['#ff4fa3', '#3fe0ff', '#ffd23f', '#8dff7a', '#b98aff'];
const tone = new T.Color(), pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* ---------- лист: четырёхугольники с картинкой (окна, реклама) ---------- */
class Sheet {
  p = []; c = []; u = []; i = []; n = [];
  // Углы: лево-низ, право-низ, право-верх, лево-верх, если смотреть снаружи. low, top: цвет низа и верха
  quad(q, [u0, v0, u1, v1], low = '#fff', top = low) {
    const o = this.p.length / 3, a = C(low), b = C(top); for (const v of q) this.p.push(...v); this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (const k of [a, a, b, b]) this.c.push(k.r, k.g, k.b); const [A, B, , D] = q, e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1; for (let i = 0; i < 4; i++) this.n.push(m[0] / l, m[1] / l, m[2] / l); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // Плоский лист с дырой: точки [поперёк, вверх] от p, вдоль стены t, лицом n
  sheet(shape, [x, y, z], [tx, tz], [nx, nz], uv, low, top, y0, y1, flip) {
    const g = new T.ShapeGeometry(shape, 10), q = g.attributes.position, o = this.p.length / 3; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), k = blend(low, top, clamp((b - y0) / (y1 - y0) * 1.6)); this.p.push(x + tx * a, y + b, z + tz * a); this.n.push(nx, 0, nz); this.c.push(k.r, k.g, k.b); this.u.push(...uv(a, b)); }
    const I = g.index.array; for (let i = 0; i < I.length; i += 3) flip ? this.i.push(o + I[i], o + I[i + 2], o + I[i + 1]) : this.i.push(o + I[i], o + I[i + 1], o + I[i + 2]); g.dispose();
  }
  mesh(material, name) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); const m = new T.Mesh(g, material); m.name = name; m.matrixAutoUpdate = false; return m;
  }
}
// Стены домов: три рисунка окон. Плитка 24 метра в ширину и 48 в высоту
const TILE = [24, 48], WALLS = [
  { wall: '#5d4d99', dark: '#352c6b', nx: 8, ny: 14, w: .56, h: .52, lit: .5, glow: ['#ffd98a', '#ffc46b', '#ffe9b8', '#ff9ed0'] },
  { wall: '#336a94', dark: '#1f3d6b', nx: 4, ny: 16, w: .88, h: .5, lit: .46, glow: ['#9df1ff', '#d9fbff', '#ffe6a3', '#6fd3ff'] },
  { wall: '#a8506f', dark: '#5a2a58', nx: 6, ny: 12, w: .44, h: .66, lit: .5, glow: ['#ffdf8f', '#ffbd62', '#fff2c9', '#ffd0a0'] },
];
/* ---------- реклама: восемь на два щита в одной картинке ---------- */
const ADS = [
  ['#5a1f9e', '#ffffff', 'КИСЕЛЬ 24', 'горячий, тягучий, круглосуточный', '#ff7bd5'], ['#ffc928', '#231a4a', 'ШИНЫ Б/У', 'почти круглые', '#231a4a'], ['#ff3f7f', '#fff6d0', 'ВЖУХ-ТАКСИ', 'вы ещё едете, а мы уже там', '#ffd23f'], ['#0fa39a', '#ffffff', 'ПЕЛЬМЕННАЯ', 'лепим на ходу', '#ffe27a'],
  ['#2447c9', '#ffe45c', 'КРЫША ЕДЕТ?', 'держитесь за руль', '#ffffff'], ['#ff7a2f', '#fff8e0', 'КОВРЫ', 'летают не все', '#5a1f1f'], ['#1d1a4f', '#5ff0ff', 'НЕОН ОПТОМ', 'берите с запасом, темнеет', '#ff5fb0'], ['#e6f7ff', '#1f5fd0', 'ОБЛАКА', 'свежие, утренний завоз', '#ff6f91'],
  ['#8a1238', '#ffd9a0', 'БОРЩ ВВЕРХ', 'доставка на 40 этаж', '#ffffff'], ['#c8f24a', '#1f3d2a', 'ОГУРЦЫ', 'хрустят на поворотах', '#1f7a3a'], ['#12305e', '#ffffff', 'ЛИФТ ЗАНЯТ', 'прыгайте', '#ffcf3a'], ['#ffe7f2', '#c2185b', 'ПЛЕД И ЧАЙ', 'закрыто на обед до весны', '#c2185b'],
  ['#3a1470', '#8dff7a', 'НОЧНОЙ КЕФИР', 'для тех, кто не спит', '#ffffff'], ['#ff4b3a', '#ffffff', 'НЕ СМОТРИ СЮДА', 'смотри на дорогу', '#ffe45c'], ['#ffd6a0', '#6a2a10', 'БЛИНЫ', 'падают маслом вверх', '#d9480f'], ['#0c7bd6', '#ffffff', 'ЗОНТЫ', 'ремонт только в дождь', '#ffe45c'],
];
const adMap = () => picture(2048, 1024, (c, W, H) => ADS.forEach(([back, ink, big, small, extra], i) => {
  const w = W / 4, h = H / 4, x = i % 4 * w, y = Math.floor(i / 4) * h; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = back; c.fillRect(x, y, w, h); c.globalAlpha = .22; c.fillStyle = extra;
  if (i % 3 === 0) for (let q = 0; q < 9; q++) { c.beginPath(); c.moveTo(x + q * 74 - 60, y + h); c.lineTo(x + q * 74 - 26, y + h); c.lineTo(x + q * 74 + 90, y); c.lineTo(x + q * 74 + 56, y); c.fill(); }
  else if (i % 3 === 1) for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(x + w * .86, y + h * .9, 46 + q * 52, 0, 7); c.lineWidth = 20; c.strokeStyle = extra; c.stroke(); }
  else for (let q = 0; q < 24; q++) { c.beginPath(); c.arc(x + (q * 97 % 512), y + (q * 61 % 256), 9 + q % 3 * 7, 0, 7); c.fill(); }
  c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; let px = 118; const font = n => { c.font = `900 ${n}px Unbounded, "Arial Black", sans-serif`; }; font(px); while (c.measureText(big).width > w - 56 && px > 30) font(px -= 4); c.fillText(big, x + w / 2, y + h * .43);
  c.fillStyle = extra; c.font = '700 30px Unbounded, Arial, sans-serif'; const k = Math.min(1, (w - 60) / c.measureText(small).width); c.font = `700 ${Math.floor(30 * k)}px Unbounded, Arial, sans-serif`; c.fillText(small, x + w / 2, y + h * .8);
  c.lineWidth = 14; c.strokeStyle = extra; c.strokeRect(x + 7, y + 7, w - 14, h - 14); c.restore();
}));
const adBox = n => { const x = n % 4 / 4, y = 1 - Math.floor(n / 4) / 4; return [x + .001, y - .249, x + .249, y - .001]; };

/* ---------- вещи на крышах ---------- */
function barrel(a = '#8a4a3a', b = '#d98a5a') { // водонапорная бочка
  const o = new Shape(); for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) o.add(slab(.34, 4, .34), '#4a3f7a', { at: [x, 0, z] }); for (const k of [-1, 1]) for (const t of [0, PI / 2]) o.add(cube(.16, 4.7, .16), '#5d5196', { at: [t ? k * 1.7 : 0, 2, t ? 0 : k * 1.7], turn: [0, t, .78], size: 1 });
  o.add(slab(4.4, .3, 4.4), '#5d5196', { at: [0, 3.9, 0] }).add(cyl(2.5, 2.35, 4.8, 14), (x, y, z, t) => blend(a, b, (Math.round(Math.atan2(x, z) * 7) % 2 ? .25 : .55) + t * .4), { at: [0, 4.2, 0] }); for (const y of [5, 6.6, 8.2]) o.add(cyl(2.56, 2.56, .2, 14, true), '#3b3466', { at: [0, y, 0] });
  return o.add(new T.ConeGeometry(2.9, 1.9, 14), ['#c8446a', '#ff8f8a'], { at: [0, 9.9, 0] }).add(ball(.3, 6, 4), '#ffd23f', { at: [0, 11, 0] });
}
function cooler() { // кондиционер
  const o = new Shape().add(slab(3.2, .3, 2.2), '#4a3f7a').add(block(3, 2.1, 2, .2), ['#a9b6dc', '#eef3ff'], { at: [0, .3, 0] }); for (const x of [-.75, .75]) o.add(cyl(.66, .66, .1, 14), '#46508f', { at: [x, 1.4, 1], turn: [PI / 2, 0, 0] }).add(ring(.66, .09, 4, 14), '#ffffff', { at: [x, 1.4, 1.06] }).add(cube(1.15, .16, .06), '#c9d5f5', { at: [x, 1.4, 1.12], turn: [0, 0, .6] }).add(cube(1.15, .16, .06), '#c9d5f5', { at: [x, 1.4, 1.12], turn: [0, 0, 2.17] }); return o;
}
function vents() { const o = new Shape(); for (const [x, z, h, r] of [[-1, 0, 3.4, .55], [.6, .5, 2.5, .45], [.9, -.9, 4.1, .4]]) o.add(cyl(r, r, h, 9), ['#7d8cc4', '#c6d3f7'], { at: [x, 0, z] }).add(ball(r * 1.5, 9, 6), ['#8f9fd4', '#ffffff'], { at: [x, h + r * .5, z] }).add(cyl(r * 1.12, r * 1.12, .22, 9), '#ff9a5a', { at: [x, h * .5, z] }); return o; }
function chimney() { const o = new Shape().add(slab(2.6, 4.4, 1.7), (x, y) => blend('#a63f55', '#e8785f', .5 + .5 * Math.sin(y * 9))).add(slab(3, .5, 2.1), '#ffd9b0', { at: [0, 4.3, 0] }); for (const x of [-.7, .7]) o.add(cyl(.42, .34, 1.1, 8), ['#d9583f', '#ff9a6a'], { at: [x, 4.7, 0] }); return o; }
function mast(h = 13) { // антенна с тарелкой
  const o = new Shape(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; o.add(cyl(.11, .07, h, 4), i ? '#e8ecff' : '#ff6a6a', { at: [Math.sin(a) * .5, 0, Math.cos(a) * .5] }); } for (let y = 1; y < h; y += 1.6) o.add(cyl(.62, .62, .16, 3, true), '#ff6a6a', { at: [0, y, 0] });
  o.add(lathe([[0, 0], [1, .2], [1.7, .8], [1.6, .84], [.9, .34], [0, .16]], 14), ['#b9c6f2', '#ffffff'], { at: [.5, h * .55, .5], turn: [1.1, .6, 0] }); for (const y of [.8, .88]) o.add(cube(3, .12, .12), '#e8ecff', { at: [0, h * y, 0] }); return o;
}
function comb() { const o = new Shape().add(cyl(.1, .07, 5.4, 5), '#e8ecff'); [2.6, 2.1, 1.6, 1.1].forEach((w, i) => o.add(cube(w, .1, .1), '#e8ecff', { at: [0, 5.2 - i * .5, 0] })); return o; }
function greenhouse() { // теплица: каркас и светящееся нутро
  const o = new Shape(), g = new Shape(), W = 6, L = 9; o.add(slab(W + .5, .7, L + .5), ['#6a5aa8', '#a99be0']); g.add(slab(W, 2.9, L), ['#35b56a', '#c9ffd9'], { at: [0, .6, 0] }).add(cut([[-W / 2, 0], [W / 2, 0], [0, 2]], L), ['#c9ffd9', '#f2fff0'], { at: [0, 3.5, 0] });
  for (let i = 0; i <= 4; i++) { const z = -L / 2 + i * L / 4; for (const k of [-1, 1]) o.add(cube(.2, 3, .2), '#ffffff', { at: [k * W / 2, 2, z] }).add(cube(3.75, .2, .2), '#ffffff', { at: [k * W / 4, 4.52, z], turn: [0, 0, -k * .588] }); } for (const k of [-1, 1]) for (const y of [1.9, 3.5]) o.add(cube(.18, .18, L), '#ffffff', { at: [k * W / 2, y, 0] }); o.add(cube(.24, .24, L), '#ffffff', { at: [0, 5.56, 0] });
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) o.add(ball(.8, 7, 5), i % 2 ? ['#1f8a4a', '#6fdc6a'] : ['#e8344f', '#ff9a6a'], { at: [k * (W / 2 - .35), 1.3 + i % 2 * .4, -L / 2 + (i + .5) * L / 4], size: [.6, 1, 1] }); return [o, g];
}
function shed(c) { const o = new Shape().add(slab(4.6, 3.6, 4), [blend(c, '#2b2060', .3), c]).add(slab(5.2, .5, 4.6), blend(c, '#ffffff', .55), { at: [0, 3.6, 0] }).add(slab(1.5, 2.5, .2), '#2b2360', { at: [-.9, 0, 2] }).add(ball(.12, 5, 4), '#ffd23f', { at: [-.4, 1.2, 2.15] }), g = new Shape().add(slab(1.2, 1, .1), ['#ffb84a', '#ffe9a8'], { at: [1.1, 1.5, 2.02] }); return [o, g]; }
function balloon() { const o = new Shape(); o.add(lathe([[1.1, 0], [2.6, 2], [5, 5.6], [6, 9.4], [5.4, 13], [3, 15.6], [0, 16.4]], 20), (x, y, z) => C(Math.round((Math.atan2(x, z) / TAU + 1) * 10) % 2 ? '#ffffff' : '#ff9a9a'), { at: [0, 4.4, 0] }).add(cyl(.9, 1.15, 1.7, 8), ['#8a4f2c', '#dea05c']); for (const [x, z] of [[-.8, 0], [.8, 0], [0, .8], [0, -.8]]) o.add(cyl(.06, .06, 3, 3), '#5a3a4a', { at: [x, 1.6, z] }); return o; }
function lampPost(c) { // неоновая дуга: столб наклонён к дороге, но до неё не достаёт. Дорога в сторону +z
  const o = new Shape().add(cyl(.3, .2, 5.6, 6), ['#3b3272', '#7f72c4']).add(slab(1, .5, 1), '#2f285f'), g = new Shape().add(pipe([[0, 5, 0], [0, 6.6, .1], [0, 7.5, .8], [0, 7.7, 1.6]], .24, 8, 6), c).add(cube(.34, 3.2, .34), c, { at: [0, 2.8, .22] }); return [o, g];
}
// Большие смешные вывески
function mug() { const o = new Shape().add(lathe([[0, 0], [3.6, 0], [4.2, .8], [4.4, 8.4], [4, 8.4], [3.9, 7.4], [0, 7.4]], 20), (x, y, z) => y > 7.2 && Math.hypot(x, z) < 4.1 ? C('#ff3f8a') : blend('#7a2fd0', '#e08aff', y / 8.4)).add(pipe([[4.2, 7, 0], [7, 6.8, 0], [7.2, 3.4, 0], [4.2, 2.2, 0]], .6, 10, 7), '#ffd23f'); for (const [x, y] of [[-1.8, 5.2], [1.8, 5.2]]) o.add(ball(.85, 9, 7), '#ffffff', { at: [x, y, 4], size: [1, 1.1, .4] }).add(ball(.42, 8, 6), '#231a4a', { at: [x + .15, y, 4.4] }); return o.add(ring(1.3, .24, 5, 12, PI), '#ffffff', { at: [0, 3.9, 4.35], turn: [0, 0, PI] }).add(ball(1.5, 10, 6), ['#ff3f8a', '#ff9ac8'], { at: [-3.4, 7.6, 2.6], size: [.7, 1.7, .5] }); }
function tyre() { const o = new Shape().add(ring(4.4, 1.7, 9, 24), (x, y, z) => blend('#2c2658', '#6e66a8', .3 + .5 * (Math.round(Math.atan2(x, y) * 12) % 2))).add(ring(2.9, .35, 6, 20), '#ffd23f', { at: [0, 0, 1] }); for (let i = 0; i < 5; i++) o.add(cube(.7, 5.4, .5), '#e6edff', { turn: [0, 0, i / 5 * PI] }); return o.add(ball(.9, 10, 6), '#ffd23f', { size: [1, 1, .6] }); }
function taxi() {
  const o = new Shape().add(block(4.6, 1.7, 9.4, .5), ['#f09a12', '#ffd83f'], { at: [0, .8, 0] }).add(block(4, 1.8, 4.8, .5), (x, y) => y > 1.4 ? C('#ffd83f') : C('#2b3f8f'), { at: [0, 2.4, .3] }).add(slab(1.7, .9, .8), ['#ffffff', '#fff6b0'], { at: [0, 4.2, .3] }); for (const x of [-2.1, 2.1]) for (const z of [-2.9, 2.9]) o.add(cyl(.95, .95, .7, 12).translate(0, -.35, 0), '#2b2354', { at: [x, .95, z], turn: [0, 0, PI / 2] }).add(cyl(.5, .5, .8, 10).translate(0, -.4, 0), '#ffffff', { at: [x, .95, z], turn: [0, 0, PI / 2] });
  for (let i = 0; i < 12; i++) for (const k of [-1, 1]) o.add(cube(.06, .36, .7), i % 2 ? '#231a4a' : '#ffffff', { at: [k * 2.32, 1.85, -4.1 + i * .74] }); for (const x of [-1.5, 1.5]) o.add(ball(.5, 8, 6), '#fffbe0', { at: [x, 1.7, 4.6], size: [1, 1, .5] }); return o;
}

/* ---------- тема ---------- */
const theme = {
  look: { shade: .3, air: `c=mix(c,mix(eMid,eLow,.6)*(.5+.25*n2(at.xz*.03+time*.05)),smoothstep(2.,-52.,at.y)*.72);`, rim: ['#ffb0d8', .5], haze: ['#ffb07a', .85], glow: { cut: .82, power: .5 }, grade: { sat: 1.12, tone: [1.01, 1, 1.01], deep: .2, edge: .22 } },
  drift: { n: 120, box: 54, size: [.05, .13], colors: ['#ffd9a0', '#ffb0d8', '#ffffff'], speed: [.9, .25, .3], sway: .9, shape: 'dot', add: true, power: .6 },
  // Рампа для скейтов: светящаяся сетка, по стенкам прыгает эквалайзер
  bowl: { low: '#5a4aa0', high: '#8a78cc', line: '#ffffff', out: ['#4a3f88', '#ff4fa3'], lip: '#3fe0ff', lamp: '#ffd23f',
    draw(c, { wide, half, tile, rnd }) { const n = 12, w = wide * 2 / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { c.fillStyle = ['#7868b4', '#7061ac', '#8070ba'][(i + j * 2) % 3]; c.fillRect(-wide + i * w, j * tile / 4, w + .02, tile / 4 + .02); c.fillStyle = 'rgba(40,28,96,.4)'; c.fillRect(-wide + i * w - .05, 0, .1, tile); c.fillRect(-wide, j * tile / 4 - .05, wide * 2, .1); }
      for (const k of [-1, 1]) { c.fillStyle = '#ffe14a'; c.fillRect(k * half - .16, 0, .32, tile); } },
    skin: `float m=abs(way.x),wall=smoothstep(8.6,9.6,m),cell=floor(way.y/1.5),beat=.5+.5*sin(time*2.6+cell*1.7)*sin(time*1.3+cell*.63),top=9.6+beat*5.2,row=floor(m/.75)*.75;vec2 f=abs(fract(vec2(way.y/1.5,m/.75))-.5);
      float on=wall*step(row,top)*smoothstep(.44,.38,f.x)*smoothstep(.42,.34,f.y);vec3 q=mix(vec3(.02,.75,1.),vec3(1.,.10,.42),clamp((row-9.)/6.,0.,1.));c=mix(c,q*.95,on*.8);
      float go=fract(way.y/9.-time*1.1),ar=smoothstep(.5,.35,abs(abs(way.x)*.55+fract(way.y/3.)*2.2-1.6))*(1.-smoothstep(2.4,3.,m));c+=vec3(1.,.62,.2)*ar*smoothstep(.0,.2,go)*smoothstep(.55,.25,go)*.45;` },
  sky: { top: '#241f6e', mid: '#8a4aa8', low: '#d8708e', sun: SUNSET, glow: '#ffb27a' },
  fog: ['#8d559f', 150, 780], light: { hemi: ['#cfc4ff', '#a0609c', 1.55], sun: ['#ffb27e', 2.7, [.42, .5, -.62]] }, shade: '#1b1440', halo: 1,
  // Сетка нужна только как высота крыш у дороги, сама земля убирается: внизу улицы
  ground: { x0: -96, x1: 426, z0: -254, z1: 246, cell: 6, tile: 9, base: () => 3, paint: () => tone.set('#ffffff'),
    map: () => picture(256, 256, (c, W, H) => { c.fillStyle = '#6b5a9e'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 3, H); c.fillRect(0, i * 64, W, 3); } }, true) },
  quiet: .3, road: { ink: '#ffffff', dark: '#2b2360', soft: .5,
    // Лужи после дождя: в них небо и неон, вдоль жёлтой линии бегут огни. Кусок круга узнаётся по way.y, метры круга ставит prepare
    prepare(track) { const f = v => v.toFixed(1), L = track.length, sky = track.skies[0], bowl = track.tubes.at(-1), tube = track.tubes[0], jump = track.ramps.filter(r => !r.fly).at(-1); this.skin = `
      float top_=max(1.-smoothstep(${f(sky.s - 14)},${f(sky.s - 12)},way.y),smoothstep(${f(L - 60)},${f(L - 58)},way.y)),bazaar=smoothstep(${f(sky.s + sky.len)},${f(sky.s + sky.len + 14)},way.y)*(1.-smoothstep(${f(tube.s - 14)},${f(tube.s)},way.y)),stage_=smoothstep(${f(bowl.s + bowl.len)},${f(bowl.s + bowl.len + 3)},way.y)*(1.-step(${f(jump.s)},way.y)),in_=smoothstep(0.,.3,side);
      c=mix(c,lit*mix(vec3(.075,.065,.145),vec3(.13,.115,.215),mod(floor((way.x+9.)/3.)+floor(way.y/3.),2.)),top_*in_*.82);c*=1.-.42*bazaar*in_;
      {vec2 h=vec2(way.x,way.y-32.);float r=length(h),e=(smoothstep(.34,.2,abs(r-6.6))+smoothstep(.34,.2,abs(abs(h.x)-2.2))*step(abs(h.y),3.4)+smoothstep(.34,.2,abs(h.y))*step(abs(h.x),2.2))*step(way.y,60.);c+=vec3(1.,.55,.16)*e*(.35+.3*sin(time*2.4));}
      float under=0.,wake=0.;for(int i=0;i<8;i++){vec3 k=at-karts_[i].xyz;float d=length(k.xz)+abs(k.y)*3.;under+=exp(-d*d*.28);wake+=sin(d*2.6-time*13.)*exp(-d*.42)*karts_[i].w;}
      vec2 rip=vec2(n2(at.xz*1.6+time*.4),n2(at.xz*1.6+9.-time*.3))-.5+wake*vec2(1.6,-1.6);vec3 R=reflect(-V,normalize(vec3(rip.x*.07,1.,rip.y*.07)));float pud=smoothstep(.55-.16*bazaar,.62-.12*bazaar,n2(way*vec2(.26,.10)+21.)*.8+n2(way*vec2(1.1,.5))*.2)*smoothstep(-.4,.4,side)*(1.-stage_),F=.28+.72*pow(1.-max(V.y,0.),3.),west=max(dot(normalize(R.xz+1e-4),normalize(vec2(.42,-.9))),0.);
      vec3 sky=mix(mix(eLow,eMid,smoothstep(0.,.25,R.y)),eTop,smoothstep(.1,.8,R.y));sky=mix(sky,sky*vec3(1.35,.9,.8)+vec3(.35,.10,.04)*eSun.r,west*west*.7);sky+=vec3(1.,.55,.22)*eSun.r*pow(west,24.)*smoothstep(.75,.1,R.y);
      float neon=pow(n2(vec2(atan(R.x,R.z)*9.,2.)),4.);sky+=mix(vec3(.05,.75,1.),vec3(1.,.12,.6),n2(vec2(atan(R.x,R.z)*4.,7.)))*neon*(1.5+bazaar)*smoothstep(.65,.05,R.y);c=mix(c,sky,pud*F*.88);c*=1.-.14*pud;
      float run=fract(way.y/14.-time*1.3),ln=smoothstep(.34,.2,abs(side-.5));c+=mix(vec3(1.,.72,.2),vec3(1.,.22,.62),last_)*ln*smoothstep(0.,.12,run)*smoothstep(.45,.15,run)*1.1;
      if(stage_>.0){vec2 q=way/1.5,k=abs(fract(q)-.5);float m=length(floor(q)+.5),w=pow(.5+.5*sin(m*1.1-time*5.),3.),g=smoothstep(.45,.38,max(k.x,k.y))*in_;c=mix(c,vec3(.03,.02,.10),stage_*in_*.8);c+=mix(vec3(0.,.55,1.),vec3(1.,.08,.5),.5+.5*sin(m*.5-time*1.7))*w*g*stage_*(1.1+.5*beat_);c+=vec3(1.,.62,.08)*min(under,1.)*g*stage_*.7;}`; },
    draw(c, { edge, half, tile, rnd }) {
      c.fillStyle = '#5a3a72'; c.fillRect(-edge, 0, edge * 2, tile); // обочина: черепица рядами
      for (const k of [-1, 1]) { const n = 20, h = tile / n, w = (edge - half) / 5; for (let j = 0; j < n; j++) for (let i = -1; i < 6; i++) { c.fillStyle = ['#6f4a86', '#66437e', '#7a528f'][(i + 1 + j * 2) % 3]; const x = half + (i + (j % 2) / 2) * w, a = Math.max(half, x), b = Math.min(edge, x + w); if (b > a) c.fillRect(k > 0 ? a : -b, j * h, b - a - .06, h - .1); } }
      c.fillStyle = '#7f83b2'; c.fillRect(-half, 0, half * 2, tile); const n = 3, w = half * 2 / n; // полотно: листы кровли со швами
      for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { c.fillStyle = ['#868ab9', '#777bab', '#8084b3'][(i + q * 2) % 3]; c.fillRect(-half + i * w, q * tile / 3, w, tile / 3); }
      for (let i = 0; i < 260; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.09)' : 'rgba(40,30,90,.1)'; const r = .06 + rnd() * .16; c.fillRect(-half + rnd() * half * 2, rnd() * tile, r, r); }
      c.fillStyle = 'rgba(48,38,104,.4)'; for (let i = 1; i < n; i++) c.fillRect(-half + i * w - .05, 0, .1, tile); for (let q = 0; q < 3; q++) c.fillRect(-half, q * tile / 3 - .05, half * 2, .1);
      for (const k of [-1, 1]) { c.fillStyle = '#4a3f88'; c.fillRect(k * half - .42, 0, .84, tile); c.fillStyle = '#ffe14a'; c.fillRect(k * (half - .5) - .2, 0, .4, tile); }
      c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-.22, (i + .25) * tile / 4, .44, tile / 8, .2); c.fill(); }
    } },
  // Труба: неоновый тоннель, кольца света летят навстречу, у краёв кольца цвет расходится
  tube: { low: '#16114a', high: '#2f2380', ring: '#7ff0ff', line: '#5a4ad0', ink: '#ffe14a', glass: '#ff9ad8', out: ['#3a2f86', '#ff4fa3'], rib: '#3fe0ff',
    skin: `{float s=p.y/15.+time_*1.5,d=.035;vec3 k=vec3(fract(s-d),fract(s),fract(s+d));vec3 b=smoothstep(.0,.05,k)*smoothstep(.34,.05,k);float hex=smoothstep(.10,.03,min(abs(fract(u*9.+step(.5,fract(p.y/3.))*.5)-.5),abs(fract(p.y/1.5)-.5)));c+=vec3(.05,.10,.42)*hex*.5*far;c+=b*mix(vec3(.10,.85,1.),vec3(1.,.14,.62),.5+.5*sin(p.y*.045+u*2.))*(.25+.75*smoothstep(.12,.55,u))*.95*dim;}`,
    legs: (() => { const o = new Shape().add(ring(CORE + .9, .5, 5, 14, PI * .74), '#7f72c4', { at: [0, CORE, 0], turn: [0, 0, -PI / 2 - PI * .37] }); for (const k of [-1, 1]) o.add(cube(1.3, 96, 1.5), ['#2f285f', '#8f82d8'], { at: [k * 7.6, -47, 0], turn: [0, 0, k * .055] }); return o; })(),
    gate(R) { const o = new Shape(), n = 24; for (let i = 0; i < n; i++) o.add(ring(R + 1.2, .8, 6, 3, TAU / n), i % 2 ? '#ff4fa3' : '#3fe0ff', { turn: [0, 0, i / n * TAU] }); return o.add(ring(R + 2.5, .22, 5, 40), '#fff3b0'); },
    get arch() { const o = new Shape(), G = 17.4, n = 9; for (let i = 0; i < n; i++) o.add(ring(G, .75, 6, 4, PI / n), i % 2 ? '#3fe0ff' : '#ff4fa3', { at: [0, .4, 0], turn: [0, 0, i / n * PI] }); return o.add(ring(G + 1.5, .25, 5, 34, PI), '#ffe14a', { at: [0, .4, 0] }); } },
  // Срезка: строительные леса, светлая фанера в стальной раме
  cut: { edge: '#ffcf28', side: '#8a80c0', sign: { back: '#ff3f8a' }, deck: true,
    draw(c, { half, edge, tile, rnd }) { c.fillStyle = '#7f76b8'; c.fillRect(-edge, 0, edge * 2, tile); const n = 4, h = tile / n; for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) { const w = half * 2 / 3; c.fillStyle = ['#5d6188', '#555980', '#656a92'][Math.floor(rnd() * 3)]; c.fillRect(-half + i * w, j * h, w, h); c.fillStyle = 'rgba(20,16,60,.45)'; c.fillRect(-half + i * w - .04, j * h, .08, h); for (const [u, v] of [[.35, .35], [w - .35, .35], [.35, h - .35], [w - .35, h - .35]]) { c.beginPath(); c.arc(-half + i * w + u, j * h + v, .09, 0, 7); c.fill(); } } c.fillStyle = 'rgba(20,16,60,.5)'; for (let j = 0; j < n; j++) c.fillRect(-half, j * h - .05, half * 2, .1);
      for (const k of [-1, 1]) { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ffcf28' : '#4a3f88'; const y = i * tile / 16; c.beginPath(); c.moveTo(k * (half - .5), y); c.lineTo(k * half, y + .4); c.lineTo(k * half, y + .4 + tile / 16); c.lineTo(k * (half - .5), y + tile / 16); c.fill(); } } chevrons(c, '#ffcf28', .25); },
    // Стальной настил: по нему вперёд бегут янтарные стрелки, в сварных швах отражается небо
    skin: `if(side>0.){float v=fract((way.y-abs(way.x)*.9)/6.5-time*1.25),b=smoothstep(.0,.06,v)*smoothstep(.22,.05,v)*smoothstep(3.6,2.6,abs(way.x));vec3 R=reflect(-V,vec3(0.,1.,0.));float F=pow(1.-max(V.y,0.),3.);c=mix(c,mix(eLow,eMid,smoothstep(0.,.3,R.y)),F*.5);c+=vec3(1.,.50,.08)*b*.55;}`,
    curb: { step: 2.1, wide: .7, get pieces() { return [['#ff8a1f', '#ffc23a'], ['#e6e0ff', '#ffffff']].map(p => { const o = new Shape(); for (const y of [.35, 1]) o.add(cube(.24, .24, 2.1), p, { at: [0, y, 0] }); return o.add(slab(.3, 1.15, .3), '#6f64b0'); }); } },
    get nose() { const o = new Shape().add(slab(2.2, .3, 2.2), '#4a3f88'); for (let i = 0; i < 5; i++) { const r = q => 1 - q * .15; o.add(cyl(r(i), r(i + 1), .48, 12), i % 2 ? '#ffffff' : '#ff6a2a', { at: [0, .3 + i * .48, 0] }); } return o; },
    gate: p => { const o = new Shape().add(cube(p * 2, 3.3, .4), '#5a1060', { at: [0, 8.3, 0] }); for (const k of [-1, 1]) lattice(o, 11.4, .55, '#ffcf28', 1.4, k * p); return o; } },
  landing: { low: '#4b4590', high: '#ffcf4a' }, ring: { a: '#ff5fb0', b: '#eaffff', trail: '#c8f8ff' },
  curb: { step: 2.6, wide: 1, multiple: 2, get pieces() { return [['#e0308a', '#ff78bd'], ['#d8d2ff', '#ffffff']].map(p => new Shape().add(slab(1, .9, 2.6), p).add(slab(.5, .24, 2.6), '#fff3b0', { at: [0, .9, 0] })); } },
  spring: { base: '#3a2f78', cap: '#ff3f7f', ink: '#7ff4ff' },
  pad: { low: '#ff3f7f', high: '#fff27a', rim: '#ffffff' }, ramp: { low: '#37358c', high: '#8a90f0' },
  sign: { post: '#4a3f88', rim: '#ffffff', back: '#ffcf28', ink: '#2b1f66' },
  arch: { back: '#ff3f8a', edge: '#5a1060', ink: '#ffffff', check: ['#ffffff', '#2b2360'],
    post: () => { const o = new Shape().add(slab(2, 1, 2), ['#4a3f88', '#8a7cd0']); for (const [x, z] of [[-.7, -.7], [.7, -.7], [.7, .7], [-.7, .7]]) o.add(slab(.26, 14.6, .26), '#ffd23f', { at: [x, .8, z] }); for (let y = 1.6; y < 14.6; y += 1.5) for (const [x, z, t] of [[0, .7, 0], [0, -.7, 0], [.7, 0, PI / 2], [-.7, 0, PI / 2]]) o.add(cube(1.9, .16, .16), '#ffe88a', { at: [x, y, z], turn: [0, t, .7] }); return o.add(ball(1.1, 12, 8), ['#ff3f8a', '#ff9ac8'], { at: [0, 16.2, 0] }); },
    beam: p => { const o = new Shape().add(cube(p * 1.72 + .5, 4, .5), '#5a1060', { at: [0, 11.9, 0] }); for (const y of [9.8, 14]) o.add(cube(p * 2, .34, .34), ['#ffb52e', '#fff0a8'], { at: [0, y, 0] }); for (let i = 0; i < 22; i++) o.add(ball(.36, 7, 5), pick(NEON, i / 5 % 1), { at: [(i - 10.5) * p * .083, 14.5, 0] }); return o; } },
  mover: () => drone(), build,
};
export default theme;

function drone() { // дрон-доставщик с коробкой
  const g = new T.Group(), body = new T.Group(), o = new Shape().add(block(1.7, .55, 1.3, .2), ['#ff9a2e', '#ffd23f'], { at: [0, 1.95, 0] }).add(ball(.5, 10, 6), ['#3fd0ff', '#d8f8ff'], { at: [0, 2.45, .1], size: [1, .7, 1] });
  o.add(slab(1.6, 1.3, 1.6), ['#c98a4a', '#efbd7c'], { at: [0, .45, 0] }).add(slab(1.63, 1.31, .3), '#ff4fa3', { at: [0, .45, 0] }).add(cube(.12, .4, 1.3), '#4a3f88', { at: [-.7, 1.85, 0] }).add(cube(.12, .4, 1.3), '#4a3f88', { at: [.7, 1.85, 0] }); for (const x of [-.3, .3]) o.add(ball(.13, 7, 5), '#231a4a', { at: [x, 1.25, .82] }); o.add(cube(.5, .1, .06), '#231a4a', { at: [0, .95, .82] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.add(cube(1.5, .16, .2), '#4a3f88', { at: [x * .95, 2.2, z * .7], turn: [0, -x * z * .6, 0] }).add(cyl(.16, .16, .5, 6), '#ff4fa3', { at: [x * 1.45, 2.15, z * 1.05] });
  const m = new T.Mesh(o.geometry(), new T.MeshLambertMaterial({ vertexColors: true })), s = new Shape(); for (const x of [-1, 1]) for (const z of [-1, 1]) s.add(cyl(.82, .82, .04, 14), '#ffffff', { at: [x * 1.45, 2.68, z * 1.05] });
  const fan = new T.Mesh(s.geometry(), new T.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: .5, depthWrite: false })); body.add(m, fan); g.add(body); return { group: g, pose(d, v, t) { body.position.y = .1 + Math.sin(t * 3) * .1; body.rotation.z = -v * .22; body.rotation.x = Math.sin(t * 2.3) * .05; } };
}

// Небо: закат вокруг солнца, напротив ночь со звёздами. tones: три цвета заката снизу вверх, три ночи, облака на закате и ночью. Берёт и «Вулкан»
export function heaven(sun, tones, disk = 1) {
  const [a0, a1, a2, b0, b1, b2, c0, c1] = tones.map(c => ({ value: C(c) }));
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { sun: { value: new T.Vector3(...sun).normalize() }, time: { value: 0 }, disk: { value: disk }, a0, a1, a2, b0, b1, b2, c0, c1 },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader: `varying vec3 dir;uniform vec3 sun,a0,a1,a2,b0,b1,b2,c0,c1;uniform float time,disk;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(dir);float y=max(d.y,0.),w=smoothstep(-.35,.95,dot(normalize(d.xz+1e-4),normalize(sun.xz)));
        vec3 c=mix(mix(b0,b1,smoothstep(0.,.3,y)),b2,smoothstep(.25,.8,y)),e=mix(mix(a0,a1,smoothstep(0.,.26,y)),a2,smoothstep(.2,.75,y));c=mix(c,e,w);
        vec2 q=d.xz/(y+.3)*40.,id=floor(q),f=fract(q)-.5;float r=h(id);c+=vec3(.9,.9,1.)*step(.88,r)*smoothstep(.15,.02,length(f-vec2(h(id+3.),h(id+7.))*.5+.25))*smoothstep(.12,.45,y)*(1.-w*.8);
        vec2 g=d.xz/(y+.16)*vec2(1.1,1.5);float cl=smoothstep(.52,.75,n(g+vec2(time*.012,0.))*.65+n(g*2.3+4.)*.35)*smoothstep(.03,.12,y)*smoothstep(.62,.25,y);c=mix(c,mix(c1,c0,w),cl*.6);
        float k=max(dot(d,sun),0.);c=mix(c,vec3(1.,.9,.55),smoothstep(.9925,.9935,k)*disk);c+=vec3(1.,.45,.2)*(.4*pow(k,40.)+.12*pow(k,6.));gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }), s = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); s.renderOrder = -9; s.frustumCulled = false; s.name = 'sky2'; return [s, t => { m.uniforms.time.value = t; }];
}

/* ---------- срезки: это берут и «Ёлка», «Вулкан», «Орбита» ---------- */
// Стрелки вперёд посередине срезки, для cut.draw: полотно срезки 13 метров в длину
export const chevrons = (c, tone, alpha = .5) => { c.globalAlpha = alpha; c.fillStyle = tone; c.beginPath(); for (const [x, y] of [[-1.5, 4], [0, 5.6], [1.5, 4], [1.5, 5.1], [0, 6.7], [-1.5, 5.1]]) c.lineTo(x, y); c.fill(); c.globalAlpha = 1; };
// Поставить над срезкой ряд дуг через каждые step метров, только там, где обе ноги (±foot от середины, радиус r) не лезут на главную дорогу. shape: сама дуга; где её не принял сторож, места не будет, put ставит остальное
export function overCut(w, lane, { foot, step, r = 1, ease = 6, gap = .8, shape }, put) {
  const { track, near, taken } = w, b = track.lanes[lane], rate = b.len / b.own, a = b.s + b.nose[0] / b.count * b.len + ease * rate, z = b.s + b.nose[1] / b.count * b.len - ease * rate, n = Math.max(1, Math.floor((z - a) / (step * rate))); let count = 0;
  for (let i = 0; i <= n; i++) { const s = mix(a, z, (i + .5) / (n + 1)), legs = [-foot, foot].map(d => track.place(s, d, 0, {}, lane)); if (legs.some(p => near(p.x, p.z) < track.edge + gap + r * .5)) continue; const p = track.place(s, 0, 0, {}, lane), all = w.land.constructor.gone, was = all.length, o = { x: p.x, y: p.y, z: p.z, a: p.a, turn: -p.a, s, i: count }; if (shape) { w.land.put(shape, o); if (all.length > was) { all.length = was; continue; } } count++; put?.(o); for (const q of legs) taken.push({ x: q.x, z: q.z, r }); }
  return count;
}

/* ---------- город ---------- */
function build(w) {
  const { track, land, glow, ground, rnd, group, calm } = w, { edge, length: L } = track, near = w.near, at = (s, d, up = 0) => { const p = track.place(s, d, up); return [p.x, p.y, p.z]; };
  for (const o of [...group.children]) if (o.name === 'ground') { group.remove(o); o.geometry.dispose(); }
  const time = clock(w, { env: ENV, dusk: { env: { eTop: '#0c1240', eMid: '#2f2a86', eLow: '#7a3f9e', eGnd: '#1a1440', eSun: '#8fa4ff' }, sun: ['#c8caf0', .6], hemi: ['#d2c8ea', '#8f5a92', .86] } }), { night, last: finale } = time; w.tick(time.tick);
  const [sky, tick] = heavens(SUNSET, [-.8, .42, .5], ['#ffa45a', '#f2588a', '#46309a', '#a4569e', '#443c9e', '#1d1d62', '#ffd0a8', '#9a5fb0', '#5a3a94', '#26266e', '#070a2c'], night, scene => time.fog(scene, theme.fog[0], '#33296e')); w.own(sky, calm ? null : tick);
  const sheets = WALLS.map(() => new Sheet()), ads = new Sheet(), live = new Screens(), low = '#c07ad8', put = (o, x, y, z, turn = 0, size = 1, to = land) => to.put(o, { x, y, z, turn, size });
  const away = (s, a, b) => { const q = track.wrap(s); return track.ramps.every(r => { const u = track.wrap(q - r.s + a); return u > a + b; }); }; // не ближе a до и b после трамплина

  /* Дома под дорогой: между ними мосты, за трамплинами провалы */
  const holes = [...track.ramps.filter(r => !r.fly).map(r => [r.s + r.len, r.s + r.len + 30, true]), ...track.skies.map(q => [q.s, q.s + q.len - 8, false]), ...track.tubes.filter(q => q.fold === 1).map(q => [q.s + 14, q.s + q.len - 14, false])].sort((a, b) => a[0] - b[0]), parts = []; let from = -46; const stop = L - 46;
  for (const hole of [...holes, [stop, stop]]) { // от провала до провала: дом, мост, дом, мост…
    const span = hole[0] - from, n = Math.max(1, Math.round((span + 18) / 82)), size = (span - (n - 1) * 18) / n;
    for (let i = 0; i < n; i++) { const a = from + i * (size + 18); parts.push({ a, b: a + size, house: true }); if (i < n - 1) parts.push({ a: a + size, b: a + size + 18 }); } if (hole[2]) parts.push({ a: hole[0], b: hole[1], jump: true }); from = hole[1];
  }
  const COAT = [['#7a68b8', 0, '#e6dcff'], ['#4f8fa8', 1, '#c4fbff'], ['#b8648c', 2, '#ffe0c4'], ['#6f78c8', 0, '#ffd6ec']]; let kind = 0;
  const roofs = new Shape(), flat = up => [-.07, up], lip = (list, k, W, base, top) => { // площадка сбоку от бортика и парапет
    const c = [{ d: edge + 1.3, up: -.045 }, { d: edge + W - .5, up: -.045 }, { d: edge + W - .5, up: .8 }, { d: edge + W, up: .8 }, { d: edge + W, up: -.8 }], tones = [base, base, top, top, top], r = c.map((o, i) => ({ d: o.d * k, up: o.up, c: tones[i] })); return ribbon(track, list, k > 0 ? r : r.reverse());
  };
  const addRibbon = (g, by) => { const o = new Shape(), a = g.attributes; o.p = Array.from(a.position.array); o.n = Array.from(a.normal.array); o.c = Array.from(a.color.array); o.i = Array.from(g.index.array); g.dispose(); land.put(o, { by }); };
  const wall = (sheet, a, b, y0a, y0b, y1a, y1b, u, len, tint) => sheet.quad([[a[0], y0a, a[2]], [b[0], y0b, b[2]], [b[0], y1b, b[2]], [a[0], y1a, a[2]]], [u / TILE[0], (y0a - STREET) / TILE[1], (u + len) / TILE[0], (Math.max(y1a, y1b) - STREET) / TILE[1]], blend(low, tint, clamp((y0a - STREET) / 60)), tint);
  const fits = (s, k, W) => { const p = track.place(s, k * (edge + W)); return near(p.x, p.z) > edge + W - .7; };
  for (const q of parts) {
    const mid = track.at((q.a + q.b) / 2), by = [mid.x, mid.z], list = steps(q.a, q.b, 2.5); q.w = {};
    for (const k of [-1, 1]) {
      let W = q.house ? 9 + rnd() * 9 : DECK; if (q.house) while (W > DECK && !list.every(s => fits(s, k, W))) W -= .7; W = q.w[k] = Math.max(DECK, W);
      const [base, , top] = COAT[kind % 4]; addRibbon(lip(list, k, W, q.house ? base : '#574a94', q.house ? top : q.jump ? '#ffcf28' : '#8f82d8'), by);
      const bottom = q.house ? null : 2.6, sheet = sheets[COAT[kind % 4][1]]; let u = 0;
      if (q.house) for (let i = 1; i < list.length; i++) { // стена до самой улицы
        const [s, t] = k > 0 ? [list[list.length - i], list[list.length - i - 1]] : [list[i - 1], list[i]], a = at(s, k * (edge + W)), b = at(t, k * (edge + W)), len = Math.hypot(a[0] - b[0], a[2] - b[2]); wall(sheet, a, b, STREET, STREET, a[1] - .7, b[1] - .7, u, len, '#ffffff'); u += len;
      } else { const g = ribbon(track, list, (k > 0 ? [[edge + W, -.7], [edge + W - .9, -bottom]] : [[-edge - W + .9, -bottom], [-edge - W, -.7]]).map(([d, up]) => ({ d, up, c: up < -1 ? '#3a2f78' : '#7a6cc8' }))); addRibbon(g, by); }
    }
    if (!q.house) addRibbon(ribbon(track, list, [{ d: edge + 4.4, up: -2.6, c: '#3a2f78' }, { d: -edge - 4.4, up: -2.6, c: '#3a2f78' }]), by);
    else { // торцы: их видно через провал
      const sheet = sheets[COAT[kind % 4][1]], face = (s, a, b) => { const p = at(s, a), r = at(s, b); wall(sheet, p, r, STREET, STREET, p[1] - .8, r[1] - .8, 0, Math.hypot(p[0] - r[0], p[2] - r[2]), '#ffe6f2'); }; face(q.a, -edge - q.w[-1], edge + q.w[1]); face(q.b, edge + q.w[1], -edge - q.w[-1]); kind++;
    }
  }
  const inHouse = s => { const a = track.wrap(s + 46) - 46; return parts.find(q => a >= q.a && a < q.b); };

  /* Небоскрёбы по сетке улиц. Рядом с дорогой только там, где не закрывают поворот */
  const cx = 162, cz = -8, towers = [], tints = ['#ffffff', '#ffd9ec', '#d9e4ff', '#ffe9c9', '#e2ffef'], caps = ['#7a68b8', '#4f8fa8', '#c06a8c', '#5f5aa8'];
  const hoard = [], box = (x, z, a, d, y0, y1, n, tint) => { const X = a / 2, Z = d / 2, sheet = sheets[n], q = [[-X, Z, X, Z, a, .92], [X, Z, X, -Z, d, .8], [X, -Z, -X, -Z, a, 1], [-X, -Z, -X, Z, d, .86]], u = Math.floor(rnd() * 8) * 3; for (const [x0, z0, x1, z1, len, k] of q) wall(sheet, [x + x0, 0, z + z0], [x + x1, 0, z + z1], y0, y0, y1, y1, u, len, tone.copy(C(tint)).multiplyScalar(k).clone()); };
  // Ущелье полёта: дома вплотную по обе стороны, внизу настоящая улица. На внутренней стороне поворота крыши низкие, чтобы видеть посадку
  for (const q of track.skies) for (const k of [-1, 1]) for (const s of [q.s - 14, q.s - 6, q.s + q.len + 6, q.s + q.len + 14]) { const p = track.place(s, k * (edge + 6)); w.taken.push({ x: p.x, z: p.z, r: 4 }); }
  const canyon = [];
  // Дом с проёмом во весь пролёт. hole: точки проёма [поперёк, вверх] от дороги, wide: полуширина дома, up: крыша над дорогой, deep: толщина. Внутри кольца света
  const rims = []; const holed = (s, hole, wide, up, deep, n, tint, colors) => {
    const p = track.at(s + deep / 2), t = [Math.cos(p.a), Math.sin(p.a)], f = [Math.sin(p.a), -Math.cos(p.a)], y0 = STREET - p.y, cap = blend(caps[n], '#ffffff', .3), dark = blend(low, tint, .15);
    const shape = new T.Shape([[-wide, y0], [wide, y0], [wide, up], [-wide, up]].map(q => new T.Vector2(...q))); shape.holes.push(new T.Path(hole.map(q => new T.Vector2(...q)))); const uv = (a, b) => [(a + wide) / TILE[0], (b - y0) / TILE[1]];
    for (const k of [-1, 1]) sheets[n].sheet(shape, [p.x + f[0] * k * deep / 2, p.y, p.z + f[1] * k * deep / 2], t, [f[0] * k, f[1] * k], uv, dark, tint, y0, up, k > 0);
    const at4 = (a, k, y) => [p.x + t[0] * a + f[0] * k * deep / 2, y, p.z + t[1] * a + f[1] * k * deep / 2]; for (const k of [-1, 1]) wall(sheets[n], at4(k * wide, -k, 0), at4(k * wide, k, 0), STREET, STREET, p.y + up, p.y + up, 0, deep, tint);
    const o = new Shape(), g = new Shape(), m = hole.length; o.add(slab(wide * 2 + 1.4, 1.4, deep + 1.4), cap, { at: [0, up - .6, 0] }).add(slab(wide * 1.2, 5, deep * .7), [blend(caps[n], '#2b2060', .3), cap], { at: [0, up + .6, 0] });
    for (let i = 0; i < m; i++) { const [a, b] = hole[i], [c, d] = hole[(i + 1) % m], len = Math.hypot(c - a, d - b), turn = Math.atan2(d - b, c - a); o.add(cube(len + .5, .8, deep + .6), i % 2 ? '#4a3f90' : '#584ba4', { at: [(a + c) / 2 + Math.sin(turn) * .4, (b + d) / 2 - Math.cos(turn) * .4, 0], turn: [0, 0, turn] }); }
    put(o, p.x, p.y, p.z, -p.a); canyon.push({ x: p.x, z: p.z, r: wide + 1 }); w.taken.push({ x: p.x, z: p.z, r: wide + 2 });
    const c = new T.CatmullRomCurve3(hole.map(([a, b]) => new T.Vector3(a * .985, b * .985 + .1, 0)), true, 'catmullrom', .12); const q = chase([[-deep / 2 - .3, .62, 0], [0, .3, 1], [deep / 2 + .3, .62, 0]].map(([z, r, i]) => new T.TubeGeometry(c, 90, r, 6, true).translate(0, 0, z)), w.air, colors, { n: 5, speed: .7, base: .55 }); q.position.set(p.x, p.y, p.z); q.rotation.y = -p.a; w.own(q);
    return p;
  };
  const oval = (a, b, y, n = 20) => Array.from({ length: n }, (_, i) => { const q = -(i + .5) / n * TAU, c = Math.cos(q), s = Math.sin(q); return [a * Math.sign(c) * Math.abs(c) ** .62, y + b * Math.sign(s) * Math.abs(s) ** .62]; });
  for (const q of track.skies) holed(q.s + q.len * .5, oval(edge + 5, 15.5, 6.5), 34, 25, 13, 1, '#ffffff', ['#ff4fa3', '#3fe0ff']);
  for (const q of track.tubes) if (q.fold === 1) for (const [k, n, up] of [[.36, 0, 40], [.68, 2, 32]]) holed(q.s + q.len * k, oval(CORE + 3.2, CORE + 3.2, CORE).map(([a, b]) => { const r = Math.hypot(a, b - CORE); return [a / r * (CORE + 3.1), CORE + (b - CORE) / r * (CORE + 3.1)]; }), 25, up, 15, n, n ? '#ffd9ec' : '#ffffff', ['#3fe0ff', '#ffe14a']);
  for (const q of track.skies) for (const k of [-1, 1]) for (let a = q.s + 5, i = 0; a < q.s + q.len - 26; i++) {
    const long = 17 + rnd() * 8, b = a + long, at0 = (a - q.s) / q.len, bend = track.curve(a + long / 2 + 10) * 100, inner = bend * k > .35, d0 = edge + 3.6 + rnd() * 2, d1 = d0 + 13, up = inner ? -5 - rnd() * 5 : k * track.curve(a + 55) * 100 > .35 ? 1 - rnd() * 5 : 13 + rnd() * 24, P = [at(a, k * d0), at(b, k * d0), at(b, k * d1), at(a, k * d1)]; a = b + 5;
    if (P.slice(2).some(p => near(p[0], p[2]) > 0 && near(p[0], p[2]) < edge + 2) || w.track.skies.some(o => o !== q) || canyon.some(o => o.r > 20 && [0, 1].some(j => Math.hypot(o.x - P[j][0], o.z - P[j][2]) < o.r * .66))) continue; const ring = k > 0 ? [P[1], P[0], P[3], P[2]] : P, top = P[0][1] + up, n = (i + (k > 0 ? 1 : 0)) % 3, sheet = sheets[n], area = ring.reduce((v, p, j) => { const o = ring[(j + 1) % 4]; return v + p[0] * o[2] - o[0] * p[2]; }, 0); if (area > 0) ring.reverse(); let u = i * 6;
    ring.forEach((p, j) => { const o = ring[(j + 1) % 4], len = Math.hypot(p[0] - o[0], p[2] - o[2]); wall(sheet, p, o, STREET, STREET, top, top, u, len, ['#ffffff', '#ffd9ec', '#d9e4ff'][i % 3]); u += Math.round(len); });
    const cap = new Shape(), c = C(blend(caps[n], '#ffffff', .25)), mx = (P[0][0] + P[2][0]) / 2, mz = (P[0][2] + P[2][2]) / 2; for (const p of ring) { cap.p.push(mix(mx, p[0], 1.05), top + .1, mix(mz, p[2], 1.05)); cap.n.push(0, 1, 0); cap.c.push(c.r, c.g, c.b); } for (const p of ring) { cap.p.push(mix(mx, p[0], 1.05), top - 1.2, mix(mz, p[2], 1.05)); cap.n.push(0, 1, 0); cap.c.push(c.r * .62, c.g * .62, c.b * .7); } cap.i.push(0, 1, 2, 0, 2, 3); for (let j = 0; j < 4; j++) { const o = (j + 1) % 4; cap.i.push(j + 4, o + 4, j, o + 4, o, j); } land.put(cap, { by: [mx, mz] });
    const neon = pick(NEON, i * .23 % 1), corner = P[0]; for (const p of [P[0], P[1]]) glow.put(new Shape().add(slab(.5, top - STREET - 24, .5), [blend(neon, '#5a2f90', .6), neon]), { x: mix(p[0], mx, -.02), y: STREET + 23, z: mix(p[2], mz, -.02) }); if (up > 8) { put(mastTall, mx, top, mz, i, .7); if (i % 2 === 0) { const f = at((b + b - long) / 2, k * (d0 - .35), Math.min(up - 5, 7)), W = long * .8; hoard.push([f[0], f[1], f[2], -track.at(b - long / 2).a - k * PI / 2, W, W / 2]); } }
    canyon.push({ x: mx, z: mz, r: 13 }); w.taken.push({ x: mx, z: mz, r: 13 });
  }
  const railAt = u => { const a = u * TAU; return [84 + Math.sin(a) * 41, 27 + Math.sin(a * 2) * 2.5, -4 + Math.cos(a) * 92]; }, rails = Array.from({ length: 48 }, (_, i) => railAt(i / 48));
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const x = cx + i * GRID, z = cz + j * GRID, q = near(x, z), a = 24 + rnd() * 7, d = 24 + rnd() * 7, r = Math.hypot(a, d) / 2, far = Math.hypot(i, j), n = rnd() * 3 | 0; if (far > 9.4 || canyon.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r * .8)) continue;
    const roof = q < 90 ? ground.height(x, z) : 4; let top = q > 90 ? 12 + rnd() * 70 + (far > 6 ? 30 : 0) : roof + 10 + rnd() * 40, level = q > edge + 3 + r;
    if (level && q < 90 && w.blocks(x, z, r, top - roof)) level = false; if (!level) top = q < 1 ? STREET + 5 + rnd() * 9 : roof - 12 - rnd() * 18; const tint = pick(tints, rnd()); if (rails.some(p => Math.hypot(p[0] - x, p[2] - z) < r + 4)) top = Math.min(top, 12 + rnd() * 6);
    box(x, z, a, d, STREET, top, n, tint); const cap = new Shape().add(slab(a + .8, 1.2, d + .8), [caps[n], blend(caps[n], '#ffffff', .4)]); put(cap, x, top - .3, z);
    if (level && top > 20) { if (rnd() < .6) { const s = .55 + rnd() * .2, up = 5 + rnd() * 12; box(x, z, a * s, d * s, top, top + up, n, tint); put(new Shape().add(slab(a * s + .6, 1, d * s + .6), [caps[n], blend(caps[n], '#ffffff', .4)]), x, top + up, z); top += up + 1; } if (rnd() < .7) put(mastTall, x, top, z, rnd() * 3, .8 + rnd() * .6); }
    if (q < 260) { towers.push({ x, z, a, d, r, top, level, q }); if (level) w.taken.push({ x, z, r: Math.max(a, d) / 2 + 1 }); }
  }

  /* Реклама на стенах башен, лицом к дороге, и неоновые полосы по углам */
  let ad = 0, shows = 0; const board = (x, y, z, turn, W, H, n = ad++ % 16) => { const c = Math.cos(turn), s = Math.sin(turn), p = (a, b) => [x + c * a, y + b, z - s * a]; ads.quad([p(-W / 2, -H / 2), p(W / 2, -H / 2), p(W / 2, H / 2), p(-W / 2, H / 2)], adBox(n)); };
  for (const [x, y, z, turn, W, H] of hoard) { board(x, y, z, turn, W, H); put(new Shape().add(cube(W + .8, H + .8, .4), '#2b2360'), x - Math.sin(turn) * .3, y, z - Math.cos(turn) * .3, turn); }
  for (const o of towers) if (o.level && o.q < 120) {
    let best = null; for (const [X, Z, turn, W, off] of [[0, 1, 0, o.a, o.d], [1, 0, PI / 2, o.d, o.a], [0, -1, PI, o.a, o.d], [-1, 0, -PI / 2, o.d, o.a]]) { const q = near(o.x + X * 30, o.z + Z * 30); if (!best || q < best.q) best = { X, Z, turn, W, off, q }; }
    const n = ad + shows, { X, Z, turn, W, off } = best, wide = W * .86, high = wide / 2, y = Math.min(o.top - 14 - high / 2, ground.height(o.x, o.z) + 13 + rnd() * 5), px = o.x + X * (off / 2 + .5), pz = o.z + Z * (off / 2 + .5); if (n % 5 < 2) { shows++; const c = Math.cos(turn), s = Math.sin(turn), p = (a, b) => [px + c * a, y + b, pz - s * a]; live.quad([p(-wide / 2, -high / 2), p(wide / 2, -high / 2), p(wide / 2, high / 2), p(-wide / 2, high / 2)], wide, high, shows % SHOWS); } else board(px, y, pz, turn, wide, high);
    put(new Shape().add(cube(wide + 1, high + 1, .5), '#2b2360'), o.x + X * (off / 2 + .2), y, o.z + Z * (off / 2 + .2), turn); const c = pick(NEON, rnd());
    for (const k of [-1, 1]) put(new Shape().add(slab(.6, o.top - STREET - 30, .6), [blend(c, '#5a2f90', .6), c]), o.x + X * off / 2 + Z * k * W / 2, STREET + 26, o.z + Z * off / 2 + X * k * W / 2, 0, 1, glow);
  }

  const taken = (x, z, r) => w.taken.push({ x, z, r });
  /* Над дорогой: галереи с окнами и связки труб. Не ниже девяти метров, у трамплинов ничего */
  const over = (s, f) => { const h = inHouse(s); if (h?.house && away(s, 26, 62) && Math.abs(track.wrap(s + L / 2) - L / 2) > 34) { const p = track.at(s); f(p, Math.max(p.y, track.at(s + 5).y, track.at(s - 5).y), h); return true; } };
  const gallery = c => { const o = new Shape(), g = new Shape(), W = edge * 2 + 11; o.add(slab(W, .8, 6), [blend(c, '#2b2360', .4), c], { at: [0, 9.6, 0] }).add(slab(W, .8, 6.6), blend(c, '#ffffff', .5), { at: [0, 14.6, 0] }).add(slab(W, 4.4, 5), '#4a3f88', { at: [0, 10.3, 0] }); for (const k of [-1, 1]) { o.add(slab(3, 9.8, 5), [blend(c, '#2b2360', .5), c], { at: [k * (edge + 3.7), 0, 0] }); for (const z of [-1, 1]) { for (let i = 0; i < 10; i++) g.add(cube(2.3, 2.7, .12), i % 3 ? ['#ffb84a', '#fff0b0'] : ['#ff7ab8', '#ffd0ea'], { at: [(i - 4.5) * 3.05, 12.4, z * 2.56] }); g.add(cube(W, .3, .2), '#3fe0ff', { at: [0, 9.9, z * 3.1] }); } } return [o, g]; };
  const tubes = new Shape(), W = edge + 4; [[10.4, 0, 1, '#ff8a4a'], [12.4, .4, .8, '#4fc4e0'], [10.3, 2, .65, '#ffd23f']].forEach(([y, z, r, c]) => { tubes.add(pipe([[-W, 0, z], [-W, y - 1.5, z], [-W + 1.6, y, z], [W - 1.6, y, z], [W, y - 1.5, z], [W, 0, z]], r, 40, 9), (x, yy) => Math.abs(Math.round(x / 4) * 4 - x) < .5 && yy > y - 1 ? C('#ffffff') : blend(c, '#ffffff', (yy - y + 1) * .14)); });
  const spans = [gallery('#ff7a5a'), gallery('#3fb0b8'), gallery('#e85fa0')]; let g3 = 0, last = -99;
  for (const p of parts) if (p.house && p.b - p.a > 40) for (const f of [.5, .7, .3]) { const s = mix(p.a, p.b, f); if (s - last < 70) continue; if (over(s, (o, y, h) => { if (h.w[1] < 5.4 || h.w[-1] < 5.4 || [-1, 1].some(k => { const e = track.place(s, k * (edge + 3.7)); return near(e.x, e.z) < edge + 3 || w.taken.some(q => Math.hypot(q.x - e.x, q.z - e.z) < q.r + 1.6); })) return; last = s; for (const k of [-1, 1]) { const e = track.place(s, k * (edge + 3.7)); taken(e.x, e.z, 2.8); } const t = g3++ % 4; if (t === 1) put(tubes, o.x, y, o.z, -o.a); else { const [a, b] = spans[g3 % 3]; put(a, o.x, y, o.z, -o.a); put(b, o.x, y, o.z, -o.a, 1, glow); } })) break; }

  /* Срезки: леса до самой улицы, над первой трубчатые рамы, вдоль второй щиты, как у стадиона */
  { const b = track.lanes[1], foot = b.edge + 1.5, frame = new Shape(), leg = lattice(new Shape(), 40, 2.6, '#ffb52e', 6.6); for (const k of [-1, 1]) { for (const z of [-1, 1]) frame.add(slab(.26, 10.6, .26), ['#ff8a1f', '#ffd23f'], { at: [k * foot, -.8, z] }); for (const y of [1.6, 4.6, 7.6]) frame.add(cube(.2, 2.9, .2), '#ffe27a', { at: [k * foot, y, 0], turn: [.72 * (y === 4.6 ? -1 : 1), 0, 0] }); } for (const z of [-1, 1]) for (const y of [8, 9.5]) frame.add(cube(foot * 2, .22, .22), '#ffd23f', { at: [0, y, z] }); for (let i = 0; i < 6; i++) frame.add(cube(.18, .18, 2), '#ffe27a', { at: [(i - 2.5) * foot * .38, 9.5, 0] }); frame.add(slab(foot * 1.2, .14, 1.9), '#d8c0a4', { at: [foot * .3, 9.62, 0] });
    overCut(w, 1, { foot, step: 17, r: .6, shape: frame }, p => { for (const k of [-1, 1]) { const q = track.place(p.s, k * foot, 9.7, {}, 1); w.light(q.x, q.y, q.z, 3.4, '#8a5a1a'); } });
    for (const lane of [1, 2]) overCut(w, lane, { foot: 5, step: 22, r: .1, ease: 2 }, p => land.put(leg, { x: p.x, y: STREET, z: p.z, turn: p.turn, size: [1, (p.y - 1.4 - STREET) / 40, 1] }));
    overCut(w, 2, { foot, step: 8.4, r: .6 }, p => { const k = track.curve(p.s, 2) > 0 ? -1 : 1, q = track.place(p.s, k * (foot + .5), 2.3, {}, 2), t = -q.a - k * PI / 2; board(q.x, q.y, q.z, t, 6.8, 3.4); put(new Shape().add(cube(7.3, 3.9, .35), '#2b2360').add(cube(7.3, .3, .5), '#ffe27a', { at: [0, 2.05, 0] }), q.x - Math.sin(t) * .24, q.y, q.z - Math.cos(t) * .24, t); }); }

  /* В полёте: внизу в два ряда идут летающие такси, за поворотом висит дирижабль */
  if (track.skies.length) { const q = track.skies[0], N = 18, m = new T.InstancedMesh(taxi().geometry(), new T.MeshLambertMaterial({ vertexColors: true }), N), o = new T.Object3D(), e = {}; m.name = 'taxi'; m.frustumCulled = false; for (let i = 0; i < N; i++) m.setColorAt(i, C(['#ffffff', '#ffc0dc', '#b8ecff'][i % 3]));
    w.own(m, t => { for (let i = 0; i < N; i++) { const way = i % 2 ? 1 : -1, u = ((i / N + t * (calm ? .02 : .055)) % 1 + 1) % 1, f = way > 0 ? u : 1 - u, dive = 1 - smooth(Math.min(u, 1 - u), 0, .2); track.at(q.s + 6 + f * (q.len - 28), e); const d = way * (4.5 + i % 3 * 3.4), up = -11 - i % 4 * 3.5 - dive * 34; o.position.set(e.x + Math.cos(e.a) * d, e.y + up + Math.sin(t * 1.5 + i) * .4, e.z + Math.sin(e.a) * d); o.rotation.set(dive * (u < .5 ? -.7 : .7), -e.a + (way > 0 ? PI : 0), 0, 'YXZ'); o.scale.setScalar(.8); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true; }); const trails = w.own(tails(m, w.air, night));
    const zep = new Shape().add(ball(1, 26, 16), (x, y) => blend('#d83a80', '#ffc4dc', y * .5 + .5), { size: [25, 8.5, 8.5] }).add(block(9, 3, 4, .8), ['#4a3f88', '#a99be0'], { at: [0, -11, 0] }).add(ball(1.5, 10, 7), '#ffd23f', { at: [25, 0, 0] }); for (const a of [0, PI / 2, PI, -PI / 2]) zep.add(cut([[0, 0], [7, 0], [9, 7], [4, 7]], .5), ['#ffd23f', '#fff0a8'], { at: [-24, 0, 0], turn: [a, 0, 0] }); const X = 104, Y = 84, Z = -262; put(zep, X, Y, Z, -.25); for (const k of [0, PI]) board(X + Math.sin(-.25 + k) * 8.9, Y, Z + Math.cos(-.25 + k) * 8.9, -.25 + k, 20, 10, 2); }

  /* Вдоль дороги: фонари, фермы мостов, потом всё, что бывает на крышах */
  const posts = NEON.map(lampPost); 
  for (let s = 20; s < L - 12; s += 23) for (const k of [-1, 1]) { const t = s + (k > 0 ? 0 : 11.5), p = track.place(t, k * (edge + 2.1)), n = Math.floor(s / 150) % 5; if (track.skies.some(q => t > q.s - 15 && t < q.s + q.len + 16) || near(p.x, p.z) < edge + 1.9 || w.taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + .9)) continue; const [o, g] = posts[(n + (k > 0 ? 0 : 1)) % 5], turn = -p.a - k * PI / 2; put(o, p.x, p.y - .1, p.z, turn); put(g, p.x, p.y - .1, p.z, turn, 1, glow); w.light(p.x, p.y + 7, p.z, 4.2, NEON[(n + (k > 0 ? 0 : 1)) % 5]); taken(p.x, p.z, .9); }
  const beam = (a, b, r, c, to) => { const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = v.length(); to.add(cube(r, r, len), c, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], turn: [-Math.asin(v.y / len), Math.atan2(v.x, v.z), 0] }); };
  for (const o of parts) if (!o.house) {
    const t = new Shape(), g = new Shape(), m = track.at((o.a + o.b) / 2), n = Math.round((o.b - o.a) / 6), step = (o.b - o.a) / n;
    for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const s = o.a + i * step, D = k * (edge + 4.6); if (o.jump) { const p = at(s + step / 2, D, .3); g.add(ball(.55, 8, 6), i % 2 ? '#ff4b4b' : '#ffcf28', { at: p }); continue; } // провал: только огни по краю
      const up = i => 5.6 * Math.sin(PI * i / n) + .8; beam(at(s, D, up(i)), at(s + step, D, up(i + 1)), .5, '#ffd23f', t); beam(at(s, D, 0), at(s + step, D, up(i + 1)), .28, '#ff9a3f', t); beam(at(s + step, D, 0), at(s + step, D, up(i + 1)), .34, '#ffd23f', t); }
    if (t.p.length) land.put(t, { by: [m.x, m.z] }); if (g.p.length) glow.put(g, { by: [m.x, m.z] });
    if (!o.jump) for (const k of [-1, 1]) { const p = at((o.a + o.b) / 2, k * (edge + 4.6)); taken(p[0], p[2], 1); }
  }
  // Поставить на крышу у дороги: r место, high высота. Возвращает точку или null
  const spot = (s, k, d, r, high, turn = 0) => { const h = inHouse(s); if (!h?.house || d + r > h.w[k] - .6 || s - r < h.a || s + r > h.b) return null; const p = track.place(s, k * (edge + d)); if (near(p.x, p.z) < edge + 1.3 + r || w.taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r) || high > 3 && w.blocks(p.x, p.z, r * .8, high)) return null; taken(p.x, p.z, r); return { x: p.x, y: p.y - .08, z: p.z, turn: -p.a - k * PI / 2 + turn, a: p.a }; };
  const every = (n, r, high, d, f, tries = 14) => { for (let i = 0; i < n; i++) for (let t = 0; t < tries; t++) { const s = ((i + rnd() * .9) / n + t * .37) % 1 * L, k = rnd() < .5 ? -1 : 1, p = spot(s > L - 46 ? s - L : s, k, d[0] + rnd() * (d[1] - d[0]), r, high); if (p) { f(p, k); break; } } };
  // Щиты лицом к едущим
  const stand = (W, H, y) => { const o = new Shape().add(cube(W + .7, H + .7, .5), '#2b2360', { at: [0, y, -.32] }); for (const x of [-W * .32, W * .32]) o.add(slab(.4, y + H / 2, .4), '#7f72c4', { at: [x, 0, -.8] }).add(cube(.24, y * 1.1, .24), '#7f72c4', { at: [x, y * .45, -1.7], turn: [.42, 0, 0] }); for (let i = 0; i < 5; i++) o.add(ball(.26, 6, 4), '#fff3b0', { at: [(i - 2) * W * .22, y + H / 2 + .7, .1] }); return o; }, big = stand(10.4, 5.2, 7), small = stand(7.2, 3.6, 4.6);
  every(13, 4.6, 9.8, [6, 11], (p, k) => { const t = -p.a - k * .5; put(big, p.x, p.y, p.z, t); board(p.x, p.y + 7, p.z, t, 10.4, 5.2); }, 40); every(16, 3.2, 6.6, [5, 8], (p, k) => { const t = -p.a - k * .45; put(small, p.x, p.y, p.z, t); board(p.x, p.y + 4.6, p.z, t, 7.2, 3.6); }, 30);
  // Три большие вывески-фигуры
  const plinth = new Shape().add(slab(6, 3, 6), ['#4a3f88', '#9488dc']).add(slab(6.6, .5, 6.6), '#ffd23f', { at: [0, 3, 0] }); let gag = 0;
  for (const [f, y, r, high, size] of [[mug(), 3.4, 4.2, 12, 1], [tyre(), 9.4, 4.4, 15, 1], [taxi(), 3.5, 4.4, 9, 1.05], [mug(), 3.4, 4.2, 12, 1], [tyre(), 9.4, 4.4, 15, 1], [taxi(), 3.5, 4.4, 9, 1.05]]) for (let t = 0; t < 90; t++) { const s = ((gag + .55) / 6 + (t % 30 - 15) * .009) * L, p = spot(s, t % 2 ? 1 : -1, 6 + (t % 5), r, high); if (!p) continue; put(plinth, p.x, p.y, p.z, p.turn); put(f, p.x, p.y + y, p.z, p.turn + (gag % 3 === 2 ? PI / 2 : 0), size); w.light(p.x, p.y + y + 3, p.z, 9, '#5a2a70'); gag++; break; }
  const [frame, inner] = greenhouse(); every(9, 5, 5.8, [6.6, 11], p => { put(frame, p.x, p.y, p.z, p.turn + PI / 2, .9); put(inner, p.x, p.y, p.z, p.turn + PI / 2, .9, glow); w.light(p.x, p.y + 3, p.z, 8, '#1f6a3a'); }, 30);
  const casks = [barrel(), barrel('#3f5fa8', '#8fc4ff'), barrel('#a83f6a', '#ff9ab0')]; every(24, 2.8, 11, [4.4, 12], p => put(pick(casks, rnd()), p.x, p.y, p.z, rnd() * 3, .9 + rnd() * .2), 24);
  const sheds = ['#ff8a5a', '#4fc4c0', '#ffc04a', '#e86aa8'].map(shed); every(18, 2.9, 4.2, [4.4, 12], p => { const [o, g] = pick(sheds, rnd()); put(o, p.x, p.y, p.z, p.turn); put(g, p.x, p.y, p.z, p.turn, 1, glow); });
  // Бельё: верёвки стоят, простыни качаются
  const line = new Shape(), cloth = []; for (const z of [-4.4, 4.4]) line.add(cyl(.14, .11, 3.6, 5), '#ffe0b0', { at: [z, 0, 0] }).add(cube(.12, .12, 1.4), '#ffe0b0', { at: [z, 3.5, 0] }); for (const z of [-.6, .6]) line.add(cube(8.8, .05, .05), '#ffffff', { at: [0, 3.45, z] });
  every(14, 3.8, 3.4, [5, 9], p => { put(line, p.x, p.y, p.z, p.turn); for (const z of [-.6, .6]) for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 2; cloth.push({ x: p.x + Math.cos(p.turn) * u + Math.sin(p.turn) * z, y: p.y + 3.4, z: p.z - Math.sin(p.turn) * u + Math.cos(p.turn) * z, turn: p.turn, w: 1.1 + rnd() * .6, h: 1.3 + rnd() * 1.1, c: pick(['#ffffff', '#ff8fb8', '#ffe27a', '#8fe0ff', '#b8ff9a', '#ffb07a'], rnd()) }); } }, 24);
  if (cloth.length) { const m = new T.InstancedMesh(cube(1, 1, .06).translate(0, -.5, 0), new T.MeshLambertMaterial(), cloth.length), o = new T.Object3D(); o.rotation.order = 'YXZ'; cloth.forEach((c, i) => m.setColorAt(i, C(c.c))); m.name = 'cloth'; m.frustumCulled = false;
    w.own(m, t => { cloth.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.set(calm ? .1 : .16 + .2 * Math.sin(t * 2.1 + i * .7), c.turn, 0); o.scale.set(c.w, c.h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }); }
  const masts = [mast(), mast(10), comb()]; every(26, 1.3, 13, [3.6, 14], p => put(pick(masts, rnd()), p.x, p.y, p.z, rnd() * 6)); const bits = [cooler(), vents(), chimney(), cooler()]; every(96, 1.7, 3, [3.4, 14], p => { const n = rnd() * 4 | 0; put(bits[n], p.x, p.y, p.z, p.turn, .9 + rnd() * .3); }, 10); every(60, .9, 3, [2.6, 6], p => put(comb1, p.x, p.y, p.z, p.turn), 6);

  /* Огни проезжей части внизу */
  const street = picture(512, 512, (c, S) => { const m = S / GRID, road = 13 * m; c.fillStyle = '#33286e'; c.fillRect(0, 0, S, S); c.fillStyle = '#8a4394'; c.fillRect(0, 0, S, road); c.fillRect(0, 0, road, S); c.fillStyle = '#ffb35a'; for (let i = 0; i < 12; i++) for (const o of [.6, 12]) { c.beginPath(); c.arc(i * S / 12 + 10, o * m, 5, 0, 7); c.arc(o * m, i * S / 12 + 10, 5, 0, 7); c.fill(); } c.fillStyle = '#ffe6b0'; for (let i = 0; i < 10; i++) { c.fillRect(i * S / 10, 6.3 * m, S / 22, 4); c.fillRect(6.3 * m, i * S / 10, 4, S / 22); } }, true);
  const S = GRID * 32, floor = new T.PlaneGeometry(S, S).rotateX(-PI / 2), uv = floor.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 32, uv.getY(i) * 32); const f = new T.Mesh(floor, new T.MeshBasicMaterial({ map: street })); f.position.set(cx + GRID / 2 - 6.5, STREET, cz + GRID / 2 + 6.5); f.name = 'street'; w.own(f);
  const N = 420, cg = new T.InstancedBufferGeometry(), way = new Float32Array(N * 4), cc = new Float32Array(N * 3); cg.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < N; i++) { const side = rnd() < .5 ? 1 : -1, k = C(side > 0 ? '#fff0b8' : '#ff4a5a'); way.set([i % 2, (Math.floor(rnd() * 14) - 6.5) * GRID + side * 3 + (i % 2 ? cx : cz), rnd() * 616, side * (9 + rnd() * 8)], i * 4); cc.set([k.r, k.g, k.b], i * 3); }
  cg.setAttribute('way', new T.InstancedBufferAttribute(way, 4)); cg.setAttribute('tint', new T.InstancedBufferAttribute(cc, 3)); cg.instanceCount = N;
  const cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: `attribute vec4 way;attribute vec3 tint;uniform float time;varying vec2 v;varying vec3 c;void main(){v=position.xz;c=tint;float a=mod(way.z+time*way.w,616.)-308.;vec2 q=position.xz*vec2(2.,4.5);vec3 p=way.x<.5?vec3(${cx}.+a+q.y,${STREET + .6},way.y+q.x):vec3(way.y+q.x,${STREET + .6},float(${cz})+a+q.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying vec2 v;varying vec3 c;void main(){float k=max(0.,1.-length(v));gl_FragColor=vec4(c*k*1.6,1.);}', side: T.DoubleSide }), cars = new T.Mesh(cg, cm); cars.frustumCulled = false; cars.renderOrder = 3; cars.name = 'cars'; w.own(cars, t => { cm.uniforms.time.value = t * (calm ? .4 : 1); });

  // Провал за трамплином: пол из стекла, сквозь него видна настоящая улица внизу
  const glass = new T.ShaderMaterial({ uniforms: { map: { value: street }, off: { value: new T.Vector2(f.position.x, f.position.z) } }, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'varying vec3 p;varying vec2 g;void main(){p=position;g=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;varying vec2 g;uniform sampler2D map;uniform vec2 off;void main(){vec3 r=normalize(p-cameraPosition/${w.air.scale.toFixed(3)});float k=(${STREET}.-p.y)/min(r.y,-.12);vec3 h=p+r*k;vec2 q=(h.xz-off)*vec2(1.,-1.)/${GRID}.;
      vec3 c=mix(texture2D(map,q).rgb*1.15,vec3(.16,.12,.42),clamp(k/420.,0.,.75))*.7+vec3(.24,.24,.34);vec2 w=abs(fract(g+.5)-.5);float line=min(1.,max(smoothstep(.035,.02,w.x),smoothstep(.035,.02,w.y)));
      c=mix(c,vec3(.32,.8,1.),line*.8);c+=vec3(.5,.7,1.)*.12*smoothstep(.45,.5,fract((g.x+g.y)*.25))*smoothstep(.62,.5,fract((g.x+g.y)*.25));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
  for (const o of parts) if (o.jump) { const h = track.half - .95, g = ribbon(track, steps(o.a + .4, o.b - 2, 2), [{ d: -h, up: .015, u: -2.5 }, { d: 0, up: .015, u: 0 }, { d: h, up: .015, u: 2.5 }], { tile: 3.3 }), m = new T.Mesh(g, glass); m.name = 'glass-floor'; m.matrixAutoUpdate = false; w.own(m); }

  /* Воздушные шары, кран, телебашня */
  const air = [[84, 40, -86, '#ff5a7a'], [-62, 62, -150, '#ffc93c'], [170, 44, -240, '#4fd0ff'], [262, 52, 40, '#8dff7a'], [96, 60, 50, '#ff9a4a'], [20, 70, 226, '#c08aff'], [262, 40, -100, '#ff6fc0'], [400, 52, -60, '#ffd23f']], bm = new T.InstancedMesh(balloon().geometry(), new T.MeshLambertMaterial({ vertexColors: true }), air.length), o3 = new T.Object3D(); air.forEach((a, i) => bm.setColorAt(i, C(a[3]))); bm.name = 'balloon'; bm.frustumCulled = false;
  w.own(bm, t => { air.forEach(([x, y, z], i) => { const k = calm ? .3 : 1; o3.position.set(x + Math.sin(t * .1 + i * 2) * 5 * k, y + Math.sin(t * .35 + i) * 2.4 * k, z + Math.cos(t * .09 + i) * 5 * k); o3.rotation.y = t * .05 + i; o3.scale.setScalar(1.15); o3.updateMatrix(); bm.setMatrixAt(i, o3.matrix); }); bm.instanceMatrix.needsUpdate = true; });
  metro(); sights(); bazaar(); lamps();
  // Надземка кольцом внутри круга: рельс на опорах, поезд со светящимися окнами
  function metro() {
    const n = 120, pts = Array.from({ length: n }, (_, i) => railAt(i / n)), o = new Shape(), lit = new Shape(), bar = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), true), 160, 1.1, 5, true); o.add(bar, ['#4a3f88', '#b0a4f0']); lit.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(x, y - 1.2, z)), true), 160, .3, 4, true), '#3fe0ff');
    for (let i = 0; i < 14; i++) { const [x, y, z] = railAt((i + .5) / 14); o.add(slab(2.2, y - STREET - 1, 2.2), ['#2f285f', '#7f72c4'], { at: [x, STREET, z] }).add(slab(5, 1.4, 5), '#8f82d8', { at: [x, y - 2.4, z] }); } land.put(o, { by: [84, 0] }); glow.put(lit, { by: [84, 0] });
    const K = 6, body = new Shape().add(block(4.2, 4.4, 9.6, 1.1), (x, y) => y < 1 ? C('#ff4fa3') : y > 3.6 ? C('#ffffff') : C('#e6e0ff'), { at: [0, .8, 0] }), win = new Shape(); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) win.add(cube(.1, 1.7, 1.7), ['#ffc05a', '#fff2b8'], { at: [k * 2.12, 3.3, (i - 1.5) * 2.2] }); win.add(cube(2.8, 1.5, .1), '#bff4ff', { at: [0, 3.4, 4.84] });
    const a = new T.InstancedMesh(body.geometry(), w.solid, K), b = new T.InstancedMesh(win.geometry(), new T.MeshBasicMaterial({ vertexColors: true }), K), e = new T.Object3D(); a.name = 'metro'; b.name = 'metro-light'; a.frustumCulled = b.frustumCulled = false; w.own(b); w.own(a, t => { for (let i = 0; i < K; i++) { const u = t * (calm ? .012 : .034) - i * .0232, p = railAt(u), q = railAt(u + .004); e.position.set(...p); e.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]), 0); e.updateMatrix(); a.setMatrixAt(i, e.matrix); b.setMatrixAt(i, e.matrix); } a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; });
  }
  // Кит над ущельем, экран из света за последним трамплином, рой дронов и салют
  function sights() {
    const o = whale(w.air, night); o.scale.setScalar(2.5); w.own(o, t => { const a = t * (calm ? .03 : .085) + 2.2, x = 34 + Math.sin(a) * 52, z = -158 + Math.cos(a) * 44; o.position.set(x, 70 + Math.sin(a * 2) * 5, z); o.rotation.set(Math.sin(t * .3) * .06, Math.atan2(Math.cos(a) * 52, -Math.sin(a) * 44), Math.sin(a * 2) * .16, 'YXZ'); });
    const r = track.ramps.filter(r => !r.fly).at(-1), s = r.s + r.len + 15, p = track.at(s), W = edge * 2 + 9, H = 17, g = gate(w.air, 'ПРЫГАЙ', W, H, night); g.position.set(p.x, p.y + .6, p.z); g.rotation.y = -p.a; w.own(g); const air = lens(new T.PlaneGeometry(W, H).translate(0, H / 2, 0), w.air, { power: .008, chroma: .9, scale: 4, speed: 1.4, tint: '#d8c8ff', edge: .06 }); air.position.copy(g.position); air.rotation.copy(g.rotation); w.own(air); if (!calm) w.pass(s, (i, t, d) => g.hit(t, d)); // пролетел сквозь экран: по нему бежит волна
    const frame = new Shape(); for (const k of [-1, 1]) frame.add(cube(.7, H + 4, .7), ['#ff4fa3', '#3fe0ff'], { at: [k * (W / 2 + .4), H / 2 - .6, 0] }); frame.add(cube(W + 1.6, .7, .7), '#3fe0ff', { at: [0, H + .9, 0] }); glow.put(frame, { x: p.x, y: p.y, z: p.z, turn: -p.a });
    const [m, tick] = swarm(w.air, night); m.position.set(2, 130, -372); m.rotation.y = .08; w.own(m, t => tick(t, night.value * 2));
    w.own(salute(w.air, [[-60, 120, -250], [40, 138, -300], [120, 112, -270], [-120, 105, -120], [-110, 118, 60], [40, 126, 250], [170, 118, 270], [300, 120, 200], [420, 116, 30], [400, 128, -170], [230, 128, -290], [-150, 134, -300]], finale, NEON));
  }
  // Ночной рынок после посадки: гирлянды фонариков над дорогой, прилавки под навесами, пар
  // Голуби на крышах: взлетают перед первым картом, потом возвращаются
  { const at = [.03, .3, .56, .7, .915].map(f => f * track.length), birds = pigeons(at.map((s, n) => Array.from({ length: 13 }, (_, i) => { const k = i % 2 ? 1 : -1, d = k * (edge - 1.2 - (i * 7 % 5) * .85), p = track.place(s + (i * 11 % 13) * .9, d), r = track.at(s); return { x: p.x, y: p.y, z: p.z, dx: Math.cos(r.a) * k, dz: Math.sin(r.a) * k, wait: (i * 5 % 13) / 13 }; })), night); w.own(birds, calm ? null : birds.tick); if (!calm) at.forEach((s, n) => w.pass(s - 46, (i, t) => birds.scare(n, t))); }
  function bazaar() {
    const q = track.skies[0], from = q.s + q.len + 8, to = track.tubes[0].s - 8, tints = ['#ff5a4a', '#ffb52e', '#ff4fa3', '#ffe27a', '#ff7a3a'];
    for (let s = from, i = 0; s < to; s += 13, i++) { const P = edge + 2.3, ends = [-P, P].map(d => track.place(s, d)); if (ends.some(e => near(e.x, e.z) < edge + 1.7)) continue; const y = w.clear(s) + 3.4, o = new Shape(), g = new Shape(), p = track.at(s), n = 13, Y = x => y - 2.2 * (1 - (x / P) ** 2); for (const k of [-1, 1]) o.add(cyl(.22, .16, y + .4, 6), ['#3b3272', '#c8446a'], { at: [k * P, 0, 0] });
      o.add(pipe(Array.from({ length: 9 }, (_, j) => { const x = mix(-P, P, j / 8); return [x, Y(x), 0]; }), .06, 18, 4), '#ffd9a0'); for (let j = 0; j < n; j++) { const x = mix(-P, P, (j + .5) / n), c = tints[(j + i) % 5]; g.add(ball(.62, 9, 7), [blend(c, '#ffffff', .05), blend(c, '#fff0b0', .55)], { at: [x, Y(x) - .8, 0], size: [1, 1.2, 1] }).add(cyl(.24, .24, .16, 6), '#ffd23f', { at: [x, Y(x) - .16, 0] }); }
      put(o, p.x, p.y, p.z, -p.a); put(g, p.x, p.y, p.z, -p.a, 1, glow); for (const e of ends) taken(e.x, e.z, .8); if (i % 2 === 0) for (const k of [-.55, .55]) { const e = track.place(s, k * P, Y(k * P) - .8); w.light(e.x, e.y, e.z, 4.6, '#7a3a18'); } }
    const stall = c => { const o = new Shape(), g = new Shape(); o.add(slab(5, 1.2, 1.7), ['#5a3a6e', '#a0587a']).add(slab(5.3, .16, 2), '#ffd9a0', { at: [0, 1.2, 0] }); for (const x of [-2.4, 2.4]) o.add(cyl(.11, .11, 3.7, 5), '#ffe0b0', { at: [x, 0, .8] }).add(cyl(.11, .11, 4.3, 5), '#ffe0b0', { at: [x, 0, -1.3] }); for (let i = 0; i < 6; i++) o.add(cube(.9, .14, 3), i % 2 ? '#ffffff' : c, { at: [(i - 2.5) * .9, 4, -.1], turn: [.2, 0, 0] }); for (let i = 0; i < 9; i++) o.add(ball(.3, 6, 5), ['#ff5a4a', '#ffd23f', '#8dff7a'][i % 3], { at: [(i % 5 - 2) * .85, 1.5 + (i > 4 ? .3 : 0), i > 4 ? -.3 : .25] }); g.add(slab(4.6, 1.9, .1), ['#ff9a3a', '#ffe9a8'], { at: [0, 1.5, -1.3] }).add(ball(.34, 8, 6), '#fff0b0', { at: [-1.2, 3.2, .5] }).add(ball(.34, 8, 6), '#fff0b0', { at: [1.2, 3.2, .5] }); return [o, g]; }, stalls = ['#e8344f', '#2fb0a8', '#ff8a2e', '#8a4fd0'].map(stall), steam = []; let n = 0;
    for (let s = from; s < to; s += 6.4) for (const k of [-1, 1]) { const p = spot(s, k, 4.4 + (n % 3) * .5, 2.5, 4.4); if (!p) continue; const [o, g] = stalls[n % 4]; put(o, p.x, p.y, p.z, p.turn); put(g, p.x, p.y, p.z, p.turn, 1, glow); w.light(p.x, p.y + 2.6, p.z, 6, '#7a3f14'); if (n++ % 3 === 0) steam.push({ at: [p.x, p.y + 2.2, p.z], dir: [.3, 2.2, 0], spread: .5, n: 26, wide: .5 }); }
    if (steam.length) w.own(jets(steam, w.air, { fall: -.3, life: 2.6, size: [.7, 2.6], colors: ['#ffd9b8', '#b98ad0'], soft: true, power: .32, far: 120 }));
  }
  // Прожекторы над городом
  function lamps() { for (const [x, z, c, v] of [[60, -330, '#ffb0dc', 1], [430, -120, '#8fdcff', -1], [150, 260, '#ffd9a0', 1]]) { const b = w.own(ray([x, 40, z], [x, 270, z], [2.5, 17], c, .42), t => { const q = (calm ? .3 : 1) * t * .2 * v; b.quaternion.setFromEuler(new T.Euler(PI + Math.sin(q) * .3, 0, Math.sin(q * 1.3 + x) * .42)); }); } }
  crane(w, 112, -78); tvTower(w, 60, -330); tvTower(w, 470, 60, .8);

  const wm = WALLS.map((o, i) => facade(o, i, TILE, w.air, night, ['#d0588e', '#5a2f9a'])); group.add(live.mesh(w.air, night)); sheets.forEach((s, i) => { if (s.p.length) group.add(s.mesh(wm[i], 'tower')); });
  const am = adMap(); document.fonts?.load?.('900 100px Unbounded', 'КИСЕЛЬ').then(() => am.redraw()).catch(() => {}); group.add(ads.mesh(new T.MeshBasicMaterial({ map: am, vertexColors: true }), 'ads'));
}
const mastTall = new Shape().add(cyl(.5, .1, 14, 5), ['#7f72c4', '#ffffff']).add(ball(.6, 7, 5), '#ff4b5c', { at: [0, 14, 0] }), comb1 = comb();

function lattice(o, h, r, c, step = r * 2.2, X = 0) { for (const [x, z] of [[-r, -r], [r, -r], [r, r], [-r, r]]) o.add(slab(.4, h, .4), c, { at: [X + x, 0, z] }); const n = Math.round(h / step), q = h / n, len = Math.hypot(q, r * 2), a = Math.atan2(q, r * 2); for (let i = 0; i < n; i++) for (const [x, z, t] of [[0, r, 0], [r, 0, PI / 2], [0, -r, 0], [-r, 0, PI / 2]]) o.add(cube(len, .22, .22), c, { at: [X + x, (i + .5) * q, z], turn: [0, t, i % 2 ? a : -a] }); return o; }
function crane(w, x, z) { // башенный кран, стрела медленно ходит над домами внутри круга
  const [X, Z] = w.best(x, z, 18), H = 74, tower = lattice(new Shape(), H - STREET, 1.5, '#ffb52e').add(slab(5, 1, 5), '#ff7a3a', { at: [0, H - STREET, 0] }), arm = new Shape(); w.land.put(tower, { x: X, y: STREET, z: Z });
  arm.shape(lattice(new Shape(), 42, 1, '#ffc93c'), { turn: [PI / 2, 0, 0], at: [0, 2, 0] }).shape(lattice(new Shape(), 14, 1, '#ffc93c'), { turn: [-PI / 2, 0, 0], at: [0, 2, 0] }).add(cube(3.6, 4, 4), ['#5a5f8f', '#9aa2d4'], { at: [0, 1, -13] }).add(slab(2.4, 3, 2.6), ['#ff7a3a', '#ffb07a'], { at: [2.4, -1, 1] }).add(slab(.6, 8, .6), '#ffc93c', { at: [0, 3, 0] }).add(cyl(.08, .08, 22, 4), '#ffffff', { at: [0, -20, 32] });
  arm.shape(taxi(), { at: [0, -25, 32], size: 1 }); const m = new T.Mesh(arm.geometry(), w.solid); m.position.set(X, H + 1, Z); m.name = 'crane'; w.own(m, t => { m.rotation.y = 2.4 + Math.sin(t * .09) * (w.calm ? .3 : .8); });
}
function tvTower(w, x, z, k = 1) { const o = new Shape().add(lathe([[13, 0], [6, 40], [3.4, 92], [3, 120], [7, 126], [7, 134], [3, 139], [1.4, 150], [.3, 190]], 14), (a, y) => blend('#6a4ab0', '#ffb8d8', y / 170)), g = new Shape(); for (const [y, r, c] of [[130, 7.3, '#ffd23f'], [112, 3.6, '#3fe0ff'], [96, 4, '#ff4fa3'], [80, 4.6, '#3fe0ff'], [64, 5.3, '#ff4fa3']]) g.add(cyl(r, r, 2, 16, true), c, { at: [0, y, 0] }); w.land.put(o, { x, y: STREET, z, size: k }); w.glow.put(g, { x, y: STREET, z, size: k }); w.light(x, STREET + 130 * k, z, 26, '#8a5a20'); }
