// Как выглядит мыльный угол (zhivoe-mylo.js): пузыри, плёнка на кольце, лужица, пена и сам кусок мыла.
// Цвет пузыря это толщина его плёнки: свет отражается от обеих её сторон, и две волны складываются. Считаем это честно для красного, зелёного и синего. Плёнка течёт, сверху тоньше, к концу жизни тает: макушка темнеет, и он лопается.
// Все пузыри одна пачка для видеокарты, пена другая. Блестит здесь только плёнка, она из воды. Мыло и пена матовые.
import * as T from './lib/three.js';
import * as Dal from './zhivoe-vdali.js';
import { shader } from './zhivoe-voda-vid.js';
import { SOAP } from './zhivoe-mylo.js';

const { PI, sin, cos, abs, min, max, hypot, floor } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = k => k * k * (3 - 2 * k), MOST = SOAP.most + 24, A = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), S3 = new T.Vector3();
const FILM = `uniform float time;
  // Плёнка толщиной d нанометров под углом, косинус которого c. Толстая почти белёсая: полосы сливаются
  vec3 thin(float d, float c) { float ct = sqrt(1. - (1. - c * c) / 1.77); vec3 k = .5 - .5 * cos(16.71 * d * ct / vec3(640., 540., 450.)); return mix(k, vec3(.52), smoothstep(480., 1500., d) * .75); }
  float flow(vec3 p, float t) { p += .60 * sin(p.yzx * 1.9 + vec3(.31, .23, .37) * t); p += .45 * sin(p.zxy * 3.1 - vec3(.27, .41, .19) * t); p += .25 * sin(p.yzx * 5.7 + vec3(.5, .3, .4) * t); return .5 * sin(p.x * 2.1 + p.y * 1.3) + .5 * sin(p.z * 2.7 - p.x); }
  // Что видно в плёнке: небо, окрашенное ею, и солнце. По краю она плотнее, посередине почти прозрачна
  vec4 skin(vec3 at, vec3 v, vec3 n, float c, float d, float gain) {
    vec3 r = reflect(-v, n), world = screen(skyAt(normalize(r + vec3(0., .02, 0.))) * 1.15, at), tint = thin(d, c); float s = max(dot(r, sun), 0.), F = .085 + .915 * pow(1. - c, 2.7), a = min(F * gain, .95) * smoothstep(0., 60., d); tint = mix(vec3(dot(tint, vec3(.34))), tint, 1.08) * 1.62;
    return vec4(world * clamp(tint, 0., 2.2) * a + glow(vec3(1.3, 1.16, .95) * (smoothstep(.9955, .9985, s) + .30 * pow(s, 70.))), a * .62); }`;
