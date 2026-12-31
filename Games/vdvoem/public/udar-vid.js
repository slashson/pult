// Удар вниз на экране. Летит: воздух за дедом размазан вниз, макушка и плечи тянутся прядями его же цветов, под ногами горит воздух.
// Ударил: по полу бежит лёгкая рябь, из-под ног пыхает кольцо пыли, подпрыгивают крошки, на полу остаётся сдутая лучами пыль и за секунду пропадает. Пол цел: дед маленький, разбитые плиты и жар в трещинах заказчик отверг («как будто Халк прыгнул»).
// Правил здесь нет, они в sim.js: только смотрим на события slam и thud.
// Волна по полу доходит туда же, докуда удар раскидывает предметы (wave в things.js). Всё движение считает видеокарта по возрасту удара, на процессоре только несколько чисел.
import * as T from './lib/three.js';
import * as STAGE from './stage.js';
import { into, over } from './povorot.js';
import { svetUniforms } from './svet.js';
import { MIX, SMEAR } from './air.js';

const REACH = 3.9, ROLL = .55, AIR = 1.05, HEAL = .7, MEND = .7, MARKS = 4, LIFT = .10; // докуда и сколько секунд идёт волна, сколько секунд удару нужна копия кадра, когда след начинает пропадать и за сколько, сколько следов бывает сразу, на сколько клеток рябь поднимает пол
const LAND = 6, GRAINS = 4600, CRUMBS = 16, PUFFS = 26; // площадок под волной, пылинок, крошек и клубов пыли
const { min, max, sin, exp, hypot, random, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), f = v => v.toFixed(4);
const THING = { card: '#c9995f', crate: '#a56c36', iron: '#66707d', brick: '#b4523a', wood: '#b87b41', giant: '#ef8b3a', barrel: '#3f7fae', plank: '#d3a05b', beach: '#f2503b', domino: '#f4ecd8', ramp: '#c98a4b' };
const LOT = new WeakMap(), lot = events => { if (!LOT.has(events)) LOT.set(events, random()); return LOT.get(events); }; // экран пополам рисует один удар дважды, и след в обеих половинах должен быть тот же: список событий у них общий, по нему и случай один
const HIDE = 'gl_Position = vec4(2., 2., 2., 1.);'; // за экран: рисовать нечего, но видеокарта шейдер уже знает

const NOISE = `
float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.); return mix(mix(mix(h31(i), h31(i + e.xyy), f.x), mix(h31(i + e.yxy), h31(i + e.xxy), f.x), f.y), mix(mix(h31(i + e.yyx), h31(i + e.xyx), f.x), mix(h31(i + e.yxx), h31(i + 1.), f.x), f.y), f.z); }`;
// Жар: от белого через рыжий к тёмно-красному
const FIRE = 'vec3 fire(float k) { return vec3(1.05, .86, .60) * smoothstep(.58, 1., k) + vec3(1., .40, .07) * smoothstep(.16, .72, k) + vec3(.50, .04, .01) * smoothstep(0., .30, k); }';
// Площадка под ударом и волна по ней. Всё в клетках от точки удара
const GROUND = `
uniform float age, force; uniform vec4 land[${LAND}]; uniform vec2 lie[${LAND}]; // lie: как плита повёрнута (povorot.js), косинус и синус
float on(vec2 a) { float d = -9.; for (int i = 0; i < ${LAND}; i++) { vec4 b = land[i]; vec2 t = lie[i], p = vec2(a.x * t.x + a.y * t.y, a.y * t.x - a.x * t.y); d = max(d, min(min(p.x - b.x, b.y - p.x), min(p.y - b.z, b.w - p.y))); } return d; }
float front(float t) { return .2 + ${f(REACH - .2)} * (1. - pow(1. - clamp(t / ${f(ROLL)}, 0., 1.), 2.4)); }
float when(float r) { return ${f(ROLL)} * (1. - pow(1. - clamp((r - .2) / ${f(REACH - .2)}, 0., 1.), ${f(1 / 2.4)})); }`;

/* ---------- полёт: пряди ---------- */
// Та же моделька ещё раз: всё, что смотрит вверх, вытянуто туда, откуда он летит. Пока стоит на месте, рисуется только жар снизу
const STRAND = `
#include <common>
#include <skinning_pars_vertex>
uniform float pull; varying vec3 vN, vV, vP, vC; varying float vUp, vEnd; ${NOISE}
void main() {
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
  vec3 n = normalize(objectNormal), p = transformed; float s = n3(vec3(p.xz * 1.5, 3.)) * .6 + n3(vec3(p.xz * 4.6, 9.)) * .4, k = smoothstep(.0, .7, n.y) * smoothstep(3.6, 8.2, p.y) * smoothstep(.22, .74, s);
  vEnd = k; vUp = k * pull; p += n * .05; p.y += vUp * 10.; p.xz *= 1. - .35 * k * min(1., pull);
  vP = transformed; vC = color; vN = normalMatrix * n; vec4 q = modelViewMatrix * vec4(p, 1.); vV = -q.xyz; gl_Position = projectionMatrix * q; }`;
