// Проверка трассы на настоящем теле: node Games/kubarem/tools/course.test.mjs [сколько забегов]
// Отметки, каждый прыжок с запасом, ожидания, время забега, места, где застревают или проваливаются зря.
import { FEEL, makeHero, makeWorld, press, step } from '../public/sim.js';
import { makeCourse, safe } from '../public/course.js';
import { Camera } from '../public/camera.js';

const N = Number(process.argv[2]) || 160, DT = 1 / 60, began = performance.now();
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pct = v => `${(v * 100).toFixed(0)}%`, list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
const at = (all, q) => { const s = [...all].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
function dice(seed) { let a = seed * 2654435761 >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); f.in = (a, b) => a + (b - a) * f(); return f; }

const C0 = makeCourse(dice(1)), nameAt = z => C0.places.find(p => z >= p.z0 && z < p.z1)?.name ?? (z < 16 ? 'Старт' : 'за краем');
// Мир с упавшими воротами и герой, который уже стоит
function world(seed = 1, t = 0) {
  const c = makeCourse(dice(seed)), log = [], w = makeWorld(c, (what, o, v) => log.push([what, o, v])); c.gate.gone = true;
  if (t) { w.t = t; for (const b of w.bodies) if (b.move) b.move(t, b); } return { c, w, log };
}
const stand = (w, x, y, z) => { const o = makeHero(x, y, z, { man: true, seat: 0, done: null }); for (let i = 0; i < 6; i++) step(w, [o], DT); return o; };
// Пол под точкой: только то, что стоит на месте
const FLOOR = new Set(['floor', 'ditch', 'bridge', 'disc', 'step', 'finish', 'still']);
function under(c, x, z, all = false) {
  let y = null; for (const b of c.bodies) {
    if (!FLOOR.has(b.role) && !(all && b.role === 'ride')) continue; const dx = x - b.x, dz = z - b.z, cs = Math.cos(b.a || 0), sn = Math.sin(b.a || 0);
    if (b.r ? Math.hypot(dx, dz) <= b.r : Math.abs(dx * cs + dz * sn) <= b.hx && Math.abs(dz * cs - dx * sn) <= b.hz) y = Math.max(y ?? -99, b.y);
  } return y;
}

/* ---------- устройство ---------- */
{
  const roles = new Set(['floor', 'ditch', 'bridge', 'disc', 'step', 'hub', 'arm', 'guy', 'ride', 'still', 'ball', 'card', 'spring', 'gate', 'fence', 'finish']);
  check('у каждого тела есть id, role и place, id не повторяются', C0.bodies.every(b => b.id && roles.has(b.role) && b.place >= 0) && new Set(C0.bodies.map(b => b.id)).size === C0.bodies.length, `тел ${C0.bodies.length}`);
  check('мест восемь и разминка, старт на восьмерых, ворота, финиш', C0.places.length === 9 && C0.start.length === 8 && C0.gate.role === 'gate' && C0.finish.z < C0.end, C0.places.map(p => `${p.name} ${(p.z1 - p.z0).toFixed(0)}`).join(', '));
  check('отметки по порядку, каждая стоит на полу', C0.marks.every((m, i) => (!i || m.z > C0.marks[i - 1].z) && [m.x0, 0, m.x1].every(x => Math.abs((under(C0, x, m.z) ?? 99) - m.y) < .06)), `отметок ${C0.marks.length}`);
  let near = 99, where = ''; for (const m of C0.marks) for (const x of [m.x0, 0, m.x1]) { if (m.z > C0.finish.z) continue; let d = 0; while (d < 9 && under(C0, x, m.z + d) !== null) d += .1; if (d < near) { near = d; where = `${nameAt(m.z)}, z ${m.z.toFixed(0)}`; } }
  check('от любой отметки до ямы впереди не меньше 4 м', near >= 3.95, `ближе всего ${near.toFixed(1)} м: ${where}`);
  let far = 0; C0.marks.forEach((m, i) => { const n = C0.marks[i + 1]; if (n && n.z < C0.finish.z && m.z > 0) far = Math.max(far, n.z - m.z); });
  check('отметки не дальше 20 м друг от друга', far <= 20, `самый большой кусок ${far.toFixed(1)} м`);
  const loose = [...Array(300)].map((_, i) => makeCourse(dice(i + 5)).bodies.filter(b => b.card)); let run = 0; for (const all of loose) for (let i = 0; i < all.length; i += 5) { let k = 0; for (const b of all.slice(i, i + 5)) { k = b.card === 'firm' ? k + 1 : 0; run = Math.max(run, k); } }
  check('в каждой стене карт три лёгких, а две тяжёлых рядом не стоят', run === 1 && loose.every(all => all.length === 20 && all.filter(b => b.card === 'loose').length === 12));
}

