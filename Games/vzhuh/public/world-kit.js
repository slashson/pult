// Кирпичики миров: формы с цветом в вершинах, склейка в куски, рельеф под дорогой, ленты вдоль дороги, тени-пятна.
import * as T from './lib/three.js';
import { CLOUDS } from './polish.js';
import { CORE as TUBE } from './track.js';
export { T };
export const PI = Math.PI, TAU = PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const colors = new Map();
export const C = v => { if (typeof v !== 'string') return v; let c = colors.get(v); if (!c) colors.set(v, c = new T.Color(v)); return c; };
export const blend = (a, b, t) => new T.Color().copy(C(a)).lerp(C(b), t);

// Гладкий шум по клеткам, от 0 до 1
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

/* ---------- формы ---------- */
export const ball = (r = 1, w = 10, h = 7) => new T.SphereGeometry(r, w, h);
export const cyl = (low, top, h, n = 10, open = false) => new T.CylinderGeometry(top, low, h, n, 1, open).translate(0, h / 2, 0); // стоит на нуле
export const cube = (w, h, d) => new T.BoxGeometry(w, h, d);
export const slab = (w, h, d) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const ring = (R, r, a = 6, b = 14, arc = TAU) => new T.TorusGeometry(R, r, a, b, arc);
export const lathe = (points, n = 14) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), n); // точки снизу вверх
export const pipe = (points, r, long = 12, n = 6, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed), long, r, n, closed);
export function cut(points, depth, bevel = 0) { // плоская фигура с толщиной, лицом к +z
  const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -depth / 2);
}
// Коробка со скруглёнными рёбрами, стоит на нуле
export function block(w, h, d, r = .3) {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = [0, 0, 0], o = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    let long = 0;
    for (let k = 0; k < 3; k++) {
      const q = Math.round((p.getComponent(i, k) + .5) * 3), inner = half[k] - r; v[k] = q < 2 ? -inner : inner; o[k] = q === 0 ? -1 : q === 3 ? 1 : 0; long += o[k] * o[k];
    }
    long = Math.sqrt(long); for (let k = 0; k < 3; k++) { o[k] /= long; v[k] += o[k] * r; }
    p.setXYZ(i, v[0], v[1] + h / 2, v[2]); n.setXYZ(i, ...o);
  }
  return g;
}
// Кубик со снятыми верхними рёбрами: дешёвый, для бортика. Вдоль z
export function brick(w, h, d, r) {
  const p = [], idx = [], a = w / 2, b = d / 2, low = [[-a, -b], [a, -b], [a, b], [-a, b]], inn = [[r - a, r - b], [a - r, r - b], [a - r, b - r], [r - a, b - r]];
  const quad = (...q) => { const o = p.length / 3; for (const v of q) p.push(...v); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, [x, z] = low[i], [X, Z] = low[j], [u, v] = inn[i], [U, V] = inn[j];
    quad([X, 0, Z], [x, 0, z], [x, h - r, z], [X, h - r, Z]); quad([X, h - r, Z], [x, h - r, z], [u, h, v], [U, h, V]);
  }
  quad(...[3, 2, 1, 0].map(i => [inn[i][0], h, inn[i][1]]));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Лист из полоски, видный с двух сторон: растёт вдоль +z, rise(t) высота, wide(t) полуширина, cup прогиб краёв вверх
export function leaf(long, wide, rise, { rows = 4, cup = 0 } = {}) {
  const p = [], idx = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i <= rows; i++) for (let j = -1; j <= 1; j++) {
    const t = i / rows, w = wide(t); p.push(j * w, rise(t) + Math.abs(j) * w * cup, t * long);
  }
  const n = (rows + 1) * 3;
  for (let i = 0; i < rows; i++) for (let j = 0; j < 2; j++) {
    const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1; idx.push(a, c, b, b, c, d, n + a, n + b, n + c, n + b, n + d, n + c);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const M = new T.Matrix4(), N = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), K = new T.Color();
const matrix = (at, turn, size) => {
  E.set(turn[0], turn[1], turn[2], 'YXZ'); return M.compose(V.set(...at), Q.setFromEuler(E), Array.isArray(size) ? S.set(...size) : S.setScalar(size));
};
// Вещь из деталей. paint: цвет, [низ, верх] или функция (x, y, z, t) в местах самой детали, t: доля высоты
export class Shape {
  p = []; n = []; c = []; i = []; sway = 0; // sway: на сколько метров качается от ветра на высоте десяти метров
  add(g, paint, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 } = {}) {
    const p = g.attributes.position, n = g.attributes.normal, base = this.p.length / 3, m = matrix(at, turn, size); N.getNormalMatrix(m);
    let low = 1e9, top = -1e9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < low) low = y; if (y > top) top = y; }
    const two = Array.isArray(paint), draw = typeof paint === 'function', a = C(two ? paint[0] : draw ? '#fff' : paint), b = two ? C(paint[1]) : null;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (y - low) / (top - low || 1);
      const c = draw ? C(paint(x, y, z, t)) : two ? K.copy(a).lerp(b, t) : a; this.c.push(c.r, c.g, c.b);
      V.set(x, y, z).applyMatrix4(m); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z);
    }
    if (g.index) for (const q of g.index.array) this.i.push(base + q); else for (let i = 0; i < p.count; i++) this.i.push(base + i);
    g.dispose(); return this;
  }
  shape(o, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, tint = '#fff' } = {}) { // вложить готовую вещь
    const m = matrix(at, turn, size).clone(), base = this.p.length / 3, k = C(tint); N.getNormalMatrix(m);
    for (let i = 0; i < o.p.length; i += 3) {
      V.set(o.p[i], o.p[i + 1], o.p[i + 2]).applyMatrix4(m); this.p.push(V.x, V.y, V.z); V.set(o.n[i], o.n[i + 1], o.n[i + 2]).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z);
      this.c.push(o.c[i] * k.r, o.c[i + 1] * k.g, o.c[i + 2] * k.b);
    }
    for (const q of o.i) this.i.push(base + q); return this;
  }
  // Рисованная тень у земли: ниже high темнее, у самого нуля в power раз
  floor(high, power = .55) { for (let i = 0; i < this.p.length; i += 3) { const k = mix(power, 1, smooth(this.p[i + 1] / high)); this.c[i] *= k; this.c[i + 1] *= k; this.c[i + 2] *= k; } return this; }
  geometry() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}

