// Свет стола: тёплая люстра с мягкими тенями, рассеянный свет комнаты, отсветы соседних вещей и лампочки гирлянды. Только стол и то, что на нём; остальной зал рисуется по-старому.
// Берёт тот же код, что площадка (lit из svet.js), но со своими числами: у материалов стола свой набор uniforms, поэтому svetOn = 1 только у них. Карту считает tools/stol-karta.mjs.
import * as T from './lib/three.js';
import { AXES, SIDES, layout, spot } from './svet-schet.js';
import { headOf, unpack } from './svet-karta.js';
import { svetGLSL, svetUniforms } from './svet.js';
import { dress } from './materialy.js';
import { AGE_BODY, AGE_HEAD, AGE_LIGHT } from './stol-starost.js';
import { HOW, ROOM_SKY, flatPart, keyOf, worldOf } from './stol-plan.js';

const v3 = a => new T.Vector3(...a), half = T.DataUtils.toHalfFloat, dot3 = n => { const t = new T.Data3DTexture(new Uint16Array(n.map(half)), 1, 1, 1); t.type = T.HalfFloatType; t.format = T.RGBAFormat; t.needsUpdate = true; return t; }, dot2 = n => { const t = new T.DataTexture(new Uint16Array(n.map(half)), 1, 1); t.type = T.HalfFloatType; t.format = T.RGBAFormat; t.needsUpdate = true; return t; };
const LAMP_SUN = new T.Color('#ffe2b0').multiplyScalar(2.1); // лампа зала в stage.js: по ней считаем, во сколько раз поправить цвет прямого света
const must = (text, from, to) => { if (!text.includes(from)) throw new Error(`стол: в шейдере нет места «${from.slice(0, 40)}»`); return text.replace(from, to); };

/* ---------- цвет в самом конце ---------- */
const GRADE = `
uniform vec3 stolSun; uniform float stolTime;
// Мягкая кривая: светлое не выгорает, тени не проваливаются в черноту
vec3 stolGrade(vec3 c) { c *= 1.06; float l = dot(c, vec3(.3, .55, .15)), hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), rich = (hi - lo) / max(hi, 1e-4); c = max(vec3(0.), mix(vec3(l), c, 1.17 - .22 * rich * rich)); return c * (1. + c * .14) / (1. + c * .46); }
// По гирлянде от начала стола к табуретке бежит мягкая волна: туда и дорога
float stolBulb(float n) { float w = fract(stolTime * .16 - n / 21.); return .72 + .10 * sin(stolTime * 1.7 + n * 2.4) + .75 * smoothstep(.80, .97, w) * smoothstep(1., .97, w); }`;
// Скатерть: льняная, в крупную мягкую клетку (клетка в две единицы, по ней видно, как далеко прыгать), по краю вышитая крестиком лента
const CLOTH = `
if (vKind.y > 89. && vKind.y < 93.) {
  vec2 p = vUvx / 1.7, w = fwidth(p) * .75 + .03; vec2 q = abs(fract(p * .25) - .5) * 4.; vec2 band = smoothstep(1. - w, 1. + w, q); float t = (band.x + band.y) * .5;
  diffuseColor.rgb *= mix(vec3(1.05, 1.03, .99), vec3(.80, .745, .655), t);
  vec2 e = vec2(22., 40.) - abs(p); float d = min(e.x, e.y); if (vKind.y < 91. && d > 1.0 && d < 3.0) { float s = e.x < e.y ? p.y : p.x; vec2 g = vec2(s, d - 2.) / .1666, i = floor(g), f = fract(g) - .5; float m = abs(mod(i.x, 12.) - 5.5), k = abs(i.y + .5), on = step(abs(m + k - 5.5), .6) + step(m + k, 2.1) + step(4.6, k) * step(mod(i.x, 2.), .5); float far = clamp(fwidth(g.x) * 1.4, 0., 1.), x = smoothstep(.30, .16, min(abs(f.x - f.y), abs(f.x + f.y))) * step(max(abs(f.x), abs(f.y)), .47);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .020, .022), min(on, 1.) * mix(x, .80, far) * .96 * (1. - smoothstep(.6, 2.2, fwidth(g.x)) * .4)); } }`;