/* ---------- прыжки ---------- */
// Бежит прямо и жмёт за d метров до края. Сколько миллисекунд подряд годится
function windowOf(z, y, goal, from = 5.6) {
  let best = 0, run = 0; for (let d = from - .8; d > -1.6; d -= .1) {
    const { w, log } = world(1), o = stand(w, 0, y, z - from); o.iz = 1; let hit = false, ok = false;
    for (let i = 0; i < 160; i++) { if (!hit && o.z >= z - d) { hit = true; press(o); } step(w, [o], DT); if (log.some(l => l[0] === 'fall')) break; if (goal(o)) { ok = true; break; } }
    run = ok ? run + .1 : 0; best = Math.max(best, run);
  } return best / FEEL.run * 1000;
}
{
  const out = []; let min = 9e9;
  for (const q of C0.way.filter(q => q.do === 'jump')) { const ms = windowOf(q.z, 0, o => o.on && o.z > q.z + q.gap + .5); min = Math.min(min, ms); out.push(`${q.gap} м: ${ms.toFixed(0)} мс`); }
  check('каждую яму берёт прыжок, нажатый в окне не уже 450 мс', min >= 450, out.join(', '));
  const up = C0.way.filter(q => q.do === 'up').map((q, i) => windowOf(q.z, i * q.rise, o => o.on && o.y > (i + .9) * q.rise, 4));
  check('каждую ступень берёт прыжок в окне не уже 300 мс', Math.min(...up) >= 300, up.map(v => `${v.toFixed(0)} мс`).join(', '));
}

/* ---------- блошки ---------- */
{
  const s = C0.bodies.find(b => b.role === 'spring' && b.place), f = C0.way.find(q => q.do === 'fly'); let low = 99, strong = 99, fell = 0, max = 0;
  for (const early of [null, 4, 2, 1, .5, 0]) for (const x of [-6, -3, 0, 3, 6]) for (const back of [1, 0]) {
    const { w, log } = world(1), o = stand(w, x, s.y - .12, s.z - 6); o.iz = 1; let hit = false, high = 0;
    for (let i = 0; i < 260; i++) { if (o.z > s.z && !back) o.iz = 0; if (early !== null && !hit && o.z > f.z - early) { hit = true; press(o); } step(w, [o], DT); high = Math.max(high, o.y); if (o.on && o.z > f.to) break; if (log.some(l => l[0] === 'fall')) { fell++; break; } }
    const kind = log.find(l => l[0] === 'spring')?.[2]; if (kind === 'strong') strong = Math.min(strong, o.z - f.to); else low = Math.min(low, o.z - f.to); max = Math.max(max, high);
  }
  check('с последней блошки долетают все: и без нажатия, и отпустив палец', !fell && low > 1, `не нажал: за край на ${low.toFixed(1)} м, нажал: на ${strong.toFixed(1)} м, вершина ${(max - s.y).toFixed(1)} м, упали ${fell}`);
  const { c, w, log } = world(1); c.gate.gone = false; const p = c.bodies.find(b => b.role === 'spring' && !b.place); let top = 0, out = 0;
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, o = stand(w, clamp(p.x - Math.sin(a) * 2.6, -6, 6), 0, p.z - Math.cos(a) * 2.6); o.ix = Math.sin(a); o.iz = Math.cos(a); for (let i = 0; i < 180; i++) { if (i === 20 || i === 50) press(o); step(w, [o], DT); top = Math.max(top, o.y); } if (Math.abs(o.x) > 6.6 || o.z > 0 || o.z < -20.1 || o.y < -1) out++; }
  check('с блошки разминки за ворота и за борт не улететь', !out && !log.some(l => l[0] === 'fall'), `вершина ${top.toFixed(1)} м, улетели ${out} из 24`); check('взлетает не выше 7 м, иначе уйдёт под верх экрана', top < 7);
}

