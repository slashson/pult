// «Диско-глубина»: общее для всех вещей мира. Свет холодный сверху, снизу и с краёв цветные отсветы
export const SEA = { dir: [-.38, .82, .46], key: [.98, 1.16, 1.5], sky: [.17, .25, .62], ground: [.46, .11, .42], rim: [.3, 1.2, 1.25], shade: [.16, .05, .42] };
// Для дали: меньше контраста, больше синевы
export const FARSEA = { ...SEA, key: [.8, 1.05, 1.5], ground: [.3, .1, .45], rim: [.35, .95, 1.4] };

export const LIBD = /* glsl */`
float X(float i, float n) { return mod(i, n); }
float fbmT(vec3 p, float k) { return fbmX(p, 1024., k); }
// Динамик лицом к +z, радиус R: (расстояние, часть: 0 колпачок, 1 диффузор, 2 резинка, 3 обод)
vec2 spk(vec3 p, float R) {
  float l = length(p.xy) / R, h = mix(-.46, -.06, smoothstep(.24, .74, l)); if (l < .3) h = -.44 + .3 * sqrt(max(0., 1. - l * l / .09)); float su = (l - .83) / .1; if (abs(su) < 1.) h = -.05 + .13 * sqrt(1. - su * su); if (l > .92) h = .05 - 6. * max(0., l - .97) * (l - .97) * 20.;
  float d = max((p.z - h * R) * .55, max((l - 1.) * R, -p.z - R * .75)); return vec2(d, l < .3 ? 0. : l < .74 ? 1. : l < .925 ? 2. : 3.);
}
// Цвет динамика. part из spk, c0 диффузор, c1 колпачок и обод
void spkMat(float part, vec3 p, float R, vec3 c0, vec3 c1, inout M m) {
  float l = length(p.xy) / R; if (part < .5) { m.c = c1; m.spec = .9; m.gloss = 40.; m.rim = 1.2; } else if (part < 1.5) { m.c = c0 * (.75 + .4 * sin(l * 70.)) * smoothstep(.2, .6, l); m.spec = .35; m.gloss = 12.; m.rim = .8; } else if (part < 2.5) { m.c = hex(0x1b1236); m.spec = .7; m.gloss = 18.; m.rim = 1.4; } else { m.c = c1; m.metal = .8; m.spec = 1.; m.gloss = 34.; }
}
// Пластинка сверху: r доля радиуса, a угол. Канавки, блик клином, яблоко
void discMat(float r, float a, vec3 lab, inout M m) {
  float g = .5 + .5 * sin(r * 190.), w = pow(abs(cos(a - .9)), 14.) + .6 * pow(abs(cos(a + .5)), 22.); m.c = mix(hex(0x140c2c), hex(0x2c1f58), g * .5); m.c += mix(hex(0x38d8ff), hex(0xff58d0), sat(r * 1.3 - .2)) * w * .34 * (.6 + .4 * g); m.spec = .7; m.gloss = 30.; m.rim = 1.;
  if (r < .34) { m.c = lab * (r > .29 ? .55 : abs(r - .2) < .012 ? .6 : 1.); m.spec = .2; m.rim = .5; } if (r < .05) m.c = hex(0x0c0620);
}
// Пласты породы: камень вперемешку с винилом. (расстояние до z, номер пласта, поперёк пласта -1..1)
vec3 strata(vec3 p, float face, float th, float amp, float seed) {
  float a = p.x / 1024. * TAU, w = 9. * sin(a * 2. + seed) + 5. * sin(a * 5. + seed * 2.) + 26. * (fbmT(vec3(p.x, seed * 9., 0.), .012) - .5), y = (p.y + w) / th, i = floor(y), f = fract(y) * 2. - 1., h = h11(i * 1.31 + seed);
  float o = h * h * amp + amp * .9 * (fbmT(vec3(p.x, i * 37. + seed, 0.), .016) - .5) + th * .55 * sqrt(max(0., 1. - f * f)) - th * .4; return vec3((p.z - face - o) * .5, i, f);
}
// Чем пласт покрашен: чёрный винил, сланец, изредка цветной винил, который светится
void strataMat(vec3 s, vec3 p, vec3 n, float seed, inout M m) {
  float k = mod(s.y + floor(seed), 9.), h = h11(s.y * 2.17 + seed + 5.), b = fbmT(p + 50., .06); m.rim = .9;
  if (k == 3. || k == 7.) { float q = mod(floor((s.y + floor(seed)) / 9.) * 2. + (k == 7. ? 1. : 0.), 3.); m.c = q < .5 ? hex(0xff3f9c) : q < 1.5 ? hex(0x20d6d2) : hex(0xffa02e); m.c *= .5 + .6 * b; m.glow = .3; m.sss = .4; m.spec = .8; m.gloss = 30.; }
  else if (k == 1. || k == 4. || k == 5.) { m.c = mix(hex(0x43358f), hex(0x8a68c4), smoothstep(.3, .7, b)); m.c = mix(m.c, hex(0x2f6aa4), smoothstep(.55, .7, fbmT(p + 90., .02)) * .7); m.spec = .15; }
  else { m.c = mix(hex(0x24174e), hex(0x4a3488), b * .7 + h * .4) * (.8 + .35 * sin(p.z * 1.7)); m.spec = 1.; m.gloss = 22.; m.rim = 1.5; }
}
// Полипы с огоньками на концах: (расстояние, насколько это кончик)
vec2 polyps(vec3 p, float st, float n, float z, float hi, float seed, float y0, float fat) {
  float d = 1e3, tip = 0., c = floor(p.x / st); for (float k = -2.; k <= 2.; k++) { float i = X(c + k, n), r = h11(i + seed), r2 = h11(i * 1.7 + seed + 3.), gr = h11(floor(i / 4.) * 3.1 + seed); if (r2 < .1 || (gr < .34 && r > .3)) continue; vec3 b = vec3((c + k + .2 + r * .6) * st, y0, z + (r2 - .5) * 18.); float H = hi * (.35 + r * .5 + gr * .45), l = (r2 - .5) * hi * 1.1; vec3 e = b + vec3(l, H, 8. * (r - .4)); vec2 q = bez(p, b, b + vec3(l * .05, H * .7, 0), e); float s = ell(p - e, vec3(fat * (.9 + .3 * r2), fat * 1.35, fat)), g = smin(q.x - mix(fat * 1.15, fat * .55, sat(q.y * 1.3)), s, 4.); if (g < d) { d = g; tip = max(smoothstep(.45, 1., q.y) * .85, smoothstep(2., -1., s)); } } return vec2(d * .75, tip);
}
// Бархатный коралл: точки полипов, тёмный низ, светлый верх
vec3 velvet(vec3 p, vec3 lo, vec3 hi, float t, float k) { float w = worley(p * k); vec3 c = mix(lo, hi, sat(t)); c = mix(c, hi * 1.25 + .06, smoothstep(.34, .16, w) * .75); return c * (.72 + .5 * smoothstep(.75, .3, w)); }
// Зеркальный шар: грани, в каждой свой кусок зала
void mirror(vec3 q, vec3 n, float R, inout M m) {
  float v = acos(clamp(q.y / length(q), -1., 1.)) / PI, rows = 19., iv = floor(v * rows), cols = max(4., floor(sin((iv + .5) / rows * PI) * rows * 2.)), u = (atan(q.z, q.x) / TAU + .5) * cols, iu = floor(u); vec2 f = vec2(fract(u), fract(v * rows)); float e = min(min(f.x, 1. - f.x) / max(.3, sin(v * PI)) * 1., min(f.y, 1. - f.y)), h = h21(vec2(iu + 3., iv * 7. + 1.)), h2 = h21(vec2(iu * 3. + 9., iv + 5.));
  float a = ((iu + .5) / cols - .5) * TAU, b = (iv + .5) / rows * PI; vec3 N = vec3(sin(b) * cos(a), cos(b), sin(b) * sin(a)); float up = sat(N.y * .5 + .5 + (h - .5) * .5), ed = sat(-N.x * .5 + .5 + (h2 - .5) * .6);
  vec3 c = mix(hex(0x3a1f9a), hex(0x39c8f0), up); c = mix(c, hex(0xff4fc0), smoothstep(.45, 1., 1. - ed) * .8); c = mix(c, hex(0xffc860), smoothstep(.62, .95, h2) * .75 * smoothstep(.7, .1, up)); c *= .35 + 1. * h; c = mix(c, hex(0xf4ffff), smoothstep(.72, .95, dot(N, normalize(vec3(-.45, .62, .64))) + (h - .5) * .22)); c = mix(c, hex(0xf4ffff), step(.93, h2));
  m.c = mix(hex(0x120a30), c, smoothstep(.03, .1, e)); m.glow = .82; m.spec = .3; m.rim = .6;
}
`;
