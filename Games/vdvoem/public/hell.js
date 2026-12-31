// Опасный пол: чёрная корка, под ней жар. Трещины ползут и дышат, по краям марево и искры. Кто на нём погибает, решает fate.js.
import * as T from './lib/three.js';

const NOISE = `
vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i).x, h2(i + vec2(1., 0.)).x, f.x), mix(h2(i + vec2(0., 1.)).x, h2(i + 1.).x, f.x), f.y); }`;
const add = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }; // цвет уже умножен на прозрачность: ноль в прозрачности значит чистый свет

const FLOOR = `
varying vec2 w; uniform vec4 box; uniform float time; uniform vec3 hit; // hit: где и сколько секунд назад кто-то погиб
${NOISE}
// Корка из плит: сколько до трещины и номер плиты
vec2 plates(vec2 p) {
  vec2 i = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float near = 8., gap = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + .5 + .4 * sin(time * .45 + 6.283 * h2(i + g)) - f; float d = dot(r, r); if (d < near) { near = d; mr = r; mg = g; } }
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), r = g + .5 + .4 * sin(time * .45 + 6.283 * h2(i + g)) - f, k = r - mr; if (dot(k, k) > 1e-4) gap = min(gap, dot(.5 * (mr + r), normalize(k))); }
  return vec2(gap, h2(i + mg).x);
}
void main() {
  vec2 mid = vec2(box.x + box.y, box.z + box.w) * .5, half2 = vec2(box.y - box.x, box.w - box.z) * .5, q = abs(w - mid) - half2 + .3; float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .3; // меньше нуля внутри
  float breath = .5 + .5 * sin(time * 2.1 - length(w - mid) * 1.7), wave = hit.z < 1.5 ? exp(-abs(length(w - hit.xy) - hit.z * 7.) * 3.2) * exp(-hit.z * 2.6) * 1.6 + exp(-length(w - hit.xy) * 2.) * exp(-hit.z * 5.) : 0.;
  vec3 fire = vec3(1., .27, .05), light = vec3(1., .80, .36);
  if (edge > 0.) { float k = exp(-edge * 3.4) * (.34 + .16 * breath + wave * .6); gl_FragColor = vec4(fire * k + light * k * k * .5, 0.); return; }
  vec2 p = w * 1.25 + .5 * vec2(n2(w * 1.1 + time * .12), n2(w * 1.1 + 7. - time * .1)); vec2 c = plates(p); float fine = n2(w * 9.) * .6 + n2(w * 21.) * .4;
  float heat = .62 + .38 * breath + wave * 1.4, rim = exp(edge * 4.2), glow = exp(-c.x * (7.5 - 2.5 * breath)) * heat, core = smoothstep(.085, .015, c.x + .03 * (fine - .5)) * heat;
  vec3 crust = mix(vec3(.075, .035, .05), vec3(.20, .085, .085), fine * .7 + c.y * .3) * (1. + rim * .6);
  vec3 col = crust + fire * (glow * .85 + rim * .55 * heat) + light * core * .9 + light * smoothstep(-.10, -.045, edge) * .75 * heat; gl_FragColor = vec4(min(col, vec3(1.)), 1.);
}`;
const HAZE = `
varying vec2 w; varying float up; uniform float time; ${NOISE}
void main() { float a = 1. - up, flame = n2(vec2(w.x * 2.3 + w.y * 2.3, up * 1.9 - time * 1.5)) * .65 + n2(vec2(w.x * 5. - w.y * 5., up * 3.4 - time * 2.6)) * .35, k = a * a * smoothstep(.18, .85, flame + a * .32) * .62; gl_FragColor = vec4(mix(vec3(1., .25, .04), vec3(1., .72, .28), a * flame) * k, 0.); }`;

export function makeHell(scene, level) {
  const time = { value: 0 }, zones = (level.deadly ?? []).map(q => {
    const box = { value: new T.Vector4(q.x0, q.x1, q.z0, q.z1) }, hit = { value: new T.Vector3(0, 0, 9) }, W = q.x1 - q.x0, L = q.z1 - q.z0, pad = 1.3, place = 'w = vec2((modelMatrix * vec4(position, 1.)).x, -(modelMatrix * vec4(position, 1.)).z);';
    const floor = new T.Mesh(new T.PlaneGeometry(W + pad * 2, L + pad * 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...add, uniforms: { box, time, hit }, vertexShader: `varying vec2 w; void main() { ${place} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: FLOOR })); floor.position.set((q.x0 + q.x1) / 2, .015, -(q.z0 + q.z1) / 2); floor.renderOrder = -3; scene.add(floor);
    // Марево: четыре стенки света по краям
    const P = [], U = [], I = [], H = 1.05, corner = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]]; corner.forEach(([x, z], i) => { const [X, Z] = corner[(i + 1) % 4], n = P.length / 3; P.push(x, 0, -z, X, 0, -Z, X, H, -Z, x, H, -z); U.push(0, 0, 1, 1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('high', new T.Float32BufferAttribute(U, 1)); g.setIndex(I);
    const haze = new T.Mesh(g, new T.ShaderMaterial({ ...add, side: T.DoubleSide, uniforms: { time }, vertexShader: 'attribute float high; varying vec2 w; varying float up; void main() { up = high; w = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: HAZE })); haze.renderOrder = 6; scene.add(haze);
    // Искры. Ближе трёх клеток к камере не растут, иначе вместо искры большое пятно
    const n = 70, seed = new Float32Array(n * 4).map(() => Math.random()), at = new Float32Array(n * 3); for (let i = 0; i < n; i++) at.set([q.x0 + .2 + seed[i * 4] * (W - .4), 0, -(q.z0 + .2 + seed[i * 4 + 1] * (L - .4))], i * 3);
    const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(at, 3)); s.setAttribute('seed', new T.BufferAttribute(seed, 4)); const px = { value: 1000 };
    const sparks = new T.Points(s, new T.ShaderMaterial({ ...add, uniforms: { time, px }, vertexShader: 'attribute vec4 seed; uniform float time, px; varying float k; void main() { float t = fract(seed.z * 7. + time * (.22 + .4 * seed.w)); vec3 p = position + vec3(.22 * sin(time * 2.3 + seed.x * 40.) * t, t * (1. + 1.1 * seed.w), .22 * cos(time * 1.9 + seed.y * 40.) * t); k = smoothstep(0., .1, t) * (1. - t) * (.5 + .5 * sin(time * 17. + seed.x * 60.)); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = max(1.5, (.05 + .05 * seed.y) * px / max(3., -q.z)); k *= smoothstep(.5, 1.6, -q.z); }', fragmentShader: 'varying float k; void main() { vec2 q = gl_PointCoord * 2. - 1.; float a = max(0., 1. - dot(q, q)); gl_FragColor = vec4((vec3(1., .35, .07) * a + vec3(1., .8, .4) * a * a * a) * k * 1.6, 0.); }' })); sparks.frustumCulled = false; sparks.renderOrder = 6; scene.add(sparks);
    return { q, hit, px };
  });
  return {
    // px: сколько точек экрана в клетке на расстоянии клетки
    step(dt, px) { time.value += dt; for (const z of zones) { z.hit.value.z += dt; z.px.value = px; } },
    strike(x, z) { for (const k of zones) if (x > k.q.x0 - .5 && x < k.q.x1 + .5 && z > k.q.z0 - .5 && z < k.q.z1 + .5) k.hit.value.set(x, z, 0); },
  };
}