const STRAND_INK = `
varying vec3 vN, vV, vP, vC; varying float vUp, vEnd; uniform float pull, under, heat; uniform vec3 tint; ${NOISE} ${FIRE}
void main() {
  vec3 n = normalize(vN); float rim = 1. - abs(dot(n, normalize(vV)));
  if (vUp < .035) { float k = heat * rim * rim * .8, u = under * smoothstep(5., -1., vP.y) * rim * rim * .5; if (k + u < .02) discard; gl_FragColor = vec4(fire(k) * min(1., k * 1.4) + vec3(1., .96, .88) * u, 0.); return; }
  float d = vEnd, cut = n3(vec3(vP.xz * 5.5, vUp * 1.3)); if (cut < d * 1.02 - .16) discard;
  vec3 c = pow(max(vC, 0.), vec3(.4545)) * (.72 + .42 * rim); c = mix(c, tint, smoothstep(.25, .95, d) * .85) + tint * smoothstep(.10, 0., cut - d * 1.02 + .16) * .8; c = mix(c, fire(.55 + .45 * d), heat * d); gl_FragColor = vec4(c, 1.); }`;

/* ---------- полёт: воздух ---------- */
// Вертикальный лист лицом к камере: от точки, где дед нырнул, до его ног
const FALL = `
uniform vec3 foot; uniform float top, gone; varying vec2 vAt; varying vec2 vWay; varying float vHigh;
void main() {
  vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); float low = -.75, high = top - foot.y + .5, y = mix(low, high, position.y), k = clamp(y / max(high, .1), 0., 1.), wide = .92 * mix(1., .22, k * k) * (1. - .6 * smoothstep(0., .30, gone));
  vec4 q = viewMatrix * vec4(foot + vec3(0., y, 0.) + side * position.x * wide, 1.), a = projectionMatrix * q, b = projectionMatrix * (q + viewMatrix * vec4(0., 1., 0., 0.)); vWay = (b.xy / b.w - a.xy / a.w) * .5; vWay *= min(1., .16 / max(length(vWay), 1e-4)); vAt = vec2(position.x, y); vHigh = high; gl_Position = a; if (top < -90.) { ${HIDE} } }`;
const FALL_INK = `
varying vec2 vAt, vWay; varying float vHigh; uniform float gone, clock, heat, power; uniform vec3 tint; ${SMEAR} ${FIRE}
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float x = vAt.x, y = vAt.y, e = abs(x), up = clamp((y - .5) / max(vHigh - .5, .1), 0., 1.), old = max(0., gone) / .42, stay = clamp(1. - old * (1. + .9 * up), 0., 1.) * mix(clamp(1. - max(0., gone) / .13, 0., 1.), 1., smoothstep(1.1, 2.1, y)); vec2 uv = gl_FragCoord.xy / screen; vec2 across = vec2(-vWay.y, vWay.x);
  // Воздух: всё за дедом тянется вниз, красное отстаёт от синего
  float body = smoothstep(1., .45, e), k = body * smoothstep(.1, 1.1, y) * smoothstep(1., .55, up) * stay * power; vec3 air = vec3(0.); float j = dust(gl_FragCoord.xy + clock * 60.);
  vec2 bend = across * (sin(y * 7. - clock * 46.) * .035 + sin(y * 17. + clock * 71. + x * 3.) * .012) * k; for (int i = 0; i < 9; i++) { float t = (float(i) + j) / 9.; vec2 way = -vWay * k * 1.15; air += vec3(pick(uv + bend + way * (t * 1.16)).r, pick(uv + bend + way * t).g, pick(uv + bend + way * (t * .84) - across * .02 * k).b); } air /= 9.;
  // Нити света вдоль пути, у каждой свой кусок
  float n = 17., id = floor((x * .5 + .5) * n), in_ = abs(fract((x * .5 + .5) * n) - .5) * 2., len = .25 + .75 * hash(id + 3.), from = hash(id + 11.) * .5, line = step(.42, hash(id)) * smoothstep(1., .1, in_) * smoothstep(from, from + .08, up) * smoothstep(from + len, from + len * .4, up) * smoothstep(1., .7, e);
  float torn = .35 + .65 * smoothstep(.3, .75, .5 + .5 * sin(y * 5.3 + x * 4. - clock * 31.) * sin(y * 2.1 + clock * 17.)), edge = (smoothstep(.50, .94, e) * smoothstep(1., .93, e) * .40 + smoothstep(.86, .92, e) * smoothstep(.98, .92, e) * torn) * smoothstep(.0, 1.1, y) * smoothstep(1., .25, up), core = exp(-e * e * 90.) * smoothstep(.6, 1.6, y) * smoothstep(1., .2, up);
  vec3 light = (x < 0. ? vec3(.20, .85, 1.) : vec3(1., .30, .55)) * edge * .62 + mix(vec3(.75, .95, 1.), tint, .35) * line * .42 + vec3(1., .96, .88) * core * (.35 + .5 * step(0., gone) * exp(-gone * 22.)); light *= stay * power;
  // Ударная дуга под ногами: чем дольше летит, тем горячее
  float X = x * .92, bow = y + .28 - .95 * X * X, falling = step(gone, 0.) * power, arc = exp(-bow * bow * 260.) * smoothstep(.86, .4, abs(X)), in2 = smoothstep(.0, .5, bow) * smoothstep(.9, .3, bow) * smoothstep(.84, .3, abs(X)); light += (mix(vec3(.65, .92, 1.), fire(1.), heat) * arc * (.55 + .6 * heat) + fire(.75) * in2 * heat * .5) * falling;
  vec2 lens = -vWay * exp(-bow * bow * 30.) * bow * .55 * falling * smoothstep(.84, .4, abs(X)); float l = clamp(length(lens) / max(length(vWay), 1e-4) * 9., 0., 1.); if (l > .01) air = mix(air, vec3(pick(uv + lens * 1.25).r, pick(uv + lens).g, pick(uv + lens * .75).b), l);
  float a = clamp(smoothstep(0., .18, k) + l, 0., 1.); gl_FragColor = vec4(air * a + light * (1. - air * a * .45), a); }`;
