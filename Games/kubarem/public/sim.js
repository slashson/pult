// Тело героя: бег, прыжок, края, толкотня, падения. Ни экрана, ни телефона здесь нет, поэтому всё проверяет tools/sim.test.mjs.
// Метр это единица. x вправо, y вверх, z вперёд, от зрителя. У героя y это подошвы, у опоры y это её верх.

// Вся «рука» игры в этих числах: крутить здесь
export const FEEL = {
  run: 7, go: 70, stop: 60,         // бег м/с; разгон и торможение на земле: полный ход за 0,1 с, стоит через 0,4 м
  air: 32, drift: 5,                // в воздухе слушается вдвое слабее; палец подняли, а он летит дальше и почти не тормозит
  jump: 9.6, rise: 24, fall: 34, limit: 20, // толчок, тяжесть вверх и вниз, предел падения: 1,92 м, 0,74 с, 5,2 м
  lift: 5.2, hover: .87,            // второе касание: подхват. До земли летит на столько медленнее: долбить прыжок хуже, чем бежать. Меньше .87 нельзя: двойной тап со страху станет короче одного
  late: .16, hang: .08,             // сошёл с края: столько ещё можно прыгнуть, столько не проваливается
  early: .15,                       // коснулся раньше приземления: прыжок всё равно выйдет
  foot: .35, step: .35, drop: .2,   // стоит, пока середина не ушла за край дальше foot; порожек вверх и вниз без прыжка
  climb: .95, haul: 6.5, lean: .1,   // до такой высоты вскарабкивается сам, с какой скоростью; с земли сначала упрётся столько секунд
  rim: .05, hold: .82,              // край держит, если палец отклонён от прямого пути в яму больше чем на 35° (это косинус)
  perch: .25,                       // приземлился у самой ямы: столько любой край держит, чтобы успел прыгнуть ещё раз
  hop: 2, rest: .37, tire: .65,     // между прыжками пробежал меньше rest секунд: это скачок. После hop скачков подряд выдохся и летит медленнее, иначе выигрывает тот, кто тыкает не глядя
  side: 1.6, lead: 5,               // бежал на мостик и промахнулся не дальше side: край сам сводит на него с такой скоростью
  brink: .45,                       // а боковой край держит и того, кто жмёт прямо в пустоту: вбок никому не надо, это палец промахнулся
  turn: 1.05, keen: 1.4,            // палец ведёт в пустоту, а в стороне не дальше этого угла (60°) есть пол: летит туда. Уже повернул: держит до keen (80°)
  pull: 2.4, reach: 1.8, inset: .1, // магнит к приземлению: не быстрее, с какого промаха, на сколько заводит внутрь
  keep: 1, fade: .3,                // сколько скорости опоры остаётся в прыжке и за сколько секунд она тает, если палец ведёт
  slim: .32, tuck: .25,             // по чему попадает препятствие: тело уже видимого, а в прыжке ножки поджаты
  grace: .09,                       // задело, а прыгнуть ещё можно: столько картинка опаздывает к человеку
  toss: 5.6, roll: .7, safe: .9,    // сбили: подлетает, катится, потом неуязвим: за это время уходит от следующей стрелки
  back: .3, deep: 3,                // упал: ниже deep исчез, через back снова здесь
  calm: 1, fresh: 1.2,              // вернулся: столько не трогают и столько край держит намертво
  shove: 4,                         // как быстро расходятся те, кто влез друг в друга
  butt: 3.4, daze: .2, stub: 4,     // лбом в тяжёлую карту: отскок и сколько секунд палец не слушается. С какого удара подряд в прыжке она поддаётся: кто просто долбит, не застрянет навсегда
  before: .45, after: .2,           // прыжок около блошки: за сколько до неё и сколько после ещё считается, что нажал
};
export const R = .45, H = 1;
const BUSY = 1 / 120, FAR = 1e9, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- опоры и препятствия ---------- */
// kind: 'box' повёрнутая коробка, hx и hz половины сторон, a поворот, k наклон вдоль своей z; 'disc' круг r; 'ball' шар, y середина.
// h толщина вниз. move(t, p) ставит p.x, p.y, p.z, p.a на время t: место всегда считается от времени, поэтому ничего не уплывает.
// hit: сбивает. gone: физика его не видит. Тоньше 0,6 м (карта, ворота, забор): только стена, на неё не залезть. Поля у всех одинаковые, так быстрее
const body = (kind, x, y, z, more) => { const b = { kind, x, y, z, a: 0, k: 0, h: 1, hx: 0, hz: 0, r: 0, hit: false, move: null, gone: false, card: null, spring: null, thin: false, c: 1, s: 0, ex: 0, ez: 0, dx: 0, dy: 0, dz: 0, da: 0, ...more }; b.thin = !b.r && Math.min(b.hx, b.hz) < .3; settle(b); return b; };
export const box = (x, y, z, w, d, more) => body('box', x, y, z, { hx: w / 2, hz: d / 2, ...more });
export const disc = (x, y, z, r, more) => body('disc', x, y, z, { r, ...more });
export const ball = (x, y, z, r, more) => body('ball', x, y, z, { r, hit: true, ...more });
function settle(b) { b.c = Math.cos(b.a); b.s = Math.sin(b.a); b.ex = b.r || Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz; b.ez = b.r || Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz; }
export function makeWorld({ bodies, marks }, say = () => {}) { const w = { t: 0, bodies, marks, moving: bodies.filter(b => b.move), say }; for (const b of w.moving) { b.move(0, b); settle(b); } return w; }

