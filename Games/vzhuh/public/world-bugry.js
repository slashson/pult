// «Бугры»: земляной памп-трек у парка. Старт на золотом закате, последний круг уже в сумерках, под гирляндами и светлячками. Карты здесь размером с игрушку, а почтовые велосипеды рядом с ними великаны. Метр настоящего парка это пять с половиной метров макета.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, Land, picture, along, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, steps } from './world-kit.js';
import { random, CORE } from './track.js';
import { carModel } from './cars.js';
import { join, PEDAL } from './drivers.js';
import { ENV } from './polish.js';
import { jets, beam, lens } from './light.js';

const X0 = -150, X1 = 402, Z0 = -292, Z1 = 296, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
const BLUE = '#1c49e6', YELLOW = '#ffd02e', DIRT = '#cfa06c', PALE = '#e2bd8a', EARTH = '#97683c', BARK = ['#4b3d35', '#7a6656'];
const SAND = { x: 216, z: 34, w: 13, l: 27, y: 4.6 }, COURT = { x: 95, z: 89, y: 2.6 }, PARK = { x0: 6, x1: 158, z0: 176, z1: 212, y: 1.4 };
const LEAP = { z: -80, x: 36, high: 6.5, run: 22 }; // здесь курьер прыгает через дорогу: с одного бугра на другой
const SUN = [-.05, -1], BEAM = [-.3, .5, -.95]; // куда садится солнце: прямо по курсу стартовой прямой. Свет для теней идёт чуть сбоку и выше, иначе вся карта была бы в тени
// Бугры: место, радиус, высота, во сколько раз вытянут и куда повёрнут
const HILLS = [
  [LEAP.x - 3, LEAP.z, 9, 5, 1.1], [3 - LEAP.x, LEAP.z, 9, 5, 1.1],
  [42, -18, 13, 7, 1.3], [40, 30, 12, 9, 1.4], [43, 74, 11, 5, 1.2], [132, -78, 34, 13, 1.3], [118, -34, 15, 6], [226, -96, 70, 11], [214, -34, 15, 4, 1.3],
  [23, -46, 4.6, 3.2, 1.6, PI / 2], [23, -14, 4.6, 3.4, 1.6, PI / 2], [23, 18, 4.6, 3, 1.6, PI / 2], [23, 50, 4.6, 3.2, 1.6, PI / 2], [59, -40, 4.6, 3.2, 1.6, PI / 2], [59, 2, 4.6, 3.6, 1.6, PI / 2], [59, 40, 4.6, 3, 1.6, PI / 2],
  [-40, -122, 10, 5, 2], [-37, -36, 10, 6, 1.4], [-38, 14, 9, 5, 1.8], [-35, 66, 10, 6.5, 1.7], [-44, 128, 14, 7, 1.3], [44, -206, 22, 5, 1.6, PI / 2], [150, -160, 24, 6, 1.2], [310, -70, 22, 6, 1.6], [316, 40, 20, 5, 1.8], [292, 150, 18, 6, 1.2],
].map(([x, z, r, high, long = 1, turn = 0]) => ({ x, z, high, u: 1 / r, v: 1 / (r * long), c: Math.cos(turn), s: Math.sin(turn), far: (r * long * 2.6) ** 2 }));
// Насколько точка внутри ровного прямоугольника: 1 внутри, 0 дальше fade метров
const flat = (x, z, cx, cz, w, l, fade) => 1 - smooth(Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(z - cz) - l)) / fade);
const sandy = (x, z, fade) => flat(x, z, SAND.x, SAND.z, SAND.w, SAND.l, fade), parked = (x, z, fade) => flat(x, z, (PARK.x0 + PARK.x1) / 2, (PARK.z0 + PARK.z1) / 2, (PARK.x1 - PARK.x0) / 2, (PARK.z1 - PARK.z0) / 2, fade);
function base(x, z) {
  let y = 1.2 + 3 * noise(x * .021 + 7, z * .021) + .9 * noise(x * .09, z * .09);
  for (const h of HILLS) { const a = x - h.x, b = z - h.z; if (a * a + b * b > h.far) continue; const u = (a * h.c - b * h.s) * h.u, v = (a * h.s + b * h.c) * h.v; y += h.high * Math.exp(-u * u - v * v); }
  y = mix(y, SAND.y, sandy(x, z, 9)); y = mix(y, COURT.y, flat(x, z, COURT.x, COURT.z, 11, 9, 8)); y = mix(y, PARK.y, parked(x, z, 12));
  return y + mix(15, 2, smooth(-z, 150, 250)) * smooth(Math.max(Math.abs(x - CX) / (X1 - CX), Math.abs(z - CZ) / (Z1 - CZ)), .8, 1); // край карты приподнят, только на севере открыт закату
}

