// «Тонкая струна». Закат, горы и струны между ними: сел и поехал, дальше всё решает палец.
// Рассказ: первая струна над долиной → прыжки со струны на неё же → две струны рядом → ветер наверх → колодец зигзагом →
// пещера с оборванными струнами → двое едут в разные стороны к двум колоколам → балкон «подсади» → толпа под ТАРАРАМ → большая струна на закат.
import { Build } from './build.js';
import { DT, N, T, launchSpeed } from './numbers.js';

const b = new Build({ id: 'gory-1', n: 1, name: 'Тонкая струна', world: 'gory', song: 'gory', bpm: 126, h: 44, hint: 'Прыгайте прямо на струну: она сама повезёт' });

const path = (c0, c1, n, up = 1.1) => { for (let i = 0; i < n; i++) { const c = c0 + (c1 - c0) * i / Math.max(1, n - 1); b.note(c, b.on(c) + up); } return b; };
// Глыба в воздухе: верх и низ точками слева направо
const rock = (top, low, more) => b.solid([...top, ...low.slice().reverse()], more);
// Струна от точки (c, h). notes: [[от, до, сколько], …] ноты вдоль неё. Отдаёт высоту струны над клеткой
const rail = (c, h, pts, { notes = [], ...more } = {}) => {
  b.string(pts.map(([x, y]) => [c + x, h + y]), more); const { pts: line } = b.things.at(-1);
  const at = x => { const i = Math.max(1, line.findIndex(p => p[0] >= x * T)), [p, q] = [line[i - 1], line[i]]; return -(p[1] + (q[1] - p[1]) * (x * T - p[0]) / (q[0] - p[0])) / T; };
  for (const [from, to, n] of notes) for (let i = 0; i < n; i++) { const x = c + from + (to - from) * i / Math.max(1, n - 1); b.note(x, at(x) + 1); }
  return at;
};
// Ноты по прыжку со струны на ходу: down отвечает, где приземлится
const hop = (c, h, down, { speed = 760, way = 1, every = 2.6, skip = 0 } = {}) => {
  let x = c, y = h, vx = speed, vy = launchSpeed(N.jump), run = 0, n = 0;
  for (let f = 0; f < 240 && (vy > 0 || y > down(x)); f++) {
    vy -= (vy > 0 ? N.up : N.down) * (Math.abs(vy) < N.apex ? N.soft : 1) * DT; vy = Math.max(vy, -N.fall); if (vx > N.run) vx = Math.max(N.run, vx - N.airOver * DT);
    x += way * vx * DT / T; y += vy * DT / T; run += Math.hypot(vx, vy) * DT / T; if (run >= every) { run = 0; if (n++ >= skip) b.note(x, y + .85); }
  }
};

/* ---------- 1. Первая струна: над долиной, упасть не страшно ---------- */
b.flat(8).start(3).sign('run', 5.6).curve(9, -1.8); path(9, 15.4, 3);
{
  const { c, h } = b.mark();
  b.step(-11).flat(7).hill(10, 1.6).flat(6).curve(13, 6.6).flat(5);
  rail(c, h, [[.4, -.6], [8, -4], [17, -6.4], [26, -5.6], [33, -3.2]], { notes: [[4, 30, 8]] });
  b.foe('tsyk', c + 13).foe('tsyk', c + 19); path(c + 6, c + 20, 3);
}

/* ---------- 2. Прыг со струны и обратно ---------- */
{
  const { c, h } = b.mark();
  b.checkpoint(c - 2.4).gap(43, -5);
  const at = rail(c, h, [[.4, -.5], [8, -2.4], [16, -2], [24, -4.4], [32, -5.4], [40, -3.4]], { notes: [[3, 5.4, 2], [36, 39, 2]] });
  for (const d of [7, 17.5, 27]) hop(c + d, at(c + d), at);
  // кто запрыгнул повыше, бежит по грифам
  b.ledge(c + 13.4, h + 1.9, 4.6, { bow: .25 }).ledge(c + 21, h + 2.6, 4.6, { bow: .25 }).line(c + 14.4, h + 3.3, c + 17, h + 3.3, 2).line(c + 22.2, h + 4.1, c + 24.4, h + 4.1, 2);
  b.foe('mol', c + 23.4, h - 2.8).foe('mol', c + 34, h - 3.6);
}

