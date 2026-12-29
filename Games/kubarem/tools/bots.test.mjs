// Проверка ботов на настоящих sim.js и course.js: сотни забегов без экрана. node Games/kubarem/tools/bots.test.mjs [забегов на строку, обычно 50]
// Человек здесь придуманный, его точность догадка. Второе мнение даёт chelovek.mjs скептика.
import { performance } from 'node:perf_hooks'; import path from 'node:path';
import { FEEL, ball, box, disc, makeHero, makeWorld, press, put, step } from '../public/sim.js';
import { makeCourse } from '../public/course.js';
import { Crowd, read } from '../public/bots.js';
import { Race } from '../public/race.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const dice = seed => { let a = seed * 2654435761 >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); f.in = (a, b) => a + (b - a) * f(); return f; };

/* ---------- один забег ---------- */
// С людьми играет настоящий race.js: правила, камера, стаканчики. Одни боты бегут без него: по правилам забег без людей сразу кончается
export function race({ men = [], seed = 1, limit = 200, fps = 60, warm = 8, make = makeCourse, each = null } = {}) {
  const out = { fell: {}, hurt: {}, frames: 0, near: 0, few: 0, cover: 0, touch: 0, row: 0, cost: 0, calls: 0, cups: 0 }, random = dice(seed), dt = 1 / fps; let clock = 0, course = null;
  const say = (what, o) => { if (what === 'grab') out.cups++; if (course?.gate.gone && o && !o.man && (what === 'fall' || what === 'knock')) { const m = what === 'fall' ? out.fell : out.hurt, n = course.places.find(p => o.z < p.z1)?.name ?? '?'; m[n] = (m[n] ?? 0) + 1; } };
  const R = men.length ? new Race(men.map((_, i) => `p${i}`), { random, say }) : null; course = R?.course ?? make(random);
  const w = R?.world ?? makeWorld(course, say), heroes = R?.heroes ?? course.start.map((q, i) => makeHero(q.x, q.y, q.z, { seat: i, man: false, done: null })), crowd = R?.crowd ?? new Crowd(course, seed), heads = men.map((k, i) => new Human(k, seed * 17 + i, course, () => R.press(`p${i}`)));
  const think = crowd.step; crowd.step = function (...a) { const from = performance.now(); think.apply(this, a); out.cost += performance.now() - from; out.calls++; }; Object.assign(out, { course, heroes, crowd, R }); let gone = false;
  for (let i = 0; i < limit * fps && !heroes.every(o => o.done !== null); i++) {
    if (!R && w.t >= warm) course.gate.gone = true; if (course.gate.gone) { if (!gone) { gone = true; out.gateAt = heroes.filter(h => !h.man).map(h => h.z); } clock += dt; }
    each?.({ heroes, w, crowd, clock, course, R });
    if (R && !R.m.over) { heads.forEach((b, j) => { const o = heroes[j]; if (!o.man) return; if (o.done !== null) { o.ix = 0; o.iz = o.z < course.finish.z + 2 ? 1 : 0; } else b.think(o, w, dt, gone); Object.assign(R.sticks[j], { x: o.ix, up: o.iz, heard: R.m.now, touch: true }); }); R.step(dt); }
    else { crowd.step(dt, w, heroes); step(w, heroes, dt); for (const o of heroes) if (o.done === null && o.z >= course.finish.z && !(o.out > 0)) o.done = clock; }
    const run = heroes.filter(o => o.man && o.done === null && !o.held), bots = heroes.filter(o => !o.man && !(o.out > 0)); if (!R || R.m.over || !run.length || clock < 2) continue;
    const spot = bots.map(b => ({ b, p: R.cam.at(b.x, b.y + .5, b.z) })), near = spot.filter(({ p }) => p.x > .02 && p.x < .98 && p.row > .02 && p.row < 1.02).length; out.frames++; out.near += near; if (near < 2) out.few++;
    for (const m of run) { if (m.out > 0) continue; const q = R.cam.at(m.x, m.y + .5, m.z); if (spot.some(({ b, p }) => b.z < m.z && Math.abs(p.x - q.x) * 16 / 9 < .55 * p.size && Math.abs(p.row - q.row) < .75 * p.size)) out.cover += 1 / run.length; if (bots.some(b => Math.hypot(b.x - m.x, b.z - m.z) < .9 && Math.abs(b.y - m.y) < .8)) out.touch += dt / run.length; }
    const z = bots.filter(b => b.done === null).map(b => b.z).sort((a, b) => a - b); if (z.some((v, k) => z[k + 3] - v < .5)) out.row++;
  }
  const order = [...heroes].sort((a, b) => (a.done ?? 1e6 - a.z) - (b.done ?? 1e6 - b.z)); out.place = heroes.map(o => order.indexOf(o) + 1); out.time = heroes.map(o => o.done); out.clock = clock; return out;
}