/* ---------- вечер: солнце садится, пока едут ---------- */
// [доля заезда, небо сверху, середина, у земли, сияние, высота солнца, свет, его сила, свет неба, свет от земли, его сила, дымка, свечение, оттенок кадра, облако, его тень, огни 0…1, яркость нарисованного без света]
const EVENING = [
  [0, '#3f86cf', '#9cc4e2', '#ffdfa4', '#fff0c4', .1, '#ffd391', 6.6, '#cfe2ff', '#c89a62', 2, '#f6d9a4', .24, [1.03, 1, .94], '#fff1d6', '#c4a9b4', .0, 1],
  [.3, '#4a6fc0', '#c7a8b4', '#ffc478', '#ffdf9a', .075, '#ffbb70', 6.4, '#d2d2fa', '#b67f52', 1.95, '#f2bd84', .3, [1.05, .99, .93], '#ffd6a0', '#a9839f', .15, .95],
  [.56, '#3b4fae', '#cf8796', '#ff9d58', '#ffc070', .048, '#ffa468', 5.2, '#b6b8ff', '#9a6e60', 2.2, '#dc9486', .38, [1.04, .98, .98], '#ffa680', '#7a5a9a', .5, .85],
  [.76, '#28368c', '#9a64a4', '#ff8058', '#ff9a62', .02, '#ff9678', 3.4, '#9ea8ff', '#725f8c', 2.6, '#9a6c9c', .46, [1.01, .98, 1.03], '#f28a88', '#4e4290', 1, .72],
  [1, '#161f5e', '#57509e', '#f27a68', '#ff8662', -.012, '#c890d0', 1.9, '#8a9cff', '#5c5c9c', 3, '#625aa0', .5, [.98, .99, 1.06], '#c4749c', '#323678', 1, .6],
];
// Небо заката: большое солнце, полосы облаков, подсвеченные снизу, с другой стороны синева, под конец звёзды
const SUNSET = `varying vec3 dir;uniform vec3 top,mid,low,sun,glow,cloudA,cloudB;uniform float time,cloudK,dusk_;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
  void main(){vec3 d=normalize(dir);float y=max(d.y,0.),k=max(dot(d,normalize(sun)),0.),az=dot(normalize(d.xz+1e-4),normalize(sun.xz)),near=smoothstep(-.7,.95,az);
    vec3 c=mix(mix(mix(low,mid,.62),low,near),mid,smoothstep(.0,.26,y));c=mix(c,top,smoothstep(.1,.66,y+.1*(1.-near)));
    c=mix(c,glow,.62*pow(k,26.)+.3*pow(k,5.)*exp(-y*3.));
    vec2 q=d.xz/(y+.055);q=vec2(dot(q,normalize(vec2(-sun.z,sun.x))),dot(q,normalize(sun.xz)))*vec2(.16,.5)+vec2(time*.004,time*.002);float w=n(q*1.3+3.),a=0.,z=.5;vec2 p=q*1.1+w*.9;for(int i=0;i<5;i++){a+=z*n(p);p=p*2.07+vec2(3.1,1.7);z*=.5;}
    float cl=smoothstep(.45,.74,a+.1*w)*smoothstep(.012,.07,y)*smoothstep(1.,.4,y)*cloudK,edge=smoothstep(.9,.3,cl/max(cloudK,.01));vec3 lit=mix(cloudB,cloudA,smoothstep(.2,.8,edge*.7+near*.5));lit+=glow*(.5*pow(k,10.)*edge+.1*near);
    float disc=smoothstep(.99845,.99885,k);c=mix(c,mix(glow,vec3(1.,.97,.86),.55*(1.-dusk_)),disc);c=mix(c,lit,cl*(1.-.75*disc));c+=glow*.5*pow(k,220.);
    vec2 s=d.xz/(y+.35)*58.,id=floor(s);float r=h(id);c+=vec3(.9,.92,1.)*step(.91,r)*smoothstep(.17,.03,length(fract(s)-.5-vec2(h(id+3.)-.5,h(id+7.)-.5)*.6))*smoothstep(.1,.35,y+.12*(1.-near))*(.4+.6*h(id+11.))*smoothstep(.75,1.,dusk_)*(1.-cl)*(.75+.25*sin(time*1.7+r*90.));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
const THRONG = 118; // столько секунд идёт заезд, если мир не знает, где гонщики
function evening(w) {
  const look = theme.look, a = {}, b = {}, V = new T.Vector3(), keys = EVENING.map(k => k.map(v => typeof v === 'string' ? new T.Color(v) : v)); let own = null, from = null, was = 0, p = 0; const dusk = w.dusk = { value: 0, dim: [] };
  const find = () => { own = { fog: null }; w.group.traverse(o => { if (o.isDirectionalLight) own.sun = o; else if (o.isHemisphereLight) own.hemi = o; else if (o.material?.uniforms?.mid && o.material.uniforms.top) own.sky = o; });
    const u = own.sky.material.uniforms; for (const k of ['top', 'mid', 'low', 'glow', 'cloudA', 'cloudB']) u[k].value = u[k].value.clone(); own.sky.onBeforeRender = (_, scene) => { own.fog = scene.fog; }; own.u = u; u.dusk_ = w.dusk; own.sky.material.fragmentShader = SUNSET; own.sky.material.depthTest = true; own.sky.renderOrder = .9; }; // небо последним: за деревьями его не считаем
  w.tick((time, live) => {
    if (!own) find(); const race = live?.race, dt = Math.max(0, time - was); was = time; let want = 0;
    if (race) { const list = race.karts.filter(k => k.human && !k.gone); for (const k of list.length ? list : race.karts) want = Math.max(want, k.s / race.finish); } else if (time) { from ??= time; want = (time - from - 7.5) / THRONG; }
    want = clamp(want); p = dt > 1 || !time ? want : Math.max(p, p + (want - p) * Math.min(1, dt * .8)); let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const A = keys[i], B = keys[i + 1], t = clamp((p - A[0]) / (B[0] - A[0])), c = (n, to) => to.copy(A[n]).lerp(B[n], t), v = n => mix(A[n], B[n], t), { u, sun, hemi } = own;
    c(1, u.top.value); c(2, u.mid.value); c(3, u.low.value); c(4, u.glow.value); c(14, u.cloudA.value); c(15, u.cloudB.value); V.set(SUN[0], v(5), SUN[1]).normalize(); u.sun.value.copy(V); w.air.u.sun_.value.copy(V);
    c(6, sun.color); sun.intensity = v(7); c(8, hemi.color); c(9, hemi.groundColor); hemi.intensity = v(10);
    ENV.eTop.value.copy(u.top.value); ENV.eMid.value.copy(u.mid.value); ENV.eLow.value.copy(u.low.value); ENV.eGnd.value.copy(hemi.groundColor).multiplyScalar(.4); ENV.eSun.value.copy(sun.color).multiplyScalar(sun.intensity / 5);
    w.air.u.rim_.value.copy(u.low.value).multiplyScalar(.3); c(11, own.haze ??= new T.Color()); if (own.fog) own.fog.color.copy(own.haze); const g = u.low.value.getRGB(b, T.SRGBColorSpace); w.air.u.haze_.value.set(g.r, g.g, g.b, .75);
    look.glow.power = v(12); for (let k = 0; k < 3; k++) look.grade.tone[k] = mix(A[13][k], B[13][k], t); dusk.value = v(16); const k = v(17); for (const { m, tint, power = 1 } of dusk.dim) m.color.copy(tint).lerp(own.haze, (1 - k) * .55 * power).multiplyScalar(mix(1, k, power));
  });
}

/* ---------- зелень ---------- */
// Лист ромбом, виден с двух сторон, а освещён как то, на чём сидит: n нормаль, d куда смотрит
function blade(o, x, y, z, n, d, long, wide, c, bend = 0, both = true) {
  const i = o.p.length / 3, a = n[1] * d[2] - n[2] * d[1], b = n[2] * d[0] - n[0] * d[2], e = n[0] * d[1] - n[1] * d[0], l = wide / (Math.hypot(a, b, e) || 1), m = long * .42, k = bend * long;
  o.p.push(x, y, z, x + d[0] * m + a * l, y + d[1] * m + b * l, z + d[2] * m + e * l, x + d[0] * m - a * l, y + d[1] * m - b * l, z + d[2] * m - e * l, x + d[0] * long - n[0] * k, y + d[1] * long - n[1] * k, z + d[2] * long - n[2] * k);
  for (let q = 0; q < 4; q++) { const s = q === 0 ? .72 : q === 3 ? 1.12 : 1; o.n.push(...n); o.c.push(c.r * s, c.g * s, c.b * s); } o.i.push(i, i + 1, i + 3, i, i + 3, i + 2); if (both) o.i.push(i, i + 3, i + 1, i, i + 2, i + 3);
}
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Лист с картинками зелени: две ветки с листьями, ковёр из листьев для нутра кроны, висячая ветка, ветка с семенами, кустик сухой травы, колосья. Прозрачное залито цветом листа, иначе вдали по краям чернота
const TILE = { linden: [0, 0, .5, 1 / 3], small: [.5, 0, 1, 1 / 3], hang: [0, 1 / 3, .25, 2 / 3], seeds: [.25, 1 / 3, .5, 2 / 3], tuft: [.5, 1 / 3, 1, .5], rye: [.5, .5, 1, 2 / 3], linden2: [0, 2 / 3, .5, 1], mass: [.5, 2 / 3, 1, 1] };
function greens() {
  const W = 1024, H = 1536, c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = W; c.canvas.height = H; const r = random(41);
  // Лист липы: сердечко с жилкой, v: светлота
  const leaf = (x, y, a, l, v, wide = .52) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(l, l); const g = c.createLinearGradient(-wide, 0, wide, .5), q = (k, y) => `rgb(${Math.min(255, 222 * k + y * 26) | 0},${Math.min(255, 240 * k) | 0},${172 * k - y * 26 | 0})`, warm = r(); g.addColorStop(0, q(v * 1.1, warm)); g.addColorStop(.49, q(v * .92, warm)); g.addColorStop(.51, q(v * 1.16, warm)); g.addColorStop(1, q(v * .9, warm)); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, .06); c.bezierCurveTo(wide * .4, -.14, wide * 1.25, -.06, wide, .36); c.bezierCurveTo(wide * .82, .68, wide * .2, .8, 0, 1.06); c.bezierCurveTo(-wide * .2, .8, -wide * .82, .68, -wide, .36); c.bezierCurveTo(-wide * 1.25, -.06, -wide * .4, -.14, 0, .06); c.fill(); c.strokeStyle = q(v * .5, 0); c.lineWidth = .035; c.stroke(); c.strokeStyle = q(v * 1.35, .4); c.lineWidth = .035; c.beginPath(); c.moveTo(0, .04); c.lineTo(0, .92); c.stroke(); c.restore(); };
  // Ветка: от середины кривые прутики, листья по обе стороны, между ними просветы
  const spray = (X, Y, twigs, l, wide) => { c.save(); c.beginPath(); c.rect(X + 3, Y + 3, 506, 506); c.clip(); for (let layer = 0; layer < 2; layer++) for (let i = 0; i < twigs; i++) { const a = (i + layer * .5) / twigs * TAU + r() * .5, bend = (r() - .5) * 1.3, long = (190 + r() * 48) * (layer ? .86 : 1), at = t => { const q = a + bend * t; return [X + 256 + Math.cos(q) * long * t, Y + 256 + Math.sin(q) * long * t]; }; c.strokeStyle = '#7f7648'; c.lineWidth = 5; c.beginPath(); c.moveTo(X + 256, Y + 256); for (let t = .1; t <= 1; t += .1) c.lineTo(...at(t)); c.stroke();
      const n = Math.round(long / l * 2.9); for (let j = n; j >= 0; j--) { const t = .1 + .9 * j / n, [x, y] = at(t), q = a + bend * t * 1.4 - PI / 2, k = j % 2 ? 1 : -1; leaf(x, y, q + (j === n ? 0 : k * (.75 + r() * .5)), l * (.8 + r() * .4) * (1.08 - t * .25), (layer ? .78 : .5) + r() * .24 + t * .08, wide); } } c.restore(); };
  spray(0, 0, 6, 66, .54); spray(0, 1024, 5, 74, .52); spray(512, 0, 8, 46, .4);
  { c.save(); c.beginPath(); c.rect(512, 1024, 512, 512); c.clip(); c.fillStyle = '#5d6a34'; c.fillRect(512, 1024, 512, 512); for (let i = 0; i < 520; i++) leaf(500 + r() * 536, 1012 + r() * 536, r() * TAU, 44 + r() * 22, .34 + i / 520 * .42 + r() * .16); c.restore(); }
  for (const [X, pods] of [[0, 0], [256, 1]]) { c.strokeStyle = '#8d8a5a'; c.lineWidth = 5; for (const [x0, x1] of [[128, 128], [96, 60], [160, 200]]) { const long = x0 === 128 ? 500 : 360; c.beginPath(); c.moveTo(X + x0, 512); c.quadraticCurveTo(X + x0, 512 + long * .6, X + x1, 512 + long); c.stroke(); for (let i = 0; i < long / 21; i++) { const t = i / (long / 21), x = X + x0 + (x1 - x0) * t * t, y = 512 + t * long, k = i % 2 ? 1 : -1; if (pods && i % 4 === 1) { c.fillStyle = '#f2efb8'; c.beginPath(); c.ellipse(x + k * 14, y + 20, 7, 20, -k * .3, 0, TAU); c.fill(); for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(x + k * (18 + j * 5), y + 44 + j * 7, 5, 0, TAU); c.fill(); } continue; } leaf(x, y, -k * (.7 + r() * .5), (62 - t * 22) * (.85 + r() * .3), .6 + r() * .4, .46); } } }
  const straw = (X, Y, n, high, fan, ears) => { for (let i = 0; i < n; i++) { const x = X + 256 + (r() - .5) * 330, l = high * (.55 + r() * .45), lean = (x - X - 256) / 256 * fan + (r() - .5) * fan * .8, k = .62 + r() * .4, q = r(), tip = [clamp(x + lean, X + 8, X + 504), Y + 254 - l]; c.strokeStyle = c.fillStyle = q < .2 ? `rgb(${190 * k | 0},${206 * k | 0},${120 * k | 0})` : `rgb(${250 * k | 0},${226 * k | 0},${158 * k | 0})`; c.lineWidth = ears ? 2.6 + r() * 1.6 : 3 + r() * 3.6; c.beginPath(); c.moveTo(x, Y + 256); c.quadraticCurveTo(x + lean * .2, Y + 254 - l * .6, ...tip); c.stroke();
      if (ears && i % 2) { const a = Math.atan2(lean, l) + .12; for (let j = 0; j < 9; j++) { const u = j / 9 * 44; c.save(); c.translate(tip[0] - Math.sin(a) * u, tip[1] + Math.cos(a) * u); c.rotate(a); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 4, 0, 2.6, 6, s * .5, 0, TAU); c.fill(); } c.restore(); } } } };
  straw(512, 512, 120, 236, 90, false); straw(512, 768, 74, 236, 46, true);
  const { data } = c.getImageData(0, 0, W, H), fill = (x0, y0, x1, y1) => { let n = 0, s = [0, 0, 0]; for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { const i = (y * W + x) * 4; if (data[i + 3] > 200) { n++; for (let k = 0; k < 3; k++) s[k] += data[i + k]; } } for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; if (data[i + 3] < 24) for (let k = 0; k < 3; k++) data[i + k] = s[k] / n * .8; } };
  for (const [a, b, d, e] of Object.values(TILE)) fill(Math.round(a * W), Math.round(b * H), Math.round(d * W), Math.round(e * H)); const map = new T.DataTexture(new Uint8Array(data.buffer), W, H); map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.magFilter = T.LinearFilter; map.anisotropy = 8; map.needsUpdate = true; return map;
}
// Материал листвы: дырки по картинке, вдали крона не редеет, против солнца лист светится насквозь, изнанка освещена как лицо
function leafy(w, through = 1.1) {
  const m = w.lam({ map: w.greens ??= greens(), vertexColors: true, side: T.DoubleSide, alphaTest: .4, alphaToCoverage: true }), was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => `bugry-leaf${through}|${key()}`;
  m.onBeforeCompile = (s, gl) => { was(s, gl); s.fragmentShader = s.fragmentShader
    // Листьев в кадре много слоёв, поэтому дешевле: тень одним замером, пятна света уже нарисованы на картинке, общий шум земли не нужен
    .replace('#include <shadowmap_pars_fragment>', '#undef SHADOWMAP_TYPE_PCF\n#undef SHADOWMAP_TYPE_PCF_SOFT\n#include <shadowmap_pars_fragment>').replace(/if\(leaf_>\.01\)\{[^\n]*/, '').replace(theme.look.air, '')
    .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
    .replace('#include <alphatest_fragment>', `float cov_=diffuseColor.a*(1.+.8*smoothstep(40.,320.,length(vAt-cameraPosition)));cov_=clamp((cov_-.4)/max(fwidth(cov_),.001)+.5,0.,1.);if(cov_<.02)discard;`)
    .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*eSun*pow(max(dot(normalize(vAt-cameraPosition),normalize(vec3(${SUN[0]},.2,${SUN[1]}))),0.),4.)*${through.toFixed(2)}*(.35+.65*clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(.02,dot(diffuseColor.rgb*eSun,vec3(1.))*.5),0.,1.));\n#include <opaque_fragment>`)
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=cov_;'); }; return m;
}
// Карточки с картинкой. at: середина, n: куда смотрит, up: куда растёт, light: нормаль для света. wave: насколько качаются [низ, верх]
class Cards {
  p = []; n = []; u = []; c = []; s = []; i = []; spots = [];
  add([x, y, z], n, up, w, h, tile, tint, light = n, { wave = [0, 0], flip = false, low = 1 } = {}) {
    const [a, b, c, d] = TILE[tile], o = this.p.length / 3, r = norm(up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]), v = norm(n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = j < 0 ? low : 1; this.p.push(x + r[0] * i * w + v[0] * j * h, y + r[1] * i * w + v[1] * j * h, z + r[2] * i * w + v[2] * j * h); this.n.push(...light); this.u.push((i > 0) !== flip ? c - .004 : a + .004, j > 0 ? b + .004 : d - .004); this.c.push(tint.r * k, tint.g * k, tint.b * k); this.s.push(wave[j > 0 ? 1 : 0]); }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  // Нутро кроны: комок, обклеенный ковром из листьев
  lump([x, y, z], R, tall, tint, r) {
    const g = new T.IcosahedronGeometry(1, 1), q = g.attributes.position, [a, b, c, d] = TILE.mass, bump = (u, v, w) => 1 + (noise(u * 2.3 + x, v * 2.3 + w * 2.3 + z) - .5) * .5; for (let i = 0; i < q.count; i += 3) { const u = a + .03 + r() * (c - a) * .55, v = b + .02 + r() * (d - b) * .55, w = (c - a) * .36, h = (d - b) * .36; this.i.push(this.p.length / 3, this.p.length / 3 + 1, this.p.length / 3 + 2);
      for (let k = 0; k < 3; k++) { const X = q.getX(i + k), Y = q.getY(i + k), Z = q.getZ(i + k), s = R * bump(X, Y, Z), t = tint(Y); this.p.push(x + X * s, y + Y * s * tall, z + Z * s); this.n.push(...norm(X, Y + .15, Z)); this.u.push(u + (k === 1 ? w : k === 2 ? w * .5 : 0), v + (k === 2 ? h : 0)); this.c.push(t.r, t.g, t.b); this.s.push(0); } } g.dispose();
  }
}
// Крона: внутри тёмные комки [x, y, z, радиус, вытянут вверх], снаружи карточки с листвой, освещённые как один шар
function crown(tree, lumps, { low, top, seed = 1, size = 8, thick = 1, tile = 'linden', sway = .5 }) {
  const { leaves: q } = tree, r = random(seed), y0 = Math.min(...lumps.map(l => l[1] - l[3])), y1 = Math.max(...lumps.map(l => l[1] + l[3])), a = C(low), b = C(top), c = new T.Color(), dark = C(low).clone().multiplyScalar(.5), mid = lumps.reduce((s, l) => [s[0] + l[0] / lumps.length, s[1] + l[1] / lumps.length, s[2] + l[2] / lumps.length], [0, 0, 0]);
  for (const [x, y, z, R, tall = 1] of lumps) {
    q.lump([x, y, z], R * .74, tall, v => blend(dark, a, clamp(.35 + .5 * v + .35 * (y - y0) / (y1 - y0))), r);
    const n = Math.round(R * R * (1 + tall) * 5.4 * thick / (size * size) * 2) + 4; for (let i = 0; i < n; i++) {
      const v = r() * 1.72 - .72, f = r() * TAU, h = Math.sqrt(1 - v * v), d = [Math.cos(f) * h, v, Math.sin(f) * h], X = x + d[0] * R * .94, Y = y + d[1] * R * .94 * tall, Z = z + d[2] * R * .94; if (lumps.some(l => l[0] !== x && Math.hypot(l[0] - X, (l[1] - Y) / (l[4] ?? 1), l[2] - Z) < l[3] * .74)) continue;
      const e = r() * TAU, side = i % 4 === 0, face = side ? norm(-d[2] + (r() - .5) * .6, (r() - .5) * .7, d[0] + (r() - .5) * .6) : norm(d[0] + (r() - .5) * .9, d[1] + (r() - .5) * .9, d[2] + (r() - .5) * .9), up = Math.abs(face[1]) > .9 ? [Math.cos(e), .1, Math.sin(e)] : [Math.cos(e) * .5, 1, Math.sin(e) * .5];
      const t = clamp((Y - y0) / (y1 - y0) * .72 + v * .22 + (r() - .4) * .4), s = size * (.42 + r() * .22), far = norm(X - mid[0], (Y - mid[1]) * .8, Z - mid[2]); c.copy(a).lerp(b, t).multiplyScalar(mix(.7, 1.16, smooth(t)));
      q.add([X, Y, Z], face, up, s, s, tile === 'linden' && r() < .5 ? 'linden2' : tile, c, norm(d[0] * .55 + far[0] * .6, d[1] * .55 + far[1] * .6 + .12, d[2] * .55 + far[2] * .6), { wave: [sway * .5, sway], flip: r() < .5 }); q.spots.push([X, Y, Z]);
    }
  } return tree;
}
const sprout = () => ({ core: new Shape(), leaves: new Cards(), list: [] });
const stem = (o, points, r0, r1, n = 6) => { const g = pipe(points, 1, 8, n), p = g.attributes.position, uv = g.attributes.uv, line = new T.CatmullRomCurve3(points.map(q => new T.Vector3(...q))), c = new T.Vector3(); for (let i = 0; i < p.count; i++) { const t = uv.getX(i), k = mix(r0, r1, t); line.getPointAt(clamp(t), c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); } return o.add(g, (x, y, z) => blend(...BARK, noise(x * 1.4 + z, y * .3))); };
// Липа: стволы пучком, крона шатром, понизу висят ветки (их вешает hang)
function linden(seed = 1, wide = 1) {
  const o = sprout(), r = random(seed * 91), lumps = [[0, 40, 0, 15], [0, 54, 0, 11]]; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + seed, x = Math.cos(a), z = Math.sin(a); stem(o.core, [[x * 1.2, -2, z * 1.2], [x * 2.4, 9, z * 2.4], [x * 6, 22, z * 6], [x * 11 * wide, 34, z * 11 * wide]], 2.1 - i * .2, .7); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed * 1.7; lumps.push([Math.cos(a) * 15 * wide, 25 + r() * 6, Math.sin(a) * 15 * wide, 8.5 + r() * 2.5]); if (i % 2) lumps.push([Math.cos(a + .4) * 11 * wide, 41 + r() * 6, Math.sin(a + .4) * 11 * wide, 9 + r() * 2]); }
  return crown(o, lumps, { low: '#476b28', top: '#a9bd4a', seed, size: 9.5 });
}
// Липа у самой дороги: крона вся наклонилась в сторону +x и накрывает полотно
function arbor(seed = 1) {
  const o = sprout(), r = random(seed * 29), lumps = [[-6, 34, 0, 12], [4, 42, 2, 12], [15, 37, -2, 11], [26, 31, 1, 9.5], [35, 27, -1, 7.5], [-10, 25, 6, 9], [-8, 24, -9, 9]]; for (const [x, z, q] of [[0, 0, 1], [2, 2.4, -1], [1, -2.6, .4]]) stem(o.core, [[x, -2, z], [x + .6, 9, z * 1.4], [x + 5, 22, z * 2 + q * 2], [16, 31, z * 2 + q * 5], [31, 28, q * 6]], 1.9 - Math.abs(z) * .15, .45, 7);
  for (let i = 0; i < 5; i++) lumps.push([5 + i * 6, 33 - i * .7 + r() * 4, (i % 2 ? 1 : -1) * (7 + r() * 4), 6.6 + r() * 1.8]); return crown(o, lumps, { low: '#4d742a', top: '#b4c650', seed: seed + 60, size: 8.5 });
}
function maple(seed = 1) { // клён: ствол голый до самой кроны, листья с рыжиной
  const o = sprout(), r = random(seed * 37), lumps = [[0, 38, 0, 13], [1, 52, 1, 9]]; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + seed, x = Math.cos(a), z = Math.sin(a); stem(o.core, [[x, -2, z], [x * 1.6, 10, z * 1.6], [x * 5, 24, z * 5], [x * 10, 38, z * 10]], 1.7, .5); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + seed; lumps.push([Math.cos(a) * 12, 27 + r() * 13, Math.sin(a) * 12, 7 + r() * 2.5]); } return crown(o, lumps, { low: '#7a5f24', top: '#e0a544', seed: seed + 5, size: 9.5 });
}
function thicket(seed = 1, low = '#35582a', top = '#7f9c3e', far = false) { // дерево до самой земли, из таких стоит зелёная стена
  const o = sprout(), r = random(seed * 53), lumps = far ? [[0, 47, 0, 9.5]] : [[0, 6, 0, 13], [0, 47, 0, 9]]; for (let i = far ? 1 : 0; i < 6; i++) { const a = i * 2.4 + seed, d = 8 - i * .7; lumps.push([Math.cos(a) * d, 12 + i * 6, Math.sin(a) * d, 12.5 - i * .8 + r() * 2]); } return crown(o, lumps, { low, top, seed: seed + 9, size: 11.5, thick: far ? .8 : 1 }); // far: второй ряд, из-за первого видны одни верхушки
}
function cherry(seed = 1) { // ветки торчат вверх пиками
  const o = sprout(), r = random(seed * 71), lumps = [[0, 14, 0, 11], [0, 26, 0, 10]]; stem(o.core, [[0, -2, 0], [.4, 12, 0], [0, 30, .3], [0, 46, 0]], 1.8, .3);
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, d = 5 + r() * 6, y = 20 + r() * 12; lumps.push([Math.cos(a) * d, y, Math.sin(a) * d, 4.6 + r() * 1.8, 1.9]); } lumps.push([0, 41, 0, 5, 2]); return crown(o, lumps, { low: '#4a6a2c', top: '#a6b64c', seed: seed + 3, size: 8, tile: 'small' });
}
function poplar(seed = 1) { const o = sprout(), lumps = []; stem(o.core, [[0, -2, 0], [0, 6, 0], [0, 14, 0], [0, 20, 0]], 2.2, 1.4); for (let i = 0; i < 8; i++) { const a = i * 2.4 + seed, d = i > 6 ? 0 : 2.4; lumps.push([Math.cos(a) * d, 13 + i * 9.6, Math.sin(a) * d, [6.6, 8.6, 9.2, 9, 8.2, 7.2, 5.8, 4][i], 1.25]); } return crown(o, lumps, { low: '#3f5c2a', top: '#93a644', seed: seed + 31, size: 8, tile: 'small', thick: .8, sway: .7 }); }
function shrub(seed = 1, low = '#5a7030', top = '#b9b654') { const o = sprout(), r = random(seed * 19), lumps = [[0, 3, 0, 5.2]]; for (let i = 0; i < 4; i++) { const a = i * 1.7 + seed; lumps.push([Math.cos(a) * 4.4, 2.6 + r() * 2.6, Math.sin(a) * 4.4, 3 + r() * 1.6]); } return crown(o, lumps, { low, top, seed: seed + 77, size: 5.6, tile: 'small', thick: .9 }); }
// Висячая ветка липы: две карточки крест-накрест, качается кончик
function hang(seed, long) { const o = sprout(), a = seed * 1.3, tint = C(['#8fae48', '#a5bd52', '#7c9e40'][seed % 3]); for (const k of [0, PI / 2]) { const n = [Math.cos(a + k), 0, Math.sin(a + k)]; o.leaves.add([0, -long / 2, 0], n, [0, 1, 0], long * .3, long / 2, seed % 2 ? 'seeds' : 'hang', tint, norm(n[0] * .3, .9, n[2] * .3), { wave: [1.5, 0], low: 1.1 }); } return o; }
// Кустик травы из карточек: корни на нуле, верх качается
function turfy(tile, tint, w, h, n = 3, wave = .22) { const o = sprout(), c = C(tint); for (let i = 0; i < n; i++) { const a = i / n * PI + .3; o.leaves.add([0, h * .47, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], w / 2, h / 2, tile, c, [Math.cos(a) * .15, .97, Math.sin(a) * .15], { wave: [0, wave], low: .62, flip: i % 2 === 1 }); } return o; }
function clover() { const o = new Shape(), r = random(8); for (let i = 0; i < 6; i++) { const a = i * 2.4, d = .3 + i * .13, x = Math.cos(a) * d, z = Math.sin(a) * d; for (let q = 0; q < 3; q++) blade(o, x, .16, z, [0, 1, 0], norm(Math.cos(q * 2.1 + a), .25, Math.sin(q * 2.1 + a)), .5, .2, C(i % 2 ? '#5f9238' : '#7dab46'), 0, false); if (i % 2 === 0) o.add(ball(.13, 5, 3), ['#d9d0c0', '#ffffff'], { at: [x + .2, .5 + r() * .3, z] }); } return o; }

