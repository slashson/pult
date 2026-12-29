// Что видят анимации дедов. Каждый кадр: step(s, dt), на паузе dt 0.
// Единицы модели: рост 12, клетка это 10. Оси тела: z вперёд, x вправо по модели, y вверх.
// s: speed скорость по полу, dist сколько пройдено по полу, vx и vz скорость в осях тела, turn поворот тела в рад/с, vy, y, high высота над полом под дедом, roof от ступней до потолка (Infinity, если его нет),
//    wall от середины тела до стены по взгляду (Infinity, если за клетку от тела стены нет), push как сильно ведут палец, 0..1,
//    ground, air второй прыжок уже был, low присел, slam летит вниз ударом, hit скорость последнего падения, t время,
//    ahead до предмета, который можно толкать, по взгляду (Infinity, если дальше 14 или уже в руках),
//    events новости кадра: jump, second, slam, land, thud, low, stand, brace упёрся руками, budge тяжёлое сдвинулось, stall ехало и упёрлось, release отпустил, kick задел ногой мяч
// s.shove: null или предмет в руках. time сколько толкает, mass вес, shape 'box', 'ball' или 'can', top верх над ступнями, effort какую часть силы тратит, speed скорость предмета вперёд,
//    stuck толкает, а он не идёт, both толкают вдвоём, roll как быстро бок шара едет вверх под ладонями, gap от середины тела до предмета, face(x, y) точка на поверхности { x, y, z, nx, ny, nz } под ладонь
import { closest, face, shapeOf } from './touch.js';
const UNIT = 10;
export function makeSense() {
  const s = { t: 0, speed: 0, dist: 0, vx: 0, vz: 0, turn: 0, vy: 0, y: 0, high: 0, roof: Infinity, wall: Infinity, ahead: Infinity, shove: null, push: 0, ground: true, air: false, low: false, slam: false, hit: 0, events: [] }, held = { face: (x, y) => face(held.at, x, y) }; let old = null;
  return function sense(o, floor, turn, events, dt, roof = Infinity, wall = Infinity, ahead = Infinity) {
    const c = Math.cos(turn), n = Math.sin(turn), wx = o.vx * UNIT, wz = -o.vz * UNIT; // в картинке z смотрит наружу
    s.speed = Math.hypot(wx, wz); s.vx = wx * c - wz * n; s.vz = wx * n + wz * c; s.vy = o.vy * UNIT; s.y = o.y * UNIT; s.high = Math.max(0, o.y - floor) * UNIT; s.hit = o.hit * UNIT; s.roof = (roof - o.y) * UNIT; s.wall = wall * UNIT; s.ahead = ahead * UNIT; s.push = o.push;
    const g = o.grip; if (g) { held.at = shapeOf(g.t, o, c, n); const gap = closest(held.at); s.shove = Object.assign(held, { time: g.time, mass: g.t.mass, shape: held.at.kind, top: held.at.top, effort: g.effort, speed: g.speed * UNIT, stuck: g.stuck, both: g.both, roll: g.roll * UNIT, gap: Number.isFinite(gap) ? gap : held.gap ?? 4.4 }); } else s.shove = null;
    if (dt > 0) { let d = old === null ? 0 : turn - old; d -= Math.round(d / 6.28318) * 6.28318; s.turn = d / dt; old = turn; s.t += dt; if (o.ground) s.dist += s.speed * dt; }
    s.ground = o.ground; s.air = o.air; s.low = o.low; s.slam = o.slam; s.events = events; return s;
  };
}
