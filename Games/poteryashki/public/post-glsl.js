// Тексты шейдеров для post.js. Во всех промежуточных картинках строка 0 это верх экрана, переворачивает только последний проход.
// Свет складываем в квадратах (почти как в жизни), на экран возвращаем корнем.
export const LIGHTS = 24, WAVES = 6;

export const VERT = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const HEAD = `precision highp float;
precision highp sampler2D;
in vec2 uv;
const vec3 EYE = vec3(.299, .587, .114);
`;

// Что в кадре светится. Кремовые ярлыки и белая пена яркие, но не лампы: чистому цвету верим больше, чем белому,
// а большому ровному пятну меньше, чем огоньку: светится его край, а надпись внутри остаётся чёткой
export const PREP = `${HEAD}
uniform sampler2D src; uniform vec2 px, knee; uniform float aspect; out vec4 o;
float key(vec3 c) { float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); return smoothstep(knee.x, knee.y, mix(dot(c, EYE), hi, .35)) * mix(.18, 1., smoothstep(.1, .6, (hi - lo) / (hi + .001))); }
vec4 take(vec2 d) { vec3 c = textureLod(src, uv + d * px, 0.).rgb; c = c * c * key(c); return vec4(c, 1.) / (1. + dot(c, EYE)); } // одинокая искра не должна мигать на весь экран
float around(vec2 d) { vec3 c = textureLod(src, uv + d * vec2(1. / aspect, 1.), 0.).rgb; return smoothstep(.45, .9, dot(c, EYE)); }
void main() {
  vec4 s = take(vec2(-1., -1.)) + take(vec2(1., -1.)) + take(vec2(-1., 1.)) + take(vec2(1., 1.));
  float full = (around(vec2(0., -.03)) + around(vec2(0., .03)) + around(vec2(-.034, 0.)) + around(vec2(.034, 0.))) * .25;
  o = vec4(s.rgb / s.a * (1. - .9 * smoothstep(.2, .9, full)), 1.);
}`;

// Насколько светло вокруг точки с обеих сторон. Темнее соседей со всех сторон значит мелочь на светлом: буква на ярлыке, зрачок. Их свет заливать не должен
export const BODY = `${HEAD}
uniform sampler2D src; uniform float aspect; out vec4 o;
float s(vec2 d) { return dot(textureLod(src, uv + d * vec2(1. / aspect, 1.) / 1080., 0.).rgb, EYE); }
float spot(vec2 d) { return (s(d + vec2(-3., -2.)) + s(d + vec2(3., -1.)) + s(d + vec2(0., 3.))) / 3.; }
void main() { float a = min(spot(vec2(-10., 0.)), spot(vec2(10., 0.))), b = min(spot(vec2(0., -10.)), spot(vec2(0., 10.))); o = vec4(vec3(mix(min(a, b), max(a, b), .42)), 1.); }`;

export const DOWN = `${HEAD}
uniform sampler2D src; uniform vec2 px; out vec4 o;
vec3 s(float x, float y) { return textureLod(src, uv + vec2(x, y) * px, 0.).rgb; }
void main() {
  vec3 c = s(0., 0.) * .125 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125;
  c += (s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.)) * .0625 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * .03125;
  o = vec4(c, 1.);
}`;

export const UP = `${HEAD}
uniform sampler2D src; uniform vec2 px; uniform float gain; out vec4 o;
vec3 s(float x, float y) { return textureLod(src, uv + vec2(x, y) * px, 0.).rgb; }
void main() {
  vec3 c = s(0., 0.) * 4. + (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) * 2. + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.);
  o = vec4(c * gain / 16., 1.);
}`;

const NOISE = `
uint mixed(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; return v.x ^ (v.x >> 15u); }
float dice(uvec3 v) { return float(mixed(v) >> 8u) / 16777215.; }
`;

// Лучи: свет ярких мест тянется прочь от источника, плюс широкие медленные полосы, как в пыльной комнате
export const RAYS = `${HEAD}${NOISE}
uniform sampler2D src; uniform vec2 sun; uniform vec3 ray; uniform float aspect, power, t; out vec4 o;
float cell(vec2 p) { return dice(uvec3(ivec3(floor(p.x) + 900., floor(p.y) + 900., 7.))); }
float soft(vec2 p) { vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cell(p), cell(p + vec2(1., 0.)), f.x), mix(cell(p + vec2(0., 1.)), cell(p + 1.), f.x), f.y); }
void main() {
  vec2 way = (sun - uv) * .55; vec3 sum = vec3(0.); float w = 1., all = 0.;
  for (int i = 0; i < 20; i++) { sum += textureLod(src, uv + way * (float(i) + .5) / 20., 0.).rgb * w; all += w; w *= .93; }
  sum = max(vec3(0.), sum / all - .03);
  vec2 d = (uv - sun) * vec2(aspect, 1.); float far = length(d); d /= far + .0001; // шум по направлению, а не по углу: шва нет, где бы ни стоял источник
  float band = soft(d * 9. + vec2(t * .05, 3.)) * .65 + soft(d * 19. - vec2(t * .07, 5.)) * .35;
  float fade = smoothstep(1.35, .25, far) * smoothstep(1.02, .35, uv.y);
  o = vec4((sum * ray * .9 + ray * smoothstep(.42, .85, band) * fade * .115) * power, 1.);
}`;

