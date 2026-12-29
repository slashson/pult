// «Квартира DiMos»: улица за окнами в новогоднюю ночь. Снежная крыша на севере: вылетаем из окна кухни, огибаем снеговика и влетаем в окно студии.
// Терраса на юге: из балконной двери мимо ёлки и костра в окно второй спальни. Город, небо и салют вокруг рисует heaven() из dimos-light.js.
// Всё в метрах квартиры, как в dimos-rooms.js.
import { T, PI, TAU, blend, mix, smooth, noise, paved, ribbon, cyl, ring } from './world-kit.js';
import { jets } from './light.js';
import { M, X0, Y0, FLOOR, HIGH, EDGE, ROOF, YARD, WHITE, INK, MATT, CLOTH, GLOSS, METAL, outside, toy, shady, wall, gift, gnome, food } from './dimos-kit.js';
import { casement, wreath } from './dimos-rooms.js';

const rnd = i => { const v = Math.sin(i * 91.7 + 5.3) * 43758.5; return v - Math.floor(v); };
const SNOW = ['#8fa6de', '#ffffff'], PLASTER = '#e6d6bf', STONE = '#a8988a', WOOD = ['#6a4428', '#b98452'], IRON = ['#141318', '#3c3a44'], WARM = '#ffc56e';
const STEP = 4.14; // восточнее фасад выступает: кухня на север, спальня на юг
const face = (x, south) => south ? (x < STEP ? 11.72 : 13.27) : (x < STEP ? -.12 : -.62); // где снаружи стена дома
// Что стоит у самой дороги: мелочь туда не кладём
export const TAKEN = [[1.7, -1.95, 2.05, -1.6], [.64, -2.42, .98, -2.06], [2.4, -4.7, 2.85, -4.2], [5.5, 14.68, 5.86, 15.0], [4.85, 13.76, 5.18, 14.1], [-.3, 14.6, 1.3, 16.2], [2.55, 13.05, 3.35, 13.85]];

/* ---------- снег ---------- */
// Сетка высот: под дорогой ровно, дальше сугробы, у стен намело. Поверх дороги накатанная колея
function snow(w, lay, room, { x0, x1, z0, z1, level }) {
  const { track } = w, e = EDGE / M, south = room === 6, road = [], runs = []; let on = null;
  for (let s = 0; s < track.length; s++) { const p = track.at(s, {}), x = p.x / M + X0, z = p.z / M + Y0, out = outside(x, z) && z > 6 === south, flat = out && paved(track, s); if (out) road.push([x, z, flat ? (p.y - FLOOR) / M : level]); if (flat) { if (!on) runs.push(on = []); on.push(s); } else on = null; }
  const nx = Math.round((x1 - x0) / .07), nz = Math.round((z1 - z0) / .07), p = [], uv = [], c = [], id = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); let d = 9, h = level; for (const [a, b, y] of road) { const q = Math.hypot(x - a, z - b); if (q < d) { d = q; h = y; } }
    const near = Math.min(south ? z - face(x, 1) : face(x, 0) - z, x - x0, x1 - x, south ? z1 - z : z - z0), n = noise(x * 1.9 + 7, z * 1.9 + 3), up = smooth(d, e + .14, e + .62) * (.02 + .1 * n * n + .024 * noise(x * 6.3, z * 6.3 + 9) + .13 * smooth(near, .45, 0));
    const y = mix(h, level, smooth(d, .8, 1.7)) - .012 * (1 - smooth(d, e - .03, e + .1)) + up, t = .8 + .2 * smooth(up, 0, .09) - .22 * smooth(near, .16, -.04); p.push(x * M, y * M, z * M); uv.push(x / .62, z / .62); c.push(t * .94, t * .97, t);
    if (i && j) { const a = x - .035, b = z - .035; if (south ? b < face(a, 1) - .03 : b > face(a, 0) + .03) continue; const k = j * (nx + 1) + i, q = k - nx - 1; id.push(q - 1, k - 1, q, k - 1, k, q); }
  }
  const g = new T.BufferGeometry(); for (const [k, q, n] of [['position', p, 3], ['uv', uv, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(q, n)); g.setIndex(id); g.computeVertexNormals(); lay('snow', g, room);
  const wide = EDGE + 3, cross = [[-wide, -.5], [-EDGE - 1.2, -.04], [-EDGE + 1, 0], [0, 0], [EDGE - 1, 0], [EDGE + 1.2, -.04], [wide, -.5]].map(([d, up]) => ({ d, up, u: (d + wide) / wide / 2, c: new T.Color(.94, .97, 1) }));
  for (const run of runs) if (run.length > 6) lay('trail', ribbon(track, run, cross, { tile: wide * 2, lift: .03 }).translate(X0 * M, -FLOOR, Y0 * M), room);
}
// Снегопад: хлопья живут в коробке вокруг камеры, в доме их нет
function flakes(w) {
  const n = 1300, p = [], own = []; for (let i = 0; i < n; i++) { p.push(rnd(i) * 3.2, rnd(i + 700) * 3.2, rnd(i + 1900) * 3.2); own.push(.006 + .011 * rnd(i * 3) ** 2, rnd(i * 5) * 6.28, .16 + .16 * rnd(i * 7)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 3)); const f = v => Number(v).toFixed(4);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time_: w.air.u.time_, tall: { value: 540 } }, vertexShader: `attribute vec3 own;uniform float time_,tall;varying float k;
      void main(){vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)},q=position;q.y-=time_*own.z;q.x+=time_*.07+.07*sin(time_*.8+own.y);q.z+=.07*cos(time_*.6+own.y*2.);q=eye+(fract((q-eye)/3.2+.5)-.5)*3.2;
        float house=step(-.1,q.x)*step(q.x,8.7)*step(q.x<${f(STEP)}?-.14:-.64,q.z)*step(q.z,q.x<${f(STEP)}?11.74:13.29);vec4 e=viewMatrix*modelMatrix*vec4(q*${f(M)},1.);float far=-e.z/length(modelMatrix[0].xyz);gl_Position=house>.5||q.y<.22?vec4(2.,2.,2.,1.):projectionMatrix*e;
        float s=own.x*${f(M)}*projectionMatrix[1][1]*tall/max(.3,far);gl_PointSize=clamp(s,1.5,26.);k=min(1.,s/1.5)*smoothstep(3.,9.,far)*smoothstep(48.,30.,far);}`,
    fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord*2.-1.),a=smoothstep(1.,.25,r)*k*.85;if(a<.02)discard;gl_FragColor=vec4(vec3(.86,.91,1.),a);}' });
  const o = new T.Points(g, m), v = new T.Vector4(); o.name = 'drift'; o.frustumCulled = false; o.renderOrder = 6; o.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(v).w * .5; m.uniformsNeedUpdate = true; }; return o;
}

