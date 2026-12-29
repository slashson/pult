// Плиты и всё, что на них нарисовано. Кольца и пятна под героями красит сам пол в шейдере:
// поэтому метка обрезается ровно по краю плиты, не мерцает и чёткая на любом размере
import { T, DEEP } from './kit.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

export const EDGE = .2; // белая кромка, м. Она есть только там, откуда можно упасть
const WHITE = '#fffaf0', FACE = { box: 0, disc: 1, plain: 2, solid: 3 }; // у едущих кромку рисует шейдер, у неподвижных она отдельной полосой, solid: просто цвет
const v4 = n => ({ value: Array.from({ length: n }, () => new T.Vector4(0, -99, 0, 0)) });
// ring: x, y, z, радиус. tone: цвет и сила. blob: x, y, z, сила пятна под героем. У кольца белый ободок, как у кубика: красное, фиолетовое и розовое без него тонут в полу
export const makeMarks = () => ({ ring: v4(4), tone: v4(4), blob: v4(8) });

const PARS = `varying vec4 vSpot; varying vec3 vTone, vFlank, vPlace; varying float vUp, vFace;`;
const PAINT = `
  float top = smoothstep(.55, .8, vUp); vec3 paintTop = vTone;
  if (vFace < 2.5) {
    vec2 cell = vFace > 1.5 ? vSpot.xy : vSpot.xy + (vFace > .5 ? vec2(0.) : vSpot.zw), cw = max(abs(dFdx(cell)), abs(dFdy(cell))) + .001, ci = 2. * (abs(fract((cell - .5 * cw) * .5) - .5) - abs(fract((cell + .5 * cw) * .5) - .5)) / cw;
    float chess = .5 - .5 * ci.x * ci.y; paintTop *= vFace > .5 && vFace < 1.5 ? 1. : mix(.9, 1.1, chess);
    if (vFace < 1.5) { float edge = vFace > .5 ? vSpot.z - length(vSpot.xy) : min(vSpot.z - abs(vSpot.x), vSpot.w - abs(vSpot.y)), w = fwidth(edge) + 1e-4; float lines = smoothstep(.42 + w, .42 - w, abs(fract(edge * 1.15 + .02) - .5) * 1.0 + .18) * step(.36, edge) * vFace;
      paintTop = mix(paintTop, paintTop * .82, lines); paintTop = mix(paintTop, vec3(1., .98, .94), 1. - smoothstep(${EDGE.toFixed(2)} - w, ${EDGE.toFixed(2)} + w, edge)); }
  }
  diffuseColor.rgb = mix(max(vFlank, vec3(${new T.Color(DEEP).toArray().map(v => v.toFixed(4))})), paintTop, top);`;
const MARK = `
  if (vUp > .5) {
    for (int i = 0; i < 8; i++) { vec4 b = blob[i]; if (b.w > 0. && abs(vPlace.y - b.y) < .25) outgoingLight *= 1. - b.w * smoothstep(.78, .3, length(vPlace.xz - b.xz)); }
    for (int i = 0; i < 4; i++) { vec4 k = ring[i], c = tone[i]; if (c.w > 0. && abs(vPlace.y - k.y) < .25) {
      float r = length(vPlace.xz - k.xz), a = fwidth(r) + 1e-4, outer = smoothstep(k.w + .11 + a, k.w + .11 - a, r), inner = smoothstep(k.w - .17 - a, k.w - .17 + a, r), light = smoothstep(k.w + .06 + a, k.w + .06 - a, r) * smoothstep(k.w - .06 - a, k.w - .06 + a, r), band = smoothstep(k.w + a, k.w - a, r) * smoothstep(k.w - .12 - a, k.w - .12 + a, r);
      outgoingLight = mix(outgoingLight, vec3(.012, .008, .03), outer * inner * .8 * c.w); outgoingLight = mix(outgoingLight, vec3(1., .98, .94), light * c.w); outgoingLight = mix(outgoingLight, c.rgb, band * c.w);
    } }
  }
  #include <opaque_fragment>`;

