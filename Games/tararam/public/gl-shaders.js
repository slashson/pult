// Все шейдеры игры. Цвета складываются уже умноженными на прозрачность.
const NOISE = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }`;

// Сон и пробуждение. uWake: r сила цвета в этом месте мира, g сколько оно уже не спит, b только что проснулось, a докуда цвету хватит сил дойти
export const WAKE = .35;
const SLEEP = /* glsl */`
uniform sampler2D uWake, uNoise; uniform vec4 uWorld; uniform vec3 uSleepA, uSleepB, uSleepC; uniform vec3 uEdge; uniform float uTime;
vec3 wakeAt(vec2 p) { return textureLod(uWake, (p - uWorld.xy) / uWorld.zw, 0.).rgb; }
vec3 asleep(vec3 c) { float l = dot(c, vec3(.3, .52, .18)); vec3 r = mix(uSleepA, uSleepB, smoothstep(0., .42, l)); r = mix(r, uSleepC, smoothstep(.34, 1.05, l)); return mix(r, r * (c / max(l, .04)), .14); }
// c: цвет без прозрачности. Возвращает цвет с учётом сна и светящуюся кромку, где краска сейчас растекается
vec3 dream(vec3 c, vec2 p, float much, float a) {
  vec3 w = wakeAt(p); float n = texture(uNoise, p * .0021).r * .65 + texture(uNoise, p * .009 + .3).r * .35, e = w.r + (n - .5) * .2, k = smoothstep(${WAKE - .035}, ${WAKE + .035}, e);
  vec3 o = mix(asleep(c), c, max(k, 1. - much)); float rim = exp(-pow((e - ${WAKE}) / .045, 2.)) * w.b; return o + uEdge * rim * much * (.35 + dot(c, vec3(.5))) * 1.7;
}`;

export const SPRITE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos; layout(location = 1) in vec3 aUV; layout(location = 2) in vec4 aCol; layout(location = 3) in vec2 aTan; layout(location = 4) in vec4 aFx; layout(location = 5) in vec2 aPivot;
uniform vec4 uView, uCam, uWorld; uniform float uTime, uBeat, uPlay, uWind; uniform vec4 uHero[2]; uniform sampler2D uWake;
out vec3 vUV; out vec4 vCol; out vec2 vP; out vec3 vTan; out vec2 vFx;
void main() {
  vec2 p = aPos; float page = aUV.z, hand = 1., fade = 1.; if (page > 99.) { page -= 100.; hand = -1.; }
  vec2 pv = uPlay > .5 ? aPivot : uCam.xy + (aPivot - uView.xy) / uView.zw * uCam.zw; float age = 1.;
  if (aFx.x + aFx.w > 0.) age = textureLod(uWake, (pv - uWorld.xy) / uWorld.zw, 0.).g;
  if (aFx.w > 0.) { float s = mix(.5, 1. + .32 * exp(-5. * age) * sin(age * 17.), smoothstep(0., .22, age)); p = aPivot + (p - aPivot) * mix(1., s, aFx.w); }
  if (aFx.x < 0.) { float ph = aPivot.x * .0137 + aPivot.y * .0071, t = fract(uTime * 60. / (300. - aFx.x * 3.) + ph); p += vec2(sin(uTime * 1.1 + ph * 9.) * 10., aFx.x * t); fade = clamp(min(t, 1. - t) * 7., 0., 1.); }
  else if (aFx.x > 500.) { float a = uTime * (aFx.x - 1000.) * .01, c = cos(a), s = sin(a); vec2 d = p - aPivot; p = aPivot + vec2(d.x * c - d.y * s, d.x * s + d.y * c); }
  else if (aFx.x > 0.) {
    float ph = aPivot.x * .013 + aPivot.y * .021, w = sin(uTime * 1.5 + ph) * .55 + sin(uTime * 2.7 + ph * 1.9) * .3 + sin(uTime * .45 + aPivot.x * .0022) * .6;
    p.x += aFx.x * (w * mix(.12, 1., age) * uWind + uBeat * .22 * sin(ph * 3.) * age); p.y -= aFx.x * uBeat * .2 * age;
    if (uPlay > .5) for (int i = 0; i < 2; i++) { vec2 d = aPivot - uHero[i].xy; float k = exp(-dot(d, d) / 9000.); p.x += aFx.x * k * (sign(d.x) * .9 + clamp(uHero[i].z / 500., -1.6, 1.6)); p.y += aFx.x * k * .5; }
  }
  vec2 q = (p - uView.xy) / uView.zw; gl_Position = vec4(q.x, -q.y, 0., 1.);
  vUV = vec3(aUV.xy, page); vCol = aCol * fade; vP = uCam.xy + q * uCam.zw; vTan = vec3(aTan, hand); vFx = aFx.yz;
}`;