/* ---------- дом снаружи ---------- */
// Проём в фасаде: откосы на толщину стены и наличник. f: плоскость фасада, inner: внутренней стены, way: куда смотрит фасад по z, bare: подоконник без снега от и до
function opening(o, lit, glow, f, inner, way, [x0, x1, y0, y1], bare = null, door = false) {
  const [a, b] = [Math.min(f, inner), Math.max(f, inner)], t = .08, out = (p, q, y, h, deep = .02, c = WHITE) => o.box(p, Math.min(f, f + way * deep), q, Math.max(f, f + way * deep), y, h, c);
  o.of(MATT).box(x0 - .02, a, x0, b, y0, y1, WHITE).box(x1, a, x1 + .02, b, y0, y1, WHITE).box(x0 - .02, a, x1 + .02, b, y1, y1 + .02, WHITE); out(x0 - t, x0, y0, y1 + t); out(x1, x1 + t, y0, y1 + t); out(x0, x1, y1, y1 + t);
  if (!door) { out(x0 - .1, x1 + .1, y0 - .05, y0 - .004, .09, ['#8d8078', '#c9bdb2']); o.of(CLOTH); for (let x = x0 - .06, i = 0; x < x1; x += .17, i++) if (!bare || x > bare[1] || x + .17 < bare[0]) o.ball(x + .08, y0, f + way * .045, .1, SNOW, [1.1, .34 + .1 * rnd(i + x0), .5], 9); }
  // гирлянда по наличнику
  const line = [[x0 - t / 2, y0 + .04], [x0 - t / 2, y1 + t / 2], [x1 + t / 2, y1 + t / 2], [x1 + t / 2, y0 + .04]]; let k = 1; o.of(MATT); for (let i = 0; i < 3; i++) { const [p, q] = line[i], [u, v] = line[i + 1], n = Math.round(Math.hypot(u - p, v - q) / .105); o.rod([p, q, f + way * .03], [u, v, f + way * .03], .003, '#2c3a2c', 3); for (let j = 0; j < n; j++) glow.push([mix(p, u, j / n), mix(q, v, j / n), f + way * .036, .15, WARM, k += 5]); }
}
// Стена дома: над окнами карниз со снегом, сосульки, гирлянда под карнизом
function facade(o, glow, south, x0, x1, holes) {
  const f = face((x0 + x1) / 2, south), way = south ? 1 : -1, z = d => f + way * d, slab = (p, q, d0, d1, y0, y1, c) => o.box(p, Math.min(z(d0), z(d1)), q, Math.max(z(d0), z(d1)), y0, y1, c); o.of(MATT); wall(o, south ? 'n' : 's', f, x0, x1, PLASTER, holes);
  slab(x0, x1, -.02, 0, HIGH, 2.86, PLASTER); slab(x0 - .04, x1 + .04, 0, .1, 2.78, 2.83, WHITE); slab(x0 - .08, x1 + .08, 0, .2, 2.83, 2.88, WHITE); o.of(CLOTH); for (let x = x0, i = 0; x < x1; x += .42, i++) o.ball(x + .2, 2.9, z(.1), .27, SNOW, [1.05, .42 + .16 * rnd(i + x0 * 3), .62], 11);
  o.of(GLOSS); for (let x = x0 + .05, i = 0; x < x1; x += .07 + .16 * rnd(i++ + 40)) { const l = .06 + .24 * rnd(i * 3 + x0) ** 2; o.cyl(x, z(.19), .0008, 2.84 - l, 2.84, ['#ffffff', '#b4d4ff'], .008 + l * .035, 5); }
  o.of(MATT).rod([x0, 2.75, z(.11)], [x1, 2.75, z(.11)], .004, '#26321f', 3); for (let x = x0 + .06, i = 1; x < x1; x += .13, i += 5) glow.push([x, 2.735, z(.115), .17, WARM, i]);
}
// Лампы на проводе от столба к столбу: провод провисает, по лампам бежит волна
function string(o, lit, glow, a, b, sag = .24) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .23)), at = t => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]; o.of(MATT).wire(Array.from({ length: 9 }, (_, i) => at(i / 8)), .0036, '#17161b', 24, 4);
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); o.cyl(x, z, .01, y - .022, y + .006, '#17161b', .008, 6); lit.ball(x, y - .04, z, .02, '#ffdf9c', 1.15, 8); glow.push([x, y - .04, z, .3, WARM, 1 + i * 6]); }
}
// Столб для ламп: снежная шапка сверху
const pole = (o, x, z, low, high) => o.of(MATT).cyl(x, z, .026, low, high, ['#4a3222', '#8a6242'], .022, 9).of(CLOTH).ball(x, high + .01, z, .045, SNOW, .7, 9);
// Кирпичный парапет с пухлой снежной шапкой, вдоль x или вдоль z
function parapet(o, x0, z0, x1, z1, low, high) {
  const along = x1 - x0 > z1 - z0, long = along ? x1 - x0 : z1 - z0, t = .07, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; o.of(MATT); along ? o.box(x0, mz - t, x1, mz + t, low - .3, high, ['#6d5f58', STONE]) : o.box(mx - t, z0, mx + t, z1, low - .3, high, ['#6d5f58', STONE]);
  o.of(CLOTH); const n = Math.round(long / .34); for (let i = 0; i < n; i++) { const q = (i + .5) / n, l = long / n; o.ball(along ? mix(x0, x1, q) : mx, high + .008, along ? mz : mix(z0, z1, q), .12, SNOW, along ? [l / .12 * .72, .48 + .22 * rnd(i + long), 1] : [1, .48 + .22 * rnd(i + long), l / .12 * .72], 8); }
}
// Фонарь со свечой
const lantern = (s = 1) => toy(o => { const h = .24 * s, r = .062 * s; o.of(METAL).box(-r, -r, r, r, 0, .02 * s, IRON).box(-r, -r, r, r, h, h + .014 * s, IRON).put(cyl(r * 1.25 * M, .012 * s * M, .07 * s * M, 4), IRON, 0, h + .012 * s, 0, [0, PI / 4, 0]).put(ring(.026 * s * M, .005 * s * M, 5, 14), IRON, 0, h + .1 * s, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) o.box(x * r - .006, z * r - .006, x * r + .006, z * r + .006, .02 * s, h, IRON); o.of(MATT).cyl(0, 0, .026 * s, .02 * s, .13 * s, ['#e8d8b8', '#fff8e4'], .025 * s, 12); });
function lamp(o, lit, glow, x, y, z, s = 1, turn = .4) { o.add(lantern(s), x, z, turn, y).of(CLOTH).ball(x, y + .3 * s, z, .06 * s, SNOW, .5, 8); lit.ball(x, y + .155 * s, z, .015 * s, '#ffe08a', 1.8, 8); glow.push([x, y + .16 * s, z, .75 * s, '#ffb45a']); }
// Снеговик: угольки, морковка, шарф, цилиндр в снегу, руки-ветки
const snowman = (scarf, hat = ['#101016', '#34343e']) => toy(o => {
  o.of(CLOTH).ball(0, .22, 0, .28, SNOW, .88, 26).ball(0, .575, 0, .2, SNOW, .95, 24).ball(0, .85, 0, .148, SNOW, 1, 22).put(ring(.118 * M, .036 * M, 10, 28), shady(scarf), 0, .722, 0, [PI / 2, 0, 0], [1, 1, 1.1]).soft(.02, .13, .1, .175, .44, .72, shady(scarf), .016, [-.2, 0, .14]); for (let i = 0; i < 4; i++) o.box(.075 + i * .019, .176, .084 + i * .019, .182, .405, .44, scarf);
  o.of(GLOSS).cyl(0, -.01, .155, .945, .962, hat, .155, 26).cyl(0, -.01, .102, .962, 1.13, hat, .108, 26).of(CLOTH).cyl(0, -.01, .1055, .968, 1.0, shady(scarf), .106, 26).ball(0, 1.132, -.01, .1, SNOW, .36, 14).put(cyl(.024 * M, .002 * M, .18 * M, 10), ['#c8480c', '#ffa04a'], 0, .845, .135, [PI / 2 - .06, 0, 0]);
  o.of(GLOSS); for (const k of [-1, 1]) o.ball(k * .052, .892, .13, .017, INK, 1.1, 9); for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 1.3; o.ball(Math.sin(a) * .07, .795 - Math.cos(a) * .012 + Math.abs(i - 2) * .011, .137 - Math.abs(i - 2) * .006, .0095, INK, 1, 7); } for (let i = 0; i < 3; i++) o.ball(0, .66 - i * .085, .182 + i * .012, .017, INK, 1, 8);
  o.of(CLOTH); for (const k of [-1, 1]) { const a = [k * .17, .6, .02], b = [k * .43, k > 0 ? .83 : .5, .08], q = t => a.map((v, i) => mix(v, b[i], t)); o.rod(a, b, .011, '#4a3020', 6); for (const [t, x, y] of [[.72, .06, .07], [.8, .09, -.01], [1, .05, .05], [1, .06, -.03]]) { const [p, h, z] = q(t); o.rod([p, h, z], [p + k * x, h + y, z + .02], .006, '#4a3020', 5); } }
});
// Батарея салюта: коробка с трубками, из середины бьёт фонтан искр
const battery = c => toy(o => { o.of(MATT).box(-.1, -.1, .1, .1, 0, .15, shady(c)).box(-.101, -.101, .101, .101, .05, .062, '#ffd76a').box(-.101, -.101, .101, .101, .1, .108, '#ffd76a'); for (let i = 0; i < 9; i++) o.cyl((i % 3 - 1) * .062, ((i / 3 | 0) - 1) * .062, .026, .14, .172, ['#4a4038', '#c8b49a'], .026, 10).cyl((i % 3 - 1) * .062, ((i / 3 | 0) - 1) * .062, .019, .1722, .173, '#0c0a0c', .019, 10); });
const fountains = (place, w, list) => place(jets(list.map(([x, y, z]) => ({ at: [x * M, y * M, z * M], dir: [0, 25, 0], spread: 3.6, n: 260, wide: .35 })), w.air, { fall: 20, life: 2.1, size: [.8, .3], colors: ['#ffeaa6', '#ff6a14'], add: true, power: 1, far: 520 }));
export const bubbly = food('bubbly').solid; // шампанское

