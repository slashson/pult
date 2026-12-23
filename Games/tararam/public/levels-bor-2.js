/* «Медные трубы»: бор, который играет сам. Нырнул в трубу, вылетел неизвестно где.
   Сцены: завиток на скалу, две трубы косичкой, колодец с барабанами, пушка сквозь пробку, пушка в трубу и два колокола, пещера с цветами по звонку, труба наверх, тихая поляна, двойной вихрь и полёт к гонгу. */
import { Build } from './build.js';

const b = new Build({ id: 'bor-2', n: 2, name: 'Медные трубы', world: 'bor', song: 'bor', bpm: 112, h: 6, hint: 'Ныряйте в трубу и держитесь!' });

/* ---------- мелкие помощники ---------- */
const path = (c0, c1, n, up = 1) => { for (let i = 0; i < n; i++) { const c = c0 + (c1 - c0) * i / Math.max(1, n - 1); b.note(c, b.on(c) + up); } return b; };
const soft = pts => pts.flatMap(([c, h], i) => {
  const next = pts[i + 1]; if (!next) return [[c, h]]; const n = Math.max(1, Math.round((next[0] - c) / 1.2));
  return Array.from({ length: n }, (_, k) => [c + (next[0] - c) * k / n, h + (next[1] - h) * (.5 - .5 * Math.cos(Math.PI * k / n))]);
});
const mass = (top, under, more) => b.solid([...soft(top), ...soft(under).reverse()], more);
// Путь ядра из пушки: сначала почти прямо, потом камнем вниз. Точка на секунде t от пушки на (c, h)
const shell = (c, h, deg, power) => {
  const a = deg * Math.PI / 180, v = power / .55, out = []; let x = c, y = h + .2, vx = Math.sin(a) * v, vy = Math.cos(a) * v;
  for (let t = 0; t < 1.6; t += 1 / 120) {
    vy -= (t < .55 ? 520 : (vy > 0 ? 3300 : 3900) * (Math.abs(vy) < 2.33 ? .6 : 1)) / 60 / 120; vy = Math.max(vy, -22.5); if (t > .55) vx = Math.max(0, vx - 500 / 60 / 120);
    x += vx / 120; y += vy / 120; out.push([x, y + .6]);
  }
  return t => out[Math.min(out.length - 1, Math.round(t * 120))];
};

/* ---------- 1. Завиток: с разбега в трубу и на скалу ---------- */
b.flat(7).start(3.5).sign('run', 6.4).curve(10, -3).flat(9.5).step(9.5).flat(8);
path(8.5, 16.4, 6);
b.pipe([[18.4, 3.85], [21.4, 3.9], [24, 5.4], [24.2, 8], [21.8, 9.6], [19, 11], [19.4, 13.8], [22, 15.2], [24.6, 15.2]], { vx: 640, vy: -560 });
b.put('cage', 25, 3, { voice: 0 }).arc(26.4, 16.6, 33, 14, 5, { high: .6 }).line(21, 6.6, 23.4, 6.6, 2);

/* ---------- 2. Две трубы косичкой ---------- */
{
  const { c, h } = b.mark(); // c = 34.5, h = 12.5
  b.hill(7, 1).flat(4).checkpoint(c + 2).ledge(c + 3, h + 3.8, 6, { bow: .2 }).line(c + 4.4, h + 5.2, c + 7, h + 5.2, 2);
  const e = c + 11;
  b.pipe([[e - .9, h + .85], [e + 1.6, h + .9], [e + 4.6, h + 2.8], [e + 7.4, h + 6.2], [e + 11, h + 7.6], [e + 14.6, h + 6.4], [e + 17.4, h + 5.6], [e + 19.6, h + 6]], { vx: 620, vy: -620 });
  b.pipe([[e - 1.6, h + 4.7], [e + 1, h + 4.6], [e + 4.2, h + 2.6], [e + 6.8, h - .8], [e + 10.6, h - 2.6], [e + 14.4, h - 1.8], [e + 17, h - 2.2], [e + 19.4, h - 2.2]], { vx: 640, vy: -300 });
  b.gap(20, -5);
  // наверху островок и моли, внизу цыки. Потом дороги сходятся
  const f = h - 5, d = e + 20;
  b.flat(7).hill(9, 1.2).flat(5).curve(6, 2).flat(9).curve(12, -5).checkpoint(d + 32.6);
  b.island(d + 2.4, f + 7.2, 7, 2, { round: 1.3 }).line(d + 4, f + 8.6, d + 8, f + 8.6, 3).foe('mol', d + 14, f + 7).foe('mol', d + 21.5, f + 6.6).note(d + 17.6, f + 11).ledge(d + 25, f + 5.6, 4.5, { bow: .25 }).note(d + 27.2, f + 7.2);
  b.foe('tsyk', d + 9.5).foe('tsyk', d + 14, null, { to: d + 18 }).foe('pod', d + 24.5); path(d + 3, d + 7, 3); path(d + 11, d + 21, 4); path(d + 37, d + 46, 5);
}

