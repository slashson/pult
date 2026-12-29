// Проверка правил без браузера: node Games/vzhuh/match.mjs [сколько случайных заездов]. Трассы считаются в четыре потока.
// Руки у людей здесь с задержкой, дрожью и настоящим ползунком телефона (gestures.js), поэтому видно, по силам ли игра новичку.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Race } from './public/rules.js';
import { Driver } from './public/bot.js';
import { TRACKS, TUBE, SCALE as K, buildTrack, random } from './public/track.js';
import { Slider, TUNE } from './public/gestures.js';
import { ITEMS, KART, PUDDLE, SPRING, LAPS, TIME, FIELD, HIT, SHAKE, START } from './public/numbers.js';

const N = Number(process.argv[2]) || 100, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), some = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const lines = [], bad = new Map(), seen = new Map(), say = (...a) => lines.push(a.join(' '));
const fail = (what, where) => { if (!bad.has(what)) bad.set(what, []); bad.get(what).push(where); };
const near = (what, v, low, high) => { if (!(v >= low && v <= high)) fail(`${what}: ${v.toFixed(2)}, а надо ${low}–${high}`, ''); };

/* ---------- люди: глаза → палец на ползунке → 30 посылок в секунду → сеть ---------- */
export const PEOPLE = { // love: как часто закладывает поворот так, чтобы пошёл занос; shake: дрожь пальца, px; over: насколько перекручивает; gain: как резко правит; cuts: как часто сворачивает на срезку; read: через сколько секунд бьёт первую стрелку и каждую следующую; miss: как часто не туда; beat: через сколько секунд следующий удар, когда стучит, и следующий взмах, когда трёт
  новичок: { skill: .15, love: .15, delay: .24, shake: 3, over: 1.35, gain: 1.9, cuts: .3, read: [1, .6], miss: .15, beat: [.24, .32] },
  средний: { skill: .52, love: .5, delay: .16, shake: 2, over: 1.15, gain: 2.8, cuts: .6, read: [.7, .4], miss: .08, beat: [.18, .25] },
  умелый: { beat: [.14, .19], skill: .95, love: 1, delay: .09, shake: 1.2, over: 1, gain: 3.8, cuts: 1, read: [.5, .28], miss: .03 },
  'умелый без заноса': { beat: [.14, .19], skill: .95, love: 0, delay: .09, shake: 1.2, over: 1, gain: 3.8, cuts: 1, read: [.5, .28], miss: .03 }, // руль крепко не держит, и занос не включается
  'умелый без срезок': { beat: [.14, .19], skill: .95, love: 1, delay: .09, shake: 1.2, over: 1, gain: 3.8, cuts: 0, read: [.5, .28], miss: .03 },
};
const DIRS = ['up', 'down', 'left', 'right'];
const knob = x => { const a = Math.abs(x); return a < .03 ? 0 : Math.sign(x) * (TUNE.dead + (TUNE.travel - TUNE.dead) * clamp((a - .05) / .95, 0, 1) ** (2 / 3)); }; // куда поставить палец, чтобы вышел такой руль
const lift = y => Math.abs(y) < .03 ? 0 : -Math.sign(y) * TUNE.lift * (.16 + .84 * clamp((Math.abs(y) - .05) / .95, 0, 1) ** (1 / 1.3));
export class Human {
  t = 0; mail = []; now = { x: 0, y: 0 }; slider = new Slider(TUNE); send = 0; solve = 0; shake = null; ready = false;
  constructor(kind, seed) { this.p = PEOPLE[kind]; this.head = new Driver({ ...this.p, seed, delay: 0, auto: true }); this.rnd = random(seed * 13 + 3); this.slider.down(0, 0, 0); }
  think(k, race, dt) {
    const { p, slider } = this, out = this.head.think(k, race, dt); this.t += dt; const { t } = this; let { swipe } = out, launch = false;
    if (race.phase === 'lights' && out.drift && !this.ready) this.ready = launch = true;
    slider.move(slider.c + knob(clamp(out.x * p.over, -1, 1)) + p.shake * (Math.sin(t * 55) * .6 + Math.sin(t * 43 + 1) * .4 + Math.sin(t * 2.3)), slider.cy + lift(out.y ?? 0), t * 1000);
    if (k.shake !== this.shake) { this.shake = k.shake; this.solve = p.read[0]; }
    if (k.shake && (this.solve -= dt) <= 0) { // шаг, которого ждут. Палец отстаёт от глаз, поэтому лишний удар вдогонку здесь тоже случается
      const step = k.shake.need[k.shake.done]; this.solve = step === 'tap' ? p.beat[0] : step === 'rub' ? p.beat[1] : p.read[1];
      if (step === 'tap') { swipe = null; this.mail.push([t + p.delay, { tap: true }]); } else swipe = this.rnd() < p.miss ? DIRS[Math.floor(this.rnd() * 4)] : step === 'rub' ? this.wipe = this.wipe === 'left' ? 'right' : 'left' : step;
    }
    if (swipe) this.mail.push([t + p.delay, { swipe }]);
    if (t >= this.send) { this.send = t + 1 / 30; this.mail.push([t + p.delay, { x: slider.v, y: k.fly ? slider.w : 0 }]); }
    let flick = null, tap = false; while (this.mail.length && this.mail[0][0] <= t) { const [, m] = this.mail.shift(); if (m.tap) tap = true; else if (m.swipe) flick = m.swipe; else this.now = m; }
    return { ...this.now, launch, tap, ...(flick === 'up' && !k.shake && !k.leap ? { use: true } : { swipe: flick }) }; // вперёд бросают касанием
  }
}
const ODD = {
  спит: () => ({ think: () => ({ x: 0, y: 0 }) }),
  жмёт: () => ({ think: () => ({ x: 0, y: 0, use: true, launch: true, tap: true }) }),
  упёрся: seed => ({ think: () => ({ x: seed % 2 ? 1 : -1, y: 0, use: true }) }),
  упёрся_вверх_или_вниз: seed => ({ think: () => ({ x: seed % 2 ? 1 : -1, y: seed % 4 < 2 ? 1 : -1, use: true }) }),
  наугад: seed => { const rnd = random(seed); let left = 0, now = {}; return { think: (k, r, dt) => { if ((left -= dt) < 0) { left = rnd() * .8; now = { x: rnd() * 2 - 1, y: rnd() * 2 - 1 }; return { ...now, swipe: [...DIRS, 'any'][Math.floor(rnd() * 5)] }; } return now; } }; },
  стучит: seed => { const rnd = random(seed); let on = false; return { think: () => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, use: on = !on, tap: on, back: rnd() < .3, launch: on, swipe: DIRS[Math.floor(rnd() * 4)] }) }; },
  клавиши: seed => { const head = new Driver({ skill: .4, seed, auto: true }), rnd = random(seed); return { think: (k, r, dt) => { const o = head.think(k, r, dt); return { x: Math.abs(o.x) < .25 ? 0 : Math.sign(o.x), y: Math.abs(o.y ?? 0) < .3 ? 0 : Math.sign(o.y), use: o.swipe === 'up', tap: rnd() < dt * 5, back: rnd() < .3, swipe: rnd() < dt * 3 ? 'any' : null }; } }; },
  мусор: seed => { const rnd = random(seed); return { think: () => ({ x: NaN, y: 'вверх', use: true, swipe: ['', 'zzz', 7, {}, NaN][Math.floor(rnd() * 5)] }) }; },
};
const person = (kind, seed) => ODD[kind] ? ODD[kind](seed) : new Human(kind, seed);
// На сколько метров колёса карта зашли за нарисованный край лужи: по точкам прямоугольника, отдельно от правил
const soak = (track, k, t) => {
  if (k.lane !== t.lane || t.v || k.air && k.up - track.ramp(k.s, k.lane) > .4) return -9; const ds = track.apart(t.s, k.s) * track.lanes[k.lane].own / track.lanes[k.lane].len, dd = t.d - k.d; if (Math.hypot(ds, dd) > 3.4) return -9; let deep = -9; const a = k.h + k.drift * KART.slip, c = Math.cos(a), n = Math.sin(a), [wide, long] = KART.wheels;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const f = j / 4 * long, w = i / 4 * wide, x = f * c - w * n - ds, y = f * n + w * c - dd; deep = Math.max(deep, PUDDLE.edge(Math.atan2(y, x) - Math.PI / 2 + PUDDLE.turn(t.id)) - Math.hypot(x, y)); } return deep;
};
const reach = (track, k) => track.lim(k.s, k.lane) - KART.radius * (k.lane ? 1 : 1 - track.tube(k.s)); // докуда может доехать середина карта