/* ---------- крыша ---------- */
// Цифры года: неоновые трубки на раме, по ним бегут огоньки
const DIGIT = { 2: [[.01, .74], [.05, .9], [.18, .99], [.36, .99], [.5, .88], [.53, .7], [.44, .5], [.25, .27], [.03, .03], [.05, 0], [.3, 0], [.55, 0]], 0: [[.28, 1], [.1, .92], [.01, .7], [.01, .3], [.1, .08], [.28, 0], [.46, .08], [.55, .3], [.55, .7], [.46, .92]], 7: [[0, 1], [.27, 1], [.53, 1], [.55, .97], [.42, .62], [.3, .3], [.22, 0]] };
function year(o, lit, glow, X, Y, Z, s) {
  const wide = .72 * s; let k = 1; o.of(METAL); for (const y of [.06, .98]) o.rod([X - wide * 2.02, Y + y * s, Z - .05], [X + wide * 2.02, Y + y * s, Z - .05], .015, IRON, 6); for (const x of [-2, -1, 0, 1, 2]) o.rod([X + x * wide, ROOF - .05, Z - .05], [X + x * wide, Y + 1.02 * s, Z - .05], .017, IRON, 6);
  [2, 0, 2, 7].forEach((n, i) => { const x = X + (i - 2) * wide + .085 * s, line = DIGIT[n].map(([a, b]) => [x + a * s, Y + b * s, Z]), shut = n === 0; lit.wire(line, .024 * s, '#ffd384', 70, 9, shut); o.of(GLOSS).wire(line.map(([a, b, c]) => [a, b, c - .03]), .04 * s, ['#2a1c2c', '#4a3348'], 60, 8, shut);
    const at = new T.CatmullRomCurve3(line.map(q => new T.Vector3(...q)), shut).getSpacedPoints(20); for (const q of at.slice(0, 20)) glow.push([q.x, q.y, Z + .03, .22, '#ffd89a', k += 4]); glow.push([x + .28 * s, Y + .5 * s, Z + .05, 1.5 * s, '#ff9a3c']); });
}
export function roof({ o, lit, glass, glow, beams, w, place, lay }) {
  const Y = ROOF, box = { x0: -.9, x1: 8.6, z0: -4.9, z1: -.05, level: Y }; snow(w, lay, 5, box); place(flakes(w));
  facade(o, glow, 0, -.9, STEP, [[.5, 3.2, .54, 2.3]]); facade(o, glow, 0, STEP, 8.6, [[5.15, 6.2, .6, 2.2]]); o.of(MATT); wall(o, 'e', STEP, -.62, -.12, PLASTER); o.box(STEP, -.62, STEP + .02, -.12, HIGH, 2.86, PLASTER);
  opening(o, lit, glow, -.12, .06, -1, [.5, 3.2, .54, 2.3], [.3, 1.9]); opening(o, lit, glow, -.62, -.5, -1, [5.15, 6.2, .6, 2.2], [5, 6.4]); casement(o, glass, .5, -.17, 1.34, .56, 2.28, PI - .14); beams.push([[5.68, 1.5, -.55], [5.68, .4, -3.1], [.5, 1.1], '#ffe2b4', .12], [[1.7, 1.5, -.05], [1.9, .4, -2.4], [.6, 1.2], '#cfe0ff', .1]);
  parapet(o, -.97, -4.97, 8.67, -4.83, Y, Y + .3); parapet(o, -.97, -4.9, -.83, -.12, Y, Y + .3); parapet(o, 8.53, -4.9, 8.67, -.62, Y, Y + .3);
  year(o, lit, glow, 5.7, .78, -4.62, 1.02);
  // столбы и лампы над крышей
  const posts = [[-.72, -4.68], [1.7, -4.72], [3.95, -4.72], [7.5, -4.72]]; for (const [x, z] of posts) pole(o, x, z, Y - .05, 1.95); for (const [a, b] of [[[.1, 2.66, -.24], 0], [[2.2, 2.66, -.24], 1], [[4.0, 2.66, -.24], 2], [[7.6, 2.66, -.74], 3]]) string(o, lit, glow, a, [posts[b][0], 1.9, posts[b][1]], .42); string(o, lit, glow, [-.72, 1.9, -4.68], [1.7, 1.9, -4.72]); string(o, lit, glow, [1.7, 1.9, -4.72], [3.95, 1.9, -4.72]);
  // снеговик в середине петли, в руке бенгальский огонь
  { const X = 3.45, Z = -1.85, a = 2.62, hand = [X + Math.cos(a) * .5 + Math.sin(a) * .1, Y + .93, Z - Math.sin(a) * .5 + Math.cos(a) * .1]; o.add(snowman('#c8303c'), X, Z, a, Y - .02, 1.12).of(METAL).rod([hand[0], hand[1] - .1, hand[2]], [hand[0] + .02, hand[1] + .1, hand[2]], .004, '#c8ccd6', 5); glow.push([hand[0] + .02, hand[1] + .11, hand[2], .6, '#fff0c0']);
    place(jets([{ at: [(hand[0] + .02) * M, (hand[1] + .11) * M, hand[2] * M], dir: [0, 1.5, 0], spread: 9, n: 60, wide: .1 }], w.air, { fall: 7, life: .5, size: [.2, .08], colors: ['#ffffff', '#ffc45a'], add: true, power: .95, far: 260 })); }
  // труба с дымом, тарелка, вытяжка
  { const X = -.3, Z = -3.75, r = .25; o.of(CLOTH); for (let j = 0; j < 15; j++) for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) { const u = (i + (j + k) % 2 * .5) / 2 * r * 2 - r + r * .25, c = ['#8a3c2c', '#a14c36', '#7a3428', '#94503c'][(i * 3 + j * 5 + k) % 4], v = Math.min(r, u + r * .5 - .012); if (v - u + r * .5 < .05) continue; const [p, q] = [Math.max(-r, u - r * .5), v]; k % 2 ? o.box(X + (k > 1 ? 1 : -1) * r - .02, Z + p, X + (k > 1 ? 1 : -1) * r + .02, Z + q, Y - .05 + j * .082, Y + .021 + j * .082, c) : o.box(X + p, Z + (k > 1 ? 1 : -1) * r - .02, X + q, Z + (k > 1 ? 1 : -1) * r + .02, Y - .05 + j * .082, Y + .021 + j * .082, c); }
    o.of(MATT).box(X - r, Z - r, X + r, Z + r, Y - .1, Y + 1.16, '#4a3a36').box(X - r - .06, Z - r - .06, X + r + .06, Z + r + .06, Y + 1.16, Y + 1.24, STONE).of(CLOTH).ball(X, Y + 1.24, Z, r * 1.25, SNOW, [1, .3, 1], 14).of(MATT).cyl(X, Z, .1, Y + 1.2, Y + 1.46, ['#5a3226', '#a8604a'], .085, 14).cyl(X, Z, .07, Y + 1.46, Y + 1.462, '#0c0808', .07, 12);
    place(jets([{ at: [X * M, (Y + 1.5) * M, Z * M], dir: [2.2, 5.2, .8], spread: 1.1, n: 34, wide: 1.4 }], w.air, { fall: -.7, life: 5, size: [4, 15], colors: ['#8e99c4', '#39436c'], power: .2, soft: true, far: 520 })); }
  { const X = .62, Z = -4.5; o.of(METAL).rod([X, Y, Z], [X, 1.12, Z], .018, '#a8acb8', 8).spin([[0, 0], [.1, .012], [.2, .05], [.27, .1], [.262, .108], [.19, .062], [.1, .024], [0, .012]], 0, 0, 0, ['#9aa0b0', '#e8ecf6'], 26); }
  // снежная крепость у выхода из кухни, флажок и запас снежков
  { const X = 7.35, Z = -2.7; o.of(CLOTH); for (let j = 0; j < 3; j++) for (let i = 0; i < 7 - (j > 1 ? 2 : 0); i++) { const a = PI * .5 + (i + (j % 2) * .5 + (j > 1 ? 1 : 0)) / 7 * PI * 1.05, x = X + Math.cos(a) * .72, z = Z + Math.sin(a) * .72; o.soft(x - .1, z - .15, x + .1, z + .15, Y + j * .155 - .03, Y + .15 + j * .155 - .03, SNOW, .032, [0, -a, 0]); } for (let i = 0; i < 14; i++) { const j = i < 9 ? 0 : i < 13 ? 1 : 2, n = i < 9 ? i : i < 13 ? i - 9 : 0, s = [3, 2, 1][j]; o.ball(X + .02 + (n % s - (s - 1) / 2) * .115, Y + .05 + j * .09, Z + ((n / s | 0) - (s - 1) / 2) * .115, .06, SNOW, 1, 12); }
    o.of(MATT).rod([X - .7, Y, Z + .1], [X - .7, Y + 1.02, Z + .1], .011, WOOD, 6).flat([[0, 0], [.36, .1], [0, .22]], .006, '#e0303e', X - .69, Y + .78, Z + .1, [0, .5, 0]); }
  // ящик шампанского в сугробе
  { const X = 4.35, Z = -1.25, a = .5; o.add(toy(q => { q.of(CLOTH); for (const k of [-1, 1]) for (let j = 0; j < 3; j++) q.box(-.24, k * .15 - .008, .24, k * .15 + .008, .02 + j * .075, .08 + j * .075, WOOD).box(k * .24 - .008, -.15, k * .24 + .008, .15, .02 + j * .075, .08 + j * .075, WOOD); q.ball(0, .15, 0, .16, SNOW, [1.4, .5, .85], 14); [[-.14, -.05, .2], [.02, .04, -.12], [.15, -.03, -.25], [-.05, .08, .1]].forEach(([x, z, t]) => q.add(bubbly, x, z, [t * .6, x * 9, t], .12, 1.1)); }), X, Z, a, Y); }
  for (const [x, z] of [[3.72, -.12], [4.62, -.62], [7.1, -.62]]) { o.of(METAL).rod([x, 1.72, z], [x, 1.74, z - .13], .009, IRON, 6).rod([x, 1.56, z], [x, 1.73, z - .11], .006, IRON, 5); lamp(o, lit, glow, x, 1.4, z - .12, .9, 0); }
  // батареи салюта по бокам взлёта и фонари
  o.add(battery('#c8303c'), 1.86, -1.77, .5, Y).add(battery('#2f5fd0'), .81, -2.24, .3, Y); fountains(place, w, [[1.86, Y + .18, -1.77], [.81, Y + .18, -2.24]]); lamp(o, lit, glow, 2.6, Y, -4.45, 1.25); lamp(o, lit, glow, 6.75, Y, -1.35, 1.1); lamp(o, lit, glow, 2.55, Y, -.55, 1.1); lamp(o, lit, glow, -.45, Y, -1.6, 1.2);
}