// Расстояние в плане от точки до края тела, внутри меньше нуля. N: куда от края наружу. Ответ в общих переменных: так нет мусора
let D = 0, NX = 0, NZ = 0, LZ = 0;
function edge(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  if (b.r) { const q = Math.hypot(dx, dz); D = q - b.r; LZ = 0; if (q > 1e-6) { NX = dx / q; NZ = dz / q; } else { NX = 0; NZ = 1; } return; }
  const lx = dx * b.c + dz * b.s, lz = dz * b.c - dx * b.s, qx = Math.abs(lx) - b.hx, qz = Math.abs(lz) - b.hz; let nx = 0, nz = 0;
  if (qx > 0 && qz > 0) { D = Math.hypot(qx, qz); nx = qx / D; nz = qz / D; } else if (qx > qz) { D = qx; nx = 1; } else { D = qz; nz = 1; }
  if (lx < 0) nx = -nx; if (lz < 0) nz = -nz; NX = nx * b.c - nz * b.s; NZ = nx * b.s + nz * b.c; LZ = lz;
}
const topAt = b => b.k ? b.y + b.k * clamp(LZ, -b.hz, b.hz) : b.y; // после edge

// Опора под точкой. SD: до края всей опоры, даже если она сложена из плит. TOP: её высота
let SD = 0, SX = 0, SZ = 0, TOP = 0;
function under(o, x, z, up, down) {
  let best = null; SD = FAR; TOP = -FAR;
  for (const b of o.near) {
    if (b.hit || b.thin || b.gone) continue; edge(b, x, z); const top = topAt(b); if (top > o.y + up || top < o.y - down) continue;
    if (D < SD) { SD = D; SX = NX; SZ = NZ; } if (D < FEEL.foot && top > TOP) { TOP = top; best = b; }
  } return best;
}

