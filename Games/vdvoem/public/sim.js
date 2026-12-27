// Движение кубиков. Ни экрана, ни телефона здесь нет, поэтому всё проверяет tools/walk.mjs.
// Единица длины это клетка, кубик чуть меньше клетки. x вправо, z вперёд (от зрителя), y вверх, y героя это его низ.

// Вся «рука» игры в этих числах: крутить здесь
export const FEEL = {
  run: 8, sneak: 3.2,             // скорость бега и шага вприсядку, клеток в секунду
  speedUp: 75, airTurn: 48,       // как быстро набирает и меняет скорость на земле и в воздухе
  jump: 16.4, second: 14,         // толчок первого и второго прыжка: 3 клетки и ещё 2,2
  rise: 45, fall: 60, limit: 26,  // тяжесть вверх и вниз, предел падения
  dash: 24, dashTime: .17,        // рывок: 4 клетки по прямой, без падения
  dashRest: .3,                   // пауза между рывками на земле. В воздухе рывок один, до приземления
  slam: 36,                       // скорость удара вниз
  late: .1,                       // сошёл с края, а прыгнуть ещё можно
  early: .13,                     // смахнул чуть раньше приземления: прыжок всё равно выйдет
  step: .3,                       // такой порожек перешагивает сам
};
export const SIZE = .9, LOW = .45, HALF = SIZE / 2;

// fx, fz: куда смотрит. Туда и рывок, если палец бега не ведёт
export const makeHero = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, fx: 0, fz: 1, h: SIZE, ground: true, down: false, want: false, spare: 1, dashes: 1, dashT: 0, dx: 0, dz: 1, rest: 0, slam: false, jumpT: 0, coyote: 0, spot: 0, falls: 0, asked: [] });

const live = s => !s.broken && !s.open;
const hits = (s, x, y, z, h) => live(s) && x + HALF > s.x0 && x - HALF < s.x1 && z + HALF > s.z0 && z - HALF < s.z1 && y + h > s.y0 && y < s.y1;
export const blocked = (level, x, y, z, h) => level.solids.some(s => hits(s, x, y, z, h));
// Что под ногами: туда ложится тень
export const floorUnder = (level, o) => Math.max(...level.solids.filter(s => live(s) && s.y1 <= o.y + .05 && o.x + HALF > s.x0 && o.x - HALF < s.x1 && o.z + HALF > s.z0 && o.z - HALF < s.z1).map(s => s.y1), -Infinity);

