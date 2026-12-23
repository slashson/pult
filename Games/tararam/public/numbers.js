// Все числа физики «Тарарама». Единицы: 1 = 1 px макета, секунды, радианы. Крутить можно всё, после правки: node tools/sim-check.mjs
export const T = 60, DT = 1 / 120;

export const N = {
  // тело
  width: 56, height: 104, half: 28, tall: 100, // tall: высота, которой герой задевает потолок
  ball: 40, ballHalf: 34, ballTall: 68,        // ball: круг для друга и картинки; ballHalf, ballTall: чем клубок задевает стены

  // бег
  run: 620, courage: 760, accel: 4200, brake: 5200, coast: 3600, // coast: палец отпустили
  over: 1300,                                  // так тает скорость выше обычной: после рывка, снаряда, горки
  skid: 260, stride: 96,                       // с какой скорости разворот это занос; длина шага

  // прыжок
  jump: 4.2 * 60, up: 3300, down: 3900, fall: 1350, apex: 140, soft: .6,
  air: 3000, drift: 1300, airOver: 650,        // в воздухе: рулим, палец отпущен, скорость выше обычной
  late: .12, early: .15, earlyRun: .2,                       // простить: прыжок после края, раннее нажатие
  corner: 16, lift: 20,                        // угол потолка обойти, до края подтянуть
  glide: 190, glideBrake: 9000, glideWait: .13,

  // бац
  bac: 980, bacTime: .16, strike: .2, reach: 90, bacRest: .1, bacJump: 800, bacAim: 300, foeHop: 520,

  // плюх
  plukhWait: .1, plukh: 1700, splat: .16, wave: 150, waveFriend: 4 * 60, friendUp: 4 * 60,

  // стена
  slide: 260, wallX: 560, wallY: 1180, wallNear: 14, wallLock: .14,

  // клубок
  roll: 900, rollBrake: 210, rollStick: 900, rollWalk: 300, rollHit: 300, slopePull: 2600,

  // вдвоём
  boing: 8.5 * 60, boingPlukh: 11 * 60, head: 4.6 * 60, // батут: от земли под клубком, голова: от головы
   boingGrace: .16, guide: 180, guideSpeed: 260, // guide: на сколько промах ещё подправим и с какой скоростью
  shotX: 1500, shotY: 420, shotTime: .55, shotG: 520, shotOut: 900,
  shoveX: 720, shoveY: 420, shoveTime: .28,
  five: .35, wide: 1400, wideTime: .55, courageTime: 6,
  stomp: 4.2 * 60, stompHigh: 5.4 * 60,

  // сила тарарама
  perNote: 1 / 60, perFoe: 1 / 30, perCage: .15,

  // пузырь
  hurt: .5, pop: 1.5, bubbleWait: .55, bubbleTouch: 104, wipe: 1, far: 1.2,

  // уровень-бег. lane: первый бежит на столько впереди своей доли, второй позади, иначе на картинке сливаются
  lane: 70, sway: 260, lag: 700, runBubble: 6, runUp: 4
};

// Время вверх до высоты h и обратно вниз на drop ниже вершины: у вершины тяготение мягче
export const launchSpeed = h => {
  const soft = N.apex ** 2 / (2 * N.up * N.soft); return h <= soft ? Math.sqrt(2 * N.up * N.soft * h) : Math.sqrt(N.apex ** 2 + 2 * N.up * (h - soft));
};
export const riseTime = h => { const v = launchSpeed(h), a = Math.min(v, N.apex); return a / (N.up * N.soft) + (v - a) / N.up; };
export const fallTime = h => {
  const g = N.down * N.soft, soft = N.apex ** 2 / (2 * g); if (h <= soft) return Math.sqrt(2 * h / g);
  const t = N.apex / g, rest = h - soft, top = (N.fall ** 2 - N.apex ** 2) / (2 * N.down);
  return rest <= top ? t + (Math.sqrt(N.apex ** 2 + 2 * N.down * rest) - N.apex) / N.down : t + (N.fall - N.apex) / N.down + (rest - top) / N.fall;
};
export const JUMP_TIME = riseTime(N.jump) + fallTime(N.jump); // прыжок на ровном, секунд
