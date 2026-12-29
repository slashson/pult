// Неточный человек против типичных мест трассы: сколько из ста попыток выходит с первого раза, с помощью игры и без неё.
// node Games/kubarem/tools/mesta.mjs   Меняли числа в FEEL: запустите. Меньше минуты
import os from 'node:os';
import { FEEL, box, disc, makeHero, makeWorld, press, put, step } from '../public/sim.js';

try { os.setPriority(15); } catch {} // рядом могут играть; если уже запущена тише, так и останется
const dice = seed => { const f = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); f.in = (a, b) => a + (b - a) * f(); return f; };
// lag: на сколько секунд картинка и палец вместе опаздывают. spread: разброс касания, с. err: ошибка направления, градусы. every: как часто поправляет стик. lose: как часто левый палец сползает во время прыжка
const PEOPLE = { новичок: { lag: [.08, .15], spread: [.06, .09], err: [10, 15], every: [.2, .3], lose: .1 }, неловкий: { lag: [.13, .22], spread: [.09, .15], err: [14, 22], every: [.25, .45], lose: .2 } };

/* ---------- места: размеры те же, что на трассе ---------- */
// jumps: у какой линии прыгает и за сколько метров до неё собирался. ready: можно ли уже, пока нельзя, стоит у края. to: куда ведёт стик
const road = (z0, z1, y = 0, w = 13) => box(0, y, (z0 + z1) / 2, w, z1 - z0), NEAR = [.2, 1.4], WALL = [.6, 2.2], ahead = s => ({ x: 0, z: s.z + 5 });
const pit = (gap, w) => ({ bodies: () => [road(-14, 0, 0, w), road(gap, gap + 14, 0, w)], jumps: [{ z: 0, from: NEAR }], goal: o => o.on && o.z > gap + 1.2 });
const stairs = (rise, n) => ({ bodies: () => [road(-14, 0), ...Array.from({ length: n }, (_, i) => road(i * 5, i < n - 1 ? i * 5 + 5 : 40, (i + 1) * rise))], jumps: rise > FEEL.climb ? Array.from({ length: n }, (_, i) => ({ z: i * 5, from: WALL })) : [], goal: o => o.on && o.y > n * rise - .1 && o.z > n * 5 - 4 });
const bridge = (w, len) => ({ bodies: () => [road(-14, 0), road(-.4, len + .4, 0, w), road(len, len + 14)], jumps: [], goal: o => o.on && o.z > len + 1, to: s => ({ x: 0, z: Math.max(s.z + 3, .5) }) });
// Яма 10,4 м: едущая шашка в 2,3 м от края или неподвижная, серединой в 5 м
const raft = (r, amp, T) => ({ time: 20, bodies: () => [road(-14, 0), disc(0, 0, 2.3 + r, r, { h: .6, move: (t, p) => { p.x = Math.sin(t / T * 2 * Math.PI) * amp; } }), road(10.4, 24)], goal: o => o.on && o.z > 11.6, mid: 2.3 + r,
  jumps: [{ z: 0, from: NEAR, ready: (s, see) => Math.abs(see(1, .45).x - s.x) < r * .55 }, { z: 2.3 + 2 * r, from: [.2, 1.4], round: r }], to: (s, see) => s.z < 2 ? { x: see(1, .45).x, z: 2.3 + r } : ahead(s) });
