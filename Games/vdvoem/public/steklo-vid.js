// Стекло на экране: целые вещи, трещины, осколки и блёстки. Правил здесь нет: что бьётся, решает things.js, куда летят куски, считает steklo.js.
// Все осколки сразу это одна сетка: у каждого своё место в буфере, а где он сейчас, видеокарта берёт из маленькой картинки spot (5 точек на кусок). Поэтому сотня кусков стоит столько же, сколько один.
// Копии кадра здесь нет, стекло рисуется в саму сцену. На площадке отражает её закатное небо, ловит её солнце и стоит в её тени (svet.js, svetOn = 1), в других местах придуманное холодное небо. Экран пополам: считаем раз в кадр, рисуется оно в обеих половинах само.
import * as T from './lib/three.js';
import { MIX } from './air.js';
import { placeOf } from './places.js';
import { MOST, SIZE, chunk, flat, makeShards, neckOf, sheets, slope, wall, wide } from './steklo.js';
import { tableBits } from './stol-steklo.js';
import { svetGLSL, svetUniforms } from './svet.js';

const WIDE = 20, BURSTS = 14, GRAINS = 110, SHINE = 1.25; // чисел на кусок в картинке spot, вспышек блёсток сразу, блёсток в каждой и сколько секунд они живут
const { PI, min, max, hypot, cos, sin, random } = Math, PLAIN = '#bfeeff', HOT = [1, .32, .05, .7];
const HIDE = 'gl_Position = vec4(2., 2., 2., 1.);';

// Где кусок: место и видно ли, поворот, цвет и густота, а дальше сияние трещин, держится ли (−1 ещё не треснул, 0 треснул и стоит, 1 летит), случай и призрак. Пятая точка только для стола: где кусок был в целой вещи
const WHERE = `
uniform highp sampler2D spot;
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
// Свет площадки в точке куска: рассеянный, снизу от пола, дымка и видно ли отсюда солнце. Считаем по углам, а не по точкам экрана
const DAY = `
varying vec4 vAir, vFar; varying vec3 vLow; vec3 shown(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(.41667)) - .055, step(vec3(.0031308), c)); }`;
const SUNNY = `
uniform highp sampler2DShadow svetShade; uniform float svetGrid; uniform mat4 see;
float sunny(vec3 p) { vec4 k = see * vec4(p, 1.); if (any(lessThan(k.xyz, vec3(0.))) || any(greaterThan(k.xyz, vec3(1.)))) return 1.; float e = .5 / svetGrid, z = k.z - .0015, s = 0.; for (int i = 0; i < 4; i++) s += texture(svetShade, vec3(k.xy + e * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), z)); return smoothstep(.02, .45, s * .25); } // стекло тень почти не держит, поэтому половины света довольно`;
const LIGHT = shade => `
  vAir = vec4(0.); vLow = vec3(0.); vFar = vec4(0.); if (svetOn > .5) { vec3 c = mix(vec3(a.xy, -a.z), vP, .5), h = svetHaze(vec3(0.), vP); float k = 1. - svetHaze(vec3(1.), vP).g + h.g; vAir = vec4(svetAir(c, vN), ${shade ? 'sunny(c)' : '1.'}); vLow = svetAir(c, vec3(0., -1., 0.)); vFar = vec4(shown(svetGrade(h / max(k, .001))), k); }`;
