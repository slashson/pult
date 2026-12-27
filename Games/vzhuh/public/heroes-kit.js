// Кирпичики бойцов из «Махача». Боец собирается как там: дерево из шаров, коробок и трубок, лицом в +Z.
// Потом bake() разворачивает его лицом в −Z и запекает цвет в вершины: в карте он часть одной сетки.
// Всё из drivers.js берём только внутри функций: файлы ссылаются друг на друга по кругу.
import * as T from './lib/three.js';
import { put, join, hose, ball as sphere, FULL } from './drivers.js';

export { T };
export const pi = Math.PI;
const plain = new T.MeshBasicMaterial(), shapes = new Map(), up = new T.Vector3(0, 1, 0);
const cached = (key, make) => { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key); };
let seed = 327; export const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export const group = (root, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); root?.add(g); return g; };
// paint: цвет, { coat } или функция, как в put. Остальное: what = { pupil, still, fur: [сколько, длина, цвета], both, decal }
export function mesh(root, geometry, paint, x = 0, y = 0, z = 0, what = {}) {
  const m = new T.Mesh(geometry, plain); m.position.set(x, y, z); m.userData = { paint, ...what }; root.add(m); return m;
}
export function ball(root, paint, x, y, z, w, h = w, d = w, what) {
  const big = Math.max(w, h, d), [n, k] = big > .3 ? [24, 16] : big > .13 ? [16, 10] : big > .05 ? [12, 8] : [8, 6];
  const m = mesh(root, cached('ball' + n, () => new T.SphereGeometry(1, n, k)), paint, x, y, z, what); m.scale.set(w, h, d); return m;
}
// Коробка со скруглёнными рёбрами, как RoundedBoxGeometry, но с общими вершинами
function rounded(w, h, d, r) {
  const n = r > .06 ? 5 : 3, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = new T.Vector3(); r = Math.min(w / 2, h / 2, d / 2, r);
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], sign = at.map(Math.sign); v.set(...at.map((a, j) => a - sign[j] * .5 / n)).normalize();
    p.setXYZ(i, (w / 2 - r) * sign[0] + v.x * r, (h / 2 - r) * sign[1] + v.y * r, (d / 2 - r) * sign[2] + v.z * r); q.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export const box = (root, paint, x, y, z, w, h, d, r = 0) => mesh(root, cached(['box', w, h, d, r].join(), () => r ? rounded(w, h, d, r) : new T.BoxGeometry(w, h, d)), paint, x, y, z);
export const tube = (root, paint, x, y, z, r, h, base = r, n = 18) => mesh(root, cached(['tube', r, h, base, n].join(), () => new T.CylinderGeometry(r, base, h, n)), paint, x, y, z);
export const hoop = (root, paint, x, y, z, r, thick) => mesh(root, cached(['hoop', r, thick].join(), () => new T.TorusGeometry(r, thick, 6, 24)), paint, x, y, z);
export function link(root, paint, a, b, r) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = tube(root, paint, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, d.length(), r, 8); m.quaternion.setFromUnitVectors(up, d.normalize()); return m;
}
export const curve = (root, paint, points, r, what, n = 20) => mesh(root, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), n, r, r > .05 ? 9 : 6), paint, 0, 0, 0, what);
// Лоскут n × m клеток, point(u, v) → [x, y, z]
export function surface(root, paint, n, m, point, what) {
  const g = new T.PlaneGeometry(1, 1, n, m), { position, uv } = g.attributes; for (let i = 0; i < position.count; i++) position.setXYZ(i, ...point(uv.getX(i), uv.getY(i)));
  g.computeVertexNormals(); return mesh(root, g, paint, 0, 0, 0, what);
}
// Пёстрая ткань: у каждой вершины свой оттенок
export const speckle = (...colors) => () => colors[Math.floor(random() * colors.length)];

