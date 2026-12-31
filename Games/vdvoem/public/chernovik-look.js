// Вид «Черновика»: бумажный мир, нарисованный карандашом. Вокруг дедов он раскрашен, дальше только набросок, а решённая страница остаётся цветной.
// Здесь один материал на всю карту, сборщик фигур и наклейки (рисунки и надписи из chernovik-risunki.webp). Пользуются им chernovik-vid.js и картинки всех идей.
import * as T from './lib/three.js';
import { AT, ZONES } from './chernovik-pravila.js';
import { PIC, SHEET } from './chernovik-risunki.js';

export const KIND = { plain: 0, paper: 1, ruled: 2, wood: 3, card: 4, dark: 5, desk: 6, glow: 7, crayon: 8 }; // plain: закрашено карандашом, paper: в клетку, ruled: в линейку, desk: большой лист внизу, glow: горит само, crayon: мелок, цветной и в наброске
export const BACK = '#dfd6c2'; // цвет листа вдали: в нём всё и тает
const V = (x = 0, y = 0, z = 0, w = 0) => new T.Vector4(x, y, z, w), color = c => new T.Color(c), vec = c => { const q = color(c); return new T.Vector3(q.r, q.g, q.b); };
// Общие числа: одни на все вещи карты. men: где деды (на самой карте, даже если дед сейчас в другом месте, см. inoe.js), painted: насколько раскрашена страница, frost: шар остановленного времени, back: из того, что рисуем, обратно в карту. night: темно ли в этой половине экрана, beam и ray: откуда светит фонарик и косинус края луча, куда и на сколько (ideya-fonar.js). dusk: вечер, film: где лампа фильмоскопа, lean: кто стоит в её луче (вбок, вперёд от лампы, половина ширины, где ноги) и high, какого он роста: за ним полоса тени (ideya-ten.js). lens: круг карманных часов на экране (x, y, радиус в половинах высоты) и какой день вокруг него: 1 вчера, 0 сегодня, внутри наоборот. wide: ширина экрана к высоте, own: пузырь вокруг самого смотрящего (x уже умножен на wide), в нём всегда его день, blank: где стоят сегодняшние великаны, вчера их теней ещё нет (ideya-vchera-vid.js)
export const U = { men: { value: [V(0, -99, 0, 0), V(0, -99, 0, 0)] }, painted: { value: new Array(ZONES).fill(0) }, frost: { value: V(0, 0, 0, 0) }, time: { value: 0 }, back: { value: new T.Matrix4() }, night: { value: 0 }, beam: { value: V(0, 0, 0, .95) }, ray: { value: V(0, 0, -1, 20) }, air: { value: vec(BACK) }, dusk: { value: 0 }, film: { value: new T.Vector3(0, .36, 0) }, lean: { value: [V(), V(), V(), V()] }, high: { value: [0, 0, 0, 0] }, lens: { value: V(0, 0, 0, 0) }, wide: { value: 1 }, deep: { value: 0 }, own: { value: V(0, 0, 0, 0) }, blank: { value: [V(0, 0, 0, 0), V(0, 0, 0, 0)] }, map: { value: null }, grit: { value: null } };
{ let seed = 4711; const g = U.grit.value = new T.DataTexture(Uint8Array.from({ length: 65536 }, () => (seed = seed * 16807 % 2147483647) % 65536 / 65535 * 255), 256, 256, T.RedFormat); g.wrapS = g.wrapT = T.RepeatWrapping; g.minFilter = g.magFilter = T.LinearFilter; g.needsUpdate = true; } // grit: случайные точки для шума
export const flock = []; // группы карты и всех идей: inoe.js крутит их, когда дед ходит по потолку

