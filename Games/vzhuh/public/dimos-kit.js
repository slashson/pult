// Кирпичики «Квартиры DiMos»: размеры, вещь из деталей (Toy), лист с рисунками, стены и то, что встречается в разных комнатах.
// Всё в метрах квартиры: x на восток, z на юг, y от пола. Метр квартиры — M метров макета дороги, точка (X0, Y0) это ноль трассы.
import { T, PI, TAU, C, blend, mix, smooth, Shape, ball, cyl, cube, block, ring, lathe, pipe, cut } from './world-kit.js';

export const M = 28, X0 = 6.25, Y0 = 3.9, FLOOR = -.03, HIGH = 2.6, SLAB = 1.2, EDGE = 11;
export const COUNTER = .6, OVEN = .46, DESK = .6, BED1 = .3, TABLE = .58, BED = .26, ROOF = .3, YARD = .25; // верх вещей, по которым едем: столешница кухни, дверца духовки, рабочий стол, первая кровать, обеденный стол, вторая кровать, снег на крыше и на террасе. Те же числа в heights трассы
export const NORTH = -.5, EAST = 7.7, NICHE = 7.9; // северная стена кухни, восточная стена коридора, ниша входной двери
export const outside = (x, z) => x < -.02 || x > 8.6 || z < (x < 4.2 ? -.06 : NORTH - .06) || z > (x < 4.2 ? 11.66 : 13.21); // за окном: крыша на севере, терраса на юге
export const BEVEL = [[4.2, .6], [5.27, .6], [5.27, 1.774], [4.965, 2.12], [4.2, 2.12]]; // западная часть столешницы: угол к духовке срезан ровно по краю дороги
export const WHITE = '#fbf8f2', INK = '#17161c', GOLD = '#d9a93f';
// Из чего сделано: лежит в четвёртом числе цвета, читает свет комнат (dimos-light.js)
export const MATT = 1, CLOTH = .75, GLOSS = .5, METAL = .25, FROST = .1;
export const shady = (c, k = .2) => Array.isArray(c) || typeof c === 'function' ? c : [blend(c, '#2f2540', k), C(c)]; // низ чуть темнее верха

// Детали в метрах квартиры, цвет: один, [низ, верх] или функция. of(GLOSS) и дальше всё глянцевое
export class Toy {
  s = new Shape(); kinds = []; big = []; bend = null; kind = MATT;
  of(kind) { this.kind = kind; return this; }
  #mark(from, r) { while (this.kinds.length < this.s.p.length / 3) this.kinds.push(this.kind); if (r > .11 * M) this.big.push([from, this.s.i.length]); return this; } // крупное отразится в плитке
  put(g, c, x = 0, y = 0, z = 0, turn = [0, 0, 0], size = 1) { g.computeBoundingSphere(); const from = this.s.i.length, r = g.boundingSphere.radius * Math.max(...[].concat(size)); this.s.add(g, shady(c), { at: [x * M, y * M, z * M], turn, size }); return this.#mark(from, r); }
  box(x0, z0, x1, z1, y0, y1, c) { return this.put(cube((x1 - x0) * M, (y1 - y0) * M, (z1 - z0) * M), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  soft(x0, z0, x1, z1, y0, y1, c, r = .05, turn = [0, 0, 0]) { const w = x1 - x0, h = y1 - y0, d = z1 - z0; r = Math.min(r, w / 2.05, h / 2.05, d / 2.05); return this.put(block(w * M, h * M, d * M, r * M).translate(0, -h * M / 2, 0), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, turn); }
  puff(x0, z0, x1, z1, y0, y1, c, r = .08, b = .03, turn = [0, 0, 0], n = 7) { return this.put(puff(x1 - x0, y1 - y0, z1 - z0, r, b, n), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, turn); }
  cyl(x, z, r, y0, y1, c, top = r, n = 14) { return this.put(cyl(r * M, top * M, (y1 - y0) * M, n), c, x, y0, z); }
  ball(x, y, z, r, c, sy = 1, n = 10) { return this.put(ball(r * M, n, Math.max(5, n * .7 | 0)), c, x, y, z, [0, 0, 0], Array.isArray(sy) ? sy : [1, sy, 1]); }
  spin(points, x, z, y, c, n = 18) { return this.put(lathe(points.map(([a, b]) => [a * M, b * M]), n), c, x, y, z); }
  rod(a, b, r, c, n = 6) { const p = new T.Vector3(...a), q = new T.Vector3(...b), v = q.clone().sub(p), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()), 'YXZ'); return this.put(cyl(r * M, r * M, v.length() * M, n), c, ...a, [e.x, e.y, e.z]); }
  wire(points, r, c, long = points.length * 5, n = 5, closed = false) { return this.put(pipe(points.map(p => p.map(v => v * M)), r * M, long, n, closed), c); } // провод, труба, лепнина
  flat(points, depth, c, x, y, z, turn = [0, 0, 0], bevel = 0) { return this.put(cut(points.map(p => p.map(v => v * M)), depth * M, bevel * M), c, x, y, z, turn); } // плоская фигура лицом к +z
  // Всё, что добавит f, качается: k(y) сила на высоте y метров. Качает шейдер из light.js (sway)
  sway(k, f) { const from = this.s.p.length / 3; f(this); this.bend ??= []; for (let i = from; i < this.s.p.length / 3; i++) this.bend[i] = Math.max(0, k(this.s.p[i * 3 + 1] / M)); return this; }
  add(o, x, z, turn = 0, y = 0, size = 1) {
    const base = this.s.p.length / 3, from = this.s.i.length, k = Math.max(...[].concat(size)); this.s.shape(o.s, { at: [x * M, y * M, z * M], turn: Array.isArray(turn) ? turn : [0, turn, 0], size });
    for (const v of o.kinds) this.kinds.push(v); if (o.bend) { this.bend ??= []; o.bend.forEach((v, i) => { this.bend[base + i] = v; }); } if (k > .6) for (const [a, b] of o.big) this.big.push([from + a, from + b]); return this;
  }
}
export const toy = f => { const o = new Toy(); f(o); return o; };
// Сетка из вещи: четвёртое число цвета говорит, из чего она
export const mesh = (o, m, name = 'thing') => {
  let g = o; if (!o.isBufferGeometry) { g = (o.s ?? o).geometry(); const c = g.attributes.color.array, n = c.length / 3, out = new Float32Array(n * 4); for (let i = 0; i < n; i++) { out[i * 4] = c[i * 3]; out[i * 4 + 1] = c[i * 3 + 1]; out[i * 4 + 2] = c[i * 3 + 2]; out[i * 4 + 3] = o.kinds?.[i] ?? 1; } g.setAttribute('color', new T.BufferAttribute(out, 4)); if (o.bend) { const b = new Float32Array(n); o.bend.forEach((v, i) => { b[i] = v; }); g.setAttribute('sway', new T.BufferAttribute(b, 1)); } }
  if (BROAD[name]) g = split(g, BROAD[name] * M); const q = new T.Mesh(g, m); q.name = name; return q;
};
// Свет ламп считается в вершинах (GLOW в dimos-light.js), поэтому крупные грани режем, пока все рёбра не короче long (в метрах квартиры, у отражения грубее). Ребро решает само за себя, и у соседних граней разрезы сходятся без щелей
const BROAD = { thing: .42, wall: .34, mirror: .8 };
function split(g, long) {
  const list = Object.values(g.attributes).map(a => ({ v: a.array, n: a.itemSize, more: [] })), at = Object.keys(g.attributes).indexOf('position'), base = g.attributes.position.count, id = [], mids = new Map(); let next = base;
  const get = (a, i, c) => i < base ? a.v[i * a.n + c] : a.more[(i - base) * a.n + c], far = (a, b) => { const p = list[at], x = get(p, a, 0) - get(p, b, 0), y = get(p, a, 1) - get(p, b, 1), z = get(p, a, 2) - get(p, b, 2); return x * x + y * y + z * z; };
  const mid = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mids.get(key); if (m === undefined) { mids.set(key, m = next++); for (const q of list) for (let c = 0; c < q.n; c++) q.more.push((get(q, a, c) + get(q, b, c)) / 2); } return m; };
  const cut = (a, b, c) => {
    const x = far(a, b) > long * long, y = far(b, c) > long * long, z = far(c, a) > long * long, n = x + y + z; if (!n) { id.push(a, b, c); return; }
    if (n === 1) { if (y) return cut(b, c, a); if (z) return cut(c, a, b); const m = mid(a, b); cut(a, m, c); cut(m, b, c); return; }
    if (n === 2) { if (!x) return cut(b, c, a); if (!y) return cut(c, a, b); const m = mid(a, b), q = mid(b, c); cut(m, b, q); if (far(a, q) < far(m, c)) { cut(a, m, q); cut(a, q, c); } else { cut(a, m, c); cut(m, q, c); } return; }
    const m = mid(a, b), q = mid(b, c), r = mid(c, a); cut(a, m, r); cut(m, b, q); cut(r, q, c); cut(m, q, r);
  };
  const old = g.index.array; for (let i = 0; i < old.length; i += 3) cut(old[i], old[i + 1], old[i + 2]); if (next === base) return g;
  Object.keys(g.attributes).forEach((k, i) => { const q = list[i], all = new Float32Array(next * q.n); all.set(q.v); all.set(q.more, q.v.length); g.setAttribute(k, new T.BufferAttribute(all, q.n)); }); g.setIndex(id); return g;
}
// Пухлая коробка: диванная подушка, матрас, пуф
export function puff(w, h, d, r = .08, b = .03, n = 7) {
  const g = new T.BoxGeometry(1, 1, 1, n, Math.max(3, n - 3), n), p = g.attributes.position, q = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = [0, 0, 0], o = [0, 0, 0]; r = Math.min(r, w / 2.05, h / 2.05, d / 2.05);
  for (let i = 0; i < p.count; i++) {
    const u = [p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2]; let long = 0; for (let k = 0; k < 3; k++) { const a = u[k] * half[k], c = Math.max(r - half[k], Math.min(half[k] - r, a)); v[k] = c; o[k] = a - c; long += o[k] * o[k]; }
    long = Math.sqrt(long) || 1; const s = [(1 - u[1] ** 2) * (1 - u[2] ** 2), (1 - u[0] ** 2) * (1 - u[2] ** 2), (1 - u[0] ** 2) * (1 - u[1] ** 2)]; for (let k = 0; k < 3; k++) { o[k] /= long; v[k] += o[k] * r + (Math.abs(u[k]) > .999 ? Math.sign(u[k]) * b * s[k] : 0); }
    p.setXYZ(i, v[0] * M, v[1] * M, v[2] * M); const t = [o[0] + u[0] * b * 2.5 / half[0] * Math.abs(o[1]), o[1], o[2] + u[2] * b * 2.5 / half[2] * Math.abs(o[1])], l = Math.hypot(...t) || 1; q.setXYZ(i, t[0] / l, t[1] / l, t[2] / l);
  }
  return g;
}

