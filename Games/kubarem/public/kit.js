// Общее для картинки: сборка фигур, рисунки на картах, свет, отражения
import * as T from './lib/three.js';
export { T };

export const DEEP = '#170f38', INK = '#1a1430', CREAM = '#f7f1e4'; // бездна, точки на костях, слоновая кость

// Несколько фигур в одну. Часть: [геометрия, матрица или [x, y, z], цвет]
export function merge(parts) {
  const pos = [], nor = [], col = [], c = new T.Color(), m = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3();
  for (const [geo, at, color = '#ffffff'] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal; if (Array.isArray(at)) m.makeTranslation(...at); else m.copy(at); n3.getNormalMatrix(m); c.set(color);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
export const turned = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
// Рисунок на холсте: карты, ворота, растяжка
export function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Две лампы делят работу. Верхняя светит строго вниз и одна даёт тени: тень любой вещи лежит ровно под ней, это измерительный прибор. Передняя лепит форму и теней не даёт
export function lamps(scene, renderer, size = 2048) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sky = new T.HemisphereLight('#e9ecff', '#8f78c8', .95), top = new T.DirectionalLight('#fff4e2', 1.75), front = new T.DirectionalLight('#ffffff', 1.35); front.position.set(-5, 6, 9);
  const s = top.shadow, half = 16; top.castShadow = true; s.mapSize.set(size, size); s.camera.near = 1; s.camera.far = 40; s.bias = -.0004; s.normalBias = .02; Object.assign(s.camera, { left: -half, right: half, top: half, bottom: -half });
  scene.add(sky, top, top.target, front); const cell = half * 2 / size;
  return { follow(x, y, z) { const a = Math.round(x / cell) * cell, b = Math.round(z / cell) * cell; top.position.set(a, y + 20, b + .001); top.target.position.set(a, y, b); } };
}
// Отражения: комната из трёх светлых панелей, снятая один раз. Дают кубикам пластиковый блеск
export function studio(renderer) {
  const room = new T.Scene(), panel = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new T.Color('#3b3560'); panel(9, 5, 0, 9, 2, 5); panel(4, 7, -8, 3, 5, 3.2); panel(3, 6, 8, 2, 3, 1.6);
  const gen = new T.PMREMGenerator(renderer), map = gen.fromScene(room, .035).texture; gen.dispose(); return map;
}
