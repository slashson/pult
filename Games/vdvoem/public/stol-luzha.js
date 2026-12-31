// Как выглядит разлитая жидкость: кола, вода, водка. На скатерти, на полу, потёком через край.
// Лужа состоит из слитых кругов. Рисуется дважды одной сеткой:
//   краска  умножает то, что под ней: тонкий слой колы рыжий, толстый почти чёрный, ткань вокруг напиталась
//   блеск   прибавляет отражение окна, люстры и самих дедов, блики на округлом крае, пену
// makePool({ T, S, uniforms, head, local, brew, wave, drape }) → { dye, gloss, set(name, value) }
//   local: [[x, z, r, bulge?], …] в осях своей комнаты (y вверх от пола лужи), bulge: насколько толще капля
//   wave:  { data: Float32Array | null, x0, z0, nx, nz, cell } рябь из физики, можно без неё
//   drape: { code, call } как точка ложится на ткань, для ровного пола не нужно
const { min, max, hypot, exp, log, sin, ceil } = Math;
export const POOL = { cell: .06, step: .09, margin: .62, melt: .14, high: .075, wide: .36 }; // клетка картинки, шаг сетки, запас под мокрое пятно, как круги сливаются, высота, на каком расстоянии от края набирает её
// ink: что съедает жидкость на единицу толщины. seep: во что красит напитавшуюся ткань. body: свет, рассеянный внутри
export const DRINK = {
  vodka: { ink: [.5, .22, .20], seep: [.70, .69, .67], body: [0, 0, 0], fizz: 0 },
  voda: { ink: [1.1, .35, .25], seep: [.67, .67, .68], body: [0, 0, 0], fizz: 0 },
  cola: { ink: [26, 60, 105], seep: [.66, .47, .31], body: [.030, .0085, .0025], fizz: 1 },
};

// Расстояние до берега: внутри плюс, снаружи минус. Соседние круги сливаются плавной шейкой, берег чуть неровный, но без зубцов
export function shoreOf(local) {
  const k = POOL.melt; return (x, z) => { let s = 0, best = -9; for (const [a, b, r] of local) { const d = r - hypot(x - a, z - b); if (d > best) best = d; if (d > -1.6) s += exp(min(60, d / k)); } const d = s > 0 ? max(best, k * log(s) - k * .6) : best; return d + (.040 * sin(x * 2.9 + 1.7 * sin(z * 2.1)) + .022 * sin(z * 5.3 - x * 2.3 + 2)) * min(1, max(0, d + .8)); };
}

const SHAPE = `uniform sampler2D plShore, plWave; uniform vec4 plBox, plSea; uniform float plRise;
float plTall(vec4 q, vec2 p) { float t = clamp(q.r / ${POOL.wide}, 0., 1.), h = ${POOL.high} * (1. - (1. - t) * (1. - t)) * (1. + q.a); return h + texture2D(plWave, (p - plSea.xy) * plSea.zw).r * plRise * smoothstep(0., .25, q.r); }`;
const NOISE = `float plHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float plNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(plHash(i), plHash(i + vec2(1., 0.)), f.x), mix(plHash(i + vec2(0., 1.)), plHash(i + 1.), f.x), f.y); }`;
const FLAT = { code: 'varying vec3 vTx, vUp, vTz; varying float vOver; vec3 plLay(vec3 p) { vTx = vec3(1., 0., 0.); vUp = vec3(0., 1., 0.); vTz = vec3(0., 0., 1.); vOver = 0.; return p; }', call: 'plLay' };

