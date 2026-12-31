// Свет и материалы комнат. Один шейдер на всё: разница между комнатами только в числах, поэтому видеокарта готовит его один раз.
// Мягкий свет лежит в объёме (komnaty-svet.bin). Поверх него: луна по карте теней солнца, свеча по своей круговой карте, блики на воде аквариума, вывеска в луже.
// Блестит только стекло и мокрое. Везде обычные координаты Three от середины стола, в объёме z вперёд, как в игре.
import * as T from './lib/three.js';
import { FLAME, MOON, NIGHT, TOKA, VOLUME } from './komnaty-chasy.js';
import { ROOMS } from './komnaty.js';

export const KIND = { plain: 0, wood: 1, brass: 2, paint: 3, leather: 4, paper: 5, bulb: 6, leaf: 7, cloth: 8, glass: 9, stone: 10, wax: 11, wet: 12, board: 13, wall: 14, steel: 15, mat: 16, tank: 17, night: 18, dial: 19, flame: 20, rod: 21, head: 22, letter0: 23, letter1: 24, letter2: 25, letter3: 26, line: 27, digits: 28, valve0: 29, valve1: 30 };
export const ZONE = { luna: 0, aqua: 1, svecha: 2, neon: 3, hod: 4 };
const f = v => Number(v).toFixed(4), v3 = a => `vec3(${a.map(f).join(',')})`, lin = c => { const q = new T.Color(c); return [q.r, q.g, q.b]; };