/* ---------- один заезд под присмотром ---------- */
export function play(track, kinds, skills, seed, { uneven = false, leave = false, grid } = {}) {
  const rnd = random(seed * 31 + 7), n = kinds.length, people = kinds.map((kind, i) => person(kind, seed * 7 + i)), where = `${track.id} ${seed} (${kinds.join(', ')})`,
    race = new Race({ track, seed, racers: [...kinds.map((_, i) => ({ human: true, grid: grid?.[i] })), ...skills.map(skill => ({ human: false, skill }))] }), place = k => track.place(k.s, k.d, k.up, {}, k.lane),
    stuck = race.karts.map(() => 0), was = race.karts.map(k => ({ ...place(k), s: k.s, lane: k.lane, v: 0 })), mark = race.karts.map(k => k.s), locked = new Map(), soaked = new Map(), count = race.karts.map(() => ({})), half = []; let real = 0, ended = 0, walls = 0, alone = 0, all = 0, sky = 0, pipe = 0, cut = 0, next = 6;
  while (race.phase !== 'done') {
    const dt = uneven ? rnd() < .02 ? 0 : .004 + rnd() * .046 : 1 / 60; real += dt;
    const inputs = people.map((p, i) => { const k = race.karts[i], out = dt ? p.think(k, race, dt) : {}; if (out.launch) race.launch(i); if (out.tap) race.tap(i); if (out.use) race.use(i, !!out.back); if (out.swipe) race.swipe(i, out.swipe); return out; });
    race.step(dt, inputs); if (real > TIME.cap + 10) { fail('заезд не кончился', where); break; }
    if (leave && rnd() < dt / 60) race.leave(Math.floor(rnd() * n));
    if (!half.length && race.time > 45) half.push(...race.karts.map(k => k.place));
    for (const e of race.drain()) {
      const key = e.why ? `${e.type} ${e.why}` : e.item ? `${e.type} ${e.item}` : e.type; seen.set(key, (seen.get(key) ?? 0) + 1);
      if (e.i >= 0) count[e.i][key] = (count[e.i][key] ?? 0) + 1; if (e.type === 'end') ended++; if (e.type === 'wall' && e.i < n) walls++; if (e.type === 'finish') locked.set(e.i, e.place);
    }
    if (race.phase === 'race' && n) { const me = race.karts[0]; if (me.finished === null) { all++; sky += me.fly ? dt : 0; pipe += me.pipe ? dt : 0; cut += me.lane ? dt : 0; if (!race.karts.some(k => k !== me && Math.abs(k.s - me.s) < KART.top * 1.05)) alone++; } }
    let mask = 0; for (const k of race.karts) mask |= 1 << k.place; if (mask !== 2 ** (race.karts.length + 1) - 2) fail('места повторяются', where);
    const slow = race.time > next; if (slow) next += 5;
    for (const t of race.things) if (t.kind === 'kisel' && !t.v) for (const k of race.karts) if (Math.abs(track.apart(t.now.s, k.now.s)) < 5 && (k.i !== t.owner || t.age > .6) && soak(track, { ...k, ...k.now }, { ...t, ...t.now }) > .15) { const key = t.id * 16 + k.i; if (!soaked.has(key)) soaked.set(key, t.age); else if (t.age - soaked.get(key) > .006) fail('проехал по луже, а она осталась', `${where} s ${track.wrap(k.s).toFixed(0)} полоса ${k.lane}`); } // заехал на последнем шаге кадра: пропадёт на следующем
    for (const k of race.karts) {
      const old = was[k.i];
      if (!Number.isFinite(k.s + k.d + k.h + k.v + k.up + k.vy + k.steer + k.charge + k.boost + k.help + k.push + k.draft + k.trick + k.jam + k.shoveIn + k.pitch + k.slide)) fail('не число', where);
      if (Math.abs(k.d) > reach(track, k) + (k.pipe ? .7 : race.joint(k.s, k.lane) ? .4 : .3)) fail('за бортиком', `${where} s ${track.wrap(k.s).toFixed(1)} d ${k.d.toFixed(2)} полоса ${k.lane}`); const high = track.ramps.some(r => r.ledge && track.wrap(k.s - r.s) < r.len + 100 * K) ? 15 + 17 * K : 15; if (k.up < -.01 || k.up > (k.fly ? 17 * K + .1 : high)) fail('под дорогой или в небе', `${where} s ${track.wrap(k.s).toFixed(0)} up ${k.up.toFixed(1)}${k.fly ? ' летит' : ''}${k.landing ? ' садится' : ''}`);
      if (!k.lane && track.deep(k.s) > .02 && !k.fly) fail('над пропастью без крыла', where); if (k.fly && k.leap) fail('трюк на крыле', where); if (k.lane && (track.apart(k.s, track.lanes[k.lane].s) < -2 || track.apart(k.s, track.lanes[k.lane].s) > track.lanes[k.lane].len + 2)) fail('на срезке там, где её нет', where);
      if (k.s < old.s - 1.6 && k.lane === old.lane) fail('рывок назад', where); if (k.wrong || Math.abs(k.h) > 1.4) fail('лицом назад', `${where} s ${track.wrap(k.s).toFixed(1)} h ${k.h.toFixed(2)} полоса ${k.lane}`);
      const now = place(k), jump = Math.hypot(now.x - old.x, now.y - old.y, now.z - old.z) - (Math.max(k.v, old.v) + 25) * (dt + 1 / 120); if (jump > 2.2) fail('прыжок в мире', `${where} s ${track.wrap(k.s).toFixed(0)} на ${jump.toFixed(1)} м`); // 2.2: растолкали
      stuck[k.i] = race.time > 3 && k.v < 7 && !k.spin ? stuck[k.i] + dt : 0; if (stuck[k.i] > 2) fail('застрял', where); if (slow) { if (k.s < mark[k.i] + 25) fail('стоит на месте', `${where} s ${track.wrap(k.s).toFixed(0)}`); mark[k.i] = k.s; }
      if (locked.has(k.i) && locked.get(k.i) !== k.place) fail('место после финиша поменялось', where); was[k.i] = { ...now, s: k.s, lane: k.lane, v: k.v };
      if (k.shake && (!k.human || k.gone || k.finished !== null || k.shake.done >= k.shake.need.length || k.shake.need.length !== SHAKE[k.shake.why].length || k.shake.need.some((d, n, a) => { const step = SHAKE[k.shake.why][n]; return step === 'any' ? !DIRS.includes(d) || d === a[n - 1] : d !== step; }))) fail('стрелки неправильные', where);
      if (k.trick && !k.leap || k.draft < 0 || k.draft > 1) fail('трюк на земле или поток вне меры', where); if (k.human && !k.gone && k.finished === null && k.drift && (k.fly || k.pipe && track.tube(k.s) > .1)) fail('занос в трубе или в полёте', where);
    }
    for (const t of race.things) if (![t.s, t.d, t.up].every(Number.isFinite) || Math.abs(t.d) > track.lim(t.s, t.lane) + (track.tube(t.s) ? .7 : .1)) { if (t.kind !== 'cloud' || !Number.isFinite(t.s + t.d + t.up)) fail(`${t.kind} не на дороге`, `${where} s ${track.wrap(t.s).toFixed(0)} d ${t.d.toFixed(1)}`); }
      else if (t.kind === 'kisel' && !t.v && track.zone(t.s, t.lane) === 'fly') fail('кисель лежит над пропастью', where);
  }
  if (ended !== 1) fail('событие end не одно', where);
  return { count, half, walls, sky, pipe, cut, alone: alone / (all || 1), time: race.time, karts: race.karts.map(k => ({ i: k.i, place: k.place, finished: k.finished })) };
}
const time = k => k.finished ?? TIME.cap, M = 8;

