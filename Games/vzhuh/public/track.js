// Трасса: замкнутая лента по опорным точкам. Только расчёт, без картинки, поэтому работает и в проверке без браузера.
// s: путь вдоль середины дороги, d: вправо от середины. Направление a: ноль смотрит в −Z, вправо плюс. Кривизна k: вправо плюс.
// Трасса описана в метрах макета, а едут по ней в SCALE раз крупнее: так мир вокруг карта большой, а нарисован один раз. buildTrack(plan) даёт дорогу в натуральную величину, track.model — ту же дорогу в метрах макета, по ней строит мир world.js.
export const SCALE = 1.6, CORE = 6.4, TUBE = CORE * SCALE; // CORE: радиус трубы в макете, TUBE: на самом деле
export const STEP = 2, BEND = 28, BOWL = .42, LIP = 20;   // всё в метрах макета: шаг точек; на скольких метрах дорога сворачивается в трубу и разворачивается; жёлоб: труба, свёрнутая на такую долю, и метры, за которые он поднимает края
export const CUT = { half: 4.6, side: 1.6 };     // срезка: половина полотна и обочина
const smooth = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
const ease = (v, r = .3) => { v = Math.max(0, Math.min(1, v)); return v < r ? v * v / (2 * r * (1 - r)) : v > 1 - r ? 1 - (1 - v) ** 2 / (2 * r * (1 - r)) : (v - r / 2) / (1 - r); }; // ровный склон со скруглёнными концами

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6d2b79f5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}

