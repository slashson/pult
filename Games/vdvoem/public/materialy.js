// Материалы: из чего сделана вещь. Дерево, металл, пластик, ткань, картон, еда и прочее, одной записью mat у ящика или у вещи.
// Всё матовое, без блеска и отражений: первый, блестящий вид vova назвал дешёвым (30 декабря 2026). Блеск на все вещи не возвращать.
// Рисунки лежат готовыми файлами в risunki/ (их один раз рисует видеокарта по формулам ниже): по слою на материал в одной большой текстуре. В слое не картинка, а поверхность: наклон и «сколько краски».
// Поэтому любой материал красится в любой цвет, а все ящики карты остаются одной сеткой и одним шейдером: номер материала лежит в вершине.
// Свет, небо и тени сюда не входят, их дописывает svet.js.
import * as T from './lib/three.js';

const { abs, min, max, PI, sin, cos, hypot, floor, round } = Math;

/* ---------- рисунки ---------- */
// u: место на плитке от 0 до 1, края сходятся. Отдаёт: высота (в долях плитки), краска c (0 голое, низ, щель … 1 светлое). Третье число (шершавость) матовому виду не нужно, шейдер его не читает
const NOISE = `
precision highp float; varying vec2 at; uniform float texel;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec2 fade(vec2 f) { return f * f * f * (f * (f * 6. - 15.) + 10.); }
float vn(vec2 u, vec2 n, vec2 s) { vec2 p = u * n + s, i = floor(p), f = fade(p - i); vec2 a = mod(i, n), b = mod(i + 1., n); return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
float g1(vec2 c, vec2 d) { vec2 r = h2(c) * 2. - 1.; return dot(r, d); }
float gn(vec2 u, vec2 n, vec2 s) { vec2 p = u * n + s, i = floor(p), f = p - i, w = fade(f); vec2 a = mod(i, n), b = mod(i + 1., n); return 1.35 * mix(mix(g1(a, f), g1(vec2(b.x, a.y), f - vec2(1., 0.)), w.x), mix(g1(vec2(a.x, b.y), f - vec2(0., 1.)), g1(b, f - 1.), w.x), w.y); }
float gn(vec2 u, float n) { return gn(u, vec2(n), vec2(n * .37)); }
float gn(vec2 u, float a, float b) { return gn(u, vec2(a, b), vec2(a * .31, b * .17)); }
float vn(vec2 u, float a, float b) { return vn(u, vec2(a, b), vec2(a * .23, b * .41)); }
float fb(vec2 u, float n) { return gn(u, n) * .53 + gn(u, n * 2.) * .27 + gn(u, n * 4.) * .14 + gn(u, n * 8.) * .07; }
// Соты: x до ближней середины, y до границы, z номер клетки, w номер второй
vec4 cell(vec2 u, vec2 n, float loose) {
  vec2 p = u * n, i = floor(p), f = p - i, mr = vec2(0.), mg = vec2(0.); float d1 = 9., gap = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n), r = g + .5 + loose * (h2(c + 3.1) - .5) - f; float d = dot(r, r); if (d < d1) { d1 = d; mr = r; mg = g; id = h1(c + 7.7); } }
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), c = mod(i + g, n), r = g + .5 + loose * (h2(c + 3.1) - .5) - f, k = r - mr; if (dot(k, k) > 1e-5) gap = min(gap, dot(.5 * (mr + r), normalize(k))); }
  return vec4(sqrt(d1), gap, id, h1(mod(i + mg, n) + 1.3));
}
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float line(float d, float w) { return 1. - smoothstep(0., w, abs(d)); }
vec2 rot(vec2 p, float a) { float s = sin(a), c = cos(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
// Царапины: редкие тонкие прямые в разные стороны
float scratch(vec2 u, float n, float s) { float k = 0.; for (int i = 0; i < 3; i++) { vec2 q = u * n + s + float(i) * 3.7, c = floor(q), f = fract(q) - .5; vec2 h = h2(mod(c, n) + float(i) * 11. + s); vec2 r = rot(f - (h - .5) * .5, h.x * 6.283); k = max(k, line(r.y, .010) * ss(.42, .30, abs(r.x)) * step(.45, h.y)); } return k; }
`;
const WOOD = `
// Дерево вдоль u. n: сколько годовых слоёв поперёк, wild: насколько они гуляют, knots: сучки
vec4 timber(vec2 u, float n, float wild, float knots, float seed) {
  vec2 s = vec2(seed * 1.7, seed * 3.1); float ring = u.y * n + (gn(u, vec2(1., 2.), s) * 1.5 + gn(u, vec2(2., 4.), s) * .62 + gn(u, vec2(5., 9.), s) * .16) * wild, dark = 0.;
  for (int i = 0; i < 2; i++) { vec2 k = h2(vec2(seed + float(i) * 5.3, 2.7 + float(i))); vec2 d = (fract(u - k + .5) - .5) * vec2(1., 2.1); float r = length(d) * 12.; float w = exp(-r * r * .55) * knots * step(.25, h1(k * 50.)); ring += w * 2.6; dark = max(dark, ss(.62, .30, r) * knots * step(.25, h1(k * 50.))); }
  float t = fract(ring), late = ss(.18, .90, t) * ss(1., .955, t), t3 = fract(ring * 3.), fine = ss(.3, .9, t3) * ss(1., .93, t3);
  float hair = gn(u, vec2(5., 170.), s) * .55 + gn(u, vec2(11., 420.), s) * .45, pore = ss(.66, .80, vn(u, vec2(26., 250.), s)) * (1. - late * .7), blot = gn(u, vec2(3., 5.), s + 4.);
  float c = .74 - late * late * .40 - fine * .09 + hair * .16 - pore * .24 + blot * .09 - dark * .5;
  return vec4(late * .0009 + hair * .00035 - pore * .0012 - dark * .0012, c, .42 + hair * .12 + pore * .35 - late * .10 + blot * .08, dark);
}`;
const PATTERN = {
  // Гладкое литьё: мелкая рябь, волосяные царапины, следы пальцев
  plastic: `vec4 pat(vec2 u) { float p = gn(u, 60.) * .6 + gn(u, 130.) * .4, s = scratch(u, 5., 1.), f = ss(.05, .5, gn(u, 5.) + gn(u, 23.) * .35); return vec4(p * .00010 - s * .0003, .62 + gn(u, 3.) * .06 - s * .05, .30 + f * .30 + s * .35, 0.); }`,
  // Строганая доска под лаком
  wood: `${WOOD} vec4 pat(vec2 u) { vec4 w = timber(u, 7., 1.25, 1., 1.); return vec4(w.x * .55, w.y, w.z, 0.); }`,
  // Доски одна к другой, у каждой свой рисунок
  planks: `${WOOD} vec4 pat(vec2 u) { float n = 4., row = floor(u.y * n), v = fract(u.y * n), id = h1(vec2(row, 5.)), x = fract(u.x + id), cut = abs(fract(x + .5) - .5); vec4 w = timber(vec2(x + id * 3., (v + row * 2. + id * 7.) / n), 5., .9, 1., id * 9. + 2.);
    float gap = min(min(v, 1. - v) / n, cut), h = ss(0., .0045, gap); return vec4(w.x * .6 + h * .0055, mix(.02, w.y + (id - .5) * .22, ss(.0008, .0026, gap)), mix(.95, w.z, h), 0.); }`,
  // Торец: кольца
  rings: `vec4 pat(vec2 u) { vec2 p = u - vec2(.34, .28) + vec2(gn(u, 3.), gn(u, 4.)) * .035; float r = length(p) * 13. + gn(u, 7.) * .22, t = fract(r), late = ss(.2, .9, t) * ss(1., .93, t), a = atan(p.y, p.x), ray = line(fract(a * 14. + gn(u, 9.) * .3) - .5, .06) * .3, dots = vn(u, 210., 210.), crack = line(sin(a * 1.5 + 1.) * r * .05, .004) * ss(1., 5., r) * 0.;
    return vec4(late * .0010 - ss(.7, .9, dots) * .0009 - crack * .01, .60 - late * .34 + ray * .15 + (dots - .5) * .20, .78 + dots * .15, 0.); }`,
  // Глазурованная плитка, две на две
  tile: `vec4 pat(vec2 u) { vec2 q = u * 2., i = floor(q), f = fract(q); vec2 e = min(f, 1. - f); float id = h1(i + 2.), wav = gn(u, 5.) * .0011 + gn(u, 11.) * .0004; vec2 k = max(vec2(0.), .055 - e); float d = .055 - length(k), body = ss(.012, .020, min(min(e.x, e.y), d + .008)), lip = ss(.012, .075, min(e.x, e.y));
    float dirt = gn(u, 4.) * .5 + gn(u, 19.) * .3 + gn(u, 60.) * .2, speck = ss(.74, .80, vn(u, 120., 120.)), even = mod(i.x + i.y, 2.); float c = .50 + even * .34 + (id - .5) * .05 + dirt * .06 - speck * .05; 
    return vec4(lip * .0030 + body * .0042 + wav * body, mix(.10 + vn(u, 190., 190.) * .10, c, body), mix(.95, .13 + ss(-.1, .7, dirt) * .20 + speck * .05, body), 0.); }`,
  // Шлифованный металл: штрихи вдоль u
  brushed: `vec4 pat(vec2 u) { float a = gn(u, 2., 230.) * .5 + gn(u, 5., 460.) * .5, b = gn(u, 1., 60.), s = scratch(u, 4., 2.), f = gn(u, 4.) * .6 + gn(u, 15.) * .3; return vec4(a * .00022 - s * .0006, .66 + a * .13 + b * .07 + s * .15, .34 + a * .14 + ss(0., .6, f) * .22 + s * .2, 0.); }`,
  // Крашеный металл: шагрень, сколы до голого
  paint: `vec4 pat(vec2 u) { float run = gn(u, 3.), br = gn(u, 5., 64.) * .6 + gn(u, 9., 130.) * .4, o = gn(u, 40.); return vec4(br * .00050 + o * .00018, .70 + run * .06 + br * .05 + o * .012, .42 + br * .08 + gn(u, 7.) * .08, 0.); }`,
  // Ржавчина: язвы, корка, остатки краски
  rust: `vec4 pat(vec2 u) { float a = fb(u, 4.), b = fb(u + .37, 9.), g = vn(u, 150., 150.), pit = ss(.18, .5, b), k = fb(u + .71, 3.) + gn(u, 26.) * .12, old = ss(.30, .33, k); float c = .30 + a * .34 + b * .18 + (g - .5) * .22 - pit * .18; return vec4(b * .0060 + (g - .5) * .0011 - pit * .0050 + old * .0035, mix(c, .86 + gn(u, 30.) * .05, old), mix(.88 + g * .12, .45, old), 0.); }`,
  // Оцинкованный профлист: волна поперёк v и цветы цинка
  zinc: `vec4 pat(vec2 u) { float w = u.y * 6.283 * 5., s = sin(w), prof = ss(-.55, .55, s); vec4 z = cell(u + gn(u, 24.) * .012, vec2(20.), .95); float grain = gn(u, 90., 14.); return vec4(prof * .021, .56 + (z.z - .5) * .20 + grain * .05 + gn(u, 3.) * .06 - (1. - prof) * .07, .30 + z.w * .16 + ss(.2, .6, gn(u, 6.)) * .2, 0.); }`,
  // Полотно: нитка через нитку
  weave: `vec4 pat(vec2 u) { float n = 22.; vec2 p = u * n + vec2(gn(u, 9.), gn(u, 8.)) * .16, i = floor(p), f = p - i - .5; float up = mod(i.x + i.y, 2.) * 2. - 1.; vec2 r = (h2(vec2(mod(i.x, n), 3.)) - .5) * .12, r2 = (h2(vec2(mod(i.y, n), 9.)) - .5) * .12; float wa = .44 + r.x, we = .44 + r2.x;
    float A = sqrt(max(0., 1. - f.x * f.x / (wa * wa))) * .62 + up * cos(f.y * 3.1416) * .36, B = sqrt(max(0., 1. - f.y * f.y / (we * we))) * .62 - up * cos(f.x * 3.1416) * .36, h = max(A, B); bool a = A > B; float tw = a ? f.y * 5. + f.x * 7. : f.x * 5. + f.y * 7., ply = sin(tw * 6.283) * .5 + .5, fuzz = a ? gn(u, vec2(300., 60.), vec2(0.)) : gn(u, vec2(60., 300.), vec2(0.));
    float tone = a ? h1(vec2(mod(i.x, n), 21.)) : h1(vec2(mod(i.y, n), 33.)); return vec4((h + ply * .07 + fuzz * .10) * .0085, clamp(.16 + max(h, 0.) * .54 + ply * .06 + fuzz * .14 + (tone - .5) * .16, 0., 1.), .92 - max(h, 0.) * .1, 0.); }`,
  // Крупная вязка: косички лицевой глади
  knit: `vec4 pat(vec2 u) { vec2 n = vec2(9., 12.); vec2 p = u * n + vec2(gn(u, 5.), gn(u, 6.)) * .10; float col = floor(p.x), x = fract(p.x) - .5, side = sign(x), ax = abs(x); float y = p.y + ax * 1.35, row = floor(y), fy = fract(y) - .5; float lean = (ax - .25) + fy * .16, d = lean * lean / (.235 * .235) + fy * fy / (.60 * .60), h = sqrt(max(0., 1. - d));
    vec2 id = vec2(mod(col, n.x), mod(row, n.y)); float along = fy * 1.0 + lean * 1.6, ply = sin((along * 3.2 + lean * 5.) * 6.283) * .5 + .5, fuzz = gn(u, 150.) * .5 + gn(u, 300.) * .5; return vec4((h + ply * .07 * h + fuzz * .06) * .024, clamp(.10 + h * .56 + ply * .10 * h + fuzz * .16 + (h1(id + side) - .5) * .08, 0., 1.), .96 - h * .08, 0.); }`,
  // Подложка ковра: петли, на них стоит ворс
  pile: `vec4 pat(vec2 u) { vec4 a = cell(u, vec2(30.), .85), b = cell(u + .013, vec2(60.), .9); float h = ss(.70, 0., a.x), big = gn(u, 3.) * .5 + gn(u, 8.) * .4; return vec4(h * .012 + (1. - b.x) * .002, clamp(.34 + h * .28 + (a.z - .5) * .14 + (b.z - .5) * .08 + big * .16, 0., 1.), 1., 0.); }`,
  // Крафт-картон: гофра просвечивает, волокна
  card: `vec4 pat(vec2 u) { float w = sin(u.y * 6.283 * 26.), a = gn(u, vec2(90., 26.), vec2(1.)), b = gn(rot(u - .5, 0.) + .5, vec2(24., 110.), vec2(2.)), sp = vn(u, 230., 230.), dark = ss(.86, .93, vn(u, 95., 160.)), big = gn(u, 3.) * .5 + gn(u, 9.) * .3; return vec4(w * .00042 + (a + b) * .00020, .66 + w * .030 + (a + b) * .055 + (sp - .5) * .10 - dark * .16 + big * .07, .84 + sp * .12, 0.); }`,
  // Торец гофрокартона: два листа и волна между ними. v от края до края толщины
  flute: `vec4 pat(vec2 u) { float x = u.x * 6.283 * 3. + gn(u, 6., 2.) * .35, y = u.y, wav = .5 + .395 * sin(x), slope = .395 * cos(x) * 3. * 6.283, d = abs(y - wav) / sqrt(1. + slope * slope * .052), liner = min(abs(y - .035), abs(y - .965)); float sheet = max(ss(.080, .052, d), ss(.072, .050, liner)), fib = gn(u, 60., 120.) * .5 + gn(u, 180., 60.) * .5, deep = ss(.02, .30, min(d, liner)); return vec4(sheet * .055, mix(.13 - deep * .11, .74 + fib * .16, sheet), 1., 0.); }`,
  // Обрез книги: сотни листов
  pages: `vec4 pat(vec2 u) { float a = vn(u, 3., 120.), b = vn(u, 5., 260.), c = gn(u, vec2(2., 30.), vec2(0.)); float h = a * .6 + b * .4; return vec4(h * .0050 + c * .001, clamp(.26 + h * .74 + c * .06, 0., 1.), .92, 0.); }`,
  // Сыр: дырки и восковой блеск
  cheese: `vec4 pat(vec2 u) { float h = 0., c = .72 + gn(u, 4.) * .07 + gn(u, 40.) * .03, r = .36 + gn(u, 12.) * .10; for (int k = 0; k < 2; k++) { float n = k == 0 ? 4. : 9.; vec2 p = u * n + float(k) * .37, i = floor(p); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y), e = h2(mod(g, n) + float(k) * 17. + 5.); vec2 d = g + .5 + (e - .5) * .5 - p + vec2(gn(u, 9.), gn(u, 11.)) * .05; float R = (k == 0 ? .16 + e.x * .24 : .10 + e.y * .20) * step(k == 0 ? .25 : .55, h1(mod(g, n) + 40. + float(k))); float q = length(d); if (R > .01 && q < R * 1.12) { float dip = q < R ? sqrt(R * R - q * q) : 0.; h = min(h, -dip / n * .75 + ss(R * 1.12, R, q) * .0); c = min(c, .72 - ss(0., R * .75, dip) * .42); r = mix(r, .62, ss(0., .3, dip / R)); } } }
    return vec4(h + gn(u, 7.) * .0012 + gn(u, 60.) * .00012, c, r, 0.); }`,
  // Салями: мясо и жир
  salami: `vec4 pat(vec2 u) { vec2 w = u + vec2(gn(u, 14.), gn(u, 13.)) * .014; vec4 a = cell(w, vec2(9.), 1.); float fat = ss(.36, .28, a.x + gn(u, 22.) * .07) * step(.45, a.z), fib = gn(u, 34.) * .5 + gn(u, 80.) * .5; return vec4(fat * .0012 + fib * .0005, mix(.34 + fib * .06 + (a.w - .5) * .05, .92 + fib * .03, fat), .30 - fat * .08 + ss(0., .6, gn(u, 9.)) * .16, 0.); }`,
  // Хлеб: мякиш
  bread: `vec4 pat(vec2 u) { float h = 0., c = .80 + gn(u, 6.) * .06; for (int k = 0; k < 2; k++) { float n = k == 0 ? 7. : 17.; vec4 a = cell(u + vec2(gn(u, n * .5), gn(u, n * .5 + 1.)) * .25 / n, vec2(n), 1.); float R = .16 + a.w * .28, dip = ss(R, R * .2, a.x) * step(.42, a.z); h -= dip * .20 / n; c -= dip * (k == 0 ? .20 : .12); } return vec4(h + gn(u, 90.) * .0004, clamp(c, 0., 1.), .95, 0.); }`,
  // Бетон: поры, разводы, редкие трещины
  stone: `vec4 pat(vec2 u) { float a = fb(u, 3.), b = fb(u + .3, 14.), g = vn(u, 260., 260.); return vec4(b * .0010 + (g - .5) * .0005, .60 + a * .18 + b * .08 + (g - .5) * .05, .80 + b * .12, 0.); }`,
  // Кирпичная кладка
  brick: `vec4 pat(vec2 u) { vec2 q = u * vec2(4., 8.); q.x += mod(floor(q.y), 2.) * .5; vec2 i = floor(q), f = fract(q), e = min(f, 1. - f) * vec2(1., .5); float id = h1(vec2(mod(i.x, 4.), i.y)), n = gn(u, 40.) * .010 + gn(u, 15.) * .008, d = min(e.x, e.y) + n, body = ss(.028, .052, d), b = fb(u + id, 12.), g = vn(u, 200., 200.); return vec4(body * .0085 + b * .0016 * body + (g - .5) * .0012, mix(.12 + g * .12, .52 + (id - .5) * .34 + b * .20 + (g - .5) * .14, body), mix(1., .82, body), 0.); }`,
  // Резина: пупырышки
  rubber: `vec4 pat(vec2 u) { vec4 a = cell(u, vec2(30.), .75); float h = ss(.55, .10, a.x); return vec4(h * .0042, .46 + h * .24 + gn(u, 5.) * .05, .62 - h * .10, 0.); }`,
  // Кожа: мелкие подушечки и складки
  leather: `vec4 pat(vec2 u) { vec2 w = u + vec2(gn(u, 9.), gn(u, 8.)) * .010; vec4 a = cell(w, vec2(40.), .95), b = cell(w + .2, vec2(15.), .95); float h = ss(0., .22, a.y) * .75 + ss(0., .10, b.y) * .45, wear = ss(.05, .5, gn(u, 4.) + gn(u, 13.) * .4); return vec4(h * .0026, .36 + h * .26 + (a.z - .5) * .05 + wear * .13, .58 - h * .14 - wear * .12, 0.); }`,
  // Облака: крупные пятна поверх всего, чтобы плитка не повторялась. x, y тон, c и шершавость отдельно
  cloud: `vec4 pat(vec2 u) { return vec4(0., .5 + fb(u, 4.) * .62, .5 + fb(u + .47, 6.) * .62, 0.); }`,
};
export const LAYERS = Object.keys(PATTERN);