const PLACE = (what, day = '', light = '') => `${day}
${what === 'whole' ? 'attribute float who;' : ''}
attribute float mark; varying vec3 vP, vN; varying float vMark, vSide; varying vec4 vTint, vMore; ${WHERE}
void main() {
  int s = ${what === 'whole' ? 'int(who + .5)' : `gl_VertexID / ${SIZE}`}; vec4 a = texelFetch(spot, ivec2(0, s), 0), q = texelFetch(spot, ivec2(1, s), 0); vTint = texelFetch(spot, ivec2(2, s), 0); vMore = texelFetch(spot, ivec2(3, s), 0);
  vec3 p = a.xyz + turn(q, position), n = turn(q, normal + step(-.5, vMore.y) * step(vMore.y, .5) * .16 * (vec3(fract(vMore.z * 13.7), fract(vMore.z * 37.1), fract(vMore.z * 91.3)) - .5)); vP = vec3(p.xy, -p.z); vN = vec3(n.xy, -n.z); vSide = step(1.5, mark); vMark = min(mark, 1.);${light}
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (a.w < .5) { ${HIDE} }
}`;
// Тень: чистое стекло держит четверть света, цветное половину, а край куска весь свет. Поэтому в карту тени идёт каждая четвёртая точка или каждая вторая, и размывает их сама карта
const SHADE = what => PLACE(what).replace('varying vec3 vP, vN;', 'vec3 vP, vN;').replace('varying float vMark, vSide; varying vec4 vTint, vMore;', 'varying float vMark; float vSide; vec4 vTint, vMore; varying vec2 vGone;').replace(/\}$/, 'vGone = vec2(vMore.w, vTint.a); }');
const SHADE_INK = `
#include <packing>
varying float vMark; varying vec2 vGone; void main() { vec2 q = mod(floor(gl_FragCoord.xy), 2.); bool rim = vMark > 1. - fwidth(vMark) * .8; if (vGone.x > 0. || !rim && (vGone.y > .3 ? abs(q.x - q.y) : q.x + q.y) > .5) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }`;
const INK = `${DAY}${svetGLSL}
varying vec3 vP, vN; varying float vMark, vSide; varying vec4 vTint, vMore; uniform float clock; uniform vec3 sunAt;
// Небо в отражении: снизу пол, сверху холодный свет или настоящее небо площадки, и два светлых окна, по ним и видно, что это стекло
vec3 sky(vec3 r) {
  vec3 c = svetOn > .5 ? shown(svetGrade(svetMirror(r, 0., vLow, 1.))) : mix(vec3(.10, .13, .17), vec3(.46, .60, .80), smoothstep(-.35, .85, r.y)); float a = dot(r, vec3(.66, .28, -.70)), b = dot(r, vec3(-.52, .42, .74));
  c += (vec3(.75, .88, 1.) * (.62 * smoothstep(.045, .02, abs(a - .62)) + .40 * smoothstep(.018, .006, abs(a - .72))) + vec3(1., .93, .80) * .6 * smoothstep(.06, .03, abs(b - .55))) * (svetOn > .5 ? .7 : 1.); return c; }
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float d = dot(n, v); if (d < 0.) { n = -n; d = -d; }
  float glow = vMore.x, ghost = vMore.w, loose = step(.5, vMore.y), near_ = step(-.5, vMore.y), w = max(fwidth(vMark), 1e-4), thin = clamp(.45 / w, 0., 1.), line = (1. - vSide) * smoothstep(1. - w * mix(1.35, 2.1, loose), 1. - w * mix(.35, .7, loose), vMark) * thin * near_, side = vSide * mix(.12 * near_, 1., loose); // край куска: полоска в пару точек, как бы далеко он ни был. Пока кусок стоит на месте, это трещина, тонкая
  bool day = svetOn > .5; vec3 way = day ? svetWay : sunAt, r = reflect(-v, n); float f = .06 + .94 * pow(1. - d, 4.), s = max(dot(r, way), 0.), sun = day ? (pow(s, 300.) * 5. + pow(s, 44.) * 1.5 + pow(s, 9.) * .16) * vAir.a : pow(s, 260.) * 5. + pow(s, 26.) * .55;
  vec3 rainbow = .5 + .5 * cos(6.2832 * (d * 1.7 + vMore.z * 3. + vec3(0., .33, .67))), edge = mix(day ? vec3(.74, .97, .92) : vec3(.86, 1., 1.), rainbow * 1.35, .42) * mix(vec3(1.), vTint.rgb, .35);
  float dense = vTint.a * (day ? mix(.36, 1.1, smoothstep(.14, .32, vTint.a)) : 1.); vec3 lit = day ? shown(svetGrade(vAir.rgb * 1.5 + svetSunC * (vAir.a * (.2 + .5 * abs(dot(n, way)))))) : vec3(.62 + .38 * max(dot(n, sunAt), 0.)), warm = day ? vec3(1., .90, .70) : vec3(1., .97, .90);
  float back = day ? f : f * .85 + .10; vec3 c = vTint.rgb * dense * lit + sky(r) * back + warm * sun; float al = dense + (day ? back : f * .42) + min(.5, sun * .4); // днём отражение закрывает то, что за стеклом: светлее неба оно не бывает
  c += edge * (day ? (line * .56 + side * .58) * (.15 + lit) * mix(vec3(1.), vec3(1.14, .98, .78), vAir.a) + (line * 1.3 + side * .5) * glow : line * (mix(.62, .40, loose) + 1.3 * glow) + side * (.24 + .28 * lit + .5 * glow)); al += line * .36 + side * .30;
  if (day) c = mix(c, vFar.rgb * min(al, 1.), vFar.a);
  if (ghost > 0.) { c = vec3(.86, 1., 1.) * line * ghost * 1.2; al = line * ghost * .2; } gl_FragColor = vec4(c, clamp(al, 0., 1.));
}`;
// Блёстки: мелкое крошево, которое считать движку незачем. Летит из листа, сверкает и гаснет
const DUST = `
uniform vec4 from[${BURSTS}], wideA[${BURSTS}], wideB[${BURSTS}], push[${BURSTS}]; uniform float clock; varying vec2 vAt; varying vec4 vInk;
float h(float n) { return fract(sin(n * 78.233 + .37) * 43758.5453); }
void main() {
  int g = gl_VertexID / 4, b = g / ${GRAINS}, k = gl_VertexID - g * 4; float id = float(g), age = clock - from[b].w, life = ${SHINE.toFixed(2)} * (.35 + .65 * h(id + 7.)); vec2 at = vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.);
  if (age < 0. || age > life) { ${HIDE} vInk = vec4(0.); vAt = at; return; }
  vec3 o = from[b].xyz + wideA[b].xyz * (h(id) * 2. - 1.) + wideB[b].xyz * (h(id + 3.) * 2. - 1.), out_ = o - push[b].xyz; out_.y *= .35; out_ = normalize(out_ + vec3(0., .001, 0.));
  vec3 v = out_ * push[b].w * (.25 + h(id + 11.)) + vec3(h(id + 17.) - .5, h(id + 19.) * 1.3 - .15, h(id + 23.) - .5) * 5.; float slow = (1. - exp(-age * 2.2)) / 2.2; vec3 p = o + v * slow + vec3(0., -9. * age * age, 0.); p.y = max(p.y, wideA[b].w + .02);
  float left = 1. - age / life, blink = pow(max(.5 + .5 * sin(clock * (22. + 40. * h(id + 29.)) + id * 2.4), 0.), 5.), size = (.010 + .026 * h(id + 31.)) * (.55 + 1.3 * blink); vec4 q = viewMatrix * vec4(p.xy, -p.z, 1.); size = max(size, -q.z * .0011); q.xy += at * size; gl_Position = projectionMatrix * q;
  vec3 hue = .5 + .5 * cos(6.2832 * (h(id + 37.) + vec3(0., .33, .67))); vInk = vec4(mix(vec3(.85, .97, 1.), hue * 1.4, .4) * (.25 + 1.9 * blink), 1.) * min(1., left * 2.5); vAt = at; }`;