export function makePool({ T, S, uniforms = {}, head, local, brew, wave = null, drape = FLAT, men = 0 }) {
  const B = DRINK[brew], C = POOL.cell, M = POOL.margin, half = T.DataUtils.toHalfFloat, far = shoreOf(local), side = (i, s) => s * max(...local.map(b => s * b[i] + b[2])), x0 = side(0, -1) - M, z0 = side(1, -1) - M, nx = ceil((side(0, 1) + M - x0) / C) + 1, nz = ceil((side(1, 1) + M - z0) / C) + 1, D = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) D[j * nx + i] = far(x0 + i * C, z0 + j * C);
  const data = new Uint16Array(nx * nz * 4), at = (i, j) => D[max(0, min(nz - 1, j)) * nx + max(0, min(nx - 1, i))], plump = local.filter(b => b[3]); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = (j * nx + i) * 4, x = x0 + i * C, z = z0 + j * C; let more = 0; for (const [a, b, r, k] of plump) more = max(more, k * exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r * 1.4))); data[o] = half(at(i, j)); data[o + 1] = half((at(i + 1, j) - at(i - 1, j)) / (2 * C)); data[o + 2] = half((at(i, j + 1) - at(i, j - 1)) / (2 * C)); data[o + 3] = half(more); }
  const shore = new T.DataTexture(data, nx, nz, T.RGBAFormat, T.HalfFloatType); shore.magFilter = shore.minFilter = T.LinearFilter; shore.needsUpdate = true;
  const sea = wave ? new Uint16Array(wave.nx * wave.nz) : new Uint16Array(1), waves = new T.DataTexture(sea, wave?.nx ?? 1, wave?.nz ?? 1, T.RedFormat, T.HalfFloatType); waves.magFilter = waves.minFilter = T.LinearFilter; waves.needsUpdate = true;
  const q = POOL.step, mx = ceil((nx - 1) * C / q), mz = ceil((nz - 1) * C / q), pos = [], all = [], wet = []; for (let j = 0; j <= mz; j++) for (let i = 0; i <= mx; i++) pos.push(x0 + i * q, 0, z0 + j * q);
  for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) { const d = far(x0 + (i + .5) * q, z0 + (j + .5) * q); if (d < -M + .06) continue; const a = j * (mx + 1) + i, list = [a, a + mx + 1, a + 1, a + 1, a + mx + 1, a + mx + 2]; all.push(...list); if (d > -.11) wet.push(...list); }
  const shape = index => { const g = new T.BufferGeometry(); g.setAttribute('position', place); g.setIndex(index); g.computeBoundingSphere(); g.boundingSphere.radius += 3; return g; }, place = new T.Float32BufferAttribute(pos, 3), box = (x, z, c, n, m) => new T.Vector4(x - c / 2, z - c / 2, 1 / (n * c), 1 / (m * c));
  const U = { ...S.U, ...uniforms, plShore: { value: shore }, plWave: { value: waves }, plBox: { value: box(x0, z0, C, nx, nz) }, plSea: { value: wave ? box(wave.x0, wave.z0, wave.cell, wave.nx, wave.nz) : new T.Vector4(0, 0, 0, 0) }, plRise: { value: 0 }, plInk: { value: new T.Vector3(...B.ink) }, plSeep: { value: new T.Vector3(...B.seep) }, plBody: { value: new T.Vector3(...B.body) }, plFizz: { value: B.fizz } };
  const vertexShader = `varying vec2 vQ; varying vec3 vP; varying vec4 vS; uniform mat4 stolSee; ${SHAPE} ${drape.code} void main() { vQ = position.xz; vec4 q = texture2D(plShore, (vQ - plBox.xy) * plBox.zw); vec4 p = modelMatrix * vec4(${drape.call}(vec3(position.x, plTall(q, vQ) + .006, position.z)), 1.); vP = p.xyz; vS = stolSee * p; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const start = `vec2 uv = (vQ - plBox.xy) * plBox.zw; vec4 q = texture2D(plShore, uv); float d = q.r, px = max(fwidth(d), .004), h = plTall(q, vQ), t = clamp(d / ${POOL.wide}, 0., 1.);
  vec2 w = plSea.zw * .05; vec2 su = (vQ - plSea.xy) * plSea.zw; vec2 s = q.gb * (${(2 * POOL.high / POOL.wide).toFixed(4)} * (1. - t) * (1. + q.a) * step(0., d)); if (plRise > 0.) s += vec2(texture2D(plWave, su + vec2(w.x, 0.)).r - texture2D(plWave, su - vec2(w.x, 0.)).r, texture2D(plWave, su + vec2(0., w.y)).r - texture2D(plWave, su - vec2(0., w.y)).r) * plRise * 10. * smoothstep(0., .25, d);
  vec3 n = normalize(vUp - vTx * s.x - vTz * s.y), v = normalize(cameraPosition - vP); float ndv = clamp(dot(n, v), 0., 1.);`;
  const common = { uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, blending: T.CustomBlending, vertexShader };
  const VARY = 'varying vec2 vQ;', dye = new T.Mesh(shape(all), new T.ShaderMaterial({ ...common, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, fragmentShader: `${VARY} varying vec3 vP; uniform vec3 plInk, plSeep; uniform float plFizz; varying vec3 vTx, vUp, vTz; varying float vOver; uniform vec3 svetWay; ${SHAPE} ${NOISE}
