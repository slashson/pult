// Сотни движений большого пальца: по дуге, с дрожью, быстрых и медленных. Сколько понято верно.
// node Games/vdvoem/tools/fingers.mjs
import { Thumb } from '../public/gestures.js';
let seed = 7; const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }; let bad = 0;
// path(k) даёт [x, y] от 0 до 1. Частота телефона 60 или 120 касаний в секунду
function play(steps) {
  const out = { e: [], yaw: 0, pitch: 0 }, th = new Thumb(m => { if (m.t === 'do') out.e.push(m.e); else if (m.back) out.pitch -= m.dy; else { out.yaw += m.dx; out.pitch += m.dy; } }), hz = rnd() < .5 ? 60 : 120; let t = 1000, x = 600, y = 200, on = false;
  for (const s of steps) {
    if (s.lift) { th.up(x, y, t); on = false; t += s.lift; continue; } if (!on) { th.down(x, y, t); on = true; }
    if (s.wait) { t += s.wait; continue; }
    const x0 = x, y0 = y, n = Math.max(1, Math.round(s.ms * hz / 1000)), bend = s.bend ?? 0;
    for (let i = 1; i <= n; i++) { const k = i / n, q = k * k * (3 - 2 * k), b = Math.sin(k * Math.PI) * bend, l = Math.hypot(s.dx, s.dy) || 1; x = x0 + s.dx * q - s.dy / l * b + rnd(-.7, .7); y = y0 + s.dy * q + s.dx / l * b + rnd(-.7, .7); t += 1000 / hz; th.move(x, y, t); }
  } if (on) th.up(x, y, t); return out;
}
const go = (deg, len, ms, bend) => ({ dx: Math.sin(deg * Math.PI / 180) * len, dy: -Math.cos(deg * Math.PI / 180) * len, ms, bend }), lift = { lift: 60 }; // 0 градусов вверх, 90 вправо. bend: дуга, единица это палец длиной 250 px
function trial(name, make, ok, want = 97, n = 400) { let good = 0; const odd = {}; for (let i = 0; i < n; i++) { const r = play(make()); if (ok(r)) good++; else odd[r.e.join('+') || `камера ${Math.round(r.yaw / 20) * 20}`] = (odd[r.e.join('+') || `камера ${Math.round(r.yaw / 20) * 20}`] ?? 0) + 1; } const p = good / n * 100; if (p < want) bad++; console.log(`${p < want ? 'НЕ ТАК' : 'Верно'}: ${name}: ${p.toFixed(1)}%${p < 100 ? ' ' + JSON.stringify(odd) : ''}`); }
const is = (...e) => r => r.e.join() === e.join(), none = r => !r.e.length;
trial('прыжок', () => [go(rnd(-38, 38), rnd(28, 110), rnd(60, 190), rnd(-1.2, 1.2))], is('up'));
trial('короткий прыжок', () => [go(rnd(-30, 30), rnd(20, 28), rnd(40, 110))], is('up'));
trial('прыжок, палец вернулся не отрываясь', () => { const l = rnd(35, 90); return [go(rnd(-25, 25), l, rnd(70, 140)), { wait: rnd(0, 80) }, go(180 + rnd(-20, 20), l * rnd(.7, 1.15), rnd(90, 260))]; }, is('up'), 95);
trial('два прыжка подряд с отрывом', () => [go(rnd(-30, 30), rnd(30, 90), rnd(60, 150)), lift, go(rnd(-30, 30), rnd(30, 90), rnd(60, 150))], is('up', 'up'));
trial('два прыжка не отрываясь', () => { const l = rnd(40, 80); return [go(rnd(-15, 15), l, rnd(70, 130)), go(180, l * .9, rnd(80, 140)), go(rnd(-15, 15), l, rnd(70, 130))]; }, is('up', 'up'), 95);
trial('прыжок и сразу вниз с отрывом', () => [go(rnd(-30, 30), rnd(30, 90), rnd(60, 150)), lift, go(180 + rnd(-28, 28), rnd(30, 90), rnd(60, 150))], is('up', 'down'));
trial('присед и держать', () => [go(180 + rnd(-28, 28), rnd(28, 90), rnd(60, 190)), { wait: 600 }, go(rnd(0, 360), 4, 100)], is('down'));
trial('рывок касанием', () => [go(rnd(0, 360), rnd(0, 6), rnd(30, 150))], is('dash'), 98);
trial('палец просто полежал', () => [{ wait: rnd(300, 900) }, go(rnd(0, 360), rnd(0, 5), 100)], none, 99);
trial('камера вбок медленно', () => [go((rnd() < .5 ? 90 : -90) + rnd(-25, 25), rnd(40, 200), rnd(300, 1200), rnd(-1.2, 1.2))], r => none(r) && Math.abs(r.yaw) > 15, 98);
trial('камера вбок быстро', () => [go((rnd() < .5 ? 90 : -90) + rnd(-22, 22), rnd(60, 220), rnd(100, 250), rnd(-1.2, 1.2))], r => none(r) && Math.abs(r.yaw) > 25, 97);
trial('камера туда и обратно', () => [go(90 + rnd(-15, 15), rnd(80, 180), rnd(200, 500)), go(-90 + rnd(-15, 15), rnd(80, 180), rnd(200, 500))], none, 98);
trial('наклон камеры медленно', () => [go((rnd() < .5 ? 0 : 180) + rnd(-20, 20), rnd(40, 90), rnd(900, 1600))], r => none(r) && Math.abs(r.pitch) > 12, 95);
trial('прыжок посреди поворота камеры', () => [go(90 + rnd(-10, 10), rnd(60, 140), rnd(200, 500)), go(rnd(-18, 18), rnd(60, 100), rnd(70, 120))], is('up'), 95);
trial('прыжок, потом камера не отрываясь', () => [go(rnd(-25, 25), rnd(30, 70), rnd(70, 130)), { wait: rnd(0, 120) }, go((rnd() < .5 ? 90 : -90) + rnd(-15, 15), rnd(70, 160), rnd(200, 500))], r => is('up')(r) && Math.abs(r.yaw) > 30, 95);
trial('присед, и крадёмся с камерой', () => [go(180 + rnd(-20, 20), rnd(30, 70), rnd(70, 130)), { wait: 200 }, go((rnd() < .5 ? 90 : -90) + rnd(-15, 15), rnd(70, 160), rnd(300, 700))], r => is('down')(r) && Math.abs(r.yaw) > 30, 95);
trial('из приседа прыжок не отрываясь', () => [go(180 + rnd(-15, 15), rnd(30, 60), rnd(70, 130)), { wait: rnd(350, 900) }, go(rnd(-20, 20), rnd(45, 90), rnd(70, 130))], is('down', 'up'), 95);
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
