// Круг пальцем: в какую сторону и как быстро. Каждый крутит вокруг своей точки, а не вокруг середины поля,
// поэтому угол меряем не от нуля, а от медленного среднего: где бы ни лежал палец, оно само встаёт в центр круга.
const CENTER = .4, SMOOTH = .13, SPREAD = .35; // секунды: как быстро догоняем центр, скорость и размер круга
const SMALL = .14, FLAT = .07, STEP = .2, THIN = .25; // доли хода стика: ближе к центру угол не меряем; круг уже FLAT это дрожь; сдвинулся меньше STEP: стоит на месте. THIN: во сколько раз круг может быть сплюснут
const SLOW = .24, SURE = .1, LEAP = 2;         // оборотов в секунду, медленнее это не круг; сколько секунд крутить, чтобы поверили; угол больше LEAP за раз это рывок через середину
const WHOLE = Math.PI * 2, wrap = a => a - WHOLE * Math.round(a / WHOLE);

export const finger = () => ({ x: 0, y: 0, angle: null, spin: 0, long: 0, on: false, xx: 0, yy: 0, xy: 0, still: 0, at: [0, 0] });

// spin: оборотов в секунду, по часовой плюс (ось y у пульта смотрит вниз, поэтому растущий угол и есть «по часовой»). on: палец точно ходит по кругу. still: сколько секунд он лежит на месте
export function follow(f, x, y, touching, dt) {
  if (!dt) return f;
  if (!touching || Math.hypot(x - f.at[0], y - f.at[1]) > STEP) { f.at = [x, y]; f.still = 0; } else f.still += dt;
  const k = 1 - Math.exp(-dt / CENTER), q = touching ? 1 - Math.exp(-dt / SPREAD) : 1; f.x += (x - f.x) * k; f.y += (y - f.y) * k;
  const dx = touching ? x - f.x : 0, dy = touching ? y - f.y : 0; let rate = 0;
  f.xx += (dx * dx - f.xx) * q; f.yy += (dy * dy - f.yy) * q; f.xy += (dx * dy - f.xy) * q; // разброс точек: у круга он во все стороны, у бега вбок только вдоль черты
  if (Math.hypot(dx, dy) > SMALL) {
    const angle = Math.atan2(dy, dx), d = f.angle === null ? 0 : wrap(angle - f.angle);
    if (Math.abs(d) < LEAP) rate = d / WHOLE / dt;
    f.angle = angle;
  } else f.angle = null;
  if (touching) f.spin += (rate - f.spin) * (1 - Math.exp(-dt / SMOOTH)); else f.spin = 0; // палец поднят: круг кончился
  const mid = (f.xx + f.yy) / 2, off = Math.hypot((f.xx - f.yy) / 2, f.xy), round = mid - off > Math.max(FLAT ** 2, (mid + off) * THIN ** 2); // узкая сторона следа против широкой
  f.long = round && Math.abs(f.spin) > SLOW ? f.long + dt : 0; f.on = f.long > SURE;
  return f;
}