const BALL = {
  vertex: `uniform float time; attribute vec4 one, two, three, cut, pop; varying vec3 vAt, vN, vDir; varying vec4 vCut, vPop; varying vec3 vAge;
  float wob(vec3 n, float s) { vec3 q = n.yzx * vec3(2.3, 1.9, 2.1) + time * vec3(1.7, 1.3, 1.1) + s * 40.; return sin(q.x) * sin(q.y + n.x * 2.) + .6 * sin(q.z + n.y * 3.); }
  void main() {
    vec3 n = position; mat3 M = mat3(1. + two.x, two.w, three.x, two.w, 1. + two.y, three.y, three.x, three.y, 1. + two.z); float big = smoothstep(.22, .8, one.w) * .020, w = wob(n, three.w); // крупный ещё и медленно колышется
    vec3 g = (vec3(wob(n + vec3(.05, 0., 0.), three.w), wob(n + vec3(0., .05, 0.), three.w), wob(n + vec3(0., 0., .05), three.w)) - w) / .05 * big; g -= n * dot(g, n);
    vec3 p = M * n * one.w * (1. + w * big); vN = normalize(mat3(cross(M[1], M[2]), cross(M[2], M[0]), cross(M[0], M[1])) * (n - g)); vDir = n; vCut = cut; vPop = pop; vAge = vec3(three.z, three.w, one.w); vAt = one.xyz + p; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
  fragment: `${FILM} varying vec3 vAt, vN, vDir; varying vec4 vCut, vPop; varying vec3 vAge;
  void main() {
    float over = vCut.w - dot(vAt, vCut.xyz); if (over < 0.) discard; vec3 v = normalize(cameraPosition - vAt), n = normalize(vN), dir = normalize(vDir); float c = dot(n, v); if (c < 0.) { n = -n; c = -c; }
    float age = vAge.x, y = dir.y, turn = vAge.y * 6.28 + time * (.10 + .16 * vAge.y); vec3 q = vec3(dir.x * cos(turn) - dir.z * sin(turn), y, dir.x * sin(turn) + dir.z * cos(turn)) * 1.5 + vAge.y * 17.; float d = mix(860., 330., age) * (.50 + .42 * (1. - y)) + 105. * flow(q, time); d *= 1. - smoothstep(-.12, .22, y - mix(1.4, .25, smoothstep(.72, 1., age))) * .97; d = max(d, 6.);
    float rim = 0.; if (vPop.w > 0.) { float a = acos(clamp(dot(dir, vPop.xyz), -1., 1.)), edge = vPop.w * 3.6 + .30 * (noise(dir.xy * 7. + dir.z * 5.) - .5); if (a < edge) discard; rim = smoothstep(.34, .0, a - edge); } // плёнка сбегает от дырки, по краю собирается вода
    vec4 k = skin(vAt, v, n, c, d, mix(1.15, .95, smoothstep(.1, .5, vAge.z)) * (1. + .75 * smoothstep(5., 15., distance(cameraPosition, vAt)))); /* издали он мелкий: край и блик плотнее, иначе не разглядеть */ float seam = smoothstep(.045, .0, over) * step(over, 50.); // seam: шов, где он слипся с соседом
    k = mix(k, vec4(screen(skyAt(reflect(-v, n)) * 1.1, vAt), 1.) * .62, max(rim * .85, seam * .55)); gl_FragColor = k * smoothstep(.12, .75, distance(cameraPosition, vAt)); }`,
};
// Тень пузыря это тонкое колечко: свет вязнет только в краях
const RINGLET = {
  vertex: 'uniform vec3 sun; attribute vec4 one, pop; varying vec2 q; varying float vK; void main() { vec2 to = -normalize(sun.xz); float slant = length(sun.xz) / sun.y; vK = exp(-max(one.y - one.w, 0.) * .42) * step(pop.w, 0.); q = position.xy * 1.2; vec2 p = one.xz + to * slant * one.y + (q.x * vec2(to.y, -to.x) + q.y * to * sqrt(1. + slant * slant)) * one.w; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, .011, p.y, 1.); }',
  fragment: 'varying vec2 q; varying float vK; void main() { float r = length(q), k = (.30 * smoothstep(.72, .97, r) * smoothstep(1.04, .97, r) + .05 * smoothstep(1., .9, r)) * vK; if (k < .004) discard; gl_FragColor = vec4(k * vec3(.10, .05, .09), k); }',
};
const DISC = {
  vertex: `uniform vec3 hub, axis; uniform float rho, bulge, time; varying vec3 vAt, vN; varying vec2 vIn;
  void main() { float s = position.x, a = position.y, h = abs(bulge), f = 0., rad = s * rho, ax = h * (1. - s * s), e = axis.z; vec3 S = vec3(-axis.z, 0., axis.x), U = vec3(0., 1., 0.), out_ = S * cos(a) + U * sin(a), N = axis; float way = bulge < 0. ? -1. : 1.;
    if (h > .012) { float R = (rho * rho + h * h) / (2. * h); f = s * acos(clamp(1. - h / R, -1., 1.)); rad = R * sin(f); ax = h - R * (1. - cos(f)); N = normalize(axis * way * cos(f) + out_ * sin(f)) * way; }
    float w = .012 * (1. - s * s) * sin(s * 6. - time * 2.3 + sin(a + time * .7)); vN = normalize(N - out_ * (.10 * cos(s * 6. - time * 2.3 + sin(a + time * .7)) * s * (1. - s))); vIn = vec2(cos(a), sin(a)) * s; vAt = hub + out_ * rad + axis * (way * ax + w); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
  fragment: `${FILM} uniform float fill, rho; uniform vec4 hole; varying vec3 vAt, vN; varying vec2 vIn;
  void main() {
    float up = vIn.y, line = mix(-1.05, 1.05, fill) + .05 * sin(vIn.x * 6. + time * 9.) * (1. - fill), rim = 0.; if (up > line) discard; rim = smoothstep(.10, .0, line - up) * step(fill, .999); if (hole.w > 0.) { vec2 to = vIn - hole.xy; float a = atan(to.y, to.x), l = length(to), edge = hole.w * 2.3 * (1. + .12 * sin(a * 5. + 1.) + .08 * sin(a * 11.)); if (l < edge) discard; rim = max(rim, smoothstep(.16, .0, l - edge)); }
    vec3 v = normalize(cameraPosition - vAt), n = normalize(vN); float c = dot(n, v); if (c < 0.) { n = -n; c = -c; } float swirl = flow(vec3(vIn * 1.5, 3.), time * 1.25), d = 110. + 430. * (.5 - .5 * up) + 42. * swirl + 22. * sin(up * 7. + swirl * 2.); d = max(d * smoothstep(1.02, .80, up), 8.);
    vec4 k = skin(vAt, v, n, c, d, 1.); vec3 tint = thin(d, c); k.rgb += (tint - .16) * .24; k.a += .09; k = mix(k, vec4(screen(skyAt(reflect(-v, n)) * 1.1, vAt), 1.) * .6, rim * .9); gl_FragColor = k * smoothstep(.12, .7, distance(cameraPosition, vAt)); }`,
};
// Лужица: мутноватая мыльная вода, по краю радужные разводы
const POOL = n => ({
  vertex: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }',
  fragment: `${FILM} uniform vec3 blobs[${n}]; uniform vec4 rings[4]; varying vec3 vAt;
  float deep(vec2 p) { float dry = 1.; for (int i = 0; i < ${n}; i++) { vec2 q = p - blobs[i].xy; dry *= 1. - clamp(1. - dot(q, q) / (blobs[i].z * blobs[i].z), 0., 1.); } return min(1., (1. - dry - .17 + .05 * sin(p.x * 4.9 + p.y * 2.3) * sin(p.y * 4.3 - p.x * 1.7)) / .5); }
  void main() {
    vec2 p = vAt.xz; float k = deep(p), water = smoothstep(.0, .05, k), damp = smoothstep(-.24, .0, k) * (1. - water); if (water + damp < .01) discard; vec2 slope = vec2(0.); for (int i = 0; i < 4; i++) { vec4 r = rings[i]; if (r.w <= 0.) continue; vec2 q = p - r.xy; float l = length(q), run = r.z * 2.2; slope += q / max(l, .02) * r.w * exp(-r.z * 2.2) * sin((l - run) * 26.) * smoothstep(run + .08, run - .05, l) * smoothstep(run - .7, run - .1, l) * .5; }
    float e = .03; vec2 bank = vec2(deep(p + vec2(e, 0.)) - k, deep(p + vec2(0., e)) - k) / e; bank /= max(length(bank), .5); slope += bank * smoothstep(.22, .02, k) * .55 + .018 * vec2(sin(p.x * 9. + p.y * 5. + time * 1.1), cos(p.y * 8. - p.x * 4. - time * .9)); vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), v = normalize(cameraPosition - vAt); float c = max(dot(n, v), 0.), F = .05 + .95 * pow(1. - c, 3.4); vec3 r = reflect(-v, n); r.y = abs(r.y) + .02;
    float swirl = flow(vec3(p * 1.1, 1.), time * .5), oil = smoothstep(.55, .05, k + .16 * swirl) * .55 + .12; vec3 tint = mix(vec3(1.), thin(260. + 260. * k + 130. * swirl, c) * 1.9, oil), sky = screen(skyAt(normalize(r)), vAt), milk = screen(svetAir(vAt, vec3(0., 1., 0.)) * vec3(1.02, 1.08, 1.12), vAt); float body = .26 + .22 * clamp(k, 0., 1.) + .06 * swirl, s = max(dot(r, sun), 0.);
    vec4 wet = vec4(milk * body * (1. - F) + sky * tint * F + glow(vec3(1.2, 1.05, .85) * smoothstep(.990, .998, s)), 1. - (1. - body) * (1. - F)); gl_FragColor = wet * water + vec4(0., 0., 0., .16 * damp); }`,
});

