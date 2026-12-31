// Настоящее стекло на новогоднем столе: рюмки, стакан, бутылки, банки, салатник, чай. Луч честно проходит стенку, полость и толстое дно и преломляется, а видно то, что за стеклом стоит на самом деле.
// Как: когда всё непрозрачное уже нарисовано, один раз на каждую камеру снимаем кадр (snap), дальше стекло берёт из снимка точку, куда ушёл луч. Где луч почти не сдвинулся, стекло просто прозрачное, и сквозь него видно другое стекло. Где сдвинулся сильно, у краёв, в гранях и в дне, оно рисуется из снимка.
// Налитое, пена, пластик и лужи по-прежнему рисует glass() из stol-svet.js: его код взят сюда целиком, он включается сам, когда glass.y меньше 2.
import * as T from './lib/three.js';
import { glass, light } from './stol-svet.js';
import { POSUDA_THINGS } from './stol-posuda.js';

const { PI, sin, cos, min, max, hypot, sqrt } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- снимок кадра ---------- */
const dot1 = () => { const t = new T.DataTexture(new Uint8Array([90, 74, 60, 255]), 1, 1); t.needsUpdate = true; return t; };
const shot = { value: dot1() }, pane = { value: new T.Vector4(0, 0, 1, 1) }, corner = new T.Vector2(), skins = [], sizes = new Map(); let frame = -1; // sizes: снимки по размеру, половины экрана бывают разной ширины на точку, а чёткость меняется на ходу
function snap(renderer) {
  const f = renderer.info.render.frame; if (f === frame || renderer.getRenderTarget()) return; frame = f; renderer.getCurrentViewport(pane.value); const { x, y, z: w, w: h } = pane.value;
  const key = w * 65536 + h; let t = sizes.get(key); if (!t) { if (sizes.size > 3) { const [k, old] = sizes.entries().next().value; old.dispose(); sizes.delete(k); } t = new T.FramebufferTexture(w, h); t.minFilter = t.magFilter = T.LinearFilter; } else sizes.delete(key); sizes.set(key, t); shot.value = t;
  renderer.copyFramebufferToTexture(corner.set(x, y), t); for (const m of skins) m.uniformsNeedUpdate = true;
}
// Сетка смотрит сквозь себя: перед первой такой в кадре снимаем то, что уже нарисовано
export function through(mesh) { const was = mesh.onBeforeRender; mesh.onBeforeRender = function (renderer, ...more) { was?.call(this, renderer, ...more); if (this.geometry.drawRange.count > 0) snap(renderer); }; return mesh; }

