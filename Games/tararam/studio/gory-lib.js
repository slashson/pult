// «Струнные горы»: свет заката и общие формы (корпус скрипки, эф, завиток, лак). Единицы игры, y вверх
export const SUN = { dir: [.72, .5, .46], key: [1.95, 1.3, .8], sky: [.36, .3, .68], ground: [.28, .15, .22], rim: [1.3, .56, .4], shade: [.26, .1, .46] };
// Вещи, которые движок сам ставит зеркально (углы, концы мостиков): солнце почти сверху, чтобы свет не спорил
export const TOP = { ...SUN, dir: [.12, .82, .52], rim: [1.1, .5, .42] };
// Висячее нарисовано вверх ногами и повёрнуто на пол-оборота: так оно качается за нижний конец
export const HANG = { ...SUN, dir: [-.72, -.5, .46] };

export const GORY = /* glsl */`
float el2(vec2 p, vec2 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-5); }
// Силуэт скрипки высотой 1, низ в нуле
float vio2(vec2 p) {
  p.x = abs(p.x); float d = min(el2(p - vec2(0., .24), vec2(.31, .24)), el2(p - vec2(0., .78), vec2(.25, .22)));
  d = min(d, max(p.x - .255, abs(p.y - .515) - .175)); return max(d, .178 - length((p - vec2(.348, .515)) * vec2(1., .96)));
}
// То же без уголков и мягко: по нему выгнута дека
float vioS(vec2 p) { p.x = abs(p.x); return smin(smin(el2(p - vec2(0., .24), vec2(.31, .24)), el2(p - vec2(0., .78), vec2(.25, .22)), .2), max(p.x - .17, abs(p.y - .5) - .3), .14); }
// Эф: L половина высоты, верхний глазок к середине, нижний наружу (для x > 0)
float fh2(vec2 p, float L) {
  p /= L; if (p.y < 0.) p = -p; vec2 b = bez(vec3(p, 0.), vec3(0., -.12, 0.), vec3(.17, 1.04, 0.), vec3(-.27, .98, 0.)); float w = mix(.105, .05, smoothstep(.1, .9, b.y));
  float d = min(b.x - w, length(p - vec2(-.27, .82)) - .15); return min(d, max(abs(p.x + .03) - .19 + abs(p.y) * 1.2, abs(p.y) - .03)) * L;
}
// Корпус инструмента высотой H, толщиной th: дуга верхней деки, кант, обечайка. gD: расстояние до края силуэта
float gD, gF;
float vio3(vec3 p, float H, float th) {
  float d2 = vio2(p.xy / H) * H; gD = d2; float arch = H * .06 * (1. - exp(min(vioS(p.xy / H) * H + H * .02, 0.) / (H * .08))), e = H * .012;
  vec2 q = vec2(d2 + e, abs(abs(p.z) - th) - e * .9 - arch * .5); float pl = min(max(q.x, q.y), 0.) + length(max(q, 0.)) - e * .4; float rib = max(d2 + H * .022, abs(p.z) - th);
  float body = max(d2 + e, abs(p.z) - th - arch); return min(min(pl, rib), body);
}
// Завиток: середина спирали в нуле, шейка приходит снизу слева (x около -.76 R). gS: поперёк ленты 0..1, номер витка
vec2 gS;
float volute(vec3 p, float R, float th) {
  const float b = .108; float r = max(length(p.xy), .001), a = mod(PI - atan(p.y, p.x), TAU), k = floor((log(R / r) / b - a) / TAU), k1 = clamp(k, 0., 2.), ro = R * exp(-b * (a + TAU * k1)), ri = ro * exp(-b * TAU), f = sat((ro - r) / (ro - ri));
  gS = vec2(f, k); float z = th * (1. + .3 * (k1 + a / TAU)) - th * .34 * sin(f * PI) + th * .16 * pow(abs(f * 2. - 1.), 6.); if (k > 2.) { z = th * 2.1; gS.x = 1.; }
  return smax((r - R * exp(-b * a)) * .8, (abs(p.z) - z) * .7, th * .16);
}
// Завиток с шейкой вниз на L: шейка расширяется
float scroll(vec3 p, float R, float th, float L) {
  float v = volute(p, R, th); vec2 s = gS; float y = -p.y, x = p.x + R * .76, w = R * .25 + smoothstep(0., L, y) * R * .12; float n = max(max(abs(x) - w, abs(p.z) - th * 1.02 + th * .24 * cos(clamp(x / w, -1., 1.) * 1.5708)), max(p.y - R * .02, y - L)); gS = v < n ? s : vec2(.5 + x / w * .5, -1.); return min(v, n * .8);
}
// Спираль-побег: трубка сужается к середине
float curl(vec3 p, float R, float w) {
  const float b = .15; float r = max(length(p.xy), .001), a = mod(PI - atan(p.y, p.x), TAU), k = floor((log(R / r) / b - a) / TAU + .5), d = 1e3; for (float i = -1.; i <= 1.; i++) { float q = clamp(k + i, 0., 2.), rr = R * exp(-b * (a + TAU * q)); d = min(d, length(vec2(r - rr, p.z)) - w * rr / R); }
  return min(d, length(p) - w * .3);
}
// Лак: слой по волокну вдоль оси g (длинные прожилки), от тёмного края к янтарной середине
float veins(vec3 p) { return fbm(vec3(p.x * .11, p.y * .007, p.z * .11)); }
float flame(vec3 p, float k) { return sat(.5 + .5 * sin(p.y * k + fbm(p * vec3(.02, .012, .02)) * 9.)) * noise(p * vec3(.03, .02, .03) + 4.); }
void lacquer(inout M m, float shine) { m.spec = .9 * shine; m.gloss = 46.; m.metal = .22 * shine; m.rim = 1.1; }
`;

