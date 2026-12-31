// Как выглядят шары воды (zhivoe-shary.js). Капля это линза: сквозь неё виден пол, сдвинутый и сжатый, а солнце она собирает в яркое пятно внутри собственной тени. От этого, а не от блеска, глаз и верит, что перед ним вода.
// Пол вокруг лужицы один раз фотографируем сверху вместе с тенями, и шейдер ищет в этой фотографии место, куда дошёл преломлённый луч. Какой пол ни постели, вода его покажет.
// Тело капли: круг радиусом c, обкатанный шаром в полвысоты. Дрожь, выступы и шейку гнёт вершинный шейдер.
import * as T from './lib/three.js';
import { shader } from './zhivoe-voda-vid.js';
import { BALL } from './zhivoe-shary.js';

const { min, max, abs, cbrt, hypot, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, PLOT = 16, SIDE = 768, LAYER = 6, MOST = BALL.most + 1;
const FLOOR = `uniform sampler2D ground; uniform vec3 plot;
  vec3 floorAt(vec2 p) { return texture2D(ground, clamp(vec2(p.x - plot.x, plot.y - p.y) * plot.z + .5, .001, .999)).rgb; }
  // Сколько солнца доходит до пола рядом с каплей o (середина, радиус). Шар собирает лучи: со стороны солнца под ним темно, с дальней ярко. Сквозь лепёшку свет идёт почти прямо, гнёт его только круглый край
  float focus(vec2 p, vec4 o, float h) { vec2 to = -normalize(sun.xz); float slant = length(sun.xz) / sun.y, thin = clamp(1. - h / (2. * o.w), 0., 1.), high = exp(-max(o.y, 0.) * 1.5); vec2 q = (p - o.xz - to * slant * (o.y + h * mix(.46, .30, thin))) / o.w; float r = length(q), d = dot(q, to), in1 = smoothstep(mix(1.7, 1.08, high), mix(.3, .86, high), r), k = clamp(.5 + .5 * d, 0., 1.);
    float ball = .44 + high * (2.6 * k * k * k * smoothstep(1.02, .7, r) + 2.2 * exp(-dot(q - to * .52, q - to * .52) * 14.)), rim = smoothstep(.62, .88, r) * smoothstep(1.04, .92, r), film = .95 + rim * (d > 0. ? 1.5 * d * d : -.62 * d * d); return mix(1., mix(ball, film, smoothstep(.25, .75, thin)), in1 * mix(.5, 1., high)); }`;
const BODY = {
  vertex: `attribute vec4 one, two, three, four; varying vec3 vAt, vN; varying vec4 vOne, vRing; varying float vHigh;
  vec3 body(vec2 q) { // q.x вокруг, q.y от макушки до пола
    float R = two.x * .5, c = max(one.w - R, 0.), th = q.y * 3.14159265, r = c * smoothstep(0., .40, q.y) + R * sin(th), y = R * (1. + cos(th)), ca = cos(q.x), sa = sin(q.x), up = clamp(1. - q.y * 2., 0., 1.); y *= 1. - .16 * (c / one.w) * (r * r) / (one.w * one.w);
    float e = two.y * (ca * ca - sa * sa) + two.z * 2. * sa * ca, b = length(three.xy); if (b > .004) { float d = acos(clamp(dot(vec2(ca, sa), three.xy) / b, -1., 1.)); e += b * exp(-d * d / (three.z * three.z)); } r *= 1. + e;
    r *= 1. - two.w * .72 * smoothstep(.0, .8, up); y += two.w * R * 1.35 * up * up; return vec3(r * ca, y, r * sa); } // two.w: висит, к носку тянется шейка
  void main() { vec2 q = vec2(uv.x * 6.2831853, uv.y); vec3 p = body(q), a = body(q + vec2(.04, 0.)) - body(q - vec2(.04, 0.)), b = body(q + vec2(0., .012)) - body(q - vec2(0., .012)); vN = uv.y < .02 ? vec3(0., 1., 0.) : normalize(cross(a, b)); vOne = one; vHigh = two.x; vRing = four; vAt = p + one.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
  fragment: `${FLOOR} varying vec3 vAt, vN; varying vec4 vOne, vRing; varying float vHigh;
  void main() {
    vec3 n = normalize(vN), v = normalize(cameraPosition - vAt); float thin = clamp(1. - vHigh / (2. * vOne.w), 0., 1.), fly = smoothstep(.03, .45, vOne.y);
    // Круги по глади от ноги, капли и удара
    vec2 dd = vAt.xz - vOne.xz - vRing.xy; float l = length(dd), run = vRing.z * 1.9, w = vRing.w * exp(-vRing.z * 2.4) * sin((l - run) * 30.) * smoothstep(run + .10, run - .06, l) * smoothstep(run - .62, run - .1, l); n = normalize(n + vec3(dd.x, 0., dd.y) / max(l, .02) * w * .55 * max(n.y, 0.));
    // Солнце до неё доходит? Смотрим, светлый ли пол там, куда упал бы луч сквозь её середину
    vec2 to = -normalize(sun.xz); float day = dot(floorAt(vOne.xz + to * length(sun.xz) / sun.y * (vOne.y + vHigh * .5)), vec3(.3, .55, .15)), lit = smoothstep(mix(.18, .42, lite), mix(.27, .58, lite), day);
    float c = max(dot(n, v), 0.), F = .03 + .74 * pow(1. - c, 4.6), flat_ = thin * smoothstep(.72, .97, n.y); vec3 t = refract(-v, n, .75); float path = min(vAt.y / max(-t.y, .16), vHigh * 2.4 + vOne.y); vec2 hit = vAt.xz + t.xz * path;
    float d = dot(n.xz, to); vec3 g = floorAt(hit) * pow(max(mix(1., focus(hit, vOne, vHigh), mix(.35, 1., lit)), .05), .4545) * exp(-min(path, 1.) * vec3(.08, .03, .02)) * mix(mix(.50, .74, lite), 1.02, smoothstep(.02, .45, c)); g *= 1. + lit * (mix(.62, .34, thin) * d * abs(d) * step(0., d) - .26 * max(-d, 0.)); // изнутри светится сторона, дальняя от солнца
    vec3 over = mix(floorAt(vAt.xz) * .82, screen(skyAt(normalize(vec3(-v.x, .5, -v.z))), vAt), smoothstep(.45, -.65, n.y)); g = mix(g, over, fly); // в полёте капля переворачивает мир: внизу небо, вверху пол
    vec3 r = reflect(-v, n), sky = screen(skyAt(normalize(vec3(r.x, abs(r.y) + .02, r.z))), vAt); float s = max(dot(r, sun), 0.), glint = (smoothstep(.988, .9965, s) + .30 * pow(s, 60.) + .06 * pow(s, 8.)) * mix(.22, 1., lit), a = mix(mix(.86, .22, flat_), .58, fly), wet = mix(1., mix(.80, .84, lite), thin * (1. - fly)), soft = smoothstep(.0, .12, c);
    gl_FragColor = vec4(min(g * a * (1. - F) + (1. - a) * (1. - wet) * lite * vec3(.24, .13, .05) + sky * F + glint * vec3(1., .97, .90), 1.), 1. - (1. - a) * (1. - F) * wet) * soft;
  }`,
};
const SHADE = { // тень и солнечный зайчик на полу вокруг капли
  vertex: 'uniform vec3 sun; attribute vec4 one, two; varying vec3 vAt; varying vec4 vOne; varying float vHigh; void main() { vOne = one; vHigh = two.x; vec2 to = -normalize(sun.xz); float slant = length(sun.xz) / sun.y; vec2 p = one.xz + to * slant * (one.y + two.x * .42) + position.xy * one.w * 1.35; vAt = vec3(p.x, .007, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }',
  fragment: `${FLOOR} varying vec3 vAt; varying vec4 vOne; varying float vHigh; void main() { vec2 to = -normalize(sun.xz); float day = dot(floorAt(vOne.xz + to * length(sun.xz) / sun.y * (vOne.y + vHigh * .5)), vec3(.3, .55, .15)), lit = smoothstep(mix(.18, .42, lite), mix(.27, .58, lite), day), near = smoothstep(1.25, .75, length(vAt.xz - vOne.xz) / vOne.w) * exp(-vOne.y * 5.);
    float L = max(mix(1., focus(vAt.xz, vOne, vHigh), lit), .05) * (1. - .22 * near), k = pow(L, .4545); if (abs(L - 1.) < .004) discard; gl_FragColor = vec4(floorAt(vAt.xz) * max(k - 1., 0.), clamp(1. - k, 0., 1.)); }`,
};

export function makeBallsView(scene, level, live) {
  const S = live.shary; if (!S) return () => {}; const { home } = S, seg = 40, rows = 16, P = [], U = [], I = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { P.push(0, 0, 0); U.push(i / seg, j / rows); if (i < seg && j < rows) { const k = j * (seg + 1) + i; I.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } }
  const list = ['one', 'two', 'three', 'four'].map(name => { const a = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(T.DynamicDrawUsage); return [name, a]; }), [one, two, three, four] = list.map(q => q[1]), g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); for (const [name, a] of list) g.setAttribute(name, a);
  const flat = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); flat.setIndex(q.index); flat.setAttribute('position', q.attributes.position); flat.setAttribute('one', one); flat.setAttribute('two', two);
  // Фотография пола. isXRRenderTarget: «рисуй как на экран», тогда шейдер пола тот же самый
  const rt = new T.WebGLRenderTarget(SIDE, SIDE, { internalFormat: 'RGBA8', colorSpace: T.SRGBColorSpace }), cam = new T.OrthographicCamera(-PLOT / 2, PLOT / 2, PLOT / 2, -PLOT / 2, .01, .8), old = new T.Color(); rt.isXRRenderTarget = true; cam.position.set(home.x, .42, home.z); cam.rotation.x = -PI / 2; cam.updateMatrixWorld(); cam.layers.set(LAYER);
  const u = () => ({ ground: { value: rt.texture }, plot: { value: new T.Vector3(home.x, home.z, 1 / PLOT) } }), body = new T.Mesh(g, shader(u(), BODY.vertex, BODY.fragment, { depthWrite: true })), shade = new T.Mesh(flat, shader(u(), SHADE.vertex, SHADE.fragment, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); for (const m of [body, shade]) { m.frustumCulled = false; scene.add(m); } shade.renderOrder = 0; body.renderOrder = 1; let due = 0, shots = 0, eye = null, seen = false;
  const plain = m => m && !m.transparent && !m.isShaderMaterial && m.depthWrite, all = m => Array.isArray(m) ? m.some(plain) : plain(m);
  const tag = () => scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); else if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && all(o.material)) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 14) o.layers.enable(LAYER); } });
  function shoot(renderer) {
    if (shots++ % 40 === 0) tag(); const back = scene.background, auto = renderer.shadowMap.autoUpdate, world = scene.matrixWorldAutoUpdate, alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget(); renderer.getClearColor(old); scene.background = null; scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(target); scene.background = back; scene.matrixWorldAutoUpdate = world; renderer.shadowMap.autoUpdate = auto; renderer.setClearColor(old, alpha);
  }
  // Первый снимок сразу, пока игра открывается, остальные между кадрами: посреди кадра видеокарте пришлось бы заново собирать материалы. Тени ходят, поэтому, пока кто-то рядом, переснимаем четыре раза в секунду, а издали изредка
  shade.onBeforeRender = renderer => { seen = true; if (!eye) shoot(eye = renderer); };
  return (here, dt, first) => {
    const on = body.visible = shade.visible = S.place === here; if (!on) return; const near = live.balls.some(b => hypot(b.x - home.x, b.z - home.z) < 13); due = min(due - dt, near ? .25 : 6); if (eye && seen && due <= 0) { due = 9; shoot(eye); } seen = false; const { left, hang } = S; let n = 0;
    for (const b of S.list) { const y = max(0, b.y + b.vy * left * (b.y > 0)), k = clamp(y / .14), a = mix(b.a, b.R, k) * (1 - b.s * .42), h = mix(b.h, 2 * b.R, k) * (1 + b.s), tail = b.fell ? clamp(.55 - (hang.y - y) * .25) : 0; one.setXYZW(n, b.x + b.vx * left, y, b.z + b.vz * left, a); two.setXYZW(n, h, b.ec, b.es, tail); three.setXYZW(n, b.bx, b.bz, b.bw, b.seed); four.setXYZW(n, b.rx, b.rz, b.rt, b.rp); n++; }
    if (hang.V > 2e-4) { const R = cbrt(3 * hang.V / (4 * PI)); one.setXYZW(n, hang.x, hang.y - 3.3 * R, hang.z, R); two.setXYZW(n, 2 * R, 0, 0, 1); three.setXYZW(n, 0, 0, .4, 0); four.setXYZW(n, 0, 0, 9, 0); n++; }
    g.instanceCount = flat.instanceCount = n; for (const a of [one, two, three, four]) a.needsUpdate = true;
  };
}