/* ---------- придуманный человек ---------- */
// skill 0: телефон в руках впервые, 1: освоился. Себя предвидит с ошибкой, чужое видит с опозданием, ведёт криво
class Human {
  constructor(skill, seed, course, push) {
    const r = this.r = dice(seed); Object.assign(this, { skill, push, places: read(course).places, lag: mix(.2, .11, skill), spread: mix(.1, .035, skill), err: mix(14, 4, skill) * Math.PI / 180, every: mix(.28, .16, skill), blind: mix(.35, .06, skill), doubt: mix(.55, .05, skill), late: mix(.5, .25, skill) + r() * .2, plans: new Map(), fail: [], known: new Set(), next: 0, want: [0, 0], stick: [0, 0], n: 0, t: 0, far: -99, since: 0, rest: 0, down: false });
  }
  plan(p, o, w) {
    if (this.plans.has(p.i)) return this.plans.get(p.i); const { r, skill } = this, learn = 1 / (1 + (this.fail[p.i] ?? 0) * 1.2), some = p.lanes.filter(l => !(l.card && this.known.has(l.card)) && l.half > .6);
    const cost = l => Math.max(0, Math.abs((l.mid ? l.mid(w.t) : l.x) - o.x) - (l.half - .6)) + r() * 1.5 - (l.card?.gone ? 4 : 0) - (l.easy ? 2.5 * skill : 0) + (l.raft && !l.mid ? 1 - skill : 0) + (l.bridge ? mix(1, 2.5, skill) : 0), lane = (some.length ? some : p.lanes).map(l => [cost(l), l]).sort((a, b) => a[0] - b[0])[0][1];
    const L = { p, lane, slip: r.gauss() * this.spread * FEEL.run, blind: r() < this.blind * learn, muse: r() < this.doubt * learn ? r.in(.2, 1) : 0, since: 0, go: false, jumped: 0, hop: 0, stuck: 0 }; this.plans.set(p.i, L); return L;
  }
  think(o, w, dt, go) {
    const { r, places: P } = this; this.t += dt; o.ix = o.iz = 0;
    if (!go) { if (this.t > 1) { o.iz = o.z < -1.5 ? .8 : 0; if (o.on && (Math.abs(o.z + 6.9) < .2 || o.y < -.3 || r() < dt)) this.push(); } return; }
    if ((this.late -= dt) > 0) return; if (o.roll > 0 || o.out > 0) { if (!this.down) { this.down = true; this.fail[this.n] = (this.fail[this.n] ?? 0) + 1; this.plans.clear(); this.far = -99; this.rest = mix(.45, .2, this.skill); } return; } this.down = false; if ((this.rest -= dt) > 0) return;
    while (this.n > 0 && o.z < P[this.n - 1].z1) this.n--; while (P[this.n] && o.z >= P[this.n].z1) this.n++; const p = P[this.n], A = p && p.z0 - o.z < 9 ? this.plan(p, o, w) : null; let to = { x: o.x * .8, z: o.z + 5 }, stop = false;
    if (A) {
      const l = A.lane, b = l.raft, c = l.mid ? l.mid(w.t - this.lag * .5) : l.x, room = Math.max(0, l.half - .8); to = p.turn && o.z > p.z + 1 ? { x: o.x * .3, z: o.z + 5 } : { x: clamp(o.x, c - room, c + room), z: o.z + Math.max(1.2, p.z0 - o.z) };
      if (l.card && !l.card.gone && Math.abs(o.z - p.z) < .75 && Math.abs(o.x - l.card.x) < l.card.hx && (A.stuck += dt) > .25) { this.known.add(l.card); this.plans.delete(p.i); }
      if (!A.go && o.z > p.stop - .8 && o.z < p.z0) {
        A.since ||= this.t; const stood = this.t - A.since; if (stood < A.muse) stop = true; else if (b && l.mid && stood < 5 && !A.blind) { const x = l.mid(w.t + .4); if (Math.abs(x - o.x) > l.half - .5) { stop = true; to = { x, z: o.z }; } }
        else if (p.do === 'ball' && !l.easy && stood < 5 && !A.blind) stop = p.bad.some(b => { const q = { x: b.x, y: b.y, z: b.z }; b.move?.(w.t + (p.z - o.z) / FEEL.run, q); return Math.abs(q.x - o.x) < b.r + .6; }); if (!stop) A.go = true;
      }
      if (o.on && !A.jumped) {
        const hit = () => { this.push(); A.jumped = this.t; A.slip = r.gauss() * this.spread * FEEL.run; };
        if (b && o.on === b) { const q = o.x - b.x, end = b.z + (b.r ? Math.sqrt(Math.max(0, b.r ** 2 - q * q)) : b.hz); A.stood ??= this.t + (l.half < 2 ? .25 : 0) + (1 - this.skill) * r.in(.1, .5); if (this.t < A.stood) { stop = true; to = o; } else { to = { x: b.x + q * .4, z: o.z + 4 }; if (o.z > end - .7 + A.slip * .6) hit(); } }
        else if (!stop && (l.gap !== undefined || b && o.z < b.z - .5) && o.z >= p.z - (l.rise > .35 ? 2.4 : 1) + A.slip) hit();
        else if (p.fly && p.z0 - o.z < 1.6 && r() < mix(2, 6, this.skill) * dt) hit();
      } else if (o.on && this.t - A.jumped > .5) A.jumped = 0;
      if (p.do === 'arm' && o.on && !A.blind && this.t > A.hop) for (const b of p.bad) { const q = { x: b.x, y: b.y, z: b.z, a: b.a }, look = mix(.22, .3, this.skill) + A.slip / FEEL.run; b.move?.(w.t + look, q); const x = o.x + o.vx * look - q.x, z = o.z + o.vz * look - q.z, c = Math.cos(q.a), s = Math.sin(q.a); if (Math.abs(z * c - x * s) < .8 && Math.abs(x * c + z * s) < b.hx) { this.push(); A.hop = this.t + .9; A.slip = r.gauss() * this.spread * FEEL.run; A.blind = r() < this.blind * .7; } }
    }
    if (this.t >= this.next) { this.next = this.t + this.every * r.in(.8, 1.2); const a = Math.atan2(to.x - o.x, Math.max(.4, to.z - o.z)) + r.gauss() * this.err; this.want = !stop ? [Math.sin(a), Math.cos(a)] : Math.abs(to.x - o.x) < .5 ? [0, 0] : [Math.sign(to.x - o.x) * .9, 0]; }
    const raft = A?.lane.raft; if (raft && !o.on && A.jumped && o.z > raft.z - 1.1 && o.z < raft.z + A.lane.half && (A.lane.half < 2 || this.skill < .6)) this.want = [this.want[0] * .5, 0]; // над шашкой отпускает стик заранее
    if (stop && !raft && o.z > p.z0 - .5) this.want[1] = Math.min(this.want[1], 0); const k = 1 - Math.exp(-dt / .035); for (const i of [0, 1]) this.stick[i] += (this.want[i] - this.stick[i]) * k; [o.ix, o.iz] = this.stick;
    if (o.z > this.far + .4) { this.far = o.z; this.since = 0; } else if (!stop && (this.since += dt) > .8) { this.since = .2; this.push(); this.want = [r.in(-1, 1), .4]; this.next = this.t + .35; } // упёрся: жмёт и сворачивает
  }
}

