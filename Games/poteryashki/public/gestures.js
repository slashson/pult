// Движения больших пальцев. Ни страницы, ни экрана здесь нет, только координаты и время, поэтому всё проверяет tools/fingers.mjs.
// Ползунок и разбор свайпов те же, что в «Махаче» (Games/mahach/public/gestures.js): руки к ним уже привыкли.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 36,  // ход ползунка от середины до края
  dead: 9,     // середина, где носок стоит: лежащий палец сам съезжает на 6–9 px
  swipe: 24,   // с какого пути движение уже свайп: палец поднимать не нужно
  tap: 260,    // касание не дольше
};
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- левый палец: бег ---------- */
// Середина там, куда лёг палец. Ушёл дальше края: ползунок едет за ним, поэтому обратно разворачиваются сразу.
export class Slider {
  v = 0; knob = 0; c = 0; y = 0;
  constructor(tune) { this.tune = tune; }
  down(x, y) { this.v = this.knob = 0; this.c = x; this.y = y; }
  move(x, y) {
    const { travel } = this.tune, dead = this.tune.dead / travel, way = Math.sign(x - this.c); this.y = y;
    if (Math.abs(x - this.c) > travel) this.c = x - way * travel;
    this.knob = (x - this.c) / travel;
    const k = (Math.abs(this.knob) - dead) / (1 - dead); this.v = k > 0 ? way * (.3 + .7 * k) : 0; // первый же шаг виден на экране
  }
  up() { this.v = this.knob = 0; }
}

/* ---------- правый палец: прыжок и хват ---------- */
// Прошёл последние swipe пикселей прямо и быстро: это свайп. Повернул не отрываясь: следующий. Вернулся туда, откуда начал: возврат, он помечен back.
const SLOW = 280;    // дольше этого палец просто ползёт
const PAUSE = 80;    // встал: следующий свайп может быть и в ту же сторону
const RETURN = 400;  // но обратно в это время палец ещё только возвращается
export const HOLD = 120; // лежит на месте: держимся. В «Махаче» 140, здесь край полки ближе
const FLAT = 52;     // до какого наклона движение считаем боковым: вбок палец ходит по дуге
const DOUBT = 8;     // так близко к границе ждём ещё немного пути
const NEXT = 1.6;    // второй свайп без отрыва требует больше пути: конец первого часто загибается крючком
const TURN = 42;     // и настоящего поворота

export class Strokes {
  on = false; held = false; x = 0; y = 0;
  #trail = []; #start = null; #still = null; #dir = -1; #hits = -1; #hitAt = -1e9; #angle = 0; #n = 0; #seen = 0; // dir: куда идёт сейчас, hits: куда был последний свайп
  constructor(tune, say) { this.tune = tune; this.say = say; }
  get fresh() { return this.on && !this.#n; } // лёг и ещё никуда не смахнул

  down(x, y, t) {
    const p = { x, y, t };
    Object.assign(this, { on: true, held: false, x, y }); this.#trail = [p]; this.#start = this.#still = p; this.#dir = this.#hits = -1; this.#n = 0; this.#seen = t;
  }
  move(x, y, t) {
    if (!this.on) return;
    this.#stall(t);
    const p = { x, y, t }, last = this.#trail.at(-1);
    this.x = x; this.y = y;
    if (t - last.t > PAUSE) this.#rest({ ...last, t }); // пока палец стоит, событий нет: про остановку узнаём по следующему движению
    this.#trail.push(p); while (this.#trail.length > 2 && t - this.#trail[1].t > SLOW * 1.5) this.#trail.shift();
    if (far(this.#still, p) > 10) this.#still = p;
    else if (t - this.#still.t > PAUSE) this.#rest(p);
    this.#look(p);
  }
  up(x, y, t) {
    if (!this.on) return;
    this.move(x, y, t); this.on = false;
    const p = { x, y, t };
    if (!this.#n) {
      const a = this.held ? this.#trail[0] : this.#start;
      if (far(this.#start, p) < 14 && t - this.#start.t < this.tune.tap) this.say({ t: 'tap' });
      else if (far(a, p) > 16 && t - a.t < 400) this.#hit(a, p); // короткий смах: до порога не дотянул, но намерение ясное
    }
    this.#release();
  }
  cancel() { this.on = false; this.#release(); }
  // Зовут каждый кадр: пока палец лежит неподвижно, браузер молчит
  tick(t) { if (this.on) this.#stall(t); if (this.on && !this.held && t - this.#still.t > HOLD) { this.held = true; this.#rest({ x: this.x, y: this.y, t }); this.say({ t: 'hold', on: true }); } }

  // Кадры идут всегда, даже когда палец стоит. Долго не было ни кадра, ни движения: это подвис телефон. Такое время вычитаем, иначе один свайп посчитается за два.
  #stall(t) {
    const lost = t - this.#seen - 16; this.#seen = Math.max(this.#seen, t); if (lost < 35) return;
    for (const p of new Set([...this.#trail, this.#start, this.#still])) p.t += lost;
    this.#hitAt += lost;
  }
  #rest(p) { this.#trail = [p]; this.#dir = -1; if (p.t - this.#hitAt > RETURN) this.#hits = -1; }
  #release() { if (this.held) { this.held = false; this.say({ t: 'hold', on: false }); } }
  #look(p) {
    const need = this.tune.swipe * (this.#dir < 0 ? 1 : NEXT), list = this.#trail;
    let left = need, a = null, whole = 0;
    for (let i = list.length - 1; i; i--) {
      const q = list[i], o = list[i - 1], d = far(q, o); whole += d;
      if (a || d < left) { left -= a ? 0 : d; continue; }
      const k = left / d; a = { x: q.x + (o.x - q.x) * k, y: q.y + (o.y - q.y) * k, t: q.t + (o.t - q.t) * k };
    }
    if (!a || p.t - a.t > SLOW || far(a, p) < need * .82) return; // мало, медленно или как раз поворачивает
    const { dir, doubt, angle } = side(a, p), bend = Math.abs(angle - this.#angle) % 360;
    if (dir === this.#dir || doubt && whole < need * 1.7 || this.#dir >= 0 && Math.min(bend, 360 - bend) < TURN) return;
    this.#hit(a, p, dir);
  }
  #hit(a, p, dir = side(a, p).dir) {
    const { held } = this, first = !this.#n; this.#angle = side(a, p).angle;
    const back = this.#hits >= 0 && (dir - this.#hits + 4) % 4 === 2; this.#dir = dir; this.#still = p; this.#hitAt = p.t;
    if (!back) this.#hits = dir;
    this.#n++; const m = { t: 'swipe', dir: DIRS[dir], back, first, held, rise: -Math.sin(this.#angle * Math.PI / 180) };
    if (leaps(m)) this.held = false; // отпускает только прыжок или поднятый палец. Говорим об этом одним сообщением: иначе носок сперва сорвётся, а прыгать будет уже не от чего
    this.say(m);
  }
}
function side(a, p) {
  const dx = p.x - a.x, dy = p.y - a.y, tilt = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
  return { dir: tilt < FLAT ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, doubt: Math.abs(tilt - FLAT) < DOUBT, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}
// Какой свайп прыжок. Палец только лёг и смахнул: любой, кроме свайпа вниз, вслепую большой палец ходит как попало.
// Палец держит или уже смахивал: только вверх. Сполз вбок, а носок отпустил прищепку и уронил напарника, это было бы обидно.
export const leaps = m => m.rise > .5 || m.first && !m.held && m.rise > -.25;