const common = `
precision highp sampler3D;
uniform vec3 origin; uniform float time; uniform int zone; uniform vec3 men[4];
uniform sampler3D volume; uniform samplerCube round_; uniform vec3 flame; uniform float burn;
const vec3 MOON = ${v3([MOON.way[0], MOON.way[1], -MOON.way[2]])};
#ifdef SUN_MAP
uniform highp sampler2DShadow depthSun; uniform mat4 toSun; uniform float moonOn;
vec3 projectSun(vec3 p) { return (toSun * vec4(p + origin, 1.)).xyz; }
float lightAt(vec3 q) { float e = max(abs(q.x - .5), abs(q.y - .5)); return texture(depthSun, q) * (1. - smoothstep(.47, .5, e)) * moonOn; }
#else
vec3 projectSun(vec3 p) { return p; }
float lightAt(vec3 q) { return .5; }
#endif
// Свеча гаснет и разгорается (spichka-ogon.js). change: x идёт ли смена, y сила свечи, z докуда дошла волна света. spark: огонь спички, w сила
uniform vec3 change; uniform vec4 spark; uniform vec3 sparkTint; uniform sampler3D dark_; uniform samplerCube fire_;
float candle(vec3 p) { return change.y * smoothstep(change.z + 1., change.z - 5., distance(p, flame)); }
vec3 night(vec3 p, vec3 N, out vec3 flow) { // тот же мягкий свет, посчитанный без свечи
  vec3 q = (vec3(p.x, p.y, -p.z) - vec3(${f(VOLUME.x0 + NIGHT.i0 * VOLUME.cell)}, 0., ${f(VOLUME.z0 + NIGHT.k0 * VOLUME.cell)})) / ${f(VOLUME.cell)}, s = vec3(${NIGHT.nx}., ${VOLUME.ny}., ${NIGHT.nz}.), n = vec3(N.x, N.y, -N.z), c; q.y = clamp(q.y, .5, s.y - .5); flow = vec3(0.);
  for (int i = 0; i < 3; i++) { vec4 t = texture(dark_, (q + vec3(0., s.y * float(i), 0.)) / s * vec3(1., 1. / 3., 1.)); float L = t.a * t.a * ${f(NIGHT.top)}; vec3 d = t.rgb * 2. - 1.; flow += d * L; c[i] = L * max(.1, 1. + 1.9 * dot(d, n)); } flow.z = -flow.z; return c;
}
// «Неоновый час» без света (tok-molniya.js). tok: x идёт ли смена, y общий свет, z докуда дошла волна, w вывеска в среднем. letters: четыре буквы. warmth: цифры, две лампы, черта. bolt: молния от boltA через boltM к boltB, w сила. zap: вспышка. thing: лампы и конденсаторы, w насколько горят
uniform vec4 tok, letters, warmth, zap, thing[4]; uniform vec3 boltA, boltM, boltB, boltEye; uniform vec4 bolt; uniform sampler3D tok_;
const vec3 SIGN = ${v3([ROOMS.neon.x + 4, 8.6, -(ROOMS.neon.z + 16.4)])}, NIXIE = ${v3([ROOMS.neon.x + 6.4, 3.4, -(ROOMS.neon.z - 9.4)])}; const vec4 LETTER = vec4(-5.8, -1.5, 2.2, 5.8);
float passed(vec3 p) { return tok.z > 90. ? tok.y : smoothstep(tok.z + 1.5, tok.z - 5., distance(p, SIGN)); } // сколько общего света вернулось сюда
float signAt(vec3 p) { vec3 d = p - SIGN; vec4 x = d.x - LETTER, w = 1. / (x * x + d.z * d.z * .5 + 5.); float on = passed(p), l = distance(p, SIGN); return dot(w, letters) / dot(w, vec4(1.)) * mix(.62, 1., on) + (tok.z < 90. ? .9 * exp(-(l - tok.z + 3.) * (l - tok.z + 3.) * .1) : 0.); }
float warmAt(vec3 p) { vec3 a = p - NIXIE, b = p - thing[0].xyz, c = p - thing[1].xyz; vec3 w = vec3(4., 1., 1.) / (vec3(dot(a, a), dot(b, b), dot(c, c)) + 3.); w *= w; return dot(w, warmth.xyz) / (w.x + w.y + w.z); }
vec4 tokTap(vec3 q, float i) { return texture(tok_, (q + vec3(0., ${VOLUME.ny}. * i, 0.)) / vec3(${TOKA.nx}., ${VOLUME.ny * 5}., ${TOKA.nz}.)); }
vec3 soft_(vec3 p, vec3 N, out vec3 flow);
vec3 blackout(vec3 p, vec3 N, out vec3 flow) { // темнота плюс то, что сейчас горит. Полный свет берём, только если вывеска хоть немного светит: лишние чтения объёма дороги
  vec3 q = (vec3(p.x, p.y, -p.z) - vec3(${f(VOLUME.x0 + TOKA.i0 * VOLUME.cell)}, 0., ${f(VOLUME.z0 + TOKA.k0 * VOLUME.cell)})) / ${f(VOLUME.cell)}, n = vec3(N.x, N.y, -N.z), base, way = vec3(0.), c = vec3(0.), d; q.y = clamp(q.y, .5, ${f(VOLUME.ny - .5)}); vec4 t; float L, pink = zone == 4 ? tok.w : signAt(p), warm = zone == 4 ? tok.w : warmAt(p); flow = vec3(0.);
  if (zone == 3) { t = tokTap(q, 2.); L = t.a * t.a * ${f(TOKA.top)}; d = t.rgb * 2. - 1.; way = d * L * 1.6; base = ${v3(TOKA.cold)} * L * max(.1, 1. + 1.9 * dot(d, n)); } // в самой комнате горит одно голубое кольцо: хватает одного слоя
  else for (int i = 0; i < 3; i++) { t = tokTap(q, float(i)); L = t.a * t.a * ${f(TOKA.top)}; d = t.rgb * 2. - 1.; way += d * L; base[i] = L * max(.1, 1. + 1.9 * dot(d, n)); }
  way.z = -way.z; float back = zone == 4 ? 1. : passed(p); // пока общий свет не вернулся, вывеска берётся одним слоем: кадр не дороже обычного
  if (pink > .002 && back > .002) c = soft_(p, N, flow); c = c * pink + base * (1. - pink); flow = flow * pink + way * (1. - pink);
  if (zone == 3 && back < .998) { vec3 e = base, w = way; if (pink > .002) { t = tokTap(q, 4.); L = t.a * t.a * ${f(TOKA.top)} * pink; d = t.rgb * 2. - 1.; e += ${v3(TOKA.pink)} * L * max(.1, 1. + 1.9 * dot(d, n)); d.z = -d.z; w += d * L * 1.4; } if (abs(warm) > .002) { t = tokTap(q, 3.); L = t.a * t.a * ${f(TOKA.hot)} * warm; d = t.rgb * 2. - 1.; e += ${v3(TOKA.warm)} * L * max(.1, 1. + 1.9 * dot(d, n)); d.z = -d.z; w += d * L * 1.2; } if (back < .002) { flow = w; return e; }
    vec3 g = c, h = flow; if (abs(warm - pink) > .002) { t = tokTap(q, 3.); L = t.a * t.a * ${f(TOKA.hot)}; d = t.rgb * 2. - 1.; g += ${v3(TOKA.warm)} * L * max(.1, 1. + 1.9 * dot(d, n)) * (warm - pink); } flow = mix(w, h, back); return max(vec3(0.), mix(e, g, back)); }
  if (abs(warm - pink) > .002) { t = tokTap(q, 3.); L = t.a * t.a * ${f(TOKA.hot)}; d = t.rgb * 2. - 1.; c += ${v3(TOKA.warm)} * L * max(.1, 1. + 1.9 * dot(d, n)) * (warm - pink); d.z = -d.z; flow += d * L * 1.2 * (warm - pink); } return max(vec3(0.), c);
}
// Свет от отрезка молнии: точная сумма по всей длине, поэтому пятен от отдельных точек нет
float wire(vec3 p, vec3 N, vec3 a, vec3 b) { vec3 T = b - a, r = a - p; float l = max(.01, length(T)); T /= l; float u = dot(r, T), v = u + l; vec3 h = r - T * u; float H = dot(h, h) + .09, s = sqrt(H + u * u), e = sqrt(H + v * v); return max(0., dot(N, h) / H * (v / e - u / s) - dot(N, T) * (1. / e - 1. / s)); }
vec3 nearest(vec3 p, vec3 a, vec3 b) { vec3 d = b - a; return a + d * clamp(dot(p - a, d) / max(.001, dot(d, d)), 0., 1.); }
float beside(vec3 o, vec3 d, vec3 a, vec3 b, float far) { // квадрат расстояния от луча взгляда до отрезка
  vec3 e = b - a, r = o - a; float ee = max(.001, dot(e, e)), de = dot(d, e), dr = dot(d, r), er = dot(e, r), u = clamp((er - de * dr) / max(.0001, ee - de * de), 0., 1.), t = clamp(u * de - dr, 0., far); vec3 q = r + d * t - e * u; return dot(q, q); }
// Мягкий свет: сколько его и откуда, для каждого цвета своё направление
vec3 soft_(vec3 p, vec3 N, out vec3 flow) {
  vec3 q = (vec3(p.x, p.y, -p.z) - vec3(${f(VOLUME.x0)}, 0., ${f(VOLUME.z0)})) / ${f(VOLUME.cell)}, s = vec3(${VOLUME.nx}., ${VOLUME.ny}., ${VOLUME.nz}.), n = vec3(N.x, N.y, -N.z), c;
  q.y = clamp(q.y, .5, s.y - .5); vec4 t[3]; flow = vec3(0.);
  t[0] = texture(volume, q / s * vec3(1., 1. / 3., 1.)); t[1] = texture(volume, (q + vec3(0., s.y, 0.)) / s * vec3(1., 1. / 3., 1.)); t[2] = texture(volume, (q + vec3(0., s.y * 2., 0.)) / s * vec3(1., 1. / 3., 1.));
  for (int i = 0; i < 3; i++) { float L = t[i].a * t[i].a * ${f(VOLUME.top)}; vec3 d = t[i].rgb * 2. - 1.; flow += d * L; c[i] = L * max(.1, 1. + 1.9 * dot(d, n)); }
  flow.z = -flow.z; return c;
}
vec3 soft(vec3 p, vec3 N, out vec3 flow) {
  if (change.x > 0. && (zone == 2 || zone == 4)) { float far = smoothstep(18.5, 21.5, max(abs(p.x - ${f(ROOMS.svecha.x)}), abs(p.z + ${f(ROOMS.svecha.z)}))); if (far < 1.) { float on = max(far, zone == 4 ? change.y : candle(p)); vec3 w, c = night(p, N, flow); if (on > 0.) { c = mix(c, soft_(p, N, w), on); flow = mix(flow, w, on); } return c; } }
  if (tok.x > 0. && (zone == 3 || zone == 4)) { float far = max(smoothstep(27.5, 24.6, p.x), smoothstep(-8., -8.7, p.z)); if (far < 1.) { vec3 c = blackout(p, N, flow); if (far > 0.) { vec3 w; c = mix(c, soft_(p, N, w), far); flow = mix(flow, w, far); } return c; } }
  return soft_(p, N, flow);
}
// То же для огня спички: его карта снимается каждый кадр, пока он горит
float torch(vec3 p) { vec3 d = p - spark.xyz; float l = length(d), s = 0.; d /= l; vec3 a = normalize(vec3(d.z, .01, -d.x)), b = cross(d, a);
  for (int i = 0; i < 5; i++) { float k = float(i) * 1.2566; vec3 e = d + (a * cos(k) + b * sin(k)) * .016; s += smoothstep(-.3, .02, texture(fire_, e).r - l + .14); } return s / 5.; }
float ember(vec3 p) { vec3 d = p - flame; float l = length(d), s = 0.; d /= l; vec3 a = normalize(vec3(d.z, .01, -d.x)), b = cross(d, a); // круговая карта: сколько от огня до ближайшей вещи
  for (int i = 0; i < 6; i++) { float k = float(i) * 1.047; vec3 e = d + (a * cos(k) + b * sin(k)) * .011; s += smoothstep(-.22, .02, texture(round_, e).r - l + .1); } return s / 6.; }
// Тень деда от точки света: туловище и голова
float bodyShade(vec3 p, vec3 L, float len) {
  float s = 1.; for (int i = 0; i < 2; i++) { vec3 a = men[i * 2], b = a + vec3(0., .55, 0.), ba = b - a, oa = p - a; float bb = dot(ba, ba), bl = dot(ba, L), u = clamp((dot(ba, oa) - bl * dot(L, oa)) / max(.001, bb - bl * bl), 0., 1.), t = clamp(dot(a + ba * u - p, L), 0., len); u = clamp(dot(p + L * t - a, ba) / bb, 0., 1.); float w = .05 + t * .035;
    float d = distance(p + L * t, a + ba * u); s *= mix(1., smoothstep(.3 - w, .3 + w, d), smoothstep(.02, .3, t)); vec3 h = a + vec3(0., .86, 0.); t = clamp(dot(h - p, L), 0., len); d = distance(p + L * t, h); s *= mix(1., smoothstep(.27 - w, .27 + w, d), smoothstep(.02, .3, t)); } return s; }
`;

