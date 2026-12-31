// Общее для правил всех идей «Черновика»: где что стоит, ящики, возврат упавших, шаги бота и полёт по дуге. Ни экрана, ни three.
import { FEEL, HALF, TALL, floorUnder } from './sim.js';
import { placeOf } from './places.js';

export const AT = 1600, ZONES = 24, COLORED = ZONES - 1, PITCH = 46, SIDE = 15; // AT: середина карты в мире игры. Страницы идей стоят по обе стороны линейки: SIDE клеток вбок, PITCH клеток от ряда до ряда. COLORED: зона, где всегда в цвете
const { min, max, hypot, abs, sin, cos, sqrt, sign } = Math;
export const free = o => !o.dead && !o.seat && !o.held && !o.hang; // его можно толкать и вести
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k), near = (o, x, z, r) => hypot(o.x - x, o.z - z) < r;

// Полоса одной идеи. Внутри свои координаты: u вбок от середины полосы, w вперёд от её начала. Всё, что построили, видно и на экране (art), и ногам (solids)
export function strip({ zone, name, color, side, row }) {
  const x = AT + side * SIDE, z = 2 + row * PITCH, T = {
    zone, name, color, side, row, X: x, Z: z, solids: [], art: [], signs: [], list: [], pics: [],
    u: o => o.x - x, w: o => o.z - z, on: (o, w0 = 0, w1 = PITCH - 4, wide = 9) => abs(o.x - x) < wide && o.z > z + w0 && o.z < z + w1,
    solid(u0, u1, w0, w1, y0, y1, more = {}) { const s = { x0: x + u0, x1: x + u1, z0: z + w0, z1: z + w1, y0, y1, look: 'bumaga', color: '#e6dfcd', hidden: true, ...more }; T.solids.push(s); return s; },
    draw(what) { T.art.push({ zone, color, ...what }); return what; },
    // Ящик и ногам, и глазам. kind: вид (KIND в chernovik-look.js), top: вид верха
    box(u0, u1, w0, w1, y0, y1, { kind = 'plain', top = kind, color: c = color, ...more } = {}) { T.draw({ t: 'box', x0: x - AT + u0, x1: x - AT + u1, z0: z + w0, z1: z + w1, y0, y1, kind, top, color: c }); return T.solid(u0, u1, w0, w1, y0, y1, more); },
    post(u, w, r, y0, y1, more = {}) { T.draw({ t: 'post', x: x - AT + u, z: z + w, r, y0, y1, ...more }); const q = r * .8; return T.solid(u - q, u + q, w - q, w + q, y0, y1); },
    pic(name, u, y, w, more) { T.pics.push({ pic: name, at: [x - AT + u, y, z + w], zone, ...more }); },
    // Лист тетради: на нём стоят. Под ним стоят карандаши
    page(u0, u1, w0, w1, y = 0, { top = 'paper', legs = true, thick = .5 } = {}) { const s = T.box(u0, u1, w0, w1, y - thick, y, { kind: 'plain', top, color: '#f3ecda' }); if (legs) for (const [a, b] of [[u0 + .9, w0 + .9], [u1 - .9, w0 + .9], [u0 + .9, w1 - .9], [u1 - .9, w1 - .9]]) T.draw({ t: 'pencil', x: x - AT + a, z: z + b, y0: -9, y1: y - thick, color }); return s; },
    sign(text, u, y, w, more = {}) { T.signs.push({ text, x: x + u, y, z: z + w, near: 30, ...more }); },
  };
  return T;
}

// Упал: игра сама вернёт на последнее место, где он стоял. Но если там уже ничего нет (мост убрали, капля улетела), это место надо забыть, иначе он падал бы вечно
export function prune(level, o) { if (!o.safe?.length || o.ground) return; o.safe = o.safe.filter(p => p.y - floorUnder(level, { ...o, x: p.x, y: p.y + .3, z: p.z }) < .5); }

// Полёт по дуге: на высоту h над началом, а приземлиться на dy ниже или выше. Отдаёт начальную скорость вверх и сколько секунд лететь. Те же подъём и падение, что в sim.js
export function arc(h, dy) { const up = sqrt(2 * FEEL.rise * h), t1 = up / FEEL.rise, drop = max(.01, h - dy), most = FEEL.limit ** 2 / (2 * FEEL.fall), t2 = drop < most ? sqrt(2 * drop / FEEL.fall) : FEEL.limit / FEEL.fall + (drop - most) / FEEL.limit; return { up, t: t1 + t2, t1 }; }
export function arcY(up, t) { const t1 = up / FEEL.rise; if (t < t1) return up * t - FEEL.rise / 2 * t * t; const s = t - t1, top = up * t1 / 2, lim = FEEL.limit / FEEL.fall; return top - (s < lim ? FEEL.fall / 2 * s * s : FEEL.limit * (s - lim / 2)); }

