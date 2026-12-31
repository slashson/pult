// Как выглядит большое перо (zhivoe-pero.js): стержень, опахало из бородок и пух у очина. Одна сетка, один материал. Гнёт её видеокарта: прогиб и скрутку считает физика.
// Бородки рисует шейдер: идут от стержня вкось к кончику, по краю чуть разной длины, кое-где разошлись. Матовое, но тонкое: солнце с той стороны видно и с этой.
import * as T from './lib/three.js';
import { QUILL, vane } from './zhivoe-pero.js';
import { SUN } from './zhivoe-svet.js';

const { PI, sin, cos, abs, min, max, hypot } = Math;
// Где точка пера на самом деле: прогиб вдоль, скрутка, стержень чуть кривой вбок, пух шевелится от ветерка
const SHAPE = `uniform float bend, skew, breeze; attribute vec4 part; vec3 peroN, peroU, peroV;
  vec3 pero(vec3 p, vec3 n) { float x = p.x, k = ${QUILL.bow.toFixed(3)} + bend * .5, a = skew * x * .7; float fluff = part.x > 1.5 ? part.z * part.z : 0.; p += vec3(sin(breeze + part.w * 9.), .6 * sin(breeze * 1.3 + part.w * 23.), cos(breeze * .8 + part.w * 17.)) * fluff * .035;
    float c = cos(a), s = sin(a), y = p.y - .16 * p.z * p.z, z = p.z; vec3 q = vec3(x, k * x * x - LIFT + y * c - z * s, z * c + y * s + .035 * x * x);
    vec3 m = vec3(n.x, n.y, n.z + .32 * p.z * n.y); peroN = normalize(vec3(m.x - 2. * k * x * m.y, m.y * c - m.z * s, m.z * c + m.y * s)); peroU = normalize(vec3(1., 2. * k * x, .07 * x)); peroV = vec3(0., -s, c); return q; }`;
// b: номер бородки вдоль стержня, d: насколько далеко от стержня. Общая для цвета и для тени
const EDGE = `uniform float wide, long_; varying vec4 vPart; varying vec2 vAcross;
  float dice(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float along(float d) { return d * 1.30 - d * d * .95; }
  float hole(float b, float u, float side) { float cut = -1.; vec3 q[6]; q[0] = vec3(1., .86, .50); q[1] = vec3(1., 1.52, .72); q[2] = vec3(1., 2.02, .60); q[3] = vec3(-1., 1.12, .62); q[4] = vec3(-1., 1.78, .45); q[5] = vec3(-1., 2.30, .66); for (int i = 0; i < 6; i++) if (q[i].x == side) cut = max(cut, (.062 * smoothstep(q[i].z, 1.02, u)) - abs(b - q[i].y)); return cut; }
  float cover(out float b, out float u) { float d = abs(vAcross.x), side = sign(vAcross.x); u = d / max(vAcross.y, 1e-3); b = vPart.y * long_ - along(d); float id = floor(b / PITCH), f = abs(fract(b / PITCH) - .5) * 2.; float tip = 1. - .035 - .06 * dice(id + side * 7.) - .05 * f * f; return min((tip - u) * vAcross.y, -hole(b, u, side)); }`.replaceAll('PITCH', '.036');
