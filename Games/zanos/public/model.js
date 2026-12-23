// Кирпичики картинки: округлые тела из угловых точек, склейка сеток, рисованные текстуры.
import * as T from './lib/three.js';
export { T };
export const PI = Math.PI, DEG = PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const color = (hex, power = 1) => new T.Color(hex).multiplyScalar(power);

const balls = new Map();
const ball = detail => { if (!balls.has(detail)) balls.set(detail, new T.IcosahedronGeometry(1, detail)); return balls.get(detail); };
// Гладкая оболочка вокруг точек, как если обкатать их шаром радиуса r. Точки зеркалим по x: машины и вещи симметричные.
export function hull(points, r, { mirror = true, detail = 9 } = {}) {
  const all = mirror ? points.flatMap(([x, y, z]) => x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]) : points, src = ball(detail).attributes.position,
    out = new Float32Array(src.count * 3), normal = new Float32Array(src.count * 3);
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i); let best = -1e9, at = all[0];
    for (const p of all) { const far = p[0] * x + p[1] * y + p[2] * z; if (far > best + 1e-6) { best = far; at = p; } }
    out.set([at[0] + x * r, at[1] + y * r, at[2] + z * r], i * 3); normal.set([x, y, z], i * 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(out, 3));
  g.setAttribute('normal', new T.BufferAttribute(normal, 3)); return g;
}
export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const tube = (r, h, n = 24, top = r) => new T.CylinderGeometry(top, r, h, n);

// Сдвинуть, повернуть, растянуть и покрасить деталь
export function put(geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, paint } = {}) {
  const g = geometry.clone(), s = Array.isArray(size) ? size : [size, size, size];
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...s)));
  if (paint !== undefined) {
    const c = paint.isColor ? paint : new T.Color(paint), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3));
  }
  return g;
}
// Склеить детали в одну сетку: одна сетка это один вызов видеокарте
export function join(list, names = ['position', 'normal', 'color']) {
  const flat = list.filter(Boolean).map(g => g.index ? g.toNonIndexed() : g), out = new T.BufferGeometry();
  for (const name of names) {
    if (!flat.every(g => g.attributes[name])) continue;
    const size = flat[0].attributes[name].itemSize, total = flat.reduce((n, g) => n + g.attributes[name].array.length, 0),
      data = new Float32Array(total);
    let at = 0;
    for (const g of flat) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new T.BufferAttribute(data, size));
  }
  return out;
}
export function picture(draw, w = 256, h = w) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; return map;
}
// Много одинаковых вещей одним вызовом. list: [{ at, turn, size, color }]
export function many(geometry, material, list) {
  const mesh = new T.InstancedMesh(geometry, material, Math.max(1, list.length)), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(),
    v = new T.Vector3(), s = new T.Vector3();
  mesh.count = list.length;
  list.forEach((o, i) => {
    const k = o.size ?? 1;
    m.compose(v.set(...o.at), q.setFromEuler(e.set(...(o.turn ?? [0, 0, 0]), 'YXZ')), Array.isArray(k) ? s.set(...k) : s.setScalar(k));
    mesh.setMatrixAt(i, m); if (o.color) mesh.setColorAt(i, o.color.isColor ? o.color : new T.Color(o.color));
  });
  mesh.frustumCulled = false; return mesh;
}