/* ---------- 3. Колодец с барабанами ---------- */
{
  const { c, h } = b.mark();
  b.flat(4).flat(11).step(12).flat(6); const l = c + 4, r = c + 15; // стены колодца
  mass([[l - 6, h + 15], [l - 3, h + 16.5], [l, h + 15.5]], [[l - 6, h + 6], [l - 3, h + 5], [l, h + 4.6]]);
  b.put('drum', l + 2.4, h, { w: 3, power: 5, deg: 30 }).ledge(r - 3.8, h + 3.8, 3.8).put('drum', r - 1.6, h + 3.8, { w: 3, power: 5, deg: -30 }).ledge(l, h + 7.6, 3.8).put('drum', l + 1.6, h + 7.6, { w: 3, power: 5.6, deg: 28 });
  b.trail('drum', l + 2.4, h, { power: 5, dir: Math.PI / 6, stick: 0, drop: 4, every: 2.4, skip: 1 }).trail('drum', r - 1.6, h + 3.8, { power: 5, dir: Math.PI / 6, stick: 0, back: true, drop: 4, every: 2.4, skip: 1 }).trail('drum', l + 1.6, h + 7.6, { power: 5.6, dir: .49, stick: 1, drop: 4.5, every: 2.4, skip: 1 });
  b.put('cage', l + 1, h + 13, { voice: 1 });
}

/* ---------- 4. Пушка сквозь пробку ---------- */
{
  const { c, h } = b.mark(), at = c + 5.5, fly = shell(at, h, 62, 14);
  b.flat(8).checkpoint(c + .6).sign('shot', c + 2.6).put('cannon', at, null, { deg: 62, power: 14 });
  const p = fly(.52), q = fly(.95); // пробка стоит ровно на пути
  mass([[p[0] - 1.4, p[1] + 5], [p[0] + 1.6, p[1] + 5.8], [p[0] + 4.6, p[1] + 4.6]], [[p[0] - 1.4, p[1] + 2.4], [p[0] + 1.6, p[1] + 1.9], [p[0] + 4.6, p[1] + 2.2]]);
  mass([[p[0] - 1.4, p[1] - 2.2], [p[0] + 1.6, p[1] - 2], [p[0] + 4.6, p[1] - 3.4]], [[p[0] - 1.4, p[1] - 4.6], [p[0] + 1.6, p[1] - 5.6], [p[0] + 4.6, p[1] - 5]]);
  b.put('wall', p[0] + 1.6, p[1] - 2, { w: 1.6, h: 3.92, hard: true });
  for (const t of [.14, .24, .34]) b.note(...fly(t)); for (const t of [.7, .8, .9]) b.note(...fly(t));
  b.gap(q[0] - c - 8 - 4, 1).flat(14);
}