/* ---------- кусок мыла ---------- */
// Кирпич с круглыми углами. Верх и низ, длинные и короткие стороны берут каждая своё место на картинке
const FACE = [[.52, .02, .22, .30], [.52, .02, .22, .30], [0, .36, 1, .64], [0, .36, 1, .64], [0, .02, .5, .30], [0, .02, .5, .30]];
function brick([w, h, d], r = .17, k = 4) {
  const n = k * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, q = g.attributes.normal, uv = g.attributes.uv, side = p.count / 6, e = .5 / n, half = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], m = v.map(c => c - Math.sign(c) * e), l = hypot(...m) || 1, a = v.map((c, j) => (half[j] - r) * Math.sign(c) + m[j] / l * r); p.setXYZ(i, ...a); q.setXYZ(i, ...m.map(c => c / l)); const f = floor(i / side), [x, y, u, t] = FACE[f], [s, z] = f < 2 ? [a[2] / d, a[1] / h] : f < 4 ? [a[0] / w, -a[2] / d * (f === 2 ? 1 : -1)] : [a[0] / w * (f === 4 ? 1 : -1), a[1] / h]; uv.setXY(i, x + (s + .5) * u, y + (z + .5) * t); }
  return g;
}
// Две картинки одного рисунка: цвет и высота. Буквы выдавлены, поэтому на высоте они тёмные, а рельеф светотенью строит обычный свет
function stampArt() {
  const W = 1024, H = 1024, draw = bump => { const el = document.createElement('canvas'); el.width = W; el.height = H; const c = el.getContext('2d'); let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; c.fillStyle = bump ? '#c8c8c8' : '#c08d4c'; c.fillRect(0, 0, W, H);
    if (!bump) for (let i = 0; i < 260; i++) { c.fillStyle = rnd() < .5 ? 'rgba(150,98,44,.10)' : 'rgba(236,190,120,.10)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 90, 10 + rnd() * 34, rnd() * 3, 0, 7); c.fill(); }
    const text = (s, x, y, size, wide) => { c.font = `800 ${size}px "Unbounded", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (bump) { c.filter = 'blur(3px)'; c.fillStyle = '#3a3a3a'; c.fillText(s, x, y, wide); c.filter = 'none'; } else { c.fillStyle = 'rgba(104,62,22,.34)'; c.fillText(s, x, y, wide); } }, frame = (x, y, w, h, r, t) => { c.lineWidth = t; if (bump) { c.filter = 'blur(3px)'; c.strokeStyle = '#464646'; } else c.strokeStyle = 'rgba(104,62,22,.26)'; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); c.filter = 'none'; };
    frame(84, 82, W - 168, 492, 70, 16); text('72%', W / 2, 300, 300, 760); text('ХОЗЯЙСТВЕННОЕ', W / 2, 492, 62, 720); text('МЫЛО', 256, 850, 120, 400); text('ДВОР', 645, 850, 74, 170); // верх листа это верх куска
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H, l = 30 + rnd() * 110, a = rnd() * 6.3; c.strokeStyle = bump ? 'rgba(90,90,90,.7)' : 'rgba(96,58,22,.22)'; c.lineWidth = 1.5 + rnd() * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + cos(a) * l * .5 + rnd() * 20, y + sin(a) * l * .5 + rnd() * 20, x + cos(a) * l, y + sin(a) * l); c.stroke(); } // трещинки: подсохло
    const t = new T.CanvasTexture(el); t.anisotropy = 8; if (!bump) t.colorSpace = T.SRGBColorSpace; return t; }; return [draw(false), draw(true)];
}

export function makeSoapView(scene, live) {
  const S = live.soap; if (!S) return () => {}; const { mid, ring: R, reach } = S, clock = { value: 0 }, parts = [], put = (mesh, order, still = false) => { mesh.renderOrder = order; if (still) { mesh.geometry.boundingSphere = new T.Sphere(new T.Vector3(mid.x, .6, mid.z), reach + 1.2); mesh.matrixAutoUpdate = false; } else mesh.frustumCulled = false; scene.add(mesh); parts.push(mesh); return mesh; };
  const ball = new T.SphereGeometry(1, 36, 22), list = ['one', 'two', 'three', 'cut', 'pop'].map(name => { const a = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(T.DynamicDrawUsage); return [name, a]; }), [one, two, three, cut, pop] = list.map(q => q[1]), g = new T.InstancedBufferGeometry(); g.setIndex(ball.index); g.setAttribute('position', ball.attributes.position); for (const [name, a] of list) g.setAttribute(name, a);
  const u = more => ({ time: clock, ...more }), bubbles = put(new T.Mesh(g, shader(u(), BALL.vertex, BALL.fragment, { side: T.DoubleSide })), 5), quad = new T.PlaneGeometry(2, 2), flat = new T.InstancedBufferGeometry(); flat.setIndex(quad.index); flat.setAttribute('position', quad.attributes.position); flat.setAttribute('one', one); flat.setAttribute('pop', pop); const shade = put(new T.Mesh(flat, shader(u(), RINGLET.vertex, RINGLET.fragment, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), 0);

  const rings = Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)), wide = (reach + .4) * 2, look = POOL(S.blobs.length), pool = put(new T.Mesh(new T.PlaneGeometry(wide, wide).rotateX(-PI / 2).translate(mid.x, .014, mid.z), shader(u({ blobs: { value: S.blobs.map(b => new T.Vector3(...b)) }, rings: { value: rings } }), look.vertex, look.fragment, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), -1, true);

  // Пена: шарики с белыми краями. Матовая, свет и тени у неё обычные. Крупные круглее, а мелочи хватает и двадцати граней по четыре
  const froths = new T.MeshLambertMaterial({ color: '#f3f6fb' }), large = f => f.r > .1, big = max(.1, ...S.foam.map(f => f.r)), pile = ({ g, parts }, n) => { const m = new T.InstancedMesh(g, froths, n); m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); put(m, 0); return Dal.levels(Dal.fence(m, Dal.orb()), parts); }, dots = pile(Dal.stack([[Dal.ball(2), 0], [Dal.ball(1, 1.03), .035 * big], [Dal.ball(0, 1.09), .12 * big]]), S.foam.filter(large).length + 1), tiny = pile(Dal.stack([[Dal.ball(1), 0], [Dal.ball(0, 1.09), .012], [Dal.ball(-1, 1.25), .027]]), S.foam.length + 61); froths.onBeforeCompile = s => { s.uniforms.sunAt = { value: S.sun }; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float side = 1. - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb *= mix(vec3(.60, .69, .80), vec3(1.12), smoothstep(.05, .72, side)); diffuseColor.rgb += .10 * cos(6.283 * (side * 1.7 + vec3(0., .33, .67))) * smoothstep(.15, .6, side) * smoothstep(1., .7, side); normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .62)); }`); };
  let few = 0;
  function froth() { let n = 0, m = 0; Q.identity(); for (const f of S.foam) if (f.k > .02) { M.compose(A.set(f.x, f.y, f.z), Q, S3.setScalar(f.r * f.k)); if (large(f)) dots.setMatrixAt(n++, M); else tiny.setMatrixAt(m++, M); } for (const f of S.flecks) { const k = f.r * f.k, d = f.down ? .55 : 1; tiny.setMatrixAt(m++, M.compose(A.set(f.x, f.y, f.z), Q, S3.set(k / Math.sqrt(d), k * d, k / Math.sqrt(d)))); } dots.count = n; tiny.count = m; dots.instanceMatrix.needsUpdate = tiny.instanceMatrix.needsUpdate = true; Dal.hug(dots, .4); Dal.hug(tiny, .2); }

  // Кольцо с насечками, как у палочки для пузырей
  let hoop = null, film = null, box = null; if (R) {
    const r = R.r + .055, tore = (a, b, teeth) => { const tor = new T.TorusGeometry(r, .055, a, b), P = tor.attributes.position; if (teeth) for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, x), l = hypot(x, y), k = l + (l > r ? .030 * (.5 + .5 * Math.sign(sin(a * 33))) * (l - r) / .055 : 0); P.setXY(i, cos(a) * k, sin(a) * k); } tor.computeVertexNormals(); return tor; }, { g: tor, parts: rims } = Dal.stack([[tore(12, 132, true), 0], [tore(6, 132, true), .007], [tore(5, 44, false), .03]]); tor.computeBoundingSphere();
    hoop = Dal.fence(put(Dal.levels(new T.Mesh(tor, new T.MeshLambertMaterial({ color: '#e2446c' })), rims), 0)); hoop.position.set(R.x, R.y, R.z); hoop.rotation.y = Math.atan2(R.nx, R.nz); hoop.castShadow = hoop.receiveShadow = true; const stick = new T.Mesh(new T.CylinderGeometry(.075, .085, .3, 12), hoop.material); stick.position.y = -r - .17; hoop.add(stick); hoop.updateMatrixWorld(true);
    const P2 = [], I = [], seg = 48, rows = 12; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { P2.push(j / rows, i / seg * 2 * PI, 0); if (i < seg && j < rows) { const k = j * (seg + 1) + i; I.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2); } } const disc = new T.BufferGeometry(); disc.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); disc.setIndex(I);
    film = put(new T.Mesh(disc, shader(u({ hub: { value: new T.Vector3(R.x, R.y, R.z) }, axis: { value: new T.Vector3(R.nx, 0, R.nz) }, rho: { value: R.r }, bulge: { value: 0 }, fill: { value: 1 }, hole: { value: new T.Vector4() } }), DISC.vertex, DISC.fragment, { side: T.DoubleSide })), 4, true);
  }
  if (S.bar) { const [map, bumpMap] = stampArt(); box = put(new T.Mesh(brick(S.bar.size), new T.MeshLambertMaterial({ map, bumpMap, bumpScale: 5 })), 0); box.castShadow = box.receiveShadow = true; box.frustumCulled = true; }

  const E0 = [0, 0, 0, 0, 0, 0]; function draw(n, x, y, z, r, e, age, seed, c, p) { one.setXYZW(n, x, y, z, r); two.setXYZW(n, e[0], e[1], e[2], e[3]); three.setXYZW(n, e[4], e[5], age, seed); if (c) cut.setXYZW(n, c[0], c[1], c[2], c[3]); else cut.setXYZW(n, 0, 0, 0, 99); if (p) pop.setXYZW(n, p.x, p.y, p.z, clamp(p.t / p.full, .001, 1)); else pop.setXYZW(n, 0, 0, 0, 0); }
  return (here, dt, first) => {
    const on = S.place === here; for (const m of parts) m.visible = on; if (!on) return; clock.value = S.time; let n = 0; const { left } = S;
    for (const b of S.list) {
      if (n >= MOST - 2) break; const t = b.pop ? 0 : left, x = b.x + b.vx * t, y = S.high(b) + (b.dome ? 0 : b.vy * t), z = b.z + b.vz * t, r = b.r * b.grow * (1 + .26 * soft(b.dome)), age = b.life > 90 ? .25 : clamp(b.age / b.life); let c = null;
      if (b.mate) { const o = b.mate, X = o.x + o.vx * t, Y = S.high(o) + o.vy * t, Z = o.z + o.vz * t, d = hypot(X - x, Y - y, Z - z) || 1e-3, k = (d * d + r * r - o.r * o.r) / (2 * d), nx = (X - x) / d, ny = (Y - y) / d, nz = (Z - z) / d, w = r * r - k * k; if (w > 0) { const px = x + nx * k, py = y + ny * k, pz = z + nz * k; c = [nx, ny, nz, px * nx + py * ny + pz * nz]; if (b.seed > o.seed) { const s = -.985; draw(n++, px, py, pz, Math.sqrt(w) * .985, [s * nx * nx, s * ny * ny, s * nz * nz, s * nx * ny, s * nx * nz, s * ny * nz], .45, b.seed, null, null); } } } // стенка между двумя: тот же шар, сплющенный в блин
      draw(n++, x, y, z, r, b.e, age, b.seed, c, b.pop);
    }
    if (first && !n) draw(n++, mid.x, -40, mid.z, .3, E0, 0, 0, null, null); g.instanceCount = flat.instanceCount = n; for (const a of [one, two, three, cut, pop]) a.needsUpdate = true;
    S.rings?.forEach((q, i) => rings[i].set(q.x, q.z, q.t, q.p)); if (S.stirred || S.flecks.length || few || first) { few = S.flecks.length; froth(); }
    if (R) { const q = film.material.uniforms; q.bulge.value = R.bulge + R.v * left; q.fill.value = R.fill; film.visible = !R.gone; q.hole.value.set(R.hole ? R.hole.x / R.r : 0, R.hole ? R.hole.y / R.r : 0, 0, R.hole ? clamp(R.hole.t / .16, .001, 1) : 0); }
    if (box) { const { p, q } = S.bar; box.visible = !!p; if (p) { box.position.set(p.x, p.y, -p.z); box.quaternion.set(-q.x, -q.y, q.z, q.w); } }
  };
}