/* ---------- всё про одну трассу ---------- */
function study(nth) {
  const track = buildTrack(TRACKS[nth]), { id } = track, alone = (seed = 1) => { const r = new Race({ track, racers: [{ human: true }], seed }); while (r.phase === 'lights') r.step(1 / 60); return r; };
  const put = (k, s, d = 0, lane = 0, h = 0) => { k.lane = lane; k.now.s = k.was.s = k.s = s; k.now.d = k.was.d = k.d = d; k.now.h = k.was.h = k.h = h; }, is = (ok, what) => { if (!ok) fail(what, id); };
  // 1. Частота кадров. Рука одна и та же по часам заезда. Одна случайная стычка меняет весь заезд, поэтому смотрим среднее из трёх
  {
    const script = (t, i) => { const k = Math.floor(t * 4 + 1e-6 + i); return { x: Math.sin(k * 1.7 + i), y: Math.sin(k * .9 + i) }; };
    const one = (fps, seed) => {
      const race = new Race({ track, seed, racers: [{ human: true }, { human: true }, ...[.1, .3, .5, .7, .8, .9].map(skill => ({ skill }))] }), log = [];
      for (let n = 0; race.phase !== 'done' && n < 200 * fps; n++) { const a = Math.floor(race.time), b = Math.floor(race.time + 1 / fps); if (b > a) race.swipe(b % 2, ['any', 'up', 'left', 'down', 'right'][Math.abs(b) % 5]); race.step(1 / fps, [0, 1].map(i => script(race.time + 9, i))); log.push(...race.drain()); }
      return { finish: Math.min(...race.karts.map(k => k.finished ?? TIME.cap)), count: log.length };
    }, at = fps => { const all = [5, 6, 7, 8, 9].map(seed => one(fps, seed)); return { finish: mean(all.map(r => r.finish)), count: Math.round(mean(all.map(r => r.count))) }; }, [a, b, c] = [30, 60, 144].map(at);
    say(`${id}: 30/60/144 кадра, событий ${a.count}/${b.count}/${c.count}, лучший финиш ${[a, b, c].map(r => r.finish.toFixed(2)).join('/')}`);
    for (const r of [a, c]) if (Math.abs(r.count / b.count - 1) > .15 || Math.abs(r.finish - b.finish) > 3.5) fail('частота кадров меняет заезд', `${id} ${a.finish.toFixed(1)}/${b.finish.toFixed(1)}/${c.finish.toFixed(1)}`);
    // Без людей рука не зависит от кадров вовсе: должно совпасть до последнего события
    const pure = fps => { const race = new Race({ track, seed: 9, racers: some(FIELD, i => ({ skill: i / 7 })) }), log = []; while (race.phase !== 'done') { race.step(1 / fps); log.push(...race.drain()); } return JSON.stringify([log.slice(0, log.findIndex(e => e.type === 'end') + 1), race.karts.map(k => k.finished)]); };
    if (new Set([30, 60, 144].map(pure)).size > 1) fail('компьютеры едут по-разному при разных кадрах', id);
  }

  // 2. Дрожащая рука на прямой, полный руль в каждом повороте
  {
    let r = alone(), k = r.karts[0], wide = 0; for (let t = 0; t < 1.3; t += 1 / 60) { r.step(1 / 60, [{ x: .15 * Math.sin(t * 45) + .08 * Math.sin(t * 9) }]); wide = Math.max(wide, Math.abs(k.h)); }
    say(`${id}: дрожь руки на прямой болтает карт на ${(wide * 57.3).toFixed(1)}°`); near('дрожь болтает карт, градусов', wide * 57.3, 0, 4);
    // Рулит грубо, только «до упора» или никак, без торможения: не должен касаться бортика даже на ускорении. Смотрит всё время на главную дорогу: на срезку затянуть его не должно, даже если у развилки проехал по её полотну
    r = alone(); k = r.karts[0]; let walls = 0, rough = 0, all = 0, cut = 0;
    while (r.phase !== 'done') { const at = k.lane && track.join(k.s, k.d, k.lane, -9) || { s: k.s, d: k.d, turn: 0 }, q = track.curve(at.s + 12), aim = Math.sign(q) * Math.min(5, Math.abs(q) * 200), h = k.h + at.turn, want = clamp((aim - at.d) / 20, -.5, .5) + track.curve(at.s + 5) * 5; r.step(1 / 60, [{ x: want - h > .05 ? 1 : want - h < -.05 ? -1 : 0 }]); walls += r.drain().filter(e => e.type === 'wall').length; rough += k.rough; all++; cut += k.lane > 0 && r.joint(k.s, k.lane) !== 1; }
    say(`${id}: руль только до упора: бортик ${walls} раз, на обочине ${(rough / all * 100).toFixed(1)}%, круг ${(time(k) / LAPS).toFixed(1)} с`); if (walls || rough / all > .01) fail('полный руль не держит поворот', id); if (cut) fail('с главной дороги само затянуло на срезку', id);
  }

  // 3. Полосы. Срезка проходится с обеих сторон, место в мире не прыгает, лоб в нос развилки не застревает
  {
    let worst = 0, high = 0, peak = ''; const place = k => track.place(k.s, k.d, k.up, {}, k.lane);
    for (const [kind, seed] of [[0, 1], [1, 1], [2, 1], [2, 2]]) { // по всем срезкам, по главной, случайный руль
      const r = alone(seed), k = r.karts[0], head = new Driver({ skill: .95, seed, auto: true, cuts: +!kind }), rnd = random(seed); let old = place(k), step = null, x = 0, y = 0, left = 0;
      while (r.phase !== 'done' && k.lap < 3) { if (kind === 2 && (left -= 1 / 120) < 0) { left = rnd() * .8; x = rnd() * 2 - 1; y = rnd() * 2 - 1; } const { v } = k; r.step(1 / 120, [kind === 2 ? { x, y } : head.think(k, r, 1 / 120)]); const now = place(k); const go = [now.x - old.x, now.y - old.y, now.z - old.z], m = track.tube(k.s); worst = Math.max(worst, m > 0 && m < 1 && step ? Math.hypot(...go.map((a, i) => a - step[i])) : Math.hypot(go[0], go[2]) - (Math.max(v, k.v) + Math.abs(k.push)) / 120); step = go; // пока труба сворачивается, стенка сама едет вместе с картом: там смотрим, не дёрнулся ли шаг
        if (Math.abs(now.y - old.y) > high) { high = Math.abs(now.y - old.y); peak = `${(track.wrap(k.s) / track.length).toFixed(3)}, полоса ${k.lane}, труба ${m.toFixed(2)}, up ${k.up.toFixed(1)}, vy ${k.vy.toFixed(0)}, d ${k.d.toFixed(1)}`; } old = now; }
    }
    say(`${id}: место в мире прыгает не больше чем на ${worst.toFixed(2)} м сверх пути за шаг, по высоте ${high.toFixed(2)} (${peak})`); if (worst > .33) fail('переход между полосами виден', `${id} ${worst.toFixed(2)}`); if (high > .8) fail('высота прыгает', `${id} ${high.toFixed(2)}`);
    let least = 1e9; for (const b of track.lanes.slice(1)) for (let w = 10; w < track.apart(b.fork[1], b.s); w += 6) for (let d = -12 * K; d <= 12 * K; d += 3 * K) for (const h of [-.6, 0, .6]) for (const x of [-1, 0, 1]) {
      const r = alone(), k = r.karts[0]; put(k, b.s + w, d, 0, h); k.v = KART.top; const s = k.s; for (let t = 0; t < 2.5; t += 1 / 30) r.step(1 / 30, [{ x }]); least = Math.min(least, k.s - s); if (Math.abs(k.d) > reach(track, k) + .2) fail('у развилки за бортиком', id);
    }
    say(`${id}: из любой точки развилки за 2,5 с проезжает не меньше ${least.toFixed(0)} м`); if (least < 30) fail('застревает у развилки', `${id} ${least.toFixed(0)}`);
    // Свернул на срезку и дёрнул рулём к главной: рывок не выкидывает, потом руль пустил (0) или правит дальше (1)
    let thrown = 0, jerks = 0; for (const b of track.lanes.slice(1)) for (const wait of [0, .15, .4]) for (const hold of [.15, .3, .5]) for (const after of [0, 1]) {
      const r = alone(), k = r.karts[0], head = new Driver({ skill: .95, seed: 2, auto: true, cuts: 1 }); put(k, b.s - 90 * K, b.from * .3); k.v = KART.top * .92; let on = null;
      for (let t = 0; t < 14 && track.apart(k.s, b.s) < b.len * .5; t += 1 / 60) { let { x } = head.think(k, r, 1 / 60); if (on === null && k.lane === b.i) on = t; const q = on === null ? -1 : t - on - wait; if (q >= 0 && q < hold) x = -Math.sign(b.from); else if (q >= hold && !after) x = 0; r.step(1 / 60, [{ x }]); }
      if (on !== null) { jerks++; if (k.lane !== b.i) thrown++; }
    }
    say(`${id}: рывок к главной на въезде в срезку выкинул ${thrown} раз из ${jerks}`); if (thrown || !jerks) fail('рывок выкидывает со срезки', id);
    // Выгода: участок со срезкой и без неё, та же рука. И попадает ли, куда хотел
    const cuts = track.lanes.slice(1).map(b => ({ b, got: [[], []], from: null, on: false, lost: 0, stray: 0 }));
    for (const want of [0, 1]) for (let seed = 1; seed <= 5; seed++) {
      const r = alone(seed), k = r.karts[0], hand = new Human('умелый', seed); hand.head.cuts = want; for (const c of cuts) c.from = null;
      while (r.phase !== 'done') { r.step(1 / 60, [hand.think(k, r, 1 / 60)]); for (const c of cuts) { const { b } = c, w = track.apart(k.s, b.s); if (w > -30 && w < 0 && c.from === null) { c.from = r.time; c.on = false; } if (k.lane === b.i && w > b.len * .4 && w < b.len * .6) c.on = true; if (w > b.len + 30 && c.from !== null) { c.got[+c.on].push(r.time - c.from); c.from = null; if (want && !c.on) c.lost++; if (!want && c.on) c.stray++; } } }
    }
    const gains = cuts.map(({ got, lost, stray }) => ({ gain: mean(got[0]) - mean(got[1]), took: got[1].length, lost, stray }));
    gains.forEach((g, n) => { say(`${id}: срезка ${n + 1} выгоднее на ${g.gain.toFixed(2)} с, хотел и промахнулся ${g.lost} из 15, свернул случайно ${g.stray} из 15`); if (!g.took) fail('на срезку не попасть', `${id} ${n + 1}`); else near(`${id}: выгода срезки ${n + 1}, с`, g.gain, ...(cuts[n].b.gain === undefined ? [.3, 2] : [-.4, 1])); }); // своё число gain в записи трассы: там не короткий путь, а два почти равных
  }

  // 4. Труба: полный оборот, d в пределах, по потолку едет, на выходе цел
  for (const q of track.tubes) if (q.fold === 1) for (const x of [-1, -.6, .6, 1]) {
    const r = alone(), k = r.karts[0]; put(k, q.s - 10); k.v = KART.top; let old = 0, round = 0, max = 0; const log = [];
    for (let n = 0; n < 900 && track.apart(k.s, q.s) < q.len + 5; n++) { old = k.d; r.step(1 / 60, [{ x: track.tube(k.s) > .5 ? x : 0 }]); log.push(...r.drain().filter(e => e.type !== 'wall' || track.tube(k.s) > .05)); let g = k.d - old; if (Math.abs(g) > 20) g -= Math.sign(g) * 2 * Math.PI * TUBE; if (track.tube(k.s) > .99) { round += g / TUBE; max = Math.max(max, Math.abs(k.d)); } }
    if (x === 1) say(`${id}: в трубе с полным рулём ${(round / 2 / Math.PI).toFixed(1)} оборота`); is(Math.abs(x) < 1 || Math.abs(round) > 2 * Math.PI, 'полный оборот в трубе не выходит'); is(max < Math.PI * TUBE + .6, 'в трубе d вне круга'); is(!log.some(e => e.type === 'wall'), 'в трубе бортик'); is(log.filter(e => e.type === 'tube').length === 2, 'событий tube не два');
  }

  // 4а. Жёлоб: по стенке поднимается, через край не вылетает, скорости не теряет, съезжает на дорогу без удара
  for (const q of track.tubes) if (q.fold < 1) for (const x of [-1, -.4, 0, .4, 1]) {
    const r = alone(), k = r.karts[0]; r.movers = []; put(k, q.s - 10); k.v = KART.top; let max = 0, slowest = 99, power = 0; for (let n = 0; n < 900 && track.apart(k.s, q.s) < q.len + 25 * K; n++) { const w = track.apart(k.s, q.s); r.step(1 / 60, [{ x: w > 5 && w < q.len - 45 * K ? x : clamp(-k.d * .12 - k.h * 2, -1, 1) }]); for (const e of r.drain()) if (e.type === 'wall') power = Math.max(power, e.power); max = Math.max(max, Math.abs(k.d)); if (w > 0) slowest = Math.min(slowest, k.v); }
    if (x === 1) say(`${id}: в жёлобе с полным рулём до ${max.toFixed(1)} м от середины, не медленнее ${slowest.toFixed(0)} м/с`); is(track.apart(k.s, q.s) >= q.len, 'из жёлоба не выехать'); is(max <= Math.max(...some(60, i => track.lim(q.s + q.len * i / 60))), 'из жёлоба вылетел'); is(Math.abs(x) < 1 || max > 11 * K, 'на стенку жёлоба не заехать'); is(slowest > KART.top * .8, `в жёлобе теряет скорость, x ${x}: ${slowest.toFixed(0)}`); is(power < .3, `на выезде из жёлоба удар ${power.toFixed(2)}, x ${x}`);
  }

  // 5. Полёт: что бы ни делали, садится на дорогу после пропасти и скорости не теряет
  for (const q of track.skies) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const why of ['', 'spin', 'push']) {
    const r = alone(), k = r.karts[0], short = q.len < 110 * K; put(k, q.s - 40 * K); k.v = KART.top; const log = []; let low = 99, landed = null, slowest = 99, top = 0;
    for (let n = 0; n < 1500 && !landed; n++) {
      r.step(1 / 60, [{ x: k.fly ? x : 0, y }]); const w = track.apart(k.s, q.s); if (k.fly) { slowest = Math.min(slowest, k.v); top = Math.max(top, k.up); if (w > (short ? .4 * q.len : 40 * K) && w < (short ? .62 * q.len : q.len - 60 * K)) low = Math.min(low, k.up); if (why === 'push') k.push = 18 * (x || 1); if (why === 'spin' && w > 30 && w < 34) { const at = { s: k.s, d: k.d, up: k.up + .6, h: 0 }; r.things.push({ id: 9, kind: 'tomato', lane: 0, ...at, was: { ...at }, now: { ...at }, owner: -1, target: null, age: 1 }); } }
      for (const e of r.drain()) { log.push(e); if (e.type === 'touchdown') landed = { w, e, v: k.v }; }
    }
    is(landed && landed.w >= q.len - 1 && landed.w < q.len + 25 * K, 'сел не на дорогу'); is(log.filter(e => e.type === 'glide').length === 1, 'крыло раскрылось не один раз'); if (!landed) continue; is(landed.e.power < .4, 'жёсткая посадка'); if (why !== 'spin') is(slowest > KART.top * .9 && landed.v > KART.top * .9, `в полёте теряет скорость, x ${x} y ${y} ${why}: ${slowest.toFixed(0)}, сел ${landed.v.toFixed(0)}, ${log.map(e => e.type + (e.why ?? ''))}`); else is(log.some(e => e.type === 'hit'), 'в полёте не закрутило');
    if (!why && !x) { if (y > 0) is(top > 14 * K, 'вверх не летит'); if (y < 0) is(low < 5 * K, 'вниз не летит'); if (!y) is(low > 6.5 * K && top < 12 * K, 'без пальца не держится середины'); }
  }
  // Вертолётик: полный палец быстро слушается, отпустил — повис там, где был, и вбок, и по высоте
  for (const q of track.skies) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) {
    const r = alone(), k = r.karts[0]; put(k, q.s - 2); k.v = KART.top; k.up = k.now.up = k.was.up = 2.5 * K; const go = (t, hand) => { for (; t > 0; t -= 1 / 60) r.step(1 / 60, [hand]); }, calm = Math.min(1, (q.len / KART.top * .58 - .9) / 1.4); is(q.len > KART.top * 2.7, 'полёт короче двух с лишним секунд'); go(.9 * calm, {}); // короткий полёт раньше начинает садиться, поэтому и проверяем быстрее
    const a = [k.d, k.up]; go(.4, { x, y }); const b = [k.d, k.up]; go(.5, {}); const c = [k.d, k.up]; go(.5 * calm, {}); is(k.fly, 'полёт кончился раньше, чем проверили');
    if (x) is((b[0] - a[0]) * x > 2.5, 'в полёте вбок не слушается'); if (y) is((b[1] - a[1]) * y > 2, 'в полёте высоты не слушается'); is(Math.abs(k.d - c[0]) < .6 && Math.abs(k.up - c[1]) < .6, 'отпустил, а не повис');
  }

  let drift = 0;
  // 6. Круги в одиночку: умелый с заносом и без, без срезок, новичок, спящий
  {
    const run = kind => some(5, i => play(track, [kind], [], i + 1)), lap = list => mean(list.map(g => time(g.karts[0]))) / LAPS, [a, b, e, c, d] = ['умелый', 'умелый без заноса', 'умелый без срезок', 'новичок', 'спит'].map(run), of = (list, key) => mean(list.map(g => g.count[0][key] ?? 0)) / LAPS;
    say(`${id}: круг умелого ${lap(a).toFixed(1)}, без заноса ${lap(b).toFixed(1)} (занос выгоднее на ${((lap(b) / lap(a) - 1) * 100).toFixed(1)}%), без срезок ${lap(e).toFixed(1)}, новичка ${lap(c).toFixed(1)}, спящего ${lap(d).toFixed(1)} с. За круг умелый летит ${(mean(a.map(g => g.sky)) / LAPS).toFixed(1)}, в трубе ${(mean(a.map(g => g.pipe)) / LAPS).toFixed(1)}, на срезках ${(mean(a.map(g => g.cut)) / LAPS).toFixed(1)} с, рывков из заноса ${of(a, 'boost drift').toFixed(1)} (новичок ${of(c, 'boost drift').toFixed(1)}), колец ${of(a, 'ring').toFixed(1)}`);
    near(`${id}: круг умелого по главной дороге`, lap(e), 27, 40); near(`${id}: круг умелого со срезками`, lap(a), 25, 38); drift = (lap(b) / lap(a) - 1) * 100; if (drift < -.5) fail('занос вредит', id);
  }

  // 7. Случайные заезды: рваные кадры, странные люди, уходы
  const pool = [...Object.keys(ODD), ...Object.keys(PEOPLE)], long = [];
  for (let seed = 1; seed <= N; seed++) if (seed % TRACKS.length === nth) {
    const rnd = random(seed * 11), n = 1 + Math.floor(rnd() * 4), kinds = some(n, () => pool[Math.floor(rnd() * pool.length)]);
    long.push(play(track, kinds, some(seed % 5 ? FIELD - n : Math.floor(rnd() * 3), () => rnd()), seed, { uneven: true, leave: seed % 3 === 0 }).time);
  }
  for (let seed = 1; seed <= 2; seed++) long.push(play(track, ['наугад', 'стучит', 'наугад', 'упёрся_вверх_или_вниз'], some(4, i => i / 3), 700 + seed, { uneven: true }).time);

  // 8. Заезды для баланса, их складывают все трассы вместе
  const table = (kind, skill) => some(M, i => play(track, [kind], Array(7).fill(skill), 1000 + i));
  return { id, long, drift, nov: table('новичок', .25), mid: table('средний', .5), pro: table('умелый', .8), sleep: table('спит', .25), poke: table('жмёт', .25), games: some(M, i => play(track, [], SKILLS, 3000 + i)), even: some(M, i => play(track, [], Array(8).fill(.5), 4000 + i)) };
}
const SKILLS = [0, .15, .3, .45, .6, .75, .9, 1];