const PAINT = `
  vec3 plume(inout vec2 slope, inout float thin) {
    if (vPart.x > 1.5) { thin = .8; return vec3(.84, .80, .73) * (.80 + .24 * vPart.z); } // пух
    if (vPart.x > .5) { thin = 0.; float t = vPart.y; return mix(mix(vec3(.62, .50, .33), vec3(.80, .70, .54), smoothstep(.0, .16, t)), vec3(.20, .12, .075), smoothstep(.45, .95, t)) * (.82 + .18 * vPart.z); } // стержень
    float b, u; cover(b, u); float side = sign(vAcross.x), d = abs(vAcross.x), px = fwidth(b) / PITCH, fine = 1. - smoothstep(.28, .85, px), id = floor(b / PITCH), f = fract(b / PITCH) - .5, r = dice(id + side * 7.);
    slope = vec2(1., -side * (1.30 - 1.9 * d)) * sin(f * 6.2832) * .42 * fine; float t = vPart.y, bb = b + (r - .5) * .055 * smoothstep(.1, .6, u) * mix(.35, 1., fine);
    // Полосы идут по бородкам, поэтому край у них рваный, как у настоящего пера. К очину светлеет
    float bars = 0.; for (int i = 0; i < 6; i++) { float c = .60 + float(i) * .335, w = .072 + .010 * float(i); bars = max(bars, smoothstep(w, w - .035, abs(bb - c))); } bars = max(bars, smoothstep(2.42, 2.50, bb)); float bar = bars * smoothstep(.16, .38, t);
    vec3 pale = mix(vec3(.80, .745, .64), vec3(.70, .565, .40), smoothstep(.2, 1., t) * .8), dark = mix(vec3(.20, .105, .055), vec3(.105, .058, .036), smoothstep(.4, 1., t)); vec3 c = mix(pale, dark, bar * (gl_FrontFacing ? 1. : .62)); c *= mix(.93, mix(1.05, .66, smoothstep(.25, .5, abs(f))) * (.92 + .16 * r), fine); c *= 1. - .30 * exp(-d * 26.); if (!gl_FrontFacing) c = mix(c, vec3(.62, .58, .52), .22);
    thin = .72 * (1. - .55 * bar); return c;
  }`.replaceAll('PITCH', '.036');

