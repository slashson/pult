// Свет «Погреба». Всё неподвижное посчитано заранее (tools/pogreb-svet.mjs): карта полки с пятнами от банок и объём, где в каждой клетке воздуха записан цвет света.
// Поэтому лучи в пыли, пятна на полке, отсветы на чесноке и сама пыль одного цвета в одном месте. Тени дедов живые: из общей карты теней солнца.
// Воздух считает pogreb-vozduh.js, банки pogreb-banki.js.
import * as T from './lib/three.js';
import { SUN, POLE, OKNO, ROOF, SCREEN, GEM, GRAIN, SHOT, LACE } from './pogreb.js';
import { VIEW, pictures } from './pogreb-okno.js';

export const KIND = { plain: 0, wood: 1, pole: 2, wall: 3, garlic: 4, onion: 5, tin: 6, sky: 7, cork: 8, paper: 9, plank: 10, cloth: 11, screen: 12, potato: 13, twine: 14, wax: 15, chilli: 16, leaf: 17, lace: 18, gem: 19, snow: 20, print: 21, gingham: 22, toy: 23, wound: 24, post: 25, rail: 26, sash: 27, yard: 28, lid: 29 };
export const sunWay = new T.Vector3(SUN[0], SUN[1], -SUN[2]).normalize();
export const FOG = { w: 160, h: 90, d: 48, cx: 8, cy: 6, near: 1.2, far: 95 }; // воздух перед камерой: 48 слоёв по 160×90 на одном листе
export const PUFFS = 8, MELTS = 8;
export const f = x => { const s = String(+x.toFixed(5)); return s.includes('.') || s.includes('e') ? s : s + '.'; };