/* ---------- разминка: восемь бешеных пальцев минуту ---------- */
{
  const { c, w, log } = world(3); c.gate.gone = false; const r = dice(9), all = c.start.map((s, i) => makeHero(s.x, s.y, s.z, { man: i < 4, seat: i, done: null })); let out = 0;
  for (let i = 0; i < 60 * 45; i++) { for (const o of all) { if (r() < .03) { const a = r() * 7; o.ix = Math.sin(a); o.iz = Math.cos(a) + .4; } if (r() < .04) press(o); } step(w, all, DT); for (const o of all) if (o.z > .6 || o.z < -20.4 || Math.abs(o.x) > W0(c) + .3 || o.y < -1.2) out++; }
  check('в разминке упасть и убежать негде', !out && !log.some(l => l[0] === 'fall'), `кадров снаружи ${out}, падений ${log.filter(l => l[0] === 'fall').length}`);
}
function W0(c) { return c.places[0].hx; }

/* ---------- из разминки к воротам: палец только вперёд, без прыжка ---------- */
{
  const { c, w } = world(3); c.gate.gone = false; const slow = []; for (const s of [...c.start, { x: 4.2, z: -18 }, { x: -6.1, z: -18 }]) { const o = stand(w, s.x, 0, s.z); o.iz = 1; let t = 0; while (t < 9 && o.z < -.8) { step(w, [o], DT); t += DT; } if (o.z < -.8) slow.push(`x ${s.x} встал на z ${o.z.toFixed(1)}`); }
  check('через канаву и кубик к воротам добегают и без прыжка', !slow.length, slow.join(', ') || 'все десять дорожек');
}

/* ---------- палец всё время вперёд, прыжка нет: где падают просто от бега ---------- */
{
  const falls = {}, stuck = {}; for (let k = 0; k < 27; k++) {
    const { c, w, log } = world(2, k * .37), o = stand(w, -6.2 + k * .477, 0, 2); o.iz = 1; let last = 0; for (const b of c.bodies) if (b.card) b.gone = true;
    // только ровные места: где прыгать не надо, оттуда и упасть нельзя. Поэтому ямы, шашки и ступени перелетает по воздуху
    for (let i = 0; i < 60 * 110 && o.z < c.finish.z; i++) {
      const q = c.way.find(q => ['jump', 'ride', 'up'].includes(q.do) && o.z > q.z - .9 && o.z < q.z);
      if (q && o.on) { const z = q.do === 'ride' ? q.to + 1.2 : q.z + (q.gap ?? 0) + 1.2; const y = under(c, 0, z) ?? 0; o.z = z; o.y = o.level = y; for (const [n, b] of c.marks.entries()) if (b.z <= z) o.mark = n; }
      const was = o.falls; step(w, [o], DT); if (o.falls > was) { const n = nameAt(c.marks[o.mark].z + 2); falls[n] = (falls[n] ?? 0) + 1; }
      if (i % 60 === 0) { if (o.z - last < .6) stuck[nameAt(o.z)] = (stuck[nameAt(o.z)] ?? 0) + 1; last = o.z; }
    }
  }
  const flat = Object.entries(falls).filter(([n]) => !['Вертушки', 'Лото'].includes(n)); // там сбивают, так и задумано
  check('на ровном просто бегом не упасть с любой дорожки', !flat.length, `падений без сбивания ${flat.length ? list(Object.fromEntries(flat)) : 'нет'}; сбили: ${list(falls) || 'никого'}`);
  console.log(`   стояли на месте, секунд на 27 бегунов: ${list(stuck) || 'нигде'}`);
}

