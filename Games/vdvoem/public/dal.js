// Вдали проще. Вещь сдают сюда один раз, готовой сеткой, а дальше всё само: копии попроще считаются при загрузке, и каждая камера берёт ту, у которой разница с настоящей меньше точки экрана.
// Поэтому подмены не видно, и на двоих у каждой половины экрана свои копии. Крошек меньше точки в копиях нет вовсе. Что целиком закрыто большим ящиком, не рисуется. Тень рисует всегда одна и та же копия: край тени не дёргается.
// Подключение, пределы и проверки: /mnt/project-files/vdvoem/daleko/README.md
import * as T from './lib/three.js';
import { pick, print } from './zapas.js';
import { MeshoptSimplifier as M } from './lib/meshopt.js';

const ERR = [.006, .016, .04, .1, .25]; // на сколько клеток копия может отойти от настоящей
export const DAL = { on: true, px: 1.5, hide: true, only: null, shade: .045, tall: 720, count: null }; // px: на сколько точек экрана, shade: то же для тени, в клетках (точка карты теней .02-.03). tall: точку для дедов меряем, как на экране такой высоты: на 1440 они иначе всегда полные, по сто тысяч треугольников. count = {}: считать, что нарисовано (для замеров)
export const sheer = []; // всё стекло: его глубину дописывает размытие (fokus.js)
const few = 240, v4 = new T.Vector4(), at = new T.Vector3(), box = new T.Box3(); // меньше стольких треугольников упрощать незачем
const eyes = new Map(); // камера → где она и что её заслоняет