export async function loadLight(url = new URL('./pogreb-svet.bin', import.meta.url)) {
  const [buf, pics] = await Promise.all([fetch(url).then(r => r.arrayBuffer()), pictures()]), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 4 + n; const take = (K, len) => { const a = new K(buf, at, len); at += len * K.BYTES_PER_ELEMENT; return a; }, { D, A } = head, [w, h] = head.floor;
  const cube = (K, b, type) => { const t = new T.Data3DTexture(take(K, b.nx * b.ny * b.nz * 4), b.nx, b.ny, b.nz); Object.assign(t, { format: T.RGBAFormat, type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1, needsUpdate: true }); return t; };
  const direct = cube(Uint16Array, D, T.HalfFloatType), amb = cube(Uint16Array, A, T.HalfFloatType), pole = new T.DataTexture(take(Uint8Array, w * h * 4), w, h, T.RGBAFormat, T.UnsignedByteType); Object.assign(pole, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return { ...pics, pole, direct, amb, way: cube(Uint8Array, A, T.UnsignedByteType), D, A };
}
function grain() { const t = new T.DataTexture(GRAIN, 128, 128, T.RedFormat); Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, needsUpdate: true }); return t; }
// Общая часть всех шейдеров места. Точка p от центра места, в координатах Three
export const COMMON = `
uniform vec3 origin, sun, gem; uniform float time, gain, dawn, cloud, gemTurn; uniform vec4 quake, melts[${MELTS}];
uniform sampler2D grain, poleMap, twigMap, viewMap, fernMap, frostMap;
uniform highp sampler3D airMap, ambMap, wayMap;
const vec3 SUNLIGHT = vec3(4.1, 2.95, 1.70);
float juice(vec3 c) { float m = max(c.r, max(c.g, c.b)), l = min(c.r, min(c.g, c.b)); return (m - l) / max(m, 1e-4); } // 0 белый свет, 1 цветной
const float XW = ${f(OKNO.x)}, ZW = ${f(OKNO.z)}, TOP = ${f(OKNO.top)}, SILL = ${f(OKNO.sill)};
float n2(vec2 p) { return texture2D(grain, p).x; }
#ifdef SUN_MAP
uniform highp sampler2DShadow depthSun; uniform mat4 toSun;
float dedShade(vec3 p) { vec3 q = (toSun * vec4(p + origin, 1.)).xyz; float edge = max(abs(q.x - .5), abs(q.y - .5)); return mix(texture(depthSun, q), 1., smoothstep(.46, .5, edge)); }
// Та же тень с мягким краем: четыре точки рядом. За краем карты теней её нет, там и не ищем
float dedSoft(vec3 p) { vec3 q = (toSun * vec4(p + origin, 1.)).xyz; float edge = max(abs(q.x - .5), abs(q.y - .5)); if (edge > .5) return 1.; vec3 a = mat3(toSun) * vec3(.05, 0., .02), b = mat3(toSun) * vec3(-.02, 0., .05); return mix((texture(depthSun, q + a) + texture(depthSun, q - a) + texture(depthSun, q + b) + texture(depthSun, q - b)) * .25, 1., smoothstep(.46, .5, edge)); }
#else
float dedShade(vec3 p) { return 1.; }
float dedSoft(vec3 p) { return 1.; }
#endif
vec3 game(vec3 p) { return vec3(p.x, p.y, -p.z); }
// Солнце выходит из-за тучи: свет бежит вдоль окна от дальнего края к ближнему, банка за банкой. cloud: лёгкая дымка на солнце, дышит
const vec3 COLD = vec3(.66, .86, 1.30); // пока солнце за тучей: рассеянный свет холодный, зимний
float woke(vec3 p) { float w = -p.z + (XW - p.x) * ${f(SUN[2] / SUN[0])}; return cloud * smoothstep(dawn - 9., dawn + 9., w); }
// Ветки за окном
const vec3 SIDE = normalize(vec3(-SUNZ, 0., SUNX)), OVER = cross(vec3(SUNX, SUNY, SUNZ), SIDE);
float twig(vec3 p) { vec2 q = vec2(dot(p, SIDE), dot(p, OVER)) * .0205; q += .0050 * vec2(sin(time * .53 + q.y * 9.), sin(time * .41 + q.x * 7.)); return mix(1., texture2D(twigMap, q).x, mix(.58, .90, smoothstep(20., 34., -p.z))); }
// Прямой свет в точке воздуха, уже цветной
vec3 beam(vec3 p) { vec3 g = game(p); return texture(airMap, vec3((g.x - AIR_X0) / AIR_W, g.y / AIR_H, (g.z - AIR_Z0) / AIR_L)).rgb * max(smoothstep(AIR_H + 6., AIR_H - .5, g.y), smoothstep(29., 33., g.z)) * woke(p); } // над верхней полкой темно, а у окна солнце до самого верха
// Отражённый: сколько его и откуда он больше
vec3 soft(vec3 p, vec3 N) { vec3 g = game(p), u = vec3((g.x - AMB_X0) / AMB_W, g.y / AMB_H, (g.z - AMB_Z0) / AMB_L); vec3 w = texture(wayMap, u).xyz * 2. - 1.; w.z = -w.z; vec3 a = texture(ambMap, u).rgb; return a * pow(max(dot(a, vec3(.3, .5, .2)), .004) / .12, -.36) * max(.09, .25 + .5 * dot(w, N)) * mix(COLD, vec3(1.), woke(p)); } // тёмные углы светлее, чем посчитано: глаза привыкают, пол не глотает тени. То же для дедов в pogreb-vid.js
vec3 around(vec3 p) { vec3 g = game(p); return texture(ambMap, vec3((g.x - AMB_X0) / AMB_W, g.y / AMB_H, (g.z - AMB_Z0) / AMB_L)).rgb * mix(COLD * .85, vec3(1.), woke(p)); }
// Пятна на полке. От удара вниз сироп в банках вздрагивает, и пятна дрожат кругами; у огурцов свет играет, как под водой
vec3 poleLight(vec2 p) {
  vec2 q = p; float r = length(p - quake.xy); if (quake.z < 3.) q += (p - quake.xy) / max(r, .5) * sin(r * 2.1 - quake.z * 13.) * exp(-quake.z * 1.7) * smoothstep(quake.z * 15. + 2., quake.z * 15. - 3., r) * quake.w * .42;
  float wet = smoothstep(9., 4., -p.y) * smoothstep(-14., -6., -p.y) * .0 + smoothstep(-9., -3., -p.y) * smoothstep(17., 10., -p.y); q += wet * .11 * vec2(sin(p.y * 2.3 + time * 1.1) + sin(p.x * 3.1 - time * .8), cos(p.x * 2.7 + time * .9));
  vec3 c = texture2D(poleMap, vec2((q.x - POLE_X0) / POLE_W, (-q.y - POLE_Z0) / POLE_L)).rgb; c = c * c * 6.; if (wet > 0.) { float a = sin(q.x * 2.1 + time * .7 + 2. * sin(q.y * 1.3 + time * .4)), b = sin(q.y * 2.4 - time * .6 + 2. * sin(q.x * 1.6 - time * .5)); c *= 1. + wet * (.75 * pow(1. - abs(a * .5 + b * .5), 5.) - .16); }
  return c * woke(vec3(p.x, 0., p.y));
}
// Хрусталик на нитке раскидывает по стенам и полке радужные зайчики
vec3 rainbow(vec3 p) {
  vec3 v = p - gem; float d = length(v); vec3 u = v / d; float lat = asin(clamp(u.y, -1., 1.)) / .21, row = floor(lat), y = fract(lat) - .5, n = max(3., floor(cos((row + .5) * .21) * 15.)), lon = (atan(u.z, u.x) + gemTurn * (mod(row, 2.) < 1. ? 1. : .86)) / 6.28318 * n + row * .37, col = floor(lon), x = fract(lon) - .5; col = mod(col, n);
  float a = n2(vec2(col * 7.3 + row * 3.1 + .5, row * 11.7 + .5) / 128.), b = n2(vec2(col * 3.7 + 40.5, row * 5.3 + col + 9.5) / 128.); y += (a - .5) * .36; x += (b - .5) * .42; float w = exp(-x * x * 95. / (.5 + b)); vec3 c = exp(-pow(vec3(y - .105, y, y + .105) * vec3(9.5), vec3(2.))) * w * step(.34, a); return c * (30. / (d * d + 14.)) * smoothstep(34., 20., d) * cloud * smoothstep(dawn - 9., dawn + 9., 24.);
}

// За окном: снег идёт крупными размытыми хлопьями, за ним небо, кусты и солнце
float flakes(vec2 q, float s, float fall) { q = q * s + vec2(.3 * sin(time * .21 + q.y * 3.), time * fall); vec2 id = floor(q), u = fract(q) - .5; float a = n2((id + .5) / 128.), b = n2((id + vec2(37.5, 11.5)) / 128.); u += (vec2(a, b) - .5) * .55; float r = .10 + .16 * b; return smoothstep(r, r * .72, length(u)) * step(.42, a) * (.35 + .65 * b); }
vec3 outdoors(vec3 d, float blur) {
  float az = atan(d.x, -d.z); vec2 uv = clamp(vec2((az - ${f(VIEW.a0)}) / ${f(VIEW.a1 - VIEW.a0)}, (d.y - ${f(VIEW.y0)}) / ${f(VIEW.y1 - VIEW.y0)}), vec2(.004), vec2(.996)); vec3 c = textureLod(viewMap, uv, blur).rgb; float s = max(0., dot(d, sun)); c = c * (.35 + .75 * c) * (.72 + .5 * cloud) + vec3(1., .70, .36) * (.16 * pow(s, 5.) + 1.0 * pow(s, 40.)) * cloud + vec3(1., .86, .6) * 14. * smoothstep(.9965, .9988, s) * cloud; if (blur > 0.) return c;
  return c + vec3(1., .93, .84) * (flakes(vec2(az, d.y), 9., .16) * .30 + flakes(vec2(az + 2., d.y), 15., .22) * .22) * (.6 + 1.6 * pow(s, 4.));
}
float bars(float a, float y) { float u = mod(a, 17.), k = smoothstep(.9, -.5, u - 1.1) + smoothstep(16.5, 17.6, u); k = max(k * .9, smoothstep(1.3, .1, abs(y - 21.))); return clamp(max(k, max(step(y, SILL), step(TOP, y))), 0., 1.); }
// Изморозь по краям стекла, та же, что в расчёте света (frost в pogreb.js)
float frost(float a, float y) { float u = mod(a - 1.1, 17.), low = 1. - clamp((y - 1.) / 13., 0., 1.), e = min(min(u, 15.9 - u), y - SILL), n = n2(vec2(a, y) * .021) * .6 + n2(vec2(a + y, y - a) * .083) * .4; return smoothstep(0., 1., clamp((e - 9. * (n - .30) * (.55 + low) - 1.2) / -1.6, 0., 1.)); }
// Где на стекло подышали: 1 чисто. rim: мокрый ободок вокруг
float thaw(float a, float y, float side, float rough, out float rim) { float k = 0.; rim = 0.; for (int i = 0; i < ${MELTS}; i++) { vec4 m = melts[i]; if (m.z <= 0. || m.w != side) continue; float r = length(vec2(a - m.x, (y - m.y) * .92)) + (rough - .5) * .55, R = 1.75 * sqrt(m.z); k = max(k, smoothstep(R, R - .55, r)); rim = max(rim, smoothstep(.34, .0, abs(r - R + .12)) * smoothstep(0., .3, m.z)); } return k; }
vec3 pane(vec3 p, vec3 d) {
  // Перья растут от рамы. reach: докуда дотянулся лёд, край у него сам из перьев, внизу стекла льда больше
  bool side = p.x > XW - .3; float a = side ? -p.z : p.x, s = max(0., dot(d, sun)), rim; vec2 at = vec2((a - 1.1) / 17., (p.y - 1.) / 20.); if (mod(floor((a - .55) / 17.) + (side ? 1. : 0.), 2.) > .5) at.x = .935 - at.x; /* соседние стёкла разные, стык за серединой столба */ float fern = texture2D(fernMap, at).x, grown = texture2D(frostMap, at).x, edge0 = .50 + .42 * (n2(vec2(a, p.y) * .0135 + .2) - .5) - .16 * smoothstep(9., 1., mod(p.y - 1., 20.)), clean = thaw(a, p.y, side ? 1. : 0., grown, rim);
  float edge = smoothstep(edge0, edge0 + .05, grown) * mix(.62, 1., smoothstep(edge0, edge0 + .34, grown)) * (1. - clean); vec3 c = outdoors(d, 0.) * (1. - .10 * clean) + vec3(1., .9, .75) * rim * .16 * (.5 + pow(s, 3.)) * cloud;
  vec3 ice = (vec3(.30, .43, .74) + vec3(.44, .47, .44) * fern + vec3(.10) * n2(vec2(a, p.y) * .11)) * (.62 + .5 * cloud) + vec3(1., .66, .32) * (.55 * pow(s, 3.) + 1.5 * pow(s, 14.)) * (.35 + .85 * fern) * cloud;
  return mix(c, ice, edge * .93) * (.45 + .55 * smoothstep(dawn - 12., dawn + 12., side ? -p.z : 46.));
}
// То же окно, но в глубине сиропа и в отражении: без мелких узоров, иначе в банке рябит
vec3 paneSoft(vec3 p, vec3 d) { bool side = p.x > XW - .3; float s = max(0., dot(d, sun)); vec3 c = outdoors(d, 4.5), ice = vec3(.50, .62, .86) * (.62 + .5 * cloud) + vec3(1., .66, .32) * (.5 * pow(s, 3.) + 1.1 * pow(s, 14.)) * cloud; return mix(c, ice, .30 + .45 * smoothstep(9., 1., p.y)) * (.45 + .55 * smoothstep(dawn - 12., dawn + 12., side ? -p.z : 46.)); }
// Что видно из точки p в сторону d, если смотреть сквозь банку или в отражении
vec3 env(vec3 p, vec3 d) {
  vec3 c, q; float tx = d.x > 0. ? (XW - p.x) / d.x : 1e4, tz = d.z < 0. ? (-ZW - p.z) / d.z : 1e4, t = min(tx, tz), ty = d.y < 0. ? -p.y / d.y : 1e4; q = p + d * min(t, 200.);
  if (ty < t && ty < 90.) { q = p + d * ty; c = vec3(.60, .52, .42) * (poleLight(q.xz) * SUNLIGHT * .5 + around(q + vec3(0., .6, 0.)) * 1.2); c = mix(c, vec3(.30, .30, .33), smoothstep(6., 40., ty) * .5); if (q.x > 14.) c = vec3(.4, .36, .33); }
  else if (t < 1e3 && q.y < TOP) { float tu = d.y > 0. ? (${f(ROOF.y0)} - p.y) / d.y : 1e4; vec3 u = p + d * tu; if (tu > 0. && tu < t && u.x < ${f(ROOF.x1)} && -u.z < ${f(ROOF.z1)}) c = vec3(.30, .22, .16) * around(u - vec3(0., .5, 0.)) * 1.6; else { bool side = tx < tz; c = mix(paneSoft(q, d), vec3(.20, .17, .145), bars(side ? -q.z : q.x, q.y)); } }
  else { vec3 w = p + d * 12.; c = vec3(.42, .37, .32) * around(clamp(w, vec3(-15., .5, -44.), vec3(14., 18., 44.))) * .9; }
  return c;
}
`;
// Дымка до точки: её уже посчитал pogreb-vozduh.js, здесь только прочитать. seen: место точки на экране (gl_Position). И проявка снимка
export const AIR = `
uniform sampler2D fogMap; uniform float white; varying vec4 seen;
vec4 fogTile(float k, vec2 at) { return texture2D(fogMap, (vec2(mod(k, ${f(FOG.cx)}), floor(k / ${f(FOG.cx)})) * vec2(${f(FOG.w)}, ${f(FOG.h)}) + at) / vec2(${f(FOG.w * FOG.cx)}, ${f(FOG.h * FOG.cy)})); }
vec3 air(vec3 color) { float c = ${f(FOG.d / Math.log(FOG.far / FOG.near))} * log(max(seen.w, ${f(FOG.near)}) / ${f(FOG.near)}) - 1., k = floor(c), t = c - k; vec2 at = clamp((seen.xy / seen.w * .5 + .5) * vec2(${f(FOG.w)}, ${f(FOG.h)}), vec2(.5), vec2(${f(FOG.w - .5)}, ${f(FOG.h - .5)}));
  vec4 a = k < 0. ? vec4(0., 0., 0., 1.) : fogTile(min(k, ${f(FOG.d - 1)}), at), b = fogTile(min(max(k + 1., 0.), ${f(FOG.d - 1)}), at), v = mix(a, b, t); return color * v.a + v.rgb; }
// white: из распахнутой форточки заливает светом. Сначала тонет то, что и так светлое, потом всё
vec3 film(vec3 c) { c = max(vec3(0.), c) * gain * (1. + 14. * white * white * white) + 2.5 * white * white * white * white * white; float l = dot(c, vec3(.3, .55, .15)); c = max(vec3(0.), mix(vec3(l), c, 1.03)); c += max(0., max(c.r, max(c.g, c.b)) - .8) * vec3(.052, .046, .036); return clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); }
`;