/* ---------- материалы ---------- */
let S = null; // всё, что знает стол: uniforms, раскладка карты, начало координат
export function setup(place) {
  const { origin, solids, world } = worldOf(place), boxes = world.boxes, map = layout(boxes, HOW.res), at = new Map(solids.flatMap((s, i) => [s].flat().map(q => [q, i]))), U = { ...svetUniforms };
  Object.assign(U, { svetOn: { value: 1 }, svetTime: { value: 0 }, svetEye: { value: 0 }, svetHeat: { value: 1 }, svetWay: { value: v3(ROOM_SKY.way) }, svetSunC: { value: v3(ROOM_SKY.sun) }, svetTop: { value: v3(ROOM_SKY.top) }, svetRim: { value: v3(ROOM_SKY.rim) }, svetGold: { value: v3(ROOM_SKY.gold) }, svetUnder: { value: v3(ROOM_SKY.under) }, svetLava: { value: v3(ROOM_SKY.lamp).multiplyScalar(1 / (ROOM_SKY.lamp[0] * .35 + ROOM_SKY.lamp[1] * .5 + ROOM_SKY.lamp[2] * .15)) },
    svetMap: { value: dot2([.45, .42, .42, 0]) }, svetSun: { value: dot2([1, 1, 1, 1]) }, svetUp: { value: dot3([.45, .42, .42, 0]) }, svetDown: { value: dot3([.2, .17, .15, 0]) }, svetHot: { value: dot3([0, 0, 0, 0]) }, svetAt: { value: new T.Vector3() }, svetPer: { value: new T.Vector3(1, 1, 1) }, stolSun: { value: new T.Vector3(...ROOM_SKY.sun.map((v, i) => v * Math.PI / LAMP_SUN.toArray()[i])) }, stolTime: { value: 0 }, stolSee: { value: new T.Matrix4() } });
  S = { place, origin, solids, world, boxes, map, at, U }; return S;
}
// Место вершины на подробной карте. s: ящик, n: куда смотрит грань, p: точка от середины скатерти
export const lm = (s, n, p) => { const i = S.at.get(s); if (i === undefined || !S.boxes[i].draw) return [0, 0]; const a = n.findIndex(Boolean); return spot(S.map, S.boxes[i], i, a * 2 + (n[a] < 0 ? 1 : 0), p) ?? [0, 0]; };
const shift = () => { const [x, y, z] = S.origin; return `vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`; }, GL = () => must(svetGLSL, 'vec3 svetTex(vec3 p) {', `vec3 svetTex(vec3 p) { p -= ${shift()};`);
export async function load() {
  const r = await fetch(new URL('./stol-karta.bin', import.meta.url)); if (!r.ok) throw new Error('нет карты'); const data = new Uint8Array(await r.arrayBuffer()), key = keyOf(S.world); if (headOf(data).key !== key) throw new Error(`карта старая, пересчитать: node Games/vdvoem/tools/stol-karta.mjs (${headOf(data).key}, нужна ${key})`);
  const k = await unpack(data, async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())), a = k.air, U = S.U, fine = t => { t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const flat = (d, type, format) => fine(new T.DataTexture(d, k.w, k.h, format, type)), deep = d => { const t = new T.Data3DTexture(d, a.nx, a.nz, a.ny); t.type = T.HalfFloatType; t.format = T.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; return fine(t); };
  U.svetMap.value = flat(k.light, T.HalfFloatType, T.RGBAFormat); U.svetSun.value = flat(k.sun, T.UnsignedByteType, T.RedFormat); U.svetUp.value = deep(k.up); U.svetDown.value = deep(k.down); U.svetHot.value = deep(k.hot); U.svetAt.value.set(a.x0, 0, a.z0); U.svetPer.value.set(1 / a.step / a.nx, 1 / a.step / a.nz, 1 / a.ny);
}
// Матовый материал на всё сразу: и неподвижное, и вещи. map: лист наклеек, где пусто, там прозрачно
// film: только краска, остальное прозрачно, ложится поверх готовой вещи
export function matte(map, film = false) {
  const m = dress(new T.MeshLambertMaterial({ vertexColors: true, map, shadowSide: T.FrontSide, ...film && { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } }), { decal: true }), was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    was.call(this, s, r); Object.assign(s.uniforms, S.U); const home = 'vec3 svetTex(vec3 p) {'; s.vertexShader = must(s.vertexShader, home, `${home} p -= ${shift()};`); let f = must(s.fragmentShader, home, `${home} p -= ${shift()};`);
    f = must(f, 'float svetCloud(vec3 p) {', 'float svetCloud(vec3 p) { return 1.;'); f = must(f, 'svetGrade(svetHaze(gl_FragColor.rgb, svetW))', 'stolGrade(gl_FragColor.rgb)'); f = must(f, 'float svetTilt = 0.;', `float svetTilt = 0.;${GRADE}`);
    f = must(f, 'if (mSoft.x + mSoft.y > 0.)', `${CLOTH}\nif (mSoft.x + mSoft.y > 0.)`); f = must(f, 'irradiance = e * PI;', 'irradiance = (e + vec3(.050, .040, .036)) * PI;'); // в самой узкой щели всё же не чернота
    f = must(f, 'float svetTilt = 0.;', `float svetTilt = 0.;${AGE_HEAD}`); f = must(f, 'if (mSoft.x + mSoft.y > 0.)', `${AGE_BODY}\nif (mSoft.x + mSoft.y > 0.)`); // старость вещей: stol-starost.js
    f = must(f, '#include <lights_fragment_end>', `${AGE_LIGHT}\n#include <lights_fragment_end>\nreflectedLight.directDiffuse *= stolSun;`);
    f = must(f, 'ink *= ink *', 'float edge = fwidth(vMapUv.x) * 4096.; if (edge < .7) d.a = clamp((d.a - .5) / max(edge * 1.3, .12) + .5, 0., 1.); ink *= ink *'); // вблизи край буквы остаётся резким
    f = must(f, '#include <tonemapping_fragment>', '#include <tonemapping_fragment>\nif (vKind.y > 99.) { float n = vKind.y - 100., v = abs(dot(normal, normalize(vViewPosition))); gl_FragColor.rgb = mix(vec3(1., .52, .16), vec3(1., .93, .74), v * v) * min(1.2, stolBulb(n) * 1.25); }'); if (film) f = must(f, 'diffuseColor.rgb = mix(diffuseColor.rgb, ink, d.a * (1. - mWear * .5));', 'diffuseColor = vec4(ink * mix(1., clamp(mSkin.z * .5 + .68, .8, 1.1), .8), d.a);');
    f = f.replaceAll('svetW.y', `(svetW.y - ${S.origin[1].toFixed(3)})`); s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () { return `${key.call(this)}|стол${film ? ' плёнка' : ''}`; }; return m;
}