void main() { ${start}
  // Ткань тянет воду по ниткам: пятно тает к краю и чуть лохматое, у самого края остаётся бледный ободок
  float yarn = plNoise(vQ * vec2(21., 4.)) + plNoise(vQ * vec2(4., 21.) + 30.), soak = d + (plNoise(vQ * 2.3) - .5) * .26 + (yarn - 1.) * .07, k = smoothstep(-.44, -.33, soak) * (.42 + .20 * smoothstep(-.33, 0., soak)); k = max(k, smoothstep(-.03, .0, d)) + .16 * smoothstep(-.44, -.38, soak) * smoothstep(-.27, -.37, soak) * plFizz;
  vec3 c = mix(vec3(1.), plSeep, k);
  // Толщина по лучу: он преломился и дошёл до ткани
  float on = smoothstep(-px, px, d), deep = max(h, 0.) + .010 + .075 * smoothstep(.12, 1.0, d), down = sqrt(1. - (1. - ndv * ndv) / 1.77); c *= mix(vec3(1.), pow(exp(-plInk * deep * (.5 + .5 / down)), vec3(.4545)), on);
  // Прозрачный край со стороны лампы темнее: свет ушёл вбок
  vec2 way = normalize(svetWay.xz + 1e-4); c *= 1. - on * .30 * (1. - t) * smoothstep(0., .10, t) * clamp(.35 - dot(q.gb, way) * .9, 0., 1.) * (1. - plFizz);
  gl_FragColor = vec4(c, 1.); }` }));
  const gloss = new T.Mesh(shape(wet), new T.ShaderMaterial({ ...common, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, fragmentShader: `${head.f.replace('varying vec3 vC, vN, vP, vL;', 'varying vec3 vP;').replace('varying vec2 vG;', VARY)} varying vec3 vTx, vUp, vTz; varying float vOver; uniform vec3 plBody; uniform float plFizz; ${men ? `uniform vec4 skMen[${men}];` : ''} ${SHAPE} ${NOISE}
// Комната в отражении: тёмный тёплый потолок, стены, высокое окно с переплётом и занавесками, люстра с тремя плафонами
vec3 plRoom(vec3 r) { float up = r.y; vec3 c = mix(vec3(.17, .115, .080), vec3(.30, .255, .215), smoothstep(.05, .8, up)); float turn = atan(r.x, -r.z) / 6.2832 * 3. + .2; vec2 b = vec2((fract(turn) - .5) * 2.6, (up - .545) * 2.05), a = abs(b);
  float pane = smoothstep(.46, .40, a.x) * smoothstep(.50, .44, a.y) * smoothstep(.018, .045, a.x) * smoothstep(.018, .045, abs(b.y - .16)), veil = smoothstep(.70, .55, a.x) * smoothstep(.60, .50, a.y); c += vec3(.95, .80, .62) * veil * 1.3 + mix(vec3(6.0, 6.0, 6.2), vec3(10., 10.6, 11.6), smoothstep(-.4, .5, b.y)) * pane;
  vec3 u = normalize(cross(svetWay, vec3(0., 1., 0.))), w = cross(u, svetWay); vec2 q = vec2(dot(r, u), dot(r, w)) / max(.2, dot(r, svetWay)); float k = 0., g = 0.; for (int i = 0; i < 3; i++) { float f = float(i) * 2.094 + .5, l = length(q - vec2(cos(f), sin(f)) * .17); k += smoothstep(.10, .075, l); g += exp(-l * l * 40.); } return c + vec3(1., .78, .50) * (min(k, 1.) * 9. + g * .5) * step(0., dot(r, svetWay)); }
// Пузырёк: x сколько его тут, y светлая точка. Издали сливаются в ровную пенку
vec2 plBubble(vec2 p, float some) { vec2 i = floor(p), f = fract(p), o2 = vec2(0.); float px = max(fwidth(p.x), fwidth(p.y)), best = 9.; vec2 to = vec2(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), z = i + o; float a = plHash(z), b = plHash(z + 17.3); if (plHash(z + 5.1) > some) continue; vec2 e = (o + .2 + .6 * vec2(a, b) - f) / (.24 + .34 * a * b + .10 * a); float l = dot(e, e); if (l < best) { best = l; to = e; } }
  float l = sqrt(best), in1 = smoothstep(1., 1. - px * 3. - .08, l), near = 1. - smoothstep(.25, .8, px); vec2 look = normalize(svetWay.xz + 1e-4); float spot = smoothstep(.42, .12, length(to + look * .42)); return mix(vec2(some * .42, some * .06), vec2(in1 * (.16 + .62 * l * l * l), in1 * spot), near); }