/* ---------- вещи ---------- */
// Перекладина от точки a до точки b
function rod(o, a, b, t, paint, wide = t) {
  const u = b[0] - a[0], v = b[1] - a[1], q = b[2] - a[2], l = Math.hypot(u, v, q); return o.add(cube(wide, t, l), paint, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], turn: [-Math.atan2(v, Math.hypot(u, q)), Math.atan2(u, q), 0] });
}
function stone(seed = 1, a = '#5f5a55', b = '#a49c90') { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .74 + .5 * noise(x * 1.7 + seed * 9, (y + z) * 1.7 + seed); p.setXYZ(i, x * k, clamp(y * k, -.5, .62), z * k); } g.computeVertexNormals(); return new Shape().add(g, (x, y, z) => blend(a, b, clamp(y * .8 + .4 + (noise(x * 4 + seed, z * 4) - .5) * .6)), { at: [0, .38, 0] }).floor(.5, .6); }
function stump(seed = 1) { const o = new Shape(), n = 13; o.add(lathe([[1.5, -.6], [1.32, .3], [1.12, 1], [1.1, 2.1], [1.02, 2.16]], n), (x, y, z) => blend('#4a382c', '#806550', noise(Math.atan2(x, z) * 4 + seed, y * .7))); o.add(new T.CircleGeometry(1.03, n).rotateX(-PI / 2), (x, y, z) => blend('#a98a62', '#d8bb8a', .5 + .5 * Math.sin(Math.hypot(x, z) * 22)), { at: [0, 2.15, 0] }); for (let i = 0; i < 4; i++) o.add(ball(.5, 6, 4), '#54402f', { at: [Math.cos(i * 1.6 + seed) * 1.35, .1, Math.sin(i * 1.6 + seed) * 1.35], size: [1.5, .7, 1], turn: [0, -i * 1.6 - seed, 0] }); return o.floor(.8, .6); }
function log(long = 12) { return new Shape().add(new T.CylinderGeometry(1.25, 1.45, long, 11, 5), (x, y, z) => blend('#443429', '#7b624c', noise(Math.atan2(x, z) * 3, y * .5)), { at: [0, 1.1, 0], turn: [0, 0, PI / 2] }).add(cyl(.42, .3, 2.6, 6), BARK, { at: [long * .2, 1.6, .5], turn: [.6, 0, .4] }).add(new T.CircleGeometry(1.24, 11), (x, y) => blend('#a98a62', '#d8bb8a', .5 + .5 * Math.sin(Math.hypot(x, y) * 18)), { at: [-long / 2 - .02, 1.1, 0], turn: [0, -PI / 2, 0] }).floor(1, .6); }
// Почтовый ящик: лоток с тентом. Шириной один метр, ростом .62
function crate(k = 1) { const o = new Shape(); return o.add(block(1, .34, 1, .06), ['#0f2f9c', '#1a43cf'], { size: k }).add(block(1.05, .27, 1.05, .07), ['#1f4fec', '#3f6eff'], { at: [0, .33 * k, 0], size: k }).add(cube(1.08, .05, 1.08), '#f4f6ff', { at: [0, .35 * k, 0], size: k }); }
function hoop() { // щит с кольцом, лицом к +z
  const o = new Shape(), white = '#f4f2ea', y = 17; o.add(pipe([[0, -1, -7], [0, 8, -7], [0, 15, -6.4], [0, 18.4, -3], [0, 19, -.4]], .55, 16, 8), ['#d8a51c', '#ffd23f']).add(pipe([[0, 14.6, -6.3], [0, 16.4, -3], [0, 17, -.4]], .3, 6, 6), '#d8a51c').add(slab(3.4, 1, 3.4), '#8f8a82', { at: [0, -.6, -7] });
  o.add(cube(10.4, 6.4, .35), white, { at: [0, y + 2.4, 0] }); for (const [x, yy, w, h] of [[0, 5.35, 10.4, .34], [0, -.55, 10.4, .34], [-5.05, 2.4, .34, 6.2], [5.05, 2.4, .34, 6.2], [0, 3.6, 3.6, .26], [0, 1.1, 3.6, .26], [-1.7, 2.35, .26, 2.6], [1.7, 2.35, .26, 2.6]]) o.add(cube(w, h, .1), '#2a2c36', { at: [x, y + yy, .22] });
  o.add(ring(1.35, .13, 6, 20), '#ff6a1f', { at: [0, y + .9, 1.75], turn: [PI / 2, 0, 0] }).add(cube(.5, .3, .6), '#ff6a1f', { at: [0, y + .9, .3] }); for (let i = 0; i < 10; i++) for (const k of [-1, 1]) { const a = i / 10 * TAU, b = a + k * .62; rod(o, [Math.cos(a) * 1.35, y + .9, 1.75 + Math.sin(a) * 1.35], [Math.cos(b) * .85, y - 1.7, 1.75 + Math.sin(b) * .85], .07, '#ffffff'); } return o;
}
function bench() { const o = new Shape(), wood = ['#c79a4c', '#f0cf7e']; for (const k of [-1, 1]) o.add(slab(.5, 2.4, 2.6), '#4b5160', { at: [k * 3.8, 0, 0] }).add(cube(.42, 3.2, .42), '#4b5160', { at: [k * 3.8, 3.7, -1.35], turn: [-.2, 0, 0] }); for (let i = 0; i < 3; i++) o.add(block(10, .34, .8, .08), wood, { at: [0, 2.35, -.95 + i * .95] }); for (let i = 0; i < 2; i++) o.add(block(10, .8, .3, .08), wood, { at: [0, 3.4 + i * 1.15, -1.35 - i * .22], turn: [-.2, 0, 0] }); return o.floor(1, .7); }
function bin() { return new Shape().add(cyl(.18, .18, 5.4, 6), '#4b5160', { at: [0, -.4, -1] }).add(cyl(1, 1.15, 3, 12), ['#3a5f4a', '#5d8a6a'], { at: [0, 1.5, 0] }).add(cyl(1.25, 1.25, .3, 12), '#2f4a3c', { at: [0, 4.4, 0] }).add(cyl(.95, .95, .06, 12), '#1f2a26', { at: [0, 4.7, 0] }); }
function sapling() { const t = sprout(), o = t.core; stem(o, [[0, -1, 0], [.2, 6, 0], [0, 12, .2], [.1, 17, 0]], .42, .2); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = Math.cos(a) * 3, z = Math.sin(a) * 3; o.add(cyl(.32, .3, 9.4, 7), ['#a5814f', '#dcb87c'], { at: [x, -.6, z] }); const b = a + TAU / 3; rod(o, [x, 8, z], [Math.cos(b) * 3, 8, Math.sin(b) * 3], .3, '#c9a268'); rod(o, [x, 6.6, z], [.1, 7, 0], .16, '#d9d0bc'); } return crown(t, [[0, 19, 0, 4.4, 1.3], [2.4, 15.5, 1, 2.8], [-2.2, 16, -1.2, 3]], { low: '#6b8a30', top: '#c8cf62', seed: 4, size: 4.6, tile: 'small' }); }
function plate() { const o = new Shape().add(new T.BoxGeometry(12, 1.1, 9, 8, 1, 6), (x, y, z, t) => t < .5 ? C('#77726a') : blend('#9b958a', '#c9c2b4', noise(x * .9 + 3, z * .9))); for (const [x, z, l, a] of [[-1, 0, 8, .3], [2.5, 1.6, 4, -.8], [-3.4, -2, 4, 1.1]]) o.add(cube(l, .04, .09), '#6d6860', { at: [x, .56, z], turn: [0, a, 0] }); return o; }
function auto(paint, { van = false } = {}) { // машина на стоянке, носом к +x
  const o = new Shape(), W = 10.4, dark = '#1d2530', glass = ['#2f4354', '#7fa6bd'], body = van ? [[-14.6, 1.6], [14.4, 1.6], [14.8, 5], [13.6, 7], [9.6, 12.6], [8.4, 13.4], [-14.4, 13.4], [-14.9, 12]] : [[-12.4, 1.7], [12.3, 1.7], [12.7, 3.6], [12, 5.2], [7.2, 6], [-11.6, 6.4], [-12.7, 5]];
  o.add(cut(body, W - .8, .4), [blend(paint, '#20242e', .35), paint]); if (!van) o.add(cut([[-10.4, 6.1], [6.4, 5.8], [2.6, 9.2], [1.4, 9.5], [-6.6, 9.5], [-8, 9.1]], W - 1.9, .3), [blend(paint, '#20242e', .1), paint]);
  for (const k of [-1, 1]) { o.add(cut(van ? [[4.6, 7.6], [11.6, 7.6], [8.8, 12], [4.6, 12]] : [[-8.6, 6.5], [5, 6.4], [2.1, 8.9], [-6.4, 8.9]], .1), glass, { at: [0, 0, k * (W / 2 - (van ? -.02 : .62))] }); for (const x of van ? [-9, 9.4] : [-7.6, 7.8]) o.add(new T.CylinderGeometry(1.95, 1.95, 1.5, 18).rotateX(PI / 2), dark, { at: [x, 1.9, k * (W / 2 - .7)] }).add(new T.CylinderGeometry(1.2, 1.2, 1.56, 12).rotateX(PI / 2), ['#8d95a3', '#dfe4ec'], { at: [x, 1.9, k * (W / 2 - .7)] });
    o.add(cube(.4, .9, 1.8), '#fff6d8', { at: [van ? 14.7 : 12.4, 4.4, k * 3.7] }).add(cube(.4, 1, 1.5), '#d8343a', { at: [van ? -14.8 : -12.6, van ? 6 : 5, k * 3.9] }); }
  o.add(cube(.3, van ? 4.6 : 2.6, W - 2.2), glass, { at: van ? [11.5, 10, 0] : [4.7, 7.7, 0], turn: [0, 0, van ? .62 : .84] }); if (!van) o.add(cube(.3, 2.8, W - 2.6), glass, { at: [-7.8, 7.7, 0], turn: [0, 0, -.78] }); return o.floor(1.6, .6);
}
function container() { const o = new Shape().add(slab(34, 14, 13.4), ['#1b4f92', '#2f74c8']); for (let i = 0; i < 26; i++) for (const k of [-1, 1]) o.add(slab(.62, 12.6, .5), ['#1f589f', '#3f86dc'], { at: [-15.9 + i * 1.27, .7, k * 6.75] }); for (const k of [-1, 1]) { for (const x of [-17, 17]) o.add(slab(.9, 14.3, .9), '#174078', { at: [x, 0, k * 6.6] }); o.add(cube(34.6, .8, .8), '#174078', { at: [0, 14, k * 6.6] }); } for (const z of [-4.5, -1.4, 1.4, 4.5]) o.add(cyl(.2, .2, 12.4, 5), '#cfd8e6', { at: [17.5, .8, z] }); return o.floor(1.4, .7); }