/* ---------- список материалов ---------- */
// art: рисунок, size: сколько клеток игры в одной плитке рисунка, bump: сила рельефа
// low: цвет там, где краски нет (щель, голый металл, грязь), split: до какой доли c он виден; dark и light: во сколько раз темнее и светлее цвет вещи внизу и вверху рисунка
// fuzz: ворс светлеет по краю, soft: свет проходит внутрь, worn: насколько рёбра светлее, spot: крупные разводы
const SOFT = 1.8; // насколько круглые рёбра
const SET = {
  wood:    { art: 'wood',    size: 7,   low: '#8a5f3a', split: .10, dark: .80, light: 1.10, bump: .3,  worn: .10,  spot: .10, tint: '#cf9f66' },
  planks:  { art: 'planks',  size: 12,  low: '#5c4c38', split: .14, dark: .84, light: 1.07, bump: .4,  worn: .08,  spot: .10, tint: '#cbae88' },
  lacquer: { art: 'planks',  size: 7,   low: '#7a5232', split: .14, dark: .78, light: 1.10, bump: .4,  worn: 0,    spot: .10, tint: '#c98d55' },
  endwood: { art: 'rings',   size: 6,   low: '#8a5f3a', split: .06, dark: .78, light: 1.10, bump: .5,  worn: .10,  spot: .12, tint: '#cf9f66' },
  tile:    { art: 'tile',    size: 8,   low: '#8b7a66', split: .24, dark: .92, light: 1.05, bump: .5,  worn: 0,    spot: .10, tint: '#d8c3a0' },
  steel:   { art: 'brushed', size: 6,   low: '#5a636c', split: .10, dark: .90, light: 1.06, bump: .35, worn: .12,  spot: .08, tint: '#9aa5ad' },
  paint:   { art: 'paint',   size: 9,   low: '#9aa0a2', split: .30, dark: .90, light: 1.05, bump: .5,  worn: .07,  spot: .08, tint: '#4f8389' },
  enamel:  { art: 'paint',   size: 9,   low: '#d2b083', split: .30, dark: .90, light: 1.05, bump: .5,  worn: .07,  spot: .08, tint: '#bf553c' },
  rust:    { art: 'rust',    size: 8,   low: '#7a4028', split: .20, dark: .84, light: 1.16, bump: .5,  worn: .05,  spot: .18, tint: '#b8643f' },
  zinc:    { art: 'zinc',    size: 7,   low: '#7a8488', split: .10, dark: .86, light: 1.08, bump: .6,  worn: 0,    spot: .10, tint: '#a3aeae' },
  plastic: { art: 'plastic', size: 6,   low: '#303030', split: .05, dark: .97, light: 1.02, bump: .3,  worn: .06,  spot: .04, tint: '#c4553a' },
  bone:    { art: 'plastic', size: 5,   low: '#a08a62', split: .05, dark: .96, light: 1.02, bump: .3,  worn: .05,  spot: .07, soft: .25, tint: '#f0e4c9' },
  resin:   { art: 'plastic', size: 6,   low: '#303030', split: .05, dark: .95, light: 1.03, bump: .3,  worn: 0,    spot: .04, tint: '#5a4a86' },
  cloth:   { art: 'weave',   size: 3.6, low: '#4a4448', split: .10, dark: .74, light: 1.12, bump: .6,  worn: .05,  spot: .10, fuzz: .25, tint: '#5f7a80' },
  knit:    { art: 'knit',    size: 4.4, low: '#5c3a44', split: .10, dark: .68, light: 1.12, bump: .8,  worn: .04,  spot: .08, fuzz: .30, tint: '#c2707c' },
  carpet:  { art: 'pile',    size: 4.4, low: '#4a5636', split: .12, dark: .84, light: 1.08, bump: .4,  worn: 0,    spot: .12, fuzz: .26, tint: '#8a9e5c' },
  card:    { art: 'card',    size: 8,   low: '#96704a', split: .12, dark: .90, light: 1.06, bump: .45, worn: .14,  spot: .10, tint: '#d2a873' },
  flute:   { art: 'flute',   size: 3.4, low: '#8a6238', split: .30, dark: .84, light: 1.06, bump: .5,  worn: 0,    spot: .06, tint: '#d2a873' },
  pages:   { art: 'pages',   size: 3,   low: '#a4906e', split: .22, dark: .86, light: 1.03, bump: .7,  worn: 0,    spot: .10, tint: '#efe4c8' },
  cheese:  { art: 'cheese',  size: 5,   low: '#b77f22', split: .20, dark: .86, light: 1.06, bump: .9,  worn: .08,  spot: .10, soft: .45, tint: '#ecb94e' },
  salami:  { art: 'salami',  size: 5,   low: '#6a2420', split: .10, dark: .84, light: 1.50, bump: .45, worn: 0,    spot: .10, soft: .20, tint: '#a5443a' },
  bread:   { art: 'bread',   size: 5,   low: '#a87a48', split: .22, dark: .88, light: 1.06, bump: .5,  worn: .06,  spot: .08, soft: .15, tint: '#e6c58a' },
  stone:   { art: 'stone',   size: 11,  low: '#6c665c', split: .14, dark: .88, light: 1.08, bump: .4,  worn: .08,  spot: .10, tint: '#a29a8a' },
  clay:    { art: 'stone',   size: 6,   low: '#8a4630', split: .16, dark: .88, light: 1.08, bump: .4,  worn: .07,  spot: .10, tint: '#bd6446' },
  brick:   { art: 'brick',   size: 7,   low: '#cdbca4', split: .26, dark: .84, light: 1.12, bump: .6,  worn: .08,  spot: .14, tint: '#bd6446' },
  rubber:  { art: 'rubber',  size: 3,   low: '#3a3230', split: .10, dark: .84, light: 1.08, bump: .5,  worn: 0,    spot: .08, tint: '#dd8340' },
  leather: { art: 'leather', size: 5,   low: '#3c241a', split: .12, dark: .84, light: 1.08, bump: .4,  worn: .14,  spot: .10, tint: '#8a5236' },
};
export const MATS = Object.keys(SET);
const ROWS = 4, CLOUD = LAYERS.indexOf('cloud'), number = kind => { const i = MATS.indexOf(kind); return i < 0 ? 0 : i; };
const table = () => MATS.flatMap(name => {
  const m = SET[name], low = new T.Color(m.low);
  return [new T.Vector4(low.r, low.g, low.b, m.split), new T.Vector4(m.dark, m.light, 1 / m.size, m.bump), new T.Vector4(m.fuzz ?? 0, m.soft ?? 0, m.worn ?? 0, m.spot ?? 0), new T.Vector4(LAYERS.indexOf(m.art), 0, 0, 0)];
});
export const tintOf = kind => SET[kind]?.tint ?? '#888888';