// input: { x, z: бег, длина до 1, held: правый палец лежит }. Свайпы лежат в hero.asked
export function stepHero(level, o, input, dt) {
  const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) tick(level, o, input, dt / n);
}
function tick(level, o, input, dt) {
  const F = FEEL, push = Math.hypot(input.x, input.z), k = push > 1 ? 1 / push : 1, ix = input.x * k, iz = input.z * k;
  if (!input.held) o.want = false;
  if (push > .1 && !o.dashT) { o.fx = input.x / push; o.fz = input.z / push; }
  for (const e of o.asked.splice(0)) {
    if (e === 'up') { o.jumpT = F.early; o.want = false; }
    else if (e === 'down') { o.want = true; if (!o.ground) { o.slam = true; o.dashT = o.vx = o.vz = 0; o.vy = -F.slam; o.jumpT = 0; } }
    else if (e === 'dash' && !o.slam && !o.dashT && o.dashes && o.rest <= 0) { o.dashT = F.dashTime; o.dashes = 0; o.dx = o.fx; o.dz = o.fz; }
  }
  o.rest = Math.max(0, o.rest - dt); o.coyote = o.ground ? F.late : Math.max(0, o.coyote - dt);
  if (o.ground && !o.dashT && !o.rest) o.dashes = 1;

  // Присел, пока палец лежит. Над головой низко: не встаёт, даже если палец подняли
  const tight = blocked(level, o.x, o.y, o.z, SIZE); o.down = tight || o.want && o.ground; o.h = o.down ? LOW : SIZE;

  if (o.jumpT > 0) {
    if (!o.slam && !tight) {
      const near = o.vy < 0 && blocked(level, o.x, o.y - .5, o.z, SIZE); // вот-вот приземлится: второй прыжок не тратим
      if (o.coyote > 0) { o.vy = F.jump; leap(o); } else if (o.spare && !near) { o.spare = 0; o.vy = F.second; leap(o); }
    }
    o.jumpT = Math.max(0, o.jumpT - dt);
  }

  let vy = o.vy;
  if (o.dashT > 0) {
    o.vx = o.dx * F.dash; o.vz = o.dz * F.dash; o.vy = vy = 0; const last = o.dashT <= dt; o.dashT = last ? 0 : o.dashT - dt; slide(level, o, dt);
    if (last) { o.vx = o.dx * F.run; o.vz = o.dz * F.run; o.rest = F.dashRest; } else if (Math.hypot(o.vx, o.vz) < F.dash * .3) { o.dashT = 0; o.rest = F.dashRest; } // упёрся в стену
  } else {
    const top = o.slam ? 0 : o.down ? F.sneak : F.run, change = (o.ground ? F.speedUp : F.airTurn) * dt, ax = ix * top - o.vx, az = iz * top - o.vz, far = Math.hypot(ax, az), q = far > change ? change / far : 1;
    o.vx += ax * q; o.vz += az * q; slide(level, o, dt);
    if (!o.slam) { vy = o.vy - (o.vy > 0 ? F.rise : F.fall) * dt; if (vy < -F.limit) vy = -F.limit; }
  }
  moveY(level, o, (o.vy + vy) / 2 * dt, vy);
}
function leap(o) { if (o.dashT) { o.vx = o.dx * FEEL.run; o.vz = o.dz * FEEL.run; o.rest = FEEL.dashRest; } Object.assign(o, { dashT: 0, jumpT: 0, coyote: 0, ground: false, down: false, h: SIZE }); }
// Каждую ось двигаем отдельно: вдоль стены кубик скользит
function slide(level, o, dt) { side(level, o, 'x', 'vx', dt); side(level, o, 'z', 'vz', dt); }
function side(level, o, axis, speed, dt) {
  const v = o[speed]; if (!v) return;
  const to = o[axis] + v * dt, at = (y, q = to) => axis === 'x' ? [q, y, o.z] : [o.x, y, q], s = level.solids.find(q => hits(q, ...at(o.y), o.h)); if (!s) { o[axis] = to; return; }
  if (s.y1 - o.y <= FEEL.step && !blocked(level, ...at(s.y1), o.h)) { o[axis] = to; o.y = s.y1; return; }
  o[axis] = v > 0 ? s[`${axis}0`] - HALF - 1e-6 : s[`${axis}1`] + HALF + 1e-6; o[speed] = 0;
}
function moveY(level, o, way, vy) {
  const y = o.y + way; o.ground = false; o.vy = vy;
  if (o.slam) for (const s of level.solids) if (s.weak && hits(s, o.x, y, o.z, o.h)) s.broken = true;
  const s = level.solids.filter(q => hits(q, o.x, y, o.z, o.h)).sort((a, b) => way > 0 ? a.y0 - b.y0 : b.y1 - a.y1)[0];
  if (!s) { o.y = y; return; }
  if (way > 0) { o.y = s.y0 - o.h - 1e-6; o.vy = 0; return; }
  Object.assign(o, { y: s.y1, vy: 0, ground: true, slam: false, spare: 1 });
}

// Сколько пройдено: место на дороге уровня, ближайшее к герою
export function along(level, o) {
  let best = Infinity, at = 0, sum = 0;
  for (let i = 1; i < level.road.length; i++) {
    const [ax, az] = level.road[i - 1], [bx, bz] = level.road[i], len = Math.hypot(bx - ax, bz - az), t = Math.max(0, Math.min(len, ((o.x - ax) * (bx - ax) + (o.z - az) * (bz - az)) / len)), d = Math.hypot(o.x - ax - (bx - ax) * t / len, o.z - az - (bz - az) * t / len);
    if (d < best - 1e-9) { best = d; at = sum + t; } sum += len;
  } return at;
}
export function roadPoint(level, s) {
  for (let i = 1; i < level.road.length; i++) { const [ax, az] = level.road[i - 1], [bx, bz] = level.road[i], len = Math.hypot(bx - ax, bz - az); if (s <= len || i === level.road.length - 1) return { x: ax + (bx - ax) * s / len, z: az + (bz - az) * s / len }; s -= len; }
}

// Плиты держат ворота, пропасть возвращает к последней отметке
export function stepWorld(level, heroes) {
  for (const g of level.gates) {
    g.on = g.plates.map(p => heroes.some(o => o.ground && Math.abs(o.x - p.x) < p.w / 2 + HALF * .6 && Math.abs(o.z - p.z) < p.w / 2 + HALF * .6 && Math.abs(o.y - p.y) < .1));
    const s = g.solid; s.open = g.on.some(Boolean) || heroes.some(o => o.x + HALF > s.x0 && o.x - HALF < s.x1 && o.z + HALF > s.z0 && o.z - HALF < s.z1 && o.y < s.y1); // на голову никому не закрываются
  }
  for (const o of heroes) {
    if (o.ground) { const s = along(level, o), next = level.spots[o.spot + 1]; if (next && s >= next.s && Math.abs(o.y - next.y) < .5) o.spot++; }
    if (o.y < level.spots[o.spot].y - 9) { o.falls++; place(level, o, o.spot); }
  }
}
export function place(level, o, spot) { const { s, y } = level.spots[spot], { falls } = o, { x, z } = roadPoint(level, s), next = roadPoint(level, s + 1); Object.assign(o, makeHero(x, y, z), { spot, falls, fx: next.x - x, fz: next.z - z }); }
