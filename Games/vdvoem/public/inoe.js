// «Иное место»: копия куска карты, повёрнутая или другого размера, далеко в стороне от него. Дед живёт в ней по обычным правилам игры: ходит, прыгает, и камера у него обычная.
// А на экране копию прикладывают обратно: у того, кто в ней, повёрнут весь мир вокруг, а напарник видит его вверх ногами на потолке или великаном. Поэтому ни движение, ни камеру, ни анимации переделывать не нужно.
// Где он сейчас, решает только место: никаких пометок на деде, и обмен дедами, пауза, телепорт и смерть ничего не сломают.
// Это правила. Рисунок к ним: inoe-vid.js.
const { PI } = Math;
export const places = []; // все иные места этой карты
// from: точка карты, вокруг которой крутим и растягиваем, to: где она оказалась. flip: вверх ногами (пол-оборота вокруг линии вперёд). k: во сколько раз там всё больше. deep: насколько ниже to ещё считаем этим местом, high: насколько выше
export function makeInoe({ name, from, to, flip = false, k = 1, deep = 40, high = 60 }) {
  const s = flip ? -1 : 1, me = {
    name, from, to, flip, k, turn: flip ? PI : 0, copies: [],
    there: p => ({ x: (p.x - from.x) * s * k + to.x, y: (p.y - from.y) * s * k + to.y, z: (p.z - from.z) * k + to.z }),
    back: p => ({ x: (p.x - to.x) * s / k + from.x, y: (p.y - to.y) * s / k + from.y, z: (p.z - to.z) / k + from.z }),
    has: o => o.y > to.y - deep && o.y < to.y + high,
    // Ящик карты появляется и там. Живой: сдвинули его на карте, sync сдвинет и копию
    copy(solid, more = {}) { const c = { ...solid, ...more }; delete c.turn; me.copies.push([solid, c]); me.sync(c, solid); return c; },
    sync(c, q) { const a = me.there({ x: q.x0, y: q.y0, z: q.z0 }), b = me.there({ x: q.x1, y: q.y1, z: q.z1 }); c.x0 = Math.min(a.x, b.x); c.x1 = Math.max(a.x, b.x); c.y0 = Math.min(a.y, b.y); c.y1 = Math.max(a.y, b.y); c.z0 = a.z; c.z1 = b.z; },
    refresh() { for (const [q, c] of me.copies) me.sync(c, q); },
  };
  places.push(me); return me;
}
export const inoeOf = o => places.find(p => p.has(o)) ?? null; // null: он на самой карте
// Где он на самой карте. Дед на потолке: ноги у потолка, а голова ниже
export const real = o => { const p = inoeOf(o); return p ? p.back(o) : { x: o.x, y: o.y, z: o.z }; };
// Перенести деда: в место to (или null, на карту). Середина тела остаётся там же, где была, поэтому на экране он не прыгает. Камере скажет main.js: новость 'table' ставит её на новое место сразу
const MID = .6;
export function follow(q, to) { const was = inoeOf(q); if (was === to) return; const p = was ? was.back(q) : { x: q.x, y: q.y, z: q.z }; Object.assign(q, to ? to.there(p) : p); }
export function move(o, to) {
  const was = inoeOf(o); if (was === to) return; const mid = was?.flip || to?.flip ? MID : 0; let p = { x: o.x, y: o.y + mid, z: o.z }, v = { x: o.vx, y: o.vy, z: o.vz }, f = { x: o.fx, z: o.fz };
  if (was) { const s = was.flip ? -1 : 1; p = was.back(p); v = { x: v.x * s / was.k, y: v.y * s / was.k, z: v.z / was.k }; f.x *= s; } if (to) { const s = to.flip ? -1 : 1; p = to.there(p); v = { x: v.x * s * to.k, y: v.y * s * to.k, z: v.z * to.k }; f.x *= s; }
  if (o.dead) for (const q of [o.dead.from, o.dead.to, o.dead.eye]) follow(q, to); // погиб: и привидение, и место, где встанет, переезжают вместе с ним
  Object.assign(o, { x: p.x, y: p.y - mid, z: p.z, vx: v.x, vy: v.y, vz: v.z, fx: f.x, fz: f.z, ground: o.ground && !was?.flip && !to?.flip, on: null, air: false, coyote: 0, jumpT: 0, slam: false, low: false, safe: [] }); o.news.push(!!was?.flip !== !!to?.flip ? 'flip' : 'table'); o.moved = true; // flip: перевернулся, и взгляд с пальцем main.js зеркалит вместе с ним, иначе дед побежал бы назад
}