function mesh3(S) { // part: что это (0 опахало, 1 стержень, 2 пух), место вдоль, доля от стержня к концу, своё случайное число; across: расстояние от стержня со знаком и полуширина здесь
  const { L, wide } = S, P = [], N = [], K = [], D = [], I = [], put = (x, y, z, n, k, d = [0, 1]) => { P.push(x, y, z); N.push(...n); K.push(...k); D.push(...d); return P.length / 3 - 1; }, at = t => (t - .5) * L; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const side of [-1, 1]) { const rows = 54, cols = 7, first = P.length / 3; for (let j = 0; j <= rows; j++) { const t = .135 + .865 * (1 - (1 - j / rows) ** 1.25), w = max(.004, vane(t, side, wide)); for (let i = 0; i <= cols; i++) { const u = i / cols; put(at(t), .012 * (1 - u) * (1 - u), side * w * u, [0, 1, 0], [0, t, u, 0], [side * max(1e-4, w * u), w]); } } for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = first + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, e = c + 1; if (side > 0) I.push(a, b, c, b, e, c); else I.push(a, c, b, b, c, e); } }
  { const rows = 46, ring = 8, first = P.length / 3; for (let j = 0; j <= rows; j++) { const t = -.004 + .99 * j / rows, r = (.044 * (1 - max(0, t)) ** .85 + .005) * (j === 0 ? .55 : 1) * (t < .15 ? 1 : .94); for (let i = 0; i <= ring; i++) { const a = i / ring * 2 * PI; put(at(t), .004 + sin(a) * r * .9, cos(a) * r, [0, sin(a), cos(a)], [1, t, .5 + .5 * sin(a), 0]); } } for (let j = 0; j < rows; j++) for (let i = 0; i < ring; i++) { const a = first + j * (ring + 1) + i, b = a + 1, c = a + ring + 1, e = c + 1; I.push(a, b, c, b, e, c); } }
  for (let k = 0; k < 74; k++) { // пушинки: узкие ленточки, растут от стержня вбок и вверх, завиваются
    const t = .105 + .20 * (k / 74) ** 1.1 + .01 * rnd(), side = k & 1 ? 1 : -1, long = (.20 + .22 * rnd()) * (1 - .35 * (k / 74)), up = -.55 + 1.5 * rnd(), curl = (rnd() - .4) * 2.4, sweep = -.25 + 1.0 * rnd(), w = .015 + .012 * rnd(), own = rnd(), n = 6, first = P.length / 3; let x = at(t), y = .01, z = side * .02, a = up, b = sweep;
    for (let i = 0; i <= n; i++) { const s = i / n, dx = sin(b), dy = sin(a) * cos(b), dz = side * cos(a) * cos(b), l = long / n, ww = w * (1 - s * s) + .002, nx = -sin(b) * sin(a), ny = cos(a), nz = -side * sin(a) * cos(b); put(x - cos(b) * ww, y, z + side * dx * ww, [nx, ny, nz], [2, t, s, own]); put(x + cos(b) * ww, y, z - side * dx * ww, [nx, ny, nz], [2, t, s, own]); x += dx * l; y += dy * l; z += dz * l; a += curl / n; b += .5 / n; }
    for (let i = 0; i < n; i++) { const q = first + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('part', new T.Float32BufferAttribute(K, 4)); g.setAttribute('across', new T.Float32BufferAttribute(D, 2)); g.setIndex(I); g.boundingSphere = new T.Sphere(new T.Vector3(), L * .7); return g;
}

export function makeQuillView(scene, live) {
  const Q = live.pero; if (!Q) return () => {}; const { S, L, wide } = Q, u = { bend: { value: 0 }, skew: { value: 0 }, breeze: { value: 0 }, wide: { value: wide }, long_: { value: L } }, shape = SHAPE.replace('LIFT', (QUILL.bow * L * L / 12).toFixed(4)), head = `${shape} attribute vec2 across; varying vec4 vPart; varying vec2 vAcross; varying vec3 vTu, vTv;`;
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, shadowSide: T.DoubleSide, alphaTest: .5, alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); mat.customProgramCacheKey = () => 'pero'; mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = `${head}\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', 'vec3 peroP = pero(position, normal); vec3 objectNormal = peroN; vPart = part; vAcross = across; vTu = normalize(normalMatrix * peroU); vTv = normalize(normalMatrix * peroV);').replace('#include <begin_vertex>', 'vec3 transformed = peroP;')
      .replace('#include <shadowmap_vertex>', T.ShaderChunk.shadowmap_vertex.replaceAll('shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias', `vec3(${SUN.toArray().map(v => (v * .12).toFixed(4))})`)); // своей же тенью не закрывается
    s.fragmentShader = `varying vec3 vTu, vTv; ${EDGE} ${PAINT} float thin = 0.; vec2 slope = vec2(0.);\n${s.fragmentShader}`.replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float raw = dot( geometryNormal, directLight.direction ), dotNL = max(raw, 0.) + max(-raw, 0.) * thin;'))
      .replace('#include <color_fragment>', 'diffuseColor.rgb = plume(slope, thin);').replace('#include <alphatest_fragment>', 'if (vPart.x < .5) { float b, u, c = cover(b, u); diffuseColor.a = clamp(c / max(fwidth(c), 1e-4) + .5, 0., 1.); if (diffuseColor.a < .02) discard; } else diffuseColor.a = 1.;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (vTu * slope.x + vTv * slope.y) * (gl_FrontFacing ? 1. : -1.));');
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'pero-ten'; depth.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = `${head}\n${s.vertexShader}`.replace('#include <begin_vertex>', 'vec3 transformed = pero(position, vec3(0., 1., 0.)); vPart = part; vAcross = across; vTu = vTv = vec3(0.);'); s.fragmentShader = `${EDGE}\n${s.fragmentShader}`.replace('#include <alphatest_fragment>', 'if (vPart.x < .5) { float b, u; if (cover(b, u) < 0.) discard; }'); };
  const mesh = new T.Mesh(mesh3({ L, wide }), mat), at = {}; mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.position.y = -50; scene.add(mesh); const off = new T.Vector3(); let time = 0;
  return (here, dt, first) => { time += dt; mesh.visible = Q.place === here && (Q.live || first); mesh.frustumCulled = !first; if (!mesh.visible) return; Q.seenAt(at); mesh.quaternion.set(...at.q); mesh.position.set(at.x, at.y, at.z).add(off.set(Q.shift, 0, 0).applyQuaternion(mesh.quaternion)); u.bend.value = at.bend; u.skew.value = at.skew; u.breeze.value = time * .9; };
}
