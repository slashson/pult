// Правила: партия, заезд, машина на дороге и в воздухе. Ни Pult, ни Three.js здесь нет, поэтому всё проверяется без браузера.
// Время идёт ровными шагами по TICK, сколько бы кадров ни рисовал экран: заезд одинаковый при 30, 60 и 120 кадрах в секунду.
import { RACES, FINAL_RATE, TIME, DRIVE, HIT, DRIFT, POINTS, AIR } from './numbers.js';
import { buildTrack, THEMES, random } from './track.js';

export const TICK = 1 / 120, GRID = 0;
const DEG = Math.PI / 180, TURN = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (dt, time) => 1 - Math.exp(-dt / time);
// Как сильно поворот выносит наружу в заносе: чем горячее резина, тем сильнее
export const pull = heat => DRIFT.carry * (1 + heat * DRIFT.heat);

export class Game {
  phase = 'wait'; race = 0; clock = 0; time = 0; raced = 0; // clock: сколько идёт эта часть партии, time: вся партия, raced: время заезда
  rate = 1; wish = 1; slowFor = 0; events = []; cars = []; track = null; link = []; heroes = []; #left = 0; #rnd;

  // crew: по одному на машину, { bot } у компьютера. Места на старте по порядку, слева направо.
  constructor(crew, { seed = 1, solo = false } = {}) {
    this.seed = seed; this.solo = solo; this.#rnd = random(seed * 7919 + 17); // solo: играет один человек, он на первом месте
    this.cars = crew.map((who, seat) => ({
      seat, who, bot: who.bot ?? null, input: { x: 0, hold: false }, score: 0, best: 0, flights: 0,
      totals: { drift: 0, place: 0, air: 0, extra: 0 },
    }));
    // все сразу: картинка собирает их до начала партии
    this.tracks = Array.from({ length: RACES }, (_, n) => buildTrack(THEMES[n % THEMES.length], Math.floor(this.#rnd() * 1e9)));
    this.#lay(0);
  }

  get theme() { return this.track.theme; }
  get factor() { return this.race === RACES ? FINAL_RATE : 1; } // последний заезд дороже
  get until() { return { intro: TIME.intro, results: TIME.results, final: TIME.final }[this.phase] ?? 0; } // сколько длится эта часть партии
  // Кто впереди по очкам. Ушедшие не в счёт, если остался хоть кто-то
  winners() {
    const list = this.cars.some(c => !c.gone) ? this.cars.filter(c => !c.gone) : this.cars, best = Math.max(...list.map(c => c.score));
    return list.filter(c => c.score === best);
  }
  tell(type, data) { this.events.push({ type, ...data }); if (this.events.length > 400) this.events.shift(); }
  lane(seat) {
    if (this.solo && seat < 2) seat = 1 - seat; // играет один: он ближе к середине
    const n = this.cars.length, step = Math.min(3.9, (this.track.width - 4) / Math.max(1, n - 1));
    return (seat - (n - 1) / 2) * step;
  }
  // Крайним в первом повороте тесно, поэтому за партию все стоят с краю поровну. Последний заезд дороже, он идёт за два.
  #slot(seat, n) {
    const { length } = this.cars; if (this.solo || length < 3) return seat;
    return length === 3 ? (seat + n) % 3 : n === RACES - 1 ? seat ^ 1 : seat;
  }

  // Человек ушёл: машину дальше ведёт компьютер, в победители она не попадёт
  leave(seat, bot) {
    const car = this.cars[seat]; car.gone = true; car.bot = bot; car.input = { x: 0, hold: false };
    if (this.phase === 'final') this.heroes = this.winners();
  }

  /* ---------- партия ---------- */
  start() { if (this.phase === 'wait') this.#next(); }

  // Прошло dt секунд. Остаток меньше шага доедет в следующий кадр, а картинка сгладит его через mix.
  step(dt) {
    this.#left += dt;
    while (this.#left >= TICK - 1e-9) { this.#left = Math.max(0, this.#left - TICK); this.#tick(); }
  }
  get mix() { return this.#left / TICK; }

  #lay(n) {
    this.track = this.tracks[n]; this.cones = this.track.cones.map(c => ({ ...c, down: false }));
    this.pins = new Map(); this.finished = []; this.raced = 0; this.link = [];
    for (const car of this.cars) Object.assign(car, {
      s: GRID, d: this.lane(this.#slot(car.seat, n)), u: 0, v: 0, shove: 0, shovedBy: null, shovedAt: -9, x: 0, hold: false, mode: 'road', wait: 0, ghost: 0,
      holding: false, side: 0, leg: 0, peak: 0, heat: 0, held: 0, idle: 0, angle: 0, lean: 0, base: 0, mult: 1, edge: 0,
      nearFor: 0, nearAt: -9, together: 0, tandemAt: -9, boost: 0, twirl: 0, way: 1, kerb: false, scrape: 0, bumpAt: -9,
      y: 0, vy: 0, roll: 0, spin: 0, tumble: 0, air: '', race: 0, parts: { drift: 0, place: 0, air: 0, extra: 0 }, place: 0,
      passed: GRID, done: false, doneAt: 0, stop: 0, whirl: 0, spinning: 0, early: false, quick: false, was: null,
    });
    for (const car of this.cars) car.was = this.#pose(car);
  }
  #next() {
    if (this.race) this.#lay(this.race);
    this.race++; this.#to('intro');
  }
  #to(phase) {
    this.phase = phase; this.clock = 0; this.tell('phase', { phase });
    if (phase === 'lights') {
      this.green = TIME.lights + TIME.green[0] + (TIME.green[1] - TIME.green[0]) * this.#rnd(); this.lamps = 0;
      for (const car of this.cars) { car.early = car.quick = false; car.tapped = -9; }
    }
    if (phase === 'race') this.raced = 0;
    if (phase === 'final') this.heroes = this.winners();
    if (phase === 'results') this.table = [...this.cars].sort((a, b) => !!a.gone - !!b.gone || b.score - a.score || b.race - a.race || a.seat - b.seat);
  }

  #tick() {
    // Замедление касается всех сразу, поэтому только там, где все смотрят на одно: общий прыжок и финиш
    if (this.slowFor > 0) { this.slowFor -= TICK; if (this.slowFor <= 0) this.wish = 1; }
    this.rate += (this.wish - this.rate) * ease(TICK, .12); if (Math.abs(this.rate - this.wish) < .002) this.rate = this.wish;
    const dt = TICK * this.rate; this.clock += dt; this.time += dt;
    for (const car of this.cars) this.#listen(car, dt);
    if (this.phase === 'intro') { if (this.clock >= TIME.intro) this.#to('lights'); }
    else if (this.phase === 'lights') this.#lights();
    else if (this.phase === 'race' || this.phase === 'finish') this.#race(dt);
    else if (this.phase === 'results') { this.#race(dt); if (this.clock >= TIME.results) this.#next(); }
    else if (this.phase === 'final') { this.#race(dt); if (this.clock >= TIME.final) this.#to('end'); }
  }
  slow(seconds, rate) { this.slowFor = Math.max(this.slowFor, seconds); this.wish = rate; }

  #listen(car, dt) {
    car.was = this.#pose(car);
    car.x += (clamp(car.input.x, -1, 1) - car.x) * ease(dt, .035); if (Math.abs(car.x) < .001) car.x = 0;
    car.pressed = car.input.hold && !car.hold; car.hold = !!car.input.hold;
  }
  // Где машина была шаг назад: картинка рисует её между двумя шагами
  #pose = car => ({ s: car.s, d: car.d, y: car.y, angle: car.angle, lean: car.lean, roll: car.roll, tumble: car.tumble, spinning: car.spinning,
    u: car.u });

  #lights() {
    const lamps = Math.min(3, Math.floor(this.clock / (TIME.lights / 3)) + 1);
    if (lamps !== this.lamps && this.clock < this.green) { this.lamps = lamps; this.tell('lamp', { n: lamps }); }
    for (const car of this.cars) if (car.pressed) {
      const lucky = this.#tap(car); if (lucky && this.clock > this.green - .12) car.quick = true; // чуть-чуть раньше зелёного прощаем
      else if (!car.early) { car.early = true; this.tell('early', { car }); }
    }
    if (this.clock < this.green) return;
    this.lamps = 0; this.#to('race'); this.tell('go');
  }

  // Поспешить на старте не страшно: можно нажать ещё раз. Но не подряд, иначе рывок всегда доставался бы тому, кто просто стучит.
  #tap(car) { const lucky = this.time - car.tapped > .45; car.tapped = this.time; return lucky; }

  /* ---------- заезд ---------- */
  #race(dt) {
    this.raced += dt;
    const { cars } = this, run = cars.filter(c => !c.done);
    // Лидера чуть придерживаем, отставшего подтягиваем: все остаются на одном экране. К финишу помощь слабеет.
    let lead = -Infinity, tail = Infinity; for (const c of run) { lead = Math.max(lead, c.s); tail = Math.min(tail, c.s); }
    const last = clamp((this.track.finish - lead) / 260, .35, 1);
    const { stretch, far } = DRIVE;
    for (const car of cars) {
      const gap = lead - car.s, near = clamp(gap / stretch) * DRIVE.behind - clamp((car.s - tail) / stretch) * DRIVE.ahead;
      car.help = car.done ? 0 : near * last + clamp((gap - far) / far) * DRIVE.rescue;
      if (this.solo && car.seat && !car.done) car.help += this.#yield(car, cars[0]) + this.#company(car, cars[0]);
      if (car.bot && !car.done) car.bot.think(car, this, dt);
      if (car.mode === 'road') this.#drive(car, dt); else this.#fly(car, dt);
      car.ghost = Math.max(0, car.ghost - dt);
    }
    this.#touch(); this.#pairs(dt);
    if (this.phase === 'race' || this.phase === 'finish') this.#line();
  }