/* ---------- велосипед почты с курьером: педали крутятся, колёса катятся, на бугре задирает нос ---------- */
// Мерки велосипеда: метры, нос смотрит в −z. Гонщики ездят на таком же, только маленьком
const HIP = [.105, .9, .25], BONE = .4, TIP = .07;
function rider() { // всё, кроме ног: футболка, кепка, руки на руле
  const o = new Shape(), skin = ['#c98c66', '#eab48c'], shirt = ['#c9cede', '#ffffff'], black = ['#1b1c24', '#34363f'];
  o.add(cyl(.032, .032, .42, 8), '#c2c9d6', { at: [0, .46, .22] }).add(ball(.1, 12, 7), black, { at: [0, .87, .27], size: [1.15, .42, 1.6] }).add(ball(.19, 14, 9), black, { at: [0, .95, .24], size: [1.02, .72, .95] });
  o.add(lathe([[0, 0], [.16, .02], [.175, .12], [.165, .25], [.2, .42], [.17, .52], [.07, .58], [0, .58]], 18), shirt, { at: [0, .94, .24], turn: [-.3, 0, 0], size: [1.12, 1, .8] }).add(cyl(.06, .055, .12, 9), skin, { at: [0, 1.46, .07], turn: [-.2, 0, 0] });
  o.add(ball(.155, 16, 12), skin, { at: [0, 1.66, .02], size: [.92, 1.08, 1] }).add(lathe([[.158, 0], [.165, .05], [.14, .13], [.07, .18], [0, .185]], 18), black, { at: [0, 1.69, .025], turn: [-.06, 0, 0] }).add(cyl(.15, .155, .02, 16), '#1b1c24', { at: [0, 1.7, -.12], size: [.85, 1, 1] }).add(ball(.03, 7, 5), skin, { at: [0, 1.64, -.14] }).add(ball(.15, 12, 8), '#3a2a22', { at: [0, 1.65, .045], size: [.95, .7, .92] });
  for (const k of [-1, 1]) o.add(ball(.03, 6, 5), skin, { at: [k * .145, 1.64, .03] }).add(pipe([[k * .19, 1.42, .1], [k * .27, 1.3, .03], [k * .32, 1.19, -.04]], .072, 6, 8), shirt).add(pipe([[k * .3, 1.22, -.02], [k * .36, 1.06, -.12], [k * .4, .86, -.29]], .043, 8, 7), skin).add(ball(.052, 8, 6), skin, { at: [k * .39, .81, -.33] }).add(ball(.016, 6, 5), '#1b1c24', { at: [k * .055, 1.67, -.125] });
  o.add(pipe([[-.4, .775, -.32], [-.2, .78, -.42], [0, .78, -.47], [.2, .78, -.42], [.4, .775, -.32]], .026, 16, 7), '#1b1a24'); return o;
}
function couriers(w, paths) {
  const S = 5.5, car = carModel('bwpost'), jet = g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()); return Math.abs(Math.abs(c.x) - .33) < .1 && Math.abs(c.y - .52) < .2 && c.z > .55; }, parts = car.parts.flat(9).filter(g => g && !jet(g)), isCrank = g => g.attributes.rig.getX(0) === -5, solid = w.lam({ vertexColors: true }), n = paths.length, tint = C('#e8eeff');
  const take = (o, list) => { const g = join(list, list[0].attributes.coat ? ['position', 'normal', 'color', 'coat'] : undefined), { position: p, normal: q, color: c, coat } = g.attributes, b = o.p.length / 3; for (const v of p.array) o.p.push(v); for (const v of q.array) o.n.push(v); for (let i = 0; i < p.count; i++) o.c.push(...(coat?.getX(i) > 0 ? [tint.r, tint.g, tint.b] : [c.getX(i), c.getY(i), c.getZ(i)])); for (const i of g.index.array) o.i.push(b + i); return o; };
  const thigh = new Shape().add(lathe([[0, -.41], [.066, -.38], [.092, -.2], [.112, -.04], [0, .06]], 12), (x, y) => y < -.3 ? C('#dca37c') : blend('#1b1c24', '#34363f', y + .8)), shin = new Shape().add(lathe([[0, -.4], [.042, -.38], [.066, -.16], [.058, -.02], [0, .05]], 11), ['#c98c66', '#eab48c']).add(cyl(.052, .054, .1, 10), '#f4f4f0', { at: [0, -.4, 0] }).add(ball(.07, 10, 7), ['#b9ad98', '#efe6d4'], { at: [0, -.425, -.05], size: [.8, .62, 1.75] });
  const many = (geometry, count, m = solid, name = 'courier') => { const o = new T.InstancedMesh(geometry, m, count); o.name = name; o.frustumCulled = false; return w.own(o); };
  const body = many(take(rider(), parts.filter(g => !isCrank(g))).geometry(), n), crank = many(take(new Shape(), parts.filter(isCrank)).geometry(), n), wheels = many(take(new Shape(), [car.wheel]).geometry(), n * 2), thighs = many(thigh.geometry(), n * 2), shins = many(shin.geometry(), n * 2);
  // Сопла есть только у гоночного велосипеда, у настоящего их нет: jet их отсеял. Надпись на ящиках
  const words = picture(512, 160, c => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2350ee'; c.fillRect(0, 0, 512, 160); c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.font = 'italic 900 112px Arial'; c.fillText('BW', 14, 86, 190); c.font = 'italic 500 108px Arial'; c.fillText('POST', 200, 86, 298); }), quads = { p: [], u: [], n: [], i: [] };
  for (const [x, y, z, long, turn] of [[.477, .975, .79, .52, PI / 2], [-.477, .975, .79, .52, -PI / 2], [0, .975, 1.108, .6, 0], [.407, .885, -.94, .4, PI / 2], [-.407, .885, -.94, .4, -PI / 2]]) { const b = quads.p.length / 3, c = Math.cos(turn), s = Math.sin(turn), a = long / 2, h = long * 160 / 512 / 2; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { quads.p.push(x + c * u * a, y + v * h, z - s * u * a); quads.u.push((u + 1) / 2, (v + 1) / 2); quads.n.push(s, 0, c); } quads.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(quads.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(quads.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(quads.u, 2)); g.setIndex(quads.i); const text = many(g, n, w.lam({ map: words }));
  // Тень: вытянутое пятно под колёсами
  const spotG = new T.CircleGeometry(1, 20).rotateX(-PI / 2), q = spotG.attributes.position, fade = []; for (let i = 0; i < q.count; i++) fade.push(0, 0, 0, i ? 0 : .5); spotG.setAttribute('color', new T.Float32BufferAttribute(fade, 4)); const dark = many(spotG, n, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); dark.renderOrder = 2;
  const E = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), V = new T.Vector3(), one = new T.Vector3(1, 1, 1), B = new T.Matrix4(), M = new T.Matrix4(), part = (o, i, x, y, z, turn, size = 1) => { M.compose(V.set(x, y, z), Q.setFromEuler(E.set(turn, 0, 0)), size === 1 ? one : new T.Vector3(size, size, size)); o.setMatrixAt(i, M.premultiply(B)); };
  const at = (path, s, out) => { const f = ((s / path.len % 1) + 1) % 1 * path.n, i = Math.floor(f) % path.n, j = (i + 1) % path.n, t = f - Math.floor(f); out.x = mix(path.x[i], path.x[j], t); out.y = mix(path.y[i], path.y[j], t); out.z = mix(path.z[i], path.z[j], t); return out; }, f = {}, b = {}, c = {}, e = {};
  const [pz, py, pr] = [PEDAL.z, PEDAL.y, PEDAL.r];
  // Поставить велосипед i: место, высота тени, курс a, нос вверх rise, наклон lean, s: сколько проехали колёса
  const size = new T.Vector3(S, S, S), back = new T.Matrix4().makeTranslation(0, -PEDAL.y, -PEDAL.z);
  function set(i, x, y, z, low, a, rise, lean, s) {
    const far = 1 + clamp((y - low) * .03, 0, .5); B.compose(V.set(x, low, z), Q.setFromEuler(E.set(y > low + .3 ? 0 : rise, -a, 0)), size); part(dark, i, 0, .02, 0, 0, 1); dark.getMatrixAt(i, M); M.scale(V.set(.62 * far, 1, 1.35 * far)); dark.setMatrixAt(i, M);
    B.compose(V.set(x, y, z), Q.setFromEuler(E.set(rise, -a, lean)), size); body.setMatrixAt(i, B); text.setMatrixAt(i, B);
    const spin = -s / 5.2; part(crank, i, 0, py, pz, spin); crank.getMatrixAt(i, M); M.multiply(back); crank.setMatrixAt(i, M); car.axles.forEach(([x, z, r], k) => part(wheels, i * 2 + k, x, r, z, -s / (r * S), r));
    for (const k of [-1, 1]) { const j = i * 2 + (k > 0 ? 1 : 0), fy = py - k * pr * Math.cos(spin) + TIP, fz = pz - k * pr * Math.sin(spin) + .03, u = fy - HIP[1], v = fz - HIP[2], l = Math.min(BONE * 2 - .002, Math.hypot(u, v)), dir = Math.atan2(-v, -u), open = Math.acos(l / 2 / BONE); part(thighs, j, k * HIP[0], HIP[1], HIP[2], dir + open); part(shins, j, k * .155, HIP[1] - Math.cos(dir + open) * BONE, HIP[2] - Math.sin(dir + open) * BONE, dir - open); }
  }
  w.tick((t, live) => {
    paths.forEach((path, i) => {
      if (path.pose) { const o = path.pose(t, live); return set(i, o.x, o.y, o.z, o.g, o.a, o.rise, o.lean, o.s); }
      const s = path.shift + t * path.speed * (w.calm ? .5 : 1); at(path, s + 4.1, f); at(path, s - 4.1, b); at(path, s + 11, c); at(path, s - 11, e); const a = Math.atan2(f.x - b.x, b.z - f.z), rise = Math.atan2(f.y - b.y, 8.2), bend = Math.atan2(Math.sin(Math.atan2(c.x - f.x, f.z - c.z) - Math.atan2(b.x - e.x, e.z - b.z)), Math.cos(Math.atan2(c.x - f.x, f.z - c.z) - Math.atan2(b.x - e.x, e.z - b.z)));
      set(i, (f.x + b.x) / 2, (f.y + b.y) / 2 + .1, (f.z + b.z) / 2, (f.y + b.y) / 2 + .1, a, rise, -clamp(bend * .75, -.42, .42), s);
    }); for (const o of [body, crank, wheels, thighs, shins, text, dark]) o.instanceMatrix.needsUpdate = true;
  });
}

// Прыжок через дорогу. Курьер ждёт на бугре сбоку, разгоняется, перелетает дорогу и разворачивается. Летит, когда первый из людей ещё метрах в ста, поэтому виден весь
function leaper(w) {
  const { track, ground } = w, L = track.length, h = ground.height, { x: X, z: Z, high, run } = LEAP, V = X * 2 / 1.95, T1 = run * 2 / V, T2 = T1 + 1.95, T3 = T2 + run * 2 / (V + 8), R = 5, T4 = T3 + PI * R / 8, out = {}, a = {}, b = {};
  let cross = 0, far = 1e9; for (let s = 0; s < L * .2; s++) { const p = track.at(s), d = Math.abs(p.z - Z); if (d < far) { far = d; cross = s; } } const road = track.at(cross).y;
  // u: секунд от начала разгона, k: с какой стороны едет. По дороге ждёт на z + 2R, прыгает по z
  const at = (u, k, o) => { let x, z = Z, y = null; if (u < T1) { x = X + run - V / T1 * u * u / 2; z = Z + 2 * R * (1 - smooth(u / T1)); } else if (u < T2) { const f = (u - T1) / 1.95; x = X * (1 - 2 * f); y = mix(h(k * X, Z), h(-k * X, Z), f) + 4 * high * f * (1 - f); }
    else if (u < T3) { const t = u - T2; x = -(X + V * t - (V - 8) / (T3 - T2) * t * t / 2); } else { const q = Math.min(1, (u - T3) / (T4 - T3)) * PI; x = -(X + run + R * Math.sin(q)); z = Z + R * (1 - Math.cos(q)); } o.x = k * x; o.z = z; o.g = Math.abs(x) < track.edge ? road : h(o.x, z); o.y = y ?? o.g; return o; };
  let side = -1, from = null, idle = 0, was = 0, roll = 0; const dust = w.leapt = { at: -9, x: 0, z: Z, fly: 0, side: 1 };
  return (t, live) => {
    const dt = clamp(t - was, 0, .1); was = t; idle += dt; const race = live?.race, K = race ? race.track.length / L : 1;
    if (from !== null && t - from > T4) { from = null; side = -side; idle = 0; }
    if (from === null && idle > .4) {
      if (!race) { if (idle > 6) from = t; } else if (race.phase === 'lights') { if (race.time > -.5) from = t; }
      else for (const k of race.karts) { if (!k.human && !race.karts.every(o => !o.human || o.gone) || k.finished !== null) continue; const left = ((cross - 88 - k.s / K) % L + L) % L / Math.max(18, k.v / K); if (left < T1 + 1 && left > .6) { from = t; break; } }
    }
    const u = from === null ? 0 : t - from; at(u, side, out); at(Math.max(0, u - .05), side, a); at(Math.max(.1, u + .05), side, b); const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1, fly = u > T1 && u < T2 ? (u - T1) / 1.95 : 0; roll += from === null ? 0 : l * dt / .1; dust.fly = fly; dust.side = side;
    if (fly > .97 && t - dust.at > 1) { dust.at = t; dust.x = -side * X; } out.a = Math.atan2(x, -z); out.rise = Math.atan2(b.y - a.y, l) * (fly ? 1 : .8) + (fly ? .12 : 0); out.lean = fly ? Math.sin(fly * PI) * .55 * side : u > T3 ? -.25 * side : 0; out.s = roll; return out;
  };
}

/* ---------- мячи скачут поперёк дороги ---------- */
let served = 0;
function bouncer() {
  const R = 1.4, o = new Shape(), basket = served++ % 2 === 0, g = new T.Group();
  if (basket) { o.add(ball(R, 26, 18), (x, y, z) => blend('#d9591a', '#ff9440', noise(x * 6 + 9, (y + z) * 6) * .5 + .35)); for (const t of [[0, 0, 0], [PI / 2, 0, 0], [0, PI / 2, 0]]) o.add(ring(R * 1.004, .05, 4, 34), '#2a1a16', { turn: t }); for (const k of [-1, 1]) o.add(ring(R * .74, .05, 4, 26), '#2a1a16', { at: [k * R * .69, 0, 0], turn: [0, PI / 2, 0] }); }
  else { o.add(ball(R, 30, 20), (x, y, z) => { const a = Math.atan2(x, z) + y * .5, k = Math.floor((a / TAU + 1) * 9) % 3; return C(['#ffffff', '#ffd23f', '#2f62ff'][k]); }); for (let i = 0; i < 3; i++) o.add(ring(R * 1.003, .03, 4, 30), '#c9cbd6', { turn: [0, i * PI / 3, .4] }); }
  const m = new T.Mesh(o.geometry(), new T.MeshLambertMaterial({ vertexColors: true })); m.rotation.order = 'ZYX'; g.add(m); return { group: g, pose(d, way, time) { const u = time * 1.35 % 1, up = 4 * u * (1 - u), low = 1 - smooth(up, 0, .16); m.position.y = R + up * 1.5 - low * .16; m.scale.set(1 + low * .1, 1 - low * .13, 1 + low * .1); m.rotation.z = -d / R; } };
}

// Фары: в сумерках каждый карт светит перед собой. Куда вдоль дороги, видно из самого рисунка полотна: way считается вместе с местом
const BEAMS = `if(dusk_>.03&&length(cameraPosition-at)<110.){vec3 X_=dFdx(at),Y_=dFdy(at);vec2 u_=dFdx(way),v_=dFdy(way);vec2 T_=(X_.xz*v_.x-Y_.xz*u_.x)*sign(u_.y*v_.x-v_.y*u_.x);T_/=max(length(T_),1e-6);float shine_=0.;
  for(int i=0;i<8;i++){vec3 k=at-karts_[i].xyz;float f=dot(k.xz,T_),l=abs(k.x*T_.y-k.z*T_.x);if(f<.4||f>30.||abs(k.y)>5.)continue;float w=.55+f*.17,e=(l-.62-f*.035)/w;shine_+=exp(-e*e)*smoothstep(.6,3.2,f)*exp(-f*.115)*karts_[i].w;}
  c+=diffuseColor.rgb*vec3(1.5,1.28,.92)*min(shine_,1.6)*dusk_*1.25;}`;
// Грибы на стенках бревна: сидят через SEAT метров то слева, то справа, first: где первый, cap(i): где i-й поперёк, −1…1
const CAPS = { first: 24, seat: 3.4, cap: i => (i % 2 ? 1 : -1) * (.42 + i * 7 % 5 * .035) };
// Стенка бревна. runs_[8]: карты в трубе (метры вдоль, место поперёк −1…1, скорость). Грибы светят на дерево и разгораются там, где пролетел карт. eSun, day_, runs_ добавляет foliage
const HOLLOW = (() => { const R = PI * CORE, f = v => v.toFixed(3); return `{vec2 g_=vec2(p.x*24.,p.y*.32);float w1=n2(g_),w2=n2(g_*vec2(3.3,2.4)+7.);c=mix(low,high,.2+.8*smoothstep(.1,.95,u))*(.5+.75*w1+.4*w2);c*=1.-.45*smoothstep(.1,.0,abs(fract(p.x*9.+w1*.5)-.5))*far;
  float q=n2(vec2(p.x*7.5+2.,p.y*.05+1.))*.72+n2(vec2(p.x*21.,p.y*.26))*.28,up=smoothstep(.32,.44,u)*smoothstep(.9,.999,f.x),slit=smoothstep(.63,.655,q)*up;c+=eSun*high*smoothstep(.5,.64,q)*up*1.6;a=1.-slit;
  float moss=smoothstep(.55,.75,n2(vec2(p.x*11.+5.,p.y*.4)))*smoothstep(.55,.25,u);c=mix(c,vec3(.12,.17,.03)*(.6+.8*w2),moss*.8);c=mix(c,road*(.62+.62*w2)*(.82+.3*w1),smoothstep(.25,.13,u+.07*w1));vec3 wood=c;c*=day_;
  float wave=0.,head=0.,lit=0.,dim=(1.-day_)*2.2;for(int i=0;i<8;i++){vec3 k=runs_[i];float d=p.y-k.x;if(k.z<.02||d<-14.||d>30.)continue;wave+=exp(-(d<0.?d*d*.018:d*d*.08))*k.z;if(d>.4){float w=.55+d*.17,e=(abs(p.x-k.y)*${f(R)}-.62-d*.035)/w;head+=exp(-e*e)*smoothstep(.6,3.2,d)*exp(-d*.115)*k.z;}}
  float i_=floor((p.y-${f(CAPS.first)})/${f(CAPS.seat)}+.5);for(int j=-1;j<2;j++){float i=max(i_+float(j),0.);vec2 d=vec2((p.x-(mod(i,2.)*2.-1.)*(.42+mod(i*7.,5.)*.035))*${f(R)},p.y-${f(CAPS.first)}-i*${f(CAPS.seat)});lit+=exp(-dot(d,d)*.13);}
  c+=(wood*2.6+vec3(.02,.05,.04))*vec3(.12,1.,.68)*lit*(.16+dim*.5+min(wave,1.3)*1.5)*smoothstep(.98,.999,f.x);c+=wood*vec3(1.5,1.28,.92)*min(head,1.6)*dim*1.4;}`; })();
// Бортик: неровная дернина. Траву поверх сажает build
const hump = (a, b, k) => { const o = new Shape(), r = random(k * 13 + 1); for (let i = 0; i < 2; i++) o.add(new T.SphereGeometry(1, 6, 2, 0, TAU, 0, PI / 2), (x, y, z) => blend(blend('#6f5232', a, smooth(y, -.1, .35)), b, clamp((noise(x * 3 + i + k, z * 3) - .4) * 2.2)), { at: [(r() - .5) * .12, -.04, -.62 + i * 1.24], size: [.62, .56 + r() * .36, .9 + r() * .14], turn: [0, r() * .8, 0] }); return o; };
const theme = {
  quiet: .2,
  look: { shade: .2, rim: ['#ffd9a0', .3], haze: ['#ffdfa4', .75], wind: 1.1, glow: { cut: .9, power: .24 }, grade: { sat: 1.12, tone: [1.03, 1, .94], deep: .12, edge: .2 },
    air: 'c*=mix(.9,1.06,smoothstep(.3,.65,n2(at.xz*.017+3.)));' },
  drift: [{ n: 90, box: 60, size: [.12, .24], colors: ['#c9b04a', '#a3b34a', '#e0c66a', '#c98a4a'], speed: [.9, -.7, .5], sway: 1.6, shape: 'petal', power: .95 }, { n: 170, box: 48, size: [.05, .11], colors: ['#ffe9b8', '#ffd48a'], speed: [.6, .1, .3], sway: .9, shape: 'flake', power: .7 },
    { n: 230, box: 58, size: [.3, .62], colors: ['#e8ff7a', '#c9ff6a', '#ffe98a'], speed: [.25, .12, .2], sway: 2.4, shape: 'dot', add: true, power: 0 }], // последние: светлячки, их зажигает вечер
  bowl: { low: DIRT, high: '#a87848', line: '#fff8ea', out: ['#7f6a3d', '#7f6a3d'], lip: '#9c7f48', lamp: YELLOW, leg: new Shape().add(slab(.2, 1, .2), EARTH),
    skin: `float k_=n2(way*vec2(.42,.1)),g_1=n2(way*vec2(4.2,2.4)),far=smoothstep(75.,12.,length(cameraPosition-at));c*=mix(vec3(.8,.75,.7),vec3(1.06,1.04,1.),smoothstep(.2,.8,k_));c*=1.+(g_1-.5)*.24*far;c*=1.-.2*smoothstep(.3,.0,abs(fract(way.x*.24+k_*.25)-.5))*smoothstep(.2,.7,n2(way*vec2(1.6,.07)));${BEAMS}`,
    draw(c, { wide, half, tile, rnd }) { // вираж: накатанная земля, чем выше, тем темнее и рыхлее
      const g = c.createLinearGradient(-wide, 0, wide, 0); for (const [t, k] of [[0, '#875a32'], [.16, '#a97745'], [.34, DIRT], [.5, PALE], [.66, DIRT], [.84, '#a97745'], [1, '#875a32']]) g.addColorStop(t, k); c.fillStyle = g; c.fillRect(-wide, 0, wide * 2, tile);
      const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
      for (let i = 0; i < 260; i++) { const x = (rnd() * 2 - 1) * wide; blob(x, rnd() * tile, .06 + rnd() * .2, 3.4, rnd() < .5 ? 'rgba(255,238,204,.2)' : 'rgba(120,80,40,.1)'); } for (let i = 0; i < 160; i++) blob((rnd() * 2 - 1) * wide, rnd() * tile, .04 + rnd() * .09, 1, ['rgba(110,74,40,.5)', 'rgba(255,240,210,.7)'][i % 2]);
      for (const x of [-7.6, -5, -2.4, 2.4, 5, 7.6]) { c.fillStyle = 'rgba(140,96,54,.17)'; c.fillRect(x - .34, 0, .68, tile); }
      for (const k of [-1, 1]) { c.fillStyle = '#fff8ea'; c.globalAlpha = .75; c.fillRect(k * half - .12, 0, .24, tile); c.fillStyle = BLUE; c.globalAlpha = .62; for (const o of [0, tile / 2]) { c.beginPath(); for (const [x, y] of [[10.4, 1.2], [13.4, 3], [10.4, 4.8], [10.4, 3.7], [11.7, 3], [10.4, 2.3]]) c.lineTo(k * x, y + o); c.fill(); } c.globalAlpha = 1; } },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.55, .45, 12.4, 8), ['#8a6a44', '#d9b67c'], { at: [k * p, -.5, 0] }).shape(crate(2.1), { at: [k * p, 11.6, 0], turn: [0, k * .3, 0] }); for (let i = 0; i <= 16; i++) { const t = i / 16 * 2 - 1, y = 11.2 - 1.5 * (1 - t * t); if (i < 16) { const q = (i + 1) / 16 * 2 - 1; rod(o, [t * p, y, 0], [q * p, 11.2 - 1.5 * (1 - q * q), 0], .1, '#f4f6ff'); } if (i && i < 16) o.add(cut([[-.8, 0], [.8, 0], [0, -1.9]], .08), [BLUE, '#ffffff', YELLOW][i % 3], { at: [t * p, y, 0] }); } return o; } },
  // Полое бревно: едем внутри старой упавшей липы, сквозь щели светит закат. Рисунок стенки: HOLLOW
  tube: { low: '#3b2414', high: '#8a5d36', ring: '#7a5130', line: '#4a2f1a', ink: '#ffe2a0', out: ['#5f4530', '#6d5138'], rib: '#6b5136', windows: false, arch: false, skin: HOLLOW,
    legs: new Shape().add(new T.IcosahedronGeometry(1, 1), ['#4f4a45', '#8d857a'], { at: [-4.6, -2.4, 0], size: [2.6, 3.4, 2.4] }).add(new T.IcosahedronGeometry(1, 1), ['#4f4a45', '#8d857a'], { at: [4.8, -2.4, .6], size: [2.3, 3.2, 2.6] }),
    gate: R => { // спил: годовые кольца, рваная кора, мох сверху
      const o = new Shape(), n = 40, r = random(15), wide = Array.from({ length: n }, () => 2 + r() * .7), long = Array.from({ length: n }, (_, i) => .5 + 1.6 * noise(i * .9, 3) + r() ** 5 * 3), g = { p: [], c: [], i: [] }, bark = new T.Color(), put = (a, q, z, c) => { g.p.push(Math.cos(a) * q, Math.sin(a) * q, z); g.c.push(c.r, c.g, c.b); return g.p.length / 3 - 1; };
      for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, j = (i + 1) % n, moss = smooth(Math.sin(a), .35, .8); let old = null; for (let k = 0; k <= 4; k++) { const t = k / 4, c = blend('#5a3a20', '#b98a4e', k % 2 ? .9 : .25), q = [put(a, R - .25 + wide[i] * t, long[i], c), put(b, R - .25 + wide[j] * t, long[j], c)]; if (old) g.i.push(old[0], q[0], q[1], old[0], q[1], old[1]); old = q; }
        bark.copy(C('#4a3524')).lerp(C(i % 2 ? '#86633f' : '#64492f'), r()).lerp(C('#6f8a34'), moss * .85); const u = put(a, R - .25 + wide[i], long[i], bark), v = put(b, R - .25 + wide[j], long[j], bark), x = put(a, R + .3, -7, bark), y = put(b, R + .3, -7, bark); g.i.push(u, x, v, v, x, y); }
      const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); e.setAttribute('color', new T.Float32BufferAttribute(g.c, 3)); e.setIndex(g.i); e.computeVertexNormals(); const N = e.attributes.normal, q = o.p.length / 3; for (const v of e.attributes.position.array) o.p.push(v); for (const v of N.array) o.n.push(v); for (const v of g.c) o.c.push(v); for (const v of g.i) o.i.push(q + v); return o; } },
  // Срезки: узкая тропинка с травой посередине, как те, что вьются между буграми
  cut: { skin: BEAMS, low: '#b58a58', high: '#c39a66', side: '#8a8042', edge: '#ff8a1f', light: '#ffffff', sign: { back: BLUE, ink: '#ffffff', rim: '#ffffff' },
    draw(c, { edge, half, tile, rnd }) {
      const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } }; c.fillStyle = '#a3964f'; c.fillRect(-edge, 0, edge * 2, tile);
      c.fillStyle = '#bd9360'; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = i / 60 * tile, q = y / tile * TAU; c.lineTo(half + .15 * Math.sin(q * 5) + .1 * Math.sin(q * 11), y); } for (let i = 60; i >= 0; i--) { const y = i / 60 * tile, q = y / tile * TAU; c.lineTo(-half - .15 * Math.sin(q * 6 + 1) - .1 * Math.sin(q * 9), y); } c.fill();
      for (const x of [-2.1, 2.1]) { const g = c.createLinearGradient(x - 1.5, 0, x + 1.5, 0); g.addColorStop(0, 'rgba(243,222,182,0)'); g.addColorStop(.5, 'rgba(243,222,182,.85)'); g.addColorStop(1, 'rgba(243,222,182,0)'); c.fillStyle = g; c.fillRect(x - 1.5, 0, 3, tile); }
      for (let i = 0; i < 150; i++) blob((rnd() - .5) * 1.1, rnd() * tile, .05 + rnd() * .1, 3, ['rgba(140,142,66,.75)', 'rgba(196,172,96,.8)', 'rgba(112,128,52,.7)'][i % 3]); for (let i = 0; i < 90; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .04 + rnd() * .1, 1, ['rgba(120,82,46,.5)', 'rgba(255,240,210,.7)'][i % 2]);
      for (const k of [-1, 1]) for (let i = 0; i < 70; i++) blob(k * mix(half - .2, edge, rnd()), rnd() * tile, .05 + rnd() * .09, 3.2, ['rgba(126,134,58,.8)', 'rgba(206,184,108,.8)'][i % 2]);
      c.globalAlpha = .7; c.fillStyle = '#ff8a1f'; c.beginPath(); for (const [x, y] of [[-1.5, 4], [0, 5.6], [1.5, 4], [1.5, 5.1], [0, 6.7], [-1.5, 5.1]]) c.lineTo(x, y); c.fill(); c.globalAlpha = 1; },
    get curb() { return { step: 2.1, wide: .8, pieces: [1, 2, 3, 4].map(k => new Shape().shape(stone(k, '#6b645c', '#b9b0a2'), { size: [.52, .95, 1.12], turn: [0, 0, 0] })) }; },
    get nose() { return new Shape().shape(crate(2), { at: [0, 0, 0] }).shape(crate(1.7), { at: [.1, 1.22, 0], turn: [0, .5, 0] }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.7, .5, 11.4, 8), (x, y, z) => blend(...BARK, noise(y * .8 + k, Math.atan2(x, z) * 2)), { at: [k * p, -.4, 0] }).add(ball(.75, 8, 6), '#8a6a44', { at: [k * p, 11, 0], size: [1, .5, 1] }); return o.add(cube(p * 2, 3.4, .4), '#12309c', { at: [0, 8.3, 0] }).add(cyl(.34, .3, p * 2 + 3, 7).translate(0, -p - 1.5, 0), BARK, { at: [0, 10.4, 0], turn: [0, 0, PI / 2] }); } },
  gorge: { deep: 16, wall: ['#97703f', '#dcb988'], floor: null }, // лог, по дну идёт тропинка
  // Кольца в полёте это велосипедные колёса со светящейся шиной
  ring: { a: '#ffc23a', b: '#3a66ff', trail: '#fff2a8', get shape() { const o = new Shape(); o.add(ring(3.5, .34, 8, 40), '#ffc23a').add(ring(3.02, .13, 6, 36), '#fff3cf').add(ring(3.95, .09, 5, 36), '#5f8bff'); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; o.add(cube(.5, .2, .5), i % 2 ? '#ffe28a' : '#ff9d2e', { at: [Math.cos(a) * 3.86, Math.sin(a) * 3.86, 0], turn: [0, 0, a] }); } for (const a of [.5, 2.6, 4.7]) o.add(cube(.95, .3, .12), '#ff5a3c', { at: [Math.cos(a) * 3.05, Math.sin(a) * 3.05, .1], turn: [0, 0, a + PI / 2] }); return o; } }, landing: { low: '#c9a878', high: '#fff3cf' },
  // Начало вечера, дальше светом водит evening. Свет для теней стоит выше солнца на небе: тени длинные, но не во всю карту
  sky: { top: EVENING[0][1], mid: EVENING[0][2], low: EVENING[0][3], sun: [SUN[0], EVENING[0][5], SUN[1]], glow: EVENING[0][4] },
  fog: [EVENING[0][11], 170, 760], light: { hemi: [EVENING[0][8], EVENING[0][9], EVENING[0][10]], sun: [EVENING[0][6], EVENING[0][7], BEAM] }, shade: '#2a2a10',
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 4, tile: 10, base, reach: 17, paint, map: () => turf() },
  road: { ink: '#2f59e0', dark: '#fff8ea', soft: .3, rhythm: false, draw: trail, prepare(track) { theme.road.skin = damp(track); } },
  curb: { step: 2.5, wide: .74, get pieces() { const p = [hump('#8f8240', '#bfa85f', 1), hump('#a18c48', '#cdb670', 2), hump('#7f7f3c', '#aca257', 3), hump('#a18c48', '#c4b067', 4), hump('#8f8240', '#d0bd7c', 5)]; p.push(new Shape().shape(stone(3, '#6a635b', '#b3aa9b'), { size: [.5, 1.1, 1.3] })); return p; } },
  marks: { step: 9, shape: new Shape().add(slab(.24, 2.5, .24), ['#a5814f', '#e2c08a'], { at: [0, -.4, 0] }).add(cut([[0, 0], [1.05, .34], [0, .68]], .07), BLUE, { at: [.1, 1.36, 0] }).add(cube(.28, .22, .28), '#ffffff', { at: [0, 1.16, 0] }) },
  spring: { base: '#2b2b35', cap: '#2f62ff', ink: YELLOW, round: false }, pad: { low: BLUE, high: YELLOW, rim: '#ffffff' }, ramp: { low: '#a9784a', high: '#d3a972' },
  sign: { post: '#8a6a44', rim: '#ffffff', back: BLUE, ink: YELLOW },
  arch: { back: BLUE, edge: '#0d2a94', ink: '#ffffff', check: ['#ffffff', '#0d2a94'],
    post: k => { const o = new Shape(); for (let i = 0; i < 5; i++) o.shape(crate(i > 3 ? 2.9 : 3.5), { at: [Math.sin(i * 2.3) * .16, -.3 + i * 2.14, Math.cos(i * 1.7) * .16], turn: [0, (i % 3 - 1) * .13 * k, 0] }); return o.add(cyl(.4, .34, 4.4, 8), ['#a5814f', '#e2c08a'], { at: [0, 10, 0] }).add(ball(.62, 10, 7), YELLOW, { at: [0, 14.6, 0] }); },
    beam: p => new Shape().add(cyl(.42, .42, p * 2, 8).translate(0, -p, 0), ['#8a6a44', '#d9b67c'], { at: [0, 13.95, 0], turn: [0, 0, PI / 2] }).add(cyl(.34, .34, p * 2, 8).translate(0, -p, 0), ['#8a6a44', '#d9b67c'], { at: [0, 9.9, 0], turn: [0, 0, PI / 2] }).add(cube(p * 1.72, 3.6, .5), '#12309c', { at: [0, 11.9, 0] }) },
  mover: () => bouncer(), build,
};
export default theme;/* ---------- земля и дорога ---------- */
const STRAW = C('#c2a75c'), GOLD = C('#a98842'), OLIVE = C('#87903f'), GREEN = C('#668f36'), BARE = C('#b88f5c'), SHADY = C('#6a7236'), TAR = C('#8d8f94'), BEACH = C('#e3bfa2'), soil = new T.Color();
function paint(x, z, d, h, k) {
  const n = noise(x * .03 + 5, z * .03), m = noise(x * .11 + 9, z * .11), q = noise(x * .23 + 40, z * .23); soil.copy(STRAW).lerp(GOLD, smooth(m, .35, .8) * .7).lerp(OLIVE, smooth(n, .36, .66) * .8).lerp(GREEN, smooth(noise(x * .055 + 60, z * .055), .48, .74) * .85);
  soil.lerp(BARE, Math.max(smooth(q, .72, .86) * .75, smooth(k, .9, .72) * .45)); soil.lerp(SHADY, .55 * smooth(Math.hypot(x - 262, z - 160), 62, 26)); // под липами темнее
  soil.lerp(TAR, parked(x, z, 5)); return soil.lerp(BEACH, sandy(x, z, 3.4));
}
const turf = () => picture(512, 512, (c, W, H) => {
  c.fillStyle = '#e4e0d4'; c.fillRect(0, 0, W, H); let a = 7; const r = () => (a = a * 16807 % 2147483647) / 2147483647, wrap = (x, y, f) => { for (const u of [-W, 0, W]) for (const v of [-H, 0, H]) if (x + u > -40 && x + u < W + 40 && y + v > -40 && y + v < H + 40) f(x + u, y + v); };
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, l = 20 + r() * 40, k = r(); wrap(x, y, (u, v) => { const g = c.createRadialGradient(u, v, 0, u, v, l); g.addColorStop(0, k > .5 ? 'rgba(150,140,100,.28)' : 'rgba(255,250,230,.4)'); g.addColorStop(1, 'rgba(200,190,160,0)'); c.fillStyle = g; c.fillRect(u - l, v - l, l * 2, l * 2); }); }
  for (let i = 0; i < 2300; i++) { const x = r() * W, y = r() * H, l = 8 + r() * 20, k = r(), t = (r() - .5) * 26; c.strokeStyle = k > .5 ? `rgba(255,250,225,${.3 + r() * .5})` : k > .18 ? `rgba(118,104,60,${.09 + r() * .2})` : `rgba(92,122,52,${.2 + r() * .3})`; c.lineWidth = 1.4 + r() * 1.8; wrap(x, y, (u, v) => { c.beginPath(); c.moveTo(u, v); c.quadraticCurveTo(u + t * .3, v - l * .5, u + t, v - l); c.stroke(); }); }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; wrap(x, y, (u, v) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(u, v, 2.6 + r() * 1.6, 0, TAU); c.fill(); }); }
}, true);
function trail(c, { edge, half, tile, rnd }) { // светлая накатанная земля, края неровные, трава наползает
  const blob = (x, y, r, k, f) => { c.fillStyle = f; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
  const shape = (w, a) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const y = i / 90 * tile, q = y / tile * TAU; c.lineTo(w + a * (.5 * Math.sin(q * 5) + .35 * Math.sin(q * 11 + 1) + .2 * Math.sin(q * 23)), y); } for (let i = 90; i >= 0; i--) { const y = i / 90 * tile, q = y / tile * TAU; c.lineTo(-w - a * (.5 * Math.sin(q * 4 + 2) + .35 * Math.sin(q * 13) + .2 * Math.sin(q * 21 + 1)), y); } c.closePath(); };
  c.fillStyle = '#948744'; c.fillRect(-edge, 0, edge * 2, tile); for (let i = 0; i < 700; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * mix(half, edge, rnd()), rnd() * tile, .06 + rnd() * .12, 3.4, ['rgba(214,192,116,.7)', 'rgba(132,134,58,.6)', 'rgba(108,128,48,.55)', 'rgba(236,220,160,.5)'][i % 4]); }
  for (let i = 0; i < 26; i++) blob((rnd() < .5 ? -1 : 1) * mix(half + .8, edge - .6, rnd()), rnd() * tile, .1, 1, '#ffffff');
  shape(half + .75, .75); c.fillStyle = '#93683c'; c.fill(); shape(half + .1, .45); c.save(); c.fillStyle = DIRT; c.fill(); c.clip();
  for (const [x, w, k] of [[0, 5.2, .62], [-5.4, 2.6, .38], [5.4, 2.6, .38]]) { const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(232,200,152,0)'); g.addColorStop(.5, `rgba(232,200,152,${k})`); g.addColorStop(1, 'rgba(232,200,152,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, tile); }
  for (let i = 0; i < 240; i++) blob((rnd() * 2 - 1) * half, rnd() * tile, .15 + rnd() * .7, 2.6, rnd() < .5 ? 'rgba(255,240,208,.17)' : 'rgba(150,108,66,.12)');
  for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(0, i * tile / 4, 0, (i + 1) * tile / 4); g.addColorStop(0, 'rgba(150,104,60,0)'); g.addColorStop(.42, 'rgba(150,104,60,.13)'); g.addColorStop(.5, 'rgba(255,244,216,.16)'); g.addColorStop(1, 'rgba(255,244,216,0)'); c.fillStyle = g; c.fillRect(-half, i * tile / 4, half * 2, tile / 4); } // накатанная рябь: по ней видна скорость
  for (const x of [-3.5, -2.6, 2.7, 3.6]) { c.strokeStyle = 'rgba(150,106,62,.26)'; c.lineWidth = .34; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = i / 60 * tile; c.lineTo(x + .3 * Math.sin(y / tile * TAU * 2 + x), y); } c.stroke(); }
  for (let i = 0; i < 420; i++) { const x = (rnd() * 2 - 1) * half, y = rnd() * tile, r = .035 + rnd() ** 3 * .15; blob(x + .03, y - .04, r, 1, 'rgba(110,72,40,.42)'); blob(x, y, r, 1, ['#f6e4c0', '#c8a478', '#b8a794', '#ecd2a4'][i % 4]); }
  for (let i = 0; i < 170; i++) { const k = rnd() < .5 ? -1 : 1; blob(k * (half + .2 - rnd() ** 2 * 1.5), rnd() * tile, .05 + rnd() * .08, 3.6, ['rgba(150,142,70,.8)', 'rgba(204,184,108,.85)'][i % 2]); } c.restore();
}

