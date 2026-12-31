// Тень деда на ткани: он за простынёй, а видно его чёткой фигуркой, как в театре теней. Так он не теряется, а ткань остаётся тканью, прозрачной её не делаем.
// Один и тот же рисунок у белья, у огромной стирки и у газеты. Это не тень от солнца: фигурка всегда ровно там, где дед, с какой стороны ни смотри, и у каждой половины экрана своя.
import * as T from './lib/three.js';

// Из каких шаров складывается фигурка: [кость, сдвиг x, y, z в единицах модели, радиус в клетках]. Соседние сливаются
const PARTS = [['head', 0, 2.3, 0, .28], ['head', 3.1, 2.1, 0, .09], ['head', -3.1, 2.1, 0, .09], ['hair', 0, -.2, 0, .13], ['nose', 0, 0, .2, .05], ['chest', 0, .5, 0, .16], ['belly', 0, 0, 0, .19], ['hips', 0, .1, 0, .17],
  ...[0, 1].flatMap(i => [[`arm${i}`, 0, 0, 0, .085], [`fore${i}`, 0, 0, 0, .07], [`hand${i}`, 0, 0, 0, .065], [`grip${i}`, 0, 0, 0, .06], [`shin${i}`, 0, 0, 0, .085], [`foot${i}`, 0, 0, 0, .07], [`toe${i}`, 0, 0, 0, .065]])];
const N = PARTS.length, MEN = 2, REACH = 1.15, P = new T.Vector3();

export function makeShadow() {
  const dolls = { value: Array.from({ length: N * MEN }, () => new T.Vector4()) }, dollAt = { value: Array.from({ length: MEN }, () => new T.Vector4()) };
  // Раз в кадр, когда кости уже встали. Деда нет или он рассыпался на буквы: тени нет
  function pose(i, ded, hero) {
    const at = dollAt.value[i], b = ded?.userData.bones; if (!at) return; at.w = 0; if (!b || hero?.dead || ded.visible === false) return;
    PARTS.forEach(([n, x, y, z, r], k) => { const v = dolls.value[i * N + k]; if (!b[n]) { v.w = 0; return; } P.set(x, y, z).applyMatrix4(b[n].matrixWorld); v.set(P.x, P.y, P.z, r); }); P.setFromMatrixPosition(b.chest.matrixWorld); at.set(P.x, P.y + .1, P.z, REACH);
  }
  return { dolls, dollAt, pose, none: i => { if (dollAt.value[i]) dollAt.value[i].w = 0; } };
}

// at: место на ткани. Отдаёт от 0 до 1. Чем дальше дед за тканью, тем мягче край
export const BEHIND = `uniform vec4 dolls[${N * MEN}], dollAt[${MEN}];
  float behind(vec3 at) {
    vec3 look = normalize(at - cameraPosition); float dark = 0.;
    for (int m = 0; m < ${MEN}; m++) {
      vec4 c = dollAt[m]; if (c.w <= 0.) continue; vec3 to = c.xyz - at; float t = dot(to, look); if (t < -.6 || t > 14. || length(to - look * t) > c.w) continue;
      float sum = 0.; for (int i = 0; i < ${N}; i++) { vec4 q = dolls[m * ${N} + i]; vec3 v = q.xyz - at; float s = dot(v, look); if (q.w > 0. && s > -q.w * .5) sum += exp((q.w - length(v - look * s)) * 26.); }
      float deep = max(t, 0.), soft = .016 + .02 * min(deep, 2.5); dark = max(dark, smoothstep(-soft, soft, log(sum + 1e-6) / 26.) * mix(.88, 1., exp(-deep * .35)) * smoothstep(14., 9., deep));
    }
    return dark;
  }`;
