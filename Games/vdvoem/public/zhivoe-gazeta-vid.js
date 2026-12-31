// Как выглядит газета под размер дедов (zhivoe-gazeta.js). Две стенки, у каждой своя гладкая поверхность из нескольких точек, как у большого полотенца: вершины ставит видеокарта. Сгиб между ними острый.
// Печать лежит готовой картинкой gazeta.png: четыре полосы одна под другой (первая, объявления, вторая, третья), серая, чёрное это краска. Красным шейдер печатает плашку под названием и рекламу.
// Бумага тонкая: солнце с той стороны видно и с этой, буквы с изнанки чуть проступают, дед за ней виден тенью. Блеска нет.
import * as T from './lib/three.js';
import * as Dal from './zhivoe-vdali.js';
import { BEHIND } from './zhivoe-ten.js';
import { SUN } from './zhivoe-svet.js';

const { hypot, min, max } = Math, wait = ms => new Promise(ok => setTimeout(ok, ms));
// Картинка нужна до первого кадра, иначе видеокарта получит её посреди игры. Не нашлась: бумага будет чистой
const PRINT = await (async () => { if (typeof Image === 'undefined') return null; try { const im = new Image(); im.src = new URL('./gazeta.png', import.meta.url).href; await Promise.race([im.decode(), wait(4000)]); return im.naturalWidth ? im : null; } catch { return null; } })();
const PAGES = [[1, 3], [0, 2]], RED = [[674 / 2048, 160 / 1411, 1374 / 2048, 800 / 1411], [44 / 2048, 280 / 1411, 2004 / 2048, 338 / 1411]]; // у каждой стенки: какая полоса снаружи, какая внутри, и где на внешней красное

const SHEET = `uniform sampler2D net; uniform vec2 size; attribute vec2 rim; attribute vec3 leaf; vec3 gazP, gazN, gazU, gazV;
  vec4 wB(float f) { float g = 1. - f; return vec4(g * g * g, 3. * f * f * f - 6. * f * f + 4., -3. * f * f * f + 3. * f * f + 3. * f + 1., f * f * f) / 6.; }
  vec4 wD(float f) { float g = 1. - f; return vec4(-g * g, 3. * f * f - 4. * f, -3. * f * f + 2. * f + 1., f * f) * .5; }
  void sheet() { // position: место на стенке в клетках сетки. leaf: сдвиг наружу, сдвиг за край, куда смотрит (1 наружу, -1 внутрь, 0 торец)
    vec2 cell = min(floor(position.xy), size - 1.), f = position.xy - cell; ivec2 c = ivec2(cell); vec4 bu = wB(f.x), du = wD(f.x), bv = wB(f.y), dv = wD(f.y); vec3 P = vec3(0.), U = P, V = P;
    for (int j = 0; j < 4; j++) { vec3 r = vec3(0.), d = r; for (int i = 0; i < 4; i++) { vec3 q = texelFetch(net, c + ivec2(i, j), 0).xyz; r += q * bu[i]; d += q * du[i]; } P += r * bv[j]; U += d * bv[j]; V += r * dv[j]; }
    float a = clamp((position.x / size.x - .74) / .26, 0., 1.), b = clamp((position.y / size.y - .66) / .34, 0., 1.); // нижний правый угол загнулся наружу
    vec3 N = normalize(cross(V, U)); P += N * a * a * b * b * .34; N = normalize(N - (U * (2. * a * b * b / (.26 * size.x)) / dot(U, U) + V * (2. * a * a * b / (.34 * size.y)) / dot(V, V)) * .34); vec3 E = dot(rim, rim) > 0. ? normalize(rim.x * U + rim.y * V) : N; gazP = P + N * leaf.x + E * leaf.y; gazN = leaf.z == 0. ? E : N * leaf.z; gazU = U; gazV = V;
  }`;
