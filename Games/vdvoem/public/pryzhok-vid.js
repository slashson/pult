// Второй прыжок на экране: воздух под ногами на миг становится упругим, и дед от него отталкивается.
// Под подошвами прогибается прозрачная гладь и отдаёт волной, вниз уходит кольцо воздуха, ступни тянутся за местом толчка и отлипают, а за дедом, его руками и ногами воздух размазан.
// Правил здесь нет, они в sim.js: только смотрим на событие second. Всё движение считает видеокарта по возрасту толчка, на процессоре несколько чисел.
import * as T from './lib/three.js';
import { BONES } from './dedy.js';
import { MIX, SMEAR } from './air.js';
import { floorUnder } from './sim.js';

const RUN = .34, LIFE = .46, UP = 14.5; // сколько секунд бежит волна, сколько живёт весь толчок, с какой скоростью дед уходит вверх (second в sim.js)
const { min, max, exp, hypot, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }, f = v => v.toFixed(4);
const HIDE = 'gl_Position = vec4(2., 2., 2., 1.);'; // за экран: рисовать нечего, но видеокарта шейдер уже знает

const NOISE = `
float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.); return mix(mix(mix(h31(i), h31(i + e.xyy), f.x), mix(h31(i + e.yxy), h31(i + e.xxy), f.x), f.y), mix(mix(h31(i + e.yyx), h31(i + e.xyx), f.x), mix(h31(i + e.yxx), h31(i + 1.), f.x), f.y), f.z); }`;
// Над кольцом приземления картинку не гнём: оно всегда видно на своём месте. land: где оно на полу
const SPARE = `
uniform vec3 land; float spare(vec3 at) { vec3 d = at - cameraPosition; float t = (land.y - cameraPosition.y) / min(d.y, -1e-3); return smoothstep(.60, 1.25, length(cameraPosition.xz + d.xz * t - land.xz)); }`;
const COLD = 'const vec3 BLUE = vec3(.20, .85, 1.), PINK = vec3(1., .30, .58), SUN = vec3(-.379, .758, .531);';

/* ---------- гладь: воздух, от которого он оттолкнулся ---------- */
const SHEET = `
uniform vec3 mid; uniform float age, force, seed;
float front(float a) { float left = 1. - clamp(age / ${f(RUN)}, 0., 1.); return .24 + .98 * force * (1. - pow(left, 2.4)) * (1. + .012 * sin(a * 3. + seed * 6. + age * 9.)); }
// Высота глади в клетках и её уклон. Под ногами вмятина, она отдаёт вверх, а от неё бежит волна
float sheet(float r, float R, out float slope) {
  float left = 1. - clamp(age / ${f(RUN)}, 0., 1.), w = .15 + .17 * (1. - left), q = (r - R) / w, a = .135 * force * left * sqrt(left), g = exp(-q * q), c = cos(q * 2.3), s = sin(q * 2.3), d = -.34 * force * cos(age * 40.) * exp(-age * 13.), e = exp(-r * r * 6.5);
  slope = a * g * (-2. * q * c - 2.3 * s) / w - d * e * 13. * r; return a * g * c + d * e; }`;
