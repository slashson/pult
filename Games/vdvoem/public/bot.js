// Второй кубик. Жмёт те же свайпы, что и человек, и ждёт перед следующим местом, пока напарник подойдёт.
// Все числа здесь это место на дороге уровня.
import { along, roadPoint } from './sim.js';
const WAITS = [9, 23.5, 36, 46.5, 64.5, 74.5, 95, 122, 137.3, 143.2]; // где ждёт напарника
const JUMPS = [10.6, 16.4, 25, 50.2, 123.3, 143.7];                 // откуда прыгает
const SLITS = [[37.8, 44.6], [137.8, 142.6]];                     // где ползёт
const TOPS = [[24, 28, 6.2], [142.5, 147, 5.4]];                    // стены под двойной прыжок
const PATIENCE = 8;                                               // столько секунд ждёт, пока человек пробьёт пол сам

export function makeBot(leads = false) { // leads: и у вторых ворот встаёт на плиту первым. Нужно только проверке
  let before = null, waited = 0, rose = false;
  return function think(level, me, friend, dt) {
    const s = along(level, me), f = along(level, friend), was = before === null || Math.abs(s - before) > 2 ? s : before, passed = a => was < a && s >= a; before = s;
    let goal = WAITS.find(w => w >= s - .2 && f < w - 5) ?? level.end + 1.5;
    const say = e => me.asked.push(e), top = !me.ground && me.vy < 1 && !me.slam;

    // Пол с трещиной: сначала очередь человека
    const crack = level.solids.find(q => q.weak);
    if (s > 62 && s < 72 && me.y > 4 && goal > 66) {
      if (!crack.broken) {
        waited += f > 64 ? dt : 0; goal = waited > PATIENCE ? 69 : 66;
        if (goal === 69 && Math.abs(s - 69) < .3) { if (me.ground && !rose) { say('up'); rose = true; } else if (top && rose) { say('down'); rose = false; } }
      }
    } else rose = false;

    // Ворота: у первых бот держит плиту сам, у вторых ждёт, что её займёт напарник
    [[83, 78, 88], [112, 106, 118]].forEach(([at, a, b], i) => {
      const g = level.gates[i]; if (s < a - 6 || s > b + 2 || me.y > 4 || goal < a - 2) return;
      if (s > at + 1) { if (f < at + 1) goal = b; }
      else if (g.solid.open && !(g.on[0] && Math.abs(f - a) > 1.3 && f < at)) goal = b; // открыл напарник, а не я
      else goal = f < at && (i === 0 || leads) ? a : at - 1.6;
    });

    const slit = SLITS.some(([a, b]) => s > a && s < b);
    if (slit && me.ground && !me.want) say('down');
    if (me.ground && JUMPS.some(passed) && goal > s + 1) say('up');
    if (top && me.spare && TOPS.some(([a, b, y]) => s > a && s < b && me.y < y)) say('up');
    if (top && s > 51 && s < 56 && me.dashes && !me.dashT) say('dash');
    if (top && s > 124 && s < 135) { if (me.spare) say('up'); else if (me.dashes && !me.dashT) say('dash'); }
    // Ведёт к точке чуть впереди по дороге: на поворотах срезает, сбоку возвращается на середину
    const way = goal - s, to = roadPoint(level, Math.max(0, way > 0 ? Math.min(goal, s + 1.2) : Math.max(goal, s - 1.2))), dx = to.x - me.x, dz = to.z - me.z, far = Math.hypot(dx, dz), v = far < .12 ? 0 : Math.min(1, Math.max(Math.abs(way), far) * 1.6) / far;
    return { x: dx * v, z: dz * v, held: slit };
  };
}