/* ---------- герой ---------- */
// ix, iz: палец, длина до 1. tap: сколько ещё помнится касание, ago: сколько прошло с последнего. ran: сколько пробежал после прыжка, hops: скачков подряд, tired: выдохся. v: своя скорость, c: чужая (опора, толчки), m: магнит
export const makeHero = (x, y, z, more) => ({
  x, y, z, vx: 0, vy: 0, vz: 0, cx: 0, cz: 0, mx: 0, mz: 0, px: 0, pz: 0, fx: 0, fz: 1, ix: 0, iz: 0, tap: 0, ago: 9, man: true, seat: 0, done: null, near: [],
  on: null, sx: 0, sz: 0, sy: 0, off: 0, leapt: false, brink: 0, perch: 0, hops: 0, tired: false, ran: 1, turn: 0, level: y, spare: true, eta: 0, lx: x, ly: y, lz: z, // s: скорость опоры под ногами, l: куда приземлится
  grab: null, lean: 0, hurt: 0, by: null, stub: null, stubs: 0, kx: 0, kz: 0, roll: 0, daze: 0, wing: null, safe: 0, out: 0, held: false, fresh: 0, falls: 0, same: 0, mark: 0, low: y, ...more,
});
export const press = o => { o.ago = 0; o.tap = o.roll > 0 ? .3 : Math.max(1e-6, FEEL.early); };
export function hold(o) { Object.assign(o, { held: true, on: null, grab: null, wing: null, vx: 0, vy: 0, vz: 0, cx: 0, cz: 0, roll: 0, hurt: 0, daze: 0, out: 0, tap: 0, eta: 9 }); }
export function put(w, o, { x, y, z }) {
  Object.assign(o, { x, y, z, vx: 0, vy: 0, vz: 0, cx: 0, cz: 0, mx: 0, mz: 0, fx: 0, fz: 1, off: 1, leapt: false, spare: true, turn: 0, brink: 0, perch: 0, hops: 0, tired: false, ran: 1, level: y, out: 0, held: false, roll: 0, hurt: 0, daze: 0, tap: 0, grab: null, wing: null, safe: FEEL.calm, fresh: FEEL.fresh, eta: 0, lx: x, ly: y, lz: z });
  gather(w, o); o.on = under(o, x, z, FEEL.step, FEEL.step); if (o.on) o.y = o.level = TOP;
}

export function step(w, heroes, dt) {
  if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt / BUSY - .01)), h = dt / n;
  for (const b of w.moving) { P.a = b.a; P.x = b.x; P.y = b.y; P.z = b.z; b.move(w.t + dt, P); b.dx = (P.x - b.x) / n; b.dy = (P.y - b.y) / n; b.dz = (P.z - b.z) / n; b.da = (P.a - b.a) / n; }
  for (const o of heroes) if (!o.held) { gather(w, o); aim(w, o); }
  for (let i = 0; i < n; i++) {
    for (const b of w.moving) { b.x += b.dx; b.y += b.dy; b.z += b.dz; if (b.da) { b.a += b.da; settle(b); } }
    for (const o of heroes) if (!o.held) tick(w, o, h); crowd(heroes, h);
  } w.t += dt;
}
function gather(w, o) { // что рядом и ниже чего уже пропасть
  o.near.length = 0; o.low = FAR;
  for (const b of w.bodies) { if (b.gone) continue; const dz = Math.abs(b.z - o.z) - b.ez; if (dz > 14) continue; const dx = Math.abs(b.x - o.x) - b.ex; if (dx > 14) continue; if (!b.hit && !b.thin && b.y < o.low) o.low = b.y; if (dx < 2 && dz < 2) o.near.push(b); }
  if (o.low === FAR) o.low = o.level;
}

