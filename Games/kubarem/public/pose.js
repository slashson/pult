// Поза героя: наклон, ножки, сжатие, кувырок. Только числа, без three и DOM: проверяет node Games/kubarem/tools/kartinka.mjs
// Закон: ступни рисуются ровно там, где герой стоит по физике, середина тела ровно над ними. Пружины двигают только «одежду».
// На входе герой из sim.js: x вправо, y вверх, z вперёд. На выходе оси three: z к зрителю.

export const LOOK = {
  size: .8, round: .17, leg: .2,       // кубик, скругление, ножки: вместе рост 1
  turn: 16,                            // как быстро поворачивается лицом к ходу: 90% за 0,14 с
  stride: 1.3,                         // метров на два шага: на 7 м/с это 5,4 оборота ножек в секунду
  swing: .27, lift: .17, bob: .07, waddle: .12, twist: .1,    // размах ножки, подъём, подскок тела, переваливание, виляние
  lean: .19, bank: .42, tip: [14, .55],                         // наклон вперёд на полном ходу, крен в поворот; пружина: частота, затухание
  soft: [24, .42], kick: 4.2, land: 1.45, fly: .009,             // сжатие: пружина, толчок в прыжке, удар при посадке на 1 м/с, вытянутость на 1 м/с в полёте
  rise: .26, hop: .38,                 // вскакивает: за сколько до конца, высота подскока
  bored: 1.6,                          // столько стоит и поворачивается к зрителям
  twirl: .36, pop: .28, high: 3,       // второе касание: оборот юлой за столько секунд; вернулся: за столько падает сверху с такой высоты
};
const { sin, cos, abs, min, max, hypot, atan2, exp, sqrt, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), bend = a => atan2(sin(a), cos(a));

// Пружина точной формулой: при любом dt одно и то же
export function spring(x, v, to, [w, z], dt) {
  const d = x - to, k = w * sqrt(1 - z * z), b = (v + z * w * d) / k, e = exp(-z * w * dt), c = cos(k * dt), s = sin(k * dt);
  return [to + e * (d * c + b * s), e * (v * c - (z * w * b + k * d) * s)];
}
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const around = (x, y, z, a) => { const l = hypot(x, y, z) || 1, s = sin(a / 2) / l; return [x * s, y * s, z * s, cos(a / 2)]; };
const unit = q => { const l = hypot(...q); return q.map(v => v / l); };
export function between(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const n = d < 0 ? -1 : 1; d = min(1, d * n); const f = Math.acos(d), s = sin(f); if (s < 1e-4) return b; const p = sin(f * (1 - t)) / s, q = sin(f * t) / s * n; return unit(a.map((v, i) => v * p + b[i] * q)); }
// На какой высоте середина скруглённого кубика, если он касается пола при таком повороте: 0,4 на грани, 0,57 на углу
export function rest(q, size = LOOK.size, r = LOOK.round) { const [x, y, z, w] = q; return r + (size / 2 - r) * (abs(2 * (x * y + w * z)) + abs(1 - 2 * (x * x + z * z)) + abs(2 * (y * z - w * x))); }

export const makePose = (i = 0) => ({ seed: i * 7.3 + 1, yaw: PI, want: PI, lean: 0, leanV: 0, bank: 0, bankV: 0, s: 0, sv: 0, run: 0, step: i, was: { on: true, vy: 0, roll: 0 }, still: 9, legs: 1, w: [0, 0, 0], q: [0, 0, 0, 1], from: null, hop: 0, blink: 1 + i * .37, lid: 1, flash: 0, twirl: 0, pop: 1, high: 0, time: 0 });

