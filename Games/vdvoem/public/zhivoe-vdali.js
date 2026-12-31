// Двор издалека: чего не видно, не рисуется вовсе, а что далеко, рисуется проще. Вблизи всё как было.
// Все виды вещи лежат подряд в одной сетке, рисуется нужный кусок. Поэтому новых сеток, шейдеров и загрузок посреди игры нет, а у каждой половины экрана вид свой: его выбирает её камера.
// Вид проще берём, только когда ошибка меньше точки экрана. Тень всегда от простого вида: точка карты теней и так 3 сотых клетки, а край тени от смены вида не дёргается.
import * as T from './lib/three.js';

const { min, max, hypot, sqrt, abs } = Math, FAR = { dot: 1.1, shade: .022 }, V = new T.Vector4(), P = new T.Vector3(); // dot: сколько точек экрана можно соврать (0: всё всегда вблизи, как раньше), shade: сколько клеток в тени

// parts: [откуда, сколько, ошибка в клетках], от ближнего вида к дальнему. У ближнего ошибка 0
export function levels(mesh, parts) {
  const g = mesh.geometry, was = mesh.onBeforeRender, take = k => g.setDrawRange(parts[k][0], parts[k][1]); let shade = parts.length - 1; while (shade && parts[shade][2] > FAR.shade) shade--;
  mesh.onBeforeRender = (renderer, scene, camera, ...rest) => {
    const b = mesh.boundingSphere ?? g.boundingSphere, e = camera.matrixWorld.elements; renderer.getCurrentViewport(V); P.copy(b.center).applyMatrix4(mesh.matrixWorld);
    const d = max(.3, hypot(e[12] - P.x, e[13] - P.y, e[14] - P.z) - b.radius), dots = V.w * .5 * abs(camera.projectionMatrix.elements[5]) / d; let k = parts.length - 1; while (k && parts[k][2] * dots > FAR.dot) k--; take(k); was.call(mesh, renderer, scene, camera, ...rest);
  };
  mesh.onBeforeShadow = () => take(FAR.dot ? shade : 0); mesh.userData.far = FAR; take(0); return mesh;
}
// Несколько сеток в одну, от ближней к дальней: [[сетка, ошибка], …]. Атрибуты берём те, что есть у первой
export function stack(list) {
  const g = new T.BufferGeometry(), index = [], parts = []; let base = 0; for (const [name, a] of Object.entries(list[0][0].attributes)) { const all = list.map(([q]) => q.attributes[name].array), out = new Float32Array(all.reduce((s, q) => s + q.length, 0)); let i = 0; for (const q of all) { out.set(q, i); i += q.length; } g.setAttribute(name, new T.BufferAttribute(out, a.itemSize)); }
  for (const [q, err] of list) { const n = q.attributes.position.count, from = index.length; if (q.index) for (const i of q.index.array) index.push(base + i); else for (let i = 0; i < n; i++) index.push(base + i); parts.push([from, index.length - from, err]); base += n; } g.setIndex(index); return { g, parts };
}
// Те же точки, но списки треугольников разные: [[треугольники, ошибка], …]
export function thin(g, list) { const index = [], parts = []; for (const [ix, err] of list) { parts.push([index.length, ix.length, err]); for (const i of ix) index.push(i); } g.setIndex(index); return parts; }
// Каждый s-й номер от 0 до n, последний обязательно
export const every = (n, s) => { const out = []; for (let i = 0; i < n; i += s) out.push(i); out.push(n); return out; };
// Клетчатая сетка по выбранным столбцам и рядам. at(i, j): номер точки, turn: какой стороной наружу
export function grid(us, vs, at, turn = true, out = [], ok = null) { for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) { if (ok && !ok(us[i], vs[j], us[i + 1], vs[j + 1])) continue; const a = at(us[i], vs[j]), b = at(us[i + 1], vs[j]), c = at(us[i], vs[j + 1]), d = at(us[i + 1], vs[j + 1]); if (turn) out.push(a, c, b, b, c, d); else out.push(a, b, c, b, d, c); } return out; }

// Шар из треугольников: 0 двадцать граней, 1 восемьдесят, 2 сто восемьдесят, -1 восемь. Точки общие, нормали круглые. big: насколько раздуть, чтобы простой шар на глаз был того же размера
export function ball(fine, big = 1) {
  const s = fine < 0 ? new T.OctahedronGeometry(1, 0) : new T.IcosahedronGeometry(1, fine), a = s.attributes.position, at = new Map(), pos = [], nor = [], ix = []; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), key = [x, y, z].map(v => Math.round(v * 1e4)).join(); let k = at.get(key); if (k === undefined) { at.set(key, k = at.size); const l = hypot(x, y, z); pos.push(x * big, y * big, z * big); nor.push(x / l, y / l, z / l); } ix.push(k); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
export const plain = g => { g.deleteAttribute('uv'); return g; };
// Набор шаров радиуса до r: ближний вид свой, дальше двадцать граней, совсем вдали восемь
export const beads = (near, r) => stack([[plain(near), 0], [ball(0, 1.09), .12 * r], [ball(-1, 1.25), .27 * r]]);

/* ---------- границы ---------- */
// За границей кадра вещь не рисуется. Первые кадры места рисуем всё: шейдеры собираются сразу, а не посреди прыжка
export const fence = (mesh, sphere = null) => { mesh.frustumCulled = false; mesh.userData.fence = true; if (sphere) { if (mesh.isInstancedMesh) mesh.boundingSphere = sphere; else mesh.geometry.boundingSphere = sphere; } return mesh; };
export const orb = (x = 0, y = 0, z = 0, r = 1e4) => new T.Sphere(new T.Vector3(x, y, z), r);
function around(s, x0, y0, z0, x1, y1, z1, pad) { if (x1 < x0) return s; s.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s.radius = hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + pad; return s; }
// По точкам: v подряд x, y, z
export function fit(s, v, pad) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < v.length; i += 3) { const x = v[i], y = v[i + 1], z = v[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } return around(s, x0, y0, z0, x1, y1, z1, pad); }
// По местам в пачке одинаковых вещей. Спрятанные, сжатые в ноль, не в счёт
export function hug(mesh, pad) { const v = mesh.instanceMatrix.array, n = mesh.count * 16; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < n; i += 16) { if (!v[i] && !v[i + 1] && !v[i + 2] && !v[i + 4] && !v[i + 5]) continue; const x = v[i + 12], y = v[i + 13], z = v[i + 14]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } return around(mesh.boundingSphere ??= orb(), x0, y0, z0, x1, y1, z1, pad); }
