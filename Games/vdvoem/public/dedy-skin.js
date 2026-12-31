// Поверхность дедов: кожа, рубашка, вельвет, клетка на тапках, волосы, ногти, ботинки. Картинок нет, узор считается от места на модельке.
// Вид поверхности лежит в вершинах: kind = [KIND, добавка]. Что значит добавка (по умолчанию 0):
//   skin   от 0 до 1 короткая седая щетина вместо кожи, от -1 до 0 кожа блестит (лысина, нос)
//   hair   поперёк пряди от -1 до 1: по ней ложатся тонкие волоски; 0 везде: гладкая прядь
//   cord   номер рубчика, дробный: 3.5 это посередине между третьим и четвёртым; 0 везде: рубчик по x
//   nail   поперёк ногтя от -1 до 1; leather потёртость от 0 до 1
// Издалека мелочь гаснет и не считается вовсе: в игре дед рисуется дёшево.
import * as T from './lib/three.js';
export const KIND = { skin: 0, cloth: 1, cord: 2, hair: 3, plaid: 4, plain: 5, nail: 6, leather: 7 };

const HEAD = `
varying vec2 vKind; varying vec3 vObj, vObjN;
float px; vec3 plane; // сколько модельки в одном пикселе; куда смотрит поверхность: доли x, y, z
bool is(float k) { return abs(vKind.x - k) < .5; }
float fade(float cell) { return clamp(1.7 - px * 3.4 / cell, 0., 1.); } // 1 вблизи, 0 когда деталь мельче пикселя
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) * 2. - 1.; }
float gn(vec3 p) { vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 e = vec2(1., 0.); // от -.7 до .7, без клеток
  return mix(mix(mix(dot(h33(i), f), dot(h33(i + e.xyy), f - e.xyy), u.x), mix(dot(h33(i + e.yxy), f - e.yxy), dot(h33(i + e.xxy), f - e.xxy), u.x), u.y), mix(mix(dot(h33(i + e.yyx), f - e.yyx), dot(h33(i + e.xyx), f - e.xyx), u.x), mix(dot(h33(i + e.yxx), f - e.yxx), dot(h33(i + 1.), f - 1.), u.x), u.y), u.z); }
vec3 spin(vec3 p) { return vec3(p.x * .8 - p.z * .6, p.y, p.x * .6 + p.z * .8).yzx; } // слои шума под углом друг к другу
float weave(vec2 q) { return sin(q.x * 6.283 + sin(q.y * 3.1416) * .5) * sin(q.y * 6.283); }
float flat3(vec3 p, float n) { return weave(p.zy * n) * plane.x + weave(p.xz * n) * plane.y + weave(p.xy * n) * plane.z; } // ткань лежит по поверхности и на боках не тянется
float ribs(vec3 p, float y) { return sin(6.283 * (abs(y) > 0. ? y : p.x * 6.5)); }
// Высота поверхности в точке p, y добавка из kind. Наклон берём, сдвигая саму точку
float bump(vec3 p, float y) {
  if (is(0.)) { float hair = max(y, 0.); return (gn(p * vec3(4.5, 8., 4.5)) * .009 * fade(.2) + gn(spin(p) * 15.) * .0020 * fade(.07) - smoothstep(.02, .6, gn(p * 62.)) * .0008 * fade(.016)) * (1. - hair) + gn(p * vec3(17., 3.2, 17.)) * .03 * hair * fade(.06); }
  if (is(1.)) return flat3(p, 38.) * .0011 * fade(.026) + (gn(p * 2.6) + .5 * gn(spin(p) * 6.)) * .016 * fade(.25);
  if (is(2.)) return ribs(p, y) * .0062 * fade(.12) + gn(p * 3.) * .014 * fade(.3);
  if (is(3.)) return sin(y * 7. + gn(p * 5.) * 2.) * .0028 * fade(.03);
  if (is(4.)) return gn(p * 24.) * .004 * fade(.04);
  if (is(6.)) return sin(y * 17. + gn(p * 9.)) * .0006 * fade(.02);
  if (is(7.)) return -smoothstep(.0, .5, abs(gn(p * 21.))) * .0020 * fade(.045) + gn(spin(p) * 34.) * .0012 * fade(.03);
  return 0.;
}`;

