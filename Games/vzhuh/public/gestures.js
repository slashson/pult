// Движения больших пальцев. Здесь нет ни страницы, ни экрана: только координаты и время, поэтому всё проверяет fingers.mjs.
// Ползунок и свайпы те же, что в «Махаче» (Games/mahach/public/gestures.js), руки к ним привыкли. Руль длиннее и мягче: в «Махаче» ходят, а здесь целятся.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 62,  // ход руля от середины до края. Было 46, вышло резко
  lift: 48,    // в полёте: ход вверх и вниз
  dead: 6,     // середина, где карт едет прямо
  swipe: 24,   // с какого пути движение уже свайп. Вслепую ведут коротко: в среднем 66 px, а каждый десятый раз меньше 40
  tap: 260,    // касание не дольше
};
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- ползунок ---------- */
// Середина там, куда лёг палец. Ушёл дальше края: ползунок едет за ним, поэтому обратно разворачиваются сразу, без лишнего пути.
export class Slider {
  on = false; v = 0; w = 0; knob = 0; c = 0; cy = 0; height = 0; lean = 0; x = 0; y = 0; // v: руль, w: высота в полёте, вверх плюс
  #from = null; #trail = []; #path = [];
  constructor(tune) { this.tune = tune; }
  down(x, y, t) { this.on = true; this.v = this.w = this.knob = this.lean = 0; this.c = this.x = x; this.cy = this.y = y; this.#from = { x, y, t }; this.#trail = [this.#from]; this.#path = [this.#from]; }
  move(x, y, t) {
    const { travel } = this.tune, dead = this.tune.dead / travel, way = Math.sign(x - this.c), last = this.#trail.at(-1);
    this.x = x; this.y = y;
    if (t - last.t > 40) { this.#trail = []; this.#keep({ ...last, t: t - 16 }); } // палец стоял, и браузер молчал: взмах начался только сейчас
    this.#keep({ x, y, t });
    if (Math.abs(x - this.c) > travel) this.c = x - way * travel;
    this.knob = (x - this.c) / travel;
    const k = (Math.abs(this.knob) - dead) / (1 - dead); this.v = k > 0 ? way * (.05 + .95 * k ** 1.5) : 0; // у середины руль мягче
    const rise = Math.sign(this.cy - y), lift = this.#reach(rise); if (Math.abs(y - this.cy) > lift) this.cy = y + rise * lift;
    const up = this.lean = (this.cy - y) / lift, q = (Math.abs(up) - .16) / .84; this.w = q > 0 ? Math.sign(up) * Math.min(1, .05 + .95 * q ** 1.3) : 0;
  }
  // Скоро взлёт: высоту считаем оттуда, где палец сейчас. Зовут заранее, вместе с подсказкой: кто потянул палец ещё на земле, взлетит уже вверх.
  // У самого края экрана места на полный ход нет, там он короче. height: высота экрана
  level(height = this.height) { this.height = height; this.cy = this.y; this.w = this.lean = 0; }
  #reach(way) { const { lift } = this.tune; return this.height ? Math.max(20, Math.min(lift, (way > 0 ? this.cy : this.height - this.cy) - 6)) : lift; }
  #keep(p) {
    this.#trail.push(p); while (this.#trail.length > 2 && p.t - this.#trail[1].t > 70) this.#trail.shift();
    this.#path.push(p); while (p.t - this.#path[0].t > 400) this.#path.shift();
  }
  // Возвращает рывок: палец смахнули и оторвали на ходу. Когда просто идут, перед отрывом палец стоит, поэтому одно с другим не путается.
  up(x, y, t) {
    const long = t - this.#from.t >= 320, a = long ? this.#path.find(q => t - q.t < 180) ?? this.#trail[0] : this.#from; // палец уже лежал на ползунке: смотрим только на последний взмах
    const dx = x - a.x, o = this.#trail[0], speed = (x - o.x) / Math.max(1, t - o.t), way = Math.sign(dx);
    this.on = false; this.v = this.w = this.knob = 0;
    return Math.abs(dx) > (long ? 40 : 26) && Math.abs(dx) > 1.4 * Math.abs(y - a.y) && speed * way > (long ? .35 : .22) ? way : 0;
  }
}

/* ---------- свайпы ---------- */
// Смотрим на последние swipe пикселей пути. Прошёл их прямо и быстро: это удар, и ждать, пока палец поднимут, не нужно.
// Повернул, не отрываясь: это уже следующий удар. Вернулся туда, откуда начал: это просто возврат, он помечен back.
const SLOW = 280;    // дольше этого на один удар: палец просто ползёт
const PAUSE = 80;    // встал: следующий удар может быть и в ту же сторону
const RETURN = 400;  // но обратно в это время палец ещё только возвращается
export const HOLD = 240; // лежит на месте столько: это нажатие, а не начало свайпа
const FLAT = 52;     // до какого наклона движение считаем боковым. Вверх и вниз палец ходит ровно, а вбок по дуге, поэтому не 45
const DOUBT = 8;     // так близко к границе ждём ещё немного пути
const NEXT = 1.6;    // второй удар без отрыва требует больше пути: конец свайпа часто загибается крючком
const TURN = 42;     // и настоящего поворота: палец ходит по дуге, и длинный свайп сам понемногу меняет наклон

export class Strokes {
  on = false; held = false; x = 0; y = 0;
  #trail = []; #start = null; #still = null; #dir = -1; #hits = -1; #hitAt = -1e9; #angle = 0; #n = 0; #seen = 0; // dir: куда идёт сейчас, hits: куда был последний удар
  constructor(tune, say) { this.tune = tune; this.say = say; }

