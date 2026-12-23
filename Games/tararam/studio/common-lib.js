// Общие ткани, медь, лак и дерево для вещей набора common
export const STUFF = /* glsl */`
// Стёжка ромбами шагом s: пухлость 0..1, до пуговицы, до строчки
vec3 quilt(vec2 u, float s) { vec2 q = vec2(u.x + u.y, u.x - u.y) / s, n = fract(q + .5) - .5; float a = abs(sin(PI * q.x) * sin(PI * q.y)); return vec3(pow(a + .0015, .36), length(vec2(n.x + n.y, n.x - n.y)) * s * .5, min(abs(n.x), abs(n.y)) * s * .707); }
void brass(inout M m, vec3 p) { m.c = mix(hex(0xe8932a), hex(0xffd268), sat(fbm(p * .04) * 1.5 - .25)); m.metal = .82; m.spec = 1.; m.gloss = 36.; m.rim = .9; }
void copper(inout M m, vec3 p) { m.c = mix(hex(0xd2683a), hex(0xffa868), sat(fbm(p * .04) * 1.5 - .25)); m.metal = .8; m.spec = 1.; m.gloss = 32.; m.rim = .9; }
void lacquer(inout M m, vec3 c) { m.c = c; m.spec = 1.1; m.gloss = 60.; m.rim = 1.1; m.sss = .12; }
void wood(inout M m, vec3 p, vec3 a, vec3 b) { float r = fbm(vec3(p.x * .02, p.y * .16, p.z * .05) + fbm(p * .02) * 2.); m.c = mix(a, b, smoothstep(.3, .7, r)); m.c *= .86 + .14 * sin(r * 40.); m.spec = .5; m.gloss = 30.; m.rim = .7; }
void cloth(inout M m, vec3 p, vec3 a, vec3 b) { float w = sin(p.x * 2.2) * sin(p.y * 2.2); m.c = mix(a, b, sat(fbm(p * .035) * 1.7 - .35)) * (.97 + .05 * w); m.sss = .3; m.rim = 1.15; m.spec = .06; }
void fluff(inout M m, vec3 p, vec3 a, vec3 b) { m.c = mix(a, b, sat(noise(p * .22) * .6 + fbm(p * .06) * .9 - .25)); m.sss = .5; m.rim = 1.5; m.spec = .03; }
// Пушистая поверхность: добавка к расстоянию
float fur(vec3 p, float hi) { vec3 q = p + vec3(noise(p * .12), noise(p * .12 + 9.), 0.) * 7.; float t = noise(vec3(q.x * .3, q.y * .13, q.z * .3)); return (t * .75 + noise(vec3(q.x * .75, q.y * .3, q.z * .75)) * .4 - .42) * hi * .8; }
float spring(vec3 p, float h, float r, float turns, float w) { float a = atan(p.z, p.x), y = p.y / h * turns - a / TAU, k = (fract(y) - .5) * h / turns; return max((length(vec2(length(p.xz) - r, k)) - w) * .7, abs(p.y - h * .5) - h * .5 - w); }
`;
// Цвета тишины: сиреневая вата
export const SOFT = { lo: '0x8478b8', hi: '0xc9bce4', seam: '0x4b3f7e', btn: '0xe6d9f2' };
export const thing = o => ({ k: 2, pitch: .16, deep: 260, ink: .9, paint: .7, grain: .22, ...o, name: `t.${o.name}`, ...(o.from && { from: o.from.map(n => `t.${n}`) }), ...(o.glsl && { glsl: STUFF + o.glsl }) });