const GLASS = `
varying vec2 vAt; varying float vDeep; ${SHEET}
void main() { vAt = position.xz * 1.9; float r = length(vAt), s, h = sheet(r, front(atan(vAt.y, vAt.x + 1e-5)), s); vec4 q = viewMatrix * vec4(mid + vec3(vAt.x, h, vAt.y), 1.); vDeep = -q.z; gl_Position = projectionMatrix * q; if (age < 0. || age > ${f(RUN)}) { ${HIDE} } }`;
const GLASS_INK = `
varying vec2 vAt; varying float vDeep; uniform vec3 tint; uniform mat4 projectionMatrix; ${SHEET} ${SMEAR} ${COLD} ${SPARE}
void main() {
  float r = length(vAt), a = atan(vAt.y, vAt.x + 1e-5), left = 1. - age / ${f(RUN)}, R = front(a), s, h = sheet(r, R, s); vec2 dir = vAt / max(r, 1e-3);
  vec3 n = normalize(vec3(-s * dir.x, 1., -s * dir.y)), v = normalize(cameraPosition - mid - vec3(vAt.x, h, vAt.y)), bend = mat3(viewMatrix) * vec3(n.x, 0., n.z);
  float inside = smoothstep(R + .30, R + .12, r), size = projectionMatrix[1][1] * .5 / vDeep; vec2 uv = gl_FragCoord.xy / screen, way = bend.xy * vec2(screen.y / screen.x, 1.) * size * .55 * inside;
  way *= spare(mid + vec3(vAt.x, h, vAt.y)) / (1. + length(way) * 14.); vec3 c = vec3(0.); float j = dust(gl_FragCoord.xy); for (int i = 0; i < 4; i++) { float t = .92 + (float(i) + j) * .04; c += vec3(pick(uv + way * t * 1.22).r, pick(uv + way * t).g, pick(uv + way * t * .80).b); } c *= .25;
  // Свет: блик солнца на гребне, край, который виден вскользь, и тонкая кромка впереди волны, снаружи голубая, внутри розовая
  float steep = clamp(abs(s) * .8, 0., 1.), look = abs(dot(n, v)), rim = pow(1. - look, 3.) * smoothstep(0., .22, look) * steep, glint = pow(max(0., dot(reflect(-SUN, n), v)), 40.) * steep, k1 = (r - R - .10) / .034, k2 = (r - R - .035) / .045;
  vec3 light = mix(vec3(.75, .95, 1.), tint, .25) * rim * 1.1 + vec3(1.) * glint * .9 + (BLUE * exp(-k1 * k1) * .75 + PINK * exp(-k2 * k2) * .55) * left * sqrt(left) + vec3(.85, .97, 1.) * exp(-r * r * 9.) * exp(-age * 22.) * .9;
  float al = smoothstep(.015, .10, abs(s)) * inside * smoothstep(0., .12, left); gl_FragColor = vec4(c * al + light * inside * (1. - c * .4), al); }`;

/* ---------- кольцо воздуха, которое он толкнул вниз ---------- */
// Вихревое кольцо, как дымное, только прозрачное: бублик катится вниз и вширь, гнёт картинку за собой, по нему бегут светлые нити. base: высота пола под толчком, у пола кольцо не проваливается, а растекается
const PUFF = `
uniform vec3 mid; uniform float age, force, seed, base; varying vec3 vN, vV, vQ, vAll; varying float vSide; ${NOISE}
void main() {
  float a = position.x * 6.2831853, b = position.y * 6.2831853, go = 1. - exp(-age * 5.5), fall = -.10 - .90 * go, rest = base - mid.y + .14, y = max(fall, rest), R = (.24 + .64 * (1. - exp(-age * 8.5))) * force + max(0., rest - fall) * .7, roll = b + 8. * go;
  vec3 d = vec3(cos(a), 0., sin(a)), n = d * cos(b) + vec3(0., 1., 0.) * sin(b); float lump = n3(d * 1.7 + seed * 9.), tube = (.05 + .14 * (1. - exp(-age * 7.))) * force * (.9 + .2 * lump);
  vAll = mid + d * R * (.98 + .04 * lump) + vec3(0., y, 0.) + n * tube; vec4 q = viewMatrix * vec4(vAll, 1.); vN = mat3(viewMatrix) * n; vV = -q.xyz; vSide = cos(b); vQ = vec3(d.x * .9 + cos(roll) * 1.7, sin(roll) * 1.7, d.z * .9) + seed * 11.; gl_Position = projectionMatrix * q; if (age < 0. || age > ${f(LIFE)}) { ${HIDE} } }`;