/* ---------- 3. Две струны рядом: каждому своя ---------- */
{
  const { c, h } = b.mark();
  b.flat(6).curve(9, 1.2); const e = c + 15, k = h + 1.2; b.gap(44, -2.6);
  b.checkpoint(c + 4).ledge(c + 8, k + 3.1, 7, { bow: .3 }).note(c + 9.4, k + 4.4).note(c + 12, k + 4.6);
  const top = rail(e, k, [[.5, 2.8], [9, 1.4], [18, 2.2], [27, .4], [36, 1.2], [42, 2.6]], { notes: [[3, 8, 3], [34, 40, 2]] });
  const low = rail(e, k, [[.4, -.5], [9, -3], [18, -2.2], [27, -4.4], [36, -3.2], [42.4, -1.2]], { notes: [[3, 11, 3]] });
  hop(e + 13, low(e + 13), low); hop(e + 19, top(e + 19), top);
  for (const [on, d] of [[top, 12.5], [low, 19], [top, 25], [low, 33]]) b.foe('mol', e + d, on(e + d) + .8);
  b.put('cage', e + 29.5, k - 2.2, { voice: 0 });
}

/* ---------- 4. Ветер в расщелине ---------- */
{
  const { c, h } = b.mark();
  b.flat(7).curve(7, -1.4).flat(14).checkpoint(c + 4); const f = h - 1.4; path(c + 6.4, c + 11.6, 2);
  b.sign('glide', c + 9.4).put('wind', c + 14, f - .5, { w: 4, h: 9.4, force: 520 }).line(c + 14, f + 2.6, c + 14, f + 8, 4);
  rock([[c + 17.4, f + 6.6], [c + 20.4, f + 7], [c + 23.4, f + 6.6]], [[c + 17.4, f + 5], [c + 19, f + 4.2], [c + 22, f + 4.2], [c + 23.4, f + 5]]);
  b.foe('ezh', c + 21, f).foe('pod', c + 20.4, f + 6.9);
  // со второго столба вправо дальше, влево спрятан звучик
  b.put('wind', c + 26, f + 4.6, { w: 3.6, h: 11.6, force: 560 }).line(c + 26, f + 8, c + 26, f + 15, 4);
  b.island(c + 10.4, f + 12, 4, 2, { round: 1.2 }).put('cage', c + 11.4, f + 12, { voice: 1 }).line(c + 16, f + 14.2, c + 21, f + 15.6, 3);
  b.step(13);
}

/* ---------- 5. Колодец зигзагом: вправо, влево, вправо ---------- */
{
  const { c, h } = b.mark(), t = c + 15; // t: край колодца
  b.flat(6).hill(9, 1.2); path(c + 4, c + 11, 3);
  b.step(-24).flat(12).hill(10, 1).flat(22).checkpoint(t + 29);
  rail(t, h, [[.3, -.5], [9, -3], [18, -6], [27, -7.4]], { notes: [[4, 25, 4]] });
  rail(t, h, [[4, -17], [12, -13.8], [21, -12], [29.6, -10.6]], { speed: -760, notes: [[7, 26, 4]] });
  rail(t, h, [[.4, -18.6], [9, -20.6], [18, -21.8], [27, -21.4]], { notes: [[4, 25, 4]] });
  b.island(t + 11.6, h - 8.6, 4.6, 1.6, { round: 1 }).put('cage', t + 13.9, h - 8.6, { voice: 2 });
}

/* ---------- 6. Пещера оборванных струн ---------- */
{
  const { c, h } = b.mark(), t = c - 44, up = h + 24; // своды висят и над выходом из колодца
  b.gap(46, -1.4);
  rock([[t + 30, up + 5], [t + 38, up + 8], [t + 50, up + 6], [t + 64, up - 3], [t + 78, up - 8], [t + 92, up - 11]], [[t + 30, h + 7.4], [t + 35, h + 5.6], [t + 46, h + 6.8], [t + 58, h + 4.6], [t + 70, h + 5.6], [t + 82, h + 4.4], [t + 92, h + 6]]);
  b.foe('tsyk', c - 8);
  const p = rail(c, h, [[.4, -.5], [7, -2.4], [13, -2.2]], { notes: [[2, 11, 3]] }), q = rail(c, h, [[19, -3.4], [25, -4.2], [30, -2.8]], { notes: [[20.4, 23.4, 2]] }), r = rail(c, h, [[35, -3.6], [40, -3.2], [45, -.4]], { notes: [[37.4, 43, 3]] });
  hop(c + 12.6, p(c + 12.6), () => h - 4); hop(c + 29.6, q(c + 29.6), () => h - 3.8);
  b.foe('mol', c + 15.8, h - 4.4).foe('mol', c + 32.4, h - 4.2);
  b.ledge(c + 43, h - 4.6, 2.9); // не дотянул: есть куда встать
  // смахнул вниз: тайная струна под струнами, звучик и барабан обратно
  rail(c, h, [[4, -7], [11, -9], [17, -9.4]], { notes: [[7, 14, 2]] });
  b.island(c + 20, h - 10.4, 8, 2.4, { round: 1.4 }).put('cage', c + 22, h - 10.4, { voice: 3 }).put('drum', c + 25.6, h - 10.4, { w: 2.4, power: 8.6 });
}

