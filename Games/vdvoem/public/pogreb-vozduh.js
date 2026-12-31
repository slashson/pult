// Воздух «Погреба»: видимые лучи и дымка. Перед камерой 48 слоёв воздуха, каждый 160×90 точек, все на одном листе.
// Сначала в каждой точке считаем, сколько света ловит пыль, потом складываем слои от глаза вдаль. Поверхности, стекло и сироп только читают готовое: это во много раз дешевле, чем шагать лучом в каждой точке экрана, и нет зерна.
// Считается для каждой половины экрана заново, прямо перед её рисованием.
import * as T from './lib/three.js';
import { SCREEN, SHOT, VENT, SIZE } from './pogreb.js';
import { COMMON, FOG, PUFFS, f } from './pogreb-svet.js';

const { w, h, d, cx, cy, near, far } = FOG, QUAD = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', edge = k => `(${f(near)} * exp(${f(Math.log(far / near) / d)} * ${k}))`;
const SCATTER = `uniform vec3 eye, ray0, rayX, rayY; uniform float vent; uniform vec4 spray; uniform vec4 puffs[${PUFFS}]; uniform float puffK[${PUFFS}];
${COMMON}
// Солнце идёт через ветки и морозное стекло: поперёк луча оно неровное, вдоль ровное. Поэтому видны отдельные струи, и они медленно дышат
float strands(vec3 p) { vec2 q = vec2(dot(p, SIDE), dot(p, OVER)); float a = n2(q * .0061 + vec2(time * .00042, 0.)), b = n2(q * .0193 + vec2(3.1, time * .0005)); return smoothstep(.22, .80, a * .62 + b * .38); }
const vec3 HOLES[${SCREEN.holes.length}] = vec3[](${SCREEN.holes.map(q => `vec3(${q.map(f).join(', ')})`).join(', ')});
// Луч прошёл через стопку: дальше он рубиновый
vec3 ruby(vec3 p) { vec2 o = p.xz - vec2(${f(SHOT.x)}, ${f(-SHOT.z)}); float t = -dot(o, sun.xz) / dot(sun.xz, sun.xz), y = p.y + sun.y * t; return t < 0. ? vec3(1.) : mix(vec3(1.), vec3(1.35, .13, .26), smoothstep(${f(SHOT.wet + .1)}, ${f(SHOT.wet - .12)}, length(o + sun.xz * t)) * smoothstep(${f(SHOT.base - .3)}, ${f(SHOT.base + .1)}, y) * smoothstep(${f(SHOT.level + .1)}, ${f(SHOT.level - .15)}, y)); }
float whirl(vec3 p) { return n2(p.xz * .0051 + vec2(time * .0007, p.y * .009)); }
float stir(vec3 p) { float d = 0.; for (int i = 0; i < ${PUFFS}; i++) { vec3 v = p - puffs[i].xyz; d += puffK[i] * exp(-dot(v, v) / (puffs[i].w * puffs[i].w)); } return d; } // пыль, поднятая дедами
// Тонкие лучи из сучков. Клеткам воздуха они мелки: берём не точки, а сколько пути внутри луча прошёл взгляд в этом слое, иначе вблизи луч распадается на бусины. wide: ширина клетки воздуха на этом расстоянии
vec3 needles(vec3 ray, float z0, float z1, float phase, float wide) {
  vec3 sum = vec3(0.), a1 = ray - sun * dot(ray, sun); float A = max(dot(a1, a1), 1e-5);
  for (int i = 0; i < ${SCREEN.holes.length}; i++) {
    vec3 o = eye - vec3(${f(SCREEN.x0)}, HOLES[i].x, -HOLES[i].y); o -= sun * dot(o, sun); float B = dot(o, a1), t = -B / A, far = dot(o, o) - B * B / A, r = HOLES[i].z * .92, R = sqrt(r * r + wide * wide), in1 = 0.; if (far > R * R * 5.) continue;
    for (int j = 0; j < 2; j++) { float s = R * R * (j == 0 ? .80 : .35), k = sqrt(A / s); in1 += (j == 0 ? 1.6 : -.6) * exp(-far / s) * (tanh(clamp(1.2 * (z1 - t) * k, -5., 5.)) - tanh(clamp(1.2 * (z0 - t) * k, -5., 5.))) * .886 / k; } // середина луча ровная, край мягкий: иначе по краю видны клетки. clamp: от больших чисел tanh даёт не число, и на экране чёрная дыра
    vec3 p = eye + ray * clamp(t, z0, z1); if (p.x > ${f(SCREEN.x0)} || p.y < 0.) continue; sum += ruby(p) * SUNLIGHT * (max(0., in1) / (z1 - z0) * r * r / (R * R)) * dedShade(p) * phase * (.075 + .10 * stir(p)) * (.6 + .5 * whirl(p)) * woke(p) * smoothstep(${f(SCREEN.x0)}, ${f(SCREEN.x0 - .4)}, p.x);
  } return sum;
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), size = ivec2(${w}, ${h}), cell = px / size; float k = float(cell.x + cell.y * ${cx}); vec2 uv = (vec2(px - cell * size) + .5) / vec2(size); vec3 ray = ray0 + rayX * uv.x + rayY * uv.y; float len = length(ray), z0 = ${edge('k')}, z1 = ${edge('(k + 1.)')}, c = max(0., dot(ray / len, sun)), phase = .42 + 1.25 * pow(c, 3.) + 1.5 * pow(c, 14.); vec3 sum = vec3(0.); float thick = 0.;
  for (int j = 0; j < 2; j++) {
    vec3 p = eye + ray * mix(z0, z1, .25 + .5 * float(j)); if (p.x > XW || -p.z > ZW || p.y < 0. || p.y > 34.) continue; float swirl = whirl(p), body = (.72 + .55 * swirl) * (.72 + .28 * smoothstep(0., 5., p.y)), dust = stir(p);
    if (spray.w > 0.) { vec2 o = p.xz - spray.xz; dust += spray.w * 1.4 * exp(-dot(o, o) / 9.) * smoothstep(spray.y + 1.5, spray.y - 2., p.y) * (.5 + swirl); } // водяная пыль вокруг струи
    float shade = dedShade(p); vec3 b = beam(p), s = b * (.34 + .66 * juice(b)) * (.22 + 1.5 * strands(p)) * twig(p) * shade * SUNLIGHT * phase * (.0205 * body + .10 * dust);
    if (vent > 0.) { float t = (-ZW - p.z) / sun.z; vec2 a = p.xy + sun.xy * t; s += SUNLIGHT * vent * smoothstep(${f(VENT.x0 - .4)}, ${f(VENT.x0 + .9)}, a.x) * smoothstep(${f(VENT.x1 + .4)}, ${f(VENT.x1 - .9)}, a.x) * smoothstep(${f(VENT.y0 - .4)}, ${f(VENT.y0 + .9)}, a.y) * smoothstep(${f(VENT.y1 + .4)}, ${f(VENT.y1 - .9)}, a.y) * phase * (.005 + .010 * swirl) * (.25 + strands(p)) * (1. - smoothstep(16., 17.5, p.y) * step(-p.z, 30.)); } // луч из распахнутой форточки
    vec3 g = p - gem; if (dot(g, g) < 500.) s += rainbow(p) * .022;
    sum += s + around(p) * (.0040 * body + .03 * dust); thick += .0062 * body + .05 * dust;
  }
  { vec3 m = eye + ray * (z0 + z1) * .5; if (m.z > ${f(-(SCREEN.z1 + 4))} && m.x < ${f(SCREEN.x0 + 1)}) sum += 2. * needles(ray, z0, z1, phase, length(rayX) / ${f(w)} * z1 * .8); }
  float step1 = (z1 - z0) * len * .5; gl_FragColor = vec4(sum * step1, thick * step1);
}`;
const GATHER = `uniform sampler2D slices; void main() { ivec2 px = ivec2(gl_FragCoord.xy), size = ivec2(${w}, ${h}), cell = px / size, at = px - cell * size; int k = cell.x + cell.y * ${cx}; vec3 sum = vec3(0.); float T = 1.;
  for (int j = 0; j <= k; j++) { vec4 v = texelFetch(slices, ivec2(j % ${cx}, j / ${cx}) * size + at, 0); sum += v.rgb * T * (1. - .5 * v.a); T *= exp(-v.a); } gl_FragColor = vec4(sum, T); }`;