const VERT = `attribute vec4 tint; varying vec4 ink, seen; varying vec3 pos, norm; varying vec2 coord; uniform vec3 origin;
void main() { ink = tint; coord = uv; vec4 p = modelMatrix * vec4(position, 1.); pos = p.xyz - origin; norm = mat3(modelMatrix) * normal; gl_Position = seen = projectionMatrix * viewMatrix * p; }`;

const FRAG = `varying vec4 ink; varying vec3 pos, norm; varying vec2 coord; uniform sampler2D printMap; uniform float vent; uniform vec4 spray;
${COMMON}${AIR}
// Доски полки: побелённые, кое-где протёртые до дерева
vec3 boards(vec2 p, out float gap) {
  float wide = 3.55, id = floor(p.x / wide + .37), u = fract(p.x / wide + .37); vec2 q = vec2(p.y + id * 17.3, p.x);
  float warp = n2(q * vec2(.0045, .017)), fibre = n2(vec2(q.x * .009, q.y * .33 + warp * .35)), line = sin((q.y + warp * 2.2) * 11. + 3. * n2(q * vec2(.006, .04)));
  float worn = smoothstep(.50, .80, n2(q * vec2(.006, .027) + id * .13) * .72 + fibre * .30); gap = smoothstep(.035, .012, min(u, 1. - u) * wide * .28);
  vec3 wood = vec3(.50, .335, .205) * (.74 + .42 * fibre + .07 * line), paint = vec3(.70, .625, .52) * (.86 + .18 * warp + .10 * fibre + .02 * line);
  return mix(paint, wood, worn * .80) * (.90 + .16 * fract(id * .618));
}
const vec3 HOLES[${SCREEN.holes.length}] = vec3[](${SCREEN.holes.map(h => `vec3(${h.map(f).join(', ')})`).join(', ')});
void main() {
  vec3 N = normalize(norm) * (gl_FrontFacing ? 1. : -1.), V = cameraPosition - origin - pos; float dist = length(V); V /= max(.001, dist);
  #ifdef HOLED
  const int k = 12;
  #else
  int k = int(ink.a + .5);
  #endif
  vec3 base = ink.rgb; float tooth = n2(vec2(pos.x + pos.y * .41, pos.z + pos.y * .91) * .8) - .5, ao = 1., thin = 0.;
  if (k == 7 || k == 27 || k == 28) { gl_FragColor = vec4(film(air(k == 7 ? pane(pos, -V) : k == 27 ? pane(vec3(coord, -ZW), -V) : (outdoors(-V, 0.) * (1. + .35 * vent) + vec3(1., .95, .84) * (.06 * vent + 4. * white * white)) * (.45 + .55 * smoothstep(dawn - 12., dawn + 12., 46.)))), 1.); // 27: створка форточки, узор на стекле остаётся с ней; 28: двор в открытой форточке
  #include <colorspace_fragment>
  return; }
  #ifdef HOLED
  for (int i = 0; i < ${SCREEN.holes.length}; i++) { vec2 h = vec2(pos.y, -pos.z) - HOLES[i].xy; float r = length(h) * (1. + .08 * sin(atan(h.x, h.y) * 3. + float(i))); if (r < HOLES[i].z) discard; ao *= smoothstep(HOLES[i].z, HOLES[i].z + .16, r) * .5 + .5; }
  #endif
  float ndl, shade = dedSoft(pos + N * .06);
  vec3 direct;
  if (k == 2) { float gap; base = boards(pos.xz, gap); ao = 1. - .82 * gap; direct = poleLight(pos.xz) * sun.y * smoothstep(15.1, 14.3, pos.x); } else direct = beam(pos + N * .42);
  direct *= twig(pos);
  if (k == 1 || k == 10 || k == 12 || k == 25 || k == 26) { vec2 q = k == 12 ? vec2(pos.z, pos.y) : k == 25 ? vec2(pos.y, pos.x + pos.z) : k == 26 ? vec2(pos.x, pos.z + pos.y * .7) : vec2(pos.z, pos.x + pos.y * .7); float fibre = n2(q * vec2(.012, .31)), big = n2(q * vec2(.005, .05)); base *= .66 + .44 * fibre + .34 * big; }
  if (k == 3) { bool side = abs(norm.x) > .5; vec2 q = side ? pos.zy : pos.xy; float big = n2(q * .011), mid = n2(q * .053), row = floor(q.y / 3.5), a = q.x / 12.8 + .5 * mod(row, 2.) + .16 * n2(vec2(row * .37, .3)); vec2 b = vec2(abs(fract(a) - .5) * 12.8, abs(fract(q.y / 3.5) - .5) * 3.5), d = vec2(6.4, 1.75) - b + (big - .5) * .35, m = smoothstep(.02, .55, d); float in1 = m.x * m.y; base *= (.62 + .26 * big + .22 * mid + .12 * n2(vec2(floor(a) * .31, row * .17))) * (.80 + .20 * in1);
    vec2 t = (1. - m) * vec2(sign(fract(a) - .5), sign(fract(q.y / 3.5) - .5)) * .45; N = normalize(N + (side ? vec3(0., t.y, t.x) : vec3(t.x, t.y, 0.)) + .25 * (mid - .5)); }
  if (k == 4) { float a = atan(norm.z, norm.x), v = sin(a * 9. + 3. * n2(vec2(a * .2, pos.y * .03))); base = mix(base, vec3(.62, .40, .50), smoothstep(.72, 1., v) * .42 * smoothstep(.1, .9, coord.y)); base *= .9 + .22 * n2(vec2(a * .9, pos.y * .05)); thin = .5; }
  if (k == 5) { float a = atan(norm.z, norm.x), v = n2(vec2(a * 1.3, pos.y * .012)); base *= .66 + .7 * v; thin = .3; }
  if (k == 8) base *= .72 + .55 * n2(vec2(pos.x + pos.z, pos.y) * .33);
  if (k == 11) { // мешковина: нитки через одну сверху и снизу, каждая своей толщины
    vec2 q = coord * vec2(196., 104.), id = floor(q), u = fract(q) - .5; float w = max(fwidth(coord.x * 196.), fwidth(q.y)), show = smoothstep(1.1, .35, w), over = step(.5, fract((id.x + id.y) * .5)), a = n2(vec2(id.x * .37 + .1, id.y * .004)), b = n2(vec2(id.x * .004, id.y * .41 + .3)); float t = over > .5 ? u.x : u.y, thick = over > .5 ? a : b, prof = 1. - 3.2 * t * t / (.45 + thick), dip = smoothstep(.30, .5, abs(u.x)) * smoothstep(.30, .5, abs(u.y));
    base *= mix(.86, (.52 + .52 * prof) * (.72 + .56 * thick) * (1. - .7 * dip), show) * (.86 + .28 * n2(pos.xz * .05 + pos.y * .03)); vec3 T = normalize(vec3(-N.z, 0., N.x)); N = normalize(N + show * 1.1 * t * (over > .5 ? T : cross(T, N))); thin = .35; }
  if (k == 13) { float a = n2(pos.xz * .07 + pos.y * .05), b = n2(pos.zy * .31); base *= .78 + .34 * a + .10 * b; base *= 1. - .4 * smoothstep(.80, .92, n2(pos.xz * .13 + pos.y * .21)); }
  if (k == 21) { base = texture2D(printMap, coord).rgb * .95; thin = .9; }
  if (k == 22) { float u = step(.5, fract(pos.x * .85 + .2)), v = step(.5, fract(pos.z * .85 + .4 - pos.y * .85 * step(.3, 1. - abs(norm.y)))); base = mix(vec3(.80, .77, .70), base, (u + v) * .5) * (.9 + .2 * tooth); thin = .5; }
  if (k == 14) { float s = coord.x * 8. + coord.y * 6.2832; base *= mix(.92, .52 + .62 * abs(sin(s)), smoothstep(1.5, .4, fwidth(coord.x * 8.))) + .25 * tooth; } // верёвка из двух прядей
  if (k == 24) { float m = step(.5, n2(coord * vec2(.045, .03) + .2)), s = coord.y * 24. + (m > .5 ? 3.4 * sin(coord.x * 12.566 + 1.) : -3. * cos(coord.x * 18.85)), w = abs(fract(s) - .5) * 2.; base *= mix(.6, .30 + .55 * sqrt(max(0., 1. - w * w)), smoothstep(1., .3, fwidth(coord.y * 24.))) + .2 * tooth; } // под верхними витками клубка видны нижние
  if (k == 15) thin = 1.2; if (k == 17) { float v = abs(coord.y - .5), rib = smoothstep(.040, .008, v), vein = smoothstep(.16, .02, abs(fract(coord.x * 8. - v * 3.4) - .5)) * smoothstep(.5, .2, v); base *= .80 + .34 * n2(coord * vec2(.11, .07)) + .10 * tooth; base = mix(base, base * vec3(1.55, 1.45, 1.1), rib * .8 + vein * .35); thin = .8; } if (k == 20) { thin = .9; base *= 1.10 + .16 * n2(pos.xz * .09); }
  ndl = k == 2 ? 1. : max(0., dot(N, sun)); vec3 amb = soft(pos + N * .8, N) * vec3(.80, .97, 1.28), light = direct * SUNLIGHT * ndl * shade + amb * 2.1;
  if (thin > 0.) light += max(beam(pos + sun * .9), beam(pos + N * .5)) * SUNLIGHT * shade * thin * .34 * max(0., .5 - dot(N, sun)) * vec3(1., .82, .64); // просвечивает
  if (k == 17) light += poleLight(pos.xz) * SUNLIGHT * vec3(.62, .55, .44) * (.10 + .30 * max(0., -N.y)) + around(vec3(pos.x, 1.2, pos.z)) * 1.3; // лаврушку снизу подсвечивает полка
  if (k == 29) light += around(pos) * (.15 + .55 * spray.w); // крышка на струе: снизу её подсвечивает светлый рассол
  { vec3 v = gem - pos; float q = dot(N, v), d = dot(v, v); if (q > 0. && d < 1156.) light += rainbow(pos) * q * inversesqrt(d) * 3.2; } // дальше 34 клеток зайчиков нет
  float edge = pow(1. - abs(dot(V, N)), 4.); vec3 color = base * light * ao * (1. + tooth * .10);
  if (k == 29) { vec3 R = reflect(-V, N); color = color * .78 + base * (outdoors(normalize(R + vec3(0., .12, 0.)), 5.) * smoothstep(-.35, .5, R.y + .3 * R.x - .3 * R.z) + around(pos) * .6) * (.30 + .5 * edge) + direct * SUNLIGHT * shade * base * .30 * pow(max(0., dot(N, normalize(V + sun))), 26.); } // старая жесть: в ней размыто отражается окно
  if (k == 6 || k == 16) { float h = max(0., dot(N, normalize(V + sun))); color += (direct * SUNLIGHT * shade * (k == 6 ? .26 * pow(h, 18.) : .34 * pow(h, 46.)) + edge * amb * .5) * (.35 + base * .8); }
  if (k == 20) for (int i = 0; i < 2; i++) { // искры на снегу: редкие круглые зёрна, каждое вспыхивает под своим углом
    vec2 q = pos.xz * (i == 0 ? 7. : 15.) + float(i) * 3.7, id = floor(q); float w = max(fwidth(pos.x), fwidth(pos.z)) * (i == 0 ? 7. : 15.), a = textureLod(grain, (id + .5) / 128., 0.).x, b = textureLod(grain, (id + vec2(37.5, 11.5)) / 128., 0.).x, R = .10 + .10 * b, r = max(R, w * .9), l = length(fract(q) - .5 - (vec2(a, b) - .5) * .56), wink = pow(max(0., sin(a * 80. + dot(V, vec3(29., 17., 35.)))), 26.);
    color += (SUNLIGHT * direct * shade + amb * .7) * mix(vec3(1.), .5 + .8 * cos(6.283 * (b * 3. + vec3(0., .33, .67))), .4) * smoothstep(r, r * .15, l) * (R * R) / (r * r) * wink * step(.55, b) * 5.; }
  if (k == 19) { vec3 r = normalize(refract(-V, N, .62)), c = vec3(env(pos, refract(-V, N, .64)).r, env(pos, r).g, env(pos, refract(-V, N, .60)).b); vec3 fire = .5 + .5 * cos(6.283 * (dot(N, vec3(2.1, 1.3, 1.7)) + dot(V, N) * 1.6 + vec3(0., .33, .67))); color = c * .75 + fire * fire * (SUNLIGHT * .22 * cloud + amb) * (.4 + .9 * pow(1. - abs(dot(V, N)), 1.5)) + env(pos, reflect(-V, N)) * (.10 + .9 * edge) + pow(max(0., dot(reflect(-V, N), sun)), 24.) * vec3(9., 8., 7.) * cloud; }
  // Ёлочный шар: тонкое стекло, изнутри серебро, сверху краска. Отражает окно и полку, матовый узор полосой
  if (k == 23) { vec3 R = reflect(-V, N), see = env(pos + N * .05, R); float h = max(0., dot(N, normalize(V + sun))), band = smoothstep(.13, .10, abs(coord.y - .52 + .035 * sin(coord.x * 94.248))), dots = smoothstep(.55, .35, length(vec2(fract(coord.x * 15. + .5) - .5, (coord.y - .52) * 5.6) * 2.2)); vec3 mirror = see * (base * 1.25 + edge * .45) + direct * SUNLIGHT * shade * (pow(h, 300.) * 2.5 + pow(h, 22.) * .10 * base); vec3 mat = mix(vec3(.86, .78, .62), base * .6, dots) * light; color = mix(mirror, mat, band * .82); }
  gl_FragColor = vec4(film(air(color)), 1.);
  #include <colorspace_fragment>
}`;