/* ---------- 7. Одна скала, две струны, два колокола ---------- */
{
  const { c, h } = b.mark(), f = h - 9;
  b.flat(9).checkpoint(c + 3.4); const e = c + 9; path(c + 5, c + 8, 2);
  b.step(-9).flat(10).hill(12, 1.2).hill(12, 1.2).flat(22);
  b.ledge(e + 2.6, h - .2, 5, { bow: .3 }).ledge(e + 10, h - .4, 5, { bow: .3 }).line(e + 4, h + 1.2, e + 13.4, h + 1.2, 4);
  rock([[e + 17.4, h - 1], [e + 21.7, h - .7], [e + 26, h - 1]], [[e + 17.4, h - 2.4], [e + 19.6, h - 3.4], [e + 23.8, h - 3.4], [e + 26, h - 2.4]]); b.sign('bac', e + 21.7, h - .7);
  const back = rail(e, h, [[3, -6.2], [10, -4.6], [17, -1.6]], { speed: -760 }), on = rail(e, h, [[26.4, -1.6], [33.4, -4.6], [40.4, -6.2]]);
  for (const d of [13, 10, 7]) b.note(e + d, back(e + d) + 1).note(e + 43.4 - d, on(e + 43.4 - d) + 1);
  b.put('bell', e + 1.4, f + 2.6, { gate: 'dva', duo: true }).put('bell', e + 42, f + 2.6, { gate: 'dva', duo: true });
  path(e + 8, e + 34, 2);
  const g = e + 48; rock([[g - 3, f + 7.9], [g, f + 8.3], [g + 3, f + 7.9]], [[g - 3, f + 4.9], [g - 1.4, f + 4.4], [g + 1.4, f + 4.4], [g + 3, f + 4.9]]);
  b.put('gate', g, f, { id: 'dva', w: 1, h: 4.42 }).put('wind', e + 38, f + 3, { w: 4, h: 9, force: 520 });
  b.sign('boing', e + 33.4).put('cage', g, f + 8.3, { voice: 4 }).note(g - 1.6, f + 10, { big: true });
  b.zone('cam', e + 22, f - 2, 40, 14, { high: 1420 });
}

/* ---------- 8. Ветер на вершину, там толпа на склоне ---------- */
{
  const { c, h } = b.mark();
  b.flat(6).step(19); b.put('wind', c + 3, h + .4, { w: 4.4, h: 21, force: 600 }).ledge(c + 3.4, h + 8.6, 2.5).ledge(c - 3, h + 13, 2.6);
  b.line(c + 3, h + 5, c + 3, h + 14, 3).note(c + 3, h + 19, { big: true });
}
{
  const { c, h } = b.mark();
  b.flat(4).curve(9, -3).flat(2).hill(9, 1.4).curve(8, -2.4).flat(3); b.checkpoint(c + 2.6);
  for (const d of [11.6, 13.8, 16, 18.2, 20.4, 22.6, 24.8, 27.4, 30, 32.2]) b.foe('tsyk', c + d); b.sign('five', c + 5.4); path(c + 9, c + 34, 4);
}

/* ---------- 9. Большая струна на закат ---------- */
{
  const { c, h } = b.mark();
  b.gap(37, -8); b.flat(6).checkpoint(c + 38.6); // выдох на скале
  const x = rail(c, h, [[.4, -.5], [9, -4.4], [18, -8.4], [27, -10.4], [35.4, -6.6]], { speed: 860, notes: [[2, 12, 3], [31, 34.6, 3]] }); hop(c + 15, x(c + 15), x, { speed: 860 });
  b.foe('mol', c + 19, x(c + 19) + .8).foe('mol', c + 29.4, x(c + 29.4) + .8);
  const d = c + 43, k = h - 8;
  b.gap(100, -20.4); b.flat(21).gong(b.mark().c - 8);
  const y = rail(d, k, [[.4, -.5], [9, -3.6], [18, -4.4], [27, -7.4], [36, -8.4], [42, -7]], { speed: 900, notes: [[2, 10, 3]] });
  const z = rail(d, k, [[45, -10], [57, -12.4], [70, -17.6], [80, -20.6], [88, -19.4], [93, -16.4]], { speed: 1000, notes: [[54, 64, 3], [84, 92, 3]] });
  hop(d + 13, y(d + 13), y, { speed: 900 }); hop(d + 24, y(d + 24), y, { speed: 900 }); hop(d + 41.6, y(d + 41.6), () => k - 9.6, { speed: 900 }); hop(d + 67, z(d + 67), z, { speed: 1000 }); hop(d + 92.6, z(d + 92.6), () => k - 19.6, { speed: 1000 });

  b.foe('mol', d + 74.5, z(d + 74.5) + 2.2).note(d + 80, z(d + 74.5) + 8, { big: true }); // кто прыгнул по нотам, отскочит от моли, кто просто едет, проедет под ней
  b.zone('cam', d + 48, k - 24, 104, 30, { high: 1320 }); // на такой скорости надо видеть дальше
}

export default b.done();