/* ---------- материал ---------- */
// wallA: внешняя стенка (радиус на высоте 0, наклон) и внутренняя (так же). wallB: низ подошвы, дно полости или уровень налитого, верх, открыт ли верх (−1: луч дальше ближней стенки не ведём, внутри еда или питьё). form: сколько граней, доля радиуса у грани, где ось. Всё в осях самой вещи, ось вдоль y
const stSunText = 'float stSun(vec3 k) { if (any(lessThan(k, vec3(0.))) || any(greaterThan(k, vec3(1.)))) return 1.; float s = 0.; vec2 e = 1.3 / vec2(textureSize(svetShade, 0)); for (int i = 0; i < 4; i++) s += texture(svetShade, vec3(k.xy + e * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), k.z - .0018)); return s * .25; }'; // достаёт ли сюда лампа
const HEAD = `
uniform sampler2D stSee; uniform vec4 stPane; uniform float stFloor; uniform mat4 projectionMatrix;
const float GL = 1.5;
// Комната в отражении: внизу освещённая скатерть, вокруг тёмная комната, холодное окно с переплётом, люстра на пять лампочек и гирлянда. Яркое яркое, тёмное тёмное: по резким бликам и видно, что это стекло
vec3 stRoom(vec3 r, vec3 cloth, float lamp) {
  vec3 c = mix(cloth, mix(vec3(.075, .056, .044), vec3(.19, .155, .13), smoothstep(0., .9, r.y)), smoothstep(-.12, .10, r.y));
  const vec3 w = vec3(-.6163, .3280, -.7160), x = vec3(-.7579, 0., .6524), y = vec3(-.2140, -.9446, -.2486);
  float z = dot(r, w); vec2 q = vec2(dot(r, x), dot(r, y)) / max(z, .05); vec2 g = abs(q); c += vec3(.66, .82, 1.08) * 2.4 * step(.05, z) * smoothstep(.30, .27, g.x) * smoothstep(.44, .41, g.y) * smoothstep(.012, .034, g.x) * smoothstep(.012, .034, abs(q.y + .10));
  float s = dot(r, svetWay); if (s > .80) { vec3 a = normalize(cross(svetWay, vec3(0., 0., 1.))), b = cross(svetWay, a); vec2 e = vec2(dot(r, a), dot(r, b)) / s; float f = mod(atan(e.y, e.x), 1.2566) - .6283, l = length(e); vec2 k = l * vec2(cos(f), sin(f)) - vec2(.15, 0.); c += vec3(1., .80, .50) * lamp * (15. * smoothstep(.050, .018, length(k)) + 1.6 * smoothstep(.55, .0, l)); }
  float a = atan(r.z, r.x) * 11.; c += (.5 + .5 * cos(floor(a / 6.2832 + .5) * 2.1 + vec3(0., 2., 4.))) * .8 * smoothstep(.86, .98, cos(a)) * smoothstep(.035, .012, abs(r.y - .13 - .05 * sin(a * .19)));
  return c; }
// Что видно за стеклом, если луч из точки q ушёл по ray: до стола или на несколько клеток вдаль. off: на сколько точек экрана уехала картинка. За край кадра не заглядываем, сдвиг плавно упирается
vec3 stBehind(vec3 q, vec3 ray, out float off) {
  float far = ray.y < -.01 ? clamp((q.y - stFloor) / -ray.y, .02, 8.) : 8.; vec4 c = projectionMatrix * viewMatrix * vec4(q + ray * far, 1.); vec2 uv = (gl_FragCoord.xy - stPane.xy) / stPane.zw, to = (.5 + .5 * c.xy / max(c.w, .3) - uv) * stPane.zw; off = length(to);
  float reach = .42 * stPane.w; to /= sqrt(1. + off * off / (reach * reach)); vec2 st = uv + to / stPane.zw; st = clamp(st, vec2(.002), vec2(.998)) * 2. - clamp(st, vec2(-.4), vec2(1.4)); st = clamp(st, vec2(.002), vec2(.998));
  // Стекло сжимает картинку, и соседние точки экрана берут её издалека друг от друга: усредняем всё, что между ними, иначе рябит. Заодно еле заметно разводим цвета
  vec2 a = dFdx(st) * stPane.zw, b = dFdy(st) * stPane.zw, w = (st - uv) * stPane.zw, most = vec2(stPane.w * .014); a = clamp(a, -most, most) / stPane.zw; b = clamp(b, -most, most) / stPane.zw; w *= min(.010, .0016 * stPane.w / max(1., length(w))) / stPane.zw; vec3 s = vec3(0.);
  for (int i = 0; i < 4; i++) { float t = float(i) / 1.5 - 1., u = i % 2 == 0 ? .36 : -.36; vec3 c = pow(texture2D(stSee, st + a * t * .42 + b * u + w * t).rgb, vec3(2.2)); s += c * vec3(1. - t * .6, 1., 1. + t * .6); } return s * .25; }
// Стенка: конус вокруг оси, радиус r0 + k·y. side −1 ближняя, +1 дальняя. Отдаёт, сколько до неё идти, и нормаль навстречу лучу
float stCone(vec3 p, vec3 d, float r0, float k, float side, out vec3 n) {
  float r = r0 + k * p.y, dr = k * d.y, a = dot(d.xz, d.xz) - dr * dr, b = dot(p.xz, d.xz) - r * dr, c = dot(p.xz, p.xz) - r * r, e = b * b - a * c; n = vec3(0., 1., 0.); if (e < 0. || abs(a) < 1e-5) return 1e3;
  float t = (-b + side * sqrt(e)) / a; if (side > 0. && t < 0.) return 1e3; vec3 h = p + d * t; n = -side * normalize(vec3(h.x, -k * (r + t * dr), h.z)); return t; }
// Огранка: где стекло срезано плоско, нормаль у всей грани одна. line: сколько до ребра, в радианах
vec3 stFacet(vec3 n, vec2 h, vec2 cut, out float line) {
  line = 9.; if (cut.x < 1. || cut.y > .9996) return n; float s = 6.28319 / cut.x, a = atan(h.y, h.x), c = (floor(a / s) + .5) * s, e = abs(a - c), top = min(acos(cut.y), s * .5); line = abs(top - e); if (e > top) return n; float l = length(n.xz) * sign(dot(n.xz, h)); return vec3(cos(c) * l, n.y, sin(c) * l); }
// Луч внутри вещи: по стеклу, через полость и дальнюю стенку, с полным внутренним отражением. p и d на входе внутри стекла, на выходе снаружи. Отдаёт, сколько прошёл по стеклу. first: первая внутренняя стенка, на ней второй блик. in_: вышел в полость, и дальше его не ведут
float stWalk(inout vec3 p, inout vec3 d, vec4 a, vec4 b, vec2 cut, out vec3 first, out float line, out bool in_) {
  bool solid = true; float path = 0.; first = vec3(0.); line = 9.; in_ = false;
  for (int i = 0; i < 6; i++) {
    vec3 n, m; float t, u;
    if (solid) {
      t = stCone(p, d, a.x, a.y, 1., n); bool out_ = true, side = true;
      if (d.y < 0.) { u = (b.x - p.y) / d.y; if (u < t) { t = max(u, 0.); n = vec3(0., 1., 0.); side = false; } } else { u = (b.z - p.y) / d.y; if (u < t) { t = max(u, 0.); n = vec3(0., -1., 0.); side = false; } }
      u = stCone(p, d, a.z, a.w, -1., m); if (u > 1e-3 && u < t) { float y = p.y + d.y * u; if (y > b.y && y < b.z) { t = u; n = m; out_ = false; } }
      if (d.y > 0. && p.y < b.y) { u = (b.y - p.y) / d.y; vec3 h = p + d * u; if (u < t && length(h.xz) < a.z + a.w * b.y) { t = u; n = vec3(0., -1., 0.); out_ = false; } }
      if (t > 60.) return path; path += t; p += d * t; vec3 o = n; if (out_ && side) n = stFacet(n, p.xz, cut, line); if (i == 0) first = n; vec3 r = refract(d, n, GL); if (dot(r, r) < .5) { d = reflect(d, n); float k = dot(d, o); if (k < .06) d = normalize(d + o * (.06 - k)); continue; } d = r; if (out_) return path; if (b.w < -.5) { in_ = true; return path; } solid = false;
    } else {
      t = stCone(p, d, a.z, a.w, 1., n); if (d.y < 0.) { u = (b.y - p.y) / d.y; if (u < t) { t = max(u, 0.); n = vec3(0., 1., 0.); } } else if (b.w > .5) { u = (b.z - p.y) / d.y; if (u < t) { p += d * max(u, 0.); return path; } }
      if (t > 60.) return path; p += d * t; d = refract(d, n, 1. / GL); solid = true;
    }
  }
  return path; }
${stSunText}
vec3 stTone(vec3 c) { return c / (1. + .42 * c); }`;
// Тень и свет лежат только на столешнице: за её краем скатерть падает вниз. stTop: середина стола и половины его сторон
const TOP = 'uniform vec4 stTop; float stOn(vec2 p) { vec2 e = stTop.zw - abs(p - stTop.xy); return smoothstep(.12, .60, min(e.x, e.y)); }', topOf = () => { const s = light.state.place.solids.find(s => s.part === 'skatert'); return { stTop: { value: new T.Vector4((s.x0 + s.x1) / 2, -(s.z0 + s.z1) / 2, (s.x1 - s.x0) / 2, (s.z1 - s.z0) / 2) } }; };
const BODY = `
uniform mat4 modelMatrix; varying vec3 vO; varying vec4 vWa, vWb, vForm;
void main() {
  if (vG.y < 1.5) { stOld(); gl_FragColor.rgb *= gl_FragColor.a; return; }
  mat3 B = mat3(modelMatrix); vec3 v = normalize(cameraPosition - vP), d0 = -v * B, p = vec3(vO.x - vForm.z, vO.y, vO.z - vForm.w), n = normalize(vN * B); float rim = clamp(vG.y - 2., 0., 1.), ribs, back; ribs = 9.; if (dot(n.xz, p.xz) > 0.) n = stFacet(n, p.xz, vForm.xy, ribs); { float c = -dot(n, d0); if (c < .02) n = normalize(n - d0 * (.02 - c)); }
  float c = -dot(n, d0), f = .04 + .96 * pow(1. - c, 5.), dot_ = length(cameraPosition - vP) * 2. / (projectionMatrix[1][1] * stPane.w), off; vec3 q = p, d = refract(d0, n, 1. / GL), m; bool in_; float path = stWalk(q, d, vWa, vWb, vForm.xy, m, back, in_);
  float sun = stSun(vS.xyz); vec3 cloth = vec3(.60, .50, .385) * (vL * 1.1 + svetSunC * .42 * sun), o = B * d, away = stBehind(vP + B * (q - p), o, off); if (in_) off = 0.;
  // Две поверхности стенки дают два блика рядом, по ним и чувствуется толщина
  float calm = smoothstep(.05, .34, c); vec3 mean = mix(cloth, vec3(.17, .145, .125), .5), shine = mix(mean, stRoom(B * reflect(d0, n), cloth, sun), calm) * f; if (dot(m, m) > .5) { if (dot(m, d0) > 0.) m = -m; float e = max(-dot(m, d0), .02); shine += mix(mean, stRoom(B * reflect(d0, m), cloth, sun), smoothstep(.05, .34, e)) * (.04 + .96 * pow(1. - e, 5.)) * (1. - f) * .8; }
  vec3 eat = -log(max(vC, vec3(.02))) * vG.x, keep = exp(-eat * path); float k = smoothstep(.0035, .015, off / stPane.w);
  // Лампа, пойманная толстым стеклом: искры в дне и у краёв
  float hot = max(0., dot(o, svetWay)); shine += vec3(1., .84, .58) * sun * k * (pow(hot, 90.) * 3.2 + pow(hot, 12.) * .22) * keep;
  // Рёбра граней: тонкие светлые линии, в точку-полторы на любом расстоянии
  float R = length(p.xz), w = ribs * R / dot_, line = smoothstep(1.7, .4, w) * clamp(R * .12 / dot_ / 3., 0., 1.); shine += (mean * .55 + vec3(1., .88, .66) * sun * .35 * pow(max(0., dot(normalize(v + svetWay), B * normalize(vec3(p.x, 0., p.z)))), 6.)) * line;
  shine = stTone(shine); vec3 thick = away * keep * (1. - f) * (1. - .35 * line);
  if (rim > 0.) { vec3 N = B * n, H = normalize(v + svetWay), lip = mean * .95 + vec3(1., .88, .68) * sun * (pow(max(0., dot(N, H)), 10.) * 1.3 + .10) + vec3(.6, .75, 1.) * .35 * pow(max(0., dot(N, normalize(v + vec3(-.6163, .3280, -.7160)))), 14.); shine = mix(shine, stTone(lip) * .72, rim * .85); }
  float a = clamp(1. - dot(keep, vec3(.3333)) * (1. - f), 0., 1.); a = mix(a, max(a, .42), rim);
  gl_FragColor = vec4(mix(shine, linearToOutputTexel(vec4(thick + shine, 1.)).rgb, k), mix(a, 1., k));
}`;
const must = (text, from, to) => { if (!text.includes(from)) throw new Error(`стекло стола: в шейдере нет места «${from.slice(0, 40)}»`); return text.replace(from, to); };
// floor: высота скатерти на картинке, sheet: лист наклеек, с него этикетка на осколках
export function clearGlass(floor, sheet) {
  const m = glass(); if (sheet) label.stInk.value = sheet; m.uniforms = { ...m.uniforms, stSee: shot, stPane: pane, stFloor: { value: floor } }; m.premultipliedAlpha = true;
  m.vertexShader = must(m.vertexShader, 'void main() {', 'attribute vec4 wallA, wallB, form; varying vec3 vO; varying vec4 vWa, vWb, vForm;\nvoid main() { vO = position; vWa = wallA; vWb = wallB; vForm = form;'); m.fragmentShader = `${must(m.fragmentShader, 'void main() {', `${HEAD}\nvoid stOld() {`)}${BODY}`; skins.push(m); return m;
}

/* ---------- осколки ---------- */
// Одни и те же куски рисуем трижды: бумага этикетки (непрозрачная, поэтому попадает в снимок), тень и светлая каёмка на скатерти, само стекло. Где кусок, берём из той же картинки spot, что и steklo-vid.js: место, поворот, цвет и толщина (vTint.a), сияние, держится ли, случай, и пятая точка: где кусок был в целой вещи и есть ли на ней этикетка
const label = { stInk: { value: dot1() }, stLab: { value: new T.Vector4() }, stLabY: { value: new T.Vector4() } }; // лист наклеек, где на нём этикетка, от какой до какой высоты бутылки она и фольга
const PIECE = size => `attribute float mark; uniform highp sampler2D spot; uniform float stFloor; varying float vMark; varying vec3 vHome; vec3 stTurn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() { int s = gl_VertexID / ${size}; vec4 a = texelFetch(spot, ivec2(0, s), 0), q = texelFetch(spot, ivec2(1, s), 0), o = texelFetch(spot, ivec2(4, s), 0); vec3 p = a.xyz + stTurn(q, position), n = stTurn(q, normal); vHome = position + o.xyz; vMark = min(mark, 1.); bool gone = a.w < .5, wall = mark < 1.5 && dot(normal.xz, vHome.xz) > .001;
  vP = vec3(p.xy, -p.z); vN = vec3(n.xy, -n.z); vC = color; vG = glass;`;
const GLASS_BIT = size => `varying float vSide; varying vec3 vOut; varying vec4 vTint, vMore;\n${PIECE(size)}
  vTint = texelFetch(spot, ivec2(2, s), 0); vMore = texelFetch(spot, ivec2(3, s), 0); vOut = vP - vec3(a.xy, -a.z); vL = svetAir(vec3(a.xy, -a.z), vec3(0., 1., 0.)); vS = stolSee * vec4(vP, 1.); vSide = step(1.5, mark); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (gone) gl_Position = vec4(2., 2., 2., 1.); }`;
// Лицо куска почти невидимо, видны блик и излом: зеленоватый край, который ловит лампу. Толстое донышко преломляет, край у него оплавлен. Пока кусок стоит на месте, видна только тонкая трещина
const GLASS_INK = `varying float vMark, vSide; varying vec3 vHome, vOut; varying vec4 vTint, vMore;
void main() {
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float dot_ = length(cameraPosition - vP) * 2. / (projectionMatrix[1][1] * stPane.w), thick = vTint.a, side = step(.5, vSide), free = smoothstep(.4, .9, vMore.y), off, solid = smoothstep(.10, .20, thick); vec3 q = vHome * 7. + vMore.z * 40., rim = vOut - n * dot(vOut, n);
  vec3 m = normalize(n + side * .22 * vec3(sin(q.x * 1.9 + sin(q.y * 1.3)), sin(q.y * 2.3 + sin(q.z)), sin(q.z * 2.1 + sin(q.x * 1.7))) + normalize(rim + 1e-4) * (1. - side) * solid * .50 * smoothstep(.70, 1., vMark)); float body = max(side, solid);
  float c = max(dot(m, v), .02), f = .04 + .96 * pow(1. - c, 5.), sun = stSun(vS.xyz), w = max(fwidth(vMark), 1e-4), line = (1. - side) * smoothstep(1. - w * mix(1.5, 2.1, free), 1. - w * .6, vMark) * clamp(.7 / w, 0., 1.);
  vec3 cloth = vec3(.60, .50, .385) * (vL * 1.1 + svetSunC * .42 * sun), ray = refract(-v, m, side > .5 ? .72 : .667), away = stBehind(vP, ray, off), r = reflect(-v, m), shine = stRoom(r, cloth, sun) * f * mix(1.8, 1., body), mean = mix(cloth, vec3(.17, .145, .125), .5);
  float hot = max(0., dot(r, svetWay)), through = max(0., dot(ray, svetWay)); shine += vec3(1., .88, .66) * sun * (side * (pow(hot, 24.) * 1.6 + pow(through, 10.) * .5) + line * (.30 + .9 * pow(hot, 6.)) + solid * (1. - side) * pow(through, 24.) * 1.2) + mean * (line * .75 + side * .14) + vec3(.8, .95, 1.) * vMore.x * (line * .6 + side * .30 * free); shine = stTone(shine);
  vec3 keep = exp(-vec3(.95, .36, .55) * mix(thick * .30, .16 + thick * .55, side)); float a = clamp(f + .03 + line * .42, 0., 1.); body *= mix(mix(1., .10, side), 1., free) * mix(.94, 1., side);
  gl_FragColor = vec4(mix(shine, linearToOutputTexel(vec4(away * keep * (1. - f) + shine, 1.)).rgb, body), mix(a * mix(1., .35 + .65 * free, side), 1., body)); }`;
// Этикетка бутылки остаётся на кусках: снаружи напечатанное, изнутри чистая бумага, по разрыву белые волокна. На горлышке фольга
const PAPER_BIT = size => `${PIECE(size)}
  float turn = dot(vN, cameraPosition - vP); vP += vN * .012; vL = svetAir(vec3(a.xy, -a.z), turn < 0. ? -vN : vN); vS = stolSee * vec4(vP, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (gone || o.w < .5 || !wall) gl_Position = vec4(2., 2., 2., 1.); }`;
const PAPER_INK = `varying float vMark; varying vec3 vHome; uniform sampler2D stInk; uniform vec4 stLab, stLabY; ${stSunText}
void main() {
  vec2 k = vec2(.5 - atan(vHome.z, -vHome.x) / 4.52389, (vHome.y - stLabY.x) / (stLabY.y - stLabY.x)); bool foil = vHome.y > stLabY.z && vHome.y < stLabY.w; if (!foil && (any(lessThan(k, vec2(0.))) || any(greaterThan(k, vec2(1.))))) discard;
  vec3 n = normalize(vN), c = foil ? vec3(.47, .50, .46) : vec3(.81, .75, .61); bool back = dot(n, cameraPosition - vP) < 0.; if (back) { n = -n; c *= .86; } else if (!foil) { vec4 d = texture2D(stInk, mix(stLab.xy, stLab.zw, k)); vec3 i = d.rgb / max(d.a, .01); c = mix(c, i * (i * (i * .3053 + .6822) + .0125), d.a); }
  float w = fwidth(vMark); if (!foil) c = mix(c, vec3(.86, .83, .76), smoothstep(1. - max(w * 2., .06), 1., vMark) * .6); gl_FragColor = linearToOutputTexel(vec4(stolGrade(c * (vL + vec3(.050, .040, .036) + svetSunC * stSun(vS.xyz) * max(0., dot(n, svetWay)))), 1.)); }`;
// Тень куска на скатерти: внутри чуть темнее, по краю тёмная линия, а рядом с ней собранный стеклом свет
const SHADE_BIT = size => `varying float vPow; varying float vPaper;\n${PIECE(size)}
  float up = a.y - stFloor; vP -= svetWay * (max(vP.y - stFloor, 0.) / svetWay.y); vP.y = stFloor + .010; vL = vec3(0.); vS = stolSee * vec4(vP, 1.); vPow = clamp(1. - (up - .5) / 2.4, 0., 1.); vPaper = step(.5, o.w); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (gone || up < -.2 || vPow < .01 || !(wall || mark < 1.5 && normal.y < -.99)) gl_Position = vec4(2., 2., 2., 1.); }`;
const SHADE_INK = `varying float vMark, vPow, vPaper; varying vec3 vHome; uniform vec4 stLabY; ${stSunText}
${TOP}
void main() { float on = vPow * stOn(vP.xz), w = max(fwidth(vMark), 1e-4), line = smoothstep(1. - max(w * 1.8, .10), 1. - w * .4, vMark), glow = smoothstep(.62, .86, vMark) * (1. - line), sun = stSun(vS.xyz), card = vPaper * step(stLabY.x, vHome.y) * step(vHome.y, stLabY.y) * .30; gl_FragColor = vec4(vec3(1., .90, .70) * glow * sun * on * .26 * (1. - card * 3.), 1. - (.07 + line * .20 + card) * (.35 + .65 * sun) * on); }`;
// geometry: все куски подряд, size: сколько точек у куска, spot: картинка из steklo-vid.js. Стола в игре нет: осколков у него тоже
export function tableBits(geometry, size, spot) {
  if (!skins.length) return null; const main = 'void main() {', cut = (text, more) => { const i = text.indexOf(main); if (i < 0) throw new Error('осколки стола: в шейдере нет начала'); return `${text.slice(0, i)}\n${more}`; };
  const top = topOf(), make = (vertex, fragment, order, more) => { const m = glass(); m.uniforms = { ...m.uniforms, ...label, stSee: shot, stPane: pane, stFloor: skins[0].uniforms.stFloor, spot, ...top }; m.vertexShader = cut(m.vertexShader, vertex(size)); m.fragmentShader = cut(m.fragmentShader, fragment); m.side = T.DoubleSide; Object.assign(m, more); const mesh = new T.Mesh(geometry, m); mesh.frustumCulled = false; mesh.renderOrder = order; return mesh; };
  const list = [make(PAPER_BIT, PAPER_INK, 0, { transparent: false, depthWrite: true }), make(SHADE_BIT, SHADE_INK, -1.4, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcAlphaFactor }), through(make(GLASS_BIT, HEAD + GLASS_INK, 4.2, { premultipliedAlpha: true }))]; skins.push(list[2].material);
  return { list, show(on) { for (const m of list) m.visible = on; } };
}