const GLASS = `varying vec4 ink; varying vec3 pos, norm; varying vec2 coord;
${COMMON}${AIR}
void main() {
  vec3 N = normalize(norm) * (gl_FrontFacing ? 1. : -1.), V = cameraPosition - origin - pos; float dist = length(V); V /= max(.001, dist); float c = abs(dot(V, N)), lie = smoothstep(.7, .95, abs(N.y)), F = (.04 + .96 * pow(1. - c, 5.)) * (1. - .75 * lie), rim = pow(1. - c, 2.4) * (1. - .6 * lie); // lie: дно банки, иначе вместо него белая тарелка
  vec3 refl = min(env(pos + N * .05, reflect(-V, N)), vec3(9.)), lit = beam(pos + sun * .5) * SUNLIGHT, back = rim > .012 ? env(pos, normalize(mix(-V, -N, .30 * rim))) * vec3(.62, .74, .70) : vec3(0.); /* в середине банки край не виден, там его и не считаем */ vec3 color = refl * F * 1.25 + back * (rim - .012) * .62 + (lit * .10 + around(pos) * .20) * rim * vec3(.86, 1., .97); float a = clamp(F * 1.1 + rim * .66 + .02, 0., .94), near = smoothstep(.8, 6., dist); /* near: стекло у самого объектива тает, а не закрывает край экрана ровной полосой */
  if (ink.a > 18.5) { float low = smoothstep(.04, .5, pos.y); color *= low; a *= mix(.4, 1., low); } // у самого дна не слепит
  if (ink.a > 18.5) { float u = abs(fract(coord.x * ${SHOT.facets}.) - .5) * 2., cut = step(ink.r, .5), e = smoothstep(.80, .97, u) * cut, foot = smoothstep(.55, .25, pos.y); color += (lit * .7 + around(pos) * 1.4) * (e * .7 + foot * .22 + .10 * cut * pow(1. - c, 1.5)); a = max(a, max(e * .5, foot * .14)); } // стопка: светлые рёбра между гранями и толстое дно
  gl_FragColor = vec4(film(air(color / max(a, .05))), a * near);
  #include <colorspace_fragment>
}`;