const still = r => ({ bodies: () => [road(-14, 0), disc(0, 0, 5, r, { h: .6 }), road(10.4, 24)], jumps: [{ z: 0, from: NEAR }, { z: 5 + r, from: [.2, r] }], goal: o => o.on && o.z > 11.6, to: s => ({ x: 0, z: s.z < 3 ? 5 : s.z + 4 }) });
// Мостик сбоку ямы: бежит к нему с середины и метит с ошибкой в метр. Прыгать не собирается
const beside = { bodies: () => [road(-14, 0), box(4.7, -.03, 1.5, 2.6, 3.8), road(3, 17)], jumps: [], goal: o => o.on && o.z > 4.2, to: (s, see, miss) => ({ x: 4.7 + miss, z: s.z < 0 ? .4 : s.z + 3 }), miss: 1 };
// Бежит по самому краю, а палец смотрит градусов на 30 наружу: край ведёт прямо, и человек этого не замечает
const along = { from: 5.8, bodies: () => [road(-14, 0), road(3, 17)], jumps: [{ z: 0, from: NEAR }], goal: o => o.on && o.z > 4.2, skew: 30 };
// Упал и вернулся: палец всё ещё жмёт вперёд, себя нашёл не сразу
const again = d => ({ ...pit(3), back: d, blind: [.3, .6] });
// Стрелка: бежит поперёк круга и прыгает, когда видит, что она вот-вот заденет
const arm = (w, side) => ({ start: -10, bodies: () => [road(-20, -5.9, 0, 7), disc(0, 0, 0, 6.5), box(0, .65, 0, 11.8, .5, { h: .5, hit: true, move: (t, p) => { p.a = w * t; } }), road(5.9, 20, 0, 7)], jumps: [], goal: o => o.on && o.z > 6.8, to: s => ({ x: 2.5 * side, z: s.z + 4 }), dodge: w });

const PLACES = {
  'яма 1,8 м': pit(1.8), 'яма 2,4 м': pit(2.4), 'яма 3 м': pit(3), 'яма 3,5 м': pit(3.5), 'яма 4 м': pit(4), 'ступень 0,9 м': stairs(.9, 1), 'лесенка, 4 по 1,2 м': stairs(1.2, 4), 'мостик 2,6 м': bridge(2.6, 3),
  'мост 2,6 м, длина 12': bridge(2.6, 12), 'мостик сбоку': beside, 'прыжок с самого края': along, 'шашка едет, r 3,2': raft(3.2, 1.7, 5.4), 'шашка едет, r 2,9': raft(2.9, 1.5, 5), 'шашка стоит, r 1,9': still(1.9), 'вернулся, до ямы 4,2': again(4.2), 'вернулся, до ямы 3': again(3), 'стрелка попутная': arm(1.25, 1), 'стрелка попутная, 1,6': arm(1.6, 1), 'стрелка навстречу': arm(1.25, -1), 'навстречу, 1,6': arm(1.6, -1),
};