  down(x, y, t) {
    const p = { x, y, t };
    Object.assign(this, { on: true, held: false, x, y }); this.#trail = [p]; this.#start = this.#still = p; this.#dir = this.#hits = -1; this.#n = 0; this.#seen = t;
  }
  move(x, y, t) {
    if (!this.on) return;
    this.#stall(t);
    const p = { x, y, t }, last = this.#trail.at(-1);
    this.x = x; this.y = y;
    // Пока палец стоит, событий нет: про остановку узнаём по следующему движению
    if (t - last.t > PAUSE) this.#rest({ ...last, t });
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
      const a = this.held ? this.#trail[0] : this.#start; // из блока бьют с того места, где палец лежал
      if (far(this.#start, p) < 14 && t - this.#start.t < this.tune.tap) this.say({ t: 'tap', x, y });
      else if (far(a, p) > 16 && t - a.t < 400) this.#hit(a, p); // короткий смах: до порога не дотянул, но намерение ясное
    }
    this.#release();
  }
  cancel() { this.on = false; this.#release(); }
  // Зовут каждый кадр: пока палец лежит неподвижно, браузер молчит
  tick(t) { if (this.on) this.#stall(t); if (this.on && !this.held && t - this.#still.t > HOLD) { this.held = true; this.#rest({ x: this.x, y: this.y, t }); this.say({ t: 'hold', on: true }); } }

  // Кадры идут всегда, даже когда палец стоит. Долго не было ни кадра, ни движения: это подвис телефон, а не остановился палец.
  // Такое время вычитаем, иначе один свайп посчитается за два.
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
    this.#angle = side(a, p).angle;
    const back = this.#hits >= 0 && (dir - this.#hits + 4) % 4 === 2; this.#dir = dir; this.#still = p; this.#hitAt = p.t;
    if (!back) this.#hits = dir;
    this.#n++; this.say({ t: 'swipe', dir: DIRS[dir], back });
  }
}
function side(a, p) {
  const dx = p.x - a.x, dy = p.y - a.y, tilt = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
  return { dir: tilt < FLAT ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, doubt: Math.abs(tilt - FLAT) < DOUBT, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}