// Случилось в физике: добавить телу толчок
export function react(p, what, v) {
  if (what === 'lift') { p.sv += 3.4; p.twirl = 1; }
  if (what === 'spring') p.sv += v === 'strong' ? 7 : 5.5;
  if (what === 'climb') p.sv += 2;
  if (what === 'wall') { p.sv -= 5; p.leanV -= 7; }
  if (what === 'back' || what === 'pour') Object.assign(p, makePose(p.seed), { seed: p.seed, blink: p.blink, time: p.time, pop: 0, high: what === 'back' ? LOOK.high : 1 });
}
// o: герой из физики. Возвращает шаги [['step', сила]] для пыли
export function pose(p, o, dt) {
  const L = LOOK, out = [], v = hypot(o.vx, o.vz), k = min(1, v / 7), was = p.was, on = !!o.on, roll = max(0, o.roll); p.time += dt; if (!dt) return out;
  /* куда смотрит */
  p.still = v < .3 && on && !roll ? p.still + dt : 0;
  if (v > .5 && !roll) p.want = atan2(-o.vx, o.vz); else if (p.still > L.bored) p.want = PI;
  const off = bend(p.want - p.yaw); if (!roll) p.yaw += off * (1 - exp(-L.turn * dt)); p.twirl = max(0, p.twirl - dt / L.twirl); if (p.pop < 1 && (p.pop = min(1, p.pop + dt / L.pop)) === 1) p.sv -= 5;
  /* сжатие: толчок, посадка, полёт */
  if (was.on && !on && o.vy > 2) p.sv += L.kick;
  if (!was.on && on) p.sv -= max(0, -was.vy) * L.land * (roll ? .3 : 1);
  [p.s, p.sv] = spring(p.s, p.sv, on || roll ? 0 : min(.1, abs(o.vy) * L.fly), L.soft, dt); p.s = clamp(p.s, -.34, .24);
  /* шаги: по пройденному пути, а не по времени, поэтому ножки не буксуют */
  p.run += ((on && !roll ? k : 0) - p.run) * (1 - exp(-18 * dt)); const before = Math.floor(p.step * 2); p.step += (on ? v : v * .6) * dt / L.stride; if (on && !roll && v > 3 && Math.floor(p.step * 2) !== before) out.push(['step', k]);
  const a = p.step * 2 * PI, r = p.run, spun = p.twirl * p.twirl * 2 * PI;
  /* наклоны */
  [p.lean, p.leanV] = spring(p.lean, p.leanV, roll ? 0 : L.lean * k * (on ? 1 : .6), L.tip, dt); [p.bank, p.bankV] = spring(p.bank, p.bankV, roll ? 0 : clamp(off * L.bank, -.32, .32), L.tip, dt);
  const upright = mul(mul(around(0, 1, 0, p.yaw + cos(a) * L.twist * r + spun), around(1, 0, 0, -p.lean)), around(0, 0, 1, p.bank + sin(a) * L.waddle * r));
  /* сбили: катится как брошенная кость, потом вскакивает */
  p.flash = max(0, p.flash - dt); p.hop = 0;
  if (roll > 0) {
    if (!(was.roll > 0)) { p.flash = .08; p.from = null; const spin = v / .45; p.w = [-o.vz / (v || 1) * spin, sin(p.seed * 9.1 + p.time) * 5, -o.vx / (v || 1) * spin]; }
    if (roll > L.rise) {
      if (on) { const t = 1 - exp(-10 * dt); p.w = [p.w[0] + (-o.vz / .45 - p.w[0]) * t, p.w[1] * (1 - t * .6), p.w[2] + (-o.vx / .45 - p.w[2]) * t]; }
      p.q = unit(mul(around(...p.w, hypot(...p.w) * dt), p.q)); p.legs += (0 - p.legs) * (1 - exp(-30 * dt));
    } else { p.from ??= p.q; const t = 1 - roll / L.rise, e = t * t * (3 - 2 * t); p.q = between(p.from, upright, min(1, e * 1.15)); p.hop = 4 * t * (1 - t) * L.hop; p.legs = e; }
  } else {
    if (was.roll > 0) p.sv -= 5; p.q = upright; p.legs += (1 - p.legs) * (1 - exp(-30 * dt));
    if (o.done != null && v < 1.5 && on) p.hop = abs(sin(p.time * 8 + p.seed)) * .3; // дошёл и радуется
  }
  /* моргает */
  p.blink -= dt; if (p.blink < 0) p.blink = 2.2 + abs(sin(p.time * 91.7 + p.seed)) * 2.6; p.lid = roll ? .45 : p.blink < .11 ? .12 : o.tired ? .45 : 1; // выдохся: глаза прикрыты
  was.on = on; was.vy = on ? 0 : o.vy; was.roll = roll;
  return out;
}

// Готовые числа для рисования: где середина тела, растяжение, ступни. Середина тела всегда ровно над o.x, o.z
export function place(p, o) {
  const L = LOOK, on = !!o.on, roll = o.roll > 0, breathe = p.run < .1 && on ? sin(p.time * 2.6 + p.seed) * .012 : 0, up = p.hop + (1 - p.pop * p.pop) * p.high, sy = 1 + p.s + breathe, sx = 1 / sqrt(sy), a = p.step * 2 * PI, air = on || roll ? 0 : 1, fall = clamp(-o.vy / 9, -1, 1);
  const h = (L.leg * p.legs + rest(p.q) + abs(sin(a)) * L.bob * p.run) * (roll ? 1 : sy) + up;
  const feet = [0, PI].map((d, i) => ({ x: (i ? .17 : -.17) * sx, y: (max(0, sin(a + d)) * L.lift * p.run + air * .05) * p.legs + up, go: cos(a + d) * L.swing * (p.run + air * .35) + air * fall * .13 }));
  return { x: o.x, y: o.y, z: -o.z, h, sx, sy, q: p.q, yaw: p.yaw, legs: p.legs, feet, lid: p.lid, idle: p.still > L.bored ? 1 : 0, flash: p.flash > 0 ? 1 : 0, grow: min(1, p.pop * 2.5 + .05), up };
}