export const SPRITE_FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 vUV; in vec4 vCol; in vec2 vP; in vec3 vTan; in vec2 vFx; out vec4 o;
uniform sampler2DArray uColor, uNormal; uniform sampler2D uSolid; uniform vec4 uCam; uniform vec4 uFog, uFogS; uniform float uFogLow, uLit, uShade, uNear; uniform vec4 uHero[2]; uniform vec3 uTone; uniform int uN; uniform vec4 uL[16]; uniform vec3 uLC[16];
${SLEEP}
void main() {
  vec4 c = texture(uColor, vUV); c *= vCol; float a = c.a, raw = max(c.a, max(c.r, max(c.g, c.b))); if (raw < .003) discard;
  vec3 u = c.rgb / max(raw, .001);                                                           // у сияния прозрачность ноль, берём по яркости
  float self = clamp(vFx.x, 0., 1.);
  if (uLit > 0.) {
    vec3 n = texture(uNormal, vUV).xyz * 2. - 1.; n.x *= vTan.z; n = vec3(n.x * vTan.x + n.y * vTan.y, n.x * -vTan.y + n.y * vTan.x, n.z); // y нормали вверх, мира вниз
    float dark = texture(uSolid, (vP - uWorld.xy) / uWorld.zw).r; u *= mix(vec3(1.), vec3(.42, .4, .56), smoothstep(.5, .98, dark) * uShade * (1. - self));
    vec3 add = vec3(0.); for (int i = 0; i < uN; i++) { vec2 d = uL[i].xy - vP; float r = length(d) / uL[i].z; if (r > 1.) continue; vec3 l = normalize(vec3(d.x, -d.y, uL[i].z * .28)); float k = 1. - r; add += uLC[i] * k * k * uL[i].w * (.3 + .9 * max(dot(n, l), 0.)); }
    u = dream(u * uTone, vP, vFx.y * (1. - self * .6), a) ; u += u * add * uLit * 1.5 + add * uLit * .06 * (1. - self);
  } else u = dream(u * uTone, vP, vFx.y, a);
  float wk = smoothstep(${WAKE - .05}, ${WAKE + .1}, wakeAt(vP).r); vec4 f = mix(uFogS, uFog, wk); float low = smoothstep(-.4, 1., (vP.y - uCam.y) / uCam.w); u = mix(u, f.rgb, clamp(f.a * (1. + low * uFogLow), 0., 1.) * (1. - self * .5));
  u *= 1. + max(vFx.x - 1., 0.); o = vec4(u * raw, a);
  if (uNear > .5) for (int i = 0; i < 2; i++) o *= mix(.06, 1., smoothstep(150., 430., length((vP - uHero[i].xy + vec2(0., 60.)) * vec2(.8, 1.)))); // листва у самого экрана расступается перед героями
}`;

/* ---------- толща земли ---------- */
export const SOLID_VS = `#version 300 es
precision highp float; layout(location = 0) in vec2 aPos; uniform vec4 uView, uCam; out vec2 vP; void main() { vec2 q = (aPos - uView.xy) / uView.zw; vP = uCam.xy + q * uCam.zw; gl_Position = vec4(q.x, -q.y, 0., 1.); }`;
export const SOLID_FS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uTile, uTileN, uSolid; uniform vec2 uSize; uniform vec3 uDeep; uniform vec3 uTone; uniform int uN; uniform vec4 uL[16]; uniform vec3 uLC[16];
${SLEEP}
void main() {
  vec2 q = vP / uSize; vec3 u = texture(uTile, q).rgb; vec3 n = texture(uTileN, q).xyz * 2. - 1.; float d = texture(uSolid, (vP - uWorld.xy) / uWorld.zw).r, k = smoothstep(.52, .97, d);
  u *= uTone * mix(1.15, .85, k); u = mix(u, uDeep, k * .6);
  vec3 add = vec3(0.); for (int i = 0; i < uN; i++) { vec2 e = uL[i].xy - vP; float r = length(e) / uL[i].z; if (r > 1.) continue; float w = 1. - r; add += uLC[i] * w * w * uL[i].w * (.25 + .8 * max(dot(n, normalize(vec3(e.x, -e.y, uL[i].z * .25))), 0.)); }
  u = dream(u, vP, 1., 1.); u += u * add * 1.3; o = vec4(u, 1.);
}`;
export const MASK_FS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; void main() { o = vec4(1.); }`;

/* ---------- небо ---------- */
export const SKY_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec4 uCam; uniform float uAspect, uRef; uniform vec3 uTop, uMid, uLow, uSunC, uCloud, uTopS, uMidS, uLowS, uCloudS; uniform vec4 uSun, uMoon; uniform float uClouds, uStars;
${SLEEP}
${NOISE}
vec3 paint(vec2 s, vec3 a, vec3 b, vec3 c) { float y = s.y + (texture(uNoise, s * vec2(.13, .5) + .1).r - .5) * .22; vec3 r = mix(c, b, smoothstep(-.05, .48, y)); return mix(r, a, smoothstep(.4, 1.05, y)); }
void main() {
  vec2 s = v; vec2 q = vec2((v.x - .5) * uAspect, v.y) + vec2(uCam.x * .000018, -(uCam.y - uRef) * .00003), p = uCam.xy + (v * 2. - 1.) * vec2(1., -1.) * uCam.zw;
  // Облака мазками: шум растянут и закручен сам собой
  vec2 w = q * vec2(1.1, 2.1) + vec2(uTime * .004, 0.); vec2 wr = vec2(texture(uNoise, w * .21).r, texture(uNoise, w * .21 + .37).r) - .5; float n = texture(uNoise, w * .16 + wr * .22).r * .62 + texture(uNoise, w * .47 + wr * .4).r * .28 + texture(uNoise, w * 1.6 + wr).r * .1;
  float cl = smoothstep(.47, .66, n) * smoothstep(.12, .5, q.y) * uClouds, edge = smoothstep(.47, .54, n) - smoothstep(.56, .72, n);
  vec2 sd = (vec2(v.x, v.y) - uSun.xy) * vec2(uAspect, 1.); float r = length(sd);
  vec3 day = paint(s, uTop, uMid, uLow); day = mix(day, uCloud, cl * .75); day = mix(day, uSunC, clamp((exp(-r * r * 9.) * .7 + exp(-r * 2.4) * .3) * uSun.w, 0., .9)); day += uSunC * (edge * cl * .22 * exp(-r * 1.6) + smoothstep(uSun.z, uSun.z * .8, r) * .9) * uSun.w;
  vec2 md = (v - uMoon.xy) * vec2(uAspect, 1.); float m = length(md); vec3 night = paint(s, uTopS, uMidS, uLowS); night = mix(night, uCloudS, cl * .5); night += uCloudS * (exp(-m * 3.4) * .5 + smoothstep(uMoon.z, uMoon.z * .9, m) * (.75 + .25 * texture(uNoise, md * 1.7).r)) * uMoon.w;
  vec2 g = q * 46.; float st = hash(floor(g)), tw = .6 + .4 * sin(uTime * 1.4 + st * 60.); night += vec3(.8, .9, 1.) * step(.955, st) * smoothstep(.12, .0, length(fract(g) - .5 - (vec2(hash(floor(g) + 3.), hash(floor(g) + 9.)) - .5) * .6)) * tw * (1. - cl) * uStars * smoothstep(.2, .6, v.y);
  vec3 wk = wakeAt(p); float e = wk.r + (n - .5) * .3, k = smoothstep(${WAKE - .12}, ${WAKE + .12}, e); vec3 c = mix(night, day, k); c += uEdge * exp(-pow((e - ${WAKE}) / .08, 2.)) * wk.b * .35; o = vec4(c, 1.);
}`;