// Где над дорогой висят гирлянды, в долях круга. Под каждой в сумерках тёплое пятно света
const STRINGS = [.022, .052, .222, .262, .297, .452, .872, .992];
// Дорога: накатанные колеи с протектором, в низинах между буграми лужи, в них отражается закат, под гирляндами свет
// Лужи в низинах между буграми: [где, d, полдлины, полширины]. Рядом с ускорителями лужа узкая и лежит между ними
const pools = track => { const L = track.length, Y = s => track.at((s + L) % L).y, list = []; for (let s = 0; s < L; s += 1) if (Y(s - 1) >= Y(s) && Y(s) < Y(s + 1) && (Y(s - 13) + Y(s + 13)) / 2 - Y(s) > .45 && !track.zone?.(s)) list.push(s); return list.slice(0, 7).map((s, i) => track.pads.some(p => Math.abs(p.s - s) < 9) ? [s + 4, 0, 9, 1.8] : [s + 1, i % 2 ? 4.4 : -4.4, 10, 3.3]); };
function damp(track) {
  const L = track.length, f = v => v.toFixed(2), list = pools(track), n = list.length;
  return `float far=smoothstep(75.,12.,length(cameraPosition-at)),k_=n2(way*vec2(.5,.11)),g_1=far>0.?n2(way*vec2(4.6,2.6)):.5;c*=mix(vec3(.80,.74,.68),vec3(1.1,1.08,1.04),smoothstep(.2,.8,k_));c*=1.+(g_1-.5)*.24*far;
    vec2 r_1=(vec2(abs(way.x))-vec2(3.1,6.6))*vec2(1.1,1.3);float rut=exp(-r_1.x*r_1.x)+.6*exp(-r_1.y*r_1.y);vec2 q_1=vec2(way.x*1.7,way.y*1.15+abs(fract(way.x*.85)-.5)*1.5);float gap=max(smoothstep(.3,.4,abs(fract(q_1.x)-.5)),smoothstep(.26,.38,abs(fract(q_1.y)-.5)));c*=1.-rut*(1.-gap)*.26*far*step(-.4,side);
    float pud=-1.;const vec4 P_[${n}]=vec4[${n}](${list.map(p => `vec4(${p.map(f)})`)});for(int i=0;i<${n};i++){vec2 d=(way.yx-P_[i].xy)/P_[i].zw;pud=max(pud,1.-dot(d,d));}
    if(pud>-.6){pud+=(k_-.5)*.9+(g_1-.5)*.1;c*=1.-.4*smoothstep(-.35,.05,pud);float w=smoothstep(.1,.16,pud),up_=1.-clamp(V.y,0.,1.);
      if(w>0.){vec2 rip=vec2(n2(at.xz*1.4+time*.5),n2(at.xz*1.4-time*.4+8.))-.5;rip*=.09;for(int i=0;i<8;i++){vec3 d=at-karts_[i].xyz;float q=length(d);if(q>9.)continue;rip+=d.xz/max(q,.1)*sin(q*4.2-time*17.)*exp(-q*.42)*karts_[i].w*.5;}vec3 r=reflect(-V,normalize(vec3(rip.x,1.,rip.y)));c=mix(c*.55,env_(r)*1.1,w*(.3+.7*up_*up_));c+=w*eSun*(pow(max(dot(r,sun_),0.),260.)*2.5+pow(max(dot(r,sun_),0.),24.)*.35);}}
    float al=smoothstep(905.,935.,way.y)*smoothstep(1062.,1034.,way.y);if(al>0.){vec2 q=way*vec2(.42,.34)+.12*vec2(sin(time*.9+way.y*.2),cos(time*.7+way.x*.3));c+=diffuseColor.rgb*eSun*.3*smoothstep(.55,.66,.6*n2(q)+.4*n2(q*2.3+4.))*al;}
    float lamp=0.;if(dusk_>.02){const float G_[${STRINGS.length}]=float[${STRINGS.length}](${STRINGS.map(v => f(v * L))});for(int i=0;i<${STRINGS.length};i++){float d=(way.y-G_[i])/8.5;lamp+=exp(-d*d);}c+=diffuseColor.rgb*vec3(1.25,.72,.3)*lamp*exp(-way.x*way.x/110.)*dusk_*.6;}${BEAMS}`;
}

