// Картинка золотого зуба: сам зуб, нитка, шлейф полёта, искры, кольца на крюках и ящиках, прицел-челюсть, звёзды после удара в лоб, мост из брёвен.
// Правила в zub.js, место в zub-mesto.js. Всё заведено заранее и лежит погашенным: пока зуб во рту, кадр почти ничего не стоит, а в первый раз ничего не собирается на ходу.
import * as T from './lib/three.js';
import { farMany } from './dal.js';
import { MIX, SMEAR } from './air.js';
import { free } from './eye.js';
import { makeJaws } from './zub-pricel.js';
import { ZUB } from './zub.js';

const { abs, min, max, sin, cos, tan, exp, hypot, sqrt, atan2, ceil, floor, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (dt, k) => 1 - exp(-dt * k), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;

/* ---------- золото ---------- */
// Металл видно по тому, что в нём отражается. Вокруг нарисована студия: тёмный пол, яркий горизонт, два окна
const GOLD = [`
varying vec3 vN, vV, vP; varying float vK, vG; attribute float ink;
#ifdef USE_INSTANCING
attribute float glow;
#endif
void main() { mat4 m = modelMatrix; vG = 0.;
#ifdef USE_INSTANCING
  m = m * instanceMatrix; vG = glow;
#endif
  vP = position; vK = ink; vec4 e = viewMatrix * m * vec4(position, 1.); vN = mat3(viewMatrix) * mat3(m) * normal; vV = -e.xyz; gl_Position = projectionMatrix * e; }`, `
varying vec3 vN, vV, vP; varying float vK, vG; uniform float time, hot, red, sweep; ${NOISE}
vec3 room(vec3 r) { float h = r.y * .5 + .5; vec3 c = mix(vec3(.17, .065, .01), vec3(.80, .39, .05), smoothstep(.10, .45, h)); c = mix(c, vec3(1., .79, .27), smoothstep(.45, .64, h)); c = mix(c, vec3(.78, .43, .08), smoothstep(.70, .97, h) * .8);
  return c + vec3(1., .95, .76) * (smoothstep(.88, .975, dot(r, normalize(vec3(-.5, .62, .6)))) * 1.05 + smoothstep(.95, .99, dot(r, normalize(vec3(.78, .2, .58)))) * .75); }
void main() {
  vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.) n = -n; float rim = pow(1. - max(dot(n, v), 0.), 3.); vec3 c = room(reflect(-v, n)) + vec3(1., .70, .28) * rim * .5;
  c += vec3(1., .97, .82) * smoothstep(.10, 0., abs(dot(vP, vec3(.55, .80, .22)) - sweep)) * .85; // блик пробегает наискось
  float wrap = fract(vP.y * 26. + atan(vP.x, vP.z) * .32); vec3 yarn = vec3(.95, .89, .76) * (.45 + .6 * max(0., n.y * .5 + n.z * .5 + .25)) * (.72 + .28 * smoothstep(0., .4, abs(wrap - .5))); c = mix(c, yarn, vK);
  c = mix(c, vec3(1., .22, .08), red * .55 * (1. - vK)); c = c * (1. + vG * .16) + vec3(1., .58, .14) * vG * (.10 + .8 * rim); c = mix(c, vec3(1., .96, .82), hot); gl_FragColor = vec4(min(c, vec3(1.)), 1.);
}`];
const glued = parts => { // [геометрия, ink]. Одна сетка из нескольких
  const P = [], N = [], K = [], I = []; for (const [g, ink] of parts) { const n = P.length / 3, p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); K.push(ink); } for (const i of g.index.array) I.push(n + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('ink', new T.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
};
// Зуб как рисуют зубы: коронка с двумя буграми и два корня. Ростом 1, жуёт в сторону +y, нитка намотана на шейку
function toothShape() {
  const f = (q, k) => Math.sign(q) * abs(q) ** k, warp = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g; };
  const crown = warp(new T.SphereGeometry(1, 28, 20), (x, y, z) => { const a = f(x, .66), b = f(y, .72), c = f(z, .7), top = max(0, b); return [a * (.335 + .035 * b), .2 + b * .25 - top * (.055 * cos(a * PI * 1.05) + .025 * cos(c * PI)), c * (.255 + .02 * b)]; });
  const root = s => warp(new T.SphereGeometry(1, 16, 12), (x, y, z) => { const t = (1 - y) / 2, r = .17 * (1 - .62 * t), k = sqrt(max(1e-6, x * x + z * z)), w = min(1, k * 1.9) / k; return [s * (.15 + .055 * sin(t * PI) - .02 * t) + x * w * r, .1 - t * .6, z * w * r * .95]; });
  const loop = (y, r) => { const g = new T.TorusGeometry(.262, r, 7, 26); g.rotateX(PI / 2); g.scale(1.16, 1, .92); g.rotateZ(.05); g.translate(0, y, 0); return g; }, knot = new T.SphereGeometry(.055, 10, 8); knot.translate(0, -.03, .26);
  return glued([[crown, 0], [root(1), 0], [root(-1), 0], [loop(-.045, .03), 1], [loop(.0, .03), 1], [loop(.045, .028), 1], [knot, 1]]);
}

/* ---------- нитка ---------- */
// Лента лицом к камере, на ней скрученная нитка: пряди, выпуклость, тёмный кант. Натянута: желтеет, краснеет, распускаются волоски. По ней бегут толчки
const WIDE = 6, CORD = .0135;
const BAND = `
attribute vec3 way, at; varying vec3 vA; varying float vR; uniform float pix, thick, wide;
void main() { vA = at; vec4 e = viewMatrix * vec4(position, 1.); vec3 side = cross(mat3(viewMatrix) * way, e.xyz); side /= max(length(side), 1e-5); vR = max(thick, pix * -e.z * 1.15); e.xyz += side * at.y * vR * wide; gl_Position = projectionMatrix * e; }`;
const THREAD = `
uniform float time, strain, light, fade; uniform vec3 pulse[3]; varying vec3 vA; varying float vR; ${NOISE}
void main() {
  float d = vA.y * ${WIDE}.0, e = abs(d), aa = fwidth(d), body = 1. - smoothstep(1. - aa * .6, 1. + aa * .6, e), rim = 1. - smoothstep(1.7, 1.7 + aa, e), bulge = sqrt(max(0., 1. - d * d));
  float twist = vA.z * 13. - asin(clamp(d, -1., 1.)) * .6, strand = abs(fract(twist) - .5) * 2.; vec3 c = mix(vec3(.96, .90, .77), vec3(1., .66, .20), smoothstep(.12, .6, strain)); c = mix(c, vec3(1., .17, .08), smoothstep(.55, 1., strain));
  c *= (.42 + .66 * bulge) * mix(.60, 1.06, smoothstep(0., .5, strand)); float run = 0.; for (int i = 0; i < 3; i++) { float q = (vA.x - pulse[i].x) / max(pulse[i].z, .001); run += pulse[i].y * exp(-q * q); }
  float cell = vA.z * 8., id = floor(cell), h = hash(vec2(id, 3.7)), hair = step(h, (strain - .45) * 1.5) * (1. - smoothstep(.05, .05 + aa * .05, abs(fract(cell) - .5 - (e - 1.) * (h * 13. - floor(h * 13.) - .5) * .22))) * step(1., e) * (1. - smoothstep(2., 3.6, e)) * step(.5, fract(h * 7.) + step(0., d) * .5); // распустилась
  vec3 fire = mix(vec3(1., .80, .34), vec3(1., .22, .08), smoothstep(.35, .9, strain)); float halo = exp(-max(e - 1., 0.) * .85) * (light + run) * (1. - smoothstep(3., ${WIDE}., e)), a = max(max(body, rim * .62), hair * .8);
  c = mix(vec3(.05, .04, .06), c + fire * run * .9, body); c = mix(c, vec3(.96, .72, .45), hair * (1. - body)); gl_FragColor = vec4(c * a + fire * halo * .55, a) * fade;
}`;
// Пунктир прицела: куда полетит
const DOTS = `
uniform float time, fade; varying vec3 vA; varying float vR;
void main() { vec2 q = vec2((fract(vA.z * 2.1 - time * 1.9) - .5) / 2.1, vA.y * vR); float r = length(q) / vR, px = fwidth(vA.y) * 1.2, a = (1. - smoothstep(1. - px, 1. + px, r)) * fade * smoothstep(0., .12, vA.x) * (1. - smoothstep(.93, 1., vA.x)); gl_FragColor = vec4(mix(vec3(1., .80, .28), vec3(.10, .07, .05), smoothstep(.55, .72, r)) * a, a); }`;
// Шлейф зуба: белая сердцевина, золотые нити накручены винтом, края рвутся
const TRAIL = `
uniform float time, power, red; varying vec3 vA; varying float vR; ${NOISE}
void main() {
  float s = vA.x, u = vA.y, left = pow(1. - s, 1.4), e = abs(u), n = noise(vec2(u * 5. + 9., vA.z * 1.3)) * .6 + noise(vec2(u * 13., vA.z * 2.9)) * .4, w = vA.z * 7.5, core = exp(-u * u * 60.) * left, mist = exp(-u * u * 7.) * smoothstep(.25, .8, n) * left, coil = 0.;
  for (int i = 0; i < 2; i++) { float a = w + float(i) * 3.14159, d = u - .62 * sin(a) * (1. - .35 * s); coil += exp(-d * d * 260.) * (.55 + .45 * cos(a)); }
  vec3 hot = mix(vec3(1., .97, .82), vec3(1., .72, .60), red), gold = mix(vec3(1., .66, .16), vec3(1., .16, .06), red); vec3 c = hot * core * 1.1 + gold * (mist * .75 + coil * left * .85); gl_FragColor = vec4(c * power * smoothstep(0., .03, s) * smoothstep(1., .8, e), 0.);
}`;
// Размазанный воздух вдоль пути: картинка тянется и расходится на красное и синее, поверх полоски света. core: середину не трогаем, там золото
const AIR = [`
attribute vec3 way, at; varying vec3 vA; varying vec2 vFlow; uniform float wide, reach;
void main() { vA = at; vec4 e = viewMatrix * vec4(position, 1.); vec3 t = mat3(viewMatrix) * way, side = cross(t, e.xyz); side /= max(length(side), 1e-5); vec4 a = projectionMatrix * e, b = projectionMatrix * vec4(e.xyz - t * reach, 1.); vFlow = clamp((a.xy / a.w - b.xy / max(b.w, .1)) * .5, -.22, .22); e.xyz += side * at.y * wide * (1. - .35 * at.x); gl_Position = projectionMatrix * e; }`, `
${SMEAR} uniform float power, time, core; uniform vec3 tint; varying vec3 vA; varying vec2 vFlow; ${NOISE}
void main() {
  float s = vA.x, e = abs(vA.y), k = power * smoothstep(0., .10, s) * pow(1. - s, .8) * (1. - smoothstep(.40, 1., e)) * mix(1., smoothstep(.02, .42, e), core); if (k < .006) discard; vec2 uv = gl_FragCoord.xy / screen, across = vec2(-vFlow.y, vFlow.x) * (noise(vec2(vA.y * 3., vA.z * .8)) - .5) * .5;
  vec3 c = smear(uv + across * k, vFlow * k, .9); float n = noise(vec2(vA.y * 9. + 30., vA.z * .45)) * .55 + noise(vec2(vA.y * 23. + 70., vA.z * .9)) * .45, line = smoothstep(.60, .88, n); float a = smoothstep(0., .22, k); gl_FragColor = vec4(c * a + tint * line * k * .62, a);
}`];

/* ---------- искры, щепки, пыль ---------- */
// kind: 0 искра, 1 щепка, 2 клуб пыли, 3 капля. Летают на процессоре, рисуются одной пачкой
const MANY = 260, BITS = [`
attribute vec3 spot, fly, tint; attribute vec4 kind; varying vec2 vQ; varying vec3 vC; varying vec3 vS; uniform float pix;
void main() { // kind: размер, прожито 0..1, вид, зерно
  vec4 e = viewMatrix * vec4(spot, 1.); vec2 c = position.xy; float s = max(kind.x, pix * -e.z * .8); vQ = c; vC = tint; vS = vec3(kind.y, kind.z, kind.w);
  if (kind.z < .5 || kind.z > 2.5) { vec2 w = (mat3(viewMatrix) * fly).xy * (kind.z < .5 ? .022 : .007); float l = length(w); vec2 d = l > 1e-5 ? w / l : vec2(1., 0.); e.xy += d * c.x * (s + l) + vec2(-d.y, d.x) * c.y * s; }
  else if (kind.z < 1.5) { float a = kind.w * 40. + kind.y * (kind.w - .5) * 50.; c.y *= .30 + .55 * abs(sin(a * 1.7)); c.x *= .55 + .45 * kind.w; e.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * c * s; }
  else e.xy += c * s;
  gl_Position = projectionMatrix * e; }`, `
varying vec2 vQ; varying vec3 vC, vS; ${NOISE}
void main() { float r = length(vQ), age = vS.x, k = vS.y; if (k < .5) { float a = exp(-r * r * 3.5) * (1. - age * age); gl_FragColor = vec4(mix(vC, vec3(1., .98, .88), exp(-r * r * 14.) * (1. - age)) * a * 1.25, a * .15); return; }
  if (k < 1.5) { if (abs(vQ.x) + abs(vQ.y) * .55 > 1.) discard; float a = 1. - smoothstep(.7, 1., age); gl_FragColor = vec4(vC * (.78 + .30 * vQ.y) * a, a); return; }
  if (k > 2.5) { float a = (1. - smoothstep(.75, 1., r)) * (1. - age * age) * .85; gl_FragColor = vec4((vC + smoothstep(.4, 0., length(vQ - vec2(.3, .35))) * .5) * a, a); return; }
  float n = noise(vQ * 2.2 + vS.z * 40. + age) * .6 + noise(vQ * 5. - vS.z * 30.) * .4, a = smoothstep(1., .15, r + (n - .5) * .95) * smoothstep(0., .08, age) * (1. - age) * .5; if (a < .01) discard; gl_FragColor = vec4(vC * (.80 + .35 * n + .15 * vQ.y) * a, a); }`];
/* ---------- блики, звёзды, кольца ---------- */
// form: 0 блик крестом, 1 звезда, 2 мягкий свет, 3 удар как в комиксе, 4 кольцо
const MARKS = [`
attribute vec3 spot, tint; attribute vec4 form; varying vec2 vQ; varying vec3 vC; varying vec2 vF; void main() { vec4 e = viewMatrix * vec4(spot, 1.); float a = form.y; vQ = position.xy; vC = tint; vF = form.zw; e.xyz *= 1. - min(.35, (form.z > 1.5 ? 1. : .35) / max(.5, -e.z)); e.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * form.x; gl_Position = projectionMatrix * e; }`, `
varying vec2 vQ; varying vec3 vC; varying vec2 vF;
float star(vec2 p, float n, float deep) { float a = atan(p.x, p.y), k = 6.28318 / n, b = abs(mod(a + k * .5, k) - k * .5); vec2 q = length(p) * vec2(sin(b), cos(b)), A = vec2(0., 1.), B = deep * vec2(sin(k * .5), cos(k * .5)), d = A - B; return ((q.x - B.x) * d.y - (q.y - B.y) * d.x) / length(d) * (B.x * d.y - B.y * d.x < 0. ? -1. : 1.); }
void main() { float f = vF.x, a = vF.y, r = length(vQ), px = fwidth(vQ.y);
  if (f < .5) { float k = .010 / (abs(vQ.x * vQ.y) + .010) * pow(max(0., 1. - r), 2.) + exp(-r * r * 40.); gl_FragColor = vec4(mix(vC, vec3(1.), min(1., k)) * k * a, 0.); return; }
  if (f < 1.5) { float d = star(vQ / .82, 5., .48); float ink = 1. - smoothstep(-px, px, d - .17), in_ = 1. - smoothstep(-px, px, d); vec3 c = mix(vec3(.12, .07, .04), vC * (.80 + .35 * smoothstep(-.6, .7, vQ.y)), in_) + vec3(1.) * smoothstep(.20, .05, length(vQ - vec2(-.12, .22))) * in_ * .5; gl_FragColor = vec4(c * ink * a, ink * a); return; }
  if (f < 2.5) { float k = exp(-r * r * 4.5) * (1. - smoothstep(.8, 1., r)); gl_FragColor = vec4(vC * k * a, 0.); return; }
  if (f < 3.5) { float d = star(vQ / .95, 9., .58), ink = 1. - smoothstep(-px, px, d - .06), in_ = 1. - smoothstep(-px, px, d + .02), mid = 1. - smoothstep(-px, px, star(vQ / .58, 9., .58)); vec3 c = mix(vec3(.12, .06, .04), mix(vC, vec3(1., .98, .86), mid), in_); gl_FragColor = vec4(c * ink * a, ink * a); return; }
  float w = (r - .84) / .10, k = exp(-w * w * (w > 0. ? 6. : 1.2)); gl_FragColor = vec4(vC * k * a, 0.); }`];

const LOOK = { crate: '#b98a55', card: '#d2a56a', barrel: '#a9b8c6', can: '#a9b8c6', brick: '#c1604a', iron: '#dfe6ee', wood: '#b98a55', plank: '#c99a5c', domino: '#efe6d0', pin: '#f3eee2' }, INK = {}, ink = s => INK[s] ??= (c => [c.r, c.g, c.b])(new T.Color().setStyle(s, T.LinearSRGBColorSpace)); // числа как на экране, без пересчёта

export function makeToothView(scene, camera, level, air = null) {
  const time = { value: 0 }, pix = { value: .001 }, all = [], calm = () => !!globalThis.Pult?.settings?.calm, U = more => ({ time, pix, ...Object.fromEntries(Object.entries(more).map(([k, value]) => [k, { value }])) });
  const paint = (u, v, f, more) => new T.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, side: T.DoubleSide, toneMapped: false, ...MIX, ...more }), add = (g, m, order, where = scene) => { const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order; where.add(mesh); all.push(mesh); return mesh; };
  const golden = u => new T.ShaderMaterial({ uniforms: u, vertexShader: GOLD[0], fragmentShader: GOLD[1], toneMapped: false }), A = V(), B = V(), C = V(), D = V(), E = V(), Q = new T.Quaternion(), M = new T.Matrix4(), ONE = V(1, 1, 1), NIL = new T.Matrix4().makeScale(0, 0, 0);

  /* ---------- ленты ---------- */
  function ribbon(n, material, order, where) {
    const g = new T.BufferGeometry(), size = (n + 1) * 2, P = new Float32Array(size * 3), W = new Float32Array(size * 3), S = new Float32Array(size * 3), I = [], own = (a, k) => new T.BufferAttribute(a, k).setUsage(T.DynamicDrawUsage); for (let i = 0; i <= n; i++) { for (const [k, u] of [[0, -1], [1, 1]]) { S[(i * 2 + k) * 3] = i / n; S[(i * 2 + k) * 3 + 1] = u; } if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', own(P, 3)); g.setAttribute('way', own(W, 3)); g.setAttribute('at', own(S, 3)); g.setIndex(I); const mesh = add(g, material, order, where), pts = new Float32Array((n + 1) * 3);
    // from: с какой длины считать узор, чтобы он ехал вместе с ниткой
    return { mesh, n, pts, u: material.uniforms, set(from = 0) {
      let sum = from; for (let i = 0; i <= n; i++) { const a = max(0, i - 1) * 3, b = min(n, i + 1) * 3, j = i * 3; let x = pts[b] - pts[a], y = pts[b + 1] - pts[a + 1], z = pts[b + 2] - pts[a + 2]; const l = hypot(x, y, z); if (l > 1e-5) { x /= l; y /= l; z /= l; } else { x = W[max(0, i * 6 - 6)]; y = W[max(0, i * 6 - 6) + 1]; z = W[max(0, i * 6 - 6) + 2]; } if (i) sum += hypot(pts[j] - pts[j - 3], pts[j + 1] - pts[j - 2], pts[j + 2] - pts[j - 1]);
        for (const k of [i * 6, i * 6 + 3]) { P[k] = pts[j]; P[k + 1] = pts[j + 1]; P[k + 2] = pts[j + 2]; W[k] = x; W[k + 1] = y; W[k + 2] = z; S[k + 2] = sum; } }
      for (const k of ['position', 'way', 'at']) g.attributes[k].needsUpdate = true; } };
  }
  // Где побывал за последние life секунд. Раскладывает путь на ленту: голова в начале
  function past(life) { const q = []; let sum = 0; return { q, get long() { return q.length > 1 ? q[0].s - q.at(-1).s : 0; }, clear() { q.length = 0; }, old(dt) { for (const p of q) p.t += dt; while (q.length && q.at(-1).t > life) q.pop(); }, push(p) { const l = q[0]; if (l) { const d = hypot(p.x - l.x, p.y - l.y, p.z - l.z); if (d > 4) q.length = 0; else sum += d; } q.unshift({ x: p.x, y: p.y, z: p.z, t: 0, s: sum }); if (q.length > 40) q.pop(); },
    lay(r) { if (q.length < 2) return false; let k = 0; for (let i = 0; i <= r.n; i++) { const t = i / r.n * q.at(-1).t; while (k < q.length - 2 && q[k + 1].t < t) k++; const a = q[k], b = q[k + 1], f = clamp((t - a.t) / (b.t - a.t || 1)), j = i * 3; r.pts[j] = mix(a.x, b.x, f); r.pts[j + 1] = mix(a.y, b.y, f); r.pts[j + 2] = mix(a.z, b.z, f); } r.set(-q[0].s); return true; },
    // То же одной плавной дугой, для широкой полосы: на изломе она складывалась бы, как лист. Дуга выходит из головы туда, откуда та летит сейчас. Отдаёт, насколько её видно: повернул круто или ещё не сдвинулся, тогда ноль
    arc(r) { const n = q.length - 1; if (n < 1) return 0; const a = q[0], b = q[n], c = q[min(2, n)], v = hypot(a.x - c.x, a.y - c.y, a.z - c.z), L = hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (v < 1e-4 || L < .05) return 0; const x = (a.x - c.x) / v, y = (a.y - c.y) / v, z = (a.z - c.z) / v, same = (x * (a.x - b.x) + y * (a.y - b.y) + z * (a.z - b.z)) / L, k = L * .5, see = clamp((same - .25) / .4) * clamp(L / .5); if (see <= 0) return 0;
      for (let i = 0; i <= r.n; i++) { const t = i / r.n, f = (1 - t) * (1 - t), g = 2 * t * (1 - t), h = t * t, j = i * 3; r.pts[j] = f * a.x + g * (a.x - x * k) + h * b.x; r.pts[j + 1] = f * a.y + g * (a.y - y * k) + h * b.y; r.pts[j + 2] = f * a.z + g * (a.z - z * k) + h * b.z; } r.set(-a.s); return see; } }; }

  /* ---------- пачки ---------- */
  const flat = new T.PlaneGeometry(2, 2), pack = (n, names, shader, order) => { const g = new T.InstancedBufferGeometry(), a = {}; g.setAttribute('position', flat.attributes.position); g.setIndex(flat.index); for (const [k, size] of names) { a[k] = new Float32Array(n * size); g.setAttribute(k, new T.InstancedBufferAttribute(a[k], size).setUsage(T.DynamicDrawUsage)); } g.instanceCount = 0; const mesh = add(g, paint(U({}), ...shader), order); return { a, mesh, show(k) { g.instanceCount = k; mesh.visible = k > 0; if (k) for (const [name] of names) g.attributes[name].needsUpdate = true; } }; };
  const bits = pack(MANY, [['spot', 3], ['fly', 3], ['tint', 3], ['kind', 4]], BITS, 6), marks = pack(48, [['spot', 3], ['tint', 3], ['form', 4]], MARKS, 9), live = []; let count = 0;
  const bit = (kind, p, v, size, life, color, more) => { if (live.length >= MANY) live.shift(); live.push({ kind, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, life, t: 0, c: color, seed: Math.random(), g: kind === 2 ? -.6 : kind === 0 ? 16 : 24, drag: kind === 2 ? 3.2 : kind === 0 ? 2.2 : .8, floor: .02, ...more }); };
  const mark = (p, form, size, turn, alpha, color) => { if (count >= 48 || alpha <= .004) return; const { spot, tint, form: f } = marks.a; spot.set([p.x, p.y, p.z], count * 3); tint.set(color, count * 3); f.set([size, turn, form, alpha], count * 4); count++; };
  // Вспышки, которые живут сами: { p, form, size, life, color, turn, grow }
  const flares = [], flare = (p, form, size, life, color, more) => flares.push({ p: V(p.x, p.y, p.z), form, size, life, t: 0, color, turn: Math.random() * 3, grow: 1, ...more });
  const GOLDEN = [1, .80, .32], WARM = [1, .66, .18], RED = [1, .28, .14], WHITE = [1, .97, .86], DUST = [.80, .76, .70], SPIT = [.80, .92, 1];
  function bitsMove(dt) {
    const { spot, fly, tint, kind } = bits.a; let n = 0; for (let i = live.length - 1; i >= 0; i--) { const b = live[i]; b.t += dt; if (b.t >= b.life) { live.splice(i, 1); continue; } const k = exp(-b.drag * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const low = b.floor + (b.kind === 2 ? b.size * .6 : .01); if (b.y < low) { b.y = low; if (b.kind === 2) b.vy = 0; else { b.vy *= b.vy < -1.5 ? -.38 : 0; b.vx *= .6; b.vz *= .6; } } }
    for (const b of live) { const age = b.t / b.life; spot.set([b.x, b.y, b.z], n * 3); fly.set([b.vx, b.vy, b.vz], n * 3); tint.set(b.c, n * 3); kind.set([b.size * (b.kind === 2 ? .45 + 1.1 * (1 - (1 - age) ** 2) : b.kind === 0 ? 1 - .5 * age : 1), age, b.kind, b.seed], n * 4); n++; } bits.show(n);
  }
  const any = (s = 1) => (Math.random() * 2 - 1) * s, spray = (n, p, dir, spread, v0, v1, fn) => { for (let i = 0; i < n; i++) { const v = mix(v0, v1, Math.random() ** 1.6); fn(p, D.set(dir.x + any(spread), dir.y + any(spread), dir.z + any(spread)).normalize().multiplyScalar(v)); } };
  const sparks = (n, p, dir, { spread = .8, fast = 11, size = .016, color = WARM, floor = .02 } = {}) => spray(n, p, dir, spread, 2, fast, (p, v) => bit(0, p, v, size * (.7 + Math.random() * .8), .22 + Math.random() * .34, color, { floor })), chips = (n, p, dir, color, { spread = .9, fast = 6, size = .05, floor = .02 } = {}) => spray(n, p, dir, spread, 1.5, fast, (p, v) => bit(1, p, v, size * (.5 + Math.random()), .5 + Math.random() * .5, color.map(c => c * (.7 + Math.random() * .45)), { floor })), dust = (n, p, wide, { size = .22, color = DUST, fast = 1.6, up = .5, life = .7, floor = .02 } = {}) => { for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, r = Math.sqrt(Math.random()) * wide; bit(2, D.set(p.x + cos(a) * r, p.y + Math.random() * .1, p.z + sin(a) * r), C.set(cos(a) * fast * Math.random(), up * Math.random(), sin(a) * fast * Math.random()), size * (.6 + Math.random() * .7), life * (.7 + Math.random() * .6), color, { floor }); } };

  /* ---------- всё, что есть у одного седого ---------- */
  const shape = toothShape();
  function make() {
    const u = U({ hot: 0, red: 0, sweep: -9 }), tooth = add(shape, golden(u), 0); tooth.castShadow = true;
    const jaws = makeJaws(camera, level); scene.add(jaws.mesh); all.push(jaws.mesh);
    const cord = (n, fade = 1) => ribbon(n, paint(U({ thick: CORD, wide: WIDE, strain: 0, light: 0, fade, pulse: [V(0, 0, 1), V(0, 0, 1), V(0, 0, 1)] }), BAND, THREAD), 5);
    return { tooth, u, line: cord(56), tail: cord(18), dots: ribbon(30, paint(U({ thick: .052, wide: 1, fade: 0 }), BAND, DOTS, { depthTest: false }), 7), trail: ribbon(30, paint(U({ thick: .13, wide: 1, power: 0, red: 0 }), BAND, TRAIL), 6), jaws,
      wake: air ? ribbon(26, paint({ ...U({ wide: .36, reach: 1.6, power: 0, core: .85, tint: new T.Color(1, .82, .45) }), ...air.uniforms }, ...AIR), 1, air.scene) : null, rush: air ? ribbon(26, paint({ ...U({ wide: .62, reach: 2.6, power: 0, core: 0, tint: new T.Color(.85, .95, 1) }), ...air.uniforms }, ...AIR), 1, air.scene) : null,
      way: past(.17), body: past(.26), pos: V(), axis: V(0, 1, 0), spin: 0, turn: 0, size: .16, state: null, spark: null, tugs: 0, flash: 0, wind: 0, coil: 0, coilV: 0, hum: 0, hums: 0, pulses: [], stuffed: 0, power: 0, stars: 0, hand: V(), rope: null, drill: 0, sweep: 9, seen: false };
  }
  const men = new Map(), ready = make();

  // Свободный конец нитки: висит из кулака (или до рта, если движения сказали, где рот)
  const LINKS = 9, LINK = .058;
  // skin: движения выталкивают нитку из головы и рубашки, тогда она огибает щёку. tied: где держится во рту, slack: во сколько раз длиннее прямой
  function tail(m, hand, mouth, dt, skin = null, tied = null, slack = 1.16) {
    const r = m.rope ??= Array.from({ length: LINKS }, (_, i) => ({ x: hand.x, y: hand.y - i * LINK, z: hand.z, a: hand.x, b: hand.y - i * LINK, c: hand.z })); if (hypot(r[0].x - hand.x, r[0].y - hand.y, r[0].z - hand.z) > 3) { m.rope = null; return tail(m, hand, mouth, dt, skin, tied, slack); }
    // До рта нитка короткая: длина чуть больше расстояния, и едет вся вместе с кулаком, иначе складывается гармошкой
    const link = mouth ? min(LINK, max(.01, hypot(mouth.x - hand.x, mouth.y - hand.y, mouth.z - hand.z) * slack / (LINKS - 1))) : LINK, go = mouth ? 1 : .6, dx = (hand.x - r[0].x) * go, dy = (hand.y - r[0].y) * go, dz = (hand.z - r[0].z) * go; for (const q of r) { q.x += dx; q.y += dy; q.z += dz; q.a += dx; q.b += dy; q.c += dz; }
    const steps = max(1, ceil(dt * 120)), h = dt / steps; if (dt) for (let s = 0; s < steps; s++) { for (const q of r) { const vx = (q.x - q.a) * .985, vy = (q.y - q.b) * .985, vz = (q.z - q.c) * .985; q.a = q.x; q.b = q.y; q.c = q.z; q.x += vx; q.y += vy - 22 * h * h; q.z += vz; } Object.assign(r[0], hand); if (mouth) Object.assign(r[LINKS - 1], { x: mouth.x, y: mouth.y, z: mouth.z });
      for (let n = 0; n < 6; n++) for (let i = 1; i < LINKS; i++) { const p = r[i - 1], q = r[i], x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, d = hypot(x, y, z) || 1, k = (d - link) / d; const a = i === 1 ? 0 : .5, b = i === LINKS - 1 && mouth ? 0 : 1 - a; p.x += x * k * a; p.y += y * k * a; p.z += z * k * a; q.x -= x * k * b; q.y -= y * k * b; q.z -= z * k * b; }
      if (mouth) for (let n = 0; n < 2; n++) for (let i = 1; i < LINKS - 1; i++) { const p = r[i - 1], q = r[i], t = r[i + 1]; q.x += ((p.x + t.x) / 2 - q.x) * .3; q.y += ((p.y + t.y) / 2 - q.y) * .3; q.z += ((p.z + t.z) / 2 - q.z) * .3; }
      if (mouth && skin) for (let i = 1; i < LINKS - 1; i++) skin(r[i]); }
    const { pts, n } = m.tail, line = tied ? [...r, tied] : r, last = line.length - 1; for (let i = 0; i <= n; i++) { const t = i / n * last, k = min(last - 1, floor(t)), f = t - k, a = line[max(0, k - 1)], b = line[k], c = line[k + 1], d = line[min(last, k + 2)]; ['x', 'y', 'z'].forEach((w, j) => { pts[i * 3 + j] = .5 * (2 * b[w] + (c[w] - a[w]) * f + (2 * a[w] - 5 * b[w] + 4 * c[w] - d[w]) * f * f + (3 * b[w] - a[w] - 3 * c[w] + d[w]) * f * f * f); }); } m.tail.set(); m.tail.mesh.visible = true;
  }
  // Нитка от кулака к зубу: провисает, вьётся после броска, дрожит после рывка, ложится на край. fist: кулак впереди, если нитка перекинута через плечо
  function thread(m, from, to, z, slack, fist = null) {
    const { pts, n } = m.line, mid = z.bend ? E.set(z.bend.x, z.bend.y, -z.bend.z) : null, legs = mid ? [[from, mid], [mid, to]] : [[from, to]]; if (fist) legs.unshift([fist, from]); const lens = legs.map(([a, b]) => a.distanceTo(b)), sum = lens.reduce((a, b) => a + b, 0) || 1, wave = calm() ? 0 : 1; let done = 0, i = 0;
    legs.forEach(([a, b], k) => { const L = lens[k], part = L / sum, dir = A.subVectors(b, a).multiplyScalar(1 / (L || 1)), side = B.crossVectors(dir, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const top = C.crossVectors(side, dir), end = k === legs.length - 1 ? n : Math.round(n * (done + part)), drop = min(2.4, sqrt(max(0, .375 * L * slack * part))) * (1 - z.taut);
      for (; i <= end; i++) { const s = clamp((i / n - done) / (part || 1)), all = i / n, bow = sin(PI * s), p = all * sum, coil = m.coil * sin(PI * clamp(all) ** .72) * min(1, sum * .3), w = p * 2.6 - m.wind, shiver = m.hum * bow * sin(m.hums * 70) + z.strain ** 2 * .022 * bow * sin(m.hums * 160 + p * 5), x = coil * cos(w), y = coil * sin(w) + shiver * wave - drop * bow * (abs(dir.y) > .9 ? 0 : 1);
        const g = z.gust, push = z.state === 'hang' ? g.k * .22 * bow : 0; pts[i * 3] = mix(a.x, b.x, s) + side.x * x + top.x * y + g.x * push; pts[i * 3 + 1] = max(.03, mix(a.y, b.y, s) + side.y * x + top.y * y); pts[i * 3 + 2] = mix(a.z, b.z, s) + side.z * x + top.z * y - g.z * push; } done += part; });
    m.line.set(); m.line.mesh.visible = true;
  }
  const pulse = (m, from, to, power, fast = 1) => { if (m.pulses.length > 2) m.pulses.shift(); m.pulses.push({ from, to, power, fast, t: 0 }); };

  /* ---------- один седой ---------- */
  // mine === false: седой соседа по экрану. Его прицел, пунктир и размытие скорости видит только он
  function one(m, o, ded, bot, dt, mine = true) {
    const z = o.tooth, was = m.state, lens = air?.lens, own = ded?.userData.tooth, F = V(o.fx, 0, -o.fz), ago = m.hidden; for (const q of [m.tooth, m.line.mesh, m.tail.mesh, m.dots.mesh]) q.visible = false; m.state = z?.state ?? null; const sight = mine ? m.jaws.draw(o, bot, dt, head(ded, o, A, 2.6, .1)) : m.jaws.hide();
    m.way.old(dt); m.body.old(dt); m.hum *= exp(-dt * 6.5); m.hums += dt; m.flash *= exp(-dt * 13); m.u.hot.value *= exp(-dt * 13); m.u.red.value *= exp(-dt * 4); if (m.stars > 0) m.stars -= dt;
    // Седой летит на нитке и с неё: воздух за ним размазывается
    // А за тем, что рывком летит к нему, тоже
    const quick = hypot(o.vx, o.vy, o.vz), T1 = z?.state === 'pull' && z.speed > 2 ? z.target : null, cargo = T1 && (T1.kind === 'mate' ? { x: T1.o.x, y: T1.o.y + .6, z: -T1.o.z } : { x: T1.t.p.x, y: T1.t.p.y, z: -T1.t.p.z }), swing = !cargo && (o.hang || o.sail != null), k = cargo ? clamp((z.speed - 3) / 6) * .8 : swing && !o.dead ? clamp((quick - 6.5) / 9) : 0; if (!cargo !== !m.cargo) m.body.clear(); m.cargo = cargo; m.power += (k - m.power) * ease(dt, k > m.power ? 12 : 5); if (cargo && dt) m.body.push(cargo); else if (swing && dt) m.body.push({ x: o.x, y: o.y + .55, z: -o.z }); if (m.rush) { const see = m.power > .03 && !calm() ? m.body.arc(m.rush) : 0, on = m.power * see > .02; m.rush.mesh.visible = on; if (on) { m.rush.u.power.value = m.power * see; air.want = true; if (!cargo && mine) lens?.rush(clamp((quick - 10) / 16) * .38, o.x, o.y + .6, o.z); } }
    if (!z) { if (was === 'in' && !o.dead) { const p = head(ded, o, A, .7, 3); flare(p, 0, .42, .34, WHITE, { turn: .4 }); } if (m.rope) m.rope = null; m.way.clear(); m.pulses.length = 0; m.coil = m.hum = 0; m.spark = null; m.tugs = m.flash = 0; m.size = .16; m.lit = 0; trail(m, 0); return; }
    const s = z.state, fresh = s !== was, hand = own?.hand ? m.hand.copy(own.hand) : s === 'hang' || s === 'zip' ? toward(m.hand.set(o.x, o.y + ZUB.hold, -o.z), z, .2) : m.hand.set(o.x, o.y + (o.low ? .45 : .86), -o.z).addScaledVector(F, .3), at = B.set(z.x, z.y, -z.z), led = own && (s === 'out' || s === 'aim' || s === 'in' || s === 'ouch');

    /* что только что случилось */
    if (z.spark && z.spark !== m.spark) { m.spark = z.spark; bite(m, o, z, s === 'back'); } if (s === 'fly' && fresh) { m.coil = .34; m.coilV = 0; m.way.clear(); pulse(m, 0, 1, .8, 1.4); }
    if (was === 'out' && s !== 'out') { const p = own?.mouth ?? head(ded, o, A, .7, 2.9); flare(p, 0, .5, .3, WHITE, { turn: .3, stick: m }); flare(p, 4, .3, .22, GOLDEN, { grow: 2.4 }); spray(9, p, V(F.x, .5, F.z), .7, 1, 4.5, (p, v) => bit(3, p, v, .014 + Math.random() * .014, .5, SPIT, { floor: .02 })); m.sweep = -.7; }
    if (fresh && s === 'back' && z.snap) { m.hum = .16; m.coil = .16; m.u.red.value = 1; const p = at; flare(p, 3, .62, .16, RED); flare(p, 2, 1.5, .3, RED); sparks(16, p, V(0, .6, 0).addScaledVector(A.subVectors(hand, p).normalize(), 1), { color: RED, fast: 9 }); lens?.hit(z.x, z.y, z.z, .5, { reach: 3.4, width: .8 }); } else if (fresh && s === 'back') { m.coil = max(m.coil, .12); m.hum = .05; }
    if (fresh && s === 'ouch') { m.stars = z.full; const p = head(ded, o, A, 3.4, 2.7); flare(p, 3, .85, .2, GOLDEN); flare(p, 4, .5, .26, WHITE, { grow: 2.6 }); lens?.hit(o.x, o.y + 1, o.z, .8, { reach: 4.5, width: 1 }); }
    if (z.tugs !== m.tugs) { if (z.tugs) yank(m, o, z, hand, at, F); m.tugs = z.tugs; } if (z.gust.k > m.lastGust + .05) { m.hum = max(m.hum, .10 * z.gust.k + .03); pulse(m, 0, 1, z.gust.k, 1.4); } m.lastGust = z.gust.k; if (was === 'hang' && s === 'back') { flare(hand, 4, .3, .25, WHITE, { grow: 2.5 }); m.hum = .12; }

    /* где зуб и как повёрнут */
    let show = s !== 'out', size = .16; const seen = own?.show; if (led) { at.copy(own.at ?? at); show = seen !== false; size = (own.size ?? 1.6) * .1; } else if (s === 'aim') { m.turn += dt * 15; at.copy(hand).addScaledVector(F, cos(m.turn) * .36).addScaledVector(UP, sin(m.turn) * .36); size = .2; } else if (s === 'in') { const k = clamp(z.time / z.full); at.copy(hand).lerp(head(ded, o, A, .7, 2.9), k * k); size = mix(.2, .12, k); } else if (s === 'ouch') at.copy(hand).add(A.set(sin(m.hums * 9) * .1, -.28, cos(m.hums * 7) * .1)); else size = .3;
    m.size += (size - m.size) * ease(dt, s === 'fly' ? 30 : 16); const held = s === 'pull' || s === 'zip' || s === 'hang', goal = A.copy(at).sub(z.bend && held ? E.set(z.bend.x, z.bend.y, -z.bend.z) : hand); if (s === 'fly') goal.subVectors(at, m.pos).lengthSq() > 1e-4 || goal.copy(m.axis); if (goal.lengthSq() > 1e-6) m.axis.lerp(goal.normalize(), fresh && s === 'fly' ? 1 : ease(dt, s === 'back' ? 12 : 30)).normalize();
    m.drill = s === 'fly' ? 44 : held ? m.drill * exp(-dt * 11) : s === 'back' ? 16 : 0; m.spin += m.drill * dt; if (held) at.addScaledVector(m.axis, -m.size * .27); else if (s === 'fly') at.addScaledVector(m.axis, -m.size * .2); m.pos.copy(at);
    if (held && m.drill > 9 && dt) { const p = E.copy(at).addScaledVector(m.axis, m.size * .3); sparks(3, p, D.copy(m.axis).negate().clone(), { spread: 1.1, fast: 10 }); }
    m.sweep += dt * 2.4; if (m.sweep > 5) m.sweep = -.9; m.u.sweep.value = m.sweep; m.tooth.visible = show; m.tooth.position.copy(at); m.tooth.quaternion.setFromUnitVectors(UP, m.axis).multiply(Q.setFromAxisAngle(UP, m.spin)); m.tooth.scale.setScalar(m.size); if (s === 'aim' && m.sweep > -.05 && m.sweep - dt * 2.4 <= -.05) flare(at, 0, .34, .3, WHITE, { stick: m });

    /* нитка */
    if (s === 'fly') m.coil *= exp(-dt * 1.5); else { m.coilV += (-m.coil * 900 - m.coilV * 26) * dt; m.coil += m.coilV * dt; if (s === 'back' && !z.snap) m.coil = max(m.coil, .10 * clamp(at.distanceTo(hand) * .3)); if (abs(m.coil) > .5) m.coil = m.coilV = 0; } m.wind += dt * (s === 'back' ? 26 : 34);
    const lu = m.line.u, root = C.copy(at).addScaledVector(m.axis, -m.size * .12), far = root.distanceTo(hand); lu.strain.value = z.strain; m.lit = mix(m.lit ?? 0, z.taut * .10 + z.effort * .16 + z.strain * .55 * (.8 + .2 * sin(m.hums * 19)) + (s === 'fly' ? .35 : 0) + m.power * .25, ease(dt, 14)); lu.light.value = m.lit + m.flash * .6; lu.thick.value = CORD * (1 + m.flash * .7);
    for (let i = m.pulses.length - 1; i >= 0; i--) { const p = m.pulses[i]; p.t += dt * p.fast * 16 / max(2, far); if (p.t > 1.1) m.pulses.splice(i, 1); } lu.pulse.value.forEach((v, i) => { const p = m.pulses[i]; if (p) v.set(mix(p.from, p.to, p.t), p.power * (1 - .5 * p.t), clamp(.35 / max(.5, far), .02, .3)); else v.set(0, 0, 1); });
    if (show) thread(m, hand, root.clone(), z, s === 'pull' ? max(0, z.len - far) : s === 'back' ? far * .10 : s === 'aim' || led ? .06 : 0, own?.fist ?? null); if (show && (s !== 'in' || !own)) tail(m, own?.fist ?? hand, own?.lip ?? own?.mouth ?? null, dt, own?.skin, own?.tied, own?.slack); else m.rope = null;

    /* шлейф */
    if (dt && (s === 'fly' || s === 'back' || s === 'aim' && show || held && m.way.long > .1)) m.way.push(m.pos); trail(m, s === 'fly' ? 1 : s === 'back' ? z.snap ? 1 : .55 : s === 'aim' ? .28 : .7, s === 'back' && z.snap ? 1 : 0, z);

    /* пунктир к прицелу: та же дуга, по которой полетит */
    { const d = m.dots, aim = sight && s === 'aim'; d.u.fade.value += ((aim ? z.cross.target ? .85 : .5 : 0) - d.u.fade.value) * ease(dt, 12); if (sight && d.u.fade.value > .03 && (s === 'aim' || s === 'out')) { const a = hand, b = sight.at, l = a.distanceTo(b), up = z.cross.target ? min(.7, l * .05) : 0, end = clamp(1 - sight.wide * 1.08 / l, .08, 1), { pts, n } = d; for (let i = 0; i <= n; i++) { const q = i / n * end; pts[i * 3] = mix(a.x, b.x, q); pts[i * 3 + 1] = mix(a.y, b.y, q) + sin(PI * q) * up; pts[i * 3 + 2] = mix(a.z, b.z, q); } d.set(); d.mesh.visible = true; } }

    /* тяжёлое скребёт по полу */
    if (s === 'pull' && z.target?.kind === 'thing' && z.heavy > 40 && z.speed > .5 && dt && (m.stuffed += dt * z.speed) > .32) { m.stuffed = 0; const t = z.target.t, low = t.p.y - (t.size ? t.size[1] / 2 : t.r ?? .4); if (low < .3 + (o.stood ?? 0)) dust(2, A.set(t.p.x, max(.03, low + .05), -t.p.z), (t.reach ?? .6) * .7, { size: .16, floor: max(0, low) }); }
    if (m.stars > 0) stars(m, o, ded, z);
  }
  const toward = (p, z, d) => { const x = z.x - p.x, y = z.y - p.y, q = -z.z - p.z, l = hypot(x, y, q) || 1; return p.set(p.x + x / l * d, p.y + y / l * d, p.z + q / l * d); };
  // Точка на голове, в единицах модели от шеи. Без костей: примерно там же
  const head = (ded, o, out, y, z) => { const h = ded?.userData.bones?.head; if (!h) return out.set(o.x + o.fx * z * .1, o.y + .67 + y * .1, -o.z - o.fz * z * .1); h.updateWorldMatrix(true, false); return out.set(0, y, z).applyMatrix4(h.matrixWorld); };
  function trail(m, power, red = 0) { const on = power > 0 && m.way.long > .15 && m.way.lay(m.trail); m.trail.mesh.visible = !!on; if (on) { m.trail.u.power.value = power * clamp(m.way.long * .8); m.trail.u.red.value = red; } const strong = on && power > .5 && !calm(); if (m.wake) { m.wake.mesh.visible = !!strong && m.way.lay(m.wake); if (m.wake.mesh.visible) { m.wake.u.power.value = power * .9; air.want = true; } } }
  function stars(m, o, ded, z) { const c = head(ded, o, E, 5.6, 0).clone(), k = clamp(m.stars * 5) * clamp((z.full - m.stars) * 9); for (let i = 0; i < 5; i++) { const a = m.hums * 6.2 + i / 5 * 2 * PI; mark(A.set(c.x + cos(a) * .40, c.y + .06 + sin(a * 2 + 1) * .05, c.z + sin(a) * .40), 1, .105 * k * (1 + .12 * sin(a)), a * .7, k, i % 2 ? GOLDEN : WHITE); } }
  // Смахнул вниз: рывок. Всё в том же кадре: нитка вспыхивает целиком и дрожит, у зуба искры, из-под пяток пыль туда, куда упёрся
  function yank(m, o, z, hand, at, F) {
    const p = V(at.x, at.y, at.z), T0 = z.target, t = T0?.kind === 'thing' ? T0.t : null, hung = z.state !== 'pull', back = V(hand.x - p.x, hand.y - p.y, hand.z - p.z).normalize(), close = clamp(1.5 - camera.position.distanceTo(p) / 26); m.flash = 1; m.hum = max(m.hum, .12); m.hums = .0224; m.coil *= .3; m.u.hot.value = .8; pulse(m, 0, 1, 1.3, 4);
    flare(p, 0, .55, .15, WHITE, { turn: .6 }); flare(p, 2, .7, .18, WARM); sparks(9, p, back, { spread: .7, fast: 9 }); if (!calm()) air?.lens?.hit(z.x, z.y, z.z, .2 * close, { reach: 1.7, width: .45 });
    if (hung) { const h = hooks.find(h => h.c === T0?.hook); if (h) { h.jolt += 4; h.lit = 1.3; } m.power = max(m.power, .6); return; } // на крюке: кольцо дёрнулось, воздух под дедом размазался
    if (o.ground) { const low = max(0, o.y); dust(7, A.set(o.x + F.x * .22, o.y + .05, -o.z + F.z * .22), .2, { size: .2, fast: 2.6, up: .9, life: .55, floor: low }); }
    if (t && z.heavy > 40) { const low = max(0, t.p.y - (t.size ? t.size[1] / 2 : t.r ?? .4)); dust(5, A.set(t.p.x + back.x * (t.reach ?? .6) * .6, low + .05, -t.p.z + back.z * (t.reach ?? .6) * .6), (t.reach ?? .6) * .6, { size: .18, fast: 1.8, floor: low }); chips(4, p, back, ink(LOOK[t.look] ?? '#e7ded0'), { size: .035, fast: 5 }); }
  }
  // Вгрызся: вспышка, искры, крошка того, во что попал
  function bite(m, o, z, missed) {
    const p = V(z.spark.x, z.spark.y, -z.spark.z), out = V(-z.spark.u.x, -z.spark.u.y, z.spark.u.z), T0 = missed ? null : z.target, t = T0?.kind === 'thing' ? T0.t : null, close = clamp(1.5 - camera.position.distanceTo(p) / 26); m.u.hot.value = missed ? .3 : .9; m.hum = missed ? .05 : .17; if (!missed) { m.coil *= .5; pulse(m, 1, 0, 1, 2); }
    flare(p, 0, missed ? .5 : 1.05, .2, WHITE, { turn: .6 }); flare(p, 2, missed ? .5 : 1.1, .22, WARM); if (!missed) flare(p, 4, .32, .26, GOLDEN, { grow: 2.8 }); sparks(missed ? 9 : 26, p, out, { fast: missed ? 6 : 12 }); air?.lens?.hit(z.spark.x, z.spark.y, z.spark.z, (missed ? .12 : .42) * close, { reach: missed ? 1.4 : 3, width: .55 });
    if (T0?.kind === 'mate') chips(12, p, out, ink('#7b8a55'), { size: .045 }); else if (t) chips(t.look === 'iron' ? 4 : 13, p, out, ink(LOOK[t.look] ?? '#e7ded0'), { size: t.look === 'iron' ? .025 : .05 }); else if (missed) chips(7, p, out, ink('#93a4b5'), { size: .035 }); if (T0?.kind === 'hook') { const h = hooks.find(h => h.c === T0.hook); if (h) { h.jolt += 7; h.lit = 1.6; } }
  }

  /* ---------- кольца ---------- */
  // Крюк: большое золотое кольцо на цепи. Повис: кольцо тянется к нему, цепь за кольцом
  const RING = .34; let hooks = [], rings = null, chain = null, eyes = null, tabs = [], bridge = null; const known = new Map(), about = t => known.get(t) ?? known.set(t, { lit: 0, went: 0, popped: false }).get(t); const LINKED = .155; // about: что эта картинка помнит о кольце на предмете. Картинок на двоих две
  function build() { // локация уже известна. Зовётся один раз
    hooks = (level.hooks ?? []).map(c => { const up = min(9, free(level.solids, c.x, c.y + RING * 2 + .05, c.z, 0, 1, 0, 9, 0)), links = up >= 9 ? 0 : max(1, Math.round(up / LINKED)); return { c, up, links, lean: V(0, 1, 0), speed: V(), jolt: 0, lit: 0, blink: Math.random() * 3, swing: 0 }; });
    if (hooks.length) { const g = new T.TorusGeometry(RING, .058, 12, 40), cap = new T.TorusGeometry(.085, .034, 8, 16); cap.rotateY(PI / 2); cap.translate(0, RING + .1, 0); g.translate(0, 0, 0); const both = glued([[g, 0], [cap, 0]]); both.setAttribute('glow', new T.InstancedBufferAttribute(new Float32Array(hooks.length), 1).setUsage(T.DynamicDrawUsage)); rings = new T.InstancedMesh(both, golden(U({ hot: 0, red: 0, sweep: -9 })), hooks.length); rings.castShadow = true;
      const link = new T.TorusGeometry(.062, .021, 7, 14); link.scale(1, 1.62, 1); const n = hooks.reduce((s, h) => s + h.links, 0); chain = new T.InstancedMesh(link, new T.MeshPhongMaterial({ color: '#59636f', specular: '#8d99a8', shininess: 40 }), max(1, n)); chain.castShadow = true; for (const x of [rings, chain]) { x.frustumCulled = false; scene.add(x); } farMany(rings, put => { for (const { c } of hooks) put(c.x, c.y + RING, -c.z, RING * 2.6); }); farMany(chain, put => { for (const { c, up, links } of hooks) if (links) put(c.x, c.y + RING * 2 + up / 2, -c.z, up / 2 + RING * 2); }); if (!n) chain.visible = false; }
    tabs = (level.things?.list ?? []).filter(t => t.ring); if (tabs.length) { const g = new T.TorusGeometry(.115, .028, 9, 24), plate = new T.CylinderGeometry(.085, .10, .035, 18); plate.rotateX(PI / 2); plate.translate(0, .10, -.115); g.rotateY(PI / 2); g.translate(0, 0, 0); const both = glued([[g, 0], [plate, 0]]); both.setAttribute('glow', new T.InstancedBufferAttribute(new Float32Array(tabs.length), 1).setUsage(T.DynamicDrawUsage)); eyes = new T.InstancedMesh(both, golden(U({ hot: 0, red: 0, sweep: -9 })), tabs.length); eyes.frustumCulled = false; eyes.castShadow = true; scene.add(eyes); }
    const b = (level.moving ?? []).find(m => m.kind === 'roll'); if (b) bridge = makePlanks(b);
  }
  function ringing(list, dt) {
    if (rings) { const glow = rings.geometry.attributes.glow; let n = 0; hooks.forEach((h, i) => { const { c } = h, p = A.set(c.x, c.y, -c.z), near = camera.position.distanceTo(p); let want = 0, tilt = null; for (const { hero: o } of list) { const z = o.kind === 0 && !o.dead ? o.tooth : null; if (!z) continue; const on = (z.state === 'zip' || z.state === 'hang') && z.target?.hook === c; if (on) { want = max(want, .35); tilt = B.set(o.x - c.x, o.y + ZUB.hold - c.y, c.z - o.z).normalize().negate(); } else if (z.aim?.hook === c) want = 1; else if ((z.state === 'out' || z.state === 'aim') && hypot(o.x - c.x, o.y - c.y, o.z - c.z) < ZUB.hook + .5) want = max(want, .45); }
        // Пружина: кольцо догоняет нитку, а от укуса дёргается
        const goal = tilt ? tilt.lerp(UP, .5).normalize() : UP; h.jolt *= exp(-dt * 7); if (dt) { for (const k of ['x', 'z']) { h.speed[k] += ((goal[k] - h.lean[k]) * 190 - h.speed[k] * 9 + (h.jolt > .1 ? sin(time.value * 90 + i) * h.jolt * 12 : 0)) * dt; h.lean[k] = clamp(h.lean[k] + h.speed[k] * dt, -.7, .7); } h.lean.y = sqrt(max(.2, 1 - h.lean.x ** 2 - h.lean.z ** 2)); }
        h.lit += (want * (1 + .22 * sin(time.value * 7)) - h.lit) * ease(dt, 9); glow.setX(i, h.lit); const side = B.crossVectors(h.lean, V(1, 0, 0)).normalize(), face = C.crossVectors(side, h.lean); M.makeBasis(side, h.lean, face); Q.setFromRotationMatrix(M); D.copy(p).addScaledVector(h.lean, RING); rings.setMatrixAt(i, M.compose(D, Q, ONE)); // плоскостью к тому, кто летит вдоль x
        if (h.lit > .3) mark(D, 2, RING * 3.4, 0, h.lit * .20, WARM); h.blink -= dt; if (h.blink < 0 && near < 34) { h.blink = 2.4 + Math.random() * 2.5; flare(E.copy(D).addScaledVector(side, RING * .7).addScaledVector(h.lean, RING * .7), 0, .4, .4, WHITE, { turn: .3 }); }
        const from = E.copy(D).addScaledVector(h.lean, RING + .18), top = B.set(c.x, c.y + RING * 2 + .05 + h.up, -c.z), len = from.distanceTo(top); for (let k = 0; k < h.links; k++) { const s = (k + .5) / h.links, bow = sin(PI * s) * len * .04; C.lerpVectors(from, top, s); C.x += h.lean.x * bow; C.z += h.lean.z * bow; D.subVectors(top, from).normalize(); Q.setFromUnitVectors(UP, D); M.makeRotationY(k % 2 * PI / 2 + i); chain.setMatrixAt(n++, M.premultiply(new T.Matrix4().makeRotationFromQuaternion(Q)).setPosition(C)); } }); glow.needsUpdate = rings.instanceMatrix.needsUpdate = chain.instanceMatrix.needsUpdate = true; }
    if (eyes) { const glow = eyes.geometry.attributes.glow; tabs.forEach((t, i) => { let want = 0; for (const { hero: o } of list) { const z = o.kind === 0 ? o.tooth : null; if (z && (z.aim?.t === t || z.target?.t === t)) want = 1; else if (z && (z.state === 'aim' || z.state === 'out')) want = max(want, .4); } const a = about(t); a.lit = mix(a.lit, want, ease(dt, 10)); glow.setX(i, a.lit); if (!t.body || t.fly) { eyes.setMatrixAt(i, NIL); return; }
        const r = t.ring, k = r.map(abs).indexOf(max(...r.map(abs))), out = A.set(0, 0, 0).setComponent(k, Math.sign(r[k])); out.z *= -1; const q = Q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); out.applyQuaternion(q); const up = B.set(0, 1, 0).applyQuaternion(q), side = C.crossVectors(up, out).normalize(); M.makeBasis(side, up, out); D.set(r[0], r[1], -r[2]).applyQuaternion(q).add(E.set(t.p.x, t.p.y, -t.p.z)).addScaledVector(up, -.09).addScaledVector(out, -.01); eyes.setMatrixAt(i, M.setPosition(D)); if (a.lit > .3) mark(D, 2, .42, 0, a.lit * .22, WARM);
      }); glow.needsUpdate = eyes.instanceMatrix.needsUpdate = true; }
    // Клин: с каждым рывком крошка, а выскочил: хлопок
    for (const t of tabs) if (t.plug) { const p = t.plug, a = about(t), q = A.set(t.p.x, t.p.y, -t.p.z), out = V(p.way[0], .5, -p.way[2]); if (p.go > a.went + .01 && !p.loose) { chips(10, q, out, ink('#c9a070')); dust(6, q, .4); } if (p.loose && !a.popped) { chips(26, q, out, ink('#c9a070'), { fast: 9 }); dust(14, q, .6, { size: .34, fast: 3 }); flare(q, 3, 1, .2, GOLDEN); flare(q, 4, .5, .3, WHITE, { grow: 3 }); air?.lens?.hit(t.p.x, t.p.y, t.p.z, .7, { reach: 5, width: .9 }); } a.went = p.go ?? 0; a.popped = !!p.loose; }
  }

  /* ---------- мост ---------- */
  // Полубрёвна на двух верёвках. Скатаны в рулон, катятся и ложатся по одному
  function makePlanks(b) {
    const n = Math.round(b.len / b.plank), wide = b.z1 - b.z0, log = new T.CylinderGeometry(1, 1, wide + .24, 14, 1, false); log.rotateX(PI / 2); log.scale(b.plank * .47, .115, 1); const rope = z => { const g = new T.BoxGeometry(b.plank * 1.04, .05, .07); g.translate(0, .115, z); return g; }, g = glued([[log, 0], [rope(-wide / 2 + .22), 1], [rope(wide / 2 - .22), 1]]);
    const mat = new T.MeshLambertMaterial({ color: '#ffffff' }); mat.onBeforeCompile = s => { s.vertexShader = `attribute float ink; varying vec3 vP; varying float vK;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vK = ink;'); s.fragmentShader = `varying vec3 vP; varying float vK; ${NOISE}\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      float end = smoothstep(${(wide / 2 + .1).toFixed(2)}, ${(wide / 2 + .115).toFixed(2)}, abs(vP.z)), grain = noise(vec2(vP.x * 26., vP.z * 1.6)) * .6 + noise(vec2(vP.x * 60., vP.z * 3.)) * .4, ring = .5 + .5 * sin(length(vP.xy * vec2(1., 3.)) * 70.); vec3 wood = diffuseColor.rgb * mix(.62 + .55 * grain, .95 + .25 * ring, end), yarn = vec3(.80, .66, .42) * (.65 + .35 * smoothstep(.1, .5, abs(fract(vP.x * 12. + vP.z * 5.) - .5))); diffuseColor.rgb = mix(wood, yarn, vK);`); };
    const mesh = new T.InstancedMesh(g, mat, n), post = new T.InstancedMesh(new T.CylinderGeometry(.085, .10, 1.05, 12), new T.MeshLambertMaterial({ color: '#8a5a2c' }), 4); for (const x of [mesh, post]) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; scene.add(x); } const tone = new T.Color(); for (let i = 0; i < n; i++) mesh.setColorAt(i, tone.setHSL(.075 + .012 * sin(i * 7.3), .50, .36 + .05 * sin(i * 3.7) + .03 * sin(i * 11.1)));
    [[b.x0 - .55, b.z0 - .1], [b.x0 - .55, b.z1 + .1], [b.x1 + .12, b.z0 - .1], [b.x1 + .12, b.z1 + .1]].forEach(([x, z], i) => post.setMatrixAt(i, M.makeTranslation(x, .5, -z))); return { b, mesh, n, s: -1, shake: 0, wave: 0 };
  }
  function rolling(dt) {
    const { b, mesh, n } = bridge, mid = -(b.z0 + b.z1) / 2, dip = b.shake > .004 && !calm(); if (b.s === bridge.s && !dip && !bridge.dip) return; const moved = b.s - max(0, bridge.s); bridge.s = b.s; bridge.dip = dip; const R = b.wide(b.s), lift = b.y - .115 - b.T / 2; // верх лежащих брёвен на высоте пола моста
    for (let i = 0; i < n; i++) { const s = (i + .5) * b.plank; let x, y, a = 0; if (s <= b.s) { x = b.x0 + s; y = b.y - .115; if (dip) y += sin(s * 1.1 - time.value * 24) * b.shake * .07 * sin(PI * s / b.len); } else { const l = s - b.s, r = sqrt(max(b.core * b.core * .3, R * R - l * b.T / PI)); a = 2 * PI / b.T * (R - r); const q = max(.05, r - b.T / 2); x = b.x0 + b.s + q * sin(a); y = R + lift - q * cos(a); } mesh.setMatrixAt(i, M.makeRotationZ(a).setPosition(x, y, mid)); } mesh.instanceMatrix.needsUpdate = true;
    if (b.v > 2 && moved > 0 && dt) for (let i = 0; i < 2; i++) dust(1, A.set(b.x0 + b.s, .25, -mix(b.z0, b.z1, Math.random())), .3, { size: .26, fast: 2.4 }); if (b.s >= b.len && moved > 0) { for (let i = 0; i < 18; i++) dust(1, A.set(b.x1 - Math.random() * .8, .2, -mix(b.z0 - .3, b.z1 + .3, Math.random())), .3, { size: .42, fast: 4, up: 1.4, life: .9 }); air?.lens?.hit(b.x1, .4, -mid, .9, { reach: 7, width: 1.3 }); }
  }

  let warm = 0;
  // list: [{ hero, ded, bot, mine }]. Звать, когда движения дедов посчитаны и камера стоит на месте, до renderer.render
  return function draw(list, dt = 0) {
    level.tooth?.frame?.(); time.value = (time.value + dt) % 1000; pix.value = 2 * tan(camera.fov * PI / 360) / clamp((globalThis.innerHeight ?? 720) * (globalThis.devicePixelRatio ?? 1), 1, 1440); if (!warm) build(); count = 0;
    // Первые два кадра рисуем всё вхолостую: видеокарта собирает шейдеры заранее, а не в миг первого броска
    if (warm < 2) { warm++; ringing(list, 0); if (bridge) rolling(0); for (const m of all) m.visible = true; bits.mesh.geometry.instanceCount = marks.mesh.geometry.instanceCount = 1; ready.tooth.scale.setScalar(1e-4); if (air) air.want = true; return; } if (warm === 2) { warm++; for (const m of all) m.visible = false; }
    for (const { hero: o, ded, bot, mine } of list) { if (o.kind !== 0) continue; let m = men.get(o); if (!m) { if (!o.tooth && !o.hang) continue; men.set(o, m = men.size ? make() : ready); } one(m, o, ded, !!bot, dt, mine); }
    ringing(list, dt); if (bridge) rolling(dt); for (let i = flares.length - 1; i >= 0; i--) { const f = flares[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { flares.splice(i, 1); continue; } if (f.stick) f.p.copy(f.stick.pos); mark(f.p, f.form, f.size * (f.form === 0 ? sin(PI * min(1, .25 + k * .75)) : f.form === 4 ? mix(1, f.grow, 1 - (1 - k) ** 2) : .75 + .25 * k), f.turn + k * .5, (1 - k) ** (f.form === 3 ? .5 : 1.3), f.color); } bitsMove(dt); marks.show(count);
  };
}
