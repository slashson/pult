// Банки с закрутками. Сироп настоящий: взгляд преломляется в нём, идёт до ягоды или насквозь, цвет зависит от того, сколько сиропа на пути.
import * as T from './lib/three.js';
import { JUICE, SHOT, shoulders } from './pogreb.js';
import { tile, REACH, LIFT, HEAP, MOST } from './pogreb-yagody.js';
import { COMMON, AIR } from './pogreb-svet.js';

const VERT = `attribute vec4 spot, fill, sip, flesh; varying vec3 pos, norm; varying vec4 vSpot, vFill, vSip, vFlesh, seen; uniform vec3 origin;
void main() { vSpot = spot; vFill = fill; vSip = sip; vFlesh = flesh; float r = spot.w - .11, y = mix(fill.x, fill.y, position.y); { vec3 e = cameraPosition - origin; r = mix(r, min(r, max(length(e.xz - spot.xz) - .75, .4)), smoothstep(fill.y + 1.1, fill.y + .3, e.y)); } /* камера вплотную к банке: сироп отступает от объектива, иначе передняя плоскость срезает его и от банки остаётся полоска */ vec3 p = vec3(spot.x + position.x * r, y, spot.z + position.z * r); pos = p; norm = normal; gl_Position = seen = projectionMatrix * viewMatrix * vec4(p + origin, 1.); }`;

