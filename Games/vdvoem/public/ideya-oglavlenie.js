// «Оглавление» у самого входа: на двух листах по сторонам линейки названия всех идей. Встал на название, и линейка под ногами щёлкает, как на краю парты: летишь через всю карту прямо на эту страницу.
// На каждой странице в дальнем углу кружок «в начало»: он забрасывает обратно. Второй человек остаётся, где был, а бот летит следом.
import { free, mix, near, news } from './chernovik-pravila.js';
import { inoeOf, move } from './inoe.js';
const { hypot, abs, min, max, atan2, exp, sin, PI } = Math;
export const WAIT = .42, ROW = 1.26, FIRST = 6.9, DEEP = 19.2, MID = 5, HOME = { u: 4.9, w: 1.4, r: .95 }; // сколько постоять, шаг строк, первая строка, длина листа (десять строк на сторону), насколько список ближе к линейке, чем страницы, кружок «в начало» на странице
export function makeOglavlenie(sheets, all, X, Z) {
  const rows = [], homes = all.map(({ T }) => ({ x: T.X + T.side * HOME.u, z: T.Z + HOME.w, to: { x: X, z: Z - 17 }, color: T.color, key: 'home' })), waits = [0, 0], flights = [null, null], armed = [true, true], fresh = new Set(), eyes = new WeakMap();
  for (const s of sheets) { const mid = -s.side * MID; s.page(mid - 6.5, mid + 6.5, 0, DEEP); all.filter(q => q.side === s.side).sort((a, b) => a.row - b.row).forEach((q, i) => rows.push({ ...q, x: s.X + mid, z: s.Z + FIRST + i * ROW, u: 3.9, w: ROW / 2 - .04, up: 0, to: { x: q.T.X, z: q.T.Z + 1.7 }, zone: s.zone })); rows.at(-1).up = 1.6; /* выше последней строки пусто: пробежал чуть дальше слова, всё равно считается */ s.sign('Оглавление', mid, 4.4, DEEP - .4); }
  const spot = o => rows.find(r => abs(o.x - r.x) < r.u && o.z - r.z > -r.w && o.z - r.z < r.w + r.up) ?? homes.find(h => near(o, h.x, h.z, HOME.r)) ?? null;
  function launch(level, o, i, r) {
    level.mechs?.forget(o); level.chih?.drop(o); level.tooth?.drop(o); level.points?.leave(o, null); if (inoeOf(o)) { move(o, null); o.news.pop(); } const to = { x: r.to.x + (o.kind ? 1.1 : -1.1), z: r.to.z }, d = hypot(to.x - o.x, to.z - o.z);
    flights[i] = { from: { x: o.x, y: o.y, z: o.z }, to, t: 0, T: 1.05 + d / 105, h: 6 + d * .1, r, away: 0 }; Object.assign(o, { held: { by: m }, vx: 0, vy: 0, vz: 0, ground: false, on: null, low: false, slam: false, dead: null }); o.asked.length = 0; o.safe = []; m.news.push({ e: 'lineyka', x: o.x, y: o.y, z: o.z, color: r.color, i, way: atan2(to.x - o.x, to.z - o.z) }); o.news.push('buzz:60');
  }
  const m = {
    name: 'Оглавление', sheets, rows, homes, waits, flights, news: news(), spots: rows.slice(0, 1).map(r => [r.x, r.z, 0]), r: 1.4,
    step(level, heroes, dt) {
      m.men = heroes; heroes.forEach((o, i) => {
        const e = eyes.get(o); if (!e || abs(e.y - o.y) > 9) eyes.set(o, { y: o.y, t: 9 }); else { e.y += (o.y - e.y) * (1 - exp(-dt * 10)); e.t += dt; }
        const f = flights[i]; if (f) { if (o.held?.by !== m) { flights[i] = null; return; } f.t += dt; const k = min(1, f.t / f.T), y = mix(f.from.y, 0, k) + 4 * f.h * k * (1 - k), line = mix(f.from.x, f.to.x, k), x = line + (X + (o.kind ? 1.2 : -1.2) - line) * min(1, sin(PI * k) * 2); /* летит над линейкой: над страницами стоят высокие вещи. У каждого деда своя дорожка, иначе вдвоём летят друг в друге */ Object.assign(o, { vx: dt ? (x - o.x) / dt : 0, vz: (f.to.z - f.from.z) / f.T, vy: 4 * f.h * (1 - 2 * k) / f.T, x, z: mix(f.from.z, f.to.z, k), y }); const l = hypot(o.vx, o.vz) || 1; o.fx = o.vx / l; o.fz = o.vz / l; eyes.get(o).t = 0;
          if (k >= 1) { flights[i] = null; o.held = null; Object.assign(o, { y: .05, vx: 0, vz: 0, vy: -9, ground: false, air: false, loose: 0 }); o.safe = []; armed[i] = false; fresh.add(o); m.news.push({ e: 'prizemlilsya', x: o.x, y: 0, z: o.z, color: f.r.color }); o.news.push('buzz:50'); } return; }
        const r = free(o) && o.ground && !o.bot && !inoeOf(o) && o.y < .4 ? spot(o) : null; if (!r) armed[i] = true; waits[i] = r && armed[i] && hypot(o.vx, o.vz) < 1.6 ? waits[i] + dt : max(0, waits[i] - dt * 3); if (r) m.at = r; if (waits[i] < WAIT) return;
        waits[i] = 0; launch(level, o, i, r); heroes.forEach((b, j) => { if (b !== o && b.bot) flights[j] ? 0 : b.dead ? 0 : later = { b, j, r, t: .16 }; });
      });
      if (later && (later.t -= dt) <= 0) { const { b, j, r } = later; later = null; if (!b.dead && b.bot) launch(level, b, j, r); }
    },
    // Где стоит и сколько уже простоял: для картинки
    wait: i => waits[i] / WAIT, spot,
    phone(o) { const s = sheets.find(s => abs(o.x - s.X + s.side * MID) < 6.5 && o.z > s.Z - .5 && o.z < s.Z + DEEP + .5); if (!s || inoeOf(o)) return null; return { right: [spot(o)?.name ?? 'Встань на название', '↔ Камера'], left: 'Прилетишь туда' }; },
    look(o) { const i = m.men?.indexOf(o) ?? -1, f = flights[i]; if (f) return { yaw: atan2(f.to.x - f.from.x, f.to.z - f.from.z), pitch: .34, more: 1.1, speed: 1.5 }; return eyes.get(o)?.t < .9 ? { yaw: 0, pitch: .4, more: 1, speed: 1.6 } : null; },
    view(o) { const i = m.men?.indexOf(o) ?? -1, f = flights[i]; return f ? { floor: eyes.get(o)?.y ?? o.y, up: 5.4, to: .6, back: 11.5, wide: 0, mid: o.x, quick: .3, slow: .7, clear: true } : null; }, // clear: простыню «Тени» перед «Дедом-ядром» пролетают насквозь, камера от неё не шарахается
    bot: me => fresh.delete(me) ? { x: 0, z: 0, anew: true } : null,
    forget(o) { const i = m.men?.indexOf(o) ?? -1; if (i >= 0) { flights[i] = null; waits[i] = 0; } if (later?.b === o) later = null; },
    sounds: {
      lineyka(v, e, { tone, rustle }) { let t = .01; for (let i = 0; i < 16; i++) { tone([190 + i * 9, 120 + i * 6], .05, 'triangle', .3 * v * (1 - i / 17), t); t += .052 - i * .0018; } rustle(2600, 5200, .035, .5 * v); rustle(700, 3200, .7, .2 * v, .05); tone([170, 620], .3, 'sine', .14 * v, .02); },
      prizemlilsya(v, e, { tone, rustle }) { tone([150, 70], .14, 'sine', .3 * v); rustle(1200, 400, .16, .3 * v); },
    },
    vid: () => import('./ideya-oglavlenie-vid.js'),
  }; let later = null;
  m.men = []; return m;
}
