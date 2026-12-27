// Проверка правил без браузера: node Games/zanos/match.mjs [сколько случайных партий]
// Рука у людей здесь с задержкой, дрожью и настоящим рулём «Пульта», поэтому видно, по силам ли игра новичку.
import { Game, clamp } from './public/rules.js';
import { Driver, LEVELS } from './public/bot.js';
import { random, buildTrack, THEMES } from './public/track.js';
import { Wheel } from './public/wheel.js';
import { AIR } from './public/numbers.js';
import { Wheel as Phone } from '../../console/phone/tilt.js';

const RAD = Math.PI / 180, mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), bad = new Map(), seen = new Set();
const fail = (what, where) => { if (!bad.has(what)) bad.set(what, []); bad.get(what).push(where); };

/* ---------- человек: глаза → рука → датчик телефона → сеть → фильтр игры ---------- */
const PEOPLE = {
  новичок: { skill: .05, greed: .7, delay: .42, over: 1.5, shake: 2.2, net: .06, blur: 1.8, lead: .35 },
  средний: { skill: .45, greed: .55, delay: .3, over: 1.2, shake: 1.4, net: .05, blur: 1.1, lead: .8 },
  умелый: { skill: .95, greed: .6, delay: .2, over: 1, shake: .8, net: .04, blur: .5, lead: 1 },
};
export class Human {
  roll = 0; speed = 0; sensor = 0; t = 0; mail = []; sent = 0; hold = false; fingers = []; nextRead = 0; nextSend = 0; frame = 0;
  constructor(kind, rnd) {
    const p = PEOPLE[kind]; Object.assign(this, { p, rnd, base: rnd() < .8 ? 90 : 0, phone: new Phone(), wheel: new Wheel() }); // чаще держат боком
    // телевизор тоже опаздывает
    this.head = new Driver(p, rnd); this.head.delay = p.delay + .06; this.head.blur = p.blur; this.head.lead = (p.delay + .1) * p.lead;
  }
  think(car, game, dt) {
    const { p, rnd } = this, { x, hold } = this.head.act(car, game, dt); this.t += dt;
    const need = Math.min(1.6, Math.abs(x) * p.over), bend = (-.55 + Math.sqrt(.3025 + 1.8 * Math.min(1, need))) / .9,
      want = Math.abs(x) < .02 ? 0 : Math.sign(x) * (.07 + bend * .85 + Math.max(0, need - 1) * .9) * 35;
    this.speed = clamp(this.speed + clamp((want - this.roll) * 220 - this.speed * 24, -9000, 9000) * dt, -650, 650); this.roll += this.speed * dt;
    const angle = (this.base + this.roll + p.shake * (Math.sin(this.t * 55) * .6 + Math.sin(this.t * 43 + 1) * .4 + 1.6 * Math.sin(this.t * 2.3 + this.base))) * RAD,
      tip = 20 * RAD;
    if (this.t >= this.nextRead) {
      this.nextRead += 1 / 60;
      const v = this.phone.read([[0], [0], [-Math.sin(angle) * Math.cos(tip), Math.cos(angle) * Math.cos(tip), Math.sin(tip)]], this.t * 1000 + 1);
      this.sensor += (v - this.sensor) * .6;
    }
    if (this.t >= this.nextSend) { this.nextSend = this.t + .014 + rnd() * .012; this.mail.push([this.t + p.net * (.6 + .8 * rnd()), this.sensor]); }
    while (this.mail.length && this.mail[0][0] <= this.t) this.sent = this.mail.shift()[1];
    if (hold !== this.hold) { this.hold = hold; this.fingers.push([this.t + p.net, hold]); }
    while (this.fingers.length && this.fingers[0][0] <= this.t) car.input.hold = this.fingers.shift()[1];
    this.frame += dt; if (this.frame >= 1 / 60 - 1e-6) { car.input.x = this.wheel.read(this.sent, this.frame); this.frame = 0; }
  }
}