const PAINT = `
px = max(length(dFdx(vObj)), length(dFdy(vObj))); plane = pow(abs(normalize(vObjN)) + 1e-4, vec3(5.)); plane /= plane.x + plane.y + plane.z; float rough = 0.; vec3 base = diffuseColor.rgb;
if (is(0.)) {
  float hair = smoothstep(0., 1., vKind.y), big = gn(vObj * 1.5 + 4.), mid = gn(spin(vObj) * 4.3);
  vec3 c = base * (1. + (big * .30 + mid * .22) * vec3(.42, .95, 1.05));
  if (px < .06) { // вблизи: крапинки, поры, лопнувшие сосуды там, где кожа и так красная
    c = mix(c, c * vec3(.94, .72, .66), smoothstep(.12, .5, gn(vObj * 8.5 + 7.)) * .28 * fade(.12)); c *= 1. - .10 * smoothstep(.02, .6, gn(vObj * 62.)) * fade(.016);
    float red = smoothstep(.30, .52, base.r - base.g * 1.02), vein = 1. - smoothstep(.0, .045, abs(gn(spin(vObj) * 5.5 + gn(vObj * 9.) * .35))); c = mix(c, c * vec3(.95, .50, .46), vein * red * .38 * fade(.05));
  }
  vec3 grey = base * (1. + gn(vObj * vec3(17., 3.2, 17.)) * .55 * fade(.06)); diffuseColor.rgb = mix(c, grey, hair); rough = mix(-.16 + .10 * mid - .26 * max(-vKind.y, 0.), -.05, hair);
} else if (is(1.)) {
  float thread = px < .03 ? flat3(vObj, 38.) * fade(.026) + gn(vObj * vec3(5., 60., 60.)) * .8 * fade(.02) + gn(vObj * vec3(60., 5., 60.)) * .8 * fade(.02) : 0.;
  diffuseColor.rgb *= 1. + .07 * thread + .16 * gn(vObj * 1.9) + .10 * gn(spin(vObj) * 6.) * fade(.2); rough = .12;
} else if (is(2.)) {
  float rib = ribs(vObj, vKind.y), worn = gn(vObj * vec3(3.2, 1.6, 3.2)); diffuseColor.rgb *= 1. + (.17 * rib + .05) * fade(.12) * (1. - .35 * worn) + .20 * worn; if (px < .04) diffuseColor.rgb *= 1. + .18 * gn(vObj * vec3(40., 26., 40.)) * fade(.03); rough = .16;
} else if (is(3.)) {
  float s = abs(vKind.y) > 0. && px < .03 ? sin(vKind.y * 7. + gn(vObj * 5.) * 2.) * fade(.03) : 0.; diffuseColor.rgb *= 1. + .07 * s + .16 * gn(vObj * vec3(6., 2.5, 6.)); rough = -.10;
} else if (is(4.)) {
  vec3 a = vec3(0.), w = plane; vec2 qs[3]; qs[0] = vObj.zy; qs[1] = vObj.xz; qs[2] = vObj.xy; float f = fade(.2);
  for (int i = 0; i < 3; i++) { vec2 q = fract(qs[i] * 1.9 + .13); float cross2 = smoothstep(.53, .57, q.x) * smoothstep(1., .96, q.x) + smoothstep(.53, .57, q.y) * smoothstep(1., .96, q.y), thin = max(1. - smoothstep(.025, .045, abs(q.x - .27)), 1. - smoothstep(.025, .045, abs(q.y - .27))); vec3 c = mix(base, vec3(.13, .035, .03), cross2 * .42); c = mix(c, vec3(.75, .5, .2), thin * .8 * f); a += c * w[i]; }
  diffuseColor.rgb = a * (1. + .30 * gn(vObj * 24.) * fade(.04)); rough = .2;
} else if (is(6.)) { diffuseColor.rgb *= 1. + .05 * sin(vKind.y * 17. + gn(vObj * 9.)) * fade(.02) + .05 * gn(vObj * 12.); rough = -.36;
} else if (is(7.)) {
  float scuff = smoothstep(.05, .45, gn(spin(vObj) * vec3(7., 3., 11.)) + vKind.y * .45 - .12) * vKind.y; diffuseColor.rgb *= 1. + .28 * gn(vObj * 3.) + .16 * gn(vObj * 15.) * fade(.06); diffuseColor.rgb = mix(diffuseColor.rgb, base * 2.3 + .035, scuff * .6); rough = -.36 + .34 * scuff + .1 * gn(vObj * 4.);
}`;