// Хлопок там, где дед нырнул: лежачее кольцо пара
const CLAP = `
uniform vec3 mid; uniform float ring; varying vec2 vAt; varying vec2 vMid; void main() { vec4 q = projectionMatrix * viewMatrix * vec4(mid, 1.); vMid = q.xy / q.w * .5 + .5; vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(mid + vec3(position.x, 0., position.y) * 2., 1.); if (ring < 0. || ring > 1.) { ${HIDE} } }`;
const CLAP_INK = `
varying vec2 vAt, vMid; uniform float ring; uniform vec3 tint; ${SMEAR} ${NOISE}
void main() { float r = length(vAt), left = 1. - ring, R = .14 + .72 * (1. - left * left * left), a = atan(vAt.y, vAt.x), n = n3(vec3(cos(a) * 3.1, sin(a) * 3.1, ring * 2.)), m = n3(vec3(cos(a) * 15., sin(a) * 15., r * 3.)), k = (r - R + (n - .5) * .07) / (.035 + .075 * ring), wave = exp(-k * k) * left, tail = smoothstep(R - .34, R, r) * step(r, R) * left; vec2 uv = gl_FragCoord.xy / screen, way = uv - vMid, side = vec2(viewMatrix[0][0], viewMatrix[2][0]);
  float free = smoothstep(.36, .52, abs(dot(vAt, side))), al = smoothstep(.03, .4, wave) * free; vec3 air = smear(uv - way * wave * .30, way * wave * .4, 1.6); gl_FragColor = vec4(air * al + mix(vec3(.85, .95, 1.), tint, .25) * (wave * wave * (.25 + .8 * m) * .55 + tail * tail * m * m * .34) * (1. - air * al * .5), al); }`;

/* ---------- удар: пол ---------- */
// Пол вокруг удара рисуется ещё раз из готового кадра: рябь чуть поднимает сетку, а картинка каждой точки едет вместе с ней. Под ногами пол проседает и отпружинивает
const SWELL = `
float swell(float r, out float slope) { float R = front(age), left = clamp(1. - age / ${f(ROLL)}, 0., 1.), w = .17 + .08 * R, q = (r - R) / w, p = q + 1.55, a = exp(-q * q), b = exp(-p * p * .9), high = ${f(LIFT)} * force * pow(left, .75), sag = .07 * force * exp(-age * 13.) * cos(age * 40.) * exp(-r * r * 5.); slope = high / w * (.9 * p * b - 2. * q * a) + 10. * r * sag; return high * (a - .5 * b) - sag; }`;
const FLOOR = `
uniform vec3 mid; varying vec2 vAt; varying float vHold; ${GROUND} ${SWELL}
float hold(vec2 p) { float e = clamp(on(p) / .45, 0., 1.); if (e < 1. && on(p) > -.002) { bool all = true; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; if (on(p + vec2(cos(a), sin(a)) * .45) < -.002) all = false; } if (all) e = 1.; } return e; }
void main() { vAt = position.xz; float s; vHold = hold(vAt); float h = swell(length(vAt), s) * vHold; vec4 a = projectionMatrix * viewMatrix * vec4(mid + vec3(vAt.x, h, vAt.y), 1.), b; vec2 lean = (cameraPosition.xz - mid.xz - vAt) / max(cameraPosition.y - mid.y, .5) * max(-h, 0.); b = projectionMatrix * viewMatrix * vec4(mid + vec3(vAt.x + lean.x, max(h, 0.) + .02, vAt.y + lean.y), 1.); gl_Position = vec4(a.xy, b.z / b.w * a.w, a.w); if (age < 0.) { ${HIDE} } }`;
const FLOOR_INK = `
varying vec2 vAt; varying float vHold; uniform vec3 mid, tint; uniform mat4 projectionMatrix; uniform float svetOn; ${GROUND} ${SWELL} ${SMEAR}
#define SUN (svetOn > .5 ? vec3(-.671, .641, .373) : vec3(-.379, .758, .531))
vec2 shot(vec2 p) { vec4 c = projectionMatrix * viewMatrix * vec4(mid + vec3(p.x, 0., p.y), 1.); return c.xy / c.w * .5 + .5; }
void main() {
  float r = length(vAt); if (r > ${f(REACH + .8)} || on(vAt) < -.002) discard; vec2 dir = vAt / max(r, 1e-3); float s, h = swell(r, s) * vHold; s *= vHold;
  // На скатах ряби цвета чуть разъезжаются. Гребень ловит солнце, спина в тени
  float tear = min(abs(s) * .30, .045); vec3 c = vec3(pick(shot(vAt + dir * tear)).r, pick(shot(vAt)).g, pick(shot(vAt - dir * tear)).b), n = normalize(vec3(-s * dir.x * 1.5, 1., -s * dir.y * 1.5)); float lit = max(.74, (.55 + 1.35 * max(0., dot(n, SUN))) / (.55 + 1.35 * SUN.y)), crest = min(1., max(0., h) / (${f(LIFT)} * max(force, .05)));
  c *= pow(lit, .8); c += mix(tint, vec3(1.), .6) * crest * crest * crest * .13 * (1. - c * .5);
  // Первой бежит тонкая кромка: снаружи голубая, внутри розовая, как края воздуха за летящим дедом. Под ногами короткий белый отсвет
  float left = clamp(1. - age / ${f(ROLL)}, 0., 1.), R = front(age), k1 = (r - R - .14 - .04 * R) / .036, k2 = (r - R - .085 - .015 * R) / .045; vec3 flash = vec3(1., .96, .88) * exp(-r * r * 1.7) * exp(-age * 14.) * .36 * force + (vec3(.35, .85, 1.) * exp(-k1 * k1) * .40 + vec3(1., .40, .62) * exp(-k2 * k2) * .26) * left * sqrt(left) * vHold * min(1., force); flash *= smoothstep(0., .22, on(vAt));
  float live = smoothstep(.002, .03, abs(h) + abs(s) * .12); gl_FragColor = vec4(c * live + flash * (1. - .5 * c * live), live); }`;