/* ---------- попытка ---------- */
function attempt(place, seed, how) {
  const r = dice(seed * 7919 + 13), lag = r.in(...how.lag), spread = r.in(...how.spread), err = r.in(...how.err) * Math.PI / 180, bodies = place.bodies(), P = { x: 0, y: 0, z: 0, a: 0 }, dt = 1 / 60; let over = null;
  const w = makeWorld({ bodies, marks: [{ z: -(place.back ?? 9), y: 0, x0: -6, x1: 6 }] }, what => { if (what === 'fall' || what === 'knock') over ??= what; }), o = makeHero(place.from ?? r.in(-1.5, 1.5), 0, place.start ?? -9), see = (i, more = 0) => { Object.assign(P, { x: bodies[i].x, z: bodies[i].z }); bodies[i].move(w.t - lag + more, P); return P; }; // тело, каким он его видит, и куда оно, по его прикидке, придёт
  w.t = r.in(0, 6); for (const b of w.moving) b.move(w.t, b); if (place.back) put(w, o, { x: o.x, y: 0, z: -place.back }); else o.on = bodies[0];
  const past = []; let k = 0, plan = null, slip = r.gauss() * spread, next = 0, want = [0, 1], off = 0, stick = [0, place.back ? 1 : 0], stuck = 0, again = 0, was = null; const blind = place.blind ? r.in(...place.blind) : 0, miss = r.gauss() * (place.miss ?? 0);
  const tap = () => { press(o); slip = r.gauss() * spread; if (r() < how.lose) off = r.in(.12, .3); };
  for (let t = 0; t < (place.time ?? 8); t += dt) {
    past.push({ x: o.x, z: o.z, on: !!o.on }); const s = past[Math.max(0, past.length - 1 - Math.round(lag / dt))], j = place.jumps[k], line = j && (j.round ? place.mid + Math.sqrt(Math.max(.1, j.round ** 2 - (s.x - see(1).x) ** 2)) : j.z), aware = t >= blind; plan ??= j ? r.in(...j.from) : null;
    const wait = j?.ready && s.z > line - 2.6 && !j.ready(s, see);
    if (aware && t >= next) { next = t + r.in(...how.every); const g = (place.to ?? ahead)(place.skew ? { x: 0, z: s.z } : s, see, miss), a = Math.atan2(g.x - (place.skew ? 0 : s.x), g.z - s.z) + r.gauss() * err + (place.skew ?? 0) * Math.PI / 180; want = [Math.sin(a), Math.cos(a)]; } if (wait) next = t;
    off -= dt; const q = 1 - Math.exp(-dt / .035), to = off > 0 || wait ? [0, 0] : want; stick = stick.map((v, i) => v + (to[i] - v) * q); const idle = Math.hypot(...stick) < .08; o.ix = idle ? 0 : stick[0]; o.iz = idle ? 0 : stick[1];
    if (aware && j && !wait && s.z >= line - plan + slip * FEEL.run) { tap(); k++; plan = null; }
    if (place.dodge && s.on && t > again) for (let q = 0; q < .36 + slip; q += .03) { // прикинул, где через миг будут он и стрелка
      const x = s.x + o.ix * FEEL.run * q, z = s.z + o.iz * FEEL.run * q, a = place.dodge * (w.t - lag + q); if (Math.abs(z * Math.cos(a) - x * Math.sin(a)) < .6 && Math.hypot(x, z) < 6.2) { tap(); again = t + .7; break; }
    }
    if (was !== null && s.on && !wait && Math.hypot(o.ix, o.iz) > .5 && s.z - was < .01) { if ((stuck += dt) > .25 && t > again) { again = t + .6; stuck = 0; tap(); } } else stuck = 0; was = s.z; // упёрся: жмёт ещё раз
    step(w, [o], dt); if (over) return over; if (place.goal(o)) return 'ok';
  } return 'time';
}
const rate = (place, how, n) => { let ok = 0; for (let i = 0; i < n; i++) if (attempt(place, i, how) === 'ok') ok++; return ok / n * 100; };
const tuned = (more, fn) => { const old = { ...FEEL }; Object.assign(FEEL, more); try { return fn(); } finally { Object.assign(FEEL, old); } };
const HELP = { 'запас у края': { late: 0, hang: 0 }, 'раннее касание': { early: 0 }, 'подхват': { lift: 0 }, 'подтягивание': { climb: .4 }, 'магнит': { pull: 0 }, 'край держит': { rim: 99 }, 'боковой край': { brink: 0 }, 'поворот к полу': { turn: 0 }, 'на мостик': { side: 0 }, 'после возврата': { fresh: 0 }, 'тонкое тело': { slim: .45, tuck: 0, grace: 1e-6 } };
const BARE = Object.assign({}, ...Object.values(HELP), { foot: .05, drift: 60 }), N = 600, t0 = performance.now(), cell = v => v.toFixed(0).padStart(9);

console.log(`Из 100 попыток с первого раза:\n${''.padEnd(24)}${Object.keys(PEOPLE).map(p => `${p.padStart(9)}  без помощи`).join('')}`); let bad = [];
for (const [name, place] of Object.entries(PLACES)) { const line = Object.values(PEOPLE).map(how => [rate(place, how, N), tuned(BARE, () => rate(place, how, N))]); console.log(name.padEnd(24) + line.map(([a, b]) => cell(a) + cell(b).padStart(12)).join('')); if (line[0][0] < 95) bad.push(`${name} ${line[0][0].toFixed(0)}`); }
console.log(`\nНеловкий человек, если убрать одну помощь:\n${''.padEnd(24)}${Object.keys(HELP).map(k => k.slice(0, 15).padStart(16)).join('')}`);
for (const [name, place] of Object.entries(PLACES)) { const full = rate(place, PEOPLE.неловкий, N / 2); console.log(name.padEnd(24) + Object.values(HELP).map(h => { const v = tuned(h, () => rate(place, PEOPLE.неловкий, N / 2)) - full; return (Math.abs(v) < 1.5 ? '·' : v.toFixed(0)).padStart(16); }).join('')); }
console.log(`\n${bad.length ? `НЕТ    у новичка меньше 95 из 100: ${bad.join(', ')}` : 'верно  новичок проходит каждое место не реже 95 раз из 100'}. ${((performance.now() - t0) / 1000).toFixed(0)} с`); process.exit(bad.length ? 1 : 0);
