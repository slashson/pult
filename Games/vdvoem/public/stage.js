// Локация на экране: свет, тени и стены. Всё непрозрачное: увидеть деда за стеной помогает не прозрачность, а камера (eye.js)
import * as T from './lib/three.js';
import { placeOf } from './places.js';
import { lit, lm, makeLight, plan } from './svet.js';
import { makeLive } from './ogonki.js';
import { bake, surface, tintOf, useLight } from './materialy.js';
import { LOOKS, boxes } from './naryad.js';
import { makeChasView } from './chas-vid.js';
import { makeView as makePogrebView } from './pogreb-vid.js';
import { makeStolView } from './stol-vid.js';

export const COLOR = { floor: '#86a9b8', edge: '#7596a6', step: '#dba468', walls: '#7fa3b8', roofs: '#d0705a', tower: '#9583bd', gaps: '#68a68e', poles: '#e0b352', beams: '#6595bd', hill: '#8fae68', tube: '#ba7458', tunnel: '#9aa5ad', yard: '#8a9ba3', chih: '#bb7694', rail: '#a9b6bd', lane: '#cb9c68' }; // это цвета площадки: в зале у каждого ящика свой color
export const BACK = '#10131c';

// Клетка на полу: по ней видно, как далеко прыгать
function grid(second = '#e2e2e2') {
  const el = document.createElement('canvas'); el.width = el.height = 128; const c = el.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = second; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64);
  const t = new T.CanvasTexture(el); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Все ящики локации в одной сетке: видеокарте это одна вещь вместо двухсот. Одна картинка на две клетки, и клетки соседних плит сходятся
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Какие края грани на самом деле стык с соседом: там мягкой фаски нет, иначе ступени и плиты разрежет швами. Отдаёт сдвиги для [низ u, низ v, верх u, верх v]
function joints(box, s, lo, hi, n, a, u, v) {
  const near = box.filter(q => q.s !== s && !q.s.hidden && q.lo.every((x, k) => x < hi[k] + .1) && q.hi.every((x, k) => x > lo[k] - .1)); if (!near.length) return [0, 0, 0, 0];
  return [[u, lo, -1], [v, lo, -1], [u, hi, 1], [v, hi, 1]].map(([k, side, d]) => { const w = k === u ? v : u; let shut = 0; for (let i = 0; i < 5; i++) { const p = [0, 0, 0]; p[a] = (n[a] > 0 ? hi : lo)[a] - n[a] * .02; p[k] = side[k] + d * .03; p[w] = lo[w] + (hi[w] - lo[w]) * (i + .5) / 5; if (near.some(q => p.every((x, j) => x > q.lo[j] - 1e-3 && x < q.hi[j] + 1e-3))) shut++; } return shut >= 3 ? 10 : 0; });
}
// Прячем то, что закрыто соседом от края до края: спрятанная грань проступает на стыке тёмным пунктиром. Отдаёт, что осталось видно, или null
function seen(box, s, lo, hi, n, a, u, v) {
  const r = []; r[u] = [lo[u], hi[u]]; r[v] = [lo[v], hi[v]]; const out = (n[a] > 0 ? hi : lo)[a] + n[a] * .01, list = box.filter(q => q.s !== s && !q.s.hidden && out > q.lo[a] && out < q.hi[a]);
  for (let pass = 0; pass < 3; pass++) for (const q of list) for (const [i, j] of [[u, v], [v, u]]) { if (q.lo[i] > r[i][0] + 1e-3 || q.hi[i] < r[i][1] - 1e-3) continue; if (q.lo[j] <= r[j][0] + 1e-3) r[j][0] = Math.max(r[j][0], q.hi[j] - .01); else if (q.hi[j] >= r[j][1] - 1e-3) r[j][1] = Math.min(r[j][1], q.lo[j] + .01); }
  return r[u][1] - r[u][0] > .02 && r[v][1] - r[v][0] > .02 ? r : null;
}
// yard: площадка под новым светом (svet.js): место на карте света (lm) и мягкие края (svetRm), без линий по рёбрам. Без yard всё как было
function walls(solids, yard = false) {
  const box = yard ? solids.map(s => ({ s, lo: [s.x0, s.y0, -s.z1], hi: [s.x1, s.y1, -s.z0] })) : [], M = [], R = [];
  const P = [], N = [], U = [], C = [], I = [], L = [], tint = new T.Color();
  for (const s of solids) {
    if (s.hidden) continue; // рисует другой файл
    const w = s.turn, b = w ? s.flat : s, lo = [b.x0, s.y0, -b.z1], hi = [b.x1, s.y1, -b.z0], put = w ? ([x, y, z]) => { const dx = x - w.x, dz = -z - w.z; return [w.x + dx * w.c + dz * w.n, y, -(w.z - dx * w.n + dz * w.c)]; } : p => p, face = w ? ([x, y, z]) => [x * w.c - z * w.n, y, x * w.n + z * w.c] : n => n; /* стоит косо (povorot.js) */ tint.set(s.color ?? COLOR[s.look] ?? '#888'); const plain = yard ? s.look !== 'floor' : s.color && !s.grid; // сплошной цвет: все углы берут одну белую точку картинки
    for (const n of SIDES) {
      if (n[1] < 0 && s.y0 <= 0) continue; // низ на полу никто не видит
      const a = n.findIndex(Boolean), [u, v] = [[2, 1], [0, 2], [0, 1]][a], r = yard && seen(box, s, lo, hi, n, a, u, v); if (yard && !r) continue; const at = (i, j) => { const p = []; p[a] = n[a] > 0 ? hi[a] : lo[a]; p[u] = r ? r[u][i] : i ? hi[u] : lo[u]; p[v] = r ? r[v][j] : j ? hi[v] : lo[v]; return p; }, q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], base = P.length / 3;
      const e = [0, 1, 2].map(k => q[1][k] - q[0][k]), f = [0, 1, 2].map(k => q[3][k] - q[0][k]), up = (e[(a + 1) % 3] * f[(a + 2) % 3] - e[(a + 2) % 3] * f[(a + 1) % 3]) * n[a] > 0;
      const soft = !yard || s.look === 'floor' || s.y1 <= 0 ? null : joints(box, s, lo, hi, n, a, u, v);
      if (yard) for (const p of q) { M.push(...lm(s, n, p)); R.push(...(soft ? [p[u] - lo[u] + soft[0], p[v] - lo[v] + soft[1], hi[u] - lo[u] + soft[0] + soft[2], hi[v] - lo[v] + soft[1] + soft[3]] : [0, 0, 0, 0])); if (soft) { p[u] += p[u] === lo[u] ? soft[0] && -.004 : p[u] === hi[u] ? soft[2] && .004 : 0; p[v] += p[v] === lo[v] ? soft[1] && -.004 : p[v] === hi[v] ? soft[3] && .004 : 0; } } // на стыке заводим грани друг под друга на волос, чтобы не было щели
      for (const p of q) { P.push(...put(p)); N.push(...face(n)); U.push(...(plain ? [.75, .25] : [p[u] / 2, p[v] / 2])); C.push(tint.r, tint.g, tint.b); } I.push(...(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => base + i));
    }
    if (yard || s.look === 'floor' || s.y1 <= 0) continue; const c = i => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) L.push(...put(c(i)), ...put(c(i | b)));
  }
  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(U, 2)); g.setAttribute('color', f(C, 3)); g.setIndex(I); if (yard) { g.setAttribute('lm', f(M, 2)); g.setAttribute('svetRm', f(R, 4)); return [g]; } const lines = new T.BufferGeometry(); lines.setAttribute('position', f(L, 3)); return [g, lines];
}

