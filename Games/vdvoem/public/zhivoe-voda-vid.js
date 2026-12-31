// Как выглядит вода: лужа с отражением, брызги, мокрые следы и то, что налито в стаканы. Как она движется, решает zhivoe-voda.js.
// Пять вещей для видеокарты на всю воду уровня. Отражение: мир ещё раз из-под пола, но маленькой картинкой и только пока лужу видно.
import * as T from './lib/three.js';
import * as Dal from './zhivoe-vdali.js';
import { WET } from './zhivoe-voda.js';
import { SUN, svetGLSL, svetUniforms } from './zhivoe-svet.js';

const { min, max, abs, sqrt, hypot, floor, ceil } = Math, A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), S3 = new T.Vector3(), C = new T.Color(), OFF = new T.Matrix4().makeScale(0, 0, 0), half = T.DataUtils.toHalfFloat;
// Свои шейдеры считают в линейном цвете, а в конце переводят его в экранный. Прозрачность заранее умножена: можно и темнить пол, и добавлять блик.
// Накладывается это уже поверх готовой картинки, поэтому отражение прибавляем долей от экранного цвета, а свет через glow(): на светлых досках та же добавка видна куда меньше, чем на тёмном полу.
// lite: 1 при новом свете площадки, 0 при прежнем тёмном
const LITE = svetUniforms.svetOn ?? { value: 0 }, SKY = svetGLSL.includes('svetMirror') ? 'svetMirror(d, .03, svetUnder * .5, 1.)' : 'svetSky(d, .05)';
const COMMON = `uniform vec3 sun; uniform float lite; ${svetGLSL}
vec3 glow(vec3 c) { vec3 b = vec3(mix(.035, .42, lite)); return pow(b + max(c, 0.), vec3(1. / 2.2)) - pow(b, vec3(1. / 2.2)); }
vec3 skyAt(vec3 d) { return ${SKY}; }
vec3 screen(vec3 c, vec3 at) { return pow(clamp(svetGrade(svetHaze(c, at)), 0., 1.), vec3(1. / 2.2)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;
const INK = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
export const shader = (uniforms, vertexShader, fragmentShader, more) => new T.ShaderMaterial({ uniforms: { sun: { value: SUN }, lite: LITE, ...svetUniforms, ...uniforms }, vertexShader, fragmentShader: `${COMMON}\n${fragmentShader}`, ...INK, ...more });
const quad = (n, ...names) => { const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); g.instanceCount = 0; const list = names.map(([name, k]) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; }); return { g, list }; };
const inks = new Map(), ink = c => { if (!inks.has(c)) inks.set(c, new T.Color(c)); return inks.get(c); };

/* ---------- отражение ---------- */
// Камера уходит под пол и смотрит вверх, как в зеркале. Кадр обрезан по луже, поэтому вблизи и издали он одинаково чёткий.
// Снимаем не посреди кадра, а перед ним, теми камерами, что смотрели на лужу кадр назад: так материалы не пересобираются, и общий код трогать не надо
// Размер картинки берём по тому, сколько точек лужа занимает на экране: издали это уголок в 64 точки, и обновляем его раз в четыре кадра
const LAYER = 5, SIDE = 640;
function makeMirror(scene, P) {
  const eyes = new Map(), cam = new T.PerspectiveCamera(), crop = new T.Matrix4(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), Y = WET.level, corners = [[P.x0, P.z0], [P.x0 + P.nx * P.cell, P.z0], [P.x0, P.z0 + P.nz * P.cell], [P.x0 + P.nx * P.cell, P.z0 + P.nz * P.cell]], p4 = new T.Vector4(), old = new T.Color(); let turn = 0; cam.layers.set(LAYER);
  // Что отражается: свет и всё непрозрачное, что стоит недалеко. Эффекты, стекло и сама вода нет. Деды самые дорогие, их пускаем, только когда они у самой лужи
  const plain = m => m && !m.transparent && !m.isShaderMaterial && m.visible !== false && m.depthWrite, men = new Set(), close = (x, z, r) => hypot(x - P.mid.x, z - P.mid.z) < r;
  const near = o => { if (o.isInstancedMesh) { const a = o.instanceMatrix.array; for (let i = 0, j = 0; i < o.count; i++, j += 16) if (a[j + 5] && close(a[j + 12], a[j + 14], 15)) return true; return false; } if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere; A.copy(b.center).applyMatrix4(o.matrixWorld); return close(A.x, A.z, 24 + b.radius); };
  const tag = () => scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); else if (o.isSkinnedMesh) men.add(o); else if ((o.isMesh || o.isLine) && (Array.isArray(o.material) ? o.material.some(plain) : plain(o.material)) && near(o)) o.layers.enable(LAYER); else o.layers.disable(LAYER); });
  // Самый первый взгляд: игра ещё открывается, её не видно. Рисуем в отражение сразу всё, что в него может попасть, и обоих дедов. К каждой новой паре «материал + картинка другого вида» видеокарта готовится, и на Mac это
  // был один долгий кадр на первом шаге по площадке (142 мс) и ещё один, когда первый дед подходил к луже (161 мс)
  let ready = false; function prepare(renderer, camera, e) {
    ready = true; const all = []; scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); else if ((o.isMesh || o.isLine) && (Array.isArray(o.material) ? o.material.some(plain) : plain(o.material))) { all.push([o, o.frustumCulled]); o.frustumCulled = false; o.layers.enable(LAYER); } });
    camera.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); film(renderer, e); for (const [o, f] of all) o.frustumCulled = f; tag(); for (const o of men) o.layers.disable(LAYER);
  }
  function shoot(renderer, camera, e) {
    const m = camera.matrixWorld.elements; cam.position.set(m[12], 2 * Y - m[13], m[14]); cam.up.set(m[4], -m[5], m[6]); cam.lookAt(A.set(m[12] - m[8], 2 * Y - m[13] + m[9], m[14] - m[10])); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (const [x, z] of corners) { p4.set(x, Y, z, 1).applyMatrix4(M); if (p4.w < .3) { x0 = y0 = -1; x1 = y1 = 1; break; } const u = p4.x / p4.w, v = p4.y / p4.w; x0 = min(x0, u); x1 = max(x1, u); y0 = min(y0, v); y1 = max(y1, v); }
    const px = (x1 - x0) * .07, py = (y1 - y0) * .16; x0 = max(-1.15, x0 - px); x1 = min(1.15, x1 + px); y0 = max(-1.3, y0 - py); y1 = min(1.3, y1 + py); if (x1 - x0 < .004 || y1 - y0 < .004) return e.ok = false;
    const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0); crop.set(sx, 0, 0, -(x1 + x0) / (x1 - x0), 0, sy, 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(crop); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); const fit = v => min(SIDE, max(64, ceil(v * .5 * 1.2 / 32) * 32)), w = fit((x1 - x0) * e.w), h = fit((y1 - y0) * e.h); e.rt.viewport.set(0, 0, w, h); e.rt.scissor.set(0, 0, w, h); e.rt.scissorTest = true; e.k.set(w / SIDE, h / SIDE); e.far = max((x1 - x0) * e.w, (y1 - y0) * e.h) < 240; e.M.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    film(renderer, e); return e.ok = true;
  }
  function film(renderer, e) {
    const back = scene.background, auto = renderer.shadowMap.autoUpdate, world = scene.matrixWorldAutoUpdate, alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget(); renderer.getClearColor(old); scene.background = null; scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0);
    renderer.setRenderTarget(e.rt); renderer.render(scene, cam); renderer.setRenderTarget(target); scene.background = back; scene.matrixWorldAutoUpdate = world; renderer.shadowMap.autoUpdate = auto; renderer.setClearColor(old, alpha);
  }
  return {
    // Лужа попала в кадр этой камеры
    look(renderer, camera) { let e = eyes.get(camera); if (!e) { const rt = new T.WebGLRenderTarget(SIDE, SIDE, { internalFormat: 'RGBA8', colorSpace: T.SRGBColorSpace }); rt.isXRRenderTarget = true; eyes.set(camera, e = { rt, M: new T.Matrix4(), k: new T.Vector2(1, 1), w: 0, h: 0, far: false, ok: false, seen: null, when: 0 }); if (!ready) prepare(renderer, camera, e); } e.seen = renderer; renderer.getCurrentViewport(p4); e.w = p4.z; e.h = p4.w; return e; }, // isXRRenderTarget: «рисуй как на экран», тогда шейдеры те же самые, новых не соберётся
    // За кадр снимаем не больше одного отражения: двое на половинах экрана получают своё по очереди, на 120 кадрах этого не заметить
    shoot() {
      if (turn++ % 45 === 0) tag(); let next = null; for (const [camera, e] of eyes) { if (!e.seen) { e.ok = false; continue; } if (e.ok && e.far && turn - e.when < 4) { e.seen = null; continue; } if (!next || e.when < next[1].when) next = [camera, e]; } if (!next) return;
      for (const o of men) { const m = o.skeleton?.bones[0]?.matrixWorld.elements ?? o.matrixWorld.elements; if (o.visible && plain(o.material) && close(m[12], m[14], P.mid.reach + 4)) o.layers.enable(LAYER); else o.layers.disable(LAYER); }
      const [camera, e] = next, r = e.seen; e.when = turn; for (const q of eyes.values()) q.seen = null; shoot(r, camera, e);
    },
  };
}

/* ---------- лужа ---------- */
const POOL = {
  vertex: 'uniform sampler2D field; varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.); p.y += texture2D(field, uv).x; vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragment: `uniform sampler2D field, mirror; uniform mat4 mirrorM; uniform vec2 mirrorK; uniform float on, time, ruffle; uniform vec2 cells, wind; varying vec2 vUv; varying vec3 vAt;
  void main() {
    vec4 q = texture2D(field, vUv); vec2 e = 1. / cells; float deep = q.w + q.x * 3.5, water = smoothstep(.0, .06, deep), damp = smoothstep(-.31, -.03, q.w) * (1. - water); if (water + damp < .004) discard;
    // Мелкая рябь от сквозняка, ей поле высот не нужно
    vec2 p = vAt.xz, m = vec2(0.); float amp = .007 + .06 * ruffle; m += vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * 21. - time * 3.4 + 2. * noise(p * 2.3)); m += vec2(-.5, .86) * cos(dot(p, vec2(-.5, .86)) * 29. - time * 4.3 + 3. * noise(p * 1.7 + 4.)); m += vec2(.97, -.24) * cos(dot(p, vec2(.97, -.24)) * 43. + time * 5.9) * .7;
    vec4 E = texture2D(field, vUv + vec2(e.x, 0.)), O = texture2D(field, vUv - vec2(e.x, 0.)), N = texture2D(field, vUv + vec2(0., e.y)), Z = texture2D(field, vUv - vec2(0., e.y)); float edge = smoothstep(.0, .05, deep) * (1. - smoothstep(.05, .21, deep)); vec2 bank = vec2(E.w - O.w, N.w - Z.w); bank /= max(length(bank), .001);
    vec2 slope = q.yz / (1. + 1.7 * length(q.yz)) + m * amp * (.4 + .6 * noise(p * 1.3 - wind * time * .35)); slope *= 1. - .85 * smoothstep(9., 24., distance(cameraPosition, vAt)); slope += bank * edge * .55 * lite; // край воды круглый и ловит свет сам
    vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), v = normalize(cameraPosition - vAt); float c = max(dot(n, v), 0.), F = mix(.11 + .89 * pow(1. - c, 2.3), .04 + .96 * pow(1. - c, 3.3), lite);
    vec3 r = reflect(-v, n); r.y = max(r.y, .035); vec3 sky = skyAt(normalize(r)); vec4 s = mirrorM * vec4(vAt.x + r.x * 2.4, ${WET.level} + r.y * 2.4, vAt.z + r.z * 2.4, 1.), glass = vec4(0.); if (on > .5 && s.w > .01) { vec2 at = s.xy / s.w; vec2 fade = smoothstep(vec2(0.), vec2(.012), at) * smoothstep(vec2(0.), vec2(.012), 1. - at); vec2 rim = .75 / (mirrorK * ${SIDE}.); glass = texture2D(mirror, clamp(at, rim, 1. - rim) * mirrorK) * fade.x * fade.y; }
    // Солнце собирается гребнями в светлую сетку на дне
    float net = clamp(-(E.x + O.x + N.x + Z.x - 4. * q.x) * 45., 0., .8) + clamp(.012 * (abs(m.x) + abs(m.y)), 0., .02), shine = max(dot(r, sun), 0.), foam = smoothstep(.5, 1.25, length(q.yz)), body = clamp(deep, 0., 1.), T = mix(mix(.78, .40, body), mix(.80, .60, body), lite);
    vec3 air = svetAir(vAt, vec3(0., 1., 0.)), own = (1. - F) * ((1. - T) * vec3(.075, .125, .135) * air + net * vec3(.17, .20, .19) * T * (1. + 1.6 * lite)) + pow(shine, 60.) * .22 * vec3(1., .86, .66) + edge * (1. - lite) * sky * .9 + lite * smoothstep(.985, .997, shine) * vec3(1.2, 1.05, .85);
    vec4 wet = vec4(glow(own) + (1. - F) * (1. - T) * lite * vec3(.24, .13, .05) + F * (screen(sky, vAt) * (1. - glass.a) + glass.rgb), 1. - (1. - F) * T); wet = mix(wet, vec4(screen(air * vec3(.95, 1., 1.02), vAt), 1.), foam * mix(.45, .6, lite)); gl_FragColor = wet * water + vec4(0., 0., 0., mix(.27, .20, lite) * damp + edge * .10);
  }`,
};
function pond(scene, P) {
  const { nx, nz, h, depth, cell, wet } = P, n = nx * nz, data = new Uint16Array(n * 4), field = new T.DataTexture(data, nx, nz, T.RGBAFormat, T.HalfFloatType); field.magFilter = field.minFilter = T.LinearFilter; for (let i = 0; i < n; i++) data[i * 4 + 3] = half(max(-.4, depth[i]));
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), wetAt = (a, b, c, d) => { for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (depth[j * nx + i] > -.31) return true; return false; }, ix = [1, 2, 4].map(s => Dal.grid(Dal.every(nx - 1, s), Dal.every(nz - 1, s), (i, j) => j * nx + i, true, [], wetAt)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pos.set([P.x0 + i * cell, WET.level, P.z0 + j * cell], k * 3); uv.set([(i + .5) / nx, (j + .5) / nz], k * 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); const parts = Dal.thin(g, [[ix[0], 0], [ix[1], .008], [ix[2], .025]]); g.computeBoundingSphere();
  // За берег волну продолжаем от ближайшей мокрой клетки, иначе край идёт ступеньками
  const over = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; if (depth[c] > .02) continue; let best = 26, near = -1; for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const d = a * a + b * b, u = i + a, v = j + b; if (d < best && u >= 0 && v >= 0 && u < nx && v < nz && depth[v * nx + u] > .02) { best = d; near = v * nx + u; } } if (near >= 0) over.push(c * 4, near * 4); }
  const nil = new T.DataTexture(new Uint8Array(4), 1, 1); nil.needsUpdate = true; const u = { field: { value: field }, mirror: { value: nil }, mirrorM: { value: new T.Matrix4() }, mirrorK: { value: new T.Vector2(1, 1) }, on: { value: 0 }, time: { value: 0 }, ruffle: { value: 0 }, cells: { value: new T.Vector2(nx, nz) }, wind: { value: new T.Vector2() } }, mesh = new T.Mesh(g, shader(u, POOL.vertex, POOL.fragment, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), mirror = makeMirror(scene, P);
  mesh.renderOrder = -1; scene.add(mesh); mesh.onBeforeRender = (renderer, _, camera) => { const e = mirror.look(renderer, camera); u.on.value = e.ok ? 1 : 0; u.mirror.value = e.ok ? e.rt.texture : nil; u.mirrorM.value.copy(e.M); u.mirrorK.value.copy(e.k); mesh.material.uniformsNeedUpdate = true; }; Dal.levels(mesh, parts); let still = false;
  return { P, mesh, draw(time, first) {
    u.time.value = time; u.ruffle.value = P.ruffle; u.wind.value.set(P.wind[0], P.wind[1]); if (P.live && (P.high > 2e-4 || !still) || first) { still = P.high <= 2e-4; const k = .5 / cell; for (let q = 0; q < wet.length; q++) { const i = wet[q], e = h[i], l = depth[i - 1] > .02 ? h[i - 1] : e, r = depth[i + 1] > .02 ? h[i + 1] : e, a = depth[i - nx] > .02 ? h[i - nx] : e, b = depth[i + nx] > .02 ? h[i + nx] : e, o = i * 4; data[o] = half(e); data[o + 1] = half((r - l) * k); data[o + 2] = half((b - a) * k); } for (let q = 0; q < over.length; q += 2) { const o = over[q], f = over[q + 1]; data[o] = data[f]; data[o + 1] = data[f + 1]; data[o + 2] = data[f + 2]; } field.needsUpdate = true; }
    mirror.shoot();
  } };
}

/* ---------- капли ---------- */
const DROP = {
  vertex: 'attribute vec4 spot; attribute vec3 way; attribute vec4 tint; varying vec2 vUv; varying vec4 vTint; varying vec3 vAt; void main() { vUv = position.xy; vTint = tint; vAt = spot.xyz; vec4 p = viewMatrix * vec4(spot.xyz, 1.); vec2 w = (viewMatrix * vec4(way, 0.)).xy; float s = length(w); vec2 d = s > .05 ? w / s : vec2(0., 1.); p.xy += (d * position.y * (1. + min(s * .13, 2.4)) + vec2(d.y, -d.x) * position.x) * spot.w; gl_Position = projectionMatrix * p; }',
  fragment: `varying vec2 vUv; varying vec4 vTint; varying vec3 vAt; void main() { vec2 p = vUv; p.x /= mix(1., .55, smoothstep(.2, -1., p.y)); float r = dot(p, p); if (r > 1.) discard; float z = sqrt(1. - r); vec3 up = normalize((vec4(p, z, 0.) * viewMatrix).xyz), v = normalize(cameraPosition - vAt), air = svetAir(vAt, up); float F = pow(1. - z, 2.), glint = pow(max(dot(up, normalize(vec3(-.3, 1., .4))), 0.), 9.) * .34;
    float low = smoothstep(.35, -.65, up.y) * lite, a = mix(mix(.50 + .3 * F, .16 + .42 * F + .5 * low, lite), .93, vTint.a) * smoothstep(1., .82, r); vec3 world = mix(air * mix(.42, .34, lite), skyAt(normalize(vec3(-v.x, .4, -v.z))) * 1.15, low); // капля переворачивает мир: небо в ней внизу, пол вверху
    gl_FragColor = vec4(mix(screen(world, vAt), screen(vTint.rgb * air * (.55 + .5 * z) * (1. + 1.1 * lite), vAt), vTint.a) * a + glow(glint * mix(1., 4., lite) * vec3(1., .95, .88)) * smoothstep(1., .82, r), a); }`,
};
export function rain(scene, W) {
  const { g, list: [spot, way, tint] } = quad(WET.drops, ['spot', 4], ['way', 3], ['tint', 4]), mesh = new T.Mesh(g, shader({}, DROP.vertex, DROP.fragment)); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  return { mesh, draw() { let n = 0; if (W.flying) for (const d of W.drops) if (d.on) { spot.setXYZW(n, d.x, d.y, d.z, d.r); way.setXYZ(n, d.vx, d.vy, d.vz); if (d.tint) { const c = ink(d.tint); tint.setXYZW(n, c.r, c.g, c.b, 1); } else tint.setXYZW(n, 0, 0, 0, 0); n++; } g.instanceCount = n; if (n) for (const a of [spot, way, tint]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, n * a.itemSize); a.needsUpdate = true; } } };
}

/* ---------- корона ---------- */
// Стенка воды вокруг ноги или удара: растёт, рвётся на пальцы и опадает
const CROWN = {
  vertex: `attribute vec4 spot; attribute vec4 life; varying vec2 vUv; varying vec3 vAt, vUp; varying vec4 vLife; varying float vTip;
    void main() { vUv = uv; vLife = life; float a = uv.x * 6.28318, v = uv.y, t = life.x, p = spot.w, n = floor(7. + 9. * p), w = a + .22 * sin(a * 3. + life.y * 30.) + life.y * 9., tip = pow(.5 + .5 * cos(w * n), 2.4) * (.55 + .45 * sin(w * 2. + life.y * 60.)); vTip = tip;
      float high = (.16 + 1.15 * p) * sin(3.14159 * pow(t, .58)) * (.62 + .50 * tip), R = (.13 + .30 * p) + (.16 + .85 * p) * pow(t, .8) + v * v * (.05 + .50 * p) * (.3 + t); vec3 d = vec3(cos(a), 0., sin(a)); vec4 q = vec4(spot.x + d.x * R, spot.y + v * high, spot.z + d.z * R, 1.); vUp = normalize(vec3(d.x, .55, d.z)); vAt = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
  fragment: `varying vec2 vUv; varying vec3 vAt, vUp; varying vec4 vLife; varying float vTip; void main() { float t = vLife.x, v = vUv.y, a = vUv.x * 6.28318; vec2 way = vec2(cos(a), sin(a)); float f = noise(way * 9. + vec2(v * 2.2 - t * 3., vLife.y * 50.)), hole = noise(way * 15. + vec2(vLife.y * 31., v * 3.4 - t * 5.));
      float tear = smoothstep(.0, .35, hole + .95 - t * 1.35 - v * .25), edge = smoothstep(1., .90 - .12 * t, v), k = tear * edge; if (k < .02) discard; vec3 to = normalize(cameraPosition - vAt), n = normalize(vUp + vec3(f - .5, .3 * (hole - .5), hole - .5) * .4); if (dot(n, to) < 0.) n = -n; float F = pow(1. - max(dot(n, to), 0.), 2.2), lip = smoothstep(.55, .93, v), base = smoothstep(.30, 0., v);
      float t1 = k * smoothstep(1., .72, t), o = t1 * (.10 + .20 * F + (.46 + .22 * lite) * lip + .16 * base), w = t1 * (.05 + .16 * F + .52 * lip * (.45 + .55 * vTip) + .10 * f * v), white = t1 * (.05 + .18 * F + (.34 + .34 * vTip) * lip + .30 * smoothstep(.45, .8, f) * v); vec3 air = svetAir(vAt, n) * vec3(.92, 1., 1.); gl_FragColor = vec4(mix(screen(air * w, vAt) * step(.001, w), screen(air * 1.5 + .25, vAt) * white, lite), max(o, white * lite)); }`,
};
export function crowns(scene, W) {
  const seg = 72, rows = 7, g = new T.InstancedBufferGeometry(), P = [], U = [], I = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { P.push(0, 0, 0); U.push(i / seg, j / rows); if (i < seg && j < rows) { const k = j * (seg + 1) + i; I.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const spot = new T.InstancedBufferAttribute(new Float32Array(WET.crowns * 4), 4), life = new T.InstancedBufferAttribute(new Float32Array(WET.crowns * 4), 4); for (const a of [spot, life]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('spot', spot); g.setAttribute('life', life); const mesh = new T.Mesh(g, shader({}, CROWN.vertex, CROWN.fragment, { side: T.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  return { mesh, draw() { let n = 0; for (const c of W.crowns) { spot.setXYZW(n, c.x, WET.level, c.z, c.p); life.setXYZW(n, c.age / c.life, c.seed, 0, 0); n++; } g.instanceCount = n; if (n) spot.needsUpdate = life.needsUpdate = true; } };
}

/* ---------- мокрое на полу ---------- */
// Пятно темнит то, на чём лежит, и чуть блестит. Сохнет от краёв
const SPOT = {
  vertex: 'attribute vec4 spot; attribute vec4 form; attribute vec4 tint; varying vec2 vUv; varying vec4 vForm, vTint; varying vec3 vAt; void main() { vUv = position.xy; vForm = form; vTint = tint; float s = sin(spot.w), c = cos(spot.w); vec2 p = position.xy * form.xy * 1.15; vec4 q = vec4(spot.x + p.x * c + p.y * s, spot.y, spot.z - p.x * s + p.y * c, 1.); vAt = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
  fragment: `varying vec2 vUv; varying vec4 vForm, vTint; varying vec3 vAt; void main() { vec2 p = vUv * 1.15; float wet = vForm.w, d, seed = vTint.w * 40.;
    if (vForm.z < .5) { float a = atan(p.y, p.x); d = 1. - length(p) * (1. + .11 * sin(a * 3. + seed) + .07 * sin(a * 7. - seed * 2.) + .04 * sin(a * 13. + seed)); }
    else { p.x *= vForm.z > 1.5 ? 1. : -1.; vec2 toe = (p - vec2(.06, .38)) / vec2(.86, .60), heel = (p - vec2(-.05, -.66)) / vec2(.66, .32); float waist = 1. - length((p - vec2(.02, -.2)) / vec2(.5, .55)); d = max(max(1. - length(toe), 1. - length(heel)), waist * .7); d -= .16 * smoothstep(.25, .75, abs(fract(p.y * 5.5) - .5) * 2.) * step(.05, d); }
    float dry = (1. - wet) * .55 + .10 * noise(vAt.xz * 26.) * (1.4 - wet), k = smoothstep(dry, dry + .13, d) * min(1., wet * 2.2); if (k < .01) discard; vec3 v = normalize(cameraPosition - vAt), air = svetAir(vAt, vec3(0., 1., 0.)); float F = mix(.05 + .6 * pow(1. - max(v.y, 0.), 3.), .02 + .30 * pow(1. - max(v.y, 0.), 4.), lite) * k * wet, glint = pow(max(dot(reflect(-v, vec3(0., 1., 0.)), sun), 0.), 40.) * .10; float stain = dot(vTint.rgb, vec3(1.)) > .001 ? 1. : 0., o = k * mix(mix(.50, .30, lite), .72, stain) * (vForm.z > .5 ? 1. : .8);
    vec3 c = screen(vTint.rgb * air * mix(.8, 1.3, lite), vAt) * o * stain + screen(svetSky(reflect(-v, vec3(0., 1., 0.)), .3), vAt) * F + glow(vec3(glint)) * k * wet + lite * (1. - stain) * o * vec3(.24, .13, .05); gl_FragColor = vec4(c, 1. - (1. - o) * (1. - F)); }`,
};
function marks(scene, W) {
  const { g, list: [spot, form, tint] } = quad(WET.spots, ['spot', 4], ['form', 4], ['tint', 4]), mesh = new T.Mesh(g, shader({}, SPOT.vertex, SPOT.fragment, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mesh.frustumCulled = false; mesh.renderOrder = -2; scene.add(mesh);
  return { mesh, draw() { const { spots } = W; let i = 0; for (const s of spots) { spot.setXYZW(i, s.x, s.y + .006 + (s.id % 40) * .0002, s.z, s.a); form.setXYZW(i, s.w, s.l, s.kind, s.wet); const c = s.tint ? ink(s.tint) : null; tint.setXYZW(i, c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, s.seed); i++; } g.instanceCount = i; if (i) for (const a of [spot, form, tint]) a.needsUpdate = true; } };
}

/* ---------- в стаканах ---------- */
// Цилиндр по стенкам, верх срезан гладью. Наклон глади считает физика, здесь она только режет
function brew(scene, W) {
  const n = W.cups.length, seg = 28, P = [], N = [], K = [], I = [], ring = (r, y, ny, cap) => { const at = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); P.push(c * r, y, s * r); N.push(ny ? 0 : c, ny, ny ? 0 : s); K.push(cap); } return at; }, band = (a, b) => { for (let i = 0; i < seg; i++) I.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
  band(ring(1, 0, 0, 0), ring(1, 1, 0, 0)); const rim = ring(1, 1, 1, 1), mid = ring(.55, 1, 1, 1), eye = ring(.001, 1, 1, 1); band(rim, mid); band(mid, eye); band(ring(.001, 0, -1, 0), ring(1, 0, -1, 0));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('cap', new T.Float32BufferAttribute(K, 1)); g.setIndex(I); const tilt = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); tilt.setUsage(T.DynamicDrawUsage); g.setAttribute('tilt', tilt);
  const m = new T.MeshPhongMaterial({ color: '#fff', shininess: 90, specular: '#5a5a5a', side: T.DoubleSide, shadowSide: T.FrontSide }), clock = { value: 0 }; m.onBeforeCompile = s => {
    s.uniforms.clock = clock; s.vertexShader = `attribute vec4 tilt; attribute float cap; varying vec4 vCap; varying float vLow;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (cap > .5) objectNormal = vec3(tilt.x, 1., tilt.y);').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lid = tilt.z - tilt.x * position.x - tilt.y * position.z; transformed.y = clamp(min(position.y, lid), 0., 1.); vCap = vec4(position.xz, tilt.w, cap); vLow = transformed.y;');
    s.fragmentShader = `uniform float clock; varying vec4 vCap; varying float vLow;\n${s.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\nfloat r1 = length(vCap.xy); if (vCap.w > .5) diffuseColor.rgb = mix(diffuseColor.rgb * 1.25 + .03, vec3(1.), .16 * smoothstep(.8, 1., r1)); else diffuseColor.rgb *= mix(.55, 1.05, smoothstep(0., .8, vLow));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vCap.w > .5) { float a = vCap.z * .34 * sin(r1 * 24. - clock * 34.) * (1. - r1 * .3); vec2 d = vCap.xy / max(r1, .02); normal = normalize(normal + (viewMatrix * vec4(d.x * a, 0., d.y * a, 0.)).xyz); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .22;'); };
  const mesh = new T.InstancedMesh(g, m, n); mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); W.cups.forEach((c, i) => { mesh.setMatrixAt(i, OFF); mesh.setColorAt(i, C.set(c.color)); }); scene.add(mesh);
  return { mesh, draw(here, time) { clock.value = time; let any = false; W.cups.forEach((c, i) => { const { t } = c, H = c.h - c.base, on = t.p && t.place === here && !c.gone && c.L > .01; if (!on) { mesh.setMatrixAt(i, OFF); return; } any = true; Q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); A.set(0, -c.h / 2 + c.base, 0).applyQuaternion(Q); mesh.setMatrixAt(i, M.compose(B.set(t.p.x + A.x, t.p.y + A.y, -t.p.z + A.z), Q, S3.set(c.r, H, c.r))); tilt.setXYZW(i, c.kx * c.r / H, c.kz * c.r / H, max(.0, (c.L - c.base) / H), c.ring); }); mesh.instanceMatrix.needsUpdate = tilt.needsUpdate = true; return any; } };
}

// Всё вместе. Отдаёт кадр (here, dt, first)
export function makeWetView(scene, level, live) {
  const W = live.wet; if (!W) return () => {}; const ponds = W.puddles.map(P => pond(scene, P)), floors = [marks(scene, W), rain(scene, W), crowns(scene, W)], cups = W.cups.length ? brew(scene, W) : null, places = new Set([...W.puddles.map(p => p.place), ...W.cups.map(c => c.t.place)]); let shown = 0; for (const { mesh } of ponds) mesh.frustumCulled = false;
  return (here, dt, first) => {
    // Первые кадры места рисуем всё, даже чего ещё не случалось: шейдеры брызг и следов соберутся сейчас, а не посреди прыжка
    const on = places.has(here) || W.cups.some(c => c.t.place === here), warm = on && shown < 9; if (warm && ++shown === 9) for (const { mesh } of ponds) mesh.frustumCulled = true;
    for (const e of ponds) { e.mesh.visible = e.P.place === here; if (e.mesh.visible) e.draw(live.time, first || warm); } for (const e of floors) { e.mesh.visible = on; if (!on) continue; e.draw(); if (warm) e.mesh.geometry.instanceCount = max(1, e.mesh.geometry.instanceCount); else e.mesh.visible = e.mesh.geometry.instanceCount > 0; } if (cups) cups.mesh.visible = on && (cups.draw(here, live.time) || warm);
  };
}