// Новости идеи: одни и те же читают картинка (splice) и звук (ears)
export function news() { const a = [], b = [], add = (q, e) => { q.push(e); if (q.length > 24) q.shift(); }; return { push(e) { add(a, e); add(b, e); }, splice: () => a.splice(0), ears: () => b.splice(0) }; }

// Взгляд бегущего над пропастью: идёт за высотой дороги, прыжки сглаживает, а под горку поднимается, чтобы горка не заслоняла. step каждый шаг, of отдаёт свою камеру или null
export function gaze() { const eyes = new WeakMap(); return { step(o, over, dt) { if (!over || o.dead || o.held || (o.y < -.6 && !o.ground)) { eyes.delete(o); return; } /* мимо бумаги: вниз не ныряем, провожает взглядом общая камера падения (chernovik-vid.js) */ let e = eyes.get(o); if (!e) eyes.set(o, e = { y: max(0, o.y), v: 0 }); const was = e.y; e.y += ((o.ground ? o.y : clamp(e.y, o.y - 2.4, o.y + .4)) - e.y) * (1 - Math.exp(-dt * (o.ground ? 4 : 7))); e.v += ((e.y - was) / dt - e.v) * (1 - Math.exp(-dt * 3)); }, of(o, mid, more) { const e = eyes.get(o); return e ? { floor: e.y, up: 3.9 + clamp(-e.v * .9, 0, 3.4), to: 1.7, back: 9.6, wide: .3, mid, quick: .5, slow: .7, live: true, ...more } : null; } }; }

/* ---------- ноги бота ---------- */
// Идёт в точку: сам прыгает через обрывы и на ступени. Отдаёт ввод. close: на каком расстоянии уже пришёл
export function walk(level, me, x, z, { close = .25, low = false, hop = true, pace = 1 } = {}) {
  const dx = x - me.x, dz = z - me.z, d = hypot(dx, dz); if (d < close) return { x: 0, z: 0, low }; const ux = dx / d, uz = dz / d, k = min(1, d * 1.6) * pace, go = { x: ux * k, z: uz * k, low }; if (!hop || !me.ground || low) { if (!me.ground && !me.air && me.vy < 1 && hop && d > 1 && !floorAt(level, me, ux * .5, uz * .5)) me.asked.push('up'); return go; }
  const y = me.y, ahead = s => floorUnder(level, { ...me, x: me.x + ux * s, y: y + FEEL.step, z: me.z + uz * s }), wall = level.solids.some(s => s.y1 > y + FEEL.step && s.y0 < y + TALL && me.x + ux * .8 > s.x0 - HALF && me.x + ux * .8 < s.x1 + HALF && me.z + uz * .8 > s.z0 - HALF && me.z + uz * .8 < s.z1 + HALF);
  if (wall && d > 1) { me.asked.push('up'); return go; } if (d > .7 && ahead(.75) < y - 1.5) { const run = hypot(me.vx, me.vz); if (ahead(.45) < y - 1.5 || run > 5) me.asked.push('up'); } return go;
}
// Друг ушёл со страницы, а бот ещё на листке: идёт к мостику и на линейку, дальше догоняет, как везде. Напрямик к другу он падал за край листка
export function homeward(level, me, T) { const s = T.line < T.X ? -1 : 1, z = T.Z + 4.7; return (me.x - T.X) * s < 6 && abs(me.z - z) > .8 ? walk(level, me, T.X + s * 4.6, z, { close: .3 }) : walk(level, me, T.line, z, { close: .4 }); }
const floorAt = (level, me, dx, dz) => me.y - floorUnder(level, { ...me, x: me.x + dx, z: me.z + dz }) < 4;
// Прыгает точно на маленькое место: s это ящик под ногами там
export function hopTo(me, s, dt) { const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, dx = x - me.x, dz = z - me.z, d = hypot(dx, dz) || 1, up = s.y1 - me.y; if (me.ground) { if (d < .5 && abs(up) < .4) return { x: 0, z: 0, there: true }; me.asked.push('up'); return { x: dx / d, z: dz / d }; } if (!me.air && me.vy < 2 && up > -.1) me.asked.push('up'); const v = 7, k = min(1, d * 4 / v); return { x: dx / d * k, z: dz / d * k }; }
// Нарисованные облака над картой: где висят и какого размера. Одни и те же для картинки и для самолётика, который сквозь них пролетает
export const clouds = z1 => { const a = []; for (let i = 0, z = -30; z < z1 + 60; i++, z += 17) a.push({ x: (i % 2 ? 1 : -1) * (13 + i * 11 % 27), y: 19 + i * 7 % 12, z, w: 11 + i * 5 % 7, pic: `cloud${i % 3}` }); return a; };
// Стоит в стороне и ждёт
export const wait = { x: 0, z: 0, low: false };
export const here = (level, o) => placeOf(level, o).name;