/* ---------- придуманный человек бежит всю трассу ---------- */
// lag: опоздание глаз и пальца, spread: разброс нажатия, err: ошибка стика в градусах, every: как часто поправляет, miss: забыл прыгнуть, plan: насколько вперёд считает движение, react: сколько соображает, приземлившись на шашку
const SURE = { lag: [.1, .16], spread: .05, err: 6, every: [.12, .2], miss: .01, plan: 1, side: .1, react: [.12, .2] }, NOVICE = { lag: [.18, .3], spread: .1, err: 13, every: [.25, .45], miss: .07, plan: .4, side: .5, react: [.25, .4] };
export function runner(c, how, r) {
  const by = new Map(c.bodies.map(b => [b.id, b])), P = { x: 0, y: 0, z: 0, a: 0 }, known = new Set(), lag = r.in(...how.lag), seen = [];
  const pos = (b, t) => { P.x = b.x; P.y = b.y; P.z = b.z; P.a = b.a; b.move?.(t, P); return P; };
  let next = 0, want = [0, 1], stick = [0, 1], lead = {}, taps = 0, again = 0, still = 0, lz = -9;
  return { get taps() { return taps; }, know: b => known.add(b), tick(w, o) {
    seen.push([o.x, o.y, o.z, !!o.on, w.t]); while (seen.length > 1 && seen[1][4] <= w.t - lag) seen.shift(); const [x, y, z, on] = seen[0], t = w.t, tap = () => { press(o); taps++; };
    if (o.out > 0 || o.roll > 0) { lead = {}; stick = [0, 0]; o.ix = o.iz = 0; next = 0; return; }
    // Место, которое сейчас решает: первое, что ещё не позади
    const end = q => q.do === 'arm' ? q.z + q.r : q.do === 'jump' ? q.z + q.gap : q.do === 'ride' || q.do === 'fly' ? q.to : q.z + .5, i = c.way.findIndex(q => end(q) > z - .1), q = c.way[i]; let tx = clamp(x, -4.5, 4.5), slow = 1, aim = 4;
    const key = i, d = q ? q.z - z : 99, L = lead[key] ??= { d: clamp(.8 + r.gauss() * how.spread * FEEL.run, -.2, 2.6), miss: r() < how.miss, side: r() < how.side ? -1 : 1, off: r.gauss() * .5 };
    const soon = Math.max(.05, d / FEEL.run) * how.plan; // на сколько вперёд считает, где будет едущее
    if (q) {
      if (q.do === 'jump') { if (!L.done && !L.miss && o.on && o.z >= q.z - L.d && o.z < q.z + 1) { L.done = true; tap(); } if (L.miss && z > q.z - .2) L.miss = false; }
      else if (q.do === 'up') { if (!L.done && o.on && o.z >= q.z - Math.max(.5, L.d + .5)) { L.done = true; tap(); } }
      else if (q.do === 'card') { const free = q.ids.map(id => by.get(id)).filter(b => !known.has(b)); const best = free.sort((a, b) => (a.gone ? -9 : 0) - (b.gone ? -9 : 0) + Math.abs(a.x - x - L.off) - Math.abs(b.x - x - L.off))[0]; if (best) tx = best.x; aim = Math.max(1.2, d); }
      else if (q.do === 'arm') {
        const arm = by.get(q.id), hx = q.easy * L.side; tx = z > q.z + 2.5 ? 0 : hx * 3; aim = z > q.z + 2.5 ? Math.max(1.5, q.z + q.r - z + 2) : 3;
        if (on) for (let s = .02; s < .34; s += .04) { const p = pos(arm, t - lag + s), cs = Math.cos(p.a), sn = Math.sin(p.a), rx = x + want[0] * FEEL.run * s, rz = z + want[1] * FEEL.run * s - q.z, along = rx * cs + rz * sn, off = Math.abs(rz * cs - rx * sn); if (Math.abs(along) < 6.2 && off < .75) { if (t > again && r() > how.miss) { again = t + .5; tap(); } else if (t > again) again = t + .4; break; } }
      }
      else if (q.do === 'slip') { const men = q.ids.map(id => ({ x: pos(by.get(id), t - lag + soon).x })).map(m => m.x).sort((a, b) => a - b), gaps = []; const edge = 7; let was = -edge - .6; for (const m of [...men, edge + .6]) { if (m - was > 2.3) gaps.push((m + was) / 2); was = m; } tx = gaps.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? x; aim = Math.max(1.2, d); if (z > q.z) tx = x; }
      else if (q.do === 'ride') {
        const rides = q.ids.map(id => by.get(id)).map(b => ({ b, x: pos(b, t - lag + clamp(soon, 0, .8)).x })), best = rides.sort((a, b) => Math.abs(a.x - x) + (a.b.r < 2 ? 1.5 : 0) - Math.abs(b.x - x) - (b.b.r < 2 ? 1.5 : 0))[0], r0 = best.b.r, front = q.z, off = Math.abs(best.x - x);
        if (z < front) { tx = best.x; aim = Math.max(.8, d); if (d < 1.4 && off > r0 * .7 && !L.done) slow = .25; if (!L.done && o.on && q.z - o.z < L.d && off < r0 * .85) { L.done = true; tap(); } }
        else { const b = q.ids.includes(o.on?.id) ? o.on : null, rim = b && b.z + Math.sqrt(Math.max(0, b.r ** 2 - (o.x - b.x) ** 2)); if (b) L.sat ??= t + r.in(...how.react); tx = b ? x : best.x; aim = 3; if (b && !L.two && t > L.sat && o.z > rim - clamp(L.d, .1, 1.6)) { L.two = true; tap(); } }
      }
      else if (q.do === 'ball') { const b = pos(by.get(q.id), t - lag + soon), fx = (q.free[0] + q.free[1]) / 2; tx = L.side < 0 && Math.abs(b.x - x) > 2.4 ? x : fx; aim = Math.max(1.4, d); }
      else if (q.do === 'fly') { if (!L.done && r() > .4 && d < 1) tap(); L.done = true; tx = clamp(x, -4, 4); }
    }
    if (t >= next) { next = t + r.in(...how.every); const a = Math.atan2(tx - x, aim) + r.gauss() * how.err * Math.PI / 180; want = [Math.sin(a), Math.cos(a)]; }
    const k = 1 - Math.exp(-DT / .035); stick[0] += (want[0] * slow - stick[0]) * k; stick[1] += (want[1] * slow - stick[1]) * k; o.ix = stick[0]; o.iz = stick[1];
    // Упёрся и стоит: жмёт ещё раз
    if (o.z > lz + .3 || o.z < lz - 1) { lz = o.z; still = 0; } else if ((still += DT) > .7) { still = .2; tap(); }
  } };
}
function race(how, seed) {
  const { c, w, log } = world(seed, 12 + seed % 17 * .7), r = dice(seed * 31 + 7), o = stand(w, c.start[seed % 4].x, 0, 1), me = runner(c, how, r), falls = {}, knocks = {}, waits = {}, split = []; let t = 0, stay = 0, far = 1, idle = 0, longest = 0;
  for (; t < 200 && o.z < c.finish.z; t += DT) {
    log.length = 0; me.tick(w, o); step(w, [o], DT);
    for (const [what, , v] of log) { const n = nameAt(what === 'fall' ? c.marks[o.mark].z + 3 : o.z); if (what === 'fall') falls[n] = (falls[n] ?? 0) + 1; if (what === 'knock') knocks[n] = (knocks[n] ?? 0) + 1; if (what === 'wall') me.know(v); }
    if (o.z > far + .3) { far = o.z; idle = 0; } else longest = Math.max(longest, idle += DT);
    const slow = Math.hypot(o.vx, o.vz) < 1 && o.on && o.roll <= 0; stay = slow ? stay + DT : 0; if (stay > .5) { const n = nameAt(o.z); waits[n] = Math.max(waits[n] ?? 0, stay); }
    const p = c.places.findIndex(p => o.z < p.z1); if (p > 0) split[p] = (split[p] ?? 0) + DT;
  }
  return { t, falls, knocks, waits, split, longest, taps: me.taps, z: o.z };
}
for (const [title, how, lo, hi] of [['уверенный', SURE, 45, 70], ['новичок', NOVICE, 45, 100]]) {
  const all = [...Array(N)].map((_, i) => race(how, i + 1)), times = all.map(a => a.t), sum = k => { const s = {}; for (const a of all) for (const [n, v] of Object.entries(a[k])) s[n] = (s[n] ?? 0) + v; for (const n in s) s[n] = Math.round(s[n] / N * 100) / 100; return s; }, count = k => all.reduce((s, a) => s + Object.values(a[k]).reduce((p, v) => p + v, 0), 0) / N;
  check(`${title} бежит от ${lo} до ${hi} секунд`, at(times, .1) >= lo - 1 && at(times, .9) <= hi, `середина ${at(times, .5).toFixed(0)} с, девять из десяти от ${at(times, .05).toFixed(0)} до ${at(times, .95).toFixed(0)} с, прыжков ${(all.reduce((s, a) => s + a.taps, 0) / N).toFixed(0)}`);
  console.log(`   падений за забег ${count('falls').toFixed(1)}: ${list(sum('falls')) || 'нет'}\n   сбивали ${count('knocks').toFixed(1)}: ${list(sum('knocks')) || 'нет'}\n   по местам, с: ${C0.places.slice(1).map((p, i) => `${p.name} ${(all.reduce((s, a) => s + (a.split[i + 1] ?? 0), 0) / N).toFixed(1)}`).join(', ')}`);
  const wait = {}; for (const a of all) for (const [n, v] of Object.entries(a.waits)) (wait[n] ??= []).push(v); const worst = Object.entries(wait).map(([n, v]) => [n, at(v, .95)]).sort((a, b) => b[1] - a[1])[0];
  check(`${title} нигде не стоит дольше полутора секунд`, !worst || worst[1] <= 1.5, worst ? `дольше всего ${worst[0]}: ${worst[1].toFixed(1)} с, стоял хоть где-то ${pct(all.filter(a => Object.keys(a.waits).length).length / N)}` : 'не стоял');
  const lost = all.filter(a => a.longest > 9 || a.t >= 200); check(`${title} нигде не застревает`, !lost.length, lost.length ? `застряли ${lost.length} из ${N}: ${[...new Set(lost.map(a => nameAt(a.z)))].join(', ')}` : `дольше всего без продвижения ${Math.max(...all.map(a => a.longest)).toFixed(1)} с`);
}