export function floorMaterial(marks) {
  const m = new T.MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, marks);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 spot; attribute vec3 tone, flank; attribute float face; ${PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot; vTone = tone; vFlank = flank; vFace = face; vUp = normal.y; vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 ring[4], tone[4], blob[8]; ${PARS}`).replace('#include <color_fragment>', PAINT).replace('#include <opaque_fragment>', MARK);
  };
  return m;
}

// Стоит ли точка на этой плите
export function inside(b, x, z, pad = 0) { const dx = x - b.x, dz = z - b.z; if (b.r) return Math.hypot(dx, dz) < b.r + pad; const c = Math.cos(b.a), s = Math.sin(b.a); return Math.abs(dx * c + dz * s) < b.hx + pad && Math.abs(dz * c - dx * s) < b.hz + pad; }

class Pile { // собирает всё в одну фигуру: один вызов рисования на всю трассу
  constructor() { this.a = { position: [], normal: [], spot: [], tone: [], flank: [], face: [] }; }
  v(x, y, z, nx, ny, nz, spot, tone, flank, face) { const { a } = this; a.position.push(x, y, z); a.normal.push(nx, ny, nz); a.spot.push(...spot); a.tone.push(tone.r, tone.g, tone.b); a.flank.push(flank.r, flank.g, flank.b); a.face.push(face); }
  // Четыре точки по кругу; какой стороной наружу, решает нормаль n
  quad(p, n, tone) { const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], face = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]; for (const i of face > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) this.v(...p[i], ...n, [0, 0, 0, 0], tone, tone, FACE.solid); }
  done() { const g = new T.BufferGeometry(); for (const [k, list] of Object.entries(this.a)) g.setAttribute(k, new T.Float32BufferAttribute(list, list.length / this.a.face.length)); return g; }
}
const dark = new T.Color(DEEP), deepen = (c, k) => c.clone().lerp(dark, k), sink = c => { const q = c.clone(); q.r += (dark.r - c.r) * 2.6; q.g += (dark.g - c.g) * 2.6; q.b += (dark.b - c.b) * 2.6; return q; }; // sink: темнеет в 2,6 раза быстрее, шейдер останавливает на темноте
// Сама плита. b: тело из физики, still: неподвижная, клетка у неё общая с соседями, а кромка отдельно.
// Бок у пола трассы уходит в темноту: яркий закрывал узкую яму целиком, и она читалась как ступенька вверх. Яркий бок только там, где правда ступенька: в разминке и в Лесенке
function slab(pile, b, tone, flank, still) {
  const h = b.h ?? 1, r = Math.min(.12, h / 2 - .001), g = b.r ? new T.LatheGeometry([[0, -h / 2], [b.r - r, -h / 2], [b.r - r * .3, -h / 2 + r * .3], [b.r, -h / 2 + r], [b.r, h / 2 - r], [b.r - r * .3, h / 2 - r * .3], [b.r - r, h / 2], [0, h / 2]].map(p => new T.Vector2(...p)), 64).toNonIndexed() : new RoundedBoxGeometry(b.hx * 2, h, b.hz * 2, 3, r), p = g.attributes.position, n = g.attributes.normal, pit = b.role === 'floor' && b.place > 0, low = pit ? sink(flank) : deepen(flank, .4), c = Math.cos(b.a), s = Math.sin(b.a), at = still ? b : { x: 0, y: 0, z: 0, a: 0 }, ca = still ? c : 1, sa = still ? s : 0;
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i), x = lx * ca + lz * sa + at.x, z = -lx * sa + lz * ca - at.z, y = ly - h / 2 + at.y + (b.k ? -lz * b.k : 0);
    pile.v(x, y, z, n.getX(i) * ca + n.getZ(i) * sa, n.getY(i), -n.getX(i) * sa + n.getZ(i) * ca, still ? [x + .5, z, 0, 0] : [lx, lz, b.r || b.hx, b.r || b.hz], tone, ly > 0 ? flank : low, still ? FACE.plain : b.r ? FACE.disc : FACE.box);
  }
}
// Белая кромка: только там, где за краем ниже или пусто. Стык двух плит чистый, иначе его принимают за яму
function rims(pile, b, all, tone) {
  const near = all.filter(q => q !== b && q.y > b.y - .3 && Math.abs(q.z - b.z) < (q.r || q.hx + q.hz) + (b.r || b.hx + b.hz) + 1), light = tone.clone().lerp(new T.Color('#ffffff'), .3), white = new T.Color(WHITE), c = Math.cos(b.a), s = Math.sin(b.a);
  const open = (x, z, n) => !near.some(q => inside(q, x + n[0] * .05, z + n[1] * .05)), y = b.y + .004;
  // Полоса вдоль края от p до q с наклонным бочком. n: наружу
  const strip = (p, np, q, nq) => {
    const at = (e, n, o, dy) => [e[0] + n[0] * o, y + dy, -(e[1] + n[1] * o)];
    const side = (o0, y0, o1, y1, k) => pile.quad([at(p, np, o0, y0), at(q, nq, o0, y0), at(q, nq, o1, y1), at(p, np, o1, y1)], [np[0] * k, 1 - k * .2, -np[1] * k], white);
    side(-EDGE, 0, -.12, 0, 0); side(-.12, 0, -.023, -.025, .2); side(-.023, -.025, .014, -.12, .4); // огибает скруглённый край плиты
  };
  const thread = (p, np, q, nq) => { const at = (e, n, o) => [e[0] + n[0] * o, y, -(e[1] + n[1] * o)]; pile.quad([at(p, np, -.42), at(q, nq, -.42), at(q, nq, -.36), at(p, np, -.36)], [0, 1, 0], light); };
  if (b.r) { const N = 96, dir = i => [Math.cos(i / N * Math.PI * 2), Math.sin(i / N * Math.PI * 2)], pt = n => [b.x + n[0] * b.r, b.z + n[1] * b.r]; for (let i = 0; i < N; i++) { const a = dir(i), q = dir(i + 1), m = dir(i + .5), e = pt(m); if (open(...e, m)) { strip(pt(a), a, pt(q), q); thread(pt(a), a, pt(q), q); } } return; }
  const world = (x, z) => [x * c - z * s + b.x, x * s + z * c + b.z], { hx, hz } = b;
  for (const [x0, z0, x1, z1, nx, nz] of [[hx, -hz, hx, hz, 1, 0], [hx, hz, -hx, hz, 0, 1], [-hx, hz, -hx, -hz, -1, 0], [-hx, -hz, hx, -hz, 0, -1]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), N = Math.max(1, Math.round(len / .1)), n = [nx * c - nz * s, nx * s + nz * c], at = t => world(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); let from = null;
    for (let i = 0; i <= N; i++) {
      const free = i < N && open(...at((i + .5) / N), n); if (free) { from ??= i; continue; } if (from === null) continue;
      strip(at(from / N), n, at(i / N), n); const a = from ? from / N : .36 / len, e = i < N ? i / N : 1 - .36 / len; if (e > a) thread(at(a), n, at(e), n); from = null;
    }
  }
}
// Ножка под плитой уходит в темноту: видно, как высоко стоит трасса
function stand(pile, b, flank) {
  const wide = b.r || Math.min(b.hx, b.hz * 1.6); if (wide < 1.2 || b.y < -.5) return; const w = (b.r ? b.r * .62 : b.hx * .7), d = b.r ? b.r * .62 : Math.min(b.hz * .72, 6), y0 = b.y - (b.h ?? 1), y1 = y0 - 13, top = deepen(flank, b.role === 'floor' && b.place > 0 ? .93 : .72), g = new T.BoxGeometry(w * 2, y0 - y1, d * 2).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) pile.v(p.getX(i) + b.x, p.getY(i) + (y0 + y1) / 2, p.getZ(i) - b.z, n.getX(i), 0, n.getZ(i), [0, 0, 0, 0], dark, p.getY(i) > 0 ? top : dark, FACE.solid);
}
// list: [{ b, tone, flank }]
export function groundGeometry(list) {
  const pile = new Pile(), all = list.map(q => q.b);
  for (const { b, tone, flank } of list) { const t = new T.Color(tone), f = new T.Color(flank); slab(pile, b, t, f, true); rims(pile, b, all, t); stand(pile, b, f); } return pile.done();
}
// Одна едущая плита вокруг своей середины
export function plateGeometry(b, tone, flank) { const pile = new Pile(); slab(pile, b, new T.Color(tone), new T.Color(flank), false); return pile.done(); }

const own = (s, name) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn; uniform float ${name};`); };
// Опасное: косые красно-белые полосы, и только у него. round: у бочонка полосы вьются вокруг него
export function dangerMaterial(round = false) {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .45 }); m.run = { value: 0 }; m.customProgramCacheKey = () => `danger${round}`;
  m.onBeforeCompile = s => {
    s.uniforms.run = m.run; own(s, 'run');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float q = ${round ? 'atan(vOwn.z, vOwn.x) * .955 + vOwn.y * .75' : '(vOwn.x + vOwn.y + vOwn.z) * 1.25'} + run, qw = ${round ? 'fwidth(vOwn.y) * 1.2 + .004' : 'fwidth(q)'}, qs = abs(fract(q) - .5) * 2.; diffuseColor.rgb = mix(vec3(1., .96, .9), vec3(.93, .05, .1), smoothstep(.5 - qw * 2., .5 + qw * 2., qs));`)
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * .22;\n#include <opaque_fragment>');
  };
  return m;
}
// Подбрасывает: жёлтое со стрелками, стрелки бегут туда, куда бросит. round: стрелки расходятся от середины
export function springMaterial(round) {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .5 }); m.run = { value: 0 }; m.customProgramCacheKey = () => `spring${round}`;
  m.onBeforeCompile = s => {
    s.uniforms.run = m.run; own(s, 'run');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float q = ${round ? 'length(vOwn.xz) * 1.5 - run' : '(-vOwn.z - abs(fract(vOwn.x / 2.2 + .5) - .5) * 2.2) * .95 - run'}, qw = fwidth(q), qs = abs(fract(q) - .5) * 2.; diffuseColor.rgb = mix(vec3(1., .62, .02), vec3(1., .95, .45), smoothstep(.55 - qw * 2., .55 + qw * 2., qs));`)
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * .3;\n#include <opaque_fragment>');
  };
  return m;
}