// Кружево: связано из ниток, картинка повторяется каждые 3.1 клетки. Верхняя половина картинки: какая нитка светлая, нижняя: где нитка, а где дырка
const KRUZHEVO = `varying vec3 pos, norm; uniform sampler2D laceMap;
${COMMON}${AIR}
void main() {
  vec2 at = vec2(-pos.z / 3.1, clamp((${f(LACE.y1)} - pos.y) / ${f(LACE.y1 - LACE.y0)}, .008, .992) * .5); float t = texture2D(laceMap, vec2(at.x, .5 - at.y)).x, w = fwidth(t), px = max(fwidth(pos.z), fwidth(pos.y)), a = mix(clamp((t - .5) / max(w, .02) + .5, 0., 1.), t, smoothstep(.016, .05, px)); if (a < .06) discard;
  vec3 N = normalize(norm) * (gl_FrontFacing ? 1. : -1.); float lit = texture2D(laceMap, vec2(at.x, 1. - at.y)).x; vec3 direct = beam(pos + N * .42) * twig(pos), amb = soft(pos + N * .8, N) * vec3(.80, .97, 1.28);
  vec3 light = direct * SUNLIGHT * max(0., dot(N, sun)) + amb * 2.1 + max(beam(pos + sun * .9), beam(pos + N * .5)) * SUNLIGHT * .58 * max(0., .5 - dot(N, sun)) * vec3(1., .82, .64);
  gl_FragColor = vec4(film(air(vec3(.86, .80, .68) * light * (.34 + .86 * lit))), a);
  #include <colorspace_fragment>
}`;