/* ---------- восемь вместе: толпа не должна застрять ---------- */
{
  const ends = [], falls = []; let stuck = 0; for (let s = 1; s <= Math.max(6, N / 12); s++) {
    const { c, w } = world(s, 10 + s), r = dice(s * 77), all = c.start.map((p, i) => stand(w, p.x, 0, 1 + (i % 2) * -.6)), men = all.map((o, i) => { o.man = i < 3; return runner(c, i < 2 ? NOVICE : SURE, dice(s * 100 + i)); }); w.say = (what, o, v) => { if (what === 'wall') men[all.indexOf(o)].know(v); };
    for (let t = 0; t < 150 && all.some(o => o.done === null); t += DT) { all.forEach((o, i) => { if (o.done !== null) { o.ix = 0; o.iz = o.z < c.finish.z + 6 ? .5 : 0; return; } men[i].tick(w, o); if (o.z >= c.finish.z) { o.done = t; ends.push(t); falls.push(o.falls); } }); step(w, all, DT); } stuck += all.filter(o => o.done === null).length;
  }
  check('восемь вместе добегают все', !stuck && Math.max(...ends) < 110, `первый в среднем за ${at(ends, .05).toFixed(0)} с, последний за ${Math.max(...ends).toFixed(0)} с, падений на каждого ${(falls.reduce((a, b) => a + b, 0) / falls.length).toFixed(1)}, не добежали ${stuck}`);
}