// Копия только для тени: ей не нужны ни цвет, ни грани, поэтому точки в одном месте сшиты, и при том же крае треугольников в разы меньше
function shadow(P, first, err) {
  const same = new Map(), to = new Uint32Array(P.length / 3), f = 1e4; for (let i = 0; i < to.length; i++) { const k = `${Math.round(P[i * 3] * f)} ${Math.round(P[i * 3 + 1] * f)} ${Math.round(P[i * 3 + 2] * f)}`; let v = same.get(k); if (v === undefined) same.set(k, v = i); to[i] = v; }
  const I = []; for (let i = 0; i < first.length; i += 3) { const a = to[first[i]], b = to[first[i + 1]], c = to[first[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } return I.length ? M.simplify(Uint32Array.from(I), P, 3, 0, err, ['ErrorAbsolute', 'Prune'])[0] : first.slice(0, 0);
}
// Копии одной сетки: все в одном index друг за другом, вершины общие
// size: во сколько раз вещь на экране больше своей сетки.
function copies(g, size = 1, shade = DAL.shade) {
  if (g.userData.dal) return g.userData.dal;
  const p = g.attributes.position, n = p.count, first = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), out = [{ start: 0, count: first.length, err: 0 }]; g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.dal = out;
  if (first.length < few * 3 || !M.supported || g.attributes.glass) return out; // стекло не упрощаем: в отражениях видна каждая грань
  const { list, shade: cast, more } = pick(`копии ${print(COPY(), size, shade, ...['position', ...LOOKS.map(q => q[0])].flatMap(k => { const q = g.attributes[k]; return q ? [k, q.itemSize, !!q.normalized, q.offset ?? 0, q.array] : k; }), first)}`, () => simpler(g, first, size, shade)); // одну и ту же сетку упрощаем один раз, дальше берём из запаса (zapas.js)
  const I = new (n > 65535 ? Uint32Array : Uint16Array)(first.length + more.length); I.set(first); I.set(more, first.length); for (const [start, count, err] of list) out.push({ start, count, err }); out.shade = { start: cast[0], count: cast[1], err: shade }; g.setIndex(new T.BufferAttribute(I, 1)); g.setDrawRange(0, first.length); return out;
}
const LOOKS = [['normal', 3, .5], ['color', 3, 1], ['uv', 2, 8], ['kind', 2, 1]], COPY = () => COPY.text ??= [simpler, shadow, ERR, few, JSON.stringify(LOOKS)].join(' '); // что бережём, когда упрощаем. COPY: поменялся способ, и запас больше не годится
function simpler(g, first, size, shade) {
  const p = g.attributes.position, n = p.count, a = LOOKS.filter(([k]) => g.attributes[k]), wide = a.reduce((s, q) => s + q[1], 0), A = new Float32Array(n * wide), W = a.flatMap(([, k, w]) => Array(k).fill(w / size)), list = []; let o = 0;
  for (const [k, many] of a) { const q = g.attributes[k]; for (let i = 0; i < n; i++) for (let j = 0; j < many; j++) A[i * wide + o + j] = q.getComponent(i, j); o += many; }
  const P = p.array instanceof Float32Array && !p.isInterleavedBufferAttribute ? p.array : Float32Array.from({ length: n * 3 }, (_, i) => p.getComponent(i / 3 | 0, i % 3)), all = [first]; let last = first, sum = 0;
  for (const e of ERR) { const [q] = M.simplifyWithAttributes(last, P, 3, A, wide, W, null, 0, (e - sum) / size, ['ErrorAbsolute', 'Prune']); sum = e; if (q.length > last.length * .8) continue; list.push([all.reduce((s, x) => s + x.length, 0), q.length, e]); all.push(q); last = q; if (q.length < 90) break; } // следующая копия из предыдущей: быстрее, а отход складывается
  const cast = shadow(P, first, shade / size); all.push(cast); // копия для тени: последней
  const more = new (n > 65535 ? Uint32Array : Uint16Array)(all.reduce((s, x) => s + x.length, 0) - first.length); let k = 0; for (const q of all.slice(1)) { more.set(q, k); k += q.length; } return { list, shade: [first.length + k - cast.length, cast.length], more };
}

/* ---------- что заслоняет ---------- */
// Луч от камеры до каждого угла вещи проходит через один и тот же ящик: значит, вещь за ним целиком
// Без единого массива: спрашивают это тысячи раз за кадр, а память, выпрошенную посреди игры, потом убирают длинным кадром
const crosses = (b, e, x, y, z) => {
  const { lo, hi } = b; let t0 = 0, t1 = 1, ex = e[0], ez = e[2], dx = x - ex, dz = z - ez; const ey = e[1], dy = y - ey;
  if (b.a) { const { x: X, z: Z, c, s } = b.a, u = ex - X, v = ez - Z, d = dx; ex = u * c + v * s + X; ez = v * c - u * s + Z; dx = d * c + dz * s; dz = dz * c - d * s; }
  if (Math.abs(dx) < 1e-9) { if (ex < lo[0] || ex > hi[0]) return false; } else { const a = (lo[0] - ex) / dx, c = (hi[0] - ex) / dx, n = a > c ? c : a, m = a > c ? a : c; if (n > t0) t0 = n; if (m < t1) t1 = m; if (t0 > t1) return false; }
  if (Math.abs(dy) < 1e-9) { if (ey < lo[1] || ey > hi[1]) return false; } else { const a = (lo[1] - ey) / dy, c = (hi[1] - ey) / dy, n = a > c ? c : a, m = a > c ? a : c; if (n > t0) t0 = n; if (m < t1) t1 = m; if (t0 > t1) return false; }
  if (Math.abs(dz) < 1e-9) { if (ez < lo[2] || ez > hi[2]) return false; } else { const a = (lo[2] - ez) / dz, c = (hi[2] - ez) / dz, n = a > c ? c : a, m = a > c ? a : c; if (n > t0) t0 = n; if (m < t1) t1 = m; if (t0 > t1) return false; }
  return t0 > .001;
};
function look(camera, walls) {
  let q = eyes.get(camera); const m = camera.matrixWorld.elements; if (!q) eyes.set(camera, q = { p: [NaN, 0, 0], d: [0, 0, 0], t: 0, near: null }); q.t = performance.now(); q.d[0] = -m[8]; q.d[1] = -m[9]; q.d[2] = -m[10];
  if (q.p[0] !== m[12] || q.p[1] !== m[13] || q.p[2] !== m[14] || q.walls !== walls || q.only !== DAL.only) { q.p = [m[12], m[13], m[14]]; q.walls = walls; q.only = DAL.only; q.near = walls?.filter(b => !DAL.only || b.part === DAL.only).map(b => { const [x, y, z] = [0, 1, 2].map(k => Math.max(b.lo[k] - q.p[k], q.p[k] - b.hi[k], 0)); return [b.big / (Math.hypot(x, y, z) + 2), b]; }).sort((a, b) => b[0] - a[0]).slice(0, 10).map(w => w[1]) ?? []; }
  return q;
}
const whole = (w, p, { min: a, max: b }) => { for (let i = 0; i < 8; i++) if (!crosses(w, p, i & 1 ? b.x : a.x, i & 2 ? b.y : a.y, i & 4 ? b.z : a.z)) return false; return true; };
const hidden = (q, b) => { for (let i = 0; i < q.near.length; i++) if (whole(q.near[i], q.p, b)) return true; return false; };

// Большие ящики места, за которыми правда ничего не видно. s: ящики игры, less: насколько вещь меньше своего ящика (круглые углы)
export const wallsOf = (solids, less = .3) => solids.filter(s => s.y1 > s.y0 + 1.5).map(s => { const f = s.flat ?? s, lo = [f.x0 + less, s.y0, -f.z1 + less], hi = [f.x1 - less, s.y1 - less, -f.z0 - less], w = hi.map((v, k) => v - lo[k]); return { part: s.part, lo, hi, big: Math.max(w[0], w[2]) * w[1], a: s.turn?.a ? { x: s.turn.x, z: -s.turn.z, c: Math.cos(s.turn.a), s: Math.sin(s.turn.a) } : null, w }; }).filter(b => Math.min(...b.w) > .3 && Math.max(b.w[0], b.w[2]) > 2);

/* ---------- одна вещь ---------- */
// mesh: готовая сетка с одним материалом. walls: из wallsOf. still: вещь стоит на месте. Отдаёт её же
export function far(mesh, { walls = null, still = false } = {}) {
  const g = mesh.geometry, list = copies(g), ball = g.boundingSphere, seat = new Map(), spot = new T.Box3(); let placed = false; if (g.attributes.glass) sheer.push(mesh);
  const put = c => { g.setDrawRange(list[c].start, list[c].count); return c; };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const q = look(camera, walls); let k = 0;
    if (DAL.on) {
      if (!still || !placed) { spot.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld); placed = true; }
      if (DAL.hide && walls && hidden(q, spot)) { g.setDrawRange(0, 0); note(mesh, 0); return; }
      const d = Math.max(.1, still ? spot.distanceToPoint(at.set(q.p[0], q.p[1], q.p[2])) : at.copy(ball.center).applyMatrix4(mesh.matrixWorld).distanceTo(box.min.set(q.p[0], q.p[1], q.p[2])) - ball.radius), ok = DAL.px * d * 2 / (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(v4).w), was = seat.get(camera) ?? 0;
      for (let i = 1; i < list.length; i++) if (list[i].err < ok * (i > was ? .92 : 1)) k = i; seat.set(camera, k);
    } put(k); note(mesh, list[k].count);
  };
  mesh.onBeforeShadow = () => { const c = DAL.on && list.shade || list[0]; g.setDrawRange(c.start, c.count); note(mesh, c.count, 'shade'); };
  mesh.userData.dal = list; return mesh;
}
// Тени неподвижных вещей рисуют общие сетки из их простых копий, по одной на полосу в 24 клетки: видеокарте несколько отрисовок вместо полусотни. Сами вещи тень больше не бросают. all: сетки после far(), стоящие в общей точке
export function oneShade(all) {
  const rows = new Map(); for (const m of all) { const k = Math.round(m.geometry.boundingSphere.center.z / 24); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(m); } return [...rows.values()].map(shadeOf).filter(Boolean);
}
function shadeOf(list) {
  const P = [], I = []; let n = 0; for (const m of list) { if (!m.castShadow) continue; m.castShadow = false; const g = m.geometry, p = g.attributes.position, ix = g.index.array, c = m.userData.dal.shade ?? m.userData.dal[0], at = new Map(); for (let i = c.start; i < c.start + c.count; i++) { let v = at.get(ix[i]); if (v === undefined) { at.set(ix[i], v = n++); P.push(p.getX(ix[i]), p.getY(ix[i]), p.getZ(ix[i])); } I.push(v); } }
  if (!I.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeBoundingSphere(); const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: T.FrontSide })); mesh.castShadow = true;
  mesh.onBeforeRender = () => g.setDrawRange(0, 0); mesh.onBeforeShadow = () => { g.setDrawRange(0, Infinity); note(mesh, I.length, 'shade'); }; return mesh;
}

