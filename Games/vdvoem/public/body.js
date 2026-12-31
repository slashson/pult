// Что видят анимации дедов. Каждый кадр: step(s, dt), на паузе dt 0.
// Единицы модели: рост 12, клетка это 10. Оси тела: z вперёд, x вправо по модели, y вверх.
// s: speed скорость по полу, dist сколько пройдено по полу, vx и vz скорость в осях тела, turn поворот тела в рад/с, vy, y, high высота над полом под дедом, roof от ступней до потолка (Infinity, если его нет),
//    wall от середины тела до стены по взгляду (Infinity, если за клетку от тела стены нет), push как сильно ведут палец, 0..1,
//    ground, air второй прыжок уже был, low присел, slam летит вниз ударом, hit скорость последнего падения, t время,
//    ahead до предмета, который можно толкать, по взгляду (Infinity, если дальше 14 или уже в руках),
//    events новости кадра: jump, second, slam, land, thud, low, stand, brace упёрся руками, budge тяжёлое сдвинулось, stall ехало и упёрлось, release отпустил, kick задел ногой мяч
// s.shove: null или предмет в руках. time сколько толкает, mass вес, shape 'box', 'ball' или 'can', top верх над ступнями, effort какую часть силы тратит, speed скорость предмета вперёд,
//    stuck толкает, а он не идёт, both толкают вдвоём, roll как быстро бок шара едет вверх под ладонями, gap от середины тела до предмета, face(x, y) точка на поверхности { x, y, z, nx, ny, nz } под ладонь
// s.seat: null или вещь, за которую он держится (tochki.js): ворот или качалка. Договор: kind, time, hands где ладони, bar палка, phase, speed, effort, beat, both, ride, rise, air. Движения, которые его ещё не знают (step.seat), получают обычный shove, и руки лежат на ручке
// s.chih: null или чих, поля в chih.js. s.tooth: null или зуб на нитке, s.towed: null или зуб вцепился в этого деда, поля обоих в zub.js
import { closest, face, shapeOf } from './touch.js';
const UNIT = 10, WIDE = { vorot: 1.7, kachalka: 2.2 }; // ладони от середины палки
export function makeSense() {
  const s = { t: 0, speed: 0, dist: 0, vx: 0, vz: 0, turn: 0, vy: 0, y: 0, high: 0, roof: Infinity, wall: Infinity, ahead: Infinity, shove: null, push: 0, ground: true, air: false, low: false, slam: false, hit: 0, events: [] }, held = { face: (x, y) => face(held.at, x, y) }, grip = { hands: [[0, 0, 0], [0, 0, 0]], bar: { y: 0, z: 0, half: 0 } }, lean = { face: x => ({ x, y: grip.bar.y, z: grip.bar.z, nx: 0, ny: 0, nz: -1 }) }; let old = null;
  // Ручка в осях тела. Дрезина на горке наклонена, и дед вместе с ней: tilt
  function seated(o, c, n, knows) {
    const q = o.seat; if (!q) return null; const { d, i } = q, b = d.bar(i), v = d.pace(), dx = b.x - o.x, dz = o.z - b.z, a = d.lean?.(i) ?? 0, far = dx * n + dz * c, high = b.y - o.y, y = (high * Math.cos(a) - far * Math.sin(a)) * UNIT, z = (far * Math.cos(a) + high * Math.sin(a)) * UNIT, wide = WIDE[d.kind] ?? 2;
    Object.assign(grip.bar, { y, z, half: b.half * UNIT }); grip.hands.forEach((h, k) => { h[0] = (k ? 1 : -1) * wide; h[1] = y; h[2] = z; }); Object.assign(grip, { kind: d.kind, time: q.t, phase: q.phase, speed: q.speed, effort: q.effort, beat: q.beat, both: q.both ? 1 : 0, ride: (v.x * o.fx + v.z * o.fz) * UNIT, rise: v.y * UNIT, air: d.fly ? 1 : 0 });
    Object.assign(s, { speed: 0, vx: 0, vz: 0, ground: true, shove: null }); if (knows) return grip; s.shove = Object.assign(lean, { time: q.t, mass: 90, shape: 'box', top: 9, effort: q.effort * .7, speed: 0, stuck: 0, both: false, roll: 0, gap: z }); return null;
  }
  return function sense(o, floor, turn, events, dt, roof = Infinity, wall = Infinity, ahead = Infinity, tooth = null, knows = true) {
    const c = Math.cos(turn), n = Math.sin(turn), on = o.on?.thing.ride ? o.on : null, wx = (o.vx - (on?.vx ?? 0)) * UNIT, wz = -(o.vz - (on?.vz ?? 0)) * UNIT; // в картинке z смотрит наружу. on: стоит на едущем пылесосе, ноги идут, только если идёт сам
    s.speed = Math.hypot(wx, wz); s.vx = wx * c - wz * n; s.vz = wx * n + wz * c; s.vy = o.vy * UNIT; s.y = o.y * UNIT; s.high = Math.max(0, o.y - floor) * UNIT; s.hit = o.hit * UNIT; s.roof = (roof - o.y) * UNIT; s.wall = wall * UNIT; s.ahead = ahead * UNIT; s.push = o.push;
    const g = o.grip; if (g) { held.at = shapeOf(g.t, o, c, n); const gap = closest(held.at); s.shove = Object.assign(held, { time: g.time, mass: g.t.mass, shape: held.at.kind, top: held.at.top, effort: g.effort, speed: g.speed * UNIT, stuck: g.stuck, both: g.both, roll: g.roll * UNIT, gap: Number.isFinite(gap) ? gap : held.gap ?? 4.4 }); } else s.shove = o.held?.shove?.(turn) ?? null; // несёт что-то своей механикой карты: где под ладонями вещь, знает она (spichka.js)
    if (dt > 0) { let d = old === null ? 0 : turn - old; d -= Math.round(d / 6.28318) * 6.28318; s.turn = d / dt; old = turn; s.t += dt; if (o.ground) s.dist += s.speed * dt; }
    s.ground = o.ground; s.air = o.air; s.low = o.low; s.slam = o.slam; s.events = events; s.chih = o.chih ?? null; s.tooth = tooth?.sense(o, turn) ?? null; s.towed = tooth?.towed(o, turn) ?? null; s.seat = seated(o, c, n, knows); return s;
  };
}