export function makeLook(place, sun, map) {
  const uniforms = { origin: { value: new T.Vector3(place.X, 0, -place.Z) }, sun: { value: sunWay }, gem: { value: new T.Vector3(GEM.x, GEM.y, -GEM.z) }, gemTurn: { value: 0 }, time: { value: 0 }, gain: { value: .62 }, dawn: { value: -90 }, cloud: { value: 1 }, quake: { value: new T.Vector4(0, 0, 9, 0) }, boil: { value: 0 }, fizz: { value: 0 }, vent: { value: 0 }, white: { value: 0 }, spray: { value: new T.Vector4(0, 0, 0, 0) }, plunk: { value: new T.Vector2(0, 9) }, grain: { value: grain() }, twigMap: { value: map.twigMap }, viewMap: { value: map.viewMap }, fernMap: { value: map.fernMap }, frostMap: { value: map.frostMap }, poleMap: { value: map.pole }, airMap: { value: map.direct }, ambMap: { value: map.amb }, wayMap: { value: map.way }, fogMap: { value: null }, laceMap: { value: map.laceMap }, printMap: { value: map.printMap }, puffs: { value: Array.from({ length: PUFFS }, () => new T.Vector4(0, -99, 0, 1)) }, puffK: { value: new Float32Array(PUFFS) }, melts: { value: Array.from({ length: MELTS }, () => new T.Vector4(0, -99, 0, 0)) }, depthSun: { value: sun.shadow.map?.depthTexture }, toSun: { value: sun.shadow.matrix } };
  const { D, A } = map, defines = { SUNX: f(sunWay.x), SUNY: f(sunWay.y), SUNZ: f(sunWay.z), AIR_X0: f(D.x0), AIR_W: f(D.x1 - D.x0), AIR_H: f(D.y1), AIR_Z0: f(D.z0), AIR_L: f(D.z1 - D.z0), AMB_X0: f(A.x0), AMB_W: f(A.x1 - A.x0), AMB_H: f(A.y1), AMB_Z0: f(A.z0), AMB_L: f(A.z1 - A.z0), POLE_X0: f(POLE.x0), POLE_W: f(POLE.x1 - POLE.x0), POLE_Z0: f(POLE.z0), POLE_L: f(POLE.z1 - POLE.z0) }; if (uniforms.depthSun.value) defines.SUN_MAP = 1;
  const make = (fragmentShader, more = {}) => new T.ShaderMaterial({ uniforms: { ...uniforms, ...more.uniforms }, defines: { ...defines }, vertexShader: more.vertexShader ?? VERT, fragmentShader, ...more.set });
  const crisp = { side: T.DoubleSide, alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }; // край нитки сглажен, а прозрачности на экране не остаётся
  return { uniforms, defines, make, lace: make(KRUZHEVO, { set: crisp }), matte: make(FRAG, { set: { side: T.DoubleSide, shadowSide: T.FrontSide } }), holed: make(`#define HOLED\n${FRAG}`, { set: { side: T.DoubleSide, shadowSide: T.FrontSide } }), /* доски с дырками от сучков отдельно: discard в общем шейдере заставил бы видеокарту красить и всё, что заслонено */ glass: make(GLASS, { set: { transparent: true, depthWrite: false, side: T.DoubleSide } }) };
}