const n = 48, frag = berry => `varying vec3 pos, norm; varying vec4 vSpot, vFill, vSip, vFlesh; uniform vec2 plunk; uniform float boil, fizz;
${COMMON}${AIR}
${berry ? `uniform highp sampler3D fruit; uniform float cube, lift, tall; uniform vec4 ball[${MOST}];
float sdf(vec3 q) { return (texture(fruit, q / cube).r * 2. - 1.) * ${REACH.toFixed(2)}; }
// Ближайшая к точке ягода: откуда смотреть от её середины до точки. r: её размер, он же её номер
vec3 closest(vec3 q, out float r) { vec4 b = ball[int(texelFetch(fruit, ivec3(min(fract(q / cube) * ${n}., vec3(${n - 1}.))), 0).g * 255. + .5)]; vec3 o = q - b.xyz; r = b.w; return o - cube * floor(o / cube + .5); }
bool gone(float up, float r) { return up > (fract(r * 91.7) - .5) * ${HEAP.toFixed(2)}; } // середина выше края горки: такой ягоды в банке нет
float room(vec3 p) { return mix(sdf(p + vec3(0., vFill.w * 1.7, 0.)), ${REACH.toFixed(2)}, smoothstep(-.5, .9, p.y - vFill.x - vFill.z)); } // сколько места вокруг точки: над горкой просторно` : ''}
// До стенки изнутри, по кругу
float side(vec3 p, vec3 d) { vec2 o = p.xz - vSpot.xz; float r = vSpot.w - .11, a = max(dot(d.xz, d.xz), 1e-5), b = dot(o, d.xz), c = min(0., dot(o, o) - r * r); return (-b + sqrt(max(0., b * b - a * c))) / a; }
// Сколько солнца дошло до точки внутри, пройдя сироп
vec3 inside(vec3 p) { vec3 L = normalize(vec3(sun.x, sun.y * .74, sun.z)); float t = side(p, L), ty = (vFill.y - p.y) / L.y; vec3 q = p + L * t; float lid = smoothstep(-.9, .9, ty - t); return exp(-vSip.rgb * min(t, max(ty, 0.))) * beam(q + sun * .8) * mix(.28, 1., lid); }
${berry ? `// Пузырьки в забытой банке: цепочками вверх вдоль стекла. o: точка от середины банки на круге радиуса R. Отдаёт куда смотрит стенка пузырька и есть ли он
vec4 bubble(vec3 o, float R, float seed) {
  float n = floor(6.28319 * R / .40), u = (atan(o.z, o.x) / 6.28319 + .5) * n, id = floor(u), h = textureLod(grain, (vec2(id, seed) + .5) / 128., 0.).x, tall = .52 + .7 * h, v = (o.y - fizz * (.5 + .8 * h)) / tall + h * 31., row = floor(v), a = textureLod(grain, (vec2(id + seed * 7., mod(row, 128.)) + .5) / 128., 0.).x, b = textureLod(grain, (vec2(mod(row, 128.), id + 53. + seed) + .5) / 128., 0.).x;
  float r = (.035 + .115 * b * b) * (1. + .35 * boil); vec2 q = vec2((fract(u) - .5) * .40 + (.17 - r) * sin(row * 2.4 + fizz * (2. + 3. * h) + a * 6.), (fract(v) - .5) * tall) / r; float l = dot(q, q); return vec4(q, sqrt(max(0., 1. - l)), smoothstep(1., .80, l) * step(a, .30 + .62 * boil));
}` : ''}
void main() {
  vec3 eye = cameraPosition - origin, D = normalize(pos - eye), N = normalize(norm); float dist = length(pos - eye); bool open = N.y > .5 && vSpot.w < 1.1; // open: наливка в стопке, она без крышки. Дед плюхнулся: по ней идут круги
  if (vSpot.w < 1.1 && !open) { float s = ${(2 * Math.PI / SHOT.facets).toFixed(5)}, a = (floor((atan(N.x, N.z) - ${SHOT.turn.toFixed(2)}) / s) + .5) * s + ${SHOT.turn.toFixed(2)}; N = normalize(mix(N, vec3(sin(a), 0., cos(a)), .8 * step(abs(N.y), .5))); } // сквозь каждую грань видно немного иначе
  if (open) { vec2 v = pos.xz - vSpot.xz; float q = length(v); N = normalize(N + vec3(v.x, 0., v.y) / max(q, .05) * sin(q * 15. - plunk.y * 17.) * plunk.x * exp(-plunk.y * 1.7) * .45); } vec3 R = refract(D, N, 1. / 1.36), C = vec3(vSpot.x, 0., vSpot.z);
  float t = side(pos, R), wall = 1., tt = 1e4; if (R.y > 0.) tt = (vFill.y - pos.y) / R.y; else if (R.y < 0.) tt = (vFill.x - pos.y) / R.y; tt = max(tt, 0.); if (N.y > .5 && R.y > -.001) tt = 0.; bool cap = tt < t; float len = min(t, tt); bool hit = false; vec3 color = vec3(0.), p;
${berry ? `
  vec3 n, u, o; float r, id; // n: куда смотрит кожица, u: то же место на круглом шаре, id: своё число у каждой ягоды
  { vec3 k = vec3(1., 1. / tall, 1.), v = R * k; float g = 0., A = dot(v, v);
    for (int i = 0; i < 44; i++) {
      p = pos + R * g; float up = p.y - vFill.x - vFill.z; if (up > lift) { if (R.y > -.02) break; g += (up - lift) / -R.y + .01; if (g > len) break; continue; }
      vec3 q = p + vec3(0., vFill.w * 1.7, 0.); o = closest(q, r); vec3 a = o * k; float B = dot(a, v), h = B * B - A * (dot(a, a) - r * r), go = max(sdf(q), gone(up - o.y, r) ? .22 : .12);
      if (h > 0.) { h = sqrt(h); float t0 = max(-g, (-B - h) / A), t1 = (-B + h) / A; if (t1 > 0. && t0 < go + .01) { if (gone(up - o.y, r)) go = max(t1, .1); else { if (g + t0 > len) break; hit = true; len = g + t0; p = pos + R * len; o += R * t0; u = normalize(o * k); n = normalize(o * k * k); break; } } }
      g += go; if (g > len) break;
    } }
  if (hit) {
    float flat1 = step(len, .01); n = normalize(mix(n, N + .35 * u, flat1)); vec3 smoothN = n; /* flat1: ягода прижалась к стеклу и расплющилась об него, внутрь неё не смотрим */ float fine = smoothstep(36., 12., dist); id = fract(r * 57.3); vec3 axis = normalize(vec3(sin(id * 40.), .8, cos(id * 71.))), ax = normalize(cross(axis, vec3(1., 0., .2))), ay = cross(axis, ax), skin = vFlesh.rgb * (.75 + .5 * id) + .02; if (vFlesh.a < 2.5 && vFlesh.a > 1.5) { axis = vec3(0., 1., 0.); ax = vec3(1., 0., 0.); ay = vec3(0., 0., 1.); } float turn = atan(dot(u, ay), dot(u, ax)), pole = dot(u, axis);
    if (vFlesh.a < 1.5) skin *= 1. - .55 * smoothstep(.90, .99, pole); // вишня: ямка от черенка
    else if (vFlesh.a < 2.5) { float w = n2(vec2(turn * 1.3 + id * 40., o.y * .5)); vec2 c = vec2(turn * 2.2, o.y * 2.4); c.x += .5 * mod(floor(c.y), 2.); vec2 f = fract(c) - .5; float b = smoothstep(.30, .05, length(f)); skin *= .74 + .42 * smoothstep(-.1, .9, cos(turn * 7. + id * 30. + 2. * w)); skin = mix(skin, skin * 1.9 + .02, .5 * smoothstep(.62, .78, w)) * (1. + .5 * b); n = normalize(n + b * .9 * fine * (f.x * normalize(vec3(-n.z, 0., n.x) + 1e-4) + f.y * vec3(0., 1., 0.))); } // огурец: полосы и пупырышки
    else if (vFlesh.a < 3.5) skin *= .84 + .6 * smoothstep(.80, .99, cos(turn * 10. + .6 * sin(pole * 7.))) * smoothstep(1., .8, abs(pole)); // крыжовник: светлые жилки от хвостика к хвостику
    else if (vFlesh.a < 4.5) { vec3 c = vec3(dot(o, ax), dot(o, ay), dot(o, axis)) * (2.7 / r) + id * 9., e = fract(c) - .5, g = fract(c + .5) - .5; if (dot(g, g) < dot(e, e)) e = g; skin *= 1.22 - 2.4 * dot(e, e); n = normalize(n + 1.5 * fine * (ax * e.x + ay * e.y + axis * e.z)); } // малина: из мелких шариков
    else skin *= 1. - .4 * smoothstep(.09, .02, abs(dot(u, ay))) * step(0., dot(u, ax) + .4); // абрикос и слива: бороздка
    vec3 L = normalize(vec3(sun.x, sun.y * .74, sun.z)); float open = clamp(.25 + 1.5 * room(p + L * .45), 0., 1.) * clamp(.4 + 1.2 * room(p + L * 1.1), 0., 1.); vec3 s = inside(p - N * max(0., .5 - len)) * SUNLIGHT; /* у самого стекла солнце идёт вдоль стенки, там тень самой банки: свет берём чуть глубже */
    open = mix(open, .7, flat1); float wrap = max(.32 * flat1, dot(n, L) * .7 + .3), thin = max(.30 * flat1, pow(1. - abs(dot(smoothN, R)), 2.));
    color = skin * (s * (wrap * (.25 + .9 * open) + thin * .55 * open + .10) + around(p) * exp(-vSip.rgb * 1.2) * 1.6) + s * open * (thin * .10 + .14 * pow(max(0., dot(reflect(R, n), L)), 9.));
  }` : ''}
  vec3 through = exp(-vSip.rgb * len * 1.7);
  if (!hit) {
    vec3 q = pos + R * len, O; vec3 n = cap ? vec3(0., -sign(R.y), 0.) : normalize(vec3(C.x - q.x, 0., C.z - q.z)); O = refract(R, n, 1.36);
    if (dot(O, O) < .1) { O = reflect(R, n); float t2 = side(q, O); through *= exp(-vSip.rgb * min(t2, 8.) * 1.7); q += O * t2; O = normalize(O + .0 * n); }
    if (cap && R.y < 0.) color = vec3(.42, .36, .28) * poleLight(q.xz) * SUNLIGHT * .5 + around(vec3(q.x, .6, q.z)) * .3; else color = env(q, O) * .82;
  }
  color *= hit ? through / max(exp(-vSip.rgb * .4), .02) * exp(-vSip.rgb * .4) : through;
  // Мутность: сироп сам светится там, куда зашло солнце
  { vec3 s = vec3(0.); float j = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837)))); for (int i = 0; i < 5; i++) { float g = len * (float(i) + j) / 5.; vec3 a = pos + R * g; s += exp(-vSip.rgb * g) * inside(a) * (vFlesh.a > 5.5 ? .45 + 1.1 * n2(vec2(a.x + a.z * .6, a.y * 1.3 - time * .12) * .028) : 1.); } float c = max(0., dot(D, sun)); color += s * (len / 5.) * SUNLIGHT * vSip.a * (.55 + 1.6 * pow(c, 3.)); }