export function makeAir(scene, root, look) {
  const target = () => new T.WebGLRenderTarget(w * cx, h * cy, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }), A = target(), B = target(), U = look.uniforms, own = { eye: { value: new T.Vector3() }, ray0: { value: new T.Vector3() }, rayX: { value: new T.Vector3() }, rayY: { value: new T.Vector3() } };
  const flat = new T.Camera(), page = new T.Scene(), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = (m) => { const q = new T.Mesh(tri, m); q.frustumCulled = false; page.add(q); return q; }, off = { depthTest: false, depthWrite: false };
  const first = quad(look.make(SCATTER, { vertexShader: QUAD, uniforms: own, set: off })), last = quad(new T.ShaderMaterial({ uniforms: { slices: { value: A.texture } }, vertexShader: QUAD, fragmentShader: GATHER, ...off })); U.fogMap.value = B.texture; const turn = (M, x, y, z, to) => to.set(x, y, z).transformDirection(M).multiplyScalar(Math.hypot(x, y, z));
  // Пустая вещь, которую рисуют самой первой, сразу после теней: в этот миг и считаем воздух для этой камеры
  const hook = new T.Mesh(tri.clone(), new T.MeshBasicMaterial({ colorWrite: false, ...off })); hook.geometry.setDrawRange(0, 0); hook.frustumCulled = false; hook.renderOrder = -1000; root.add(hook);
  hook.onBeforeRender = (renderer, s, camera) => {
    if (!camera.isPerspectiveCamera) return; const P = camera.projectionMatrix.elements, M = camera.matrixWorld, a = 1 / P[0], b = 1 / P[5]; own.eye.value.setFromMatrixPosition(M).sub(U.origin.value); turn(M, -a, -b, -1, own.ray0.value); turn(M, 2 * a, 0, 0, own.rayX.value); turn(M, 0, 2 * b, 0, own.rayY.value);
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, shade = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; first.visible = true; last.visible = false; renderer.setRenderTarget(A); renderer.render(page, flat); first.visible = false; last.visible = true; renderer.setRenderTarget(B); renderer.render(page, flat); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shade; if (camera.viewport) renderer.state.viewport(camera.viewport);
  };
}