/* ---------- стекло ---------- */
// Стекло и то, что в нём налито: рюмки, банки, бутылки, плёнка. Цвет вершины это цвет стекла, glass.x: густота, glass.y: насколько помято. Отражает придуманную комнату: люстру, окно и гирлянду
export function glass() {
  return new T.ShaderMaterial({ uniforms: S.U, transparent: true, depthWrite: false, side: T.FrontSide, vertexShader: `attribute vec3 color; attribute vec2 glass; varying vec3 vC, vN, vP, vL; varying vec4 vS; varying vec2 vG; uniform mat4 stolSee; ${GL()}
void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; vC = color; vG = glass; vL = .5 * (svetAir(vP, normalize(vN)) + svetAir(vP, vec3(0., 1., 0.))); vS = stolSee * p; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: `varying vec3 vC, vN, vP, vL; varying vec4 vS; varying vec2 vG; uniform highp sampler2DShadow svetShade; ${GL()}${GRADE}
// Налитое пиво: glass.y от -1 это стенка с пузырьками, от -2 (середина) до -3 (край) поверхность с пеной, -4 полоска пены
float pvH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float pvCell(vec2 p) { vec2 i = floor(p); float m = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 o = i + vec2(float(x), float(y)); m = min(m, length(p - o - .2 - .6 * vec2(pvH(o), pvH(o + 7.)))); } return m; }
float pvRise(vec2 p, float big) { float i = floor(p.x); p.y -= stolTime * (.30 + .45 * pvH(vec2(i, 3.))); vec2 c = vec2(i, floor(p.y)); if (pvH(c) < .45) return 0.; float r = big * (.35 + .65 * pvH(c + 5.)), d = length(p - c - .28 - .44 * vec2(pvH(c + 9.), pvH(c + 2.))) / r; return smoothstep(1., .82, d) * (.35 + .65 * smoothstep(.45, .85, d)) ; }
float pvLone(vec2 p, float keep) { vec2 c = floor(p); if (pvH(c + 11.) > keep) return 0.; float r = .10 + .20 * pvH(c + 5.), d = length(p - c - .32 - .36 * vec2(pvH(c + 9.), pvH(c + 2.))) / r; return smoothstep(1., .85, d) * (.25 + .75 * smoothstep(.55, .9, d)); }
vec3 room(vec3 r) { float up = r.y; vec3 c = mix(vec3(.10, .070, .050), vec3(.34, .29, .26), smoothstep(-.5, .9, up)); c += vec3(.50, .62, .85) * smoothstep(.10, .05, abs(dot(r, vec3(.72, .22, .66)) - .80)) * smoothstep(-.1, .2, up) * .9; c += vec3(1., .80, .52) * .55 * smoothstep(.12, .03, abs(up - .08)) * smoothstep(.55, .95, .5 + .5 * sin(atan(r.z, r.x) * 13.)); return c; }
void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (vG.y > 0.) { vec3 q = vP * 2.3; n = normalize(n + vG.y * vec3(sin(q.x * 2.1 + sin(q.z * 1.7) * 1.4), 0., sin(q.z * 2.6 + sin(q.x * 2.3) * 1.6))); } float d = dot(n, v); bool back = d < 0.; if (back) { n = -n; d = -d; }
  vec3 r = reflect(-v, n); float s = max(0., dot(r, svetWay)), sun = 1.; vec3 k = vS.xyz; if (all(greaterThan(k.xy, vec2(0.))) && all(lessThan(k.xy, vec2(1.)))) { sun = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sun += texture(svetShade, vec3(k.xy + vec2(float(x), float(y)) * 1.4 / vec2(textureSize(svetShade, 0)), k.z - .0018)) * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); sun /= 16.; }
  float f = .05 + .95 * pow(1. - d, 4.), hot = (pow(s, 220.) * 3.2 + pow(s, 28.) * .35) * sun, thick = 1. - pow(1. - vG.x, 1. / max(.28, d)); vec3 lit = vL * 1.35 + svetSunC * sun * (.14 + .40 * max(0., dot(n, svetWay)));
  vec3 c = vC * lit * thick; float a = thick; if (!back) { c += room(r) * f * (.35 + lit) + vec3(1., .92, .78) * hot; a = clamp(a + f * .55 + hot * .6, 0., 1.); } else { c += room(r) * f * .30; a = clamp(a + f * .18, 0., 1.); }
  if (vG.y < -3.5) { c = vec3(.92, .80, .58) * lit * (.72 + .40 * smoothstep(.1, .5, pvCell(vec2(atan(vN.z, vN.x) * 9., vP.y * 4.5)))); a = .96; c *= a; }
  else if (vG.y < -1.5) { float k = -vG.y - 2., b = min(pvCell(vP.xz * 7.), .12 + pvCell(vP.xz * 3.3)), w = smoothstep(.52, .86, k + .34 * (pvCell(vP.xz * 1.1) - .35)); vec3 beer = vec3(.30, .105, .018) * lit + room(r) * f * .5, foam = vec3(.94, .83, .62) * lit * (.70 + .42 * smoothstep(.08, .5, b)); float lone = .45 * max(pvLone(vP.xz * 2.6, .22 + .5 * k), pvLone(vP.xz * 4.7 + 3., .15 + .5 * k)); c = mix(beer + foam * lone, foam, w); a = mix(.86, .97, w); c *= a; }
  else if (vG.y < -.5) { float e = pow(1. - d, 1.4); vec2 q = vec2(atan(vN.z, vN.x) * 3.2, vP.y * 1.5); c *= .75 + 2.1 * e; if (!back) { float b = pvRise(q, .13) + .6 * pvRise(q * 1.9 + 3.7, .15); c += vec3(.95, .58, .22) * lit * b * .55; a = clamp(a + b * .3, 0., 1.); } }
  c = stolGrade(c / max(a, .001)); gl_FragColor = linearToOutputTexel(vec4(c, a)); }` });
}

/* ---------- сияние лампочек и тень под вещами ---------- */
export function halos(lamps) {
  const [X, Y, Z] = S.origin, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap((l, i) => [l.x - X, l.y - Y, -l.z - Z, i])), 4)); g.instanceCount = lamps.length;
  const m = new T.ShaderMaterial({ uniforms: S.U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 at; varying vec2 q; varying float k; ${GRADE} void main() { vec4 c = viewMatrix * modelMatrix * vec4(at.xyz, 1.); k = stolBulb(at.w); c.xyz += normalize(-c.xyz) * .35; c.xy += position.xy * .78; q = position.xy; gl_Position = projectionMatrix * c; }`, fragmentShader: 'varying vec2 q; varying float k; void main() { float r = max(0., 1. - length(q)); gl_FragColor = vec4(vec3(1., .60, .24) * r * r * r * k * .55, 1.); }' }), mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return mesh;
}
// Мягкое пятно там, где вещь касается скатерти: свет комнаты под неё не заглядывает. Гаснет, когда вещь подняли
export function touch(list) {
  const n = list.length, g = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), form = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), q = new T.Quaternion(), ax = [0, 1, 2].map(() => new T.Vector3()); for (const a of [at, form]) a.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', at); g.setAttribute('form', form); g.instanceCount = n; const solids = S.place.solids;
  const under = (x, z, y) => { let best = -99; for (const s of solids) if (s.y1 <= y + .12 && s.y1 > best && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) best = s.y1; return best; };
  const put = i => { const t = list[i], half = t.shape === 'box' ? t.size.map(v => v / 2) : t.shape === 'ball' ? [t.r, t.r, t.r] : [t.r, t.h / 2, t.r]; q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); ax[0].set(1, 0, 0); ax[1].set(0, 1, 0); ax[2].set(0, 0, 1); ax.forEach(a => a.applyQuaternion(q)); const upright = Math.abs(ax[1].y) > .7, high = t.shape === 'ball' ? t.r : ax.reduce((s, a, k) => s + Math.abs(a.y) * half[k], 0), low = t.p.y - high, floor = under(t.p.x, t.p.z, low + .1), lie = ax.reduce((b, a, k) => Math.abs(a.y) < Math.abs(ax[b].y) - .01 ? k : b, 0), d = Math.hypot(ax[lie].x, ax[lie].z) || 1, c = ax[lie].x / d, s = ax[lie].z / d, round = t.shape !== 'box' && (t.shape === 'ball' || upright);
    const size = (a, b) => t.shape === 'ball' ? t.r * .4 : ax.reduce((m, v, k) => m + Math.abs(v.x * a + v.z * b) * half[k], 0) * (t.shape === 'can' && !upright && Math.abs(ax[1].x * a + ax[1].z * b) < .5 ? .55 : 1), power = Math.max(0, 1 - Math.max(0, low - floor) / .9); at.setXYZW(i, t.p.x, floor + .014 + (i % 7) * .0014, -t.p.z, Math.atan2(s, c)); form.setXYZW(i, size(c, s), size(-s, c), round ? -.55 : .5, power * power * (/ryumka|stakan|butylka/.test(t.part) ? .45 : 1)); at.needsUpdate = form.needsUpdate = true; };
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 at, form; varying vec2 q; varying vec4 f; void main() { f = form; vec2 e = form.xy + .9; q = position.xz * e; float c = cos(at.w), s = sin(at.w); gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + vec3(q.x * c - q.y * s, 0., q.x * s + q.y * c), 1.); if (form.w < .01) gl_Position = vec4(0., 0., 2., 1.); }', fragmentShader: 'varying vec2 q; varying vec4 f; void main() { float s = abs(f.z), d; if (f.z < 0.) d = length(q) - f.x; else { vec2 r = abs(q) - f.xy; d = length(max(r, 0.)) + min(0., max(r.x, r.y)); } float a = 1. - smoothstep(-.3 * s, 1.5 * s, d); gl_FragColor = vec4(.05, .025, .015, a * a * f.w * .5); }' }), mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -2; list.forEach((t, i) => put(i)); return { mesh, put };
}
export const light = { get state() { return S; } }; export { AXES, SIDES };