/* ---------- шейдер ---------- */
// Всё матовое: ни блеска, ни отражений. Поэтому Lambert, а не Standard: на полу, который занимает полэкрана, разница в цене заметная
const uniforms = { skins: { value: null }, looks: { value: table() }, drawn: { value: 0 } }; // drawn: 0, пока рисунки не готовы, вещи стоят в своём ровном цвете, потом рисунок мягко проявляется
const HEAD_V = `
attribute vec2 aUv, aKind; attribute vec4 aRim, aTan; varying vec2 vUvx, vRimA, vRimB; varying vec3 vTan, vBit; flat varying vec2 vKind; flat varying float vTone;`;
const BODY_V = `
{ vec3 t = aTan.xyz; vTone = 1.;
#ifdef USE_INSTANCING
  t = mat3(instanceMatrix) * t; vTone = .90 + .16 * fract(sin(float(gl_InstanceID) * 12.9898 + 4.1) * 437.58); // одинаковые ящики чуть разного тона
#endif
  vUvx = aUv; vRimA = aRim.xy; vRimB = aRim.zw; vKind = aKind; vTan = normalMatrix * t; vBit = cross(transformedNormal, vTan) * aTan.w; }`;
const HEAD_F = `
precision highp sampler2DArray; uniform sampler2DArray skins; uniform float drawn; uniform vec4 looks[${MATS.length * ROWS}];
varying vec2 vUvx, vRimA, vRimB; varying vec3 vTan, vBit; flat varying vec2 vKind; flat varying float vTone; vec4 mSkin; vec3 mTint; vec2 mSoft; float mBump, mWear, mEdge;`;
const PAINT_F = `
{ int k = int(vKind.x + .5) * ${ROWS}; vec4 low = looks[k], tone = looks[k + 1], more = looks[k + 2]; mTint = diffuseColor.rgb * vTone; mBump = tone.w; mSoft = more.xy;
  mSkin = mix(vec4(.5, .5, .64, .6), texture(skins, vec3(vUvx * tone.z, looks[k + 3].x)), drawn); float cloud = (textureLod(skins, vec3(vUvx * .043 + vKind.y, ${CLOUD}.), 0.).z - .5) * drawn; // разводы крупные, сглаживать вдаль нечего
  mEdge = 9.; float wide = .17; if (vRimB.x > 0.) { vec2 e = min(vRimA, vRimB - vRimA); mEdge = min(e.x, e.y); wide = min(.17, min(vRimB.x, vRimB.y) * .22); }
  mWear = more.z * smoothstep(wide, -.02, mEdge + ((mSkin.z - .55) * .10 + cloud * .16) * wide * 6.); // рёбра чуть светлее, край у этого неровный
  float c = clamp(mSkin.z, 0., 1.), s = low.w; vec3 col = c < s ? mix(low.rgb, mTint * tone.x, smoothstep(0., 1., c / s)) : mTint * mix(tone.x, tone.y, (c - s) / (1. - s));
  diffuseColor.rgb = max(col * (1. + cloud * 2. * more.w + mWear), 0.);
}`;
// Наклейка: цвет делим на прозрачность, потом раскрываем в линейный. Наоборот нельзя: у светлых букв загорится край
const INK_F = `
{ vec4 d = texture2D(map, vMapUv); vec3 ink = min(d.rgb / max(d.a, .004), 1.); ink *= ink * (ink * .305306 + .682171) + .012523; diffuseColor.rgb = mix(diffuseColor.rgb, ink, d.a * (1. - mWear * .5)); }`;
const NORMAL_F = `
{ vec2 n = (mSkin.xy * 2. - 1.) * mBump; normal = normalize(normalize(vTan) * n.x + normalize(vBit) * n.y + normal); }`;
// Ворс светится по краю, мягкое светлеет у рёбер: и то и другое кладём в цвет, поэтому любой свет ложится на них сам
const RIM_F = `
if (mSoft.x + mSoft.y > 0.) { float rim = 1. - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb += (mTint * .7 + .08) * mSoft.x * rim * rim * rim;
  if (mSoft.y > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, pow(max(mTint, .001), vec3(.62)) * vec3(1.06, 1., .92), clamp((exp(-mEdge * 5.) * .55 + rim * rim * .35) * mSoft.y, 0., 1.)); }
#include <lights_lambert_fragment>`;
// Свет проходит внутрь сыра, хлеба и кости: тень на них мягче
const SOFT_F = `
#if NUM_DIR_LIGHTS > 0
if (mSoft.y > 0.) for (int i = 0; i < NUM_DIR_LIGHTS; i++) { float l = dot(normal, directionalLights[i].direction); reflectedLight.directDiffuse += diffuseColor.rgb * mTint * directionalLights[i].color * mSoft.y * .16 * max(0., clamp((l + .6) / 1.6, 0., 1.) - max(l, 0.)); }
#endif
#include <lights_fragment_end>`;
let after = null; // svet.js: дописывает свет в готовый материал
export const useLight = lit => { after = lit; };
export function dress(material, { decal = false } = {}) {
  const was = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    was?.call(material, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HEAD_V}`).replace('#include <fog_vertex>', `${BODY_V}\n#include <fog_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${HEAD_F}`).replace('#include <map_fragment>', '').replace('#include <color_fragment>', `#include <color_fragment>${PAINT_F}${decal ? INK_F : ''}`)
      .replace('#include <normal_fragment_maps>', NORMAL_F).replace('#include <lights_lambert_fragment>', RIM_F).replace('#include <lights_fragment_end>', SOFT_F);
  };
  material.customProgramCacheKey = () => `materialy ${decal ? 1 : 0}`; return after ? after(material) : material;
}
// Один материал на всё неподвижное, один на то, что ездит пачками
const made = new Map();
export function surface({ map = null } = {}) { const key = map ?? 'plain'; if (!made.has(key)) made.set(key, dress(new T.MeshLambertMaterial({ vertexColors: true, map, shadowSide: T.FrontSide }), { decal: !!map })); return made.get(key); }