// След: пыль из-под ног сдуло лучами, посередине чисто. Пол цел, и через секунду с небольшим следа нет. Упал с большой высоты: от ног расходятся тонкие трещинки, короче самого деда
const MARK = `
uniform vec3 mid; uniform float size; varying vec2 vAt; ${GROUND} void main() { vAt = position.xy * 1.8; gl_Position = projectionMatrix * viewMatrix * vec4(mid + vec3(vAt.x, .012, vAt.y), 1.); if (age < 0. || size <= 0.) { ${HIDE} } }`;
const MARK_INK = `
varying vec2 vAt; uniform vec3 soil; uniform float seed, size, crack, heal; ${GROUND} ${NOISE}
void main() {
  float r = length(vAt); if (r > 1.8 || on(vAt) < 0.) discard; vec2 e = vAt / max(r, 1e-3); float run = 1. - exp(-age * 24. - .3), stay = 1. - heal, big = n3(vec3(e * 1.9, seed * 40.)), thin = n3(vec3(e * 9., seed * 40. + 7.)), far = size * (.50 + .95 * big * big + .40 * thin) * run;
  float ray = smoothstep(.28, .75, n3(vec3(e * 15., r * 1.3 + seed * 17.)) * .65 + thin * .4), k = smoothstep(far, far * .35, r) * smoothstep(.16, .44, r) * (.3 + .7 * ray) * stay, light = dot(soil, vec3(.30, .55, .15)), dark = k * .30 * smoothstep(.22, .45, light), line = 0., soft = max(fwidth(vAt.x) + fwidth(vAt.y), 1e-4) * .6;
  if (crack > .05) for (int i = 0; i < 6; i++) { float q = float(i), h = fract(sin((q + 1.) * 91.7 + seed * 57.) * 4753.3), g = (q + .15 + .7 * h) * 1.0472, len = crack * (.5 + .5 * fract(h * 7.3)) * run * stay; vec2 d = vec2(cos(g), sin(g)); float x = dot(vAt, d), y = dot(vAt, vec2(-d.y, d.x)) - (sin(x * 15. + h * 40.) * .030 + sin(x * 37. + h * 90.) * .012) * smoothstep(0., .25, x), w = .016 * clamp(1. - x / max(len, .01), 0., 1.); if (w > 0. && x > .08) line = max(line, smoothstep(w + soft, w, abs(y)) * min(1., w / soft * 1.6)); }
  gl_FragColor = vec4(vec3(.62, .57, .50) * k * .26 * smoothstep(.45, .22, light), dark + (1. - dark) * line * .7 * stay); }`;

/* ---------- удар: пылинки, крошки, пыль ---------- */
// Пылинка лежит на полу, пока до неё не дошла рябь: та подбрасывает её. Цвет берёт из кадра, ровно тот, что у пола в этом месте
const FROM = `
uniform vec3 mid, soil; uniform sampler2D grab; vec3 ground(vec2 p) { vec2 to = normalize(cameraPosition.xz - mid.xz); float back = dot(p, to), aside = abs(dot(p, vec2(-to.y, to.x))); if (aside < .75 && back < .55 && back > -2.4) p += to * (.62 - back + fract(back * 7.3) * .9); if (on(p) < 0.) return soil; vec4 c = projectionMatrix * viewMatrix * vec4(mid + vec3(p.x, 0., p.y), 1.); return textureLod(grab, clamp(c.xy / c.w * .5 + .5, .002, .998), 0.).rgb; }`;
const SAND = `
attribute vec4 seed; uniform float px; varying vec3 vC; ${GROUND} ${FROM}
void main() {
  float r = ${f(REACH)} * sqrt(mix(.004, .93, seed.x)), a = seed.y * 6.2832, born = when(r) - .012, t = age - born; vec2 dir = vec2(cos(a), sin(a)), p = dir * r; float weak = pow(1. - r / ${f(REACH + .3)}, .7), crown = .45 + .95 * pow(.5 + .5 * sin(a * 7. + 2. * sin(a * 3. + mid.x)) * sin(a * 11. + mid.z), 1.5), up = (.5 + 2.3 * seed.z * seed.z * seed.z * crown) * weak * (.5 + .5 * force), g = 15., fly = 2. * up / g;
  if (age < 0. || t < 0. || t > fly + .16 || on(p) < .0) { ${HIDE} gl_PointSize = 0.; return; }
  float y = max(0., up * t - .5 * g * t * t), out_ = (.4 + 1.8 * seed.w) * weak * (1. - exp(-5. * t)) / 5.; vec3 at = mid + vec3(p.x + dir.x * out_, y + .02, p.y + dir.y * out_);
  float size = (.013 + .019 * fract(seed.w * 17.3)) * (1. - smoothstep(fly, fly + .16, t)); vC = mix(ground(p), vec3(.74, .68, .58), .36) * (.80 + .46 * fract(seed.z * 31.7));
  vec4 e = viewMatrix * vec4(at, 1.); float wide = size * px / -e.z; gl_Position = projectionMatrix * e; gl_PointSize = max(1.4, wide); if (wide < .45) { ${HIDE} gl_PointSize = 0.; } }`; // далеко: песчинка мельче точки экрана, не рисуем
