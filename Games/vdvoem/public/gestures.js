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
      else if (far(a, p) > (this.tune.flick ?? 16) && t - a.t < 400) this.#hit(a, p); // короткий смах: до порога не дотянул, но намерение ясное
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

/* ---------- правая рука: действия, камера, способность и зуб, который за что-то держится ---------- */
// Вбок это камера, и сразу. Вверх и вниз: прыжок и присед. Палец, который взялся за камеру, до подъёма только крутит её.
// Лёг и лежит: способность деда, до подъёма. Кнопки у неё нет: на телефон не смотрят, искать её пальцем неудобно. Так же сделан блок в «Махаче».
// Зуб вцепился: тап забирает его, смах вниз тянет к себе, вверх отпускает с прыжком. Просто лежащий палец ничего не делает. Так решил vova 30 декабря.
const SIDE = 7;       // с такого пути вбок
const LIE = 220;      // столько лежит: это уже не касание
const STILL = [10, 5, 90]; // за всё это время ушёл не дальше 10 px, а последние 90 мс стоит в пределах 5: медленно повёл камеру, и это не «лежит»
const QUICK = 400;    // способность включилась, повёл и поднял палец раньше этого: обычный свайп, а не бросок или чих. Пока палец лежит, отмены нет: он только целится
const STIR = 4;       // с такого пути лежащий палец ведёт прицел, дрожь его не двигает
const HAUL = [22, 15, 900]; // вниз на столько от самой высокой точки, не дольше 0,9 с: рывок. Вернул вверх на столько: готов к следующему, поднимать палец не нужно
const SPOT = [14, 400]; // тап по зубу: не дальше и не дольше. Лежащий палец там ничего не значит, поэтому и медленное касание это касание
const SWAY = [12, 1.5, 6]; // камера, пока зуб держится: с такого пути вбок, во столько раз больше, чем вниз. Потом меряем отрезками по 6: палец ходит вниз по дуге, и рывок не должен дёргать камеру
const STEEP = .84;    // насколько круто вниз или вверх: наклон тот же, что FLAT
export class Hand {
  turning = false; low = false; use = 0; pull = false; // use: 0 нет, 1 коснулся и пока не двигался, 2 лежит и целится. pull: смахнул вниз, и палец ещё там: тянет дальше
  #from; #at; #start; #lay = 0; #seen = 0; #calm = 0; #rest; #since = 0; #mid; #swing = false; // from: откуда считать камеру, lay: сколько лежит, calm: сколько из них стоит у точки rest, since и mid: когда и где включилась способность, swing: повёл
  #grip = false; #done = false; #edge; #freed = 0; // grip: этот палец работает с зубом, done: уже потянул или отпустил, edge: самая высокая точка, а пока тянет, самая низкая, freed: когда зуб отцепился сам, пока этот палец лежал
  // holds: зуб за что-то держится. free: false, если палец лежал ещё до начала или это край ладони: способность он не включит
  constructor(say, { holds = () => false, free = true } = {}) { this.say = say; this.holds = holds; this.free = free; this.strokes = new Strokes(TUNE, m => this.#heard(m)); }
  down(x, y, t) { this.#at = this.#from = this.#start = this.#rest = { x, y, t }; this.#seen = t; this.use = this.free ? 1 : 0; this.strokes.down(x, y, t); this.#gripped(t); }
  move(x, y, t) {
    this.#at = { x, y, t }; if (this.turning) { this.#look(); return; } if (this.#gripped(t)) { this.#reel(); return; } if (this.use === 2) { this.#sight(); return; }
    if (this.use && far(this.#start, this.#at) > STILL[0]) this.use = 0;
    const dx = Math.abs(x - this.#from.x), dy = Math.abs(y - this.#from.y); if (dx > SIDE && dx > dy * 1.3 && t >= this.#from.t) { this.#turn(); return; }
    this.strokes.move(x, y, t);
  }
  up(x, y, t) {
    const p = this.#start, gone = far(p, { x, y }); this.#at = { x, y, t };
    if (this.turning) { if (gone < 14 && t - p.t < 180) this.say({ t: 'act', e: this.holds() || this.#freed ? 'drop' : 'tap' }); } // быстро коснулся, а палец съехал вбок на пару миллиметров: это касание, а не камера
    else if (this.#gripped(t)) { const fast = t - p.t < SPOT[1], dy = y - p.y; if (!this.#done && fast) { if (gone < SPOT[0]) this.say({ t: 'act', e: 'drop' }); else if (Math.abs(dy) > Math.abs(x - p.x) * STEEP) this.say({ t: 'act', e: dy > 0 ? 'haul' : 'up' }); } } // короткий смах: до порога не дотянул, но намерение ясное
    else if (this.use === 2) { const high = this.#mid.y - y; if (t - this.#since < QUICK && far(this.#mid, this.#at) > TUNE.swipe) { this.use = 0; this.say({ t: 'quit' }); if (high > TUNE.swipe * .8 && high > Math.abs(x - this.#mid.x) * 1.2) this.say({ t: 'act', e: 'up' }); } }
    else { this.strokes.up(x, y, t); this.#off(); return; } this.cancel();
  }
  cancel() { this.strokes.cancel(); this.#off(); }
  // Зовут каждый кадр. Время лежания копим по кадрам: подвис телефон, и оно не прыгает
  tick(t) {
    const more = Math.min(40, Math.max(0, t - this.#seen)); this.#seen = Math.max(this.#seen, t); this.#lay += more; if (this.turning) return;
    if (this.#gripped(t)) { if (!this.pull && far(this.#edge, this.#at) < 3) this.#edge.t = t; if (!this.#done) this.strokes.tick(t); return; }
    if (this.use === 1) { if (far(this.#rest, this.#at) > STILL[1]) { this.#rest = this.#at; this.#calm = 0; } else this.#calm += more; }
    if (this.use === 1 && this.#lay >= LIE && this.#calm >= STILL[2]) { const { x, y } = this.#from = this.#mid = this.#at; this.use = 2; this.#since = t; this.#swing = false; this.strokes.down(x, y, t); this.say({ t: 'use' }); return; }
    if (this.use !== 2) this.strokes.tick(t);
  }
  #off() { this.low = this.pull = false; this.use = 0; }
  #heard(m) {
    if (this.#grip) { if (m.t === 'swipe' && m.dir === 'up' && !m.back && !this.#done) { this.#done = true; this.say({ t: 'act', e: 'up' }); } return; }
    if (m.t === 'tap') { if (!this.#freed || this.#at.t - this.#start.t < SPOT[1]) this.say({ t: 'act', e: this.#freed ? 'drop' : 'tap' }); return; } if (m.t !== 'swipe' || m.dir === 'down' && this.#freed && this.#at.t - this.#freed < 250) return; this.use = 0; // палец лёг на зуб, а тот отцепился сам: подъём это не прыжок, а конец смаха не присед
    if (m.dir === 'left' || m.dir === 'right') { this.#turn(); return; }
    this.#from = { ...this.#at, t: this.#at.t + 100 }; if (m.back) return; this.low = m.dir === 'down'; this.say({ t: 'act', e: m.dir }); // конец свайпа загибается: камера берётся не сразу
  }
  #turn() { this.turning = true; this.use = 0; this.say({ t: 'turn' }); this.#look(); }
  #look() { const { x, y } = this.#at, f = this.#from; this.#from = this.#at; this.say({ t: 'look', dx: x - f.x, dy: y - f.y }); }
  #sight() { const { x, y } = this.#at, f = this.#from, d = far(f, this.#at), k = this.#swing ? 1 : d < STIR ? 0 : 1 - STIR / d; if (!k) return; this.#swing = true; this.#from = this.#at; this.say({ t: 'look', dx: (x - f.x) * k, dy: (y - f.y) * k, sight: true }); }
  // Этот палец сейчас про зуб? Лечь он мог и раньше: целился или уже смахнул вниз, пока зуб летел. Потянул: до подъёма ничего другого не значит, даже если вещь уже прилетела, иначе конец смаха посадил бы деда
  #gripped(t) {
    if (this.#grip) { if (this.#done || this.holds()) return true; this.#grip = false; this.#freed = t; this.#from = this.#at; this.strokes.down(this.#at.x, this.#at.y, t); return false; }
    if (!this.holds()) return false; const p = this.low || this.use === 2 ? this.#at : this.#start; this.#grip = true; this.pull = this.#done = this.low; this.low = false; this.use = 0; this.#swing = false; this.#from = this.#rest = p; this.#edge = { ...p }; return true;
  }
  #reel() {
    const { x, y, t } = this.#at, e = this.#edge; if (!this.pull && t - e.t > HAUL[2]) { this.#edge = { x, y, t }; if (!this.#done) this.#from = this.#at; } // палец просто сползает
    if (!this.#done) { const dx = Math.abs(x - this.#from.x), dy = Math.abs(y - this.#from.y); if (dx > SWAY[0] && dx > dy * SWAY[1]) { this.#turn(); return; } this.strokes.move(x, y, t); if (this.#done) { this.#rest = this.#from = this.#at; return; } }
    else { const r = this.#rest, turned = this.#swing; if (far(r, this.#at) >= SWAY[2]) { this.#swing = Math.abs(x - r.x) > Math.abs(y - r.y) * (turned ? .8 : SWAY[1]); this.#rest = this.#at; } if (this.#swing) { this.say({ t: 'look', dx: x - (turned ? this.#from.x : r.x), dy: 0 }); this.#edge.y += y - this.#from.y; } this.#from = this.#at; } // вбок палец идёт по дуге: это не «вернул вверх»
    if (this.pull) { if (y > e.y) this.#edge = { x, y, t }; else if (e.y - y > HAUL[1]) { this.pull = false; this.#edge = { x, y, t }; } return; }
    const deep = y - this.#edge.y; if (deep < 0) this.#edge = { x, y, t }; else if (deep > HAUL[0] && deep > Math.abs(x - this.#edge.x) * STEEP) { this.pull = this.#done = true; this.#edge = { x, y, t }; this.#rest = this.#from = this.#at; this.say({ t: 'act', e: 'haul' }); }
  }
}

/* ---------- камера под пальцем ---------- */
// Ведёшь медленно: точно. Смахнул быстро: поворачивает дальше, и на угол улицы хватает одного короткого смаха. Поднял палец на ходу: камера чуть докатывается, а новое касание её ловит.
// Вверх и вниз наклоняет, только если палец правда туда пошёл: большой палец водит по дуге, и от неё камеру раньше понемногу кривило.
// yaw, pitch: радиан на px. slow и fast: во сколько раз больше на медленном и быстром ходу, from и to: что такое медленно и быстро, px за мс. roll: сколько мс докатывается, most: но не дальше. speeds: выбор на телефоне
export const FEEL = { yaw: .0095, pitch: .0045, slow: .85, fast: 1.8, from: .25, to: 1.15, roll: 80, most: .4, tall: [16, .22], rest: 60, speeds: [.7, 1, 1.4] };
export class Feel {
  speed = 1; #v = 0; #rate = 0; #free = 0; #x = 0; #y = 0; #tall = false; // v: скорость пальца, rate: скорость камеры под пальцем, радиан за мс, free: с какой она докатывается, когда палец уже поднят, x и y: сколько прошёл от начала, tall: пошёл вверх или вниз нарочно
  start() { this.#v = this.#rate = this.#free = this.#x = this.#y = 0; this.#tall = false; }
  // Палец прошёл dx, dy за ms: на сколько [повернуть, наклонить]
  move(dx, dy, ms) {
    const T = FEEL, time = Math.max(4, Math.min(60, ms)), k = 1 - Math.exp(-time / 30); this.#free = 0; this.#v += (Math.abs(dx) / time - this.#v) * k; const q = Math.max(0, Math.min(1, (this.#v - T.from) / (T.to - T.from))), yaw = dx * T.yaw * this.speed * (T.slow + (T.fast - T.slow) * q * q * (3 - 2 * q));
    this.#rate += (yaw / time - this.#rate) * (1 - Math.exp(-time / 14)); this.#x += dx; this.#y += dy; if (this.#tall) return [yaw, dy * T.pitch]; this.#tall = Math.abs(this.#y) > T.tall[0] + T.tall[1] * Math.abs(this.#x); return [yaw, 0];
  }
  // Поднял палец, и rest мс до этого он не двигался
  lift(rest) { const most = FEEL.most / FEEL.roll, rate = rest > FEEL.rest ? 0 : Math.max(-most, Math.min(most, this.#rate)); this.#free = Math.abs(rate) < .0012 ? 0 : rate; }
  stop() { this.#free = 0; }
  get rolling() { return this.#free !== 0; } // только когда палец поднят: пока он ведёт, камера идёт ровно за ним
  // Докатывается: на сколько повернуть за ms
  roll(ms) { const k = Math.exp(-ms / FEEL.roll), yaw = this.#free * FEEL.roll * (1 - k); this.#free *= k; if (Math.abs(this.#free) < 2e-4) this.#free = 0; return yaw; }
}

/* ---------- держится за вещь: пальцы делают другое ---------- */
// Отпустить на обеих вещах одинаково: смахнул вверх и поднял палец. Решаем, когда палец поднялся: качая, его тоже ведут вверх, но потом снова вниз
const FLICK = [30, 130, .3, 420]; // путь вверх не короче 30 px за последние 130 мс, почти прямо (на сколько может загнуться), а новый палец смахнул не дольше 420 мс
function flicked(trail, t) {
  const list = trail.filter(p => t - p.t <= FLICK[1]); if (list.length < 2) return false; const a = list[0], b = list.at(-1), m = list[list.length >> 1], dx = b.x - a.x, dy = b.y - a.y; if (-dy < FLICK[0] || Math.abs(dx) > -dy * .7) return false;
  const bend = Math.atan2(b.y - m.y, b.x - m.x) - Math.atan2(m.y - a.y, m.x - a.x); return list.length < 4 || Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) < FLICK[2];
}
// Большой палец смахивает дугой и в конце замирает, а кто-то ведёт не спеша. Поэтому смотрим на весь путь от места, где палец лёг, а не на последние миги
const upward = (a, x, y, t) => a.y - y > FLICK[0] && Math.abs(x - a.x) < (a.y - y) * .7 && t - a.t < 900;
class Held {
  turning = false; low = false; use = 0; pull = false; trail = []; // то же, что у Hand: пульт спрашивает это у любого пальца
  constructor(say) { this.say = say; }
  down(x, y, t) { this.start = { x, y, t }; this.trail = [this.start]; }
  move(x, y, t) { this.trail.push({ x, y, t }); while (this.trail.length > 2 && t - this.trail[1].t > 400) this.trail.shift(); }
  cancel() {} tick() {}
}
// Ворот: палец водит по кругу, где угодно и любого размера. Считаем, насколько повернулось само движение: за круг всегда один оборот, где у него середина, знать не нужно
const STROKE = 22, LINK = 8, BACK = 2.2; // отрезок пути и поворот круче которого это уже не круг, а палец пошёл назад
export class Crank extends Held {
  #p = null; #a = null; #sum = 0; #turned = 0; // turned: насколько далеко повернул этот палец от начала. Большой неспешный круг в конце почти прямой, и подъём пальца был бы похож на смах вверх
  down(x, y, t) { super.down(x, y, t); this.#p = { x, y }; this.#a = null; this.#sum = this.#turned = 0; }
  move(x, y, t) {
    super.move(x, y, t); const dx = x - this.#p.x, dy = y - this.#p.y; if (Math.hypot(dx, dy) < LINK) return; const a = Math.atan2(dy, dx); if (this.#a !== null) { const d = Math.atan2(Math.sin(a - this.#a), Math.cos(a - this.#a)); if (Math.abs(d) < BACK) { this.#turned = Math.max(this.#turned, Math.abs(this.#sum += d)); this.say({ t: 'spin', d }); } } this.#a = a; this.#p = { x, y };
  }
  up(x, y, t) { this.move(x, y, t); if (this.#turned < .9 && upward(this.start, x, y, t)) this.say({ t: 'act', e: 'up' }); }
}
// Качалка: каждый смах вниз это толчок, поднимать палец не нужно, вернул вверх и снова вниз. Тап тоже толчок
export class Pump extends Held {
  #top = 0; #low = 0; #down = false; #pushed = false; // самая высокая точка перед смахом, самая низкая после него, и ждёт ли палец хода вверх
  #push() { this.#pushed = true; this.say({ t: 'act', e: 'down' }); }
  down(x, y, t) { super.down(x, y, t); this.#top = this.#low = y; this.#down = this.#pushed = false; }
  // Опустился на STROKE px от верхней точки: один толчок. Следующий только после того, как палец сходил вверх
  move(x, y, t) {
    super.move(x, y, t); if (this.#down) { this.#low = Math.max(this.#low, y); if (y < this.#low - STROKE) { this.#down = false; this.#top = y; } return; }
    this.#top = Math.min(this.#top, y); if (y > this.#top + STROKE && y - this.start.y > Math.abs(x - this.start.x) * .5 - (this.#pushed ? 1e3 : 0)) { this.#down = true; this.#low = y; this.#push(); }
  }
  up(x, y, t) { this.move(x, y, t); if (this.#pushed) return; if (upward(this.start, x, y, t)) this.say({ t: 'act', e: 'up' }); else if (t - this.start.t < 350 && Math.hypot(x - this.start.x, y - this.start.y) < 16) this.#push(); }
}