// Ворс: пряди растут по нормали. Роли вершин (руль, взгляд, руки вверх) наследуют от поверхности
export function fur(g, count, length, colors, fall = .5) {
  const { position, normal, rig, lift } = g.attributes, index = g.index, total = (index ? index.count : position.count) / 3, out = {}, order = [], shades = colors.map(c => new T.Color(c)), v = new T.Vector3(), n = new T.Vector3(), t = new T.Vector3();
  for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['coat', 1], ['rig', 4], ['lift', 3]]) out[k] = new T.BufferAttribute(new Float32Array(count * 3 * size), size);
  for (let i = 0; i < count; i++) {
    const k = 3 * Math.floor(random() * total), a = Math.sqrt(random()), b = random(), w = [1 - a, a * (1 - b), a * b], id = [0, 1, 2].map(j => index ? index.getX(k + j) : k + j); v.set(0, 0, 0); n.set(0, 0, 0);
    for (let j = 0; j < 3; j++) { v.addScaledVector(t.fromBufferAttribute(position, id[j]), w[j]); n.addScaledVector(t.fromBufferAttribute(normal, id[j]), w[j]); }
    n.normalize(); t.set(random() - .5, random() - .5, random() - .5).cross(n).normalize().multiplyScalar(length * (.085 + random() * .08)); const far = length * (.5 + random() * .5), c = shades[i % shades.length], at = i * 3;
    out.position.setXYZ(at, v.x - t.x, v.y - t.y, v.z - t.z); out.position.setXYZ(at + 1, v.x + t.x, v.y + t.y, v.z + t.z);
    out.position.setXYZ(at + 2, v.x + n.x * far + (random() - .5) * length * .5, v.y + (n.y - fall) * far, v.z + n.z * far + (random() - .5) * length * .5);
    for (let j = 0; j < 3; j++) { const k = j < 2 ? .8 : 1.06; out.normal.setXYZ(at + j, n.x, n.y, n.z); out.color.setXYZ(at + j, Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)); out.rig.setXYZW(at + j, 0, 0, rig.getZ(id[0]), rig.getW(id[0])); out.lift.setXYZ(at + j, lift.getX(id[0]), lift.getY(id[0]), lift.getZ(id[0])); }
    order.push(at, at + 1, at + 2, at, at + 2, at + 1); // видно с обеих сторон
  }
  const f = new T.BufferGeometry(); for (const k in out) f.setAttribute(k, out[k]); f.setIndex(order); return f;
}
// Прядь волос вдоль точек: плоская, к концу тоньше, с волной. colors: от корня к концу, center: от какой точки головы прядь отвёрнута наружу
export function lock(root, colors, points, r, { flat = .48, curl = 0, turns = 1.6, phase = 0, rings = 13, sides = 7, tip = .12, center = [0, 0, -.04] } = {}) {
  const line = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), mid = new T.Vector3(...center), cols = colors.map(c => new T.Color(c)), pos = [], nor = [], shade = [], index = [], soft = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const c = new T.Vector3(), t = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), a = new T.Vector3(), q = new T.Vector3(), side = () => { n.copy(c).sub(mid); n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n); };
  const wavy = (u, out) => { u = Math.max(0, Math.min(1, u)); line.getPoint(u, c); line.getTangent(u, t); side(); const w = phase + turns * 2 * pi * u, k = curl * soft((u - .2) * 1.7); return out.copy(c).addScaledVector(b, Math.sin(w) * k).addScaledVector(n, (.5 + .5 * Math.cos(w)) * k * .7); };
  for (let j = 0; j <= rings; j++) {
    const u = j / rings; wavy(u + .02, a); wavy(u - .02, q); const way = a.clone().sub(q).normalize(); wavy(u, a); c.copy(a); t.copy(way); side();
    const w = r * (.5 + .5 * soft(u * 3.2)) * (1 - (1 - tip) * soft((u - .6) / .4)), k = u * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(k)), tone = cols[i].clone().lerp(cols[i + 1], k - i);
    for (let s = 0; s < sides; s++) {
      const x = Math.cos(s / sides * 2 * pi), y = Math.sin(s / sides * 2 * pi), light = (.84 + .16 * Math.max(0, y)) * (s % 2 ? .93 : 1.05);
      pos.push(c.x + b.x * x * w + n.x * y * w * flat, c.y + b.y * x * w + n.y * y * w * flat, c.z + b.z * x * w + n.z * y * w * flat); q.set(0, 0, 0).addScaledVector(b, x * flat).addScaledVector(n, y).normalize(); nor.push(q.x, q.y, q.z); shade.push(tone.clone().multiplyScalar(light));
      if (j < rings) { const e = j * sides, f = (s + 1) % sides; index.push(e + s, e + s + sides, e + f, e + f, e + s + sides, e + f + sides); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  return mesh(root, g, (x, y, z, i) => shade[i]);
}
// Дерево → { parts, decals } в координатах карта. from: вычесть точку (живая деталь качается вокруг неё), look 0: деталь карта, а не гонщика
export function bake(root, { from = null, look = 1 } = {}) {
  const parts = [], decals = [], v = new T.Vector3(); root.updateWorldMatrix(true, true);
  root.traverse(m => {
    if (!m.isMesh) return; const { paint, pupil = 0, fur: hair, both, decal } = m.userData, eye = m.parent.userData.eye && !m.userData.still ? m.parent.getWorldPosition(v).y : 0;
    const g = put(m.geometry, { paint, eye, pupil, look }).applyMatrix4(m.matrixWorld); if (from) g.translate(-from.x, -from.y, -from.z); (decal ? decals : parts).push(g);
    if (both) { const b = g.clone(), n = b.attributes.normal, i = Array.from(b.index.array); for (let j = 0; j < n.array.length; j++) n.array[j] *= -1; for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]]; b.setIndex(i); parts.push(b); }
    if (hair) parts.push(fur(g, ...hair));
  });
  return { parts, decals };
}