/* ---------- камера: видно ли опасное заранее ---------- */
{
  const { c, w } = world(1, 5), o = stand(w, .8, 0, 2), me = runner(c, SURE, dice(3)), cam = new Camera({ from: c.start[0].z + 3, to: c.finish.z + 3 }), first = {}, came = {}, man = () => [{ x: o.x, z: o.z, floor: o.level }]; cam.jump(man(), 16 / 9);
  for (let t = 0; t < 90 && o.z < c.finish.z; t += DT) {
    me.tick(w, o); step(w, [o], DT); cam.step(DT, man(), 16 / 9);
    c.way.forEach((q, i) => { const z = q.z - (q.r ?? 0), y = q.do === 'ball' ? 1.2 : o.level + (q.do === 'up' ? q.rise : 0), p = cam.at(0, y, z); if (first[i] === undefined && p.row > .02) first[i] = t; if (came[i] === undefined && o.z > z - .5) came[i] = t; });
  }
  const seen = c.way.map((q, i) => ({ q, ahead: came[i] - first[i] })).filter(s => s.ahead > 0 && first[c.way.indexOf(s.q)] > .1), least = seen.sort((a, b) => a.ahead - b.ahead)[0];
  check('опасное видно хотя бы за 1,6 с до него', least.ahead >= 1.6, `меньше всего ${least.ahead.toFixed(1)} с: ${nameAt(least.q.z)}, z ${least.q.z.toFixed(0)}`);
}