/* ---------- касания и свайпы по одному: стрелки, запомненный свайп, трюк, толчок, броски, старт, занос ---------- */
function gestures() {
  const tracks = TRACKS.slice(0, 2).map(p => { const t = buildTrack(p); t.springs = []; return t; }), start = (people = 1, track = tracks[0]) => { const r = new Race({ track, seed: 3, racers: some(people, i => ({ human: true, grid: i })) }); while (r.time < 1) r.step(1 / 60, []); r.drain(); return r; };
  const put = (k, s, d = 0) => { k.now.s = k.was.s = k.s = s; k.now.d = k.was.d = k.d = d; k.now.h = k.h = 0; }, run = (r, sec, x = 0, y = 0) => { const log = []; for (let t = 0; t < sec; t += 1 / 60) { r.step(1 / 60, r.karts.map(() => ({ x, y }))); log.push(...r.drain()); } return log; };
  const is = (ok, what) => { if (!ok) fail('свайпы: ' + what, ''); }, count = (log, type) => log.filter(e => e.type === type).length, add = (r, kind, up, age) => { const { s, d, lane } = r.karts[0], at = { s, d, up, h: 0 }; r.things.push({ id: 999, kind, lane, ...at, was: { ...at }, now: { ...at }, owner: -1, target: 0, age }); return run(r, .05); }, spin = r => add(r, 'kisel', 0, 1);
  let r = start(), k = r.karts[0]; k.item = 'pepper'; spin(r); is(k.shake?.why === 'spin' && k.spin > 1, 'кисель не закрутил');
  const wrong = DIRS.find(d => d !== k.shake.need[0]); r.swipe(0, wrong); run(r, .05); is(k.shake?.done === 0 && k.item === 'pepper', 'чужая стрелка засчитана или предмет потрачен');
  r.use(0); r.use(0, true); run(r, .05); is(k.shake?.done === 0 && k.item === 'pepper', 'касание под дебаффом что-то сделало');
  r.swipe(0, k.shake.need[0]); run(r, .05); is(k.shake?.done === 1, 'стрелка не засчитана'); r.swipe(0, k.shake.need[1]); r.swipe(0, 'up'); let log = run(r, .1);
  is(!k.shake && !k.spin && k.safe > 0 && k.boost > 0 && k.item === 'pepper' && count(log, 'shaken') === 1, 'кручение не сбито или лишний взмах потратил предмет');
  run(r, .4); r.swipe(0, 'up'); run(r, .05); is(!k.item && k.boost > 1, 'свайп вверх не сработал после дебаффа');
  r = start(); k = r.karts[0]; spin(r); log = run(r, HIT.spin + .1); is(!k.spin && !k.shake && !count(log, 'shaken'), 'кручение само не прошло');
  r = start(); k = r.karts[0]; k.item = 'tomato'; add(r, 'cloud', 5, 9); is(k.shake?.why === 'rain' && k.wet > 0, 'туча не повисла'); r.use(0); run(r, .4); is(k.item === 'tomato', 'касание под тучей бросило предмет');
  k.jam = 4; spin(r); is(k.shake.why === 'spin', 'кручение не важнее тучи'); for (let n = 0; n < 2; n++) { r.swipe(0, 'any'); run(r, .05); } run(r, .1); is(k.shake?.why === 'jam', 'дебафф под кручением потерял стрелки');
  for (const d of ['left', 'left', 'up', 'right', 'left']) { r.tap(0); r.swipe(0, d); run(r, .05); } is(k.shake?.why === 'jam' && k.shake.done === 3, 'варенье трут не туда-сюда'); r.swipe(0, 'right'); run(r, .05); is(!k.jam && k.shake?.why === 'rain', 'варенье не стёрлось');
  r.swipe(0, 'left'); r.use(0); run(r, .05); is(k.shake.done === 0, 'туча послушалась свайпа'); for (let n = 0; n < 6; n++) { r.tap(0); r.use(0); run(r, .1); } is(!k.wet && !k.shake && k.item === 'tomato', 'туча не прогнана');
  for (let n = 0; n < 4; n++) { r.tap(0); r.use(0); run(r, .2); } is(k.item === 'tomato', 'лишний стук бросил предмет'); run(r, .5); r.tap(0); r.use(0); run(r, .05); is(!k.item, 'после стука предмет не бросается');
  r = start(); k = r.karts[0]; k.item = 'tomato'; add(r, 'cloud', 5, 9); for (let n = 0; n < 30; n++) { r.tap(0); r.use(0); run(r, .1); } is(!k.item, 'кто стучит без остановки, тот без предметов навсегда');
  r = start(2); [k] = r.karts; put(k, 60); put(r.karts[1], 40); r.karts[1].item = 'magnet'; r.step(1 / 60, []); r.swipe(1, 'up'); run(r, .05); is(k.shake?.why === 'magnet', 'магнит без стрелок'); r.tap(0); r.swipe(0, 'up'); r.tap(0); run(r, .05); is(k.shake?.done === 2 && r.karts[1].magnet > 0, 'магнит: свайп раньше касаний'); r.swipe(0, 'up'); run(r, .05); is(!r.karts[1].magnet && !k.shake, 'магнит не сброшен');
  r.karts[1].item = 'jam'; r.swipe(1, 'up'); run(r, .05); is(k.jam > 0 && k.shake?.why === 'jam' && !r.karts[1].jam, 'варенье не туда');
  // Трюк запомнился на трамплине, предмет цел, после посадки рывок
  const ramp = r.track.ramps[0]; r = start(); k = r.karts[0]; k.item = 'pepper'; k.v = KART.top; put(k, ramp.s + ramp.len - 7); r.step(1 / 60, []); r.swipe(0, 'up'); log = run(r, 1.4);
  is(count(log, 'trick') === 1 && log.some(e => e.type === 'boost' && e.why === 'trick') && k.item === 'pepper', 'ранний свайп не стал трюком');
  r = start(); k = r.karts[0]; k.item = 'pepper'; k.v = KART.top; put(k, ramp.s + ramp.len - 7); run(r, .75); is(k.leap, 'полёт короче, чем думали'); r.swipe(0, 'up'); log = run(r, .6); is(count(log, 'trick') === 1 && !log.some(e => e.type === 'boost') && k.v > 30 && k.item === 'pepper', 'незаконченный трюк наградил или наказал');
  // Рулетка ещё крутится, свайп подождал. Пустой свайп ничего не ломает
  r = start(); k = r.karts[0]; k.roulette = .2; r.swipe(0, 'up'); log = run(r, .4); is(count(log, 'use') === 1, 'свайп под рулетку забыт'); r.swipe(0, 'down'); is(!count(run(r, .4), 'use'), 'бросил пустоту');
  // Толчок
  r = start(2); [k] = r.karts; put(k, 45, -2); put(r.karts[1], 45, .6); r.step(1 / 60, []); r.swipe(0, 'right'); log = run(r, .3); is(count(log, 'shoved') === 1 && r.karts[1].d > 3 && !r.karts[1].spin && r.karts[1].v < k.v, 'толчок не отбросил'); r.swipe(0, 'left'); is(!count(run(r, .4), 'shove'), 'толчок без перезарядки');
  // Кружок толчка полон по canShove: полон, значит, взмах вбок толкает сразу
  r = start(2); [k] = r.karts; put(k, 45, -2); r.step(1 / 60, []); is(r.canShove(k), 'толкнуть можно, а кружок не полон'); r.swipe(0, 'left'); r.step(1 / 60, []); is(k.shoveDir === -1 && !r.canShove(k), 'кружок полон сразу после толчка'); run(r, 1.7); is(!k.shoveIn, 'толчок не набрался');
  Object.assign(k, { spin: 0, shake: null, hush: 0, leap: false, broom: 0 }); is(r.canShove(k), 'толчок набрался, а кружок не полон'); for (const [key, v] of [['broom', 2], ['spin', 1], ['leap', true], ['hush', .2], ['finished', 1]]) { const was = k[key]; k[key] = v; is(!r.canShove(k), `кружок полон, а толкнуть нельзя: ${key}`); k[key] = was; }
  // Помидор и кисель в обе стороны, свайпом и касанием
  for (const [item, dir, way] of [['tomato', 'up', 1], ['tomato', 'down', -1], ['kisel', 'up', 1], ['kisel', 'down', -1]]) for (const touch of [false, true]) { r = start(); k = r.karts[0]; k.item = item; if (touch) r.use(0, dir === 'down'); else r.swipe(0, dir); run(r, .4); const t = r.things[0]; is(t && Math.sign(t.s - k.s) === way && (item !== 'kisel' || way < 0 || t.up > .3), `${item} ${dir} полетел не туда`); }
  // Лужа: один наезд, и её нет, кто бы ни проехал. Краем колеса тоже наезд, а мимо — нет
  for (const [what, set, spun] of [['обычный', {}, 1], ['неуязвимый', { safe: 9 }, 0], ['крученый', { spin: 1.4 }, 0], ['с веником', { broom: 3 }, 0], ['с крышкой', { lid: 5 }, 0], ['доехавший', { finished: 1 }, 0]]) for (const human of [true, false]) for (const [side, gone] of [[0, 1], [1.7, 1], [-1.7, 1], [3, 0]]) {
    r = new Race({ track: tracks[0], seed: 3, racers: [{ human }, { human: true }] }); while (r.time < .1) r.step(1 / 60, []); [k] = r.karts; r.movers = []; put(k, 60, 0); put(r.karts[1], 300); k.v = 30; Object.assign(k, set); const at = { s: 68, d: side, up: 0, h: 0 }; r.things.push({ id: 7, kind: 'kisel', lane: 0, ...at, was: { ...at }, now: { ...at }, owner: 1, target: null, age: 2 }); r.drain(); log = []; for (let t = 0; t < .5; t += 1 / 120) { put(k, k.now.s, 0); r.step(1 / 120, [{ x: 0 }, { x: 0 }]); log.push(...r.drain()); }
    is(!r.things.length === !!gone, `лужа, ${what} ${human ? 'человек' : 'компьютер'}, сбоку ${side}: ${gone ? 'осталась' : 'пропала, хотя проехал мимо'}`); is(count(log, 'hit') === (gone && spun), `лужа, ${what}: ударов ${count(log, 'hit')}`); is(count(log, 'wipe') === (gone && !spun ? 1 : 0), `лужа, ${what}: стёрта ${count(log, 'wipe')} раз`);
  }
  // Своё не бьёт никогда: свою лужу стирает, летящий кисель и хот-дог пролетают насквозь
  for (const [kind, more] of [['kisel', { up: 0 }], ['kisel', { up: .8, v: .01 }], ['tomato', { up: .6 }]]) for (const human of [true, false]) {
    r = new Race({ track: tracks[0], seed: 3, racers: [{ human }, { human: true }] }); while (r.time < .1) r.step(1 / 60, []); [k] = r.karts; r.movers = []; put(k, 60, 0); put(r.karts[1], 300); k.v = 30; const at = { s: more.up ? 60 : 68, d: 0, h: 0, vy: 0, ...more }; r.things.push({ id: 7, kind, lane: 0, ...at, was: { ...at }, now: { ...at }, owner: 0, target: null, age: 2 }); r.drain(); log = []; for (let t = 0; t < .5; t += 1 / 120) { put(k, k.now.s, 0); r.step(1 / 120, [{ x: 0 }, { x: 0 }]); log.push(...r.drain()); }
    is(!count(log, 'hit') && !k.spin, `своё ${kind} ударило хозяина`); if (!more.up) is(!r.things.length && count(log, 'wipe') === 1, 'своя лужа не стёрлась');
  }
  // Пчела в полёте на каждой трассе: летит бросивший, летит цель, летят оба. Цель изо всех сил виляет вбок и вверх-вниз
  for (const t of TRACKS.map(p => buildTrack(p))) for (const [what, me, he] of [['летят оба', .3, .42], ['летит бросивший', .75, 1.12], ['летит цель', -.12, .2]]) for (const beat of [.35, .8]) {
    const sky = t.skies[0], g = new Race({ track: t, seed: 3, racers: [{ human: true }, { human: true }] }), [q, prey] = g.karts; t.springs = []; g.movers = []; g.boxes = []; while (g.time < .1) g.step(1 / 60, []); const lift = (k, f) => { const at = sky.s + sky.len * f, air = t.sky(at); put(k, at, 0); k.v = KART.top; if (air) { Object.assign(k, { fly: true, air: true, leap: false, hover: (air.low + air.top) / 2 }); k.up = k.now.up = k.was.up = k.hover; } };
    lift(q, me); lift(prey, he); g.step(1 / 120, []); g.drain(); q.item = 'bee'; g.use(0); let stung = 0; for (let n = 0; n < 60 * ITEMS.bee.life && !stung; n++) { const way = Math.sign(Math.sin(n / 60 / beat * Math.PI)); g.step(1 / 60, [{ x: 0, y: 0 }, { x: way * (prey.fly ? 1 : .5), y: prey.fly ? -way : 0 }]); stung = g.drain().some(e => e.type === 'hit' && e.why === 'bee' && e.i === 1); }
    is(stung, `${t.id}: Пчела не попала, ${what}, виляет раз в ${beat} с`);
  }
  // Старт: вовремя рывок, рано, поздно и стуком ничего
  for (const [at, ok, what] of [[[.3], true, 'вовремя'], [[1.5, .3], true, 'второе касание вовремя'], [[START.good[1] + .3], false, 'рано'], [[-.1], false, 'поздно'], [some(30, i => 3 - i * .1), false, 'стук']]) {
    r = new Race({ track: tracks[0], seed: 3, racers: [{ human: true }] }); const left = [...at]; log = []; while (r.time < .5) { if (left.length && -r.time <= left[0]) { r.launch(0); left.shift(); } r.step(1 / 60, []); log.push(...r.drain()); } is(count(log, 'launch') === +ok, `рывок со старта: ${what}`);
  }
  // Занос: на прямой не включается, в повороте с крепким рулём да, со слабым нет; без прыжка; поворот не круче обычного больше чем на пятую часть; выпрямил — рывок
  r = start(); k = r.karts[0]; put(k, 20); let on = false; for (let n = 0; n < 60; n++) { run(r, 1 / 60, n % 40 < 20 ? 1 : -1); on ||= !!k.drift; } is(!on, 'занос на прямой');
  const bend = tracks[1].wrap(tracks[1].lanes[0].k.reduce((b, v, i, a) => Math.abs(v) > Math.abs(a[b]) ? i : b, 0) * tracks[1].gap - 25 * K), way = Math.sign(tracks[1].curve(bend + 25 * K)), corner = x => { const g = start(1, tracks[1]), q = g.karts[0]; put(q, bend, -way * 5 * K); q.v = KART.top; const out = []; let turned = 0, last = 0; for (let n = 0; n < 48; n++) { out.push(...run(g, 1 / 60, way * x)); turned = Math.max(turned, Math.abs(q.h - last)); last = q.h; } return { g, q, out, turned }; };
  const hard = corner(.8), soft = corner(.4); is(hard.q.drift === way && hard.q.slide > .5, 'в повороте с крепким рулём занос не включился'); is(!soft.q.drift, 'занос от слабого руля'); is(hard.turned < KART.turn * 1.2 / 60 * 1.6, 'занос закрутил'); is(!count(hard.out, 'hop') && !hard.q.air, 'занос с прыжком');
  hard.q.charge = 1.2; run(hard.g, .02, way * .8); log = run(hard.g, .4, 0); is(log.some(e => e.type === 'boost' && e.why === 'drift') && !hard.q.drift, 'выпрямил руль, а рывка нет');
  // Кольцо: один раз за круг
  r = start(); k = r.karts[0]; const ring = r.track.rings[0]; put(k, ring.s - 4, ring.d); k.v = KART.top; k.fly = k.air = true; k.up = k.now.up = k.was.up = ring.up - .8; log = run(r, .3); put(k, ring.s - 4, ring.d); k.up = k.now.up = k.was.up = ring.up - .8; log.push(...run(r, .3)); is(count(log, 'ring') === 1 && log.some(e => e.why === 'ring'), 'кольцо сработало не один раз');
  // Батут: подбросил один раз, на высоту на любой трассе одну, трюк засчитан, мимо не цепляет, крыло и трюк не путает. За краем вещи земля ниже, поэтому высоту меряем до края и от самой вещи
  { // кольцо над дорогой: в прыжке даёт рывок один раз за круг, с земли не достать
    const track = buildTrack({ ...TRACKS[0], rings: [[.3, 0]] }), ring = track.rings.find(q => q.road), go = up => { const g = new Race({ track, seed: 3, racers: [{ human: true }] }); while (g.time < .1) g.step(1 / 60, []); g.movers = []; g.drain(); const q = g.karts[0]; put(q, ring.s - 4, 0); q.v = KART.top; if (up) { q.air = true; q.vy = 0; q.up = q.now.up = q.was.up = up; } return run(g, .3); };
    is(count(go(ring.up - .8), 'ring') === 1, 'кольцо над дорогой не сработало'); is(count(go(0), 'ring') === 0, 'кольцо над дорогой цепляется с земли'); }
  for (const t of TRACKS.map(p => buildTrack(p))) t.springs.forEach((p, n) => { const go = (d, v) => { const g = new Race({ track: t, seed: 3, racers: [{ human: true }] }); while (g.time < .1) g.step(1 / 60, []); const q = g.karts[0]; g.movers = []; g.drain(); put(q, p.s - 12, d); q.v = v; let top = 0; const out = [], brink = Math.min(1e9, ...t.ramps.filter(r => r.ledge).map(r => t.wrap(r.s + r.len - p.s))) + p.s; for (let i = 0; i < 240; i++) { if (i === 30) g.swipe(0, 'left'); out.push(...run(g, 1 / 60)); if (q.s < brink - 1) top = Math.max(top, q.up - t.ramp(q.s)); if (out.some(e => e.type === 'land')) break; } return { out, top, q }; };
    const hit = go(p.d, KART.top), high = SPRING.lift ** 2 / 2 / KART.gravity; is(count(hit.out, 'spring') === 1 && Math.abs(hit.top - high) < .5, `${t.id}: батут ${n + 1} подбросил на ${hit.top.toFixed(1)}, а надо ${high.toFixed(1)}`); is(count(hit.out, 'land') === 1 && count(hit.out, 'trick') === 1, `${t.id}: батут ${n + 1}: ни трюка, ни посадки`);
    is(!count(go(p.d + (p.d > 0 ? -1 : 1) * (p.r + 2.5), KART.top).out, 'spring'), `${t.id}: батут ${n + 1} цепляет мимо`); });
  // У развилки карты на разных полосах сталкиваются, а там, где дороги врозь, нет
  { const t = tracks[0], b = t.lanes[1], both = w => { const g = start(2), [p, q] = g.karts; put(p, b.s + w, 0); p.lane = 1; const j = t.join(b.s + w, 0, 1, -30); put(q, j ? j.s : b.s + w, j ? clamp(j.d + .8, 1.1 - t.edge, t.edge - 1.1) : 0); p.v = q.v = 30; return count(run(g, .1), 'bump') + Math.abs(p.push) + Math.abs(q.push); }; is(both(15) > 0, 'у развилки проезжают насквозь'); is(both(b.len / 2) === 0, 'столкнулись с разных дорог'); }
  // Конец заезда: первый доехал, второй едет, ему двадцать секунд; а брошенный телефон никто не ждёт. Одному соперники оставляют двенадцать
  for (const [busy, want] of [[true, TIME.wait], [false, 0]]) { r = new Race({ track: tracks[0], seed: 3, racers: [{ human: true }, { human: true }, { skill: 0 }] }); for (let n = 0; n < 60 * 20; n++) r.step(1 / 60, [{ x: Math.sin(n) }, { x: busy ? Math.sin(n) : 0 }]); put(r.karts[0], r.finish - 5); r.step(1 / 60, []); r.step(1 / 60, []); let sec = 0; for (let n = 0; r.phase !== 'done' && sec < 40; n++) { r.step(1 / 60, [{}, { x: busy ? Math.sin(n) : 0 }]); sec += 1 / 60; } is(Math.abs(sec - want) < .6, `после первого человека ждали ${sec.toFixed(1)} с, а надо ${want}`); }
  r = new Race({ track: tracks[0], seed: 3, racers: [{ human: true }, { skill: 0 }] }); for (let n = 0; n < 1200; n++) r.step(1 / 60, [{ x: Math.sin(n) }]); put(r.karts[1], r.finish - 5); let sec = 0; for (let n = 0; r.phase !== 'done' && sec < 40; n++) { r.step(1 / 60, [{ x: Math.sin(n) }]); sec += 1 / 60; } is(Math.abs(sec - TIME.last) < .8, `последнего ждали ${sec.toFixed(1)} с`);
  // Варенье у первого достаётся второму
  r = start(2); put(r.karts[0], 60); put(r.karts[1], 40); r.step(1 / 60, []); run(r, .1); r.karts[0].item = 'jam'; r.use(0); run(r, .05); is(r.karts[1].jam > 0 && !r.karts[0].jam, 'варенье первого пропало');
  // Под тучей закрутило: пока снимали одно, стучать не перестали, предмет цел
  r = start(); k = r.karts[0]; k.item = 'tomato'; add(r, 'cloud', 5, 9); k.wet = .9; spin(r); r.swipe(0, 'any'); r.swipe(0, 'any'); run(r, .05); for (let n = 0; n < 3; n++) { r.tap(0); r.use(0); run(r, .15); } is(k.item === 'tomato', 'стук под остатком тучи бросил предмет');
  say('Касания и свайпы проверены');
}