const DUST_INK = 'varying vec2 vAt; varying vec4 vInk; void main() { float d = abs(vAt.x) + abs(vAt.y); float k = smoothstep(1., .15, d); gl_FragColor = vec4(vInk.rgb * k, 0.); }';

/* ---------- целая вещь ---------- */
// Точки в осях самой вещи. Лист и ящик из тех же кусков, что и осколки, круглое точим на станке
function whole(t) {
  const P = [], N = [], K = []; if (t.shape === 'box') { for (const s of sheets(t)) { const q = chunk([[-s.a, -s.b], [s.a, -s.b], [s.a, s.b], [-s.a, s.b]], s); for (let i = 0; i < q.many * 3; i++) { P.push(q.P[i] + q.c[i % 3]); N.push(q.N[i]); } for (let i = 0; i < q.many; i++) K.push(q.K[i]); } return { P, N, K }; }
  const pts = [], th = wall(t), h = t.h / 2, n = neckOf(t), add = (r, y, k = 0) => pts.push([max(r, 1e-4), y, k]);
  if (t.shape === 'ball') for (let i = 0; i <= 20; i++) add(sin(i / 20 * PI) * t.r, -cos(i / 20 * PI) * t.r);
  else { add(0, -h); add(t.r * .86, -h); add(t.r * .97, -h + t.r * .05); add(t.r, -h + t.r * .16); if (n) { const s = slope(t); for (let i = 0; i <= 10; i++) { const y = h - s + s * i / 10; add(wide(t, y), y); } add(n.r, h + n.h * .8); add(n.r * 1.22, h + n.h * .82, .5); add(n.r * 1.22, h + n.h * .98, 1); add(n.r * .8, h + n.h, 1); } else if (t.open) { add(t.r, h - .03); add(t.r, h, 1); add(t.r - th, h, 1); add(t.r - th, h - .03); add(t.r - th, -h + th * 2.2); add(t.r * .7, -h + th * 1.2); add(0, -h + th); } else { add(t.r, h - t.r * .1); add(t.r * .93, h, 1); add(0, h); } }
  const seg = 30, ring = pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = hypot(dr, dy) || 1; return [dy / l, -dr / l]; }), put = (i, j) => { const f = j / seg * PI * 2, [r, y, k] = pts[i], [nr, ny] = ring[i]; P.push(sin(f) * r, y, cos(f) * r); N.push(sin(f) * nr, ny, cos(f) * nr); K.push(k); };
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < seg; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) put(i + a, j + b); return { P, N, K };
}