${berry ? `  if (vFlesh.a > 5.5 && N.y < .5) for (int i = 2; i >= 0; i--) { // три слоя пузырьков, дальние тонут в мути
    float R1 = vSpot.w - .13 - .85 * float(i); vec2 o = pos.xz - vSpot.xz; float A = max(dot(R.xz, R.xz), 1e-5), B = dot(o, R.xz), q = B * B - A * (dot(o, o) - R1 * R1); if (q < 0.) continue; float t1 = (-B - sqrt(q)) / A; if (t1 > len + .1) continue; vec3 p1 = pos + R * t1, c1 = vec3(p1.x - vSpot.x, p1.y, p1.z - vSpot.z); if (p1.y > vFill.y || p1.y < vFill.x) continue; vec4 b = bubble(c1, R1, float(i) * 19.); if (b.w <= 0.) continue;
    vec3 out1 = normalize(vec3(c1.x, 0., c1.z)), side1 = vec3(-out1.z, 0., out1.x), n1 = normalize(side1 * b.x + vec3(0., b.y, 0.) + out1 * b.z); float ring = pow(1. - b.z, 1.4); vec3 s = (inside(p1) + .02) * SUNLIGHT, c = color * (1.35 - .95 * ring) + s * (.16 * ring * smoothstep(-.2, .9, dot(n1, sun)) + .9 * pow(max(0., dot(n1, normalize(sun - D))), 24.)) + around(p1) * .5 * ring; color = mix(color, c, b.w * exp(-t1 * .28)); }` : ''}
  if (open) color += env(pos, reflect(D, N)) * (.03 + .97 * pow(1. - max(0., -dot(D, N)), 5.));
  color = film(air(color)); gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
}`;

const lathe = (points, n = 40) => new T.LatheGeometry(points.map(p => new T.Vector2(...p)), n);
// Стекло: дно, плечи, горлышко. Крышка с рифлёным краем
export function shell(q) { const { r, h, lid } = q; return lathe([[.01, .10], [r * .86, .05], [r * .96, .12], [r, .36], ...shoulders(q), [lid * .93, h - .25]], 64); }
// Стопка: грани, над ними гладкий ободок, внутри круглая, дно толстое
export function tumbler({ r, h, base, facets }) { const R = r / Math.cos(Math.PI / facets), cut = lathe([[R * .84, .03], [R * .90, .10], [R * .93, base], [R * .985, h * .70], [R * .995, h * .78]], facets).toNonIndexed(); cut.computeVertexNormals(); const i = r - .15; return [cut, lathe([[r * .985, h * .76], [r, h * .80], [r, h - .08], [r - .03, h - .01], [r - .08, h + .01], [i + .02, h - .03], [i, h - .1], [i - .02, base + .16], [i - .10, base + .03], [.01, base]], 48)]; }
export function cover({ lid, h, neck }) { const g = lathe([[lid * .97, h - 1.02], [lid * 1.03, h - .98], [lid * 1.03, h - .82], [lid, h - .76], [lid, h - .14], [lid * .97, h - .04], [lid * .90, h], [lid * .84, h - .07], [lid * .40, h - .07], [lid * .36, h - .02], [.01, h - .02]], 144), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), l = Math.hypot(x, z); if (l > lid * .985 && y < h - .1 && y > h - .8) { const k = 1 + .012 * Math.cos(Math.atan2(z, x) * 36); p.setXYZ(i, x * k, y, z * k); } } g.computeVertexNormals(); return g; }

export function jars(root, look, list) {
  const slots = new Map(); // чью банку можно двигать и убавлять на ходу
  const unit = new T.CylinderGeometry(1, 1, 1, 64, 1, false); unit.translate(0, .5, 0); const kinds = new Map(); for (const m of list) { if (m.juice === 'empty') continue; const k = JUICE[m.juice].fruit ?? 'none'; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(m); }
  for (const [k, set] of kinds) {
    const g = new T.InstancedBufferGeometry(); g.index = unit.index; g.attributes.position = unit.attributes.position; g.attributes.normal = unit.attributes.normal; g.instanceCount = set.length; const put = (name, fn) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(set.flatMap(fn)), 4));
    put('spot', m => [m.x, 0, -m.z, m.wet ? m.wet + .11 : m.r]); put('fill', m => [m.y + (m.base ?? .2), m.y + m.level, m.top, (m.x * 7 + m.z) % 5]); put('sip', m => [...JUICE[m.juice].sig, JUICE[m.juice].mist]); put('flesh', m => [...JUICE[m.juice].flesh, JUICE[m.juice].skin ?? 1]);
    const more = { vertexShader: VERT, set: { side: T.FrontSide } }; if (k !== 'none') { const t = tile(k), tex = new T.Data3DTexture(t.data, t.n, t.n, t.n); Object.assign(tex, { format: T.RGFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); more.uniforms = { fruit: { value: tex }, cube: { value: t.L }, tall: { value: t.tall }, ball: { value: t.ball }, lift: { value: LIFT[k] + HEAP / 2 } }; }
    const m = new T.Mesh(g, look.make(frag(k !== 'none'), more)); m.frustumCulled = false; m.renderOrder = -2; m.raycast = () => {}; /* место каждой банки знает только шейдер */ root.add(m);
    set.forEach((q, i) => { if (q.brew) slots.set(q, { set({ x, z, level, mist }) { const { spot, fill, sip } = g.attributes; spot.array[i * 4] = x; spot.array[i * 4 + 2] = z; fill.array[i * 4 + 1] = level; fill.array[i * 4 + 2] = Math.min(q.top, level - 2.4); sip.array[i * 4 + 3] = JUICE[q.juice].mist * mist; spot.needsUpdate = fill.needsUpdate = sip.needsUpdate = true; } }); });
  }
  return slots;
}