/* ---------- картинки: один лист на всю квартиру ---------- */
export const CELLS = { photos: [0, 0, 512, 384], towel: [896, 0, 128, 128], sony: [512, 256, 256, 64], ult: [768, 256, 192, 64], frame: [0, 384, 384, 256], poster: [384, 384, 256, 384], face: [640, 384, 384, 256], collage: [0, 640, 256, 256], bag: [256, 768, 256, 192], butterfly: [896, 640, 128, 128], mag: [512, 768, 192, 256], deer: [256, 640, 128, 128], kleinig: [0, 896, 170, 128], grid: [172, 898, 80, 124], piano: [704, 960, 320, 64], doormat: [0, 1024, 512, 512], pizza: [512, 1024, 512, 512], hob: [512, 1536, 512, 512], pallet: [0, 1536, 512, 512], sled: [0, 2048, 512, 512] };
export const SHEET = [1024, 2560];
export function sheet(c) {
  c.clearRect(0, 0, ...SHEET); const at = (k, f) => { const [x, y, w, h] = CELLS[k]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); f(w, h); c.restore(); }, big = '"Arial Black", sans-serif';
  at('photos', (W, H) => { // фотографии на стене коридора: пейзажи и пятна, лиц нет
    const tones = [['#7ab8f0', '#4fa05a'], ['#ffb87a', '#a84a5a'], ['#8fd8e8', '#e8d8a0'], ['#39426a', '#c88a9a'], ['#a8d870', '#3a6a4a'], ['#e8e2da', '#6a5a50'], ['#5a8ac8', '#f0d0a0'], ['#c8a0c8', '#3a3a5a']], spots = [[14, 8, 120, 86], [148, 20, 92, 120], [254, 4, 124, 88], [392, 26, 104, 78], [4, 108, 130, 92], [150, 154, 112, 80], [276, 104, 96, 124], [386, 118, 122, 88], [22, 214, 104, 128], [140, 248, 124, 90], [280, 242, 118, 84], [410, 220, 90, 118]];
    spots.forEach(([x, y, w, h], i) => { c.fillStyle = '#ffffff'; c.fillRect(x, y, w, h); const [a, b] = tones[i * 5 % 8], g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(.55, blendCss(a, b, .4)); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x + 6, y + 6, w - 12, h - 12); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x + w * (.3 + i % 3 * .2), y + h * .35, h * .13, 0, 7); c.fill(); c.fillStyle = 'rgba(20,20,40,.35)'; c.beginPath(); c.moveTo(x + 6, y + h - 6); c.lineTo(x + w * .4, y + h * .5); c.lineTo(x + w * .65, y + h * .72); c.lineTo(x + w - 6, y + h * .55); c.lineTo(x + w - 6, y + h - 6); c.fill(); }); });
  at('towel', (W, H) => { c.fillStyle = '#fbf6f0'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(200,44,62,.55)'; for (let i = 0; i < 6; i++) { c.fillRect(i * 22, 0, 9, H); c.fillRect(0, i * 22, W, 9); } });
  at('sony', (W, H) => { c.fillStyle = '#f4f4f8'; c.font = '700 56px Georgia, serif'; c.textAlign = 'center'; c.fillText('SONY', W / 2, 52, W - 12); });
  at('ult', (W, H) => { c.fillStyle = '#f4f4f8'; c.font = `900 42px ${big}`; c.textAlign = 'center'; c.fillText('ULT', W / 2, 48); });
  at('frame', (W, H) => { // чёрная картина над телевизором: ночная улица, в стекле огоньки
    c.fillStyle = '#e8e4dc'; c.fillRect(0, 0, W, H); const g = c.createLinearGradient(0, 14, 0, H); g.addColorStop(0, '#2b2d34'); g.addColorStop(1, '#0f1014'); c.fillStyle = g; c.fillRect(16, 14, W - 32, H - 28); c.fillStyle = '#3c3f48'; for (let i = 0; i < 9; i++) c.fillRect(26 + i * 38, 60 + i * 47 % 60, 30, H); for (let i = 0; i < 130; i++) { const u = Math.abs(Math.sin(i * 127.1 + 3) * 43758.5) % 1, v = Math.abs(Math.sin(i * 311.7 + 9) * 24634.6) % 1; c.fillStyle = i % 4 ? '#ffe2a0' : '#fff6dc'; c.beginPath(); c.arc(24 + u * (W - 48), 22 + v * (H - 44), 1 + i % 3 * .8, 0, 7); c.fill(); } });
  at('poster', (W, H) => { // чёрно-белая графика у кровати: широкая шляпа, губы, плечи
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); const ink = '#121116', path = (...v) => { c.beginPath(); c.moveTo(v[0], v[1]); for (let i = 2; i < v.length; i += 4) c.quadraticCurveTo(v[i], v[i + 1], v[i + 2], v[i + 3]); c.closePath(); c.fill(); };
    c.fillStyle = ink; path(82, 116, 62, 190, 92, 262, 104, 236, 108, 200, 128, 238, 148, 200, 156, 236, 166, 258, 194, 190, 174, 116); c.fillStyle = '#ffffff'; path(94, 116, 92, 178, 128, 222, 164, 178, 162, 116); c.fillStyle = ink; path(110, 184, 119, 175, 128, 181, 137, 175, 146, 184, 128, 201, 110, 184); c.fillStyle = '#ffffff'; path(114, 186, 128, 183, 142, 186, 128, 191, 114, 186); c.fillStyle = ink;
    c.save(); c.translate(128, 118); c.rotate(-.08); c.beginPath(); c.ellipse(0, 0, 112, 36, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-60, 0); c.bezierCurveTo(-58, -96, -18, -92, 0, -76); c.bezierCurveTo(18, -92, 58, -96, 60, 0); c.fill(); c.restore(); path(46, 384, 50, 296, 104, 268, 70, 312, 74, 384); path(210, 384, 206, 296, 152, 268, 186, 312, 182, 384); path(84, 384, 92, 330, 128, 348, 164, 330, 172, 384); });
  at('face', (W, H) => { // чёрно-белый снимок в рамке на полу: горы и море
    c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, W, H); for (const [y, q] of [[90, '#a4a4a6'], [130, '#77777a'], [168, '#48484c']]) { c.fillStyle = q; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, y + Math.sin(x * .03 + y) * 22 + Math.sin(x * .011 + y * 3) * 26); c.lineTo(W, H); c.fill(); } c.fillStyle = '#f6f6f6'; c.beginPath(); c.arc(296, 52, 22, 0, 7); c.fill(); });
  at('collage', (W, H) => { // подушка с чёрно-белым узором
    c.fillStyle = '#e9e9ec'; c.fillRect(0, 0, W, H); for (let i = 0; i < 34; i++) { c.save(); c.translate(i * 83 % W, i * 59 % H); c.rotate(i * 1.3); c.fillStyle = ['#16161a', '#5a5a62', '#b4b4bc', '#2c2c34', '#fafafa'][i % 5]; c.fillRect(-26, -18, 52 + i % 4 * 9, 30 + i % 3 * 8); c.restore(); } });
  at('bag', (W, H) => { c.fillStyle = '#b88a5a'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a2a1e'; c.beginPath(); c.ellipse(W / 2, H / 2, 82, 50, 0, 0, 7); c.fill(); c.fillStyle = '#d8b48a'; for (let i = 0; i < 8; i++) { c.save(); c.translate(W / 2, H / 2 + 26); c.rotate(-1.1 + i * .31); c.beginPath(); c.ellipse(0, -36, 6, 26, 0, 0, 7); c.fill(); c.restore(); } });
  at('butterfly', () => { c.fillStyle = '#b9bcc4'; for (const k of [-1, 1]) { c.save(); c.translate(64, 64); c.scale(k, 1); c.beginPath(); c.ellipse(26, -18, 28, 20, -.6, 0, 7); c.ellipse(20, 20, 18, 15, .7, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#8b8f9a'; c.fillRect(61, 34, 6, 60); });
  at('mag', (W, H) => { c.fillStyle = '#f7f2ea'; c.fillRect(0, 0, W, H); c.fillStyle = '#c83a4a'; c.fillRect(0, 0, W, 60); c.fillStyle = '#ffffff'; c.font = `900 40px ${big}`; c.textAlign = 'center'; c.fillText('HAUS', W / 2, 46); c.fillStyle = '#7a8a5a'; c.fillRect(18, 76, W - 36, 110); c.fillStyle = '#4a4440'; for (let i = 0; i < 4; i++) c.fillRect(18, 200 + i * 12, 150 - i * 22, 5); });
  at('deer', (W, H) => { // пижама: олени и снежинки на синем
    c.fillStyle = '#1a2040'; c.fillRect(0, 0, W, H); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { c.save(); c.translate(11 + i * 21.5 - j % 2 * 7, 12 + j * 21); c.scale(.62, .62); if ((i + j) % 2) { c.strokeStyle = '#f4f2f6'; c.lineWidth = 3.6; for (let k = 0; k < 3; k++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); } } else { c.fillStyle = '#ea2c40'; c.fillRect(-10, -3, 17, 8); c.fillRect(-10, 4, 4, 9); c.fillRect(3, 4, 4, 9); c.fillRect(4, -11, 5, 10); c.fillRect(5, -13, 11, 6); c.fillRect(0, -18, 3, 8); c.fillRect(8, -19, 3, 8); } c.restore(); } });
  at('kleinig', (W, H) => { c.fillStyle = '#fffdf8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9a050'; c.lineWidth = 4; c.strokeRect(6, 6, W - 12, H - 12); c.fillStyle = '#1c1a20'; c.textAlign = 'center'; c.font = 'italic 700 34px Georgia, serif'; c.fillText('eine', W / 2, 54); c.font = '700 24px Georgia, serif'; c.fillText('KLEINIGKEIT', W / 2, 86, W - 24); });
  at('grid', (W, H) => { c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#4a463e'; for (let i = 0; i < 6; i++) { c.fillRect(6 + i * 14, 0, 1.6, H); c.fillRect(0, 6 + i * 21, W, 1.6); } });
  at('doormat', (W, H) => { // коврик у входной двери: тёмный ворс, светлые полосы, резиновый край
    c.fillStyle = '#17161a'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a3532'; c.fillRect(22, 22, W - 44, H - 44); for (let i = 0; i < 2600; i++) { const x = 24 + i * 197 % (W - 52), y = 24 + i * 131 % (H - 56); c.strokeStyle = i % 3 ? 'rgba(20,16,16,.45)' : 'rgba(150,134,120,.32)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 - i % 11, y + 9); c.stroke(); }
    c.fillStyle = 'rgba(214,198,176,.62)'; for (let i = 0; i < 7; i++) c.fillRect(44, 52 + i * 62, W - 88, 17); });
  at('pizza', (W, H) => { // крышка коробки от пиццы
    c.fillStyle = '#d9b483'; c.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? 'rgba(120,80,40,.07)' : 'rgba(255,240,215,.16)'; c.fillRect(0, i * 8.6, W, 4); } c.strokeStyle = '#c4242f'; c.lineWidth = 12; c.strokeRect(26, 26, W - 52, H - 52); c.lineWidth = 4; c.strokeRect(44, 44, W - 88, H - 88);
    c.fillStyle = '#c4242f'; c.textAlign = 'center'; c.font = `italic 900 104px ${big}`; c.fillText('PIZZA', W / 2, 176, W - 130); c.save(); c.translate(W / 2, 330); c.beginPath(); c.moveTo(-104, -84); c.quadraticCurveTo(0, -132, 104, -84); c.lineTo(0, 128); c.closePath(); c.fill(); c.fillStyle = '#d9b483'; c.beginPath(); c.moveTo(-82, -66); c.quadraticCurveTo(0, -104, 82, -66); c.lineTo(0, 96); c.closePath(); c.fill(); c.fillStyle = '#c4242f'; for (const [x, y, r] of [[-30, -46, 18], [30, -40, 17], [0, 4, 17], [-4, 48, 11]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.restore(); });
  at('pallet', (W, H) => { // поддон: доски поперёк, щели, шляпки гвоздей, на досках иней
    c.fillStyle = '#1d1712'; c.fillRect(0, 0, W, H); const n = 7, q = H / n; for (let i = 0; i < n; i++) { const y = i * q + 5, h = q - 10; c.fillStyle = ['#a07a52', '#b58c60', '#96704a', '#ab8258'][i * 3 % 4]; c.fillRect(0, y, W, h); for (let k = 0; k < 9; k++) { c.strokeStyle = k % 3 ? 'rgba(60,34,14,.24)' : 'rgba(255,236,206,.2)'; c.lineWidth = 1 + k % 3; c.beginPath(); for (let x = 0; x <= W; x += 32) c.lineTo(x, y + (k + .5) * h / 9 + Math.sin(x / W * 9 + i * 2 + k) * 2.6); c.stroke(); }
      c.fillStyle = '#3c3430'; for (const x of [36, 60, W / 2 - 12, W / 2 + 12, W - 60, W - 36]) { c.beginPath(); c.arc(x, y + h / 2 + (x % 7 - 3) * 3, 4, 0, 7); c.fill(); } c.fillStyle = 'rgba(236,244,255,.8)'; for (let k = 0; k < 26; k++) { const x = (k * 151 + i * 97) % W; c.beginPath(); c.ellipse(x, y + (k % 2 ? 3 : h - 3), 12 + k % 5 * 7, 4 + k % 3 * 2, 0, 0, 7); c.fill(); } } });
  at('sled', (W, H) => { // санки сверху: красные рейки вдоль, белый узор
    c.fillStyle = '#0e1430'; c.fillRect(0, 0, W, H); const n = 6, q = W / n; for (let i = 0; i < n; i++) { const g = c.createLinearGradient(i * q, 0, (i + 1) * q, 0); g.addColorStop(0, '#8e1622'); g.addColorStop(.3, '#d8303f'); g.addColorStop(.7, '#c82434'); g.addColorStop(1, '#7c121d'); c.fillStyle = g; c.fillRect(i * q + 5, 0, q - 10, H); c.fillStyle = 'rgba(255,240,230,.16)'; for (let k = 0; k < 4; k++) c.fillRect(i * q + 14 + k * 17, 0, 2, H); }
    c.fillStyle = '#d9a868'; for (const y of [40, H - 76]) { c.fillRect(0, y, W, 36); c.fillStyle = '#3c3430'; for (let i = 0; i < n; i++) { c.beginPath(); c.arc((i + .5) * q, y + 18, 5, 0, 7); c.fill(); } c.fillStyle = '#d9a868'; }
    c.strokeStyle = '#fff4e6'; for (const [x, y, r] of [[W / 2, H / 2, 92], [W * .17, H / 2, 38], [W * .83, H / 2, 38]]) { c.save(); c.translate(x, y); for (let k = 0; k < 6; k++) { c.rotate(PI / 3); c.lineWidth = r * .1; c.beginPath(); c.moveTo(0, 0); c.lineTo(r, 0); c.moveTo(r * .45, 0); c.lineTo(r * .68, r * .24); c.moveTo(r * .45, 0); c.lineTo(r * .68, -r * .24); c.stroke(); } c.restore(); } });
  at('hob', (W, H) => { // варочная панель: чёрное стекло, четыре круга, две конфорки горячие
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b0b10'); g.addColorStop(.5, '#17171f'); g.addColorStop(1, '#0a0a0e'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = '#8f939e'; c.lineWidth = 7; c.strokeRect(4, 4, W - 8, H - 8);
    for (const [x, y, r, hot] of [[140, 150, 96, 1], [372, 150, 76, 0], [140, 356, 76, 0], [372, 356, 96, 1]]) { if (hot) { const q = c.createRadialGradient(x, y, 8, x, y, r); q.addColorStop(0, '#ff6a2a'); q.addColorStop(.65, '#e0301a'); q.addColorStop(1, '#5a0c0a'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(20,6,6,.6)'; c.lineWidth = 7; for (let k = 1; k < 5; k++) { c.beginPath(); c.arc(x, y, r * k / 5, 0, 7); c.stroke(); } } c.strokeStyle = '#d8dae0'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
    c.fillStyle = '#ff5a4a'; for (let i = 0; i < 8; i++) c.fillRect(150 + i * 28, H - 32, i % 3 ? 8 : 15, 8); });
  at('piano', (W, H) => { const n = 15, q = W / n; c.fillStyle = '#17171c'; c.fillRect(0, 0, W, H); for (let i = 0; i < n; i++) { c.fillStyle = '#fbfaf6'; c.fillRect(i * q + 1, 0, q - 2, H - 2); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(i * q + 1, H - 9, q - 2, 7); } c.fillStyle = '#121216'; for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) c.fillRect((i + 1) * q - 6, 0, 12, H * .6); });
}
const blendCss = (a, b, t) => '#' + blend(a, b, t).getHexString();
export class Cards { // плоские картинки с листа, лицом к +z, пока не повёрнуты
  p = []; uv = []; i = [];
  put(cell, x, y, z, w, h, turn = [0, 0, 0], part = [0, 0, 1, 1]) {
    const [u, v, a, b] = CELLS[cell], e = new T.Euler(...(Array.isArray(turn) ? turn : [0, turn, 0]), 'YXZ'), base = this.p.length / 3;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = new T.Vector3((i - .5) * w * M, (j - .5) * h * M, 0).applyEuler(e); this.p.push(q.x + x * M, q.y + y * M, q.z + z * M); this.uv.push((u + 1 + (a - 2) * mix(part[0], part[2], i)) / 1024, 1 - (v + 1 + (b - 2) * mix(part[3], part[1], j)) / SHEET[1]); }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  wrap(cell, x, z, r, y0, y1, turn = 0, arc = 2.4, n = 7) { // этикетка вокруг бутылки
    const [u, v, a, b] = CELLS[cell], base = this.p.length / 3; for (let i = 0; i <= n; i++) for (const j of [0, 1]) { const q = turn + (i / n - .5) * arc; this.p.push((x + Math.sin(q) * r) * M, mix(y0, y1, j) * M, (z + Math.cos(q) * r) * M); this.uv.push((u + 1 + (a - 2) * i / n) / 1024, 1 - (v + 1 + (b - 2) * (1 - j)) / SHEET[1]); }
    for (let i = 0; i < n; i++) { const q = base + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); } return this;
  }
  skin(cell, g, x, y, z, turn = [0, 0, 0]) { // мятая ткань, подушка: своя сетка, рисунок растянут по ней
    const [u, v, a, b] = CELLS[cell], e = new T.Euler(...(Array.isArray(turn) ? turn : [0, turn, 0]), 'YXZ'), base = this.p.length / 3, p = g.attributes.position, t = g.attributes.uv, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyEuler(e); this.p.push(q.x + x * M, q.y + y * M, q.z + z * M); this.uv.push((u + 1 + (a - 2) * t.getX(i)) / 1024, 1 - (v + 1 + (b - 2) * (1 - t.getY(i))) / SHEET[1]); }
    for (const i of g.index.array) this.i.push(base + i); return this;
  }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

/* ---------- ткань и поролон ---------- */
// Сетки в одну: положение, нормаль, uv, цвет. Комнаты складывают сюда всё, что из одной ткани
export function join(list) {
  const g = new T.BufferGeometry(), at = { position: [], normal: [], uv: [], color: [] }, id = []; for (const q of list) { const base = at.position.length / 3, n = q.attributes.position.count; for (const k of Object.keys(at)) { const v = q.attributes[k]; if (v) for (const x of v.array) at[k].push(x); else for (let i = 0; i < n * (k === 'uv' ? 2 : 3); i++) at[k].push(1); } for (const i of q.index.array) id.push(base + i); }
  for (const [k, v] of Object.entries(at)) g.setAttribute(k, new T.Float32BufferAttribute(v, k === 'uv' ? 2 : 3)); g.setIndex(id); return g;
}
// Брошенная вещь: мягкие складки, неровный круглый край. w × d метров, h высота складок, size метров на рисунок
export function crumple(w, d, h, seed = 0, n = 26, size = 0) {
  const g = new T.PlaneGeometry(2, 2, n, n).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, c = []; for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i), q = Math.max(Math.abs(u), Math.abs(v)), l = Math.hypot(u, v) || 1, r = mix(1, q / l, .62), a = Math.atan2(v, u), k = 1 + .07 * Math.sin(a * 3 + seed) + .05 * Math.sin(a * 5 + seed * 2.3), x = u * r * k * w / 2, z = v * r * k * d / 2;
    const e = 1 - q, f = 5.2 / Math.sqrt(w), s = Math.abs(Math.sin(x * f + seed + 1.1 * Math.sin(z * f * .7 + seed * 2))), t = Math.abs(Math.sin(z * f * 1.1 - seed + 1.2 * Math.sin(x * f * .6 + seed))), y = h * (.16 + .5 * Math.sqrt(s) * (.5 + .5 * t) + .34 * Math.sin(Math.min(1, e * 1.4) * PI / 2)) * Math.pow(smooth(e, -.02, .22), .7) + .006;
    p.setXYZ(i, x * M, y * M, z * M); if (size) uv.setXY(i, x / size + seed, -z / size); const m = .66 + .34 * Math.min(1, Math.sqrt(s) * .8 + .2) * (.75 + .25 * smooth(e, 0, .2)); c.push(m, m, m);
  } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// Край покрывала свисает с кровати [x0, z0, x1, z1] волнами. drop насколько вниз
export function skirt([x0, z0, x1, z1], h, drop, size, seed = 0) {
  const at = [], r = .05, line = (ax, az, bx, bz, nx, nz) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / .055)); for (let i = 0; i <= n; i++) at.push([mix(ax, bx, i / n), mix(az, bz, i / n), nx, nz]); }, turn = (x, z, a) => { for (let i = 1; i < 5; i++) { const q = a + i / 5 * PI / 2; at.push([x + Math.cos(q) * r, z + Math.sin(q) * r, Math.cos(q), Math.sin(q)]); } };
  line(x0 + r, z0, x1 - r, z0, 0, -1); turn(x1 - r, z0 + r, -PI / 2); line(x1, z0 + r, x1, z1 - r, 1, 0); turn(x1 - r, z1 - r, 0); line(x1 - r, z1, x0 + r, z1, 0, 1); turn(x0 + r, z1 - r, PI / 2); line(x0, z1 - r, x0, z0 + r, -1, 0); turn(x0 + r, z0 + r, PI);
  const p = [], uv = [], c = [], id = [], N = at.length, rows = [[-.035, 0, 0], [-.008, -.006, .03], [.014, -.03, .06], [.026, -.35, .3], [.034, -.7, .65], [.03, -1, 1]]; at.push(at[0]); at.forEach(([x, z, nx, nz], i) => { const u = i * .055, w = Math.sin(u * 11 + seed) * .5 + Math.sin(u * 23 + seed * 3) * .3, low = drop * (.86 + .14 * Math.sin(u * 3.1 + seed) + .08 * Math.sin(u * 7.7)); rows.forEach(([o, y, t], j) => { const q = o + w * .022 * t, e = y > -.05 ? y : y * low; p.push((x + nx * q) * M, (h + e) * M, (z + nz * q) * M); uv.push((x + nx * -e) / size, -(z + nz * -e) / size); const l = 1 - .38 * t + w * .1 * t; c.push(l, l, l); if (i && j) { const b = i * rows.length + j, a = b - rows.length; id.push(a - 1, b - 1, a, b - 1, b, a); } }); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
// Занавеска складками, лицом к +z, верх на нуле: w ширина, h вниз
export function curtain(w, h, folds, deep = .03, seed = 0) { const g = new T.PlaneGeometry(w * M, h * M, folds * 6, 5).translate(0, -h / 2 * M, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / M / w, y = -p.getY(i) / M / h; p.setXYZ(i, (x * w + .012 * Math.sin(x * folds * 9 + seed) * y) * M, p.getY(i), deep * (.55 + .45 * y) * Math.sin(x * folds * TAU + 1.1 * Math.sin(x * 7 + seed)) * M); } g.computeVertexNormals(); return g; }
// Чёрный акустический поролон: плитки по n штук, гребни то вдоль, то поперёк. Лицом к +z. skip: какие плитки пропустить
export function foam(nx, ny, size = .3, deep = .035, ridges = 7, skip = () => false) {
  const p = [], id = [], quad = (...v) => { const b = p.length / 3; for (const q of v) p.push(...q.map(e => e * M)); id.push(b, b + 1, b + 2, b, b + 2, b + 3); }; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (skip(i, j)) continue; const x = (i - nx / 2) * size, y = (j - ny / 2) * size, s = size / ridges, up = (i + j) % 2;
    for (let k = 0; k < ridges; k++) { const a = k * s, m = a + s / 2, b = a + s; if (up) { quad([x + a, y, .006], [x + m, y, deep], [x + m, y + size, deep], [x + a, y + size, .006]); quad([x + m, y, deep], [x + b, y, .006], [x + b, y + size, .006], [x + m, y + size, deep]); } else { quad([x, y + a, .006], [x + size, y + a, .006], [x + size, y + m, deep], [x, y + m, deep]); quad([x, y + m, deep], [x + size, y + m, deep], [x + size, y + b, .006], [x, y + b, .006]); } }
    quad([x, y, 0], [x, y, .012], [x, y + size, .012], [x, y + size, 0]); quad([x + size, y, .012], [x + size, y, 0], [x + size, y + size, 0], [x + size, y + size, .012]); quad([x, y, 0], [x + size, y, 0], [x + size, y, .012], [x, y, .012]); quad([x, y + size, .012], [x + size, y + size, .012], [x + size, y + size, 0], [x, y + size, 0]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}

/* ---------- стены, двери ---------- */
// Стена лицом внутрь комнаты. way: 'n' | 's' | 'w' | 'e' сторона комнаты, at: где стоит, [a, b]: вдоль, holes: [a, b, низ, верх]. Углы темнее, как в жизни
export function wall(o, way, at, a, b, tone, holes = []) {
  const flat = way === 'n' || way === 's', cuts = [...holes].sort((p, q) => p[0] - q[0]), panel = (u0, u1, y0, y1) => {
    if (u1 - u0 < .01 || y1 - y0 < .01) return; const nu = Math.max(1, Math.ceil((u1 - u0) / .5)), ny = Math.max(1, Math.ceil((y1 - y0) / .33)), g = new T.PlaneGeometry((u1 - u0) * M, (y1 - y0) * M, nu, ny), mid = (u0 + u1) / 2;
    o.put(g, (x, y) => { const u = mid + (way === 'n' || way === 'w' ? 1 : -1) * x / M, h = (y0 + y1) / 2 + y / M; return blend(blend(tone, '#5a4f70', .3), tone, Math.min(1, .35 + .65 * smooth(Math.min(u - a, b - u), -.05, .6)) * (.7 + .3 * smooth(h, 0, .5)) * (.84 + .16 * smooth(HIGH - h, 0, .35))); },
      flat ? mid : at, (y0 + y1) / 2, flat ? at : mid, [0, { n: 0, s: PI, w: PI / 2, e: -PI / 2 }[way], 0]); };
  let from = a; for (const [p, q, low, top] of cuts) { panel(from, p, 0, HIGH); panel(p, q, 0, low); panel(p, q, top, HIGH); from = q; } panel(from, b, 0, HIGH);
  // плинтус
  const k = { n: 1, s: -1, w: 1, e: -1 }[way]; from = a; for (const [p, q] of [...cuts.filter(h => h[2] < .1), [b, b]]) { if (p - from > .02) { const [u0, u1] = [Math.min(at, at + k * .016), Math.max(at, at + k * .016)]; flat ? o.box(from, u0, p, u1, 0, .07, '#e9e4da') : o.box(u0, from, u1, p, 0, .07, '#e9e4da'); } from = q; }
}
// Наличник вокруг проёма в стене: along 'x' проём вдоль x (стена z = at), иначе вдоль z
export function frame(o, along, at, a, b, top = 2.05, t = .075) { const w = .07; for (const [p, q, y0, y1] of [[a - w, a, 0, top + w], [b, b + w, 0, top + w], [a, b, top, top + w]]) along === 'x' ? o.box(p, at - t, q, at + t, y0, y1, WHITE) : o.box(at - t, p, at + t, q, y0, y1, WHITE); }
// Окно в стене: рама, створки, ручка. Стекло рисует ночь (dimos-light.js). way как у стены, parts: где перегородки
export function sash(o, way, at, a, b, y0, y1, parts = []) {
  const k = { n: 1, s: -1, w: 1, e: -1 }[way], flat = way === 'n' || way === 's', put = (u0, u1, v0, v1, d0, d1, c = WHITE) => { const [p, q] = [at + k * d0, at + k * d1].sort((x, y) => x - y); flat ? o.box(u0, p, u1, q, v0, v1, c) : o.box(p, u0, q, u1, v0, v1, c); }, w = .055; o.of(GLOSS);
  for (const [u0, u1, v0, v1] of [[a, b, y0, y0 + w], [a, b, y1 - w, y1], [a, a + w, y0, y1], [b - w, b, y0, y1], ...parts.map(p => [p - w * .8, p + w * .8, y0, y1])]) put(u0, u1, v0, v1, -.05, .03);
  o.of(METAL); for (const p of parts.length ? parts : [b - w * .5]) { const y = (y0 + y1) / 2 - .02; put(p - .012, p + .012, y - .05, y + .05, .03, .042, '#c9ccd4'); put(p - .01, p + .01, y - .13, y + .01, .042, .06, '#d8dbe2'); } o.of(MATT);
}
// Полотно двери: от петли вдоль +x, лицом к ±z. Нижняя филёнка прямая, верхняя с аркой, ручка серебряная
export const leafDoor = () => toy(o => {
  o.of(GLOSS).box(0, -.02, .86, .02, .01, 2.02, ['#ece7de', '#fffdf8']);
  for (const k of [-1, 1]) { const z = k * .021; o.of(MATT).wire([[.13, .16, z], [.73, .16, z], [.73, .84, z], [.13, .84, z]].flatMap((p, i, l) => { const q = l[(i + 1) % 4]; return [p, [mix(p[0], q[0], .5), mix(p[1], q[1], .5), z]]; }), .012, '#ddd6ca', 48, 5, true);
    const arch = [[.13, 1.0, z], [.43, 1.0, z], [.73, 1.0, z], [.73, 1.35, z], [.73, 1.7, z], [.68, 1.74, z], [.6, 1.76, z], [.52, 1.84, z], [.43, 1.88, z], [.34, 1.84, z], [.26, 1.76, z], [.18, 1.74, z], [.13, 1.7, z], [.13, 1.35, z]]; o.wire(arch, .012, '#ddd6ca', 60, 5, true);
    o.of(METAL).box(.765, Math.min(k * .02, k * .03), .815, Math.max(k * .02, k * .03), .84, 1.08, '#c9ccd4').rod([.79, .99, k * .03], [.79, .99, k * .07], .011, '#dfe2e8', 8).rod([.8, .99, k * .068], [.655, .99, k * .068], .011, '#dfe2e8', 8).of(GLOSS); }
});

/* ---------- вещи, которые есть в разных комнатах ---------- */
// Гном: борода, нос и колпак. legs: ноги свисают с полки
export const gnome = (hat, { h = .4, body = '#cfc6ba', beard = '#ffffff', legs = 0, trim = null } = {}) => toy(o => {
  o.of(CLOTH).cyl(0, 0, .1, 0, .17, [blend(body, '#2f2540', .3), body], .075, 14).ball(0, .14, .055, .08, [blend(beard, '#8a8090', .3), beard], 1.5, 12); const lean = [[0, .19, 0], [.01, .19 + h * .45, -.01], [.035, .19 + h * .8, -.025], [.07, .19 + h, -.02]];
  for (let i = 0; i < 3; i++) { const a = lean[i], b = lean[i + 1], r = [.108, .068, .03, .006]; const p = new T.Vector3(...a), q = new T.Vector3(...b), v = q.clone().sub(p), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()), 'YXZ'); o.put(cyl(r[i] * M, r[i + 1] * M, v.length() * M * 1.03, 16), [blend(hat, '#2f2540', .22), blend(hat, '#ffffff', .1)], ...a, [e.x, e.y, e.z]); }
  if (trim) o.put(ring(.1 * M, .024 * M, 7, 18), trim, 0, .2, 0, [PI / 2, 0, 0]).ball(.075, .2 + h, -.02, .03, trim, 1, 10); o.ball(0, .195, .118, .027, ['#d89478', '#ffc8a8'], 1, 10);
  for (const k of [-1, 1]) if (legs) { for (let i = 0; i < 7; i++) o.ball(k * .045, -.02 - i * legs / 7, .1, .017, i % 2 ? '#ffffff' : '#c2c2ca', 1.1, 7); o.ball(k * .045, -legs - .03, .125, .035, hat, [1, .8, 1.5], 9); } else o.ball(k * .045, .02, .07, .035, INK, [1, .7, 1.4], 8);
});
// Пуансеттия: слои острых листьев
export const poinsettia = (leafs, size = 1, pot = ['#8a6238', '#c79a5e'], wide = .32, tip = '#ffffff') => toy(o => {
  o.of(CLOTH); o.spin([[.055, 0], [.08, .02], [.1, .1], [.095, .16], [.085, .16], [.08, .1], [0, .1]].map(([a, b]) => [a * size, b * size]), 0, 0, 0, pot, 16); if (Array.isArray(pot)) for (let i = 0; i < 5; i++) o.put(ring((.083 + i * .004) * size * M, .008 * size * M, 4, 14), i % 2 ? pot[0] : pot[1], 0, (.03 + i * .028) * size, 0, [PI / 2, 0, 0]);
  const leaf = (long, w, c, x, y, z, turn, up) => { const g = new T.BufferGeometry(), p = [], id = []; for (let i = 0; i <= 3; i++) { const t = i / 3, q = w * Math.sin(PI * Math.pow(t, .8)) * .5 + .0005; for (const k of [-1, 0, 1]) p.push(k * q * M, (up * t - .35 * long * t * t + Math.abs(k) * q * .35) * M, t * long * M); if (i) for (const k of [0, 1]) { const a = (i - 1) * 3 + k; id.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a, a + 1, a + 3, a + 1, a + 4, a + 3); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); o.put(g, c, x, y, z, [0, turn, 0]); };
  for (let i = 0; i < 25; i++) { const a = i * 2.4, r = wide * size * Math.sqrt((i + .5) / 25) * .7, y = (.42 - (r / size) ** 2 * 1.6 + i % 3 * .012) * size, green = i > 18; for (let k = 0; k < 5; k++) leaf((green ? .11 : .1) * size, (green ? .06 : .05) * size, green ? ['#2c5c34', '#5a9a50'] : [blend(leafs, '#3a0818', .34), blend(leafs, tip, .05 + k % 2 * .12)], Math.cos(a) * r, y - (green ? .1 * size : 0), Math.sin(a) * r, a + k * TAU / 5, .035 * size); if (!green && i % 2 === 0) for (let k = 0; k < 3; k++) o.ball(Math.cos(a) * r + Math.cos(k * 2.1) * .008, y + .012 * size, Math.sin(a) * r + Math.sin(k * 2.1) * .008, .007 * size, k ? '#d8c23a' : '#9aa83a', 1, 5); }
  for (let i = 0; i < 6; i++) o.rod([0, .1 * size, 0], [Math.cos(i * 1.05) * .1 * size, .36 * size, Math.sin(i * 1.05) * .1 * size], .005 * size, '#4a7a3a', 4);
});
export const gift = (s, c, d, h = .9) => toy(o => { o.of(GLOSS).box(-s / 2, -s / 2, s / 2, s / 2, 0, s * h, c).of(CLOTH).box(-.018, -s / 2 - .004, .018, s / 2 + .004, 0, s * h + .004, d).box(-s / 2 - .004, -.018, s / 2 + .004, .018, 0, s * h + .004, d); for (const k of [-1, 1]) o.put(ring(.042 * M, .011 * M, 5, 12), d, k * .04, s * h + .03, 0, [0, 0, 0], [1, .7, 1]); o.ball(0, s * h + .015, 0, .018, d, .8, 7); });
export const sock = c => toy(o => o.of(CLOTH).soft(-.05, -.1, .05, .12, 0, .055, c, .027).soft(-.05, .06, .17, .15, 0, .055, c, .027).soft(-.053, -.118, .053, -.066, 0, .058, blend(c, '#ffffff', .4), .024).soft(-.0525, -.05, .0525, -.03, 0, .0575, blend(c, '#ffffff', .4), .024));
export const stick = toy(o => o.put(cyl(.0125 * M, .0125 * M, .075 * M, 10), '#fffdf6', 0, .0125, -.03, [PI / 2, 0, 0]).put(cyl(.0128 * M, .0128 * M, .032 * M, 10), ['#a86a34', '#d89a58'], 0, .0125, -.062, [PI / 2, 0, 0]).put(cyl(.0129 * M, .0129 * M, .004 * M, 10), '#38a8b8', 0, .0125, -.03, [PI / 2, 0, 0])); // стик от айкоса
export const dust = (r, seed) => toy(o => { o.of(CLOTH); for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, q = i ? r * .55 : 0; o.ball(Math.cos(a) * q, r * (.75 + .25 * Math.sin(i * 1.7)), Math.sin(a) * q, r * (i ? .55 : .8), ['#6f6a7a', '#b4aebe'], 1, 8); } o.of(GLOSS); for (const k of [-1, 1]) o.ball(k * r * .34, r * 1.12, r * .82, r * .24, '#ffffff', 1, 9).ball(k * r * .34, r * 1.12, r * 1.02, r * .12, INK, 1, 6); }); // пылевой комок смотрит на +z
// Обувь: колодка из арок от пятки к носку, носок к +z. high: голенище ботинка
export const shoe = (c, sole = '#f4f2ee', high = 0, accent = null) => toy(o => {
  const end = (t, k) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), k))), half = t => (.035 + .013 * smooth(t, .3, .72)) * end(t, 5), top = t => mix(.086, .047, smooth(t, .36, .74)) * end(t, 8), z = t => (t - .5) * .29, R = 13, K = 9;
  const last = (w, h, sharp) => { const p = [], id = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= K; j++) { const t = .5 - .5 * Math.cos(i / R * PI), a = j / K * PI, x = Math.cos(a), y = Math.sin(a); p.push(Math.sign(x) * Math.pow(Math.abs(x), sharp) * w(t) * M, Math.pow(y, sharp) * h(t) * M, z(t) * M); if (i && j) { const q = i * (K + 1) + j, b = q - K - 1; id.push(b - 1, b, q - 1, b, q, q - 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g; };
  o.of(MATT).put(last(t => half(t) * 1.13, t => .026 * Math.min(1, end(t, 12) * 1.4), .32), sole).of(CLOTH).put(last(half, top, .72), shady(c, .3));
  if (high) o.put(cyl(.035 * M, .039 * M, high * M, 16), shady(c, .3), 0, .05, -.072, [0, 0, 0], [1, 1, 1.28]).put(ring(.036 * M, .006 * M, 6, 18), blend(c, '#ffffff', .16), 0, .05 + high, -.072, [PI / 2, 0, 0], [1, 1.3, 1]).cyl(0, -.072, .034, .049 + high, .051 + high, '#08080a', .034, 14); else o.ball(0, .08, -.078, .022, '#1d1a22', [1.1, .42, 1.95], 14);
  o.of(MATT); for (let i = 0; i < 4; i++) { const t = .47 + i * .065; o.soft(-.021 + i * .002, z(t) - .0035, .021 - i * .002, z(t) + .0035, top(t) - .003, top(t) + .0035, accent ?? sole, .003); } if (accent) o.ball(0, .056, -.139, .017, accent, [1.2, 1.3, .5], 8);
});
export const bolster = (w, h, d = w) => { const g = ball(1, 26, 14), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = Math.max(Math.abs(x), Math.abs(z)) || 1, l = Math.hypot(x, z) || 1, f = mix(1, l / k, .8); p.setXYZ(i, x * f * w / 2 * M, p.getY(i) * h / 2 * M, z * f * d / 2 * M); uv.setXY(i, x * f * .46 + .5, z * f * .46 + .5); } g.computeVertexNormals(); return g; }; // подушка сеткой, рисунок ложится сверху
export const pillow = (w, h, c, kind = CLOTH, d = w) => toy(o => o.of(kind).put(bolster(w, h, d), c, 0, h / 2, 0));
// Пластиковая бутылка воды с зелёной крышкой: таких в квартире много
export const water = (c = '#a8dcc8', cap = '#6fd04a', h = .3, r = .038) => toy(o => { o.of(GLOSS).spin([[0, 0], [r * .8, 0], [r, .01], [r, h * .2], [r * .93, h * .22], [r, h * .24], [r, h * .6], [r * .9, h * .7], [r * .42, h * .86], [r * .38, h * .93], [0, h * .93]], 0, 0, 0, [blend(c, '#1f3c40', .35), blend(c, '#ffffff', .15)], 14).of(MATT).cyl(0, 0, r * 1.015, h * .3, h * .52, '#eef6f4', r * 1.015, 14).cyl(0, 0, r * 1.02, h * .37, h * .45, '#3aa89a', r * 1.02, 14).cyl(0, 0, r * .46, h * .91, h, cap, r * .46, 10); });
export const duckling = toy(o => o.of(GLOSS).ball(0, .028, -.004, .033, ['#d89a10', '#ffdc3a'], [1, .85, 1.25], 14).ball(0, .066, .022, .021, ['#f0b81a', '#ffe04a'], 1, 12).of(MATT).ball(0, .062, .044, .01, '#f0762a', [1.2, .5, 1], 8).ball(-.009, .072, .039, .0032, INK, 1, 6).ball(.009, .072, .039, .0032, INK, 1, 6));
export const slipper = (c = '#f0ccd2', inner = '#fff6f4') => toy(o => { // розовый пушистый тапок с заячьими ушками, носок к +z
  const f = [blend(c, '#8a5a6a', .3), blend(c, '#ffffff', .22)]; o.of(MATT).soft(-.05, -.125, .05, .12, 0, .018, '#cbb0b4', .016).of(CLOTH).soft(-.047, -.12, .047, .1, .016, .03, inner, .012);
  o.ball(0, .03, .062, .057, f, [.98, .86, 1.12], 18).put(ring(.041 * M, .0125 * M, 8, 20, PI), blend(c, '#ffffff', .45), 0, .03, .012, [-.18, 0, 0]); for (let i = 0; i < 11; i++) { const a = PI + i / 10 * PI; o.ball(Math.cos(a) * .05, .028, -.035 + Math.sin(a) * .088, .0165, blend(c, '#ffffff', .3), [1, .9, 1], 8); }
  for (const k of [-1, 1]) o.ball(k * .026, .108, .05, .019, f, [.95, 2.3, .6], 12).ball(k * .026, .108, .0585, .011, '#f7a8b8', [.9, 2.4, .5], 10).of(GLOSS).ball(k * .021, .056, .113, .0066, INK, 1, 8).of(CLOTH); o.ball(0, .042, .124, .0075, '#e8788c', [1.2, .8, .8], 8);
});
// Плюшевый зверь сидит лицом к +z. ears: 'round' мишка, 'long' заяц, 'flop' пёс
export const plushie = (c, { pale = null, ears = 'round', bow = null } = {}) => toy(o => {
  const f = [blend(c, '#2f2040', .28), blend(c, '#ffffff', .1)], p = pale ?? blend(c, '#fff4e0', .6); o.of(CLOTH).ball(0, .055, 0, .055, f, 1.05, 14).ball(0, .05, .02, .04, p, 1.05, 12).ball(0, .135, .004, .047, f, .95, 14).ball(0, .124, .038, .02, p, .8, 10);
  for (const k of [-1, 1]) { if (ears === 'long') o.ball(k * .022, .2, -.004, .016, f, 2.6, 9).ball(k * .022, .2, .006, .009, p, 2.8, 8); else if (ears === 'flop') o.ball(k * .048, .13, .006, .018, [blend(c, '#1a1020', .5), blend(c, '#1a1020', .35)], [.7, 1.9, 1], 9); else o.ball(k * .035, .175, 0, .018, f, 1, 10).ball(k * .035, .175, .01, .011, p, 1, 8); o.ball(k * .056, .07, .02, .021, f, [.8, 1.6, .8], 9).ball(k * .035, .022, .05, .024, f, [1, 1, 1.5], 10).ball(k * .036, .024, .084, .014, p, [1, 1, .4], 8); }
  o.of(GLOSS).ball(0, .131, .056, .0075, INK, .8, 6); for (const k of [-1, 1]) o.ball(k * .018, .147, .041, .0065, INK, 1, 6); if (bow) { o.of(CLOTH); for (const k of [-1, 1]) o.flat([[0, 0], [k * .034, .018], [k * .034, -.018]], .01, bow, 0, .098, .052); o.ball(0, .098, .054, .009, blend(bow, '#ffffff', .3), 1, 7); }
});

