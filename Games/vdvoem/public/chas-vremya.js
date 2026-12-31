// Время суток у стола часовщика: из одного числа k (0 золотой час, 1 полночь) все цвета и направления света.
// Правила пишут place.time (strelka.js), здесь только читаем. При k = 0 числа ровно те, какими стол был всегда, и картинка та же.
import * as T from './lib/three.js';

const { sin, cos, exp, min, max, PI } = Math, FIRES = 8, SIDE = 2;
const mix = (a, b, f) => a + (b - a) * f, soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Ключи по времени. warm и power: главный свет, до .6 солнце, дальше луна. low и high: свет отовсюду снизу и сверху. haze: даль. rays: лучи в воздухе.
// cool: небо в металле. dim: всё, что светлеет само (кромки, стекло). lamp: круг под лампой. sun, sky, earth: то же для дедов, они из обычных материалов
const KEYS = [
  { k: 0,   warm: [1, .49, .145],   power: 6.2, low: [.31, .125, .094], high: [.23, .53, .85],  haze: [.028, .095, .16],  rays: [1, .56, .19],     cool: [.44, .67, .95],  dim: 1,   lamp: 1,    glow: 1,    lume: 0,   sun: ['#ffba69', 5.3], sky: ['#aacfff', '#cb754f', 1.72], bulb: 17 },
  { k: .2,  warm: [1, .38, .085],   power: 6.9, low: [.34, .115, .085], high: [.31, .43, .68],  haze: [.05, .078, .13],   rays: [1.1, .47, .13],   cool: [.5, .55, .8],    dim: .95, lamp: 1,    glow: 1,    lume: 0,   sun: ['#ff9c4c', 5.6], sky: ['#b9b9ee', '#cf6a4b', 1.65], bulb: 17 },
  { k: .38, warm: [1, .235, .07],   power: 7.2, low: [.32, .09, .12],   high: [.46, .29, .58],  haze: [.085, .05, .12],   rays: [.95, .28, .11],  cool: [.75, .4, .7],    dim: .85, lamp: 1.05, glow: 1.02, lume: .05, sun: ['#ff7440', 5.4], sky: ['#c79bdf', '#c1506a', 1.55], bulb: 18 },
  { k: .52, warm: [1, .2, .22],     power: 3.6, low: [.2, .07, .13],    high: [.4, .24, .56],   haze: [.07, .042, .125],  rays: [.5, .15, .16],    cool: [.6, .33, .68],   dim: .66, lamp: 1.15, glow: 1.05, lume: .2,  sun: ['#ff5f64', 2.6], sky: ['#a987dc', '#7a3d74', 1.4],  bulb: 19 },
  { k: .6,  warm: [.7, .25, .5],    power: 0,   low: [.11, .06, .15],   high: [.235, .24, .59], haze: [.035, .038, .125], rays: [.1, .06, .12],    cool: [.35, .33, .75],  dim: .5,  lamp: 1.3,  glow: 1.1,  lume: .45, sun: ['#8f6ad0', 0],   sky: ['#7f8be0', '#3f3570', 1.3],  bulb: 20 },
  { k: .82, warm: [.2, .5, 1.2],   power: 1.4, low: [.07, .058, .145],   high: [.125, .22, .54],  haze: [.014, .034, .1],   rays: [.06, .11, .22],    cool: [.2, .34, .75],   dim: .34, lamp: 1.5,  glow: 1.15, lume: .7, sun: ['#8fb4ff', 1.3], sky: ['#7690e2', '#3c3d72', 1.35], bulb: 22 },
  { k: 1,   warm: [.2, .5, 1.22],  power: 2.2, low: [.062, .06, .14],  high: [.1, .185, .48], haze: [.009, .024, .075], rays: [.09, .16, .32],    cool: [.17, .31, .68],  dim: .27, lamp: 1.6,  glow: 1.2,  lume: .8,  sun: ['#a5c4ff', 2.1], sky: ['#6f8fe0', '#3a3c70', 1.35], bulb: 23 }
].map(q => ({ ...q, sun: [new T.Color(q.sun[0]), q.sun[1]], sky: [new T.Color(q.sky[0]), new T.Color(q.sky[1]), q.sky[2]] }));

