// Свет тестовой площадки: солнце с мягкими тенями, рассеянный свет неба, отсветы от пола, стен, ламп и лавы, тени в углах, небо и дымка.
// Всё, что стоит на месте, посчитано заранее (svet-schet.js, карта в svet-karta.bin), поэтому видеокарте это две картинки на точку. В зале всё выключено (svetOn = 0) и рисуется по-старому.
// Материалы подхватываем сами: любой Lambert, Phong, Standard и Physical на сцене получает lit() до первого показа. Свои шейдеры берут svetGLSL и svetUniforms.
import * as T from './lib/three.js';
import { FINE, LOW, QUICK, SKY, keyOf, layout, spot, worldOf } from './svet-schet.js';
import { headOf, unpack } from './svet-karta.js';
import { placeOf as place } from './places.js';

const { PI, sin, min, max, exp } = Math, v3 = a => new T.Vector3(...a);
const flat = (n, d3) => { const t = d3 ? new T.Data3DTexture(new Uint16Array(n.map(T.DataUtils.toHalfFloat)), 1, 1, 1) : new T.DataTexture(new Uint16Array(n.map(T.DataUtils.toHalfFloat)), 1, 1); t.type = T.HalfFloatType; t.format = T.RGBAFormat; t.needsUpdate = true; return t; };
// Облака одной картинкой: r сами облака, g освещённая солнцем сторона, b крупные мягкие пятна для теней на земле, a мелкие клочья. Края сходятся, повторять можно сколько угодно
function puffs(n = 256) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, layer = k => { const v = Float32Array.from({ length: k * k }, rnd), at = (x, y) => v[(y % k) * k + x % k]; return (x, y) => { x *= k; y *= k; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const L = [4, 8, 16, 32, 64].map(layer), S = [layer(3), layer(7)], D = [layer(24), layer(56)], big = new Float32Array(n * n), data = new Uint8Array(n * n * 4), to = [SKY.way[0], SKY.way[2]].map(v => v / Math.hypot(SKY.way[0], SKY.way[2])), at = (x, y) => big[(y + n * 4) % n * n + (x + n * 4) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, w = .5 / n * 9 * (S[1](u, v) - .5); big[y * n + x] = L.reduce((s, f, i) => s + (i > 1 ? 1 - Math.abs(f(u + w + 1, v + 1) * 2 - 1) : f(u + 1, v + 1)) * [.42, .26, .17, .10, .05][i], 0); }
  const sorted = Float32Array.from(big).sort(), lo = sorted[n * n * .02 | 0], hi = sorted[n * n * .98 | 0], q = v => max(0, min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, u = x / n, v = y / n, c = big[y * n + x], s = [2, 5, 9].reduce((s, d) => s + c - at(Math.round(x + to[0] * d), Math.round(y + to[1] * d)), 0) / 3; data[o] = q((c - lo) / (hi - lo)); data[o + 1] = q(.5 + s / (hi - lo) * 1.6); data[o + 2] = q(S[0](u, v) * .7 + S[1](u, v) * .3); data[o + 3] = q(D[0](u, v) * .6 + D[1](u, v) * .4); }
  const t = new T.DataTexture(data, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Пока карта не пришла: ровный свет без теней в углах
export const svetUniforms = {
  svetOn: { value: 0 }, svetTime: { value: 0 }, svetEye: { value: 0 }, svetHeat: { value: 1 }, svetWay: { value: v3(SKY.way) }, svetSunC: { value: v3(SKY.sun) }, svetTop: { value: v3(SKY.top) }, svetRim: { value: v3(SKY.rim) }, svetGold: { value: v3(SKY.gold) }, svetUnder: { value: v3(SKY.under) }, svetLava: { value: v3(SKY.lava) },
  svetMap: { value: flat([.42, .42, .55, 0]) }, svetSun: { value: flat([1, 1, 1, 1]) }, svetUp: { value: flat([.42, .42, .55, 0], true) }, svetDown: { value: flat([.2, .2, .22, 0], true) }, svetHot: { value: flat([0, 0, 0, 0], true) }, svetAt: { value: new T.Vector3() }, svetPer: { value: new T.Vector3(1, 1, 1) }, svetShade: { value: null }, svetGrid: { value: 2048 }, svetPuffs: { value: puffs() },
};

// Общие функции. Точки и направления в осях экрана (z с обратным знаком), цвета до перевода в sRGB.
//   svetSky(dir, rough)   небо по направлению; rough от 0 до 1 размывает его для отражений
//   svetAir(at, n)        рассеянный свет в точке воздуха для поверхности с нормалью n: цвет поверхности умножить на него
//   svetHaze(color, at)   дымка по расстоянию от камеры
//   svetGrade(color)      цветокоррекция, последней перед переводом в sRGB
//   svetMirror(dir, rough, low, open)  что отражается: сверху небо с облаками (open: сколько неба тут видно, 0…1), снизу low, цвет пола рядом
export const svetGLSL = `
uniform float svetOn, svetTime, svetEye, svetHeat; uniform vec3 svetWay, svetSunC, svetTop, svetRim, svetGold, svetUnder, svetLava, svetAt, svetPer; uniform highp sampler3D svetUp, svetDown, svetHot; uniform sampler2D svetPuffs;
vec3 svetEdge(vec3 d) { float k = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(svetWay.xz)); return mix(svetRim, svetGold, k * k); }
vec3 svetSky(vec3 d, float rough) {
  float h = d.y, s = max(0., dot(d, svetWay)), low = 1. - smoothstep(-.3 - rough * .5, rough * .5, h), up = sqrt(max(0., h) * (1. - rough) + rough * (.5 + .5 * h) * .6), near = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(svetWay.xz)); near *= near;
  float k = 1. / (1. + 60. * rough * rough), halo = (.22 * pow(s, 6.) + .35 * pow(s, 1. + 39. * k)) * (.35 + .65 * k); return mix(mix(mix(svetRim, svetGold, near), svetTop, up), svetUnder * (.75 + .5 * near), low) + svetGold * halo * (1. - low); }
vec3 svetMirror(vec3 d, float rough, vec3 low, float open) { float w = .03 + rough * .75, k = smoothstep(-w, w, d.y); if (k <= 0.) return low; vec3 c = svetSky(normalize(vec3(d.x, max(d.y, .001), d.z)), rough);
  if (rough < .6 && d.y > .02) c = mix(c, svetGold * .92 + .24, smoothstep(.54 - rough * .3, .86, textureLod(svetPuffs, d.xz / (d.y + .24) * .115 + svetTime * vec2(.0009, .0004), rough * 7.).r) * smoothstep(.02, .34, d.y) * .85 * (1. - rough));
  return mix(low, c * open, k); }
vec3 svetTex(vec3 p) { float y = p.y < ${(LOW * .5).toFixed(1)} ? p.y * 2. : p.y + ${(LOW * .5).toFixed(1)}; return vec3(p.x - svetAt.x, p.z - svetAt.z, y) * svetPer; }
void svetAirAt(vec3 at, out vec4 u, out vec4 d, out vec4 l) { vec3 q = svetTex(at); u = textureLod(svetUp, q, 0.); d = textureLod(svetDown, q, 0.); l = textureLod(svetHot, q, 0.); }
vec3 svetAirBy(vec4 u, vec4 d, vec4 l, vec3 n) { vec3 e = mix(d.rgb, u.rgb, .5 + .5 * n.y) * max(.3, 1. + u.w * n.x + d.w * n.z); return e + svetLava * (svetHeat * max(0., l.w + dot(l.xyz, n))); }
vec3 svetAir(vec3 at, vec3 n) { vec4 u, d, l; svetAirAt(at + n * .25, u, d, l); return svetAirBy(u, d, l, n); }
float svetFar(vec3 at) { float d = max(0., distance(at, cameraPosition) - 18.) * .0056; return 1. - exp(-d * sqrt(d + .02)); }
vec3 svetHaze(vec3 c, vec3 at) { float k = svetFar(at); if (k < .002) return c; vec3 d = normalize(at - cameraPosition); return mix(c, (svetEdge(d) * .78 + svetGold * .25 * pow(max(0., dot(d, svetWay)), 8.)) * 1.38, k * .8); }
vec3 svetGrade(vec3 c) { c *= .80 * (1. + svetEye * 1.1); float l = dot(c, vec3(.3, .55, .15)), hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), rich = (hi - lo) / max(hi, 1e-4); c = max(vec3(0.), mix(vec3(l), c, 1.25 - .34 * rich * rich)); return c * (1. + c * .10) / (1. + c * .36); }
`;

/* сборка материалов */
const SHADE = `
uniform highp sampler2DShadow svetShade; uniform float svetGrid;
float svetCloud(vec3 p) { return 1. - .46 * smoothstep(.50, .80, texture2D(svetPuffs, p.xz * .0062 + svetTime * vec2(.0011, .0007)).b); }
// Край тени: 25 точек карты за девять обращений, видеокарта сама сглаживает по четыре
float svetSoft(vec3 c) {
  vec2 uv = c.xy * svetGrid, b = floor(uv + .5), f = uv + .5 - b, one = vec2(1. / svetGrid); b = (b - .5) * one; vec2 w0 = 4. - 3. * f, w2 = 1. + 3. * f, o0 = ((3. - 2. * f) / w0 - 2.) * one, o1 = (3. + f) / 7. * one, o2 = (f / w2 + 2.) * one;
  float s = w0.x * w0.y * texture(svetShade, vec3(b + o0, c.z)) + 7. * w0.y * texture(svetShade, vec3(b + vec2(o1.x, o0.y), c.z)) + w2.x * w0.y * texture(svetShade, vec3(b + vec2(o2.x, o0.y), c.z));
  s += w0.x * 7. * texture(svetShade, vec3(b + vec2(o0.x, o1.y), c.z)) + 49. * texture(svetShade, vec3(b + o1, c.z)) + w2.x * 7. * texture(svetShade, vec3(b + vec2(o2.x, o1.y), c.z));
  s += w0.x * w2.y * texture(svetShade, vec3(b + vec2(o0.x, o2.y), c.z)) + 7. * w2.y * texture(svetShade, vec3(b + vec2(o1.x, o2.y), c.z)) + w2.x * w2.y * texture(svetShade, vec3(b + o2, c.z)); return s / 144.; }
#ifdef USE_SHADOWMAP
float getShadow(sampler2D m, vec2 size, float bias, float radius, vec4 c) {
  if (svetOn < .5) return svetOld(m, size, bias, radius, c);
  vec2 e = abs(c.xy - .5) * 2.; float out1 = smoothstep(.86, .98, max(e.x, e.y)), s = 1.;
  if (out1 > 0. && svetUv.x > 0.) s = textureLod(svetSun, svetUv, 0.).r;
  if (out1 < 1.) s = mix(svetSoft(vec3(c.xy, c.z + bias * .55)), s, out1); if (s > .01) s *= svetCloud(svetW); return s; }
#endif
`;
// Свет ламп на площадке уже лежит в карте. От ламп three там берём только блики на гладком, и только под крышей
const BEGIN = (() => { const t = T.ShaderChunk.lights_fragment_begin, a = t.indexOf('PointLight pointLight;'), b = t.indexOf('#endif\n#if ( NUM_SPOT_LIGHTS'); return a > 0 && b > a ? `${t.slice(0, a)}if (svetOn < .5) {\n${t.slice(a, b)}}\n${t.slice(b)}\n//svet` : `${t}\n//svet`; })();
const known = new WeakSet(), HEAD = `varying vec3 svetW; varying vec2 svetUv; varying vec4 svetVU, svetVD, svetVL, svetR;
`, put = (text, line, more, before = false) => { const tag = `#include <${line}>`; return text.replace(tag, before ? `${more}\n${tag}` : `${tag}\n${more}`); };

// Свет площадки поверх любого обычного материала three. Чужой onBeforeCompile зовём первым. Есть у вершин lm (место на подробной карте света): берём её, нет: объёмную карту по точке мира
export function lit(material) {
  if (known.has(material)) return material; known.add(material); const first = material.onBeforeCompile, own = material.customProgramCacheKey, had = own !== T.Material.prototype.customProgramCacheKey;
  material.onBeforeCompile = function (s, r) {
    first?.call(this, s, r); Object.assign(s.uniforms, svetUniforms);
    s.vertexShader = put(put(s.vertexShader, 'common', `${HEAD}attribute vec2 lm; attribute vec4 svetRm;${svetGLSL}`), 'fog_vertex', `{ vec4 q = vec4(transformed, 1.);
#ifdef USE_BATCHING
q = batchingMatrix * q;
#endif
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
svetW = (modelMatrix * q).xyz; svetUv = lm; svetR = svetRm;
#ifdef USE_INSTANCING
if (svetRm.z < 0.) { vec3 e = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec2 k = svetRm.w > -1.5 ? e.zy : svetRm.w > -2.5 ? e.xz : e.xy; svetR = vec4(svetRm.xy * k, k); }
#endif
if (svetOn > .5 && lm.x <= 0.) svetAirAt(svetW + inverseTransformDirection(transformedNormal, viewMatrix) * .22, svetVU, svetVD, svetVL); else { svetVU = svetVD = svetVL = vec4(0.); }
}`);
    let f = put(s.fragmentShader, 'common', `${HEAD}uniform sampler2D svetMap, svetSun; float svetTilt = 0.;${svetGLSL}`).replace('#include <lights_fragment_begin>', BEGIN); f = f.replace('#include <shadowmap_pars_fragment>', `${T.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', 'float svetOld(')}\n${SHADE}`);
    f = f.replace('//svet', `if (svetOn > .5) { vec3 e, low; if (svetUv.x > 0.) { vec4 m = textureLod(svetMap, svetUv, 0.); e = m.rgb * (1. + .45 * svetTilt) + svetLava * (svetHeat * m.a); low = e * vec3(.34, .42, .48); } else { vec3 n = inverseTransformDirection(geometryNormal, viewMatrix); e = svetAirBy(svetVU, svetVD, svetVL, n) * mix(1., .52 + .48 * smoothstep(-.05, .95, svetW.y), step(-.2, svetW.y) * (1. - .8 * max(0., n.y))); low = svetVD.rgb + svetLava * (svetHeat * .5 * max(0., svetVL.w - svetVL.y)); }
irradiance = e * PI;
}`);
    // Зайчик солнца на мокром кафеле яркий, но не выжигает полэкрана
    f = put(f, 'lights_fragment_end', `#if defined(STANDARD) || defined(PHONG)
if (svetOn > .5) { vec3 q = reflectedLight.directSpecular; reflectedLight.directSpecular = q / (1. + .45 * max(q.r, max(q.g, q.b))); }
#endif`);
    f = put(f, 'normal_fragment_maps', `vec3 svetX = dFdx(svetW), svetY = dFdy(svetW); vec4 svetGx = dFdx(svetR), svetGy = dFdy(svetR); // куда по грани растут её края: вещь может лежать как угодно
if (svetOn > .5 && svetR.z > 0.) { vec3 n = inverseTransformDirection(normal, viewMatrix), A = cross(svetY, n), B = cross(n, svetX); float D = dot(svetX, A); D = abs(D) < 1e-9 ? 1e-9 : D; vec3 U = (A * svetGx.x + B * svetGy.x) / D, V = (A * svetGx.y + B * svetGy.y) / D; vec3 w = abs(svetX) + abs(svetY); float wide = min(.075, .2 * min(svetR.z, svetR.w)), px = max(w.x, max(w.y, w.z)), r = max(wide, px * 1.2), k = min(1., wide / max(px * .9, 1e-4)); vec2 t = clamp(1. - svetR.xy / r, 0., 1.), q = clamp(1. - (svetR.zw - svetR.xy) / r, 0., 1.), b = (q * q - t * t) * k; vec3 g = U * b.x + V * b.y; svetTilt = g.y; normal = normalize((viewMatrix * vec4(normalize(n + g * .85), 0.)).xyz); }`);
    f = put(f, 'tonemapping_fragment', 'if (svetOn > .5) gl_FragColor.rgb = svetGrade(svetHaze(gl_FragColor.rgb, svetW));', true);
    s.fragmentShader = put(f, 'dithering_fragment', 'if (svetOn > .5) gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;');
  };
  material.customProgramCacheKey = function () { return `${had ? own.call(this) : first?.toString() ?? ''}|svet`; }; material.needsUpdate = true; return material;
}
const wants = m => m && (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial) && !known.has(m) && m.userData.svet !== false;

/* карта */
export const SUN = v3(SKY.way); // откуда светит солнце площадки, в осях экрана
export const svetState = { note: 'карта ещё считается' }; // откуда взялась карта: для проверок
let charts = null; // раскладка подробной карты площадки
// Место вершины на подробной карте. s: ящик из solids, n: сторона [±1,0,0] и так далее, p: точка. Всё в осях экрана. Ящик не с площадки: [0, 0]
export const lm = (s, n, p) => { const i = charts?.at.get(s.of ?? s); // of: ящик рисуем не того размера, что стоит на площадке (забор), а свет у него от настоящего
  if (i === undefined) return [0, 0]; const a = n.findIndex(Boolean); return spot(charts.map, charts.world.boxes[i], i, a * 2 + (n[a] < 0 ? 1 : 0), p) ?? [0, 0]; };
export function plan(level, colors) { const yard = level.places?.find(p => p.name === 'yard'); if (!yard) return null; const world = worldOf(yard, colors); return charts = { place: yard, world, at: new Map(yard.solids.map((s, i) => [s, i])), map: layout(world.boxes, FINE.res) }; }

async function load() {
  const { world } = charts, U = svetUniforms, key = keyOf(world, FINE), tex2 = (data, w, h, type, format) => { const t = new T.DataTexture(data, w, h, format, type); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const lay = (k, how) => { const a = k.air, tex3 = data => { const t = new T.Data3DTexture(data, a.nx, a.nz, a.ny); t.type = T.HalfFloatType; t.format = T.RGBAFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    U.svetMap.value = tex2(k.light, k.w, k.h, T.HalfFloatType, T.RGBAFormat); U.svetSun.value = tex2(k.sun, k.w, k.h, T.UnsignedByteType, T.RedFormat); U.svetUp.value = tex3(k.up); U.svetDown.value = tex3(k.down); U.svetHot.value = tex3(k.hot); U.svetAt.value.set(a.x0, 0, a.z0); U.svetPer.value.set(1 / a.step / a.nx, 1 / a.step / a.nz, 1 / a.ny); };
  try { const r = await fetch(new URL('./svet-karta.bin', import.meta.url)); if (r.ok) { const data = new Uint8Array(await r.arrayBuffer()); if (headOf(data).key === key) { lay(await unpack(data, async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()))); return 'карта из файла'; } } } catch (e) { console.warn('svet: карта не прочиталась', e); }
  // Уровень поменялся, а карту не пересчитали: считаем сами, грубее, в отдельном потоке
  return new Promise(done => { const w = new Worker(new URL('./svet-rabota.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { lay(data); w.terminate(); done('карта посчитана на месте'); }; w.onerror = e => { console.warn('svet: карту посчитать не вышло', e.message); done('без карты'); }; w.postMessage({ world, how: { ...QUICK, res: FINE.res } }); });
}

/* небо */
function makeSky() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new T.ShaderMaterial({ uniforms: svetUniforms, depthWrite: false, vertexShader: `varying vec3 way; void main() { gl_Position = vec4(position.xy, 1., 1.); way = mat3(inverse(viewMatrix)) * (inverse(projectionMatrix) * vec4(position.xy, 1., 1.)).xyz; }`, fragmentShader: `varying vec3 way; ${svetGLSL}
void main() { vec3 d = normalize(way), c = svetSky(d, 0.); float s = max(0., dot(d, svetWay)); c += svetGold * 5. * smoothstep(.9988, .9994, s);
  if (d.y > .015) { vec4 k = texture2D(svetPuffs, d.xz / (d.y + .24) * .115 + svetTime * vec2(.0009, .0004)); float n = k.r + (texture2D(svetPuffs, d.xz / (d.y + .24) * .47).a - .5) * .22, a = smoothstep(.54, .86, n) * smoothstep(.02, .34, d.y); c = mix(c, mix(svetRim * vec3(.84, .80, .95), svetGold * .92 + .24, smoothstep(.30, .72, k.g + (n - .6) * .5)), a * .88); }
  else if (d.y < -.012) { float t = (cameraPosition.y + 22.) / -d.y; vec2 p = (cameraPosition.xz + d.xz * t) * .0024 + svetTime * .0005; vec4 k = texture2D(svetPuffs, p); float n = k.r * .55 + k.g * .45 + (texture2D(svetPuffs, p * 3.3).a - .5) * .10; c = mix(c, mix(svetUnder * vec3(.84, .78, .98), mix(svetUnder, svetGold, .5) * vec3(1.02, 1.04, 1.12), smoothstep(.22, .86, n)), smoothstep(.02, .30, -d.y) * .85); }
  c = svetGrade(c * 1.45); gl_FragColor = linearToOutputTexel(vec4(c, 1.)); gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 900; mesh.visible = false; return mesh; // после всего непрозрачного: считаем только там, где небо и видно
}

// Светятся сами лампы: круглый ореол, повёрнут к камере. К потолку, в 9 см над лампой, гаснет (q.z): иначе на потолке видна ровная черта, а сверху ореол вылезает над крышей туннеля
function makeHalos(lamps) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap(l => [l.x, l.y - .06, -l.z, l.size[0] > 1 ? 1.5 : .5])), 4)); g.instanceCount = lamps.length;
  const m = new T.ShaderMaterial({ uniforms: svetUniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 at; varying vec3 q; void main() { vec4 c = viewMatrix * vec4(at.xyz, 1.); c.xyz += normalize(-c.xyz) * at.w * .3; c.xy += position.xy * at.w; q = vec3(position.xy, (at.y + .09 - dot(viewMatrix[1].xyz, c.xyz - viewMatrix[3].xyz)) / .15); gl_Position = projectionMatrix * c; }`, fragmentShader: `varying vec3 q; ${svetGLSL} void main() { float r = max(0., 1. - length(q.xy)); gl_FragColor = vec4(vec3(1., .74, .42) * r * r * r * .62 * smoothstep(0., 1., q.z), 1.); }` }), mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}

// Светлая кромка на углах ящиков: только там, где угол и правда виден. На стыке двух плит и у пола её нет, вдали она гаснет
export function rims(solids) {
  const box = solids.map(s => [s.x0, s.y0, -s.z1, s.x1, s.y1, -s.z0]), L = [], e = .03;
  solids.forEach((s, i) => { if (s.hidden || s.look === 'floor' || s.y1 <= 0) return; const b = box[i], near = box.filter((q, j) => j !== i && q[0] < b[3] + .1 && q[3] > b[0] - .1 && q[1] < b[4] + .1 && q[4] > b[1] - .1 && q[2] < b[5] + .1 && q[5] > b[2] - .1), busy = p => near.some(q => p[0] > q[0] && p[0] < q[3] && p[1] > q[1] && p[1] < q[4] && p[2] > q[2] && p[2] < q[5]);
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, n = max(1, Math.round((b[a + 3] - b[a]) / .5)), step = (b[a + 3] - b[a]) / n; for (const su of [-1, 1]) for (const sv of [-1, 1]) { let from = null; const at = t => { const p = [0, 0, 0]; p[a] = b[a] + step * t; p[u] = b[su > 0 ? u + 3 : u] + su * .004; p[v] = b[sv > 0 ? v + 3 : v] + sv * .004; return p; };
      for (let k = 0; k <= n; k++) { const p = at(k + .5), free = k < n && ![[1, -1], [-1, 1], [1, 1]].some(([x, y]) => { const q = [...p]; q[u] += su * e * x; q[v] += sv * e * y; return busy(q); }); if (free && from === null) from = k; if (!free && from !== null) { L.push(...at(from), ...at(k)); from = null; } } } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L, 3)); return new T.LineSegments(g, new T.ShaderMaterial({ uniforms: svetUniforms, transparent: true, depthWrite: false, vertexShader: 'varying float far; varying vec3 at; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); at = position; far = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: `varying float far; varying vec3 at; ${svetGLSL} void main() { gl_FragColor = linearToOutputTexel(vec4(svetGrade(mix(svetGold, svetTop + .3, .35) * .9), .34 * exp(-max(0., far - 6.) * .055))); }` }));
}
// Мягкая тень там, где вещь стоит на полу: небо под неё не заглядывает. Пятно по следу вещи, гаснет, когда вещь поднялась. На солнце слабее, в тени сильнее
function makeTouch(scene, level) {
  const list = (level.things?.list ?? []).filter(t => !t.fixed && !t.glass && !t.own && !t.kin && charts.place === place(level, t.home ?? t.p)); if (!list.length) return null;
  const g = new T.InstancedBufferGeometry(), n = list.length, at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), form = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), q = new T.Quaternion(), ax = [new T.Vector3(), new T.Vector3(), new T.Vector3()], was = list.map(() => [1e9, 0, 0, 0, 0, 0, 0]); for (const a of [at, form]) a.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', at); g.setAttribute('form', form); g.instanceCount = n; // at: где и как повёрнут след, form: полуразмеры, мягкость, сила
  const under = (x, z, y) => { let best = -99; for (const s of charts.place.solids) if (s.y1 <= y + .12 && s.y1 > best && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) best = s.y1; return best; };
  const put = (t, i) => { const half = t.shape === 'box' ? t.size.map(v => v / 2) : t.shape === 'ball' ? [t.r, t.r, t.r] : [t.r ?? .22, (t.h ?? 1.4) / 2, t.r ?? .22]; q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); ax[0].set(1, 0, 0).applyQuaternion(q); ax[1].set(0, 1, 0).applyQuaternion(q); ax[2].set(0, 0, 1).applyQuaternion(q); const high = t.shape === 'ball' ? t.r : ax.reduce((s, a, k) => s + Math.abs(a.y) * half[k], 0), low = t.p.y - high, floor = under(t.p.x, t.p.z, low + .1), lie = ax.reduce((b, a, k) => Math.abs(a.y) < Math.abs(ax[b].y) - .01 ? k : b, 0), d = Math.hypot(ax[lie].x, ax[lie].z) || 1, c = ax[lie].x / d, s = ax[lie].z / d;
    const eu = t.shape === 'ball' ? t.r * .45 : ax.reduce((m, a, k) => m + Math.abs(a.x * c + a.z * s) * half[k], 0), ev = t.shape === 'ball' ? t.r * .45 : ax.reduce((m, a, k) => m + Math.abs(-a.x * s + a.z * c) * half[k], 0), soft = min(1.1, .16 + high * .60), power = max(0, 1 - max(0, low - floor) / .9); at.setXYZW(i, t.p.x, floor + .012 + (i % 7) * .0012, -t.p.z, Math.atan2(s, c)); form.setXYZW(i, eu, ev, soft, power * power); };
  const m = new T.ShaderMaterial({ uniforms: { ...svetUniforms, svetSee: { value: new T.Matrix4() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: `attribute vec4 at, form; varying vec2 q; varying vec4 f; varying vec3 sun; uniform mat4 svetSee; void main() { f = form; vec2 e = form.xy + form.z * 1.6; q = position.xz * e; float c = cos(at.w), s = sin(at.w); vec3 p = at.xyz + vec3(q.x * c - q.y * s, 0., q.x * s + q.y * c); vec4 k = svetSee * vec4(p, 1.); sun = k.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (form.w < .01) gl_Position = vec4(0., 0., 2., 1.); }`,
    fragmentShader: `varying vec2 q; varying vec4 f; varying vec3 sun; uniform highp sampler2DShadow svetShade; void main() { vec2 r = abs(q) - f.xy; float d = length(max(r, 0.)) + min(0., max(r.x, r.y)), a = 1. - smoothstep(-.35 * f.z, 1.5 * f.z, d); a *= a; float lit1 = texture(svetShade, vec3(sun.xy, sun.z - .0012)); gl_FragColor = vec4(.01, .02, .05, a * f.w * mix(.72, .44, lit1)); }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -2; scene.add(mesh); return { mesh, step(sun) { m.uniforms.svetSee.value = sun.shadow.matrix; let any = false; list.forEach((t, i) => { const w = was[i], { p, q } = t; if (Math.abs(p.x - w[0]) + Math.abs(p.y - w[1]) + Math.abs(p.z - w[2]) + Math.abs(q.x - w[3]) + Math.abs(q.y - w[4]) + Math.abs(q.z - w[5]) + Math.abs(q.w - w[6]) < 1e-4) return; w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q.x; w[4] = q.y; w[5] = q.z; w[6] = q.w; put(t, i); any = true; }); if (any) at.needsUpdate = form.needsUpdate = true; } };
}

// Весь свет площадки. sun: DirectionalLight сцены. step зовут на каждую половину экрана перед её показом
export function makeLight(scene, level, sun) {
  const U = svetUniforms, sky = makeSky(), halos = charts?.place.lamps?.length ? makeHalos(charts.place.lamps) : null, touch = charts && sun.castShadow ? makeTouch(scene, level) : null, old = { color: sun.color.clone(), power: sun.intensity }, bright = new T.Color(...SKY.sun); scene.add(sky); if (halos) scene.add(halos); let time = 0, depth = null, calls = 0, kids = 0; const done = charts ? load().then(t => { svetState.note = t; }).catch(e => { svetState.note = 'без карты'; console.warn('svet:', e.message); }) : Promise.resolve(); // done ждут перед открытием игры: не вышло с картой, всё равно открываемся
  const adopt = o => { const m = o.material; if (!m) return; if (Array.isArray(m)) { for (const q of m) if (wants(q)) lit(q); } else if (wants(m)) lit(m); };
  if (sun.castShadow) { const n = sun.shadow.mapSize.x; depth = new T.DepthTexture(n, n, T.UnsignedIntType); depth.compareFunction = T.LessEqualCompare; depth.minFilter = depth.magFilter = T.LinearFilter; sun.shadow.map = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: depth }); sun.shadow.map.texture.name = 'sun.shadowMap'; U.svetShade.value = depth; U.svetGrid.value = n; }
  // here: место, где стоят деды. inside: насколько они в туннеле. Отдаёт, куда смотрит солнце, если это площадка. done: карта света на месте
  return { done, way: new T.Vector3(...SKY.way), step(here, dt, inside = 0) {
    const on = !!charts && here === charts.place; time += dt; U.svetOn.value = on ? 1 : 0; U.svetTime.value = time; U.svetEye.value = inside; U.svetHeat.value = .92 + .05 * sin(time * 3.1) + .04 * sin(time * 7.7 + 1) + .03 * sin(time * 13.3); sky.visible = on; if (halos) halos.visible = on; if (touch) { touch.mesh.visible = on; if (on) touch.step(sun); } if (on) { sun.color.copy(bright); sun.intensity = PI; } else { sun.color.copy(old.color); sun.intensity = old.power; } if (calls++ < 40 || calls % 16 === 0 || kids !== scene.children.length) { kids = scene.children.length; scene.traverse(adopt); } return on;
  } };
}