/* ---------- воздух между слоями ---------- */
export const AIR_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec4 uCam, uMist, uMistS; uniform vec4 uRays, uSun; uniform float uAspect, uPar, uLow, uRef;
${SLEEP}
void main() {
  vec2 p = uCam.xy + (v * 2. - 1.) * vec2(1., -1.) * uCam.zw; float k = smoothstep(${WAKE - .1}, ${WAKE + .15}, wakeAt(p).r);
  vec2 q = vec2((v.x - .5) * uAspect + uCam.x * .00093 * uPar, v.y - (uCam.y - uRef) * .0009 * uPar); float n = texture(uNoise, q * vec2(.32, .8) + vec2(uTime * .006, 0.)).r * .6 + texture(uNoise, q * vec2(.9, 1.9) - vec2(uTime * .01, .3)).r * .4;
  float m = smoothstep(uLow + .42, uLow - .28, q.y + (n - .5) * .55); vec4 c = mix(uMistS, uMist, k); vec4 r = vec4(c.rgb, 1.) * c.a * m;
  // Лучи: из солнца, полосами, дышат
  if (uRays.a > 0.) { vec2 d = (v - uSun.xy) * vec2(uAspect, 1.); float a = atan(d.x, -d.y), l = length(d); float b = texture(uNoise, vec2(a * .55 + uCam.x * .00006 * uPar, uTime * .008 + uPar)).r * .6 + texture(uNoise, vec2(a * 1.9 - uCam.x * .0001 * uPar, .4 - uTime * .013)).r * .4; b = smoothstep(.46, .78, b) * smoothstep(1.7, .15, l) * smoothstep(.02, .3, l); r.rgb += uRays.rgb * b * uRays.a * mix(.35, 1., k); }
  o = r;
}`;

/* ---------- карта пробуждения ---------- */
export const WAKE_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t, uNoise; uniform vec2 px; uniform vec2 uSize; uniform float uFall, uDt; uniform int uCount; uniform vec4 uStamp[24];
const float SLOPE = .034; // крутизна бегущей волны: чем положе, тем рванее её край
void main() {
  vec4 c = texture(t, v); float E = c.a, m = c.r;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { int q = x * x + y * y; if (q == 0 || q == 4 || q == 8) continue; vec4 n = texture(t, v + vec2(x, y) * px); float d = sqrt(float(q)); E = max(E, n.a - uFall * d); m = max(m, n.r - SLOPE * d); } // соседи и ходы конём: волна выходит круглой
  vec2 p = v * uSize; for (int i = 0; i < uCount; i++) { float d = length(p - uStamp[i].xy); if (d < uStamp[i].z) { E = max(E, uStamp[i].w); m = max(m, .42 * (1. - d / uStamp[i].z) + .06); } }
  m = max(c.r, min(m > 0. ? m + mix(.03, .056, smoothstep(1., 3., E)) * (.45 + 1.1 * texture(uNoise, p * .00055).r) : 0., min(E, 1.25)));
  float up = m - c.r; o = vec4(m, min(c.g + (m > ${WAKE} ? uDt * 1.15 : 0.), 1.), max(c.b - uDt * 2.2, step(.004, up)), E);
}`;