/* ---------- надписи: все на одном листе ---------- */
const SHEET = 1024, TALL = 1280, ON = { dhl: [0, 0, 512, 176], post: [512, 0, 512, 176], twix: [0, 180, 512, 176], flight: [520, 180, 292, 216], cap: [0, 400, 640, 196], ua: [0, 600, 384, 224], croc: [392, 600, 384, 224], soami: [0, 830, 384, 190],
  snake: [0, 1026, 250, 250], dober: [254, 1026, 250, 250], twig: [508, 1026, 250, 250], chem: [764, 1026, 256, 170], runes: [764, 1200, 256, 76] };
const DRAW = {
  dhl(c) { c.fillStyle = '#cc0026'; c.font = 'italic 1000 135px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DHL', 256, 86, 336); for (let j = 0; j < 3; j++) for (const a of [0, 407]) c.fillRect(a + 5 - j * 2, 74 + 15 * j, 98, 9); },
  post(c) { c.fillStyle = '#141424'; c.font = 'bold 62px Arial'; c.fillText('Deutsche Post', 21, 106, 470); },
  twix(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H); ['#b36112', '#ffce46', '#fff6ae', '#e89812', '#ffc83c', '#a95d19'].forEach((col, j) => g.addColorStop(j / 5, col)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const x of [0, W - 44]) for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#9c40185c' : '#fff4b180'; c.fillRect(x + i * 7, 0, 7, H); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 1000 156px Arial'; c.lineJoin = 'round';
    for (const [color, width] of [['#6d250e', 29], ['#fff9d9', 19]]) { c.strokeStyle = color; c.lineWidth = width; c.strokeText('TWIX', 250, 95, 374); } c.fillStyle = '#d20b24'; c.fillText('TWIX', 250, 95, 374);
  },
  flight(c, W, H) { c.scale(2, 2); c.fillStyle = '#fffef4'; c.beginPath(); c.roundRect(0, 0, W / 2, H / 2, 14); c.fill(); c.textAlign = 'center'; c.font = 'italic 900 48px Arial'; c.fillStyle = '#c51420'; c.fillText('Flight', W / 4, 48, W / 2 - 12); c.fillStyle = '#171822'; c.fillText('Club', W / 4, 94, W / 2 - 12); },
  cap(c, w) { c.textAlign = 'center'; c.fillStyle = '#fffcf3'; c.font = '900 72px Arial'; c.fillText('What The Fuck', w / 2, 80, w - 10); c.fillText('Is Indie Dance?', w / 2, 158, w - 10); },
  ua(c) {
    c.fillStyle = '#111220'; for (let i = 0; i < 2; i++) { c.save(); if (i) { c.translate(384, 166); c.rotate(pi); } c.fill(new Path2D('M50 24 Q80 6 115 5 C105 60 136 91 192 91 C248 91 279 60 269 5 Q304 6 334 24 C314 75 250 100 192 100 C134 100 70 75 50 24Z')); c.restore(); }
    c.textAlign = 'center'; c.font = '900 33px Arial'; c.fillText('UNDER ARMOUR', 192, 210, 364);
  },
  croc(c) {
    c.fillStyle = '#007346'; c.fill(new Path2D('M10 44 Q44 101 108 88 L127 75 L139 79 L156 64 L167 71 L184 59 L198 68 L218 57 L234 69 L254 65 L272 83 L285 80 L295 65 L310 75 L358 68 L373 81 L349 101 L296 101 L350 120 Q322 144 274 132 L247 157 L263 172 L212 173 L211 144 L149 142 L122 164 L139 178 L89 178 L95 140 Q29 135 10 44Z'));
    c.fillStyle = '#df2539'; c.fill(new Path2D('M289 101 L363 92 L348 115Z')); c.fillStyle = '#fff'; for (let j = 0; j < 6; j++) c.fillRect(135 + 20 * j, 95 - (j % 2) * 9, 6, 6); c.beginPath(); c.arc(296, 80, 4, 0, 2 * pi); c.fill();
  },
  soami(c) { c.fillStyle = '#fff9ef'; c.font = 'italic 900 106px Arial'; c.textAlign = 'center'; c.fillText('SoAmI', 192, 132); },
  // Татуировки: вверху локоть, внизу кисть. Рисунок повторён дважды, чтобы был виден с обеих сторон руки
  snake(c, W, H) {
    c.lineCap = c.lineJoin = 'round'; for (const at of [W * .25, W * .75]) {
      const wave = y => at + Math.sin(y / H * pi * 4.4) * 36 * (1 - .3 * y / H); for (const [col, t] of [['#262732', 27], ['#9a8885', 17]]) { c.strokeStyle = col; c.lineWidth = t; c.beginPath(); for (let y = 8; y < H * .76; y += 4) c.lineTo(wave(y), y); c.stroke(); }
      c.strokeStyle = '#262732'; c.lineWidth = 4; for (let y = 24; y < H * .74; y += 13) { c.beginPath(); c.moveTo(wave(y) - 8, y - 4); c.lineTo(wave(y), y + 4); c.lineTo(wave(y) + 8, y - 4); c.stroke(); }
      const x = wave(H * .78), y = H * .82; c.fillStyle = '#262732'; c.beginPath(); c.ellipse(x, y, 19, 26, 0, 0, 2 * pi); c.fill(); c.fillStyle = '#ffd84a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 8, y, 4, 7, 0, 0, 2 * pi); c.fill(); }
    }
  },
  dober(c, W, H) {
    for (const at of [W * .25, W * .75]) {
      c.save(); c.translate(at, 0); c.scale(.56, .5); c.fillStyle = '#24252f'; c.fill(new Path2D('M-84 60 Q-70 100 -52 130 Q0 108 52 130 Q70 100 84 60 Q102 130 88 200 Q92 270 66 330 L104 372 L62 366 L52 410 L28 380 L6 470 L-22 382 L-50 412 L-60 366 L-104 372 L-66 330 Q-92 270 -88 200 Q-102 130 -84 60Z'));
      c.fillStyle = '#7d6f70'; c.beginPath(); c.ellipse(0, 262, 40, 54, 0, 0, 2 * pi); c.fill(); c.fillStyle = '#15151c'; c.beginPath(); c.ellipse(0, 240, 21, 14, 0, 0, 2 * pi); c.fill(); c.fillStyle = '#ff2f3f'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 42, 190, 15, 11, s * .3, 0, 2 * pi); c.fill(); } c.restore();
    }
  },
  twig(c, W, H) {
    c.strokeStyle = '#2f2f3a'; c.lineCap = 'round'; for (const at of [W * .25, W * .75]) {
      const x = y => at + Math.sin(y / H * 2 * pi) * 24; c.lineWidth = 7; c.beginPath(); for (let y = 0; y <= H; y += 5) c.lineTo(x(y), y); c.stroke();
      for (let j = 0; j < 5; j++) { const s = j % 2 ? 1 : -1, y = 24 + j * 48, ex = x(y) + s * 27, ey = y + 14; c.lineWidth = 4; c.beginPath(); c.moveTo(x(y), y); c.lineTo(ex, ey); c.stroke(); for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? '#2f2f3a' : '#8d5f62'; c.beginPath(); c.arc(ex + Math.cos(k * 1.257) * 8, ey + Math.sin(k * 1.257) * 8, 6.5, 0, 2 * pi); c.fill(); } }
    }
  },
  runes(c, W, H) {
    c.strokeStyle = '#23222b'; const bar = [[0, 0, 0, 1, 7]], cross = [[-1, 0, 1, 1, 7], [1, 0, -1, 1, 3]], vee = [[-1, 0, 0, 1, 7], [1, 0, 0, 1, 3]];
    for (const at of [0, W / 2]) [cross, bar, vee, bar, cross].forEach((glyph, j) => { const x = at + 18 + j * 23; for (const [a, b, d, e, t] of glyph) { c.lineWidth = t; c.beginPath(); c.moveTo(x + a * 8, 10 + b * (H - 20)); c.lineTo(x + d * 8, 10 + e * (H - 20)); c.stroke(); } });
  },
  chem(c, W) {
    c.fillStyle = '#ffc91f'; c.strokeStyle = '#1b1e28'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); c.moveTo(W / 2, 9); c.lineTo(W / 2 + 62, 108); c.lineTo(W / 2 - 62, 108); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#1b1e28'; c.fill(new Path2D('M119 40 H137 V62 L156 92 Q158 98 152 98 H104 Q98 98 100 92 L119 62Z')); c.fillStyle = '#5ee06a'; c.fill(new Path2D('M116 80 H140 L147 91 H109Z'));
    c.fillStyle = '#1f6fb0'; c.textAlign = 'center'; c.font = '900 42px Arial'; c.fillText('ХИМЗАВОД', W / 2, 158, W - 8);
  },
};
// Надписи машин ложатся на свободные места того же листа. Звать при загрузке файла, до первого letters()
export const words = (on, draw) => { Object.assign(ON, on); Object.assign(DRAW, draw); };
let sheet = null;
export function letters() {
  if (sheet) return sheet; const cv = document.createElement('canvas'); cv.width = SHEET; cv.height = TALL; const c = cv.getContext('2d');
  for (const k in ON) { const [x, y, w, h] = ON[k]; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); DRAW[k](c, w, h); c.restore(); }
  sheet = new T.CanvasTexture(cv); sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}