const PUFF_INK = `
varying vec3 vN, vV, vQ, vAll; varying float vSide; uniform float age, seed; uniform vec3 tint; uniform mat4 projectionMatrix; ${SMEAR} ${NOISE} ${COLD} ${SPARE}
void main() {
  vec3 n = normalize(vN); float face = clamp(dot(n, normalize(vV)), 0., 1.), k = age / ${f(LIFE)}, show = smoothstep(-.02, .05, age) * (1. - k) * (1. - k * k), size = projectionMatrix[1][1] * .5 / vV.z; vec2 uv = gl_FragCoord.xy / screen, way = n.xy * vec2(screen.y / screen.x, 1.) * size * 1.5 * face * (1. - face) * show * spare(vAll);
  vec3 c = vec3(pick(uv + way * 1.25).r, pick(uv + way).g, pick(uv + way * .78).b); float w = n3(vQ) * .62 + n3(vQ * 2.1 + 5.) * .38, line = smoothstep(.46, .80, w), rim = smoothstep(0., .25, face) * pow(1. - face, 2.);
  vec3 light = (mix(vec3(.80, .95, 1.), tint, .3) * line * .55 * smoothstep(0., .5, face) + mix(PINK, BLUE, smoothstep(-.4, .5, vSide)) * rim * .8) * show; float al = smoothstep(0., .3, face); gl_FragColor = vec4(c * al + light * (1. - c * .4), al); }`;

/* ---------- воздух за ним ---------- */
// Полоса от места толчка до ног лицом к камере: у глади широкая, посередине тонкая, у деда снова широкая
const TRAIL = `
uniform vec3 mid, knee, foot; uniform float age, tail; varying vec2 vAt, vWay; varying float vLong, vEnd;
void main() {
  vEnd = position.y; float k = mix(tail, 1., position.y); vec3 a = mix(mid, knee, k), b = mix(knee, foot, k), p = mix(a, b, k), way = b - a; vLong = length(foot - mid); vec4 q = viewMatrix * vec4(p, 1.); vec3 t = mat3(viewMatrix) * way, side = cross(t, q.xyz); side /= max(length(side), 1e-5);
  float wide = mix(mix(.46, .17, smoothstep(0., .38, k)), .36, smoothstep(.4, 1., k)); vec4 g = projectionMatrix * q, h = projectionMatrix * vec4(q.xyz + normalize(t + 1e-5) * .5, 1.); vWay = (h.xy / h.w - g.xy / g.w) * .5; vAt = vec2(position.x, k); q.xyz += side * position.x * wide; gl_Position = projectionMatrix * q; if (age < 0. || age > .36) { ${HIDE} } }`;
const TRAIL_INK = `
varying vec2 vAt, vWay; varying float vLong, vEnd; uniform float age, seed; uniform vec3 tint; ${SMEAR} ${NOISE} ${COLD}
void main() {
  float x = vAt.x, k = vAt.y, e = abs(x), left = 1. - smoothstep(.14, .36, age), body = smoothstep(1., .35, e), low = smoothstep(0., .45, vEnd), al = body * low * smoothstep(1., .82, k) * left; vec2 uv = gl_FragCoord.xy / screen, across = vec2(-vWay.y, vWay.x); vec3 air = vec3(0.); float j = dust(gl_FragCoord.xy);
  vec2 bend = across * (sin(k * 7. - age * 40. + seed * 9.) * .14 + x * .22) * al; for (int i = 0; i < 7; i++) { float t = (float(i) + j) / 7. - .35; vec2 way = -vWay * al * 1.7; air += vec3(pick(uv + bend + way * (t * 1.25) + across * .06 * al).r, pick(uv + bend + way * t).g, pick(uv + bend + way * (t * .8) - across * .06 * al).b); } air /= 7.;
  float y = k * vLong, n = n3(vec3(x * 4.5 + seed * 30., y * .7 - age * 5., 2.)) * .65 + n3(vec3(x * 10. + seed * 30., y * 1.1 - age * 9., 7.)) * .35, line = smoothstep(.50, .82, n) * smoothstep(1., .6, e), edge = smoothstep(.55, .92, e) * smoothstep(1., .92, e) * (.45 + .55 * n3(vec3(y * 6., x * 2., age * 20.)));
  vec3 light = ((x < 0. ? BLUE : PINK) * edge * .9 + mix(vec3(.85, .97, 1.), tint, .3) * line * .55) * low * smoothstep(1., .7, k) * left; float a = smoothstep(0., .3, al); gl_FragColor = vec4(air * a + light * (1. - air * a * .4), a); }`;