// Рельеф: Миккельсен, высота в трёх точках. Дальше .06 модельки на пиксель его не видно, не считаем
const TILT = `
{ vec3 ox = dFdx(vObj), oy = dFdy(vObj), at = -vViewPosition, gx = dFdx(at), gy = dFdy(at); float kx = dFdx(vKind.y), ky = dFdy(vKind.y);
  if (px < .06 && !is(5.)) { float h = bump(vObj, vKind.y), k = length(gx) / max(length(ox), 1e-6); vec3 r1 = cross(gy, normal), r2 = cross(normal, gx); float det = dot(gx, r1), flat1 = length(cross(gx, gy)); // flat1: у кривых мелких треугольников det почти ноль, наклон раздуло бы до чёрного пятна
    vec3 g = sign(det) * ((bump(vObj + ox, vKind.y + kx) - h) * r1 + (bump(vObj + oy, vKind.y + ky) - h) * r2) * k; if (flat1 > 1e-14) normal = normalize(max(abs(det), .5 * flat1) * normal - g); } }`;

// Свет проходит в кожу и выходит розовым на границе тени; у ткани и вельвета светлеет ворс по краю
const GLOW = `
{ float edge = 1. - abs(dot(normal, normalize(vViewPosition)));
  if (is(0.)) { float bare = 1. - max(vKind.y, 0.);
#if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) { float l = dot(normal, directionalLights[i].direction); reflectedLight.directDiffuse += bare * diffuseColor.rgb * vec3(.30, .085, .05) * directionalLights[i].color * max(0., clamp((l + .45) / 1.45, 0., 1.) - max(l, 0.)); }
#endif
    reflectedLight.indirectDiffuse += bare * diffuseColor.rgb * vec3(.10, .025, .015) * edge * edge; }
  else if (is(1.) || is(2.) || is(4.)) reflectedLight.indirectDiffuse += diffuseColor.rgb * .22 * edge * edge * edge;
  if (skRim.b > 0.) { float up = .55 + .45 * dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)); reflectedLight.indirectDiffuse += skRim * (.25 + diffuseColor.rgb) * edge * edge * (.35 + .65 * edge) * up; } }`;

// Светлый край ночью: от луны и от светящегося циферблата (chas-vid.js). Чёрный: края нет, и картинка прежняя
export const RIM = { value: new T.Color(0, 0, 0) };

// Мука на дедах (stol-muka.js): x сколько, y до какой высоты модельки. Свой у каждого деда
export const FLOUR = [0, 1].map(() => ({ value: new T.Vector2() }));
const WHITE = `
if (skFlour.x > .004) { float n1 = gn(vObj * 2.6) + .5 * gn(spin(vObj) * 9.), up = smoothstep(-.5, .8, vObjN.y); float f = smoothstep(skFlour.y + .5, skFlour.y - 1.6, vObj.y + n1 * 1.8) * (.62 + .25 * up + .55 * n1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .80, .62), clamp(f * skFlour.x, 0., .86)); rough = mix(rough, .3, skFlour.x * clamp(f, 0., 1.)); }`;

export function makeSkin(options, kind = 0) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, ...options });
  m.onBeforeCompile = s => {
    s.uniforms.skFlour = FLOUR[kind] ?? FLOUR[0]; s.uniforms.skRim = RIM;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 kind; varying vec2 vKind; varying vec3 vObj, vObjN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind; vObj = position; vObjN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 skFlour; uniform vec3 skRim;' + HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + PAINT + WHITE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + rough, .08, 1.);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + TILT)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLOW);
  };
  return m;
}