/* ---------- странные игроки ---------- */
const ODD = {
  спит: () => ({ think() {} }),
  держит: () => ({ think(car) { car.input = { x: 0, hold: true }; } }),
  упёрся: rnd => { const x = rnd() < .5 ? -1 : 1; return { think(car) { car.input = { x, hold: true }; } }; },
  крутит: () => { let t = 0; return { think(car, g, dt) { t += dt; car.input = { x: Math.sin(t * 5), hold: true }; } }; },
  наугад: rnd => {
    let left = 0; return { think(car, g, dt) { if ((left -= dt) < 0) { left = rnd() * .8; car.input = { x: rnd() * 2 - 1, hold: rnd() < .6 }; } } };
  },
  стучит: rnd => { let on = false; return { think(car) { on = !on; car.input = { x: rnd() * 2 - 1, hold: on }; } }; },
  // держит по часам и в одну сторону, на экран не смотрит: самый выгодный способ не играть
  вслепую: rnd => { let t = 0; const x = rnd() < .5 ? -.6 : .6; return { think(car, g, dt) { t += dt; car.input = { x, hold: t % 2.5 < 2 }; } }; },
};
/* ---------- смотрят на дорогу, но крутят телефон до упора ---------- */
const ahead = (car, g) => g.track.curve(car.s + car.v * .5);
const WILD = {
  // отпускает, только когда испугался: край близко, а увидел он его с опозданием
  неуклюжий: () => {
    let scared = 0, t = 0; const past = [];
    return { think(car, g, dt) {
      const bend = ahead(car, g), on = Math.abs(bend) > .005; t += dt; scared -= dt; past.push([t, car.d]);
      while (past.length > 1 && past[1][0] <= t - .45) past.shift(); const d = past[0][1];
      if (g.track.half - Math.abs(d) < 2.5 && scared < 0) scared = .8;
      car.input = scared > 0 ? { x: -Math.sign(d) * .7, hold: false } : { x: on ? Math.sign(bend) : clamp(-d * .15, -1, 1), hold: on };
    } };
  },
  // понял подсказку «держите и рулите в поворот» дословно
  дословно: () => { let t = 0; return { think(car, g, dt) { t += dt; const bend = ahead(car, g); car.input = { x: Math.abs(bend) > .002 ? Math.sign(bend) : 0, hold: t % 3 < 2.6 }; } }; },
};
const driver = (kind, rnd) => typeof kind === 'number' ? new Driver({ skill: kind, greed: rnd() }, rnd) : ODD[kind] ? ODD[kind](rnd) : WILD[kind] ? WILD[kind](rnd) : new Human(kind, rnd);
const crew = (kinds, rnd) => kinds.map(kind => ({ bot: driver(kind, rnd) }));

/* ---------- одна партия под присмотром ---------- */
export function play(kinds, seed, { fps = 60, uneven = false, leave = false, solo = false } = {}) {
  const rnd = random(seed * 31 + 7), game = new Game(crew(kinds, rnd), { seed, solo }), name = `партия ${seed} (${kinds.join(', ')})`,
    count = kinds.map(() => ({ first: 0, off: 0, bank: 0 })), was = [], still = kinds.map(() => 0);
  let real = 0, gap = 0; const places = [];
  game.start();
  while (game.phase !== 'end') {
    if (game.phase === 'lights' && uneven) for (const c of game.cars) c.input = { x: 0, hold: rnd() < .3 }; // кто-то жмёт раньше зелёного
    const dt = uneven ? .004 + rnd() * .046 : 1 / fps; game.step(rnd() < .01 && uneven ? 0 : dt); real += dt;
    if (real > 600) { fail('партия не кончилась', name); break; }
    if (leave && rnd() < dt / 45) {
      const left = game.cars.filter(c => !c.gone);
      if (left.length > 1) game.leave(left[Math.floor(rnd() * left.length)].seat, new Driver({ skill: 0 }, rnd));
    }
    for (const e of game.events.splice(0)) {
      seen.add(e.type === 'raise' ? `raise ${e.why}` : e.strike ? 'strike' : e.type); const c = count[e.car?.seat];
      if (e.type === 'bank') { c.bank++; if (game.race === 1) c.first++; } if (e.type === 'off') c.off++;
      if (e.type === 'finish') places.push(e.place);
      if (e.points !== undefined && !(e.points >= 0 && e.points % 10 === 0)) fail(`странные очки ${e.type} ${e.points}`, name);
    }
    if (game.phase !== 'race') continue;
    const run = game.cars.filter(c => !c.done && (c.mode === 'road' || c.air === 'jump')).map(c => c.s);
    if (run.length > 1) gap = Math.max(gap, Math.max(...run) - Math.min(...run));
    for (const c of game.cars) {
      const w = was[c.seat]; if (![c.s, c.d, c.v, c.u, c.x, c.y, c.angle, c.roll, c.score].every(Number.isFinite)) fail('не число', name);
      if (c.mode === 'road' && Math.abs(c.d) > game.track.half + .6) fail('на дороге, но за краем', name);
      if (c.y < AIR.water - .2) fail('провалилась', name);
      if (w && w.race === game.race && c.s < w.s - .4 && c.mode !== 'drop') { if (w.s - c.s > 1.5) fail('рывок назад', name); }
      still[c.seat] = game.raced > 3 && c.mode === 'road' && c.v < 6 ? still[c.seat] + dt : 0; if (still[c.seat] > 1.5) fail('застряла', name);
      was[c.seat] = { s: c.s, race: game.race };
    }
  }
  for (const c of game.cars) if (Object.values(c.totals).reduce((a, b) => a + b) !== c.score) fail('очки по частям не сходятся', name);
  if (places.length !== kinds.length * 3) fail('финишировали не все', name);
  if (gap > 60) fail(`отстала на ${Math.round(gap)} м`, name); // дальше машину с дивана уже не разглядеть
  return { real, scores: game.cars.map(c => c.score), count, gap, game };
}