function build(w) {
  const { track, land, ground, rnd } = w, { edge, length: L } = track, h = ground.height, r = random(404), OFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }; served = 0;
  const claim = (x, z, q) => w.taken.push({ x, z, r: q }), turfM = w.lam({ map: turf(), vertexColors: true }), course = Array.from({ length: 160 }, (_, i) => { const p = track.at(i / 160 * L); return [p.x, p.z]; });
  const infield = (x, z) => { let k = false; for (let i = 0, j = course.length - 1; i < course.length; j = i++) { const [a, b] = course[i], [c, d] = course[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) k = !k; } return k; };

  // Посадить дерево или куст: ствол и нутро в общую склейку, листву потом одной сеткой на породу. Где едут или летят, не растёт
  const kinds = new Set(), plant = (tree, { x, z, y = h(x, z) - .5, turn = 0, size = 1 }) => {
    const c = Math.cos(turn) * size, s = Math.sin(turn) * size; if (Land.guard && tree.leaves.spots.some(([a, b, d], i) => i % 2 && Land.guard(x + a * c + d * s, y + b * size, z - a * s + d * c))) return false;
    if (tree.core.i.length) { const n = Land.gone.length; land.put(tree.core, { x, y, z, turn, size }); if (Land.gone.length > n) { Land.gone.length = n; return false; } } tree.list.push([x, y, z, turn, size]); kinds.add(tree); return true;
  };
  const lamps = [], lamp = (x, y, z, { on = .25, size = 5, c = '#ffb14a', bulb = .28 } = {}) => lamps.push({ x, y, z, on, size, c, bulb });
  evening(w);

  /* тропинки между буграми: лежат на земле */
  const way = (points, closed = true) => { const line = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), closed), len = line.getLength(), n = Math.round(len / 1.4), at = line.getSpacedPoints(n); return { n, len, x: at.map(p => p.x), z: at.map(p => p.z), y: at.map(p => h(p.x, p.z)), closed }; };
  const dust = picture(128, 512, (c, W, H) => { c.clearRect(0, 0, W, H); const q = random(3); for (let y = 0; y < H; y += 2) { const k = y / H * TAU, a = 13 + 5 * Math.sin(k * 2 + .4) + 2 * Math.sin(k * 5), b = 13 + 5 * Math.sin(k * 3 + 2) + 2 * Math.sin(k * 4); const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(190,150,100,0)'); g.addColorStop(a / W, 'rgba(198,160,110,0)'); g.addColorStop((a + 16) / W, 'rgba(212,178,130,.95)'); g.addColorStop(.5, '#efdab2'); g.addColorStop(1 - (b + 16) / W, 'rgba(212,178,130,.95)'); g.addColorStop(1 - b / W, 'rgba(198,160,110,0)'); g.addColorStop(1, 'rgba(190,150,100,0)'); c.fillStyle = g; c.fillRect(0, y, W, 2); } for (let i = 0; i < 260; i++) { c.fillStyle = q() < .5 ? 'rgba(130,90,52,.35)' : 'rgba(255,246,220,.6)'; c.beginPath(); c.arc(26 + q() * 76, q() * H, .8 + q() * 1.6, 0, TAU); c.fill(); } }, true), strips = { p: [], n: [], u: [], i: [] };
  const lay = (path, wide = 3, deep = false) => { let whole = false; const m = path.closed ? path.n : path.n - 1; for (let i = 0; i <= m; i++) { const a = i % path.n, b = (a + 1) % path.n, q = (a - 1 + path.n) % path.n, x = path.x[a], z = path.z[a], u = path.x[b] - path.x[q], v = path.z[b] - path.z[q], l = Math.hypot(u, v) || 1, base = strips.p.length / 3; if (!deep && w.near(x, z) < edge + 1.8) { whole = false; continue; }
      for (let j = 0; j < 7; j++) { const d = (j / 3 - 1) * wide, X = x - v / l * d, Z = z + u / l * d, e = 1.5; strips.p.push(X, h(X, Z) + .12, Z); const nx = h(X - e, Z) - h(X + e, Z), nz = h(X, Z - e) - h(X, Z + e), k = 1 / Math.hypot(nx, 2 * e, nz); strips.n.push(nx * k, 2 * e * k, nz * k); strips.u.push(j / 6, i * 1.4 / 13); }
      if (whole) for (let j = 1; j < 7; j++) { const o = base + j, t = o - 7; strips.i.push(t - 1, t, o - 1, t, o, o - 1); } whole = true; if (!deep && i % 3 === 0) claim(x, z, wide + .2); } return path; };
  const loop = lay(way([[26, -50], [36, -60], [50, -57], [59, -44], [59, -22], [57, 0], [60, 40], [56, 78], [44, 98], [29, 94], [22, 60], [24, 20], [22, -20]]), 3.4), gully = lay(way([[258, -44], [265, -56], [273, -46], [277, -8], [275, 40], [268, 54], [260, 48], [258, 4]]), 3.2, true);
  lay(way([[-24, 104], [-34, 74], [-29, 30], [-36, -12], [-30, -60], [-37, -108], [-20, -152], [20, -186], [70, -196], [120, -176], [138, -136], [124, -104]], false), 3); lay(way([[104, -104], [118, -92], [128, -70], [146, -58], [156, -30], [150, -8]], false), 2.8); lay(way([[110, -4], [104, -34], [116, -60], [108, -84]], false), 2.6);
  lay(way([[300, 118], [292, 70], [304, 20], [294, -36], [302, -84], [282, -128], [236, -138], [196, -134], [150, -120]], false), 3); lay(way([[198, 104], [214, 84], [234, 92], [240, 70]], false), 2.6);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(strips.p, 3)); sg.setAttribute('normal', new T.Float32BufferAttribute(strips.n, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(strips.u, 2)); sg.setIndex(strips.i); w.own(new T.Mesh(sg, w.lam({ map: dust, transparent: true, depthWrite: false, ...OFF }))).name = 'trails';
  lay(way([[-70, -74], [-52, -79], [-24, -80]], false), 3); lay(way([[24, -80], [52, -79], [66, -74]], false), 3); for (const k of [-1, 1]) claim(k * 58, -75, 11);
  couriers(w, [{ pose: leaper(w) }, { ...loop, speed: 17, shift: 40 }, { ...loop, speed: 17, shift: 40 + loop.len / 2 }, { ...gully, speed: 13, shift: 0 }]);

  banks(); grove(); wall(); yard(); rocks(); court(); beach(); small(); air(); shower(); splash(); swoosh(); pigeons(); night(); foliage();

  /* земляной вал с травой снаружи виража */
  function banks() {
    const real = Object.getPrototypeOf(track), o = new Shape(), rim = [turfy('tuft', '#d9bc72', 3.4, 2.2), turfy('tuft', '#a9a552', 3.2, 2)], flag = theme.marks.shape, P = [[.1, .1], [1.4, .42], [3.4, .2], [7, 0], [11.5, 0], [16, 0]], fall = [0, 0, .12, .45, .82, 1], geo = { p: [], c: [], u: [], i: [] };
    for (const q of track.tubes.filter(t => t.fold < 1)) for (const k of [-1, 1]) {
      const list = steps(q.s - 2, q.s + q.len + 2, 3); list.forEach((s, row) => {
        const s0 = clamp(s, q.s, q.s + q.len), lip = real.place(s0, k * track.lim(s0), .1), a = lip.a, X = Math.cos(a) * k, Z = Math.sin(a) * k, start = geo.p.length / 3, tall = lip.y - track.at(s0).y;
        P.forEach(([t, up], j) => { const x = lip.x + X * t, z = lip.z + Z * t, g = h(x, z), y = mix(lip.y + up * smooth(tall, 0, 3), g - (j === 5 ? .5 : 0), fall[j]); geo.p.push(x, y, z); const c = paint(x, z, 30, y, 1).clone().lerp(BARE, j < 1 ? .8 : j === 1 ? .3 : j === 3 ? .12 : 0); geo.c.push(c.r, c.g, c.b); geo.u.push((x * Math.cos(a) + z * Math.sin(a)) / 10, s / 10 + y * .04); });
        if (row) for (let j = 1; j < P.length; j++) { const b = start + j, c = b - P.length; if (k > 0) geo.i.push(c - 1, c, b - 1, c, b, b - 1); else geo.i.push(c - 1, b - 1, c, c, b - 1, b); }
        if (tall > 1) for (let n = 0; n < 3; n++) { const t = 1.1 + r() * 4, x = lip.x + X * t, z = lip.z + Z * t; plant(rim[n % 2], { x, y: mix(lip.y + .2, h(x, z), smooth(t, 1.4, 11) * .9), z, turn: r() * TAU, size: .8 + r() * .7 }); } if (tall > 4 && row % 3 === 0) o.shape(flag, { at: [lip.x + X * .9, lip.y + .5, lip.z + Z * .9], turn: [0, -a, 0], size: 1.1 });
        if (row % 2 === 0) { claim(lip.x + X * 5, lip.z + Z * 5, 5.5); claim(lip.x + X * 12, lip.z + Z * 12, 3); }
      });
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(geo.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(geo.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(geo.u, 2)); g.setIndex(geo.i); g.computeVertexNormals(); w.own(new T.Mesh(g, turfM)).name = 'verge'; w.own(new T.Mesh(o.geometry(), w.solid)).name = 'thing';
  }

  /* липы у дороги, ветки висят над полотном, проезжаешь прямо под ними */
  function grove() {
    const limes = [linden(1), linden(2, 1.1), linden(3)], strands = [1, 2, 3, 4, 5, 6].map(i => hang(i, 9 + i * 1.3));
    const lime = (x, z, k, size = 1, turn = 0) => { const y = h(x, z); if (w.near(x, z) < edge + 4.5 || !plant(limes[k % 3], { x, y: y - .4, z, turn, size })) return false; claim(x, z, 5); w.spot({ x, z, r: 15 * size, power: .3 });
      for (let i = 0; i < (w.near(x, z) < edge + 34 ? 20 : 8); i++) { const a = i * 2.4 + turn, d = (10 + (i % 4) * 3.6) * size, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, s = i % 6, len = 9 + (s + 1) * 1.3, over = w.near(X, Z) < edge + 1.5, low = over ? 7.8 + (i % 3) * 1.6 : 4 + (i % 3) * 2.4; plant(strands[s], { x: X, y: Math.min(h(X, Z) + low + len, y + 27 * size), z: Z, turn: a }); } return true; };
    // Аллея по главной дороге, пока внизу идёт вторая срезка. На ветках фонарики
    const lean = [arbor(1), arbor(2), arbor(3)]; [.712, .729, .746, .763, .78, .797].forEach((f, i) => {
      const p = track.place(f * L, -(edge + 6.5)), turn = -p.a, y = h(p.x, p.z), at = (x, z) => [p.x + Math.cos(turn) * x + Math.sin(turn) * z, p.z - Math.sin(turn) * x + Math.cos(turn) * z]; if (w.near(p.x, p.z) < edge + 4 || !plant(lean[i % 3], { x: p.x, y: y - .3, z: p.z, turn })) return; claim(p.x, p.z, 5); const road = track.at(f * L).y;
      for (let j = 0; j < 26; j++) { const [X, Z] = at(-8 + j * 1.75, ((j * 7) % 13 - 6) * 1.7), s = j % 6, long = 9 + (s + 1) * 1.3, over = w.near(X, Z) < edge + 1, low = over ? 7.8 + (j * 5 % 4) * 1.5 : 3.5 + (j % 3) * 2; plant(strands[s], { x: X, y: (over ? road : h(X, Z)) + low + long, z: Z, turn: j * 1.7 }); }
      for (let j = 0; j < 7; j++) { const [X, Z] = at(2 + j * 5, (j % 3 - 1) * 5.5); lamp(X, road + 9.4 + (j * 3 % 4) * .9, Z, { on: .12 + (i * 7 + j) % 9 * .05, size: 6.5, bulb: .55, c: ['#ffb14a', '#ffcf6a', '#ff9440'][j % 3] }); }
    });
    for (const [x, z, s] of [[124, -58, 1.05], [146, -92, 1], [112, -96, .95], [40, -22, .72], [208, -64, .9], [-64, -30, .85], [-58, 78, .9], [208, 82, .72]]) lime(x, z, Math.abs(x) | 0, s, x);
  }

  /* зелёная стена на юге, западе и востоке, а на севере луг, за который садится солнце */
  function wall() {
    const green = [thicket(1), thicket(2, '#3f6430', '#93a744'), thicket(3, '#2f5230', '#6f9040')], back = [thicket(4, '#35582a', '#7f9c3e', true), thicket(5, '#3f6430', '#93a744', true)], tall = [cherry(1), cherry(2), maple(1), maple(2)], poplars = [poplar(1), poplar(2)], bush = [shrub(1), shrub(2, '#6d6a2c', '#cda850'), shrub(3, '#4a6630', '#93a648')];
    for (let z = Z0 + 12; z < Z1 - 8; z += 25) for (let x = X0 + 12; x < X1 - 8; x += 25) {
      const X = x + (r() - .5) * 15, Z = z + (r() - .5) * 15, d = w.near(X, Z) - edge, meadow = X > 276 && Z < 128, car = X > PARK.x0 - 16 && X < PARK.x1 + 14 && Z > 160 && Z < PARK.z1 + 13, north = Z < -172; if (infield(X, Z) || d < (north ? 24 : 38) || car || meadow && (X < 356 || r() < .45)) continue; if (d > 66 && r() < .42 || d > 118 && !north) continue; if (w.taken.some(o => Math.hypot(o.x - X, o.z - Z) < o.r + 6)) continue;
      if (north && X > -128 && X < 372) { if (r() < .5) { plant(bush[r() * 3 | 0], { x: X, z: Z, turn: r() * TAU, size: .8 + r() * .9 }); claim(X, Z, 6); w.spot({ x: X, z: Z, r: 8, power: .4 }); } continue; }
      const kind = r(), s = d < 50 && kind > .6 ? tall[r() * 4 | 0] : d > 66 ? back[r() * 2 | 0] : green[r() * 3 | 0]; if (!plant(s, { x: X, y: h(X, Z) - 1, z: Z, turn: r() * TAU, size: d < 58 ? .58 + r() * .3 : .84 + r() * .34 })) continue; claim(X, Z, 8); if (d < 60) w.spot({ x: X, z: Z, r: 18, power: .5 });
    }
    for (const [x, z, s] of [[352, -128, 1.05], [360, -108, 1.15], [349, -88, 1], [364, -20, 1.1], [356, 2, .95], [352, 92, 1.1], [366, 108, 1], [34, -236, .8], [46, -244, .95], [60, -238, .85], [190, -222, 1], [204, -230, 1.1], [216, -218, .9], [-116, -226, .9], [150, 236, 1.15], [166, 244, 1]]) { plant(poplars[(x + z) & 1 ? 1 : 0], { x, y: h(x, z) - 1, z, turn: x, size: s }); claim(x, z, 8); w.spot({ x, z, r: 12, power: .5 }); }
    for (const [x, z, k, s] of [[132, -108, 2, .9], [160, -66, 3, .85], [108, -24, 0, .62], [238, -52, 1, .62], [44, 52, 1, .6], [300, -112, 3, .9], [326, 84, 2, .95], [322, -8, 0, .8]]) if (w.near(x, z) > edge + 6 * s && plant(tall[k], { x, y: h(x, z) - .6, z, turn: x * z, size: s })) { claim(x, z, 6 * s); w.spot({ x, z, r: 14 * s, power: .5 }); }
    for (const [x, z, k] of [[-30, -132, 1], [-48, -96, 0], [120, -136, 1], [170, -150, 2], [236, -134, 1], [282, -110, 0], [296, 96, 1], [-30, 92, 2], [14, 172, 0], [246, 176, 2]]) if (w.near(x, z) > edge + 6) { plant(bush[k], { x, z, turn: x, size: .7 + (x & 3) * .12 }); claim(x, z, 4); }
    const o = new Shape(), N = 96, low = t => 1 - .72 * smooth(-Math.sin(t) - .1 * Math.cos(t), .55, .85); for (const [R, high, a, b, seed] of [[352, 34, '#5d7040', '#94985a', 3], [440, 62, '#6a7f68', '#9aa384', 17]]) { const g = new T.PlaneGeometry(1, 1, N, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + .5) * TAU, v = p.getY(i) + .5, k = noise(Math.cos(t) * 3 + seed, Math.sin(t) * 3 + seed) * .8 + noise(Math.cos(t) * 11 + seed, Math.sin(t) * 11) * .3; p.setXYZ(i, Math.cos(t) * (R + v * 40), -8 + v * high * (.35 + k) * low(t), Math.sin(t) * (R + v * 40)); } g.computeVertexNormals(); o.add(g, (x, y, z, t) => blend(a, b, clamp(t + (noise(x * .06, z * .06 + y * .1) - .5) * .8))); }
    const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), far = w.own(new T.Mesh(o.geometry(), m)); far.position.set(CX, 0, CZ); far.name = 'hills'; w.dusk.dim.push({ m, tint: C('#ffffff'), power: 1 });
  }

  /* стоянка, синий контейнер, машины */
  function yard() {
    const y = PARK.y + .2, put = (s, x, z, turn = 0, q = 12) => { land.put(s, { x, y: h(x, z) - .05, z, turn }); claim(x, z, q); w.spot({ x, z, r: q, long: q * .7, turn, power: .7 }); };
    put(container(), 34, 197, .05, 15); put(auto('#f2f4f7'), 78, 190, PI / 2 + .04); put(auto('#8f9aa8'), 95, 191, PI / 2 - .03); put(auto('#b3262c'), 112, 190, -PI / 2); put(auto('#f6f7f9', { van: true }), 132, 192, PI / 2); put(auto('#2b3a55'), 61, 190, PI / 2);
    for (const [x, van] of [[78, 0], [95, 0], [132, 1]]) for (const k of [-1, 1]) lamp(x + k * 3.7, y + 4.4, 192 - (van ? 14.9 : 12.6), { on: .3, size: 11, c: '#ffe9b8', bulb: .5 });
    const line = new Shape(); for (let i = 0; i < 7; i++) line.add(cube(.4, .05, 26), '#f1efe8', { at: [53 + i * 17, y, 190] }); land.put(line, {}); const post = new Shape().add(cyl(.55, .5, 4, 9), ['#7c5c3a', '#c39b63'], { at: [0, -.6, 0] }).add(cyl(.56, .56, .4, 9), '#ffffff', { at: [0, 2.4, 0] }); for (let x = 12; x < 156; x += 8) w.set(post, x, 171, { r: .8, shade: 1.6 });
  }

  /* гряда камней, пни, плита на бугре */
  function rocks() {
    const big = [1, 2, 3, 4, 5].map(i => stone(i, i % 2 ? '#55504c' : '#6a625a', i % 2 ? '#8f877c' : '#b3a898')), put = (x, z, s, q = 1) => { if (w.near(x, z) < edge + 1.4 + s) return; land.put(big[r() * 5 | 0], { x, y: h(x, z) - s * .22, z, turn: r() * TAU, size: [s * (1 + r() * .4), s * q, s] }); claim(x, z, s); w.spot({ x, z, r: s * 1.5 }); };
    for (let i = 0; i < 46; i++) { const t = i / 45, x = mix(101, 163, t), z = -14 + 8 * Math.sin(t * PI) - r() * 10 - (t > .8 ? (t - .8) * 60 : 0); put(x + r() * 3, z, 1.4 + r() ** 2 * 3.6, .75 + r() * .4); } // гряда над первой срезкой
    for (const [x, z, s] of [[30, 6, 2.6], [51, -38, 2.2], [49, 24, 1.8], [-24, -80, 2.8], [-26, 18, 2.2], [198, -24, 3], [240, 104, 2.4], [206, 116, 2.8], [284, -100, 3.4], [290, 100, 2.6], [96, -120, 2.6], [170, -128, 3]]) put(x, z, s, .8);
    const cap = plate(); for (const [x, z, a, tilt] of [[42, 34, .3, .1], [38, -62, -.5, -.08], [130, -40, .8, .12]]) { land.put(cap, { x, y: h(x, z) + .15, z, turn: [tilt, a, -tilt * .6] }); claim(x, z, 7); }
    const old = [stump(1), stump(4)], trunk = log(13); for (const [x, z, a] of [[118, -76, .4], [-30, 44, 1.3], [232, 122, -.4], [52, 60, 2.2], [286, 60, 1.1]]) w.set(trunk, x, z, { r: 6.5, turn: a, shade: 8, sink: .3 }); for (const [x, z] of [[112, -72], [104, -60], [-28, 52], [222, 122], [30, -34], [54, 6], [242, -30], [288, 128], [240, 118], [210, -48]]) w.set(old[x & 1], x, z, { r: 2, turn: x, size: 1.2 + (z & 1) * .5, shade: 3 });
  }

  /* кольцо прямо по курсу после прыжка */
  function court() { const { x, z } = COURT, y = h(x, z); land.put(new Shape().add(slab(23, 1.6, 17), ['#7f7a74', '#b4938a']).add(cube(22, .04, .24), '#ffffff', { at: [0, 1.62, -7.6] }).add(cube(.24, .04, 15.4), '#ffffff', { at: [-11, 1.62, 0] }).add(cube(.24, .04, 15.4), '#ffffff', { at: [11, 1.62, 0] }), { x, y: y - 1.2, z, turn: PI + .06 }); land.put(hoop(), { x: x + .3, y: y + .4, z: z + 3, turn: PI + .06 }); claim(x, z, 12); }

  /* волейбол на песке, лавка с урной, молодое деревце */
  function beach() {
    const { x, z, w: W, l: D } = SAND, beam = new Shape().add(block(1, 1.2, 8.4, .2), ['#8a6844', '#cfa873']), pole = new Shape().add(cyl(.5, .42, 14.6, 10), ['#e2a90f', '#ffd940'], { at: [0, -.6, 0] }).add(ball(.62, 9, 6), '#ffe778', { at: [0, 14.1, 0] }).add(cyl(.8, .8, 2.6, 10), '#2f62ff', { at: [0, 0, 0] });
    for (const k of [-1, 1]) { for (let i = 0; i < 7; i++) { const Z = z - D + (i + .5) * D * 2 / 7, X = x + k * (W + 1.6); land.put(beam, { x: X, y: h(X, Z) - .3, z: Z }); } for (let i = 0; i < 4; i++) { const X = x - W + (i + .5) * W / 2, Z = z + k * (D + 1.4); land.put(beam, { x: X, y: h(X, Z) - .3, z: Z, turn: PI / 2, size: [1, 1, .86] }); } const X = x + k * (W - 1.4); land.put(pole, { x: X, y: h(X, z), z }); w.spot({ x: X, z, r: 1.6 }); }
    claim(x, z, 14); claim(x, z - 18, 14); claim(x, z + 18, 14); const mesh = picture(512, 128, (c, A, B) => { c.clearRect(0, 0, A, B); c.strokeStyle = 'rgba(30,34,48,.85)'; c.lineWidth = 2.4; for (let i = 0; i <= 32; i++) { c.beginPath(); c.moveTo(i * A / 32, 0); c.lineTo(i * A / 32, B); c.stroke(); } for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * B / 8); c.lineTo(A, i * B / 8); c.stroke(); } c.fillStyle = '#ffffff'; c.fillRect(0, 0, A, 15); c.fillStyle = YELLOW; c.fillRect(0, B - 9, A, 9); });
    const g = new T.PlaneGeometry(W * 2 - 3.4, 5.6, 14, 2), p = g.attributes.position, home = p.array.slice(), net = w.own(new T.Mesh(g, new T.MeshBasicMaterial({ map: mesh, transparent: true, alphaTest: .3, side: T.DoubleSide })), t => { for (let i = 0; i < p.count; i++) { const u = home[i * 3] / (W - 1.7); p.setZ(i, (1 - u * u) * (.45 * Math.sin((w.calm ? t * .3 : t) * 1.7 + u * 3) + .2)); p.setY(i, home[i * 3 + 1] - (1 - u * u) * .4); } p.needsUpdate = true; }); net.position.set(x, SAND.y + 10.4, z); net.name = 'net';
    w.set(bench(), 203, -8, { r: 5.4, turn: -.5, shade: 6, force: true }); w.set(bin(), 211, -12, { r: 1.6, shade: 2.2, force: true }); const young = sapling(); for (const [a, b] of [[228, -10], [230, 88], [84, 158], [290, 24]]) if (w.near(a, b) > edge + 5) { plant(young, { x: a, z: b, turn: a }); claim(a, b, 3.6); w.spot({ x: a, z: b, r: 5 }); }
    const toy = new Shape().add(ball(1.6, 14, 10), (a, b) => Math.floor((Math.atan2(a, b) / TAU + 1) * 6) % 2 ? C('#ffffff') : C(YELLOW)), at = h(x - 6, z + 12); land.put(toy, { x: x - 6, y: at + 1.4, z: z + 12 });
  }

  /* трава, клевер, высокий сухостой на лугах: карточки, качаются на ветру, против солнца горят */
  function small() {
    const dry = [turfy('tuft', '#d2b56a', 3.2, 2), turfy('tuft', '#a7a44e', 3, 1.7), turfy('tuft', '#c9a95c', 2.6, 2.3)], spike = [turfy('rye', '#dcb868', 5.4, 6.6, 2, .7), turfy('rye', '#c8a458', 4.8, 5.4, 2, .6)], patch = clover(), pebble = stone(2, '#7a6a56', '#bfae92');
    for (const k of [-1, 1]) for (const o of along(track, k * (edge + 1.5), 2.7)) if (w.near(o.x, o.z) > edge + .9) plant(dry[o.i % 3], { x: o.x, y: h(o.x, o.z) - .05, z: o.z, turn: o.i * 2.4, size: .55 + r() * .5 });
    w.scatter(1500, { r: .7, from: .8, to: 40, tries: 3 }, (x, z) => plant(dry[r() * 3 | 0], { x, y: h(x, z) - .05, z, turn: r() * TAU, size: .7 + r() * .7 }));
    w.scatter(130, { r: .9, from: .2, to: 30, tries: 3 }, (x, z) => land.put(patch, { x, y: h(x, z), z, turn: r() * TAU, size: 1 + r() * .8 })); w.scatter(90, { r: .8, from: .2, to: 24 }, (x, z) => land.put(pebble, { x, y: h(x, z) - .1, z, turn: r() * TAU, size: .4 + r() * .6 }));
    const field = (n, X, Z, pow = 1) => { for (let i = 0; i < n; i++) { const x = mix(X[0], X[1], r()), z = mix(Z[0], Z[1], r() ** pow); if (w.near(x, z) < edge + 5 || w.taken.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + .6) ** 2) || noise(x * .05, z * .05) < .3) continue; plant(spike[r() * 2 | 0], { x, y: h(x, z) - .2, z, turn: r() * TAU, size: .75 + r() * .6 }); } };
    field(900, [282, 374], [-150, 128]); field(1700, [-124, 350], [-172, -262], 1.3);
  }

  /* бабочки, стрижи, воздушные шары */
  function air() {
    const wing = new Shape().add(cut([[0, -.2], [.5, -.9], [1.25, -.8], [1.1, -.1], [1.6, .55], [1.3, 1.25], [.5, 1], [0, .25]], .02), x => x > 1.15 ? C('#5a5a62') : C('#ffffff')), g = wing.geometry().rotateX(-PI / 2), n = 22, o = new T.Object3D(), homes = Array.from({ length: n }, (_, i) => { const p = track.place(L * ((i + .5) / n), (i % 2 ? 1 : -1) * (edge + 3 + i % 4 * 1.8)); return [p.x, h(p.x, p.z) + 3 + i % 3, p.z]; });
    const all = w.own(new T.InstancedMesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), n * 2), t => { const q = w.calm ? t * .3 : t; homes.forEach(([x, y, z], i) => { const a = q * (.5 + i % 3 * .12) + i * 2, flap = .25 + Math.abs(Math.sin(q * 9 + i)) * 1.05; o.position.set(x + Math.sin(a) * 2.2, y + Math.sin(a * 2.3) * .8, z + Math.cos(a * .8) * 2.2); for (const k of [0, 1]) { o.rotation.set(0, a + PI / 2, k ? -flap : flap, 'YXZ'); o.scale.set(k ? -.6 : .6, .6, .6); o.updateMatrix(); all.setMatrixAt(i * 2 + k, o.matrix); } }); all.instanceMatrix.needsUpdate = true; }); for (let i = 0; i < n * 2; i++) all.setColorAt(i, C(['#ffffff', '#fff4b0', '#8fb8ff'][(i >> 1) % 3])); all.name = 'butterflies'; all.frustumCulled = false; w.tick(() => { all.visible = w.dusk.value < .55; });
    const bird = new Shape().add(cut([[-3.4, -.9], [-1.4, .5], [0, .1], [1.4, .5], [3.4, -.9], [1.1, -.3], [0, -1.7], [-1.1, -.3]], .06), '#2b3140').geometry().rotateX(-PI / 2), m = 9, flock = w.own(new T.InstancedMesh(bird, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), m), t => { const q = (w.calm ? .3 : 1) * t; for (let i = 0; i < m; i++) { const a = q * (.22 + i % 3 * .03) + i * .7, R = 60 + i % 4 * 26; o.position.set(130 + Math.cos(a) * R, 62 + i % 5 * 7 + Math.sin(a * 3) * 4, -20 + Math.sin(a) * R * 1.3); o.rotation.set(0, -a - PI, Math.sin(a * 4) * .35, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); flock.setMatrixAt(i, o.matrix); } flock.instanceMatrix.needsUpdate = true; }); flock.name = 'birds'; flock.frustumCulled = false;
    // Воздушные шары над лугом. В сумерках изнутри светит горелка
    const ball_ = new Shape(), skin = [[0, 0], [2.2, .3], [4.6, 5], [9, 12], [12.6, 19], [13.6, 25], [12.4, 31], [9, 35.6], [4.4, 38.2], [0, 39]]; ball_.add(lathe(skin, 20), (x, y, z) => { const k = Math.floor((Math.atan2(x, z) / TAU + 1) * 20 + .01) % 4; return blend(['#2a57f0', '#ffffff', '#ffce36', '#ffffff'][k], '#7a3a5a', .28 * smooth(-y, -14, 0)); }, { at: [0, 6, 0] });
    ball_.add(block(3.6, 2.8, 3.6, .3), ['#6b4526', '#b07c48'], { at: [0, -2, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) rod(ball_, [a * 1.6, .8, b * 1.6], [a * 1.9, 7.4, b * 1.9], .1, '#3a2c24');
    const sites = [[-140, 34, -372, 1.1], [74, 58, -440, 1], [228, 34, -384, .95], [330, 66, 210, 1.1], [214, 92, 330, 1], [118, 70, 300, .9]], bm = new T.MeshBasicMaterial({ vertexColors: true }), balloons = w.own(new T.InstancedMesh(ball_.geometry(), bm, sites.length), t => {
      const q = w.calm ? t * .3 : t, k = w.dusk.value; sites.forEach(([x, y, z, s], i) => { o.position.set(x + Math.sin(q * .05 + i) * 16, y + Math.sin(q * .13 + i * 2) * 5, z + Math.cos(q * .04 + i) * 10); o.rotation.set(Math.sin(q * .3 + i) * .03, i + q * .02, 0, 'YXZ'); o.scale.setScalar(s); o.updateMatrix(); balloons.setMatrixAt(i, o.matrix);
        const burn = k * (.45 + .55 * smooth(Math.sin(q * .55 + i * 1.9), .1, .5)); balloons.setColorAt(i, tone.setRGB(mix(mix(1.05, .46, k), 1.7, burn), mix(mix(.92, .3, k), 1.02, burn), mix(mix(.8, .44, k), .5, burn))); }); balloons.instanceMatrix.needsUpdate = true; balloons.instanceColor.needsUpdate = true; }), tone = new T.Color(); balloons.name = 'balloons'; balloons.frustumCulled = false;
  }

  /* поливалка: бьёт дугой через дорогу, карты пролетают сквозь водяную стену. Солнце сзади, поэтому впереди радуга */
  function shower() {
    const s = .273 * L, c = track.at(s), at = (d, up, more = 0) => { const p = track.place(s + more, d, up); return [p.x, p.y, p.z]; }, foot = track.place(s, -(edge + 3.4)), y = h(foot.x, foot.z), X = Math.cos(c.a), Z = Math.sin(c.a);
    land.put(new Shape().add(cyl(1.3, 1.1, .5, 10), ['#3d4450', '#6a7280'], { at: [0, -.1, 0] }).add(cyl(.34, .3, 2.6, 8), ['#8a929e', '#dfe5ec'], { at: [0, .3, 0] }).add(cyl(.62, .46, .8, 10), ['#c23a30', '#ff6a50'], { at: [0, 2.7, 0] }).add(cyl(.2, .16, 2, 7), '#dfe5ec', { at: [.2, 3.2, 0], turn: [0, 0, -.72] }), { x: foot.x, y, z: foot.z, turn: -c.a }); claim(foot.x, foot.z, 2);
    const from = [foot.x + X * 1.6, y + 4.7, foot.z + Z * 1.6], list = []; for (let i = 0; i < 5; i++) { const v = 4.6 + i * 2.9; list.push({ at: from, dir: [X * v + Math.sin(c.a) * (i - 2) * .4, 8.4 - i * .3, Z * v - Math.cos(c.a) * (i - 2) * .4], spread: .7, n: 90, wide: .1 }); }
    w.own(jets(list, w.air, { fall: 11, life: 1.95, size: [.24, .6], colors: ['#ffffff', '#ffe9c4'], power: .8, far: 230 })); w.own(jets([-8, -3, 2, 7].map(d => ({ at: at(d, .1), dir: [0, 2.6, 0], spread: 2.2, n: 34, wide: 3.4 })), w.air, { fall: 9, life: .6, size: [.12, .3], colors: ['#ffffff', '#fff0d4'], power: .7, far: 150 }));
    const wall = new T.PlaneGeometry(25, 10.4, 10, 1), p = wall.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + 12.5) / 25; if (p.getY(i) > 0) p.setY(i, 5.6 - 6.4 * (t - .34) ** 2 * 2.1); } const film = lens(wall, w.air, { power: .02, chroma: .85, scale: 2.2, speed: 2.4, tint: '#fff6e6', glow: .035, edge: .16 }); film.position.set(...at(0, 5)); film.rotation.y = -c.a; w.own(film);
    // Радуга: дуга за стеной воды, гаснет вместе с солнцем
    const g = new T.RingGeometry(19, 25, 56, 1, .12, PI - .24), bow = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { dusk: w.dusk }, vertexShader: 'varying vec2 p;varying float far;void main(){p=position.xy;vec4 e=modelViewMatrix*vec4(position,1.);far=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: 'varying vec2 p;varying float far;uniform float dusk;void main(){float t=clamp((length(p)-19.)/6.,0.,1.),a=smoothstep(0.,.18,t)*smoothstep(1.,.82,t)*smoothstep(.0,.35,p.y/22.)*smoothstep(8.,40.,far)*(1.-smoothstep(.1,.5,dusk));vec3 c=clamp(abs(mod((.78-t*.78)*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);gl_FragColor=vec4(mix(vec3(dot(c,vec3(.33))),c,.85),a*.34);}' });
    const arc = w.own(new T.Mesh(g, bow)); arc.position.set(...at(1, -1.5, 17)); arc.rotation.y = -c.a; arc.name = 'beam'; arc.renderOrder = 4;
  }

  /* брызги: карт влетает в лужу, из-под колёс встают два веера воды */
  function splash() {
    if (w.calm) return; const list = pools(track), n = 66, v = [], own = [], q = random(77), here = {}, P = Array.from({ length: 8 }, () => new T.Vector4(0, -99, 0, 0)), Q = Array.from({ length: 8 }, () => new T.Vector4(0, -9, -9, 0));
    for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) { const big = j % 6 < 2, k = .3 + q() * .7, up = (big ? 3.4 : 5) + q() * 3.4; v.push((j % 2 ? 1 : -1) * (1.2 + k * 6.4), up * (1.15 - k * .5), (q() - .5) * 2.4); own.push(q(), q(), big ? 1 : 0, i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 4));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time_: w.air.u.time_, eLow: ENV.eLow, tall: { value: 540 }, P_: { value: P }, Q_: { value: Q } },
      vertexShader: `attribute vec4 own;uniform float time_,tall;uniform vec3 eLow;uniform vec4 P_[8],Q_[8];varying vec4 c;varying float soft;
        void main(){int i=int(own.w+.5);vec4 k=P_[i],o=Q_[i];float life=mix(.4,.72,own.y),q=fract(time_/life+own.x),t=q*life,born=time_-t,big=length(modelMatrix[0].xyz);vec2 r=vec2(cos(k.w),sin(k.w)),f=vec2(r.y,-r.x);vec3 p=k.xyz;
          p.xz+=r*(sign(position.x)*.7+position.x*t)+f*(.7-o.x*.17*t+position.z*t);p.y+=max(.1,.1+position.y*t-7.*t*t);vec4 e=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;float z=max(.1,-e.z/big),px=mix(mix(.2,.52,own.y*own.y),mix(.8,3.,q),own.z)*projectionMatrix[1][1]*tall/z;gl_PointSize=clamp(px,1.5,220.);soft=own.z;
          float on=step(o.y,born)*step(born,o.z);c=vec4(mix(vec3(1.),pow(max(eLow,0.),vec3(.45)),.4),on*smoothstep(0.,.06,q)*smoothstep(1.,.5,q)*mix(1.,.55,own.z)*smoothstep(2.,5.,z)*smoothstep(130.,80.,z));if(on<.5)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: 'varying vec4 c;varying float soft;void main(){float r=length(gl_PointCoord*2.-1.),k=mix(smoothstep(1.,.55,r),max(0.,1.-r),soft);if(k*c.a<.01)discard;gl_FragColor=vec4(c.rgb,k*c.a);}' }), view = new T.Vector4();
    const drops = new T.Points(g, m); drops.name = 'jets'; drops.frustumCulled = false; drops.renderOrder = 6; drops.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(view).w * .5; m.uniformsNeedUpdate = true; };
    w.own(drops, (t, live) => {
      let any = false; const race = live?.race, S = race ? race.track.length / L : 1; for (let i = 0; i < 8; i++) { const k = race?.karts[i], o = Q[i]; if (!k) { o.y = o.z = -9; continue; } const s = k.s / S % L, d = k.d / S, v = k.v / S;
        const wet = !k.lane && !k.air && !k.fly && v > 3 && list.some(([a, b, l, q]) => { const x = (((s - a) % L + L * 1.5) % L - L / 2) / l, y = (d - b) / q; return x * x + y * y < .85; });
        if (wet && o.z < t) o.y = t; if (wet) o.z = 1e9; else if (o.z > t) o.z = t; if (t - o.z < 1) { any = true; track.place(s, d, 0, here); P[i].set(here.x, here.y, here.z, track.at(s).a); o.x = v; } } drops.visible = any; });
  }

  /* курьер летит через дорогу, и за ним размазывается воздух: лента вдоль его дуги, видно только хвост за колёсами */
  function swoosh() {
    const n = 48, { x: X, z: Z, high } = LEAP, a = h(-X, Z), b = h(X, Z), g = new T.PlaneGeometry(1, 1, 4, n), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const across = u.getX(i), f = u.getY(i); p.setXYZ(i, mix(-X, X, f), mix(a, b, f) + 4 * high * f * (1 - f) + .4 + across * 9.6, Z); }
    const air = lens(g, w.air, { power: .034, chroma: 1.3, scale: 2.4, speed: 2.2, tint: '#ffe2a8', glow: .16, edge: .2 }), m = air.material, run = m.uniforms.run_ = { value: new T.Vector3() }; m.fragmentShader = m.fragmentShader.replace('uniform float time_;', 'uniform float time_;uniform vec3 run_;').replace('float a=smoothstep(0.,o.y,min(q.x,q.y))', 'float b_=(run_.x-p.y)*run_.y,s_=n2(vec2(p.x*13.,p.y*3.+2.)),a=smoothstep(0.,o.y,q.x)*smoothstep(0.,.03,b_)*smoothstep(.58,.1,b_+s_*.2)*(.35+.65*smoothstep(.3,.6,s_))*run_.z').replace('gl_FragColor=vec4(c,a);', 'vec3 l_=vec3(n2(vec2(p.x*17.+.45,p.y*2.2+1.)),n2(vec2(p.x*17.,p.y*2.2+1.)),n2(vec2(p.x*17.-.45,p.y*2.2+1.)));vec3 k_=smoothstep(.3,.56,l_)*smoothstep(.55,.02,b_);c=mix(c,vec3(.1,.3,1.),k_*.9);gl_FragColor=vec4(c,min(a*2.4,1.));');
    if (!/b_=[^]*l_=/.test(m.fragmentShader)) throw new Error('swoosh: в lens другой шейдер'); air.visible = false; let head = 0, was = 0;
    w.own(air, t => { const dt = clamp(t - was, 0, .1), { fly, side } = w.leapt; was = t; head = fly || (head && head < 1.6 ? head + dt / 1.95 : 0); air.visible = head > .01; run.value.set(side > 0 ? 1 - head : head, -side, 1 - smooth(head, 1, 1.5)); });
  }

  /* голуби клюют крошки на дороге. Рядом с игрушечным картом каждый ростом с карт. Подъехали, и стая с шумом уходит вверх и вперёд */
  function pigeons() {
    const S0 = 946, n = 15, q = random(31), grey = ['#59637a', '#9aa5b8'], neck = y => blend('#2f6f66', '#7a4f92', clamp(y));
    const bird = new Shape().add(ball(.5, 12, 9), (x, y, z) => blend(...grey, y + .55), { at: [0, .78, .05], size: [.84, .86, 1.5], turn: [-.16, 0, 0] }).add(cyl(.3, .2, .52, 9), (x, y) => neck(y * 1.6), { at: [0, .98, -.5], turn: [-.5, 0, 0] }).add(ball(.235, 10, 8), ['#4d5870', '#7d89a0'], { at: [0, 1.56, -.78] }).add(cyl(.075, .015, .27, 6), ['#2c2c34', '#55555f'], { at: [0, 1.52, -.96], turn: [-PI / 2 - .2, 0, 0] }).add(ball(.07, 6, 5), '#f0ece2', { at: [0, 1.6, -1], size: [1, .7, .8] })
      .add(cut([[-.24, 0], [.24, 0], [.4, .95], [-.4, .95]], .06), (x, y) => y > .72 ? C('#2d3342') : C('#8893a8'), { at: [0, .74, .56], turn: [PI / 2 + .1, 0, 0] }); for (const k of [-1, 1]) bird.add(ball(.055, 7, 6), '#ff8a2a', { at: [k * .205, 1.6, -.84] }).add(ball(.03, 5, 4), '#15151a', { at: [k * .245, 1.6, -.85] }).add(cyl(.045, .035, .42, 5), '#e0705c', { at: [k * .17, 0, .02] }).add(cube(.2, .05, .34), '#e0705c', { at: [k * .17, .02, -.07] });
    // Крыло от плеча наружу по +x, две тёмные полосы, как у сизого
    const wing = new Shape().add(cut([[0, -.34], [.5, -.46], [1.15, -.3], [1.75, .12], [1.5, .34], [.9, .5], [0, .46]], .05), (x, y) => x > 1.32 || Math.abs(y - .34) < .06 && x > .1 ? C('#333a4a') : blend('#8f9bb0', '#c3cbd8', clamp(.5 - y))).geometry().rotateX(PI / 2);
    const solid = w.lam({ vertexColors: true, side: T.DoubleSide }), all = w.own(new T.InstancedMesh(bird.geometry(), solid, n)), wings = w.own(new T.InstancedMesh(wing, solid, n * 2)), o = new T.Object3D(), M = new T.Matrix4(), W = new T.Object3D(), zero = new T.Matrix4().makeScale(0, 0, 0); for (const m of [all, wings]) { m.frustumCulled = false; m.name = 'birds'; }
    const flock = Array.from({ length: n }, (_, i) => { const s = S0 + (i % 5) * 4.4 + q() * 3, d = (i / 5 | 0) * 5.2 - 5.2 + (q() - .5) * 3.4, p = track.place(s, d), c = track.at(s); return { s, p, d, a: c.a, mid: S0 + 16 - s, phase: q() * TAU, pace: (.75 + q() * .4) * (i % 2 ? 1 : -1), far: 12 + q() * 9, high: 6.5 + q() * 6, turn: q() * TAU, side: d > 0 ? 1 : -1, wait: q() * 12, size: 1.05 + q() * .3, up: 5.4 + q() * 2.2, out: 1.6 + q() * 1.4, on: 6.5 + q() * 4, beat: 15 + q() * 5, from: null }; });
    w.tick((t, live) => {
      const race = live?.race, S = race ? race.track.length / L : 1, gaps = (race?.karts ?? []).filter(k => !k.lane && k.finished === null || k.human).map(k => { const g = ((S0 + 10 - k.s / S) % L + L * 1.5) % L - L / 2; return g; }), near = gaps.some(g => g > -30 && g < 150);
      flock.forEach((b, i) => {
        if (b.from === null && race?.karts.some(k => { if (k.lane) return false; const g = ((b.s - k.s / S) % L + L) % L; return g < 27 + b.wait && k.v > 3; })) b.from = t; if (b.from !== null && t - b.from > 9 && !near) b.from = null;
        const u = b.from === null ? 0 : t - b.from, gone = u > 8.5; if (gone) { all.setMatrixAt(i, zero); wings.setMatrixAt(i * 2, zero); wings.setMatrixAt(i * 2 + 1, zero); return; }
        const f = Math.min(1, u * 2.4), peck = u ? 0 : Math.max(0, Math.sin(t * (w.calm ? .7 : 1.5) + b.wait * 3)) ** 3, g = smooth(u, .2, 2.4), q = b.phase + u * b.pace, along = mix(b.on * u * f, b.mid + Math.cos(q) * b.far, g), side = mix(b.side * b.out * u * f, Math.sin(q) * b.out * 3 - b.d, g), rise = mix((b.up * u + 1.1 * u * u) * f, b.high + Math.sin(q * 2.3) * .9 + 3.4 * Math.max(0, u - 6) ** 2, g), X = Math.cos(b.a), Z = Math.sin(b.a), da = -Math.sin(q) * b.pace * b.far, ds = Math.cos(q) * b.pace * b.out * 3, face = u ? b.a + mix(b.side * .5, Math.atan2(ds, da), g) : b.turn;
        o.position.set(b.p.x + Z * along + X * side, b.p.y + rise, b.p.z - X * along + Z * side); o.rotation.set(u ? .35 * f : -peck * .62, -face, 0, 'YXZ'); o.scale.setScalar(b.size * (1 - smooth(u, 7.6, 8.5))); o.updateMatrix(); all.setMatrixAt(i, o.matrix);
        for (const k of [0, 1]) { const s = k ? -1 : 1, flap = u ? Math.sin(u * b.beat * (w.calm ? .5 : 1) + 1.4) * .95 + .25 : 0; W.position.set(s * (u ? .3 : .4), u ? .98 : .92, u ? -.12 : -.3); W.rotation.set(u ? 0 : -.12, u ? 0 : -s * 1.42, s * (u ? flap : -.3), 'YXZ'); W.scale.set(s, 1, 1); W.updateMatrix(); wings.setMatrixAt(i * 2 + k, M.multiplyMatrices(o.matrix, W.matrix)); } });
      all.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true; });
  }

  /* сумерки: гирлянды через дорогу, грибы в бревне, пыль от прыжка, светлячки */
  function night() {
    const poles = new Shape().add(cyl(.42, .32, 13.6, 8), ['#6e5434', '#b8935e'], { at: [0, -.8, 0] }).add(ball(.55, 8, 6), YELLOW, { at: [0, 12.9, 0] }), P = edge + 2.6, wire = new Shape();
    for (const f of STRINGS) { const s = f * L, c = track.at(s), turn = -c.a; for (const k of [-1, 1]) { const q = track.place(s, k * P); land.put(poles, { x: q.x, y: h(q.x, q.z), z: q.z }); claim(q.x, q.z, 1); }
      const at = t => { const q = track.place(s, t * P), y0 = mix(h(...[-1, 1].map(k => track.place(s, k * P)).map(p => [p.x, p.z])[0]), h(...[-1, 1].map(k => track.place(s, k * P)).map(p => [p.x, p.z])[1]), (t + 1) / 2); return [q.x, Math.max(y0 + 12.2 - 2.3 * (1 - t * t), c.y + 9.4), q.z]; };
      for (let i = 0; i < 14; i++) { const a = at(i / 7 - 1), b = at((i + 1) / 7 - 1); rod(wire, a, b, .07, '#3a3228'); const m = at((i + .5) / 7 - 1); lamp(m[0], m[1] - .55, m[2], { on: .06 + (i * 5 % 14) * .035, size: 4.6, bulb: .3, c: ['#ffb14a', '#ffd76a', '#ff8a4a'][i % 3] }); } }
    land.put(wire, {});
    // Внутри бревна по стенкам светятся грибы
    const cap = new Shape().add(lathe([[.16, 0], [.12, .7], [.1, .9]], 7), '#d9ead0').add(lathe([[0, .8], [.72, .7], [.78, .86], [.5, 1.2], [0, 1.36]], 10), ['#2f8f86', '#7af0d0']), caps = new Shape();
    for (const q of track.tubes.filter(q => q.fold === 1)) for (let s = q.s + CAPS.first, i = 0; s < q.s + q.len - 24; s += CAPS.seat, i++) { const k = i % 2 ? 1 : -1, d = track.lim(s) * CAPS.cap(i); if (track.tube(s) < .9) continue; const p = track.place(s, d, 0), t = track.place(s, d, 1.2); const n = norm(t.x - p.x, t.y - p.y, t.z - p.z), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...n)), 'YXZ');
      for (let j = 0; j < 3; j++) { const z = track.place(s + (j - 1) * .8, d + (j % 2) * .7 * k, 0); caps.shape(cap, { at: [z.x, z.y, z.z], turn: [e.x, e.y, e.z], size: [1, .7, .5][(i + j) % 3] }); } lamp(t.x, t.y, t.z, { on: -.4, size: 3.4, c: '#4affc8', bulb: 0 }); }
    if (caps.i.length) w.own(new T.Mesh(caps.geometry(), new T.MeshBasicMaterial({ vertexColors: true }))).name = 'glow';
    // Солнце сквозь щели: косые лучи поперёк бревна
    const rays = []; for (const q of track.tubes.filter(q => q.fold === 1)) for (const f of [.4, .5, .6]) { const s = q.s + q.len * f, a = track.place(s - 4, -track.lim(s) * .62, .2), b = track.place(s + 3, track.lim(s) * .2, .2); rays.push(w.own(beam([a.x, a.y, a.z], [b.x, b.y, b.z], [.5, 1.7], '#ffc27a', .5))); }
    // Пыль там, где приземлился курьер
    const puff = [-1, 1].map(k => w.own(jets([{ at: [k * LEAP.x, h(k * LEAP.x, LEAP.z) + .6, LEAP.z], dir: [k * 5, 3.4, 0], spread: 5.5, n: 60, wide: 2.4 }], w.air, { fall: 2.6, life: 1.7, size: [1.4, 4.6], colors: ['#e8c48c', '#c9a26e'], power: .6, soft: true })));
    const n = lamps.length, bulbs = new T.InstancedMesh(ball(1, 7, 5), new T.MeshBasicMaterial({}), n), o = new T.Object3D(), tone = new T.Color(), glass = C('#e6cf9c'); lamps.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.scale.setScalar(l.bulb || .001); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); bulbs.setColorAt(i, glass); }); bulbs.name = 'bulbs'; bulbs.computeBoundingSphere();
    // Ореол вокруг каждой лампочки: у каждой свой миг, когда зажглась
    const g = new T.BufferGeometry(), put = (k, v, s) => g.setAttribute(k, new T.Float32BufferAttribute(v, s)); put('position', lamps.flatMap(l => [l.x, l.y, l.z]), 3); put('tint', lamps.flatMap(l => { const c = C(l.c); return [c.r, c.g, c.b]; }), 3); put('own', lamps.flatMap((l, i) => [l.size, l.on, i * 2.4 % 6.3]), 3);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time_: w.air.u.time_, dusk: w.dusk, tall: { value: 540 } },
      vertexShader: 'attribute vec3 tint,own;uniform float time_,dusk,tall;varying vec4 c;void main(){vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;float big=length(modelMatrix[0].xyz),on=smoothstep(own.y,own.y+.1,dusk)*(.88+.12*sin(time_*2.1+own.z));gl_PointSize=clamp(own.x*big*projectionMatrix[1][1]*tall/max(.1,-e.z),2.,220.);c=vec4(tint,on*smoothstep(3.,14.,-e.z)*smoothstep(620.,200.,-e.z));if(on<.01)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord*2.-1.),k=pow(max(0.,1.-r),2.4)*.75+smoothstep(.2,.05,r)*.9;if(k*c.a<.01)discard;gl_FragColor=vec4(c.rgb+smoothstep(.16,.0,r)*.5,k*c.a);\n#include <colorspace_fragment>\n}' }), view = new T.Vector4();
    const halo = w.own(new T.Points(g, m)); halo.name = 'halo'; halo.renderOrder = 6; halo.frustumCulled = false; halo.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(view).w * .5; m.uniformsNeedUpdate = true; };
    let last = -1, flies = null; w.own(bulbs, t => { const k = w.dusk.value;
      if (Math.abs(k - last) > .004) { last = k; lamps.forEach((l, i) => bulbs.setColorAt(i, tone.copy(glass).multiplyScalar(1 - k * .6).lerp(C(l.c).clone().lerp(C('#ffffff'), .45), smooth(k, l.on, l.on + .1)))); bulbs.instanceColor.needsUpdate = true; for (const r of rays) { r.material.uniforms.power.value = .5 * (1 - smooth(k, .2, .9)); r.visible = k < .9; } }
      flies ??= w.group.children.find(q => q.name === 'drift' && q.material.blending === T.AdditiveBlending); if (flies) { flies.material.uniforms.power.value = smooth(k, .3, .95) * (.75 + .25 * Math.sin(t * 1.3)); flies.visible = k > .3; }
      puff.forEach((p, i) => { const age = t - w.leapt.at, on = Math.sign(w.leapt.x) === (i ? 1 : -1) && age < 1.6; p.visible = on; p.material.uniforms.power.value = on ? .6 * smooth(1.6 - age, 0, 1.2) : 0; }); });
  }

  /* листва: вся зелень клетки одной сеткой, что за спиной камеры, не рисуется. И всему миру одно число, сколько уже стемнело */
  function foliage() {
    const leaf = leafy(w), cells = new Map(), cell = 190; for (const tree of kinds) for (const o of tree.list) { const key = `${Math.floor((o[0] - X0) / cell)} ${Math.floor((o[2] - Z0) / cell)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push([tree.leaves, o]); }
    for (const list of cells.values()) {
      let v = 0, n = 0; for (const [q] of list) { v += q.p.length / 3; n += q.i.length; } const p = new Float32Array(v * 3), N = new Float32Array(v * 3), u = new Float32Array(v * 2), c = new Float32Array(v * 3), s = new Float32Array(v), ind = new Uint32Array(n); let a = 0, b = 0;
      for (const [q, [x, y, z, turn, size]] of list) { const C1 = Math.cos(turn), S1 = Math.sin(turn), m = q.p.length / 3; for (let i = 0; i < m; i++) { const j = i * 3, k = (a + i) * 3, X = q.p[j] * size, Z = q.p[j + 2] * size, U = q.n[j], W = q.n[j + 2]; p[k] = x + X * C1 + Z * S1; p[k + 1] = y + q.p[j + 1] * size; p[k + 2] = z - X * S1 + Z * C1; N[k] = U * C1 + W * S1; N[k + 1] = q.n[j + 1]; N[k + 2] = W * C1 - U * S1; c[k] = q.c[j]; c[k + 1] = q.c[j + 1]; c[k + 2] = q.c[j + 2]; u[(a + i) * 2] = q.u[i * 2]; u[(a + i) * 2 + 1] = q.u[i * 2 + 1]; s[a + i] = q.s[i] * size; } for (let i = 0; i < q.i.length; i++) ind[b + i] = q.i[i] + a; a += m; b += q.i.length; }
      const g = new T.BufferGeometry(); for (const [k, v, n] of [['position', p, 3], ['normal', N, 3], ['uv', u, 2], ['color', c, 3], ['sway', s, 1]]) g.setAttribute(k, new T.BufferAttribute(v, n)); g.setIndex(new T.BufferAttribute(ind, 1)); const mesh = w.own(new T.Mesh(g, leaf)); mesh.name = 'thing'; mesh.matrixAutoUpdate = false; mesh.renderOrder = .5;
    }
    let done = false; w.tick(() => { if (done) return; done = true; const seen = new Set(), day = { value: 1 }; w.tick(() => { day.value = 1 - .45 * w.dusk.value; }); w.group.traverse(q => { const m = q.material; if (!m || seen.has(m)) return; seen.add(m);
      if (m.isMeshLambertMaterial && m.onBeforeCompile.length) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, gl) => { was(s, gl); s.uniforms.dusk_ = w.dusk; s.fragmentShader = `uniform float dusk_;\n${s.fragmentShader}`; }; }
      if (m.isShaderMaterial && q.name === 'tube') { Object.assign(m.uniforms, { eSun: ENV.eSun, day_: day, runs_: runs }); m.fragmentShader = `uniform vec3 eSun,runs_[8];uniform float day_;\n${m.fragmentShader}`; } }); });
    const runs = { value: Array.from({ length: 8 }, () => new T.Vector3()) }, pipe = track.tubes.find(q => q.fold === 1); w.tick((t, live) => { const S = live?.race ? live.race.track.length / L : 1; runs.value.forEach((v, i) => { const k = live?.race?.karts[i], s = k ? k.s / S % L - pipe.s : -99; k && !k.lane && s > -30 && s < pipe.len + 4 ? v.set(s, k.d / S / track.lim(k.s / S % L), clamp(k.v / 40)) : v.set(0, 0, 0); }); });
  }
}
