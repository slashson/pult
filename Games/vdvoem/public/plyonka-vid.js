// Как выглядит плёнка коробки: тонкий целлофан, натянутый в раме, и он же, разорванный на лоскуты. Как она гнётся и рвётся, решает plyonka.js, здесь только материал.
// Один шейдер на целую и на рваную. Складки рисуются по rest, то есть по тому, где точка лежала на целой плёнке: качается лоскут, а рисунок на нём стоит.
// Света два (двор и стол), и разница между ними это маленький кусок LIGHT: где лежит карта света, что отражается и последняя обработка цвета. Всё остальное общее.
import * as T from './lib/three.js';
import { svetGLSL, svetUniforms } from './svet.js';

const { min, max, abs, sin, cos, exp, floor, ceil, round, hypot, sign, atan2, PI } = Math, mix = (a, b, t) => a + (b - a) * t, dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// Ручки. Меняются на ходу, пересобирать ничего не надо: x плотность, y кромка разрыва, z блики, w мятость лоскутов
export const FILM = { tune: { value: new T.Vector4(1, 1, 1, 1) } };

/* ---------- складки картинками ---------- */
// Во всех трёх (складки, звёздочка, мятость) r, g: наклон плёнки, b, a: гребень складки, вектор длиной в его силу и под двойным углом (cos 2a, sin 2a). Так у гребня нет «туда» и «обратно», картинка честно сглаживается вдали, а блик вдоль складки считается без корней. 128 это ноль
const paper = (S, n, wrap, zero = 128, one = 127) => { const data = new Uint8ClampedArray(S.length); for (let i = 0; i < data.length; i++) data[i] = zero + S[i] * one; const t = new T.DataTexture(new Uint8Array(data.buffer), n, n); t.wrapS = t.wrapT = wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
// Складка: от точки x, y (в клетках) под углом a, длиной L, с изгибом bend, шириной w, крутизной k, crest: насколько виден гребень, beat: по длине он то ярче, то гаснет, и ширина гуляет. sharp: 1 острый гребень, 0 пологий. tail: 1 начинается сразу и сходит на нет, 0 сходит с обоих концов
function press(n, [W, D], list) {
  const S = new Float32Array(n * n * 4), sx = n / W, sy = n / D, dot = max(W, D) / n, line = max(dot * 1.05, .010);
  for (const { x, y, a, L, bend = 0, w, k, sharp = .5, tail = 1, shine = 1, crest = shine * min(1, k * 1.6), beat = 0 } of list) {
    const c = cos(a), s = sin(a), R = w * 1.32 + abs(bend), low = min(0, s * L) - R, high = max(0, s * L) + R, C = abs(c) < 1e-4 ? 1e-4 : c, Q = abs(s) < 1e-4 ? 1e-4 : s, j1 = min(n - 1, ceil((y + high) * sy));
    for (let j = max(0, floor((y + low) * sy)); j <= j1; j++) {
      const py = (j + .5) / sy - y, p0 = -py * s / C, p1 = (L - py * s) / C, q0 = (py * c - R) / Q, q1 = (py * c + R) / Q, i1 = min(n - 1, ceil((x + min(max(p0, p1), max(q0, q1))) * sx)); // только полоса самой складки
      for (let i = max(0, floor((x + max(min(p0, p1), min(q0, q1))) * sx)); i <= i1; i++) {
        const px = (i + .5) / sx - x, u = (px * c + py * s) / L; if (u <= 0 || u >= 1) continue; const z = 1 - u, on = tail ? min(1, u * 9) * z * (.55 + .45 * z) : min(1, 4.4 * u * z), e = py * c - px * s - 4 * bend * u * z, q = abs(e) / (w * (.35 + .65 * on) * (beat ? 1 + .32 * sin(u * L * 2.3 + beat * 3) : 1)); if (q >= 1) continue;
        const d = -sign(e) * k * on * mix(3.2 * q * (1 - q * q) ** 2, (1 - q) * (1 - .3 * q), sharp) * min(1, abs(e) / dot + .1), t = 4 * bend * (1 - 2 * u) / L, ct = c - s * t, st = s + c * t, o = (j * n + i) * 4; S[o] -= st * d; S[o + 1] += ct * d;
        if (abs(e) < line * 2.5) { const g = exp(-((e / line) ** 2)) * on * max(crest * (beat ? .62 + .38 * sin(u * L * 5.3 + beat) : 1), beat ? k * .8 : 0); // на самом гребне наклона нет, и без него посередине шла бы тёмная нитка
          S[o + 2] += (ct * ct - st * st) * g; S[o + 3] += 2 * ct * st * g; }
      }
    }
  }
  return paper(S, n, false);
}
// Складки целой плёнки: собраны у углов, прихвачены вдоль рамы, несколько длинных натянуты через всё окно. Начало координат в углу
function folds([W, D], seed) {
  const r = dice(seed * 7919 + 11), list = [], span = (a, b, p = 1) => a + (b - a) * r() ** p, put = o => list.push(o); for (let i = 0; i < 5; i++) r();
  for (const [cx, cy, a0] of [[0, 0, PI / 4], [W, 0, PI * 3 / 4], [W, D, -PI * 3 / 4], [0, D, -PI / 4]]) { const many = 10 + floor(r() * 4), lean = span(-.22, .22); for (let i = 0; i < many; i++) { const q = span(0, .85, 1.6), side = r() < .5, L = i < 4 ? span(1.5, 3.5) : span(.35, 1.9, 1.7), off = (side ? -1 : 1) * min(q, .6) * .55; put({ x: cx + (side ? 0 : sign(W / 2 - cx) * q), y: cy + (side ? sign(D / 2 - cy) * q : 0), a: a0 + lean + span(-.62, .62) * (1 - q * .4) - off * sign((W / 2 - cx) * (D / 2 - cy)), L, bend: span(-.08, .08) * L, w: span(.06, .13) + L * span(.015, .06), k: span(.28, .9, 1.2), sharp: r(), shine: span(.45, 1), beat: 1 + r() * 6 }); const f = list.at(-1); for (let j = floor(r() * 3); j--;) put({ ...f, a: f.a + span(-.10, .10), L: L * span(.35, .9), bend: f.bend * .6, w: span(.018, .04), k: span(.25, .6), sharp: 1, shine: span(.5, 1) }); } }
  for (const [x0, y0, dx, dy, len] of [[0, 0, 1, 0, W], [0, D, 1, 0, W], [0, 0, 0, 1, D], [W, 0, 0, 1, D]]) { const into = dx ? (y0 ? -PI / 2 : PI / 2) : x0 ? PI : 0; for (let t = span(.3, .8); t < len - .3; t += span(.25, 1.1)) { const bunch = 1 + floor(r() * 3), fanned = span(.12, .4); for (let i = 0; i < bunch; i++) put({ x: x0 + dx * (t + i * .05), y: y0 + dy * (t + i * .05), a: into + (i - (bunch - 1) / 2) * fanned + span(-.3, .3), L: span(.18, 1.25, 1.8), bend: span(-.03, .03), w: span(.03, .10), k: span(.22, .65), sharp: span(.3, 1), shine: span(.3, .9), beat: 1 + r() * 6 }); } }
  for (let i = 0; i < 6; i++) { const v = i % 2 > 0, p = v ? [span(.1, .9) * W, 0] : [0, span(.1, .9) * D], q = v ? [span(.1, .9) * W, D] : [W, span(.1, .9) * D], L = hypot(q[0] - p[0], q[1] - p[1]); put({ x: p[0], y: p[1], a: atan2(q[1] - p[1], q[0] - p[0]), L, bend: (i % 4 < 2 ? 1 : -1) * span(.10, .42), w: span(.05, .19, 1.3), k: span(.14, .36), sharp: span(.2, 1), tail: 0, shine: span(.5, 1), beat: 1 + r() * 6 }); }
  for (let i = 0; i < 9; i++) { const L = span(.22, .75, 1.5); put({ x: span(.5, W - .7), y: span(.5, D - .7), a: r() * PI * 2, L, bend: span(-.05, .05) * L, w: L * span(.05, .11), k: span(.15, .4), sharp: r(), tail: 0, shine: span(.2, .7) }); }
  return list;
}
// Звёздочка от ступни, кусок STAR на STAR клеток: неровные складки, а между ними тонкие слабые полоски, они проступают, только когда натянуто сильно
const STAR = 4, SIDE = 3;
function spokes() {
  const r = dice(90007), list = [], span = (a, b, p = 1) => a + (b - a) * r() ** p, ray = (a, from, o) => list.push({ x: STAR / 2 + cos(a) * from, y: STAR / 2 + sin(a) * from, a: a + span(-.09, .09), ...o });
  for (let i = 0; i < 13; i++) { const L = span(.45, 1.65, 1.5); ray((i + span(-.45, .45)) / 13 * PI * 2, span(.16, .34), { L, bend: span(-.05, .05) * L, w: .05 + L * span(.03, .10), k: span(.25, .75), sharp: r(), shine: span(.5, 1) }); }
  for (let i = 0; i < 64; i++) ray((i + span(-.6, .6)) / 64 * PI * 2, span(.14, .5), { L: span(.3, 1.35, 1.3), w: span(.012, .024), k: .10, sharp: 1, crest: span(.14, .38) }); return list;
}
// Мятый целлофан: лист ломается на грани, каждая большая ещё раз на грани поменьше, и так трижды. По стыкам острые гребни. Кусок SIDE на SIDE клеток, края сходятся
function crumple(n = 384) {
  const r = dice(4243), H = SIDE / 2, S = new Float32Array(n * n * 4), W = 2 * PI / SIDE, wrap = v => v > H ? v - SIDE : v < -H ? v + SIDE : v; let a, b, A, B;
  const make = up => { const q = r() * PI, t = r() * 2 * PI, k = up * (.35 + .65 * r()); return { x: 0, y: 0, c: cos(q), s: sin(q), l: 1 / (1 + 2.2 * r()), gx: cos(t) * k, gy: sin(t) * k, h: r(), kids: [] }; };
  const near = (m, x, y) => { a = b = null; A = B = 1e9; const { c, s, l, kids } = m; for (let i = 0; i < kids.length; i++) { const q = kids[i], X = wrap(x - q.x), Y = wrap(y - q.y), u = (X * c + Y * s) * l, v = Y * c - X * s, D = u * u + v * v; if (D < A) { b = a; B = A; a = q; A = D; } else if (D < B) { b = q; B = D; } } return a; };
  const root = { ...make(0), l: 1 }, sow = (many, up, home) => { const old = []; for (let i = 0; i < many; i++) { const q = make(up); let best = -1; for (let j = 0; j < 6; j++) { const X = r() * SIDE, Y = r() * SIDE, far = old.reduce((m, p) => min(m, wrap(X - p.x) ** 2 + wrap(Y - p.y) ** 2), 9); if (far > best) { best = far; q.x = X; q.y = Y; } } old.push(q); home(q)?.kids.push(q); } }; // места граней: из шести самое далёкое от прежних, чтобы не кучковались
  sow(8, .36, () => root); sow(34, .36, q => near(root, q.x, q.y)); sow(120, .30, q => { const m = near(root, q.x, q.y); return m.kids.length ? near(m, q.x, q.y) : null; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = (i + .5) / n * SIDE, Y = (j + .5) / n * SIDE, x = X + .035 * sin(W * 2 * Y + 1) + .014 * sin(W * 5 * Y + W * 2 * X), y = Y + .035 * sin(W * 2 * X + 4) + .014 * sin(W * 5 * X - W * 3 * Y), o = (j * n + i) * 4;
    for (let m = root, level = 0; m && m.kids.length; level++) {
      near(m, x, y); if (!b) { S[o] += a.gx; S[o + 1] += a.gy; m = a; continue; } const ax = wrap(a.x - b.x), ay = wrap(a.y - b.y), u = (ax * m.c + ay * m.s) * m.l * m.l, v = ay * m.c - ax * m.s, nx = m.c * u - m.s * v, ny = m.s * u + m.c * v, N = hypot(nx, ny) || 1, d = (B - A) / 2 / N, k = d > .2 ? 0 : .5 * exp(-d / .035);
      S[o] += mix(a.gx, b.gx, k); S[o + 1] += mix(a.gy, b.gy, k); if (d < .024) { const p = (a.h + b.h) * 7.31 % 1, g = p * [1, .85, .6][level] * exp(-((d / .0095) ** 2)) / N / N; S[o + 2] += (ny * ny - nx * nx) * g; S[o + 3] -= 2 * nx * ny * g; } m = a;
    }
  }
  return paper(S, n, true);
}
// Шум: r, g, b всё мельче, по ним выедается рваный край, a крупный, по нему плёнка где гуще, где реже
function specks(n = 128) {
  const r = dice(977), S = new Float32Array(n * n * 4), layer = k => { const v = Float32Array.from({ length: k * k }, r), at = (x, y) => v[(y % k) * k + x % k]; return (x, y) => { x *= k / n; y *= k / n; const i = floor(x), j = floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; }, N = [7, 15, 37, 4].map(layer);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) N.forEach((f, c) => { S[(y * n + x) * 4 + c] = f(x, y); }); return paper(S, n, true, 0, 255);
}
// Считаются один раз на все плёнки. Складки у каждой плёнки те же, но развёрнуты по-своему (flip), рядом этого не видно
let shared = null; const pictures = () => shared ??= { folds: { value: press(512, [4.5, 4.8], folds([4.5, 4.8], 2)) }, star: { value: press(512, [STAR, STAR], spokes()) }, crush: { value: crumple() }, grain: { value: specks() } };

/* ---------- два света ---------- */
// filmSun: сколько солнца не съели облака, filmRoom: что отражается в стороне r, filmEnd: последняя обработка цвета, WAY2: откуда ещё светло, для второго, слабого блика, TINT и DENSE: цвет и густота (стол светлый и тёплый, белую плёнку там надо холоднее и гуще)
const LIGHT = {
  dvor: () => `${svetGLSL}
const vec3 WAY2 = vec3(.52, .60, -.61), TINT = vec3(.73, .76, .80); const float DENSE = 1.15;
float filmSun(vec3 p) { return 1. - .46 * smoothstep(.50, .80, textureLod(svetPuffs, p.xz * .0062 + svetTime * vec2(.0011, .0007), 0.).b); }
vec3 filmRoom(vec3 r) { return mix(svetUnder * .55, mix(mix(svetRim, svetGold, smoothstep(-.4, .9, dot(r, svetWay))), svetTop, sqrt(max(r.y, 0.))), smoothstep(-.12, .16, r.y)); }
vec3 filmEnd(vec3 c, vec3 at) { return svetGrade(svetHaze(c, at)); }`,
  stol: ({ origin: [x, y, z] }) => `${svetGLSL.replace('vec3 svetTex(vec3 p) {', `vec3 svetTex(vec3 p) { p -= vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)});`)}
const vec3 WAY2 = vec3(.72, .22, .66), TINT = vec3(.84, .95, 1.12); const float DENSE = 1.2;
float filmSun(vec3 p) { return 1.; }
vec3 filmRoom(vec3 r) { return mix(vec3(.10, .070, .050), vec3(.36, .31, .28), smoothstep(-.5, .9, r.y)) + vec3(.50, .62, .85) * .8 * (1. - smoothstep(.04, .10, abs(dot(r, WAY2) - .80))) * smoothstep(-.1, .2, r.y); }
vec3 filmEnd(vec3 c, vec3 at) { c *= 1.06; float l = dot(c, vec3(.3, .55, .15)), hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), rich = (hi - lo) / max(hi, 1e-4); c = max(vec3(0.), mix(vec3(l), c, 1.17 - .22 * rich * rich)); return c * (1. + c * .14) / (1. + c * .46); } // то же, что stolGrade в stol-svet.js`,
};