if (!isMainThread && workerData?.match) {
  parentPort.on('message', nth => { lines.length = 0; bad.clear(); seen.clear(); const t = performance.now(), out = nth < 0 ? gestures() : study(nth); parentPort.postMessage({ nth, out, lines, bad: [...bad], seen: [...seen], took: performance.now() - t }); });
} else if (process.argv[1]?.endsWith('match.mjs')) {
  const began = performance.now(), todo = [...TRACKS.keys(), -1], done = [];
  await Promise.all(some(4, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { match: true }, argv: process.argv.slice(2) }), next = () => { if (todo.length) w.postMessage(todo.shift()); else { w.terminate(); ok(); } };
    w.on('error', no); w.on('message', m => { done.push(m); next(); }); next();
  })));
  done.sort((a, b) => a.nth - b.nth); for (const m of done) { lines.push(...m.lines); for (const [k, v] of m.bad) for (const w of v) fail(k, w); for (const [k, v] of m.seen) seen.set(k, (seen.get(k) ?? 0) + v); }
  const all = done.filter(m => m.out).map(m => m.out); near('выгода заноса в среднем по трассам, %', mean(all.map(o => o.drift)), 1, 9); const long = all.flatMap(o => o.long); say(`Случайные заезды: ${long.length}, от ${Math.min(...long).toFixed(0)} до ${Math.max(...long).toFixed(0)} с`);

  // Баланс: один человек против семи компьютеров
  const hits = r => Object.entries(r.count[0]).filter(([e]) => e.startsWith('hit')).reduce((a, [, v]) => a + v, 0);
  const show = (kind, name, list) => { const p = mean(list.map(r => r.karts[0].place)), won = list.filter(r => r.karts[0].place === 1).length / list.length; say(`${kind} против ${name}: место в среднем ${p.toFixed(1)}, побед ${(won * 100).toFixed(0)}%, заезд ${mean(list.map(r => r.time)).toFixed(0)} с, попаданий ${mean(list.map(hits)).toFixed(1)}, бортик ${mean(list.map(r => r.walls)).toFixed(1)}, один на дороге ${(mean(list.map(r => r.alone)) * 100).toFixed(0)}% времени`); return { p, won }; };
  const [nov, mid, pro, sleep, poke, games, even] = ['nov', 'mid', 'pro', 'sleep', 'poke', 'games', 'even'].map(key => all.flatMap(o => o[key]));
  near('место новичка против .25', show('новичок', '.25', nov).p, 1.7, 4); near('новичок: ударов о бортик за заезд', mean(nov.map(r => r.walls)), 0, 6); near('новичок один на дороге, %', mean(nov.map(r => r.alone)) * 100, 0, 12);
  show('средний', '.5', mid); show('умелый', '.8', pro); if (show('спит', '.25', sleep).won) fail('спящий выиграл', '');
  near('место того, кто только тычет в экран и не рулит', show('жмёт', '.25', poke).p, 6.5, 8); near('побед у того, кто только тычет, %', poke.filter(r => r.karts[0].place === 1).length / poke.length * 100, 0, 5);
  for (const list of [nov, mid, pro]) near('длительность заезда', mean(list.map(r => r.karts[0].finished ?? r.time)), 85, 120);
  for (const o of all) say(`${o.id}: финиш новичка ${mean(o.nov.map(r => time(r.karts[0]))).toFixed(0)}, умелого ${mean(o.pro.map(r => time(r.karts[0]))).toFixed(0)} с`);

  // Сила компьютера и шанс отыграться: заезды одних компьютеров
  const sum = SKILLS.map(() => 0), forks = SKILLS.map(() => 0); let back = 0, tail = 0, swaps = 0;
  for (const g of games) g.karts.forEach(k => { sum[k.i] += k.place / games.length; forks[k.i] += (g.count[k.i].fork ?? 0) / games.length; });
  say('Место по силе:', SKILLS.map((s, i) => `${s}: ${sum[i].toFixed(1)}`).join('  ')); say('Срезок за заезд (всего их шесть):', SKILLS.map((s, i) => `${s}: ${forks[i].toFixed(1)}`).join('  ')); if (sum[7] > sum[0] - 2) fail('сила компьютера не видна', ''); if (forks[7] < forks[0] + 1) fail('сильный компьютер не любит срезки', '');
  for (const g of even) for (const k of g.karts) { swaps += (g.count[k.i].place ?? 0) / even.length; if (g.half[k.i] >= 5) { tail++; if (k.place <= 3) back++; } }
  say(`Равные соперники: из 5–8 места в середине в тройку к финишу ${(back / tail * 100).toFixed(0)}%, смен мест за заезд ${(swaps / 2).toFixed(0)}`); near('шанс отыграться, %', back / tail * 100, 8, 40);

  // Все ветки правил сыграли
  const must = ['light', 'go', 'launch', 'hop', 'spark', 'box', 'block', 'wall', 'bump', 'jump', 'land', 'rain', 'lap', 'place', 'finish', 'end', 'trick', 'step', 'draft', 'shove', 'shoved', 'jam', 'fork', 'glide', 'touchdown', 'ring', 'tube', 'spring', 'wipe',
    ...['spin', 'rain', 'jam', 'magnet'].flatMap(w => [`shake ${w}`, `shaken ${w}`]),
    ...['drift', 'pad', 'pepper', 'start', 'magnet', 'trick', 'draft', 'shaken', 'ring'].map(w => `boost ${w}`), ...['kisel', 'tomato', 'bee', 'mover', 'broom'].map(w => `hit ${w}`), ...Object.keys(ITEMS).flatMap(i => [`item ${i}`, `use ${i}`])];
  for (const m of must) if (!seen.has(m)) fail('ни разу не случилось', m); for (const s of seen.keys()) if (!must.includes(s)) fail('лишнее событие', s);
  say('События:', [...seen].map(([k, v]) => `${k} ${v}`).join(', ')); say(`Считалось ${((performance.now() - began) / 1000).toFixed(0)} с; по трассам ${done.map(m => (m.took / 1000).toFixed(0)).join(', ')}`);
  if (bad.size) { say('\nПЛОХО'); for (const [what, where] of bad) say(`- ${what}: ${where.length} раз. ${where.slice(0, 3).join('; ')}`); process.exitCode = 1; } else say('\nВсё сошлось');
  console.log(lines.join('\n'));
}
