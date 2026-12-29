// Мир трассы: полотно, срезки, труба, полёт, бортик, старт, площадки, трамплины, указатели, бегуны, свет и округа. Своё у каждого мира лежит в world-*.js.
//
// Ручки темы для срезок, трубы и полёта. Все необязательные: по умолчанию BASE ниже, поверх него OWN[трасса], поверх него тема. Можно задать только часть полей.
//   quiet: .25                 насколько приглушить цвет земли у дороги и бортиков, 0…1: ярче всех на дороге гонщики
//   road: { soft: .4,          насколько пригладить рисунок полотна к его среднему цвету, 0…1
//           rhythm: .35 }      сила поперечных полос и засечек у кромки, false: без них
//   cut (срезка): { low, high  два тона настила (по умолчанию от среднего цвета дороги, теплее и темнее), side обочина, edge цвет кромки и стрелок
//           draw(c, { half, edge, tile, rnd })  своё полотно, метры как в theme.road.draw
//           light: '#fff'      подкрасить всю срезку
//           curb: { step, wide, pieces }        свой бортик, как theme.curb
//           nose: Shape        нос развилки: стоит на нуле, радиус около 1.15, ставится три штуки разного размера, у развилки и у слияния
//           gate(p) → Shape    ворота над въездом: стойки на ±p, просвет не меньше 6.5, вывеска висит сама на высоте 6.7–9.9; sign: { back, ink, rim } её цвета, name: 'СРЕЗКА'
//           deck: true }       висит без земли: снизу и с боков настил. У тем с theme.under низ срезки берётся из него
//   tube (труба): { low, high  цвет внизу и вверху, ring поперечные кольца, line продольные линии, ink пунктир по дну, glass стекло окон, windows: false без окон, skin: GLSL на стенке: vec3 c (линейный цвет), p.x −1…1 вокруг, p.y метры, u=|p.x|, time_, n2()
//           out: [a, b]        полосы снаружи, rib цвет рёбер, legs: Shape | false опора (ноль: дно трубы, вниз минус)
//           arch: Shape | false большая арка на въезде и выезде: стоит на полотне в нуле, просвет во всю дорогу
//           gate(R) → Shape }  воротник снаружи там, где дорога уже свернулась: кольцо вокруг нуля лицом к z, внутри пусто до R
//   bowl (жёлоб): { low, high  цвет дна и стенок, line линии и стрелки, out: [a, b] полосы снаружи, lip перила, lamp фонарики, draw(c, { wide, half, tile, rnd }) своё полотно, skin: GLSL как road.skin, leg: Shape высотой 1, gate(p) → Shape ворота }
//   gorge (пропасть): { deep: 16 глубина, wall: ['низ', 'верх'] обрывы, floor: { low, high, up, speed } что течёт по дну (вода, лава, облака) и на сколько метров выше дна, null: ничего;
//           cliff }            высота стенки под обрывом полотна, если под дорогой не земля, а своё
//   ring (кольца): { a, b      цвета долек, shape: Shape свой вид (плоскость xy, внутри пусто до 2.75), trail: цвет огоньков между кольцами }
//   landing (посадка): { low, high  цвета площадки, long: 40 длина разметки, pylon: Shape столбика с огнём на высоте 8 }
//   sign.size, sign.far        щиты на поворотах: размер и сколько метров от кромки до середины щита (1 и 3.75)
//   cut.stand: false           без щита заранее, остаются ворота и стрелки на дороге
//   mover(w, m)                m: бегун из track.movers, у него kind и still. pose(d, way, time, hit): hit секунд с удара о стоящую вещь
// Землю под полётом и у трубы общий слой опускает сам. w.track.place в темах ставит всё, что дальше бортика, по ровному, даже рядом с трубой.
// Что тема поставила на срезку, в трубу или в полёт, выбрасывается (Land.guard); список: buildWorld(…).gone. Свои сетки (w.own) сторож не видит: проверяйте w.open(s, d) и w.near.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, Land, picture, ribbon, steps, along, aside, paved, open, watch, DECK, bounds, away, relief, shadows, dome, halos, cube, slab, cut, cyl, ring, lathe, pipe, ball } from './world-kit.js';
import { random, CORE as TUBE, BEND } from './track.js';
import { air, dress, sunlight, drift, NOISE } from './light.js';
import { FINE, shine, melting, steady } from './polish.js';
import { LAPS } from './numbers.js';
import dacha from './world-dacha.js';
import bugry from './world-bugry.js';
import kitchen from './world-kitchen.js';
import elka from './world-elka.js';
import parking from './world-parking.js';
import aqua from './world-aqua.js';
import roofs from './world-roofs.js';
import volcano from './world-volcano.js';
import orbit from './world-orbit.js';
import dimos from './world-dimos.js';

const THEMES = { dacha, bugry, kitchen, elka, parking, aqua, roofs, volcano, orbit, dimos };
const BASE = {
  cut: { edge: '#ffd84a', sign: { back: '#12a05c', ink: '#ffffff', rim: '#ffffff' }, name: 'СРЕЗКА', light: '#ffffff' },
  tube: { low: '#3f74b8', high: '#7fb6dc', ring: '#dff4ff', line: '#a9d6f0', ink: '#ffffff', glass: '#bfeaff', out: ['#3f74b8', '#dfeaf6'], rib: '#ffffff' },
  bowl: { low: '#a8794c', high: '#d9a869', line: '#fff6dc', out: ['#8a5a33', '#b07b47'], lip: '#ff5a4d', lamp: '#ffd84a' },
  gorge: { deep: 16, wall: ['#6a4a40', '#b08a6a'], floor: { low: '#2b86c8', high: '#c4f0ff', up: 5, speed: 1 } },
  ring: { a: '#ffd21f', b: '#ffffff', trail: '#fff2a8' }, landing: {},
};
const OWN = {
  dacha: { cut: { low: '#8a5230', high: '#9c6038', side: '#6f8a3c' } },
  kitchen: { soft: .5, cut: { low: '#7a4327', high: '#8d5132', side: '#c98a5a' }, tube: { low: '#d98a4a', high: '#f0c48a', ring: '#fff3da', line: '#fbdcb0', ink: '#ffffff', glass: '#fff0d0', out: ['#e58a6a', '#fff0dc'], rib: '#d2553f' } },
  parking: { cut: { low: '#6a4a78', high: '#775588', side: '#a07a9a' }, tube: { low: '#3a56b0', high: '#6f8fd8', ring: '#c9d8ff', line: '#93acec', glass: '#ffd9f0', out: ['#2f49b8', '#c9d4ff'], rib: '#ffcf3a' } },
  aqua: { cut: { low: '#c9824e', high: '#d8935c', side: '#f0d9a8' }, tube: { low: '#1f94c8', high: '#7fd6ea', ring: '#e6fbff', line: '#b4ecf6', glass: '#d6fbff', out: ['#ff8a6a', '#fff6ea'], rib: '#ffd23f' } },
  elka: { cut: { low: '#7a4a44', high: '#8a5850', side: '#cdd6f6' }, gorge: { wall: ['#4a57a8', '#cdd8ff'], floor: { low: '#2a4fa8', high: '#a8e0ff', up: 5, speed: .5 } } },
  roofs: { cut: { low: '#6a4668', high: '#7a5274', side: '#a86a8c', deck: true }, gorge: { floor: null, wall: ['#3a2f78', '#6a5aa8'], cliff: 1.5 } },
  volcano: { cut: { low: '#6a4038', high: '#7a4c40', side: '#7a4048' }, gorge: { wall: ['#6a2f3a', '#7d6478'], floor: { low: '#d83a10', high: '#ffc83a', up: 5, speed: .6 } } },
  orbit: { soft: .6, cut: { low: '#5a3a8c', high: '#68469c', side: '#3f2c7a', edge: '#ffb84a' }, tube: { low: '#2a3f9c', high: '#5a5fd0', ring: '#9ff2ee', line: '#6f8ff0', glass: '#a8f4ff', out: ['#5a6aa8', '#dfe7ff'], rib: '#38e8dc' }, gorge: { floor: null } },
};
const LANDING = 40; // длина разметки посадки, своя у темы: landing.long
const OFFSET = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };

// Мир строится по макету дороги (track.model), а готовая группа целиком увеличена в track.scale раз. Поэтому все метры в темах это метры макета
export function buildWorld(real, { calm = false, cue = null } = {}) {
  const K = real.scale, track = real.model;
  const theme = THEMES[track.id] ?? dacha; shine(theme, track.id); const group = new T.Group(), glass = new T.Group(), rnd = random(track.count * 7 + 3), { edge, half } = track, ticks = [], gates = [], live = { lap: 0, last: 0, beat: 0, race: null, colors: [] };
  const breeze = air(theme, calm, K, track.id), lam = (o, more) => dress(new T.MeshLambertMaterial(o), breeze, more);
  const solid = lam({ vertexColors: true }), bright = new T.MeshBasicMaterial({ vertexColors: true }),
    land = new Land(solid, 'thing'), glow = new Land(bright, 'glow', 220), rim = new Land(solid, 'curb'), spots = [], taken = [], lights = [];
  const own = k => ({ ...BASE[k], ...OWN[track.id]?.[k], ...theme[k] }), cutLook = own('cut'), tubeLook = own('tube'), gorge = own('gorge'), ringLook = own('ring'), landing = { low: null, high: theme.pad.high, ...own('landing') }, quiet = theme.quiet ?? .25;
  cutLook.sign = { ...BASE.cut.sign, ...cutLook.sign };
  // Приглушить цвет: ближе к серому той же светлоты
  const mute = (c, k) => { const l = c.r * .3 + c.g * .59 + c.b * .11; c.r += (l - c.r) * k; c.g += (l - c.g) * k; c.b += (l - c.b) * k; return c; };
  const cuts = track.lanes.slice(1), ground = relief(track, theme.ground, gorge.deep);
  // Земля темы, но у дороги спокойнее, а в пропасти камень
  const soil = new T.Color(), stone = new T.Color(), soilPaint = (x, z, d, h, k, drop = 0) => { mute(soil.copy(theme.ground.paint(x, z, d, h, k)), quiet * (1 - smooth(d, edge + 8, edge + 40))); if (drop > .3) soil.lerp(stone.copy(C(gorge.wall[1])).lerp(C(gorge.wall[0]), smooth(drop, gorge.deep * .3, gorge.deep) * .8 + .2 * noise(x * .2, z * .2 + h * .7)), smooth(drop, gorge.deep * .12, gorge.deep * .4) * .9); return soil; };

  /* ---------- где можно ставить ---------- */
  // До середины ближайшей полосы, как если бы срезки были шириной с дорогу: у бортика любой полосы ровно edge
  const boxes = new Map(cuts.map(c => [c, bounds(c)])), nearest = (o, n, x, z) => { let d = 1e9; const X = o.x, Z = o.z; for (let i = 0; i < n; i++) { const u = X[i] - x, v = Z[i] - z, q = u * u + v * v; if (q < d) d = q; } return Math.sqrt(d); };
  const nearMain = (x, z) => nearest(track, track.count, x, z), near = (x, z) => { let d = nearMain(x, z); for (const c of cuts) if (away(boxes.get(c), x, z) - c.edge + edge < d) d = Math.min(d, nearest(c, c.count + 1, x, z) - c.edge + edge); return d; };
  // С какой стороны срезка на самом деле уходит и приходит: начало у неё может лежать у другого края, тогда она пересекает дорогу наискосок
  const sides = new Map(cuts.map(b => [b, b.nose.map(j => Math.sign(track.find(b.x[j], b.z[j], 0, b.s - 20, b.s + b.len + 20).d))]));
  // Лучи от камеры к дороге впереди: высокое их не перекрывает
  const rays = []; for (let s = 0; s < track.length; s += 5) { const c = aside(track, s - 5.6, 0, 2.6); for (const f of [18, 32, 48, 68, 92]) rays.push([c, aside(track, s + f, 0, .8), half * (f > 70 ? .3 : .55)]); }
  for (const b of cuts) for (let s = b.s; s < b.s + b.len; s += 6) { const c = aside(track, s - 6, 0, 2.6, {}, b.i); for (const f of [18, 32, 48, 68]) rays.push([c, aside(track, s + f, 0, .8, {}, b.i), b.half * .6]); }
  const blocks = (x, z, r, high) => {
    const top = ground.height(x, z) + high;
    for (const [a, b, free] of rays) {
      const u = b.x - a.x, v = b.z - a.z, t = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v)), p = a.x + u * t - x, q = a.z + v * t - z, k = r + free; if (p * p + q * q < k * k && mix(a.y, b.y, t) < top) return true;
    }
    return false;
  };
  const inside = (x, z, r) => x - r > ground.x0 && x + r < ground.x1 && z - r > ground.z0 && z + r < ground.z1;
  // Темы ставят округу по этой дороге: всё, что дальше бортика, лежит по ровному и рядом с трубой
  const plain = Object.create(track, { place: { value: (s, d, up = 0, out = {}, lane = 0) => !lane && Math.abs(d) > edge && track.tube(s) ? aside(track, s, d, up, out) : track.place(s, d, up, out, lane) } });
  const w = {
    near: (x, z) => ground.drop(x, z) > 1.5 ? 0 : near(x, z), // над пропастью ноль: туда не ставят
    track: plain, open: (s, d) => open(track, s, d), calm, rnd, air: breeze, lam, land, glow, group, ground, blocks, inside, taken, solid,
    // Марево из light.js (lens) рисуется отдельно, поверх готового кадра, поэтому и лежит отдельно
    own(mesh, tick) { (mesh.userData.lens ? glass : group).add(mesh); if (tick) ticks.push(tick); return mesh; }, tick: f => ticks.push(f), // f(time, live): live = { lap: 0…2, last: 0…1, beat: 0…1, race, colors: цвета игроков }
    cue: (name, o) => { if (live.race) cue?.(name, o); }, // звук из мира, список в sound.js: w.cue('key', { i: номер карта, note })
    pass: (s, f) => gates.push({ s: track.wrap(s), f }), // f(номер карта, время, d) всякий раз, как карт пересёк метр s. Только для вида
    best(x, z, far = 12) { let a = [x, z], d = 0; for (let u = -far; u <= far; u += 2) for (let v = -far; v <= far; v += 2) { const q = near(x + u, z + v) - Math.hypot(u, v) * .15; if (q > d) { d = q; a = [x + u, z + v]; } } return [...a, near(...a) - edge - 1.6]; }, // самое просторное место рядом и его радиус
    free: (x, z, r, high = 0) => inside(x, z, r) && ground.drop(x, z) < 1.5 && !taken.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) && near(x, z) > edge + 1.6 + r && !(high > 3 && blocks(x, z, r, high)),
    // Поставить вещь на землю. r: радиус места, high: высота. force: место выбрано руками, проверяем только дорогу
    set(shape, x, z, { r = 1, high = 0, turn = 0, size = 1, tint, sink = 0, shade = r * 1.15, power, force = false, to = land, lean } = {}) {
      if (force ? near(x, z) < edge + 1.5 + r || ground.drop(x, z) > 2.5 : !w.free(x, z, r, high)) return false;
      const y = ground.height(x, z) - sink; to.put(shape, { x, y, z, turn: lean ? [lean[0], turn, lean[1]] : turn, size, tint }); taken.push({ x, z, r }); if (shade) spots.push({ x, z, r: shade, power }); return { x, y, z };
    },
    // Рассыпать n вещей вдоль дороги на расстоянии от бортика из [a, b]
    scatter(n, { r = 1, high = 0, from = 2, to = 30, tries = 6 }, place) {
      for (let i = 0; i < n; i++) for (let q = 0; q < tries; q++) {
        const s = rnd() * track.length, side = rnd() < .5 ? -1 : 1, p = aside(track, s, side * (edge + r + mix(from, to, rnd()))); if (!w.free(p.x, p.z, r, high)) continue; place(p.x, p.z, p.a + (side > 0 ? -PI / 2 : PI / 2), s); break;
      }
    },
    // Сколько метров над полотном должно быть пусто в точке s: у трамплинов и после них карты летят высоко
    clear(s) { for (const r of [...track.ramps, ...track.springs.map(p => ({ s: p.s, len: 0 }))]) if (track.wrap(s - r.s + 6) < r.len + 52) return 14.5; if (!w.airy(s)) return 99; return 8.5; },
    airy: s => paved(track, s) && paved(track, s + 9) && paved(track, s - 9), // не труба, не полёт и не рядом с ними: можно ставить арку
    // Арка, мост или кольцо поперёк дороги. shape собрана вокруг нуля: x поперёк, y вверх от полотна, z вдоль. Сама проверьте высоту: w.clear(s)
    // post: насколько от середины стоят опоры, r: их радиус. С ними место сдвинется вдоль дороги, если занято, и запомнится. Вернёт null, если встать негде
    across(shape, s, { up = 0, turn = 0, size = 1, tint, to = land, post = 0, r = 1.4 } = {}) {
      if (!w.airy(s) && (!post || ![15, -15].some(o => w.airy(s + o)))) return null;
      const legs = q => [-post, post].map(d => aside(track, q, d)), fits = q => legs(q).every(p => near(p.x, p.z) > edge + 1.2 + r * .5 && !taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r));
      if (post) { const o = [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15].find(o => w.airy(s + o) && w.clear(s + o) <= w.clear(s) && fits(s + o)); if (o === undefined) return null; s += o; for (const p of legs(s)) { taken.push({ x: p.x, z: p.z, r }); spots.push({ x: p.x, z: p.z, r: r * 1.6 }); } }
      const p = track.place(s, 0, up); to.put(shape, { x: p.x, y: p.y, z: p.z, turn: turn - p.a, size, tint }); p.s = s; return p;
    },
    // Крупное вплотную к бортику по обеим сторонам через каждые step метров. items: [{ shape, r, high, size, turn, to, after(место, поворот, вещь) }], лицом (+z) к дороге; берётся первое, что встаёт и не закрывает поворот
    line(items, { step = 24, from = 0, gap = .4, shift = 0, sides = [-1, 1] } = {}) {
      let n = 0, i = shift; for (const side of sides) for (let s = from + (side > 0 ? step / 2 : 0); s < track.length - 6; s += step, i++) for (let q = 0; q < items.length; q++) {
        const o = items[(i + q) % items.length], size = o.size ?? 1, r = o.r * size, p = aside(track, s, side * (edge + 1.7 + r + gap)), turn = -p.a - side * PI / 2 + (o.turn ?? 0); if (!w.free(p.x, p.z, r, (o.high ?? 0) * size)) continue;
        const a = w.set(o.shape, p.x, p.z, { r, high: (o.high ?? 0) * size, turn, size, shade: r * 1.2, sink: .2, to: o.to ?? land }); if (a) { n++; o.after?.(a, turn, o); break; }
      } return n;
    },
    face: p => -p.a, spot: o => spots.push(o), light: (x, y, z, size, tint) => lights.push({ x, y, z, size, tint }),
  };

  /* ---------- полотно ---------- */
  theme.road.prepare?.(plain);
  // Ритм скорости: светлые и тёмные полосы поперёк и засечки у кромки, чаще всего остального на дороге. theme.road.rhythm: false выключает, число задаёт силу
  const rhythm = c => {
    const n = 8, q = tile / n, k = theme.road.rhythm ?? .35; c.save();
    for (let i = 0; i < n; i++) { c.globalAlpha = (i % 2 ? .1 : .085) * k; c.fillStyle = i % 2 ? '#ffffff' : '#000000'; c.fillRect(-half, i * q, half * 2, q); }
    c.globalAlpha = Math.min(1, .8 * k); c.fillStyle = theme.road.ink; for (const m of [-1, 1]) for (let i = 0; i < n; i++) { const y = (i + .3) * q, a = m * (half - 1.1), b = m * (half - 2.5); c.beginPath(); c.moveTo(a, y); c.lineTo(b, y + .5); c.lineTo(b, y + .95); c.lineTo(a, y + .8); c.fill(); }
    c.restore();
  };
  const tile = track.length / Math.round(track.length / 26), PARTS = 8;
  // Строки полотна на куске круга: труба и полёт вырезаны, на разрывах null
  const holes = [...track.tubes.map(q => [q.s, q.s + q.len]), ...track.skies.map(q => [q.s, q.s + q.len - DECK])].sort((a, b) => a[0] - b[0]), solidSpans = []; { let from = 0; for (const [a, b] of holes) { solidSpans.push([from, a]); from = b; } solidSpans.push([from, track.length]); }
  // theme.road.only(track) → [[откуда, докуда], …] метры: полотно, его низ и бортик только там, дальше едем по вещам самого мира
  const only = theme.road.only?.(track), laid = s => !only || only.some(([a, b]) => s >= a && s <= b), parts = only ? solidSpans.flatMap(([a, b]) => only.map(([p, q]) => [Math.max(a, p), Math.min(b, q)]).filter(([p, q]) => q > p)) : solidSpans;
  const rows = (i, n = 1) => { const a = Math.round(track.count * i / PARTS) * track.gap, b = Math.round(track.count * (i + n) / PARTS) * track.gap, out = []; for (const [p, q] of parts) { const from = Math.max(a, p), to = Math.min(b, q); if (to - from < .05) continue; if (out.length) out.push(null); out.push(from); for (let j = Math.floor(from / track.gap) + 1; j * track.gap < to - .05; j++) if (j * track.gap > from + .05) out.push(j * track.gap); out.push(to); } return out; };
  // Средний цвет нарисованного между a и b метрами от середины
  const averages = (canvas, ...spans) => { const s = document.createElement('canvas'); s.width = 8 * spans.length; s.height = 8; const c = s.getContext('2d', { willReadFrequently: true }), k = canvas.width / (2 * edge); spans.forEach(([a, b], n) => c.drawImage(canvas, canvas.width / 2 + a * k, 0, (b - a) * k, canvas.height, n * 8, 0, 8, 8)); return spans.map((_, n) => { const d = c.getImageData(n * 8, 0, 8, 8).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) o[i % 4] += d[i] / 64 / 255; return new T.Color().setRGB(o[0], o[1], o[2], T.SRGBColorSpace); }); }, tones = {};
  const paper = picture(1024, 1024, (c, W, H) => { // метры: x от −edge до edge, y от 0 вперёд до tile
    c.setTransform(W / (2 * edge), 0, 0, -H / tile, W / 2, H); theme.road.draw(c, { edge, half, tile, rnd: random(5) });
    // Дорога спокойнее гонщиков: рисунок приглажен к своему среднему цвету
    [tones.road, tones.side] = averages(c.canvas, [-half + 1.6, half - 1.6], [half + .9, edge]); c.save(); c.globalAlpha = theme.road.soft ?? OWN[track.id]?.soft ?? .4; c.fillStyle = '#' + mute(tones.road.clone(), .2).getHexString(); c.fillRect(-half + 1.1, 0, half * 2 - 2.2, tile); c.fillStyle = '#' + mute(tones.side.clone(), .3).getHexString(); for (const k of [-1, 1]) c.fillRect(k > 0 ? half + .8 : -edge, 0, edge - half - .8, tile); c.restore(); if (theme.road.rhythm !== false) rhythm(c);
  }, true);
  const roadM = lam({ map: paper, vertexColors: true }, { skin: theme.road.skin, edge, half, tile, key: 'road', road: true }), lit = theme.road.light ?? (() => '#fff'), u = d => (d + edge) / (2 * edge),
    side = (s, d) => new T.Color().copy(C(lit(s, d))).multiplyScalar(.72), cross = [-edge, -edge + 1, -half, -half / 2, 0, half / 2, half, edge - 1, edge].map((d, i, a) => ({ d, u: u(d), c: i % (a.length - 1) ? lit : side }));
  const vergeC = (s, d) => { const p = aside(track, s, d); return soilPaint(p.x, p.z, Math.abs(d), p.y, 1); }, groundM = theme.under ? null : lam({ map: theme.ground.map(), vertexColors: true });
  // Срезка поперёк ровная, а главная под ней уходит по уклону: пока они лежат вместе, полотно срезки ложится на поверхность главной
  const spot = {}, under = {}, lift = (s, d, b) => { const f = track.apart(s, b.s) / b.len * b.count; if (f > b.nose[0] + 12 / b.gap && f < b.nose[1] - 12 / b.gap) return 0; track.place(s, d, 0, spot, b.i); const { x, y, z } = spot, q = track.find(x, z, 0, b.s - 20, b.s + b.len + 20), k = 1 - smooth((Math.abs(q.d) - edge - 1) / 4); return k > 0 ? (track.at(q.s, under).y - y) * k : 0; };
  // Край, на который наехала другая полоса, прячется под неё
  const hide = (d, up, lane = 0) => s => (track.join(s, d, lane, -.4) ? up - 1.6 : up) + (lane ? lift(s, d, track.lanes[lane]) : 0), spread = g => { const q = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / theme.ground.tile, -q.getZ(i) / theme.ground.tile); return g; };
  const verge = (list, k, e = edge, lane = 0) => { const pts = [[e, -.02], [e + 1.6, -.05], [e + 2.8, -.6]].map(([d, up]) => ({ d: d * k, up: hide(d * k, up, lane), c: vergeC })); if (k < 0) pts.reverse(); return spread(ribbon(track, list, pts, { lane })); };
  const mesh = (g, m, name) => { const o = new T.Mesh(g, m); o.name = name; o.matrixAutoUpdate = false; group.add(o); return o; };
  const underM = lam({ vertexColors: true, side: T.DoubleSide });
  for (let i = 0; i < PARTS; i++) mesh(ribbon(track, rows(i), cross, { tile }), roadM, 'road');
  // theme.under: [[d от середины, up, цвет], …] слева направо по нижней стороне: дорога висит, земли нет (ground считается, но не рисуется)
  if (theme.under) { const pts = [...theme.under].reverse().map(([d, up, c]) => ({ d, up: Math.abs(d) >= edge && up > -1 ? hide(d, up) : up, c })); for (let i = 0; i < PARTS / 2; i++) mesh(ribbon(track, rows(i * 2, 2), pts), underM, 'verge'); }
  else {
    for (const k of [-1, 1]) for (let i = 0; i < PARTS / 2; i++) mesh(verge(rows(i * 2, 2), k), groundM, 'verge');
    for (const m of ground.mesh(soilPaint, groundM, theme.ground.tile)) group.add(m);
  }

  /* ---------- бортик: внутренняя грань точно на ±edge ---------- */
  const { step, wide, multiple = theme.curb.pieces.length } = theme.curb, pieces = theme.curb.pieces.map(p => Object.assign(new Shape(), p, { c: [...p.c] })); // копия: куски у темы общие на все постройки
  for (const o of pieces) for (let i = 0; i < o.c.length; i += 3) { const k = mute({ r: o.c[i], g: o.c[i + 1], b: o.c[i + 2] }, quiet * .8); o.c[i] = k.r; o.c[i + 1] = k.g; o.c[i + 2] = k.b; }
  for (const k of [-1, 1]) along(track, k * (edge + wide / 2), step, multiple).forEach(o => laid(o.s) && rim.put(pieces[o.i % pieces.length], { ...o, turn: [-k * o.tilt, -o.a + (k > 0 ? PI : 0), 0], size: [1, 1, o.size] }));

  landing.low ??= '#' + blend(tones.road, theme.pad.low, .42).getHexString();
  /* ---------- срезки ---------- */
  const nose = cutLook.nose ?? new Shape().add(lathe([[.95, 0], [1.08, .6], [1.08, .61], [1.15, 1.2], [1.15, 1.21], [1.08, 1.8], [1.08, 1.81], [.95, 2.3], [.8, 2.42], [0, 2.5]], 14), (x, y) => y > 1.805 || (y > .605 && y < 1.205) ? C('#ffffff') : C('#e8413a'));
  if (cuts.length) {
    const b0 = cuts[0], long = 13, low = C(cutLook.low ?? blend(tones.road, '#7a3c1c', .5)), high = C(cutLook.high ?? blend(low, '#ffffff', .1)), sideC = C(cutLook.side ?? blend(tones.side, low, .4)), css = c => '#' + C(c).getHexString();
    const boardsMap = picture(1024, 1024, (c, W, H) => {
      c.setTransform(W / (2 * b0.edge), 0, 0, -H / long, W / 2, H); const rndC = random(9); if (cutLook.draw) return cutLook.draw(c, { edge: b0.edge, half: b0.half, tile: long, rnd: rndC });
      c.fillStyle = css(sideC); c.fillRect(-b0.edge, 0, b0.edge * 2, long); const n = 13, h = long / n; // настил: доски поперёк
      for (let i = 0; i < n; i++) { c.fillStyle = css(blend(low, high, rndC())); c.fillRect(-b0.half, i * h, b0.half * 2, h); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-b0.half, i * h - .04, b0.half * 2, .08); }
      for (const k of [-1, 1]) { c.fillStyle = css(cutLook.edge); c.fillRect(k * (b0.half - .3) - .2, 0, .4, long); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(k * (b0.half + .08) - .08, 0, .16, long); }
      c.globalAlpha = .45; c.fillStyle = css(cutLook.edge); c.beginPath(); for (const [x, y] of [[-1.5, 4], [0, 5.6], [1.5, 4], [1.5, 5.1], [0, 6.7], [-1.5, 5.1]]) c.lineTo(x, y); c.fill(); c.globalAlpha = 1; // стрелка вперёд
    }, true), cutM = lam({ map: boardsMap, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { skin: cutLook.skin, edge: b0.edge, half: b0.half, tile: long, key: 'cut', road: true });
    const curbs = cutLook.curb ?? { step: 2.1, wide: .7, pieces: [[blend(cutLook.edge, '#7a3c1c', .35), cutLook.edge], ['#e0dcd4', '#ffffff']].map(p => new Shape().add(slab(.7, .95, 2.1), p)) };
    for (const b of cuts) {
      const OUT = 18, rate = b.len / b.own, at = {}, limits = new Map(), forkEnd = b.s + b.nose[0] / b.count * b.len, joinFrom = b.s + b.nose[1] / b.count * b.len, zoneLow = forkEnd + 12, zoneHigh = joinFrom - 12;
      // Докуда видно полотно срезки в точке s: до края асфальта главной дороги, а за концами плавный клин
      const limit = s => {
        if (limits.has(s)) return limits.get(s); let lo = -b.edge, hi = b.edge; const start = s < (b.s + b.s + b.len) / 2, shift = start ? b.from : b.to, k = sides.get(b)[start ? 0 : 1], away = start ? b.s - s : s - b.s - b.len;
        if (away > 0) { if (k !== Math.sign(shift)) lo = hi = 0; else { const inner = k * (half - Math.abs(shift)), outer = mix(k * b.edge, inner, smooth(away / OUT)); [lo, hi] = k > 0 ? [inner, outer] : [outer, inner]; } }
        else if (s < zoneLow || s > zoneHigh) {
          const deep = d => { track.place(s, d, 0, at, b.i); const q = track.find(at.x, at.z, 0, b.s - 20, b.s + b.len + 20); return k * q.d - half; }; let x = -b.edge, y = b.edge;
          if (deep(k * x) < 0) { if (deep(k * y) < 0) x = y; else for (let i = 0; i < 12; i++) { const m = (x + y) / 2; if (deep(k * m) < 0) x = m; else y = m; } if (k > 0) lo = Math.min(hi, y); else hi = Math.max(lo, -y); }
        }
        const v = [lo, hi]; limits.set(s, v); return v;
      };
      const base = [-b.edge, -b.half, -b.half / 2, 0, b.half / 2, b.half, b.edge], cutU = d => (d + b.edge) / (2 * b.edge), tint = C(cutLook.light), dim = tint.clone().multiplyScalar(.75);
      const list = steps(b.s - OUT, b.s + b.len + OUT, 1.6 * rate); list.push(b.s, b.s + b.len); list.sort((p, q) => p - q);
      mesh(ribbon(track, list, base.map(d => ({ d: s => { const [lo, hi] = limit(s); return clamp(d, lo, hi); }, up: s => { const [lo, hi] = limit(s); return .05 + lift(s, clamp(d, lo, hi), b); }, u: cutU, c: Math.abs(d) === b.edge ? dim : tint })), { lane: b.i, tile: long * rate }), cutM, 'cut');
      const inner = steps(b.s, b.s + b.len, 2 * rate);
      if (cutLook.flat) { /* лежит на вещи: ни низа, ни бортика */ } else if (theme.under || cutLook.deck) { // висит: низ срезки
        const e = b.edge, prof = theme.under ? theme.under.map(([d, up, c]) => [Math.abs(d) >= edge ? Math.sign(d) * (Math.abs(d) - edge + e) : d * e / edge, up, c]) : [[-e, -.02, gorge.wall[1]], [-e - 1, -.04, gorge.wall[1]], [-e - 1, -1.3, gorge.wall[0]], [e + 1, -1.3, gorge.wall[0]], [e + 1, -.04, gorge.wall[1]], [e, -.02, gorge.wall[1]]];
        mesh(ribbon(track, inner, [...prof].reverse().map(([d, up, c]) => ({ d, up: Math.abs(d) >= e ? hide(d, up, b.i) : s => up - (track.join(s, d, b.i, -.4) ? 1.2 : 0), c })), { lane: b.i }), underM, 'verge');
      } else for (const k of [-1, 1]) mesh(verge(inner, k, b.edge, b.i), groundM, 'verge');
      if (!cutLook.flat) for (const k of [-1, 1]) for (const o of along(track, k * (b.edge + curbs.wide / 2), curbs.step, 1, { lane: b.i, gap: wide })) rim.put(curbs.pieces[o.i % curbs.pieces.length], { x: o.x, y: o.y + lift(o.s, k * b.edge, b), z: o.z, turn: [-k * o.tilt, -o.a + (k > 0 ? PI : 0), 0], size: [1, 1, o.size] });
      // Нос: где бортики расходятся, стоят мягкие бочки, чем шире просвет, тем крупнее
      for (const [from, way, side] of [[forkEnd, 1, sides.get(b)[0]], [joinFrom, -1, sides.get(b)[1]]]) {
        const k = -Math.sign(side) * (b.edge + curbs.wide), gapAt = s => { const p = aside(track, s, k, 0, {}, b.i), q = nearMain(p.x, p.z) - edge - wide; return [p, q]; }; let s = from - way * 12, n = 0;
        for (let i = 0; i < 90 && n < 3; i++, s += way * .5) { const [p, q] = gapAt(s), r = [.55, .85, 1.2][n]; if (q < r * 2.1) continue; const m = -Math.sign(side) * q / 2, x = p.x + Math.cos(p.a) * m, z = p.z + Math.sin(p.a) * m; land.put(nose, { x, y: p.y - .1, z, size: r / 1.15 }); taken.push({ x, z, r: r + .4 }); n++; s += way * r; }
      }
    }
  }

  /* ---------- столбики за бортиком: частый ритм у самой дороги. theme.marks: { shape, step } или false ---------- */
  if (theme.marks !== false) {
    const mark = theme.marks?.shape ?? new Shape().add(cube(.34, 2.2, .34).translate(0, 1, 0), theme.sign.rim).add(cube(.4, .42, .4), theme.sign.back, { at: [0, 1.6, 0] }), far = edge + Math.max(wide, .6) + .45;
    for (const k of [-1, 1]) for (const o of along(track, k * far, theme.marks?.step ?? 6.5)) if (near(o.x, o.z) > far - .2) rim.put(mark, { x: o.x, y: o.y, z: o.z, turn: -o.a + (k > 0 ? PI : 0) });
    for (const b of cuts) for (const k of [-1, 1]) for (const o of along(track, k * (b.edge + far - edge), theme.marks?.step ?? 6.5, 1, { lane: b.i })) if (near(o.x, o.z) > far - .2) rim.put(mark, { x: o.x, y: o.y, z: o.z, turn: -o.a + (k > 0 ? PI : 0) });
  }

  /* ---------- краска на дороге: клетка старта и стрелки перед поворотами ---------- */
  const paint = new Shape(), white = theme.road.ink, dark = theme.road.dark, merge = g => { const base = paint.p.length / 3; for (const k of ['position', 'normal', 'color']) paint[k[0]].push(...g.attributes[k].array); for (const q of g.index.array) paint.i.push(base + q); };
  const cells = 16, size = half * 2 / cells;
  for (let r = 0; r < 4; r++) for (let q = 0; q < cells; q++) { const d = -half + q * size, c = (r + q) % 2 ? dark : white; merge(ribbon(track, [(r - 2) * size, (r - 1) * size], [{ d, c }, { d: d + size, c }], { lift: .035 })); }
  const turns = [], signs = []; // turns: { s: начало, k: сторона, power }
  for (let i = 0, last = -99; i < track.count; i++) {
    const s = i * track.gap, k = track.curve(s), was = track.curve(s - 14); if (Math.abs(k) > 1 / 72 && (Math.abs(was) < 1 / 72 || was * k < 0) && s - last > 45 && s > 60) { turns.push({ s, k: Math.sign(k) }); last = s; }
  }
  let onIce = false, ink = null; const arrow = (s, d, k) => { onIce = track.zone(s + 4) === 'ice'; // изогнутая стрелка: полоса вперёд, потом наконечник в сторону поворота
    const line = [[0, 0], [2.2, 0], [4, .25], [5.4, .95], [6.4, 2]], w = .5;
    for (let i = 1; i < line.length; i++) { const [a, x] = line[i - 1], [b, y] = line[i], q = (s0, d0) => ({ s: s0, d: d0 }), cut = i === line.length - 1 ? .15 : 0;
      quad(q(s + a + (i > 2 ? .35 : 0), d + k * (x - w)), q(s + a - (i > 2 ? .35 : 0), d + k * (x + w)), q(s + b + (i > 1 ? .35 : 0) + cut, d + k * (y - w)), q(s + b - (i > 1 ? .35 : 0) - cut, d + k * (y + w)), k); }
    quad({ s: s + 7.9, d: d + k * 1.1 }, { s: s + 5, d: d + k * 2.6 }, { s: s + 7.3, d: d + k * 3.7 }, { s: s + 7.3, d: d + k * 3.7 }, k);
  };
  function quad(a, b, c, e, k) { // точки дороги; k < 0: зеркало, порядок обратный
    const base = paint.p.length / 3, col = C(ink ?? (onIce ? dark : white)); for (const o of [a, b, c, e]) { const p = track.place(o.s, o.d, .035 + track.shelf(o.s)); paint.p.push(p.x, p.y, p.z); paint.n.push(0, 1, 0); paint.c.push(col.r, col.g, col.b); }
    if (k > 0) paint.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); else paint.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const forked = s => cuts.some(b => Math.abs(track.apart(s, b.s - 22)) < 34); // перед развилкой только её стрелки
  for (const t of turns) for (const back of [40, 24]) { const s = t.s - back; if (!paved(track, s - 2) || !paved(track, s + 12) || forked(s) || track.skies.some(q => track.wrap(s + 8 - q.s - q.len + DECK) < (landing.long ?? LANDING) + 8)) continue; if (track.ramps.some(r => r.ledge ? track.wrap(s + 15 - r.s - r.len) < 40 : track.wrap(s + 10 - r.s) < 24)) continue; for (const d of [-half * .5, half * .5]) arrow(s, d - t.k * 1.2, t.k); }
  ink = cutLook.edge; for (const b of cuts) for (const back of [50, 36, 22, 8]) { const k = sides.get(b)[0], s = b.s - back; if (paved(track, s - 2) && !track.ramps.some(r => track.wrap(s + 8 - r.s) < r.len + 8)) arrow(s, k * half * .62 - k * 1.2, k); } ink = null;
  const span = (p, more) => steps(p.d - p.wide / 2 - more, p.d + p.wide / 2 + more, track.tube(p.s) ? .8 : 9); // в трубе площадка гнётся по стенке
  const onTop = s => track.shelf(s); // у края стола линия дороги уже спустилась, а стрелка лежит на столе
  const padFrame = track.pads.map(p => ribbon(track, steps(p.s - .3, p.s + p.len + .3, 1), span(p, .3).map(d => ({ d, up: onTop, c: theme.pad.rim })), { lift: .035 })); padFrame.forEach(merge);
  mesh(paint.geometry(), lam({ vertexColors: true, ...OFFSET }), 'paint');

  /* ---------- зоны: лёд и бегущая лента во всю ширину полотна. Цвета: theme.ice, theme.belt = [тёмный, светлый] ---------- */
  ticks.push(t => { breeze.u.time_.value = calm ? t * .35 : t; }); const zoneTime = { value: 0 };
  for (const kind of ['ice', 'belt']) {
    const list = track.zones.filter(z => z.kind === kind); if (!list.length) continue; const tone = [].concat(theme[kind] ?? (kind === 'ice' ? '#8fdcff' : ['#2b3a67', '#ffd23f']));
    const [low, high] = tone.length > 1 ? tone : kind === 'ice' ? [tone[0], '#ffffff'] : [blend(tone[0], '#101830', .65), tone[0]];
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, ...OFFSET, defines: { [kind === 'ice' ? 'ICE' : 'BELT']: 1 }, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), low: { value: C(low) }, high: { value: C(high) }, time: zoneTime },
      vertexShader: `varying vec2 p;varying float ends;varying vec3 at;attribute float len;
        #include <fog_pars_vertex>
        void main(){p=uv;ends=len;vec4 g=modelMatrix*vec4(position,1.);at=position;vec4 mvPosition=viewMatrix*g;gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `varying vec2 p;varying float ends;varying vec3 at;uniform vec3 low,high;uniform float time;
        #include <fog_pars_fragment>
        float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
        void main(){float half_=${half.toFixed(2)},side=half_-abs(p.x),a,near_=min(p.y,ends-p.y);vec3 c;
        #ifdef ICE
          float wave=n(p*vec2(.45,.22))*1.6;side+=wave-1.;a=smoothstep(0.,.7,side)*smoothstep(-1.,5.,near_+wave*2.5-2.5);
          c=mix(low,high,.2*n(p*vec2(.16,.07)+3.));
          float r=abs(n(p*.34+7.)-.5);c=mix(c,high,.5*smoothstep(.035,0.,r));c=mix(c,low*.72,.35*smoothstep(.03,0.,abs(n(p*vec2(.5,.27)+30.)-.5)));
          vec3 e=normalize(at-cameraPosition/${K.toFixed(3)});vec2 g=e.xz/max(-e.y+.12,.05);float shine=n(g*.9+at.xz*.045);c+=(high-c)*smoothstep(.66,.9,shine)*.6;
          c=mix(c,high,smoothstep(1.3,.2,side)*.75);a*=.95;
        #else
          a=smoothstep(0.,.12,side)*smoothstep(0.,4.,near_);float rail=step(side,.75),y=p.y-time;
          float v=fract((y+abs(p.x)*.55)/6.),w=fwidth((y+abs(p.x)*.55)/6.)+.01,q=smoothstep(0.,w,v)*(1.-smoothstep(.42,.42+w,v));
          c=mix(low,high,mix(.33,q*(.55+.45*smoothstep(0.,.42,v)),mix(.28,1.,smoothstep(7.,28.,vFogDepth))));float slat=smoothstep(.1,.03,abs(fract(y/1.5)-.5))*smoothstep(90.,25.,length(at-cameraPosition/${K.toFixed(3)}));c=mix(c,low*.6,slat*.35);
          c=mix(c,mix(high,vec3(1.),.6),rail);a*=.97;
        #endif
          gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    for (const z of list) {
      const g = ribbon(track, steps(z.s, z.s + z.len, 2), [{ d: -half, u: -half }, { d: 0, u: 0 }, { d: half, u: half }], { lift: .025 }), v = g.attributes.uv; for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) - z.s);
      g.setAttribute('len', new T.BufferAttribute(new Float32Array(v.count).fill(z.len), 1)); mesh(g, m, 'zone').renderOrder = 1;
      // На въезде и выезде по бокам флажки цвета зоны: видно издалека
      const flag = new Shape().add(slab(.4, 6, .4), high).add(slab(.55, 1.2, .55), low, { at: [0, 0, 0] }).add(cut([[0, 0], [2.6, .9], [0, 1.8]], .16), kind === 'ice' ? low : high, { at: [.2, 4.1, 0] }).add(new T.OctahedronGeometry(.55), high, { at: [0, 6.4, 0] });
      for (const s of [z.s, z.s + z.len]) for (const k of [-1, 1]) { const p = aside(track, s, k * (edge + 2.4)); if (near(p.x, p.z) < edge + 1.6) continue; glow.put(flag, { x: p.x, y: p.y - .3, z: p.z, turn: -p.a + (k > 0 ? 0 : PI) }); taken.push({ x: p.x, z: p.z, r: 1 }); }
    }
  }
  if (!calm) ticks.push(t => { zoneTime.value = t * 11 % 600; });

  /* ---------- площадки ускорения ---------- */
  const chevron = picture(256, 256, (c, W, H) => {
    c.fillStyle = theme.pad.low; c.fillRect(0, 0, W, H); c.lineJoin = 'miter'; c.lineWidth = 56; c.strokeStyle = theme.pad.high;
    for (const y of [-H, 0, H]) { c.beginPath(); c.moveTo(-20, y + H * .98); c.lineTo(W / 2, y + H * .32); c.lineTo(W + 20, y + H * .98); c.stroke(); }
  }, true);
  const padParts = new Shape(), padUv = [];
  for (const p of track.pads) { const g = ribbon(track, steps(p.s, p.s + p.len, 1), span(p, 0).map(d => ({ d, up: onTop, u: (d - p.d) / p.wide + .5 })), { lift: .06 }), base = padParts.p.length / 3, v = g.attributes.uv;
    for (const k of ['position', 'normal', 'color']) padParts[k[0]].push(...g.attributes[k].array); for (const q of g.index.array) padParts.i.push(base + q); for (let i = 0; i < v.count; i++) padUv.push(v.getX(i), (v.getY(i) - p.s) / 3.5); }
  const padG = padParts.geometry(); padG.setAttribute('uv', new T.Float32BufferAttribute(padUv, 2));
  mesh(padG, steady(new T.MeshBasicMaterial({ map: chevron, ...OFFSET, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), .4), 'pad'); if (!calm) ticks.push(t => { chevron.offset.y = -(t * 1.1 % 1); });

  /* ---------- трамплины: полосатый клин ровно по ramp(s) ---------- */
  const stripes = picture(512, 256, (c, W, H) => {
    c.fillStyle = theme.ramp.low; c.fillRect(0, 0, W, H); c.fillStyle = `#${blend(theme.ramp.high, theme.ramp.low, .3).getHexString()}`; const n = 6, q = W / n;
    for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(i * q, H); c.lineTo((i + .5) * q, H * .5); c.lineTo((i + 1) * q, H); c.lineTo((i + 1) * q, H * .5); c.lineTo((i + .5) * q, 0); c.lineTo(i * q, H * .5); c.fill(); }
  }, true);
  let bounce = null; const wedge = steady(lam({ map: stripes, ...OFFSET })), face = new Shape();
  for (const r of track.ramps) {
    if (r.ledge) continue; // край вещи: верх уже есть, его ставит сам мир
    const list = steps(r.s, r.s + r.len, 1), up = s => r.high * clamp((s - r.s) / r.len), top = ribbon(track, list, [{ d: -edge, up, u: 0 }, { d: 0, up, u: 1.5 }, { d: edge, up, u: 3 }], { tile: 4.5 }), v = top.attributes.uv;
    for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) - r.s / 4.5); top.computeVertexNormals(); mesh(top, wedge, 'ramp');
    const strip = (pts) => { for (let i = 1; i < pts.length; i++) { const base = face.p.length / 3, [a, b] = [pts[i - 1], pts[i]], q = [a[0], b[0], a[1], b[1]], n = V3(b[0], a[0]).cross(V3(a[1], a[0])).lengthSq() ? V3(b[0], a[0]).cross(V3(b[1], a[0])).normalize() : new T.Vector3(0, 1, 0), c = C(i % 2 ? theme.ramp.low : theme.ramp.high);
      for (const o of q) { face.p.push(o.x, o.y, o.z); face.n.push(n.x, n.y, n.z); face.c.push(c.r * .8, c.g * .8, c.b * .8); } face.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); } };
    const col = (s, d) => [track.place(s, d, -.05), track.place(s, d, up(s))]; // низ, верх
    strip(list.map(s => col(s, edge)).reverse()); strip(list.map(s => col(s, -edge)));
    strip(steps(-edge, edge, 1.6).map(d => col(r.s + r.len, d)));
  }
  function V3(a, b) { return new T.Vector3(a.x - b.x, a.y - b.y, a.z - b.z); }
  if (face.p.length) mesh(face.geometry(), lam({ vertexColors: true, side: T.DoubleSide }), 'ramp');

  /* ---------- батуты: обод стоит, шляпка пружинит, над ней плывут вверх стрелки. theme.spring: { base, cap, ink, round } ---------- */
  if (track.springs.length) {
    const { base: low, cap: skin, ink: tint, round = false } = theme.spring, R = track.springs[0].r, rims = new Shape(), n = 14, lid = new Shape(), mark = new Shape(), dummy = new T.Object3D();
    for (let i = 0; i < n; i++) rims.add(ring(R - .24, .26, 6, 3, TAU / n).rotateX(PI / 2).rotateY(i / n * TAU), i % 2 ? tint : low, { at: [0, .2, 0] });
    if (round) { lid.add(lathe([[R - .4, 0], [R - .55, .3], [R * .6, .62], [R * .3, .78], [0, .82]], 22), skin); for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, far = i < 6 ? R * .6 : 0; lid.add(cyl(.36, .3, .09, 10), tint, { at: [Math.cos(a) * far, i < 6 ? .56 : .78, Math.sin(a) * far] }); } }
    else { lid.add(cyl(R - .3, R - .3, .3, 26), skin); for (const [far, wide] of [[R * .66, .16], [R * .3, .2]]) lid.add(new T.RingGeometry(far - wide, far + wide, 26).rotateX(-PI / 2), tint, { at: [0, .33, 0] }); }
    mark.add(cut([[-1, -.35], [0, .45], [1, -.35], [1, .15], [0, .95], [-1, .15]], .14), tint);
    const bodies = new T.InstancedMesh(rims.geometry(), lam({ vertexColors: true }), track.springs.length), lids = new T.InstancedMesh(lid.geometry(), lam({ vertexColors: true, side: T.DoubleSide }), track.springs.length), marks = new T.InstancedMesh(mark.geometry(), new T.MeshBasicMaterial({ vertexColors: true }), track.springs.length * 3);
    for (const m of [bodies, lids, marks]) { m.frustumCulled = false; m.name = 'spring'; group.add(m); }
    const spots = track.springs.map(p => { const q = track.place(p.s, p.d); return { x: q.x, y: q.y + .03, z: q.z, a: q.a, pitch: Math.atan(q.slope ?? 0) }; }), put = (m, i, o, up, sx, sy) => { dummy.position.set(o.x, o.y + up, o.z); dummy.rotation.set(o.pitch, -o.a, 0, 'YXZ'); dummy.scale.set(sx, sy, sx); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
    spots.forEach((o, i) => put(bodies, i, o, 0, 1, 1));
    bounce = (time, race) => {
      spots.forEach((o, i) => {
        const gone = race ? race.time - (race.springs?.[i] ?? -99) : 99, kick = gone >= 0 && gone < 1.2 && !calm ? Math.exp(-gone * 4) * Math.cos(gone * 24) : 0; put(lids, i, o, .02, 1 + kick * .06, Math.max(.2, 1 - kick * .75));
        for (let j = 0; j < 3; j++) { const t = calm ? (j + .5) / 3 : (time * .7 + j / 3 + i * .17) % 1, size = Math.sin(t * PI) ** .5 * .8; put(marks, i * 3 + j, o, 1.1 + t * 2.7, Math.max(.001, size), Math.max(.001, size)); }
      }); lids.instanceMatrix.needsUpdate = marks.instanceMatrix.needsUpdate = true;
    };
  }

  /* ---------- щиты со стрелками снаружи поворотов ---------- */
  const sign = theme.sign, board = k => {
    const o = new Shape(); o.add(slab(.34, 3.6, .34), sign.post, { at: [-1.3, -1, -.2] }).add(slab(.34, 3.6, .34), sign.post, { at: [1.3, -1, -.2] }).add(slab(4.1, 2.9, .3), sign.rim, { at: [0, 1.2, 0] }).add(slab(4.12, 2.92, .1), sign.post, { at: [0, 1.19, -.15] }).add(slab(3.7, 2.5, .1), sign.back, { at: [0, 1.4, .17] });
    for (const x of [-.85, .75]) o.add(cut([[-.75, -1], [0, -1], [.85, 0], [0, 1], [-.75, 1], [.1, 0]].map(([a, b]) => [a * k, b]), .1), sign.ink, { at: [x * k, 2.65, .25] }); if (sign.foot) o.shape(sign.foot); return o;
  }, boards = { 1: board(1), [-1]: board(-1) };
  for (const t of turns) for (let q = 0; q < 14; q++) {
    const s = t.s + 5 + q * 9, k = track.curve(s); if (k * t.k < 1 / 80) { if (q > 2) break; continue; } if (signs.some(o => Math.hypot(o.x - track.place(s, 0).x, o.z - track.place(s, 0).z) < edge + 5)) continue; const p = aside(track, s, -t.k * (edge + (sign.far ?? 3.75))); if (near(p.x, p.z) < edge + (sign.far ?? 3.75) - .15 || !paved(track, s - 3) || !paved(track, s + 3)) continue;
    signs.push(p); w.set(boards[t.k], p.x, p.z, { r: 1, size: sign.size ?? 1, turn: -p.a + t.k * .4, shade: 2.2, force: true, sink: .1, to: glow });
  }

  for (const b of cuts) for (let i = 4, last = -99; i < b.count - 6; i++) { // и на срезках, через каждые восемь метров поворота
    const k = b.k[i]; if (Math.abs(k) < 1 / 58 || (i - last) * b.gap < 9) continue; const s = b.s + i / b.count * b.len, p = aside(track, s, -Math.sign(k) * (b.edge + (sign.far ?? 3.75) - .35), 0, {}, b.i); if (near(p.x, p.z) < edge + (sign.far ?? 3.75) - .55 || taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 2)) continue; last = i; w.set(boards[Math.sign(k)], p.x, p.z, { r: 1, size: .8 * (sign.size ?? 1), turn: -p.a + Math.sign(k) * .4, shade: 1.8, force: true, sink: .1, to: glow });
  }

  /* ---------- указатели срезок: ворота над въездом и щит заранее ---------- */
  if (cuts.length) {
    const S = cutLook.sign, W = 1024, words = picture(W, 768, c => { // три строки: ворота, щит вправо, щит влево
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = S.back; c.fillRect(0, 0, W, 768); c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round';
      const chev = (x, y, k, n) => { c.strokeStyle = cutLook.edge; c.lineWidth = 30; for (let i = 0; i < n; i++) { const u = x + k * i * 62; c.beginPath(); c.moveTo(u, y - 62); c.lineTo(u + k * 52, y); c.lineTo(u, y + 62); c.stroke(); } }, say = (x, y, w, size) => { c.font = `900 ${size}px Unbounded, "Arial Black", sans-serif`; c.fillStyle = S.ink; c.fillText(cutLook.name, x, y, w); };
      for (let i = 0; i < 3; i++) { c.strokeStyle = S.rim; c.lineWidth = 16; c.strokeRect(12, i * 256 + 12, W - 24, 232); }
      say(W / 2, 134, 640, 128); chev(70, 128, 1, 2); chev(W - 70, 128, -1, 2); say(400, 390, 640, 128); chev(776, 384, 1, 3); say(624, 646, 640, 128); chev(248, 640, -1, 3);
    });
    document.fonts?.load?.('900 100px Unbounded', cutLook.name).then(() => words.redraw()).catch(() => {});
    const plates = { p: [], uv: [], i: [] }, plate = (m, w2, y0, y1, row) => { const o = plates.p.length / 3; for (const [x, y] of [[-w2, y0], [w2, y0], [w2, y1], [-w2, y1]]) plates.p.push(m.x + Math.cos(m.t) * x + Math.sin(m.t) * m.z0, m.y + y, m.z - Math.sin(m.t) * x + Math.cos(m.t) * m.z0); plates.uv.push(0, 1 - (row + 1) / 3, 1, 1 - (row + 1) / 3, 1, 1 - row / 3, 0, 1 - row / 3); plates.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const post = cuts[0].edge + 1.5, gate = cutLook.gate?.(post) ?? new Shape().add(cyl(.42, .36, 10.6, 8), [cutLook.sign.rim, cutLook.edge], { at: [-post, -.4, 0] }).add(cyl(.42, .36, 10.6, 8), [cutLook.sign.rim, cutLook.edge], { at: [post, -.4, 0] }).add(ball(.7, 10, 7), cutLook.edge, { at: [-post, 10.5, 0] }).add(ball(.7, 10, 7), cutLook.edge, { at: [post, 10.5, 0] }).add(cube(post * 2, 3.3, .4), blend(S.back, '#101018', .3), { at: [0, 8.3, 0] });
    const stand = new Shape().add(slab(.4, 5, .4), S.rim, { at: [-2.6, -1, -.25] }).add(slab(.4, 5, .4), S.rim, { at: [2.6, -1, -.25] }).add(cube(8.6, 2.5, .3), S.rim, { at: [0, 4.6, 0] });
    for (const b of cuts) {
      const k = sides.get(b)[0]; let s = b.s + b.nose[0] / b.count * b.len; for (let i = 0; i < 60; i++, s += .7) { const p = aside(track, s, -k * post, 0, {}, b.i); if (nearMain(p.x, p.z) > edge + 1.6) break; }
      const g = aside(track, s, 0, 0, {}, b.i); land.put(gate, { x: g.x, y: g.y, z: g.z, turn: -g.a }); plate({ x: g.x, y: g.y, z: g.z, t: -g.a, z0: .24 }, post - .5, 6.75, 9.85, 0); for (const d of [-post, post]) { const p = aside(track, s, d, 0, {}, b.i); taken.push({ x: p.x, z: p.z, r: 1 }); }
      if (cutLook.stand !== false) for (const back of [30, 24, 36, 42, 18, 48]) { const p = aside(track, b.s - back, k * (edge + 5.8)); if (near(p.x, p.z) < edge + 5.4 || !paved(track, b.s - back) || ground.drop(p.x, p.z) > .5 || taken.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 3.5)) continue;
        const t = -p.a - k * .3; land.put(stand, { x: p.x, y: p.y, z: p.z, turn: t }); plate({ x: p.x, y: p.y, z: p.z, t, z0: .18 }, 4.1, 3.55, 5.65, k > 0 ? 1 : 2); taken.push({ x: p.x, z: p.z, r: 4 }); break; }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(plates.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(plates.uv, 2)); g.setIndex(plates.i); mesh(g, new T.MeshBasicMaterial({ map: words }), 'sign');
  }

  /* ---------- труба ---------- */
  const pipes = track.tubes.filter(q => q.fold === 1), bowls = track.tubes.filter(q => q.fold < 1);
  if (pipes.length) {
    const L = tubeLook, inner = new T.ShaderMaterial({ transparent: true, fog: true, defines: L.windows === false ? {} : { GLASS: 1 }, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), low: { value: C(L.low) }, high: { value: C(L.high) }, ring: { value: C(L.ring) }, line: { value: C(L.line) }, ink: { value: C(L.ink) }, glass: { value: C(L.glass) }, road: { value: tones.road.clone().multiplyScalar(.9) }, time_: breeze.u.time_ },
      vertexShader: `attribute vec2 fold;varying vec2 p;varying vec2 f;
        #include <fog_pars_vertex>
        void main(){p=uv;f=fold;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      // p.x: −1…1 вокруг, 0 дно; p.y: метры вдоль; f.x: свёрнуто ли; f.y: метров до ближайшего конца; dim: 1 вдали, у самой камеры .1.
      // Кольца летят навстречу по четыре в секунду. Вблизи они во всё окно, поэтому тают: иначе это мигание
      fragmentShader: `varying vec2 p;varying vec2 f;uniform vec3 low,high,ring,line,ink,glass,road;uniform float time_;${NOISE}
        #include <fog_pars_fragment>
        float band(float v,float w,float a,float b){w=w*.75+1e-4;return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}
        void main(){float u=abs(p.x),wy=fwidth(p.y),wu=fwidth(p.x),far=smoothstep(1.2,.25,wy),y=p.y/7.5,cell=floor(y),fy=y-cell,v=u*6.,sec=floor(v),fv=v-sec,a=1.,dim=mix(.1,1.,smoothstep(8.,30.,vFogDepth));
          vec3 c=mix(low,high,smoothstep(0.,1.,u));c*=1.+.07*(mod(cell,2.)*2.-1.)*far;
          ${L.skin ?? ''}
          c=mix(c,line,.55*(band(fv,wu*6.,-1.,.035)+band(fv,wu*6.,.965,2.))*step(.5,v)*step(v,5.6));
        #ifdef GLASS
          float win=(sec==2.||sec==4.)?band(fv,wu*6.,.16,.84)*band(fy,wy/7.5,.24,.9)*smoothstep(.97,.999,f.x):0.;float edge=(sec==2.||sec==4.)?band(fv,wu*6.,.1,.9)*band(fy,wy/7.5,.21,.93)*smoothstep(.97,.999,f.x):0.;
          c=mix(c,ring,edge*.8);c=mix(c,glass,win);a=mix(1.,.2,win);
        #endif
          c=mix(c,ring,band(fy,wy/7.5,.04,.13)*mix(.35,.85,far)*dim);
          c=mix(c,ink,band(u,wu,-1.,.014)*band(fract(p.y/3.75),wy/3.75,.2,.7)*far*.9);
          c=mix(road,c,smoothstep(0.,9.,f.y));gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    const shell = lam({ vertexColors: true }), a = C(L.out[0]), b = C(L.out[1]), R = TUBE + .4, rib = new Shape().add(ring(R + .15, .32, 5, 26), L.rib);
    const portal = L.gate?.(R + .3) ?? (() => { const o = new Shape(), n = 16; for (let i = 0; i < n; i++) o.add(ring(R + 1.35, .95, 7, 4, TAU / n), i % 2 ? L.out[0] : L.out[1], { turn: [0, 0, i / n * TAU] }); for (let i = 0; i < 8; i++) { const q = (i + .5) / 8 * TAU; o.add(ball(.55, 8, 6), L.rib, { at: [Math.cos(q) * (R + 1.35), Math.sin(q) * (R + 1.35), .85] }); } return o; })();
    // Большие ворота там, где дорога только начинает сворачиваться: видно издалека, проезжаешь под ними
    const hall = L.arch === false ? null : L.arch ?? (() => { const o = new Shape(), n = 15, G = edge + 3; for (let i = 0; i < n; i++) o.add(ring(G, 1, 7, 3, PI / n), i % 2 ? L.out[1] : L.out[0], { at: [0, .4, 0], turn: [0, 0, i / n * PI] }); for (let i = 1; i < n; i += 2) { const q = (i + .5) / n * PI; o.add(ball(.6, 8, 6), L.rib, { at: [Math.cos(q) * G, Math.sin(q) * G + .4, .9] }); } return o; })();
    const saddle = L.legs ?? (theme.under ? false : new Shape().add(ring(R + .5, .5, 5, 12, PI * .74), L.rib, { at: [0, TUBE, 0], turn: [0, 0, -PI / 2 - PI * .37] }).add(slab(1.1, 7, 1.3), [blend(L.out[0], '#202030', .4), L.out[0]], { at: [-4.9, -5.6, 0] }).add(slab(1.1, 7, 1.3), [blend(L.out[0], '#202030', .4), L.out[0]], { at: [4.9, -5.6, 0] }));
    for (const q of pipes) {
      const rowsT = steps(q.s, q.s + q.len, 1.5), N = 40, around = Array.from({ length: N + 1 }, (_, i) => i / N * 2 - 1), g = ribbon(track, rowsT, around.map(f => ({ d: s => f * track.lim(s), u: f }))), v = g.attributes.uv, fold = new Float32Array(v.count * 2);
      for (let i = 0; i < v.count; i++) { const s = v.getY(i); fold[i * 2] = track.tube(s); fold[i * 2 + 1] = Math.min(s - q.s, q.s + q.len - s); v.setY(i, s - q.s); } g.setAttribute('fold', new T.BufferAttribute(fold, 2)); mesh(g, inner, 'tube').renderOrder = 0;
      mesh(ribbon(track, rowsT, [...around].filter((_, i) => i % 2 === 0).reverse().map(f => ({ d: s => f * track.lim(s), up: -.4, c: s => Math.floor((s - q.s) / 7.5) % 2 ? a : b }))), shell, 'tube');
      const n = shell && group.children.at(-1).geometry.attributes.normal; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
      for (const [s0, s1] of [[q.s, q.s + BEND], [q.s + q.len - BEND, q.s + q.len]]) for (const k of [-1, 1]) { const mid = track.at((s0 + s1) / 2); land.put(new Shape().add(pipe(steps(s0, s1, 2.4).map(s => { const p = track.place(s, k * track.lim(s) * .996, -.15); return [p.x, p.y, p.z]; }), .42, 24, 7), (x, y, z) => C(L.rib)), { by: [mid.x, mid.z] }); } // край полотна, пока оно сворачивается
      if (hall) for (const [s, k] of [[q.s - 1.5, 0], [q.s + q.len + 1.5, PI]]) { const p = track.at(s); glow.put(hall, { x: p.x, y: p.y, z: p.z, turn: -p.a + k }); for (const d of [-edge - 3, edge + 3]) { const o = aside(track, s, d); taken.push({ x: o.x, z: o.z, r: 1.8 }); } }
      for (let s = q.s + BEND + 7.5, i = 0; s < q.s + q.len - BEND - 3; s += 7.5, i++) { const p = track.at(s), turn = [Math.atan(p.slope), -p.a, 0]; land.put(rib, { x: p.x, y: p.y + TUBE, z: p.z, turn }); if (saddle && i % 2) land.put(saddle, { x: p.x, y: p.y, z: p.z, turn: -p.a }); }
      for (const [s, k] of [[q.s + BEND, 0], [q.s + q.len - BEND, PI]]) { const p = track.at(s); glow.put(portal, { x: p.x, y: p.y + TUBE, z: p.z, turn: -p.a + k }); lights.push({ x: p.x, y: p.y + TUBE * 2 + 2, z: p.z, size: 6, tint: blend(L.rib, '#000000', .5) }); }
    }
  }

  /* ---------- жёлоб: края дороги загнуты вверх, снаружи короб на стойках, по кромке перила ---------- */
  if (bowls.length) {
    const L = own('bowl'), LIM = track.lim(bowls[0].s + bowls[0].len / 2), long = 12, a = C(L.out[0]), b = C(L.out[1]);
    const sheet = picture(1024, 512, (c, W2, H2) => { // метры: x от −LIM до LIM, y от 0 вперёд до long
      c.setTransform(W2 / (2 * LIM), 0, 0, -H2 / long, W2 / 2, H2); if (L.draw) return L.draw(c, { wide: LIM, half, tile: long, rnd: random(11) }); const r = random(11), n = 20, q = LIM * 2 / n;
      for (let i = 0; i < n; i++) { const x = -LIM + i * q, m = Math.abs(x + q / 2) / LIM; c.fillStyle = '#' + blend(blend(L.low, L.high, m), '#ffffff', r() * .07).getHexString(); c.fillRect(x, 0, q + .02, long); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x - .04, 0, .08, long); c.fillRect(x, r() * long, q, .08); }
      for (const k of [-1, 1]) { c.fillStyle = L.line; c.globalAlpha = .8; c.fillRect(k * half - .12, 0, .24, long); c.globalAlpha = .55; for (const o of [0, long / 2]) { c.beginPath(); for (const [x, y] of [[10.4, 1.2], [13.4, 3], [10.4, 4.8], [10.4, 3.7], [11.7, 3], [10.4, 2.3]]) c.lineTo(k * x, y + o); c.fill(); } c.globalAlpha = 1; } // стрелки вверх по стенке
    }, true), inside_ = lam({ map: sheet, vertexColors: true }, { skin: L.skin, edge: LIM, half: LIM, tile: long, key: 'bowl', road: true }), outside = lam({ vertexColors: true });
    const lip = new Shape(), foot = L.leg ?? new Shape().add(slab(.6, 1, .6), [blend(L.out[0], '#202030', .35), L.out[0]]);
    for (const q of bowls) {
      const list = steps(q.s, q.s + q.len, 1.5), N = 28, around = Array.from({ length: N + 1 }, (_, i) => i / N * 2 - 1), tint = blend('#ffffff', tones.road, .35);
      mesh(ribbon(track, list, around.map(f => ({ d: s => f * track.lim(s), u: (f + 1) / 2, c: s => blend(tint, '#ffffff', smooth(Math.min(s - q.s, q.s + q.len - s) / 10)) })), { tile: long }), inside_, 'bowl');
      const back = ribbon(track, list, around.filter((_, i) => i % 2 === 0).reverse().map(f => ({ d: s => f * track.lim(s) * 1.012, up: -.45, c: s => Math.floor((s - q.s) / 6) % 2 ? a : b }))), n = back.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= -1; mesh(back, outside, 'bowl');
      for (const k of [-1, 1]) {
        const pts = steps(q.s, q.s + q.len, 3).map(s => { const p = track.place(s, k * track.lim(s), .1); return [p.x, p.y, p.z]; }); lip.add(pipe(pts, .4, pts.length * 2, 7), L.lip); // перила
        for (let s = q.s + 7, i = 0; s < q.s + q.len - 6; s += 7, i++) { const p = track.place(s, k * track.lim(s), -.3), g = ground.height(p.x, p.z), tall = p.y - g + .6; if (tall < 1.2 || theme.under) continue; const x = p.x + Math.cos(p.a) * k * .5, z = p.z + Math.sin(p.a) * k * .5; if (near(x, z) < edge - 1.5) continue; land.put(foot, { x, y: g - .6, z, turn: -p.a, size: [1, tall, 1] }); taken.push({ x, z, r: 1 });
          if (i % 2) { land.put(new Shape().add(ball(.62, 10, 7), L.lamp), { x: p.x, y: p.y + .9, z: p.z }); lights.push({ x: p.x, y: p.y + 1, z: p.z, size: 2.6, tint: blend(L.lamp, '#000000', .45) }); } }
      }
      // Ворота на въезде и выезде: два столба и флажки между ними
      const P = edge + 2.2, gate = L.gate?.(P) ?? (() => { const o = new Shape(); for (const k of [-1, 1]) o.add(cyl(.5, .4, 11.5, 9), (x, y) => Math.floor(y / 1.6) % 2 ? C(L.lip) : C('#ffffff'), { at: [k * P, -.5, 0] }).add(ball(.95, 12, 8), L.lamp, { at: [k * P, 11.6, 0] }); const n = 15, y = i => 10.6 - 2 * Math.sin(i / n * PI); for (let i = 0; i < n; i++) { const x = mix(-P, P, (i + .5) / n); o.add(cut([[-.85, 0], [.85, 0], [0, -1.9]], .1), [L.lip, L.lamp, '#ffffff'][i % 3], { at: [x, y(i + .5), 0] }); } return o.add(pipe(Array.from({ length: n + 1 }, (_, i) => [mix(-P, P, i / n), y(i), 0]), .09, 30, 4), '#ffffff'); })();
      for (const [s, k] of [[q.s - 1, 0], [q.s + q.len + 1, PI]]) { const p = track.at(s); land.put(gate, { x: p.x, y: p.y, z: p.z, turn: -p.a + k }); for (const d of [-P, P]) { const o = aside(track, s, d); taken.push({ x: o.x, z: o.z, r: 1.4 }); lights.push({ x: o.x, y: o.y + 11.6, z: o.z, size: 4, tint: blend(L.lamp, '#000000', .5) }); } }
    }
    mesh(lip.geometry(), outside, 'bowl');
  }

  /* ---------- полёт: обрывы, дно, посадка, кольца и дорожка огоньков ---------- */
  if (track.skies.length) {
    const edgeOut = edge + 2.8, face = new Shape(), rock = [C(gorge.wall[1]), C(gorge.wall[0])], flow = { value: 0 };
    const cliff = (pts, deep) => { const levels = 6, base = face.p.length / 3; pts.forEach((p, i) => { for (let j = 0; j <= levels; j++) { const t = j / levels, k = j ? Math.min(1, deep / 8) * (.55 * (noise(i * 1.7 + j * 5.1, j * 2.3 + p.x) - .5) + t * .5) : 0, c = blend(rock[0], rock[1], clamp(t * 1.1 + (j % 2 ? .12 : -.08))); face.p.push(p.x + p.nx * k * 1.6, p.y - (j ? t * deep : .06), p.z + p.nz * k * 1.6); face.n.push(p.nx, .25, p.nz); face.c.push(c.r, c.g, c.b); if (i && j) { const a = base + i * (levels + 1) + j, b = a - levels - 1; face.i.push(b - 1, a - 1, b, a - 1, a, b); } } }); };
    const field = picture(512, 1024, (c, W, H) => { c.fillStyle = landing.low; c.fillRect(0, 0, W, H); c.fillStyle = landing.high; c.fillRect(0, H - 34, W, 34); c.fillRect(0, 0, W, 16); c.fillRect(0, 0, 20, H); c.fillRect(W - 20, 0, 20, H); c.strokeStyle = landing.high; c.lineWidth = 46; c.lineJoin = 'miter'; for (let i = 0; i < 4; i++) { const y = H - 150 - i * 235; c.globalAlpha = 1 - i * .16; c.beginPath(); c.moveTo(70, y + 40); c.lineTo(W / 2, y - 80); c.lineTo(W - 70, y + 40); c.stroke(); } });
    const fieldM = steady(lam({ map: field, ...OFFSET }), .35), river = gorge.floor && new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), low: { value: C(gorge.floor.low) }, high: { value: C(gorge.floor.high) }, time: flow },
      vertexShader: `varying vec2 p;
        #include <fog_pars_vertex>
        void main(){p=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `varying vec2 p;uniform vec3 low,high;uniform float time;
        #include <fog_pars_fragment>
        float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
        void main(){vec2 q=p*vec2(.22,.11)+vec2(0.,time*.5);float a=n(q+n(q*1.7+3.)*1.2),b=n(q*2.3+vec2(5.,time*.7));
          vec3 c=mix(low,high,smoothstep(.55,.95,a)*.45);c=mix(c,high,smoothstep(.05,.0,abs(b-.5))*.55);gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    const pylon = landing.pylon ?? new Shape().add(cyl(.55, .4, 7, 8), [landing.low, landing.high]).add(new T.OctahedronGeometry(1), landing.high, { at: [0, 8, 0] }), bead = { p: [], c: [], t: [], i: [] };
    for (const q of track.skies) {
      const ends = [[q.s, 1], [q.s + q.len - DECK, -1]];
      if (theme.under) for (const [s] of ends.filter(o => laid(o[0]))) { // торец висящей дороги: крышка по её профилю
        const p = track.at(s), base = face.p.length / 3, col = C(theme.under[theme.under.length >> 1][2]); for (const [d, up] of [[0, -.05], ...theme.under]) { const o = aside(track, s, d, up); face.p.push(o.x, o.y, o.z); face.n.push(0, 1, 0); face.c.push(col.r, col.g, col.b); } for (let i = 1; i <= theme.under.length; i++) face.i.push(base, base + i, base + (i % theme.under.length) + 1);
      } else for (const [s, k] of ends) { // стена от бортика до бортика и немного назад вдоль дороги
        const pts = [], add = (u, d, nx, nd) => { const p = aside(track, u, d), f = [Math.sin(p.a), -Math.cos(p.a)], r = [Math.cos(p.a), Math.sin(p.a)]; pts.push({ x: p.x, y: p.y - (Math.abs(d) > edge ? .6 : .02), z: p.z, nx: f[0] * nx * k + r[0] * nd, nz: f[1] * nx * k + r[1] * nd }); };
        for (const u of [9, 6, 3]) add(s - k * u, -edgeOut, 0, -1); add(s, -edgeOut, .7, -.7); for (const d of steps(-edge, edge, 3)) add(s, d, 1, 0); add(s, edgeOut, .7, .7); for (const u of [3, 6, 9]) add(s - k * u, edgeOut, 0, 1); cliff(pts, gorge.cliff ?? gorge.deep + 1);
      }
      if (river && !theme.under) { const g = ribbon(track, steps(q.s - 2, q.s + q.len - 6, 4), steps(-edge - 13, edge + 13, 8).map(d => ({ d, u: d, up: -gorge.deep + gorge.floor.up }))); mesh(g, river, 'river'); }
      // Посадка: площадка во всё полотно, столбы с огнями по бокам
      const s0 = q.s + q.len - DECK + .3, long = landing.long ?? LANDING, g = ribbon(track, steps(s0, s0 + long, 2), [{ d: -half + .5, u: 0 }, { d: 0, u: .5 }, { d: half - .5, u: 1 }], { lift: .03 }), v = g.attributes.uv; for (let i = 0; i < v.count; i++) v.setY(i, (v.getY(i) - s0) / long); mesh(g, fieldM, 'landing');
      for (const u of [1, 14, 27]) for (const k of [-1, 1]) { const p = aside(track, s0 + u, k * (edge + 2.6)); if (near(p.x, p.z) < edge + 1.8) continue; glow.put(pylon, { x: p.x, y: p.y - .3, z: p.z, size: u > 1 ? .7 : 1 }); lights.push({ x: p.x, y: p.y + (u > 1 ? 5.4 : 7.8), z: p.z, size: u > 1 ? 3 : 5, tint: blend(landing.high, '#000000', .4) }); taken.push({ x: p.x, z: p.z, r: 1.2 }); }
      // Огоньки: от трамплина через кольца к площадке
      const own = track.rings.filter(o => track.wrap(o.s - q.s) < q.len), knots = [[q.s + 4, 0, 4.6], ...own.map(o => [o.s, o.d, o.up]), [q.s + q.len - 14, 0, 3], [q.s + q.len, 0, .6]].map(([s, d, up]) => { const p = aside(track, s, d, up); return new T.Vector3(p.x, p.y, p.z); }), line = new T.CatmullRomCurve3(knots), count = Math.round(line.getLength() / 3);
      for (let i = 0; i <= count; i++) { const p = line.getPointAt(i / count), base = bead.p.length / 3, r = .15; if (own.some(o => { const c = aside(track, o.s, o.d, o.up); return Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 1.6; })) continue; for (const [x, y, z] of [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]) { bead.p.push(p.x + x, p.y + y, p.z + z); bead.t.push(i); } for (const [a, b, c] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) bead.i.push(base + a, base + b, base + c); }
    }
    if (face.p.length) mesh(face.geometry(), lam({ vertexColors: true, side: T.DoubleSide }), 'cliff');
    const beads = new T.BufferGeometry(), beadM = new T.ShaderMaterial({ uniforms: { time: { value: 0 }, tint: { value: C(ringLook.trail) } }, vertexShader: 'attribute float t;uniform float time;varying float k;void main(){k=smoothstep(.55,1.,fract(time-t/9.)*1.0)*1.;k=fract(t/9.-time);k=smoothstep(.65,1.,1.-k);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 tint;varying float k;void main(){gl_FragColor=vec4(mix(tint*.75,vec3(1.),k),1.);\n#include <colorspace_fragment>\n}' });
    beads.setAttribute('position', new T.Float32BufferAttribute(bead.p, 3)); beads.setAttribute('t', new T.Float32BufferAttribute(bead.t, 1)); beads.setIndex(bead.i); mesh(beads, beadM, 'trail');
    if (!calm) ticks.push(t => { beadM.uniforms.time.value = t * 1.1 % 1; }); ticks.push(t => { flow.value = calm ? 0 : t * (gorge.floor?.speed ?? 1) % 900; });
  }

  /* ---------- кольца: в полёте и над дорогой ---------- */
  if (track.rings.length) {
    // Кольца: одна сетка на все, медленно крутятся
    const hoop = ringLook.shape ?? (() => { const o = new Shape(), n = 12; for (let i = 0; i < n; i++) o.add(ring(3.2, .42, 8, 4, TAU / n), i % 2 ? ringLook.b : ringLook.a, { turn: [0, 0, i / n * TAU] }); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; o.add(new T.OctahedronGeometry(.5), i % 2 ? ringLook.a : ringLook.b, { at: [Math.cos(q) * 4.05, Math.sin(q) * 4.05, 0] }); } return o; })();
    const hoops = new T.InstancedMesh(hoop.geometry(), melting(new T.MeshBasicMaterial({ vertexColors: true }), undefined, 4.6, 7.6), track.rings.length), pose = new T.Object3D(), spots3 = track.rings.map(o => o.road ? track.place(o.s, o.d, o.up) : aside(track, o.s, o.d, o.up)); pose.rotation.order = 'YXZ'; hoops.name = 'ring'; group.add(hoops);
    const spin = t => { spots3.forEach((p, i) => { pose.position.set(p.x, p.y, p.z); pose.rotation.set(0, -p.a, t * .7 * (i % 2 ? -1 : 1)); pose.updateMatrix(); hoops.setMatrixAt(i, pose.matrix); }); hoops.instanceMatrix.needsUpdate = true; }; spin(0); hoops.computeBoundingSphere();
    for (const p of spots3) lights.push({ x: p.x, y: p.y, z: p.z, size: 7, tint: blend(ringLook.a, '#000000', .72) });
    if (!calm) ticks.push(spin);
  }

  /* ---------- старт ---------- */
  const start = track.at(0), post = edge + 2.9;
  for (const k of [-1, 1]) { const p = track.place(0, k * post); w.set(theme.arch.post(k), p.x, p.z, { r: 1.2, turn: -start.a, force: true, shade: 3.4, sink: .2 }); }
  land.put(theme.arch.beam(post), { x: start.x, y: start.y, z: start.z, turn: -start.a });
  const text = picture(1024, 192, (c, W, H) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = theme.arch.back; c.fillRect(0, 0, W, H); const n = H / 4;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? theme.arch.check[0] : theme.arch.check[1]; c.fillRect(i * n, j * n, n + 1, n + 1); c.fillRect(W - (i + 1) * n, j * n, n + 1, n + 1); }
    c.font = `900 ${H * .7}px Unbounded, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = theme.arch.edge; c.strokeText('ВЖУХ', W / 2, H * .53, W * .48); c.fillStyle = theme.arch.ink; c.fillText('ВЖУХ', W / 2, H * .53, W * .48);
  });
  document.fonts?.load?.('900 100px Unbounded', 'ВЖУХ').then(() => text.redraw()).catch(() => {});
  const high = 10.1, tall = 3.6, W = post * 1.72, banner = new T.Group(), plate = new T.PlaneGeometry(W, tall), bm = new T.MeshBasicMaterial({ map: text }), front = new T.Mesh(plate, bm), back = new T.Mesh(plate, bm);
  front.position.z = .34; back.position.z = -.34; back.rotation.y = PI; banner.add(front, back); banner.position.set(start.x, start.y + high + tall / 2, start.z); banner.rotation.y = -start.a; group.add(banner);

  /* ---------- бегуны ---------- */
  let blotG, blotMat;
  const runners = track.movers.map(m => {
    const v = theme.mover(w, m), p = track.at(m.s), g = new T.Group(); g.rotation.y = -p.a; g.add(v.group); group.add(g); const dark = new T.Mesh(blot(), blotM());
    dark.renderOrder = 1; dark.position.y = m.round ? .3 : .07; g.add(dark); return { m, v, g, dark, d: null, way: 1, hit: -99 };
  });
  function blot() { if (blotG) return blotG; const o = new Shape(), n = 18, p = [0, 0, 0], c = [0, 0, 0, .5], idx = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9); c.push(0, 0, 0, 0); idx.push(0, 1 + (i + 1) % n, 1 + i); }
    blotG = new T.BufferGeometry(); blotG.setAttribute('position', new T.Float32BufferAttribute(p, 3)); blotG.setAttribute('color', new T.Float32BufferAttribute(c, 4)); blotG.setIndex(idx); return blotG; }
  function blotM() { return blotMat ??= new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, ...OFFSET }); }
  const run = (time, race) => runners.forEach((o, i) => {
    const { reach, period, round } = o.m, live = race?.movers?.[i], turnAt = time / period, d = live ? live.d / K : o.m.still ?? (round ? reach * (2 * (turnAt - Math.floor(turnAt)) - 1) : reach * Math.sin(TAU * turnAt)), s = live ? live.s / K : o.m.s; let step = o.d === null ? 0 : d - o.d; if (round && Math.abs(step) > reach) step -= Math.sign(step) * 2 * reach;
    if (Math.abs(step) > 1e-5) o.way = Math.sign(step); o.d = d; const p = track.place(s, d); o.g.position.set(p.x, p.y + track.shelf(s), p.z); o.g.rotation.set(0, -p.a, p.roll, 'YXZ'); // и вещь на дороге тоже стоит на столе
    // Стоячую вещь задели: она качнётся. Кто задел, тот крутится рядом
    if (o.m.still !== undefined && race && time - o.hit > 2) { const k = race.karts.find(k => k.spin > 0 && !k.lane && Math.abs(real.apart(k.s, live.s)) < 3 && Math.abs(k.d - live.d) < 4); if (k) { o.hit = time; o.way = Math.sign(live.d - k.d) || 1; } }
    o.v.pose(d, o.m.still !== undefined ? o.way : o.way * (round ? 1 : Math.sqrt(Math.max(0, 1 - (d / reach) ** 2))), time, time - o.hit);
  });

  /* ---------- округа, свет, небо ---------- */
  Land.gone = []; Land.guard = watch(track, theme.ground); try { theme.build(w); } finally { Land.guard = null; } const gone = Land.gone; Land.gone = [];
  if (gone.length) { for (const o of [land, glow]) o.sweep(gone); for (const list of [lights, spots]) for (let i = list.length; i--;) if (gone.some(g => Math.hypot(g.x - list[i].x, g.z - list[i].z) < 2.5)) list.splice(i, 1); }
  land.build(group); glow.build(group); rim.build(group); if (spots.length && !theme.under) group.add(shadows(ground, edge, spots.map(o => ({ ...o, power: (o.power ?? .45) * .6 })), theme.shade)); if (lights.length) group.add(halos(lights, theme.halo ?? 1));
  const sky = dome({ ...theme.sky, calm, clouds: FINE[track.id]?.clouds }); group.add(sky); ticks.push(sky.tick);
  const { hemi } = theme.light; group.add(new T.HemisphereLight(hemi[0], hemi[1], hemi[2])); const box = new T.Box3(); for (const b of track.lanes) for (let i = 0; i < b.x.length; i += 4) box.expandByPoint(new T.Vector3(b.x[i], b.y[i], b.z[i])); box.expandByVector(new T.Vector3(48, 14, 48)); const lamp = sunlight(theme, box, K); group.add(lamp, lamp.target);
  // Тень от всего, что стоит; принимает всё, что освещено. Гонщики в тени не темнеют: их видно всегда
  group.traverse(o => { if (!o.isMesh || o.userData.still === false) return; const m = o.material; if (m.isMeshLambertMaterial) o.receiveShadow = true; o.castShadow = ['thing', 'glow', 'curb', 'ramp', 'tube', 'bowl', 'cut', 'verge', 'cliff'].includes(o.name) && !m.transparent; });
  if (theme.drift) for (const o of [].concat(theme.drift)) group.add(drift(o, breeze));
  run(0, null); bounce?.(0, null); for (const f of ticks) f(0, live); group.scale.setScalar(K); glass.scale.setScalar(K); // живое: круг, такт и карты для тем и их шейдеров
  const pulse = breeze.u, here = {}, was = []; let before = 0;
  const alive = (time, race, beat = .5 + .5 * Math.cos(time * 9)) => {
    const dt = clamp(time - before, 0, .1); before = time; live.race = race ?? null; if (race) {
      const men = race.karts.filter(k => k.human && !k.gone), first = Math.max(0, ...(men.length ? men : race.karts).map(k => Math.floor(k.s / real.length))), lap = Math.min(LAPS - 1, first), go = lap - live.lap; live.lap += Math.sign(go) * Math.min(Math.abs(go), dt * .5);
      race.karts.forEach((k, i) => { const s = k.s / K, old = was[i]; was[i] = s; if (i < 8) { const p = track.place(s, k.d / K, (k.up || 0) / K, here, k.lane || 0); pulse.karts_.value[i].set(p.x, p.y, p.z, clamp(k.v / 50)); }
        if (old !== undefined && !k.lane && s > old && s - old < 20) for (const g of gates) { const far = track.wrap(g.s - old); if (far > 0 && far <= s - old) g.f(i, time, k.d / K); } });
    }
    live.last = clamp(live.lap - LAPS + 2); live.beat = calm ? 0 : clamp(beat); pulse.lap_.value = live.lap; pulse.last_.value = live.last; pulse.beat_.value = live.beat;
  };
  // Бегун вплотную к камере тает: после столкновения камера проходит прямо сквозь него, а свой карт видно всегда. Краска общая с миром: бегуну своя копия
  const flesh = new Set(), common = new Set(), soft = new Map(); for (const o of runners) o.v.group.traverse(q => { if (q.isMesh) flesh.add(q); }); group.traverse(o => { if (o.isMesh && !flesh.has(o)) common.add(o.material); });
  for (const o of flesh) { const m = o.material; if (Array.isArray(m) || m.isShaderMaterial || m.transparent) continue; if (!soft.has(m)) soft.set(m, melting(common.has(m) ? m.clone() : m, m)); o.material = soft.get(m); }
  return {
    gone, group, glass, live, look: { ...breeze.look, rays: FINE[track.id]?.rays ?? .4 }, sun: breeze.u.sun_.value, way: lamp.position.clone().sub(lamp.target.position).normalize(), shade: theme.shade, sky: new T.Color(theme.sky.low), fog: new T.Fog(theme.fog[0], theme.fog[1] * K, theme.fog[2] * K),
    update(time, race, beat) { alive(time, race, beat); for (const f of ticks) f(time, live); run(time, race); bounce?.(time, race); },
    dispose() {
      const seen = new Set(), drop = o => { if (o && !seen.has(o)) { seen.add(o); o.dispose(); } };
      group.traverse(o => { drop(o.geometry); if (o.isInstancedMesh) drop(o); for (const m of [].concat(o.material ?? [])) { drop(m.map); drop(m); } if (o.isLight) o.dispose?.(); }); glass.traverse(o => { drop(o.geometry); drop(o.material); }); glass.removeFromParent(); glass.clear(); group.removeFromParent(); group.clear(); ticks.length = 0;
    },
  };
}