/* ---------- пряди от подошв ---------- */
// Ноги той же модельки ещё раз: всё, что смотрит на место толчка, тянется к нему и отлипает. anchor: место толчка в осях деда
const STRAND = `
#include <common>
#include <skinning_pars_vertex>
uniform float pull, seed; uniform vec3 anchor; varying vec3 vN, vV, vP, vC; varying float vUp, vEnd; ${NOISE}
void main() {
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
  vec3 n = normalize(objectNormal), p = transformed, way = vec3(anchor.x + p.x * .42, anchor.y, anchor.z + p.z * .42) - p; float s = n3(vec3(p.xz * 1.1 + seed * 40., 3.)), k = smoothstep(.05, .75, dot(n, way / max(length(way), .01))) * smoothstep(.12, .55, s);
  vEnd = k; vUp = k * pull; p += n * .04 + way * vUp; vP = transformed; vC = color; vN = normalMatrix * n; vec4 q = modelViewMatrix * vec4(p, 1.); vV = -q.xyz; gl_Position = projectionMatrix * q; }`;
const STRAND_INK = `
varying vec3 vN, vV, vP, vC; varying float vUp, vEnd; uniform float under; uniform vec3 tint; ${NOISE} ${COLD}
void main() {
  vec3 n = normalize(vN); float rim = 1. - abs(dot(n, normalize(vV)));
  if (vUp < .03) { float k = under * (.18 + 1.1 * rim * rim); if (k < .02) discard; gl_FragColor = vec4(vec3(.62, .92, 1.) * k, 0.); return; }
  float d = vUp, cut = n3(vec3(vP.xz * 2.2, vUp * 1.6)); if (cut < d * 1.0 - .22) discard;
  vec3 c = pow(max(vC, 0.), vec3(.4545)) * (.80 + .5 * rim), end = mix(BLUE, PINK, smoothstep(-.6, .6, n.x)); c = mix(c, vec3(.82, .97, 1.), smoothstep(.30, 1., d) * .8) + end * (smoothstep(.12, 0., cut - d + .22) * .7 + rim * rim * d * .8); gl_FragColor = vec4(c, 1.); }`;

/* ---------- шлейф рук и ног ---------- */
// Дед после толчка крутится, и воздух за ним размазан, как за топором. Лезвие от точки pb до точки pa (кости деда): где оно было последние мгновения, от нового к старому
const LAST = 12, BLADE = `
uniform vec3 pa[${LAST}], pb[${LAST}]; uniform float power; varying vec2 vAt, vWay; varying float vFast, vLong;
vec3 bow(vec3 a, vec3 b, vec3 c, vec3 d, float t) { return .5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t * t + (3. * b - a - 3. * c + d) * t * t * t); }
void main() {
  float f = position.y * ${f(LAST - 1)}, t = fract(f); int i = min(int(f), ${LAST - 1}), a = max(i - 1, 0), c = min(i + 1, ${LAST - 1}), d = min(i + 2, ${LAST - 1}); vec3 A = bow(pa[a], pa[i], pa[c], pa[d], t), B = bow(pb[a], pb[i], pb[c], pb[d], t), way = pa[max(i - 1, 0)] - pa[c]; float x = position.x * .5 + .5;
  vec4 q = viewMatrix * vec4(mix(B, A, x * 1.12), 1.), g = projectionMatrix * q, h = projectionMatrix * vec4(q.xyz + mat3(viewMatrix) * way, 1.); vWay = (h.xy / h.w - g.xy / g.w) * .5; vFast = length(way); vLong = length(A - B) * 1.12; vAt = vec2(x, position.y); gl_Position = g; if (power <= 0.) { ${HIDE} } }`;
const BLADE_INK = `
varying vec2 vAt, vWay; varying float vFast, vLong; uniform float power, seed; uniform vec3 tint; ${SMEAR} ${NOISE} ${COLD}
void main() {
  float x = vAt.x, k = vAt.y, al = smoothstep(0., .45, x) * smoothstep(0., .06, k) * pow(1. - k, 1.3) * smoothstep(.04, .20, vFast) * power; if (al < .004) discard; vec2 uv = gl_FragCoord.xy / screen; vec3 air = vec3(0.); float j = dust(gl_FragCoord.xy); for (int i = 0; i < 6; i++) { float t = (float(i) + j) / 6. * al; air += vec3(pick(uv - vWay * t * 1.5).r, pick(uv - vWay * t * 1.1).g, pick(uv - vWay * t * .7).b); } air /= 6.;
  float e = (1. - x) * vLong, n = n3(vec3(e * 22. + seed * 30., k * 1.6, 2.)) * .65 + n3(vec3(e * 50. + seed * 30., k * 2.4, 7.)) * .35, line = smoothstep(.46, .80, n), e1 = (e - .035) / .022, e2 = (e - .085) / .032, tip = exp(-e1 * e1), tip2 = exp(-e2 * e2), far = smoothstep(0., .02, e);
  vec3 light = (BLUE * tip * .95 + PINK * tip2 * .6 + mix(vec3(.85, .97, 1.), tint, .3) * line * .4) * al * far; float a = smoothstep(0., .25, al) * far; gl_FragColor = vec4(air * a + light * (1. - air * a * .4), a); }`;

