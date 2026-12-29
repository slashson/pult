// Движения больших пальцев. Здесь нет ни страницы, ни экрана: только координаты и время, поэтому всё проверяет tools/fingers.mjs.
// Свайпы это копия из Games/vzhuh/public/gestures.js: те же, что во «Вжухе» и «Махаче». Другое только FLAT и HOOK. Ходьба своя.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 40, dead: 7, // ход пальца от середины до края и середина, где дед стоит
  swipe: 24,   // с какого пути движение уже свайп. Вслепую ведут коротко: в среднем 66 px, а каждый десятый раз меньше 40
  tap: 260,    // касание не дольше
};
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- ходьба ---------- */
// Середина там, куда лёг палец, и до подъёма она стоит на месте: так просил vova. Ход короткий, поэтому разворот рядом
export class Walk {
  kx = 0; ky = 0; run = [0, 0]; // k: где кружок, run: бег [вправо, вниз]
  constructor(x, y) { this.x = x; this.y = y; }
  move(x, y) {
    const { travel, dead } = TUNE, dx = x - this.x, dy = y - this.y, far = Math.hypot(dx, dy), r = Math.min(1, far / travel), k = (far - dead) / (travel * .8 - dead), v = k > 0 ? Math.min(1, .35 + .65 * k) / far : 0;
    this.kx = far ? dx / far * r : 0; this.ky = far ? dy / far * r : 0; this.run = [dx, dy].map(q => Math.round(q * v * 100) / 100 || 0);
  }
}

/* ---------- свайпы ---------- */
// Смотрим на последние swipe пикселей пути. Прошёл их прямо и быстро: это удар, и ждать, пока палец поднимут, не нужно.
// Повернул, не отрываясь: это уже следующий удар. Вернулся туда, откуда начал: это просто возврат, он помечен back.
const SLOW = 280;    // дольше этого на один удар: палец просто ползёт
const PAUSE = 80;    // встал: следующий удар может быть и в ту же сторону
const RETURN = 400;  // но обратно в это время палец ещё только возвращается
export const HOLD = 240; // лежит на месте столько: это нажатие, а не начало свайпа
const FLAT = 40;     // до какого наклона движение считаем боковым. Во «Вжухе» 52, а здесь важнее всего прыжок, и ему отдано больше
const DOUBT = 8;     // так близко к границе ждём ещё немного пути
const NEXT = 1.6;    // второй удар без отрыва требует больше пути: конец свайпа часто загибается крючком
const HOOK = 250;    // во «Вжухе» этого нет: прыжок с загнутым концом не должен дёрнуть камеру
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
    if (this.#n && p.t - this.#hitAt < HOOK) return;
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

/* ---------- правая рука: действия и камера ---------- */
// Вбок это всегда камера, и сразу. Вверх и вниз: прыжок и присед. Палец, который взялся за камеру, до подъёма только крутит её.
const SIDE = 7; // с такого пути вбок
export class Hand {
  turning = false; low = false;
  #from; #at; #start; // from: откуда считать камеру
  constructor(say) { this.say = say; this.strokes = new Strokes(TUNE, m => this.#heard(m)); }
  down(x, y, t) { this.#at = this.#from = this.#start = { x, y, t }; this.strokes.down(x, y, t); }
  move(x, y, t) {
    this.#at = { x, y, t }; if (this.turning) { this.#look(); return; }
    const dx = Math.abs(x - this.#from.x), dy = Math.abs(y - this.#from.y); if (dx > SIDE && dx > dy * 1.3 && t >= this.#from.t) { this.#turn(); return; }
    this.strokes.move(x, y, t);
  }
  // Быстро коснулся, а палец съехал вбок на пару миллиметров: это прыжок, а не камера
  up(x, y, t) { if (!this.turning) this.strokes.up(x, y, t); else if (far(this.#start, { x, y }) < 14 && t - this.#start.t < 180) this.say({ t: 'act', e: 'up' }); this.low = false; }
  cancel() { this.strokes.cancel(); this.low = false; }
  tick(t) { if (!this.turning) this.strokes.tick(t); }
  #heard(m) {
    if (m.t === 'tap') { this.say({ t: 'act', e: 'up' }); return; } if (m.t !== 'swipe') return;
    if (m.dir === 'left' || m.dir === 'right') { this.#turn(); return; }
    this.#from = { ...this.#at, t: this.#at.t + 100 }; if (m.back) return; this.low = m.dir === 'down'; this.say({ t: 'act', e: m.dir }); // конец свайпа загибается: камера берётся не сразу
  }
  #turn() { this.turning = true; this.say({ t: 'turn' }); this.#look(); }
  #look() { const { x, y } = this.#at, f = this.#from; this.#from = this.#at; this.say({ t: 'look', dx: x - f.x, dy: y - f.y }); }
}