// points: [x, z, высота]. Старт в первой точке, едем ко второй. Остальное в долях круга: at от 0 до 1, d в долях полуширины.
// ramps: [где, высота, длина]. springs: батуты [где, d]: наехал и взлетел, но не выше SPRING.lift (numbers.js). zones: [откуда, докуда, что]: ice — скользко, belt — полотно само несёт вперёд, tube — дорога свёрнута в трубу, bowl — жёлоб: края полотна загнуты вверх, по стенкам можно взлетать, fly — дороги нет, летим (трамплин перед полётом ставится сам).
// ledges: край вещи, с которого прыгают вниз, [где, длина]: верх ровный до самого края, а линия дороги под ним за эту длину уже спустилась. heights: [где, высота], тогда высота берётся отсюда, а не из points.
// cuts: срезки [откуда, докуда, с какой стороны уходит, с какой приходит, изгиб, [откуда, докуда меняется высота] в долях срезки, [x, z, угол] точка, через которую она идёт]. boxes в трубе встают кольцом. movers с round: true бегают в трубе по кругу. gravity: во сколько раз слабее тянет вниз.
export const TRACKS = [
  { id: 'dacha', name: 'Дача', scale: 1.25, half: 9, side: 5,
    points: [[0, 40, 0], [0, -20, 0], [0, -80, 1], [30, -130, 3], [90, -137, 5], [130, -95, 5], [112, -45, 3], [62, -15, 1], [58, 35, 0], [100, 62, 2],
      [140, 100, 5], [120, 150, 6], [60, 165, 4], [14, 135, 1], [0, 90, 0]],
    boxes: [.03, .36, .6, .92], pads: [[.05, .4], [.36, -.45], [.55, 0], [.9, .62], [.935, -.62]], ramps: [[.2, 2, 10], [.52, 4, 16]], springs: [[.012, 0], [.148, -.55], [.148, .55], [.368, 0]],
      zones: [[.7, .84, 'fly'], [.872, .968, 'bowl']], cuts: [[.076, .324, 1, 1, 1.1], [.428, .68, 1, -1, 1.4]], movers: [{ at: .39, kind: 'hen', period: 7 }] },
  { id: 'kitchen', name: 'Большая кухня', scale: 1.08, half: 9, side: 5,
    points: [[0, 40, 0], [0, -25, 0], [0, -90, 0], [30, -137, 2], [74, -112, 4], [74, -50, 4], [102, -8, 3], [147, -25, 2], [162, -80, 2], [200, -112, 4],
      [238, -70, 6], [228, 0, 6], [190, 52, 4], [142, 62, 2], [92, 66, 1], [68, 104, 0], [66, 152, 0], [34, 180, 0], [3, 152, 0], [0, 95, 0]],
    boxes: [.03, .19, .55, .75], pads: [[.05, -.4], [.34, .4], [.52, .3], [.58, -.5], [.92, 0]], ramps: [[.07, 4, 16], [.865, 2.4, 12]], springs: [[.012, 0], [.687, 0], [.76, -.55], [.76, .55], [.922, -.6], [.922, .6]],
      zones: [[.424, .472, 'ice'], [.48, .62, 'tube']], cuts: [[.238, .416, 1, 1, 1.4], [.637, .85, -1, -1, 1.4]], movers: [{ at: .13, kind: 'apple', period: 6 }, { at: .6, kind: 'apple', period: 4, round: true }] },
  { id: 'bugry', name: 'Бугры', scale: 1, half: 9, side: 5,
    points: [[0, 40, 0], [0, 12, 0], [0, -14, 6], [0, -40, 0], [0, -66, 6], [0, -92, 0], [5, -122, 2], [26, -148, 3], [58, -152, 4], [82, -130, 4], [86, -100, 1], [84, -72, 7], [84, -46, 1], [84, -20, 5], [86, 14, 2], [98, 48, 2], [128, 66, 3], [160, 54, 4], [178, 24, 5],
      [180, -14, 7], [180, -54, 12], [194, -88, 15], [224, -100, 17], [254, -86, 16], [266, -54, 13], [266, -10, 8], [260, 36, 4], [258, 80, 2], [250, 124, 2], [220, 152, 3], [180, 154, 1], [146, 138, 5], [112, 120, 0], [78, 124, 6], [46, 142, 1], [16, 132, 0], [0, 96, 0]],
    boxes: [.026, .212, .465, .852], pads: [[.06, .45], [.06, -.45], [.386, .45], [.4545, 0], [.545, 0]], ramps: [[.036, 1.2, 8], [.0755, 1.2, 8], [.234, 3, 13], [.868, 3, 13]], springs: [[.35, -.5], [.35, .5], [.487, -.55], [.487, .55]],
      zones: [[.107, .205, 'bowl'], [.565, .685, 'fly'], [.912, .976, 'bowl']], cuts: [[.282, .45, -1, -1, 1.65], [.7, .845, 1, 1, 1.08]], movers: [{ at: .15, kind: 'basket', period: 5 }, { at: .53, kind: 'basket', period: 5 }] },
  { id: 'parking', name: 'Парковка', scale: 1, half: 9, side: 5,
    points: [[0, 40, 0], [0, -40, 0], [0, -120, 0], [28, -168, 1], [85, -178, 3], [128, -146, 4], [124, -92, 4], [98, -46, 3], [118, 4, 2], [168, 16, 2],
      [218, -12, 2], [264, 14, 3], [268, 72, 3], [226, 108, 2], [168, 104, 1], [120, 132, 0], [66, 156, 0], [16, 134, 0], [0, 88, 0]],
    boxes: [.04, .23, .45, .82], pads: [[.08, 0], [.32, .4], [.55, -.4], [.79, .5], [.86, -.3]], ramps: [[.105, 2.2, 11], [.156, 1.1, 8], [.177, 1.1, 8], [.198, 1.1, 8], [.92, 4, 16]], springs: [[.012, 0], [.262, 0], [.412, -.55], [.412, .55], [.645, 0]],
      zones: [[.14, .205, 'belt'], [.755, .89, 'tube']], cuts: [[.357, .54, -1, -1, 1.4], [.576, .745, 1, 1, 1.2]], movers: [{ at: .29, kind: 'cart', period: 5 }, { at: .84, kind: 'cart', period: 4.5, round: true }] },
  { id: 'aqua', name: 'Аквапарк', scale: 1.05, half: 9, side: 5,
    points: [[0, 40, 0], [0, -30, 0], [0, -100, 2], [-30, -156, 7], [-90, -174, 13], [-150, -152, 18], [-172, -96, 18], [-138, -48, 13], [-80, -34, 8], [-52, 10, 5],
      [-84, 52, 3], [-144, 52, 2], [-194, 88, 1], [-184, 148, 0], [-124, 176, 0], [-54, 166, 0], [-8, 130, 0], [0, 84, 0]],
    boxes: [.03, .355, .52, .77], pads: [[.025, -.4], [.291, 0], [.74, .4], [.81, -.5], [.93, 0]], ramps: [[.15, 2, 10], [.281, 1.1, 8], [.301, 1.1, 8], [.321, 1.1, 8], [.862, 4, 17]], springs: [[.499, -.55], [.499, .55], [.622, 0], [.931, -.6], [.931, .6]],
      zones: [[.34, .42, 'belt'], [.7, .84, 'tube']], cuts: [[.044, .279, -1, -1, .8], [.43, .61, -1, -1, 1.4]], movers: [{ at: .65, kind: 'duck', period: 6 }, { at: .8, kind: 'duck', period: 5, round: true }, { at: .96, kind: 'duck', period: 5 }] },
  { id: 'elka', name: 'Ночь под ёлкой', scale: 1.2, half: 8.5, side: 5,
    points: [[0, 40, 0], [0, -15, 0], [0, -70, 2], [-35, -118, 6], [-92, -122, 9], [-128, -84, 9], [-102, -42, 7], [-58, -26, 5], [-54, 18, 3], [-98, 34, 4],
      [-142, 12, 7], [-184, 42, 8], [-178, 98, 6], [-130, 122, 4], [-80, 98, 3], [-42, 126, 1], [-8, 112, 0], [0, 78, 0]],
    boxes: [.03, .158, .5, .78], pads: [[.06, 0], [.222, .8], [.54, -.4], [.8, 0]], ramps: [[.085, 2, 10], [.45, 4, 16]], springs: [[.012, 0], [.302, 0], [.51, -.55], [.51, .55], [.762, -.55], [.762, .55]],
      zones: [[.14, .212, 'bowl'], [.298, .348, 'ice'], [.6, .745, 'fly']], cuts: [[.233, .419, -1, 1, 1.4], [.828, .968, -1, -1, 1.1]], movers: [{ at: .178, kind: 'ball', period: 5 }, { at: .53, kind: 'ball', period: 5 }] },
  { id: 'roofs', name: 'Крыши', scale: 1, half: 9, side: 5,
    points: [[0, 40, 0], [0, -40, 0], [0, -112, 3], [34, -160, 6], [92, -166, 8], [140, -128, 8], [192, -118, 6], [240, -156, 6], [300, -150, 8], [322, -96, 11],
      [282, -50, 12], [218, -58, 9], [170, -30, 6], [168, 30, 4], [208, 76, 3], [192, 132, 2], [134, 152, 1], [76, 126, 0], [24, 132, 0], [0, 88, 0]],
    boxes: [.03, .3, .47, .752], pads: [[.205, 0], [.42, 0], [.62, 0], [.79, -.5]], ramps: [[.43, 3, 13], [.62, 2.6, 12], [.885, 4, 16]], springs: [[.266, -.55], [.266, .55], [.385, 0], [.48, -.55], [.48, .55], [.937, 0]],
      zones: [[.055, .195, 'fly'], [.735, .862, 'bowl']], cuts: [[.216, .381, -1, -1, 1.1], [.531, .713, -1, -1, 1.4]], movers: [{ at: .5, kind: 'drone', period: 5 }, { at: .825, kind: 'drone', period: 5 }] },
  { id: 'volcano', name: 'Вулкан', scale: 1.05, half: 9, side: 5,
    points: [[0, 40, 0], [0, -30, 0], [-6, -96, 3], [-48, -142, 8], [-108, -138, 13], [-142, -92, 17], [-122, -40, 20], [-66, -26, 20], [-50, 26, 16], [-88, 64, 12],
      [-146, 52, 10], [-196, 20, 9], [-246, 46, 7], [-250, 106, 4], [-200, 142, 2], [-136, 136, 1], [-76, 150, 0], [-20, 138, 0], [0, 92, 0]],
    boxes: [.03, .16, .36, .77], pads: [[.02, 0], [.3, -.4], [.47, -.5], [.76, 0]], ramps: [[.15, 2, 10], [.327, 3.2, 14]], springs: [[.276, -.55], [.276, .55], [.55, 0], [.864, -.55], [.864, .55]],
      zones: [[.385, .545, 'bowl'], [.61, .75, 'fly']], cuts: [[.051, .27, -1, -1, 1.4], [.793, .978, -1, -1, 1.1]], movers: [{ at: .3, kind: 'rock', period: 5 }, { at: .89, kind: 'rock', period: 5 }] },
  { id: 'orbit', name: 'Орбита', scale: 1.05, half: 9, side: 5, gravity: .62,
    points: [[0, 40, 0], [0, -40, 0], [0, -120, 4], [32, -176, 10], [96, -192, 16], [154, -160, 20], [166, -98, 18], [130, -50, 14], [126, 6, 10], [172, 40, 8],
      [230, 22, 10], [284, 52, 14], [290, 116, 14], [242, 156, 10], [178, 146, 6], [120, 160, 3], [62, 178, 1], [14, 148, 0], [0, 96, 0]],
    boxes: [.03, .15, .33, .75], pads: [[.045, 0], [.11, .5], [.18, -.4], [.3, .4], [.56, 0], [.87, 0]], ramps: [[.236, 1.1, 8], [.26, 1.1, 8], [.284, 1.1, 8], [.431, 2.2, 12], [.86, 3.2, 14]], springs: [[.012, 0], [.305, -.5]],
      zones: [[.07, .215, 'tube'], [.23, .3, 'belt'], [.405, .47, 'ice'], [.58, .715, 'fly']], cuts: [[.356, .538, -1, 1, 1.4], [.767, .973, 1, 1, 1.1]], movers: [{ at: .2, kind: 'meteor', period: 5, round: true }, { at: .33, kind: 'meteor', period: 5 }, { at: .745, kind: 'meteor', period: 6 }] },
  { id: 'dimos', edition: 4, name: 'Квартира DiMos', scale: 1, half: 9, side: 2, // едем по самой мебели. Высоты вещей и пересчёт в метры квартиры в world-dimos.js
    points: [[23.8, 25.2], [24.7, 16.5], [23.3, 2.5], [19.6, -5.4], [13.3, -18], [12.2, -26.6], [12.8, -38], [12.9, -49.3], [12.8, -59.3], [12.5, -72.1], [13.2, -80.7], [13.4, -92.1], [6.3, -102.6], [-3.3, -108.4], [-13.3, -108.4], [-26.1, -108.4], [-35.8, -102.7], [-42.7, -92.1], [-44.1, -82.2], [-41.7, -71.2], [-34.2, -62.8], [-22.2, -57.3], [-17.5, -48.5], [-17.9, -35.8], [-16.7, -25.6], [-21.3, -13.9], [-28.7, -7.2], [-40.9, -4.1], [-51, -5.7], [-63.7, -5.7], [-73.7, -4.6], [-84.9, -5.6], [-93.9, -12.5], [-99.4, -22.4], [-98.7, -33.8], [-98.1, -45.2], [-97.1, -55.3], [-104.2, -67.3], [-112.6, -72.7], [-126.5, -73.9], [-135, -72.5], [-144.2, -66], [-150, -54.8], [-148.8, -43.3], [-148.6, -32], [-148.7, -23.3], [-148.4, -11.9], [-150.1, -.5], [-147.2, 10.4], [-138.4, 19.4], [-127.6, 22.6], [-117.5, 20.9], [-104.8, 21.1], [-96.1, 21.2], [-84.7, 21.2], [-73.4, 21.1], [-63.4, 21.1], [-50.6, 21.2], [-42, 21.4], [-29.2, 20.4], [-19.4, 21.4], [-9.1, 28.8], [-3.4, 38.5], [-1.9, 49.7], [-4.3, 59.4], [-11.8, 69.6], [-21.6, 75.2], [-33, 75], [-44.3, 74.5], [-53, 74.6], [-65.7, 74.7], [-75.7, 74.6], [-87.1, 74.6], [-98.5, 74.7], [-107.1, 74.9], [-119.9, 74], [-131.1, 74.8], [-139.4, 80.4], [-146.7, 90.7], [-147.4, 102], [-146.5, 112], [-146.7, 124.7], [-146.7, 133.4], [-146.5, 146.1], [-146.8, 156.1], [-147.8, 166.3], [-141.9, 177.5], [-134.4, 184.1], [-120.9, 187.2], [-112.1, 186.8], [-98.3, 185.1], [-90.6, 178.7], [-84.9, 168.9], [-85.4, 157.5], [-85.7, 147.5], [-85.4, 134.8], [-87, 124.7], [-83.9, 113.8], [-75, 104.9], [-65.7, 101.6], [-52.8, 103.3], [-42.8, 102], [-31.6, 103.4], [-22.8, 110.5], [-17.1, 121.8], [-18.4, 133.3], [-18.6, 142], [-18.4, 153.3], [-18.4, 164.7], [-18.2, 176.1], [-19.7, 186.2], [-17.3, 197.1], [-10, 205.7], [1.6, 210.7], [13.1, 208.9], [23.2, 210.3], [35.6, 208.3], [43.9, 200.6], [48, 191.6], [47.6, 178.8], [46.9, 168.8], [42.4, 158.4], [33.9, 150.8], [25.1, 143.6], [20.5, 133.2], [19.5, 123.3], [20.4, 110.6], [20.5, 101.9], [21.1, 89.2], [21.7, 79.2], [22.3, 70.6], [23.1, 56.5], [23.5, 47.9], [24, 33.8]],
    heights: [[0, 0], [.0193, 0], [.082, 16.8], [.1382, 16.8], [.1536, 10.64], [.1622, 10.64], [.1758, 0], [.2143, 0], [.2673, 16.8], [.3036, 16.8], [.319, 8.4], [.3626, 8.4], [.378, 0], [.5272, 0], [.5715, 16.24], [.6099, 16.24], [.6292, 0], [.7943, 0], [.8445, 7.28], [.8741, 7.28], [.889, 0]], ledges: [[.1536, 22.4], [.1758, 19.6], [.319, 22.4], [.378, 22.4], [.6292, 28], [.889, 21.6]],
    boxes: [.1042, .4068, .6985, .9671], pads: [[.3441, 0], [.6686, 0], [.7633, 0], [.9826, 0]], ramps: [], springs: [],
      zones: [[.0193, .092, 'fly'], [.2143, .2782, 'fly'], [.5272, .5873, 'fly']], cuts: [[.4236, .514, -.04, .643, 2.164], [.8391, .9543, -.117, .037, 1.66, [.303, .663], [21.264, 169.877, -.771]]], movers: [{at: .5942, d: -.62, kind: 'wine', r: 1.05}, {at: .5942, d: .66, kind: 'cola', r: 1.05}, {at: .602, d: .86, kind: 'wine', r: 1.05}, {at: .602, d: -.86, kind: 'mandarin', r: .9}, {at: .6097, d: .05, kind: 'cake', r: 1.2}, {at: .6097, d: -.86, kind: 'vodka', r: 1.05}, {at: .617, d: .8, kind: 'salad', r: 1.2}, {at: .617, d: -.5, kind: 'cola', r: 1.05}, {at: .6782, kind: 'slipper', period: 5}, {at: .9596, kind: 'robot', period: 6}] },
];
export const CUPS = [ // из чего выбирают в начале. Без списка: четыре случайные трассы
  { id: 'home', name: 'Домашний кубок', tracks: ['dacha', 'bugry', 'dimos', 'aqua'] },
  { id: 'far', name: 'Дальний кубок', tracks: ['elka', 'roofs', 'volcano', 'orbit'] },
  { id: 'any', name: 'Случайный кубок', tracks: null },
];