/* ---------- случайная трасса: те же подсказки, другие числа ---------- */
// high: доля стрелок, поднятых так, что бегом под ними можно, а в прыжке сбивает
export function strange(r, high = .3) {
  const C = { bodies: [], marks: [], start: [], places: [], way: [], calm: [], toys: [] }, W = 6; let z = 14, y = 0, n = 0; const add = (b, role) => { b.id = `${role}${C.bodies.length}`; b.role = role; b.place = n; C.bodies.push(b); return b; }, floor = (x0, x1, a, b, role = 'floor') => add(box((x0 + x1) / 2, y, (a + b) / 2, x1 - x0, b - a, { h: 1.6 }), role), mark = z => C.marks.push({ z, y, x0: -4.5, x1: 4.5, place: n }), way = (what, z, more) => C.way.push({ do: what, z, place: n, ...more }), wave = (x, a, T, f) => (t, p) => { p.x = x + a * Math.sin(6.283 * (t / T + f)); }, flat = l => { floor(-W, W, z, z + l); mark(z + 1.2); z += l; }, any = l => l[Math.floor(r() * l.length)];
  const kinds = {
    jump() { const gap = r.in(1.4, 3.4), b = r() < .4 ? r.in(-5, 2) : null; way('jump', z, { gap, bridge: b === null ? undefined : [b, b + r.in(2, 3)] }); if (b !== null) floor(b, b + 2, z - .4, z + gap + .4, 'bridge'); z += gap; flat(r.in(7, 11)); },
    card() { floor(-W, W, z, z + 10); const k = 3 + Math.floor(r() * 4), s = 12.6 / k, loose = Math.floor(r() * k), ids = Array.from({ length: k }, (_, i) => add(box((i - (k - 1) / 2) * s, y + 2.8, z + 5, s - .1, .24, { h: 2.8, card: i === loose || r() < .2 ? 'loose' : 'firm' }), 'card').id); way('card', z + 5, { ids }); mark(z + 1); mark(z + 6.6); z += 10; },
    arm() { const R = r.in(5, 7.5), c = z + R - .6, a = r() * 6, w = r.in(1, 1.9) * any([1, -1]); add(disc(0, y + .04, c, R, { h: .8 }), 'disc'); add(disc(0, y + 1.3, c, .8, { h: 1.3 }), 'hub'); const bar = a => add(box(0, y + .65 + (r() < high ? r.in(1.05, 1.45) : 0), c, 2 * R - 1.2, .5, { h: .5, hit: true, a, move: (t, p) => { p.a = a + w * t; } }), 'arm'), one = bar(a); if (r() < .4) bar(a + 1.57); way('arm', c, { r: R, id: one.id, easy: Math.sign(w) }); z = c + R - .6; flat(7); },
    slip() { const s = z + r.in(4, 6), k = 2 + Math.floor(r() * 3), step = r.in(3, 4), a = r.in(0, 1.6), T = r.in(3, 5), ids = Array.from({ length: k }, (_, i) => add(box((i - (k - 1) / 2) * step, y + 1.2, s, 1.2, .7, { h: 1.2, move: a > .3 ? wave((i - (k - 1) / 2) * step, a, T, r() < 2 ? .1 : 0) : null }), 'guy').id); way('slip', s, { ids }); floor(-W, W, z, s + 5); mark(z + 1); mark(s + 2); z = s + 5; },
    ride() { const pit = r.in(7.5, 11), k = 1 + Math.floor(r() * 2), ids = Array.from({ length: k }, (_, i) => { const x = k === 1 ? r.in(-3, 3) : i ? 3.4 : -3.4, half = Math.min(3, pit / 2 - 1.4), a = r.in(0, 1.6), m = wave(x, a, r.in(4, 6), r()); return add(r() < .5 ? disc(x, y, z + pit / 2, half, { h: .6, move: m }) : box(x, y, z + pit / 2, 2 * half, 2 * half, { h: .6, move: m }), 'ride').id; }); way('ride', z, { to: z + pit, ids }); z += pit; flat(8); },
    ball() { const s = any([1, -1]), x = s * r.in(2.6, 3.4), a = r.in(2.6, 3.6), T = r.in(2.4, 3.4), q = r.in(.8, 1.05), c = z + 4.5, b = add(ball(x, y + 1.2, c, q, { move: wave(x, -s * a, T, r()) }), 'ball'), edge = Math.abs(x) - a - q - .55; way('ball', c, { id: b.id, free: s > 0 ? [-W, edge] : [-edge, W] }); floor(-W, W, z, c + 4); mark(z + .8); mark(c + 3); z = c + 4; },
    up() { const rise = r.in(.5, 1.5); way('up', z, { rise }); y += rise; flat(r.in(5, 8)); },
    turn() { way('novoe', z + 2); flat(6); }, // слово, которого бот не знает
  };
  floor(-W, W, -20, 14); mark(1); C.start = [.8, -.8, 2.4, -2.4, 4, -4, 5.4, -5.4].map(x => ({ x, y: 0, z: -4 })); C.gate = add(box(0, 3.6, .15, 13, .3, { h: 3.6 }), 'gate');
  for (n = 1; n <= 14; n++) { const from = z, k = any(Object.keys(kinds)); kinds[k](); C.places.push({ name: k, z0: from, z1: z, hx: W, y }); }
  mark(z + .5); floor(-W, W, z, z + 20, 'finish'); C.finish = { z: z + 8, y, hx: W }; C.end = z + 20; C.marks.sort((a, b) => a.z - b.z); C.way.sort((a, b) => a.z - b.z); return C;
}