/* ---------- после кадра ---------- */
export const DOWN_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float uFirst;
vec3 s(vec2 d) { vec3 c = min(texture(t, v + d * px).rgb, vec3(12.)); if (uFirst > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uFirst, uFirst + .55, l); } return c; }
void main() { vec3 a = s(vec2(0)) * 4.; a += s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1)); a += (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * .5; o = vec4(a / 10., 1.); }`;
export const UP_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float uK;
void main() { vec3 a = texture(t, v).rgb * 4.; for (float x = -1.; x <= 1.; x++) for (float y = -1.; y <= 1.; y++) if (x != 0. || y != 0.) a += texture(t, v + vec2(x, y) * px).rgb * (x * y == 0. ? 2. : 1.); o = vec4(a / 16. * uK, 1.); }`;
export const BLUR_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; void main() { vec4 s = vec4(0.); float w = 0.; for (float i = -12.; i <= 12.; i++) { float k = exp(-i * i / 50.); s += texture(t, v + px * i) * k; w += k; } o = s / w; }`;
export const FINAL_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t, uBloom, uNoise; uniform vec2 uRes; uniform float uTime, uAspect, uPunch, uFlash, uVig, uGrain, uBloomK, uSat, uFade; uniform vec3 uFlashC, uLift, uGain; uniform int uWaves; uniform vec4 uWave[6]; uniform vec2 uSpeed;
vec3 tone(vec3 x) { vec3 y = min(x, vec3(1.)); return mix(x, 1. - exp(-x * 1.35) * .95 , smoothstep(.7, 1.5, max(x.r, max(x.g, x.b)))); }
void main() {
  vec2 q = v; for (int i = 0; i < uWaves; i++) { vec2 d = (q - uWave[i].xy) * vec2(uAspect, 1.); float r = length(d), R = uWave[i].z, w = .07 + R * .12, k = (r - R) / w; q -= d / max(r, .001) * exp(-k * k) * k * -.035 * uWave[i].w * vec2(1. / uAspect, 1.); }
  vec2 c = (v - .5), ab = c * dot(c, c) * (.004 + uPunch * .05) + uSpeed * dot(c, c) * .02; vec3 u = vec3(texture(t, q + ab).r, texture(t, q).g, texture(t, q - ab).b);
  if (uPunch > .01 || dot(uSpeed, uSpeed) > .01) { vec3 s = u; vec2 dir = c * uPunch * .05 + uSpeed * dot(c, c) * .05; for (float i = 1.; i < 7.; i++) s += texture(t, q - dir * i / 6.).rgb; u = s / 7.; }
  u += texture(uBloom, q).rgb * uBloomK; u = tone(u);
  float l = dot(u, vec3(.2126, .7152, .0722)); u = mix(vec3(l), u, uSat); u = u * uGain + uLift * (1. - l); u = mix(u, u * u * (3. - 2. * u), .28);
  float vg = smoothstep(1.25, .35, length(c * vec2(1.25, 1.05)) * 1.35); u *= mix(1., vg, uVig); u += (texture(uNoise, v * uRes / 256. + fract(uTime * 7.) * vec2(.37, .71)).r - .5) * uGrain;
  u = mix(u, uFlashC, uFlash); o = vec4(u * (1. - uFade), 1.);
}`;