/* ---------- еда: та же и на столе вокруг, и на дороге ---------- */
const CANDLES = Array.from({ length: 5 }, (_, i) => [Math.cos(i / 5 * TAU) * .034, Math.sin(i / 5 * TAU) * .034]);
const FOOD = {
  wine: () => ({
    solid: toy(o => o.of(GLOSS).spin([[0, .102], [.03, .115], [.043, .15], [.041, .168], [0, .168]], 0, 0, 0, ['#4a0618', '#b01a3c'], 20)),
    glass: toy(o => o.cyl(0, 0, .036, 0, .005, '#ffffff', .034, 20).cyl(0, 0, .005, .005, .1, '#ffffff', .005, 8).spin([[.005, .1], [.032, .113], [.047, .15], [.045, .19], [.036, .228]], 0, 0, 0, '#eaf6ff', 22)) }),
  cola: () => ({ // розовая газировка с красной этикеткой
    solid: toy(o => o.of(GLOSS).spin([[0, 0], [.036, 0], [.044, .012], [.045, .06], [.041, .085], [.045, .11], [.045, .2], [.036, .245], [.017, .29], [.016, .315], [0, .315]], 0, 0, 0, ['#d8566e', '#ffc4cc'], 20).cyl(0, 0, .0455, .115, .185, ['#a81428', '#e2304a'], .0455, 20).of(MATT).cyl(0, 0, .0462, .135, .166, '#ffe9a0', .0462, 20).cyl(0, 0, .019, .305, .336, '#d5253b', .019, 12)) }),
  vodka: () => ({
    solid: toy(o => o.of(MATT).cyl(0, 0, .0425, .05, .165, ['#dfe8ee', '#ffffff'], .0425, 20).cyl(0, 0, .0432, .1, .125, '#3a6fa8', .0432, 20).of(METAL).cyl(0, 0, .0165, .275, .335, ['#8a909c', '#e6eaf0'], .0165, 12)),
    glass: toy(o => o.spin([[0, .001], [.042, .001], [.042, .2], [.036, .23], [.015, .255], [.015, .31], [0, .31]], 0, 0, 0, '#c8ecf4', 20)) }),
  green: () => ({ solid: toy(o => o.of(GLOSS).spin([[0, 0], [.036, 0], [.037, .15], [.03, .19], [.014, .225], [.0135, .3], [0, .3]], 0, 0, 0, ['#1a2a12', '#5a6a28'], 18).of(MATT).cyl(0, 0, .0378, .04, .12, ['#d8d0b8', '#f4eedc'], .0378, 18).cyl(0, 0, .0148, .245, .302, '#20262a', .0148, 12)) }),
  mandarin: () => ({ solid: toy(o => { o.of(CLOTH); for (const [x, z, r] of [[-.045, .01, .045], [.045, .015, .042], [0, -.05, .044]]) o.ball(x, r * .9, z, r, ['#d8580f', '#ff9a2c'], .9, 14).cyl(x, z, .006, r * 1.65, r * 1.8, '#4d8a3a', .006, 5); o.ball(0, .105, -.005, .042, ['#e06414', '#ffa83c'], .9, 14).ball(.02, .15, -.005, .024, '#4d9a3f', .25, 8); }) }),
  bubbly: () => ({ solid: toy(o => o.of(GLOSS).spin([[0, 0], [.036, 0], [.04, .012], [.04, .13], [.03, .19], [.0145, .225], [.0145, .25]], 0, 0, 0, ['#0c2a18', '#2f7a44'], 18).of(METAL).spin([[.0155, .212], [.0168, .25], [.018, .285], [.014, .3], [0, .302]], 0, 0, 0, ['#a8741c', '#ffdf86'], 16).of(MATT).cyl(0, 0, .0405, .035, .11, '#f4ead2', .0405, 18).cyl(0, 0, .0409, .062, .084, '#b8862c', .0409, 18)) }), // шампанское
  cake: () => ({ // два яруса, розовая глазурь потёками, вишни и пять свечей: издалека видно, что тут не проехать
    solid: toy(o => {
      o.of(GLOSS).cyl(0, 0, .092, 0, .008, ['#d8d8e0', '#ffffff'], .104, 30); const layer = (r, y, h) => { o.of(CLOTH).cyl(0, 0, r, y, y + h * .42, '#7a4426', r, 30).cyl(0, 0, r + .0015, y + h * .42, y + h * .56, '#fff1e0', r + .0015, 30).cyl(0, 0, r, y + h * .56, y + h, '#7a4426', r, 30).of(GLOSS).cyl(0, 0, r + .0025, y + h * .97, y + h + .02, ['#e8809e', '#ffd0dc'], r - .002, 30); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, long = .012 + .016 * Math.abs(Math.sin(i * 2.3)); o.ball(Math.cos(a) * r, y + h - long * .4, Math.sin(a) * r, .0115, ['#e8809e', '#ffbccd'], 1 + long * 60, 7); } };
      layer(.083, .008, .078); layer(.054, .106, .064); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; o.ball(Math.cos(a) * .069, .112, Math.sin(a) * .069, .0125, ['#a8142a', '#ff4a5e'], 1, 9); }
      o.of(MATT); CANDLES.forEach(([x, z], i) => o.cyl(x, z, .0052, .185, .235 + i % 2 * .012, ['#e8502e', '#ffd23f', '#3a9cff', '#4fc06a', '#ff6fae'][i], .0052, 8)); }),
    lit: toy(o => CANDLES.forEach(([x, z], i) => o.ball(x, .25 + i % 2 * .012, z, .0095, '#ffd860', 1.8, 8))) }),
  salad: () => ({ solid: toy(o => { o.of(GLOSS).spin([[0, 0], [.04, 0], [.072, .03], [.094, .076], [.089, .079], [.06, .035], [0, .03]], 0, 0, 0, ['#c4ccd8', '#ffffff'], 26).of(MATT).cyl(0, 0, .076, .05, .064, '#ead9a4', .084, 20); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = .076 * Math.sqrt((i + .5) / 34); o.ball(Math.cos(a) * r, .066 + (.076 - r) * .38 + i % 3 * .004, Math.sin(a) * r, .0135, ['#f2e8c4', '#e88a2e', '#6fae42', '#e08a92', '#fff8e4'][i % 5], 1, 6); } }) }),
};
const made = {};
export const food = kind => made[kind] ??= FOOD[kind]();
