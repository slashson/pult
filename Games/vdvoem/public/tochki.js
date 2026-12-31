// Точки: подошёл, точка светится, тапнул, и дед взялся. Пока он держится, пальцы делают другое, а что именно, решает сама вещь: lyulka.js, drezina.js.
// Вещь: { kind, spots: [{ x, y, z, fx, fz }], walk, word, step(dt, level, crew), leave(o, i, how), bar(i) }. spots это места для рук, они едут вместе с вещью. crew: на каждом месте { o, spin, push } или null.
// walk: можно просто уйти, повёл палец ходьбы и пошёл. bar(i): где сейчас середина ручки у этого места, { x, y, z, half }
// o.seat: null или { d: вещь, i: место, t: сколько секунд держится, phase, speed, effort, beat }, числа для движений и бота
export const REACH = [1.75, 1.1]; // с какого расстояния и на какой высоте можно взяться
const GRAB = .14; // за столько секунд дед встаёт на место
const { hypot, abs, min, max } = Math, soft = k => k * k * (3 - 2 * k), BUSY = new Set(['out', 'aim', 'fly', 'zip', 'hang', 'pull', 'tickle', 'inhale']); // способность занята: руки тоже

export function makePoints(level) {
  const list = level.devices ?? [], taken = (heroes, d, i) => heroes.some(o => o.seat?.d === d && o.seat.i === i); let men = [];
  const free = o => !o.seat && !o.dead && !o.falls && !o.hang && !o.slam && !o.low && (o.ground || o.coyote > 0) && !BUSY.has(o.tooth?.state) && !BUSY.has(o.chih?.phase) && !o.chih?.fly;
  // Ближняя свободная точка, до которой он дотянется, или null
  function near(o) {
    if (!free(o)) return null; let best = null, least = REACH[0]; for (const d of list) { if (d.shut) continue; d.spots.forEach((s, i) => { const far = hypot(s.x - o.x, s.z - o.z); if (far < least && abs(s.y - o.y) < REACH[1] && !taken(men, d, i)) { least = far; best = { d, i, s }; } }); } return best;
  }
  function take(o) {
    const at = near(o); if (!at) return false; Object.assign(o, { seat: { d: at.d, i: at.i, t: 0, from: { x: o.x, y: o.y, z: o.z }, phase: 0, speed: 0, effort: 0, beat: 99, armed: false }, vx: 0, vy: 0, vz: 0, low: false, slam: false, on: null, grip: null, load: 0, push: 0, jumpT: 0 }); o.asked.length = 0; at.d.take?.(o, at.i); o.news.push('take'); return true;
  }
  // how: up спрыгнул, walk просто отошёл, null сбросило (погиб, поменялись дедами, другой уровень)
  function leave(o, how) {
    const s = o.seat; if (!s) return; o.seat = null; Object.assign(o, { ground: false, air: false, coyote: 0, jumpT: 0, on: null, hands: true }); if (!how) return; o.news.push('leave');
    if (how === 'up') { Object.assign(o, { vy: 13, loose: .2 }); o.news.push('jump'); } s.d.leave?.(o, s.i, how);
  }
  // Один шаг, до физики. share: какая часть кадра в этом шаге, палец за кадр накрутил input.spin
  function step(heroes, inputs, dt, share = 1) {
    men = heroes; for (const d of list) {
      const crew = d.spots.map(() => null); heroes.forEach((o, k) => {
        const s = o.seat; if (s?.d !== d) return; const go = inputs[k] ?? {}, stick = hypot(go.x ?? 0, go.z ?? 0); let push = false, up = false; for (const e of o.asked.splice(0)) if (e === 'up') up = true; else if (e === 'down') push = true;
        s.t += dt; s.beat += dt; s.both = taken(men, d, 1 - s.i); if (stick < .2) { s.armed = true; s.walk = 0; } else if (s.armed && stick > .5) s.walk = (s.walk ?? 0) + dt; if (up && s.t > .2) { leave(o, 'up'); return; } if (d.walk && s.walk > .16) { leave(o, 'walk'); return; }
        crew[s.i] = { o, s, spin: (go.spin ?? 0) * share, push };
      });
      d.step(dt, level, crew, heroes); for (const c of crew) if (c && c.o.seat === c.s) place(c.o, c.s, dt);
    }
  }
  function place(o, s, dt) {
    const p = s.d.spots[s.i], k = soft(min(1, s.t / GRAB)), v = s.d.pace?.() ?? { x: 0, y: 0, z: 0 }; Object.assign(o, { x: s.from.x + (p.x - s.from.x) * k, y: s.from.y + (p.y - s.from.y) * k, z: s.from.z + (p.z - s.from.z) * k, fx: p.fx, fz: p.fz, vx: v.x, vy: 0, vz: v.z, ground: true, air: false, low: false, slam: false, on: null, grip: null, load: 0, push: 0, hands: false, coyote: 0, jumpT: 0 }); if (k < 1) { s.from.x += v.x * dt; s.from.y += v.y * dt; s.from.z += v.z * dt; }
  }
  return { list, near, take, leave, step, taken: (d, i) => taken(men, d, i) };
}