const vertex = `uniform vec4 gust, rod; uniform vec3 seat, tail, rodWay; uniform float lively; attribute vec4 tint; varying vec4 ink; varying vec3 pos, norm; varying vec2 coord; uniform vec3 origin; uniform float time;
void main(){ ink = tint; coord = uv; vec4 p = modelMatrix * vec4(position, 1.);
  int kind = int(tint.a + .5);
  if (kind == 20 && gust.x + gust.y + gust.z + gust.w != 2.) { vec3 b = p.xyz - origin - seat; float k = max(0., uv.y); p.xyz += vec3(b.x * gust.z, b.y * gust.w, b.z * gust.z) - b + vec3(gust.x, -.22 * length(gust.xy), gust.y) * k * k; }
  if ((kind == 21 || kind == 22) && rod.x + rod.w > 0.) { // обгоревший конец тоньше и загибается вверх, а догоревшая на полу спичка рассыпается
    float s = kind == 22 ? 1. : (tint.a - 21.) * 2.5, x = rod.x - (1. - s) * 5.; vec3 axis = tail + rodWay * s * 5., v = p.xyz - origin; v = mix(axis, v, (1. - .42 * smoothstep(-.1, .5, x)) * (1. - rod.w)); v.y += .035 * max(0., x) * max(0., x) - .1 * rod.w; p.xyz = v + origin; }
  if (kind == 20) { float k = max(0., uv.y); p.x += (.13 * sin(time * 5.1 - k * 3.) + .07 * sin(time * 11.3 - k * 5.)) * k * k; p.z += .09 * sin(time * 6.7 + 1. - k * 4.) * k * k; if (lively > 0.) { vec3 q = origin + seat; p.xyz = q + (p.xyz - q) * smoothstep(.7, 3.4, distance(cameraPosition, q)); } } // у самой камеры пламя спички меньше, чтобы не закрыть экран
  pos = p.xyz - origin; norm = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`;

