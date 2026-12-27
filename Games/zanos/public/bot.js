// Водитель-компьютер. Видит дорогу с опозданием, рука дрожит, жадничает и ошибается, как человек. Правила для него те же.
import { DRIVE, DRIFT, AIR } from './numbers.js';
import { clamp, pull } from './rules.js';

// Имя, характер и цвет соперников. skill от 0 до 1, greed: насколько тянет занос до последнего.
export const ROBOTS = [
  { name: 'Болт', skill: .34, greed: .75 },
  { name: 'Искра', skill: .5, greed: .5 },
  { name: 'Шайба', skill: .2, greed: .95 },
];
// Сила трёх соперников для того, кто играет один: ступени от самых слабых до сильных
export const LEVELS = [[-.3, -.24, -.42], [-.15, -.08, -.28], [0, .07, -.15], [.12, .2, 0], [.24, .34, .12], [.4, .5, .26], [.6, .74, .42], [.8, .95, .6]];
// Какая ступень дальше. from: с какой началась партия, выше двух ступеней за партию не поднимаем. scores: очки партии, первый человек.
// Посреди партии меняем, только если кто-то разгромлен, а после неё смотрим на место.
export function next(level, from, [me, ...others], last) {
  const best = Math.max(...others), above = others.filter(s => s > me).length,
    step = last ? me > 1.35 * best ? 2 : me > 1.08 * best ? 1 : above > 1 ? -1 : 0 : me > 1.5 * best ? 1 : me < .7 * best ? -1 : 0;
  return clamp(level + step, 0, Math.min(LEVELS.length - 1, from + 2));
}

export class Driver {
  #past = []; #at = 0; #x = 0; #wander = 0; #aim = 0; #aimFor = 0; #rest = 0; #stay = 9; #late = 0; #plan = 0; #slip = 0;
  #turns = 0; #was = ''; #hold = false; #since = 0; #error = 0;
  constructor({ skill = .5, greed = .6 }, rnd) {
    this.rnd = rnd; this.greed = greed; this.train(skill);
    this.lead = 0;                            // на сколько раньше отпускает руль в воздухе, зная свою медлительность
  }
  train(skill) {
    this.skill = skill;
    this.delay = .34 - .2 * skill;            // на столько секунд опаздывают глаза и рука
    this.noise = .2 - .15 * skill;            // насколько неровно держит руль
    this.hand = 4 + 5 * skill;                // как быстро поворачивает
    this.love = .5 + .5 * skill;              // как часто вообще решается на занос
    this.blur = 1.7 - 1.2 * skill;            // на столько метров ошибается, где край
  }
  think(car, game, dt) { const { x, hold } = this.act(car, game, dt); car.input.x = x; car.input.hold = hold; }