/* ---------- брызги воздуха ---------- */
const MANY = 34, SPECK = `
attribute vec4 seed4; uniform vec3 mid; uniform float age, force; varying vec2 vQ; varying float vShow, vSide;
void main() {
  float a = (float(gl_InstanceID) + seed4.x * .8) / ${f(MANY)} * 6.2831853, life = .10 + .22 * seed4.y * seed4.y, t = age / life, k = 1. - exp(-age * 9.); vec3 d = vec3(cos(a), 0., sin(a)), v = d * (1.2 + 4.6 * seed4.z) + vec3(0., -.6 - 2.4 * seed4.w, 0.); vec3 p = mid + d * (.20 + .12 * seed4.w) + v * force * k / 9.; float speed = exp(-age * 9.);
  vec4 q = viewMatrix * vec4(p, 1.); vec3 w = mat3(viewMatrix) * v; vec2 l = w.xy / max(length(w.xy), 1e-4); q.xy += l * position.x * (.02 + .16 * speed * length(w.xy) / 5.) + vec2(-l.y, l.x) * position.y * .0125; vQ = position.xy; vShow = (1. - t) * smoothstep(0., .05, t + .02); vSide = d.x; gl_Position = projectionMatrix * q; if (age < 0. || t > 1.) { ${HIDE} } }`;
const SPECK_INK = `varying vec2 vQ; varying float vShow, vSide; uniform vec3 tint; ${COLD} void main() { float k = exp(-vQ.y * vQ.y * 3.) * smoothstep(1., .2, abs(vQ.x)) * vShow; gl_FragColor = vec4((vec3(.85, .97, 1.) + (vSide < 0. ? BLUE : PINK) * .35) * k * .9, 0.); }`;