// Куда ведёт палец, м/с. В прыжке с поворотом, который выбрал guide
let WX = 0, WZ = 0, FORCE = 0, LIVE = false;
function wish(o) {
  FORCE = Math.hypot(o.ix, o.iz); LIVE = FORCE > .05 && o.roll <= 0 && o.daze <= 0; const k = LIVE ? FEEL.run * (o.wing ? 1 : !o.on && o.tired ? FEEL.tire : !o.spare ? FEEL.hover : 1) / Math.max(1, FORCE) : 0; WX = o.ix * k; WZ = o.iz * k;
  if (o.turn) { const c = Math.cos(o.turn), n = Math.sin(o.turn), x = WX; WX = x * c + WZ * n; WZ = WZ * c - x * n; }
}
function tick(w, o, dt) {
  const F = FEEL; if (o.out > 0) { if ((o.out -= dt) <= 0) back(w, o); return; }
  o.ago += dt; if (o.on) ride(o, o.on, dt); if (o.grab) { haul(w, o, dt); return; }
  if (o.safe > 0) o.safe -= dt; if (o.fresh > 0) o.fresh -= dt; if (o.on) { o.ran += dt; if (o.ran >= F.rest) o.tired = false; if (o.perch > 0) o.perch -= dt; }
  if (o.tap > 0 && o.daze <= 0) {
    if (o.roll <= 0) {
      if (o.wing && !o.wing.strong && o.off < F.after) launch(w, o, o.wing.b, true);
      else if (o.on || o.hurt > 0 || !o.leapt && o.off < F.late) leap(w, o, dt);
      else if (o.spare && (o.eta > F.early || o.tap <= dt)) lift(w, o);
    }
    if (o.tap > 0) o.tap -= dt;
  }
  if (o.hurt > 0 && (o.hurt -= dt) <= 0) knock(w, o);
  wish(o); const force = FORCE, live = LIVE, wx = WX, wz = WZ; if (live) { const v = Math.hypot(wx, wz); o.fx = wx / v; o.fz = wz / v; }

  // Своя скорость тянется за пальцем, чужая тает
  if (o.roll > 0) { o.roll -= dt; if (o.on) slow(o, 14 * dt); }
  else if (o.daze > 0) o.daze -= dt;
  else if (o.wing?.vz) { o.vz = o.wing.vz; o.vx += clamp(wx * .6 - o.vx, -12 * dt, 12 * dt); } // с блошки летит вперёд сам, палец только подправляет вбок
  else { const a = (o.on ? live ? F.go : F.stop : live ? F.air : F.drift) * dt, dx = wx - o.vx, dz = wz - o.vz, far = Math.hypot(dx, dz), q = far > a ? a / far : 1; o.vx += dx * q; o.vz += dz * q; }
  const fade = Math.exp(-dt / (o.on ? .08 : live ? F.fade : 99)); o.cx *= fade; o.cz *= fade;
  if (o.on) o.mx = o.mz = 0; else { const a = 25 * dt; o.mx += clamp(o.px - o.mx, -a, a); o.mz += clamp(o.pz - o.mz, -a, a); }

  let x = o.x + (o.vx + o.cx + o.mx) * dt, z = o.z + (o.vz + o.cz + o.mz) * dt;
  if (o.on && o.roll <= 0 && !(o.hurt > 0)) { // край держит, если не ведут прямо в яму
    under(o, x, z, F.step, F.step); const d = SD, nx = SX, nz = SZ;
    if (d <= F.rim) o.brink = 0;
    else if (o.fresh > 0 || o.perch > 0 || !live || (wx * nx + wz * nz) / (force > 1 ? F.run : F.run * force) < F.hold || Math.abs(nx) > .7 && (o.brink += dt) < F.brink) {
      under(o, o.x, o.z, F.step, F.step); const over = d - Math.max(F.rim, SD - 2 * dt), v = o.vx * nx + o.vz * nz; if (over > 0) { x -= nx * over; z -= nz * over; } if (v > 0) { o.vx -= v * nx; o.vz -= v * nz; }
    } else { const s = beside(o, nx, nz); if (s) { x = o.x - nz * s * F.lead * dt; z = o.z + nx * s * F.lead * dt; o.vx = -nz * s * F.lead; o.vz = nx * s * F.lead; } }
  }
  o.x = x; o.z = z; sides(w, o, dt, live, wx, wz); if (!o.grab) fly(w, o, dt);
  if (o.roll <= 0 && !o.wing) for (const b of o.near) if (b.spring && !b.gone) { edge(b, o.x, o.z); if (D < .2 && o.y > b.y - .1 && o.y < b.y + (b.spring.top ?? 3)) { launch(w, o, b, o.ago < F.before); break; } }
  if (o.y < o.low - F.deep) fall(w, o);
}
// Впереди яма, а сбоку мостик: с какой он стороны, 1 или -1, и 0, если рядом его нет
function beside(o, nx, nz) {
  for (let q = .4; q <= FEEL.side; q += .4) for (const s of [1, -1]) { under(o, o.x + nx * .7 - nz * s * q, o.z + nz * .7 + nx * s * q, FEEL.step, FEEL.step); if (SD < -.1) return s; } return 0;
}
function slow(o, a) { const v = Math.hypot(o.vx, o.vz), q = v > a ? 1 - a / v : 0; o.vx *= q; o.vz *= q; }
const pace = (o, b, dt) => { o.sx = (b.dx - b.da * (o.z - b.z)) / dt; o.sy = b.dy / dt; o.sz = (b.dz + b.da * (o.x - b.x)) / dt; }; // скорость опоры там, где стоит
function ride(o, b, dt) { // место под ногами сдвинулось вместе с опорой
  if (!b.move) { o.sx = o.sy = o.sz = 0; return; }
  const c = Math.cos(b.da), s = Math.sin(b.da), rx = o.x - b.x + b.dx, rz = o.z - b.z + b.dz, f = o.fx;
  o.x = b.x + rx * c - rz * s; o.z = b.z + rx * s + rz * c; o.y += b.dy; o.fx = f * c - o.fz * s; o.fz = f * s + o.fz * c; pace(o, b, dt);
}
function leave(o) { o.cx += o.sx * FEEL.keep; o.cz += o.sz * FEEL.keep; o.on = null; o.off = 0; o.lean = 0; }
const stand = (o, b, top) => { if (top > o.level + .3) o.hops = Math.max(0, o.hops - 1); /* запрыгнул выше: подъём не утомляет, но и не лечит */ o.y = o.level = top; o.vy = 0; o.on = b; o.off = 0; o.leapt = false; o.spare = true; o.wing = null; o.turn = 0; };
function leap(w, o, dt) {
  w.say('jump', o, o.on ? Math.min(0, dt - o.ago) : o.hurt > 0 ? 0 : o.off); // меньше нуля: коснулся раньше, чем приземлился
  o.hops = o.ran < FEEL.rest ? o.hops + 1 : 0; o.tired = o.hops > FEEL.hop; o.ran = 0;
  if (o.on) { const up = Math.max(0, o.sy); leave(o); o.vy = FEEL.jump + up; } else o.vy = Math.sqrt(FEEL.jump ** 2 + 2 * FEEL.rise * Math.max(0, o.level - o.y)); // опоздал: вершина та же, что с края
  if (o.hurt > 0) { o.hurt = 0; o.safe = .35; } o.leapt = true; o.tap = 0; o.fresh = 0; send(w, o);
}
// На подъёме прибавляет одну и ту же высоту, когда ни коснись, а в падении подбрасывает заново
function lift(w, o) { o.vy = Math.sqrt(Math.max(0, o.vy) ** 2 + FEEL.lift ** 2); o.spare = false; o.tap = 0; o.leapt = true; send(w, o); w.say('lift', o); }
const send = (w, o) => { wish(o); if (!LIVE) return; o.vx = WX; o.vz = WZ; guide(w, o, true); o.vx = WX; o.vz = WZ; }; // летит сразу в полную силу туда, куда ведёт палец, поэтому всегда на одно расстояние
// Блошка: spring { soft: { vy, vz }, strong: { vy, vz }, fly: тяжесть в этом полёте, top: до какой высоты ловит }. Без vz подбрасывает на месте
function launch(w, o, b, strong) {
  const s = b.spring, f = strong ? s.strong : s.soft; if (o.on) leave(o);
  o.vy = f.vy; if (f.vz) { o.vz = f.vz; o.cx = o.cz = 0; } o.wing = { b, strong, vz: f.vz ?? 0, g: s.fly ?? 0 }; o.off = 0; o.leapt = true; o.tap = 0; o.fresh = 0; o.grab = null; w.say('spring', o, strong ? 'strong' : 'soft');
}
function land(w, o, b, top, dt) {
  if (o.roll > 0 && o.vy < -3.5) { o.y = top; o.vy *= -.38; o.vx *= .75; o.vz *= .75; w.say('bump', o); return; } // кубик скачет
  const v = -o.vy; pace(o, b, dt); o.vx += o.cx - o.sx; o.vz += o.cz - o.sz; o.cx = o.cz = 0; const flew = o.leapt || o.off > .05; stand(o, b, top); if (flew) { o.perch = FEEL.perch; w.say('land', o, v); }
}
function fly(w, o, dt) {
  const F = FEEL;
  if (o.on) {
    const b = under(o, o.x, o.z, F.step, F.drop); if (b) { o.y = o.level = TOP; o.on = b; if (o.roll <= 0) reach(w, o); return; }
    leave(o); o.vy = 0; w.say('off', o);
  }
  o.off += dt; let vy = o.vy; if (o.leapt || o.off > F.hang || o.roll > 0) vy = Math.max(-F.limit, vy - (o.wing?.g || (vy > 0 ? F.rise : F.fall)) * dt);
  const was = o.y; o.y += (o.vy + vy) / 2 * dt; o.vy = vy;
  if (vy > 0) { for (const b of o.near) { if (b.hit || b.thin || b.gone) continue; edge(b, o.x, o.z); const low = topAt(b) - b.h; if (D < R - .1 && o.y + H > low && was + H <= low + .05) { o.y = low - H; o.vy = 0; } } return; }
  const b = under(o, o.x, o.z, was - o.y + (o.leapt ? .1 : .02), 0); if (b) land(w, o, b, TOP, dt);
}
function reach(w, o) { for (let i = o.mark + 1; i < w.marks.length && w.marks[i].z <= o.z; i++) if (Math.abs(w.marks[i].y - o.y) < .3) { o.mark = i; o.same = 0; } }
// Упал. С одной отметки третий раз подряд: дальше ставим уже на следующую
function fall(w, o) { o.falls++; if (++o.same > 2 && w.marks[o.mark + 1]) { o.mark++; o.same = 0; } o.out = FEEL.back; o.vx = o.vy = o.vz = o.roll = o.hurt = 0; o.wing = null; o.eta = 9; w.say('fall', o); }
function back(w, o) { const m = w.marks[o.mark]; put(w, o, { x: clamp(o.x, m.x0, m.x1), y: m.y, z: m.z }); w.say('back', o); }