/* ---------- проверки ---------- */
if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  const N = +(process.argv[2] ?? 50), t0 = performance.now(); let bad = 0; const f = (v, n = 1) => v.toFixed(n).replace('.', ','), ok = (good, text) => { if (!good) bad++; console.log(`${good ? 'верно  ' : 'НЕВЕРНО'} ${text}`); };
  const many = (men, n, more) => { const all = []; for (let s = 1; s <= n; s++) all.push(race({ men, seed: s, ...more })); const mine = all.flatMap(o => o.heroes.filter(h => !h.man).map(h => ({ o, h, b: o.crowd.bot(h, h.seat) }))), sum = k => all.reduce((a, o) => a + o[k], 0); return { all, bots: mine, undone: mine.filter(q => q.h.done === null).length, carried: mine.reduce((a, q) => a + q.b.carried, 0), place: all.flatMap(o => men.map((_, i) => o.place[i])), time: all.flatMap(o => men.map((_, i) => o.time[i] ?? o.clock)), late: all.flatMap(o => men.map((_, i) => o.time[i])).filter(t => t === null).length, bt: mine.filter(q => q.h.done !== null).map(q => q.h.done), sum, ms: sum('cost') / sum('calls'), part: k => sum(k) / Math.max(1, sum('frames')) }; };
  const worst = (R, key) => { const m = {}; for (const o of R.all) for (const [k, v] of Object.entries(o[key])) m[k] = (m[k] ?? 0) + v; return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${f(v / R.bots.length, 2)}`).join(', '); };

  const solo = many([], N); ok(solo.undone === 0, `${N} забегов одних ботов: не дошли ${solo.undone} из ${solo.bots.length}, время ${f(avg(solo.bt))} с, от ${f(Math.min(...solo.bt))} до ${f(Math.max(...solo.bt))}`);
  ok(solo.carried === 0, `застряли и переносились: ${solo.carried}`); console.log(`        падает один бот за забег: ${worst(solo, 'fell')}; сбивает: ${worst(solo, 'hurt')}`);
  const wins = R => R.place.filter(p => p === 1).length / R.place.length * 100, row = R => [1, 2, 3, 4, 5, 6, 7, 8].map(p => Math.round(R.place.filter(q => q === p).length / R.place.length * 100)).join(' ');
  const first = many([0], N), used = many([.7], N), lots = [first, used]; ok(avg(first.place) >= 3 && avg(first.place) <= 5, `новичок один: в среднем ${f(avg(first.place))}-й (по местам, %: ${row(first)}), бежит ${f(avg(first.time))} с, боты ${f(avg(first.bt))}`);
  ok(wins(used) >= 20 && wins(used) <= 50 && avg(used.place) < avg(first.place) - 1, `освоившийся один: побеждает в ${Math.round(wins(used))}% забегов, в среднем ${f(avg(used.place))}-й (${row(used)}), бежит ${f(avg(used.time))} с`);
  ok(lots.every(R => R.undone + R.carried === 0), `рядом с человеком боты тоже доходят все: не дошли ${first.undone + used.undone}, застряли ${first.carried + used.carried}`);
  ok(lots.every(R => R.part('near') > 3), `на экране рядом с человеком ботов: у новичка ${f(first.part('near'))}, у освоившегося ${f(used.part('near'))}`);
  ok(lots.every(R => R.part('few') < .15), `меньше двух на экране: ${Math.round(first.part('few') * 100)}% и ${Math.round(used.part('few') * 100)}% времени`);
  ok(lots.every(R => R.part('cover') < .03), `закрывают человека от зрителя: ${f(first.part('cover') * 100)}% и ${f(used.part('cover') * 100)}% времени`);
  ok(lots.every(R => R.sum('touch') / N < 3), `касаются человека: ${f(first.sum('touch') / N)} и ${f(used.sum('touch') / N)} с за забег`);
  ok(lots.every(R => R.part('row') < .05), `бегут строем, четверо в одну линию: ${f(first.part('row') * 100)}% и ${f(used.part('row') * 100)}% времени`);
  ok(Math.max(solo.ms, first.ms, used.ms) < .3, `все боты вместе думают ${f(Math.max(solo.ms, first.ms, used.ms) * 1000, 0)} мкс на кадр, можно 300`);

  const four = many([0, .3, .7, 1], Math.ceil(N / 4)); ok(four.undone + four.carried === 0, `четверо людей и четыре бота: не дошли ${four.undone}, на экране ботов ${f(four.part('near'))}, стаканчик брал ${f(four.sum('cups') / four.all.length)} раза за забег`);
  for (const fps of [25, 144]) { const R = many([], Math.ceil(N / 8), { fps }); ok(R.undone + R.carried === 0, `${fps} кадров в секунду: не дошли ${R.undone}, застряли ${R.carried}, время ${f(avg(R.bt))} с`); }
  const odd = many([], Math.ceil(N * .6), { make: r => strange(r), warm: 1 }), odds = odd.all.filter(o => o.heroes.some(h => h.done === null)).length; ok(odd.undone === 0 && odd.carried <= odd.bots.length * .02, `случайные трассы с теми же подсказками (${odd.all.length} штук по 14 мест): не дошли ${odd.undone} из ${odd.bots.length}, застряли ${odd.carried}, трасс с недошедшими ${odds}`); console.log(`        падает один бот: ${worst(odd, 'fell')}; сбивает: ${worst(odd, 'hurt')}`);

  { // человек ушёл посреди забега, потом вернулся
    let jump = 0, was = null, left = 0; const R = race({ men: [.5, .5], seed: 7, each: ({ R, heroes, clock }) => { const o = heroes[0]; if (was !== null) jump = Math.max(jump, Math.abs(o.z - was)); was = o.out > 0 || o.held ? null : o.z; if (clock > 15 && !left) { left = 1; R.leave('p0'); } if (clock > 25 && left === 1) { left = 2; R.join('p0'); } if (clock > 30 && left === 2) { left = 3; R.leave('p0'); } } });
    ok(R.heroes[0].done !== null && jump < 1, `человек ушёл на 15-й секунде, вернулся на 25-й, снова ушёл: его героя довёл бот, место ${R.place[0]}`);
  }
  { // разминка: бегают, не толпятся на месте, к воротам собираются
    const far = [], gate = []; for (let s = 1; s <= 20; s++) { const way = Array(8).fill(0); let old = null; const R = race({ men: [.5], seed: s, limit: 30, each: ({ heroes, course }) => { if (!course.gate.gone && old) heroes.forEach((h, i) => { way[i] += Math.hypot(h.x - old[i][0], h.z - old[i][1]); }); old = heroes.map(h => [h.x, h.z]); } }); far.push(...way.slice(1)); gate.push(...R.gateAt); }
    ok(Math.min(...far) > 10 && gate.filter(z => z > -5).length / gate.length > .8, `разминка: бот пробегает ${f(avg(far), 0)} м (самый ленивый ${f(Math.min(...far), 0)}), у ворот ждут ${Math.round(gate.filter(z => z > -5).length / gate.length * 100)}%`);
  }
  { // за чертой не толпятся на ней
    const R = race({ men: [], seed: 3 }), W = makeWorld(R.course); for (let i = 0; i < 300; i++) { R.crowd.step(1 / 60, W, R.heroes); step(W, R.heroes, 1 / 60); } const on = R.heroes.filter(h => h.z < R.course.finish.z + 2).length; ok(on === 0 && R.heroes.every(h => h.y > R.course.finish.y - .5), `через 5 с после финиша на черте стоят ${on}, никто не свалился`);
  }
  { // стоит человек у самого края, толпа бежит мимо
    let fell = 0, moved = 0; for (let s = 1; s <= 12; s++) { const course = makeCourse(dice(s)), w = makeWorld(course, (what, o) => { if (o.man && what === 'fall') fell++; }), hs = course.start.map((q, i) => makeHero(q.x, q.y, q.z, { seat: i, man: i === 0, done: null })), crowd = new Crowd(course, s), z = course.way[0].z - .1; course.gate.gone = true; put(w, hs[0], { x: 0, y: 0, z }); for (let i = 0; i < 900; i++) { crowd.step(1 / 60, w, hs); step(w, hs, 1 / 60); } moved = Math.max(moved, Math.hypot(hs[0].x, hs[0].z - z)); }
    ok(fell === 0, `человек стоит у ямы, семеро бегут мимо: столкнули ${fell} раз из 12, сдвинули не больше чем на ${f(moved, 2)} м`);
  }
  console.log(`\n${bad ? `Не сошлось: ${bad}` : 'Всё верно'}. ${f((performance.now() - t0) / 1000)} с`); process.exit(bad ? 1 : 0);
}