const PAINT = `${BEHIND}
  uniform sampler2D pressa; uniform vec2 pages, wide; uniform vec4 red; varying vec3 vPage, vTu, vTv, vAt; vec2 slope = vec2(0.); vec3 thin = vec3(0.);
  float ink(vec2 q, float n, float blur) { return 1. - texture2D(pressa, vec2(q.x, (clamp(q.y, .004, .996) + n) * .25), blur).r; }
  float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float fluff(vec2 p) { vec2 c = floor(p), f = p - c; f = f * f * (3. - 2. * f); return mix(mix(dice(c), dice(c + vec2(1., 0.)), f.x), mix(dice(c + vec2(0., 1.)), dice(c + 1.), f.x), f.y); }
  vec3 sheet() {
    bool in_ = vPage.z < 0.; vec2 q = in_ ? vec2(1. - vPage.x, vPage.y) : vPage.xy, at = q * wide, px = fwidth(at); float own = ink(q, in_ ? pages.y : pages.x, -.5), back = ink(vec2(1. - q.x, q.y), in_ ? pages.x : pages.y, 2.4), far = max(px.x, px.y);
    float close = 1. - smoothstep(.012, .05, far), pulp = fluff(at * vec2(34., 13.)) * .6 + fluff(at * 57.) * .4 - .5, soft = fluff(at * 1.7) - .5; vec3 c = vec3(.590, .550, .465) * (1. + .10 * pulp * close + .06 * soft); vec2 edge = min(at, wide - at); c *= mix(vec3(1.), vec3(.95, .90, .79), smoothstep(.55, .0, min(edge.x, edge.y)));
    float f = at.x - wide.x * .5, fold = exp(-abs(f) * 11.); slope.x += (f < 0. ? -1. : 1.) * fold * .34 * smoothstep(0., .015, abs(f)); slope += (vec2(fluff(at * 2.3 + 7.), fluff(at * 2.3 + 31.)) - .5) * .09; own *= 1. - .45 * smoothstep(.022, .004, abs(f)) * step(.35, fluff(at * 24.)); // сложена пополам: на сгибе краска стёрлась
    bool rosy = !in_ && q.x > red.x && q.x < red.z && q.y > red.y && q.y < red.w; own *= .96 - .16 * close * max(pulp, 0.); c *= 1. - .075 * back; c = mix(c, rosy ? vec3(.50, .040, .032) : vec3(.040, .037, .040), own);
    thin = vec3(.62, .53, .40) * (1. - .62 * back); if (vPage.z == 0.) { c = vec3(.60, .55, .455); thin = vec3(.2); } if (in_) c *= mix(.55, 1., smoothstep(0., .28, q.y));
    return c * mix(vec3(1.), vec3(.17, .15, .17), behind(vAt));
  }`;