const VERT = `
attribute vec4 face, ink; attribute float zone; uniform mat4 back; uniform vec4 lens; uniform float wide; varying vec4 vFace, vInk; varying vec3 vAt, vN, vEye, vLens; varying float vZone, vDay;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vFace = face; vInk = ink; vDay = floor(zone / 100.); vZone = zone - vDay * 100.; vLens = vec3((gl_Position.x - lens.x * gl_Position.w) * wide, gl_Position.y - lens.y * gl_Position.w, gl_Position.w); vN = normalize(transformedNormal); vEye = -mvPosition.xyz; vAt = (back * modelMatrix * vec4(transformed, 1.)).xyz;
}`;
const HEAD = `
uniform sampler2D grit; uniform vec4 men[2], frost, beam, ray; uniform float night; uniform float painted[${ZONES}], time; uniform vec3 air, film; uniform float dusk, high[4]; uniform vec4 lean[4], lens, own, blank[2]; uniform float wide, deep; varying vec3 vAt, vN, vEye, vLens; varying float vZone, vDay;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
// Какой день в этой точке экрана: 1 вчера. Вещь со своим днём (зона плюс 100 вчера, плюс 200 сегодня) в чужом не рисуется, а вчера всё как на старой карточке, в цвет дали
float day() { vec2 p = vLens.xy / vLens.z; return lens.z > 0. && length(p) < lens.z && (own.z <= 0. || length(p + vec2(lens.x * wide, lens.y) - own.xy) > own.z) ? 1. - lens.w : lens.w; }
bool alien() { if (vDay < .5) return false; float d = day(); return (vDay < 1.5) != (d > .5) || d != lens.w && vLens.z < deep; } // deep: в круге часов вещи другого дня начинаются не ближе этого, иначе крона перед самой камерой закрывала бы весь круг
vec3 aged(vec3 c) { if (day() < .5) return c; const vec3 W = vec3(.3, .55, .15); float l = dot(c, W) / dot(air, W); return air * mix(vec3(1.25, .92, .66), vec3(1.), smoothstep(0., 1., l)) * pow(l, 1.18); }
// Шум из маленькой картинки со случайными точками: видеокарта смешивает четыре соседние сама, это в десять раз дешевле, чем считать
float noise(vec2 p) { vec2 f = fract(p); return texture2D(grit, (floor(p) + f * f * (3. - 2. * f) + .5) / 256.).r; }
// Линия толщиной 2w в клетках: вдали не рябит, а бледнеет
float ink(float d, float w) { float px = max(fwidth(d), 1e-5); return (1. - smoothstep(w, w + px * 1.25, abs(d))) * min(1., w * 2.4 / px); }
// Насколько здесь раскрашено: рядом с дедами и на решённых страницах
// Сколько света фонарика попало в эту точку
float inBeam() { if (night <= 0.) return 0.; vec3 d = vAt - beam.xyz; float l = length(d), c = dot(d / max(l, .01), ray.xyz); return smoothstep(beam.w, mix(beam.w, 1., .3), c) * (1. - smoothstep(ray.w * .86, ray.w, l)) * night; }
float dyed() { float near = 1e3; for (int i = 0; i < 2; i++) near = min(near, length((vAt - men[i].xyz) * vec3(1., .75, 1.)) - men[i].w); float done = painted[int(vZone + .5)], k = near - 8.5; if (done >= 1.) return 1.; if (night <= 0.) { if (k < -4.4) return 1.; if (done <= 0. && k > 4.4) return 0.; } /* шум нужен только у края краски */ float n = noise(vAt.xz * .8 + vAt.y * .6) * .65 + noise(vAt.xz * 2.7 - vAt.y) * .35; return max(max((1. - smoothstep(-.9, .9, k + (n - .5) * 7.)) * (1. - night), inBeam()), smoothstep(0., .22, done * 1.25 - n)); }
// Ночь: всё становится рисунком мелом по тёмному, а в луче просыпаются краски. flat_: цвет без теней, но с карандашными линиями
vec3 nightly(vec3 c, vec3 flat_) { if (night <= 0.) return c; float line = 1. - smoothstep(.10, .74, dot(flat_, vec3(.3, .55, .15))), lit = inBeam(); vec3 chalk = mix(vec3(.018, .024, .052), vec3(.30, .38, .62), line * line), warm = c * vec3(1.16, 1.02, .78); return mix(c, mix(chalk, warm, smoothstep(0., .8, lit)), night); }
vec3 lamp(vec3 n, out float dark) { float face = max(dot(n, directionalLights[0].direction), 0.), mask = face > .001 ? getShadowMask() : 0.; if (blank[0].w + blank[1].w > 0. && day() > .5) for (int i = 0; i < 2; i++) if (distance(vAt.xz, blank[i].xz) < blank[i].w) mask = 1.; float sun = mix(mask * face, .5, dusk); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float sky = .5 + .5 * dot(n, up); dark = 1. - smoothstep(.0, .62, sun); return mix(vec3(.66, .69, .79), vec3(1.), sky * .35 + .65 * (1. - dark)) * (.80 + .22 * sun); }
// Время стоит: всё внутри шара становится чертежом синей ручкой, по краю бежит белая черта
vec3 still(vec3 c) { if (frost.w <= 0.) return c; float d = distance(vAt, frost.xyz) - frost.w + (noise(vAt.xz * 1.6 + vAt.y) - .5) * 1.2, lum = dot(c, vec3(.3, .55, .15)); vec3 blue = mix(vec3(.035, .10, .36), vec3(.72, .82, .95), smoothstep(.03, .72, lum)); c = mix(c, blue, 1. - smoothstep(-.4, .1, d)); return mix(c, vec3(1.), (1. - smoothstep(.0, .5, abs(d))) * .8); }
// Вечер: всё синее, а куда достаёт фильмоскоп, там тепло. За каждым, кто стоит в луче, тянется полоса тени. glow: светится само
vec3 evening(vec3 c, float glow) { if (dusk <= 0. || glow > .5) return c; vec3 d = vAt - film; float t = -d.z, lit = 0.; if (t > .3) {
    lit = smoothstep(.42, .31, abs(d.x) / t) * smoothstep(.62, .5, d.y / t) * (.42 + .72 / (1. + t * t * .012)); for (int i = 0; i < 4; i++) { vec4 q = lean[i]; if (q.y < .3 || t < q.y + .02) continue; float k = t / q.y, side = abs(d.x - q.x * k), wide = q.z * k; lit *= 1. - (1. - smoothstep(wide * .7, wide * 1.15 + .06, side)) * smoothstep(-.12, .12, d.y - (q.w - film.y) * k) * step(d.y, (q.w + high[i] - film.y) * k); }
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); lit *= smoothstep(-.1, .5, dot(n, normalize((viewMatrix * vec4(-d, 0.)).xyz)) + .5 * max(0., dot(n, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)))); lit = max(lit, smoothstep(17., 29., t) * step(t, 29.3) * smoothstep(15., 10., abs(d.x)) * smoothstep(-3., -.2, vAt.y) * .34); } // у простыни светло от неё самой
  return mix(c, mix(c * vec3(.135, .165, .335), c * vec3(1.18, 1., .72), min(lit, 1.)), dusk); }
vec3 mist(vec3 c) { float dim = max(night, dusk); return mix(c, mix(air, mix(vec3(.0033, .0048, .0130), vec3(.0070, .0103, .0331), dusk), dim), smoothstep(mix(48., 26., dim), mix(150., 100., dim), length(vEye)) * mix(.96, 1., dim)); } // ночью тает в то же небо (NIGHT.back в ideya-fonar-vid.js), раньше и без остатка
`;
const FRAG = `varying vec4 vFace, vInk;\n${HEAD}
const vec3 LEAD = vec3(.042, .046, .068), LEAF = vec3(.855, .815, .70);
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec2 p = vFace.xy, size = vFace.zw; float kind = floor(vInk.a + .5), c = dyed(), far = length(vEye), dark; vec3 light = lamp(n, dark);
  float wob = 0., grain = .5, fine = 1. - smoothstep(30., 44., far); if (fine > 0.) { wob = (noise(p * 1.7 + vZone * 9.) - .5) * fine; grain = mix(.5, noise(p * 23.) * .5 + noise(p * 9. + 7.) * .5, fine); } // вдали дрожи и зерна не видно, не считаем
  vec3 leaf = LEAF * (.965 + .06 * grain), col = leaf;
  if (kind == 1. || kind == 6.) { // лист в клетку: клетка тетради это одна клетка игры
    vec2 g = abs(fract(p + .5) - .5); float l = max(ink(g.x, .016), ink(g.y, .016)); col = mix(col, vec3(.29, .46, .70), l * (kind == 6. ? .42 : .55)); if (kind == 1.) col = mix(col, vec3(.72, .16, .18), ink(p.x - 1., .024) * .6);
  } else if (kind == 2.) { float g = abs(fract(p.y + .5) - .5); col = mix(col, vec3(.29, .46, .70), ink(g, .018) * .6); col = mix(col, vec3(.72, .16, .18), ink(p.x - 1.4, .024) * .6); }
  else if (c > .004 || kind > 6.5) { // ещё не раскрашено: одна бумага
    float wax = .5; if (fine > 0. && kind != 4.) wax = mix(.5, noise(vec2(p.x + p.y, (p.x - p.y) * 7.) * 2.1) * .6 + noise(vec2(p.x + p.y, (p.x - p.y) * 9.) * 5.3) * .4, fine); vec3 dye = vInk.rgb;
    if (kind == 3.) dye *= .86 + .2 * noise(vec2(p.x * .35, p.y * 5.)) + .06 * wax; else if (kind == 4.) dye *= .93 + .1 * grain; else dye = mix(dye, leaf, smoothstep(.42, .95, wax) * (kind == 5. ? .10 : .34));
    col = mix(leaf, dye, kind > 6.5 ? 1. : c * .97);
  }
  // Тень штрихом: чем темнее, тем гуще
  float hatch = ink(fract((p.x * .8 + p.y) * 2.6 + wob * .5) - .5, .085) * .55 + ink(fract((p.x - p.y * .7) * 2.2 + wob * .5) - .5, .07) * .35 * smoothstep(.55, 1., dark); hatch *= dark * (1. - smoothstep(16., 34., far)); // fwidth внутри if запрещён, а сами линии дешёвые
  vec3 flat_ = col; if (kind != 7.) { col *= light; col = mix(col, LEAD * 2.2, hatch * mix(.42, .20, c)); }
  // Края карандашом: в наброске жирнее и вторым разом мимо
  if (size.x > 0.) { vec2 e = min(p, size - p); float d = min(e.x, e.y), line = ink(d + wob * .035, .032), again = ink(d - .10 - wob * .16, .014) * (1. - c) * (1. - smoothstep(14., 30., far)); if (size.y < .9 && size.x < .9) again = 0.; float edge = max(line * mix(.86, .66, c), again * .5); col = mix(col, LEAD, edge); flat_ = mix(flat_, LEAD, edge); }
  else { float rim = 1. - abs(dot(n, normalize(vEye))); float edge = smoothstep(.70, .86, rim + wob * .05) * mix(.8, .5, c); col = mix(col, LEAD, edge); flat_ = mix(flat_, LEAD, edge); }
  gl_FragColor = vec4(aged(mist(evening(nightly(still(col), flat_), step(6.5, kind) * step(kind, 7.5)))), 1.);
  #include <colorspace_fragment>
}`;
// Наклейки: надписи и рисунки. Лежат поверх бумаги, тень на них падает та же
const DECAL_V = VERT.replace('attribute vec4 face, ink;', 'attribute vec4 ink;').replace('varying vec4 vFace, vInk;', 'varying vec4 vInk; varying vec2 vUv;').replace('vFace = face;', 'vUv = uv;');
const DECAL_F = `uniform sampler2D map; varying vec4 vInk; varying vec2 vUv;\n${HEAD}
void main() { vec4 t = texture2D(map, vUv); if (t.a < .01 || alien()) discard; vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); float dark, c = dyed(), melt = step(vInk.a, -1.); vec3 light = lamp(n, dark), flat_ = mix(vec3(dot(t.rgb, vec3(.3, .5, .2))) * vec3(.9, .95, 1.1), t.rgb, min(1., max(c, vInk.a + 4. * melt))) * vInk.rgb; gl_FragColor = vec4(aged(mist(evening(nightly(still(flat_ * mix(light, vec3(1.), step(1.5, vInk.a))), flat_), step(1.5, vInk.a)))), t.a * (1. - smoothstep(70., 150., length(vEye)) * .8) * mix(1., smoothstep(5., 12., length(vEye)), melt)); // melt: у самого объектива тает, чтобы не закрыть экран
  #include <colorspace_fragment>
}`;