  // Соперник за спиной у человека заслонил бы ему машину: вплотную сзади он отпускает газ, а сбоку, наоборот, жмёт и выходит бок о бок
  #yield(car, me) {
    const back = me.s - car.s, aside = Math.abs(me.d - car.d); if (back < 1 || back > 13 || me.mode !== 'road') return 0;
    return (aside < 3 ? -DRIVE.yield : DRIVE.pass) * clamp((13 - back) / 4) * clamp(Math.abs(aside - 3) * 1.5);
  }

  // Соперники держатся на виду, чуть впереди человека. К финишу все сходятся, а кто первый, решает последний рывок.
  #company(car, me) {
    const left = this.track.finish - me.s, [from, to] = DRIVE.close, t = clamp((left - to) / (from - to));
    return clamp((me.s + DRIVE.last + (DRIVE.show[car.seat] - DRIVE.last) * t - car.s) / 24, -1, 1) * DRIVE.pull * clamp(left / 120);
  }

  #drive(car, dt) {
    const { track } = this, lim = track.half, k = track.curve(car.s), throwOut = k * car.v * car.v; // поворот вправо выносит влево
    // нажали на зелёный
    if (this.raced < .5 && !car.boost && (car.quick || car.pressed && this.#tap(car))) {
      car.quick = false; car.boost = 1.5; this.tell('launch', { car });
    }
    if (car.done) return this.#rest(car, dt);

    this.#slide(car, dt);
    const out = Math.sign(car.d), room = lim - Math.abs(car.d);
    let want;
    if (car.side) {
      const near = clamp((lim - car.d * Math.sign(car.x)) / DRIFT.soft), bend = clamp(Math.abs(k) / .0075);
      want = car.x * DRIFT.steer * near * (DRIFT.flat + (1 - DRIFT.flat) * bend) - throwOut * pull(car.heat);
    }
    else {
      want = car.x * DRIVE.steer - throwOut * DRIVE.carry;
      if (want * out > 0) want = out * Math.min(Math.abs(want), Math.max(0, room - .4) * 3.2); // без заноса машина сама держится за край
    }
    car.u += (want - car.u) * ease(dt, car.side ? DRIFT.slip : DRIVE.grip);
    car.shove *= Math.exp(-dt / HIT.fade); if (Math.abs(car.shove) < .05) car.shove = 0;
    car.d += (car.u + car.shove) * dt;

    car.kerb = lim - Math.abs(car.d) < 1; car.scrape = Math.max(0, car.scrape - dt);
    const angle = car.twirl ? 4 : Math.abs(car.angle) / DRIFT.angle[1];
    const top = DRIVE.speed * (1 + car.help) * (car.boost > 0 ? DRIVE.boost : 1) * (1 - DRIFT.drag * angle)
      * (car.kerb && !car.side ? DRIVE.kerb : 1) * (car.scrape ? .84 : 1);
    car.v += (top - car.v) * ease(dt, car.v < top ? DRIVE.gather * (car.boost > 0 ? .35 : .55) : .5);
    car.boost = Math.max(0, car.boost - dt);
    car.s += car.v * Math.cos(Math.atan2(car.u, Math.max(8, car.v))) / Math.max(.5, 1 - k * car.d) * dt;
    this.#lean(car, throwOut, dt); this.#edge(car, dt); if (car.mode !== 'road') return;

    // Трамплин: улетают все и всегда, вопрос только, сколько раз успеют перевернуться
    car.y = track.height(car.s);
    const before = car.passed; car.passed = car.s; // не «где был шаг назад»: через край могли и подтолкнуть
    for (const r of track.ramps) if (before < r.s + r.len && car.s >= r.s + r.len) {
      this.#bank(car, true); this.#straighten(car); Object.assign(car, { mode: 'air', air: 'jump', y: r.high, vy: AIR.jump, roll: 0, spin: 0, tumble: 0, u: car.u * .3 });
      this.tell('jump', { car }); if (this.cars.filter(c => c.air === 'jump' && c.mode === 'air').length === 1) this.slow(AIR.slow[0], AIR.slow[1]);
    }
    this.#pinsHit(car);
  }

  // Кнопка держит занос, наклон решает, куда и насколько боком
  #slide(car, dt) {
    if (car.twirl > 0) { // крутится и не слушается
      car.twirl -= dt; car.angle += car.way * 640 * dt; car.boost = 0;
      if (car.twirl <= 0) this.#straighten(car);
      return;
    }
    if (!car.hold) {
      if (car.holding) this.#bank(car, false); car.holding = false; car.side = 0;
      car.heat = Math.max(0, car.heat - dt * DRIFT.cool); car.angle += (0 - car.angle) * ease(dt, .12); return;
    }
    if (!car.holding) Object.assign(car, { holding: true, held: 0, base: 0, mult: 1, leg: 0, peak: 0, idle: 0, edge: 0, side: 0 });
    const power = Math.abs(car.x), way = Math.sign(car.x);
    if (!car.side && power > DRIFT.start) { car.side = car.leant = way; car.leg = 0; car.peak = 0; car.idle = 0; this.tell('slide', { car, side: way }); }
    else if (car.side && way !== car.side && power > DRIFT.swap) {
      // Перекладка: из поворота сразу в следующий, в другую сторону. Виляние на месте не считается.
      const into = Math.max(this.track.curve(car.s) * way, this.track.curve(car.s + car.v * .6) * way) > .005;
      if (into && way !== car.leant && car.leg >= POINTS.leg && car.peak > 26) {
        car.leant = way; this.#raise(car, 'swap'); car.heat = Math.max(0, car.heat - DRIFT.relief);
      }
      car.side = way; car.leg = 0; car.peak = 0; this.tell('swap', { car, side: way });
    }
    const [low, high] = DRIFT.angle, want = car.side ? car.side * (way === car.side ? low + (high - low) * power : 6) : 0;
    car.angle += (want - car.angle) * ease(dt, .15);
    if (!car.side) return;
    const now = Math.abs(car.angle), [cold, hot] = DRIFT.warm; car.leg += dt; car.held += dt; car.peak = Math.max(car.peak, now);
    car.heat += (cold + (hot - cold) * clamp((now - low) / (high - low))) * dt;
    if (car.heat > DRIFT.burst) { // пережгли резину: машину раскрутило, очки сгорели
      const lost = this.pot(car);
      Object.assign(car, { base: 0, mult: 1, held: 0, side: 0, holding: false, twirl: DRIFT.twirl, way: car.side, heat: 2 });
      return this.tell('burst', { car, lost });
    }
    // Занос в поворот дороже, чем виляние на прямой или в другую сторону
    const bend = clamp(this.track.curve(car.s) * car.side / .0075);
    if (now > 14 && !car.scrape) car.base += POINTS.second * (now / 45) * (POINTS.straight + (1 - POINTS.straight) * bend) * clamp(car.v / 20) * dt;
    car.idle = now < 14 ? car.idle + dt : 0;
    if (car.idle > DRIFT.idle) { this.#bank(car, true); car.holding = true; car.side = 0; car.held = car.base = car.idle = 0; car.mult = 1; }
  }
  // Раскрутило: полные обороты отбрасываем, а остаток машина довернёт сама
  #straighten(car) { const full = Math.round(car.angle / 360) * 360; car.angle -= full; if (car.was) car.was.angle -= full; car.twirl = 0; }
  #raise(car, why, other) { if (car.mult < POINTS.mult) car.mult++; this.tell('raise', { car, why, other, mult: car.mult }); }
  pot(car) { return Math.round(car.base * car.mult / 10) * 10 * this.factor; }

  // Занос закончился хорошо: очки в копилку, машина получает рывок
  #bank(car, keep) {
    const points = this.pot(car), { held, mult } = car;
    if (!keep) { car.side = 0; car.holding = false; }
    if (held < .45 || points < 20) { car.base = 0; car.held = 0; return; }
    this.#give(car, points, 'drift'); car.boost = Math.max(car.boost, Math.min(DRIFT.boost[1], held * DRIFT.boost[0]));
    car.best = Math.max(car.best, points); this.tell('bank', { car, points, mult, held }); car.base = 0; car.held = 0;
    car.mult = 1; if (keep) { car.side = 0; car.holding = false; }
  }
  #give(car, points, part) { car.score += points; car.race += points; car.parts[part] += points; car.totals[part] += points; }

  // Куда смотрит кузов кроме угла заноса: чуть в сторону хода, и крен наружу поворота
  #lean(car, throwOut, dt) {
    const want = clamp(-throwOut * .006 + car.u * .012, -.2, .2) * (car.side ? 1.5 : 1); car.lean += (want - car.lean) * ease(dt, .14);
  }

  #edge(car, dt) {
    const { track } = this, lim = track.half, side = Math.sign(car.d), over = Math.abs(car.d) - lim;
    if (track.rail(car.s, side)) {
      // Отбойник: искры, множитель сгорел, но занос продолжается
      const wide = 1.1 + 1.1 * Math.sin(Math.min(90, Math.abs(car.angle)) * DEG), hit = Math.abs(car.d) + wide - (lim + 1.1);
      if (hit > 0) {
        const speed = (car.u + car.shove) * side; car.d -= side * Math.min(hit, 12 * dt); // не рывком
        if (speed > 0) { car.u = -side * Math.min(3, speed * .3); car.shove = 0; }
        if (!car.scrape) this.tell('scrape', { car, side, speed: Math.max(0, speed) });
        car.scrape = .3; if (speed > 2.5) car.mult = 1;
      }
    } else if (over > .35) {
      const speed = (car.u + car.shove) * side;
      if (car.side || speed > HIT.fling[this.#shoved(car) ? 1 : 0]) return this.#leave(car, side, Math.max(5, speed)); // улетел
      car.d = side * (lim + .35); if (speed > 0) { car.u = 0; car.shove = 0; }
    }
    // «По краю»: занос вплотную к наружному краю поднимает множитель, но не чаще раза за подход. У внутреннего риска нет, там руль сам слабеет.
    if (car.side && car.d * car.side < 0 && Math.abs(car.angle) > 20 && -over < POINTS.edge) { if (car.edge >= 0) {
      car.edge += dt; if (car.edge > .22) { car.edge = -1; this.#raise(car, 'edge'); }
    } }
    else if (-over > POINTS.edge + 1.2) car.edge = 0;
  }

  // Кто толкнул машину только что, если толчок ещё чувствуется
  #shoved(car) { return this.raced - car.shovedAt < 1.2 && Math.abs(car.shove) > 1 ? car.shovedBy : null; }

  /* ---------- в воздухе ---------- */
  #leave(car, side, speed) {
    const lost = this.pot(car), by = this.#shoved(car);
    Object.assign(car, {
      mode: 'air', air: 'off', off: side, vy: AIR.off, y: 0, roll: 0, spin: 0, tumble: 0, u: side * clamp(speed, AIR.side[0], AIR.side[1]),
      shove: 0, side: 0, holding: false, base: 0, mult: 1, held: 0, heat: 0, boost: 0, burnt: lost,
    });
    this.#straighten(car); car.flights++; this.tell('off', { car, side, lost, by });
    // Полёт это шоу: одному замедляем каждый, компании только тот, в котором сгорело много
    if (this.solo ? car.seat === 0 : lost >= AIR.show * this.factor) this.slow(...(this.solo ? AIR.alone : AIR.crowd));
    if (by && !by.done) {
      this.#give(by, POINTS.push * this.factor, 'extra'); this.tell('push', { car: by, other: car, points: POINTS.push * this.factor });
    }
  }

  #fly(car, dt) {
    if (car.mode === 'sunk') { car.wait -= dt; car.v *= Math.exp(-dt / .5); car.s += car.v * dt; if (car.wait <= 0) this.#back(car); return; }
    if (car.mode === 'drop') { // падает с неба на дорогу позади всех
      car.v += (DRIVE.speed * .95 - car.v) * ease(dt, .3); car.s += car.v * dt; const floor = this.track.height(car.s); car.y -= 17 * dt;
      if (car.y <= floor) { Object.assign(car, { mode: 'road', y: floor, passed: car.s, ghost: AIR.ghost }); this.tell('land', { car, soft: true }); } return;
    }
    const jump = car.air === 'jump', { track } = this;
    car.vy -= AIR.gravity * dt; car.y += car.vy * dt; car.angle += (0 - car.angle) * ease(dt, .25);
    car.spin += (car.x * AIR.spin - car.spin) * ease(dt, .1);
    if (jump) {
      car.roll += car.spin * dt;
      // Телефон выровняли: машина сама докручивает до колёс. Не успела до земли, значит держали наклон слишком долго
      if (Math.abs(car.x) < .35 && car.roll) {
        const even = Math.round(car.roll / TURN + Math.sign(car.spin || car.roll) * .12) * TURN; car.spin *= Math.exp(-dt / .07);
        car.roll += (even - car.roll) * ease(dt, .12);
      }
      car.d = clamp(car.d + car.u * dt, -track.half + .8, track.half - .8); car.u *= Math.exp(-dt / .5);
    } else {
      car.roll += (car.spin + car.off * AIR.own) * dt; car.tumble += dt * 2.1 * car.off; car.d += car.u * dt;
      car.u += (car.off * 2.6 - car.u) * ease(dt, .6);
    }
    car.v += (DRIVE.speed * (jump ? 1 + car.help : AIR.ahead) - car.v) * ease(dt, jump ? .8 : .3); car.s += car.v * dt;
    if (car.y > 0 || car.vy > 0) return;
    if (jump) return this.#landed(car);
    if (car.y > AIR.water) return;
    // судьи любят обороты: чем красивее полёт, тем больше сгоревших очков вернут
    const mark = clamp(3.6 + Math.abs(car.roll) / TURN * 2.3 + this.#rnd() * .5, 1, 10),
      points = Math.round((car.burnt * mark / 10 * AIR.saved + mark * POINTS.mark * this.factor) / 10) * 10;
    this.#give(car, points, 'air'); Object.assign(car, { mode: 'sunk', wait: AIR.sunk, y: AIR.water }); this.tell('splash', { car, mark, points });
  }
  #landed(car) {
    const turns = car.roll / TURN, even = Math.round(turns), clean = Math.abs(turns - even) < AIR.clean, rolls = Math.abs(even);
    Object.assign(car, { mode: 'road', y: 0, vy: 0, spin: 0, roll: 0, tumble: 0, air: '', holding: false, passed: car.s });
    if (clean && rolls) {
      const points = (rolls * POINTS.roll + (rolls - 1) * 40) * this.factor; this.#give(car, points, 'air');
      car.boost = Math.max(car.boost, .5 + rolls * .3); this.tell('stunt', { car, rolls, points });
    }
    else if (!clean) { car.v *= .62; car.ghost = .6; this.tell('flop', { car }); } else this.tell('land', { car });
  }
  #back(car) {
    const others = this.cars.filter(c => c !== car && !c.done && (c.mode === 'road' || c.air === 'jump')),
      tail = others.length ? Math.min(...others.map(c => c.s)) : car.s;
    // Место, где никто не едет: сначала своя полоса, потом любая, а заняты все, так самая свободная. Кто пролетел черту в воздухе, назад не едет.
    const s = car.done ? car.s : Math.min(this.track.finish - 5, Math.max(car.s, tail - 3)),
      room = d => Math.min(3, ...others.filter(c => Math.abs(c.s - s) < 6).map(c => Math.abs(c.d - d))),
      d = [this.lane(car.seat), -4, 0, 4].reduce((best, lane) => room(lane) > room(best) ? lane : best);
    Object.assign(car, {
      mode: 'drop', s, d: clamp(d, -this.track.half + 2, this.track.half - 2), y: 5.5, vy: 0, u: 0,
      roll: 0, spin: 0, tumble: 0, angle: 0, air: '', x: 0, ghost: AIR.ghost + 1,
    });
    car.was = this.#pose(car); this.tell('back', { car });
  }

  /* ---------- машины друг о друга ---------- */
  #touch() {
    const list = this.cars.filter(c => c.mode === 'road' && !c.ghost && !c.stop);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; if (Math.abs(a.s - b.s) > 6 || Math.abs(a.y - b.y) > 1.2) continue;
      let deep = 0, ns = 0, nd = 0;
      for (const p of [-1.2, 1.2]) for (const q of [-1.2, 1.2]) {
        const fa = a.angle * DEG, fb = b.angle * DEG, ds = a.s + Math.cos(fa) * p - b.s - Math.cos(fb) * q,
          dd = a.d + Math.sin(fa) * p - b.d - Math.sin(fb) * q, far = Math.hypot(ds, dd) || .01, hit = 2.25 - far;
        if (hit > deep) { deep = hit; ns = ds / far; nd = dd / far; }
      }
      if (!deep) continue;
      const apart = Math.min(deep * .5, 6 * TICK); a.s += ns * apart; b.s -= ns * apart; a.d += nd * apart; b.d -= nd * apart; // не рывком
      const va = a.u + a.shove, vb = b.u + b.shove, close = (a.v - b.v) * ns + (va - vb) * nd;
      if (close >= 0) continue;
      const kick = -close * .65; a.v += clamp(kick * ns, -5, 5); b.v -= clamp(kick * ns, -5, 5);
      const side = kick * nd * HIT.side, ram = (me, way) => 1 + HIT.ram * clamp(me.x * way), way = Math.sign(nd); // рулит прямо в него: толкает сильнее
      a.shove = clamp(a.shove + side * ram(b, way), -10, 10); b.shove = clamp(b.shove - side * ram(a, -way), -10, 10);
      if (Math.abs(va * nd) > Math.abs(vb * nd)) { b.shovedBy = a; b.shovedAt = this.raced; } else { a.shovedBy = b; a.shovedAt = this.raced; }
      if (-close > 2 && this.raced - Math.max(a.bumpAt, b.bumpAt) > .25) {
        a.bumpAt = b.bumpAt = this.raced; this.tell('bump', { car: a, other: b, power: clamp(-close / 14) });
      }
    }
  }
  // «Впритирку» и «Тандем»: ехать рядом с чужой машиной выгодно. Считаем каждому отдельно, чтобы порядок машин ничего не решал.
  #pairs(dt) {
    const list = this.cars.filter(c => c.mode === 'road' && !c.done && !c.ghost), mate = new Map(), near = new Map(); this.link.length = 0;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], far = Math.hypot(a.s - b.s, a.d - b.d);
      if (a.side && b.side && Math.abs(a.angle) > 18 && Math.abs(b.angle) > 18 && far < POINTS.tandem) { this.link.push([a, b]); mate.set(a, b); mate.set(b, a); }
      else if (far < 2.3 + POINTS.near) for (const [me, other] of [[a, b], [b, a]]) if (me.side && !other.side && Math.abs(me.angle) > 20) near.set(me, other);
    }
    for (const car of this.cars) {
      car.together = mate.has(car) ? car.together + dt : 0; car.nearFor = near.has(car) ? car.nearFor + dt : 0;
      if (car.together > .3 && this.raced - car.tandemAt > 2.5) { car.tandemAt = this.raced; this.#raise(car, 'tandem', mate.get(car)); }
      if (car.nearFor > .14 && this.raced - car.nearAt > 2.5) { car.nearAt = this.raced; this.#raise(car, 'near', near.get(car)); }
    }
  }

  #pinsHit(car) {
    if (car.ghost) return;
    const f = car.angle * DEG, c = Math.cos(f), n = Math.sin(f);
    const fall = (pin, strike = false) => {
      const points = (POINTS.cone + (strike ? POINTS.strike : 0)) * this.factor;
      pin.down = true; this.#give(car, points, 'extra'); this.tell('cone', { car, pin, points, strike });
    };
    for (const pin of this.cones) {
      if (pin.down || Math.abs(pin.s - car.s) > 3.2) continue;
      const ds = pin.s - car.s, dd = pin.d - car.d, along = ds * c + dd * n, across = dd * c - ds * n;
      if (Math.abs(along) > 2.35 || Math.abs(across) > 1.25) continue;
      // Как в боулинге: первый сбит по центру, и вся горка разлетается
      const rest = pin.head && Math.abs(across) < POINTS.head ? this.cones.filter(o => o !== pin && o.group === pin.group && !o.down) : [];
      fall(pin); rest.forEach((o, i) => fall(o, i === 4));
    }
  }

  /* ---------- финиш ---------- */
  #line() {
    const { track, cars } = this;
    for (const car of cars.filter(c => !c.done && c.s >= track.finish && c.mode !== 'sunk').sort((a, b) => b.s - a.s)) {
      if (car.mode === 'road') this.#bank(car, true);
      car.done = true; car.doneAt = this.raced; this.finished.push(car); car.place = this.finished.length;
      const points = (POINTS.place[car.place - 1] ?? 0) * this.factor; this.#give(car, points, 'place');
      this.tell('finish', { car, place: car.place, points });
      if (car.place === 1) { this.slow(.9, .4); if (this.phase === 'race') this.#to('finish'); }
    }
    if (this.phase === 'race' && this.raced > TIME.limit) this.#to('finish');
    if (this.phase !== 'finish') return;
    const wait = cars.some(c => !c.done);
    if (!wait && this.settled === undefined) this.settled = this.clock;
    if (wait && this.clock < TIME.late) return;
    if (wait) for (const car of [...cars].filter(c => !c.done).sort((a, b) => b.s - a.s)) { // так и не доехал: место по расстоянию
      this.#bank(car, true); car.done = true; car.doneAt = this.raced; this.finished.push(car); car.place = this.finished.length;
      const points = (POINTS.place[car.place - 1] ?? 0) * this.factor; this.#give(car, points, 'place');
      this.tell('finish', { car, place: car.place, points, late: true });
    }
    if (this.settled === undefined) this.settled = this.clock;
    if (this.clock - this.settled >= TIME.first) { this.settled = undefined; this.#to(this.race < RACES ? 'results' : 'final'); }
  }

  // После финиша машины сами встают в шахматном порядке, чтобы не задеть друг друга, а человек может крутить пончики.
  // В конце партии победитель выезжает вперёд и крутит их сам.
  #rest(car, dt) {
    const n = this.heroes.indexOf(car), stop = this.track.finish + (n >= 0 ? 103 : car.place % 2 ? 92.2 : 88.8), left = stop - car.s,
      top = left > 0 ? Math.min(DRIVE.speed * .9, Math.sqrt(left * 2 * 7) + .4) : 0;
    car.v += (top - car.v) * ease(dt, .3); if (left > 0) car.s = Math.min(stop, car.s + car.v * dt);
    car.side = 0; car.boost = 0; car.y = 0; car.shove = 0; car.twirl = 0; car.scrape = 0;
    const want = n < 0 ? this.lane(car.place - 1) : (n - (this.heroes.length - 1) / 2) * 5.4, free = clamp((want - car.d) * 1.6, -7, 7);
    car.u += (free - car.u) * ease(dt, .25); car.d += car.u * dt; car.stop = left < .5 ? car.stop + dt : 0;
    const fun = car.stop && (car.hold || n >= 0), turn = Math.sign(car.x) || (car.seat % 2 ? 1 : -1);
    car.whirl += ((fun ? turn * 5.4 : 0) - car.whirl) * ease(dt, .18);
    if (fun || Math.abs(car.whirl) > 1.2) car.spinning += car.whirl * dt;
    else car.spinning += (Math.round(car.spinning / TURN) * TURN - car.spinning) * ease(dt, .2);
    car.angle += (0 - car.angle) * ease(dt, .2); car.lean += (0 - car.lean) * ease(dt, .2);
  }
}