// Осенняя трава полосами (как у бора, но по ветру) и пласты дерева
export const EDGE = o => ({ w: 1024, h: 240, at: [0, 0], tileX: true, pitch: .3, deep: 300, fade: 70, ink: .8, k: 1.25, light: SUN, ...o });
export const LAND = /* glsl */`
float X(float i, float n) { return mod(i, n); }
float smX(vec3 p, float per, float k) { float a = p.x / per * TAU, r = per / TAU; return noise(vec3(cos(a) * r, p.y, sin(a) * r + p.z) * k); } // плавный шум без мелочи: доски гладкие
float blades(vec3 p, float step_, float n, float z, float hi, float seed, float y0, float wind) {
  float d = 1e3, c = floor(p.x / step_); for (float k = -3.; k <= 2.; k++) { float i = X(c + k, n), r = h11(i + seed), r2 = h11(i * 1.7 + seed + 3.); if (r2 < .1) continue; vec3 b = vec3((c + k + .2 + r * .6) * step_, y0, z + (r2 - .5) * 16.); float H = hi * (.45 + r * .75), l = (r2 - .5 + wind) * H * 1.2; vec2 q = bez(p, b, b + vec3(l * .1, H * .75, 0), b + vec3(l, H, 6. * (r - .3))); d = min(d, (q.x - mix(4.4, .5, q.y)) * .8); } return d; }
// Пласты: u номер пласта с долей, вдоль x доски разной длины. Вернёт выступ 0..1: плоский торец, круглая кромка, щели между досками
float strat(float u, float x, float seed) {
  float i = floor(u), f = abs(fract(u) * 2. - 1.), h = h11(i * 1.31 + seed), n = 3. + floor(h * 4.), b = x / 1024. * n + h * 5., id = mod(floor(b), n), e = abs(fract(b) * 2. - 1.);
  return (.25 + .5 * h11(i * 7.3 + id + seed) + .25 * h) * pow(sat(1. - pow(f, 7.)), .5) * (1. - .8 * smoothstep(1. - 7. * n / 1024., 1., e));
}
vec3 stratC(float u, float x, float g, float seed) {
  float i = floor(u), h = h11(i * 2.17 + seed), n = 3. + floor(h11(i * 1.31 + seed) * 4.), id = mod(floor(x / 1024. * n + h11(i * 1.31 + seed) * 5.), n); h = fract(h + id * .13);
  vec3 c = h < .3 ? hex(0x7c4630) : h < .52 ? hex(0xb0743e) : h < .74 ? hex(0x5a3038) : h < .88 ? hex(0xcf9650) : hex(0x96593a); float f = abs(fract(u) * 2. - 1.); return mix(c * .55, c * 1.25, smoothstep(.2, .75, g)) * mix(1., .25, smoothstep(.82, .98, f));
}
float amberAt(float u, float seed) { return step(.82, h11(floor(u) * 3.7 + seed + 1.)); }
void amber(float b, inout M m) { m.c = mix(hex(0xc06a1c), hex(0xffc052), b); m.sss = .6; m.glow = .1; m.spec = 1.; m.gloss = 60.; }
`;
