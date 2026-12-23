// Круг пальцем: в какую сторону и как быстро. Каждый крутит вокруг своей точки, а не вокруг середины поля,
// поэтому угол меряем не от нуля, а от медленного среднего: где бы ни лежал палец, оно само встаёт в центр круга.
const CENTER = .4, SMOOTH = .13, SMALL = .2; // секунды, секунды, какой круг ещё не дрожание (1 это весь ход стика)
const SLOW = .33, SURE = .1, LEAP = 2;        // медленнее это не круг; сколько секунд крутить, чтобы поверили; угол больше LEAP за раз это рывок через середину
const WHOLE = Math.PI * 2, wrap = a => a - WHOLE * Math.round(a / WHOLE);

export const finger = () => ({ x: 0, y: 0, angle: null, spin: 0, long: 0, on: false });

// spin: оборотов в секунду, по часовой плюс (ось y у пульта смотрит вниз, поэтому растущий угол и есть «по часовой»). on: палец точно ходит по кругу.
export function follow(f, x, y, touching, dt) {
  if (!dt) return f;
  const k = 1 - Math.exp(-dt / CENTER); f.x += (x - f.x) * k; f.y += (y - f.y) * k;
  const dx = x - f.x, dy = y - f.y; let rate = 0;
  if (touching && Math.hypot(dx, dy) > SMALL) {
    const angle = Math.atan2(dy, dx), d = f.angle === null ? 0 : wrap(angle - f.angle);
    if (Math.abs(d) < LEAP) rate = d / WHOLE / dt;
    f.angle = angle;
  } else f.angle = null;
  f.spin += (rate - f.spin) * (1 - Math.exp(-dt / SMOOTH));
  f.long = Math.abs(f.spin) > SLOW ? f.long + dt : 0; f.on = f.long > SURE;
  return f;
}