export function makePryzhokView(scene, camera, level, air) {
  const F = (v = 0) => ({ value: v }), V = () => ({ value: new T.Vector3() }), WHITE = new T.Color(1, 1, 1), mixed = c => new T.Color(c).convertLinearToSRGB().lerp(WHITE, .35);
  const disc = new T.BufferGeometry(); { const R = 34, A = 72, p = [0, 0, 0], ix = []; for (let i = 1; i <= R; i++) for (let j = 0; j < A; j++) { const a = j / A * PI * 2; p.push(Math.cos(a) * i / R, 0, Math.sin(a) * i / R); if (i === 1) ix.push(0, 1 + (j + 1) % A, 1 + j); else { const q = 1 + (i - 2) * A, b = q + A, n = (j + 1) % A; ix.push(q + j, b + n, b + j, q + j, q + n, b + n); } } disc.setAttribute('position', new T.Float32BufferAttribute(p, 3)); disc.setIndex(ix); }
  const tube = new T.PlaneGeometry(1, 1, 64, 12).translate(.5, .5, 0), strip = new T.PlaneGeometry(2, 1, 1, 18).translate(0, .5, 0), long = new T.PlaneGeometry(2, 1, 1, (LAST - 1) * 4).translate(0, .5, 0), flat = new T.PlaneGeometry(2, 2), dots = new T.InstancedBufferGeometry(); let roll = 77; const luck = () => (roll = roll * 16807 % 2147483647) / 2147483647; dots.setAttribute('position', flat.attributes.position); dots.setIndex(flat.index); dots.instanceCount = MANY; dots.setAttribute('seed4', new T.InstancedBufferAttribute(Float32Array.from({ length: MANY * 4 }, luck), 4));
  const ink = (uniforms, vertexShader, fragmentShader, more) => new T.ShaderMaterial({ ...MIX, name: 'pryzhok', side: T.DoubleSide, uniforms: { ...uniforms, ...air.uniforms }, vertexShader, fragmentShader, ...more }), put = (g, m, order) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; air.scene.add(o); return o; };
  const make = () => { const u = { mid: V(), knee: V(), foot: V(), land: V(), age: F(-1), force: F(1), seed: F(), base: F(-1e3), tail: F(), tint: F(new T.Color()) }; return { u, age: -1, who: null, meshes: [put(disc, ink(u, GLASS, GLASS_INK), 10), put(strip, ink(u, TRAIL, TRAIL_INK), 11), put(tube, ink(u, PUFF, PUFF_INK, { side: T.BackSide }), 12), put(dots, ink(u, SPECK, SPECK_INK), 13)] }; };
  const kicks = Array.from({ length: 4 }, make), heroes = new Map(), back = new T.Matrix4(); let warm = 0, count = 0;

  // Ноги деда отдельной сеткой: те же вершины и те же кости, но только треугольники от колена вниз
  const LOW = new Set([...['shin', 'foot', 'toe'].flatMap(k => [k + 0, k + 1])].map(n => BONES.indexOf(n)));
  // Чем он машет, пока крутится. Седой в сальто: обе ноги, бородатый в вертушке: оба предплечья
  const BLADES = [[['toe0', 'leg0'], ['toe1', 'leg1']], [['hand0', 'arm0'], ['hand1', 'arm1']]], SPAN = .15;
  function suit(ded, kind) {
    const u = { pull: F(), under: F(), seed: F(), anchor: V(), tint: F(new T.Color()) }, m = new T.ShaderMaterial({ ...MIX, name: 'pryzhok', depthWrite: true, vertexColors: true, uniforms: u, vertexShader: STRAND, fragmentShader: STRAND_INK });
    const over = ded.children.filter(q => q.isSkinnedMesh && !q.material.isShaderMaterial).map(q => {
      const g = q.geometry, bone = g.attributes.skinIndex, w = g.attributes.skinWeight, low = i => { let b = 0, best = -1; for (let k = 0; k < 4; k++) { const v = w.getComponent(i, k); if (v > best) { best = v; b = bone.getComponent(i, k); } } return LOW.has(b); }, own = Uint8Array.from({ length: g.attributes.position.count }, (_, i) => low(i) ? 1 : 0), ix = [], all = g.index.array; for (let i = 0; i < all.length; i += 3) if (own[all[i]] && own[all[i + 1]] && own[all[i + 2]]) ix.push(all[i], all[i + 1], all[i + 2]); if (!ix.length) return null;
      const part = new T.BufferGeometry(); for (const k in g.attributes) part.setAttribute(k, g.attributes[k]); part.setIndex(ix); const o = new T.SkinnedMesh(part, m); o.bind(q.skeleton, new T.Matrix4()); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; ded.add(o); return o; }).filter(Boolean);
    const bones = ded.children.find(q => q.isSkinnedMesh)?.skeleton.bones, blades = !bones ? [] : BLADES[kind === 1 ? 1 : 0].map(pair => { const b = { power: F(), seed: u.seed, tint: u.tint, pa: { value: Array.from({ length: LAST }, () => new T.Vector3()) }, pb: { value: Array.from({ length: LAST }, () => new T.Vector3()) } }; return { u: b, ends: pair.map(n => bones[BONES.indexOf(n)]), was: [], free: Array.from({ length: 28 }, () => ({ t: 0, a: new T.Vector3(), c: new T.Vector3() })), mesh: put(long, ink(b, BLADE, BLADE_INK), 14) }; });
    return { u, over, blades, y: 0, x: 0, z: 0, kick: null };
  }

  // list: [{ hero, ded, color, events, mine }]. Раз в кадр, после камеры и до рисования. Соседа видно так же, экран не трясёт никому
  return function step(list, dt) {
    let busy = false; for (const s of kicks) if (s.age >= 0 && (s.age += dt * (s.who.hero.slam || s.who.hero.dead ? 2.5 : 1)) > LIFE) s.age = -1; // ударил вниз или погиб: гаснет быстрее
    for (const { hero: o, ded, color, events = [] } of list) {
      let h = heroes.get(ded); if (!h) { heroes.set(ded, h = suit(ded, o.kind)); Object.assign(h, { x: o.x, y: o.y, z: o.z }); } h.hero = o; const near = hypot(h.x - o.x, h.y - o.y, h.z - o.z) < 2; if (!near) h.kick = null; // его переставили: за ним через всю карту ничего не тянется
      if (events.includes('second') && !o.dead) { // оттолкнулся там, где его ноги были кадром раньше
        const s = kicks.reduce((a, b) => (b.age < 0 ? 99 : b.age) > (a.age < 0 ? 99 : a.age) ? b : a), { u } = s; s.age = 0; s.who = h; h.kick = s; u.mid.value.set(near ? h.x : o.x, near ? h.y : o.y, -(near ? h.z : o.z)); u.seed.value = (count++ * .618) % 1; u.force.value = o.kind === 1 ? 1.06 : 1; u.base.value = max(-1e3, floorUnder(level, o)); u.tint.value.copy(mixed(color)); h.u.tint.value.copy(u.tint.value); h.u.seed.value = u.seed.value;
      }
      const s = h.kick; if (s && (s.who !== h || s.age < 0 || o.dead || o.ground || o.slam)) h.kick = null; if (h.kick) { const { u } = s, t = s.age; u.foot.value.set(o.x, o.y + .16, -o.z); u.knee.value.copy(u.mid.value).lerp(u.foot.value, .5); u.knee.value.y = max(u.knee.value.y, min(u.foot.value.y, u.mid.value.y + UP * max(t, dt) * .5)); }
      const k = h.kick ? 1 - soft(.050, .125, h.kick.age) : 0; h.u.pull.value = k * .96; h.u.under.value = h.kick ? exp(-h.kick.age * 15) : 0; const seen = warm < 2 || h.u.under.value > .04; for (const m of h.over) m.visible = seen; if (h.kick) { ded.updateWorldMatrix(true, false); h.u.anchor.value.copy(h.kick.u.mid.value).applyMatrix4(back.copy(ded.matrixWorld).invert()); }
      const t = h.kick?.age ?? -1, power = t < 0 ? 0 : soft(0, .06, t) * (1 - soft(.17, .32, t)); for (const b of h.blades) {
        b.u.power.value = power; b.mesh.visible = warm < 2 || power > 0; if (!t || !power && b.was.length) b.free.push(...b.was.splice(0)); if (t < 0 || t > .1 && !power) continue; const [a, c] = b.ends, p0 = b.free.pop() ?? b.was.pop(); a.updateWorldMatrix(true, false); c.updateWorldMatrix(true, false); p0.t = t; p0.a.setFromMatrixPosition(a.matrixWorld); p0.c.setFromMatrixPosition(c.matrixWorld); b.was.unshift(p0); while (b.was.length > 2 && b.was.at(-2).t < t - SPAN) b.free.push(b.was.pop());
        for (let i = 0, n = 0; i < LAST; i++) { const at = t - i / (LAST - 1) * min(SPAN, t); while (n < b.was.length - 2 && b.was[n + 1].t > at) n++; const p = b.was[n], q = b.was[n + 1] ?? p, k = clamp((p.t - at) / max(p.t - q.t, 1e-5)); b.u.pa.value[i].lerpVectors(p.a, q.a, k); b.u.pb.value[i].lerpVectors(p.c, q.c, k); }
      } h.x = o.x; h.y = o.y; h.z = o.z;
    }
    for (const s of kicks) { if (s.age >= 0) { const o = s.who.hero; s.u.land.value.set(o.x, max(-1e3, floorUnder(level, o)) + .07, -o.z); } const on = s.age >= 0; s.u.age.value = s.age; s.u.tail.value = soft(.05, .34, s.age) * .92; [RUN, .36, LIFE, .34].forEach((t, i) => { s.meshes[i].visible = on && s.age < t; }); busy ||= on; }
    if (warm < 2) { warm++; busy = true; for (const s of kicks) for (const m of s.meshes) m.visible = true; } // первые кадры: всё рисуется за экраном, чтобы первый толчок не дёрнул картинку
    if (busy) air.want = true;
  };
}
