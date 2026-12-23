// Мастерская: лепит вещи из формул (SDF), освещает, проходит по ним живописным фильтром и складывает в атласы.
// В игру едут только готовые картинки, поэтому здесь можно считать сколько угодно долго.
import { LIB } from './glsl.js';

const VS = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

// Свет мира. key солнце, sky сверху, ground отсвет снизу, rim контровой
export const LIGHTS = {
  day: { dir: [-.42, .78, .5], key: [1.62, 1.26, .78], sky: [.2, .36, .6], ground: [.1, .15, .2], rim: [.6, .95, .85], shade: [.12, .2, .45] },
};

const SCULPT = (a) => `#version 300 es
precision highp float; precision highp int;
in vec2 v; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oN;
uniform vec4 uRect; uniform vec2 uSize; uniform float uPitch; uniform vec3 uKey, uKeyC, uSky, uGround, uRim, uShade; uniform float uSeed; uniform float uDeep; uniform vec2 uRect2;
${LIB}
${a.glsl}
float D(vec3 p) { return map(p).x; }
uniform int uZero; // цикл вместо четырёх вызовов: иначе map вклеивается много раз и шейдер собирается полминуты
vec3 nor(vec3 p) { vec3 n = vec3(0.); for (int i = uZero; i < 4; i++) { vec3 e = .5773 * (2. * vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) - 1.); n += e * D(p + e * ${(a.eps ?? .7).toFixed(2)}); } float l = length(n); return l > 1e-6 && l < 1e6 ? n / l : vec3(0., 0., 1.); }
float shadow(vec3 p, vec3 l) { float r = 1., t = 3.; for (int i = uZero; i < 48; i++) { float h = D(p + l * t); r = min(r, 7. * h / t + .06); t += clamp(h, 1.5, 22.); if (r < .02 || t > 420.) break; } return sat(r); }
float occl(vec3 p, vec3 n) { float o = 0., s = 1.; for (int i = uZero; i < 6; i++) { float h = 2. + 7. * float(i) * (1. + float(i) * .35); o += (h - D(p + n * h)) * s / h; s *= .72; } return sat(1. - o * .42); }
// Отражение для меди и лака: светлое небо, тёмный лес у горизонта, тёплый низ
vec3 env(vec3 d) { float y = d.y + .12 * noise(d * 5.); vec3 c = mix(uGround * 1.2, uShade * .35, smoothstep(-.7, -.02, y)); c = mix(c, uSky * 2.1 + uKeyC * .5, smoothstep(.02, .34, y)); c += uKeyC * 1.9 * smoothstep(.86, .97, dot(d, uKey)); return c; }
void main() {
  vec2 px = uRect.xy + v * uRect.zw; vec3 ro = vec3(px, uDeep), rd = vec3(0., 0., -1.);
  // Чуть сверху: видно верх шляпок и полок
  float c = cos(uPitch), s = sin(uPitch); mat3 R = mat3(1., 0., 0., 0., c, s, 0., -s, c); // наклон вещи к зрителю
  ro = transpose(R) * ro; rd = transpose(R) * rd; vec3 V = -rd, K = transpose(R) * uKey;
  float t = 0.; vec2 h; bool hit = false;
  for (int i = 0; i < 220; i++) { h = map(ro + rd * t); if (h.x < .18) { hit = true; break; } t += h.x * ${(a.step ?? .85).toFixed(2)}; if (t > uDeep * 2.2) break; }
  if (!hit) { oC = vec4(0.); oN = vec4(0.); return; }
  vec3 p = ro + rd * t, n = nor(p); M m = M(vec3(.6), .25, 24., 0., 0., 0., 1.); mat(h.y, p, n, m);
  float ao = occl(p, n), sh = shadow(p + n * 1.5, K), dl = dot(n, K);
  float brush = ${a.tileX ? `fbmX(p + 3., ${a.w.toFixed(1)}, .035)` : 'fbm(p * .035 + 3.)'} - .5, fine = ${a.tileX ? `fbmX(p + 9., ${a.w.toFixed(1)}, .11)` : 'fbm(p * .11 + 9.)'} - .5;                 // свет ложится мазками, граница тени рваная
  float lit = smoothstep(-.12, .72, dl + brush * .42 + fine * .12) * mix(.18, 1., sh);
  float up = (transpose(R) * vec3(0., 1., 0.)).y; float hemi = dot(n, transpose(R) * vec3(0., 1., 0.)) * .5 + .5;
  vec3 amb = mix(uGround, uSky, hemi) * mix(.32, 1., ao);
  vec3 alb = m.c * (1. + brush * .35 + fine * .18);
  vec3 dark = mix(alb, pow(alb, vec3(1.35)) * 1.25 + uShade * .07, .6);                                // в тени цвет гуще и холоднее
  vec3 col = dark * amb * 1.25 + alb * uKeyC * lit * mix(.6, 1., ao);
  float thin = sat((D(p - n * 9. ) + 9.) / 9.); col += m.sss * m.c * uKeyC * (thin * .22 + sat(-dl) * .4 * sat(1. - sh * .3)) * mix(.4, 1., ao); // свет сквозь лист
  vec3 H = normalize(K + V), rf = reflect(-V, n); float sp = pow(sat(dot(n, H)), m.gloss) * m.spec * mix(.15, 1., sh); col += uKeyC * sp * (1. + brush);
  if (m.metal > 0.) { vec3 e = env(normalize(rf + (fine * .22))); vec3 mc = m.c * (e * mix(.45, 1., ao) * 1.15 + lit * uKeyC * .28) + uKeyC * pow(sat(dot(n, H)), m.gloss * 2.) * m.spec * 1.6 * sh; col = mix(col, mc, m.metal); }
  float fr = pow(1. - sat(dot(n, V)), 2.6); col += uRim * fr * m.rim * mix(.12, .75, hemi) * mix(.35, 1., ao) * (.7 + brush);
  col = mix(col, m.c, sat(m.glow)) + m.c * max(m.glow - 1., 0.);
  if (isnan(col.r + col.g + col.b) || isinf(col.r + col.g + col.b)) col = m.c * .5;                                            // считать не вышло (NaN): просто цвет вещи
  vec3 N = R * n; float fd = ${(a.fade ?? 0).toFixed(1)} > 0. ? smoothstep(0., 1., (px.y - uRect2.y) / ${(a.fade || 1).toFixed(1)} + (${a.tileX ? `fbmX(vec3(px, 0.), ${a.w.toFixed(1)}, .03)` : 'fbm(vec3(px, 0.) * .03)'} - .5) * 1.1) : 1.; oC = vec4(max(col, 0.) * fd, fd); oN = vec4(N * .5 + .5, 1.);
}`;

