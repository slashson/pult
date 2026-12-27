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
// rings: кольца над дорогой [где, d, высота]: пролетел с трамплина или батута насквозь, получил рывок. С земли не достать. Высота в метрах макета, обычно 4.6.
// ledges: край вещи, с которого прыгают вниз, [где, длина]: верх ровный до самого края, а линия дороги под ним за эту длину уже спустилась. heights: [где, высота], тогда высота берётся отсюда, а не из points.
// cuts: срезки [откуда, докуда, с какой стороны уходит, с какой приходит, изгиб, [откуда, докуда меняется высота] в долях срезки, [x, z, угол] точка, через которую она идёт]. boxes в трубе встают кольцом. movers с round: true бегают в трубе по кругу. gravity: во сколько раз слабее тянет вниз.
export const TRACKS = [
  { id: 'dacha', edition: 2, name: 'Дача', scale: 1.25, half: 9, side: 5, // горка над теплицей, нора под грядкой, эстакада на крышу сарая, полёт над прудом. Что где стоит: world-dacha.js и dacha-*.js
    points: [[0, 40, 0], [0, -20, 0], [0, -80, 1], [30, -130, 3], [90, -137, 5], [130, -95, 5], [112, -45, 3], [62, -15, 1], [58, 35, 0], [100, 62, 2],
      [140, 100, 5], [120, 150, 6], [60, 165, 4], [14, 135, 1], [0, 90, 0]],
    heights: [[0, 0], [.1, 0], [.197, 9.5], [.212, 9.5], [.283, 0], [.337, 0], [.372, -4], [.396, -4], [.428, .3], [.494, .3], [.565, 9.5], [.592, 9.5], [.613, 1], [.64, 1], [.7, 8.5], [.84, .5], [.872, .2], [.99, 0]], ledges: [[.613, 22]],
    boxes: [.03, .355, .56, .855], pads: [[.05, .4], [.405, -.45], [.53, 0], [.9, .62], [.935, -.62]], ramps: [[.2, 2.2, 10]], rings: [[.0305, 0], [.1665, -.55], [.1665, .55], [.221, -.5, 5.2], [.221, .5, 5.2], [.6265, -.5, 6.8], [.6265, .5, 6.8]], springs: [[.012, 0], [.148, -.55], [.148, .55], [.505, -.55], [.505, .55]],
      zones: [[.7, .84, 'fly'], [.872, .968, 'bowl']], cuts: [[.076, .324, 1, 1, 1.1], [.428, .68, 1, -1, 1.4]], movers: [{ at: .333, kind: 'hen', period: 7 }, { at: .385, kind: 'mole', period: 5 }, { at: .918, kind: 'paw', period: 5, r: 2.2 }] },
  { id: 'kitchen', edition: 2, name: 'Большая кухня', scale: 1, half: 9, side: 5,
    points: [[0, 30, 0], [0, -30, 0], [0, -90, 0], [22, -136, 2], [62, -136, 4], [84, -94, 5], [92, -46, 6], [120, -22, 8], [156, -34, 10], [184, -70, 12], [210, -108, 14], [240, -134, 15], [270, -140, 14], [316, -124, 10], [338, -80, 7], [322, -32, 7], [304, 14, 8], [312, 62, 8], [288, 102, 6], [244, 108, 4], [202, 92, 3], [152, 86, 4], [112, 92, 3], [88, 122, 2], [62, 144, 1], [28, 144, 0], [3, 116, 0], [0, 80, 0]],
    boxes: [.026, .288, .508, .789], pads: [[.046, -.4], [.61, .5], [.98, .45]], ramps: [[.062, 4, 16], [.872, 2.6, 12]], springs: [[.012, 0], [.244, -.5], [.244, .5]],
      zones: [[.386, .495, 'fly'], [.517, .541, 'belt'], [.55, .657, 'tube'], [.664, .702, 'ice'], [.714, .777, 'bowl']], rings: [[.077, -.4, 5.4], [.256, -.5], [.256, .5], [.886, .5, 5]], cuts: [[.13, .355, 1, 1, 1.4], [.805, .975, 1, 1, 1.2]], movers: [{ at: .115, kind: 'apple', period: 6 }, { at: .274, kind: 'tomato', period: 5 }, { at: .6, kind: 'cherry', period: 4, round: true }, { at: .746, kind: 'lime', period: 5 }] },
  { id: 'bugry', name: 'Бугры', edition: 2, scale: 1, half: 9, side: 5,
    points: [[0, 40, 0], [0, 12, 0], [0, -14, 6], [0, -40, 0], [0, -66, 6], [0, -92, 0], [5, -122, 2], [26, -148, 3], [58, -152, 4], [82, -130, 4], [86, -100, 1], [84, -72, 7], [84, -46, 1], [84, -20, 5], [86, 14, 2], [98, 48, 2], [128, 66, 3], [160, 54, 4], [178, 24, 5],
      [180, -14, 7], [180, -54, 12], [194, -88, 15], [224, -100, 17], [254, -86, 16], [266, -54, 13], [266, -10, 8], [260, 36, 4], [258, 80, 2], [250, 124, 2], [220, 152, 3], [180, 154, 1], [146, 138, 5], [112, 120, 0], [78, 124, 6], [46, 142, 1], [16, 132, 0], [0, 96, 0]],
    boxes: [.026, .212, .46, .852], pads: [[.06, .45], [.06, -.45], [.386, .45], [.547, 0], [.857, 0]], ramps: [[.036, 1.2, 8], [.0755, 1.2, 8], [.234, 3, 13], [.868, 3, 13]], springs: [[.35, -.5], [.35, .5]], rings: [[.262, 0, 5.5], [.368, -.35], [.368, .65], [.896, 0, 5.5]],
      zones: [[.107, .205, 'bowl'], [.464, .54, 'tube'], [.565, .685, 'fly'], [.912, .976, 'bowl']], cuts: [[.282, .45, -1, -1, 1.65], [.7, .845, 1, 1, 1.08]], movers: [{ at: .15, kind: 'basket', period: 5 }, { at: .775, kind: 'basket', period: 5 }] },
  { id: 'parking', edition: 2, name: 'Парковка', scale: 1, half: 9, side: 5, // сквозь супермаркет, вверх по паркингу, полёт с крыши сквозь колесо обозрения, заправка, мойка
    points: [[0.0, 40.0], [0.0, -22.0], [0.0, -79.5], [2.7, -132.6], [24.8, -172.4], [69.0, -187.4], [119.5, -188.3], [168.2, -190.1], [214.2, -179.5], [242.5, -142.3], [237.2, -96.3], [203.6, -69.7], [159.3, -66.2], [119.5, -53.8], [95.6, -18.4], [104.4, 22.3], [139.8, 43.5], [184.1, 41.8], [226.6, 48.9], [253.1, 80.7], [247.8, 119.7], [212.4, 144.4], [163.7, 148.9], [110.6, 150.6], [54.9, 149.7], [14.2, 125.0], [0.0, 84.2]],
    heights: [[0, 0], [.08, 0], [.12, 1], [.275, 1], [.465, 18], [.49, 18], [.635, 3], [.72, 3], [.8, 1], [.92, 1], [.97, 0]],
    boxes: [.032, .19, .468, .795], pads: [[.048, 0], [.29, -.55], [.452, .5]], ramps: [[.072, 2.6, 12], [.703, 1.1, 8], [.945, 1.2, 8]], springs: [[.012, 0], [.262, .5]],
      zones: [[.2, .248, 'belt'], [.495, .635, 'fly'], [.8, .925, 'tube']], cuts: [[.303, .45, 1, 1, 1.2], [.644, .785, 1, 1, 1.2]], movers: [{ at: .128, kind: 'cart', period: 5 }, { at: .168, d: -.5, kind: 'cans', r: 1.3 }, { at: .182, d: .5, kind: 'cans', r: 1.3 }, { at: .87, kind: 'cart', period: 4.5, round: true }] },
  { id: 'aqua', name: 'Аквапарк', scale: 1, half: 9, side: 5, edition: 2,
    points: [[0, 58, 1.5], [0, 45, 1.7], [0, 32.1, 2.9], [0, 19.1, 4.9], [0.8, 6.1, 7.2], [3.6, -6.5, 9.4], [8.3, -18.6, 11.7], [14.7, -29.9, 13.9], [20.8, -41.3, 16.1], [24.3, -53.8, 17.9], [25.1, -66.7, 19.2], [23.2, -79.5, 20.4], [18.5, -91.5, 21.6], [11.3, -102.3, 22.8], [2, -111.3, 24.2], [-9, -118.1, 25.8], [-21.2, -122.4, 27.5], [-34.1, -124, 29.3], [-47, -124.9, 30.5], [-60, -125.8, 31], [-72.9, -126.7, 31], [-85.9, -127.6, 31], [-98.8, -128.6, 31], [-111.8, -129.4, 31], [-124.7, -128.8, 30.8], [-137.6, -127.9, 30], [-150.6, -128.6, 28.5], [-163.5, -128, 26.9], [-175.8, -124, 25.3], [-186.6, -116.9, 23.6], [-195.5, -107.5, 22], [-205, -98.6, 20.4], [-213.1, -88.6, 18.8], [-218.2, -76.7, 17.5], [-220, -63.9, 16.9], [-220, -50.9, 16.2], [-220, -38, 15.3], [-220, -25, 14.2], [-220, -12, 13.2], [-220, 1, 12.2], [-220, 13.9, 11.1], [-220, 26.9, 10.1], [-220, 39.9, 9], [-220, 52.9, 8], [-220, 65.8, 6.9], [-220, 78.8, 5.6], [-220, 91.8, 4.6], [-218.3, 104.6, 4.2], [-213.3, 116.5, 4.2], [-205.3, 126.6, 4.2], [-194.8, 134.2, 4.2], [-182.7, 138.8, 4.2], [-169.8, 139.9, 4.2], [-157.1, 137.6, 4.2], [-145.5, 132, 4.2], [-135.7, 123.4, 4.2], [-128.7, 112.6, 4.2], [-124.7, 100.3, 4.7], [-124, 87.3, 5.6], [-124, 74.4, 6.5], [-124, 61.4, 6.5], [-124, 48.4, 5.5], [-124, 35.4, 4.1], [-124, 22.5, 2.7], [-124, 9.5, 1.3], [-124, -3.5, 0.3], [-121.5, -16.1, 0], [-114.2, -26.7, 0], [-103.1, -33.3, 0], [-90.3, -34.9, 0], [-78, -31.1, 0], [-68.3, -22.7, 0], [-62.8, -11, 0], [-62, 1.9, 0], [-62, 14.8, 0.1], [-62, 27.8, 0.3], [-62, 40.8, 0.6], [-62, 53.8, 0.9], [-62, 66.7, 1.2], [-62, 79.7, 1.4], [-62, 92.7, 1.5], [-61.1, 105.6, 1.5], [-55.4, 117.1, 1.5], [-45.5, 125.4, 1.5], [-33.1, 128.9, 1.5], [-20.4, 127.1, 1.5], [-9.5, 120.3, 1.5], [-2.3, 109.6, 1.5], [0, 96.9, 1.5], [0, 83.9, 1.5], [0, 71, 1.5]],
    boxes: [0.022, 0.3303, 0.5628, 0.756],
    pads: [[0.2893, 0.42], [0.3113, -0.42], [0.3452, 0.42], [0.6554, 0], [0.8709, 0]],
    ramps: [[0.2126, 3.4, 14], [0.9678, 3, 13]], springs: [], rings: [[0.2355, -.5, 5.4], [0.2355, .5, 5.4], [0.9915, 0, 5.2]],
    zones: [[0.0966, 0.1508, 'belt'], [0.2673, 0.3593, 'bowl'], [0.3737, 0.4854, 'fly'], [0.647, 0.8684, 'tube']],
    cuts: [[0.0288, 0.1991, -1, -1, 1], [0.4938, 0.6453, -1, -1, 1.6]],
    movers: [{ at: 0.5746, kind: 'duck', period: 6 }, { at: 0.6893, kind: 'puffer', period: 5, round: true }, { at: 0.9249, kind: 'crab', period: 5 }] },
  { id: 'elka', edition: 2, name: 'Ночь под ёлкой', scale: .95, half: 8.5, side: 5,
    points: [[0, 40, 0], [0, -14, 0], [0, -70, 1], [-10, -122, 5], [-44, -160, 10], [-94, -166, 13], [-136, -146, 14], [-178, -122, 14], [-200, -80, 14], [-182, -36, 14], [-140, -14, 13], [-100, 6, 10], [-72, 44, 5],
      [-92, 86, 4], [-136, 96, 7], [-182, 100, 10], [-218, 130, 11], [-226, 180, 9], [-198, 222, 6], [-152, 236, 4], [-104, 256, 3], [-50, 270, 3], [4, 252, 4], [40, 210, 4], [38, 156, 2], [10, 110, 1], [0, 76, 0]],
    boxes: [.032, .39, .506, .757], pads: [[.05, 0], [.187, -.4], [.32, .5], [.955, 0]], ramps: [[.075, 2, 10], [.402, 4, 16]], rings: [[.09, .45, 4.6], [.437, -.5, 6.5], [.4965, .55, 5], [.4965, -.55, 5], [.745, 0, 5]], springs: [[.012, 0], [.482, -.55], [.482, .55], [.728, 0]],
      zones: [[.112, .184, 'bowl'], [.44, .474, 'ice'], [.554, .694, 'fly']], cuts: [[.206, .374, 1, -1, 1], [.77, .93, -1, -1, .95]], movers: [{ at: .155, kind: 'ball', period: 5 }, { at: .3, kind: 'ball', period: 6 }] },
  { id: 'roofs', edition: 2, name: 'Крыши', scale: 1, half: 9, side: 5, // старт на крыше небоскрёба, вниз пикируем, обратно наверх трубой и рампой
    points: [[0, 40], [0, -40], [0, -112], [34, -160], [92, -166], [140, -130], [192, -122], [240, -156], [296, -164], [336, -132], [340, -78], [308, -38], [252, -34], [200, -30], [172, 4], [180, 52],
      [212, 92], [196, 142], [140, 160], [80, 134], [26, 138], [0, 92]],
    heights: [[0, 46], [.045, 46], [.2, 10], [.4, 13], [.565, 31], [.7, 35], [.86, 43], [.93, 46]],
    boxes: [.028, .29, .537, .762], pads: [[.19, 0], [.375, 0], [.68, 0], [.79, -.5]], ramps: [[.64, 2.6, 12], [.88, 4, 16]], springs: [[.262, -.55], [.262, .55], [.938, 0]],
      zones: [[.052, .185, 'fly'], [.39, .525, 'tube'], [.745, .86, 'bowl']], rings: [[.283, -.55], [.283, .55], [.655, .45, 5], [.897, 0, 6.5]], cuts: [[.206, .362, -1, -1, 1.1], [.555, .73, -1, -1, 1.4]], movers: [{ at: .47, kind: 'drone', period: 4.5, round: true }, { at: .825, kind: 'drone', period: 5 }] },
  { id: 'volcano', edition: 2, name: 'Вулкан', scale: 1, half: 9, side: 5, // под рёбрами дракона внутрь горы, полёт вокруг столба лавы, наружу через пролом. Где стоит гора, world-volcano.js считает по этому полёту
    points: [[0, 40, 0], [0, -22, 0], [2, -74, 2], [-8, -126, 5], [-50, -158, 10], [-100, -148, 15], [-128, -106, 19], [-116, -60, 21], [-78, -32, 21], [-52, 4, 21], [-64, 44, 21], [-106, 58, 22],
      [-150, 48, 24], [-190, 47, 26], [-232, 47, 27], [-275, 59, 24], [-291, 94, 19], [-275, 129, 14], [-232, 141, 10], [-190, 142, 8], [-150, 158, 6], [-102, 174, 3], [-50, 168, 1], [-10, 140, 0], [0, 94, 0]],
    boxes: [.03, .175, .32, .545, .76], pads: [[.02, 0], [.268, -.4], [.43, -.5], [.52, 0], [.985, 0]], ramps: [[.292, 2, 10]], springs: [[.254, -.55], [.254, .55], [.86, 0]],
      zones: [[.375, .497, 'bowl'], [.56, .73, 'fly']], cuts: [[.047, .238, -1, -1, 1.1], [.777, .963, -1, -1, 1.1]], rings: [[.272, -.6], [.272, .6], [.305, 0], [.88, -.45]], movers: [{ at: .345, kind: 'rock', period: 6 }] },
  { id: 'orbit', edition: 2, name: 'Орбита', scale: 1, half: 9, side: 5, gravity: .62, // что стоит вокруг и почему дорога такая: в начале world-orbit.js
    points: [[0, 37, 0], [0, -18, 0], [0, -70, 2], [13, -120, 7], [48, -156, 12], [96, -171, 15], [152, -173, 16], [208, -171, 16], [250, -153, 16], [272, -114, 15], [276, -66, 13], [275, -18, 10], [275, 33, 7],
      [271, 81, 5], [247, 123, 4], [202, 131, 5], [169, 99, 7], [165, 52, 10], [156, 6, 13], [123, -18, 13], [90, 6, 9], [83, 53, 6], [85, 96, 4], [77, 134, 2], [44, 155, 1], [9, 136, 0], [0, 92, 0]],
    boxes: [.028, .15, .375, .56, .797], pads: [[.05, 0], [.11, .5], [.18, -.4], [.432, 0], [.53, -.8], [.592, .8], [.9, 0], [.985, 0]], ramps: [[.272, 1.6, 9], [.445, 2.6, 13]], springs: [[.012, 0], [.32, -.5], [.32, .5], [.868, -.55], [.868, .55]],
    rings: [[.2905, .6, 5], [.468, -.5, 5.4], [.4735, .5, 5.4], [.334, -.5], [.334, .5], [.605, .5], [.884, -.55], [.884, .55]],
      zones: [[.075, .21, 'tube'], [.425, .492, 'belt'], [.5, .62, 'bowl'], [.66, .78, 'fly']], cuts: [[.222, .42, 1, 1, 1, null, [191, -103, 2.3]], [.808, .965, 1, 1, 1.85]], movers: [{ at: .14, kind: 'meteor', period: 5, round: true }, { at: .362, kind: 'meteor', period: 5 }, { at: .905, kind: 'meteor', period: 6 }] },
  { id: 'dimos', edition: 6, name: 'Квартира DiMos', scale: 1, half: 9, side: 2, // едем по самой мебели, а из окон на снежную крышу. Высоты вещей и пересчёт в метры квартиры в world-dimos.js
    points: [[.6, 64.4], [-2.2, 51.9], [-3.8, 45], [-6.6, 32.6], [-8.8, 22.9], [-10.8, 13.1], [-13.1, .6], [-14.2, -6.5], [-15.6, -19.1], [-16.2, -31.8], [-15.9, -39], [-16, -51.7], [-16, -63], [-16, -71.6], [-16, -84.3], [-16, -91.4], [-16, -104.1], [-16, -116.9], [-16, -124], [-15.9, -136.7], [-15.5, -148.1], [-17, -156.5], [-21.2, -168.5], [-25.3, -176], [-32.2, -184.9], [-41.7, -193.4], [-48.9, -197.9], [-59.3, -202.4], [-70.4, -204.9], [-80.3, -205.6], [-92.9, -204.1], [-102.4, -201.3], [-111.4, -197], [-121.7, -189.7], [-127.7, -183.6], [-134.4, -174.4], [-139.4, -164.3], [-142, -156.1], [-143.3, -143.5], [-142.7, -132.2], [-142.7, -123.6], [-142.8, -110.9], [-142.9, -100.9], [-142.4, -91], [-143.3, -79.7], [-145.4, -68.6], [-147.7, -58.9], [-150.2, -47.9], [-151.8, -39.5], [-153.4, -26.8], [-152.8, -15.6], [-148.4, -6.7], [-140.7, 1.6], [-130.8, 7], [-120.9, 7.6], [-109.6, 6.8], [-98.2, 7], [-88.3, 7.1], [-77, 7.2], [-67, 6.4], [-57.1, 6.7], [-45.7, 12.3], [-37.8, 20.4], [-33.3, 29.2], [-31.4, 41.7], [-33.6, 52.8], [-37.6, 60.4], [-45.4, 68.6], [-55.3, 74], [-66.5, 74.8], [-77.9, 74], [-87.8, 74.2], [-99.1, 74.4], [-109.1, 73.9], [-120.4, 73.7], [-130.8, 78.3], [-139.2, 85.8], [-144.9, 95.5], [-146.6, 105.3], [-145.5, 115.3], [-145.6, 128], [-145.6, 136.5], [-145.6, 147.9], [-145.6, 160.6], [-145.6, 169.1], [-145.6, 180.4], [-145.6, 191.8], [-145.6, 200.3], [-145.6, 213], [-145.5, 221.6], [-146.1, 232.9], [-144.9, 245.6], [-142.8, 253.8], [-138.6, 264.4], [-133, 274.2], [-127.8, 281], [-118.7, 289.9], [-110.7, 295.8], [-102, 300.6], [-90.1, 305], [-80.4, 307.1], [-70.5, 307.9], [-57.9, 307.1], [-49.5, 305.3], [-37.5, 301.1], [-27.6, 295.6], [-20.7, 290.6], [-11.5, 281.8], [-6.3, 275.1], [-.5, 265.3], [4.3, 253.5], [6.1, 246.6], [7.5, 234], [6.9, 221.3], [6.9, 214.1], [7, 201.4], [7, 192.8], [7, 181.5], [7, 168.8], [7, 161.6], [7, 148.9], [7, 136.2], [7, 129], [7.2, 116.3], [7.1, 109.1], [6, 96.5], [4.3, 83.9], [3, 76.8]],
    heights: [[0, 0], [.0165, 0], [.0718, 12.88], [.0953, 12.88], [.1179, 16.8], [.1249, 16.8], [.1414, 8.4], [.2808, 8.4], [.332, 16.8], [.3522, 16.8], [.3686, 8.4], [.407, 8.4], [.4214, 0], [.5522, 0], [.5955, 16.24], [.6284, 16.24], [.649, 0], [.7034, 0], [.7672, 7], [.8237, 7], [.8547, 17.36], [.8599, 17.36], [.8841, 7.28], [.9059, 7.28], [.9162, 0]], ledges: [[.1414, 22.4], [.3686, 22.4], [.4214, 19.6], [.649, 28], [.9162, 14]],
    boxes: [.1262, .2451, .454, .761, .9627], pads: [[.1307, 0], [.1975, .35], [.3557, 0], [.4674, -.33], [.4674, .33], [.6428, 0], [.6983, -.33], [.6983, .33], [.7754, -.3], [.9429, -.33], [.9429, .33], [.9648, 0]], ramps: [], springs: [[.903, 0]], rings: [[.1527, 0, 6.8], [.38, 0, 6.8], [.4327, 0, 6.8], [.6654, 0, 12.3], [.9265, 0, 7.8]],
      zones: [[.0165, .079, 'fly'], [.2808, .3433, 'fly'], [.5522, .6146, 'fly'], [.8237, .8862, 'fly']], cuts: [[.4882, .6896, -1, .419, 1.755, [.3, .6], [-93.4, 149.1, 3.667], -.3]], movers: [{at: .6188, d: -.62, kind: 'wine', r: 1.05}, {at: .6188, d: .66, kind: 'cola', r: 1.05}, {at: .6262, d: .86, kind: 'wine', r: 1.05}, {at: .6262, d: -.86, kind: 'mandarin', r: .9}, {at: .6338, d: .05, kind: 'cake', r: 1.2}, {at: .6338, d: -.86, kind: 'vodka', r: 1.05}, {at: .6414, d: .8, kind: 'salad', r: 1.2}, {at: .6414, d: -.5, kind: 'cola', r: 1.05}, {at: .2407, kind: 'snowball', period: 6}, {at: .9088, kind: 'paw', period: 5}] },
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
  for (const [f0, f1, out, back, bend, fall, via, gain] of plan.cuts ?? []) {
    const s0 = f0 * length, len = (f1 - f0) * length, aside = Math.min(6 * K, track.edge - (CUT.half + CUT.side) * K), from = out * aside, to = back * aside, A = track.place(s0, from), B = track.place(s0 + len, to), raw = [];
    const stops = [A, ...(via ? [{ x: via[0] * K, z: via[1] * K, a: via[2] }] : []), B], far = n => Math.hypot(stops[n + 1].x - stops[n].x, stops[n + 1].z - stops[n].z) * (n ? 1 : bend), rise = Math.hypot(B.x - A.x, B.z - A.z) * bend;
    for (let i = 0; i < 400; i++) { const all = i / 399, n = Math.min(stops.length - 2, Math.floor(all * (stops.length - 1))), t = all * (stops.length - 1) - n, h = t => { const t2 = t * t, t3 = t2 * t; return [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]; }, mix = (h, p, u, q, v) => h[0] * p + h[1] * u + h[2] * q + h[3] * v, [p, q] = [stops[n], stops[n + 1]], w = far(n);
      raw.push([mix(h(t), p.x, w * Math.sin(p.a), q.x, w * Math.sin(q.a)), mix(h(t), p.z, -w * Math.cos(p.a), q.z, -w * Math.cos(q.a)), fall ? A.y + (B.y - A.y) * ease((all - fall[0]) / (fall[1] - fall[0])) : mix(h(all), A.y, A.slope * rise, B.y, B.slope * rise)]); }
    const sum = [0]; for (let i = 1; i < raw.length; i++) sum.push(sum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const own = sum.at(-1), n = Math.round(own / (STEP * K));
    const b = { i: lanes.length, s: s0, len, own, gain, from, to, count: n, gap: own / n, half: CUT.half * K, side: CUT.side * K, edge: (CUT.half + CUT.side) * K, x: new Float32Array(n + 1), y: new Float32Array(n + 1), z: new Float32Array(n + 1), a: new Float32Array(n + 1), k: new Float32Array(n + 1) };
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
    rings: skies.flatMap((q, n) => [.24, .38, .52, .66].map((f, i) => ({ s: q.s + q.len * f, d: [-.5, .45, -.15, .55][(i + n) % 4] * track.edge, up: [7, 11, 5.5, 8][i] * K, r: 2.7 * K }))).concat((plan.rings ?? []).map(([f, d = 0, up = 4.6]) => ({ s: f * length, d: across(f * length, d), up: up * K, r: 2.7 * K, road: true }))), // и над дорогой, где их поставила трасса
  });
  return track;
}
export const turn = v => { while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; };
