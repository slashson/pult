// Кожа еды: свой лист рисунков (краска, рельеф, мокрое) поверх матового материала стола. Блестит только то, что на рисунке помечено мокрым: жир, рассол, глазурь, лимон.
// Рисует листы tools/eda-risunki.py, где что лежит: stol-eda-mesta.js
import * as T from './lib/three.js';
const must = (t, a, b) => { if (!t.includes(a)) throw new Error(`еда: в шейдере нет места «${a.slice(0, 40)}»`); return t.replace(a, b); };
const sheet = (name, tone) => { const t = new T.DataTexture(new Uint8Array(tone), 1, 1); t.flipY = false; t.needsUpdate = true; const done = new T.ImageLoader().loadAsync(new URL(`./${name}`, import.meta.url).href).then(img => { t.dispose(); t.isDataTexture = false; t.image = img; t.format = T.RGBAFormat; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; }).catch(() => console.warn('еда: нет рисунка', name)); return [t, done]; };
// Пока файлы едут, вещи стоят в ровном песочном цвете, без рельефа
export function makeEdaSkin({ matte }) {
  const [map, a] = sheet('stol-eda-cvet.webp', [196, 150, 104, 255]), [rel, b] = sheet('stol-eda-relef.webp', [128, 128, 20, 255]), m = matte(map), was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    was.call(this, s, r); s.uniforms.edaRel = { value: rel }; let f = s.fragmentShader; f = must(f, '#include <common>', '#include <common>\nuniform sampler2D edaRel; vec3 eRel;');
    f = must(f, 'diffuseColor.rgb = mix(diffuseColor.rgb, ink, d.a * (1. - mWear * .5));', 'eRel = texture2D(edaRel, vMapUv).rgb; diffuseColor.rgb = ink * vColor.rgb; mTint = diffuseColor.rgb; mSkin = vec4(.5); mBump = 0.; mEdge = 9.;');
    // Наклон из рисунка: оси рисунка на поверхности находим по соседним точкам экрана
    f = must(f, 'normal = normalize(normalize(vTan) * n.x + normalize(vBit) * n.y + normal);', 'vec3 q = -vViewPosition, a = dFdx(q), b = dFdy(q), A = cross(b, normal), B = cross(normal, a); vec2 u = dFdx(vMapUv), v = dFdy(vMapUv); vec3 tu = A * u.x + B * v.x, tv = A * u.y + B * v.y; vec2 k = (eRel.xy - .502) * 3.; normal = normalize(normal - k.x * tu * inversesqrt(max(dot(tu, tu), 1e-20)) - k.y * tv * inversesqrt(max(dot(tv, tv), 1e-20)));');
    f = must(f, 'reflectedLight.directDiffuse *= stolSun;', `reflectedLight.directDiffuse *= stolSun;
{ float w = eRel.z; vec3 v = normalize(vViewPosition), h = normalize(v + directLight.direction); float nh = max(dot(normal, h), 0.), nv = max(dot(normal, v), 0.), nl = clamp(dot(normal, directLight.direction) * 4., 0., 1.), p = mix(12., 190., w * w), rim = pow(1. - nv, 4.);
  reflectedLight.directDiffuse += directLight.color * stolSun * nl * w * (pow(nh, p) * mix(.10, .85, w * w) + pow(nh, 14.) * .05); reflectedLight.indirectDiffuse += irradiance * .318 * w * (.03 + .42 * rim) * vec3(1., .95, .88); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () { return `${key.call(this)}|еда`; }; return { material: m, done: Promise.all([a, b]) };
}