/* ---------- 5. Пушка в трубу и два колокола ---------- */
{
  const { c, h } = b.mark(), at = c + 1, fly = shell(at, h, 48, 13), f = h - 2.2, g = c + 33; // g: ворота
  b.flat(3).checkpoint(c - 2.4).put('cannon', at, null, { deg: 48, power: 13 }); for (const t of [.12, .22, .32]) b.note(...fly(t));
  const [x, y] = fly(.46); // раструб ловит ядро на лету, петля, и через ворота на ту сторону
  b.pipe([[x, y], [x + 2.2, y + .9], [x + 5, y + .2], [x + 6.4, y - 2.4], [x + 4.4, y - 4.2], [x + 2.2, y - 2.6], [x + 3.4, y + 1.2], [x + 7.6, y + 3], [x + 13, y + 3.2], [x + 18, y + 4], [g + 1, f + 12.4], [g + 5, f + 11.4], [g + 6.6, f + 8.4]], { vx: 260, vy: 300 });
  b.curve(7, -2.2).hill(8, 1.4).dip(6, 1.1).flat(21); b.block(c + 24.4, f, 3.6, 1.7);
  b.foe('tsyk', c + 11.6).foe('tsyk', c + 14.6).foe('tsyk', c + 20.6); path(c + 5, c + 23, 6);
  // колокола по обе стороны ворот: один перелетает, другой остаётся, и бьют вместе. Забыли про пушку: батут из друга как раз достаёт до верха скалы. Справа по полкам можно вернуться
  mass([[g - 3, f + 7.9], [g, f + 8.7], [g + 3, f + 7.9]], [[g - 3, f + 4.9], [g - 1.4, f + 4.4], [g + 1.4, f + 4.4], [g + 3, f + 4.9]]);
  b.put('gate', g, f, { id: 'vorota', w: 1, h: 4.42 }).put('bell', g - 6, f + 2.3, { gate: 'vorota', duo: true }).put('bell', g + 9.2, f + 2.3, { gate: 'vorota', duo: true }).sign('bac', c + 23.6);
  b.ledge(g + 3, f + 2.8, 3).ledge(g + 3, f + 5.4, 3).note(g - 1, f + 10).note(g + 1, f + 10);
  // нижние цветы раскрываются волной под бегущего, верхние навсегда распускает парный звон
  const e = b.mark(); b.gap(17, 1.4);
  for (const [k, d] of [3.2, 8.5, 13.8].entries()) b.put('bloom', e.c + d, f + .3 + k * .4, { w: 3.6, beats: 8, phase: (1 - k * .125) % 1 }).note(e.c + d, f + 1.7 + k * .4);
  for (const [d, up] of [[1.2, 3.4], [6.6, 5.4], [12.2, 5.4]]) b.put('bloom', e.c + d, f + up, { w: 2.8, bell: 'vorota' }); b.note(e.c + 9.4, f + 8, { big: true }).line(e.c + 11.4, f + 7, e.c + 13, f + 7, 2); b.flat(6).checkpoint(e.c + 18.2);
}

/* ---------- 6. Пещера: цветы по звонку ---------- */
{
  const { c, h } = b.mark();
  b.curve(10, -4.6).flat(8); const f = h - 4.6, p = c + 18;
  b.step(-5).flat(4).hill(9, 1.4).flat(4).step(5).flat(7);
  mass([[c + 5, h + 6.4], [c + 14, h + 8], [c + 28, h + 5.6], [c + 38, h + 7]], [[c + 5, h + 3], [c + 10, f + 5.6], [c + 17, f + 5.2], [c + 26, f + 6.4], [c + 34, f + 5], [c + 38, f + 5.2]]);
  b.put('bell', c + 15, f + 2.2, { gate: 'cvety', time: 7 }).put('bell', p + 19.4, f + 2.2, { gate: 'cvety', time: 7 });
  b.line(c + 11, h + 9, c + 17, h + 9.2, 3).line(c + 25, h + 7.4, c + 31, h + 7.4, 3);
  for (const [i, d] of [3.4, 8.5, 13.6].entries()) b.put('bloom', p + d, f + (i === 1 ? .8 : .2), { w: 3.2, bell: 'cvety' }).note(p + d, f + (i === 1 ? 2.2 : 1.6));
  b.line(p + 6, f + 3.6, p + 11, f + 3.6, 2).line(p + 4, f - 3.2, p + 13, f - 3.2, 4);
  // свалился: не беда, внизу звучик и барабаны наверх
  b.put('drum', p + 1.6, f - 5, { w: 2.6, power: 6.4, deg: -8 }).put('drum', p + 15.4, f - 5, { w: 2.6, power: 6.4, deg: 8 }).foe('ezh', p + 5.4).put('cage', p + 8.5, f - 3.6, { voice: 2 });
}