// Надпись на лоскуте. point(u, v), u слева направо, если смотреть на надпись
export function label(root, kind, point, n = 10, m = 4) {
  const g = surface(root, '#ffffff', n, m, point, { decal: true }), uv = g.geometry.attributes.uv, [x, y, w, h] = ON[kind];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / SHEET, 1 - (y + (1 - uv.getY(i)) * h) / TALL); return g;
}
export const flat = (root, kind, x, y, z, w, h) => { const m = label(root, kind, (u, v) => [(u - .5) * w, (v - .5) * h, 0], 1, 1); m.position.set(x, y, z); return m; };

/* ---------- руки на руле ---------- */
// Как arms() в drivers.js: плечо едет с телом, кисть с рулём, lift поднимает вверх. sleeve(t): цвет от плеча к кисти, thick(t): толщина, rings: манжеты и часы,
// inks: татуировки [{ side, kind, from, to }], вернутся в .decals, claws: цвет длинных ногтей,
// peace: какая рука показывает два пальца, когда поднята
export function reach({ shoulder: [x, y, z], r, sleeve, thick = () => 1, hand, fist = .1, rings = [], hair = null, inks = [], claws = null, peace = 0, grip: [gx, gy, gz] = [.21, .765, -.42] }) {
  const decals = [], all = [-1, 1].flatMap(s => {
    const low = [[s * x * .8, y, z], [s * (x + .15), y - .13, z - .15], [s * (x + .02), y - .14, z - .36], [s * gx, gy, gz]], top = [s * (x + .27), y + .66, z - .1], high = [[s * x * .8, y, z], [s * (x + .14), y + .08, z - .03], [s * (x + .24), y + .34, z - .07], top];
    const path = p => new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), A = path(low), B = path(high), v = new T.Vector3(), out = [];
    const skin = (n, m, sleeve, fat = 1) => {
    const down = hose(low, r, n, m), rise = hose(high, r, n, m), uv = down.attributes.uv, p = down.attributes.position, q = rise.attributes.position, a = put(down, { paint: '#ffffff' }), c = new T.Color(), to = a.attributes;
    for (let i = 0; i < p.count; i++) {
      const t = uv.getX(i), k = thick(t) * fat; A.getPointAt(t, v); const px = v.x + (p.getX(i) - v.x) * k, py = v.y + (p.getY(i) - v.y) * k, pz = v.z + (p.getZ(i) - v.z) * k; B.getPointAt(t, v);
      to.position.setXYZ(i, px, py, pz); to.lift.setXYZ(i, v.x + (q.getX(i) - v.x) * k - px, v.y + (q.getY(i) - v.y) * k - py, v.z + (q.getZ(i) - v.z) * k - pz); to.rig.setXYZW(i, 0, 0, t * t, 1 - t); c.set(sleeve(t)); to.color.setXYZ(i, c.r, c.g, c.b);
    } return a; }, a = skin(14, 9, sleeve);
    for (const { side, kind, from, to } of inks) if (side === s) {
      const g = skin(28, 14, () => '#ffffff', 1.03), { uv } = g.attributes, [x, y, w, h] = ON[kind], was = Array.from(uv.array), keep = []; for (let i = 0; i < g.index.count; i += 3) { const id = [0, 1, 2].map(j => g.index.getX(i + j)); if (id.every(j => was[j * 2] > from - .01 && was[j * 2] < to + .01)) keep.push(...id); }
      g.setIndex(keep); for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + was[i * 2 + 1] * w) / SHEET, 1 - (y + Math.max(0, Math.min(1, (was[i * 2] - from) / (to - from))) * h) / TALL); decals.push(g);
    }
    out.push(a); if (hair) out.push(fur(a, ...hair));
    for (const { t, r, h, paint, side = 0, shape } of rings) {
      if (side && side !== s) continue; A.getPointAt(t, v); const g = shape ? shape(s) : new T.CylinderGeometry(r, r, h, 14), stand = path => g.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(up, path.getTangentAt(t))), e = put(stand(A), { at: v.toArray(), paint }), end = stand(B).attributes.position, to = B.getPointAt(t), now = e.attributes.position;
      for (let i = 0; i < now.count; i++) { e.attributes.lift.setXYZ(i, end.getX(i) + to.x - now.getX(i), end.getY(i) + to.y - now.getY(i), end.getZ(i) + to.z - now.getZ(i)); e.attributes.rig.setXYZW(i, 0, 0, t * t, 1 - t); } out.push(e);
    }
    // Кулак с пальцами
    const at = [s * gx, gy, gz], palm = [[0, 0, 0, 1, .95, 1], ...[-1, 0, 1].map(i => [s * .25 + i * .1, .32, -.62 + Math.abs(i) * .1, .36, .42, .5].map((v, k) => k === 0 ? i * .55 : v)), [-s * .75, .25, .1, .4, .4, .55]];
    for (const [i, [dx, dy, dz, w, h, d]] of palm.entries()) {
      const f = put(sphere(i ? 8 : 12, i ? 6 : 8), { at: [at[0] + dx * fist, at[1] + dy * fist, at[2] + dz * fist], size: [w * fist, h * fist, d * fist], paint: hand, steer: 1, look: 0 }), l = f.attributes.lift; for (let j = 0; j < l.count; j++) l.setXYZ(j, top[0] - at[0], top[1] - at[1], top[2] - at[2]); out.push(f);
      if (claws && i > 0 && i < 4) { const e = put(new T.ConeGeometry(.026, .15, 7).rotateX(-pi / 2), { at: [at[0] + dx * fist, at[1] + (dy + .12) * fist, at[2] + (dz - .95) * fist], paint: claws, steer: 1, look: 0 }), n = e.attributes.lift; for (let j = 0; j < n.count; j++) n.setXYZ(j, top[0] - at[0], top[1] - at[1], top[2] - at[2]); out.push(e); }
    }
    // Пальцы спрятаны в кулаке, а lift вытягивает их вместе с поднятой рукой
    if (peace === s) for (const k of [-1, 1]) {
      const f = put(new T.CapsuleGeometry(.04, .2, 3, 8).translate(0, .14, 0).rotateZ(-k * .3), { at: [k * .03, .05, 0], paint: hand, look: 0, steer: 1 }), q = f.attributes.position, l = f.attributes.lift;
      for (let j = 0; j < q.count; j++) { const p = [q.getX(j), q.getY(j), q.getZ(j)]; q.setXYZ(j, ...at.map((v, n) => v + p[n] * .12)); l.setXYZ(j, ...top.map((v, n) => v - at[n] + p[n] * .88)); } out.push(f);
    }
    return out;
  });
  all.decals = decals; return all;
}
export const sew = list => list.length ? join(list, [...FULL, 'uv']) : null;