// Какого цвета ящик на вид: этим цветом он отсвечивает на соседей, и такая пыль летит от удара. real: площадка в материалах
let dressed = false;
export const hue = (s, real = dressed) => s.color ?? (real ? s.mat ? tintOf(s.mat) : LOOKS[s.look]?.[1] ?? COLOR[s.look] : COLOR[s.look]);

export function makeStage(scene, renderer, level, { shadows = true } = {}) {
  for (const s of level.solids) if (s.color) { s.look ??= s.color; COLOR[s.look] ??= s.color; } // по этому цвету поднимается и пыль от удара
  scene.background = new T.Color(BACK); const sky = new T.HemisphereLight('#cfd8ff', '#4a3a34', 1.6); scene.add(sky); const sun = new T.DirectionalLight('#ffe2b0', 2.1), dusk = new T.Vector3(-5, 10, 7).normalize(); let way = dusk; scene.add(sun, sun.target); dressed = !!level.places?.find(p => p.name === 'yard')?.real; plan(level, s => hue(s));
  const paint = new T.MeshLambertMaterial({ map: grid(), vertexColors: true, shadowSide: T.FrontSide }), edge = new T.LineBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: .3 }), sunny = lit(paint.clone()); sunny.map = grid('#f4f4f4');
  useLight(lit); let cook = (level.places ?? []).some(p => p.real) ? bake(renderer) : null, still = 0; // real: место из настоящих материалов (materialy.js), остальные пока из простых кубиков
  const stol = makeStolView(scene, level), bare = level.lamps.filter(l => !l.part); // стол в зале и всё на нём рисует stol-vid.js: его ящики становятся hidden, его вещи own
  // Соседний уровень не рисуем. shade: false: стена комнаты, тени от неё нет, иначе она накроет весь стол. decor у места: такие же ящики, но только нарисованы, деды и камера проходят сквозь них
  const parts = (level.places ?? [level]).flatMap(place => [true, false].map(shade => { const list = [...place.solids, ...place.decor ?? []].filter(s => (s.shade !== false) === shade); if (!list.length) return null; const yard = place.name === 'yard', shown = yard ? list.map(s => s.look === 'edge' ? { ...s, y0: -1, of: s } : s) : list, [g, lines] = place.real ? [boxes(shown, { lm })] : walls(shown, yard), mesh = new T.Mesh(g, place.real ? surface() : yard ? sunny : paint); mesh.receiveShadow = true; mesh.castShadow = shade; if (lines) mesh.add(new T.LineSegments(lines, edge)); scene.add(mesh); return [place, mesh]; }).filter(Boolean));
  if (bare.length) { const bulbs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#ffdf9e' }), bare.length), m = new T.Matrix4(); bare.forEach((l, i) => bulbs.setMatrixAt(i, m.makeScale(...l.size).setPosition(l.x, l.y, -l.z))); scene.add(bulbs); }
  // В трубе и туннеле светят две ближайшие лампы, дальняя гаснет плавно. Снаружи они погашены, но на месте: материалы не пересобираются
  const lamps = [0, 1].map(() => { const l = new T.PointLight('#ffdcae', 0, 9, .7); scene.add(l); return l; }), only = { glow: 0 };
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.001; sun.shadow.normalBias = .06; }
  // Тень всех вещей рисует один общий материал трёхмерки, и ему нужен свой шейдер на каждый случай: одна вещь или пачка (InstancedMesh), пачка с цветами, односторонняя или двусторонняя. Какой случай встретился впервые, тот готовится в этот миг, и посреди игры это рывок. Невидимые крошки показывают видеокарте все случаи сразу, в первых кадрах
  if (shadows) { const crumb = new T.BoxGeometry(.001, .001, .001), crumbs = new T.Group(); let left = 40; for (const [pack, tint, side] of [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 0, 2], [1, 0, 2], [0, 0, 0], [1, 1, 2], [0, 0, 0]]) { const m = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side }), o = pack ? new T.InstancedMesh(crumb, m, 1) : new T.Mesh(crumb, m); if (pack) o.setMatrixAt(0, new T.Matrix4()); if (tint) o.setColorAt(0, new T.Color('#ffffff')); o.castShadow = true; o.frustumCulled = false; crumbs.add(o); } crumbs.position.y = -900; crumbs.children[0].onAfterRender = () => { if (--left < 0) crumbs.visible = false; }; scene.add(crumbs); }
  const svet = makeLight(scene, level, sun), chas = makeChasView(scene, level, sun, sky, lamps), pogreb = makePogrebView(scene, level, sun, sky, lamps); const box = sun.shadow.camera, right = new T.Vector3(), top = new T.Vector3(); let wide = 0;
  // Тени считаем только вокруг того, на что смотрит камера. Сдвигаем целыми точками карты: иначе край тени дрожит на ходу
  // own: чья это половина экрана, у каждой глаза привыкают к темноте сами. Отдаёт, насколько мы в туннеле: 0 снаружи, 1 внутри
  function light(x, y, z, far, dt, roofed, own = only) {
    const here = placeOf(level, { x }), yard = svet.step(here, dt, own.glow); way = yard ? svet.way : chas?.direction(here, x, y, z, own) ?? pogreb?.direction(here) ?? dusk; for (const [place, mesh] of parts) mesh.visible = place === here; stol?.step(here, dt, sun);
    if (cook && (dt || here.real && ++still > 8) && cook(!!globalThis.bakeNow)) cook = null; // рисунки материалов пекутся уже во время игры, по четверти за кадр. Кадры загрузки (dt 0) не трогаем. bakeNow: снималкам нужно сразу
    const size = Math.min(70, 17 + far * .9), step = Math.ceil(size / 6) * 6; if (step !== wide) { wide = step; Object.assign(box, { left: -step, right: step, top: step, bottom: -step, near: 1, far: 160 }); box.updateProjectionMatrix(); }
    right.set(0, 1, 0).cross(way).normalize(); top.copy(way).cross(right); const t = wide * 2 / 2048, p = sun.target.position.set(x, y, -z), a = p.dot(right), b = p.dot(top); p.addScaledVector(right, Math.round(a / t) * t - a).addScaledVector(top, Math.round(b / t) * t - b); sun.position.copy(p).addScaledVector(way, 80);
    const near = level.lamps.map(l => [Math.hypot(l.x - x, l.y - y, l.z - z), l]).sort((a, b) => a[0] - b[0]).slice(0, 2), dark = roofed && near[0]?.[0] < 5.5, glow = own.glow += ((dark ? 1 : 0) - own.glow) * (1 - Math.exp(-dt * 6));
    lamps.forEach((lamp, i) => { const [d, l] = near[i] ?? [9]; const k = Math.max(0, 1 - d / 5.6); lamp.intensity = glow * (l?.power ?? 0) * k * k * (3 - 2 * k); if (l) lamp.position.set(l.x, l.y - .06, -l.z); }); chas?.light(here, x, y, z, own); pogreb?.light(here); return glow;
  }
  // До первого показа уровней, не дольше ms: карта света и готовые файлы рисунков (risunki/). Приехало всё, и уровни рисуются один раз, сразу начисто, печь не нужна
  let early = false; async function ready(ms) { const all = await Promise.race([Promise.all([svet.done.then(() => true), cook ? cook.load?.(ms) : true, stol?.done, chas?.done, pogreb?.done]), new Promise(r => setTimeout(r, ms))]); if (all?.[1]) cook = null; early = !!all?.[0] && !cook; return early; }
  // Файла не нашлось. Пока игры ещё не видно: ждём карту света и печём рисунки материалов. Каждый рисунок это новый шейдер, на Mac его первый показ стоит десятки миллисекунд, посреди игры это рывки.
  // Дольше ms не держим: что не успело, допечётся во время игры, по четверти слоя за кадр. Отдаёт true, если что-то приготовили: тогда уровни надо нарисовать ещё раз
  async function warm(ms) {
    if (early || !(ms > 0)) return false; const till = performance.now() + ms, gl = renderer.getContext?.(), dot = new Uint8Array(4), nap = t => new Promise(r => setTimeout(r, t)); await Promise.race([svet.done, nap(ms)]); if (typeof cook === 'undefined' || !cook) return true;
    await cook.warm?.(till - performance.now()); if (cook()) cook = null;
    while (cook && performance.now() < till) { for (let i = 0; i < 4 && cook; i++) if (cook()) cook = null; gl?.readPixels?.(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); await nap(0); } return true; // readPixels ждёт видеокарту: иначе работа копится, и время меряем зря
  }
  const live = makeLive(scene, level); chas?.komnaty?.cube(renderer);
  return { light, sun, sky, lamps, ready, warm, live(here, dt, people) { live(here, dt); chas?.step(here, dt, people); pogreb?.step(here, dt); } };
}
