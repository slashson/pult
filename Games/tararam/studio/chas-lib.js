// «Тихий час»: общее для всех вещей мира. Ткань, перина, дерево, латунь, свет праздничной ночи
export const LIGHT = { dir: [-.42, .78, .5], key: [1.72, 1.24, .76], sky: [.29, .27, .6], ground: [.3, .13, .2], rim: [1, .74, .86], shade: [.2, .12, .46] };
export const CLOTH = /* glsl */`
vec3 pal(float h) { int i = int(floor(fract(h) * 9.)); return i == 0 ? hex(0xd8443c) : i == 1 ? hex(0xf0ae38) : i == 2 ? hex(0x2b9c98) : i == 3 ? hex(0xf4e2c0) : i == 4 ? hex(0xc63f78) : i == 5 ? hex(0xf07a38) : i == 6 ? hex(0x8a68c4) : i == 7 ? hex(0x3a4c9c) : hex(0x86c79c); }
// Лоскут: f место внутри 0..1, h случайное число лоскута
vec3 cloth(vec2 f, float h) {
  vec3 a = pal(h * 7.31 + .03), b = mix(a, dot(a, vec3(.4)) > .5 ? hex(0xd8584a) : hex(0xfff0d4), .72); float k = fract(h * 13.7), q = 0.;
  if (k < .2) { vec2 g = fract(f * 3.) - .5; q = smoothstep(.27, .2, length(g)); }
  else if (k < .4) q = smoothstep(.06, .13, abs(fract(f.x * 4.) - .5) - .12);
  else if (k < .56) q = .5 * step(.5, fract(f.x * 3.)) + .5 * step(.5, fract(f.y * 3.));
  else if (k < .7) { vec2 g = fract(f * 2.) - .5; float w = atan(g.y, g.x); q = smoothstep(.03, -.03, length(g) - .2 - .1 * cos(w * 5.)); }
  return mix(a, b, q * .85);
}
float puff(vec2 f) { vec2 q = f * (1. - f) * 4.; return pow(max(q.x * q.y, 0.), .36); }
// Нитка пунктиром вдоль шва: d от шва, u вдоль
float thread(float d, float u, float at, float w) { return smoothstep(w, w * .5, abs(d - at)) * step(.38, fract(u)); }
// Полосатый тик для матрасов: x поперёк полосок
vec3 tick(float x, vec3 base, vec3 line) { float g = fract(x); float q = smoothstep(.1, .06, abs(g - .25)) + smoothstep(.05, .02, abs(g - .42)) + smoothstep(.05, .02, abs(g - .08)); return mix(base, line, sat(q) * .85); }
// Подушка: концы острые, бока втянуты, середина пухлая
float pil(vec3 p, vec3 h) { vec2 u = p.xy / h.xy; u *= 1. + .13 * clamp(1. - u.yx * u.yx, 0., 1.); vec2 k = clamp(1. - u * u, 0., 1.); float t = h.z * pow(k.x * k.y, .42); vec2 q = max(abs(u) - 1., 0.) * h.xy; float a = (abs(p.z) - t - 1.6) * .45; return max(q.x, q.y) > 0. ? max(length(vec3(q, max(abs(p.z) - 1.6, 0.))) * .7, .16) : a; }
vec3 wood(vec3 q, vec3 a, vec3 b) { float r = fbm(vec3(q.x * .5, q.y * 3., q.z * 3.)), g = fbm(q * vec3(1.2, 14., 14.)); vec3 c = mix(a, b, smoothstep(.25, .75, r)); return c * (.78 + .44 * g); }
void brass(inout M m, float k) { m.c = mix(hex(0xe59a34), hex(0xffd879), k); m.metal = .85; m.spec = 1.; m.gloss = 34.; }
// Горит: только цвет, без света и тени
void lit(inout M m, vec3 c) { m = M(c, 0., 24., 0., 0., 1., 0.); }
vec3 bulb(float h) { int i = int(floor(fract(h) * 5.)); return i == 0 ? hex(0xff5a4a) : i == 1 ? hex(0xffc23a) : i == 2 ? hex(0x4ee0c0) : i == 3 ? hex(0xff7ad0) : hex(0xfff0b0); }
void gold(inout M m) { m.c = hex(0xffc24a); m.metal = .75; m.spec = .9; m.gloss = 26.; }
`;
export const W = (o) => ({ light: LIGHT, ...o, glsl: CLOTH + o.glsl });
// Та же лепка, но видны только огни: ложится сверху сиянием, когда мир проснулся
export const LIT = (o, k = .5) => ({ light: LIGHT, ...o, name: o.name + 'Lit', k: (o.k ?? 1) * k, ink: 0, paint: .5, grain: 0, glsl: CLOTH + '#define LIT\n' + o.glsl });
// Висячее: лепим как висит (верёвка вверху, точка подвеса в нуле), а печём вверх ногами. В игре ставится с rot: Math.PI, и тогда качается низ, а не верх
export const HANG = o => { const [x, y] = o.at; return W({ ...o, at: [-x - o.w, -y - o.h], pitch: -(o.pitch ?? .1), light: { ...LIGHT, dir: [.42, -.78, .5] }, glsl: o.glsl.replace('vec2 map(', 'vec2 map0(').replace('void mat(', 'void mat0(') + `
vec2 map(vec3 p) { return map0(vec3(-p.xy, p.z)); } void mat(float id, vec3 p, vec3 n, inout M m) { mat0(id, vec3(-p.xy, p.z), vec3(-n.xy, n.z), m); }` }); };
export const HANGLIT = (o, k = .5) => ({ ...HANG(o), name: o.name + 'Lit', k: (o.k ?? 1) * k, ink: 0, paint: .5, grain: 0, glsl: '#define LIT\n' + HANG(o).glsl });
