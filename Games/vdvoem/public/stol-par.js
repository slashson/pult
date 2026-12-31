// Пар над самоваром и чаем, дымок от окурка. Одна сетка, один шейдер: полоса, которая всегда повёрнута к камере вокруг своей высоты
import * as T from './lib/three.js';

// part: над чем стоит; up: на сколько ниже верха начинается; high, wide: рост и ширина в клетках; steam: 1 пар, 0 дым; thick: густота
const PUFFS = [
  { part: 'chaynik', high: 9, wide: 3.6, steam: 1, thick: .95, side: [0, 0], up: .1 },
  { part: 'samovar-verh', high: 6.5, wide: 2.6, steam: 1, thick: .85, side: [2.6, 1.2], up: .4 },
  { part: 'chay', high: 6.0, wide: 2.6, steam: 1, thick: .42, side: [0, 0], up: .8 },
  { thing: 'okurok', high: 7.5, wide: 1.5, steam: 0, thick: .85 },
];
export function makePar({ root, place, moving }) {
  const list = PUFFS.map(p => {
    if (p.thing) { const t = moving.find(m => m[0].part === p.thing)?.[0]; return t && { ...p, t }; }
    const s = place.solids.filter(q => q.part === p.part); if (!s.length) return null; const lo = k => Math.min(...s.map(q => q[k])), hi = k => Math.max(...s.map(q => q[k]));
    return { ...p, at: [(lo('x0') + hi('x1')) / 2 + p.side[0], hi('y1') - p.up, -(lo('z0') + hi('z1')) / 2 + p.side[1]] };
  }).filter(Boolean); if (!list.length) return null;
  const n = list.length, g = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), form = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', at); g.setAttribute('form', form); g.instanceCount = n;
  list.forEach((p, i) => { at.setXYZW(i, ...(p.at ?? [0, 0, 0]), 1); form.setXYZW(i, p.high, p.wide, p.steam, p.thick); });
  const m = new T.ShaderMaterial({ uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `attribute vec4 at, form; varying vec2 q; varying vec4 f; varying float on, seed;
void main() { vec4 w = modelMatrix * vec4(at.xyz, 1.); vec3 d = cameraPosition - w.xyz; d.y = 0.; float l = length(d); d /= max(l, .01); f = form; q = position.xy; seed = at.x * 1.7 + at.z; on = at.w * smoothstep(1.2, 5., l); w.xyz += vec3(d.z, 0., -d.x) * position.x * form.y + vec3(0., position.y * form.x, 0.); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec2 q; varying vec4 f; varying float on, seed; uniform float time;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float ns(vec2 p) { vec2 i = floor(p), k = fract(p); k = k * k * (3. - 2. * k); return mix(mix(h(i), h(i + vec2(1., 0.)), k.x), mix(h(i + vec2(0., 1.)), h(i + 1.), k.x), k.y); }
void main() { float t = q.y, s = time * mix(.42, .30, f.z), a; vec3 c;
  if (f.z > .5) { float way = (ns(vec2(t * 2.2 - s, seed)) - .5) * 1.0 * t, x = q.x - way, wide = .20 + .46 * t; float body = exp(-x * x / (wide * wide)); float w = ns(vec2(x * 2.2 + seed, t * 3.0 - s * 2.4)) * .62 + ns(vec2(x * 4.6 - seed, t * 6.4 - s * 3.6)) * .38; a = body * smoothstep(.22, .72, w + .16) * smoothstep(0., .10, t) * pow(1. - t, 1.1); c = vec3(1., .96, .88); }
  else { float way = (ns(vec2(t * 3.4 - s * 1.6, seed)) - .5) * 1.5 * t * t + (ns(vec2(t * 8. - s * 3., seed + 5.)) - .5) * .5 * t, x = q.x - way, wide = .055 + .20 * t * t; float curl = sin(t * 16. - s * 9.) * .16 * t * t; a = exp(-pow((x - curl) / wide, 2.)) + .75 * exp(-pow((x + curl * 1.2) / (wide * .8), 2.)); a = min(a, 1.) * smoothstep(0., .02, t) * pow(1. - t, 1.2) * mix(1., .6, t); c = vec3(.80, .80, .82); }
  a *= f.w * on * smoothstep(1., .75, abs(q.x)); if (a < .003) discard; gl_FragColor = linearToOutputTexel(vec4(c, a)); }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.castShadow = mesh.receiveShadow = false; root.add(mesh); const v = new T.Vector3(), turn = new T.Quaternion(), was = list.map(() => [0, 0, 0]);
  return { mesh, step(dt, clock) {
    m.uniforms.time.value = clock; let any = !dt; list.forEach((p, i) => { if (!p.t) return; const t = p.t; v.set(0, -t.h / 2, 0).applyQuaternion(turn.set(t.q.x, t.q.y, t.q.z, t.q.w)); const w = was[i], x = t.p.x + v.x, y = t.p.y + v.y + t.r * .4, z = -(t.p.z + v.z), far = Math.hypot(x - w[0], y - w[1], z - w[2]); if (far < .002) { if (at.getW(i) < 1) { at.setW(i, Math.min(1, at.getW(i) + dt * .5)); any = true; } return; }
      was[i] = [x, y, z]; at.setXYZW(i, x, y, z, w[1] && far / Math.max(dt, .001) > 2 ? 0 : at.getW(i)); any = true; }); if (any) at.needsUpdate = true; } }; // окурок пнули: дым пропал и снова завился, когда тот лёг
}
