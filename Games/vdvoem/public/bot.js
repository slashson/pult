// Напарник, пока нет второго телефона: молча ходит следом и не мешает. Сильно отстал: появляется там, где ты только что прошёл.
import { roofOver } from './sim.js';

export function makeBot(level) {
  let stuck = 0, lost = 0, t = 0, hard = 0, late = 0; const trail = [];
  // Тяжёлый ящик толкают вдвоём: подбегает и встаёт рядом плечом к плечу. Бросил ты, бросил и он
  function help(me, friend, dt) {
    const g = friend.grip, heavy = g && !friend.low && g.s && g.t.shape === 'box' && g.t.mass >= 140; hard = heavy ? hard + dt : 0; late = heavy && !me.grip ? late + dt : 0; me.hands = hard > .7 && late < 5; if (!me.hands) return null;
    const hx = Math.sin(g.a), hz = Math.cos(g.a), go = { x: friend.ix, z: friend.iz, low: false }; if (me.grip) return go;
    const { p } = g.t, wide = Math.max(...g.t.size) / 2, ax = me.x - p.x, az = me.z - p.z, along = ax * hx + az * hz, across = ax * hz - az * hx, side = across < 0 ? -1 : 1, front = along > -wide - .3, x = front ? wide + .75 : .5, z = front && Math.abs(across) < wide + .5 ? along : -wide - .75, close = !front && Math.abs(Math.abs(across) - .5) < .22;
    if (close) return go; const dx = p.x + hz * side * x + hx * z - me.x, dz = p.z - hx * side * x + hz * z - me.z, d = Math.hypot(dx, dz), k = Math.min(1, d * 3) / (d || 1); return { x: dx * k, z: dz * k, low: false };
  }
  return function think(me, friend, dt) {
    const hand = help(me, friend, dt); if (hand) { t += dt; stuck = lost = 0; return hand; }
    const hid = roofOver(level, friend, 0) < friend.y + 1.2, last = trail.at(-1), goal = hid && last ? last : friend; // ты уполз в лаз: ждёт у входа, а не лезет в кадр
    const dx = goal.x - me.x, dz = goal.z - me.z, d = Math.hypot(dx, dz), k = d < 2.4 ? 0 : Math.min(1, (d - 2) * .8) / d; t += dt;
    if (friend.ground && !friend.low && !hid && (!last || Math.hypot(friend.x - last.x, friend.z - last.z) > .8)) { trail.push({ x: friend.x, y: friend.y, z: friend.z }); if (trail.length > 5) trail.shift(); }
    lost = !hid && (d > 8 || Math.abs(friend.y - me.y) > 1.5 && d < 8) ? lost + dt : 0; const back = trail[0];
    if (lost > 2.5 && friend.ground && back && Math.hypot(back.x - friend.x, back.z - friend.z) > 1.2) { Object.assign(me, back, { vx: 0, vy: 0, vz: 0, ground: true }); lost = 0; }
    stuck = k && me.ground && Math.hypot(me.vx, me.vz) < .6 ? stuck + dt : 0; if (stuck > .25) { stuck = -.6; me.asked.push('up'); }
    const go = { x: dx * k, z: dz * k, low: false }; for (const q of level.things?.keep ?? []) { // домино, кегли и стенку не топчет: идёт вдоль края
      const in_ = (x, z) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1, v = Math.hypot(go.x, go.z) || 1, ax = me.x + go.x / v * .9, az = me.z + go.z / v * .9; if (in_(me.x, me.z) || !in_(ax, az)) continue; if (in_(ax, me.z)) go.x = 0; if (in_(me.x, az)) go.z = 0; }
    return go;
  };
}
