// Смерть и возрождение на экране. Дед накаляется добела и рассыпается на крупинки цвета своей одежды, из кучки змейкой взлетает привидение и тает.
// Каждое касание тянет крупинки обратно, снизу вверх, и на последнем дед снова цел. Замешкался: собранное дрожит и сыплется вниз, как песок. Правила и время в fate.js, счёт секунд идёт от начала звука.
import * as T from './lib/three.js';
import { FATE, falls, whole } from './fate.js';
import { MIX, SMEAR } from './air.js';
import { BONES } from './dedy.js';

const POP = .09, SOUL = .6, MELT = [.85, 1.5]; // рассыпается на ударе звука, привидение вылетает, и когда оно тает (от вылета)
const { min, max, sin, cos, atan2, tan, hypot, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

const NOISE = `
float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.); return mix(mix(mix(h31(i), h31(i + e.xyy), f.x), mix(h31(i + e.yxy), h31(i + e.xxy), f.x), f.y), mix(mix(h31(i + e.yyx), h31(i + e.xyx), f.x), mix(h31(i + e.yxx), h31(i + 1.), f.x), f.y), f.z); }`;
// Путь привидения: змейка вверх. u: высота над полом, side вправо по экрану, face к зрителю. Тело и след гнутся по одной и той же линии
const SNAKE = `
uniform vec3 home, side, face; uniform float flown, phase;
vec3 snake(float u) { float a = .54 * smoothstep(.05, 1.5, u), w = u * 3.3 + phase - flown * 2.4; return home + side * sin(w) * a + face * cos(w * .9) * a * .35 + vec3(0., u, 0.); }`;
const HIDE = 'gl_Position = vec4(2., 2., 2., 1.);'; // за экран: рисовать нечего, но видеокарта шейдер уже знает

/* ---------- крупинки ---------- */
// Точки на поверхности деда поровну по площади. У каждой свой цвет и те же кости, что у места, где она лежала
function grains(parts, count) {
  const list = parts.map(m => { const { index, attributes: a } = m.geometry; return { ix: index.array, p: a.position.array, n: a.normal.array, c: a.color.array, b: a.skinIndex.array, w: a.skinWeight.array }; }), area = (g, i) => { const [a, b, c] = [g.ix[i] * 3, g.ix[i + 1] * 3, g.ix[i + 2] * 3], { p } = g, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; return hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
  let all = 0; for (const g of list) for (let i = 0; i < g.ix.length; i += 3) all += area(g, i);
  const out = Object.fromEntries([['position', 3], ['normal', 3], ['ink', 3], ['bone', 4], ['pull', 4], ['seed', 4]].map(([k, n]) => [k, new Float32Array(count * n)])), step = all / count; let next = step / 2, sum = 0, k = 0;
  for (const g of list) for (let i = 0; i < g.ix.length && k < count; i += 3) { sum += area(g, i); while (sum > next && k < count) { next += step; let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const q = [1 - u - v, u, v], main = q.indexOf(max(...q)), at = [0, 1, 2].map(j => g.ix[i + j]);
    for (let j = 0; j < 3; j++) { out.position[k * 3 + j] = at.reduce((s, a, n) => s + g.p[a * 3 + j] * q[n], 0); out.normal[k * 3 + j] = g.n[at[main] * 3 + j]; out.ink[k * 3 + j] = at.reduce((s, a, n) => s + g.c[a * 3 + j] * q[n], 0); }
    for (let j = 0; j < 4; j++) { out.bone[k * 4 + j] = g.b[at[main] * 4 + j]; out.pull[k * 4 + j] = g.w[at[main] * 4 + j]; out.seed[k * 4 + j] = Math.random(); } k++; } }
  const g = new T.BufferGeometry(); for (const [name, a] of Object.entries(out)) g.setAttribute(name, new T.BufferAttribute(a, a.length / count)); g.setDrawRange(0, k); return g;
}
const GRAIN = `
attribute vec3 ink; attribute vec4 bone, pull, seed; varying vec3 vC; varying vec2 vLit; // vLit: жар и холодный свет
uniform highp sampler2D was, now; uniform vec3 home, goal; uniform float age, put, born, px, time, beat, fall, worry, peak; // fall: сыплется обратно, worry: вот-вот посыплется, peak: сколько было собрано самое большее
mat4 hold(highp sampler2D t, float i) { int n = textureSize(t, 0).x, j = int(i) * 4; ivec2 p = ivec2(j % n, j / n); return mat4(texelFetch(t, p, 0), texelFetch(t, p + ivec2(1, 0), 0), texelFetch(t, p + ivec2(2, 0), 0), texelFetch(t, p + ivec2(3, 0), 0)); }
vec3 skin(highp sampler2D t, out vec3 n) { mat4 m = hold(t, bone.x) * pull.x + hold(t, bone.y) * pull.y + hold(t, bone.z) * pull.z + hold(t, bone.w) * pull.w; n = normalize(mat3(m) * normal); return (m * vec4(position, 1.)).xyz; }
float part(float a, float b, float v) { return clamp((v - a) / (b - a), 0., 1.); }
float lit(vec3 n) { return .50 + .60 * max(0., dot(n, vec3(-.379, .758, .531))) + .12 * n.y; }
void main() {
  float t = age - ${POP.toFixed(3)}; if (t < 0.) { ${HIDE} gl_PointSize = 0.; return; }
  vec3 n0, n1, a = skin(was, n0), b = skin(now, n1); float r1 = fract(seed.x * 71.3 + seed.y * 13.7), r2 = fract(seed.z * 91.7 + seed.w * 37.1), size = .0225 * (.65 + .7 * seed.z);
  // Хлопок: разлетаются от середины и вязнут в воздухе
  vec3 o = normalize(vec3(a.x - home.x, 0., a.z - home.z) + n0 * .35 + (seed.xyz - .5) * .4), v = o * (.32 + 4.6 * pow(seed.x, 5.)) + vec3(0., .25 + 3.4 * pow(seed.y, 5.), 0.), p = a + v * (1. - exp(-5.5 * t)) / 5.5;
  // Осыпаются в кучку: верх падает последним
  float R = .74 * pow(r1, .62), A = 6.283 * seed.w; p.xz = mix(p.xz, mix(p.xz, home.xz + vec2(cos(A), sin(A)) * R, .74), smoothstep(0., .55, t));
  vec2 far = p.xz - home.xz; float d2 = dot(far, far), bed = home.y + .012 + .34 * max(0., 1. - sqrt(d2) / .72) * sqrt(r2), g = 10., w = .06 + .15 * seed.z, down = w + sqrt(2. * max(0., p.y - bed) / g), s = part(down, down + .26, t);
  p.y = t < down ? max(bed, p.y - .5 * g * pow(max(0., t - w), 2.)) : bed + 4. * s * (1. - s) * (.02 + .20 * step(.65, r1) * r2);
  float ember = step(.93, seed.w) * (1. - smoothstep(.8, 1.5, t)); if (seed.w > .93) { vec3 e = a + v * (1. - exp(-5.5 * t)) / 5.5 + vec3(.10 * sin(t * 5. + seed.x * 20.), (.35 + .9 * seed.x) * t, .10 * cos(t * 4. + seed.y * 20.)); p = mix(p, e, step(.001, ember)); size *= mix(1., ember, step(t, 1.5)); }
  // Привидение вырвалось из кучки: её подбросило
  float f = age - ${SOUL.toFixed(3)}; if (f > 0.) { float k = exp(-d2 * 4.5) * (.25 + .75 * seed.x); p.y += k * 7. * f * exp(-f * 5.5); p.xz += normalize(far + 1e-4) * k * .15 * (1. - exp(-f * 6.)); }
  // Собирается обратно: каждая крупинка своей дорогой, ступни раньше макушки
  float order = clamp((b.y - goal.y) / 1.25, 0., 1.) * .76 + seed.y * .24, once = part(0., 1., (peak * 1.28 - order) / .28); p = mix(p, goal + (p - home) * vec3(.78, 1., .78), once * once * (3. - 2. * once)); // уже поднималась: теперь её кучка у него под ногами
  float k0 = part(0., 1., (put * 1.28 - order) / .28), k = mix(k0 * k0 * (3. - 2. * k0), 1. - (1. - k0) * (1. - k0), fall); float bow = sin(k * 3.1416), arc = bow * (1. - fall), snap = born < 0. ? 0. : part(0., ${FATE.back.toFixed(2)}, born);
  b += (n1 * (.016 + .05 * beat * seed.x + .016 * sin(time * 7. + seed.x * 40.)) + worry * .026 * (sin(time * vec3(71., 83., 77.) + seed.xyz * 40.) + vec3(0., -.5, 0.))) * (1. - snap);
  vec3 m = mix(p, b, k); float turn = arc * (.9 + 1.5 * seed.x), c1 = cos(turn), s1 = sin(turn); vec2 q = m.xz - goal.xz; m.xz = goal.xz + vec2(q.x * c1 - q.y * s1, q.x * s1 + q.y * c1); m.y += arc * (.12 + .5 * seed.z); m.xz += normalize(n1.xz + seed.xy - .5 + 1e-3) * bow * fall * (.05 + .22 * seed.x * seed.x); p = m;
  // Дед встал: лишний свет слетает с него искрами
  float q2 = max(0., born - ${FATE.back.toFixed(2)}); if (q2 > 0.) { p += (n1 * (.7 + 2.6 * seed.x * seed.x) + vec3(0., .5 * seed.y, 0.)) * (1. - exp(-7. * q2)) / 3.; size *= (1. - part(.02, .10 + .26 * seed.w * seed.w, q2)) * step(.62, r2); }
  vC = ink * mix(mix(lit(n0), .56 + .9 * (bed - home.y) + .2 * seed.x, part(.1, .6, t)), lit(n1), k) * (.86 + .28 * r2); vLit = vec2(exp(-t * 7.5) * (.55 + .9 * seed.y) + ember * .8, clamp(arc * .85 + k * (.10 + .55 * beat) * (1. - .8 * max(fall, worry)) + snap * snap + step(.0001, q2), 0., 1.));
  vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; float wide = size * px / -e.z; gl_PointSize = max(1.3, wide); if (wide < .55) { gl_PointSize = 0.; gl_Position = vec4(2., 2., 2., 1.); }
}`;
const GRAIN_INK = `
varying vec3 vC; varying vec2 vLit;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; vec3 c = pow(max(vC, 0.), vec3(.4545)) * (1.08 - .26 * r);
  c = mix(c, vec3(1., .40, .10), min(1., vLit.x * 1.2)); c = mix(c, vec3(1., .94, .76), smoothstep(.55, 1.05, vLit.x)); c = mix(c, vec3(.60, .93, 1.), vLit.y * .85); gl_FragColor = vec4(min(c, vec3(1.)), 1.); }`;

/* ---------- накал ---------- */
// Поверх самой модельки: перед смертью белеет от ступней, после возрождения остывает
const GLOW = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vV, vP; void main() {
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
transformed += objectNormal * .05; vP = transformed; vN = normalMatrix * objectNormal; vec4 q = modelViewMatrix * vec4(transformed, 1.); vV = -q.xyz; gl_Position = projectionMatrix * q; }`;
const GLOW_INK = `
varying vec3 vN, vV, vP; uniform float heat, front; uniform vec3 tint; ${NOISE}
void main() { float rim = 1. - abs(dot(normalize(vN), normalize(vV))), k = clamp(heat * (.72 + .5 * rim) * smoothstep(front + 2.5, front - 2.5, vP.y + 2.5 * n3(vP * 1.3)), 0., 1.); vec3 c = mix(tint, vec3(1.), smoothstep(.35, .95, k)); gl_FragColor = vec4(c * k, k * .96); }`;

/* ---------- привидение ---------- */
// Тот же дед: ниже пояса вытянут в хвост, всё тело лежит на змейке. Голова впереди
const GHOST = `
#include <common>
#include <skinning_pars_vertex>
${SNAKE}
uniform float top, spin, big; varying vec3 vN, vV, vP, vC;
void main() {
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
  vP = transformed; vC = color; vec3 p = transformed, n = objectNormal; float low = clamp((4.2 - p.y) / 4.2, 0., 1.), thin = mix(1., .05, smoothstep(0., 1., low)); p.xz *= thin; p.y -= low * low * 9.5;
  float a = spin + low * 1.3 * sin(flown * 6. + low * 3.), c = cos(a), s = sin(a); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
  float u = top + (p.y - 12.) * .1 * big, u0 = mix(u, top - .26 * big, smoothstep(5.2, 7.4, p.y)); // голова не гнётся: иначе лица не узнать
  vec3 up = normalize(snake(u0 + .05) - snake(u0 - .05)), m = snake(u0) + up * (u - u0), e1 = normalize(side - up * dot(side, up)), e2 = cross(e1, up);
  vec3 at = m + (e1 * dot(p.xz, side.xz) + e2 * dot(p.xz, face.xz)) * .1 * big; vN = e1 * dot(n.xz, side.xz) + e2 * dot(n.xz, face.xz) + up * n.y; vV = cameraPosition - at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); if (flown < 0.) { ${HIDE} }
}`;
const GHOST_INK = `
varying vec3 vN, vV, vP, vC; uniform float flown, melt, show; ${NOISE}
void main() {
  float tail = smoothstep(0., 4.4, vP.y), w = n3(vP * .62 + vec3(0., -flown * 2.6, 0.)) * .66 + n3(vP * 1.7 + vec3(3., -flown * 4., 0.)) * .34, q = w - melt * 1.15 - (1. - tail) * .34 + .06; if (q < 0.) discard;
  vec3 n = normalize(vN), v = normalize(vV); float rim = pow(1. - abs(dot(n, v)), 1.7), lum = pow(dot(vC, vec3(.3, .59, .11)), .55), edge = smoothstep(.11, 0., q) * smoothstep(0., .12, melt + (1. - tail) * .4);
  vec3 c = mix(vec3(.05, .27, .50), vec3(.80, .97, 1.), smoothstep(.12, .82, lum)) * (.50 + .34 * n.y + .22 * max(0., dot(n, vec3(-.38, .5, .5)))); c = mix(c, vec3(.60, .95, 1.), rim * .9) + vec3(.20, .55, .75) * rim * .6; c = mix(c, vec3(.92, 1., 1.), edge);
  float soft = mix(1., smoothstep(0., .24, q), smoothstep(0., .5, melt)) * show * mix(.30, 1., tail), a = clamp(.62 + rim * .38 + edge, 0., 1.) * soft; gl_FragColor = vec4(c * soft, a);
}`;
// Поза привидения: руки в стороны и машут, ноги вместе, рот открыт
const E = new T.Euler(), Q = new T.Quaternion();
function boo(bones, from, k, t) {
  const aim = { arm0: [-.25, 0, -1.15 - .24 * sin(t * 8.5)], arm1: [-.25, 0, 1.15 + .24 * sin(t * 8.5)], fore0: [-.35, 0, -.30 - .2 * sin(t * 8.5 - .9)], fore1: [-.35, 0, .30 + .2 * sin(t * 8.5 - .9)], hand0: [.35, 0, .55 + .3 * sin(t * 8.5 - 1.7)], hand1: [.35, 0, -.55 - .3 * sin(t * 8.5 - 1.7)], chest: [-.10, 0, .06 * sin(t * 5)], neck: [-.14, 0, .05 * sin(t * 5 - .6)], head: [-.32, 0, .10 * sin(t * 5 - 1.1)], jaw: [.34, 0, 0], beard: [-.12, 0, .10 * sin(t * 6)] };
  for (const name of BONES) { const b = bones[name], f = from[name], h = b.userData.home; b.position.set(f.p.x + (h.x - f.p.x) * k, f.p.y + (h.y - f.p.y) * k, f.p.z + (h.z - f.p.z) * k); b.quaternion.copy(f.q).slerp(aim[name] ? Q.setFromEuler(E.set(...aim[name])) : Q.identity(), k); b.scale.set(1, 1, 1); }
  for (const i of [0, 1]) if (bones['brow' + i]) bones['brow' + i].position.y += .16 * k;
}

/* ---------- воздух ---------- */
// Лента за привидением
const TRAIL = `
${SNAKE}
attribute vec2 at; uniform float top, span; varying vec2 vAt; varying vec2 vWay; varying float vLong;
void main() { float end = max(top - span, .02), u = mix(max(top - .25, .02), end, at.x); vec3 c = snake(u), d = snake(u + .06) - c; vec4 q = viewMatrix * vec4(c, 1.), r = viewMatrix * vec4(c - d * 7., 1.); vec2 s = (mat3(viewMatrix) * d).xy; s = normalize(vec2(-s.y, s.x) + 1e-5);
  float wide = mix(.66, .16, smoothstep(.1, 1., at.x)) + .05 * sin(at.x * 17. - flown * 13.); vec4 a = projectionMatrix * q, b = projectionMatrix * r; vWay = (b.xy / b.w - a.xy / a.w) * .5; vAt = at; vLong = top - end; q.xy += s * at.y * wide; gl_Position = projectionMatrix * q; if (flown < 0. || top < .3) { ${HIDE} } }`;
const TRAIL_INK = `
varying vec2 vAt, vWay; varying float vLong; uniform float flown, power; ${SMEAR}
void main() { float s = vAt.x, e = abs(vAt.y), body = smoothstep(1., .55, e), k = body * smoothstep(.10, .42, s) * smoothstep(.2, 1., s * vLong) * smoothstep(1., .72, s) * power; vec2 uv = gl_FragCoord.xy / screen, across = vec2(-vWay.y, vWay.x) * (sin(s * 21. - flown * 15. + vAt.y * 2.) * .16);
  vec3 air = smear(uv + across * k, vWay * (.55 + .9 * s) * k, 1.25); float old = 1. - s, near = s * vLong, line = smoothstep(.60, .76, e) * smoothstep(.96, .80, e) * smoothstep(0., .75, near) * old * power, core = pow(max(0., 1. - e), 2.2) * smoothstep(.1, .8, near) * old * power;
  vec3 light = (vAt.y > 0. ? vec3(.25, .90, 1.) : vec3(.72, .45, 1.)) * line * .85 + vec3(.35, .85, 1.) * core * .34; float a = smoothstep(0., .25, k); gl_FragColor = vec4(air * a + light * (1. - air * a * .5), a); }`;
// Удар воздуха: кольцо преломления и размытие к краям
const RING = `
uniform vec3 mid; uniform float reach, ring; varying vec2 vAt; varying vec2 vMid; void main() { vec4 q = viewMatrix * vec4(mid, 1.); vec4 c = projectionMatrix * q; vMid = c.xy / c.w * .5 + .5; vAt = position.xy; q.xy += position.xy * reach; gl_Position = projectionMatrix * q; if (ring < 0. || ring > 1.) { ${HIDE} } }`;
const RING_INK = `
varying vec2 vAt, vMid; uniform float ring; uniform vec3 tint; ${SMEAR}
void main() { float r = length(vAt); if (r > 1.) discard; float left = 1. - ring, R = .12 + .80 * (1. - left * left * left), k = (r - R) / (.10 + .10 * ring), wave = exp(-k * k) * left * left, blur = exp(-r * r * 5.) * left * left * left; vec2 uv = gl_FragCoord.xy / screen, way = uv - vMid;
  vec3 air = smear(uv - way * wave * .30, way * (wave * .34 + blur * .30), 1.3); float a = smoothstep(0., .06, wave + blur) * smoothstep(1., .93, r); vec3 light = tint * (wave * wave * .75 + blur * blur * .35); gl_FragColor = vec4(air * a + light * (1. - air * .5), a); }`;

/* ---------- свет на полу и вокруг ---------- */
const AURA_INK = `
varying vec2 vAt; uniform float a1, a2, a3; uniform vec3 hot, cold; // секунды: удар, вылет привидения или касание, возрождение. Меньше нуля: не было
float wave(float t, float r, float fast, float life) { if (t < 0. || t > life) return 0.; float left = 1. - t / life, R = .15 + fast * (1. - exp(-t * 7.)), k = (r - R) / (.05 + .22 * t); return exp(-k * k) * left * left; }
float pool(float t, float r, float wide, float fade) { return t < 0. ? 0. : exp(-r * r * wide) * exp(-t * fade); }
void main() { float r = length(vAt) * 3.; vec3 c = hot * (pool(a1, r, 1.1, 4.) * .9 + wave(a1, r, 2.3, .55) * .9) + cold * (pool(a2, r, 1.8, 3.2) * .55 + wave(a2, r, 1.15, .5) * .7 + pool(a3, r, 1.0, 4.5) * .9 + wave(a3 - .07, r, 2.6, .6)); gl_FragColor = vec4(c * smoothstep(3., 2.4, r), 0.); }`;
const HALO_INK = 'varying vec2 vAt; uniform float power; void main() { float r = length(vAt), a = max(0., 1. - r); gl_FragColor = vec4(vec3(.16, .62, .90) * a * a * power, 0.); }';

export function makeSoul(scene, air, ded, { count = 13000 } = {}) {
  const parts = ded.children.filter(m => m.isSkinnedMesh), { skeleton } = parts[0], { bones } = ded.userData, box = new T.Group(); scene.add(box); if (!skeleton.boneTexture) skeleton.computeBoneTexture();
  const V = () => ({ value: new T.Vector3() }), F = (v = 0) => ({ value: v }), n = skeleton.boneTexture.image.width, was = new T.DataTexture(new Float32Array(n * n * 4), n, n, T.RGBAFormat, T.FloatType); was.needsUpdate = true;
  const u = { home: V(), side: V(), face: V(), goal: V(), was: { value: was }, now: { get value() { return skeleton.boneTexture; }, set value(_) { /* у костей своя картинка */ } }, age: F(-1), put: F(), born: F(-1), px: F(1000), time: F(), beat: F(), fall: F(), worry: F(), peak: F(), flown: F(-1), phase: F(), top: F(), spin: F(), big: F(1), melt: F(), show: F(), span: F(3), power: F(), heat: F(), front: F(), tint: { value: new T.Color() } };
  const mesh = (g, m, order, home = box) => { m.renderOrder = order; const o = new T.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; home.add(o); return o; }, pick = (...names) => Object.fromEntries(names.map(k => [k, u[k]]));

  const dust = new T.Points(grains(parts, count), new T.ShaderMaterial({ uniforms: pick('was', 'now', 'home', 'goal', 'age', 'put', 'born', 'px', 'time', 'beat', 'fall', 'worry', 'peak'), vertexShader: GRAIN, fragmentShader: GRAIN_INK })); dust.frustumCulled = false; box.add(dust);
  const own = (material, order, bony, home) => parts.map(m => { const o = new T.SkinnedMesh(m.geometry, material); o.bind(bony, new T.Matrix4()); o.frustumCulled = false; o.renderOrder = order; home.add(o); return o; });
  const hot = new T.ShaderMaterial({ ...MIX, uniforms: pick('heat', 'front', 'tint'), vertexShader: GLOW, fragmentShader: GLOW_INK }), glow = own(hot, 2, skeleton, ded);
  // У привидения свои кости: дед в это время уже стоит на новом месте
  const root = bones.root.clone(true), twin = {}; root.traverse(b => { if (b.isBone) { twin[b.name] = b; b.userData.home = bones[b.name].userData.home; } }); const spirit = new T.Group(); spirit.add(root); box.add(spirit);
  const bony = new T.Skeleton(BONES.map(k => twin[k]), skeleton.boneInverses.map(m => m.clone())), cold = new T.ShaderMaterial({ ...MIX, vertexColors: true, side: T.DoubleSide, uniforms: pick('home', 'side', 'face', 'flown', 'phase', 'top', 'spin', 'big', 'melt', 'show'), vertexShader: GHOST, fragmentShader: GHOST_INK }), deep = cold.clone(); deep.uniforms = cold.uniforms; deep.colorWrite = false; deep.depthWrite = true; cold.depthFunc = T.LessEqualDepth;
  own(deep, 3, bony, spirit); own(cold, 4, bony, spirit); const poses = Object.fromEntries(BONES.map(k => [k, { p: new T.Vector3(), q: new T.Quaternion() }]));

  const flat = new T.PlaneGeometry(2, 2), ink = c => ({ value: new T.Color(c).convertLinearToSRGB() }), FLOORED = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const aura = () => { const a = { a1: F(-1), a2: F(-1), a3: F(-1) }, o = mesh(flat, new T.ShaderMaterial({ ...MIX, uniforms: { ...a, hot: ink('#ff6a24'), cold: ink('#54d8ff') }, vertexShader: FLOORED, fragmentShader: AURA_INK }), 1); o.rotation.x = -PI / 2; o.scale.setScalar(3); return { o, ...a }; }, there = aura(), here = aura();
  const halo = mesh(flat, new T.ShaderMaterial({ ...MIX, depthTest: false, uniforms: pick('home', 'side', 'face', 'flown', 'phase', 'top', 'power'), vertexShader: `${SNAKE} uniform float top; varying vec2 vAt; void main() { vAt = position.xy; vec4 q = viewMatrix * vec4(snake(max(.1, top - .55)), 1.); q.xy += position.xy * 1.5; gl_Position = projectionMatrix * q; if (flown < 0.) { ${HIDE} } }`, fragmentShader: HALO_INK }), 2);
  const strip = new T.BufferGeometry(), N = 60; { const at = [], ix = []; for (let i = 0; i <= N; i++) for (const e of [-1, 1]) at.push(i / N, e); for (let i = 0; i < N * 2; i += 2) ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); strip.setAttribute('at', new T.Float32BufferAttribute(at, 2)); strip.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((N + 1) * 6), 3)); strip.setIndex(ix); }
  const wind = { ...MIX, depthTest: false, side: T.DoubleSide }, trail = mesh(strip, new T.ShaderMaterial({ ...wind, uniforms: { ...pick('home', 'side', 'face', 'flown', 'phase', 'top', 'span', 'power'), ...air.uniforms }, vertexShader: TRAIL, fragmentShader: TRAIL_INK }), 1, air.scene);
  const puff = { mid: V(), reach: F(2.6), ring: F(-1), tint: ink('#ff9a4a') }, warm = puff.tint.value.clone(), chill = ink('#8fe6ff').value, burst = mesh(flat, new T.ShaderMaterial({ ...wind, uniforms: { ...puff, ...air.uniforms }, vertexShader: RING, fragmentShader: RING_INK }), 2, air.scene);

  const all = [box, trail, burst, ...glow], seen = on => { for (const o of all) o.visible = on; }; let d = null, rise = -1, age = -1, reach = 4.6, turn = 0, put = 0, speed = 0, hits = 0, tapped = -1, warmed = 0; const EDGE = new T.Color('#ff6a1f'), ICE = new T.Color('#8fe8ff');
  // Поза в миг смерти: и для крупинок, и для привидения
  function start(o, body, eye) {
    d = o.dead; rise = -1; put = speed = u.fall.value = u.worry.value = u.peak.value = 0; hits = 0; tapped = -1; turn = body.rotation.y; body.position.set(d.from.x, body.position.y, -d.from.z); body.updateMatrixWorld(true); skeleton.update(); was.image.data.set(skeleton.boneMatrices); was.needsUpdate = true; for (const k of BONES) { poses[k].p.copy(bones[k].position); poses[k].q.copy(bones[k].quaternion); }
    u.home.value.set(d.from.x, d.from.y, -d.from.z); u.goal.value.set(d.to.x, d.to.y, -d.to.z); u.phase.value = Math.random() * 6.28; there.o.position.copy(u.home.value).y += .035; here.o.position.copy(u.goal.value).y += .035;
    // Выше края экрана привидение не улетает
    const [cx, cy, cz] = eye.place, sight = cy + hypot(d.from.x - cx, d.from.z - cz) * tan(min(1.4, eye.fov * PI / 360 - eye.pitch)); reach = clamp(sight - d.from.y - .35, 2.4, 4.7);
  }
  // Раз в кадр. lag: на сколько звук отстаёт от картинки. Рассыпается дед всё равно сразу, а к вылету привидения картинка уже ждёт звук. Отдаёт: 'still' застыл в позе, 'away' его нет, 'here' как обычно
  return function step(o, body, eye, dt, px, lag = 0) {
    if (warmed < 2) { warmed++; seen(true); u.age.value = u.flown.value = u.born.value = -1; u.heat.value = 0; puff.ring.value = -1; air.want = true; return 'here'; } // первые кадры: всё рисуется за экраном, чтобы первая смерть не дёрнула картинку
    u.px.value = px; u.time.value += dt; if (o.dead && o.dead !== d) start(o, body, eye); if (!d) { seen(false); return 'here'; }
    if (o.dead) { age = d.t - lag * soft(POP, SOUL - .08, d.t); if (d.rise >= 0) rise = d.rise - lag; if (d.count > hits) { hits = d.count; tapped = 0; } } else if (rise < 0 && d.rise < 0) { d = null; seen(false); return 'here'; } else { age += dt; rise += dt; if (rise > .9) { d = null; seen(false); return 'here'; } }
    seen(true); if (tapped >= 0) tapped += dt;
    const back = rise >= FATE.back, froze = age < POP, flown = age - SOUL, { yaw } = eye; if (!froze && !back) { body.updateMatrixWorld(true); skeleton.update(); } // модель спрятана, а крупинки собираются по её костям
    u.age.value = age; u.born.value = rise; for (const m of glow) m.visible = froze || back && rise < .6; u.tint.value.copy(froze ? EDGE : ICE).convertLinearToSRGB();
    if (froze) { const k = clamp(age / POP); u.heat.value = k * 1.25; u.front.value = -3 + 19 * k; body.position.x = d.from.x + sin(age * 260) * .02 * k; } else if (back) { const q = rise - FATE.back; u.heat.value = 1.5 * Math.exp(-q * 7.5) - .03; u.front.value = 30; }
    // Сколько собрано: тянется к числу касаний и чуть перелетает. Всё целиком не раньше, чем улетит привидение
    const loose = falls(d), late = whole(d) || !d.taps || d.rise >= 0 ? 0 : clamp((d.since / FATE.wait - .55) / .45); u.fall.value += (loose - u.fall.value) * (1 - Math.exp(-dt * (loose ? 14 : 24))); u.worry.value += (late - u.worry.value) * (1 - Math.exp(-dt * 30));
    const goal = min(d.taps / FATE.taps, clamp((age - .7) / (FATE.gone - .75))); for (let i = 0, h = dt / 4; i < 4; i++) { speed += ((goal - put) * 260 - speed * 24) * h; put += speed * h; } if (rise >= 0) put = max(put, 1); u.put.value = clamp(put, 0, 1); u.peak.value = max(u.peak.value, u.put.value); u.beat.value = tapped < 0 ? 0 : Math.exp(-tapped * 9);
    // Привидение
    const on = flown > 0 && flown < MELT[1] + .5 && !(rise > .35); spirit.visible = halo.visible = trail.visible = on; u.flown.value = on ? flown : -1; u.side.value.set(cos(yaw), 0, sin(yaw)); u.face.value.set(-sin(yaw), 0, cos(yaw));
    if (on) { const x = flown / 1.4, melt = max(soft(MELT[0], MELT[1], flown), rise > 0 ? soft(0, .3, rise) : 0); u.top.value = reach * x * (1.5 - .5 * min(x, 1.4)); u.melt.value = melt; u.show.value = soft(0, .10, flown); u.power.value = soft(.02, .2, flown) * (1 - soft(.55, 1, melt)); u.big.value = .72 + .42 * soft(0, .5, flown); const face = atan2(u.face.value.x, u.face.value.z); let q = face - turn; q -= Math.round(q / (2 * PI)) * 2 * PI; u.spin.value = turn + (q + (q < 0 ? -1 : 1) * 2 * PI) * soft(-.12, .38, flown); boo(twin, poses, soft(0, .3, flown), flown); }
    there.a1.value = froze ? -1 : age - POP; there.a2.value = flown > 0 ? flown : -1; here.a2.value = tapped >= 0 ? tapped : -1; here.a3.value = back ? rise - FATE.back : -1;
    // Кольцо в воздухе: на ударе смерти и на басу возрождения
    const one = (age - POP + .01) / .42, two = (rise - .13) / .45; if (rise > .1) { puff.ring.value = two; puff.mid.value.copy(u.goal.value).y += .6; puff.tint.value.copy(chill); } else { puff.ring.value = one; puff.mid.value.copy(u.home.value).y += .6; puff.tint.value.copy(warm); }
    burst.visible = puff.ring.value >= 0 && puff.ring.value <= 1; if (burst.visible || trail.visible && u.power.value > .01) air.want = true; else trail.visible = false; return back ? 'here' : froze ? 'still' : 'away';
  };
}