/* ---------- куда высыпает стаканчик ---------- */
{
  const { c, w, log } = world(4, 30), spots = []; for (let z = 0; z < c.finish.z; z += 1) { const s = safe(c, z, z + 14); if (s) spots.push(s); }
  let gap = 0; for (let z = 1, last = 1; z < c.finish.z; z += .2) { if (safe(c, z, z + .1)) last = z; gap = Math.max(gap, z - last); }
  const uniq = [...new Map(spots.map(s => [s.z.toFixed(2), s])).values()].sort((a, b) => a.z - b.z), hurt = [];
  for (let k = 0; k < 6; k++) { // не все сразу, а то соседи толкают друг друга
    const part = uniq.filter((s, i) => i % 6 === k), all = part.map(s => stand(w, s.x, s.y, s.z)); log.length = 0; for (let i = 0; i < 60 * 8; i++) step(w, all, DT);
    all.forEach((o, i) => { if (Math.hypot(o.x - part[i].x, o.z - part[i].z) > .3 || o.falls || log.some(l => l[1] === o && l[0] === 'knock')) hurt.push(`${nameAt(part[i].z)} z ${part[i].z.toFixed(0)}`); });
  }
  check('стаканчик высыпает только туда, где ничего не заденет', !hurt.length, `мест ${uniq.length}, задело ${hurt.join(', ') || 'нигде'}`);
  check('спокойные места не дальше 16 м друг от друга', gap <= 16, `самый большой кусок без них ${gap.toFixed(1)} м`);
}
console.log(`${bad ? `Не так: ${bad}` : 'Всё верно'}. Заняло ${((performance.now() - began) / 1000).toFixed(0)} с`); process.exitCode = bad ? 1 : 0;