/* ---------- рисунки: готовые файлы, а без них печь ---------- */
// Каждый слой лежит готовым файлом risunki/имя-сумма.webp, без потерь: красный и зелёный это наклон, синий краска. Сумма считается из текста рисунка: поменяли рисунок, старый файл уже не подойдёт, и слой испечётся сам.
// Пересохранить файлы после правки рисунка: node Games/vdvoem/tools/risunki.mjs, в контейнере. Ключевое: на Mac каждый новый шейдер стоит до 0,15 с, а файлы разбираются параллельно и шейдеров не просят
const SIZE = 1024, MAIN = flat => `\nvoid main() { vec4 p = pat(at); ${flat ? 'vec2 n = vec2(0.);' : 'float e = texel; vec2 n = vec2(p.x - pat(at + vec2(e, 0.)).x, p.x - pat(at + vec2(0., e)).x) / e; n = n / sqrt(1. + dot(n, n));'} gl_FragColor = vec4(n * .5 + .5, clamp(p.y, 0., 1.), clamp(p.z, 0., 1.)); }`;
const mix32 = (s, h = 0x811c9dc5) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h; }, base = mix32(NOISE), body = name => PATTERN[name] + MAIN(name === 'cloud');
export const fileOf = name => `risunki/${name}-${(mix32(body(name) + SIZE, base) >>> 0).toString(16).padStart(8, '0')}.webp`;
// Файл молчит дольше 20 секунд: бросаем его и печём слой сами, иначе из-за одного файла рисунков не будет ни на чём
const pull = (name, size) => fetch(new URL(`./${fileOf(name)}`, import.meta.url), { signal: AbortSignal.timeout(20e3) }).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(m => m?.width === size && m.height === size ? m : null).catch(() => null);
// Отдаёт шаг step(now), он вернёт true, когда все слои на месте и проявились. До открытия игры: сначала step.load(ms), файлы, потом step.warm(ms), печь для того, чему файла не нашлось. Что не успело, step() доделает уже во время игры, понемногу за кадр, и рисунок мягко проявится.
// now: допечь всё в этом же кадре, не дожидаясь файлов. Это для снималок (window.bakeNow), игре нельзя: на медленной машине она замрёт
export function bake(renderer, { size = SIZE } = {}) {
  if (uniforms.skins.value) return Object.assign(() => true, { load: async () => true, warm: async () => true }); const count = LAYERS.length, rt = new T.WebGLArrayRenderTarget(size, size, count); rt.depthBuffer = false; Object.assign(rt.texture, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: false });
  // Слой: image это undefined, пока файл едет, картинка, когда приехал, и null, если печь самим
  const list = LAYERS.map(name => ({ name, image: null, ink: null, band: 0, done: false })), files = globalThis.createImageBitmap && !globalThis.bakeNow && size === SIZE ? Promise.all(list.map(l => { l.image = undefined; return pull(l.name, size).then(m => { if (l.done) m?.close(); else l.image = m; }); })) : null;
  const scene = new T.Scene(), camera = new T.Camera(), sheet = new T.BufferGeometry(); sheet.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const mesh = new T.Mesh(sheet); mesh.frustumCulled = false; scene.add(mesh);
  const inkOf = name => new T.ShaderMaterial({ name: 'выпечка ' + name, uniforms: { texel: { value: 1 / size } }, vertexShader: 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending, fragmentShader: NOISE + body(name) });
  // Работаем в стороне: игра в это время рисует свой кадр, всё возвращаем как было
  const aside = work => { const was = renderer.getRenderTarget(), auto = renderer.autoClear, shadow = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt, 0); work(); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadow; };
  // Уменьшенные копии слоёв делаем один раз, в самом конце. Сам three в этой версии делает их только у обычных картинок. Пока их нет, картинка берётся без копий, иначе видеокарта сочтёт её недоделанной. Проверки без экрана подставляют пустую видеокарту, там трогать нечего
  const hold = work => { const held = renderer.properties.get?.(rt.texture)?.__webglTexture; if (!held) return; const gl = renderer.getContext(), A = gl.TEXTURE_2D_ARRAY; gl.bindTexture(A, held); work(gl, A); gl.bindTexture(A, null); renderer.resetState?.(); };
  aside(() => hold((gl, A) => gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR))); uniforms.skins.value = rt.texture; let left = count; const BANDS = 4, ready = ink => renderer.properties.get?.(ink)?.currentProgram?.isReady?.() ?? true;
  const over = l => { l.done = true; l.ink?.dispose(); l.ink = null; if (--left) return; hold((gl, A) => { gl.generateMipmap(A); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }); sheet.dispose(); };
  const lay = l => { hold((gl, A) => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(A, 0, 0, 0, LAYERS.indexOf(l.name), size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, l.image); }); l.image.close(); over(l); };
  const send = l => { l.ink = inkOf(l.name); mesh.material = l.ink; renderer.compile(scene, camera); };
  const strip = (l, to) => { const row = size / BANDS; rt.scissorTest = true; rt.scissor.set(0, l.band * row, size, (to - l.band) * row); mesh.material = l.ink; renderer.setRenderTarget(rt, LAYERS.indexOf(l.name)); renderer.render(scene, camera); l.band = to; if (to === BANDS) over(l); };
  const todo = () => list.filter(l => !l.done && l.image === null);
  // Шаг во время игры, за кадр одно из двух: положить приехавший файл или отдать на сборку один шейдер и нарисовать четверть готового слоя, это четверть миллиона точек, не больше
  const step = now => {
    if (!left) { uniforms.drawn.value = now ? 1 : min(1, uniforms.drawn.value + .03); return uniforms.drawn.value === 1; }
    if (now) { for (const l of list) if (!l.done && !l.image) l.image = null; aside(() => { for (const l of list) if (l.image) lay(l); const rest = todo(); for (const l of rest) if (!l.ink) send(l); for (const l of rest) strip(l, BANDS); }); return !!(uniforms.drawn.value = 1); }
    const here = list.find(l => !l.done && l.image), rest = todo(), fresh = rest.find(l => !l.ink), first = rest.find(l => l.ink);
    if (here || first) aside(() => { if (here) lay(here); else if (ready(first.ink)) strip(first, first.band + 1); }); if (fresh && !here) aside(() => send(fresh)); return false;
  };
  const nap = ms => new Promise(r => setTimeout(r, ms));
  // Ждём файлы, не дольше ms, и кладём их разом, до первого показа уровней: тогда всё рисуется один раз и сразу начисто. Отдаёт true, если на месте все слои
  step.load = async ms => { if (files) await Promise.race([files, nap(ms)]); const got = list.filter(l => !l.done && l.image); if (got.length) aside(() => got.forEach(lay)); if (!left) uniforms.drawn.value = 1; return !left; };
  // Печь до открытия, пока игру не видно: все шейдеры на сборку разом, видеокарта собирает их параллельно, потом слои по мере готовности. После каждого ждём саму видеокарту (fenceSync):
  // без этого скрипт убежал бы вперёд, и конвейеры собирались бы уже в первых кадрах игры, рывками по 0,1 с. Не дольше ms. Отдаёт true, если всё готово
  const idle = () => new Promise(done => { const gl = renderer.getContext(), mark = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!mark) return done(); gl.flush(); const look = () => { if (gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) setTimeout(look, 1); else { gl.deleteSync(mark); done(); } }; setTimeout(look); });
  step.warm = async ms => {
    if (!left || !(ms > 0)) return !left; const end = performance.now() + ms;
    while (left && performance.now() < end) { const rest = todo(), fresh = rest.filter(l => !l.ink); if (fresh.length) aside(() => fresh.forEach(send)); const l = rest.find(l => ready(l.ink)); if (l) aside(() => strip(l, BANDS)); else if (!rest.length) await step.load(end - performance.now()); await idle(); }
    if (!left) uniforms.drawn.value = 1; return !left;
  };
  return step;
}