const fragment = `varying vec4 ink; varying vec3 pos, norm; varying vec2 coord;
uniform sampler2D grain, contact, picture, sign_; uniform vec3 room;
${common}
float n(vec2 p) { return texture2D(grain, p).x; }
uniform vec4 rod; uniform float glow, lively;
float sq(float x) { return x * x; }
vec3 timber(vec2 p, float wide) { float plank = floor(p.y / wide); p.x += plank * 3.92; float water = n(p * vec2(.004, .012)), wave = p.y + .075 * sin(p.x * 1.14 + plank * 23.) + .42 * water, fibre = n(vec2(p.x * .018, wave * .93)), v = .66 + .42 * water + .5 * (fibre - .5) + .3 * (n(vec2(p.x * .11, wave * 3.)) - .5) + .08 * sin(wave * 46. + 2.8 * sin(wave * 8.) + fibre * 4.);
  v *= 1. - .62 * smoothstep(.488, .5, abs(fract(p.y / wide) - .5)); return vec3(1., .94, .86) * v * mix(.84, 1.14, fract(plank * .618)); }
// Рябь света, прошедшего сквозь воду
float ripple(vec2 p) { float t = time * .42; mat2 m = mat2(.8, .6, -.6, .8); float c = 1.; for (int i = 0; i < 3; i++) { p = m * p * 1.21 + vec2(t * .31, -t * .23); vec2 q = p + vec2(sin(p.y * 1.3 + t), cos(p.x * 1.1 - t * 1.2)) * .75; c = min(c, abs(sin(q.x) + cos(q.y)) * .62); } return pow(1. - c, 5.); }
// Аквариум: толща воды, лучи сверху, водоросли в глубине и рыбы
vec3 water(vec2 p) { // x вдоль стекла, y вверх
  float h = p.y / 13.; vec3 c = mix(vec3(.008, .09, .1), vec3(.09, .62, .5), h * h) + vec3(.35, .85, .62) * pow(max(0., h), 5.);
  float ray = n(vec2(p.x * .012 - p.y * .006 + time * .0022, .3)) + n(vec2(p.x * .031 - p.y * .015 - time * .003, .7)); c *= .62 + .62 * ray * (.3 + h);
  for (int i = 0; i < 3; i++) { float k = float(i), u = p.x * (.16 + k * .05) + k * 7., x = fract(u) - .5, id = floor(u), top = 4. + 6.5 * fract(id * .37 + k * .21) - k; x += .13 * sin(p.y * .55 + time * .6 + id) * p.y * .1; float w = .13 + .06 * sin(p.y * 3.2 + id); c *= 1. - (.62 - k * .12) * smoothstep(w, w * .5, abs(x)) * smoothstep(top, top - 2.4, p.y); }
  for (int i = 0; i < 6; i++) { float k = float(i), way = mod(k, 2.) * 2. - 1., s = .55 + .5 * fract(k * .43), x = mod(p.x * way + time * (.7 + .22 * k) + k * 11.3, 44.) - 22., y = p.y - 3.2 - 7.8 * fract(k * .618) - .5 * sin(time * .4 + k); vec2 q = vec2(x, y - .07 * sin(time * 6. + x * 1.4)) / s; float body = length(q * vec2(.62, 1.35) ) - 1., tail = max(abs(q.y) - (q.x - 1.2) * .75, q.x - 2.4); tail = max(tail, 1.2 - q.x); float a = 1. - smoothstep(-.04, .1, min(body, tail)); vec3 gold = mix(vec3(.9, .28, .05), vec3(.05, .16, .2), step(3., k)); c = mix(c, c * .3 + gold * (.12 + .5 * h) * (1. + .3 * q.y), a * .9); }
  vec2 b = vec2(fract(p.x * .5) - .5, fract(p.y * .22 - time * .34 + n(vec2(floor(p.x * .5) * .13, .5)) * 3.) - .5); float on = step(.78, n(vec2(floor(p.x * .5) * .173, .2))); c += on * .5 * smoothstep(.1, .06, abs(length(b * vec2(1., 2.2) + vec2(.12 * sin(p.y * 2.), 0.)) - .09)) * vec3(.5, 1., .85);
  return c * 1.5; }
vec3 nightSky(vec2 p) { // за окном: луна, облака, снег идёт
  float cloud = n(p * .006 + vec2(time * .0004, 0.)) + .5 * n(p * .017 - vec2(time * .0003, .2)); vec3 c = mix(vec3(.012, .03, .085), vec3(.09, .16, .32), smoothstep(.45, 1.1, cloud)); float d = length(p - vec2(3.6, 9.6)); c += vec3(.42, .6, 1.) * (.5 * exp(-d * .5) + .1 * exp(-d * .12)); c = mix(c, vec3(1.9, 2.15, 2.5) * (.82 + .3 * (n(p * .045) - .5)), smoothstep(1.75, 1.66, d));
  for (int i = 0; i < 3; i++) { float k = 1. + float(i) * .7; vec2 q = p * k * .9 + vec2(sin(time * .3 + p.y * .4 + k) * .3, time * (.7 + .2 * k)); vec2 id = floor(q); q = fract(q) - .5; float r = n(id * vec2(.137, .311)); q += (vec2(r, fract(r * 7.)) - .5) * .7; c += vec3(.35, .46, .66) * smoothstep(.09, .02, length(q)) * step(.55, r); } return c; }
// Что видно в отражении: только главное в комнате
vec3 mirror(vec3 o, vec3 d) {
  vec3 c = vec3(0.);
  if (zone == 0 && d.x < 0.) { float t = (room.x - 17.6 - o.x) / d.x; vec2 q = vec2(o.z + d.z * t - room.z, o.y + d.y * t); c = nightSky(vec2(q.x, q.y)) * step(abs(q.x), 9.) * step(3.2, q.y) * step(q.y, 13.2); }
  if (zone == 1 && d.x < 0.) { float t = (room.x - 14.5 - o.x) / d.x; vec2 q = vec2(o.z + d.z * t - room.z, o.y + d.y * t); c = water(q) * step(0., q.y) * step(q.y, 12.6); }
  if (zone == 2) { vec3 v = flame - o; float t = dot(v, d); c = vec3(1., .5, .14) * (2.6 * exp(-dot(v - d * t, v - d * t) * 5.) + .25 * exp(-dot(v - d * t, v - d * t) * .25)) * step(0., t) * burn; }
  if (spark.w > 0. && zone == 2) { vec3 v = spark.xyz - o; float t = dot(v, d), g = dot(v - d * t, v - d * t); c += sparkTint * spark.w * .02 * (2.6 * exp(-g * 5.) + .25 * exp(-g * .25)) * step(0., t); }
  if (zone == 3) { if (d.z < 0.) { float t = (room.z - 16.5 - o.z) / d.z; vec2 q = vec2(o.x + d.x * t - room.x - 4., o.y + d.y * t - 8.6) / vec2(20., 10.) + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) c = texture2D(sign_, q).rgb * 2.6 * (tok.x > 0. ? q.y < .25 ? warmth.w : q.x < .31 ? letters.x : q.x < .535 ? letters.y : q.x < .69 ? letters.z : letters.w : 1.); } if (d.x > 0.) { float t = (room.x + 16.5 - o.x) / d.x; vec2 q = vec2(o.z + d.z * t - room.z - 4., o.y + d.y * t - 8.); c += vec3(.03, .75, 1.) * exp(-abs(length(q) - 3.4) * 3.) * 1.6; } if (bolt.w > 0.) { float g = min(beside(o, d, boltA, boltM, 60.), beside(o, d, boltM, boltB, 60.)); c += bolt.rgb * bolt.w * (.34 * exp(-g * 26.) + .03 * exp(-g * 1.6)); } }
  return c;
}
vec3 air(vec3 color, vec3 V, float dist) {
  vec3 eye = cameraPosition - origin; float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))));
  if (zone == 0) { float reach = min(34., dist), lit = 0.; vec3 a = projectSun(eye), d = (projectSun(eye - V * reach) - a) / 14.; for (int i = 0; i < 14; i++) { float k = float(i) + jitter; vec3 at = eye - V * reach * k / 14.; lit += lightAt(a + d * k) * smoothstep(17.8, 16.8, max(abs(at.x - room.x), abs(at.z - room.z))) * step(at.y, 14.6); } float s = .2 + 1.1 * pow(max(0., dot(-V, MOON)), 4.); color = mix(color, vec3(.012, .03, .075), 1. - exp(-dist * .012)) + vec3(.34, .56, 1.) * lit / 14. * reach * .019 * s; }
  else if (zone == 1) { float reach = min(30., dist), lit = 0.; for (int i = 0; i < 5; i++) { vec3 p = eye - V * reach * (float(i) + jitter) / 5.; float x = p.x - room.x + 14.5; lit += exp(-max(0., x) * .1) * smoothstep(0., 3., p.y) * (.35 + 1.1 * n(vec2(p.z * .02 + time * .002, (p.y - x * .55) * .012))) * step(abs(p.z - room.z), 17.) * step(-.5, x) * step(x, 32.); } color = mix(color, vec3(.01, .06, .06), 1. - exp(-dist * .011)) + vec3(.1, .62, .5) * lit * reach * .0032; }
  else if (zone == 2) { float reach = min(32., dist), lit = 0.; if (burn > .002) for (int i = 0; i < 9; i++) { vec3 p = eye - V * reach * (float(i) + jitter) / 9.; vec3 d = p - flame; float l = length(d); lit += smoothstep(-.3, .1, texture(round_, d / l).r - l + .15) / (l * l + 5.) * step(l, 26.); } vec3 to = flame - eye; float t = clamp(dot(to, -V), 0., dist); vec3 r = to + V * t; float g = dot(r, r); color = mix(color, vec3(.018, .012, .02), 1. - exp(-dist * .012)) + vec3(1., .43, .1) * burn * (lit * reach * .011 + .5 * exp(-g * 1.4) + .1 * exp(-g * .1));
    if (spark.w > 0.) { lit = 0.; reach = min(20., dist); for (int i = 0; i < 6; i++) { vec3 p = eye - V * reach * (float(i) + jitter) / 6., d = p - spark.xyz; float l = length(d); lit += smoothstep(-.3, .1, texture(fire_, d / l).r - l + .15) / (l * l + 3.) * step(l, 18.); } vec3 to2 = spark.xyz - eye; float t2 = clamp(dot(to2, -V), 0., dist); vec3 r2 = to2 + V * t2; float g2 = dot(r2, r2); color += sparkTint * spark.w * (lit * reach * .00008 + .0068 * exp(-g2 * 1.7) + .0009 * exp(-g2 * .16)); } }
  else if (zone == 3) { color = mix(color, vec3(.03, .012, .05), 1. - exp(-dist * .012)); vec3 wall = eye - V * dist; float t = V.z > .001 ? (eye.z - room.z + 16.4) / V.z : 1e3; if (t > 0. && t < dist + 1.5) { vec2 q = vec2(eye.x - V.x * t - room.x - 4., eye.y - V.y * t - 8.6); vec2 r = max(abs(q) - vec2(7.2, 1.9), 0.); float glow_ = 1.; if (tok.x > 0.) { vec4 x = q.x - LETTER, w = exp(-x * x * .09); glow_ = dot(w, letters) / max(.001, dot(w, vec4(1.))); } color += vec3(1., .1, .38) * .2 * exp(-length(r) * .42) * glow_; } t = V.x < -.001 ? (room.x + 16.4 - eye.x) / -V.x : 1e3; if (t > 0. && t < dist + 1.5) { vec2 q = vec2(eye.z - V.z * t - room.z - 4., eye.y - V.y * t - 8.); color += vec3(.02, .5, .8) * .22 * exp(-abs(length(q) - 3.4) * .7); }
    if (bolt.w > 0.) { float g = min(beside(eye, -V, boltA, boltM, dist), beside(eye, -V, boltM, boltB, dist)); color += bolt.rgb * bolt.w * (.03 * exp(-g * 7.) + .009 * exp(-g * .6)); } if (zap.w > 0.) { vec3 e = zap.xyz - eye; float s = clamp(dot(e, -V), 0., dist); e += V * s; color += vec3(.4, .7, 1.) * zap.w * .05 * exp(-dot(e, e) * 1.1); } }
  else color = mix(color, vec3(.012, .011, .014), 1. - exp(-dist * .02));
  return color;
}
void main() {
  vec3 N = normalize(norm) * (gl_FrontFacing ? 1. : -1.), V = cameraPosition - origin - pos; float dist = length(V); V /= max(.001, dist);
  vec3 base = ink.rgb; int k = int(ink.a + .5); vec2 p = vec2(pos.x + pos.y * .41, pos.z + pos.y * .91); float tooth = n(p * 3.) - .5, edge = pow(max(0., 1. - abs(dot(V, N))), 3.); vec3 at = pos - room;
#ifdef PRINT
  vec4 print = texture2D(picture, coord); base = print.rgb; k = 0;
#endif
  float gloom = 0.; vec3 flow, illum = soft(pos + N * .5, N, flow); float direct = 0.;
  if (zone == 0) { vec3 q = projectSun(pos + N * .045); q.z -= .0003; vec2 e = vec2(.0006, .0002); direct = max(0., dot(N, MOON)); if (direct > 0.) direct *= (lightAt(q + vec3(e, 0.)) + lightAt(q - vec3(e, 0.)) + lightAt(q + vec3(-e.y, e.x, 0.)) + lightAt(q - vec3(-e.y, e.x, 0.))) * .25; illum += ${v3(lin(MOON.color).map(v => v * MOON.power))} * direct; }
  if (zone == 2) { illum += vec3(.05, .055, .1) * (.7 + .3 * N.y); if (change.x > 0.) { gloom = (1. - candle(pos)) / (1. + .02 * spark.w); float w = gloom, up = .35 + .9 * max(0., dot(N, vec3(-.46, .74, .49))); gloom *= up; illum += w * (vec3(.05, .1, .235) * up + vec3(.1, .17, .42) * edge * (.6 + .4 * N.y)); } vec3 L = flame - pos; float l = length(L); L /= l; direct = burn > 0. ? max(0., dot(N, L)) : 0.; if (direct > 0.) direct *= ember(pos + N * .06) * bodyShade(pos + N * .02, L, l); if (change.x > 0.) { float w = l - change.z; direct *= smoothstep(1., -5., w) * (1. + .9 * exp(-sq(w + 3.5) * .16) * step(change.z, 34.)); }
    if (spark.w > 0.) { vec3 S = spark.xyz - pos; float m = length(S); S /= m; float d = max(0., dot(N, S)); if (d > 0.) d *= torch(pos + N * .06) * bodyShade(pos + N * .02, S, m); illum += sparkTint * spark.w * (d * (1. / (m * m + 5.) + .013 * exp(-m * m * .0025)) + (.6 + .4 * dot(N, S)) * .035 / (m * .8 + 3.)); }
    illum += ${v3(lin(FLAME.color).map(v => v * FLAME.power))} * direct * burn / (l * l + ${f(FLAME.soft)}); }
  if (zone == 1) { float side = max(0., -flow.x) * max(0., dot(N, normalize(vec3(-.62, .78, 0.)))); vec3 q = pos + vec3(-.62, .78, 0.) * (-pos.y / .78 + 3.); float c = ripple(vec2(q.x * .62, q.z * .62) + N.xz); illum *= .84; illum = mix(vec3(dot(illum, vec3(.3, .55, .15))), illum, .78) * vec3(1.06, .98, 1.02); illum += vec3(.62, 1., .8) * side * c * 4.; illum = min(illum, vec3(1.1)) + max(illum - 1.1, 0.) * .3; }
  if (zone == 3 && bolt.w <= 0. || zone == 1) { vec3 L = normalize(flow + vec3(0., .02, 0.)); illum *= mix(1., bodyShade(pos + N * .02, L, 6.), .55); }
  if (zone == 3 && tok.x > 0.) { // темнота, молния, вспышки, крышки конденсаторов
    float lack = 1. - passed(pos); gloom = lack / (1. + .12 * bolt.w); float up = .35 + .9 * max(0., dot(N, vec3(.62, .7, -.2))); illum += gloom * (vec3(.012, .06, .14) * up + vec3(.03, .2, .42) * edge * (.6 + .4 * N.y)); gloom *= up;
    if (bolt.w > 0.) { vec3 a = nearest(pos, boltA, boltM), b = nearest(pos, boltM, boltB), S = (distance(a, pos) < distance(b, pos) ? a : b) - pos; float m = length(S), d = wire(pos, N, boltA, boltM) + wire(pos, N, boltM, boltB); if (d * bolt.w > .02) { vec3 e = pos + N * .06 - boltEye; float l = length(e), s = 0.; e /= l; vec3 u = normalize(vec3(e.z, .01, -e.x)), v = cross(e, u); for (int i = 0; i < 3; i++) { float k = float(i) * 2.0944; s += smoothstep(-.3, .02, texture(fire_, e + (u * cos(k) + v * sin(k)) * .017).r - l + .14); } vec3 to = boltM - pos; float far = length(to); d *= mix(1., s / 3., smoothstep(.7, 2.6, m)) * mix(.3, 1., bodyShade(pos + N * .02, to / max(.01, far), far)); } illum += bolt.rgb * bolt.w * (d + .05 / (m + 1.)); }
    if (zap.w > 0.) { vec3 S = zap.xyz - pos; float m = length(S); illum += vec3(.5, .75, 1.) * zap.w * (.3 + max(0., dot(N, S) / m)) / (m * m + 1.); }
    for (int i = 2; i < 4; i++) if (thing[i].w > 0.) { vec3 S = thing[i].xyz - pos; float m = length(S); illum += vec3(.12, .5, 1.) * thing[i].w * lack * 2.2 * (.25 + max(0., dot(N, S) / m)) / (m * m + .8); } }
  float ao = 1.; if (zone < 4) { float c = texture2D(contact, at.xz / 40. + .5).r; ao = mix(c * c, 1., smoothstep(.03, 1.2, pos.y)); if (N.y < .8) ao = mix(.36, 1., smoothstep(0., .65, pos.y)); }
  // Комнаты строятся из тех же красок, что и стол: дерево с порами, кожа, бумага, матовый металл
  if (k == 21 && rod.y > 0.) base *= timber(coord, 3.4); else if (k == 1 || k == 21) { bool down = abs(N.y) > .5; base *= timber(down ? (zone == 1 ? p.yx : p) : vec2(pos.y * .7 + pos.x * .1, abs(N.x) > .5 ? pos.z : pos.x), down ? 3.4 : 2.1); }
  if (k == 4) base *= .98 + .84 * tooth + .49 * (n(p * .6) - .5);
  if (k == 5 && abs(N.y) < .8) base *= .8 + .44 * n(vec2(pos.y * 5., p.x * .05));
  if (k == 8) base *= .84 + .2 * sin((pos.x + pos.z) * 34.) * sin(pos.y * 34. + pos.z * 21.) + tooth * .4;
  if (k == 10 || k == 22) { float s = n(pos.xz * .07 + pos.y * .05) + .5 * n(pos.xy * .21); base *= .62 + .5 * s + .28 * tooth; base = mix(base, base * vec3(.5, .85, .55), smoothstep(.7, .98, n(pos.zx * .043 + pos.y * .1)) * step(.2, N.y)); }
  if (k == 11) { base *= .94 + .12 * n(vec2(p.x * .1, pos.y * .4)); vec3 L = flame - pos; illum += vec3(1., .42, .1) * burn * 2.6 * exp(-max(0., flame.y - .9 - pos.y) * .62) * smoothstep(3., .4, length(L.xz)); } // воск светится изнутри
  if (k == 13) { vec2 q = at.xz / 4.; float white = mod(floor(q.x) + floor(q.y), 2.), out_ = max(abs(at.x), abs(at.z)); vec2 r = abs(fract(q) - .5); float seam = smoothstep(.486, .498, max(r.x, r.y)); base = out_ < 16. ? mix(vec3(.13, .052, .034), vec3(.6, .37, .19), white) : vec3(.2, .08, .045); base *= timber(white > .5 ? p : p.yx, 30.) * (1. - .55 * seam * step(out_, 16.)) * (.8 + .4 * n(p * .05)); base *= 1. - .6 * smoothstep(.12, .03, abs(out_ - 16.3)); }
  if (k == 14) { float u = abs(N.x) > .5 ? pos.z : pos.x; if (zone == 0) { base *= .84 + .24 * n(vec2(u * .02, pos.y * .016)) + .1 * tooth; float s = abs(fract(u / 2.8) - .5); base *= pos.y < 4.6 ? 1. - .5 * smoothstep(.47, .5, s) : .92; base *= 1. - .5 * smoothstep(.12, .04, abs(pos.y - 4.6)); } else if (zone == 1) { float row = pos.y / 2.5, s = abs(fract(row) - .5); base *= timber(vec2(u, pos.y), 2.5) * 1.2 * (1. - .3 * smoothstep(.46, .5, s)); } else if (zone == 2) { vec2 q = vec2(u / 5.6, pos.y / 5.); vec2 r = abs(fract(q) - .5); float m = max(r.x, r.y); base *= timber(vec2(pos.y, u), 40.) * (1. - .4 * smoothstep(.02, .0, abs(m - .4)) + .18 * smoothstep(.02, .0, abs(m - .43))); } else if (zone == 3) { vec2 q = fract(vec2(u, pos.y) / 1.25) - .5; float hole = smoothstep(.17, .12, length(q)); base *= (.9 + .2 * n(vec2(u * .02, pos.y * .02))) * (1. - .86 * hole); } else base *= timber(vec2(pos.y * .5 + u, abs(N.y) > .5 ? pos.z : pos.y), 1.4); }
  if (k == 16) { vec2 g = abs(fract(at.xz) - .5), G = abs(fract(at.xz / 5.) - .5); float line = smoothstep(.465, .485, max(g.x, g.y)) * .3 + smoothstep(.489, .494, max(G.x, G.y)) * .75; base *= .84 + .3 * n(p * .03) + .16 * tooth; base = mix(base, vec3(.56, .72, .6), line * .62 * step(max(abs(at.x), abs(at.z)), 15.02)); float cut = smoothstep(.8, .92, n(vec2(p.x * .9 + p.y * .4, p.y * .012))); base *= 1. - .3 * cut; }
  float coal = 0.; if ((k == 21 || k == 22) && rod.x > 0.) { // обугленная спичка: чёрное, перед ним поджаренное, на границе жар
    float x = rod.x - (k == 22 ? 0. : 1. - (ink.a - 21.) * 2.5) * 5., q = n(coord * 1.7) - .5; base = mix(base, base * vec3(.5, .3, .16), smoothstep(-.75, -.1, x + q * .5)); base = mix(base, vec3(.02, .017, .016) * (1. + q), smoothstep(-.12, .1, x + q * .2)); coal = rod.z * (exp(-sq(x - .06) * 26.) + .55 * smoothstep(.1, .35, q) * exp(-max(0., x) * 1.1) * step(0., x)); }
  vec3 color = base * illum * (1. + tooth * .13) + vec3(3.4, .62, .07) * coal;
  if (gloom > 0.) color += gloom * (zone == 3 ? vec3(.001, .012, .034) : vec3(.004, .017, .058)); // темнота синяя даже на рыжем дереве
  if (k == 7) color += base * illum * .5;
  if (k == 4 || k == 8) color += edge * illum * .13;
  if (k == 2 || k == 15) { vec3 R = reflect(-V, N), spare, m = soft(pos + N * .6, R, spare); color = color * .62 + base * (m * .75 + mirror(pos, R) * .12) * (1. + tooth * .5) + base * illum * edge * .5; }
  if (k == 3) color += edge * illum * .1;
  if (k == 6 || k == 20) color = ink.rgb * (k == 20 ? glow * mix(1.25, .75, coord.y) : 1.);
  if (k == 20 && lively > 0.) { float face = abs(dot(N, V)), h = coord.y; color = mix(vec3(1.5, .3, .03), vec3(3.1, 1.75, .62), smoothstep(.25, .95, face) * (1. - .5 * h)); color = mix(vec3(.12, .2, .9), color, smoothstep(.0, .2, h + .12 * face)) * glow; } // живое пламя: синее донце, белая середина, рыжий край
  if (k > 22) { color = ink.rgb; if (tok.x > 0.) { float on = k < 27 ? letters[k - 23] : k == 27 ? warmth.w : k == 28 ? warmth.x : k == 29 ? warmth.y : warmth.z; vec3 cold = ink.rgb * .012 + vec3(.02) * illum + edge * (illum * .5 + .015); color = mix(cold, ink.rgb, min(1., on)) * max(1., on); if (k > 28) color = ink.rgb * vec3(on, on * on, on * on * on * on) + cold * (1. - on); } } // трубки вывески, цифры и нити ламп гаснут по одной
  if (k == 19) color += vec3(.1, .62, .4) * ink.rgb * .55;
  if (k == 17) color = water(vec2(at.z, pos.y));
  if (k == 18) color = nightSky(vec2(at.z, pos.y));
  float alpha = 1.;
  if (k == 9) { vec3 R = reflect(-V, N); vec3 m = mirror(pos, R); color = base * illum * .22 + m * (.18 + edge) + edge * illum * .6; alpha = clamp(.07 + edge * .7 + max(m.r, max(m.g, m.b)) * .3 * (.3 + edge), .05, .9); }
  if (k == 12) { vec2 w = vec2(sin(pos.x * .9 + pos.z * .5 + time * .6) + .5 * sin(pos.z * 1.7 - time * .8), cos(pos.z * .8 - pos.x * .4 - time * .5) + .5 * sin(pos.x * 1.9 + time * .7)); vec3 M = normalize(vec3(w.x * .012, 1., w.y * .012)); float fres = .05 + .95 * pow(1. - max(0., dot(V, M)), 4.), rim = smoothstep(.0, .16, coord.x); color = mirror(pos, reflect(-V, M)) * (.16 + fres) * 1.15 + illum * vec3(.012); alpha = rim * clamp(.4 + fres, 0., .94); }
#ifdef PRINT
  alpha = print.a;
#endif
  color *= ao; if (k != 18) color = air(color, V, dist); else color = air(color, V, min(dist, 20.));
  // Плечо на светлом и сочные полутона, как на столе
  color = max(vec3(0.), color - .006); color = color * (1.22 + .26 * color) / (1. + .62 * color + .095 * color * color);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

export function makeShaders(sun, X, Z, extra) {
  const all = { origin: { value: new T.Vector3(X, 0, -Z) }, time: { value: 0 }, burn: { value: 1 }, glow: { value: 1 }, lively: { value: 0 }, flame: { value: new T.Vector3(FLAME.x, FLAME.y, -FLAME.z) }, men: { value: [0, 1, 2, 3].map(() => new T.Vector3(0, -99, 0)) }, moonOn: { value: 0 }, change: { value: new T.Vector3(0, 1, 99) }, spark: { value: new T.Vector4(0, 0, 0, 0) }, sparkTint: { value: new T.Vector3(1, .4, .1) }, gust: { value: new T.Vector4(0, 0, 1, 1) }, rod: { value: new T.Vector4(0, 0, 0, 0) }, seat: { value: new T.Vector3(FLAME.x, 4.7, -FLAME.z) }, tail: { value: new T.Vector3() }, rodWay: { value: new T.Vector3(1, 0, 0) }, tok: { value: new T.Vector4(0, 1, 99, 1) }, letters: { value: new T.Vector4(1, 1, 1, 1) }, warmth: { value: new T.Vector4(1, 1, 1, 1) }, zap: { value: new T.Vector4(0, 0, 0, 0) }, bolt: { value: new T.Vector4(.42, .68, 1, 0) }, boltA: { value: new T.Vector3() }, boltM: { value: new T.Vector3(0, 0, 1) }, boltB: { value: new T.Vector3(0, 0, 2) }, boltEye: { value: new T.Vector3() }, thing: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, -50, 0, 0)) }, depthSun: { value: sun.shadow.map?.depthTexture }, toSun: { value: sun.shadow.matrix }, ...extra }, defines = all.depthSun.value ? { SUN_MAP: 1 } : {};
  const material = (name, { texture = null, glass = false, contact, own = null }) => new T.ShaderMaterial({ uniforms: { ...all, ...own, zone: { value: ZONE[name] ?? 4 }, room: { value: new T.Vector3(ROOMS[name]?.x ?? 0, 0, -(ROOMS[name]?.z ?? 0)) }, contact: { value: contact }, ...(texture ? { picture: { value: texture } } : {}) }, defines: texture ? { ...defines, PRINT: 1 } : defines, vertexShader: vertex, fragmentShader: fragment, side: T.DoubleSide, transparent: glass || !!texture, depthWrite: !glass && !texture, shadowSide: T.FrontSide });
  // Пылинки. Видны там, где есть свет: в луче луны, у стекла аквариума, вокруг огня
  const dust = name => new T.ShaderMaterial({ uniforms: { ...all, zone: { value: ZONE[name] ?? 4 } }, defines, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `${common}
    attribute vec3 seed; varying vec3 hue; varying float focus; void main() { float t = time * (.2 + .3 * seed.y) + seed.x * 63.; vec3 p = position + vec3(.63 * sin(t * .71), .35 * sin(t * .69 + seed.z * 31.), .43 * cos(t)); vec3 v = (modelViewMatrix * vec4(p, 1.)).xyz, flow; float d = -v.z; vec3 l = soft(p, vec3(0., 1., 0.), flow) * .5; if (zone == 0) l += vec3(.45, .65, 1.) * lightAt(projectSun(p)) * 1.1; if (zone == 2) { vec3 q = p - flame; float r = length(q); float w = 14. / (r * r + 7.); if (change.x > 0.) w *= candle(p); l += vec3(1., .5, .16) * w; if (spark.w > 0.) { r = distance(p, spark.xyz); l += sparkTint * spark.w * .2 / (r * r + 5.); } } if (zone == 3 && bolt.w > 0.) { vec3 a = nearest(p, boltA, boltM) - p, b = nearest(p, boltM, boltB) - p; l += bolt.rgb * bolt.w * .16 / (min(dot(a, a), dot(b, b)) + 1.); }
    float s = .4 + seed.z * seed.z * 1.2; focus = smoothstep(1., 6., d) * (1. - smoothstep(16., 32., d)); hue = l * (.25 + .75 * pow(.5 + .5 * sin(t * 3.4), 2.)) * s * .62 * smoothstep(.65, 3., d) * (1. - smoothstep(20., 38., d)); gl_PointSize = clamp((2.2 + 24. / max(d, 1.) + (1. - focus) * 11.) * s, 1., 26.); gl_Position = projectionMatrix * vec4(v, 1.); }`,
    fragmentShader: 'varying vec3 hue; varying float focus; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); gl_FragColor = vec4(hue, mix(.085 * (1. - smoothstep(.52, 1., r)), exp(-r * 9.) + .095 * exp(-r * 2.), focus)); }' });
  return { all, material, dust };
}
