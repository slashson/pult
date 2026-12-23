// Физика шарика в лабиринте, без картинки. Одна и та же для игры и для генератора лабиринтов.
// Лабиринт стоит на месте, а крутится тяжесть: так проще считать. Единица длины: клетка.
export const R = .3, T = .06, STEP = 1 / 120, TURN = 130 * Math.PI / 180; // радиус шарика, половина толщины стенки, шаг, самый быстрый поворот в секунду
export const COLORS = 'rby'; // двери трёх цветов. Заглавная буква: дверь наоборот, закрыта, пока кнопку держат
const G = 15, TOP = 9, BOUNCE = .22;

// level: { n, right, down, start: [x, y], exit, gems }. right[y][x]: что справа от клетки, down[y][x]: что под ней. '.' проход, '#' стенка
export function build(level) {
  const { n } = level, segs = [];
  const add = (x1, y1, x2, y2, c) => { if (c !== '.') segs.push({ x1, y1, x2, y2, c, color: COLORS.indexOf(c.toLowerCase()), back: c !== '#' && c === c.toUpperCase() }); };
  for (let i = 0; i < n; i++) { add(i, 0, i + 1, 0, '#'); add(0, i, 0, i + 1, '#'); add(i, n, i + 1, n, '#'); add(n, i, n, i + 1, '#'); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (x < n - 1) add(x + 1, y, x + 1, y + 1, level.right[y][x]); if (y < n - 1) add(x, y + 1, x + 1, y + 1, level.down[y][x]); }
  const near = Array.from({ length: n * n }, (_, i) => { const x = i % n + .5, y = Math.floor(i / n) + .5; return segs.filter(s => Math.max(Math.abs((s.x1 + s.x2) / 2 - x), Math.abs((s.y1 + s.y2) / 2 - y)) < 1.1); });
  segs.forEach((s, i) => { s.i = i; });
  return { ...level, segs, near, doors: segs.filter(s => s.color >= 0) };
}
export const ball = map => ({ x: map.start[0] + .5, y: map.start[1] + .5, vx: 0, vy: 0, gems: 0, hit: 0, shut: map.segs.map(s => s.color < 0 || !s.back) });

const gap = (s, b) => Math.hypot(b.x - Math.max(s.x1, Math.min(s.x2, b.x)), b.y - Math.max(s.y1, Math.min(s.y2, b.y)));

// mask: какие кнопки держат, бит на цвет. angle: на сколько лабиринт повёрнут по часовой стрелке. Вернёт true, если шарик дома
export function step(map, b, angle, mask) {
  for (const s of map.doors) { const shut = !!(mask >> s.color & 1) === s.back; if (shut !== b.shut[s.i] && (!shut || gap(s, b) > R + T)) b.shut[s.i] = shut; } // дверь не закроется, пока в проёме шарик
  const slow = Math.exp(-.7 * STEP);
  b.vx = (b.vx + Math.sin(angle) * G * STEP) * slow; b.vy = (b.vy + Math.cos(angle) * G * STEP) * slow;
  const v = Math.hypot(b.vx, b.vy); if (v > TOP) { b.vx *= TOP / v; b.vy *= TOP / v; }
  b.x += b.vx * STEP; b.y += b.vy * STEP; b.hit = 0;
  const last = map.n - 1, near = map.near[Math.max(0, Math.min(last, Math.floor(b.y))) * map.n + Math.max(0, Math.min(last, Math.floor(b.x)))];
  for (let k = 0, touch = true; k < 2 && touch; k++) { touch = false; for (const s of near) {
    if (!b.shut[s.i]) continue;
    const px = b.x < s.x1 ? s.x1 : b.x > s.x2 ? s.x2 : b.x, py = b.y < s.y1 ? s.y1 : b.y > s.y2 ? s.y2 : b.y, dx = b.x - px, dy = b.y - py, dd = dx * dx + dy * dy;
    if (dd >= (R + T) * (R + T) || dd < 1e-12) continue;
    const d = Math.sqrt(dd); touch = true;
    const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny; b.x = px + nx * (R + T); b.y = py + ny * (R + T);
    if (into < 0) { const back = into < -1 ? 1 + BOUNCE : 1; b.vx -= into * nx * back; b.vy -= into * ny * back; b.hit = Math.max(b.hit, -into); }
  } }
  map.gems.forEach(([x, y], i) => { if (Math.hypot(b.x - x - .5, b.y - y - .5) < .42) b.gems |= 1 << i; });
  return b.gems === (1 << map.gems.length) - 1 && Math.hypot(b.x - map.exit[0] - .5, b.y - map.exit[1] - .5) < .4;
}

const Q = Math.PI / 2;
// Один шаг решения: повернуть на quarters четвертей, держа mask, и подождать, пока шарик ляжет. speed: доля самого быстрого поворота
export function move(map, b, from, quarters, mask, speed = 1, see) {
  const to = (from + quarters) * Q; let a = from * Q, still = 0;
  for (let i = 0; i < 6 / STEP; i++) {
    const left = to - a, d = TURN * speed * STEP; a = Math.abs(left) <= d ? to : a + Math.sign(left) * d;
    if (step(map, b, a, mask)) return true;
    if (see && i % 4 === 0) see(b);
    still = a === to && Math.hypot(b.vx, b.vy) < .16 ? still + 1 : 0; if (still > 24) break;
  }
  return false;
}
