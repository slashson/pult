// Комнаты вокруг стола часовщика на экране: стены, вещи, свет и тени. Расстановка в komnaty.js, вещи в komnaty-veschi.js, свет в komnaty-shader.js.
// Рисуется только комната, где сейчас дед, и ходы рядом с ней: из-за изгибов другую не видно. На двоих у каждой половины экрана своя.
import * as T from './lib/three.js';
import { FLAME, MOON, VOLUME } from './komnaty-chasy.js';
import { KIND, makeShaders } from './komnaty-shader.js';
import { ROOMS, WAYS } from './komnaty.js';
import { makeOgon } from './spichka-ogon.js';
import { makeTokVid } from './tok-molniya.js';
import { RIM } from './dedy-skin.js';
import { VESCHI, sign } from './komnaty-veschi.js';

const { PI, sin, min, max, abs, hypot } = Math, TOP = VOLUME.top;

// Складывает фигуры в несколько больших сеток. Те же add, print и box, что у стола
function builder(root, name, stuff) {
  const packs = new Map(), normal = new T.Matrix3(), mat = new T.Matrix4(), c = new T.Color(), v = new T.Vector3();
  function at(x = 0, y = 0, z = 0, yaw = 0, cast = true) {
    return brush(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z), [x, y, z], yaw, cast);
  }
  function brush(base, origin, yaw, cast) {
    function add(g, color, kind = 'plain', dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0, texture = null, power = 1) {
      const clear = kind === 'glass' || kind === 'wet', key = texture ?? (clear ? kind : cast && kind !== 'flame' && kind !== 'night' && kind !== 'tank' ? 'solid' : 'still');
      if (!packs.has(key)) packs.set(key, { P: [], N: [], U: [], C: [], I: [], texture, clear, cast: key === 'solid', wet: kind === 'wet' });
      const b = packs.get(key), start = b.P.length / 3; mat.makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(dx, dy, dz).premultiply(base); normal.getNormalMatrix(mat); c.set(color).multiplyScalar(power); if (!g.attributes.normal) g.computeVertexNormals();
      const { position: p, normal: n, uv } = g.attributes; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat); b.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyNormalMatrix(normal); b.N.push(v.x, v.y, v.z); b.U.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0); b.C.push(c.r, c.g, c.b, KIND[kind] ?? 0); }
      for (let i = 0; i < (g.index?.count ?? p.count); i++) b.I.push(start + (g.index?.getX(i) ?? i));
    }
    return { origin, yaw, child: (x, y, z, rx = 0, ry = 0, rz = 0) => brush(base.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)), origin, yaw, cast), add, box: (w, h, d, color, kind, ...pos) => add(new T.BoxGeometry(w, h, d), color, kind, ...pos), print: (g, t, x, y, z, rx, ry, rz) => add(g, 'white', 'plain', x, y, z, rx, ry, rz, t), glow: (g, color, power, ...pos) => add(g, color, 'bulb', ...[...pos, 0, 0, 0, 0, 0, 0].slice(0, 6), null, power) };
  }
  const meshes = []; function finish() {
    for (const b of packs.values()) { const g = new T.BufferGeometry(); for (const [k, list, n] of [['position', b.P, 3], ['normal', b.N, 3], ['tint', b.C, 4], ['uv', b.U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(list, n)); g.setIndex(b.I); const m = new T.Mesh(g, stuff(name, { texture: b.texture, glass: b.clear })); m.castShadow = b.cast; m.renderOrder = b.wet ? 1 : b.texture ? 1.5 : b.clear ? 2 : 0; root.add(m); meshes.push(m); }
    packs.clear(); return meshes;
  }
  return { at, finish };
}
// Тень прямо под вещами комнаты: лист 40×40 клеток
function floorShade(solids, room, X, Z) {
  const el = document.createElement('canvas'); el.width = el.height = 1024; const c = el.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.scale(1024 / 40, 1024 / 40);
  for (const s of solids) { if (s.y0 > .05 || s.floor || s.y1 < .2) continue; const b = s.turn ? s.flat : s, w = b.x1 - b.x0, d = b.z1 - b.z0; if (abs((s.x0 + s.x1) / 2 - X - room.x) > 30 || abs((s.z0 + s.z1) / 2 - Z - room.z) > 30) continue; c.save(); c.translate((b.x0 + b.x1) / 2 - X - room.x, -((b.z0 + b.z1) / 2 - Z - room.z)); if (s.turn) c.rotate(s.turn.a); for (const r of [1.32, .56, .25, .12, .06, 0]) { c.fillStyle = `rgba(0,0,0,${.7 * (.23 - .13 * r)})`; c.beginPath(); c.roundRect(-w / 2 - r, -d / 2 - r, w + 2 * r, d + 2 * r, r + .2); c.fill(); } c.restore(); }
  const t = new T.CanvasTexture(el); t.flipY = false; return t;
}
const FLOOR = { luna: ['#8f7a70', 'wood'], aqua: ['#9fb09a', 'wood'], svecha: ['#ffffff', 'board'], neon: ['#1f5a52', 'mat'] }, SHELL = { luna: '#4d638c', aqua: '#6fa598', svecha: '#7b4a2e', neon: '#4b3f6b' };

function shell(at, name, K) {
  const b = at(), r = ROOMS[name], [color, kind] = FLOOR[name];
  const plate = (x0, x1, z0, z1, y, up, color, kind) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0); b.add(g, color, kind, (x0 + x1) / 2, y, -(z0 + z1) / 2, up ? -PI / 2 : PI / 2); };
  plate(r.x - r.r, r.x + r.r, r.z - r.r, r.z + r.r, 0, true, color, kind); b.box(r.r * 2 + 2, .4, r.r * 2 + 2, SHELL[name], 'plain', r.x, 15.2, -r.z);
  for (const q of K.walls) { if (q.room !== name) continue; const w = { ...q }; if (q.cut) { const [a, c, up, k] = q.cut; w[k + 0] += a * .14; w[k + 1] -= c * .14; w.y0 += up * .14; } const X = w.x1 - w.x0, Y = w.y1 - w.y0, Q = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = -(w.z0 + w.z1) / 2; b.box(X, Y, Q, SHELL[name], 'wall', cx, (w.y0 + w.y1) / 2, cz);
    if (w.y0 > .1 || Y < 1) continue; const side = X < Q ? 'x' : 'z', s = side === 'x' ? Math.sign(r.x - cx) : Math.sign(-r.z - cz), trim = { luna: '#8794ad', aqua: '#c9b48c', svecha: '#4f2a19', neon: '#2a2440' }[name]; // плинтус
    if (side === 'x') { b.box(.3, .7, Q, trim, 'paint', s > 0 ? w.x1 + .1 : w.x0 - .1, .35, cz); b.box(.16, .16, Q, trim, 'paint', s > 0 ? w.x1 + .1 : w.x0 - .1, .82, cz); } else { b.box(X, .7, .3, trim, 'paint', cx, .35, s > 0 ? -w.z0 + .1 : -w.z1 - .1); b.box(X, .16, .16, trim, 'paint', cx, .82, s > 0 ? -w.z0 + .1 : -w.z1 - .1); } }
}
function tunnel(at, i, K) { // ход внутри мебели: доски, а на входе наличник
  const b = at(), w = WAYS[i]; for (const q of K.walls) if (q.room === `hod${i}`) b.box(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0, '#7a5638', 'wall', (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, -(q.z0 + q.z1) / 2);
  for (const s of K.solids) if (s.floor && s.komnata === `hod${i}`) { const g = new T.PlaneGeometry(s.x1 - s.x0, s.z1 - s.z0); b.add(g, '#8a6243', 'wood', (s.x0 + s.x1) / 2 - K.X, -.004, -(s.z0 + s.z1) / 2 + K.Z, -PI / 2); }
  for (const [p, q] of [[w.points[0], w.points[1]], [w.points.at(-1), w.points.at(-2)]]) { if (max(abs(p[0]), abs(p[1])) < 25) continue; const along = p[0] !== q[0], s = along ? Math.sign(p[0] - q[0]) : Math.sign(p[1] - q[1]), h = w.h, o = w.w / 2 + .3, col = '#b98a52', put = (u, y, W, H) => along ? b.box(.36, H, W, col, 'wood', p[0] + s * .1, y, -(p[1] + u)) : b.box(W, H, .36, col, 'wood', p[0] + u, y, -(p[1] + s * .1)); put(-o, h / 2 + .15, .6, h + .3); put(o, h / 2 + .15, .6, h + .3); put(0, h + .3, w.w + 1.2, .6); }
}

export function makeKomnatyView(scene, place, sun, sky, lamps, golden) {
  const K = place.komnaty; if (!K) return null; const { X, Z } = K; let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const noise = new T.DataTexture(Uint8Array.from({ length: 16384 }, () => rnd() * 255), 128, 128, T.RedFormat); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.minFilter = T.LinearMipmapLinearFilter; noise.magFilter = T.LinearFilter; noise.generateMipmaps = noise.needsUpdate = true;
  const { nx, ny, nz, cell, x0, z0 } = VOLUME, size = nx * ny * 3 * nz * 4, data = new Uint8Array(size).fill(128), volume = new T.Data3DTexture(data, nx, ny * 3, nz); for (let i = 3; i < size; i += 4) data[i] = 22; volume.minFilter = volume.magFilter = T.LinearFilter; volume.unpackAlignment = 4; volume.needsUpdate = true;
  const done = fetch(new URL('./komnaty-svet.bin', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => { const head = new TextDecoder().decode(new Uint8Array(a, 0, 32)).trim(); if (a.byteLength !== size + 32) throw new Error('размер не тот'); if (head !== K.key) console.warn(`комнаты: вещи сдвинули, а свет старый (${head}, нужен ${K.key}). node Games/vdvoem/tools/komnaty-svet.mjs`); data.set(new Uint8Array(a, 32)); volume.needsUpdate = true; }).catch(e => console.error('комнаты: свет не загрузился', e.message));
  const cube = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType, format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
  const fireCube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); let live = null; // огонь спички: spichka-ogon.js
  const { all, material, dust } = makeShaders(sun, X, Z, { grain: { value: noise }, volume: { value: volume }, round_: { value: cube.texture }, sign_: { value: sign() }, fire_: { value: fireCube.texture }, dark_: { value: volume }, tok_: { value: volume } }); let bolt = null; // свет выбило, молния: tok-molniya.js
  const parts = {}, contact = {}, moving = [], blank = new T.DataTexture(new Uint8Array([255]), 1, 1, T.RedFormat); blank.needsUpdate = true;
  const group = name => { const g = new T.Group(); g.position.set(X, 0, -Z); g.visible = false; scene.add(g); return parts[name] = g; };
  for (const name of Object.keys(ROOMS)) {
    const g = group(name); contact[name] = floorShade(K.solids, ROOMS[name], X, Z); const { at, finish } = builder(g, name, (n, o) => material(n, { ...o, contact: contact[name] })); shell(at, name, K); if (name === 'svecha' && place.fire) live = makeOgon({ fire: place.fire, X, Z, all, group: g, builder, material, contact: contact[name], cubeOf: (...a) => shoot(...a) }); if (name === 'neon' && place.tok) bolt = makeTokVid({ tok: place.tok, K, X, Z, all, group: g, builder, material, contact: contact[name], cubeOf: (...a) => shoot(...a) }); const own = name === 'svecha' ? live : name === 'neon' ? bolt : null;
    for (const m of K.models) if (m.room === name) { const make = VESCHI[m.type]; if (!make) { console.error('комнаты: не умею рисовать', m.type); continue; } const step = make(at(m.x, m.y ?? 0, -m.z, m.a ?? 0), m, { at, rnd, room: ROOMS[name], root: g, material: o => material(name, { ...o, contact: contact[name] }), K, live: own }); if (step) moving.push({ name, step }); }
    finish(); own?.built?.(); const n = 1500, P = [], S = [], r = ROOMS[name]; for (let i = 0; i < n; i++) { P.push(r.x + (rnd() * 2 - 1) * 16.5, .2 + 12 * rnd() ** 1.3, -r.z + (rnd() * 2 - 1) * 16.5); S.push(rnd(), rnd(), rnd()); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('seed', new T.Float32BufferAttribute(S, 3)); const pts = new T.Points(q, dust(name)); pts.renderOrder = 4; g.add(pts);
  }
  WAYS.forEach((_, i) => { const g = group(`hod${i}`), { at, finish } = builder(g, `hod${i}`, (n, o) => material(n, { ...o, contact: blank })); tunnel(at, i, K); finish(); });

  // Круговая карта огня: сколько от него до ближайшей вещи в каждую сторону. Свечу снимаем один раз (вещи стоят), огонь спички каждый кадр, пока он горит
  let gl = null, cams = null; function shoot(which, at, more = []) { if (!gl) return;
    if (!cams) { const me = { value: new T.Vector3() }, far = new T.ShaderMaterial({ uniforms: { me }, side: T.DoubleSide, vertexShader: 'varying vec3 at; void main() { vec4 p = modelMatrix * vec4(position, 1.); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 at; uniform vec3 me; void main() { gl_FragColor = vec4(distance(at, me), 0., 0., 1.); }' }), s = new T.Scene(), loose = (live?.still() ?? []), twins = new Map();
      for (const m of parts.svecha.children) if (m.isMesh && m.castShadow && !(live && m.matrixAutoUpdate === false && !loose.includes(m))) { const t = new T.Mesh(m.geometry, far); t.matrixAutoUpdate = false; if (loose.includes(m)) twins.set(m, t); s.add(t); } s.background = new T.Color(60, 60, 60); cams = { me, s, twins, candle: new T.CubeCamera(.15, 60, cube), fire: new T.CubeCamera(.15, 60, fireCube), bolt: new T.CubeCamera(.1, 60, fireCube), near: new T.Scene() }; s.add(cams.candle, cams.fire); if (bolt) { for (const m of parts.neon.children) if (m.isMesh && m.castShadow) { const t = new T.Mesh(m.geometry, far); t.matrixAutoUpdate = false; cams.near.add(t); } cams.near.background = s.background; cams.near.add(cams.bolt); } }
    for (const [m, t] of cams.twins) { t.visible = more.includes(m); t.matrix.copy(m.matrix); t.matrixWorldNeedsUpdate = true; }
    const cam = cams[which]; cam.position.set(at.x, at.y, at.z); cams.me.value.copy(cam.position); const auto = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; cam.update(gl, which === 'bolt' ? cams.near : cams.s); gl.shadowMap.autoUpdate = auto;
  }
  function lightCandle(renderer) { if (typeof renderer.coordinateSystem !== 'number' || gl) return; /* проверка без видеокарты */ gl = renderer; const at = { x: FLAME.x, y: FLAME.y, z: -FLAME.z }; if (bolt) shoot('bolt', { x: ROOMS.neon.x, y: 3, z: -ROOMS.neon.z }); if (live) shoot('fire', at); shoot('candle', at, live?.still()); }

  // Мягкий свет в точке: для дедов, они из обычных материалов
  const at3 = (x, y, z) => { const s = at3_(x, y, z); if (all.tok.value.x > 0 && bolt.inside(x, z)) return bolt.shade(x, y, z, s, abs(x - X - ROOMS.neon.x) < 17.3 && abs(z - Z - ROOMS.neon.z) < 17.3); if (!live?.now.change || max(abs(x - X - ROOMS.svecha.x), abs(z - Z - ROOMS.svecha.z)) > 20) return s; const n = live.shade(x, y, z), k = live.candleAt(x, y, z); return s.map((v, i) => v.map((q, j) => n[i][j] + (q - n[i][j]) * k)); };
  // Кто светит на деда в «Часе свечи»: свеча, спичка или обе сразу
  const both = (x, y, z) => { const f = all.flame.value, s = all.spark.value, a = [X + FLAME.x - x, FLAME.y - y, -(Z + FLAME.z - z)], b = [s.x + X - x, s.y - y, s.z + Z + z], da = hypot(...a), db = hypot(...b), A = 2.6 * FLAME.power * all.burn.value * live.candleAt(x, y, z) / (da * da + FLAME.soft), B = min(17, 2.6 * s.w / (db * db + 4)); return { A, B, way: a.map((v, i) => v / da * A + b[i] / max(.2, db) * B + (i === 1 ? .15 : 0)), far: B > A ? db : da }; };
  const at3_ = (x, y, z) => { const i = min(nx - 1, max(0, (x - X - x0) / cell | 0)), j = min(ny - 1, max(0, y / cell | 0)), k = min(nz - 1, max(0, (z - Z - z0) / cell | 0)), out = []; for (let h = 0; h < 3; h++) { const q = ((k * ny * 3 + h * ny + j) * nx + i) * 4, L = (data[q + 3] / 255) ** 2 * TOP; out.push([L, ...[0, 1, 2].map(c => data[q + c] / 127.5 - 1)]); } return out; };
  const was = { sky: sky.color.clone(), earth: sky.groundColor.clone(), power: sky.intensity, lamp: lamps.map(l => l.color.clone()) }, way = new T.Vector3(0, 1, 0), tint = new T.Color(), only = {}; let changed = false, warm = 3, time = 0; const shy = [];
  const burn = t => .93 + .05 * sin(t * 7.3) * sin(t * 2.1 + 1) + .035 * sin(t * 13.7 + sin(t * 3.1)) + .03 * sin(t * 1.3);
  const seen = z => { const rooms = z.way === null ? [z.zone] : [WAYS[z.way].from, WAYS[z.way].to]; return new Set([...rooms, ...WAYS.flatMap((w, i) => rooms.includes(w.from) || rooms.includes(w.to) ? [`hod${i}`] : [])]); }; // в ходе обе комнаты: вдоль прямого куска дальняя видна в проёме
  return {
    done: Promise.all([done, live?.done(K.key), bolt?.done(K.key)]), cube: lightCandle,
    // Раз на половину экрана, перед рисованием. Отдаёт направление на главный свет или null: тогда светит закат стола
    aim(here, x, y, z, own = only) {
      if (here !== place) return null; const q = K.zoneAt(x, z); own.komnata = q; if (q.zone === 'chas') return null; if (q.zone === 'luna') return way.set(MOON.way[0], MOON.way[1], -MOON.way[2]);
      if (q.zone === 'svecha' && q.way === null && (live?.now.change || live?.now.lit)) return way.set(...both(x, y, z).way).normalize();
      if (q.zone === 'svecha' && q.way === null) return way.set(X + FLAME.x - x, FLAME.y - y, -(Z + FLAME.z - z)).normalize();
      if (q.zone === 'neon' && q.way === null && bolt?.now.lit) { const p = bolt.pull(x, y + .5, z); if (p.power > .5) { own.zone = 'молния'; return way.set(...p.way).normalize(); } }
      const s = at3(x, y + .3, z); let a = 0, b = 0, c = 0; for (const [L, dx, dy, dz] of s) { a += L * dx; b += L * dy; c += L * dz; } const d = (own.flow ??= new T.Vector3(a, b + .02, -c)), k = own.zone === q.zone ? .12 : 1; d.lerp(tint3.set(a, b + max(.01, hypot(a, c) * .35), -c), k); own.zone = q.zone; return way.copy(d).normalize();
    },
    // Кого рисовать и как осветить дедов
    light(here, x, y, z, own = only) {
      const on = here === place, q = on ? own.komnata ?? K.zoneAt(x, z) : null, list = on ? seen(q) : null; for (const [name, g] of Object.entries(parts)) g.visible = on && (warm > 0 || list.has(name)); if (on && warm > 0) { if (warm === 3) for (const g of Object.values(parts)) g.traverse(m => { if (m.frustumCulled) { m.frustumCulled = false; shy.push(m); } }); warm--; } else if (shy.length) for (const m of shy.splice(0)) m.frustumCulled = true; /* первые кадры рисуется всё, даже за кадром: иначе видеокарта готовила бы это посреди игры */ golden.visible = on && list.has('chas'); const inside = on && q.zone !== 'chas', box = sun.shadow.camera;
      all.moonOn.value = inside && q.zone === 'luna' ? 1 : 0; const near = !inside || q.zone === 'luna' ? 1 : q.zone === 'svecha' ? max(74, 81 - (live?.now.lit ? both(x, y, z).far : hypot(X + FLAME.x - x, FLAME.y - y, Z + FLAME.z - z))) : 76.5; if (box.near !== near) { box.near = near; box.updateProjectionMatrix(); }
      if (!inside) { if (changed) { changed = false; lamps.forEach((l, i) => l.color.copy(was.lamp[i])); if (!on) { sky.color.copy(was.sky); sky.groundColor.copy(was.earth); sky.intensity = was.power; } } return inside; }
      changed = true; const s = at3(x, y + .6, z), up = s.map(([L, , b]) => L * max(.1, 1 + 1.9 * b)), down = s.map(([L, , b]) => L * max(.1, 1 - 1.9 * b)); sky.intensity = PI * .9; sky.color.setRGB(...up.map(v => v + .02), T.LinearSRGBColorSpace); sky.groundColor.setRGB(...down.map(v => v + .015), T.LinearSRGBColorSpace);
      if (q.zone === 'luna') { sun.color.set(MOON.color); sun.intensity = MOON.power * 2.2; } else if (q.zone === 'svecha' && q.way === null && (live?.now.change || live?.now.lit)) { const { A, B } = both(x, y, z), t = all.sparkTint.value, m = A + B; sun.color.set(FLAME.color); tint.setRGB(t.x, t.y, t.z, T.LinearSRGBColorSpace); if (m > 1e-4) sun.color.lerp(tint, B / m); sun.intensity = m; const k = .8 * (1 - live.candleAt(x, y, z)); RIM.value.setRGB(.2 * k, .34 * k, .8 * k); } else if (q.zone === 'svecha' && q.way === null) { const d = hypot(X + FLAME.x - x, FLAME.y - y, Z + FLAME.z - z); sun.color.set(FLAME.color); sun.intensity = 2.6 * FLAME.power * all.burn.value / (d * d + FLAME.soft); } else { const f = s.map(([L, a, b, c]) => L * hypot(a, b, c)), m = max(...f, 1e-4); sun.color.setRGB(...f.map(v => v / m), T.LinearSRGBColorSpace); sun.intensity = PI * 1.7 * m; if (q.zone === 'neon' && all.tok.value.x > 0) { const k = .75 * (1 - bolt.passed(x, y, z)) * (q.way === null ? 1 : 0); RIM.value.setRGB(.06 * k, .36 * k, .8 * k); if (bolt.now.lit && q.way === null) { const p = bolt.pull(x, y + .5, z); if (p.power > .5) { sun.color.setRGB(.55, .78, 1, T.LinearSRGBColorSpace); sun.intensity = p.power; } } } }
      for (const l of lamps) l.intensity = 0; return true;
    },
    // Раз в кадр: время и где деды, от них тени
    step(here, dt, people) { if (here !== place) return; time += dt; all.time.value = time; all.burn.value = all.glow.value = burn(time); all.flame.value.set(FLAME.x + .05 * sin(time * 5.1), FLAME.y, -FLAME.z + .04 * sin(time * 6.7)); (people ?? []).forEach(({ hero: o }, i) => { if (i > 1) return; const gone = o.dead, k = o.low ? .55 : 1; all.men.value[i * 2].set(o.x - X, gone ? -99 : o.y + .25 * k, -(o.z - Z)); }); const near = people?.length ? new Set(people.flatMap(({ hero: o }) => [...seen(K.zoneAt(o.x, o.z))])) : null; /* не visible: он остался от левой половины экрана, и у правой снег и стрелки стояли бы */ live?.step(time, dt, burn(time), warm > 0, near ? near.has('svecha') : parts.svecha.visible); bolt?.step(time, dt, warm > 0, near ? near.has('neon') : parts.neon.visible); for (const m of moving) if (near ? near.has(m.name) : parts[m.name].visible) m.step(time, dt); },
  };
}
const tint3 = new T.Vector3();