/* ---------- сетки ---------- */
// Каждой вершине нужно: место на рисунке в клетках игры (aUv), место на грани и её размер (aRim), куда идёт рисунок (aTan) и номер материала (aKind)
export const hash = (...a) => { let h = 7; for (const v of a) { h = Math.imul(h ^ round(v * 97), 0x9E3779B1); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
export function pack() {
  const P = [], N = [], U = [], R = [], X = [], K = [], C = [], M = [], I = [];
  return {
    get size() { return P.length / 3; }, index: I, kind: number,
    add(p, n, uv, rim, tan, kind, seed, c, lm) { P.push(...p); N.push(...n); U.push(...uv); R.push(...rim); X.push(...tan); K.push(kind, seed); C.push(c.r, c.g, c.b); if (lm) M.push(...lm); },
    done() { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); for (const [name, a, k] of [['position', P, 3], ['normal', N, 3], ['aUv', U, 2], ['aRim', R, 4], ['aTan', X, 4], ['aKind', K, 2], ['color', C, 3]]) g.setAttribute(name, f(a, k)); if (M.length) g.setAttribute('lm', f(M, 2)); g.setIndex(I); return g; },
  };
}
// Что на какой грани. Лист картона (sheet): на узкой грани видно гофру, дерево: на торце кольца, книга: переплёт сверху, листы сбоку
function onFace(kind, a, ext, grain) {
  const [u, v] = [[2, 1], [0, 2], [0, 1]][a], small = min(ext[u], ext[v]), long = ext[u] >= ext[v] ? u : v;
  if (kind === 'sheet') return small < .75 ? ['flute', long] : ['card', u];
  if (kind === 'wood' && a === grain) return ['endwood', u];
  if (kind === 'book') return a === 1 ? ['leather', long] : ['pages', u];
  if (kind === 'zinc') return [kind, a === 1 ? long : 1]; // волна профлиста на стенах стоит
  if (kind === 'wood' || kind === 'planks' || kind === 'steel') return [kind, grain === a ? u : grain];
  return [kind, u];
}
// Ящик со снятой фаской в сцену. lo, hi: углы, open: низ стоит на полу, его не видно. round: ширина фаски
const KRAFT = new T.Color('#c9995f'), ARC = [1, 0]; // скругление: до половины ребра и ровная часть. Глазу хватает, дальше делает плавный свет по нормалям
export function crate(out, { lo, hi, mat, tint, open = false, round: r = .055, seed = 0, world = false, lm = null, shift = null, arc = true }) {
  const ext = [0, 1, 2].map(k => hi[k] - lo[k]), b = min(r * SOFT, min(...ext) * .3), grain = ext[0] >= ext[2] ? (ext[1] > ext[0] * 1.6 ? 1 : 0) : (ext[1] > ext[2] * 1.6 ? 1 : 2), faces = {}, edge = (k, s) => s > 0 ? hi[k] : lo[k], inset = (k, s) => k === 1 && s < 0 && open ? 0 : b;
  for (const a of [0, 1, 2]) for (const s of [1, -1]) {
    if (a === 1 && s < 0 && open) continue; const [kind, along] = onFace(mat, a, ext, grain), side = [0, 1, 2].find(k => k !== a && k !== along), n = [0, 0, 0], t = [0, 0, 0]; n[a] = s; t[along] = 1; const c = [0, 0, 0]; c[side] = 1;
    const cross = n[(along + 1) % 3] * t[(along + 2) % 3] - n[(along + 2) % 3] * t[(along + 1) % 3], hand = (() => { const x = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; return x[side]; })(); // куда на самом деле смотрит вторая ось рисунка
    const size = SET[kind]?.size ?? 4, jump = shift ?? (world ? [0, 0] : [hash(seed, a, s, 1) * size, hash(seed, a, s, 2) * size]), id = number(kind), flute = kind === 'flute';
    faces[`${a}${s}`] = { a, s, n, tan: [...t, hand], along, side, put: (p, normal, lmN = n) => { const x = p[along], y = p[side], uv = flute ? [x + jump[0], (y - lo[side]) / ext[side] * size] : [x + jump[0], y + jump[1]]; out.add(p, normal, uv, [x - lo[along], y - lo[side], ext[along], ext[side]], [...t, hand], id, hash(seed, a), flute ? KRAFT : tint, lm?.(lmN, p)); } };
  }
  const tri = (i, j, k) => out.index.push(i, j, k), quad = (pts, face, normals, want) => { const base = out.size; pts.forEach((p, i) => face.put(p, normals[i])); const [A, B, , D] = pts, e = [0, 1, 2].map(k => B[k] - A[k]), f = [0, 1, 2].map(k => D[k] - A[k]), up = (e[1] * f[2] - e[2] * f[1]) * want[0] + (e[2] * f[0] - e[0] * f[2]) * want[1] + (e[0] * f[1] - e[1] * f[0]) * want[2] > 0; if (up) { tri(base, base + 1, base + 2); tri(base, base + 2, base + 3); } else { tri(base, base + 2, base + 1); tri(base, base + 3, base + 2); } };
  const at = (o) => { const p = [0, 0, 0]; for (const k in o) p[k] = o[k]; return p; };
  // Широкая фаска круглая: каждая грань загибается по дуге до середины ребра и встречается с соседней
  if (arc && b >= .05) { for (const f of Object.values(faces)) { const [u, v] = [0, 1, 2].filter(k => k !== f.a), line = k => { const p = inset(k, -1), q = inset(k, 1); return [...(p ? ARC.map(t => [lo[k] + p - p * t, lo[k] + p]) : [[lo[k], lo[k]]]), ...(q ? [...ARC].reverse().map(t => [hi[k] - q + q * t, hi[k] - q]) : [[hi[k], hi[k]]])]; }, U = line(u), V = line(v), base = out.size, w = U.length, up = f.s * (f.a === 1 ? -1 : 1) > 0;
    for (const [y, cy] of V) for (const [x, cx] of U) { const d = [0, 0, 0], c = [0, 0, 0]; c[f.a] = edge(f.a, f.s) - f.s * b; d[f.a] = f.s * b; c[u] = cx; d[u] = x - cx; c[v] = cy; d[v] = y - cy; const l = hypot(...d), n = d.map(q => q / l); f.put(c.map((q, k) => q + n[k] * b), n); }
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < w - 1; i++) { const p = base + j * w + i, q = p + 1, r = p + w, s = r + 1; if (up) { tri(p, q, s); tri(p, s, r); } else { tri(p, s, q); tri(p, r, s); } } } return; }
  for (const f of Object.values(faces)) { const [u, v] = [0, 1, 2].filter(k => k !== f.a), P = (i, j) => at({ [f.a]: edge(f.a, f.s), [u]: edge(u, i) - i * inset(u, i), [v]: edge(v, j) - j * inset(v, j) }); quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], f, [f.n, f.n, f.n, f.n], f.n); }
  // Фаски: полоска между двумя гранями, свет по ней переливается с одной на другую
  for (let k = 0; k < 3; k++) { const [a, c] = [0, 1, 2].filter(q => q !== k); for (const sa of [1, -1]) for (const sc of [1, -1]) { const A = faces[`${a}${sa}`], B = faces[`${c}${sc}`]; if (!A || !B) continue; const main = c === 1 && sc > 0 ? B : A, line = (on, s) => at({ [k]: edge(k, s) - s * inset(k, s), [a]: edge(a, sa) - (on === A ? 0 : sa * b), [c]: edge(c, sc) - (on === B ? 0 : sc * b) }); const want = [0, 1, 2].map(q => A.n[q] + B.n[q]); quad([line(A, -1), line(A, 1), line(B, 1), line(B, -1)], { put: (p, n) => main.put(p, n) }, [A.n, A.n, B.n, B.n], want); } }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) { const X = faces[`0${sx}`], Y = faces[`1${sy}`], Z = faces[`2${sz}`]; if (!X || !Y || !Z) continue; const c = [edge(0, sx), edge(1, sy), edge(2, sz)], s = [sx, sy, sz], pts = [0, 1, 2].map(k => c.map((v, q) => q === k ? v : v - s[q] * b)), base = out.size; pts.forEach((p, i) => Y.put(p, [X, Y, Z][i].n)); if (sx * sy * sz > 0) tri(base, base + 1, base + 2); else tri(base, base + 2, base + 1); }
}
// Один ящик своего размера вокруг нуля, для вещей
export function block([w, h, d], mat, { color = null, seed = 0, round = .05, arc = true } = {}) { const out = pack(); crate(out, { arc, lo: [-w / 2, -h / 2, -d / 2], hi: [w / 2, h / 2, d / 2], mat, tint: new T.Color(color ?? tintOf(mat)), seed, round }); return out.done(); }
// Любая готовая форма: рисунок ложится на неё с той стороны, куда смотрит каждый треугольник. along: ось, вдоль которой идёт рисунок
export function cover(geometry, mat, { color = null, seed = 0, along = 0, scale = 1 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), p = g.attributes.position, n = g.attributes.normal, count = p.count, U = new Float32Array(count * 2), R = new Float32Array(count * 4), X = new Float32Array(count * 4), K = new Float32Array(count * 2), C = new Float32Array(count * 3), c = new T.Color(color ?? tintOf(mat)), id = number(mat), v = new T.Vector3(), w = new T.Vector3(), f = new T.Vector3();
  for (let i = 0; i < count; i += 3) { f.set(0, 0, 0); for (let k = 0; k < 3; k++) f.add(v.fromBufferAttribute(n, i + k)); const m = [abs(f.x), abs(f.y), abs(f.z)], a = m[0] > m[1] && m[0] > m[2] ? 0 : m[1] > m[2] ? 1 : 2, t = a === along ? (along + 1) % 3 : along, q = [0, 1, 2].find(k => k !== a && k !== t);
    for (let k = 0; k < 3; k++) { const j = i + k; v.fromBufferAttribute(p, j); w.fromBufferAttribute(n, j); const T3 = [0, 0, 0]; T3[t] = 1; const d = w.getComponent(t); const tx = [T3[0] - w.x * d, T3[1] - w.y * d, T3[2] - w.z * d], cr = [w.y * tx[2] - w.z * tx[1], w.z * tx[0] - w.x * tx[2], w.x * tx[1] - w.y * tx[0]]; U.set([v.getComponent(t) * scale + seed * 3.7, v.getComponent(q) * scale + seed * 5.1], j * 2); X.set([...tx, cr[q] >= 0 ? 1 : -1], j * 4); K.set([id, seed], j * 2); C.set([c.r, c.g, c.b], j * 3); } }
  for (const [name, a, k] of [['aUv', U, 2], ['aRim', R, 4], ['aTan', X, 4], ['aKind', K, 2], ['color', C, 3]]) g.setAttribute(name, new T.BufferAttribute(a, k)); return g;
}