/* ---------- свет сквозь стекло на скатерти ---------- */
// Чистое стекло тени почти не бросает, зато собирает свет: у подошвы яркая дужка, вдоль тени светлая полоса, по краям тонкие тёмные линии. Рисуем это прямо на скатерти под каждой вещью, только там, куда достаёт лампа. list: вещи, spots: пятна touch() из stol-svet.js, по ним знаем высоту пола под вещью
export function glints(list, spots, U) {
  const n = list.length, g = new T.InstancedBufferGeometry(), A = [0, 1, 2].map(() => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); return a; }), [from, to, form] = A, q = new T.Quaternion(), up = new T.Vector3();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('from', from); g.setAttribute('to', to); g.setAttribute('form', form); g.instanceCount = n;
  const way = U.svetWay.value, dx = -way.x / way.y, dz = -way.z / way.y;
  // Концы тени: куда свет уносит низ и верх вещи. Лежачая даёт полосу вдоль себя, стоячая от подошвы прочь от лампы
  const put = (i, on = true) => { const t = list[i], floor = spots.mesh.geometry.attributes.at.getY(t.spot), e = t.h / 2; q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); up.set(0, 1, 0).applyQuaternion(q); const stand = Math.abs(up.y), top = t.neck ? e + t.neck.h : e, ends = [-e, top].map(k => { const h = Math.max(0, t.p.y + up.y * k - floor) * 1; return [t.p.x + up.x * k + dx * h, -t.p.z + up.z * k + dz * h]; }), low = t.p.y - stand * e - (1 - stand) * t.r - floor, power = on ? clamp(1 - low / 1.6) : 0;
    const a = Math.atan2(ends[1][1] - ends[0][1], ends[1][0] - ends[0][0]), across = stand > .7 ? 1 : sqrt(1 + (way.x * -sin(a) + way.z * cos(a)) ** 2 / way.y ** 2), flip = up.y < 0 ? 1 : 0; from.setXYZW(i, ends[flip][0], floor + .006, ends[flip][1], power); to.setXYZW(i, ends[1 - flip][0], ends[1 - flip][1], stand, t.r * (t.taper ?? 1)); form.setXYZW(i, t.r * across, t.r, t.neck ? t.neck.r / t.r : 1, i * .37 % 1); for (const v of A) v.needsUpdate = true; };
  const m = new T.ShaderMaterial({ uniforms: { ...U, ...topOf() }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcAlphaFactor,
    vertexShader: `attribute vec4 from, to, form; varying vec4 vF, vT, vK; varying vec2 vQ; varying vec4 vS; uniform mat4 stolSee; void main() { vF = from; vT = to; vK = form; vec2 a = from.xz, b = to.xy, d = b - a; float l = max(length(d), .001); d /= l; vec2 e = vec2(-d.y, d.x), c = (a + b) * .5 + d * position.x * (l * .5 + form.y * 1.5) + e * position.z * form.x * 1.35; vQ = c; vec4 p = vec4(c.x, from.y, c.y, 1.); vS = stolSee * p; gl_Position = projectionMatrix * viewMatrix * p; if (from.w < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec4 vF, vT, vK; varying vec2 vQ; varying vec4 vS; uniform highp sampler2DShadow svetShade; ${stSunText}
${TOP}
void main() {
  vec2 a = vF.xz, b = vT.xy, d = b - a; float l = max(length(d), .001); d /= l; vec2 e = vQ - a; float s = dot(e, d), q = dot(e, vec2(-d.y, d.x)), stand = smoothstep(.5, .8, vT.z), t = clamp(s / l, 0., 1.), r = mix(vK.x, mix(vT.w, vK.y, t), stand), over = max(max(-s, s - l), 0.);
  float out_ = stand > .5 ? length(vec2(over, q)) - r : max(abs(q) - r * mix(1., vK.z, smoothstep(.62, .80, t)), over - .02), in_ = smoothstep(.05, -.05, out_), k = clamp(abs(q) / r, 0., 1.);
  float sun = stSun(vS.xyz) * vF.w * stOn(vQ), edge = exp(-pow((out_ + .055) / .045, 2.)), streak = exp(-pow(q / (r * .20), 2.)), wing = exp(-pow((k - .66) / .10, 2.)), arc = exp(-pow((length(e) - vT.w * (1.22 - .20 * k * k)) / .085, 2.)) * smoothstep(.1, .7, s / vT.w) * (1. - k * k), end = exp(-pow((length(vQ - b) - vK.y * .93) / .05, 2.));
  float dark = in_ * mix(.10, .12, stand) + edge * .20 + stand * end * .12, light = in_ * mix(streak * .62 + wing * .22, streak * mix(.50, .10, t) + wing * mix(.26, .08, t), stand) + stand * arc * .95;
  gl_FragColor = vec4(vec3(1., .90, .70) * clamp(light * sun, 0., 1.) * .62, 1. - dark * sun); }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1.5; list.forEach((t, i) => put(i)); return { mesh, put };
}

/* ---------- пока цело и когда разбилось ---------- */
// moving: вещи stol-vid.js [вещь, узел], spots: пятна touch(). Разбилось: целую прячем в тот миг, когда лопнуло (волна от удара рядом доходит не сразу), дальше рисуются осколки (steklo-vid.js)
export function glassLife({ root, moving, spots, U }) {
  const mine = moving.flatMap(([t, node], i) => t.glass ? [{ t, node, i, on: true }] : []), at = new Map(mine.map((q, k) => [q.i, k])); if (!mine.length) return { put() {}, step() {} }; for (const q of mine) q.t.spot = q.i;
  const light = glints(mine.map(q => q.t), spots, U), form = spots.mesh.geometry.attributes.form; root.add(light.mesh);
  return { light, put(i) { if (at.has(i)) light.put(at.get(i), mine[at.get(i)].on); },
    step() { mine.forEach((q, k) => { const b = q.t.broken, on = !b || b.age < (b.pop ?? 0) && !(b.back > 0); if (!on && form.getW(q.i) > 0) { form.setW(q.i, 0); form.needsUpdate = true; } if (on === q.on) return; q.on = q.node.visible = on; if (on) { q.t.moved = true; } light.put(k, on); }); } };
}

/* ---------- чем лепим ---------- */
// Тело вращения с полостью одним профилем: от середины подошвы наружу, вверх по стенке, через край и внутрь до середины дна. rows: [радиус, высота, край 0…1], split: с какого ряда начинается внутренняя сторона
// ro, ri: радиус снаружи и внутри на любой высоте, cut: [граней, высота → доля радиуса]. tint: каким станет белое, пройдя клетку такого стекла, dense: во сколько раз гуще
export function vessel({ rows, split, ro, ri, base, floor, top, open = true, cut = null, seg = 48, tint = '#cfe3da', dense = .5 }) {
  const n = rows.length, W = seg + 1, c = new T.Color(tint), g = new T.BufferGeometry(), A = Object.fromEntries([['position', 3], ['normal', 3], ['color', 3], ['glass', 2], ['wallA', 4], ['wallB', 4], ['form', 4]].map(([k, q]) => [k, [new Float32Array(n * W * q), q]])), I = [], line = (f, y) => { const k = (f(y + .01) - f(y - .01)) / .02; return [f(y) - k * y, k]; };
  rows.forEach(([r, y, rim = 0], i) => {
    let a = i, b = i; while (a > 0 && hypot(rows[a][0] - r, rows[a][1] - y) < 1e-4) a--; while (b < n - 1 && hypot(rows[b][0] - r, rows[b][1] - y) < 1e-4) b++; const dr = rows[b][0] - rows[a][0], dy = rows[b][1] - rows[a][1], l = hypot(dr, dy) || 1, wa = [...line(ro, y), ...line(ri, y)], k = cut ? cut[1](y) : 1, faceted = cut && i < split && k < .9996;
    for (let j = 0; j <= seg; j++) { const f = j / seg * TAU, C = cos(f), S = sin(f), q = i * W + j; let e = 1; if (faceted) { const s = TAU / cut[0], da = f - (Math.floor(f / s + 1e-6) + .5) * s; if (cos(da) > k) e = k / cos(da); }
      const put = (name, v) => A[name][0].set(v, q * A[name][1]); put('position', [C * r * e, y, S * r * e]); put('normal', [C * dy / l, -dr / l, S * dy / l]); put('color', [c.r, c.g, c.b]); put('glass', [dense, 2 + rim]); put('wallA', wa); put('wallB', [base, floor, top, open ? 1 : 0]); put('form', [cut ? cut[0] : 0, k, 0, 0]); }
  });
  const ring = (from, to) => { for (let i = from; i < to; i++) for (let j = 0; j < seg; j++) { const a = i * W + j, b = a + W; if (rows[i][0] > 1e-4) I.push(a, b + 1, a + 1); if (rows[i + 1][0] > 1e-4) I.push(a, b, b + 1); } }; ring(split, n - 1); ring(0, split); // сначала дальняя стенка, её видно сквозь ближнюю
  for (const [k, [a, q]] of Object.entries(A)) g.setAttribute(k, new T.BufferAttribute(a, q)); g.setIndex(I); return g;
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)), arch = (n, y0, y1) => y => cos(PI / n * 1.03 * sqrt(clamp(1 - (y - y0) / (y1 - y0)))); // грань кверху сходит дугой
// Стенка снизу доверху, скруглённый край и внутренняя сторона с круглым дном. foot: фаска у подошвы, lip: полтолщины края, bowl: скругление дна
function cupRows({ ro, ri, base, floor, top, foot, bowl, tall, ys }) {
  const lip = (ro(top) - ri(top)) / 2, rc = ro(top) - lip, y1 = top - lip, rf = ro(base + foot), rows = [[0, base], [rf - foot * 2.2, base], [rf - foot * .9, base + foot * .06], [rf - foot * .28, base + foot * .32], [rf, base + foot], ...ys.map(y => [ro(y), y]), [ro(y1 - lip * 2), y1 - lip * 2], [ro(y1), y1, .4]];
  for (const k of [.2, .4, .6, .8]) rows.push([rc + cos(k * PI) * lip, y1 + sin(k * PI) * lip, 1]); const split = rows.length; rows.push([ri(y1), y1, .4], [ri(y1), y1, .4]); rows.splice(split, 1); rows.push([ri(y1 - lip * 2), y1 - lip * 2]);
  for (const y of steps(y1 - lip * 5, floor + bowl, tall)) rows.push([ri(y), y]); const rb = ri(floor + bowl); for (const k of [.25, .5, .75, 1]) rows.push([rb - bowl * (1 - cos(k * PI / 2)), floor + bowl * (1 - sin(k * PI / 2))]); rows.push([rb * .4, floor], [0, floor]); return { rows, split };
}
// Рюмка: девять граней дугами, толстое дно. Стоит: на донышке остаток водки (для луча это то же стекло, только дно выше). Лежит: пустая
export function shotGlass(t) {
  const r = t.r, e = t.h / 2, k = y => clamp((y + e) / t.h), ro = y => r * mix(.765, .985, k(y)), ri = y => ro(y) - r * mix(.135, .062, k(y)), base = -e, top = e, floor = -e + (t.lie ? .36 : .54), cut = [9, arch(9, -e + .62, e - .30)];
  return vessel({ ...cupRows({ ro, ri, base, floor, top, foot: .055, bowl: t.lie ? .16 : .05, tall: 4, ys: [...steps(-e + .2, -e + .62, 2), ...[.25, .5, .72, .88, .97, 1.02].map(q => mix(-e + .62, e - .30, q))] }), ro, ri, base, floor, top, cut, seg: 72, tint: '#cfe2dc', dense: .42 });
}
// Гранёный стакан: шестнадцать граней дугами, над ними гладкий ободок
export function facetedGlass(t) {
  const r = t.r, e = t.h / 2, k = y => clamp((y + e) / t.h), ro = y => r * mix(.80, .985, k(y)), ri = y => ro(y) - r * mix(.095, .055, k(y)), base = -e, top = e, floor = -e + .46, y1 = e - .95, cut = [16, arch(16, y1 - .55, y1)];
  return vessel({ ...cupRows({ ro, ri, base, floor, top, foot: .08, bowl: .24, tall: 5, ys: [...steps(-e + .3, y1 - .55, 3), ...[.25, .5, .72, .88, .97, 1.03].map(q => mix(y1 - .55, y1, q)), y1 + .35] }), ro, ri, base, floor, top, cut, seg: 96, tint: '#cfe2dc', dense: .34 });
}
// Бутылка: вогнутое толстое дно, плечи, горлышко с кольцом. Верх закрыт: в горлышко не заглядываем
export function bottleGlass(t) {
  const { r, h } = t, n = t.neck, e = h / 2, top = e + n.h, sh = 1.45, R = r * .985, N = n.r * .97, ro = y => y < e - sh ? R : y < e ? mix(R, N, soft(e - sh, e, y)) : N, ri = y => ro(y) - mix(.115, .085, soft(e - sh, e, y)), base = -e, floor = -e + .42;
  const rows = [[0, -e + .26], [R * .45, -e + .20], [R * .74, -e + .05], [R * .84, -e], [R * .93, -e + .02], [R * .985, -e + .09], [R, -e + .22], [R, -e + .9], [R, 0], [R, e - sh], ...[.12, .25, .38, .5, .62, .75, .88, 1].map(q => { const y = e - sh + sh * q; return [ro(y), y]; }), [N, e + n.h * .6], [N, top - .56], [n.r * 1.16, top - .50, .3], [n.r * 1.20, top - .42, .3], [n.r * 1.16, top - .33, .3], [N, top - .28], [n.r * 1.03, top - .10, .2], [n.r * 1.02, top - .03, .8], [n.r * .92, top, 1], [n.r * .80, top - .03, .8]], split = rows.length;
  rows.push([n.r * .78, top - .06, .3]); for (const y of [e + n.h * .5, e, e - sh * .25, e - sh * .5, e - sh * .75, e - sh, 0, floor + .22]) rows.push([ri(y), y]); const q = ri(floor + .22); for (const k of [.33, .66, 1]) rows.push([q - .22 * (1 - cos(k * PI / 2)), floor + .22 * (1 - sin(k * PI / 2))]); rows.push([q * .5, floor + .06], [0, floor + .12]);
  return vessel({ rows, split, ro, ri, base, floor, top, open: false, seg: 48, tint: '#c4e0d6', dense: .30 });
}
// Чем одеты вещи стола, как THINGS в stol-vid.js. Этикетка и фольга бутылки прежние
export const STEKLO = { ryumka: t => ({ c: shotGlass(t) }), stakan: t => ({ c: facetedGlass(t) }), butylka: (t, i, more) => { const e = t.h / 2, y = e + t.neck.h * .34; label.stLab.value.fromArray(more.ink('pos-etiketka')); label.stLabY.value.set(-e + 1.45, e - 1.95, y, y + .66); return { g: POSUDA_THINGS.butylka(t, i, more).g, c: bottleGlass(t) }; } };
