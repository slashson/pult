// Экран возрождения: слово «ТАПАЙ!» под кучкой, а потом под местом, где встанет дед. Букв шесть, касаний тоже шесть: каждое зажигает следующую букву. Не тапаешь: буквы с конца снова рассыпаются в прах.
// Счёт ведёт fate.js, сюда приходит готовое: o.dead.taps (дробное, пока буква осыпается), since, count. Подключается, как чих и зуб: makeTapay(scene, camera, level, air) отдаёт draw(list, dt).
// Буквы объёмные: пустая из матового стекла, полная залита цветом игрока. Контуры букв лежат в tapay-bukvy.js.
import * as T from './lib/three.js';
import { MIX, SMEAR } from './air.js';
import { FATE } from './fate.js';
import { CAP, GLYPH, N, WIDE, WORD, inside, shape } from './tapay-bukvy.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, random, round, sin, sqrt, tan, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;

/* ---------- буквы ---------- */
const THICK = 1.5, BEVEL = .34, SOFT = 1.15, PAD = 3, DOTS = 14, GRAINS = 420; // толщина, фаска, насколько буква пухлая, поля в картинке, точек на единицу, крупинок праха в букве

// Картинка на все буквы: rg нормаль пухлой поверхности, b расстояние внутрь, a расстояние наружу, по нему свет и тень вокруг
function atlas(shapes) {
  let W = 0; const H = round((CAP + 2.4 + PAD * 2) * DOTS), cell = new Map(); for (const [k, loops] of shapes) { const xs = loops.flat().map(q => q.x), x0 = min(...xs) - PAD, x1 = max(...xs) + PAD; cell.set(k, { x0, left: W, wide: Math.ceil((x1 - x0) * DOTS) }); W += cell.get(k).wide; }
  const px = new Uint8Array(W * H * 4);
  for (const [k, loops] of shapes) {
    const { x0, left, wide } = cell.get(k), far = new Float32Array(wide * H).fill(PAD * PAD), lines = loops.flatMap(l => l.map((a, i) => { const b = l[(i + 1) % l.length]; return [a.x, a.y, b.x - a.x, b.y - a.y, b.y]; })), col = x => (x - x0) * DOTS - .5, row = y => (y + PAD) * DOTS - .5, REACH = PAD * DOTS;
    for (const [ax, ay, dx, dy] of lines) { const l = dx * dx + dy * dy || 1e-9, i0 = max(0, floor(col(min(ax, ax + dx)) - REACH)), i1 = min(wide - 1, col(max(ax, ax + dx)) + REACH), j0 = max(0, floor(row(min(ay, ay + dy)) - REACH)), j1 = min(H - 1, row(max(ay, ay + dy)) + REACH); // каждый отрезок красит только то, что рядом с ним
      for (let j = j0; j <= j1; j++) { const y = (j + .5) / DOTS - PAD - ay; for (let i = i0, o = j * wide + i0; i <= i1; i++, o++) { const x = x0 + (i + .5) / DOTS - ax; let t = (x * dx + y * dy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = x - dx * t, v = y - dy * t, d = u * u + v * v; if (d < far[o]) far[o] = d; } } }
    for (let j = 0; j < H; j++) { const y = (j + .5) / DOTS - PAD, cuts = lines.filter(([, ay, , , by]) => ay > y !== by > y).map(([ax, ay, dx, dy]) => ax + dx * (y - ay) / dy).sort((a, b) => a - b); for (let i = 0, n = 0; i < wide; i++) { const x = x0 + (i + .5) / DOTS; while (n < cuts.length && cuts[n] < x) n++; far[j * wide + i] = sqrt(far[j * wide + i]) * (n & 1 ? 1 : -1); } }
    // Пухлость: в сечении четверть круга. Чуть размываем, чтобы посередине не было складки
    let h = far.map(d => { const s = 1 - clamp(d, 0, SOFT) / SOFT; return sqrt(1 - s * s) * SOFT; }); for (let pass = 0; pass < 3; pass++) for (const step of [1, wide]) { const q = h.slice(); for (let i = step * 2; i < h.length - step * 2; i++) h[i] = (q[i - 2 * step] + 4 * q[i - step] + 6 * q[i] + 4 * q[i + step] + q[i + 2 * step]) / 16; }
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < wide - 1; i++) { const q = j * wide + i, gx = (h[q - 1] - h[q + 1]) * DOTS / 2, gy = (h[q - wide] - h[q + wide]) * DOTS / 2, l = hypot(gx, gy, 1), o = (j * W + left + i) * 4; px[o] = round((gx / l * .5 + .5) * 255); px[o + 1] = round((gy / l * .5 + .5) * 255); px[o + 2] = round(clamp(far[q] / 1.4) * 255); px[o + 3] = round(clamp(1 + far[q] / PAD) * 255); }
  }
  const t = new T.DataTexture(px, W, H, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return { t, uv: (k, x, y) => { const c = cell.get(k); return [(c.left + (x - c.x0) * DOTS) / W, (y + PAD) * DOTS / H]; }, cell };
}

// Все шесть букв одной сеткой. who: номер буквы и что это: 0 бок и фаска, 1 лицо, 2 карточка света позади
let ready = null; function letters() {
  if (ready) return ready; const shapes = new Map(Object.entries(GLYPH).map(([k, s]) => [k, shape(s)])), map = atlas(shapes), P = [], M = [], U = [], K = [], I = [], cards = { P: [], U: [], K: [], I: [] }, slots = [], dust = { P: [], U: [], K: [], S: [] };
  WORD.forEach(([k, left], n) => {
    const loops = shapes.get(k), xs = loops.flat().map(q => q.x), mid = (min(...xs) + max(...xs)) / 2, put = (x, y, z, nx, ny, nz, face) => { P.push(x - mid, y - CAP / 2, z); M.push(nx, ny, nz); U.push(...map.uv(k, x, y)); K.push(n, face); return P.length / 3 - 1; }; slots.push({ x: left + mid - WIDE / 2, wide: max(...xs) - min(...xs) });
    // Бок и фаска: от задней стенки к лицу. Фаска доходит до 45°, дальше ту же кривую продолжает нормаль из картинки
    const rings = [[0, -THICK / 2, 0], [0, THICK / 2 - BEVEL * .8, 0], [.12, THICK / 2 - BEVEL * .36, .3], [.45, THICK / 2 - BEVEL * .12, .56], [1, THICK / 2, PI / 4]];
    for (const l of loops) { const m = l.length, base = rings.map(([inset, z, tilt]) => l.map(q => put(q.x - q.nx * BEVEL * inset, q.y - q.ny * BEVEL * inset, z, q.nx * cos(tilt), q.ny * cos(tilt), sin(tilt), 0))); for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = base[r][i], b = base[r][j], c = base[r + 1][j], d = base[r + 1][i]; I.push(a, b, c, a, c, d); } }
    for (const [z, s] of [[THICK / 2, 1], [-THICK / 2, -1]]) for (const l of loops.filter(q => !q.hole)) { const inset = s > 0 ? BEVEL : 0, holes = loops.filter(q => q.hole && inside(l, q[0].x, q[0].y)), flat = q => q.map(v => new T.Vector2(v.x - v.nx * inset, v.y - v.ny * inset)), a = flat(l), b = holes.map(flat), all = [a, ...b].flat(), ids = all.map(v => put(v.x, v.y, z, 0, 0, s, s > 0 ? 1 : 0)); for (const [x, y, w] of T.ShapeUtils.triangulateShape(a, b)) I.push(...(s > 0 ? [ids[x], ids[y], ids[w]] : [ids[x], ids[w], ids[y]])); }
    { const x0 = min(...xs) - PAD + .1, x1 = max(...xs) + PAD - .1, y0 = -PAD + .1, y1 = CAP + 2.4 + PAD - .1, base = cards.P.length / 3; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { cards.P.push(x - mid, y - CAP / 2, -THICK); cards.U.push(...map.uv(k, x, y)); cards.K.push(n, 2); } cards.I.push(base, base + 1, base + 2, base, base + 2, base + 3); }
    const x0 = min(...xs), x1 = max(...xs), y1 = max(...loops.flat().map(q => q.y)); for (let i = 0, tries = 0; i < GRAINS && tries < 9000; tries++) { const x = mix(x0, x1, random()), y = random() * y1, on = loops.reduce((s, l) => s !== inside(l, x, y), false); if (!on) continue; dust.P.push(x - mid, y - CAP / 2, (random() - .3) * THICK); dust.K.push(n, 0); dust.S.push(random(), random(), random(), random()); i++; }
  });
  const make = (p, u, k, i, more = {}) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('who', new T.Float32BufferAttribute(k, 2)); for (const [name, [a, n]] of Object.entries(more)) g.setAttribute(name, new T.Float32BufferAttribute(a, n)); if (i) g.setIndex(i); return g; };
  return ready = { map: map.t, slots, solid: make(P, U, K, I, { normal: [M, 3] }), cards: make(cards.P, cards.U, cards.K, cards.I), dust: make(dust.P, null, dust.K, null, { seed: [dust.S, 4] }) };
}