/* ---------- 7. Труба наверх ---------- */
{
  const { c, h } = b.mark();
  b.flat(9).step(13).flat(6); const m = c + 3.4;
  b.pipe([[m, h + .85], [m + 2.4, h + .95], [m + 4, h + 2.6], [m + 3.4, h + 5], [m + .4, h + 6.4], [m - .6, h + 8.6], [m + 1, h + 11], [m + 3.4, h + 12.8], [m + 4.4, h + 15], [m + 6.6, h + 16.2], [m + 8.8, h + 16]], { vx: 560, vy: -420 });
  b.line(c + 1.6, h + 7, c + 1.6, h + 11, 3);
}

/* ---------- 8. Тихая поляна ---------- */
{
  const { c, h } = b.mark();
  b.hill(10, 1.6).flat(9).curve(7, -1.6).flat(6); path(c + 2, c + 9, 4).checkpoint(c + 7);
  b.sign('boing', c + 11).island(c + 15.4, h + 8, 6, 2.2, { round: 1.4 }).trail('boing', c + 11.6, h, { drop: 8, every: 2 }).note(c + 17.2, h + 9.4, { big: true }).put('cage', c + 20, h + 8, { voice: 3 });
}

/* ---------- 9. Двойной вихрь ---------- */
{
  const { c, h } = b.mark(), e = c - 1.6, mid = h - 1.4; // две трубы вьются друг вокруг друга и выстреливают в небо
  b.ledge(e - 5.4, h + 3.6, 5.2, { bow: .2 }).sign('glide', e - 6).note(e - 3, h + 5.2);
  const swirl = side => Array.from({ length: 19 }, (_, i) => { const a = i / 18, x = e + 3 + a * 27; return [x, mid - a * 1.6 - side * Math.cos(a * Math.PI * 5) * 2.9 * Math.min(1, .72 + a)]; });
  b.pipe([[e, h + .85], ...swirl(-1).slice(1), [e + 33.4, mid - 1], [e + 34.6, mid + 2], [e + 34.8, mid + 4.4]], { vx: 330, vy: -1750 });
  b.pipe([[e - .4, h + 4.5], ...swirl(1).slice(1), [e + 34.6, mid - 5.4], [e + 38.6, mid - 3], [e + 39.4, mid + 1], [e + 39.5, mid + 4.4]], { vx: 330, vy: -1750 });
  b.gap(38, -6.5);
  // Полёт: держим палец, ветер из раструбов подкидывает. Кто упал, бежит понизу, барабан вернёт в поток
  const g = b.mark();
  b.flat(7).curve(9, -1.6).flat(5).hill(12, 1.8).curve(12, -2.4).hill(10, 1.4).curve(9, 3.2).flat(25);
  b.checkpoint(g.c + 4).put('drum', g.c + 17.5, null, { w: 2.6, power: 8 }).put('wind', g.c + 17.5, g.h - 1.6, { w: 4.4, h: 17, force: 520 }).put('wind', g.c + 38, g.h - 2.4, { w: 4.4, h: 16, force: 520 });
  for (const d of [10, 24, 26, 28, 32, 42, 44, 46]) b.foe('tsyk', g.c + d);
  const sky = [[-3.3, 14.5], [-2.3, 16], [-.9, 17.1], [.8, 17.2], [2.4, 16.7], [7.4, 15.1], [9, 14.6], [10.6, 14.1], [12.3, 13.6], [13.9, 13], [17.2, 13.2], [18.6, 14.1], [20.3, 14.7], [30.2, 11.9], [31.8, 11.4], [33.4, 10.9], [35.1, 10.3], [38.3, 11.2], [39.7, 12.2], [41.4, 12.7], [46.4, 11.3], [48, 10.8], [49.6, 10.3], [51.3, 9.8], [59.4, 7.2], [61.1, 6.6], [62.7, 6.1], [64.4, 5.6]];
  for (const [d, up] of sky) b.note(g.c + d, g.h + up); b.put('cage', g.c + 25.3, g.h + 12.7, { voice: 4 }).note(g.c + 55.4, g.h + 8.5, { big: true });
  path(g.c + 8, g.c + 14, 3); path(g.c + 47, g.c + 54, 4); b.gong(g.c + 80);
}

export default b.done();