/* ---------- стены, края, препятствия ---------- */
function sides(w, o, dt, live, wx, wz) {
  const F = FEEL; let leans = false;
  for (const b of o.near) {
    if (b.gone) continue; let top = 0, gap = 0;
    if (b.kind === 'ball') { edge(b, o.x, o.z); const dy = b.y - clamp(b.y, o.y + (o.on ? 0 : F.tuck), o.y + H), s = b.r * b.r - dy * dy; if (s <= 0) continue; D += b.r - Math.sqrt(s); }
    else { edge(b, o.x, o.z); if (D >= R) continue; top = topAt(b); gap = top - o.y; if (gap < (b.hit && !o.on ? F.tuck : .02) || top - b.h > o.y + H - .05) continue; }
    const nx = NX, nz = NZ, d = D, wide = b.hit ? F.slim : R; if (d >= wide) continue;
    if (b.hit) { if (o.safe > 0 || o.roll > 0) continue; if (o.hurt > 0 || touch(o, b, dt)) { o.x += nx * (wide - d); o.z += nz * (wide - d); continue; } }
    else if (b.card === 'loose') { b.gone = true; w.say('card', o, b); continue; }
    else if (!b.thin && gap <= F.step && (o.on || o.leapt && d < F.foot)) { if (!o.on && o.vy <= b.dy / dt + .1) land(w, o, b, top, dt); continue; } // порожек
    const into = -(live ? wx * nx + wz * nz : o.vx * nx + o.vz * nz) / F.run;
    // С земли на ступень залезет любой, а через яму подтянется только тот, кто прыгал
    if (!b.hit && !b.thin && o.roll <= 0 && gap <= F.climb && into > .25 && o.vy < F.haul && (o.on || o.leapt && o.y + (o.vy > 0 ? o.vy * o.vy / 2 / F.rise : 0) < top) && free(o, b, o.x - nx * (d - .2), top, o.z - nz * (d - .2))) {
      leans = true; if (!o.on || (o.lean += dt) > F.lean) { if (o.on) leave(o); o.grab = b; o.wing = null; w.say('climb', o, gap); return; }
    }
    const q = Math.min(wide - d, .12), v = o.vx * nx + o.vz * nz, c = o.cx * nx + o.cz * nz, m = o.mx * nx + o.mz * nz, e = o.roll > 0 ? 1.4 : 1; o.x += nx * q; o.z += nz * q;
    if (b.card && v < -2 && o.roll <= 0 && o.daze <= 0) { o.vx += (F.butt - v) * nx; o.vz += (F.butt - v) * nz; o.daze = F.daze; if (o.leapt) { o.stubs = o.stub === b ? o.stubs + 1 : 1; o.stub = b; if (o.stubs >= F.stub) b.card = 'loose'; } w.say('wall', o, b); continue; }
    if (v < 0) { o.vx -= v * e * nx; o.vz -= v * e * nz; } if (c < 0) { o.cx -= c * nx; o.cz -= c * nz; } if (m < 0) { o.mx -= m * nx; o.mz -= m * nz; }
  }
  if (!leans) o.lean = 0;
}
const free = (o, skip, x, y, z) => { for (const b of o.near) { if (b === skip || b.hit || b.gone) continue; edge(b, x, z); const top = topAt(b); if (D < .3 && top > y + FEEL.step && top - b.h < y + H) return false; } return true; };
// Взялся за край: поднимается вдоль стены и сразу бежит дальше
function haul(w, o, dt) {
  const F = FEEL, b = o.grab; ride(o, b, dt);
  edge(b, o.x, o.z); const top = topAt(b), away = o.ix * NX + o.iz * NZ; if (b.gone || away > .5 || D > R + .3) { o.grab = null; o.vy = 0; leave(o); return; }
  o.y = Math.min(top, o.y + F.haul * dt); o.vy = F.haul; if (o.y < top) return;
  const q = D - F.foot + .1, force = Math.hypot(o.ix, o.iz), k = F.run / Math.max(1, force); if (q > 0) { o.x -= NX * q; o.z -= NZ * q; }
  o.grab = null; o.cx = o.cz = 0; o.vx = force > .05 ? o.ix * k * .85 : -NX * 2; o.vz = force > .05 ? o.iz * k * .85 : -NZ * 2; stand(o, b, top);
}
// Препятствие налетело: сначала мнёт grace секунд, и прыжок ещё спасает, потом бросает. Ползёт, уходит или герой сам убегает от него быстрее: просто стена
function touch(o, b, dt) {
  const rx = o.x - b.x, rz = o.z - b.z, vx = (b.dx - b.da * rz) / dt, vz = (b.dz + b.da * rx) / dt, own = vx * NX + vz * NZ; if (Math.min(own, own - (o.vx + o.cx) * NX - (o.vz + o.cz) * NZ) < 1.5) return false;
  const v = clamp(3 + .35 * Math.hypot(vx, vz), 3.6, 5.6); o.kx = NX * v; o.kz = NZ * v; o.hurt = FEEL.grace; o.by = b; return true;
}
function knock(w, o) { if (o.on) leave(o); Object.assign(o, { vx: o.kx, vz: o.kz, cx: 0, cz: 0, vy: FEEL.toss, hurt: 0, roll: FEEL.roll, safe: FEEL.roll + FEEL.safe, leapt: true, spare: true, tap: 0, daze: 0, wing: null, grab: null }); w.say('knock', o, o.by); }