const NOON = [-.74, .57], MOON = new T.Vector3(-.36, .43, -1).normalize(), v3 = () => ({ value: new T.Vector3() });
// Залп рисуем дальше окна и ниже, чем просят: иначе он прячется за верхними планками. Свет идёт оттуда же
const DEEP = -45, low = y => 8.5 + (y - 12) * .5;
const spectrum = (h, out) => out.set(...[0, 2 / 3, 1 / 3].map(o => { const q = (h + o) % 1; return .035 + .965 * soft(.36, .13, min(q, 1 - q)); })); // чистые цвета: на рыжем дереве разбавленные выходят бурыми

export function makeHours(place, sunWay) {
  const golden = sunWay.clone(), list = n => Array.from({ length: n }, () => new T.Vector4(0, 0, 9, 0)), tints = n => Array.from({ length: n }, () => new T.Vector3());
  const uniforms = {
    warm: v3(), power: { value: 0 }, low: v3(), high: v3(), haze: v3(), rays: v3(), cool: v3(), dim: { value: 1 }, lampPower: { value: 1 }, glowPower: { value: 1 }, lume: { value: 0 },
    dusk: { value: 0 }, lift: { value: .039 }, sunset: v3(), moonWay: { value: MOON }, fires: { value: 0 }, fire: { value: list(FIRES) }, fireTint: { value: tints(FIRES) }, boom: { value: list(SIDE) }, boomTint: { value: tints(SIDE) }, blaze: v3()
  };
  const now = { sun: [new T.Color(), 0], sky: [new T.Color(), new T.Color(), 0], bulb: 0, dim: 1, ring: 0, jolt: 0, min: null }, flash = [], tint = new T.Vector3(), c = new T.Color();
  function step() {
    const time = place.time, k = min(1, max(0, time?.k ?? 0)); let i = 0; while (i < KEYS.length - 2 && k > KEYS[i + 1].k) i++; const a = KEYS[i], b = KEYS[i + 1], f = (k - a.k) / (b.k - a.k), U = uniforms;
    for (const n of ['warm', 'low', 'high', 'haze', 'rays', 'cool']) U[n].value.set(...a[n].map((v, j) => mix(v, b[n][j], f)));
    for (const [u, n] of [['power', 'power'], ['dim', 'dim'], ['lampPower', 'lamp'], ['glowPower', 'glow'], ['lume', 'lume']]) U[u].value = mix(a[n], b[n], f);
    now.sun[0].lerpColors(a.sun[0], b.sun[0], f); now.sun[1] = mix(a.sun[1], b.sun[1], f); for (const j of [0, 1]) now.sky[j].lerpColors(a.sky[j], b.sky[j], f); now.sky[2] = mix(a.sky[2], b.sky[2], f); now.bulb = mix(a.bulb, b.bulb, f); now.dim = U.dim.value; now.min = time?.min ?? null; now.ring = time?.ring ?? 0; now.jolt = time?.jolt ?? 0;
    // Солнце идёт вправо и вниз, за дома. После .6 на его месте в карте теней луна
    const s = min(1, k / .6), way = U.sunset.value.set(mix(NOON[0], -.34, s), mix(NOON[1], -.05, s ** .8), -1).normalize(); U.dusk.value = k; U.lift.value = .039 + .05 * soft(.1, .45, k) * soft(.75, .6, k);
    if (k === 0) sunWay.copy(golden); else sunWay.copy(k < .6 ? way : MOON); if (k > 0 && k < .6 && sunWay.y < .07) { sunWay.y = .07; sunWay.normalize(); }
    // Салют. Самый яркий залп встаёт на место луны и бросает настоящие тени, ещё два светят сквозь планки по расчёту
    const fire = time?.fire ?? []; U.fires.value = min(FIRES, fire.length); flash.length = 0; U.blaze.value.set(0, 0, 0);
    fire.slice(-FIRES).forEach((q, n) => { U.fire.value[n].set(q.x, low(q.y), q.t, q.r); spectrum(q.hue, U.fireTint.value[n]); const light = (.45 + .55 * q.r) * (min(1, q.t / .05) * exp(-q.t * 2.3) + .16 * soft(1.7, .7, q.t) * (.6 + .4 * sin(q.t * 47 + q.x))); flash.push([light, q, U.fireTint.value[n]]); });
    flash.sort((p, q) => q[0] - p[0]); const best = flash[0], dark = soft(.5, .8, k);
    if (best && best[0] * 9 * dark > U.power.value) { const [l, q, t] = best; sunWay.set(q.x, low(q.y) + 3, DEEP).normalize(); U.warm.value.copy(t); U.power.value = 9 * l * dark; U.rays.value.copy(t).multiplyScalar(.8 * l * dark); now.sun[0].setRGB(t.x, t.y, t.z, T.LinearSRGBColorSpace); now.sun[1] = 6 * l * dark; flash.shift(); } 
    for (let n = 0; n < SIDE; n++) { const q = flash[n], v = U.boom.value[n]; if (!q || q[0] * dark < .01) { v.set(0, 0, -1, 0); continue; } tint.set(q[1].x, low(q[1].y) + 3, DEEP).normalize(); v.set(tint.x, tint.y, tint.z, q[0] * dark); U.boomTint.value[n].copy(q[2]).multiplyScalar(5.5 * q[0] * dark); }
    if (best) { for (const [l, , t] of [best, ...flash]) U.blaze.value.addScaledVector(t, l * dark); const g = U.blaze.value; U.high.value.addScaledVector(g, .22); U.low.value.addScaledVector(g, .1); U.haze.value.addScaledVector(g, .03); now.sky[0].add(c.setRGB(g.x * .35, g.y * .35, g.z * .35, T.LinearSRGBColorSpace)); }
    return now;
  }
  step(); return { uniforms, step, now };
}