const lit = (vertexShader, fragmentShader, more = {}) => { const m = new T.ShaderMaterial({ vertexShader, fragmentShader, lights: true, uniforms: T.UniformsUtils.clone(T.UniformsLib.lights), shadowSide: T.FrontSide, ...more }); Object.assign(m.uniforms, U); return m; };
let inkM = null, bothM = null, pictM = null, daysM = null;
// days: у вещей этого материала свой день. Отдельный он потому, что discard лишает видеокарту права не рисовать закрытое, а бумаги на карте много
export const days = () => daysM ??= lit(VERT, FRAG.replace('void main() {', 'void main() { if (alien()) discard;'), { side: T.DoubleSide, shadowSide: T.DoubleSide });
export const pen = () => inkM ??= lit(VERT, FRAG), both = () => bothM ??= lit(VERT, FRAG, { side: T.DoubleSide, shadowSide: T.DoubleSide }), decal = () => pictM ??= lit(DECAL_V, DECAL_F, { transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/* ---------- сборщик ---------- */
// Копит фигуры и отдаёт одну сетку: сколько бы вещей ни было, для видеокарты это одна. Числа в клетках игры, x от середины карты, z вглубь (на экране она со знаком минус)
export function heap() {
  const P = [], N = [], F = [], C = [], Z = [], I = [], tint = new T.Color(); let zone = 0;
  const vert = (p, n, f, kind) => { P.push(p[0], p[1], -p[2]); N.push(n[0], n[1], -n[2]); F.push(...f); C.push(tint.r, tint.g, tint.b, kind); Z.push(zone); return P.length / 3 - 1; };
  const quad = (a, b, c, d, n, f, kind) => { const i = [a, b, c, d].map((p, k) => vert(p, n, [f[k][0], f[k][1], f[4][0], f[4][1]], kind)), e = [0, 1, 2].map(k => b[k] - a[k]), g = [0, 1, 2].map(k => d[k] - a[k]), up = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2]; I.push(...(up < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(k => i[k])); }; // z отражён, поэтому обход наоборот
  const H = {
    set(c = '#ffffff', z = 0) { tint.set(c); zone = z; return H; },
    // kinds: вид верха, если он другой. off: чего не рисовать ('d' низ)
    box(x0, x1, y0, y1, z0, z1, kind = 0, { top = kind, off = 'd' } = {}) {
      const w = x1 - x0, h = y1 - y0, d = z1 - z0; quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d], [w, d]], top); if (!off.includes('d')) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [[0, 0], [w, 0], [w, d], [0, d], [w, d]], top);
      for (const [z, n] of [[z0, -1], [z1, 1]]) quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, n], [[0, 0], [w, 0], [w, h], [0, h], [w, h]], kind); for (const [x, n] of [[x0, -1], [x1, 1]]) quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [n, 0, 0], [[0, 0], [d, 0], [d, h], [0, h], [d, h]], kind); return H; },
    // Столбик: гранёный карандаш (n = 6) или круглый. axis: вдоль чего стоит. r1: другой радиус наверху (заточка)
    post(x, y0, y1, z, r, n = 6, kind = 0, { r1 = r, axis = 'y', cap = kind, smooth = n > 8, turn = 0, off = '' } = {}) {
      const put = (a, b, c) => axis === 'y' ? [a, b, c] : axis === 'x' ? [b, a, c] : [a, c, b], at = (a, y, R) => put(...(axis === 'y' ? [x + Math.cos(a) * R, y, z + Math.sin(a) * R] : axis === 'x' ? [Math.cos(a) * R + z, y, Math.sin(a) * R + x] : [x + Math.cos(a) * R, y, z + Math.sin(a) * R])), h = y1 - y0, side = 2 * r * Math.sin(Math.PI / n), slope = (r - r1) / h;
      for (let i = 0; i < n; i++) { const a = turn + i / n * Math.PI * 2, b = turn + (i + 1) / n * Math.PI * 2, m = (a + b) / 2, nor = q => { const l = Math.hypot(1, slope); return put(...(axis === 'x' ? [Math.cos(q) / l, slope / l, Math.sin(q) / l] : [Math.cos(q) / l, slope / l, Math.sin(q) / l])); };
        const A = at(a, y0, r), B = at(b, y0, r), Q = at(b, y1, r1), D = at(a, y1, r1), base = P.length / 3, f = smooth ? [[side * i + 40, 0], [side * (i + 1) + 40, 0], [side * (i + 1) + 40, h], [side * i + 40, h], [999, h]] : [[0, 0], [side, 0], [side, h], [0, h], [side, h]]; quad(A, B, Q, D, nor(m), f, kind); if (smooth) [a, b, b, a].forEach((q, k) => { const v = nor(q); N.splice((base + k) * 3, 3, v[0], v[1], -v[2]); }); }
      for (const [y, R, s] of [[y1, r1, 1], [y0, r, -1]]) if (R > .01 && !off.includes(s > 0 ? 'u' : 'd')) { const nn = put(0, s, 0), mid = vert(put(...(axis === 'y' ? [x, y, z] : axis === 'x' ? [z, y, x] : [x, y, z])), nn, [R, 500, 1000, 1000], cap), ring = []; for (let i = 0; i <= n; i++) ring.push(vert(at(turn + i / n * Math.PI * 2, y, R), nn, [0, 500, 1000, 1000], cap)); const flip = (axis !== 'y') !== (s > 0); for (let i = 0; i < n; i++) I.push(...(flip ? [mid, ring[i], ring[i + 1]] : [mid, ring[i + 1], ring[i]])); } return H; },
    // Шар или капля: контур у него по силуэту
    ball(x, y, z, r, kind = 0, { sy = 1, drop = 0, n = 20 } = {}) { const m = n >> 1, base = P.length / 3; for (let j = 0; j <= m; j++) { const a = j / m * Math.PI, s = Math.sin(a), k = Math.cos(a), pull = drop && k > 0 ? 1 + drop * k * k * k : 1, thin = drop && k > 0 ? 1 - .55 * k * k : 1; for (let i = 0; i <= n; i++) { const b = i / n * Math.PI * 2; vert([x + Math.cos(b) * s * r * thin, y + k * r * sy * pull, z + Math.sin(b) * s * r * thin], [Math.cos(b) * s, k, Math.sin(b) * s], [i / n * 6.28 * r, a * r, 0, 0], kind); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } return H; }, // z отражён, поэтому обход наоборот: иначе видна изнанка дальней стенки, а не сам шар
    // Нитка или проволока по точкам
    cord(points, r = .05, kind = 5, n = 6) { const L = points.length, base = P.length / 3; let len = 0; for (let i = 0; i < L; i++) { const a = points[Math.max(0, i - 1)], b = points[Math.min(L - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map(v => v / l), ref = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]], ul = Math.hypot(...u), U_ = u.map(v => v / ul), W = [t[1] * U_[2] - t[2] * U_[1], t[2] * U_[0] - t[0] * U_[2], t[0] * U_[1] - t[1] * U_[0]]; if (i) len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]); for (let k = 0; k <= n; k++) { const q = k / n * Math.PI * 2, v = [0, 1, 2].map(e => U_[e] * Math.cos(q) + W[e] * Math.sin(q)); vert(points[i].map((c, e) => c + v[e] * r), v, [len, 500, 1000, 1000], kind); } } for (let i = 0; i < L - 1; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } return H; },
    // Обруч или его кусок, стоит лицом к тебе: R радиус, r толщина, a0..a1 от правого края против часовой
    ring(x, y, z, R, r, kind = 0, { a0 = 0, a1 = Math.PI * 2, n = 48, m = 10 } = {}) { const base = P.length / 3; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= m; j++) { const b = j / m * Math.PI * 2, k = Math.cos(b), q = Math.sin(b); vert([x + c * (R + r * k), y + s * (R + r * k), z + r * q], [c * k, s * k, q], [a * R + 40, b * r, 0, 0], kind); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } return H; },
    get empty() { return !I.length; },
    geometry() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['face', F, 4], ['ink', C, 4], ['zone', Z, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(I); return g; },
    mesh(material = pen(), { cast = true, receive = true } = {}) { const m = new T.Mesh(H.geometry(), material); m.castShadow = cast; m.receiveShadow = receive; return m; },
  };
  return H;
}
// Наклейки одной сеткой. flat: лежит на полу и читается, когда бежишь вперёд. wall: стоит лицом к тебе. pic: имя из chernovik-risunki.js, w: ширина в клетках, tint: цвет, own: держит цвет и в наброске, own 2: ещё и светится вечером, melt: тает у самого объектива
export function stickers() {
  const P = [], N = [], uv = [], C = [], Z = [], I = [], tint = new T.Color(), S = {
    put(pic, { at: [x, y, z], w, h = null, up = false, turn = 0, tint: c = '#ffffff', zone = 0, own = 0, flip = false, melt = false }) {
      const r = PIC[pic]; if (!r) { console.warn('механика: нет рисунка', pic); return S; } const H = h ?? w * r[3] / r[2], base = P.length / 3, s = Math.sin(turn), k = Math.cos(turn), e = [[-w / 2, 0], [w / 2, 0], [w / 2, H], [-w / 2, H]]; tint.set(c);
      e.forEach(([a, b], i) => { const q = up ? [a * k, b, -a * s] : [a * k + (b - H / 2) * s, 0, -a * s + (b - H / 2) * k]; P.push(x + q[0], y + q[1], -(z + q[2])); N.push(...(up ? [-s, 0, k] : [0, 1, 0])); uv.push((r[0] + (flip !== (i === 1 || i === 2) ? r[2] : 0)) / SHEET[0], 1 - (r[1] + (i > 1 ? 0 : r[3])) / SHEET[1]); C.push(tint.r, tint.g, tint.b, melt ? own - 4 : own); Z.push(zone); }); I.push(base, base + 1, base + 2, base, base + 2, base + 3); return S;
    },
    get empty() { return !I.length; },
    mesh() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', uv, 2], ['ink', C, 4], ['zone', Z, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(I); const m = new T.Mesh(g, decal()); m.receiveShadow = true; m.renderOrder = 1; return m; },
  };
  return S;
}
// Группа идеи стоит в середине карты: внутри неё x считают от середины
export function stand(group) { group.position.set(AT, 0, 0); flock.push(group); return group; }
let wait = null; export const loadPictures = () => wait ??= new Promise(done => { if (typeof document === 'undefined') return done(); const t = new T.TextureLoader().load('chernovik-risunki.webp', () => done(), undefined, () => { console.error('механика: рисунки «Черновика» не загрузились'); done(); }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; U.map.value = t; });