/* ---------- куда приземлится и чем помочь ---------- */
// Где сядет, если вести со скоростью ux, uz. t: через сколько, 9 некуда; d: на сколько внутри края. miss: на сколько мимо ближайшего пола, m: где это было бы
const P = body('box', 0, 0, 0), G = { t: 9, d: 0, x: 0, y: 0, z: 0, sure: false, miss: FAR, nx: 0, nz: 0, mt: 1, mx: 0, my: 0, mz: 0 };
function reckon(w, o, ux, uz, live, now) { // now: скорость сменится сразу, а не разгоном
  const F = FEEL, ax = ux - o.vx, az = uz - o.vz, lag = now ? 0 : Math.hypot(ax, az) / 2 / F.air, rise = o.wing?.g || F.rise, down = o.wing?.g || F.fall, up = Math.max(0, o.vy), t0 = up / rise, peak = o.y + up * up / 2 / rise, v0 = Math.min(0, o.vy); let X = 0, Z = 0;
  G.t = 9; G.sure = false; G.miss = FAR;
  for (const b of w.bodies) {
    if (b.hit || b.thin || b.gone || Math.abs(b.z - o.z) > b.ez + 16 || Math.abs(b.x - o.x) > b.ex + 9) continue; let q = b, t = 0, y = b.y;
    for (let i = b.move || b.k ? 2 : 1; i; i--) {
      if (y > peak + F.climb) { t = -1; break; } t = t0 + (Math.sqrt(v0 * v0 + 2 * down * Math.max(0, peak - y)) + v0) / down;
      if (b.move) { q = P; q.kind = b.kind; q.r = b.r; q.hx = b.hx; q.hz = b.hz; q.k = b.k; q.a = b.a; q.x = b.x; q.y = b.y; q.z = b.z; b.move(w.t + t, q); settle(q); }
      const s = Math.min(lag, t / 2), c = live ? F.fade * (1 - Math.exp(-t / F.fade)) : t; X = o.x + ux * t - ax * s + o.cx * c; Z = o.z + uz * t - az * s + o.cz * c; edge(q, X, Z); y = topAt(q);
    }
    if (t < 0) continue; const near = y > o.level - 1.2 || !!o.wing?.vz; // с блошки летит на площадку ниже: магнит держит и её
    if (D < F.foot - .05 && t < G.t) { G.t = t; G.d = D; G.x = X; G.y = y; G.z = Z; }
    if (D <= 0) G.sure ||= near; else if (D < G.miss && near) { G.miss = D; G.nx = NX; G.nz = NZ; G.mt = t; G.mx = X; G.my = y; G.mz = Z; }
  }
}
// Палец ведёт в пустоту, а чуть в сторону есть пол: поворачивает туда, на сколько меньше. Человек смотрит на телевизор и не знает, что палец лежит криво:
// край вёл его прямо, а в прыжке он улетел бы вбок. Боты целятся сами
function guide(w, o, now) {
  const side = o.turn < 0 ? -1 : 1, most = o.turn ? FEEL.keen : FEEL.turn; o.turn = 0; wish(o); const live = LIVE && !o.wing?.vz; reckon(w, o, live ? WX : o.vx, live ? WZ : o.vz, live, now); if (!live || !o.man || G.t < 9) return;
  for (let a = .15; a <= most; a += .15) for (const s of [side, -side]) { o.turn = a * s; wish(o); reckon(w, o, WX, WZ, live, now); if (G.t < 9 && G.d < -.1 && G.y > o.level - 1.2) return; }
  o.turn = 0; wish(o); reckon(w, o, WX, WZ, live, now);
}
// Каждый кадр в воздухе. Мимо меньше чем на reach: магнит чуть подправляет полёт. Это же место красит метка на полу и решает, что делать с касанием в воздухе
function aim(w, o) {
  const F = FEEL; o.px = o.pz = 0; if (o.out > 0) return; if (o.on || o.grab) { o.turn = 0; o.eta = 0; o.lx = o.x; o.ly = o.y; o.lz = o.z; return; }
  guide(w, o); o.eta = G.t; if (G.t < 9) { o.lx = G.x; o.ly = G.y; o.lz = G.z; }
  if (G.sure || G.miss >= F.reach || o.roll > 0) return; const v = Math.min(F.pull, (G.miss + F.inset) / Math.max(G.mt, .08)); o.px = -G.nx * v; o.pz = -G.nz * v;
  if (G.miss - v * G.mt < F.foot && G.mt <= o.eta) { o.eta = G.mt; o.lx = G.mx - G.nx * v * G.mt; o.ly = G.my; o.lz = G.mz - G.nz * v * G.mt; }
}