export function buildTrack(plan, { scale: K = SCALE } = {}) {
  const TUBE = CORE * K, half = plan.half * K, side = plan.side * K; let model = null;
  const P = plan.points.map(([x, z, y = 0]) => [x * plan.scale * K, z * plan.scale * K, y * K]), n = P.length;
  // Частые точки сплайна, потом ровный шаг по длине
  const fine = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    for (let j = 0; j < 60; j++) {
      const t = j / 60, t2 = t * t, t3 = t2 * t;
      fine.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3)));
    }
  }
  const even = (pts, count) => {
    const sum = [0]; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; sum.push(sum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
    const all = sum.at(-1), size = count ?? Math.round(all / (STEP * K)), out = []; let i = 0;
    for (let j = 0; j < size; j++) {
      const want = all * j / size; while (sum[i + 1] <= want) i++;
      const t = (want - sum[i]) / (sum[i + 1] - sum[i]), p = pts[i], q = pts[(i + 1) % pts.length]; out.push([0, 1, 2].map(c => p[c] + (q[c] - p[c]) * t));
    }
    return { out, all };
  };
  let { out: pts } = even(fine); const count = pts.length;
  for (let pass = 0; pass < 6; pass++) pts = pts.map((p, i) => [0, 1, 2].map(c => {
    let v = 0; for (let j = -3; j <= 3; j++) v += pts[(i + j + count) % count][c]; return v / 7;
  }));
  const last = even(pts, count); pts = last.out; const length = last.all, gap = length / count;
  if (plan.heights) { const h = plan.heights, n = h.length; pts.forEach((p, i) => { const f = i / count; let j = n - 1; while (j >= 0 && h[j][0] > f) j--; const a = h[(j + n) % n], b = h[(j + 1) % n], from = a[0] - (j < 0 ? 1 : 0), to = b[0] + (j === n - 1 ? 1 : 0); p[2] = (a[1] + (b[1] - a[1]) * ease((f - from) / (to - from))) * K; }); }
  const x = new Float32Array(count), y = new Float32Array(count), z = new Float32Array(count), a = new Float32Array(count), k = new Float32Array(count);
  pts.forEach((p, i) => { x[i] = p[0]; z[i] = p[1]; y[i] = p[2]; });
  for (let i = 0; i < count; i++) {
    const f = (i + 1) % count, b = (i + count - 1) % count, want = Math.atan2(x[f] - x[b], -(z[f] - z[b]));
    a[i] = i ? a[i - 1] + turn(want - a[i - 1]) : want;
  }
  const whole = a[count - 1] + turn(a[0] - a[count - 1]) - a[0]; // полный оборот за круг: ±2π
  for (let i = 0; i < count; i++) {
    const next = i + 1 < count ? a[i + 1] : a[0] + whole, back = i ? a[i - 1] : a[count - 1] - whole; k[i] = (next - back) / (2 * gap);
  }
  const wrap = s => ((s % length) + length) % length, apart = (p, q) => { let g = wrap(p - q); return g > length / 2 ? g - length : g; };
  const zones = plan.zones.map(([a, b, kind]) => ({ s: a * length, len: (b - a) * length, kind, fold: kind === 'bowl' ? BOWL : 1, bend: (kind === 'bowl' ? LIP : BEND) * K })), tubes = zones.filter(q => q.kind === 'tube' || q.kind === 'bowl'), skies = zones.filter(q => q.kind === 'fly');
  const ramps = [...plan.ramps.map(([f, high, len]) => ({ s: f * length, len: len * K, high: high * K })), ...(plan.ledges ?? []).map(([f, len]) => ({ s: wrap(f * length - len * K), len: len * K, ledge: true })), ...skies.map(q => ({ s: wrap(q.s - 13 * K), len: 13 * K, high: 2.8 * K, fly: true }))];
  const lanes = [{ i: 0, x, y, z, a, k, count, gap, s: 0, len: length, own: length, half, side, edge: half + side }]; // полосы: 0 главная дорога, дальше срезки
  const spare = {}, track = {
    id: plan.id, name: plan.name, plan, length, count, gap, half, side, edge: half + side, scale: K, get model() { return K === 1 ? track : model ??= buildTrack(plan, { scale: 1 }); }, // edge: где стоит бортик
    x, y, z, a, k, whole, ramps, zones, tubes, skies, lanes, gravity: plan.gravity ?? 1, wrap, apart,
    // Точка дороги. s любое, хоть отрицательное, хоть за третьим кругом. Угол a непрерывный внутри круга.
    // lane: на какой полосе. s всегда меряется по главной дороге: у срезки s от cut.s до cut.s + cut.len, а своя длина own короче. rate: сколько s в одном метре пути (у главной 1)
    at(s, out = {}, lane = 0) {
      if (lane) {
        const b = lanes[lane], w = apart(s, b.s);
        if (w < 0 || w > b.len) { track.at(s, out); const d = w < 0 ? b.from : b.to; out.x += Math.cos(out.a) * d; out.z += Math.sin(out.a) * d; return out; } // до развилки и после слияния срезка продолжает главную
        const n = b.count, f = w / b.len * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, u = 1 - t, j = i + 1;
        out.x = b.x[i] * u + b.x[j] * t; out.y = b.y[i] * u + b.y[j] * t; out.z = b.z[i] * u + b.z[j] * t; out.a = b.a[i] * u + b.a[j] * t; out.k = b.k[i] * u + b.k[j] * t; out.slope = (b.y[j] - b.y[i]) / b.gap; out.rate = b.len / b.own; return out;
      }
      const f = wrap(s) / gap, i = Math.floor(f) % count, j = (i + 1) % count, t = f - Math.floor(f), u = 1 - t, aj = j ? a[j] : a[0] + whole;
      out.x = x[i] * u + x[j] * t; out.y = y[i] * u + y[j] * t; out.z = z[i] * u + z[j] * t; out.a = a[i] * u + aj * t; out.k = k[i] * u + k[j] * t;
      out.slope = (y[j] - y[i]) / gap; out.rate = 1; return out;
    },
    curve(s, lane = 0) {
      if (lane) { const b = lanes[lane], w = apart(s, b.s); if (w >= 0 && w <= b.len) { const f = w / b.len * b.count, i = Math.min(b.count - 1, Math.floor(f)); return b.k[i] + (b.k[i + 1] - b.k[i]) * (f - i); } }
      const f = wrap(s) / gap, i = Math.floor(f) % count, t = f - Math.floor(f); return k[i] * (1 - t) + k[(i + 1) % count] * t;
    },
    // Место в мире: d вправо от середины, up над полотном. Дорога поперёк ровная, а в трубе d идёт по стенке, up к оси трубы.
    // roll: на сколько полотно здесь накренилось, радианы: 0 ровно, вправо по стенке плюс, ±π потолок. «Вверх» от полотна: (−cos a · sin roll, cos roll, −sin a · sin roll)
    place(s, d, up = 0, out = {}, lane = 0) {
      track.at(s, out, lane); const m = lane ? 0 : track.tube(s); out.roll = 0;
      if (m) { const q = m / TUBE, r = d * q; out.roll = r; const w = Math.sin(r) / q - Math.sin(r) * up; out.y += (1 - Math.cos(r)) / q + Math.cos(r) * up; out.x += Math.cos(out.a) * w; out.z += Math.sin(out.a) * w; return out; }
      out.x += Math.cos(out.a) * d; out.z += Math.sin(out.a) * d; out.y += up; return out;
    },
    tube(s) { for (const q of tubes) { const w = wrap(s - q.s); if (w < q.len) return q.fold * smooth(Math.min(w, q.len - w) / q.bend); } return 0; }, // жёлоб: до BOWL. 0 ровная дорога … 1 полная труба: d по кругу, d и d ± 2π·TUBE одно место
    // Полуширина до бортика и полуширина ровного полотна здесь. В трубе бортика нет: край это потолок
    lim(s, lane = 0) { const e = lanes[lane].edge, m = lane ? 0 : track.tube(s); return e + (Math.PI * TUBE - e) * m; },
    road(s, lane = 0) { const h = lanes[lane].half, m = lane ? 0 : track.tube(s); return h + (Math.PI * TUBE - h) * m; },
    // Высота трамплина над полотном: трамплин во всю ширину дороги. На срезках трамплинов нет
    ramp(s, lane = 0) { if (lane) return 0; const w = wrap(s); for (const r of ramps) { const g = wrap(w - r.s); if (g < r.len) return r.ledge ? Math.max(0, r.top - track.at(w, spare).y) : r.high * g / r.len; } return 0; },
    // Насколько у края вещи её верх выше линии дороги. На трамплинах и на ровном месте ноль
    shelf(s, lane = 0) { if (lane) return 0; const w = wrap(s); for (const r of ramps) if (r.ledge && wrap(w - r.s) < r.len) return track.ramp(s); return 0; },
    zone(s, lane = 0) { if (lane) return null; for (const q of zones) if (wrap(s - q.s) < q.len) return q.kind; return null; }, // 'ice', 'belt', 'tube', 'bowl', 'fly' или null
    // Полёт: в каких пределах по высоте над линией дороги можно лететь. null: здесь не летят
    sky(s, lane = 0) { if (lane) return null; for (const q of skies) { const w = wrap(s - q.s); if (w < q.len) { const end = smooth((q.len - w) / Math.min(50 * K, .42 * q.len)), rise = smooth(w / (25 * K)); return { low: 2.6 * K * rise * end, top: K * (1 + (3 + 13 * rise) * end), at: w / q.len }; } } return null; },
    deep(s) { for (const q of skies) { const w = wrap(s - q.s); if (w < q.len) return smooth(Math.min(w - K, q.len - w - 6 * K) / (14 * K)); } return 0; }, // 0 обычная земля … 1 пропасть под полётом
    // Ближайшая точка полосы к месту в мире: { s, d, a } или null, если это сбоку от её концов
    find(px, pz, lane, from = lanes[lane].s - 12 * K, to = lanes[lane].s + lanes[lane].len + 12 * K) {
      const b = lanes[lane], n = b.count, closed = !lane, step = b.len / n, i0 = closed ? Math.floor(from / gap) : 0, i1 = closed ? Math.ceil(to / gap) : n; let best = 1e9, at = 0;
      for (let i = i0; i <= i1; i++) { const j = closed ? ((i % count) + count) % count : i, u = b.x[j] - px, v = b.z[j] - pz, q = u * u + v * v; if (q < best) { best = q; at = i; } }
      let s = b.s + at * step; const o = {};
      for (let q = 0; q < 3; q++) { track.at(s, o, lane); const ahead = (px - o.x) * Math.sin(o.a) - (pz - o.z) * Math.cos(o.a); s += ahead / Math.max(.4, 1 - o.k * ((px - o.x) * Math.cos(o.a) + (pz - o.z) * Math.sin(o.a))) * (o.rate ?? 1); if (lane && (s < b.s - .5 || s > b.s + b.len + .5)) return null; }
      track.at(s, o, lane); return { s, d: (px - o.x) * Math.cos(o.a) + (pz - o.z) * Math.sin(o.a), a: o.a };
    },
    // Это место лежит и на другой полосе (у развилки и слияния)? Тогда где: { lane, s, d, turn }. s продолжает переданное, turn прибавить к углу h. margin: насколько глубоко за её краем
    join(s, d, lane = 0, margin = 0) {
      const w = wrap(s);
      for (const b of lanes) {
        if (!b.i || (lane ? b.i !== lane : !(within(b.fork, w) || within(b.merge, w)))) continue; if (lane && !(within(b.fork, w) || within(b.merge, w))) return null;
        const other = lane ? 0 : b.i, p = track.place(s, d, 0, {}, lane), q = other ? track.find(p.x, p.z, other) : track.find(p.x, p.z, 0, b.s - 12 * K, b.s + b.len + 12 * K);
        if (q && Math.abs(q.d) < lanes[other].edge - margin) return { lane: other, s: s + apart(q.s, s), d: q.d, turn: turn(p.a - q.a) };
      }
      return null;
    },
  };
  for (const r of ramps) if (r.ledge) { r.top = track.at(r.s).y; r.high = r.top - track.at(r.s + r.len).y; }
  const within = (q, w) => apart(w, q[0]) >= 0 && apart(w, q[1]) <= 0;
  /* ---------- срезки: плавная кривая от дороги до дороги. Концы целиком лежат на главной, на узкой дороге ближе к её середине ---------- */
  for (const [f0, f1, out, back, bend, fall, via] of plan.cuts ?? []) {
    const s0 = f0 * length, len = (f1 - f0) * length, aside = Math.min(6 * K, track.edge - (CUT.half + CUT.side) * K), from = out * aside, to = back * aside, A = track.place(s0, from), B = track.place(s0 + len, to), raw = [];
    const stops = [A, ...(via ? [{ x: via[0] * K, z: via[1] * K, a: via[2] }] : []), B], far = n => Math.hypot(stops[n + 1].x - stops[n].x, stops[n + 1].z - stops[n].z) * (n ? 1 : bend), rise = Math.hypot(B.x - A.x, B.z - A.z) * bend;
    for (let i = 0; i < 400; i++) { const all = i / 399, n = Math.min(stops.length - 2, Math.floor(all * (stops.length - 1))), t = all * (stops.length - 1) - n, h = t => { const t2 = t * t, t3 = t2 * t; return [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]; }, mix = (h, p, u, q, v) => h[0] * p + h[1] * u + h[2] * q + h[3] * v, [p, q] = [stops[n], stops[n + 1]], w = far(n);
      raw.push([mix(h(t), p.x, w * Math.sin(p.a), q.x, w * Math.sin(q.a)), mix(h(t), p.z, -w * Math.cos(p.a), q.z, -w * Math.cos(q.a)), fall ? A.y + (B.y - A.y) * ease((all - fall[0]) / (fall[1] - fall[0])) : mix(h(all), A.y, A.slope * rise, B.y, B.slope * rise)]); }
    const sum = [0]; for (let i = 1; i < raw.length; i++) sum.push(sum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const own = sum.at(-1), n = Math.round(own / (STEP * K));
    const b = { i: lanes.length, s: s0, len, own, from, to, count: n, gap: own / n, half: CUT.half * K, side: CUT.side * K, edge: (CUT.half + CUT.side) * K, x: new Float32Array(n + 1), y: new Float32Array(n + 1), z: new Float32Array(n + 1), a: new Float32Array(n + 1), k: new Float32Array(n + 1) };
    let i = 0; for (let j = 0; j <= n; j++) { const want = own * j / n; while (i < sum.length - 2 && sum[i + 1] <= want) i++; const t = (want - sum[i]) / (sum[i + 1] - sum[i]), g = c => raw[i][c] + (raw[i + 1][c] - raw[i][c]) * t; b.x[j] = g(0); b.z[j] = g(1); b.y[j] = g(2); }
    for (let j = 0; j <= n; j++) { const f = Math.min(n, j + 1), r = Math.max(0, j - 1), want = Math.atan2(b.x[f] - b.x[r], -(b.z[f] - b.z[r])), was = j ? b.a[j - 1] : A.a; b.a[j] = was + turn(want - was); } b.a[0] = A.a; b.a[n] = b.a[n - 1] + turn(B.a - b.a[n - 1]);
    for (let j = 0; j <= n; j++) { const f = Math.min(n, j + 1), r = Math.max(0, j - 1); b.k[j] = (b.a[f] - b.a[r]) / ((f - r) * b.gap); }
    // Где полосы ещё лежат друг на друге: развилка и слияние. Там срезка на одной высоте с главной
    const near = Array.from({ length: n + 1 }, (_, j) => track.find(b.x[j], b.z[j], 0, s0 - 12 * K, s0 + len + 12 * K)), apartFrom = track.edge + b.edge; let p = 0, q = n; while (p < n / 2 && Math.abs(near[p].d) < apartFrom) p++; while (q > n / 2 && Math.abs(near[q].d) < apartFrom) q--;
    for (let j = 0; j <= n; j++) { const main = track.at(near[j].s).y + track.shelf(near[j].s), k = j <= p ? 1 : j >= q ? 1 : fall ? 0 : 1 - smooth(Math.min(j - p, q - j) * b.gap / (25 * K)); b.y[j] += (main - b.y[j]) * k; }
    b.fork = [wrap(s0 - K), wrap(Math.max(near[p].s, s0 + p / n * len) + 4 * K)]; b.merge = [wrap(Math.min(near[q].s, s0 + q / n * len) - 4 * K), wrap(s0 + len + K)]; b.nose = [p, q]; lanes.push(b);
  }
  const round = Math.PI * TUBE, across = (s, d) => d * (track.tube(s) ? track.lim(s) : half); // d в долях полуширины полотна, в трубе в долях полукруга
  Object.assign(track, {
    boxes: [...plan.boxes.flatMap(f => (track.tube(f * length) > .99 ? [0, .25, .5, .75, 1, -.75, -.5, -.25] : [-.8, -.48, -.16, .16, .48, .8]).map(d => ({ s: f * length, d: across(f * length, d), lane: 0 }))), // на каждой срезке ещё пара
      ...lanes.slice(1).flatMap(b => [-1.7 * K, 1.7 * K].map(d => ({ s: b.s + b.len * .5, d, lane: b.i })))],
    pads: plan.pads.map(([f, d]) => ({ s: f * length, d: across(f * length, d), len: 7 * K, wide: 4.4 * K, lane: 0 })), // s: начало, d: середина
    springs: (plan.springs ?? []).map(([f, d]) => ({ s: f * length, d: across(f * length, d), r: 2.6 * K, lane: 0 })), // батуты: середина и радиус
    movers: plan.movers.map(m => ({ s: m.at * length, kind: m.kind, period: m.period, round: !!m.round, reach: m.round ? round : half * .85, r: (m.r ?? 1.5) * K, still: m.d === undefined ? undefined : across(m.at * length, m.d) })), // d = reach * sin(2πt / period), а round бежит по кругу трубы: d = reach * (2 * дробная(t / period) − 1)
    // Кольца в полёте: пролетел насквозь, получил рывок. Змейкой, чтобы было зачем рулить
    rings: skies.flatMap((q, n) => [.24, .38, .52, .66].map((f, i) => ({ s: q.s + q.len * f, d: [-.5, .45, -.15, .55][(i + n) % 4] * track.edge, up: [7, 11, 5.5, 8][i] * K, r: 2.7 * K }))),
  });
  return track;
}
export const turn = v => { while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; };