/* ---------- шейдеры ---------- */
// Буквы живут на экране, а не в мире: box это середина слова и сколько экрана в одной единице. place: сдвиг и размер буквы, spin: поворот и вспышка, state: уровень, жар, сколько видно, секунд с касания
const HUD = `
uniform vec4 box, place[${N}], spin[${N}], state[${N}]; attribute vec2 who;
mat3 turn(vec3 a) { vec3 c = cos(a), s = sin(a); return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y); }
vec4 onscreen(vec3 p) { float k = 70. / (70. - p.z); return vec4(box.xy + p.xy * k * box.zw, -.96 - p.z * .0004, 1.); }`;
// order: чья очередь. Низ буквы собирается первым и осыпается последним
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float order(vec2 p, float n) { return .06 + .88 * (clamp(p.y / ${CAP.toFixed(1)} + .5, 0., 1.) * .70 + .30 * (noise(p * .9 + n * 7.3) * .65 + noise(p * 2.7 + n * 3.1) * .35)); }
`;
const SOLID = [`${HUD}
varying vec2 vUv, vL; varying vec3 vN; varying float vFace, vI, vZ; varying vec4 vS; varying float vF; varying mat3 vM;
void main() { int i = int(who.x + .5); vec4 P = place[i], R = spin[i]; mat3 m = turn(R.xyz); vec3 p = m * (position * P.w) + vec3(P.xyz); vUv = uv; vL = position.xy; vN = m * normal; vM = m; vFace = who.y; vI = who.x; vS = state[i]; vF = R.w; vZ = position.z; gl_Position = vS.z < .01 ? vec4(2., 2., 2., 1.) : onscreen(p); }`,
`${SMEAR} ${NOISE}
uniform sampler2D map; uniform vec3 tint; uniform float time; varying vec2 vUv, vL; varying vec3 vN; varying float vFace, vI, vZ; varying vec4 vS; varying float vF; varying mat3 vM;
vec3 studio(vec3 r) { // комната, которая отражается в буквах: окно сверху слева, полоса справа, тёплый пол
  vec3 c = mix(vec3(.02, .03, .05), vec3(.20, .27, .36), smoothstep(-.1, 1., r.y)); vec2 q = r.xy / max(.25, 1. + r.z);
  vec2 w = abs(q - vec2(-.34, .50)) - vec2(.17, .13); c += vec3(1., .98, .94) * (1. - smoothstep(-.03, .05, max(w.x, w.y))) * 1.25; vec2 e = abs(q - vec2(.60, .12)) - vec2(.05, .30); c += vec3(.62, .80, 1.) * (1. - smoothstep(-.03, .05, max(e.x, e.y))) * .7;
  return c + vec3(.35, .20, .12) * smoothstep(-.35, -1., r.y); }