const SAND_INK = 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (1.12 - .34 * r), 1.); }';
// Крошки: мелкий сор из-под ног, раз подпрыгивает и пропадает. Мимо площадки летит дальше вниз
const CRUMB = `
attribute vec4 seed, more; varying vec3 vN, vC; ${GROUND} ${FROM}
mat3 turn(vec3 k, float a) { float c = cos(a), s = sin(a), d = 1. - c; return mat3(c + k.x * k.x * d, k.x * k.y * d + k.z * s, k.x * k.z * d - k.y * s, k.x * k.y * d - k.z * s, c + k.y * k.y * d, k.y * k.z * d + k.x * s, k.x * k.z * d + k.y * s, k.y * k.z * d - k.x * s, c + k.z * k.z * d); }
void main() {
  float a = seed.x * 6.2832, r0 = .14 + .26 * seed.y, big = .015 + .024 * more.x * more.x, up = (1.5 + 2.7 * seed.z) * (.6 + .4 * force), out_ = (.6 + 1.6 * seed.w) * (.6 + .4 * force), g = 19., land_ = 2. * up / g, t = max(0., age - .004); vec2 dir = vec2(cos(a), sin(a)), from = dir * r0; bool hit = on(from + dir * out_ * land_) > 0.;
  float t2 = hit ? max(0., t - land_) : 0., t1 = t - t2, y = up * t1 - .5 * g * t1 * t1, hop = up * .30, way = out_ * (t1 + .35 * (1. - exp(-t2 * 5.)) / 5. * 3.); if (t2 > 0.) y = max(0., hop * t2 - .5 * g * t2 * t2); float fade = 1. - smoothstep(.50 + .22 * more.y, .68 + .28 * more.y, age);
  if (age < 0. || fade <= 0. || on(from) < 0. || seed.w * .999 > .35 + .65 * force) { ${HIDE} return; }
  mat3 m = turn(normalize(more.yzw - .5 + 1e-3), more.z * 6. + (6. + 16. * more.w) * (t1 + .4 * (1. - exp(-t2 * 4.)) / 4.)); vN = m * normal; vec3 p = mid + vec3(from.x, 0., from.y) + vec3(dir.x * way, y + big * .6, dir.y * way) + m * (position * big * fade); vC = ground(from) * (.78 + .4 * more.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const CRUMB_INK = 'varying vec3 vN, vC; void main() { vec3 n = normalize(vN); gl_FragColor = vec4(vC * (.47 + .84 * max(0., dot(n, vec3(-.379, .758, .531))) + .16 * n.y), 1.); }';
// Пыль пыхает кольцом из-под ног. У пола она прозрачнее, иначе пол режет её ровной чертой
const PUFF = `
attribute vec4 seed; uniform vec3 mid, soil; varying vec2 vAt; varying vec3 vC; varying vec4 vSeed; varying float vLow, vShow; ${GROUND}
void main() {
  float a = (seed.x + float(gl_InstanceID)) / ${f(PUFFS)} * 6.2832, slow = age * (.72 + .28 * seed.w), r = .30 + (front(slow) - .2) * (.30 + .16 * seed.y), size = (.17 + .36 * (1. - exp(-age * 6.))) * (.7 + .6 * seed.z) * (.62 + .4 * force), life = age / (.52 + .36 * seed.w); vec2 dir = vec2(cos(a), sin(a)), p = dir * r;
  if (age < 0. || life > 1. || on(p) < .02) { ${HIDE} return; } vec3 at = mid + vec3(p.x, size * .34 + .12 * seed.y * (1. - exp(-age * 3.)), p.y); vec4 e = viewMatrix * vec4(at, 1.); e.xy += position.xy * size; vec3 up = vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]);
  vAt = position.xy; vSeed = seed; vLow = at.y - mid.y + dot(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y * size, vec3(0., 1., 0.)); vShow = smoothstep(0., .05, age) * pow(1. - life, 1.3) * (.55 + .4 * force); vC = soil * .92; gl_Position = projectionMatrix * e; }`;
const PUFF_INK = `
varying vec2 vAt; varying vec3 vC; varying vec4 vSeed; varying float vLow, vShow; uniform float age; ${NOISE}
void main() { float r = length(vAt); if (r > 1.) discard; vec3 p = vec3(vAt * 1.5 + vSeed.xy * 20., vSeed.z * 20. + age * 1.6); float n = n3(p) * .55 + n3(p * 2.3) * .3 + n3(p * 5.) * .15, body = smoothstep(1., .15, r + (n - .5) * .9), a = body * smoothstep(.0, .16, vLow) * vShow * .80; vec3 c = mix(vC, vec3(1., .95, .88), .66) * (.86 + .26 * smoothstep(-.7, .8, vAt.y + (n - .5) * 1.4)); gl_FragColor = vec4(c * a, a); }`;

/* ---------- удар: вспышка и купол ---------- */
const FLASH = `
uniform vec3 mid; uniform float age, force; varying vec2 vAt; void main() { vec4 q = viewMatrix * vec4(mid + vec3(0., .12, 0.), 1.); q.xy += position.xy * vec2(3.4, 1.5); vAt = position.xy * vec2(3.4, 1.5); gl_Position = projectionMatrix * q; if (age < 0. || age > .22) { ${HIDE} } }`;
const FLASH_INK = `
varying vec2 vAt; uniform float age, force, shine; uniform vec3 tint; float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() { float r = length(vAt), k = exp(-age * 27.) * force * shine * .72, a = atan(vAt.y, vAt.x) * 11., i = floor(a), n = mix(hash(i), hash(i + 1.), smoothstep(0., 1., fract(a))), ball = exp(-r * r * 10.), ray = pow(n, 5.) * exp(-r * 2.4) * smoothstep(.05, .5, r) * smoothstep(1.5, .8, r), flat_ = exp(-abs(vAt.y) * 30.) * exp(-abs(vAt.x) * 1.5) * smoothstep(3.4, 2.2, abs(vAt.x));
  vec3 c = vec3(1., .97, .90) * ball * 1.2 + vec3(1., .93, .82) * exp(-r * r * 4.) * .35 + mix(tint, vec3(1., .96, .88), .6) * (ray * 1.4 + flat_ * .9); gl_FragColor = vec4(c * k, clamp(ball * k * .8, 0., 1.)); }`;
// Купол сжатого воздуха: видно только край, он гнёт картинку
const DOME = `
uniform vec3 mid; uniform float age, force; varying vec3 vN, vV; varying float vLow; void main() { float k = clamp(age / .22, 0., 1.), R = .35 + 2.25 * (1. - pow(1. - k, 2.6)); vec3 n = normalize(position), p = vec3(n.x, n.y * .82, n.z) * R; vLow = p.y; vec4 q = viewMatrix * vec4(mid + p, 1.); vN = mat3(viewMatrix) * n; vV = -q.xyz; gl_Position = projectionMatrix * q; if (age < 0. || k >= 1.) { ${HIDE} } }`;
const DOME_INK = `
varying vec3 vN, vV; varying float vLow; uniform float age, force; uniform vec3 tint; ${SMEAR}
void main() { vec3 n = normalize(vN); float k = clamp(age / .22, 0., 1.), left = 1. - k, rim = pow(1. - abs(dot(n, normalize(vV))), 3.6) * left * smoothstep(.1, 1., vLow); vec2 uv = gl_FragCoord.xy / screen, way = n.xy * vec2(screen.y / screen.x, 1.) * .075 * rim * force; vec3 c = smear(uv - way, way * .9, 1.6); float a = smoothstep(.02, .22, rim) * smoothstep(0., .2, force); gl_FragColor = vec4(c * a + mix(vec3(.8, .95, 1.), tint, .4) * rim * rim * .42 * force, a); }`;

export function makeUdarView(scene, camera, level, air) {
  const F = (v = 0) => ({ value: v }), V = () => ({ value: new T.Vector3() }), calm = () => !!globalThis.Pult?.settings?.calm, display = c => new T.Color(c).convertLinearToSRGB(), mixed = c => display(c).lerp(WHITE, .35), WHITE = new T.Color(1, 1, 1);
  // Сетки одни на все удары
  const flat = new T.PlaneGeometry(2, 2), sheet = new T.PlaneGeometry(2, 1, 1, 24).translate(0, .5, 0), ball = new T.SphereGeometry(1, 48, 16, 0, PI * 2, 0, PI / 2), disc = new T.BufferGeometry(); { // круглая сетка пола: к середине гуще
    const R = 44, A = 96, p = [0, 0, 0], ix = []; for (let i = 1; i <= R; i++) for (let j = 0; j < A; j++) { const r = (REACH + .8) * (i / R) ** 1.12, a = j / A * PI * 2; p.push(Math.cos(a) * r, 0, sin(a) * r); if (i === 1) ix.push(0, 1 + (j + 1) % A, 1 + j); else { const q = 1 + (i - 2) * A, b = q + A, n = (j + 1) % A; ix.push(q + j, b + n, b + j, q + j, q + n, b + n); } } disc.setAttribute('position', new T.Float32BufferAttribute(p, 3)); disc.setIndex(ix); }
  let roll = 20; const luck = () => (roll = roll * 16807 % 2147483647) / 2147483647; // пылинки и крошки в обеих половинах экрана тоже одни и те же
  const dice = (n, k, make = T.BufferAttribute) => new make(Float32Array.from({ length: n * k }, luck), k), sand = new T.BufferGeometry(); sand.setAttribute('position', new T.BufferAttribute(new Float32Array(GRAINS * 3), 3)); sand.setAttribute('seed', dice(GRAINS, 4));
  const rock = new T.InstancedBufferGeometry(); { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = .72 + .5 * Math.abs(sin(x * 5.1 + y * 9.7 + z * 3.3)); p.setXYZ(i, x * k * 1.5, y * k * .6, z * k * .8); } g.computeVertexNormals(); rock.setAttribute('position', p); rock.setAttribute('normal', g.attributes.normal); rock.instanceCount = CRUMBS; rock.setAttribute('seed', dice(CRUMBS, 4, T.InstancedBufferAttribute)); rock.setAttribute('more', dice(CRUMBS, 4, T.InstancedBufferAttribute)); }
  const puff = new T.InstancedBufferGeometry(); puff.setAttribute('position', flat.attributes.position); puff.setIndex(flat.index); puff.instanceCount = PUFFS; puff.setAttribute('seed', dice(PUFFS, 4, T.InstancedBufferAttribute));
  const put = (Kind, g, m, order, home = air.scene) => { const o = new Kind(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; home.add(o); return o; }, ink = (uniforms, vertexShader, fragmentShader, more) => new T.ShaderMaterial({ ...MIX, uniforms: { ...uniforms, ...air.uniforms }, vertexShader, fragmentShader, ...more });

  // Полёт: свой у каждого деда. Удар: общий запас, самый старый уступает место
  const fall = () => { const u = { foot: V(), top: F(-99), gone: F(-1), clock: F(), heat: F(), power: F(), tint: F(new T.Color()), mid: V(), ring: F(-1) }; return { u, t: 0, gone: -1, live: false, from: 0, meshes: [put(T.Mesh, sheet, ink(u, FALL, FALL_INK, { side: T.DoubleSide }), 3), put(T.Mesh, flat, ink(u, CLAP, CLAP_INK, { side: T.DoubleSide }), 4)] }; };
  const hit = () => { const u = { mid: V(), age: F(-1), force: F(1), seed: F(), size: F(.8), crack: F(.5), heal: F(), px: F(1000), shine: F(1), tint: F(new T.Color()), soil: F(new T.Color()), svetOn: svetUniforms.svetOn, land: { value: Array.from({ length: LAND }, () => new T.Vector4(9, -9, 9, -9)) }, lie: { value: Array.from({ length: LAND }, () => new T.Vector2(1, 0)) } }, hard = { transparent: true, blending: T.NoBlending, depthWrite: true };
    return { u, age: -1, floor: put(T.Mesh, disc, ink(u, FLOOR, FLOOR_INK, { side: T.DoubleSide }), 1), mark: put(T.Mesh, flat, ink(u, MARK, MARK_INK, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, scene), rest: [put(T.Points, sand, ink(u, SAND, SAND_INK, hard), 5), put(T.Mesh, rock, ink(u, CRUMB, CRUMB_INK, hard), 5), put(T.Mesh, puff, ink(u, PUFF, PUFF_INK), 6), put(T.Mesh, ball, ink(u, DOME, DOME_INK), 7), put(T.Mesh, flat, ink(u, FLASH, FLASH_INK, { depthTest: false }), 8)] }; };
  const hits = Array.from({ length: MARKS + 2 }, hit), heroes = new Map(), kick = new T.Vector3(); let warm = 0, clock = 0, last = -9, shake = 0, shook = 0, dash = null;
  function suit(ded) { // пряди поверх модельки: те же вершины и те же кости
    const u = { pull: F(), under: F(), heat: F(), tint: F(new T.Color()) }, m = new T.ShaderMaterial({ ...MIX, depthWrite: true, vertexColors: true, uniforms: u, vertexShader: STRAND, fragmentShader: STRAND_INK });
    const over = ded.children.filter(q => q.isSkinnedMesh && !q.material.isShaderMaterial).map(q => { const o = new T.SkinnedMesh(q.geometry, m); o.bind(q.skeleton, new T.Matrix4()); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; ded.add(o); return o; }); return { u, over, fall: fall(), spare: fall(), y: 0, pull: 0, glow: 0 };
  }

  function dive(h, o, color) { if (h.fall.live || h.fall.gone >= 0) [h.fall, h.spare] = [h.spare, h.fall]; const s = h.fall; Object.assign(s, { t: 0, gone: -1, live: true, from: max(h.y, o.y) }); s.u.tint.value.copy(mixed(color)); s.u.mid.value.set(o.x, s.from + .55, -o.z); s.u.foot.value.set(o.x, o.y, -o.z); s.u.top.value = s.from + 1.2; }
  // wet: удар в лужу. Ни следа, ни пыли, а брызги рисует zhivoe-voda-vid.js
  // mine === false: бьёт сосед по экрану. Удар виден, но мою половину не трясёт и не размывает
  function strike(h, o, color, deep, mine, seed) {
    const s = hits.reduce((a, b) => b.age < 0 && a.age >= 0 || (b.age < 0) === (a.age < 0) && b.age > a.age ? b : a), { u } = s, thing = o.on?.thing, wet = s.wet = !!level.alive?.wet?.inside(o.x, o.y, o.z), force = clamp(.30 + deep / 3.4, .35, 1) + clamp((deep - 3) / 9) * .3; const old = hits.filter(q => q !== s && q.age >= 0 && !q.u.heal.value).sort((a, b) => a.age - b.age); old.forEach((q, i) => { if (i >= MARKS - 1 || hypot(q.u.mid.value.x - o.x, q.u.mid.value.z + o.z) < 2.5 && Math.abs(q.u.mid.value.y - o.y) < .3) q.u.heal.value = .001; }); // старые следы на том же месте и самые давние пропадают
    s.age = u.heal.value = 0; u.mid.value.set(o.x, o.y, -o.z); u.force.value = force; u.seed.value = seed; u.size.value = thing || wet ? 0 : .55 + .35 * force; u.crack.value = .85 * clamp((deep - 5) / 7); u.tint.value.copy(mixed(color)); u.soil.value.copy(display((thing ? THING[thing.look] ?? thing.color : (q => q && (STAGE.hue?.(q) ?? STAGE.COLOR?.[q.look]))(level.solids.find(q => Math.abs(q.y1 - o.y) < .03 && over(q, o.x, o.z, .5)))) ?? '#7d8a94')); u.shine.value = clock - last < .34 ? .3 : 1; last = clock;
    // На что ступил: верх предмета или все плиты этой высоты вокруг
    const on = thing ? [[-.5, .5, -.5, .5]] : level.solids.filter(q => Math.abs(q.y1 - o.y) < .03 && q.x1 > o.x - 5 && q.x0 < o.x + 5 && q.z1 > o.z - 5 && q.z0 < o.z + 5).map(q => { const f = q.turn ? q.flat : q, [x, z] = q.turn ? into(q, o.x, o.z) : [o.x, o.z]; return [f.x0 - x, f.x1 - x, z - f.z1, z - f.z0, q.turn?.c ?? 1, q.turn?.n ?? 0]; }).sort((a, b) => hypot(max(0, a[0], -a[1]), max(0, a[2], -a[3])) - hypot(max(0, b[0], -b[1]), max(0, b[2], -b[3]))); u.land.value.forEach((v, i) => on[i] ? v.set(...on[i].slice(0, 4)) : v.set(9, -9, 9, -9)); u.lie.value.forEach((v, i) => v.set(on[i]?.[4] ?? 1, on[i]?.[5] ?? 0));
    h.glow = force; if (mine) { shake = max(shake, .8 * force); shook = 0; dash = { t: 0, k: .35 + .4 * min(1, force), x: o.x, y: o.y + .3, z: o.z }; } if (!calm()) air.lens?.hit(o.x, o.y + .25, o.z, .5 * force, { reach: 6.2, width: 1.05, keep: { x: o.x, y: o.y + .6, z: o.z, r: .7 } });
  }

  // list: [{ hero, ded, color, events, mine }]. mine === false: дед соседа по экрану. Раз в кадр, после камеры и до рисования
  return function step(list, dt) {
    clock += dt; const { fov } = camera, px = max(air.uniforms.screen.value.y, 2) / (2 * Math.tan(fov * PI / 360)); let busy = false;
    for (const { hero: o, ded, color, events = [], mine = true } of list) {
      let h = heroes.get(ded); if (!h) { heroes.set(ded, h = suit(ded)); h.y = o.y; }
      for (const e of events) if (e === 'slam') dive(h, o, color); else if (e === 'thud' && !o.dead) { const s = h.fall, deep = s.live ? s.from - o.y : 1; if (s.live) { s.live = false; s.gone = 0; s.u.foot.value.y = o.y; } strike(h, o, color, deep, mine, lot(events)); }
      const s = h.fall; if (s.live && (!o.slam || o.dead)) { s.live = false; s.gone = 0; } if (s.live) { s.t += dt; s.u.foot.value.set(o.x, o.y, -o.z); }
      const deep = s.live ? s.from - o.y : 0, want = s.live ? min(1.75, deep * .8 + .25) : 0; h.pull = s.live ? want : max(0, h.pull - dt * 14); h.glow *= exp(-dt * 11); h.y = o.y; // долетел: пряди догоняют его за десятую секунды
      h.u.pull.value = h.pull; h.u.under.value = h.glow; h.u.heat.value = s.live ? clamp((s.t - .10) / .22) : 0; h.u.tint.value.copy(s.u.tint.value); const seen = warm < 2 || !o.dead && (h.pull > .03 || h.glow > .02); for (const m of h.over) m.visible = seen;
      for (const q of [h.fall, h.spare]) { if (q.gone >= 0 && !q.live) { q.t += dt; q.gone += dt; if (q.gone > .45 && q.t > .3) q.gone = -1; } const on = q.live || q.gone >= 0, tall = q.from - q.u.foot.value.y; q.u.gone.value = q.live ? -1 : q.gone; q.u.clock.value = clock % 50; q.u.power.value = clamp(tall / 1.2, 0, 1); q.u.heat.value = clamp((q.t - .10) / .22) * (q.live ? 1 : 0); q.u.ring.value = on ? q.t / .26 : -1; q.meshes[0].visible = on; q.meshes[1].visible = on && q.t < .26 && (tall > .5 || q.live); busy ||= on; }
      if (mine && s.live && s.t > .06) air.lens?.rush(clamp((s.t - .06) * 2.6, 0, .75), o.x, o.y + .4, o.z);
    }
    for (const s of hits) { if (s.age >= 0 && s.u.age.value >= 0) s.age += dt; if (s.age > HEAL || s.u.heal.value > 0) s.u.heal.value += dt / MEND; if (s.u.heal.value >= 1) s.age = -1; const on = s.age >= 0, fresh = on && s.age < AIR; s.u.age.value = s.age; s.u.px.value = px; s.floor.visible = on && s.age < ROLL; s.mark.visible = on && s.u.size.value > 0; s.rest.forEach((m, i) => { m.visible = fresh && !(s.wet && i < 3) && s.age < [.95, 1, .9, .22, .22][i]; }); busy ||= fresh; }
    if (dash) { const k = dash.k * exp(-dash.t * 18); if (k < .03) dash = null; else { air.lens?.rush(k, dash.x, dash.y, dash.z); dash.t += dt; } }
    if (warm < 2) { warm++; busy = true; for (const s of hits) for (const m of [s.floor, s.mark, ...s.rest]) m.visible = true; for (const h of heroes.values()) for (const q of [h.fall, h.spare]) { q.u.top.value = -99; for (const m of q.meshes) m.visible = true; } } // первые кадры: всё рисуется за экраном, чтобы первый удар не дёрнул картинку
    if (busy) air.want = true;
    if (shake > .01) { shook += dt; const k = shake * exp(-shook * 11); if (k < .01) shake = 0; else if (!calm()) { kick.set(sin(shook * 61) * .035, -Math.cos(shook * 52) * .10, 0).multiplyScalar(k).applyQuaternion(camera.quaternion); camera.position.add(kick); camera.updateMatrixWorld(); } }
  };
}