// Дед: гнётся костями, и его сетку берут себе другие эффекты (гибель, удар, прыжок), поэтому саму её не трогаем. Копия живёт ребёнком сетки, на тех же костях и в том же материале.
// Тень всегда рисует копия. На экране копия, только когда он далеко и plain(): на нём самом сейчас ничего не светится, иначе свечение ляжет мимо
export function farMan(ded, scale, plain = () => true) {
  const spot = new T.Vector3(); for (const m of ded.children.filter(q => q.isSkinnedMesh && q.geometry.index?.count > few * 3)) {
    const g = m.geometry, thin = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) thin.setAttribute(k, a); thin.setIndex(g.index); const list = copies(thin, scale, DAL.shade * .3), all = g.index.count, twin = new T.SkinnedMesh(thin, m.material), seat = new Map(); if (list.length < 2) continue;
    Object.defineProperty(twin, 'material', { get: () => m.material, set() {} }); twin.bind(m.skeleton, m.bindMatrix); twin.frustumCulled = false; twin.castShadow = true; twin.receiveShadow = m.receiveShadow; twin.renderOrder = m.renderOrder; m.add(twin); let k = 0;
    const back = () => g.setDrawRange(0, Infinity), none = () => g.setDrawRange(0, 0), cast = () => DAL.on && m.castShadow ? list.shade : null;
    const pick = (renderer, camera) => { k = 0; if (!DAL.on || !plain()) return; const q = look(camera, eyes.get(camera)?.walls), d = Math.max(.1, spot.setFromMatrixPosition(ded.matrixWorld).distanceTo(at.set(...q.p)) - 1.2), ok = DAL.px * .7 * d * 2 / (camera.projectionMatrix.elements[5] * Math.min(DAL.tall, renderer.getCurrentViewport(v4).w)), was = seat.get(camera) ?? 0; for (let i = 1; i < list.length; i++) if (list[i].err < ok * (i > was ? .92 : 1)) k = i; seat.set(camera, k); };
    m.onBeforeRender = (renderer, scene, camera) => { pick(renderer, camera); if (k) none(); note(m, k ? 0 : all); }; m.onAfterRender = back; m.onBeforeShadow = () => { if (cast()) none(); }; m.onAfterShadow = back;
    twin.onBeforeRender = (renderer, scene, camera) => { pick(renderer, camera); thin.setDrawRange(list[k].start, k ? list[k].count : 0); if (k) note(twin, list[k].count); }; twin.onBeforeShadow = () => { const c = cast(); thin.setDrawRange(c?.start ?? 0, c?.count ?? 0); note(twin, c?.count ?? all, 'shade'); };
    m.userData.dal = list;
  }
}
// Много одинаковых вещей в одной сетке (шары, кольца, звенья). Ни одной в кадре: не рисуем, и тень то же по своей камере. Есть: копия по самой близкой из видных.
// each(put): зовёт put(x, y, z, r) для каждой вещи, z с минусом. grow: во сколько раз вещь больше своей сетки
const cone = new T.Frustum(), look4 = new T.Matrix4(), ball2 = new T.Sphere();
export function farMany(mesh, each, grow = 1) {
  const g = mesh.geometry, list = copies(g, grow), seat = new Map(); let fresh = 0, all = null, best = 0, eye = null; const test = (x, y, z, r) => { ball2.center.set(x, y, z); ball2.radius = r; if (cone.intersectsSphere(ball2)) best = Math.min(best, eye ? Math.max(.1, ball2.center.distanceTo(eye) - r) : 0); };
  const scan = (camera, from) => { cone.setFromProjectionMatrix(look4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); eye = from; best = Infinity; each(test); return best; }, put = (k, on) => { all = mesh.count; if (!on) mesh.count = 0; g.setDrawRange(list[k].start, list[k].count); }, back = () => { if (all !== null) mesh.count = all; all = null; };
  mesh.onBeforeRender = (renderer, scene, camera) => { if (!DAL.on || fresh < 40) { fresh++; put(0, true); note(mesh, list[0].count * mesh.count); return; } const d = scan(camera, at.setFromMatrixPosition(camera.matrixWorld)), was = seat.get(camera) ?? 0; let k = 0; if (d < Infinity) { const ok = DAL.px * d * 2 / (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(v4).w); for (let i = 1; i < list.length; i++) if (list[i].err < ok * (i > was ? .92 : 1)) k = i; seat.set(camera, k); } put(k, d < Infinity); note(mesh, list[k].count * mesh.count); };
  mesh.onBeforeShadow = (renderer, object, camera, sun) => { if (!DAL.on || fresh < 40) { put(0, true); return; } const c = list.shade ?? list[0]; put(0, scan(sun, null) < Infinity); g.setDrawRange(c.start, c.count); note(mesh, c.count * mesh.count, 'shade'); };
  mesh.onAfterRender = mesh.onAfterShadow = back; return mesh;
}
const note = (m, n, where = 'seen') => { const c = DAL.count; if (!c) return; c[where] = (c[where] ?? 0) + n / 3; c[`${where}Draws`] = (c[`${where}Draws`] ?? 0) + (n > 0); if (!n) c.hidden = (c.hidden ?? 0) + 1; };