export const LAMP = `${HEAD}
uniform vec4 place[${LIGHTS}]; uniform vec3 color[${LIGHTS}]; uniform int count; uniform float aspect; out vec4 o;
void main() {
  vec2 p = vec2(uv.x * aspect, uv.y); vec3 sum = vec3(0.);
  for (int i = 0; i < ${LIGHTS}; i++) {
    if (i >= count) break;
    vec4 l = place[i]; float d = length(p - l.xy) * l.z, f = max(0., 1. - d * d);
    sum += color[i] * color[i] * (f * f / (1. + 5. * d * d) * l.w); // к краю круга ровно ноль, границы не видно
  }
  o = vec4(sum, 1.);
}`;

export const FINAL = `${HEAD}${NOISE}
uniform sampler2D src, halo, lamps, body; uniform vec3 tint, low, high, mood; uniform float lamp, dim, flash, aspect; uniform uint seed; out vec4 o;
#ifdef WARP
uniform vec4 ring[${WAVES}]; uniform int rings, taps; uniform vec2 fly; uniform float hot, t;
#endif
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y), q = p * 2. - 1.; float crest = 0.; vec3 c;
#ifdef WARP
  // shift: куда уехала точка, trail: вдоль чего её размазать и расслоить. Всё в долях высоты
  vec2 shift = vec2(0.), trail = vec2(0.), here = vec2(p.x * aspect, p.y);
  for (int i = 0; i < ${WAVES}; i++) {
    if (i >= rings) break;
    vec4 r = ring[i]; vec2 d = here - r.xy; float far = length(d) + .0001, out1 = 1. - (1. - r.z) * (1. - r.z), fade = (1. - r.z) * (1. - r.z) * r.w;
    float k = (far - out1 * (.24 + .1 * r.w)) / (.03 + .035 * r.z), bump = exp(-k * k) * fade;
    shift += d / far * k * bump * .017; trail += d / far * bump * .005; crest += bump * smoothstep(-.6, .5, k);
  }
  float low1 = smoothstep(.42, 1., p.y) * hot;
  shift += vec2(sin(p.y * 74. - t * 6.1 + sin(here.x * 7. + t * 1.3) * 2.2) + .6 * sin(p.y * 41. - t * 4.3 + here.x * 13.), .5 * sin(here.x * 31. + p.y * 38. - t * 5.2)) * low1 * .0013;
  float rush = min(1., length(fly)), rim = smoothstep(.6, 1.4, length(q * vec2(1., .92))) * (1. - .45 * clamp(dot(q, fly), 0., 1.)); // впереди мажем меньше: туда садиться
  trail += fly * rim * .038 + q * vec2(aspect, 1.) * rim * rush * .0035;
  vec2 flat1 = vec2(1. / aspect, 1.); p += shift * flat1; trail *= flat1;
  if (dot(trail, trail) > 1e-7) { // красный берём ближе к началу следа, синий к концу: это и смаз, и расслоение
    float j = dice(uvec3(uvec2(gl_FragCoord.xy), 3u)) * .7 - .35; vec3 sum = vec3(0.), all = vec3(0.);
    for (int i = 0; i < 7; i++) { if (i >= taps) break; float a = (float(i) + .5 + j) / float(taps); vec3 w = vec3(1.5 - a, 1.12 - abs(a - .5) * .5, .5 + a); sum += textureLod(src, p + trail * (a - .5), 0.).rgb * w; all += w; }
    c = sum / all;
  } else c = textureLod(src, p, 0.).rgb;
#else
  c = textureLod(src, p, 0.).rgb;
#endif
  float y = dot(c, EYE); vec3 x = c * c, light = textureLod(lamps, p, 0.).rgb * lamp;
  x *= mix(dim, 1., smoothstep(.45, .92, y)) + light * 1.7 * (1. - y) * (1. - y); // светлые кромки не темнеют никогда: по ним прыгают. И белое остаётся белым
  x += light * .04 * (1. - y) * (1. - y);
#ifdef GLOW
  float round1 = textureLod(body, p, 0.).r, keep = 1. - .85 * smoothstep(.27, .43, round1) * smoothstep(.05, .2, round1 - y);
  vec3 g = textureLod(halo, p, 0.).rgb; float k1 = max(g.r, max(g.g, g.b));
  x += g * k1 / (k1 + .022) / (1. + 1.4 * k1) * tint * keep * (1. - .8 * y); // слабую дымку по всему кадру гасим, большое пятно не заливает всё вокруг
#endif
#ifdef WARP
  x += vec3(1., .95, .85) * min(1., crest) * .13 + vec3(1., .36, .1) * low1 * low1 * .035;
#endif
  x *= 1. - mood.z * smoothstep(.45, 1.7, dot(q, q));
  x = x * (1. + flash * 1.7) + vec3(1., .86, .66) * flash * flash * .13;
  float top = max(x.r, max(x.g, x.b)); if (top > .8) x *= (.8 + .2 * (1. - exp((.8 - top) * 5.))) / top; // пересвет сгибаем, а не срезаем: цвет остаётся
  c = sqrt(x);
  c = mix(c, c * c * (3. - 2. * c), mood.x); y = dot(c, EYE);
  c = mix(vec3(y), c, mood.y) * mix(vec3(1.), high, y) + low * (1. - y) * (1. - y);
  uint r = mixed(uvec3(uvec2(gl_FragCoord.xy), seed)); float grain = float((r & 65535u) + (r >> 16u)) / 65535. - 1.;
  o = vec4(c + grain * (.0045 + .008 * (1. - y)), 1.);
}`;