// Точёное тело: профиль [радиус, высота] снизу вверх, крутим вокруг y. Рисунок идёт по кругу. wear: насколько вытерта точка профиля (0 край голый, 9 целая)
export function lathe(profile, mat, { color = null, seed = 0, turns = 40 } = {}) {
  const out = pack(), id = number(mat), tint = new T.Color(color ?? tintOf(mat)), big = max(...profile.map(p => p[0])); let way = 0;
  const len = profile.map((p, i) => i ? way += hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1]) : 0), slope = i => { const a = profile[max(0, i - 1)], b = profile[min(profile.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
  profile.forEach(([r, y, wear = 9], i) => { const [nr, ny] = slope(i); for (let k = 0; k <= turns; k++) { const q = k / turns * PI * 2, c = cos(q), s = sin(q); out.add([c * r, y, s * r], [c * nr, ny, s * nr], [q * big + seed * 3.1, len[i] + seed * 1.7], [wear, 9, 99, 99], [-s, 0, c, -1], id, seed, tint); } });
  const w = turns + 1; for (let i = 1; i < profile.length; i++) for (let k = 0; k < turns; k++) { const a = (i - 1) * w + k, b = a + 1, c = a + w, d = c + 1; out.index.push(a, c, b, b, c, d); }
  const g = out.done(), uv = new Float32Array(g.attributes.position.count * 2); let j = 0; for (let i = 0; i < profile.length; i++) for (let k = 0; k <= turns; k++) { uv[j++] = 1 - k / turns; uv[j++] = len[i] / (way || 1); } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
// Деревянный шар выточен из бруса: кольца вокруг оси, как внутри дерева. Швов нет
export function turned(r, mat = 'wood', { color = null, seed = 0 } = {}) {
  const g = cover(new T.SphereGeometry(r, 48, 32), mat, { color, seed }), p = g.attributes.position, U = g.attributes.aUv, X = g.attributes.aTan, N = g.attributes.normal, v = new T.Vector3(), n = new T.Vector3(), t = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(N, i); U.setXY(i, v.y + seed * 3, hypot(v.x + r * .5, v.z - r * .35)); t.set(0, 1, 0).addScaledVector(n, -n.y); if (t.lengthSq() < .01) t.set(1, 0, 0); t.normalize(); X.setXYZW(i, t.x, t.y, t.z, 1); } return g;
}
// Поставить деталь: сдвинуть, повернуть, растянуть вместе с рисунком
export function move(g, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
  const m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')), new T.Vector3(...size)), r = new T.Matrix3().setFromMatrix4(m), v = new T.Vector3(), X = g.attributes.aTan; g.attributes.position.applyMatrix4(m); g.attributes.normal.applyNormalMatrix(new T.Matrix3().getNormalMatrix(m));
  for (let i = 0; i < X.count; i++) { v.fromBufferAttribute(X, i).applyMatrix3(r).normalize(); X.setXYZ(i, v.x, v.y, v.z); } return g;
}
// Несколько деталей одной сеткой
const SAME = [['position', 3], ['normal', 3], ['aUv', 2], ['aRim', 4], ['aTan', 4], ['aKind', 2], ['color', 3], ['uv', 2], ['lm', 2]];
export function join(parts) {
  const g = new T.BufferGeometry(), total = parts.reduce((n, p) => n + p.attributes.position.count, 0), index = []; let base = 0; for (const p of parts) { const n = p.attributes.position.count; if (p.index) for (const i of p.index.array) index.push(base + i); else for (let i = 0; i < n; i++) index.push(base + i); base += n; }
  for (const [name, k] of SAME) { if (!parts.some(p => p.attributes[name])) continue; const a = new Float32Array(total * k); let at = 0; for (const p of parts) { const from = p.attributes[name]; if (from) a.set(from.array, at); at += p.attributes.position.count * k; } g.setAttribute(name, new T.BufferAttribute(a, k)); } g.setIndex(index); return g;
}
// Какой стороной ящика служит кусок сетки, решаем на весь связный кусок сразу. По одной точке нельзя: скруглённое ребро смотрит вбок и тянет к себе надпись с соседней стороны
function sides(g) {
  const p = g.attributes.position, I = g.index.array, root = Int32Array.from({ length: p.count }, (_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, sum = new Float32Array(p.count * 3), [A, B, C] = [0, 1, 2].map(() => new T.Vector3());
  for (let i = 0; i < I.length; i += 3) for (const k of [1, 2]) root[find(I[i + k])] = find(I[i]);
  for (let i = 0; i < I.length; i += 3) { A.fromBufferAttribute(p, I[i]); B.fromBufferAttribute(p, I[i + 1]).sub(A); C.fromBufferAttribute(p, I[i + 2]).sub(A); B.cross(C); const r = find(I[i]) * 3; sum[r] += B.x; sum[r + 1] += B.y; sum[r + 2] += B.z; }
  return i => { const r = find(i) * 3, x = abs(sum[r]), y = abs(sum[r + 1]) * 1.01, z = abs(sum[r + 2]), k = y >= x && y >= z ? 1 : x > z ? 0 : 2; return [k, sum[r + k] > 0]; };
}
// Надпись и лента ложатся на ящик как наклейка. Левая половина картинки на бока, правая на верх и низ. only: наклейка только на сторонах вдоль этой оси, на остальных чисто (угол картинки пустой)
export function sticker(g, [w, h, d], only = null) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), side = sides(g);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w + .5, y = p.getY(i) / h + .5, z = p.getZ(i) / d + .5, [k, plus] = side(i); uv.set(only !== null && k !== only ? [.002, .998] : k === 1 ? [.5 + x * .5, plus ? 1 - z : z] : [(k === 0 ? (plus ? 1 - z : z) : (plus ? x : 1 - x)) * .5, y], i * 2); } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
// Пачка вещей одинаковой формы: у каждой свой размер, поэтому сама форма размером в единицу
export function unit(g, [w, h, d]) { const p = g.attributes.position, n = g.attributes.normal, X = g.attributes.aTan; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) / w, p.getY(i) / h, p.getZ(i) / d); n.setXYZ(i, n.getX(i) * w, n.getY(i) * h, n.getZ(i) * d); X.setXYZ(i, X.getX(i) / w, X.getY(i) / h, X.getZ(i) / d); } return g; }