// Живописный фильтр Кувахары вдоль мазка: гладит внутри пятна и держит край. Сначала находим, куда идёт форма
const TENSOR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px;
vec3 g(vec2 d) { vec4 c = texture(t, v + d * px); return c.rgb / max(c.a, .02) * smoothstep(0., .5, c.a); }
void main() { vec3 x = (g(vec2(1,-1)) + 2.*g(vec2(1,0)) + g(vec2(1,1)) - g(vec2(-1,-1)) - 2.*g(vec2(-1,0)) - g(vec2(-1,1))) * .25, y = (g(vec2(-1,1)) + 2.*g(vec2(0,1)) + g(vec2(1,1)) - g(vec2(-1,-1)) - 2.*g(vec2(0,-1)) - g(vec2(1,-1))) * .25; o = vec4(dot(x, x), dot(y, y), dot(x, y), 1.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float r;
void main() { vec4 s = vec4(0.); float w = 0.; for (float i = -14.; i <= 14.; i++) { float k = exp(-i * i / (2. * r * r)); s += texture(t, v + px * i) * k; w += k; } o = s / w; }`;
const KUWAHARA = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t, g; uniform vec2 px; uniform float R, wild;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c0 = texture(t, v); if (c0.a < .002) { o = vec4(0.); return; }
  vec3 G = texture(g, v).xyz; float tr = G.x + G.y, d = sqrt(max((G.x - G.y) * (G.x - G.y) + 4. * G.z * G.z, 0.)), l1 = .5 * (tr + d), l2 = .5 * (tr - d);
  vec2 dir = vec2(l1 - G.x, -G.z); dir = dot(dir, dir) > 1e-12 ? normalize(dir) : G.x > G.y ? vec2(0., 1.) : vec2(1., 0.); float A = tr > 1e-7 ? (l1 - l2) / tr : 0.;
  float a = R * clamp((1. + A) , .5, 2.), b = R * clamp(1. / (1. + A), .5, 2.); mat2 M = mat2(dir.x / a, -dir.y / b, dir.y / a, dir.x / b);
  vec4 m[8]; vec3 s[8]; for (int k = 0; k < 8; k++) { m[k] = vec4(0.); s[k] = vec3(0.); }
  float mr = 2. * R; int I = int(ceil(mr));
  for (int y = -I; y <= I; y++) for (int x = -I; x <= I; x++) {
    vec2 q = M * vec2(x, y); float r2 = dot(q, q); if (r2 > 1.) continue; vec4 c = texture(t, v + vec2(x, y) * px); if (c.a < .01) continue; vec3 u = c.rgb / c.a;
    float an = atan(q.y, q.x); float w0 = exp(-3.125 * r2) * c.a;
    for (int k = 0; k < 8; k++) { float da = abs(mod(an - float(k) * .785398 + 3.14159, 6.28318) - 3.14159); if (da > .9 && r2 > .0004) continue; float w = w0 * (1. - da * .7); m[k] += vec4(u * w, w); s[k] += u * u * w; }
  }
  vec4 z = vec4(0.); for (int k = 0; k < 8; k++) { if (m[k].w < 1e-5) continue; vec3 mu = m[k].rgb / m[k].w, sd = abs(s[k] / m[k].w - mu * mu); float sg = sd.r + sd.g + sd.b, w = 1. / (1. + pow(min(420. * sg, 400.), 4.)); z += vec4(mu * w, w); }
  vec3 c = z.w > 1e-30 ? z.rgb / z.w : c0.rgb / c0.a; o = vec4(c * c0.a, c0.a);
}`;
// Щетина вдоль мазка, тёмная кромка вещи, цвет
const FINISH = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t, g, raw; uniform vec2 px; uniform float ink, grain, sat_, gain; uniform vec3 inkC;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
vec3 tone(vec3 x) { x *= gain; return (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); }
void main() {
  vec4 c = texture(t, v); if (c.a < .002) { o = vec4(0.); return; } vec3 u = c.rgb / c.a;
  vec3 G = texture(g, v).xyz; float d = sqrt(max((G.x - G.y) * (G.x - G.y) + 4. * G.z * G.z, 0.)), l1 = .5 * (G.x + G.y + d); vec2 dir = vec2(l1 - G.x, -G.z); dir = dot(dir, dir) > 1e-12 ? normalize(dir) : G.x > G.y ? vec2(0., 1.) : vec2(1., 0.);
  float s = 0., w = 0.; for (float i = -9.; i <= 9.; i++) { float k = 1. - abs(i) / 10.; s += vn((v / px + dir * i * 1.1) * .62) * k; w += k; } s = s / w - .5; // щетина: шум, размазанный вдоль формы
  u *= 1. + s * grain;
  vec3 e = texture(raw, v).rgb / max(texture(raw, v).a, .01); u = mix(u, e, .18);         // чуть исходных подробностей
  float a = c.a, edge = 1.; for (int i = 0; i < 12; i++) { float q = float(i) * .5236; edge = min(edge, texture(t, v + vec2(cos(q), sin(q)) * px * ink).a); }
  u = mix(u, u * inkC, (1. - edge) * step(.01, ink) * .85);
  u = tone(u); float L = dot(u, vec3(.2126, .7152, .0722)); u = max(mix(vec3(L), u, sat_), 0.); u = pow(u, vec3(1. / 2.2)); o = vec4(u * a, a);
}`;
// То же для уже раскрашенного: только щетина и кромка
const TOUCH = FINISH.replace('vec3 e = texture(raw, v).rgb / max(texture(raw, v).a, .01); u = mix(u, e, .18);', '').replace(/u = tone\(u\);.*?pow\(u, vec3\(1\. \/ 2\.2\)\);/, '').replace('uniform sampler2D t, g, raw;', 'uniform sampler2D t, g;');
const COPY = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform float un; void main() { vec4 c = texture(t, v); if (un > .5) c.rgb /= max(c.a, 1e-4); o = c; }`;

export function createStudio() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const cache = new Map();
  function program(fs, name = '') {
    if (cache.has(fs)) return cache.get(fs);
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s), at = +/0:(\d+)/.exec(log)?.[1]; throw new Error(`${name}: ${log}\n${src.split('\n').slice(Math.max(0, at - 3), at + 1).join('\n')}`); }
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name: n } = gl.getActiveUniform(p, i); u[n] = gl.getUniformLocation(p, n); }
    const out = { p, u }; cache.set(fs, out); return out;
  }
  function target(w, h, n = 1, wrap = gl.CLAMP_TO_EDGE) {
    const fb = gl.createFramebuffer(), tex = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let i = 0; i < n; i++) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); tex.push(t);
    }
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { fb, tex, w, h, free() { tex.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(fb); } };
  }
  function pass(fs, to, uniforms, name) {
    const { p, u } = program(fs, name); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null); gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height); let unit = 0;
    for (const [k, val] of Object.entries(uniforms)) {
      const l = u[k]; if (l === undefined) continue;
      if (val instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, val); gl.uniform1i(l, unit++); }
      else if (typeof val === 'number') gl.uniform1f(l, val); else gl[`uniform${val.length}fv`](l, val);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const wait = () => new Promise(r => setTimeout(r));

  // Вещь → { color: canvas, normal: canvas }. Поля вещи: name, w, h (пиксели), glsl, at: [x0, y0] левый нижний угол в координатах лепки (без него стоит на полу по середине),
  // pitch наклон к зрителю, light, tileX: бесшовная по x (лепка сама должна сходиться), paint: сила живописи, ink: тёмная кромка в пикселях, grain, sat, gain, deep: глубина
  async function sculpt(a) {
    const { k = 1.5 } = a, w = Math.round(a.w * k), h = Math.round(a.h * k), SS = a.ss ?? 2, W = w * SS, H = h * SS, U = SS * k, L = { ...LIGHTS.day, ...(typeof a.light === 'string' ? LIGHTS[a.light] : a.light) }, len = Math.hypot(...L.dir);
    const fs = SCULPT(a), wrap = a.tileX ? gl.REPEAT : gl.CLAMP_TO_EDGE, big = target(W, H, 2, wrap), [x0, y0] = a.at ?? [-a.w / 2, 0], { p, u } = program(fs, a.name), S = 384;
    gl.disable(gl.BLEND);
    const set = () => { gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, big.fb); gl.uniform1f(u.uPitch, a.pitch ?? .2); gl.uniform3fv(u.uKey, L.dir.map(q => q / len)); gl.uniform3fv(u.uKeyC, L.key); gl.uniform3fv(u.uSky, L.sky); gl.uniform3fv(u.uGround, L.ground); gl.uniform3fv(u.uRim, L.rim); gl.uniform3fv(u.uShade, L.shade); if (u.uSeed) gl.uniform1f(u.uSeed, a.seed ?? 0); gl.uniform1f(u.uDeep, a.deep ?? 700); if (u.uRect2) gl.uniform2f(u.uRect2, x0, y0); };
    for (let y = 0; y < H; y += S) for (let x = 0; x < W; x += S) { // по кускам: длинный кадр Windows обрывает
      const tw = Math.min(S, W - x), th = Math.min(S, H - y); set(); gl.viewport(x, y, tw, th); gl.uniform4f(u.uRect, x0 + x / U, y0 + y / U, tw / U, th / U); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await wait();
    }
    const px = [1 / W, 1 / H], mk = () => target(W, H, 1, wrap), g0 = mk(), g1 = mk(), k0 = mk(), k1 = mk(), paint = a.paint ?? 1;
    let from = big.tex[0];
    for (const [i, R] of (paint > 0 ? [4.2 * paint, 2.6 * paint] : []).entries()) {
      pass(TENSOR, g0, { t: from, px }); pass(BLUR, g1, { t: g0.tex[0], px: [px[0], 0], r: 5 }); pass(BLUR, g0, { t: g1.tex[0], px: [0, px[1]], r: 5 });
      pass(KUWAHARA, i ? k1 : k0, { t: from, g: g0.tex[0], px, R: R * SS / 2 + .5, wild: 0 }); from = (i ? k1 : k0).tex[0]; gl.finish(); await wait();
    }
    pass(TENSOR, g0, { t: from, px }); pass(BLUR, g1, { t: g0.tex[0], px: [px[0], 0], r: 6 }); pass(BLUR, g0, { t: g1.tex[0], px: [0, px[1]], r: 6 });
    canvas.width = W; canvas.height = H; const f = mk(); pass(FINISH, f, { t: from, g: g0.tex[0], raw: big.tex[0], px, ink: (a.ink ?? 0) * SS, grain: a.grain ?? .3, sat_: a.sat ?? 1.12, gain: a.gain ?? .95, inkC: a.inkC ?? [.22, .16, .3] });
    pass(COPY, null, { t: f.tex[0], un: 0 }); const color = shrink(canvas, w, h);
    pass(BLUR, g1, { t: big.tex[1], px: [px[0], 0], r: 1.6 * SS }); pass(BLUR, g0, { t: g1.tex[0], px: [0, px[1]], r: 1.6 * SS }); pass(COPY, null, { t: g0.tex[0], un: 1 }); const normal = shrink(canvas, w, h);
    for (const t of [big, g0, g1, k0, k1, f]) t.free(); gl.deleteProgram(p); cache.delete(fs);
    return { ...a, k, at: [x0, y0], glsl: undefined, color, normal };
  }
  // Составная вещь: кисть ставит уже слепленные листья, цветы, ветки. draw(kit) рисует, потом по всему ложится тот же живописный фильтр
  async function compose(a, made) {
    const { k = 1.5 } = a, w = Math.round(a.w * k), h = Math.round(a.h * k), [x0, y0] = a.at ?? [-a.w / 2, 0], mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const color = mk(), x = color.getContext('2d'); x.imageSmoothingQuality = 'high'; x.setTransform(k, 0, 0, -k, -x0 * k, h + y0 * k); // дальше всё в единицах, y вверх, как в лепке
    let n = 1; const rnd = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }; n = (a.seed ?? 7) * 7919 + 3;
    // tint: цвет, на который умножаем; shade 0..1 темнее и холоднее; lit 0..1 светлее и теплее
    const tinted = new Map(), stamp = (name, px, py, { scale = 1, rot = 0, flip = 1, tint = null, shade = 0, lit = 0, alpha = 1, dark = a.dark ?? '#16243f', light = a.lit ?? '#fff0a0' } = {}) => {
      const s = made.get(name); if (!s) throw new Error(`${a.name}: нет вещи ${name}`);
      const q = v => Math.round(v * 10) / 10, key = [name, tint, q(shade), q(lit)].join(); let img = tinted.get(key);
      if (!img) { img = document.createElement('canvas'); img.width = s.color.width; img.height = s.color.height; const i = img.getContext('2d'); i.drawImage(s.color, 0, 0); const wash = (c, al, op) => { i.globalCompositeOperation = op; i.globalAlpha = al; i.fillStyle = c; i.fillRect(0, 0, img.width, img.height); i.globalCompositeOperation = 'destination-in'; i.globalAlpha = 1; i.drawImage(s.color, 0, 0); };
        if (tint) wash(tint, 1, 'multiply'); if (q(shade)) wash(dark, q(shade), 'source-over'); if (q(lit)) wash(light, q(lit) * .7, 'soft-light'), wash(light, q(lit) * .25, 'screen'); tinted.set(key, img); }
      x.save(); x.globalAlpha = alpha; x.translate(px, py); x.rotate(rot); x.scale(scale * flip, scale); x.scale(1, -1); x.drawImage(img, s.at[0], -(s.at[1] + s.h), s.w, s.h); x.restore();
    };
    a.draw({ x, rnd, stamp, w: a.w, h: a.h, span: (p, q) => p + (q - p) * rnd() });
    if (a.foot) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(0, h, 0, h - a.foot * k); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; } // низ растворяется в траве
    const paint = a.paint ?? .7; if (paint) { const f = filter(color, paint, a); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.drawImage(f, 0, 0); }
    return { ...a, k, at: [x0, y0], draw: undefined, color, normal: puff(color, (a.puff ?? 26) * k) };
  }
  // Объём по силуэту: край загибается, середина смотрит на нас. Для составных вещей этого хватает
  function puff(c, r) {
    const { width: w, height: h } = c, q = 4, W = Math.ceil(w / q), H = Math.ceil(h / q), s = document.createElement('canvas'); s.width = W; s.height = H; const x = s.getContext('2d', { willReadFrequently: true }); x.filter = `blur(${r / q / 2}px)`; x.drawImage(c, 0, 0, W, H); x.filter = 'none';
    const d = x.getImageData(0, 0, W, H), src = d.data, out = new ImageData(W, H), at = (i, j) => { const o = (Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))) * 4; return src[o + 3] / 255 * .75 + (src[o] + src[o + 1] + src[o + 2]) / 765 * .5; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const nx = (at(i - 1, j) - at(i + 1, j)) * r / q * 1.1, ny = (at(i, j + 1) - at(i, j - 1)) * r / q * 1.1, l = Math.hypot(nx, ny, 1), o = (j * W + i) * 4; out.data[o] = (nx / l * .5 + .5) * 255; out.data[o + 1] = (ny / l * .5 + .5) * 255; out.data[o + 2] = (1 / l * .5 + .5) * 255; out.data[o + 3] = 255; }
    x.putImageData(out, 0, 0); return shrink(s, w, h);
  }
  // Живописный фильтр поверх готовой картинки
  function filter(c, paint, a) {
    const W = c.width, H = c.height, px = [1 / W, 1 / H], src = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, a.tileX ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    const t = [0, 1, 2].map(() => target(W, H, 1, a.tileX ? gl.REPEAT : gl.CLAMP_TO_EDGE)); pass(TENSOR, t[0], { t: src, px }); pass(BLUR, t[1], { t: t[0].tex[0], px: [px[0], 0], r: 4 }); pass(BLUR, t[0], { t: t[1].tex[0], px: [0, px[1]], r: 4 });
    pass(KUWAHARA, t[2], { t: src, g: t[0].tex[0], px, R: 3 * paint + .5, wild: 0 }); canvas.width = W; canvas.height = H;
    pass(TOUCH, null, { t: t[2].tex[0], g: t[0].tex[0], px, ink: a.ink ?? 0, grain: a.grain ?? .22, inkC: a.inkC ?? [.22, .16, .3] }); const out = shrink(canvas, W, H); t.forEach(q => q.free()); gl.deleteTexture(src); return out;
  }
  function shrink(from, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h); return c; }
  const make = (a, made) => a.draw ? compose(a, made) : sculpt(a);
  return { make, gl };
}