export function makeGlassView(scene, level) {
  const { things } = level, S = things.shards = makeShards(level), all = things.glass, rows = MOST + all.length, data = new Float32Array(rows * WIDE), spot = new T.DataTexture(data, WIDE / 4, rows, T.RGBAFormat, T.FloatType); spot.needsUpdate = true;
  const u = { ...svetUniforms, spot: { value: spot }, clock: { value: 0 }, sunAt: { value: new T.Vector3(-.379, .758, .531) }, see: { value: new T.Matrix4() } }, shaded = !!svetUniforms.svetShade.value, tint = new T.Color(), tone = t => { tint.set(t.color ?? PLAIN).convertLinearToSRGB(); return [tint.r, tint.g, tint.b, t.dense ?? (t.color ? .34 : .13)]; }, ink = (what, side) => new T.ShaderMaterial({ uniforms: u, vertexShader: PLACE(what, `${DAY}${svetGLSL}${shaded ? SUNNY : ''}`, LIGHT(shaded)), fragmentShader: INK, side, ...MIX }), shade = what => new T.ShaderMaterial({ uniforms: u, vertexShader: SHADE(what), fragmentShader: SHADE_INK, side: T.DoubleSide });
  const f = (a, n) => new T.Float32BufferAttribute(a, n), put = (geometry, what, side, order, shadow = true) => { const mesh = new T.Mesh(geometry, ink(what, side)); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.castShadow = shadow; if (shadow) mesh.customDepthMaterial = shade(what); scene.add(mesh); return mesh; };
  const write = (row, x, y, z, on, q, c, glow, free, lot, ghost) => { const i = row * WIDE; data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = on; data[i + 4] = q.x; data[i + 5] = q.y; data[i + 6] = q.z; data[i + 7] = q.w; data[i + 8] = c[0]; data[i + 9] = c[1]; data[i + 10] = c[2]; data[i + 11] = c[3]; data[i + 12] = glow; data[i + 13] = free; data[i + 14] = lot; data[i + 15] = ghost; };

  // Целые: у каждого места своя сетка, соседний уровень не рисуем. Сначала дальние стенки, потом ближние
  const groups = new Map(); all.forEach((t, i) => { t.tone = tone(t); if (t.part) return; /* целую вещь стола рисует stol-vid.js */ const at = placeOf(level, t.home); if (!groups.has(at)) groups.set(at, { P: [], N: [], K: [], W: [] }); const g = groups.get(at), q = whole(t); for (const k of 'PNK') for (const v of q[k]) g[k].push(v); for (let n = 0; n < q.K.length; n++) g.W.push(MOST + i); });
  const wholes = [...groups].map(([at, { P, N, K, W }]) => { const g = new T.BufferGeometry(); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('mark', f(K, 1)); g.setAttribute('who', f(W, 1)); return [at, [put(g, 'whole', T.FrontSide, 4, true), put(g, 'whole', T.BackSide, 4.1, false)]]; }); // z на экране обратный, поэтому лицо и изнанка поменялись
  // Осколки
  const g = new T.BufferGeometry(), P = new T.BufferAttribute(S.P, 3), N = new T.BufferAttribute(S.N, 3), K = new T.BufferAttribute(S.K, 1); for (const a of [P, N, K]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('mark', K); const bits = put(g, 'bit', T.DoubleSide, 4.2), crumbs = all.some(t => t.part) ? tableBits(g, SIZE, u.spot) : null; if (crumbs) scene.add(...crumbs.list); // на столе те же куски, но его светом и с преломлением
  // Блёстки
  const v4 = () => Array.from({ length: BURSTS }, () => new T.Vector4(0, -99, 0, -99)), d = { from: { value: v4() }, wideA: { value: v4() }, wideB: { value: v4() }, push: { value: v4() }, clock: u.clock }, dg = new T.BufferGeometry(), total = BURSTS * GRAINS; dg.setAttribute('position', f(new Float32Array(total * 12), 3)); dg.setIndex(Array.from({ length: total }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat());
  const dust = new T.Mesh(dg, new T.ShaderMaterial({ uniforms: d, vertexShader: DUST, fragmentShader: DUST_INK, ...MIX, side: T.DoubleSide })); dust.frustumCulled = false; dust.renderOrder = 4.4; scene.add(dust); let next = 0, clock = 0, warm = 0; const calm = () => !!globalThis.Pult?.settings?.calm;
  function sparkle(set) {
    const { t, b } = set, i = next++ % BURSTS, q = new T.Quaternion(b.q.x, b.q.y, b.q.z, b.q.w), thin = flat(t), sizes = t.shape === 'box' ? t.size : [t.r * 2, t.h ?? t.r * 2, t.r * 2], order = [0, 1, 2].sort((x, y) => sizes[y] - sizes[x]), axis = k => new T.Vector3(...[0, 1, 2].map(j => j === k ? sizes[k] / 2 : 0)).applyQuaternion(q), a = axis(order[0]), c = axis(order[1]), low = things.floor?.({ x: b.p.x, y: b.p.y, z: b.p.z }) ?? 0;
    d.from.value[i].set(b.p.x, b.p.y, b.p.z, clock + (b.wait ?? 0)); d.wideA.value[i].set(a.x, a.y, a.z, Math.max(-50, Math.min(b.p.y - .1, low === -Infinity ? 0 : low))); d.wideB.value[i].set(c.x, c.y, c.z, thin ? 1 : 0); d.push.value[i].set(b.at.x, b.at.y, b.at.z, b.direct ? 5 : 6.5);
  }

  const known = new Set(), sun = () => { let l = null; scene.traverse(o => { if (o.isDirectionalLight && (!l || o.intensity > l.intensity)) l = o; }); if (l) { u.see.value = l.shadow.matrix; u.sunAt.value.copy(l.position).sub(l.target.position).normalize(); if (!(u.sunAt.value.y > 0)) u.sunAt.value.set(-.379, .758, .531); } }; // блики там, где солнце сцены, даже если его потом переставят
  // here: где сейчас деды. Раз в кадр, сколько бы раз сцену потом ни рисовали
  return function show(here, dt) {
    clock += dt; u.clock.value = clock; S.step(dt); const first = warm < 3; if (first) { warm++; sun(); }
    for (const set of S.sets.values()) if (!known.has(set)) { known.add(set); sparkle(set); } for (const set of known) if (S.sets.get(set.t) !== set) known.delete(set);
    const soft = calm() ? .3 : 1; let top = -1, seen = false, stol = false, run = null; const flush = () => { if (run) for (const [q, k] of [[P, 3], [N, 3], [K, 1]]) { q.addUpdateRange(run[0] * SIZE * k, run[1] * SIZE * k); q.needsUpdate = true; } run = null; }; // новые куски отдаём видеокарте подряд, одним махом
    S.slots.forEach((s, i) => { if (!s) { data[i * WIDE + 3] = 0; return; } top = i; const here_ = s.t.place === here, b = s.set.b, waits = s.t.part && !s.body && b.age < (b.pop ?? 0) && !(b.back > 0); if (here_) s.t.part ? stol = true : seen = true; if (s.fresh) { s.fresh = false; if (s.t.part) { const k = i * WIDE + 16; data[k] = s.c[0]; data[k + 1] = s.c[1]; data[k + 2] = s.c[2]; data[k + 3] = s.t.part === 'butylka' ? 1 : 0; } if (run && run[0] + run[1] === i) run[1]++; else { flush(); run = [i, 1]; } } write(i, s.p.x, s.p.y, s.p.z, waits ? 0 : 1, s.q, s.sink ? HOT : s.t.part ? s.look ??= [...s.t.tone.slice(0, 3), s.thick ?? .05] : s.t.tone, s.glow * soft, s.body || s.from || s.sink || s.stuck && s.age > .5 ? 1 : s.cracked ? 0 : -1, s.seed, s.ghost ?? 0); });
    flush(); g.setDrawRange(0, max(first ? 3 : 0, (top + 1) * SIZE)); bits.visible = first || seen; crumbs?.show(first || stol); all.forEach((t, i) => write(MOST + i, t.p.x, t.p.y, t.p.z, S.sets.has(t) ? 0 : 1, t.q, t.tone, (t.healed ?? 0) * soft, 1, i * .37 % 1, 0)); spot.needsUpdate = true;
    for (const [at, pair] of wholes) for (const m of pair) m.visible = first || at === here; dust.visible = first || !calm() && d.from.value.some(v => clock - v.w < SHINE && clock - v.w > -1);
  };
}