// Склейка: вещи раскладываются по клеткам земли, каждая клетка одна сетка. Что за спиной камеры, не рисуется
export class Land {
  static guard = null; static gone = []; // guard(x, y, z): сюда нельзя, вещь выбрасывается целиком, а у склеенных полос (by) только мешающие треугольники. gone: что выбросили
  constructor(material, name, cell = 130) { this.material = material; this.name = name; this.cell = cell; this.cells = new Map(); }
  put(shape, { x = 0, y = 0, z = 0, turn = 0, size = 1, tint, by } = {}) {
    if (Land.guard && !(shape = this.#check(shape, x, y, z, turn, size, by))) return;
    const [u, v] = by ?? [x, z], key = `${Math.floor(u / this.cell)} ${Math.floor(v / this.cell)}`;
    if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push({ shape, at: [x, y, z], turn: Array.isArray(turn) ? turn : [0, turn, 0], size, tint: tint && C(tint) });
  }
  #check(shape, x, y, z, turn, size, by) {
    const m = matrix([x, y, z], Array.isArray(turn) ? turn : [0, turn, 0], size).elements, { p, i: I } = shape, q = new Float32Array(p.length), hit = Land.guard; let bad = null;
    for (let i = 0; i < p.length; i += 3) { const a = p[i], b = p[i + 1], c = p[i + 2]; q[i] = m[0] * a + m[4] * b + m[8] * c + m[12]; q[i + 1] = m[1] * a + m[5] * b + m[9] * c + m[13]; q[i + 2] = m[2] * a + m[6] * b + m[10] * c + m[14]; }
    const wrong = (a, b) => { // длинное ребро (столб, балка) проверяем и посередине
      a *= 3; b *= 3; const u = q[b] - q[a], v = q[b + 1] - q[a + 1], w = q[b + 2] - q[a + 2], n = Math.ceil(Math.max(Math.abs(u), Math.abs(v), Math.abs(w)) / 2.5); for (let i = 0; i < Math.max(1, n); i++) { const k = i / Math.max(1, n); if (hit(q[a] + u * k, q[a + 1] + v * k, q[a + 2] + w * k)) return true; } return false; };
    for (let i = 0; i < I.length; i += 3) if (wrong(I[i], I[i + 1]) || wrong(I[i + 1], I[i + 2]) || wrong(I[i + 2], I[i])) { if (!by) { Land.gone.push({ x, y, z, points: p.length / 3, name: this.name }); return null; } (bad ??= new Set()).add(i); }
    if (!bad) return shape; const o = new Shape(); o.sway = shape.sway; o.p = p; o.n = shape.n; o.c = shape.c; for (let i = 0; i < I.length; i += 3) if (!bad.has(i)) o.i.push(I[i], I[i + 1], I[i + 2]); return o.i.length ? o : null;
  }
  // Убрать всё, что стояло на том же месте, что и выброшенное: огни, окна, шляпки
  sweep(gone) { for (const [key, list] of this.cells) this.cells.set(key, list.filter(o => (!o.at[0] && !o.at[2]) || !gone.some(g => Math.hypot(g.x - o.at[0], g.z - o.at[2]) < .6))); }
  build(group) {
    for (const list of this.cells.values()) {
      if (!list.length) continue;
      let verts = 0, idx = 0; for (const o of list) { verts += o.shape.p.length; idx += o.shape.i.length; }
      const p = new Float32Array(verts), n = new Float32Array(verts), c = new Float32Array(verts), ind = new Uint32Array(idx), wind = list.some(o => o.shape.sway) ? new Float32Array(verts / 3) : null; let v = 0, w = 0;
      for (const { shape: s, at, turn, size, tint } of list) {
        const m = matrix(at, turn, size).elements, e = N.getNormalMatrix(M).elements, base = v / 3, r = tint?.r ?? 1, g = tint?.g ?? 1, b = tint?.b ?? 1;
        const { p: P, n: O, c: R, i: I } = s;
        for (let i = 0; i < P.length; i += 3, v += 3) {
          const x = P[i], y = P[i + 1], z = P[i + 2], a = O[i], d = O[i + 1], f = O[i + 2];
          p[v] = m[0] * x + m[4] * y + m[8] * z + m[12]; p[v + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; p[v + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          const X = e[0] * a + e[3] * d + e[6] * f, Y = e[1] * a + e[4] * d + e[7] * f, Z = e[2] * a + e[5] * d + e[8] * f, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
          n[v] = X * l; n[v + 1] = Y * l; n[v + 2] = Z * l; c[v] = R[i] * r; c[v + 1] = R[i + 1] * g; c[v + 2] = R[i + 2] * b; if (s.sway) wind[v / 3] = s.sway * Math.max(0, y) * .1 * (typeof size === 'number' ? size : 1);
        }
        for (let i = 0; i < I.length; i++) ind[w++] = base + I[i];
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('normal', new T.BufferAttribute(n, 3));
      geo.setAttribute('color', new T.BufferAttribute(c, 3)); geo.setIndex(new T.BufferAttribute(ind, 1)); if (wind) geo.setAttribute('sway', new T.BufferAttribute(wind, 1));
      const mesh = new T.Mesh(geo, this.material); mesh.name = this.name; mesh.matrixAutoUpdate = false; group.add(mesh);
    }
  }
}

export function picture(w, h, draw, repeat = false) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  map.redraw = () => { draw(canvas.getContext('2d'), w, h); map.needsUpdate = true; }; return map;
}

/* ---------- вдоль дороги ---------- */
export const DECK = 8; // за сколько метров до конца полёта снова начинается полотно
// Место сбоку от дороги по ровному: track.place в трубе заворачивает d на стенку, а всему, что стоит снаружи, это не нужно
export function aside(track, s, d, up = 0, out = {}, lane = 0) { track.at(s, out, lane); out.x += Math.cos(out.a) * d; out.z += Math.sin(out.a) * d; out.y += up; out.roll = 0; return out; }
// Есть ли у главной дороги в точке s обычное полотно: не труба и не полёт
export const paved = (track, s) => track.tubes.every(q => track.wrap(s - q.s) > q.len) && track.skies.every(q => track.wrap(s - q.s) > q.len - DECK);
// Обычная дорога и рядом с ней (s, d) не лежит другая полоса. gap: на сколько метров держаться от её бортика
export const open = (track, s, d, lane = 0, gap = 0) => (lane || paved(track, s)) && !track.join(s, d, lane, -gap);
// Лента по строкам s, null рвёт ленту. cross: [{ d, up, u, c }] слева направо, d и up: число или функция(s), c: цвет или функция(s, d), u: число или функция(d). В трубе ложится на стенку
export function ribbon(track, list, cross, { tile = 1, lift = 0, lane = 0 } = {}) {
  const cols = cross.length, p = [], n = [], uv = [], c = [], idx = [], at = {}, b = {}, f = {}, w = {}, gap = lane ? track.lanes[lane].gap : track.gap; let whole = false;
  for (const s of list) {
    if (s === null) { whole = false; continue; }
    track.at(s, at, lane); const x = Math.cos(at.a), z = Math.sin(at.a), slope = (track.at(s + gap, f, lane).y - track.at(s - gap, b, lane).y) / (2 * gap), l = 1 / Math.hypot(1, slope), wall = !lane && track.tube(s) > 0, row = p.length / 3;
    for (const q of cross) {
      const d = typeof q.d === 'function' ? q.d(s) : q.d, up = (typeof q.up === 'function' ? q.up(s) : q.up ?? 0) + lift, k = C(typeof q.c === 'function' ? q.c(s, d) : q.c ?? '#fff');
      if (wall) { track.place(s, d, up, w); const i = Math.sin(w.roll), o = Math.cos(w.roll); p.push(w.x, w.y, w.z); n.push(-x * i, o, -z * i); }
      else { p.push(at.x + x * d, at.y + up, at.z + z * d); n.push(-z * slope * l, l, x * slope * l); }
      uv.push(typeof q.u === 'function' ? q.u(d, s) : q.u ?? 0, s / tile); c.push(k.r, k.g, k.b);
    }
    if (whole) for (let j = 1; j < cols; j++) { const w = row + j, v = w - cols; idx.push(v - 1, v, w - 1, v, w, w - 1); } whole = true;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
export const steps = (from, to, step) => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); };
// Ровный шаг по линии на расстоянии d от середины: на внутренней стороне поворота вещи не слипаются
// Места в трубе, в полёте и там, где лежит другая полоса, пропущены. i: номер места, если считать и пропущенные. lane: вдоль срезки
export function along(track, d, step, multiple = 1, { lane = 0, gap = 0 } = {}) {
  const b = track.lanes[lane], p = [], sum = [0], S = i => b.s + i / b.count * b.len; for (let i = 0; i <= b.count; i++) { p.push(aside(track, S(i), d, 0, {}, lane)); if (i) sum.push(sum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); }
  const all = sum.at(-1), n = Math.round(all / step / multiple) * multiple, out = []; let i = 0;
  for (let j = 0; j < n; j++) {
    const want = all * (j + .5) / n; while (sum[i + 1] <= want) i++; const t = (want - sum[i]) / (sum[i + 1] - sum[i]), s = S(i + t); if (!open(track, s, d, lane, gap)) continue;
    const q = aside(track, s, d, 0, {}, lane); out.push({ i: j, s, x: q.x, y: q.y, z: q.z, a: q.a, tilt: Math.atan(q.slope), size: all / n / step });
  }
  return out;
}

/* ---------- рельеф ---------- */
// Коробка вокруг срезки и расстояние до неё: далёкие срезки по точкам не перебираем
export const bounds = c => { const o = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (let i = 0; i <= c.count; i++) { o.x0 = Math.min(o.x0, c.x[i]); o.x1 = Math.max(o.x1, c.x[i]); o.z0 = Math.min(o.z0, c.z[i]); o.z1 = Math.max(o.z1, c.z[i]); } return o; };
export const away = (o, x, z) => { const u = Math.max(o.x0 - x, 0, x - o.x1), v = Math.max(o.z0 - z, 0, z - o.z1); return Math.sqrt(u * u + v * v); };
// Сетка земли. У дороги высота дороги, между двумя кусками плавный переход, вдали base(x, z). Под полотном земля опущена, под трубой чуть ниже, под полётом пропасть глубиной gorge
// near(x, z): до середины ближайшей полосы, как если бы все полосы были шириной с главную: у бортика любой полосы ровно track.edge
export function relief(track, { x0, x1, z0, z1, cell = 3, base, reach = 34 }, gorge = 16) {
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), w = nx + 1, H = new Float32Array(w * (nz + 1)), D = new Float32Array(H.length), F = new Float32Array(H.length), G = new Float32Array(H.length), keep = new Uint8Array(H.length), { count, edge, gap } = track, cuts = track.lanes.slice(1), X = track.x, Z = track.z, boxes = cuts.map(bounds);
  const pit = new Float32Array(count), dip = new Float32Array(count), odd = new Uint8Array(count);
  for (let q = 0; q < count; q++) { const s = q * gap; dip[q] = track.tube(s) * (track.tubes.some(o => o.fold < 1 && track.wrap(s - o.s) < o.len) ? 5 : 2.6); for (const o of track.skies) { const u = track.wrap(s - o.s + 4) - 4; if (u < o.len) pit[q] = gorge * smooth(Math.min(u + 3, o.len - 5 - u) / 5); if (u < o.len + 4) odd[q] = 1; } if (!paved(track, s) || !paved(track, s + 5) || !paved(track, s - 5)) odd[q] = 1; }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell, o = j * w + i; let d1 = 1e9, a = 0;
    for (let q = 0; q < count; q++) { const u = X[q] - x, v = Z[q] - z, d = u * u + v * v; if (d < d1) { d1 = d; a = q; } }
    const far = Math.ceil(45 / gap); let d2 = 1e9, b = 0;
    for (let q = far; q <= count - far; q += 2) { let o = a + q; if (o >= count) o -= count; const u = X[o] - x, v = Z[o] - z, d = u * u + v * v; if (d < d2) { d2 = d; b = o; } }
    const high = q => { const f = (q + 1) % count, r = (q + count - 1) % count, ahead = (x - track.x[q]) * Math.sin(track.a[q]) - (z - track.z[q]) * Math.cos(track.a[q]); return track.y[q] + clamp(ahead, -gap, gap) * (track.y[f] - track.y[r]) / (2 * gap); };
    const e1 = Math.sqrt(d1) - edge, e2 = Math.sqrt(d2) - edge, weigh = e => 1 / Math.max(.3, e) ** 2, wa = weigh(e1), wb = weigh(e2), sunk = (q, e) => pit[q] * (1 - smooth(e, 4, 15)) + dip[q] * (1 - smooth(e, -2, 9));
    let sum = wa + wb, road = high(a) * wa + high(b) * wb, e = e1; const low = (sunk(a, e1) * wa + sunk(b, e2) * wb) / sum;
    for (let n = 0; n < cuts.length; n++) { const c = cuts[n], cx = c.x, cz = c.z; if (away(boxes[n], x, z) > 60 + c.edge) continue; let d3 = 1e9, m = 0; for (let q = 0; q <= c.count; q++) { const u = cx[q] - x, v = cz[q] - z, d = u * u + v * v; if (d < d3) { d3 = d; m = q; } } const e3 = Math.sqrt(d3) - c.edge, wc = weigh(e3); if (e3 > 60) continue;
      const f = Math.min(c.count, m + 1), r = Math.max(0, m - 1), ahead = (x - c.x[m]) * Math.sin(c.a[m]) - (z - c.z[m]) * Math.cos(c.a[m]); road += (c.y[m] + clamp(ahead, -c.gap, c.gap) * (c.y[f] - c.y[r]) / ((f - r) * c.gap)) * wc; sum += wc; e = Math.min(e, e3); }
    H[o] = mix(road / sum, base(x, z), smooth(e, 1.5, reach)) - low; G[o] = low; D[o] = e + edge; keep[o] = odd[a] && e1 < 6 ? 1 : 0;
    F[o] = H[o] - .1 - .9 * smooth(.5 - e, 0, 2.5);
  }
  const at = (A, x, z) => { // высота ровно на треугольниках сетки
    const u = clamp((x - x0) / cell, 0, nx - .001), v = clamp((z - z0) / cell, 0, nz - .001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * w + i;
    return f + g < 1 ? A[o] + (A[o + 1] - A[o]) * f + (A[o + w] - A[o]) * g : A[o + w + 1] + (A[o + w] - A[o + w + 1]) * (1 - f) + (A[o + 1] - A[o + w + 1]) * (1 - g);
  };
  return {
    x0, z0, x1: x0 + nx * cell, z1: z0 + nz * cell, height: (x, z) => at(F, x, z), near: (x, z) => at(D, x, z), drop: (x, z) => at(G, x, z), // drop: на сколько метров земля здесь ушла в пропасть
    mesh(paint, material, tile, parts = 2) { // parts × parts кусков, под дорогой дыры
      const out = [], N = new Float32Array(H.length * 3), K = new Float32Array(H.length * 3), P = new Float32Array(H.length * 3), U = new Float32Array(H.length * 2);
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const o = j * w + i, l = H[j * w + Math.max(0, i - 1)], r = H[j * w + Math.min(nx, i + 1)], t = H[Math.max(0, j - 1) * w + i], b = H[Math.min(nz, j + 1) * w + i], u = (l - r) / (2 * cell), v = (t - b) / (2 * cell), k = 1 / Math.hypot(u, 1, v),
          x = x0 + i * cell, z = z0 + j * cell, c = paint(x, z, D[o], H[o], k, G[o]);
        P.set([x, F[o], z], o * 3); N.set([u * k, k, v * k], o * 3); K.set([c.r, c.g, c.b], o * 3); U.set([x / tile, -z / tile], o * 2);
      }
      const pa = new T.BufferAttribute(P, 3), na = new T.BufferAttribute(N, 3), ka = new T.BufferAttribute(K, 3), ua = new T.BufferAttribute(U, 2);
      for (let q = 0; q < parts * parts; q++) {
        const i0 = Math.floor(nx * (q % parts) / parts), i1 = Math.floor(nx * (q % parts + 1) / parts), r = Math.floor(q / parts), j0 = Math.floor(nz * r / parts), j1 = Math.floor(nz * (r + 1) / parts), idx = [];
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
          const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (Math.max(D[a], D[b], D[c], D[d]) < edge - 1 && !(keep[a] | keep[b] | keep[c] | keep[d])) continue; idx.push(a, c, b, b, c, d);
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('color', ka); g.setAttribute('uv', ua); g.setIndex(idx);
        const cx = x0 + (i0 + i1) / 2 * cell, cz = z0 + (j0 + j1) / 2 * cell; g.boundingSphere = new T.Sphere(new T.Vector3(cx, 4, cz), Math.hypot(i1 - i0, j1 - j0) * cell / 2 + 12);
        const m = new T.Mesh(g, material); m.name = 'ground'; out.push(m);
      }
      return out;
    },
  };
}

// Сторож: где едут по срезке, в трубе и летят, ничего стоять не должно. Возвращает проверку для Land.guard
export function watch(track, { x0, x1, z0, z1 }) {
  const w = Math.ceil(x1 - x0) + 1, h = Math.ceil(z1 - z0) + 1, low = new Float32Array(w * h).fill(1e9), top = new Float32Array(w * h).fill(-1e9), p = {};
  const mark = (s, d, a, b, lane) => { aside(track, s, d, 0, p, lane); const i = Math.floor(p.x - x0), j = Math.floor(p.z - z0); if (i < 0 || j < 0 || i >= w || j >= h) return; const o = j * w + i; low[o] = Math.min(low[o], p.y + a); top[o] = Math.max(top[o], p.y + b); };
  for (const c of track.lanes.slice(1)) for (let s = c.s; s < c.s + c.len; s += .6) for (let d = -c.edge; d <= c.edge; d += .6) mark(s, d, .3, 6.5, c.i);
  for (const q of track.tubes) for (let s = q.s; s < q.s + q.len; s += .6) { const m = track.tube(s), wide = q.fold < 1 ? track.edge + 1 : mix(track.edge, TUBE + 1.2, m); for (let d = -wide; d <= wide; d += .6) mark(s, d, m > .5 ? -.6 : .3, 2 * TUBE + 1.2); }
  for (const q of track.skies) for (let s = q.s - 13; s < q.s + q.len + 14; s += .6) for (let d = -track.edge - 1; d <= track.edge + 1; d += .6) { const u = s - q.s; mark(s, d, u < 0 || u > q.len - DECK ? .3 : -5, 17); }
  return (x, y, z) => { const i = Math.floor(x - x0), j = Math.floor(z - z0); if (i < 0 || j < 0 || i >= w || j >= h) return false; const o = j * w + i; return y > low[o] && y < top[o]; };
}

// Мягкие пятна теней на земле одной сеткой. У дороги тают, на полотно не заходят
export function shadows(land, edge, list, tone = '#0b2410') {
  const p = [], c = [], idx = [], k = C(tone);
  for (const { x, z, r, long = r, turn = 0, power = .45 } of list) {
    const rings = r > 3.5 ? 3 : 1, n = r > 3.5 ? 16 : 9, o = p.length / 3, dot = (u, v, a) => {
      const X = x + Math.cos(turn) * u + Math.sin(turn) * v, Z = z - Math.sin(turn) * u + Math.cos(turn) * v; p.push(X, land.height(X, Z) + .09, Z); c.push(k.r, k.g, k.b, a * smooth(land.near(X, Z), edge + 1, edge + 3));
    };
    dot(0, 0, power); for (let q = 1; q <= rings; q++) for (let i = 0; i < n; i++) { const t = q / rings, a = i / n * TAU; dot(Math.cos(a) * r * t, Math.sin(a) * long * t, power * (rings > 1 ? [.92, .55, 0][q - 1] : 0)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(o, o + 1 + j, o + 1 + i); for (let q = 1; q < rings; q++) { const a = o + 1 + (q - 1) * n; idx.push(a + i, a + j, a + n + i, a + j, a + n + j, a + n + i); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 4)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.name = 'shadow'; m.renderOrder = 1; return m;
}

/* ---------- небо и сияния ---------- */
// night: звёзды и сияние над горизонтом. space: звёзды и туманности со всех сторон, цвета туманностей mist: [один, другой]
export function dome({ top, mid, low, sun, glow = '#ffffff', night = false, space = false, mist = ['#3a6bff', '#c44bd0'], clouds = null, calm }) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, defines: { ...(space ? { SPACE: 1 } : night ? { NIGHT: 1 } : {}), ...(clouds ? { CLOUDS: 1 } : {}) },
    uniforms: { top: { value: C(top) }, mid: { value: C(mid) }, low: { value: C(low) }, sun: { value: new T.Vector3(...sun).normalize() }, glow: { value: C(glow) }, time: { value: 0 }, mist1: { value: C(mist[0]) }, mist2: { value: C(mist[1]) }, cloudK: { value: clouds?.[0] ?? 0 }, cloudA: { value: C(clouds?.[1] ?? '#fff') }, cloudB: { value: C(clouds?.[2] ?? '#fff') } },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader: `
      varying vec3 dir;uniform vec3 top,mid,low,sun,glow,mist1,mist2,cloudA,cloudB;uniform float time,cloudK;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      #ifdef SPACE
        float h3(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,113.7)))*43758.5);}
        float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 o=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+o.yxx),f.x),mix(h3(i+o.xyx),h3(i+o.yyx),f.x),f.y),mix(mix(h3(i+o.xxy),h3(i+o.yxy),f.x),mix(h3(i+o.xyy),h3(i+1.),f.x),f.y),f.z);}
        vec3 stars(vec3 d,float k,float rare){vec3 q=d*k,i=floor(q),f=fract(q)-.5;float r=h3(i);return vec3(.8+.2*h3(i+5.),.9,1.)*step(rare,r)*smoothstep(.2,.03,length(f-(vec3(h3(i+1.),h3(i+2.),h3(i+3.))-.5)*.5))*(.4+.6*h3(i+4.));}
      #endif
      void main(){vec3 d=normalize(dir);float y=max(d.y,0.);vec3 c=mix(low,mid,smoothstep(0.,.2,y));c=mix(c,top,smoothstep(.12,.7,y));
        float k=max(dot(d,sun),0.);
        #ifdef SPACE
          c=mix(low,mid,smoothstep(-.5,.1,d.y));c=mix(c,top,smoothstep(.05,.8,d.y));
          float a=n3(d*2.1+4.)*.65+n3(d*4.7+9.)*.35,b=n3(d*1.7+21.)*.6+n3(d*5.3+2.)*.4,e=n3(d*11.);
          c=mix(c,mist1,smoothstep(.48,.8,a)*(.4+.25*e));c=mix(c,mist2,smoothstep(.5,.8,b)*(.42+.25*e));
          c+=stars(d,34.,.93)+stars(d,71.,.95)*.7;c+=glow*(smoothstep(.9975,.9985,k)+.3*pow(k,90.))+mix(glow,mist2,.6)*.2*pow(k,12.);
        #elif defined(NIGHT)
          vec2 q=d.xz/(y+.3)*46.,id=floor(q),f=fract(q)-.5;float r=h(id);
          c+=vec3(.85,.9,1.)*step(.9,r)*smoothstep(.16,.02,length(f-vec2(h(id+3.),h(id+7.))*.5+.25))*smoothstep(.06,.3,y)*(.45+.55*h(id+11.));
          float a=atan(d.x,-d.z);vec2 e=d.xz/max(length(d.xz),.001);
          for(int i=0;i<3;i++){float o=float(i),w=.27+.085*o+.06*sin(a*2.+o*2.1+time*.05)+.045*sin(a*5.-o+time*.08),up=y-w;
            float ray=.4+.6*n(e*(13.+o*4.)+vec2(time*.12,o*9.));float band=smoothstep(-.012,.02,up)*exp(-max(up,0.)*(7.+o*2.))*ray*(.35+.65*n(e*1.7+vec2(o*4.+time*.03,o)));
            c+=mix(vec3(.05,.95,.5),vec3(.5,.2,.95),clamp(up*4.2+o*.12,0.,1.))*band*.62;}
          c+=glow*(smoothstep(.9986,.9990,k)+.22*pow(k,60.)+.1*pow(k,9.));
        #else
          c+=glow*(smoothstep(.9975,.9985,k)*.9+.3*pow(k,40.)+.14*pow(k,6.));
        #endif
        #ifdef CLOUDS
          ${CLOUDS}
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.name = 'sky'; mesh.tick = t => { m.uniforms.time.value = calm ? 0 : t; }; return mesh;
}
// Мягкие круги света лицом к камере: [{ x, y, z, size, tint }]
// Вплотную к камере гаснут: иначе, пролетая сквозь огонёк или кольцо, окно на миг заливает его цветом
export function halos(list, power = 1) {
  const g = new T.InstancedBufferGeometry(), at = new Float32Array(list.length * 4), c = new Float32Array(list.length * 3);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  list.forEach((o, i) => { const k = C(o.tint); at.set([o.x, o.y, o.z, o.size], i * 4); c.set([k.r * power, k.g * power, k.b * power], i * 3); });
  g.setAttribute('at', new T.InstancedBufferAttribute(at, 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(c, 3)); g.instanceCount = list.length;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec4 at;attribute vec3 tint;varying vec3 c;varying vec2 v;void main(){v=position.xy;float k=length(modelMatrix[0].xyz);vec4 p=viewMatrix*modelMatrix*vec4(at.xyz,1.);c=tint*exp(p.z/k*.004)*smoothstep(2.,16.,-p.z);p.xy+=position.xy*at.w*k;p.z+=.4;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 c;varying vec2 v;void main(){float k=max(0.,1.-length(v));gl_FragColor=vec4(c*k*k*(.45+k),1.);}' });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'halo'; return mesh;
}
