// Удар по экрану, общий для чиха и зуба: кольцо ряби от точки, размытие скорости и цветная кайма. Одна сетка на весь экран.
// Своей копии кадра нет: читает общую из air.js и просит её, только когда есть что искажать. Ничего не происходит: ни копии, ни прохода.
//   lens.hit(x, y, z, power, { reach, width, keep })   кольцо от точки в клетках игры, power 0..1. keep: { x, y, z, r } кого не корёжить, он остаётся резким
//   lens.rush(k, x, y, z)      размытие скорости на этот кадр, k 0..1, к точке. Звать каждый кадр, пока нужно
//   lens.tick(dt)              раз в кадр, до air.draw. Зовёт chih-vid.js
import * as T from './lib/three.js';

const RINGS = 3, LIFE = .5, { max, min, tan } = Math;
const FRAGMENT = `
uniform sampler2D grab; uniform float wide, rush, time; uniform vec2 to; uniform vec4 ring[${RINGS}]; uniform float kind[${RINGS}]; uniform vec3 keep[${RINGS}]; varying vec2 at;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
vec3 pick(vec2 p, vec2 split) { return vec3(texture2D(grab, clamp(p + split, .001, .999)).r, texture2D(grab, clamp(p, .001, .999)).g, texture2D(grab, clamp(p - split, .001, .999)).b); }
void main() {
  vec2 push = vec2(0.); float light = 0.;
  for (int i = 0; i < ${RINGS}; i++) { // xy середина, z радиус, w сила; kind: ширина
    if (ring[i].w <= 0.) continue; vec2 d = (at - ring[i].xy) * vec2(wide, 1.); float r = length(d), q = (r - ring[i].z) / kind[i], wave = exp(-q * q * 1.6) * smoothstep(keep[i].z * .75, keep[i].z * 1.6 + .001, length((at - keep[i].xy) * vec2(wide, 1.)));
    push -= d / max(r, 1e-4) * vec2(1. / wide, 1.) * wave * q * ring[i].w; light += wave * max(0., 1. - abs(q) * .9) * ring[i].w;
  }
  vec2 way = to - at; float far = length(way * vec2(wide, 1.)), edge = smoothstep(.16, .85, far) * rush; vec3 sum = vec3(0.); vec2 split = push * .32 + way * edge * .02; // красный и синий расходятся: цветная кайма
  if (edge > .003) { // к краям картинка тянется к точке, у самой точки остаётся резкой. Одна выборка на шаг: на 27, как было, у видеокарты в миг чиха не хватало времени. Шаги стоят веером поперёк каймы, от красного края к синему
    float start = grain(gl_FragCoord.xy + time * 61.); vec3 all = vec3(0.); for (int i = 0; i < 14; i++) { float k = (float(i) + start) / 14., s = fract(float(i) * .618 + .3 * start) * 2. - 1.; vec3 w = (1. - k * .55) * vec3(clamp(.5 + s, 0., 1.), 1. - .6 * abs(s), clamp(.5 - s, 0., 1.)); sum += texture2D(grab, clamp(at + push + way * edge * k * .17 + split * s * 2., .001, .999)).rgb * w; all += w; } sum /= all;
    float a = atan(way.y, way.x * wide), line = hash(floor(a * 46.) + floor(time * 26.) * 7.); sum += vec3(.9, .96, 1.) * smoothstep(.93, 1., line) * smoothstep(.42, 1.05, far) * rush * .2 * (1. - abs(fract(a * 46.) - .5) * 2.);
  } else sum = pick(at + push, split);
  gl_FragColor = vec4(sum + light * vec3(.9, 1.1, 1.2), 1.);
}`;

export function makeLens(air, camera) {
  const rings = [], corner = new T.Vector2(), spot = new T.Vector3(), goal = new T.Vector2(.5, .5); let rush = 0, time = 0, warm = 0;
  const u = { ...air.uniforms, wide: { value: 1 }, rush: { value: 0 }, time: { value: 0 }, to: { value: goal }, ring: { value: Array.from({ length: RINGS }, () => new T.Vector4()) }, kind: { value: Array(RINGS).fill(.1) }, keep: { value: Array.from({ length: RINGS }, () => new T.Vector3()) } };
  const sheet = new T.BufferGeometry(); sheet.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); // один треугольник больше экрана
  const mesh = new T.Mesh(sheet, new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, toneMapped: false })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -100; air.scene.add(mesh);
  const calm = () => !!globalThis.Pult?.settings?.calm; // просили меньше движения: экран не трогаем
  // Точка игры на экране, 0..1. Отдаёт, далеко ли она, а сзади камеры 0
  const place = (x, y, z, out) => { spot.set(x, y, -z).applyMatrix4(camera.matrixWorldInverse); const deep = -spot.z; if (deep < .1) return 0; spot.applyMatrix4(camera.projectionMatrix); out.set(spot.x * .5 + .5, spot.y * .5 + .5); return deep; };
  // За краем экрана точка тянет слабее, а дальше чем на две трети экрана за ним никак. Бот бил вниз сбоку от самой камеры, точка улетала на десятки экранов, и размазывало всю картинку
  const seen = p => max(0, min(1, (1.2 - max(Math.abs(p.x - .5), Math.abs(p.y - .5))) / .6)), there = new T.Vector2();

  return {
    hit(x, y, z, power = 1, { reach = 7, width = 1.1, keep = null } = {}) { if (rings.length >= RINGS) rings.shift(); rings.push({ x, y, z, power, reach, width, keep, t: 0 }); },
    rush(k, x, y, z) { if (k <= rush || !place(x, y, z, there)) return; k = min(1, k * seen(there)); if (k > rush) { rush = k; goal.copy(there); } },
    tick(dt = 0) {
      time += dt; let busy = 0; const high = 2 * tan(camera.fov * Math.PI / 360); for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt; if (rings[i].t > LIFE) rings.splice(i, 1); }
      u.ring.value.forEach((v, i) => { v.w = 0; const r = rings[i], deep = r ? place(r.x, r.y, r.z, corner) : 0; if (!deep) return; const k = r.t / LIFE, s = 1 / (deep * high); v.set(corner.x, corner.y, r.reach * (1 - (1 - k) ** 2.2) * s, r.power * (1 - k) ** 1.5 * min(.075, .55 * s) * seen(corner)); u.kind.value[i] = max(.02, r.width * (.5 + k) * s); const q = r.keep, far = q ? place(q.x, q.y, q.z, corner) : 0; u.keep.value[i].set(corner.x, corner.y, far ? q.r / (far * high) : 0); busy = max(busy, v.w); });
      const k = rush, first = warm < 2; rush = 0; if (first) warm++; mesh.visible = first || !calm() && (busy > .0004 || k > .01); if (!mesh.visible) return; // первые два кадра вхолостую: видеокарта готовит шейдер заранее
      u.wide.value = camera.aspect; u.rush.value = k; u.time.value = time % 100; air.want = true;
    },
  };
}