// Матовое: пол за буквой виден цветом, а рисунком нет. Сквозь прозрачную идут трещины лавы, и слова не прочесть
vec3 frost(vec2 at) { vec3 c = vec3(0.); float j = dust(gl_FragCoord.xy) * 6.283; vec2 k = vec2(screen.y / screen.x, 1.) * .045; for (int i = 0; i < 14; i++) { float a = j + float(i) * 2.4; c += pick(at + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 14.) * k); } c /= 14.; float l = dot(c, vec3(.3, .59, .11)); return mix(c, vec3(l), .6) * .28 / max(.28, l); }
void main() {
  vec4 t = texture2D(map, vUv); vec3 n = normalize(vN); if (vFace > .5) { vec2 q = (t.rg * 2. - 1.) * .94; n = normalize(vM * vec3(q, sqrt(max(0., 1. - dot(q, q))))); }
  float rim = 1. - clamp(n.z, 0., 1.), wall = 1. - vFace, deep = t.b; vec3 r = reflect(vec3(0., 0., -1.), n), room = studio(r); vec2 at = gl_FragCoord.xy / screen;
  // Пустая: толстое стекло. Гнёт то, что за ней, синее сильнее красного
  vec2 way = -n.xy * vec2(screen.y / screen.x, 1.) * (.030 + .02 * wall); vec3 glass = vec3(pick(at + way * .82).r, pick(at + way).g, pick(at + way * 1.2).b); float lip = exp(-deep * 7.) * vFace; glass = mix(frost(at + way * .5) * .8 + mix(vec3(.28, .35, .43), tint * .42, .16), glass * .52, wall) + room * (.40 + .5 * rim) + mix(vec3(.80, .92, 1.), tint, .34) * (lip * .74 + pow(rim, 3.) * .38);
  // Полная: цвет игрока, светится изнутри
  vec3 hot = min(vec3(1.), tint * 1.12 + .10), dark = tint * tint * vec3(.62, .50, .62); float up = clamp(vL.y / ${CAP.toFixed(1)} + .5, 0., 1.); vec3 candy = mix(dark, hot, clamp(.40 + .42 * up + .30 * n.y - .55 * wall + .12 * deep, 0., 1.)); candy += tint * .16 * pow(rim, 2.) + room * (.36 + .5 * rim);
  float q = order(vL, vI), e = mix(-.10, 1.06, vS.x) - q, w = max(fwidth(q) * 1.2, .006), full = smoothstep(-w, w, e), edge = exp(-e * e * 420.) * step(.004, vS.x) * step(vS.x, .996);
  vec3 c = mix(glass, candy, full); c = mix(c, vec3(1., .86, .52), edge * .55) + mix(tint, vec3(1., .80, .45), .6) * edge * .9;
  c += tint * vS.y * (.35 + .4 * full) + vF * mix(tint, vec3(1.), .55) * (.45 + .5 * rim); c = mix(c, vec3(1.), clamp(vF * .85 - .1, 0., 1.)); gl_FragColor = vec4(c, 1.) * vS.z;
}`];
// Карточка позади буквы: тень, чтобы читалось на любом полу, и свет от горящей
const CARD = [`${HUD} varying vec2 vUv; varying vec4 vS; varying float vF; void main() { int i = int(who.x + .5); vec4 P = place[i], R = spin[i]; vec3 p = turn(vec3(0., 0., R.z)) * (position * P.w) + P.xyz; vUv = uv; vS = state[i]; vF = R.w; gl_Position = vS.z < .01 ? vec4(2., 2., 2., 1.) : onscreen(p); }`,
`uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying vec4 vS; varying float vF; void main() { float a = texture2D(map, vUv).a, shade = pow(a, 1.9) * .72, k = pow(a, 3.) * .55 + pow(a, 9.) * .5; vec3 c = tint * k * (vS.y * .8 + clamp(vS.x, 0., 1.) * .38) + mix(tint, vec3(1.), .5) * k * vF * 1.1; gl_FragColor = vec4(c, shade) * vS.z; }`];
// Прах: пока буква цела, крупинок не видно. Уровень опустился ниже крупинки, и она падает: чем дальше уровень ушёл, тем дольше летит. Уровень поднялся: та же дорога назад
const DUST = [`${HUD} ${NOISE} attribute vec4 seed; uniform float px, time; varying float vA, vK; varying vec3 vC; uniform vec3 tint;
void main() { int i = int(who.x + .5); vec4 P = place[i], R = spin[i], S = state[i]; float q = order(position.xy, who.x), late = (q - mix(-.10, 1.06, S.x)) / ${(FATE.slide ?? 4).toFixed(2)} * .86 - .02 * seed.w, t = max(0., late), life = .34 + .42 * seed.x; vK = t / life; vA = step(1e-4, late) * step(vK, 1.) * (1. - smoothstep(.55, 1., vK)) * S.z;
  vec3 p = turn(R.xyz) * (position * P.w); float a = seed.y * 6.283; p += vec3((seed.z - .5) * 13. * t + sin(a + t * 9.) * .5 * t, 5. * seed.w * t - 46. * t * t * (.6 + .6 * seed.x), 3. * seed.y * t) + P.xyz;
  vC = mix(mix(tint, vec3(1., .93, .74), .25 + .6 * exp(-t * 14.)), tint * .5, smoothstep(.3, 1., vK)) * (.75 + .5 * seed.z); gl_Position = vA < .01 ? vec4(2., 2., 2., 1.) : onscreen(p + vec3(0., 0., 1.5)); gl_PointSize = max(1.5, px * (.18 + .34 * seed.w * seed.w) * (1. - .45 * vK)); }`,
`varying float vA, vK; varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (1.12 - .4 * r), 1.) * vA; }`];
// Искры от удара по букве: летят веером и вязнут
const SPARK = [`${HUD} attribute vec4 seed; varying vec2 q; varying float vA;
vec2 at(float t, vec2 way, float v) { return way * (2.6 + v * (1. - exp(-6. * t)) / 6.) - vec2(0., 26. * t * t); }
void main() { int i = int(who.x + .5); vec4 P = place[i], S = state[i]; float t = S.w - .015, life = .20 + .34 * seed.x, a = seed.y * 6.2832; vec2 way = vec2(cos(a) * 1.15, sin(a)), A = at(max(0., t - .035), way, 40. + 90. * seed.z * seed.z), B = at(t, way, 40. + 90. * seed.z * seed.z), w = B - A; float l = length(w); w = l > 1e-3 ? w / l : way; float size = (.10 + .20 * seed.w) * (1. - clamp(t / life, 0., 1.) * .7);
  vec2 p = mix(A, B, position.y) + vec2(-w.y, w.x) * position.x * size + w * (position.y * 2. - 1.) * size; q = vec2(position.x, position.y); vA = step(0., t) * step(t, life) * S.z; gl_Position = vA < .01 ? vec4(2., 2., 2., 1.) : onscreen(vec3(P.xy + p, P.z + 2.)); }`,
`uniform vec3 tint; varying vec2 q; varying float vA; void main() { float k = (1. - q.x * q.x) * smoothstep(0., .9, q.y); gl_FragColor = vec4(mix(tint, vec3(1., .96, .86), q.y * .8) * k * 1.3, k * .35) * vA; }`];
// Волна от удара гнёт воздух вокруг буквы
const WAVE = [`${HUD} varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(box.xy + position.xy * box.zw, 0., 1.); }`,
`${SMEAR} uniform vec4 box, place[${N}], state[${N}]; uniform vec3 tint; varying vec2 vP;
void main() { vec2 push = vec2(0.); float light = 0.; for (int i = 0; i < ${N}; i++) { float t = state[i].w; if (t > .42) continue; vec2 d = vP - place[i].xy; float r = length(d * vec2(.9, 1.)), left = 1. - t / .42, R = 2.5 + 12.5 * (1. - left * left * left), k = (r - R) / (1.1 + 2.4 * (1. - left)), w = exp(-k * k) * left * left; push -= d / max(r, .01) * w * k * 1.9; light += w; }
  float a = smoothstep(.01, .16, light) * smoothstep(0., 4., min(${(WIDE / 2 + 14).toFixed(1)} - abs(vP.x), 15. - abs(vP.y))); if (a < .01) discard; vec2 at = gl_FragCoord.xy / screen, s = push * box.zw * .5; vec3 c = vec3(pick(at + s * 1.35).r, pick(at + s).g, pick(at + s * .65).b); gl_FragColor = vec4(c + mix(tint, vec3(1.), .4) * light * light * .30, 1.) * a; }`];

const UNIT = 1.12, SPARKS = 26; // сколько rem в единице буквы: слово шириной с четверть экрана
export function makeTapay(scene, camera, level, air) {
  const kit = letters(), spot = new T.Vector3(), strip = new T.InstancedBufferGeometry(); let warm = 0;
  strip.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); strip.setIndex([0, 1, 2, 0, 2, 3]); { const w = [], s = []; for (let i = 0; i < N; i++) for (let j = 0; j < SPARKS; j++) { w.push(i, 0); s.push(random(), (j + random() * .8) / SPARKS, random(), random()); } strip.setAttribute('who', new T.InstancedBufferAttribute(new Float32Array(w), 2)); strip.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(s), 4)); strip.instanceCount = N * SPARKS; }
  const field = new T.PlaneGeometry(WIDE + 28, 30), project = (x, y, z) => { spot.set(x, y, -z).applyMatrix4(camera.matrixWorldInverse); const front = spot.z < -.05; spot.applyMatrix4(camera.projectionMatrix); return front ? [spot.x, spot.y] : null; }, calm = () => !!globalThis.Pult?.settings?.calm;

  function makeWord() {
    const V4 = () => ({ value: Array.from({ length: N }, () => new T.Vector4()) }), u = { ...air.uniforms, map: { value: kit.map }, box: { value: new T.Vector4() }, place: V4(), spin: V4(), state: V4(), tint: { value: new T.Color() }, time: { value: 0 }, px: { value: 10 } }, add = (g, [vertexShader, fragmentShader], order, more, Kind = T.Mesh) => { const m = new Kind(g, new T.ShaderMaterial({ ...MIX, depthTest: false, uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; air.scene.add(m); return m; };
    const wave = add(field, WAVE, 40), card = add(kit.cards, CARD, 41), solid = add(kit.solid, SOLID, 42, { depthTest: true, depthWrite: true }), dust = add(kit.dust, DUST, 43, {}, T.Points), sparks = add(strip, SPARK, 44, { side: T.DoubleSide });
    const list = kit.slots.map(s => ({ s, now: new Float32Array(7), v: new Float32Array(7), lvl: -3, f: 0, flash: 0, heat: 0, hit: 9, side: random() < .5 ? -1 : 1 })), STIFF = [420, 420, 300, 300, 260, 300, 560], DAMP = [19, 19, 17, 15, 14, 14, 20]; let d = null, time = 0, count = 0, since = 0, last = 0, early = 0, out = -1, gone = 0, from = [0, -20], to = [0, 12], over = false, lift = 0;
    const start = dead => { d = dead; count = 0; last = 0; since = 0; out = -1; gone = 0; early = Infinity; for (const l of list) { l.now.fill(0); l.v.fill(0); l.lvl = -3; l.f = l.flash = l.heat = 0; l.hit = 9; } };
    // Слово стоит под тем, на что смотрит камера: сначала под кучкой, потом под ногами, где дед встанет. Пока летит привидение, оно не выше кучки, иначе ляжет на него. Внизу экрана тесно: переезжает над головой. В край экрана упирается
    function aim(dt) {
      const a = camera.aspect, wide = a < 1.2 ? 2 : 1, X = min(wide / 192, 1 / (108 * a)) * 2 * UNIT, Y = min(a * wide / 192, 1 / 108) * 2 * UNIT, /* wide: половина экрана вдвое уже, а буквы те же, что на целом */ { x, y, z } = d.eye ?? d.to, feet = project(x, y, z) ?? [0, -1], head = project(x, y + 1.5, z) ?? feet, body = project(d.to.x, d.to.y + .6, d.to.z), pile = project(d.from.x, d.from.y + .1, d.from.z), b = u.box.value, base = -1 + (CAP / 2 + 2.5) * Y, roof = 1 - (CAP / 2 + 5) * Y, side = 1 - (WIDE / 2 + 3) * X, drop = (CAP / 2 + 6.4) * Y, low = feet[1] - drop, ghost = 1 - soft(1.7, 2.1, gone);
      if (low < base) over = true; else if (low > base + 8 * Y) over = false; lift = dt ? lift + ((over ? 1 : 0) - lift) * (1 - exp(-dt * 9)) : over ? 1 : 0; b.set(clamp(feet[0], -side, side), mix(clamp(mix(low, min(low, (pile?.[1] ?? -1) - drop), ghost), base, roof), clamp(head[1] + (CAP / 2 + 3) * Y, base, roof), lift * (1 - ghost)), X, Y);
      const unit = q => q && [(q[0] - b.x) / X, (q[1] - b.y) / Y]; from = unit(pile) ?? from; to = unit(body) ?? to; u.px.value = Y / 2 * (air.uniforms.screen.value.y || 1);
    }
    // Удар по букве i: она подскакивает, соседние расступаются
    const strike = (i, k = 1) => { const l = list[i], quiet = calm() ? .25 : 1; l.flash = max(l.flash, k); l.hit = 0; l.side *= -1; l.now[6] = max(l.now[6], .42 * k * quiet); l.now[3] = -.6 * k * quiet; l.now[5] = .15 * l.side * k * quiet; l.now[2] = 5 * k * quiet; l.v[1] = 26 * k * quiet; list.forEach((o, j) => { if (j === i) return; const far = abs(j - i), w = exp(-(far - 1) * .75) * k * quiet; o.v[0] += (j < i ? -1 : 1) * 40 * w; o.v[1] -= 16 * w; o.v[4] += (j < i ? -1 : 1) * 7 * w; o.v[5] += (j < i ? 1 : -1) * 2.2 * w; }); };

    const word = { box: u.box.value, shown: false, hero: null, step(o, color, dt) {
      const dead = o.dead, fresh = dead && dead !== d; if (fresh) { start(dead); over = false; word.hero = o; } if (!d) return false; aim(fresh ? 0 : dt); if (!dead && out < 0 && d.rise < 0) { d = word.hero = null; return false; } // деда переставили, минуя возрождение
      time += dt; const need = FATE.taps, wait = FATE.wait ?? 9, taps = d.taps, hits = (d.count ?? Math.ceil(taps - 1e-6)) - count, full = taps >= need - 1e-6; since = d.since ?? (taps > last ? 0 : since + dt); if (dead) gone = d.t; else gone += dt;
      const p = taps / need * N; if (hits > 0) { count += hits; early = min(early, gone); const i = clamp(Math.ceil(p - 1e-6) - 1, 0, N - 1); if (taps > last || !full) { for (let j = 0; j < N; j++) if (list[j].f < 1 && p >= j + 1 - 1e-6 && j !== i) strike(j, .8); strike(i, clamp(p - i, .5, 1)); } else for (let j = 0; j < N; j++) strike(j, .35); } last = taps;
      if (d.rise >= 0) out = out < 0 ? 0 : out + dt; const next = full ? -1 : min(N - 1, floor(p + 1e-6)), left = full ? 0 : soft(.3, 1, since / wait); u.time.value = time % 100; u.tint.value.set(color).convertLinearToSRGB();
      let alive = false; list.forEach((l, i) => {
        const f = clamp(p - i); l.f = f; if (f > max(0, l.lvl)) l.lvl = min(f, l.lvl + (f - l.lvl) * (1 - exp(-dt * 24)) + dt * 1.5); else l.lvl = f > 0 ? max(f, l.lvl - 9 * dt) : max(-3, l.lvl - (FATE.slide ?? 4) * dt); l.flash *= exp(-dt * 12); l.hit += dt;
        for (let n = 0; n < 7; n++) { let h = dt; while (h > 1e-6) { const s = min(h, 1 / 240); l.v[n] += (-l.now[n] * STIFF[n] - l.v[n] * DAMP[n]) * s; l.now[n] += l.v[n] * s; h -= s; } }
        const born = min(.42 + i * .035, early), k = clamp((gone - born) / .24), grow = k <= 0 ? 0 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, fly = 1 - (1 - k) ** 3, beat = i === next ? max(0, sin(time * 7.5)) ** 2 : 0, shiver = f > 0 && !full && !calm() ? left * (p - i <= 1 ? 1 : .35) : 0, wob = n => sin(time * (61 + n * 13) + i * 2.1 + n) * shiver, e = out < 0 ? 0 : clamp((out - .012 * i) / .18), pull = e * e;
        l.heat += ((full ? .8 + .3 * sin(time * 22 + i) : f >= 1 ? .22 : beat * .5) - l.heat) * (1 - exp(-dt * 14)); const sag = f > 0 && f < 1 && l.hit > .15 ? 1 - f : 0, arc = l.s.x * l.s.x * .0036;
        const x = mix(mix(from[0], l.s.x, fly), to[0], pull) + l.now[0] + wob(0) * .22, y = mix(mix(from[1], arc, fly), to[1], pull) + l.now[1] + (.25 * sin(time * 2.1 - i * .7) + beat * .5) * k + wob(1) * .16 - sag * .5, z = l.now[2] + 6 * sin(PI * e);
        u.place.value[i].set(x, y, z, max(0, grow * (1 + l.now[6] + beat * .05 - .85 * pull))); u.spin.value[i].set(l.now[3] + .06 * sin(time * 1.7 + i), l.now[4] + .22 * sin(time * 1.3 + i * .6) + pull * 3 * l.side, l.now[5] + atan2(l.s.x * .0072, 1) * fly + wob(2) * .03 + sag * .08 * l.side, l.flash + soft(0, .7, e)); u.state.value[i].set(l.lvl, l.heat, k > 0 && e < 1 ? 1 : 0, l.hit); if (e < 1) alive = true; });
      if (!alive) d = word.hero = null; return alive;
    },
    // Волну, искры и прах рисуем, только пока они есть. all: первые кадры, шейдеры собираются вхолостую
    show(on, all) { const hit = min(...list.map(l => l.hit)); word.shown = on && !all; card.visible = solid.visible = on; wave.visible = on && (all || hit < .42); sparks.visible = on && (all || hit < .56); dust.visible = on && (all || list.some(l => l.lvl > -1.4 && l.lvl < .999)); } };
    return word;
  }
  // Слово одно: гибнет хозяин экрана или своей половины, боту и соседу его не показываем
  const word = makeWord();
  function draw(list, dt = 0) {
    const first = warm < 2, p = list.find(q => q && !q.bot && (q.hero.dead || q.hero === word.hero)), on = !first && !!p && word.step(p.hero, p.color, dt); if (first) warm++; word.show(first || on, first); if (first || on) air.want = true;
  }
  // Где сейчас слово, в точках экрана [x, y, половина ширины]: туда не ложатся названия мест
  draw.boxes = (w, h) => { const b = word.box; return word.shown ? [-6, -1, 4, 9].map(y => [(b.x + 1) / 2 * w, (1 - b.y - y * b.w) / 2 * h, WIDE / 4 * b.z * w]) : []; };
  return draw;
}