void main() { ${start} if (d < -px) discard; float on = smoothstep(-px, px, d);
  vec3 r = reflect(-v, n); if (vUp.y > .7 && r.y < .03) r.y = .03 + (.03 - r.y) * .3; r = normalize(r); float sun = 1.; vec3 k = vS.xyz; if (all(greaterThan(k.xy, vec2(0.))) && all(lessThan(k.xy, vec2(1.)))) sun = texture(svetShade, vec3(k.xy, k.z - .0012)); sun *= clamp(dot(vUp, svetWay) / svetWay.y, 0., 1.2); vec3 L0 = svetAir(vP, vUp), lit = L0 * 1.2 + svetSunC * sun * .30;
  vec3 seen = plRoom(r) * (.55 + .5 * dot(lit, vec3(.33)));
  ${men ? `// Дед в отражении: тёмный столбик с круглой головой
  if (vOver < .1) for (int i = 0; i < ${men}; i++) { vec4 m = skMen[i]; if (m.z <= .01) continue; vec2 to = m.xy - vQ, way = r.xz; float far = dot(to, way) / max(dot(way, way), 1e-4), y = far * r.y, side = length(to - way * far), wide = y < .55 ? .20 : mix(.24, .36, smoothstep(.55, .75, y)) * sqrt(clamp((1.48 - y) / .45, 0., 1.)); float hit = smoothstep(wide + .05, wide - .05, side) * step(0., far) * m.z * smoothstep(1.52, 1.40, y); seen = mix(seen, mix(vec3(.030, .036, .055), vec3(.22, .15, .11), smoothstep(.6, .8, y)) * (.4 + lit), hit * .92); }` : ''}
  float F = .028 + .972 * pow(1. - ndv, 5.), hs = max(dot(r, svetWay), 0.), hot = (pow(hs, 900.) * 7. + pow(hs, 60.) * .10) * sun * smoothstep(0., .03, d); vec3 c = plBody * lit * smoothstep(0., .5, t); float a = 0.;
  // Капля собирает свет лампы у дальнего берега: в воде белым, в коле рыжим
  vec2 way = normalize(svetWay.xz + 1e-4); float lens = smoothstep(.04, .22, t) * smoothstep(.62, .25, t) * smoothstep(.15, .9, dot(q.gb, way)) * sun; c += mix(vec3(.34, .29, .21), vec3(.17, .052, .012), plFizz) * lens;
  if (plFizz > 0.) { float patch1 = smoothstep(.50, .78, plNoise(vQ * 1.5 + 4.) * .72 + plNoise(vQ * 4.3) * .34), rim = smoothstep(.012, .035, d) * smoothstep(.17, .05, d + .05 * plNoise(vQ * 6.)), raft = smoothstep(.76, .90, plNoise(vQ * 1.15 + 11.)) * smoothstep(.2, .5, d), many = clamp(rim * (.10 + .95 * patch1) + raft * .55, 0., 1.) * (1. - smoothstep(-.05, .35, vOver)); if (many > .02) { vec2 b1 = plBubble(vQ * 15., many * .55), b2 = plBubble(vQ * 33. + 7., many); float foam = clamp(max(b1.x, b2.x * .9), 0., .85); vec3 tan1 = vec3(.60, .40, .235) * lit; c = mix(c, tan1, foam); a = foam; c += vec3(1., .9, .72) * max(b1.y, b2.y * .5) * (.12 + .5 * sun) * lit; } }
  vec3 shine = seen * F; shine /= 1. + dot(shine, vec3(.33)) * 1.6; c = c + shine * (1. - a * .7) + vec3(1., .88, .68) * hot; a = clamp(a + F, 0., 1.); a = max(a, min(.92, dot(c, vec3(.33)) * .75)); vec3 o = stolGrade(c / max(a, .02)); gl_FragColor = vec4(linearToOutputTexel(vec4(o, 1.)).rgb * a, a) * on; }` }));
  dye.renderOrder = 1; gloss.renderOrder = 2; let calm = true;
  // Рябь меняется, только пока она есть
  const step = high => { if (!wave?.data) return; const busy = high > 2e-4; if (!busy && calm) return; calm = !busy; U.plRise.value = busy ? .8 : 0; if (busy) { const h = wave.data; for (let i = 0; i < sea.length; i++) sea[i] = half(h[i]); waves.needsUpdate = true; } };
  return { dye, gloss, step, far, U };
}