/* ---------- плёнка ---------- */
const PASS = `varying vec3 vP, vN, vUp, vLow, vT; varying vec4 vS; varying vec2 vR;`;
const VERT = `attribute vec2 rest; attribute vec3 state; uniform mat4 see; ${PASS}
void main() {
  vec4 p = modelMatrix * vec4(position, 1.); vec3 n = mat3(modelMatrix) * normal; n /= max(length(n), 1e-4); vec4 u, d, l; svetAirAt(p.xyz, u, d, l);
  vP = p.xyz; vN = n; vR = rest; vT = state; vUp = svetAirBy(u, d, l, n); vLow = svetAirBy(u, d, l, -n); vS = vec4((see * p).xyz, filmSun(p.xyz)); gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = `${PASS} uniform vec2 half_, flip; uniform float seed; uniform vec4 feet[2], tune; uniform sampler2D folds, star, crush, grain;
#ifndef BEZ_TENI
uniform highp sampler2DShadow svetShade;
#endif
vec4 look(sampler2D t, vec2 p) { return texture2D(t, p) * 2.00787 - 1.00787; }
// Блик вдоль гребня: складка для света это тонкий волосок, она вспыхивает там, где её направление поперёк середины между светом и глазом. g: эта середина в осях плёнки, m: гребень под двойным углом
float strand(vec2 m, vec2 g, float tight) { float k = length(m); return k < .02 ? 0. : k * exp(-tight * .5 * max(0., dot(g, g) + dot(m, vec2(g.x * g.x - g.y * g.y, 2. * g.x * g.y)) / k)); }
void main() {
  // Все производные сразу, до первого «если»
  vec3 X = dFdx(vP), Y = dFdy(vP), to = cameraPosition - vP; vec2 rx = dFdx(vR), ry = dFdy(vR); float ex = dFdx(vT.x), ey = dFdy(vT.x), away = length(to), rip = vT.x, pull = vT.y, loose = vT.z; vec3 v = to / max(away, 1e-3), n = vN / max(length(vN), 1e-3);
  vec4 fold = look(folds, vR * flip / (half_ * 2.) + .5) * vec4(flip, 1., flip.x * flip.y), noise = texture2D(grain, vR * .5 + seed * vec2(.17, .29));
  bool back = dot(n, v) < 0.; if (back) n = -n;
  // Куда в мире смотрят оси целой плёнки
  vec3 P = cross(Y, n), Q = cross(n, X); float D = dot(X, P); D = abs(D) < 1e-9 ? 1e-9 : D; vec3 U = (P * rx.x + Q * ry.x) / D, V = (P * rx.y + Q * ry.y) / D; U /= max(1., length(U) * .8); V /= max(1., length(V) * .8);
  vec2 side = max(half_ - abs(vR), 0.), go = vec2(dot(U, svetWay + v), dot(V, svetWay + v)), go2 = vec2(dot(U, WAY2 + v), dot(V, WAY2 + v)); float brim = min(side.x, side.y);

  /* складки: наклон s, белизна haze, блики glint от солнца и dim от второго света */
  vec2 s = fold.xy * mix(1., .8, loose); float haze = length(s) * .80 + length(fold.zw) * .50, glint = strand(fold.zw, go, 30.), dim = strand(fold.zw, go2, 18.), mess = loose * tune.w;
  float lod = mess > .01 || rip < .45 ? log2(max(sqrt(length(rx) * length(ry)), 1e-6)) - .3 : 0.; // насколько мелко плёнка на экране: внутри «если» картинки берём по нему, без производных
  // Звёздочки от ступней. Тонкие слабые полоски в них проступают, когда натянуто сильно
  if (feet[0].z + feet[1].z > 0.) {
    vec4 K = vec4(0.); if (feet[0].z > 0.) K = look(star, (vR - feet[0].xy) * ${(1 / STAR).toFixed(4)} + .5) * feet[0].z; if (feet[1].z > 0.) { vec4 M = look(star, (vR - feet[1].xy).yx * vec2(-1., 1.) * ${(1 / STAR).toFixed(4)} + .5) * feet[1].z; K += vec4(M.y, -M.x, -M.zw); } // у второй та же, но на четверть оборота
    float taut = max(0., length(K.zw) - .42 * (1. - pull)); s += K.xy; haze += length(K.xy) * .78 + taut * (.30 + .8 * pull); glint += strand(K.zw, go, 60.) * min(1., taut * 6.);
  }
  // Мятый только лоскут: два слоя граней, второй мельче и повёрнут (гребни на двойной угол)
  if (mess > .01) {
    vec4 A = textureLod(crush, vR * ${(1 / SIDE).toFixed(4)} + seed * vec2(.37, .61), lod + ${Math.log2(384 / SIDE).toFixed(2)}) * 2.00787 - 1.00787, B = textureLod(crush, vec2(vR.x * .8 + vR.y * .6, vR.y * .8 - vR.x * .6) * ${(2.3 / SIDE).toFixed(4)} + seed * vec2(.71, .13), lod + ${Math.log2(384 * 2.3 / SIDE).toFixed(2)}) * 2.00787 - 1.00787;
    B = vec4(vec2(B.x * .8 - B.y * .6, B.y * .8 + B.x * .6), vec2(B.z * .28 - B.w * .96, B.w * .28 + B.z * .96)) * .6; vec2 fine = (A.xy + B.xy) * mess; s += fine; haze += length(fine) * .16 + (length(A.zw) + length(B.zw)) * mess * .26; glint += (strand(A.zw, go, 32.) + strand(B.zw, go, 32.)) * mess; dim += strand(A.zw, go2, 18.) * mess;
  }

  /* рваный край: выеден по шуму в ближайшей точке разрыва, кое-где торчат острые язычки, сама кромка вытянута в тонкий белый валик, плёнка у неё собрана в мелкие оборки, вглубь идут белые полоски натяжения */
  float px = max(abs(ex) + abs(ey), 1e-4), cover = 1., lip = 0., pale = 0.;
  if (rip < .45) {
    float J = rx.x * ry.y - rx.y * ry.x; J = abs(J) < 1e-12 ? 1e-12 : J; vec2 in_ = vec2(ex * ry.y - ey * rx.y, ey * rx.x - ex * ry.x) / J; in_ /= max(1., length(in_)); // куда от рваного края вглубь плёнки
    vec4 rim = textureLod(grain, (vR - in_ * rip) * .5 + seed * vec2(.43, .11), lod + 6.); float bite = .008 + .050 * (1. - smoothstep(.58, .84, rim.g + (rim.b - .5) * .4)) * (.5 + .5 * rim.r) + .010 * noise.b, e = rip - bite, thick = mix(.006, .036, smoothstep(.25, .75, rim.g * .6 + rim.r * .4)), in0 = max(e, 0.), roll = exp(-in0 * 40.);
    cover = clamp(e / px + .5, 0., 1.); lip = clamp((thick - e) / max(px, .006) + .5, 0., 1.); pale = max(0., 1. - in0 / mix(.07, .30, rim.r)); pale *= pale * (.22 + 1.1 * smoothstep(.35, .75, rim.b * .6 + rim.g * .4));
    vec2 along = vec2(-in_.y, in_.x); float g = dot(along, go); s += along * ((rim.g - .5) * 2.4 + (rim.b - .5) * 1.1) * exp(-in0 * 11.) - in_ * roll * .6; glint += roll * exp(-g * g * 40.) * .8;
  }

  /* форма и свет */
  vec3 m = n - U * s.x - V * s.y; m /= max(length(m), 1e-3); float c = clamp(dot(m, v), .05, 1.), x = 1. - c, F = .04 + .96 * x * x * x * x; float sun = 1.;
#ifndef BEZ_TENI
  vec3 k = clamp(vS.xyz, 0., 1.); sun = textureLod(svetShade, vec3(k.xy, k.z - .0015), 0.); if (k != vS.xyz) sun = 1.; // за краем карты теней тени нет
#endif
  sun *= vS.w;
  float l = dot(m, svetWay), through = max(0., -dot(v, svetWay)); vec3 air = back ? vLow : vUp, other = back ? vUp : vLow, r = reflect(-v, m), lit = air * .78 + other * .34 + svetSunC * sun * (l > 0. ? .06 + .58 * l : .06 - .34 * l + .5 * through * through * through); if (back) lit *= .9;

  /* плотность */
  float band = 1. - smoothstep(0., .75, brim), glue = (1. - smoothstep(.09, .13, brim)) * (1. - loose);
  float body = (.110 + .06 * noise.a - .01 * loose + .15 * band * band + .16 * glue + haze + pull * (.16 + .16 * noise.g) + pale * .55 * tune.y) * DENSE * tune.x; body = max(clamp(body, 0., .92), lip * min(1., .88 * tune.y)); float a = 1. - pow(1. - body, 1. / max(c, .36)); // под скользящим углом слой толще
  vec3 color = mix(TINT, max(TINT, vec3(.96)), lip) * lit; float mirror = F * (.60 + .35 * loose) * (1. - lip); color = (color * a + filmRoom(r) * mirror * (1. - a * .6)) / max(a + mirror * (1. - a), 1e-3); a = a + mirror * (1. - a);
  float flash = mess > .01 ? pow(max(0., dot(r, svetWay)), 90.) * mess * .55 : 0.; color = linearToOutputTexel(vec4(filmEnd(color, vP), 1.)).rgb; float shine = min(1., (glint * (.22 + .78 * sun) * 1.15 + flash * sun + dim * .26) * tune.z); color = mix(color, vec3(1., .975, .93), shine); a = a + shine * (1. - a);
  a *= cover * smoothstep(.45, 1.2, away); if (a < .003) discard; gl_FragColor = vec4(color * a, a);
}`;

// svet: 'dvor' (тестовая карта) или состояние стола S из stol-svet.js (light.state). half: половина ширины и глубины окна, seed: у каждой плёнки свои складки
export function makeFilmLook(svet, { half = [2.22, 2.37], seed = 1 } = {}) {
  const yard = svet === 'dvor', light = yard ? LIGHT.dvor() : LIGHT.stol(svet), U = yard ? svetUniforms : svet.U;
  const look = { ...U, ...FILM, ...pictures(), half_: { value: new T.Vector2(...half) }, flip: { value: new T.Vector2(seed % 2 ? 1 : -1, seed % 4 < 2 ? 1 : -1) }, seed: { value: seed }, feet: { value: [new T.Vector4(), new T.Vector4()] }, see: yard ? { value: new T.Matrix4() } : U.stolSee };
  const m = new T.ShaderMaterial({ uniforms: look, vertexShader: `${light}\n${VERT}`, fragmentShader: `${light}\n${FRAG}`, defines: {}, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  // На дворе место солнца на карте теней знает только сама лампа: находим её один раз. Тени выключены (shadows: false): карты нет, и шейдер её не спрашивает
  let sun = null; m.onBeforeRender = (renderer, scene) => { const bare = !U.svetShade.value; if (bare !== 'BEZ_TENI' in m.defines) { if (bare) m.defines.BEZ_TENI = 1; else delete m.defines.BEZ_TENI; m.needsUpdate = true; } if (bare || !yard || sun) return; scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) sun = o; }); if (sun) look.see.value = sun.shadow.matrix; };
  return m;
}
export const probe = { crumple, specks, folds, spokes, press }; // для проверок
