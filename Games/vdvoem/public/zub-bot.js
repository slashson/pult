// Бот у озера (zub-mesto.js). За седого: цепляется за крюк, ждёт чиха, перелетает и рывками выдёргивает клин. За любого: ждёт моста и переходит по нему.
//   const think = level.tooth.helper();  think(me, friend, dt) отдаёт ввод или null, если делать нечего. Звать после chih.helper() и до обычного бота
import { ZUB } from './zub.js';
const { hypot, sign, acos, cos, max, min, PI } = Math, RAD = PI / 180;

export function makeToothBot(level) {
  let t = 0, rest = 0, wait = 0, alone = 0, tug = 0, left = 0; const still = { x: 0, z: 0, low: false, use: false, aim: 0, down: false, bot: true };
  return function think(me, friend, dt) {
    const k = (level.moving ?? []).find(m => m.task)?.task; if (!k || me.dead) return null; const { bridge, way, plug } = k, grey = me.kind === 0, z = grey ? me.tooth : null, open = bridge.s >= bridge.len, input = more => ({ ...still, ...more }); t += dt; rest = max(0, rest - dt);
    const to = (p, slow = .25) => { const x = p.x - me.x, q = p.z - me.z, d = hypot(x, q); return d < slow ? null : { x: x / d * min(1, d * 1.6 + .15), z: q / d * min(1, d * 1.6 + .15) }; }, deck = o => o.x > bridge.x0 - .2 && o.x < bridge.x1 + .2 && o.z > bridge.z0 - .5 && o.z < bridge.z1 + .5, over = o => open && deck(o);
    const near = k.near(me), far = k.far(me), pal = k.near(friend), there = k.far(friend) || over(friend) && !pal;

    // Висит на чужом крюке (человек повис и поменялся дедами): держится, пока напарник рядом, ушёл далеко или высоко: отпускает и догоняет.
    // Висит у озера: качается сам, чтобы было видно, когда чихать. Раскачали: отпускает на подъёме и прыгает второй раз
    if (me.hang) {
      const c = z.target?.hook; if (c !== k.hook) { left = hypot(friend.x - me.x, friend.y - me.y, friend.z - me.z) > 14 ? left + dt : 0; if (left > 3) { left = 0; me.asked.push('drop'); } return input(); } const along = (me.x - c.x) * way.x + (me.z - c.z) * way.z, v = me.vx * way.x + me.vz * way.z, L = z.len, up = (c.y - me.y - ZUB.hold) / L, wide = acos(max(-1, min(1, up - (me.vx ** 2 + me.vy ** 2 + me.vz ** 2) / 2 / ZUB.g / L))) / RAD, a = Math.atan2(along, c.y - me.y - ZUB.hold) / RAD;
      alone = pal || friend.hang ? 0 : alone + dt; if (alone > 4 ? v < 0 && a < -24 : wide > 54 && v > 0 && a > 40) { me.asked.push('up'); wait = 0; } const s = sign(v || 1); return input({ x: way.x * s, z: way.z * s });
    }
    if (me.sail != null && !me.ground) { const back = alone > 4, s = back ? -1 : 1, land = back ? near : far; if (!land && !me.air && me.vy < 0 && me.y < 2.4) me.asked.push('up'); const p = land && to(back ? k.start : k.land, .6); return input(land ? p ?? {} : { x: way.x * s, z: way.z * s }); }
    if (grey) {
      if (z?.state === 'pull') { // клин выходит рывками: смах за смахом, как человек. Вцепился не в то: забирает зуб
        if (z.target?.t !== plug) me.asked.push('drop'); else if ((tug += dt) > .75) { tug = 0; me.asked.push('haul'); } return input();
      }
      if (near && !far && !open && !bridge.open && pal && !friend.chih?.fly) { // оба на берегу: подходит к краю и бросает
        wait = friend.x > me.x + 9 ? 0 : wait + dt; if (wait < .7 && !z) return null; const p = to(k.start); if (!z) { if (p) return input(p); if (me.fx * way.x + me.fz * way.z < .95) return input({ x: way.x * .2, z: way.z * .2 }); rest ||= 0; return input({ use: !rest }); }
        if (z.state === 'out') return input({ use: true }); if (z.state === 'aim') { if (z.aim?.hook === k.hook) { rest = .6; return input(); } return input({ use: true, down: z.time > 1 }); } return input(); // целится не туда дольше секунды: убирает зуб и начинает заново
      }
      if (far && !bridge.open) { // на том берегу: встаёт напротив клина
        const p = to(k.pull); if (z && z.state !== 'out' && z.state !== 'aim') return input(); if (p && !z) return input(p); const x = plug.p.x - me.x, q = plug.p.z - me.z, d = hypot(x, q) || 1; if (!z && me.fx * x / d + me.fz * q / d < .97) return input({ x: x / d * .2, z: q / d * .2 });
        if (z?.state === 'aim' && z.aim?.t === plug) { tug = .5; return input(); } return input({ use: true, down: z?.state === 'aim' && z.time > 1.2 });
      }
    }
    // Мост: ждёт у края, а когда лёг, переходит к напарнику
    if (deck(me) && me.y > .15 && !(near && pal) && !far) { const p = k.deck[there || !pal && me.x < (bridge.x0 + bridge.x1) / 2 ? 1 : 0]; return input({ x: sign(p.x - me.x), z: max(-1, min(1, (p.z - me.z) * 2)) }); }
    if (near && (there || friend.hang || friend.sail != null)) { if (!open) return input(); const p = to(k.deck[0], .5); return input(p && !(me.z > bridge.z0 + .6 && me.z < bridge.z1 - .6) ? p : { x: way.x, z: way.z }); }
    if (far && pal) { if (!open) return input(); const p = to(k.deck[1], .5); return input(p && !(me.z > bridge.z0 + .6 && me.z < bridge.z1 - .6) ? p : { x: -way.x, z: -way.z }); }
    return null;
  };
}