/* ---------- толкотня ---------- */
// Влезли друг в друга: расходятся плавно. Человека бот почти не двигает, а с края его не столкнёт никто
function crowd(list, dt) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.out > 0 || b.out > 0 || a.held || b.held || Math.abs(a.y - b.y) > .8) continue; const dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz); if (q >= 2 * R) continue;
    const nx = q > 1e-4 ? dx / q : 1, nz = q > 1e-4 ? dz / q : 0, way = Math.min((2 * R - q) * .3, FEEL.shove * dt), part = a.man === b.man ? .5 : a.man ? .1 : .9, meet = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    nudge(a, -nx * way * part, -nz * way * part); nudge(b, nx * way * (1 - part), nz * way * (1 - part));
    if (meet > 3 && a.man !== b.man) { // человек с разбега: бот отлетает вперёд и вбок, с дороги
      const m = a.man ? a : b, o = a.man ? b : a, s = a.man ? 1 : -1, v = Math.hypot(m.vx, m.vz) || 1; let px = -m.vz / v, pz = m.vx / v; if ((px * nx + pz * nz) * s < 0) { px = -px; pz = -pz; }
      const ox = nx * s + px * .6, oz = nz * s + pz * .6, l = Math.hypot(ox, oz); if (Math.hypot(o.cx, o.cz) < 1) { o.cx = ox / l * meet * .8; o.cz = oz / l * meet * .8; }
    }
  }
}
function nudge(o, x, z) { if (o.man && o.on) { under(o, o.x + x, o.z + z, FEEL.step, FEEL.step); if (SD > FEEL.rim) return; } o.x += x; o.z += z; }