// Пыль: светится тем цветом, в чьём луче летит. Дед пробежал или ударил вниз: пылинки рядом разлетаются
export function motes(root, look, rnd) {
  const count = 9000, xyz = [], seed = []; for (let i = 0; i < count; i++) { xyz.push(-15 + 28 * rnd(), 15 * rnd() ** 1.25, -44 + 88 * rnd()); seed.push(rnd(), rnd(), rnd()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3)); g.setAttribute('seed', new T.Float32BufferAttribute(seed, 3));
  const m = look.make(`varying vec3 hue; varying float focus; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); float a = mix(.10 * (1. - smoothstep(.55, 1., r)), exp(-r * 8.) + .12 * exp(-r * 2.), focus); gl_FragColor = vec4(hue * a, 1.); }`, { set: { transparent: true, depthWrite: false, blending: T.AdditiveBlending }, vertexShader: `attribute vec3 seed; varying vec3 hue; varying float focus; uniform vec4 puffs[${PUFFS}]; uniform float puffK[${PUFFS}]; ${COMMON}
    void main() { float t = time * (.2 + .3 * seed.y) + seed.x * 63.; vec3 p = position + vec3(.8 * sin(t * .63), .45 * sin(t * .57 + seed.z * 31.), .6 * cos(t * .8)); float stir = 0.;
      for (int i = 0; i < ${PUFFS}; i++) { vec3 v = p - puffs[i].xyz; float r = length(v), k = puffK[i] * exp(-r * r / (puffs[i].w * puffs[i].w)); p += (v / max(r, .3) * .9 + vec3(sin(t * 9.), 1.1, cos(t * 8.)) * .5) * k; stir += k; }
      vec3 v = (viewMatrix * vec4(p + origin, 1.)).xyz; float d = -v.z, size = .4 + seed.z * seed.z * 1.3, tw = .5 + .5 * sin(t * 3.1); focus = smoothstep(1., 6., d) * (1. - smoothstep(18., 40., d));
      vec3 b = beam(p); b *= .22 + .78 * juice(b); hue = (.25 + .75 * tw * tw) * size * (1. + stir) * smoothstep(.6, 3., d) * (1. - smoothstep(30., 60., d)) * (b * dedShade(p) * SUNLIGHT * .32 + around(p) * .05 + rainbow(p) * .5) * gain * 1.6; gl_PointSize = clamp((2. + 26. / max(d, 1.) + (1. - focus) * 10.) * size, 1., 26.); gl_Position = projectionMatrix * vec4(v, 1.); }` });
  const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; root.add(p); return p;
}