  act(car, game, dt) {
    const { track } = game, { rnd } = this, lim = track.half;
    // Что он видел delay секунд назад
    this.#at += dt; this.#error += -this.#error * 1.1 * dt + (rnd() - .5) * this.blur * 5.2 * Math.sqrt(dt);
    const d = car.d + this.#error; this.#past.push({ t: this.#at, d, u: car.u, room: lim - Math.abs(d), heat: car.heat });
    while (this.#past.length > 2 && this.#past[1].t <= this.#at - this.delay) this.#past.shift();
    const seen = this.#past[0], look = t => track.curve(car.s + car.v * t), now = look(.12), soon = (look(.35) + look(.6)) / 2,
      later = (look(1) + look(1.35)) / 2;
    this.#wander += (-this.#wander * 1.6 + (rnd() - .5) * 26 * this.noise) * dt; // рука уводит то туда, то сюда
    // Близко впереди чужая машина: объезжает, а не упирается ей в спину
    let ahead = null, pass = null;
    for (const c of game.cars) if (c !== car && c.mode === 'road' && c.s - car.s > 1.5 && c.s - car.s < 11 && Math.abs(c.d - car.d) < 3 && !(ahead?.s < c.s)) ahead = c;
    if (ahead) { const way = Math.sign(car.d - ahead.d) || 1; pass = ahead.d + way * 3.4; if (Math.abs(pass) > lim - 1.2) pass = ahead.d - way * 3.4; }
    let x = 0, hold = this.#hold; this.#rest -= dt; this.#aimFor -= dt; this.#since += dt; // палец помнит сам: до машины нажатие доходит не сразу

    if (car.mode === 'air') { // крутит, пока успевает, и отпускает перед землёй
      if (this.#was !== 'air') {
        const lucky = rnd();
        this.#turns = car.air === 'off' ? 9 : lucky < .25 - this.skill * .2 ? 0 : lucky < .8 - this.skill * .5 ? 1 : 2;
        this.#stay = rnd() < .5 ? -1 : 1;
      }
      x = Math.abs(car.roll) < this.#turns * Math.PI * 2 - 1.5 - this.lead * AIR.spin - (rnd() - .5) * this.noise * 6 ? this.#stay : 0; hold = false;
    } else if (car.mode !== 'road') { x = 0; hold = false; }
    else if (hold) {
      const side = car.side || Math.sign(soon) || 1, turning = Math.abs(now) > .004 && Math.sign(now) === side,
        chain = Math.abs(later) > .006 && Math.sign(later) !== side && this.skill > .45;
      const throwOut = now * car.v * car.v * pull(seen.heat), line = side * lim * (.12 + .4 * this.skill) + this.#aim * .3,
        aim = pass === null ? line : (line + pass) / 2;
      x = (clamp((aim - seen.d) * .95, -7, 7) + throwOut) / DRIFT.steer; const need = x * side; // столько наклона держит его на своей линии
      if (turning) x = side * Math.max(need, .25 + .65 * this.skill); // смелый кладёт машину сильнее: так дороже
      this.#late -= dt;
      const out = lim + seen.d * side, // сколько осталось до наружного края: внутрь не упадёт, там руль сам слабеет
        enough = !turning && Math.abs(soon) < .005 || need > .8 + this.greed * .35 || out < 2.6 - this.greed * 1.7 || this.#since > this.#plan;
      if (this.#late > 0 && this.#slip) x = this.#x; // зазевался: руль застыл, палец на кнопке
      else if (enough && chain && !turning && car.leg > .6) x = -side * .8; // перекладка в следующий поворот
      else if (enough && this.#late < 0) this.#late = this.#slip ? this.#slip : .02 + rnd() * this.delay * .6;
      if (this.#late > 0 && this.#late < dt * 1.5) { hold = false; this.#rest = .35 + rnd() * .5; this.#late = 0; }
    } else {
      if (this.#aimFor < 0) {
        this.#aimFor = .9 + rnd() * 1.6; this.#aim = (rnd() - .5) * lim * 1.1;
        const pin = game.cones.find(c => !c.down && c.s > car.s + 14 && c.s < car.s + 60);
        if (pin && rnd() < .75) { this.#aim = pin.d; this.#aimFor = (pin.s - car.s) / 30; }
      }
      const bend = Math.abs(soon) > .005 ? Math.sign(soon) * lim * .3 : 0, aim = pass ?? this.#aim * (bend ? .35 : 1) + bend;
      x = (clamp((aim - seen.d) * 1.1 - seen.u * .25, -6, 6) + now * car.v * car.v * DRIVE.carry) / DRIVE.steer;
      if (Math.abs(soon) > .0062 && this.#rest < 0 && !car.done) {
        this.#rest = 1.2;
        // slip: забудет отпустить вовремя
        if (rnd() < this.love) {
          hold = true; this.#late = 0; this.#plan = 1.2 + rnd() * 2 + this.skill * 3;
          this.#slip = rnd() < .24 * (1 - this.skill) + .05 ? .5 + rnd() * .6 : 0;
        }
      }
    }
    if (car.done) hold = false;
    if (hold !== this.#hold) { this.#hold = hold; this.#since = 0; }
    this.#was = car.mode;
    const want = clamp(x + this.#wander, -1, 1), step = this.hand * dt; this.#x += clamp(want - this.#x, -step, step);
    return { x: this.#x, hold };
  }
}