/* ---------- терраса ---------- */
const mug = c => toy(o => o.of(GLOSS).spin([[0, 0], [.036, 0], [.04, .01], [.04, .09], [.035, .09], [.035, .075], [0, .075]], 0, 0, 0, shady(c), 18).cyl(0, 0, .034, .07, .075, '#5a1020', .034, 16).put(ring(.023 * M, .007 * M, 6, 12), shady(c), 0, .046, .048, [0, PI / 2, 0]));
export function yard({ o, lit, glass, glow, beams, w, place, lay }) {
  const Y = YARD, box = { x0: -.9, x1: 8.3, z0: 11.65, z1: 16.2, level: Y }; snow(w, lay, 6, box); place(flakes(w));
  facade(o, glow, 1, -.9, STEP, [[.55, 1.55, 0, 2.22], [1.7, 3.95, .72, 2.22]]); facade(o, glow, 1, STEP, 8.3, [[5.3, 7.2, .6, 2.35]]); o.of(MATT); wall(o, 'e', STEP, 11.72, 13.27, PLASTER); o.box(STEP, 11.72, STEP + .02, 13.27, HIGH, 2.86, PLASTER);
  opening(o, lit, glow, 11.72, 11.54, 1, [.55, 1.55, 0, 2.22], null, true); opening(o, lit, glow, 11.72, 11.54, 1, [1.7, 3.95, .72, 2.22]); opening(o, lit, glow, 13.27, 13.09, 1, [5.3, 7.2, .6, 2.35], [5, 7.4]); casement(o, glass, .55, 11.78, 1.0, .02, 2.2, PI + .12); beams.push([[1.05, 1.5, 11.6], [1.1, .1, 13.6], [.45, .95], '#ffd9a0', .12, true], [[2.9, 1.6, 11.6], [3.0, .3, 13.7], [.9, 1.5], '#ffd08a', .1, true]);
  // перила: столбики, рейки, снег сверху
  const rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .78); for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n), z = mix(z0, z1, i / n); o.of(CLOTH).box(x - .034, z - .034, x + .034, z + .034, Y - .2, Y + .56, WOOD).ball(x, Y + .575, z, .06, SNOW, .62, 9); if (i === n) break; const u = mix(x0, x1, (i + 1) / n), v = mix(z0, z1, (i + 1) / n); for (const h of [.14, .27, .4]) o.rod([x, Y + h, z], [u, Y + h, v], .013, WOOD, 6); o.rod([x, Y + .52, z], [u, Y + .52, v], .024, WOOD, 6); for (let k = 0; k < 3; k++) o.ball(mix(x, u, (k + .5) / 3), Y + .545, mix(z, v, (k + .5) / 3), .05, SNOW, along(x1 - x0, z1 - z0, .75 + rnd(i * 3 + k) * .4), 8);
      for (let k = 0; k < 6; k++) { const t = k / 6; glow.push([mix(x, u, t), Y + .52 - .5 * t * (1 - t), mix(z, v, t), .17, WARM, 1 + (i * 6 + k) * 6]); } } }, along = (a, b, h) => Math.abs(a) > Math.abs(b) ? [2.7, h, .8] : [.8, h, 2.7];
  rail(-.88, 16.18, 8.28, 16.18); rail(-.88, 11.85, -.88, 16.18); rail(8.28, 13.4, 8.28, 16.18);
  const posts = [[-.7, 16.05], [2.7, 16.05], [5.6, 16.05], [8.1, 16.05]]; for (const [x, z] of posts) pole(o, x, z, Y - .05, 2.0); for (const [a, b] of [[[-.4, 2.66, 11.86], 0], [[2.6, 2.66, 11.86], 1], [[4.5, 2.66, 13.4], 2], [[7.9, 2.66, 13.4], 3]]) string(o, lit, glow, a, [posts[b][0], 1.95, posts[b][1]], .42); string(o, lit, glow, [2.7, 1.95, 16.05], [5.6, 1.95, 16.05]); string(o, lit, glow, [5.6, 1.95, 16.05], [8.1, 1.95, 16.05]);
  // большая ёлка прямо напротив двери: лапы в снегу, шары, огни, звезда
  { const X = .5, Z = 15.35, H = 2.25, wide = q => .74 * (1 - q) ** .9 + .03; o.of(MATT).cyl(X, Z, .07, Y - .1, Y + .3, WOOD, .055, 10).of(CLOTH); for (let i = 0; i < 8; i++) { const t = i / 8; o.cyl(X, Z, wide(t) * .72, Y + .16 + t * H, Y + .16 + Math.min(1.02, t + .2) * H, ['#0d2418', '#1c4430'], wide(Math.min(.98, t + .14)) * .3, 14); }
    for (let i = 0; i < 1050; i++) { const tier = Math.floor((1 - (1 - (i + .5) / 1050) ** .62) * 13), q = (tier + .5 + (rnd(i * 3) - .5) * .4) / 13, a = i * 2.39996 + rnd(i), l = (.31 - q * .19) * (.75 + rnd(i * 7) * .45), e = PI / 2 + mix(.36, -.4, q) + (rnd(i * 5) - .5) * .3, r = Math.max(.01, wide(q) * (.86 + rnd(i * 11) * .2) - l * Math.sin(e)), w = .055 * M * (1 - q * .45), snowy = i % 3 ? .95 : .2, green = ['#1f5236', '#2f6b47', '#163c29'][i % 3];
      o.put(cyl(w, w * .12, l * M, 4, true), (x, y) => blend(blend('#0e2a1c', green, y / (l * M) * 1.4), '#f1f6ff', smooth(-x / w, -.1, .75) * snowy), X + Math.cos(a) * r, Y + .2 + q * H, Z + Math.sin(a) * r, [0, -a, -e], [.62, 1, 1.2]); } // лапа: снизу зелёная, сверху снег
    for (let i = 0; i < 80; i++) { const q = 1 - Math.sqrt(1 - (i + .5) / 80 * .97), r = wide(q) + .03, a = i * 2.4 + .4, s = (.045 + rnd(i) * .02) * (1 - q * .3); o.of(i % 2 ? GLOSS : METAL).ball(X + Math.cos(a) * r, Y + .15 + q * H, Z + Math.sin(a) * r, s, [['#7a0c18', '#ff5a5e'], ['#8a5e14', '#ffdf86'], ['#0c2a7a', '#6aa0ff']][i % 3], 1, 8); }
    for (let i = 0; i < 300; i++) { const q = 1 - Math.sqrt(1 - (i + .5) / 300 * .99), r = wide(q) * (.9 + rnd(i) * .2), a = i * 2.39996; glow.push([X + Math.cos(a) * r, Y + .18 + q * H, Z + Math.sin(a) * r, .2, ['#ffd48a', '#ffe9b8', '#ff7a5a', '#8ac4ff'][i % 9 > 6 ? 2 + i % 2 : i % 2], 1 + i * 2]); }
    lit.flat(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? .065 : .155; return [Math.sin(a) * r, Math.cos(a) * r]; }), .03, '#ffe28a', X, Y + .3 + H, Z - .015); glow.push([X, Y + .3 + H, Z, 1.3, '#ffcf6a']);
    for (const [x, z, s, c, d, a] of [[1.12, 14.98, .24, '#8f1f26', '#e9dcc0', .3], [.86, 14.68, .17, '#efe3cc', '#b5282e', -.3], [.2, 14.62, .2, '#2a5a48', '#e8c87a', .6], [-.16, 14.92, .26, '#c8303c', '#fff2da', .1], [1.24, 15.36, .16, '#3a4ac0', '#ffe28a', .8]]) o.add(gift(s, c, d), x, z, a, Y).of(CLOTH).ball(x, Y + s * .92, z, s * .5, SNOW, [1, .22, 1], 9); }
  // костёр в чаше: дрова, угли, пламя, искры
  { const X = 2.95, Z = 13.45; o.of(METAL).spin([[0, .09], [.13, .095], [.25, .16], [.3, .27], [.285, .27], [.235, .175], [0, .11]], X, Z, Y, ['#141216', '#6a5a56'], 28); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; o.rod([X + Math.cos(a) * .2, Y + .14, Z + Math.sin(a) * .2], [X + Math.cos(a) * .27, Y - .02, Z + Math.sin(a) * .27], .014, IRON, 6); } o.of(CLOTH); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; o.rod([X + Math.cos(a) * .19, Y + .2, Z + Math.sin(a) * .19], [X - Math.cos(a) * .04, Y + .44, Z - Math.sin(a) * .04], .028, ['#5a3018', '#17100e'], 7); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .2 * Math.sqrt(i / 26); lit.ball(X + Math.cos(a) * r, Y + .2 + rnd(i) * .03, Z + Math.sin(a) * r, .024, ['#ff7a1c', '#ffb23a', '#e8380c'][i % 3], .7, 6); } glow.push([X, Y + .4, Z, 1.9, '#ff7a24'], [X, Y + .26, Z, .8, '#ffc05a']);
    place(jets([{ at: [X * M, (Y + .24) * M, Z * M], dir: [0, 7.5, 0], spread: 1.7, n: 90, wide: 3.6 }], w.air, { fall: -5, life: 1.05, size: [5.4, .7], colors: ['#ffb43a', '#ff2a08'], add: true, power: .34, soft: true, far: 420 })); place(jets([{ at: [X * M, (Y + .4) * M, Z * M], dir: [.6, 8, .3], spread: 2.6, n: 46, wide: 2.6 }], w.air, { fall: -1.2, life: 2.8, size: [.26, .1], colors: ['#ffe08a', '#ff5a1c'], add: true, power: 1, far: 320 })); }
  // лавка с пледом и столик: глинтвейн парит, фонарь, мандарины
  { const X = 3.0, Z = 12.12; o.of(CLOTH).soft(X - .7, Z - .16, X + .7, Z + .2, Y + .3, Y + .345, WOOD, .012); for (const x of [-.58, .58]) o.box(X + x - .03, Z - .13, X + x + .03, Z + .17, Y - .05, Y + .3, WOOD); for (let i = 0; i < 9; i++) { const x = X - .52 + i * .066, c = i % 4 === 2 ? ['#cfc4b0', '#fff6e4'] : i % 2 ? ['#5a101c', '#a82a38'] : ['#7a1824', '#d04250'], d = .006 * Math.sin(i * 1.7); o.soft(x, Z - .18, x + .068, Z + .222, Y + .343, Y + .362 + d, c, .008).soft(x, Z + .205, x + .068, Z + .226 + d, Y + .1 + d, Y + .36, c, .008); for (let k = 0; k < 3; k++) o.rod([x + .012 + k * .022, Y + .104, Z + .216], [x + .012 + k * .022, Y + .066, Z + .218], .004, '#e8dcc4', 4); } o.puff(X + .24, Z - .13, X + .58, Z - .035, Y + .35, Y + .63, ['#a89878', '#f6ecd8'], .04, .035, [-.32, 0, 0]);
    const u = 2.05, v = 12.62; o.of(CLOTH).cyl(u, v, .25, Y + .3, Y + .335, WOOD, .25, 24).cyl(u, v, .035, Y - .05, Y + .3, WOOD, .03, 9); o.add(mug('#c8303c'), u - .1, v + .08, 1, Y + .335).add(mug('#f2eee6'), u + .11, v + .1, 2.4, Y + .335); lamp(o, lit, glow, u + .02, Y + .335, v - .1, .85, .7); for (const [a, b] of [[.13, -.06], [.16, -.01], [.1, -.02]]) o.of(CLOTH).ball(u + a, Y + .362, v + b, .027, ['#c8580c', '#ffa03a'], .92, 10); place(jets([[-.1, .08], [.11, .1]].map(([a, b]) => ({ at: [(u + a) * M, (Y + .42) * M, (v + b) * M], dir: [.2, 1.8, 0], spread: .35, n: 12, wide: .5 })), w.air, { fall: -.2, life: 2, size: [.5, 1.9], colors: ['#dfe8ff', '#8f9cc8'], power: .2, soft: true, far: 200 })); }
  // поленница у стены, гриль с колбасками, маленький снеговик и гномы
  o.of(CLOTH); for (let j = 0; j < 5; j++) for (let i = 0; i < 7 - j; i++) { const x = 3.98 - (j % 2 ? .02 : 0), z = 12.1 + (i + j * .5) * .115, y = Y + .04 + j * .1; o.put(cyl(.052 * M, .055 * M, .3 * M, 9), (a, b) => blend('#3c2415', '#7a5232', .5 + .5 * Math.sin(Math.atan2(a, 1) * 7 + b)), x + .14, y, z, [0, 0, PI / 2]).put(new T.CircleGeometry(.05 * M, 12), (a, b) => blend('#e2b67c', '#a87848', .5 + .5 * Math.sin(Math.hypot(a, b) * 8)), x - .161, y, z, [0, -PI / 2, 0]); } o.ball(4.0, Y + .53, 12.45, .16, SNOW, [1.1, .32, 2.3], 12);
  { const X = 4.55, Z = 15.72, y = Y + .5; o.of(GLOSS).spin([[0, -.16], [.12, -.13], [.2, -.05], [.22, 0], [.205, 0], [0, -.05]], X, Z, y, ['#17161c', '#4a4852'], 26).of(METAL); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; o.rod([X + Math.cos(a) * .1, y - .13, Z + Math.sin(a) * .1], [X + Math.cos(a) * .24, Y - .05, Z + Math.sin(a) * .24], .013, '#a8acb8', 6); } for (let i = 0; i < 9; i++) { const x = (i - 4) * .046, l = Math.sqrt(.2 ** 2 - x * x); o.rod([X + x, y + .005, Z - l], [X + x, y + .005, Z + l], .004, '#c8ccd6', 4); } for (let i = 0; i < 5; i++) o.of(CLOTH).put(new T.CapsuleGeometry(.018 * M, .1 * M, 4, 9), ['#5a2412', '#c8683a'], X - .1 + i * .05, y + .026, Z + (i % 2 - .5) * .06, [PI / 2, 0, .15 * (i % 3 - 1)]); for (let i = 0; i < 18; i++) { const a = i * 2.4, r = .17 * Math.sqrt(i / 18); lit.ball(X + Math.cos(a) * r, y - .03, Z + Math.sin(a) * r, .018, ['#ff6a1c', '#ffa03a'][i % 2], .7, 6); } glow.push([X, y, Z, .7, '#ff7a2c']);
    place(jets([{ at: [X * M, (y + .05) * M, Z * M], dir: [.8, 3, .2], spread: .8, n: 20, wide: 3 }], w.air, { fall: -.5, life: 3.2, size: [1.6, 7], colors: ['#c4cbe4', '#4a5480'], power: .15, soft: true, far: 360 })); }
  // на глухих стенах венок, фонари, водосток
  const sconce = (x, y, z, dx, dz) => { o.of(METAL).rod([x, y + .3, z], [x + dx * .13, y + .32, z + dz * .13], .009, IRON, 6).rod([x, y + .14, z], [x + dx * .11, y + .31, z + dz * .11], .006, IRON, 5); lamp(o, lit, glow, x + dx * .12, y - .02, z + dz * .12, .9, 0); };
  { const x = STEP - .02, y = 1.52, z = 12.72; o.add(wreath(.1, 5), x, z, [0, 0, PI / 2], y, 2.9).of(CLOTH); for (const k of [-1, 1]) o.ball(x - .1, y - .3, z + k * .075, .075, ['#7a0c18', '#e0303e'], [.5, .62, 1], 12).soft(x - .1, z + k * .03 - .022, x - .08, z + k * .03 + .022, y - .56, y - .3, ['#7a0c18', '#d02a38'], .008, [k * .14, 0, 0]); o.ball(x - .12, y - .3, z, .034, ['#8a0f1c', '#ff4a56'], 1, 10); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; glow.push([x - .13, y + Math.cos(a) * .29, z + Math.sin(a) * .29, .17, WARM, 1 + i * 9]); } }
  sconce(STEP, 1.35, 13.12, -1, 0); sconce(4.75, 1.4, 13.27, 0, 1); o.of(METAL).cyl(STEP - .035, 13.24, .03, Y - .1, 2.84, ['#5a5e6c', '#a8aebc'], .03, 10); for (const y of [.7, 1.5, 2.3]) o.cyl(STEP - .035, 13.24, .036, y, y + .03, '#6a6e7c', .036, 10);
  o.add(snowman('#2f6fd8', ['#7a1420', '#d83a48']), 7.35, 14.75, -1.2, Y - .02, .9).add(gnome('#c8303c', { h: .34, body: '#8a8f9c' }), 2.35, 15.75, PI + .2, Y).add(gnome('#2f6a4a', { h: .28, body: '#c8b49a' }), 2.72, 15.7, PI - .2, Y);
  o.add(battery('#2f8f5a'), 5.68, 14.84, .7, Y).add(battery('#c8303c'), 5.01, 13.92, .5, Y); fountains(place, w, [[5.68, Y + .18, 14.84], [5.01, Y + .18, 13.92]]); lamp(o, lit, glow, -.45, Y, 13.6, 1.2); lamp(o, lit, glow, 3.55, Y, 15.85, 1.2); lamp(o, lit, glow, 6.6, Y, 15.8, 1.2);
}