// Небо, которое видно, как только солнце двинулось: закат, луна, звёзды, дома с окнами и салют. Живёт в шейдере стола, в ветке неба
export const SKY = `
uniform vec3 warm, low, high, haze, rays, cool, sunset, moonWay, blaze;
uniform float power, dim, lampPower, glowPower, lume, dusk, lift;
uniform int fires;
uniform vec4 fire[${FIRES}], boom[${SIDE}];
uniform vec3 fireTint[${FIRES}], boomTint[${SIDE}];
float dice(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Свет залпа сквозь планки и рамы: где луч проходит окно, посчитано, без карты теней
float slats(vec3 p, vec3 d) {
  vec2 c = p.xy + d.xy * ((-23.3 - p.z) / min(-.05, d.z));
  float gap = c.y < 4.6 ? 1. : smoothstep(.5, .95, abs(fract((c.y - 5.44) / 3.65 + .5) - .5) * 3.65);
  float bar = smoothstep(.35, .6, abs(fract((c.x + 21.5) / 8.75 + .5) - .5) * 8.75);
  return gap * bar * smoothstep(1.2, 1.7, c.y) * smoothstep(3.2, 2.4, c.x) * smoothstep(-44., -43., c.x);
}
vec3 stars(vec2 s, float size) {
  vec2 id = floor(s), f = fract(s) - .5, at = vec2(dice(id), dice(id + 7.3)) - .5; float h = dice(id + 3.1), r = length(f - at * .7);
  float shine = step(.62, h) * (.35 + 2.4 * pow(h, 9.)) * (.72 + .28 * sin(time * (1.2 + 3. * h) + h * 90.));
  return mix(vec3(.66, .8, 1.), vec3(1., .85, .64), dice(id + 11.)) * shine * smoothstep(size, size * .25, r);
}
vec3 salute(vec2 p) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < fires; i++) {
    float t = fire[i].z, r = fire[i].w, grow = 1. - exp(-t * 2.7), R = (4.2 + 6.5 * r) * grow, fade = smoothstep(2.7, .7, t);
    vec2 q = p - fire[i].xy; q.y += .8 * t * t; float L = length(q); vec3 c = fireTint[i];
    sum += c * exp(-t * 3.4) * 1.1 * exp(-L * .13) + vec3(1., .93, .8) * exp(-t * 11.) * 4. * exp(-L * L * .22);
    if (L > R * 1.12 + 1.2) continue;
    for (int j = 0; j < 3; j++) {
      float n = 26. - 7. * float(j), a = atan(q.y, q.x) / 6.2831853 + dice(vec2(float(i) + r * 91., float(j))), id = floor(fract(a) * n), h = dice(vec2(id, float(j) * 7. + r * 53.));
      float reach = R * (1. - .3 * float(j)) * (.8 + .24 * h), off = (fract(a * n) - .5 + .5 * (h - .5)) * 6.2831853 / n * L;
      float head = exp(-(off * off + (L - reach) * (L - reach)) * 9.), tail = exp(-off * off * 26.) * smoothstep(reach * mix(.2, .8, min(1., t * .8)), reach, L) * step(L, reach);
      float crackle = mix(1., step(.45, dice(vec2(id + float(j) * 31., floor(time * 19.)))) * 1.7, smoothstep(.9, 1.6, t));
      sum += (mix(c, vec3(1., .8, .5), .6 * exp(-t * 2.5) + .12 * float(j)) * tail * .75 + (c * 1.3 + .1) * head) * fade * crackle;
    }
  }
  return sum;
}
vec3 evening(vec3 eye, vec3 ray, vec3 day) {
  vec2 s = ray.xy / max(.05, -ray.z); float up = s.y;
  float late = smoothstep(.3, .62, dusk), night = smoothstep(.55, .95, dusk), low_ = exp(-max(0., up + .04) * 7.);
  vec3 dawn = mix(mix(mix(vec3(1.5, .95, .7), vec3(.75, .3, .8), smoothstep(.15, .45, dusk)), vec3(4.2, 1.9, .36), low_), vec3(4., .85, .2), smoothstep(.2, .45, dusk) * low_);
  vec3 blue = mix(vec3(.05, .11, .42), vec3(1.25, .36, .42), low_ * low_ * .9), black = mix(vec3(.007, .016, .06), vec3(.05, .085, .24), low_);
  vec3 c = mix(mix(dawn, blue, late), black, night);
  float sunny = max(0., dot(ray, sunset)); c += mix(vec3(3.6, 1.9, .7), vec3(2.6, .5, .16), smoothstep(.1, .5, dusk)) * (pow(sunny, 60.) * .7 + smoothstep(.9988, .9992, sunny) * 3.) * (1. - late);
  float moonUp = smoothstep(.6, .85, dusk), m = dot(ray, moonWay); vec3 side = normalize(cross(moonWay, vec3(0., 1., 0.))), top = cross(side, moonWay); vec2 face = vec2(dot(ray, side), dot(ray, top)) / .062;
  float disc = smoothstep(1., .93, length(face)); c += stars(s * 15., .1) * night * (1. - disc) * 1.6 + stars(s * 33. + 5., .16) * night * (1. - disc) * .55;
  c = mix(c, vec3(1.5, 1.6, 1.62) * (.74 + .42 * (n(face * .12) + .5 * n(face * .31)) - .25), disc * moonUp) + vec3(.2, .34, .7) * (pow(max(0., m), 90.) * .55 + pow(max(0., m), 900.) * .5) * moonUp;
  if (fires > 0) c += salute((eye + ray * ((-45. - eye.z) / min(-.05, ray.z))).xy) * smoothstep(.45, .8, dusk) + blaze * .06;
  // Дома: дальний ряд бледнее, в окнах свет, к ночи горит больше
  for (int i = 0; i < 2; i++) {
    float w = i == 0 ? 15. : 9., x = s.x * w + float(i) * 3.7, id = floor(x), h = dice(vec2(id, float(i) + 2.)), roof = (i == 0 ? -.005 : -.075) + .075 * h;
    float fx = fract(x), gable = h > .5 ? .022 * (1. - abs(fx - .5) * 2.) : .014 * step(abs(fx - .2 - .5 * h), .06);
    float wall = smoothstep(.004, 0., up - roof - gable); vec2 g = vec2(fx * 5., (up + 1.) * 60.), cell = floor(g), q = fract(g); float on = step(1. - .3 * night - .14 * late, dice(cell + id * 17. + float(i) * 5.)) * step(.22, q.x) * step(q.x, .78) * step(.25, q.y) * step(q.y, .8) * step(up, roof - .008) * step(.06, fx) * step(fx, .94);
    vec3 dark = mix(mix(vec3(.62, .22, .22), vec3(.07, .05, .16), late), vec3(.008, .012, .035), night) * (i == 0 ? 1.7 : 1.) + blaze * (i == 0 ? .05 : .02);
    c = mix(c, dark + mix(vec3(2.6, 1.35, .42), vec3(1.1, 1.5, 2.), step(.86, dice(cell + 3.))) * on * smoothstep(.35, .7, dusk) * (.25 + .7 * dice(cell + 9.1)), wall);
  }
  return mix(day, c, smoothstep(0., .22, dusk));
}`;