/* ---------- физика спит ---------- */
// Живое на своём месте: рядом считается каждый кадр, подальше через кадр, далеко или за спиной у всех замирает. step(dt, …), at: середина места на экране (z с минусом), r: его размер
// busy(): там что-то случилось (задели, дунули), пока правда, спать нельзя
export function nap(step, { x, y, z, r = 4, near = 26, end = 60, busy = null }) {
  let owed = 0, turn = 0; return (dt, ...more) => {
    const now = performance.now(); let best = 2; for (const q of eyes.values()) { if (now - q.t > 400) continue; const a = x - q.p[0], b = y - q.p[1], c = z - q.p[2], d = Math.hypot(a, b, c) - r, ahead = a * q.d[0] + b * q.d[1] + c * q.d[2] > -r - 2 ; best = Math.min(best, d < near * .4 ? 0 : !ahead || d > end ? 2 : d > near ? 1 : 0); }
    if (![...eyes.values()].some(q => now - q.t <= 400) || busy?.()) best = 0; if (best === 2) { owed = 0; return false; } owed += dt; if (best === 1 && (turn ^= 1)) return false; step(Math.min(owed, 1 / 30), ...more); owed = 0; return true;
  };
}
export const done = M.supported ? M.ready : Promise.resolve();
await done; // считалка копий готова раньше, чем кто-то сдаст первую вещь