if (process.argv[1]?.endsWith('match.mjs')) {
  const N = Number(process.argv[2]) || 120, say = (...a) => console.log(...a);
  // 1. Дороги: длина, и сама себя не пересекает
  const long = [];
  for (const theme of THEMES) for (let seed = 1; seed <= 150; seed++) {
    const t = buildTrack(theme, seed); long.push(t.finish);
    if (t.a.some(a => Math.abs(a) > 100 * RAD)) fail('дорога повернула назад', `${theme.id} ${seed}`);
  }
  say(`Дороги: ${long.length}, от ${Math.min(...long)} до ${Math.max(...long)} м`);
  // 2. Одинаково при любой частоте кадров. Рука одна и та же, поэтому сравниваем до последнего очка.
  const script = () => {
    let t = 0; return { think(car, g, dt) { t += dt; const k = Math.floor(t * 4); car.input = { x: Math.sin(k * 1.7) * 1.2, hold: k % 7 < 5 }; } };
  };
  const at = (fps, solo) => {
    const cars = Array.from({ length: 4 }, (_, i) => ({ bot: i % 2 ? script() : new Driver({ skill: .2 * i }, random(i + 1)) })), g = new Game(cars, { seed: 5, solo });
    g.start(); for (let t = 0; g.phase !== 'end' && t < 600; t += 1 / fps) g.step(1 / fps);
    return g.cars.map(c => `${c.score}/${c.s.toFixed(3)}`).join(' ');
  };
  const same = [false, true].every(solo => {
    const rates = [30, 60, 120, 144].map(fps => at(fps, solo)); if (new Set(rates).size > 1) fail('частота кадров меняет заезд', rates.join(' | ')); return new Set(rates).size === 1;
  });
  say('30, 60, 120 и 144 кадра в секунду:', same ? 'одно и то же' : 'РАЗНОЕ');
  // 3. Никто ничего не делает
  const idle = play(['спит', 'спит', 'спит', 'спит'], 3);
  say(`Никто ничего не нажимает: партия ${Math.round(idle.real)} с, вылетов ${idle.count.reduce((n, c) => n + c.off, 0)}`);
  // 4. Случайные составы, рваные кадры, люди уходят
  const pool = [...Object.keys(ODD), ...Object.keys(WILD), ...Object.keys(PEOPLE), 0, .3, .6, .9], times = [], gaps = [], rnd = random(11);
  for (let seed = 1; seed <= N; seed++) {
    const n = 1 + seed % 4, who = Array.from({ length: n }, () => pool[Math.floor(rnd() * pool.length)]), solo = n === 1; // один человек всегда едет с тремя компьютерами
    const r = play(solo ? [...who, ...LEVELS[seed % LEVELS.length]] : who, seed, { uneven: true, leave: !solo && seed % 2 === 0, solo });
    times.push(r.real); gaps.push(r.gap);
  }
  say(`Случайные партии: ${N}, от ${Math.round(Math.min(...times))} до ${Math.round(Math.max(...times))} с, отставший не дальше ${Math.round(Math.max(...gaps))} м`);
  // 5. Умение должно быть видно в очках, а новичок заносит уже в первом заезде
  const points = {};
  for (const kind of [...Object.keys(PEOPLE), ...Object.keys(WILD), ...Object.keys(ODD)]) {
    const rs = Array.from({ length: 12 }, (_, i) => play([kind, ...LEVELS[1]], i + 1, { solo: true })), mine = rs.map(r => r.count[0]);
    points[kind] = mean(rs.map(r => r.scores[0]));
    say(`${kind.padEnd(9)} очков ${String(Math.round(points[kind])).padStart(5)}, заносов в первом заезде ${mean(mine.map(c => c.first)).toFixed(1).padStart(4)}, вылетов за партию ${mean(mine.map(c => c.off)).toFixed(1).padStart(4)}`);
    if (!ODD[kind] && Math.min(...mine.map(c => c.first)) < 3) fail('мало заносов в первом заезде', kind);
    if (ODD[kind] && points[kind] > points.новичок) fail('не смотреть на экран выгоднее, чем играть', kind);
  }
  if (!(points.умелый > points.средний && points.средний > points.новичок * 1.2)) fail('умение не видно в очках', JSON.stringify(points));
  // 6. Все ветки правил сыграли
  const all = ['phase', 'lamp', 'go', 'early', 'launch', 'slide', 'swap', 'raise swap', 'raise edge', 'raise near', 'raise tandem', 'bank', 'burst', 'scrape', 'bump', 'off', 'push', 'splash', 'back', 'jump', 'stunt', 'flop', 'land', 'cone', 'strike', 'finish'],
    miss = all.filter(e => !seen.has(e));
  if (miss.length) fail('ветка ни разу не сыграла', miss.join(', '));
  for (const [what, where] of bad) say(`ОШИБКА: ${what}, раз: ${where.length}. ${where.slice(0, 3).join('; ')}`);
  say(bad.size ? '' : 'Ошибок нет'); process.exitCode = bad.size ? 1 : 0;
}