function leaves({ nx, m, wide, high, t }) { // лицо, изнанка и края: видно, что листов несколько, нижние чуть выглядывают
  const su = 3, sv = 4, h = t.thick / 2, P = [], E = [], L = [], I = [], near = [], far = [], us = Array.from({ length: nx * su + 1 }, (_, i) => i / su), vs = Array.from({ length: m * sv + 1 }, (_, i) => i / sv), put = (u, v, ex, ey, a, b, side) => { P.push(u, v, 0); E.push(ex, ey); L.push(a, b, side); return P.length / 3 - 1; };
  for (const side of [1, -1]) { const first = P.length / 3, w = us.length; for (const v of vs) for (const u of us) put(u, v, 0, 0, side * h, 0, side); const at = (i, j) => first + j * w + i; Dal.grid(Dal.every(w - 1, 1), Dal.every(vs.length - 1, 1), at, side > 0, near); Dal.grid(Dal.every(w - 1, su), Dal.every(vs.length - 1, sv / 2), at, side > 0, far); }
  const X = [.022, .040], Y = [.045, .080], du = wide / nx, dv = high / m, ring = [...vs.slice(0, -1).map(v => [0, v, -1, 0]), [0, m, -1, 1], ...us.slice(1, -1).map(u => [u, m, 0, 1]), [nx, m, 1, 1], ...[...vs].reverse().slice(1).map(v => [nx, v, 1, 0])]; // слева вниз, по низу, справа вверх
  const reach = ([, , ex, ey], k) => k < 0 ? [ex, ey, 0] : [ex * X[k] / du, ey * Y[k] / dv, hypot(ex * X[k], ey * Y[k])], steps = [[h, -1, h / 3, -1, 0], [h / 3, -1, h / 3, 0, 1], [h / 3, 0, -h / 3, 0, 0], [-h / 3, 0, -h / 3, 1, 1], [-h / 3, 1, -h, 1, 0], [-h, 1, -h, -1, -1]];
  for (const [a0, k0, a1, k1, side] of steps) { const first = P.length / 3; for (const r of ring) for (const [a, k] of [[a0, k0], [a1, k1]]) { const [ex, ey, b] = reach(r, k); put(r[0], r[1], ex, ey, a, b, side); } for (let i = 0; i < ring.length - 1; i++) { const a = first + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  { const first = P.length / 3; for (const u of us) { put(u, 0, 0, -1, h, 0, 1); put(u, 0, 0, -1, 0, h * .8, 0); put(u, 0, 0, -1, -h, 0, -1); } for (let i = 0; i < us.length - 1; i++) for (const k of [0, 1]) { const a = first + i * 3 + k; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } } // сгиб
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(E, 2)); g.setAttribute('leaf', new T.Float32BufferAttribute(L, 3)); g.boundingSphere = new T.Sphere(new T.Vector3(), 8); return { g, parts: Dal.thin(g, [[near.concat(I), 0], [far.concat(I), .035]]) };
}

export function makePaperView(scene, live, shade) {
  const G = live.gazeta; if (!G) return () => {}; const { S, nx, m } = G, { g: geo, parts } = leaves(G), print = PRINT ? new T.Texture(PRINT) : new T.DataTexture(new Uint8Array([255]), 1, 1); Object.assign(print, { format: T.RedFormat, flipY: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 8, needsUpdate: true });
  const all = G.halves.map((half, i) => {
    const net = new T.DataTexture(half.c, nx + 3, m + 3, T.RGBAFormat, T.FloatType), own = { net: { value: net }, size: { value: new T.Vector2(nx, m) }, pressa: { value: print }, pages: { value: new T.Vector2(...PAGES[i]) }, red: { value: new T.Vector4(...RED[i]) }, wide: { value: new T.Vector2(G.wide, G.high) }, dolls: shade.dolls, dollAt: shade.dollAt }; net.needsUpdate = true;
    const mat = new T.MeshLambertMaterial({ shadowSide: T.FrontSide }); mat.customProgramCacheKey = () => 'gazeta'; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, own); s.vertexShader = `${SHEET}\nvarying vec3 vPage, vTu, vTv, vAt;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', 'sheet(); vec3 objectNormal = gazN; vPage = vec3(position.xy / size, leaf.z); vTu = normalize(normalMatrix * gazU); vTv = normalize(normalMatrix * gazV); vAt = gazP;').replace('#include <begin_vertex>', 'vec3 transformed = gazP;')
        .replace('#include <shadowmap_vertex>', T.ShaderChunk.shadowmap_vertex.replaceAll('shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias', `vec3(${SUN.toArray().map(v => (v * .16).toFixed(4))})`)); // своей же тенью не закрывается
      s.fragmentShader = `${PAINT}\n${s.fragmentShader}`.replace('#include <color_fragment>', 'diffuseColor.rgb = sheet();').replace('#include <normal_fragment_maps>', 'normal = normalize(normal - vTu * slope.x - vTv * slope.y);')
        .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float raw = dot( geometryNormal, directLight.direction );').replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = (max(raw, 0.) + max(-raw, 0.) * thin) * directLight.color;'));
    };
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.customProgramCacheKey = () => 'gazeta-ten'; depth.onBeforeCompile = s => { s.uniforms.net = own.net; s.uniforms.size = own.size; s.vertexShader = `${SHEET}\n${s.vertexShader}`.replace('#include <begin_vertex>', 'sheet(); vec3 transformed = gazP;'); };
    const mesh = Dal.levels(new T.Mesh(geo, mat), parts); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return { net, mesh };
  });
  return (here, dt, first) => { const on = G.place === here; if (on) { geo.boundingSphere.center.set(S.mid.x, S.mid.y, S.mid.z); geo.boundingSphere.radius = S.reach + .5; } for (const { net, mesh } of all) { mesh.visible = on; mesh.frustumCulled = !first; if (G.fresh || first) net.needsUpdate = true; } if (on) G.fresh = false; };
}
